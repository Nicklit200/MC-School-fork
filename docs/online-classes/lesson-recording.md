# Lesson recording in the teacher's browser, stored in Google Drive

The teacher's browser draws boards and cameras into one 720p picture, mixes the sound, encodes it with
MediaRecorder and sends it straight to Google Drive. Our server keeps metadata only. No LiveKit Egress, no
transcoding, no object storage of ours.

## Where the videos go

- **School site:** an administrator connects one Google account on "Запись уроков" (`/admin/recordings`).
  Folders: `Mindcrafti / Recordings / <teacher> / <year> / <month>`. Teachers never get the token.
- **Service for independent teachers:** every teacher connects their own Google Drive in the settings.
  Folders: `Lesson recordings / <year> / <month>`. Their videos use their own space.

The site asks Google for the scope `drive.file` only: it sees nothing in a Drive but the files and folders
it made itself. Files are private to the owner of the Drive; nothing is shared.

## When a lesson is recorded

All of these together, and everything is off at first:

1. `BROWSER_RECORDING_ENABLED=true` on the backend (the server's gate; default false).
2. School site: the administrator's general switch. (Not used with own Drives.)
3. The teacher is allowed: by the administrator on the school site, by the teacher with an own Drive.
4. A Drive is connected and has at least `BROWSER_RECORDING_MIN_FREE_MB` (1024) free.
5. Everyone in the room has a consent noted by the teacher (settings, "Согласие учеников").
   A person without one keeps the recording from starting, and ends a running one (it is saved up to there).

With all of that a recording starts by itself with the first pupil, unless the teacher switched
"Начинать запись автоматически" off; then the button starts it. Everybody sees "Урок записывается".
The teacher can stop (saved) or cancel (deleted) at any time; the lesson goes on.

## How the upload works

1. `POST .../browser-recording`: the server takes a file id (`files.generateIds`), makes the folders, and
   opens a resumable upload session with the Drive owner's token and the browser's `Origin`.
2. `GET .../target`: the server asks the session how many bytes Google holds and tells the browser the
   session address. That address can write this one file and nothing else; no token leaves the server.
3. The browser sends pieces in order (`PUT`, `Content-Range`, multiples of 256 KiB, about 8 MiB each).
   Pieces wait in IndexedDB until Google confirmed them, so lost internet or a reload loses nothing.
   After any failure the browser asks `target` again and goes on from Google's own count.
4. `POST .../complete`: the server asks Google again and only then calls the recording saved.
5. A browser that never comes back: after 12 hours the server closes the session with what arrived
   (it needs no token for that); the video simply ends earlier and is marked incomplete.

## Watching and deleting

Videos open in Google Drive (its player can jump and change speed). The administrator's page lists all
recordings of the school with links to watch and download, and deletes the file together with the entry.
An independent teacher has the same on the lesson page for their own Drive. Nothing is deleted by a timer.

## Setting up

- Backend: `GOOGLE_CALENDAR_OAUTH_CLIENT_ID`, `GOOGLE_CALENDAR_OAUTH_CLIENT_SECRET`,
  `GOOGLE_CALENDAR_OAUTH_REDIRECT_URI` (the OAuth client the calendar connection already uses; the Drive
  is connected through the same redirect address). In the Google Cloud console the scope
  `https://www.googleapis.com/auth/drive.file` belongs on the consent screen. A second deployment needs
  its own redirect address registered there.
- Backend: `BROWSER_RECORDING_ENABLED`, optional `BROWSER_RECORDING_MIN_FREE_MB`, `_VIDEO_KBPS` (900),
  `_FPS` (12), `_ALLOWED_ORIGINS` (further site origins besides `FRONTEND_BASE_URL`).
- Frontend: nothing. The page may talk to `https://www.googleapis.com` (CSP `connect-src`).
- Tables: `V162__lesson_recordings_in_google_drive.sql`.

## Limits known today

- The file is the stream as the browser recorded it. An MP4 shows its length everywhere; a WebM
  (Firefox) shows it only after a player has read to the end. Google Drive's own player is not affected.
- Checked with Chromium against a local stand-in for Google. Not yet checked: a real Google account,
  Safari on iPad and iPhone, Firefox, Edge, a lesson of 45 to 90 minutes.
- When the Drive is disconnected, saved videos stay in it and their entries can no longer delete the file.

## Tests

`npx playwright test --config=playwright.lesson-recording.config.mjs` needs the local LiveKit server of
`e2e/livekit-audio.yaml`. Server rules: `BrowserRecordingIntegrationTest`, `BrowserRecordingOwnDriveIntegrationTest`.
