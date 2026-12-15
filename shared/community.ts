import type { Mode } from './socket'
export type Profile = { name: string; email: string }
export type Section = 'visits' | 'players' | 'feedback' | 'reports'
export type Dashboard = {
  visits: number
  visitors: number
  today: number
  players: number
  reports: number
  ratings: { _id: Mode; stars: number; total: number }[]
  devices: { _id: string; total: number }[]
  connected: number
  rooms: { mode: Mode; players: number; status: string }[]
  total: number
  rows: {
    _id: string
    name?: string
    email?: string
    player?: string
    device?: string
    browser?: string
    os?: string
    mode?: Mode
    date: string
    stars?: number
    message?: string
    resolved?: boolean
    category?: string
  }[]
}
