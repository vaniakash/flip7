import express, { Request, Response } from 'express'
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import mongoose, { Schema } from 'mongoose'
import { z } from 'zod'
import type { Dashboard } from '../../shared/community'

const Player = mongoose.model(
  'Player',
  new Schema({
    email: { type: String, unique: true, required: true },
    name: { type: String, required: true },
    hash: { type: String, required: true, select: false },
    date: { type: Date, default: Date.now },
  }),
)
const Login = mongoose.model(
  'Login',
  new Schema({
    _id: String,
    player: Schema.Types.ObjectId,
    adminKey: String,
    expires: { type: Date, expires: 0 },
  }),
)
const deviceFields = { device: String, browser: String, os: String }
const Visit = mongoose.model(
  'Visit',
  new Schema({
    _id: String,
    visitor: String,
    player: String,
    name: String,
    mode: String,
    ...deviceFields,
    date: { type: Date, default: Date.now, expires: '90d', index: true },
  }),
)
const Message = mongoose.model(
  'Message',
  new Schema({
    player: String,
    name: String,
    mode: String,
    kind: String,
    message: String,
    stars: Number,
    category: String,
    resolved: { type: Boolean, default: false },
    ...deviceFields,
    date: { type: Date, default: Date.now, index: true },
  }),
)
function deviceInfo(ua: string) {
  const device = /iPad|Tablet|Android(?!.*Mobile)/i.test(ua)
    ? 'Tablet'
    : /Mobile|iPhone|Android/i.test(ua)
      ? 'Phone'
      : 'Desktop'
  const os = /iPad|iPhone/i.test(ua)
    ? 'iOS'
    : /Android/i.test(ua)
      ? 'Android'
      : /Windows/i.test(ua)
        ? 'Windows'
        : /Macintosh/i.test(ua)
          ? 'macOS'
          : /CrOS/i.test(ua)
            ? 'ChromeOS'
            : /Linux/i.test(ua)
              ? 'Linux'
              : 'Other'
  const browser = /Edg/i.test(ua)
    ? 'Edge'
    : /Firefox|FxiOS/i.test(ua)
      ? 'Firefox'
      : /OPR/i.test(ua)
        ? 'Opera'
        : /Chrome|CriOS/i.test(ua)
          ? 'Chrome'
          : /Safari/i.test(ua)
            ? 'Safari'
            : 'Other'
  return { device, os, browser }
}
const digest = (s: string) => createHash('sha256').update(s).digest('hex')
function key(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, 64, { N: 32768, maxmem: 67108864 }, (err, buf) =>
      err ? reject(err) : resolve(buf),
    ),
  )
}
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex')
  return salt + ':' + (await key(password, salt)).toString('hex')
}
async function verify(password: string, encoded = '') {
  const [salt, expected] = encoded.split(':')
  const actual = await key(password, salt || 'missing')
  return /^[a-f0-9]{128}$/.test(expected) && timingSafeEqual(actual, Buffer.from(expected, 'hex'))
}
function sessionId(req: Request, admin: boolean) {
  const cookie = admin ? 'ls_admin=' : 'ls_player='
  return digest(
    req.headers.cookie
      ?.split(';')
      .map((x) => x.trim())
      .find((x) => x.startsWith(cookie))
      ?.slice(cookie.length) ?? '',
  )
}
const mode = z.enum(['lucky', 'prism'])
const name = z
  .string()
  .trim()
  .min(1)
  .max(18)
  .regex(/^[\p{L}\p{M}\p{N} _.'-]+$/u)
const credentials = z.object({
  email: z.string().trim().max(254).toLowerCase().pipe(z.email()),
  password: z.string().min(1).max(128),
})
const signup = credentials.extend({ name, password: z.string().min(8).max(128) })
const message = z
  .discriminatedUnion('kind', [
    z.object({
      kind: z.literal('feedback'),
      stars: z.int().min(1).max(5),
      message: z.string().trim().max(1500),
    }),
    z.object({
      kind: z.literal('reports'),
      category: z.enum(['Game bug', 'Player conduct', 'Audio or connection', 'Other']),
      message: z.string().trim().min(1).max(1500),
    }),
  ])
  .and(z.object({ mode, name: name.optional() }))
const query = z.object({
  section: z.enum(['visits', 'players', 'feedback', 'reports']),
  page: z.int().min(0).max(100000),
  open: z.boolean(),
  search: z.string().trim().max(64),
})
export function community(origins: string[], live: () => Pick<Dashboard, 'connected' | 'rooms'>) {
  const api = express.Router()
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const hash = process.env.ADMIN_PASSWORD_HASH
  const adminKey = digest(adminEmail + '|' + hash)
  const cookie = {
    httpOnly: true,
    sameSite: 'strict' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/community',
  }
  const limits = new Map<string, { end: number; count: number }>()
  function limited(id: string, max: number) {
    const now = Date.now()
    if (limits.size > 5000) {
      for (const [key, v] of limits) if (v.end < now) limits.delete(key)
      if (limits.size > 5000 && !limits.has(id)) return true
    }
    let item = limits.get(id)
    if (!item || item.end <= now) limits.set(id, (item = { end: now + 60000, count: 0 }))
    return ++item.count > max
  }
  async function login(req: Request, res: Response, player?: InstanceType<typeof Player>) {
    const token = randomBytes(32).toString('hex')
    const maxAge = player ? 30 * 86400000 : 8 * 3600000
    await Login.deleteOne({ _id: sessionId(req, !player) })
    await Login.create({
      _id: digest(token),
      expires: new Date(Date.now() + maxAge),
      ...(player ? { player: player._id } : { adminKey }),
    })
    res.cookie(player ? 'ls_player' : 'ls_admin', token, { ...cookie, maxAge })
    res.json(player ? { name: player.name, email: player.email } : { ok: true })
  }
  async function profile(req: Request) {
    const entry = await Login.findOne({
      _id: sessionId(req, false),
      expires: { $gt: new Date() },
      player: { $exists: true },
    })
    return entry ? Player.findById(entry.player).select('name email') : null
  }
  api.use(
    (req, res, next) => {
      res.set('Cache-Control', 'no-store')
      if (
        req.method !== 'POST' ||
        !origins.includes(req.get('origin') ?? '') ||
        !req.is('application/json')
      ) {
        res.status(403).json({ error: 'Request not allowed.' })
        return
      }
      if (mongoose.connection.readyState !== 1) {
        res.status(503).json({ error: 'Database unavailable. Try again shortly.' })
        return
      }
      next()
    },
    express.json({ limit: '12kb' }),
  )
  const invalid = (res: Response) =>
    res.status(400).json({ error: 'Check the form and try again.' })
  const slow = (res: Response) =>
    res.status(429).json({ error: 'Too many attempts. Try again in a minute.' })
  api.post(['/register', '/login', '/admin-login'], async (req, res) => {
    const admin = req.path === '/admin-login'
    const register = req.path === '/register'
    const data = (register ? signup : credentials).safeParse(req.body)
    if (!data.success) return invalid(res)
    const { email, password } = data.data
    if (limited('auth:' + email, 10) || limited('auth', 120)) return slow(res)
    const fail = () => res.status(401).json({ error: 'Incorrect email or password.' })
    if (admin) {
      if (!hash || !adminEmail)
        return res.status(503).json({ error: 'Admin access has not been configured.' })
      if (!(await verify(password, hash)) || adminEmail !== email) return fail()
      return login(req, res)
    }
    if (register) {
      const unavailable = () =>
        res.status(409).json({ error: 'This email is unavailable. Try signing in.' })
      if (email === adminEmail) return unavailable()
      try {
        const account = await Player.create({
          name: signup.parse(req.body).name,
          email,
          hash: await hashPassword(password),
        })
        return login(req, res, account)
      } catch (e) {
        if (e instanceof mongoose.mongo.MongoServerError && e.code === 11000) return unavailable()
        throw e
      }
    }
    const account = await Player.findOne({ email }).select('+hash')
    if (!(await verify(password, account?.hash)) || !account || email === adminEmail) return fail()
    return login(req, res, account)
  })
  api.post(['/logout', '/admin-logout'], async (req, res) => {
    const admin = req.path === '/admin-logout'
    await Login.deleteOne({ _id: sessionId(req, admin) })
    res.clearCookie(admin ? 'ls_admin' : 'ls_player', cookie).json({ ok: true })
  })
  api.post('/me', async (req, res) => {
    const user = await profile(req)
    res.json(user ? { name: user.name, email: user.email } : null)
  })
  api.post('/visit', async (req, res) => {
    const data = z
      .object({ id: z.uuid(), visitor: z.uuid(), name: name.optional(), mode })
      .safeParse(req.body)
    if (!data.success) return invalid(res)
    const { visitor, id, name: nick, mode: game } = data.data
    if (limited('visit:' + visitor, 60) || limited('visits', 3000)) return slow(res)
    const user = await profile(req)
    await Visit.updateOne(
      { _id: digest(visitor + id) },
      {
        ...(nick && !user ? { $unset: { player: 1 } } : {}),
        $setOnInsert: { visitor: digest(visitor), ...deviceInfo(req.get('user-agent') ?? '') },
        $set: { mode: game, name: nick ?? user?.name, ...(user ? { player: user.name } : {}) },
      },
      { upsert: true },
    )
    res.json({ ok: true })
  })
  api.post('/message', async (req, res) => {
    const data = message.safeParse(req.body)
    if (!data.success) return invalid(res)
    const user = await profile(req)
    if (limited('msg:' + (user?.id ?? req.ip), user ? 8 : 40) || limited('messages', 150))
      return slow(res)
    await Message.create({
      ...data.data,
      name: data.data.name ?? user?.name,
      player: user?.name,
      ...deviceInfo(req.get('user-agent') ?? ''),
    })
    res.json({ ok: true })
  })
  api.use('/admin', async (req, res, next) => {
    if (
      !hash ||
      !adminEmail ||
      !(await Login.exists({ _id: sessionId(req, true), adminKey, expires: { $gt: new Date() } }))
    ) {
      res.status(401).json({ error: 'Sign in to manage Lucky Streak.' })
      return
    }
    next()
  })
  api.post('/admin/status', async (req, res) => {
    const data = z
      .object({ id: z.string().regex(/^[a-f0-9]{24}$/), resolved: z.boolean() })
      .safeParse(req.body)
    if (!data.success) return invalid(res)
    const result = await Message.updateOne(
      { _id: data.data.id, kind: 'reports' },
      { $set: { resolved: data.data.resolved } },
    )
    if (!result.matchedCount) return res.status(404).json({ error: 'Report unavailable.' })
    res.json({ ok: true })
  })
  api.post('/admin/dashboard', async (req, res) => {
    const input = query.safeParse(req.body)
    if (!input.success) return invalid(res)
    const { section, page, open, search } = input.data
    const collection =
      section === 'visits'
        ? Visit.collection
        : section === 'players'
          ? Player.collection
          : Message.collection
    const pattern = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
    const filter = {
      ...(section === 'feedback' || section === 'reports' ? { kind: section } : {}),
      ...(section === 'reports' && open ? { resolved: false } : {}),
      ...(search
        ? {
            $or: ['name', 'player', 'email', 'message', 'device', 'category', 'browser', 'os'].map(
              (field) => ({ [field]: pattern }),
            ),
          }
        : {}),
    }
    const [visits, unique, today, players, reports, ratings, devices, total, rows] =
      await Promise.all([
        Visit.countDocuments(),
        Visit.aggregate([{ $group: { _id: '$visitor' } }, { $count: 'total' }]),
        Visit.countDocuments({ date: { $gte: new Date(Date.now() - 86400000) } }),
        Player.countDocuments(),
        Message.countDocuments({ kind: 'reports', resolved: false }),
        Message.aggregate([
          { $match: { kind: 'feedback' } },
          { $group: { _id: '$mode', stars: { $avg: '$stars' }, total: { $sum: 1 } } },
        ]),
        Visit.aggregate([
          { $group: { _id: '$device', total: { $sum: 1 } } },
          { $sort: { total: -1 } },
        ]),
        collection.countDocuments(filter),
        collection
          .find(filter, {
            projection: {
              name: 1,
              player: 1,
              email: 1,
              mode: 1,
              date: 1,
              device: 1,
              browser: 1,
              os: 1,
              category: 1,
              message: 1,
              stars: 1,
              resolved: 1,
            },
          })
          .sort({ date: -1, _id: -1 })
          .skip(page * 20)
          .limit(20)
          .toArray(),
      ])
    res.json({
      ...live(),
      visits,
      visitors: unique[0]?.total ?? 0,
      today,
      players,
      reports,
      ratings,
      devices,
      total,
      rows,
    })
  })
  api.use(((err, req, res, next) => {
    res.status(500).json({ error: 'Unable to complete the request. Please try again.' })
  }) as express.ErrorRequestHandler)
  return api
}
