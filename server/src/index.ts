import { community } from './community'
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import dotenv from 'dotenv'
import express from 'express'
import { Server } from 'socket.io'
import { ClientEvents, ServerEvents } from '../../shared/socket'
import { connectDB, leaderboard, save } from './database'
import { register } from './rooms'

dotenv.config({
  path: ['.env', resolve('..', '.env'), resolve('..', 'atlas-credentials.env')],
  quiet: true,
})
const origins = (process.env.CLIENT_ORIGIN || 'http://localhost:3000')
  .split(',')
  .map((s) => s.trim().replace(/\/$/, ''))
const app = express()
app.disable('x-powered-by')
app.get('/health', (_, res) => {
  res.json({ ok: true })
})
app.get('/leaderboard', async (req, res) => {
  const origin = req.get('origin')
  if (origin && origins.includes(origin)) res.set('Access-Control-Allow-Origin', origin)
  res.vary('Origin')
  try {
    res.json(await leaderboard(req.query.game === 'prism' ? 'prism' : 'lucky'))
  } catch {
    res.status(503).json({ error: 'Leaderboard temporarily unavailable.' })
  }
})
const http = createServer(app)
const io = new Server<ClientEvents, ServerEvents>(http, {
  cors: { origin: origins },
  maxHttpBufferSize: 8192,
  allowRequest: (req, done) =>
    done(null, !req.headers.origin || origins.includes(req.headers.origin)),
})
const live = register(io, save)
app.use('/community', community(origins, live))
connectDB()
http.listen(Number(process.env.PORT || 4000), process.env.BIND_HOST || '0.0.0.0', () =>
  console.log('Game server ready'),
)
