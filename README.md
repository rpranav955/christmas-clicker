# Christmas Clicker

A winter village clicker with guest play, Google sign-in, player profiles and a shared leaderboard. Use Node.js 24 and a WebGL 2 browser.

## Local development

Run `npm ci`, then `npm run dev` and open the local URL printed by Vite. Run `npm test` for economy, geometry, sharing and account tests, `npm run build` for type checking and a production build, and `npm run preview` to serve the built files in dist.

## How to play

Click or tap the central tree. Drag to orbit, scroll or pinch to zoom. Open Shop on narrow screens. Click Power and Grow Tree each add one snowflake per tap. The level meter shows how much of the next growth price you have saved. Purchases spend that balance. Grow nine times to reach level 10.

Baubles, candy canes, lights and the star earn 1, 4, 12 and 50 snowflakes per second per purchase. Income runs while the page is visible. Keep one tab open per save. Guest progress and preferences save locally under `christmas-clicker-v1`. Signed-in players use separate keys with their player ID. Clearing site data erases progress. If storage is unavailable the game runs in memory.

## Player levels and helpers

Each snowflake earned grants one XP, including passive income. Spending snowflakes keeps your XP. Player levels are separate from the ten tree levels. Reach level 2 at 50 XP, level 3 at 400 XP and level 4 at 1,350 XP. Every fifth level adds one snowflake to each manual and automatic tap. Existing saves start with XP based on the current balance plus the cost of owned items.

Open **Shop → Helpers** to recruit one of each companion. All three work together while the game is visible.

| Helper | Unlock level | Price in snowflakes | Taps per second |
| --- | ---: | ---: | ---: |
| Snowman | 2 | 75 | 1 |
| Penguin | 3 | 450 | 2 |
| Reindeer | 4 | 1,800 | 4 |

Helper taps use your current click power and stay off the leaderboard. Player XP and helpers are part of the local tree save and clear when you reset progress.

## Google sign-in

Guest play works without credentials. To enable the Google button, follow [Google’s web client setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid).

1. Create an OAuth client of type **Web application** in the Google Cloud project for the game. Configure the consent screen and add test users if the app is in testing.
2. Add `http://localhost` and `http://localhost:5173` to **Authorized JavaScript origins**. Add the exact deployed HTTPS origin when publishing. If Vite uses a different port, register that origin too.
3. Create a `.env` file beside `package.json` and set `GOOGLE_CLIENT_ID` to the Web client ID ending in `.apps.googleusercontent.com`. No client secret is needed.
4. Restart `npm run dev`. Open Profile under the balance and choose Continue with Google. Try saving a name and image, tapping the tree, opening the trophy and signing out.

The server verifies the Google ID token against the configured client ID. It keeps the Google subject private, assigns a random player ID and nickname, and issues a 30-day HTTP-only session cookie. The app does not store the Google token or email. Uploaded images are square-cropped, resized and re-encoded. Player names and pictures are public on the leaderboard.

## Saves and scoring

Each account starts with a copy of the guest tree on its first sign-in in that browser. Signing out restores the guest tree. Tree progress and preferences remain local. The profile and score follow the account across devices.

The trophy lists the top 50 by lifetime signed-in taps and shows the current player's rank. It refreshes every 15 seconds while open. Each manual tap counts once, regardless of upgrades. Passive income, guest taps and purchases do not count. Resetting the local tree keeps the profile and lifetime score. Taps are batched for up to 800 ms and can be lost when offline. A server limit of 15 taps per second allows bursts of 30. Scores are suitable for casual play, since a client can still automate taps.

## Hosting

Run `npm ci`, `npm run build` and `npm start` on a single Node.js 24 server behind HTTPS. The server serves both `dist` and `/api` on `PORT` (default 3000) with secure cookies. Static-only hosting supports guest play only. Keep the SQLite database on a persistent writable volume outside `dist`. The default is `.data/game.sqlite`. Override it with `GAME_DB` and back up the database before migrating. The dev server and preview include the same API for local testing.

## Code map

- `src/game/config.ts` defines prices, caps, effects and pure transaction logic. Update the catalog and initial save shape together when adding upgrades.
- `src/game/store.ts` handles Zustand state, elapsed time and local persistence. Howler plays the bundled bell sounds through `audio.ts`.
- `src/scene/models.ts` batches repeated geometry by shape and material. The village uses soft contact textures instead of shadow maps.
- `src/scene/tree.ts` generates the layered fir and decorations. `World.tsx` handles React Three Fiber, Drei controls, snowfall, pointer events and GSAP feedback.
- `src/main.tsx`, `src/ui` and `src/style.css` contain the responsive React and Tailwind interface.

For a manual smoke test, collect 15 flakes, buy baubles, check that the balance rises, then reload and check that the baubles remain. Drag across the tree to confirm that camera movement does not register as a tap.
