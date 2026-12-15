import type { Metadata, Viewport } from 'next'
import { MIN, MAX } from '../../shared/game'
import '@fontsource-variable/nunito'
import '@fontsource/lilita-one/latin.css'
import './globals.css'
export const metadata: Metadata = {
  title: 'Lucky Streak • Multiplayer Card Games',
  description: `Play Lucky Streak or Prism Rush with ${MIN}–${MAX} players. Invite friends by room code or practice Prism Rush solo.`,
}
export const viewport: Viewport = { themeColor: '#110c29', width: 'device-width', initialScale: 1 }
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
