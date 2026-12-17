# HussHussan

HussHussan is a real-time browser party game where players compete using microphone loudness and repeated up-and-down hand movement. It includes room codes, 1v1 matches, live Huss Meters, win streaks, and leaderboards.

## Features

- Create or join short-code 1v1 rooms
- Analyze microphone intensity with the Web Audio API
- Recognize spoken Huss locally with the lightweight Whisper tiny model
- Track repeated vertical hand movement locally with MediaPipe Hand Landmarker
- Combine audio and motion into a live Huss Meter
- Synchronize matches with Socket.IO
- Track win streaks and top Huss scores
- Keep camera, microphone, and hand tracking in the browser; audio is not uploaded for transcription

## Requirements

- Node.js 20 or newer
- npm
- A modern browser with camera and microphone support
- HTTPS in production, because browser media permissions require a secure context

## Local Setup

1. Install dependencies:

   ```powershell
   npm install
   ```

2. Create a local environment file:

   ```powershell
   Copy-Item .env.example .env.local
   ```

3. Start the combined Next.js and Socket.IO server:

   ```powershell
   npm run dev
   ```

4. Open `http://localhost:3000` in one browser, create a room, then open the room URL in another browser or device.

Camera and microphone permission prompts must be allowed before a match can collect Huss data. The local Whisper tiny model downloads on first use and runs in the browser; WASM inference uses a worker to keep the interface responsive, and microphone audio is not sent to an ASR service.

## Available Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development Next.js and Socket.IO server |
| `npm run dev:server-watch` | Restart the server process when server files change |
| `npm run dev:next` | Start Next.js without the custom Socket.IO server |
| `npm run typecheck` | Run TypeScript checks |
| `npm run build` | Create a production build |
| `npm start` | Run the production Next.js and Socket.IO server |
| `npm run lint` | Run the configured lint task |

## Environment Variables

Copy `.env.example` to `.env.local` and adjust values as needed.

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_APP_NAME` | Browser application name |
| `NEXT_PUBLIC_APP_URL` | Public application URL |
| `NEXT_PUBLIC_SOCKET_URL` | Optional explicit Socket.IO server URL |
| `NEXT_PUBLIC_MEDIAPIPE_WASM_URL` | MediaPipe Vision WASM asset URL |
| `NEXT_PUBLIC_HAND_MODEL_URL` | MediaPipe hand model URL |
| `NEXT_PUBLIC_DEFAULT_ROUND_SECONDS` | Match duration in seconds |
| `PORT` | Server port |
| `HOSTNAME` | Server bind hostname |
| `CORS_ALLOWED_ORIGIN` | Allowed browser origin; multiple origins are comma-separated |
| `ROOM_TOKEN_SECRET` | Reserved secret for future room/session signing |

For an HTTPS deployment, set `NEXT_PUBLIC_SOCKET_URL` to the HTTPS WebSocket origin or leave it empty to use the current browser origin.
Match telemetry and camera previews are relayed through the Socket.IO host, so host the server in a region close to both players to minimize network round-trip time.

## Production

Build and start with:

```powershell
npm run build
npm start
```

The production server listens on `PORT`, defaulting to `3000`. Deploy it to a Node.js host that supports persistent WebSocket connections. Set `CORS_ALLOWED_ORIGIN` to the deployed public origin and serve the site over HTTPS.

## Project Structure

- `server.ts` - HTTP server, Socket.IO rooms, match timer, and leaderboard
- `src/app/room/[code]/page.tsx` - Match UI and real-time client loop
- `src/lib/audio/hussAudioAnalyzer.ts` - Microphone RMS analysis
- `src/lib/audio/hussLocalRecognizer.ts` - Local Whisper transcription and Huss-word detection
- `src/lib/vision/handTracker.ts` - MediaPipe repeated hand-motion tracking
- `src/lib/game/hussScoring.ts` - Huss Meter and combined score logic
- `src/lib/socket/client.ts` - Socket.IO client and fallback routing
- `src/components/` - Shared leaderboard and meter UI
- `PRODUCT.md` - Product requirements and gameplay specification
