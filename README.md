# Lucky Streak

A live push-your-luck card game for 2–8 players. Make a room, share the six-character code or invitation link, and race to 200 points. The in-game guide covers the deck, special cards and scoring.

## Local development

Use Node.js 22.14+ and npm 10. Run commands from the repository root.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The server listens on port 4000. To try a match, create a room in one tab and join with a different nickname in a second tab. The host can start immediately or wait for up to six more players.

The server reads process variables first, followed by `server/.env`, the root `.env` and the supplied root `atlas-credentials.env`. The supplied file works without renaming. For a fresh clone, fill in `server/.env` using [the server template](server/.env.example). Leave unused entries out. The frontend can use `client/.env.local` based on [the client template](client/.env.example).

| Variable | Where | Setting |
| --- | --- | --- |
| `MONGODB_URI` | Server | Required MongoDB connection string. An Atlas URI without a database name uses `lucky_seven`. |
| `MONGODB_USERNAME`, `MONGODB_PASSWORD` | Server | Existing credential names. Used as separate credentials when the URI omits authentication. If credentials are in the URI, the URI takes precedence. |
| `CLIENT_ORIGIN` | Server | Exact frontend origin including scheme, default `http://localhost:3000`. Separate additional trusted origins with commas. |
| `PORT` | Server | Defaults to `4000` locally. Use Render's assigned value in production. |
| `NEXT_PUBLIC_SERVER_URL` | Client | Public API origin, default `http://localhost:4000`. No path or trailing slash. Rebuild the client after changing it. |

Keep database secrets in server settings only. Git ignores local env files and the supplied credential file. The two empty templates are safe to commit.

## Deploy

Use the same Git repository for both services. Include the root package files, `client/`, `server/` and `shared/`. The client compiles the shared TypeScript directly. The server emits its own copy under `server/dist/shared/`.

### Render web service

| Setting | Value |
| --- | --- |
| Runtime | Node, version 22.x, at least 22.14 |
| Root Directory | Leave empty to use the repository root |
| Build Command | `npm ci --include=dev && npm run build -w server` |
| Start Command | `npm start -w server` |
| Health Check Path | `/health` |
| Instances | 1 |
| Environment | `NODE_VERSION=22.14.0` or a newer 22.x patch, `NODE_ENV=production`, `CLIENT_ORIGIN`, `MONGODB_URI`, `MONGODB_USERNAME`, `MONGODB_PASSWORD`. Leave `PORT` managed by Render. |

Set `CLIENT_ORIGIN` to the final HTTPS Vercel origin. If you create Render first, update this value and redeploy when Vercel assigns the domain. The app listens on `0.0.0.0`. [Render deployment commands](https://render.com/docs/deploys) and [HTTP health checks](https://render.com/docs/health-checks) apply.

### MongoDB Atlas

1. Give the application database user read/write access to the game database.
2. In the Render service dashboard, open **Connect → Outbound** and copy all [outbound IP ranges](https://render.com/docs/outbound-ip-addresses) for the service.
3. In the Atlas project, open **Network Access → IP Access List → Add IP Address** and add each CIDR range. For local Atlas access, add your current public IP separately. See [Atlas IP access lists](https://www.mongodb.com/docs/atlas/security/ip-access-list/).
4. Check the server log for `Database connected`. Test `GET /leaderboard` as well as `GET /health`. Health reports game service availability. Leaderboard returns 503 while MongoDB is unavailable.

### Vercel

| Setting | Value |
| --- | --- |
| Root Directory | `client` |
| Framework Preset | Next.js |
| Node.js | 22.x |
| Include source files outside of the Root Directory in the Build Step | Enabled, for `shared/` and workspace files |
| Install Command | `cd .. && npm ci --include=dev` |
| Build Command | `npm run build` |
| Output Directory | Next.js default |
| Start Command | Leave unset. Vercel manages Next.js. For a local production preview use `npm start -w client` from the repository root. |
| Environment | `NEXT_PUBLIC_SERVER_URL` set to the Render HTTPS origin |

See [Vercel's monorepo settings](https://vercel.com/docs/monorepos/monorepo-faq). After deployment, create a room and join from another device. Allowlist any additional preview origins explicitly on Render.

## Tests and local production preview

```sh
npm test
npm run typecheck
npm run build
```

The tests cover card counts, scoring, action chains, collisions, rotation, reshuffles, ties, complete seeded matches, invalid socket requests, reconnects, host changes and timers.

For the two end-to-end checks, use an empty local test database. Both checks finish real matches and write scores. With MongoDB running on its default loopback port, run each line in a separate terminal after building.

```sh
MONGODB_URI=mongodb://127.0.0.1:27017/lucky_test MONGODB_USERNAME='' MONGODB_PASSWORD='' CLIENT_ORIGIN=http://127.0.0.1:3017 npm start -w server
npm start -w client -- --hostname 127.0.0.1 --port 3017
```

Then run `npm run playtest` to exercise three Socket.IO clients, host reconnection, scores and a rematch. With Google Chrome installed, run `npm run test:browser -- --duo` for a two-player match or `npm run test:browser` for three players. Use the default local server URL when building for these checks.

## Runtime behavior

- The server generates a private shuffle seed, validates each command against the seat, phase and revision, and publishes only the public hands, scores and turn information. The dealer rotates clockwise. The seat after the dealer draws first. A player frozen before their opening draw is skipped.
- A decision lasts 30 seconds. An expired turn banks points and an expired action picks a legal target. A single eligible target is selected immediately. Tap the latest play to see recent draws.
- Each tab keeps its own reconnect token in session storage. Reloading that tab restores the seat. A disconnected host passes control to a connected player. Lobby seats expire after 30 seconds offline. In-game seats remain reserved for reconnection. Choosing Leave gives up the token and automates that seat. Empty games pause and expire after 15 minutes.
- Rooms, turn clocks and pending database retries live in one server process. A restart or redeploy clears them. Completed matches and per-player results persist in MongoDB. The top 50 leaderboard groups guest nicknames case-insensitively and ranks by wins, then best score. Nicknames are unauthenticated, so different guests using the same name share statistics.
- Atlas outages leave play available. Pending results retry every ten seconds while the process remains alive.

## Audio

The included [MP3s](client/public/sounds/) are converted from the supplied Card Table Audio WAV masters. The background loop is “Pocket Bluff”. To change sounds, replace individual files under the same names and rebuild. Playback starts on the first click. Music and effects have separate preferences stored locally. Missing files stay silent.

| Files | Use |
| --- | --- |
| `deal.mp3`, `stay.mp3`, `bust.mp3`, `seven.mp3` | Draws, banking, busts and seven unique numbers |
| `freeze.mp3`, `flip-three.mp3`, `second-chance.mp3` | Special actions |
| `turn.mp3`, `tick.mp3`, `win.mp3` | Your turn, last five seconds and victory |
| `music.mp3` | Background loop |

Music reference only, excluded from the shipped audio files

"Sneaky Snitch" Kevin MacLeod (incompetech.com)  
Licensed under Creative Commons: By Attribution 4.0  
[http://creativecommons.org/licenses/by/4.0/](http://creativecommons.org/licenses/by/4.0/)

The existing local audio pack's original instructions are preserved in [AUDIO-README.md](AUDIO-README.md).


## Voice chat

After entering a room, choose **Join voice** to listen. Tap **Mic off** and approve the browser prompt to speak. **Mic on** indicates an active microphone. Tap it again to mute and release the microphone. The hang-up button leaves voice without leaving the game. Voice turns off on disconnect, so join again after reconnecting.

Use HTTPS or localhost and a browser with Web Audio and AudioWorklet support. Game effects, music and microphone controls are independent. Voice travels over the same Socket.IO connection as the game. The server relays 40 ms mono audio frames to other voice participants in the same room. The server can process the audio and does not record it. No additional service keys are required.

Run `npm run test:audio` with the local game servers running as above. This test opens two isolated Chrome sessions using synthetic audio input, verifies non-silent music, effects and incoming speech, and checks muting, microphone denial and cleanup. The test leaves its lobby without saving a match.
