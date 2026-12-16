# Campus polish: visual review

This pass keeps the existing floor plan, room destinations, furniture and activities. The concept image is a material and wayfinding reference, not a floor plan. The main-hall crop does not establish a viewport or responsive-layout issue.

## What the code showed

- The Gallery side partitions run from the hall divider at Z=10 to the rear wall at Z=21. Collision spans reach their original limits. The existing upper caps overhung those endpoints, while the lower caps ended on the partition line, overlapping the perpendicular low caps slightly. The two sets of caps are at different heights in the full-wall view. The geometry confirms competing trim edges, not a literal gap in the solid wall based on the crop alone. The revised Gallery trim ends at those junctions; the low caps meet edge-to-edge and the upper caps die into the perpendicular walls.
- The Science-side partition previously used a frame-by-frame visibility toggle, keyed to an infinite plane and a hard distance cutoff. The new cutaway uses the actual segment length, eases into the view when the camera looks across that segment, and holds the view near the partition. The capped base and lower jambs remain; the doorway opening and collision boxes do not change.
- Several floor plaques were centered on partition lines. They weren't necessarily intersecting a solid span in plan view, but that placement let jambs and camera angle obscure them. The Library and Science plaques now fit in the lane beside the dance rug; the other side-room plaques move onto the hall or Gallery approach. The cream casing and nameplates give the raised opening a visible identity, with the floor signs as a fallback when the upper wall folds.

## Manual acceptance for an authorized local preview

Use a test learner with known book/reward history. Use the same lighting, graphics option and starting view for the before/after comparison. Capture pairs from the same standing positions; do not use an image crop as a viewport test.

| Check | Portrait iPhone Safari, by touch | Mac, by keyboard and mouse/trackpad |
| --- | --- | --- |
| Gallery junctions | Pick Gallery, orbit toward each rear corner, then walk back toward the main-hall arch. Look for gaps, flickering seams, or cap ends suspended in air, with upper walls both raised and cut down. | Repeat from Gallery, Shape Studio and Languages. Zoom in on where the paneling, baseboard and caps meet. Pause at the hall-divider and rear-wall junctions. |
| Science partition and sightline | Walk Main Hall → Science → Main Hall; pause in the doorway, reverse direction slowly, then orbit without moving. Izzy should stay visible and the wall should settle instead of flipping between a tall segment and stubs. | Repeat in both directions, then hold still and orbit across the partition plane. Also move beyond the end of a partition; it should not cut down just because the camera crosses the extended plane. |
| Openings and signs | Walk Gallery ↔ Shape Studio and Languages, and Main Hall ↔ Museum and Math. Check the floor label, raised nameplate and casing separately. Signs must stay out of the arch and rug; a wall must still block movement. | Verify both alley approaches to Science/Library, and walk or click-to-move through each applicable arch. Check centered and off-center approaches. Verify window walls remain blocked and the unlocked reading-nook arch, Hoot and bookshelf arrival still work. |
| Rooms picker | Open, dismiss without moving, then jump Gallery → Languages → Main Hall and try quick successive jumps. Controls should respond immediately, with no overlay left behind. Repeat with iOS Reduce Motion enabled before loading: no arrival fade. | Use Tab/Enter to open and select, Escape to dismiss, then resume movement and interact with the expected teacher. Repeat with macOS Reduce Motion enabled before loading. The picker should still land in the same place and face the same direction as before. |
| Preserve the school | Open Mira's existing camera-free activity, view a reward and reopen the bookshelf. Repeat with one teacher hidden; the room should remain accessible without that teacher appearing. | Confirm family sign-in, persisted reading/progress, reward history and existing activities with the test learner. Check touch and keyboard results separately before considering any rollout. |

Not verified in this pass: runtime, build/typecheck/lint, automated tests, visual appearance, GPU performance, actual device input, or live behavior. Source and Git diff only. No deployment.

## Exact verification commands (proposed, not executed)

Run these from the isolated checkout **only after approval**. Node and npm executables and Google Chrome and Safari apps were found on the Mac, but tool versions and runtime compatibility were not checked. The project requires Node 20.10 or newer. This checkout has **no `node_modules`**. The default Playwright cache has no installed browser binaries; use the existing Chrome via the documented channel option rather than downloading Chromium for this pass.

```sh
# One-time install only when approved.
npm ci --no-audit --no-fund

# Static and focused unit checks.
npm run typecheck
npm run lint
node --import tsx --test --test-reporter=spec tests/unit/campus.test.ts tests/unit/reading-nook.test.ts tests/unit/seating.test.ts tests/unit/book-arrival.test.ts tests/unit/teacher-registry.test.ts

# Mac and phone-sized Chromium tests, with a fresh local preview server.
CI=1 E2E_PORT=4180 PLAYWRIGHT_CHANNEL=chrome PLAYWRIGHT_SAFE_ARTIFACTS=true AI_HELPER_URL= LANGUAGE_CAMERA_PREVIEW=0 npm run test:e2e -- tests/e2e/campus.spec.ts tests/e2e/reading-nook.spec.ts tests/e2e/seating.spec.ts tests/e2e/teacher-registry.spec.ts tests/e2e/language-corner.spec.ts

# Standard manual preview on the Mac: http://127.0.0.1:4173
AI_HELPER_URL= LANGUAGE_CAMERA_PREVIEW=0 npm run build
OPENAI_API_KEY= ANTHROPIC_API_KEY= PORT=4173 npm run preview
```

- **Install:** `npm ci` uses the lockfile's npm registry packages and runs dependency lifecycle scripts (including esbuild setup and platform-applicable optional packages). It writes `node_modules`; no browser or ASL model download is part of the proposed standard verification.
- **Static/unit checks:** TypeScript checks without emitting. The lint script reads source for layering and privacy rules and invokes local Prettier in check mode. Node's test runner loads TypeScript through local `tsx`; the focused campus tests use synthetic scene/input state. These commands have no configured remote service.
- **Browser tests:** `test:e2e` rebuilds `dist-e2e/` via esbuild and launches Playwright using existing Chrome, on desktop and an emulated Pixel 7. The harness serves only `127.0.0.1:4180` in `--e2e` mode, which does not start the AI helper. The selected fixtures use local, synthetic data. The harness uses reduced motion so it is not a visual approval of the ordinary-speed transition; it is also not iPhone Safari. The standard language build skips the optional camera test. The suite can still write explicit fixture screenshots locally.
- **Manual preview:** `npm run build` recreates `dist/` from the app and checked-in static assets. It does not deploy or fetch a model. `npm run preview` serves it on Mac loopback only; normally it may start the optional helper if API keys are configured. The explicit blank keys prevent that, including keys from dotenv files. Leave parent AI, sync and camera off and use a fresh browser profile with fictional data.
- **Physical iPhone:** The repo preview binds to the Mac's loopback, which the phone cannot reach. If a temporary trusted private-LAN preview is explicitly approved, stop it when done and use the *standard* static build with dummy records only: `python3 -m http.server 4174 --bind <Mac-private-LAN-IP> --directory dist`, then open `http://<Mac-private-LAN-IP>:4174/` from Safari on the same network. Replace the placeholder before entering the command. This exposes only the build directory to the local network and lacks the repo server's policy headers. It is for visual and touch QA only: no real accounts/data, AI, sync, or camera. With no LAN preview approval, use Mac Safari's portrait responsive mode as a baseline and leave physical iPhone verification open.
