import mongoose, { Schema } from 'mongoose'
import type { Leader } from '../../shared/socket'

export type Result = {
  _id: string
  mode?: string
  rounds: number
  date: Date
  players: { name: string; points: number; won: boolean }[]
}
const Match = mongoose.model(
  'Match',
  new Schema({
    _id: String,
    mode: String,
    rounds: Number,
    date: Date,
    players: [{ _id: false, name: String, points: Number, won: Boolean }],
  }),
)
// One entry per match and seat keeps retries idempotent, even across a partial write.
const Entry = mongoose.model(
  'LeaderboardEntry',
  new Schema({
    _id: String,
    mode: String,
    key: { type: String, index: true },
    name: String,
    points: Number,
    won: Boolean,
    date: Date,
  }),
)
const pending = new Map<string, Result>()
let flushing = false
export function save(result: Result) {
  pending.set(result._id, result)
  void flush()
}
async function flush() {
  if (flushing || mongoose.connection.readyState !== 1) return
  flushing = true
  try {
    for (const [id, result] of pending) {
      await Match.replaceOne({ _id: id }, result, { upsert: true })
      await Entry.bulkWrite(
        result.players.map((p, i) => ({
          updateOne: {
            filter: { _id: id + '-' + i },
            update: {
              $set: {
                ...p,
                mode: result.mode ?? 'lucky',
                key: p.name.toLowerCase(),
                date: result.date,
              },
            },
            upsert: true,
          },
        })),
      )
      pending.delete(id)
    }
  } catch {
    console.error('Could not save match. Will retry.')
  } finally {
    flushing = false
  }
}
export async function leaderboard(mode = 'lucky'): Promise<Leader[]> {
  if (mongoose.connection.readyState !== 1) throw Error('Offline')
  return Entry.aggregate<Leader>([
    { $match: mode === 'prism' ? { mode } : { mode: { $ne: 'prism' } } },
    { $sort: { date: -1 } },
    {
      $group: {
        _id: '$key',
        name: { $first: '$name' },
        best: { $max: '$points' },
        wins: { $sum: { $cond: ['$won', 1, 0] } },
        games: { $sum: 1 },
      },
    },
    { $sort: { wins: -1, best: -1, _id: 1 } },
    { $limit: 50 },
    { $project: { _id: 0 } },
  ])
}
export function connectDB() {
  const { MONGODB_URI, MONGODB_USERNAME, MONGODB_PASSWORD } = process.env
  if (!MONGODB_URI) throw Error('Missing MONGODB_URI')
  const separateAuth = !MONGODB_URI.includes('@') && MONGODB_USERNAME && MONGODB_PASSWORD
  async function connect() {
    try {
      await mongoose.connect(MONGODB_URI!, {
        ...(separateAuth ? { user: MONGODB_USERNAME, pass: MONGODB_PASSWORD } : {}),
        ...(/\.net\/?(\?|$)/.test(MONGODB_URI!) ? { dbName: 'lucky_seven' } : {}),
        serverSelectionTimeoutMS: 5000,
      })
      console.log('Database connected')
    } catch {
      console.error('MongoDB unavailable. Retrying in 10 seconds.')
      setTimeout(connect, 10000).unref()
    }
  }
  mongoose.connection.on('connected', () => void flush())
  mongoose.connection.on('error', () => console.error('Database connection interrupted.'))
  setInterval(() => void flush(), 10000).unref()
  void connect()
}
