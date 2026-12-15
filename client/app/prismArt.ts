import type { Hue, PrismCard } from '../../shared/prism'

// A played Prism keeps the gem and switches to the chosen suit's landscape.
export function cardArt(hue: Hue | null, rank: PrismCard['rank']) {
  return '/prism/' + (hue ? hue + '-' : '') + rank + '.svg'
}
