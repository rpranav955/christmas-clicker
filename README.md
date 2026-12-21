# Christmas Clicker

A single-player incremental game set in a procedural winter village. Use Node.js 24 and a WebGL 2 browser.

## Local development

Run `npm ci`, then `npm run dev` and open the local URL printed by Vite. Run `npm test` for economy tests, `npm run build` for type checking and a production build, and `npm run preview` to serve the built files in dist.

## How to play

Click or tap the central tree. Drag to orbit, scroll or pinch to zoom. Open Shop on narrow screens. Click Power and Grow Tree each add one snowflake per tap. The level meter shows how much of the next growth price you have saved. Purchases spend that balance. Grow nine times to reach level 10.

Baubles, candy canes, lights and the star earn 1, 4, 12 and 50 snowflakes per second per purchase. Income runs while the page is visible. Keep one tab open per save. Progress and sound and snowfall preferences save locally under `christmas-clicker-v1`. Clearing site data erases progress. If storage is unavailable the game runs in memory.

## Code map

- `src/game/config.ts` defines prices, caps, effects and pure transaction logic. Update the catalog and initial save shape together when adding upgrades.
- `src/game/store.ts` handles Zustand state, elapsed time and local persistence. Howler plays the bundled bell sounds through `audio.ts`.
- `src/scene/models.ts` batches repeated geometry by shape and material. The village uses soft contact textures instead of shadow maps.
- `src/scene/tree.ts` generates the layered fir and decorations. `World.tsx` handles React Three Fiber, Drei controls, snowfall, pointer events and GSAP feedback.
- `src/main.tsx`, `src/ui` and `src/style.css` contain the responsive React and Tailwind interface.

For a manual smoke test, collect 15 flakes, buy baubles, check that the balance rises, then reload and check that the baubles remain. Drag across the tree to confirm that camera movement does not register as a tap.
