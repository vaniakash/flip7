import type { Metadata, Viewport } from 'next'
import { MIN, MAX } from '../../shared/game'
import '@fontsource-variable/nunito'
import '@fontsource/lilita-one/latin.css'
import './globals.css'
export const metadata: Metadata = {
  title: 'Lucky Streak • Multiplayer Card Game',
  description: `Push your luck in a live card game for ${MIN}–${MAX} players. Collect seven different numbers and race to 200 points.`,
}
export const viewport: Viewport = { themeColor: '#110c29', width: 'device-width', initialScale: 1 }
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
