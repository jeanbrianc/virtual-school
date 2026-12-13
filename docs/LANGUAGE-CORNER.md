# Mira’s Language Corner

Mira is a silver fox at the Language Corner. Her lessons do not require an account beyond the classroom’s existing sign-in. They are practice, not curriculum placement, assessment, or a saved progress record.

- **ASL:** original, simplified illustrations and written cues for the manually spelled letters **L** and **I**. Either hand works. ASL has its own grammar, facial expressions, movement and signing space; this is two fingerspelled letters, not a general ASL course.
- **Spanish, German, Mandarin Chinese and French:** four useful starter expressions per language, then a short meaning match. Mandarin includes tone-marked pinyin. “Hear it” uses only a reported on-device voice in the requested language; unsupported browsers remain text-only. There is no microphone or server speech in this lesson.

Sources: [Cleary School for the Deaf’s alphabet chart, hosted by CDC](https://www.cdc.gov/hearing-loss-children-guide/media/pdfs/fingerspelling.pdf), [Gallaudet’s ASL overview](https://gallaudet.edu/university-communications/gallaudet-university-tips-for-reporters/), and [Google’s Hand Landmarker docs](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker?tab=Web). Drawings are original and reference the relevant letter shapes; they do not reuse chart or lesson imagery. A fluent Deaf ASL educator should review the teaching assets and the feedback before a family pilot beyond a private preview.

## Optional handshape preview

A normal build leaves camera feedback off; manual ASL practice still works. To prepare a local build:

```sh
npm ci
npm run prepare:language-camera
LANGUAGE_CAMERA_PREVIEW=1 npm run build
npm run preview
```

In the preview, visit Mira → ASL → Camera practice with a grown-up, enter the family PIN, and deliberately press **Start camera**. The build serves the pinned MediaPipe runtime and checksum-locked model from its own origin; no camera or model requests go to a CDN at runtime. Only the prepare script downloads the model. The model binary is not committed. The dependency’s Apache-2.0 license is recorded in the package metadata; confirm model redistribution terms before hosting a pilot.

The camera never feeds the AI teacher, sync, the microphone, storage, or an upload API. Feedback is a tentative local estimate for two static handshapes against mirrored or unmirrored hands. Several frames must agree before it says a shape looks like a match. It does not check palm direction, movement, facial grammar, or signing fluency. A frame, landmark array, and tentative result never enter classroom learning records. Stop/leave/close and switching tabs release the captured tracks; simulated input is used for lifecycle tests and it is not an accuracy benchmark.

Mac camera and real iPhone Safari still need a consented hardware check with no child data in logs. Test left/right hands, close and change languages, permission denied, background/foreground, and lighting/distance variation. If the camera or model cannot start, the diagram and spoken-language lessons still work.

## Production release boundary

Do not enable the local experiment flag in the normal deploy. AWS currently sends `Permissions-Policy: camera=()` on the classroom document and does not allow Wasm compilation via CSP. The existing classroom document cannot delegate a denied camera capability to an iframe. A possible route is a dedicated, authenticated top-level camera document with camera limited to the same origin, microphone denied, same-origin model assets, and a narrow `script-src 'self' 'wasm-unsafe-eval'` for that document only. Keep all other classroom response policies unchanged; review the deployed infra separately before enabling any hosted version.

Run `npm run check` for static/unit validation. For a browser test with a generated, non-person camera stream: `LANGUAGE_CAMERA_PREVIEW=1 npm run test:e2e -- tests/e2e/language-corner.spec.ts` after model preparation. Neither desktop-device emulation nor a blank synthetic stream establishes that Safari or real handshape recognition is ready.
