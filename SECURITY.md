# Security Audit & Hardening

Defensive security audit of MC-School (React/Vite frontend, Spring Boot API,
PostgreSQL/Flyway, Spring Security + JWT, Docker deployment). Scope was limited to
this repository and a locally-run instance; no external systems were tested and no
destructive testing was performed.

Tools used: **Gitleaks** (secret scan), **Trivy** (Docker image CVEs), **npm audit**
(frontend deps), and manual code review against the OWASP API Security Top 10 and
the access-control / sensitive-data / security-headers skills.

## Result summary

| Area | Verdict | Action |
|---|---|---|
| Role authorization (admin/teacher/student) | ✅ Sound | Class-level `@PreAuthorize` on every controller; self-scoped `/auth/me`, `/users/me/settings` |
| BOLA / IDOR | ✅ Sound | Service-layer ownership checks (`requireOwnedStudent/Card/Session`); cross-tenant access returns 404 |
| Mass assignment | ✅ Sound | Explicit DTO records; role/status/teacher set server-side; entities never bound from requests |
| JWT signing/verification | ✅ Sound + hardened | jjwt 0.12 blocks `alg:none`/confusion; **added guard against the committed default secret** |
| CORS | ✅ Sound | Config-driven allowlist (no wildcard), no credentials, explicit methods/headers |
| CSRF | ✅ Correct | Disabled: accounts are opened by bearer token only, never by a cookie. The game has two cookies, `sever_phone` (section 6) and `sever_save` ("Saved games without an account"). Both are `SameSite=Strict`, go to their own routes only and work with JSON only |
| Sensitive-data exposure | ✅ Mostly | No password hash / stack traces / user-enumeration; invitation-token handling documented below |
| HTTP security headers | ⚠️ Fixed | **Added full header set** to nginx + hardened API response headers |
| Committed secrets | ⚠️ Fixed | Only a dummy test key flagged; **added Gitleaks config + CI + JWT default-secret guard** |
| Dependency vulns (frontend) | ⚠️ Triaged | Non-breaking fixes applied; remainder are dev/build-time only (see below) |
| Docker image vulns | ⚠️ Fixed | **Bumped base images** (frontend 35→11 HIGH, both CRITICALs gone; backend 6→4) + non-root user |

## Findings and fixes

### 1. Committed default JWT secret (High) — FIXED
`application.properties` ships a working default `JWT_SECRET`. Since it is public in
the repo, anyone could forge admin tokens if a deployment forgot to override it. The
length check (≥32) did not catch a *known* value.
**Fix:** `JwtService` now detects the built-in insecure value; it logs a loud
`SECURITY WARNING` in dev and **refuses to start** when
`app.security.jwt.fail-on-insecure-secret=true` (set in `docker-compose.prod.yml`).
Covered by unit tests.

### 2. Missing HTTP security headers (Medium) — FIXED
The nginx-served frontend returned no security headers.
**Fix (`frontend/nginx.conf`):** `Content-Security-Policy` (script-src `'self'`;
inline styles allowed only for React style attributes), `X-Frame-Options: DENY`,
`X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`,
`Permissions-Policy`, `Strict-Transport-Security`, `X-XSS-Protection: 0`, and
`server_tokens off`. The API adds a locked-down CSP (`default-src 'none'`) and
`Referrer-Policy` via Spring Security. Verified live — all headers present, SPA and
login still work.

### 3. Docker base-image vulnerabilities (Medium) — FIXED
Trivy (HIGH/CRITICAL, fixed-only) on the built images:
- Frontend `nginx:1.27-alpine` → **`nginx:1.29-alpine`**: 35 → **11** HIGH, 2 CRITICAL → **0**.
- Backend `eclipse-temurin:21-jre` → **`eclipse-temurin:21-jre-alpine`** + **non-root user**: 6 → **4** HIGH.
Residual HIGHs are upstream base-image packages; the CI Trivy job reports them so
they are picked up as base images are refreshed.

### 4. Frontend dependency advisories (Low) — TRIAGED
`npm audit` reported 5 (1 high, 4 moderate). `npm audit fix` (non-breaking) applied.
The remainder require major bumps and affect **dev/build-time only**, not the
deployed static bundle:
- **esbuild/vite** dev-server advisory → only affects `npm run dev`; production is
  static files served by nginx.
- **react-router** open-redirect needs attacker-controlled `<Link>` targets, which
  this app never renders; the SSR-hydration issue does not apply (client-only SPA).
Recommendation: bump vite and react-router at a planned major-version upgrade.

### 5. Secret scanning (Low) — FIXED / hygiene
Gitleaks flagged one item: a **dummy HS256 key in `JwtServiceTest`** (false positive).
**Fix:** `.gitleaks.toml` allowlists test fixtures and documented `*.example`
placeholders. A ready-to-use CI pipeline is provided at **`ci/security-scan.yml`**
(Gitleaks + npm audit + Trivy); to activate it, move it to
`.github/workflows/security-scan.yml` — that requires pushing with a token that has
the `workflow` scope, or adding the file via the GitHub web UI.

### 6. Spoken notes of the owner about his game (sever/notes)
The owner can record what he does not like while he plays. Nobody else has the button and nobody else can send. Whoever
holds his paired phone, or sits where he is signed in, has it too: it is red and counts while it listens, and he can switch
it off in the settings before he hands the phone over.
- `POST /api/v1/sever-notes`: signed in, the same check as the private racing game, 404 for every other account.
- `POST /api/v1/public/sever-notes` (and `/pair`, `/me`): for the open link of the game, which has no accounts. A phone
  is paired once with a code of eight digits (24 hours, works once, only the newest one is good). In the life of a code
  5,000 tries are looked at, from everybody together: behind the proxies an address is either shared or made up. That is
  one chance in 20,000, and a new code begins the count again. The phone gets the cookie `sever_phone`: 256 random bits, `HttpOnly`, `Secure`, `SameSite=Strict`, sent
  to this path only, 400 days. Without it: 404 before the body is read.
- `POST /api/v1/public/sever-notes/reader/*`: the developer's side, header `X-Sever-Reader`, compared in constant time
  with the SHA-256 in `app.sever.notes-reader` (`SEVER_NOTES_READER`; empty switches reading off). The key is not in the
  repository. To change it, set the hash of a new one.
- Codes, cookies and the key are stored as SHA-256 only and never stand in an address or a log.
- Limits: 4 MB for a request, 2 MB of sound, 60 notes an hour, 300 notes or 300 MB kept, done ones 30 days.
- To take back every phone: `/reader/phones/forget`. To delete a note at once: `/reader/drop`.
- `Permissions-Policy` allows the microphone for `/sever/index.html` and `/sever/play/` of this origin only.

## Accepted residual risks (documented, not changed)

- **Invitation token in the create-account response / dev logs.** The token is
  returned only to the authenticated admin/teacher who created the account (over
  HTTPS) and is logged only by the dev-only `LoggingNotificationService` (when email
  is disabled). Recommendation: once SMTP is enabled in production, stop returning
  the token in the API/UI.
- **No login rate limiting.** Brute-force protection (e.g. per-IP throttling or
  lockout) is not implemented. Recommended before a large rollout; put the API
  behind a rate-limiting reverse proxy or add a filter.
- **Local-dev default DB credentials** in `application.properties` / `compose.yaml`
  are intentional and overridden by env vars in `docker-compose.prod.yml`.

## Saved games without an account

The survival game keeps a copy of a saved game on the server (`sever/saves`, V165), so that it is not lost with
the browser of a phone.

- `POST /api/v1/public/sever-saves/new`, `/put`, `/look` and `/get` are open, exactly these four. The secret of a
  save is a code of twelve random digits (`SecureRandom`). It travels in the body of a POST or in the cookie, never
  in an address. The database knows only its SHA-256. Refusals are fixed texts: no code and no part of a game gets
  into a refusal, an error or a log.
- Nothing is counted by address: behind the proxies an address is either shared by all visitors, and then one child with
  wrong codes would lock everybody out, or made up. For everybody together: 600 new saves and 20,000 writes an hour, 5,000
  wrong codes in 24 hours (for each save that is one chance in 180 million a day). For one save: 240 writes and 600 reads
  an hour. After the last wrong code a typed code is refused as well when it is right. Whoever plays goes on all the same:
  the cookie carries a seal behind the code (HMAC, the key is made anew at every start), so he is not guessing.
- A save is only overwritten by somebody who names its newest version, `force` or not. Six older versions are kept, and the
  one that had come furthest. How one of them is brought back by hand stands in the migration V165.
- A save has at most 96 KB, a longer body is not read to its end. New ones are refused (503) from 50,000 saves or 1 GB on,
  every write from 2 GB on: the disk belongs to the whole school. What nobody has touched for 540 days is deleted.
- `GET` and `PUT /api/v1/sever-save` are for the account of the owner, everybody else gets 404.

**What the cookie changes.** `sever_save` holds the code of a save and its seal: `HttpOnly`,
`Secure`, `SameSite=Strict`, `Path=/api/v1/public/sever-saves`, 400 days. It signs nobody in, and a browser sends it
to no other route. CSRF protection can stay off, because the cookie alone only reads: `put` wants the code in the
body. Another site can not read the answer (no CORS credentials), and it can not even ask: the routes take nothing
but JSON, for which a browser asks first, and that question is refused.

**What comes out of a save.** Anybody can hand over a game with its code, so the game believes nothing of it:
`frontend/sever/honest.js` turns every value into what it has to be before the game reads it. No text in it can hold a
sign that begins a tag, and none but the name of the hero one that ends an attribute: a name keeps its apostrophe and its
quotes, and every place that shows it writes it as text. The tests open every window of the game with such a name.

**What remains.** Whoever gets to see a code can read and overwrite this one game. A script can use up the new saves and the
writes of an hour or the wrong codes of a day for everybody: then copies come later and typed codes have to wait. No game is
lost by that, it lies in the browser in which it is played. SHA-256 hides twelve digits from a glance, not from somebody who
has the database and tries them all. The text of a game is stored as it came.

## Running the scans yourself

```bash
# Secrets (Docker, no install needed)
docker run --rm -v "$PWD":/repo ghcr.io/gitleaks/gitleaks:latest \
  detect --source /repo --config /repo/.gitleaks.toml --redact -v

# Frontend dependencies
cd frontend && npm audit

# Docker images (build first, then scan)
docker build -t mcschool-backend ./backend && docker build -t mcschool-frontend ./frontend
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy:latest \
  image --severity HIGH,CRITICAL --ignore-unfixed mcschool-frontend
```
