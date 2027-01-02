// Who has the small sign with the microphone, see note.js: he alone. In the site he is signed in, and that was asked before the game
// began. By the open link everybody plays without an account: there a phone is his that he has paired once with a code of eight digits.
// Its secret lies in a cookie which no page can read, and whether it is right only the server knows. Everybody else finds one button
// in the settings that wants a code, and nothing more.
import { takers } from "./keypad.js";
import { KEY } from "./saves.js";

const LINK = "/api/v1/public/sever-notes", MINE = KEY + ".mic", DIGITS = 8;
const post = (path, body, ms) => fetch(LINK + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), ...(ms && globalThis.AbortSignal?.timeout && { signal: AbortSignal.timeout(ms) }) });
// What will never be taken, however often it is sent.
const NEVER = [400, 413, 415];

const base64 = (bytes) => new Promise((yes, no) => {
  const r = new FileReader();
  r.onload = () => yes(r.result.slice(r.result.indexOf(",") + 1));
  r.onerror = () => no(r.error);
  r.readAsDataURL(new Blob([bytes]));
});
const letter = async ({ mime, seconds, audio, info, save, pictures }) => ({ mime, seconds, audio: await base64(audio), info, save, pictures: await Promise.all(pictures.map(base64)) });

const byLink = async (note) => {
  const r = await post("", await letter(note), 90000);
  if (r.status === 201) return true;
  if (NEVER.includes(r.status)) return false;
  throw new Error("note " + r.status);
};
// With his sign-in, as everything else of the site.
const bySite = async (note) => {
  const { request } = await import("../src/api/client");
  try { await request("POST", "/sever-notes", await letter(note), 90000); return true; } catch (e) { if (NEVER.includes(e?.status)) return false; throw e; }
};

// make: brings the sign. null as long as this is not his phone.
let sign = null, make = null;
// He switches it off before he hands his phone to somebody else. It stays off until he switches it on again.
const OFF = KEY + ".mic.off";
const isOff = () => { try { return !!localStorage.getItem(OFF); } catch { return false; } };
const putOff = (on) => { try { if (on) localStorage.setItem(OFF, "1"); else localStorage.removeItem(OFF); } catch { /* Storage may be blocked. */ } };
// For the settings: null where it is not his, otherwise whether it is there.
export const listens = () => (make ? !!sign : null);
export async function toggle() {
  const old = sign;
  putOff(!!old);
  if (!old) return make();
  sign = null;
  // What he is just saying still goes off.
  await old.end();
  old.away();
}
// Before the page is left, see start.js: null, or a promise that what he is just saying is put away.
export const end = () => sign?.end() || null;

const mark = (on) => { try { if (on) localStorage.setItem(MINE, "1"); else localStorage.removeItem(MINE); } catch { /* Storage may be blocked. */ } };
// Eight digits make this phone his, also on the start page, before there is a game, see open.js. done: what comes after the right ones.
export function offer(done = () => {}) {
  takers.set(DIGITS, async (code) => {
    let r;
    try { r = await post("/pair", { code }, 15000); } catch { return { ok: false, line: "Нет связи. Попробуйте ещё раз" }; }
    if (!r.ok) return { ok: false, line: r.status === 404 ? "Код не подошёл" : r.status === 429 ? "Много попыток. Подождите час" : "Не получилось. Попробуйте ещё раз" };
    takers.delete(DIGITS);
    mark(true);
    putOff(false);
    await done();
    return { ok: true, line: "Микрофон включён" };
  });
}

// game: its module, for what it says of itself. open: by the open link.
export async function begin(game, open) {
  const give = async (send) => {
    make = async () => { const { createNote } = await import("./note.js"); sign ??= createNote({ now: () => game.now(), send }); };
    if (!isOff()) await make();
  };
  if (!open) return give(bySite);
  let his = false;
  try {
    const r = await post("/me", {}, 15000);
    if (!r.ok) throw new Error("me " + r.status);
    his = (await r.json()).paired === true;
    mark(his);
  } catch {
    // No net just now. It was his phone the last time, so what he says waits until there is one.
    try { his = !!localStorage.getItem(MINE); } catch { /* Storage may be blocked. */ }
  }
  if (his) return give(byLink);
  offer(() => give(byLink));
}
