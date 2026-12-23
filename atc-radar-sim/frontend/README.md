# SkyOps Frontend

Next.js app for the SkyOps ATC radar simulator: radar display, command panel, exercises and user pages.

For full setup (all services, Docker, CI), see the [root README](../../README.md).

## Run locally

From `atc-radar-sim/`:

```bash
npm install
npm run build --workspace=shared   # the frontend imports the built shared package
cp frontend/env.example frontend/.env.local
npm run dev --workspace=frontend
```

The app runs on http://localhost:3000. It expects the simulator on `:4000` and the User Service on `:5001` (see `env.example`).

## Scripts

Run from `atc-radar-sim/frontend/`:

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build (copies the built shared package first) |
| `npm run lint` | ESLint |
| `npm run type-check` | TypeScript, no emit |
| `npm test` | Jest tests in `__tests__/` |
| `npm run test:coverage` | Jest with coverage |

## Layout

| Path | Contents |
| --- | --- |
| `app/` | Routes (App Router): `radar`, `exercises`, `login`, `register`, `profile`, … |
| `components/` | UI components, including `RadarDisplay` (Konva) and `CommandPanel` |
| `hooks/` | `useVoiceCommand` (Web Speech API) |
| `lib/` | Config, Socket.IO client, audio, logger, Zustand stores |
| `__tests__/` | Jest tests |
