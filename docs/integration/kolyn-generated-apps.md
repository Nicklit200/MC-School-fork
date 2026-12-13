# Kolyn Interactive Studio: generated apps

Kolyn can write a complete interactive mini app (HTML, CSS, JavaScript, SVG, Canvas, WebGL) for a free-form teacher request. There is no template behind it: the model designs the explanation, the controls and the logic. The older PDF and interactive-construction formats are unchanged.

The feature is behind a flag and is on only for the school owner by default.

## Flow

1. The teacher writes or dictates a request. The existing single dialogue call (`AiLessonPilotService.kolinDialogue`) decides between text, PDF, a built-in construction and, when the flag is on for this teacher, `generate_app` or `edit_app`. No separate classification request exists.
2. `KolinGeneratedAppService.start` stores a `GENERATING` version and runs one separate provider call (`kolinGeneratedApp`) on a bounded executor with its own output limit. The chat reply has type `app` and carries only the version id.
3. The server checks the structured result (`KolinGeneratedAppSpec`): sizes, allowed libraries, state schema, initial state against the schema, required selectors, and a short list of static lints. A failure is sent back to the model with the diagnostics, at most `MAX_REPAIRS = 2` times.
4. The teacher's browser starts the app in the sandbox off screen (`validate.ts`) and reports the result: boot, runtime errors, loop guard, heartbeat, required elements, visible content, layout overflow, navigation attempts. A failure triggers the same bounded repair. After the limit the version is `INVALID` or `FAILED` and the teacher sees a plain message.
5. Only a `VALID` version shows **Open**, **Add to [pupil]**, **To the shared board** and **Do not add**. Nothing is added without that click. Technical validation says nothing about mathematical or teaching quality; the teacher's review is the gate.
6. `place` appends one blank A4 page to the chosen workbook and writes one annotation `ADD` of kind `app`. The operation id is derived from version, target and request id, so repeated or concurrent confirmations create one object.
7. Editing ("make it simpler", "switch to German") creates a new version of the same app. The model receives the previous source. A stored version never changes: a database trigger rejects updates of source columns.

## Kolyn Quick, Studio and Advanced

Behind its own flag (`KOLYN_QUICK_TEACHER_IDS`, owner only by default) Kolyn picks one of three tiers. Without the flag everything above is unchanged.

| Tier | What is generated | Limits (defaults) | Checked by |
|---|---|---|---|
| Quick | a declarative scene (JSON, no code) | 8192 output tokens, effort medium | server checks and optional visual review |
| Studio | HTML, CSS and JavaScript | 20 000 output tokens, effort medium | server lint plus sandbox run |
| Advanced | the same generator, for 3D, WebGL and simulations | 48 000 output tokens, effort medium | server lint plus sandbox run |

Routing (`KolinTaskService`, `KolinGeneratedAppService.quick`):

- A clearly worded wish for an interactive explanation (`asksForInteractive`), or a short instruction right after a scene (`looksLikeSceneEdit`), goes straight to one Quick request (`AiLessonPilotService.kolinQuickScene`). There is no separate intent call. The answer has a mode: `scene`, `patch`, `studio`, `advanced` or `other`.
- `scene`: validated by `KolinQuickSceneSpec.canonical`, stored and marked `VALID` in the same request. `patch`: bounded JSON Pointer operations on the previous scene, then the same validation; the result is a new immutable version with the previous one as parent, and the earlier card stays usable (that is the undo).
- `studio` / `advanced`: the existing generator starts in the background with that tier's limits. `other`: the normal dialogue routing continues.
- An invalid scene gets one repair request; a second failure, or an answer that does not fit the Quick limit, is written as a Studio app instead.
- Ambiguous messages still go through the dialogue call. When it answers `generate_app`, Quick decides the tier.
- Neither Quick nor the app generator receives the chat history, the roster or the transcript: only the teacher's request, the previous scene or app for an edit, and `teachingMethods` if configured.

Scene format (`KolinQuickSceneSpec`): `look` (stage theme `light`, `paper`, `sky`, `night` or `chalk` plus an accent colour for the controls; the model picks them per topic, a missing or unknown look is drawn as `light`), `view` (world coordinates), `vars` (slider, stepper, input, toggle, choice, hidden; optional play button), `defs` (computed values), `items` (point with dragging, line, rect, circle, sector, polygon, ngon (a regular polygon, exact by construction), area (the region between a function and a base line), plot, curve, numberline, text, formula) with colour, fill, opacity, visibility condition, a turn about a pivot, and one- or two-index repetition; a scene with shapes and no function plot is always drawn with equal axes, `buttons` (assignments), `steps` and `checks`. There are no topic templates; the model composes these primitives.

Expressions are a numbers-only language (arithmetic, comparisons, `? :`, a fixed function list). The server parses each one (length 200, 120 nodes, depth 24) and refuses unknown names. The engine `public/kolyn-runtime/v1/lib/kolyn-scene.js` parses them again into closures: there is no `eval` or `Function`. Limits: 12 vars, 24 defs, 60 items, 400 instances per item and 1500 per frame, 240 samples per curve, 6 buttons, 10 steps, 4 checks, 40 000 characters.

A scene is stored as an ordinary generated app source whose only script is `KolynScene.mount(Mindcrafti, <scene JSON>)`, written by the server. The engine is loaded as the pinned local library `scene` inside the same sandboxed runtime, so boards, state sync, snapshots, PDF export and access rules are the generated-app code path with no second implementation. Its state is the vars plus `step`.

In the Kolyn thread a scene runs right inside the message (`KolinAppCard`, `fluid` frame) with a fullscreen button; code apps keep the separate preview. Status polling starts at 0.7 s and falls back to 2.5 s.

Measurement against the real model: `KolinQuickLiveModelTest` (needs `KOLYN_LIVE_API_KEY`, never runs in a normal build) sends the fifteen acceptance requests and writes `target/kolyn-quick-live/report.md`.

## Kolyn Kit: the library for generated code

Studio and Advanced apps are asked to build on `public/kolyn-runtime/v1/lib/kolyn-kit.js` (library `kit`, global `Kolyn`). It is trusted local code loaded inside the same sandbox; it adds no capability and shares the look of Quick scenes (the themes and styles come from the scene engine, which `kit` loads together with KaTeX).

- `Kolyn.app(Mindcrafti, {hint, theme, accent})` builds the layout. `app.board({...})` is a stage in world coordinates with the same shapes as scenes plus arcs, angle marks, free paths and draggable handles (visible or hidden over any shape).
- Controls (`slider`, `stepper`, `toggle`, `choice`, `input`, `steps`, `check`, `button`, `note`, `reset`) are bound to keys of the synchronised state, so teacher and pupil stay in step without code.
- `app.loop(...)` with `playButton()` is a local simulation clock: fast values live in `local`, shared parameters in the state.
- With the kit `html` and `css` may be empty and the model writes the logic only (the prompt carries the API and one example, which the browser suite runs as written). Anything the kit lacks is still plain HTML, CSS, Canvas or Three.js next to it.

### 3D, formulas and what the prompt forbids

- `app.space({distance, target, yaw, pitch, keys})` (libraries `["three", "kit"]`) is a ready 3D stage: orbit in every
  direction including from below (pitch -89..89), pinch and wheel zoom, optional sync of the view through state keys,
  and helpers `solid`, `face`, `mesh`, `segment`, `arrow`, `path`, `point`, `label`, `grid`, `handle` (a point dragged
  along an axis or in the screen plane). Generated code no longer writes its own rotation.
- `app.math(...)` typesets formulas under the stage with KaTeX; text between `$` signs in notes, steps, check
  questions and 3D labels is typeset too. The prompt requires `\frac` and subscripts instead of `/` and `Sосн`.
- Questions to the pupil ("predict", checks, tasks) are generated only when the teacher asked for a task.
- A request that says "3D", "объёмный" or "трёхмерный" skips the Quick routing request and goes straight to the
  Advanced generator (`KolinGeneratedAppService.asksForSolid`); a flat scene cannot show a body in space.

### Writing over an app on the board

While a writing tool is active (`inkOver` on `BoardApp`), the app frame takes no pointer: strokes go to the board and
are drawn above the app, because the ink canvases of the stage are lifted over the app frames (`z-index`, pointers
pass through). The hand tool, or the hand button in the app bar, gives the app back to the fingers. The PDF export
draws the app snapshot under the ink for the same reason. The sandbox of the frame is unchanged.

## Teaching plan and visual self-check

The structured response starts with a short design plan (discovery, visual, action, reference). It is part of the same generation call. Quick passes its plan to Studio or Advanced on escalation. The plan is excluded from executable source. The server independently evaluates numeric examples for scenes and patches as well as code apps with the bounded arithmetic parser. Checking example arithmetic cannot establish that the lesson is correct.

For an eligible unconfirmed VALID draft, the card waits before showing the interactive preview or placement buttons. A disposable offscreen sandbox starts with initial state only. It has no result, placement or board listeners. After the initial picture the runner exercises the first visible enabled range input at minimum, midpoint and maximum with input/change events. A host canvas combines the four pictures in a labelled grid. Without a usable slider or if extra captures fail, only the first image is sent. The existing POST /kolin/apps/versions/{id}/review accepts one JPEG under 1.5 million characters. No board image, chat history, roster, lesson title or student state is included.

- Each version has one atomic review claim. The reviewer compares the picture with the request and arithmetic examples. A wrong verdict with concrete findings can start a new immutable version. The corrected version is reviewed again. All technical and visual repairs share the two-repair budget. A Quick request with two successful repairs and three reviews uses six provider calls.
- The teacher sees a warning on an unresolved mismatch, capture failure or review error. After 135 seconds per review the card allows manual inspection. Explicit teacher placement is always required. Disabling review bypasses capture. Already placed versions are excluded.
- Review only samples the first range control. A missing slider, delayed animation, unusual layout, canvas controls, or a misleading app-produced raster can limit the verdict. The grid does not certify correctness.
- Usage includes generation, review and repairs. Reasoning is part of output. Configured rates take precedence. With no rates configured, new events for known Luna, Terra, Sol and Astra models use the Standard short-context token rates listed at https://developers.openai.com/api/docs/pricing on 2026-12-13. This estimate excludes explicit cache writes, special tiers, regional charges and discounts. If any call has unknown cost the app total is unavailable. Historical events are unchanged.

## Storage (V144)

| Table | Content |
|---|---|
| `kolyn_generated_apps` | app id, class, author, title |
| `kolyn_generated_app_versions` | version number, runtime version, libraries, html/css/js, SHA-256, initial state, state schema, checks, validation status and report, parent version, edit request, generation metadata |
| `kolyn_generated_app_placements` | version, target workbook, page, annotation operation id |
| `kolyn_generated_app_usage_events` | per provider call: purpose, model, tokens (input, cached, output, reasoning), estimated cost, duration, outcome and failure reason |

The board log stores only `{kind:"app", x, y, w, h, app:{versionId, state}}`. Source code is fetched once per version from `GET /api/v1/online-classes/{classId}/generated-apps/versions/{versionId}/source` by class participants, and is cached in memory.

## Sandbox

Generated code is untrusted. It never runs in the React app or on the server.

- The app runs in `<iframe sandbox="allow-scripts">` that loads the static page `/kolyn-runtime/v1/runner.html`. Without `allow-same-origin` the frame has an opaque origin: no cookies, no `localStorage`, no access to the parent DOM, no service worker, no same-origin requests with credentials.
- The response for `/kolyn-runtime/` carries its own CSP: `sandbox allow-scripts; default-src 'none'; connect-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'`, scripts, styles and fonts only from the school host, images and media only `data:`/`blob:`. `fetch`, XHR, WebSocket, beacons, remote images, scripts and styles are all refused by the browser. The page also refuses to start when it is not inside an opaque-origin frame.
- `Permissions-Policy` and the frame `allow` attribute deny camera, microphone, geolocation, clipboard, display capture, payment, USB, sensors and fullscreen. Popups, form submission, downloads and top navigation are not granted by the sandbox.
- Libraries are vendored and pinned (`three` 0.171.0, `katex` 0.19.1, `acorn` 8.14.0). `scripts/sync-kolyn-runtime.mjs` copies them from `node_modules` and writes `lib/manifest.json` with SHA-256; a unit test fails when files and manifest disagree. Nothing loads from a CDN.
- Host and app talk only over a private `MessageChannel` (protocol 1). The port is handed to the frame once, after checking `event.source`. Every message from the app is parsed by `parseRunnerMessage`: unknown types are dropped, state is checked against the stored schema, text is truncated, snapshots must be PNG/JPEG data URLs. The host accepts at most 40 messages a second and the runtime throttles state to one message per 80 ms.
- The app receives: its own source, the current state, a read-only flag and the interface language. It receives no names, ids, transcripts or tokens.
- Hang handling: user code is rewritten with an AST pass so every loop calls a guard that throws after 2 s in one synchronous run; a heartbeat lets the host detect a frozen frame and replace it with a "restart" panel; heavy work can use `Mindcrafti.compute`, which runs in a Worker the host can terminate. A second `load` of the frame (self navigation) stops the app.

API available to generated code: `Mindcrafti.root`, `Mindcrafti.state.get/set/subscribe/reset`, `Mindcrafti.reportResult`, `Mindcrafti.compute`, `Mindcrafti.readOnly`, `Mindcrafti.language`, and the globals `THREE` and `katex` when requested.

## Sync

State changes travel as annotation `UPDATE` operations with `targetOperationId` and `baseOperationId`. `OnlineClassAnnotationService.validateGeneratedApp` enforces:

- the version is `VALID` and belongs to this class;
- `ADD` and any change of position or size only by the host;
- an update keeps the same `versionId`, so state traffic cannot swap or change source;
- the state matches the stored schema (types, ranges, size);
- the base revision is the current one, otherwise the update is refused.

The client (`BoardApp`) debounces commits, slows down after a burst, rebases its own changed keys on top of a newer remote state and adopts the server state after repeated refusals. Remote state is applied without being echoed back. On reconnect the folded board log restores the latest state. No AI request is made after generation.

## PDF export

`exportBoardPdf` asks each app for a picture of its current state. The picture is drawn inside the sandbox (DOM, SVG, Canvas and WebGL with `preserveDrawingBuffer`) and returned as a PNG data URL. The host decodes it as an image and redraws it onto the page, so it is treated as an untrusted raster. If no picture arrives in time, the page shows a labelled placeholder with the app title. Sandbox flags are never relaxed for this.

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `KOLYN_GENERATED_APPS_TEACHER_IDS` | owner account id | comma separated teacher ids; `*` for everyone; empty or `off` disables |
| `KOLYN_QUICK_TEACHER_IDS` | owner account id | who gets Quick and the tiers; never wider than the flag above; `off` disables |
| `KOLYN_QUICK_MAX_OUTPUT_TOKENS`, `KOLYN_QUICK_REASONING_EFFORT`, `KOLYN_QUICK_TIMEOUT_SECONDS` | 8192, medium, 60 | Quick scene request |
| `KOLYN_STUDIO_MAX_OUTPUT_TOKENS`, `KOLYN_STUDIO_REASONING_EFFORT` | 20000, medium | Studio tier |
| `KOLYN_ADVANCED_MAX_OUTPUT_TOKENS`, `KOLYN_ADVANCED_REASONING_EFFORT` | 48000, low | Advanced tier |
| `KOLYN_VISUAL_REVIEW`, `KOLYN_VISUAL_REVIEW_MAX_OUTPUT_TOKENS`, `KOLYN_VISUAL_REVIEW_TIMEOUT_SECONDS` | on, 4096, 40 | visual self-check for teachers who have Kolyn Quick; `off` disables it |
| `KOLYN_APP_MAX_OUTPUT_TOKENS` | 48000 | output limit of the code generation call when the tiers are off |
| `KOLYN_APP_REASONING_EFFORT` | low | reasoning effort when the tiers are off |
| `KOLYN_APP_MODEL` | empty | optional model for scenes, code and visual review; empty means the Kolyn model |
| `KOLYN_APP_TIMEOUT_SECONDS` | 180 | provider timeout per request. A running generation touches its row every 15 s; a row quiet for 75 s (lost server, deploy) reads as FAILED |
| `KOLYN_APP_INPUT_PRICE_USD_PER_MILLION`, `KOLYN_APP_CACHED_INPUT_PRICE_USD_PER_MILLION`, `KOLYN_APP_OUTPUT_PRICE_USD_PER_MILLION` | page-analysis prices | cost estimate in the usage log |
| `VITE_KOLYN_RUNTIME_ORIGIN` | empty | optional dedicated origin for the runtime |

Limits: HTML 60 000, CSS 40 000, JS 120 000, total 200 000 characters; state 6000 characters, 40 fields, 600 nodes, depth 6, strings 500.

## Tests

- Kolyn Quick: `KolinQuickSceneSpecTest`, Quick cases in `KolinGeneratedAppIntegrationTest` and `KolinTaskServiceTest`, the scene group in `e2e/generated-apps.spec.mjs` (scenes from `backend/src/test/resources/kolyn-quick`), and the inline card test in `e2e/kolin.spec.mjs`.
- Backend: `KolinGeneratedAppSpecTest`, `KolinGeneratedAppIntegrationTest` (PostgreSQL), routing cases in `KolinTaskServiceTest`.
- Frontend unit: `generatedApp/protocol.test.ts`, `fold.test.ts`, `runtime.test.ts`.
- Browser: `npx playwright test --config=e2e/generated-apps.playwright.config.mjs` builds the app, serves it with the production headers and runs seven unrelated apps, hostile apps and a teacher/pupil pair against an in-memory server that mirrors the server rules.

## Known limits

- The kit prompt and the visual self-check have never met the real model here: whether the model uses the kit well, and how often the review is right or raises a false alarm, is unknown until it runs in production. A false alarm can trigger additional corrections and replace a good draft.
- Kolyn Quick has not been measured against the real model in this repository's CI: generation time, token use and how often the model picks each tier are unknown until `KolinQuickLiveModelTest` is run with a key.
- The quick-first rule is a keyword heuristic. A wrong guess costs one small extra request (`other`), never a wrong material.
- The scene language has no free dragging of arbitrary objects between slots, no time integration and no 3D: those requests are meant for Studio and Advanced.

- An iframe has no hard CPU or memory limit. The loop guard is best effort: it does not stop code hidden in strings passed to timers by name, extremely deep recursion or a very heavy single WebGL frame. On iPad Safari a frame usually shares the process with the page, so a heavy app can stall the lesson until the watchdog replaces it. This was not measured on a real iPad.
- The runtime is served from a path on the school host. Isolation relies on the opaque origin of the sandbox and on the runtime CSP. A dedicated origin (`VITE_KOLYN_RUNTIME_ORIGIN` plus `frame-src` in the main CSP) is the recommended next hardening step.
- CSP has no reliable directive for WebRTC in all browsers, and DNS prefetch is browser dependent. The app holds no secrets, so the realistic leak is the app's own state.
- The sandbox check runs in the teacher's browser and its report is trusted as a teacher action.
- The app result (`reportResult`) is shown locally and is not stored.
- Snapshot fidelity: web fonts, CSS filters and some pseudo elements may differ from the screen. Kolyn page review sees a placeholder instead of the app.
- Wheel and pinch gestures that start inside the app belong to the app, not to the board.
- "Clear my layer" and "clear all" by the teacher also remove the app object.
- Mindcrafti Teaching Intelligence is not connected yet. The hook exists: text in `KOLYN_TEACHING_METHODS` (empty by default, at most 8000 characters) is passed to the model as `teachingMethods` and the prompt tells it to build on those methods.
