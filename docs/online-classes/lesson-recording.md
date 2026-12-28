# Lesson recording in the teacher's browser

For the service of independent teachers only (`app.product.mode=STUNDO`), behind `BROWSER_RECORDING_ENABLED`.
The teacher's browser draws the boards and cameras into one 1280x720 picture, mixes the sound and encodes it with
`MediaRecorder`. Parts go straight to a private S3 bucket through presigned URLs; the backend only signs them and
checks with the storage what arrived. LiveKit Egress and server transcoding are never used.

## Switching it on

1. Railway: create a private Storage Bucket `lesson-recordings` in the region of the backend.
2. Variables of the service backend (take the values from the bucket's Credentials tab, as references):

| Variable | Value |
| --- | --- |
| `CLASS_ARTIFACT_STORAGE_ENDPOINT`, `_REGION`, `_BUCKET`, `_ACCESS_KEY`, `_SECRET_KEY` | from the bucket |
| `CLASS_ARTIFACT_STORAGE_PATH_STYLE` | `true` when the bucket shows path-style addresses, else `false` |
| `BROWSER_RECORDING_ENABLED` | `true` |
| `BROWSER_RECORDING_ALLOWED_ORIGINS` | address of the site, e.g. `https://site.example` (comma separated) |
| `BROWSER_RECORDING_RETENTION_DAYS` | default 7 |
| `BROWSER_RECORDING_TEACHER_LIMIT_MB` / `_PLATFORM_LIMIT_MB` | default 10240 / 102400 |
| `BROWSER_RECORDING_VIDEO_KBPS` / `_FPS` | default 900 / 12 |

3. Variable of the service frontend: `RECORDING_CSP_ORIGINS` = the origin the upload addresses start with
   (path style: the endpoint; otherwise `https://<bucket>.<endpoint host>`).
4. On start the backend adds the CORS rule (GET, HEAD, PUT for the allowed origins). If the log says that this failed,
   add the same rule in the bucket's settings.

Per teacher (tariff): `lesson_recording_settings.retention_days` and `.quota_bytes` override the defaults.
Switching off: `BROWSER_RECORDING_ENABLED=false`. Expired videos are then still deleted by the nightly retention run.

## Behaviour worth knowing

- Automatic by default. Each teacher can switch that off in the settings or in the room and then presses "Начать запись". The teacher is
  responsible for any further consent (for example parents); the site does not ask the teacher to confirm it.
- Nothing is recorded until every pupil in the lesson agreed. A newcomer pauses it, a "no" ends and saves it.
- Unsent parts and the last seconds wait in IndexedDB; after a reload the next page finishes them ("part 1, part 2").
  If the browser never returns, the server closes the upload after 12 hours with what arrived.
- The first part is uploaded once more at the end with duration and index, otherwise players cannot seek.
- Recordings are for the teacher; pupils see one only after the teacher opens it.
- Not in the picture: generated mini apps in iframes, chat and panels. In a hidden tab the picture may stand still.

## Checks

`npx playwright test --config=playwright.lesson-recording.config.mjs` needs the local LiveKit server of
`classroom-audio-focus.yml`. `S3DirectUploadTest` also runs against a real S3 server when `S3_TEST_ENDPOINT` is set.
