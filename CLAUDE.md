# Campfire — notes for working on this project

A cozy 3D campfire meant to run all day as ambience on a second monitor at work (three.js r160, no framework, no bundler).
The point is to **relax**: it must look good at a glance, sound good with headphones, and need almost no attention.
Every task has an autopilot; manual play is optional and nothing ever fails hard (the fire burns down to embers, never out).
Keep that spirit in every change. Sister project: SailOnJob (same owner, same deploy setup).

## Layout

- `public/index.html` — the built, single-file site (~7 MB, models embedded as base64). This is what gets deployed.
  **Never edit it by hand**; edit `src/index.html` and rebuild.
- `src/index.html` — the whole app source: HTML, CSS and one `<script type="module">`. Models are `<script type="application/octet-stream">`
  placeholders (`__COWBOY_GLB__` …) filled in by the build; if a placeholder is empty the page `fetch()`es `<name>.glb` instead.
- `src/build.mjs` — `node src/build.mjs` embeds `src/assets/*.glb` into `public/index.html`.
- `src/assets/` — optimised models (see CREDITS.md; CC BY 4.0 except the pocket watch, CC BY-NC 4.0; credits must stay in the page under Music & settings).
- `tools/optimize-*.mjs` — the gltf-transform scripts used to shrink the original Sketchfab downloads (drop animations and
  normal/metal-roughness maps, resize textures to JPEG/WebP, quantise the rigged/textured meshes). Need `npm install` first.
  `optimize-props.mjs <in.gltf> <out.glb> <texSize> [nodeNameRegex]` keeps only matching nodes (used to keep 20 of 42 rocks).
  `optimize-watch.mjs` simplifies the pocket watch case with meshoptimizer.
- `wrangler.jsonc` — Cloudflare Workers static-assets config (serves `./public`, name `campfire`, workers.dev on).

## How the script is organised (in order, all one module scope)

| Section | What it holds |
|---|---|
| imports / importmap | `three` is mapped to jsdelivr `three@0.160.0`; GLTFLoader, SkeletonUtils and the postprocessing passes come from the same version's `examples/jsm`. Keep every three import on the same version. |
| state | `DEF` defaults, `state` (saved to localStorage `campfire.state.v1` every 5 s, merged over `DEF` on load, so new keys need a default there). `THEMES` per camp: `cowboy` (high desert) and `arctic` (now the **Winter forest**; the key stays `arctic` so saved state keeps working). |
| renderer & scene | WebGL renderer (ACES, PCF soft shadows), sky dome shader, stars, moon, lights: cool slate `hemi` + `moonL`, `sunL` by day, `fireLight` (amber core, casts the cube shadow map, position jittered each frame so shadows crawl) and `fillLight` (lower, wider red fill, no shadow). |
| fire | `NOISE_GLSL` (simplex + fbm, prefixed `nz_`), flame clusters (3 crossed planes each, scrolling-noise shader, HDR colours so only the fire blooms), spiral embers (`sparkMat`), moonlit smoke points (`smokeU`), coal bed (`emberMat`, MeshStandard with injected emissive noise), `fireLogs` (5 teepee holders, swapped for real logs by `buildFireLogs`), `stoneList` (swapped for rocks by `buildRing`). Fire size follows `fireI()` (fuel + kindling flare), smoothed into `fireVis`. |
| people | Procedural seated figure `makePerson` (smooth tapered limbs; used as an invisible **proxy rig** when the cowboy model is present). Behaviour: `POSTURES` (upright/forward/back/knee), `ACT` (scratchHead, rubHands, stretch, lookStars, sip, toss, footTap …), `updatePerson` picks actions, blends hand/foot/gaze targets, then solves two-bone IK. Roles: `musicianRole` (hands on the guitar's `userData.anchors`, poles in `userData.poles`), `talkerRole` (faces you and gestures while talking, mug in the left hand). |
| cowboy model + props | `loadGlb` (decodes textures via `<img>`, **not** fetch+createImageBitmap: the claude.ai artifact host blocks fetching blob: URLs, which left the cowboys untextured). `classifyCowboy` tags vertices into regions (hat, shirt, vest, pants, skin, boots, gun belt, belly, head skin) from rest positions computed through the skeleton (the quantised file keeps a dequantisation scale in the bind matrices, so `mesh.matrixWorld` alone is wrong). `cowboyMaterial` recolours regions per character while keeping the fabric pattern (luminance × target colour, calibrated by each region's average texture luminance), scales the hat, adds a belly, greys the old-timer's hair. `VARIANTS` = musician / friend / oldtimer. `attachModel` + `driveModel` retarget the proxy rig onto the Mixamo skeleton by bone directions (spine shares the torso lean, arms/legs solved by IK from the real shoulder/hip, `chainTwo` with optional wrist `twist`/`bend` via `P.handAdj`, finger curl via `P.setCurl`). Props: `itemsFrom` splits a pack into items, `rockMesh`, `logMesh('short'|'long', diam, len)`, `KETTLE`, `TREES` (grove with alpha-test branches and wind sway in the vertex shader), `makeGuitar`. |
| camp builders | `buildCamp(kind)`: ground, scenery (desert mesas/saguaros/wagon or forest groves/sled/aurora/snowfall), the three people, woodpile slots, kettle + steam, then `applyShadows`. The cowboys and guitar are used in **both** camps when the model loads; the parka figures + frame drum are only a fallback. |
| sky & time | `computeDay()` from the real clock (or fixed dusk/night), `applySky()` sets sky colours, lights, stars, aurora, bloom threshold (higher by day so sunlit snow doesn't bloom). |
| simulation | `sim(dt, live)`: fuel burn (~18 min from full), autopilots (friend feeds the fire below 0.32 fuel, woodpile restocks every 200 s, friend puts the kettle on after 10 min and pours after 25 s), kettle boils dry harmlessly. Time away is caught up in 10 s steps on load. |
| audio | Web Audio through three's `AudioListener` (HRTF panners). Buses: music, fire, nature, critters, voice → reverb send. Fire crackle/pops, wind, crickets, coyotes/owl (desert), wolves + frost cracks (forest), kettle whistle/perk, chopping. `schedule()` runs every 150 ms with 1.3 s lookahead (survives background-tab throttling). Demo guitar is Karplus–Strong. |
| music sources | Tab capture (`getDisplayMedia` with `suppressLocalAudioPlayback`, Chrome/Edge desktop) or an audio input (virtual cable). Both are blocked inside the claude.ai artifact frame; they work in the deployed site. The analyser drives strumming/nodding. |
| chatter | Old-timer small talk (`LINES`, `CONTEXT` hints when autopilot is off, `STORIES` tales + sayings per camp: ~30% of small talk when `state.chat.stories`, or on demand via `tellStory`, key `Y`) and read-aloud of pasted text. Voice: **Kokoro** (kokoro-js from jsdelivr, model from huggingface.co, ~90 MB CPU / ~310 MB GPU, cached by the browser) in a blob module worker, falling back to running in the page (file:// pages can't load the worker), and to the browser's `speechSynthesis` until it's ready or if it fails. Voice is spatialised at the old-timer. Music is **not** ducked while he talks (owner's preference). |
| weather | `tellWeather` (HUD **Weather** button, `R`, or now and then in small talk when `state.weather.talk` and a location needs no prompt): location from `navigator.geolocation` or the town typed in settings (`state.weather.place`, geocoded by Open-Meteo), forecast from Open-Meteo (no key). `weatherTalk(data, place, units)` turns the numbers into plain spoken sentences with **no AI**: everything spelled out (`numWords`), the only number is the current temperature; then how it feels, dry/damp + wind, rain/snow in the next 12 h, next few days better/worse than today. |
| wildlife | `buildWildlife` (called from `buildCamp`) adds a dead snag at `SNAG_POS` with an owl (dusk/night only; `owlCall` makes the scheduled hoot come from him and he puffs up), a fox that trots an arc behind the fire every 4–9 min avoiding props (`foxObstacles`), stops to look at you and shows eyeshine after dark, a hawk/raven circling by day, and desert fireflies in June–August. `updateWildlife` runs each frame; `window.__wildlife` for tests (set `fox.wait = 0` / `bird.wait = 0` to trigger). |
| pocket watch + focus timer | `loadWatch` splits the model's single hands mesh into hub / minute / hour (by triangle angle round the dial centre) and turns each to point at XII. The watch **hangs on a chain from a stick** (`watchStick`, main scene) about a metre in front-right of your seat (`SEATS[i].watch = [forward, side]`, side shrinks on narrow screens; `watchSeat()` re-places it on seat change/resize). `drawWatch` sets the hands from the browser's `Date` (real time, not the camp clock), computes its pose in camera space (hanging, or held up close: bottom-right, top half on phones) and renders its own `watchScene` (warm key light, hemi fill, tiny PMREM environment for the gold) with the main camera's fov on top of the finished frame after `composer.render`, skipped when off screen. `WATCH.scr` is its screen circle for clicks. Click it (or `W`) to bring it close with the focus-timer card; `state.focus = { end, kind: 'focus'|'break', len }`; the remaining time is a `RingGeometry` arc on the dial (`toneMapped: false`, or ACES bleaches it). `focusTick` (every 500 ms): at the end the old-timer says a `FOCUS_LINES` line and a 5 min break starts (10 after 50 min), then he says the break is over. |
| render loop | `composer`: RenderPass → UnrealBloomPass (threshold 1.6) → OutputPass (tone map + sRGB) → `finalPass` (screen-space heat haze above the flames, grain, vignette). `frame()` is capped by `state.fps`; on Light quality the shadow map updates every other frame and is 512² (1024² on Sharp). |
| UI | Small HUD (fire gauge, wood/pot/focus line, stats, first-time hint), Music & settings panel, keyboard shortcuts, auto-hide after 12 s idle. **In-scene controls** (section after the keyboard handler): invisible hit shapes in `hitRoot` (never in the scene; never raycast the skinned cowboys) for talker / musician / friend / fire / pot / wood, plus the watch's screen circle, picked by `pickAt`. A click/tap opens the `#pop` card for that thing (`openPop(kind)`, anchored above it via `POP_AT`, a bottom sheet under 760 px, slid aside so it never covers the watch); hover shows `#tip`. A drag that starts on the woodpile carries a log (`grabLog`/`moveLog`/`dropLog`, plane y = 0.5); dropped within 0.95 of the fire it calls `addLog`. Any other drag looks around; on touch an empty tap hides/shows the controls, double tap recenters. Autopilot checkboxes are `input[data-auto]` (on several cards). |
| test hook / boot | `window.__campfire` exposes `THREE, scene, camera, SEATS, seatCur, state, look, camp, clock`, plus `watch` (screen circle), `W`, `POP`, `startFocus`, `focusTick`, `watchSeat`, `watchStick`. Boot loads all models in parallel, then `buildRing`, `buildFireLogs`, `buildCamp`. |

## Conventions / taste

- Ambient first: no nagging, no fail states, sounds tell you what needs doing (thin crackle, kettle whistle).
- Cheap enough to run all day on a work laptop's second screen; keep the Light/Sharp and fps options meaningful.
- Realistic-leaning but cozy. Cowboys sit at every camp. Everyone keeps moving a little (posture shifts, small gestures, swaying to music).
- Custom shader code on built-in materials goes through `onBeforeCompile`; give it a `customProgramCacheKey` if the code differs per material.
- New models: optimise with `tools/`, add a placeholder + `build.mjs` entry, load via `loadGlb`, and add the CC BY credit both in the page and CREDITS.md.

## Testing

Headless Chrome via Playwright with SwiftShader works (`--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`).
Serve the repo over http (`python3 -m http.server`), open `public/index.html`, click `#go` (Sit down), then drive views via
`window.__campfire`: set `SEATS[0].pos/look` and `seatCur.pos/look` for a camera, `state.seat = 0`, switch camp with the
`#campSeg button[data-camp=…]` buttons, sky with `#skySeg`. For a bright inspection light add a HemisphereLight to `scene`.
Check the console for errors in both camps; screenshot close-ups of the guitarist (hands vs. guitar) after rig changes.
In-scene controls: project a world point (e.g. `TALK_POS` at y 0.9) with `camera` to get click coordinates; the watch's is `__campfire.watch`.
A touch log drag needs synthetic `PointerEvent`s (`pointerType: 'touch'`) dispatched on the canvas.

## Deploying

Push to `main` → Cloudflare Workers Builds runs `npx wrangler deploy` → live at https://campfire.kl-lampret.workers.dev.
Always run `node src/build.mjs` and commit `public/index.html` together with the source change.
