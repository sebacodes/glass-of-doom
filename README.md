# Glass of Doom: Splash Arcade

Serve one glass of water using all 12 Inngest workflow primitives inside a continuous side-scrolling Splash Arcade machine.

## Running Locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the server (Express + Vite + `/api/inngest` + SSE):
   ```bash
   npm run dev
   ```
3. (Optional) Connect local Inngest Dev Server in a separate terminal:
   ```bash
   npx inngest-cli@latest dev -u http://localhost:3000/api/inngest
   ```
4. For production deployment with Inngest Cloud, set `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY`, and `APP_URL` in your environment, then run:
   ```bash
   npm run build
   npm start
   ```

## Inngest Primitives Map

| Station | Primitive | File & Line |
|---|---|---|
| 1 · Sink | `concurrency` | `src/inngest/functions.ts:40` |
| 2 · DJ Faucet | `debounce` | `src/inngest/functions.ts:66` |
| 2 · DJ Faucet | `step.run` | `src/inngest/functions.ts:71` |
| 3 · Dice | `onFailure` | `src/inngest/functions.ts:89` |
| 3 · Dice | `NonRetriableError` | `src/inngest/functions.ts:105` |
| 4 · Phone | `throttle` | `src/inngest/functions.ts:122` |
| 4 · Phone | `priority` | `src/inngest/functions.ts:125` |
| 4 · Phone | `step.waitForEvent` | `src/inngest/functions.ts:139` |
| 5 · Filter | `step.invoke` (+ `RetryAfterError`) | `src/inngest/functions.ts:193` |
| 6 · Bacteria | `batchEvents` | `src/inngest/functions.ts:212` |
| 7 · Lottery | `step.sendEvent` | `src/inngest/functions.ts:252` |
| 8 · Fortune Wheel | `group.experiment` | `src/inngest/functions.ts:352` |
| 8 · Fortune Wheel | `step.score` | `src/inngest/functions.ts:365` |
| 9 · Approval | `step.waitForEvent` | `src/inngest/functions.ts:384` |
| 10 · Mail | `cancelOn` | `src/inngest/functions.ts:340` |
| 10 · Mail | `step.sleepUntil` | `src/inngest/functions.ts:409` |
| 11 · QR Code | `createScorer` | `src/inngest/functions.ts:272` |
| 11 · QR Code | `defer` | `src/inngest/functions.ts:425` |

## Assets & Audio License

All visual character/machine sprites (`src/game/svgAssets.ts`) and Web Audio synthesized sound effects & chiptune loops (`src/audio/soundEngine.ts`) are original works authored in-repo (CC0 / Apache-2.0 compatible).
