// The game is never lost: a copy of it lies on the server, and a code of twelve digits leads to it from any other phone. Here are the
// rules without a screen: what is asked before the game starts, when the copy is renewed, and who wins when two phones have gone on.
// What he sees of it is in cloudwin.js. The code is the only key to a copy: it never stands in an address or in a log.
//
// Three things keep a game from going over another one. Every game carries its line with it, see lineOf(): so it is known which of two has
// come out of the other, whatever clocks and lost answers say. The server only ever overwrites the version that was named to it. And of
// several windows with the same game only the one that was opened last writes it down. What he gives up himself stays beside, see back().
import * as saves from "./saves.js";

const MINUTE = 60000, ROAD = "/api/v1/public/sever-saves/", CODE = /^\d{12}$/;
// So long the start waits for the server, with a game of his own here and without one. Then it begins with what it has.
export const PATIENCE = { mine: 2500, none: 4000 };
// No answer: so long it waits until it tries again.
export const AGAIN = [MINUTE, 2 * MINUTE, 5 * MINUTE];
// So long a single request may take. So soon after the start the first one goes out, so soon after something great the copy is renewed,
// and so far two renewals are apart at least.
const LIMIT = 15000, FIRST = 12000, MOMENT = 1500, APART = 15000;
// What may still go out while the page is being closed. Browsers allow 64 KB.
const LIGHT = 60000;
// Another window may still write down its last seconds before this one reads the game.
const LAST = 150;
// He stays here while somebody is still playing on the other phone: so many seconds of that are part of what he has decided against.
const MEANWHILE = 600;
// So many seconds of a game nobody would miss.
const LITTLE = 60;
// Everything he is told, a line at a time.
export const LINES = {
  kept: "Прогресс теперь хранится и на сервере", code: "Код для другого телефона: в настройках", other: "Игра открыта и на другом телефоне",
  newer: "Игра из новой версии, обновите страницу", none: "Такого кода нет", often: "Много попыток, попробуйте позже", away: "Нет связи, попробуйте ещё раз",
  mine: "Это код этой игры", bad: "Эту игру не открыть", window: "Игра открыта в другом окне",
};
export const returned = (i) => "Игра восстановлена: " + i.name + ", ур. " + i.level;

// He has really begun: the third step of the story, or five minutes. What came before nobody would miss, and it never goes to the server.
export const begun = (g) => (g?.step || 0) >= 3 || (g?.time || 0) >= 300;
// Two texts with the same sum are the same.
export function sumOf(text) {
  let a = 0x811c9dc5, b = 5381;
  for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = (Math.imul(b, 33) + c) | 0; }
  return [text.length, a >>> 0, b >>> 0].map((n) => n.toString(36)).join(".");
}
// Somebody may have turned the clock back meanwhile: then that is long ago as well.
const long = (from, to) => Math.abs(to - from) > MINUTE;
const random = (n) => Array.from({ length: n }, () => Math.floor(Math.random() * 36).toString(36)).join("");
const whole = (n) => Number.isInteger(n) && n > 0, digits = (v) => String(v ?? "").replace(/\D/g, ""), day = (v) => Date.parse(v) || 0;
const isObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);

// ---------- the line of a game ----------
// { k3f9ax7a2: 57, ... }: one entry for every page in which it was played, in this order, and how often it was written down there. The last
// one is this version itself. So a version is part of another one if that one knows its last entry. What is older than forty pages is
// forgotten: then he is asked once more than he would have to be.
const PAGES = 40, BROWSER = 5, FEW = 15, PAGE = /^[a-z\d=.]{6,40}$/;
export function lineOf(g, raw) {
  const all = Object.entries(isObject(g?.line) ? g.line : {}).filter(([k, n]) => PAGE.test(k) && whole(n)).slice(-PAGES);
  // From before there were lines: then the text itself is the name of the version.
  return all.length ? Object.fromEntries(all) : { ["=" + sumOf(raw)]: 1 };
}
export const headOf = (line) => Object.entries(line || {}).pop() || null;
export const holds = (line, head) => !!head && (line?.[head[0]] || 0) >= head[1];
// How often it was written down since the other one knew of it.
const fresh = (line, other) => { const [page, n] = headOf(line); return n - (other?.[page] || 0); };
const alike = (a, b) => !!a && !!b && a[0] === b[0] && a[1] === b[1];
// Everything that one of them contains.
const both = (...lines) => { const all = {}; for (const l of lines) for (const [k, n] of Object.entries(l || {})) all[k] = Math.max(all[k] || 0, n); return all; };

// What another phone has sent is never more than words, and no more of them than there may be.
const words = (v, n) => (typeof v === "string" ? v.slice(0, n).replace(/\p{C}/gu, "").trim() : "");
export const clean = (i) => ({ name: words(i?.name, 24) || "Выживший", level: Math.min(99, Math.max(1, Math.floor(i?.level) || 1)), title: words(i?.title, 60) });

// The rules of the game itself are large, and only needed when something has come from the server. They are loaded once, whoever asks first.
let book = null;
const load = () => (book ||= (async () => [await import("./inventory.js"), await import("./data.js")])().catch((e) => { book = null; throw e; }));
// Who that is, how far and in which chapter.
const infoOf = ([{ level }, { CHAPTERS, STEPS }], s) => clean({ name: s.look?.name, level: level(s).l, title: CHAPTERS[STEPS[s.step]?.chapter ?? CHAPTERS.length - 1].title });
// A game is looked at with the eyes of this version before it may take the place of anything. way: "good", "old": from before everybody has
// begun again, "new": from a version that this page does not know yet, "bad": no game at all.
export async function examine(raw) {
  let g = null;
  try { g = JSON.parse(raw); } catch { /* No text of a game. */ }
  if (!isObject(g)) return { way: "bad" };
  const rules = await load(), [inv] = rules, now = inv.fresh(), mark = "m" + Math.random();
  if (["v", "story", "begun"].some((k) => g[k] > now[k])) return { way: "new" };
  if (g.v !== now.v || !Array.isArray(g.bag)) return { way: "bad" };
  if (inv.outdated(raw)) return { way: "old" };
  // Whatever cannot be read becomes a new game there: then the mark is not on it.
  try { const s = inv.restore(JSON.stringify({ ...g, mark }), null); if (s.mark === mark) return { way: "good", game: s, info: infoOf(rules, s) }; } catch { /* Not even that. */ }
  return { way: "bad" };
}

// link: the open link, where nobody is signed in. Its cookie is a second way to the copy when the browser has thrown away everything else.
// The version in the cabinet lives under the same address and would take that cookie away from it, so it neither sends nor gets it: there
// the account of the owner does the same.
export function createCloud({ names = saves, link = saves.OPEN, store = () => localStorage, send = (...a) => fetch(...a), now = () => Date.now(), page = document, win = window } = {}) {
  // ---------- what this browser knows ----------
  // code, rev, head: the copy, the last version of it that this browser has seen, and which version of the game that was. over: the line of
  // what he has given up himself, his game may go over that. me: the name of this browser. at: when the copy was renewed, seen: when he
  // played here last, anew: he has begun again, bound: the code his account knows, told: what he was told already, skip: a copy nobody can
  // read, apart: a game that has nothing to do with the one the cookie leads to, left: the games he has given up, see back(), stayed: the
  // version he has decided against, as long as his own has not gone over it, bare: how far his game was when it got its line.
  let note = {}, blind = false;
  function read() {
    // What could not be written is only in the memory.
    if (!blind) try { const n = JSON.parse(store().getItem(names.CLOUD)); if (isObject(n)) note = n; } catch { /* Blocked, or nobody can read it. */ }
    return note;
  }
  function keep(o) {
    note = { ...read(), ...o };
    try { store().setItem(names.CLOUD, JSON.stringify(note)); blind = false; } catch { blind = true; }
  }
  const codeOf = (n) => (CODE.test(n.code) && whole(n.rev) ? n.code : "");
  function me() {
    const { me } = read();
    if (/^[a-z][a-z0-9]{4}$/.test(me)) return me;
    const own = "abcdefghijkmnpqrstuvwxyz"[Math.floor(Math.random() * 24)] + random(BROWSER - 1);
    keep({ me: own });
    return own;
  }
  // The game that lies here. Whatever cannot be read is none. handed: for this one there was no room, so it goes from hand to hand, see
  // place(), until another window has written down what came out of it.
  let handed = null;
  const gameOf = (raw) => { try { const game = JSON.parse(raw); return game?.v === 2 && Array.isArray(game.bag) ? { raw, game, line: lineOf(game, raw) } : null; } catch { return null; } };
  function here() {
    let kept = null;
    try { kept = gameOf(store().getItem(names.KEY) ?? store().getItem(names.LAST)); } catch { /* Blocked. */ }
    const given = handed && gameOf(handed);
    if (given && !(kept && holds(kept.line, headOf(given.line)))) return given;
    handed = null;
    return kept;
  }
  // The browser may be full. Then what was put aside goes, the oldest first, and the game itself stays.
  function put(key, text) {
    const box = store(), spare = [names.KEY + ".yard", names.LAST, names.OLD, names.BEFORE];
    for (;;) {
      try { return void box.setItem(key, text); } catch (e) {
        let k;
        do k = spare.shift(); while (k && (k === key || box.getItem(k) === null));
        if (!k) throw e;
        box.removeItem(k);
      }
    }
  }

  // ---------- the server ----------
  // Never more than one request at a time.
  let line = Promise.resolve(), cut = null, bank = null;
  const one = (f) => { const r = line.then(f); line = r.catch(() => {}); return r; };
  const rest = (ms) => new Promise((go) => setTimeout(go, ms));
  // null: no answer, or none that anybody can read.
  async function ask(path, body) {
    const stop = (cut = new AbortController()), timer = setTimeout(() => stop.abort(), LIMIT), text = JSON.stringify(body);
    try {
      const r = await send(ROAD + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: text, cache: "no-store", credentials: link ? "same-origin" : "omit", keepalive: new TextEncoder().encode(text).length < LIGHT, signal: stop.signal });
      return { status: r.status, got: [200, 201].includes(r.status) ? await r.json() : null };
    } catch { return null; } finally { clearTimeout(timer); }
  }
  const nothing = (r) => r?.status === 204 || r?.status === 404;
  // May this game go over that version? It has come out of it, or he has given it up.
  const over = (mine, head) => holds(mine.line, head) || holds(read().over, head);
  // What /get has answered. mine: the game that is played here, { raw, game, line }.
  function sift(r, mine) {
    if (nothing(r)) return { none: true };
    const { rev, at, data } = (r?.status === 200 && r.got) || {}, code = digits(r?.got?.code);
    if (!CODE.test(code) || !whole(rev) || typeof data !== "string" || !data) return null;
    const sum = sumOf(data);
    if (sum === read().skip) return { none: true };
    let game = null;
    try { game = JSON.parse(data); } catch { /* See weigh(). */ }
    const line = lineOf(game, data), head = headOf(line);
    // Also when an answer was lost on its way: what was sent has arrived, and this is his own.
    if (mine && over(mine, head)) { keep({ code, rev, head }); return { same: true }; }
    return { other: { code, rev, at: day(at), data, line, head, since: now() } };
  }
  // Where does this phone stand? null: no answer. none: there is nothing for it. same: the game here may go over what lies there.
  // other: another phone has gone on, or there is a game this phone knows nothing of.
  // mine: the game that is played here. Without one the other is fetched in any case.
  async function inquire(mine) {
    const code = codeOf(read());
    const seek = async (by) => {
      if (mine) {
        const r = await ask("look", by);
        if (nothing(r)) return { none: true };
        if (r?.status !== 200 || !whole(r.got?.rev)) return null;
        if (by.code && r.got.rev === read().rev && over(mine, read().head)) return { same: true };
      }
      return sift(await ask("get", by), mine);
    };
    const found = code ? await seek({ code }) : { none: true };
    if (!found?.none || read().apart) return found;
    return bank ? sift(await bank.look(), mine) : link ? seek({}) : found;
  }
  // May it take the place of what is here? Only what this version can read, and what somebody has really played. Over anything else the
  // game of this phone goes, and the server keeps the other one. What nobody can read is left alone: the game here gets a copy of its own.
  // own: all of the game here is in it, and there is nothing to ask. This browser has written it itself and has lost it since, because it
  // was full or the phone has gone out. Or the other phone was only opened for a moment.
  async function weigh(other, mine) {
    const seen = await examine(other.data);
    if (seen.way === "new") return { ...other, why: "new" };
    if (seen.way === "good" && begun(seen.game)) {
      const a = mine?.game, b = seen.game, time = b.time || 0, more = time - (a?.time || 0), { stayed } = read();
      if (a && stayed && holds(other.line, stayed.head) && time - stayed.time < MEANWHILE) { against(other, stayed); return null; }
      return {
        ...other, ...seen.info, time, why: a?.id && a.id === b.id ? "phone" : "found", behind: !!a && (a.xp || 0) > (b.xp || 0),
        own: !!a && more >= 0 && holds(other.line, headOf(mine.line)) && (other.head[0].startsWith(me()) || (more < 60 && a.xp === b.xp && a.step === b.step)),
      };
    }
    if (seen.way === "bad") keep({ code: "", was: other.code, skip: sumOf(other.data) });
    else keep({ code: other.code, rev: other.rev, head: other.head, over: both(read().over, other.line) });
    return null;
  }

  // ---------- several windows ----------
  // leaf: this page in the line of the game. Only the page that was opened last writes the game down: the others sleep until he comes back.
  // lies: what this page has written down last, or read. found: what lay here when the game was read. mute: where not even a name can be
  // written nobody knows who else is there, and then no window ever waits for another one. safe: up to which second of the game it has been
  // written down.
  let leaf = "", asleep = false, lies = null, found = null, mute = false, safe = 0;
  function claim() {
    leaf ||= me() + random(4);
    try { const box = store(), was = box.getItem(names.PAGE); box.setItem(names.PAGE, leaf); mute = false; return !!was && was !== leaf; } catch { mute = true; return false; }
  }
  // Which window writes the game down, and what lies there.
  function look() {
    try { const box = store(); return [mute ? leaf : box.getItem(names.PAGE), box.getItem(names.KEY)]; } catch { return [leaf, null]; /* Blocked: nobody else is there. */ }
  }
  // Another window has begun. What he has done here in the last seconds belongs to the game it is about to read, unless it has written already.
  // Then only that stays beside what this window could not write down for a while, because there was no room.
  function sleep() {
    if (!on || asleep) return;
    const s = state || g.s;
    try {
      const raw = written(s);
      if (store().getItem(names.KEY) === lies) put(names.KEY, (lies = raw));
      else if (begun(s) && (s.time || 0) > safe + MINUTE / 1000) aside({ raw, line: s.line });
    } catch { /* No room. */ }
    doze();
  }
  function doze() { asleep = true; if (!page.hidden) g.say(LINES.window, 5000); }
  // He is here, in this window. Was another one opened after it? If nobody has written anything since, this one just goes on. Otherwise what
  // lies here is the newest game, and the page begins again with it. false: that is what happens now. Without the net it could not be loaded,
  // and nothing would be left of it: then it waits for his next tap.
  function awake() {
    const [owner, there] = look(), other = there && there !== lies ? stranger(there, g.s) : "old";
    // A page of the version before never says that it is there. What it has written counts as soon as somebody has played on in it.
    if (other !== "old" && (owner !== leaf || asleep || grown(other, g.s))) {
      asleep = true;
      if (win.navigator.onLine === false) g.say(LINES.away, 5000); else g.again();
      return false;
    }
    if (owner !== leaf) claim();
    asleep = false;
    return true;
  }
  // What lies here has not been written by this page. "old": all of it is in the game of this page as well, it comes from a page of the version
  // before, which knows nothing of all this. Otherwise the game itself, { raw, game, line }. Somebody may have played on in such a page: then the
  // line says nothing of it, but the clock of the game does.
  function stranger(raw, s) {
    try { const game = JSON.parse(raw), line = lineOf(game, raw); return holds(s.line, headOf(line)) && (game.time || 0) <= (s.time || 0) + LITTLE ? "old" : { raw, game, line }; } catch { return "old"; /* No game. */ }
  }
  // Is that a whole game, or more of this one than a few seconds? What comes from before there were lines says only how long it has been played.
  const grown = (o, s) => begun(o.game) && (fresh(o.line, s.line) > FEW || (o.game.time || 0) > (isObject(o.game.line) ? s.time || 0 : read().bare || 0) + LITTLE);
  // The text of the game. With every change it gets its next number, and that is put into the finished text: to write everything twice
  // would be felt in the picture.
  function written(s) {
    const raw = JSON.stringify(s), n = s.line[leaf] || 0;
    if (raw === text) return raw;
    s.line[leaf] = n + 1;
    return n ? raw.replace('"' + leaf + '":' + n, '"' + leaf + '":' + (n + 1)) : JSON.stringify(s);
  }
  // The game writes itself down, every few seconds and in the middle of a picture. false: there is no room.
  function save(s) {
    // Without its start page nothing of this happens: in the tests of the game, and in a viewer.
    if (!ready) try { store().setItem(names.KEY, JSON.stringify(s)); return true; } catch { return false; }
    // The place is still being built: nothing has been played here, and what was read a moment ago may not be the newest any more, see join().
    if (!on || asleep) return true;
    const [owner, there] = look(), other = there && there !== lies ? stranger(there, s) : "old";
    let fine = true;
    // Another window was opened after this one. If it is gone again, what it has left behind is the newest game.
    if (owner !== leaf && (owner || other !== "old")) { doze(); return true; }
    if (!owner) claim();
    // It has written something in its very last moment. A whole game stays beside, a few seconds do not.
    if (other !== "old" && grown(other, s)) aside(other);
    const raw = written(s);
    try { if (there !== raw) put(names.KEY, raw); lies = raw; safe = s.time || 0; } catch { fine = false; }
    // Nothing goes out either as long as he has not chosen: then the question is worth being asked again.
    if (!fine && way === "other" && Math.abs(now() - posed) > AGAIN[2]) pose();
    mark(s, raw);
    return fine;
  }

  // ---------- one game goes, another one comes ----------
  // The one that goes stays beside the other: he may have tapped the wrong button. about: where its copy lies.
  function aside({ raw, line }, about = {}) {
    const n = read(), list = Array.isArray(n.left) ? n.left : [], it = { code: codeOf(n), rev: n.rev, head: n.head, of: headOf(line), at: n.seen || now(), ...about };
    let there = true;
    try { put(names.BEFORE, raw); } catch { there = false; /* No room for two of them: then only its code leads back. */ }
    if (there || it.code) keep({ left: [it, ...list.filter((q) => q?.code && q.code !== it.code)].slice(0, 6) });
  }
  // text: what lies here from now on, mine: what was played here until now.
  function place(text, mine, facts) {
    if (mine) aside(mine);
    claim();
    handed = null;
    try { put(names.KEY, text); } catch { handed = text; /* No storage at all, or no room: the game gets it from hand to hand. */ }
    lies = text;
    // A trip the page was loaded again for belonged to the other game.
    try { win.sessionStorage.removeItem(names.TRIP); } catch { /* Blocked. */ }
    keep({ over: undefined, stayed: undefined, anew: undefined, skip: undefined, apart: undefined, news: undefined, ...facts });
  }
  const bring = (o, mine, tell) => place(o.data, mine, { code: o.code, rev: o.rev, head: o.head, at: o.at || now(), seen: o.at, news: tell ? returned(o) : undefined });

  // ---------- before the game is loaded ----------
  // way: "dark" as long as the server has not answered, "clear", or "other": then nothing goes out any more until he has chosen.
  // lost: the server knows nothing of this game any more, rival: the other one. turn: goes on when another game has come here. What was
  // still being asked for the one before is of no use then. asked: when it was asked last what lies there.
  let way = "dark", lost = false, rival = null, ready = false, news = "", turn = 0, asked = 0;
  // account: his own version asks his account as well. tapped: he wants to play. As long as he only looks at the start page nobody is in
  // a hurry. Answers { line }: what he is told, and { ask }: another phone has gone on, and he has to choose before the game is loaded.
  async function begin({ account = null, tapped = null } = {}) {
    bank = account;
    ready = true;
    asked = now();
    way = "dark";
    rival = null;
    try {
      const all = here(), real = begun(all?.game) ? all : null, n = read(), since = turn;
      if (n.news) { news = String(n.news); keep({ news: undefined }); }
      // He has begun again himself: nothing is brought back.
      if (!real && n.anew) return {};
      const got = await Promise.race([one(() => inquire(real)), Promise.all([rest(real ? PATIENCE.mine : PATIENCE.none), tapped]).then(() => undefined)]);
      if (got === undefined) cut?.abort();
      if (!got || turn !== since) return { line: news };
      way = "clear";
      lost = !!got.none;
      const other = got.other && (await weigh(got.other, real)), his = other && real && (await examine(all.raw));
      if (!other || turn !== since) return { line: news };
      way = "other";
      rival = other;
      // That one is newer than this page, or what lies here is.
      if (other.why === "new" || his?.way === "new") return { line: (news = LINES.newer) };
      const take = (o) => {
        // What this version cannot read is kept as well, but no way leads back to it. And all of his own may be in the other one.
        if (his && his.way !== "good") try { put(names.BEFORE, all.raw); } catch { /* No room for two of them. */ }
        bring(o, his?.way === "good" && !other.own ? own() : null);
        way = "clear";
        rival = null;
        return returned(o);
      };
      if (his?.way !== "good" || other.own) return { line: (news = take(other)) };
      return { ask: {
        why: other.why, there: other, here: { ...his.info, at: n.seen || 0 }, behind: other.behind,
        // He may have thought about it for a while, and the other phone has gone on meanwhile.
        take: async () => {
          let newest = other;
          try {
            const late = long(other.since, now()) ? await Promise.race([one(() => inquire(null)), rest(PATIENCE.none)]) : null, seen = late?.other && (await examine(late.other.data));
            if (seen?.way === "good") newest = { ...late.other, ...seen.info };
          } catch { /* What he has been shown is good enough. */ }
          take(newest);
        },
        stay: () => stay(),
      } };
    } catch { return { line: news }; }
  }
  // His game may go over this version, and it stays beside. stayed: what he had seen of it when he decided.
  function against({ code, rev, head, line, data, at, time }, stayed = { head, time }) {
    aside({ raw: data, line }, { code, rev, head, at });
    keep({ code, rev, head, over: both(read().over, line), stayed, skip: undefined, apart: undefined });
  }
  // He stays with what is here: it may go over the version he has seen, and over none that comes much later.
  function stay() {
    if (!rival || (on && !awake())) return;
    against(rival);
    way = "clear";
    lost = false;
    rival = null;
    // At once: the other phone may still be playing, and its next version would be one that he has not seen.
    still = 0;
    if (on) return void plan(now());
    const mine = own();
    if (mine) one(() => step(mine, true)).catch(() => {});
  }

  // ---------- while he plays ----------
  // text: the game as it was written down last, state: the game itself, upAt: when something went out last, still: not before that.
  // refused: the server does not want this game, it is too large.
  let on = false, g = null, rules = null, text = "", state = null, last = null, timer = 0, due = 0, queued = false, upAt = 0, still = 0, tries = 0, seenAt = 0, gone = 0, talk = 0, eyes = null, offered = false, posing = false, posed = 0, refused = false;
  const played = () => ({ raw: text, game: state, line: { ...state.line } });
  const stale = () => lost || !codeOf(read()) || !alike(headOf(state.line), note.head);
  // Said, or shown, when nobody is at his throat and no window is open.
  const calm = (f, wait = 1200) => { const at = Math.max(now() + wait, talk + 6000); talk = at; setTimeout(function look() { if (g.idle()) f(); else setTimeout(look, 3000); }, at - now()); };
  const tell = (words, wait) => calm(() => g.say(words, 5000), wait);
  // The game is there. s: the game itself, raw: the text it was read from, say: a line on the glass, idle: nothing happens that must not be
  // disturbed, offer: a window with a game that was found, stop: it writes nothing down any more, again: the page is loaded once more.
  function join(game) {
    if (!ready || on) return;
    on = true;
    g = game;
    const { s, raw } = g;
    let was = null;
    leaf ||= me() + random(4);
    lies = found;
    safe = s.time || 0;
    try { was = raw ? JSON.parse(raw) : null; } catch { /* A new one. */ }
    // He may have gone back to another window while this one was still being built, and have played on there. Then the newest game is the one
    // that lies here now, and this window waits for his tap like every other one that was opened before. So does one that nobody looks at when
    // it is ready: it does not take the game out of the hands of the one he is playing in.
    const [, there] = look(), late = !!there && there !== raw && there !== found && stranger(there, { time: was?.time, line: was ? lineOf(was, raw) : {} }) !== "old";
    if (late || page.hidden) doze(); else claim();
    // What could not be read has become a new game. The old one stays beside it, and nothing of its line is in the new one.
    const goes = !!was && (was.id ? s.id === was.id : (s.time || 0) >= (was.time || 0));
    if (was && !goes && !late && begun(was)) aside({ raw, line: lineOf(was, raw) });
    if (!goes) delete s.id;
    s.id ||= random(10);
    s.line = Object.fromEntries(Object.entries(goes ? lineOf(was, raw) : {}).slice(1 - PAGES));
    if (goes && !late && !isObject(was.line)) keep({ bare: was.time || 0 });
    // To open a game is no new version of it.
    if (goes) { text = JSON.stringify(s); state = s; }
    // He has tapped, and then the phone was locked: what was answered before is no longer true.
    if (long(asked, now())) way = "dark";
    upAt = now() - MINUTE + (way === "dark" ? MOMENT : FIRST);
    load().then((v) => (rules = v)).catch(() => {});
    if (news) tell(news);
    plan(upAt + MINUTE);
    page.addEventListener("visibilitychange", () => { if (page.hidden) gone = now(); else shown(); });
    win.addEventListener("pageshow", (e) => e.persisted && shown());
    // Whoever opens the next window need not wait for this one.
    win.addEventListener("pagehide", () => { try { if (store().getItem(names.PAGE) === leaf) store().removeItem(names.PAGE); } catch { /* Blocked. */ } });
    // The page gives itself the focus when it is ready, see start.js. That is not him: with two windows on one screen each of them would take the
    // game from the other for ever.
    const since = now();
    for (const t of ["focus", "pointerdown", "keydown"]) win.addEventListener(t, () => asleep && !page.hidden && (t !== "focus" || Math.abs(now() - since) > 1000) && awake(), true);
    // A page that was frozen hears of it hours later.
    win.addEventListener("storage", (e) => { try { if (e.key === names.PAGE && e.newValue && e.newValue !== leaf && store().getItem(names.PAGE) === e.newValue) { mute = false; sleep(); } } catch { /* Blocked. */ } });
    win.addEventListener("online", () => { if (tries) { still = 0; plan(now() + MOMENT); } });
  }
  // The game has just been written down. This may happen in the middle of a picture, so nothing is done here but to remember it.
  function mark(s, raw) {
    text = raw;
    state = s;
    if (now() - seenAt > 30000) { seenAt = now(); keep({ seen: seenAt }); }
    if (way === "other" || (way !== "dark" && !begun(s))) return;
    plan(Math.max(still, great(s) ? Math.max(now() + MOMENT, upAt + APART) : upAt + MINUTE));
  }
  // He has come home, or a chapter or a level is behind him.
  function great(s) {
    if (!rules) return false;
    const [{ level }, { CHAPTERS, STEPS }] = rules, was = last;
    last = { home: !s.zone, xp: s.xp, l: was && was.xp === s.xp ? was.l : level(s).l, chapter: STEPS[s.step]?.chapter ?? CHAPTERS.length };
    if (!was) return false;
    const next = last.chapter > was.chapter;
    // Once he is told where the code is. The title of the chapter has the first word.
    if (next && note.told === 1) { keep({ told: 2 }); tell(LINES.code, 9000); }
    return next || last.l > was.l || (last.home && !was.home);
  }
  function plan(at) {
    if (timer && due <= at) return;
    clearTimeout(timer);
    due = at;
    // Somebody may turn the clock of the phone back.
    timer = setTimeout(() => { timer = 0; if (!page.hidden) go(); }, Math.min(AGAIN[2], Math.max(0, at - now())));
  }
  // To the server, if there is anything to ask or to bring.
  function go() {
    clearTimeout(timer);
    timer = 0;
    const real = begun(state);
    if (!on || asleep || queued || !text || way === "other" || !(real ? way === "dark" || stale() : way === "dark" && !read().anew)) return line;
    queued = true;
    return one(async () => {
      queued = false;
      if (!on || asleep) return;
      upAt = now();
      let ok = false;
      try { ok = await step(played()); } catch { /* As good as no answer. */ }
      tries = ok ? 0 : tries + 1;
      still = ok ? 0 : now() + AGAIN[refused ? 2 : Math.min(tries, AGAIN.length) - 1];
      // Whatever was planned while it was on its way waits as well.
      if (!ok) { clearTimeout(timer); timer = 0; plan(still); }
      try { eyes?.(); } catch { /* What is drawn must not stop what is kept. */ }
    });
  }
  // One errand. false: no answer. quiet: he is told nothing.
  async function step(mine, quiet = false) {
    const real = begun(mine.game) ? mine : null;
    // Before something new is created, and before he goes over something, it is asked what lies there.
    if (way === "dark" || lost || !codeOf(read()) || !holds(mine.line, read().head)) {
      const got = await inquire(real);
      if (!got) return false;
      way = "clear";
      lost = !!got.none;
      if (got.other && !(await pass(got.other, real, quiet))) return true;
    }
    if (!real) return true;
    rules ??= await load();
    if (lost || !codeOf(read())) return create(real);
    // The one before has brought it already.
    return alike(headOf(real.line), read().head) ? true : renew(real, quiet);
  }
  // Somebody else is there. true: the game of this phone may go over it. quiet: then it is found once more the next time.
  async function pass(other, mine, quiet) {
    const seen = await weigh(other, mine);
    if (!seen) { lost = !codeOf(read()); return true; }
    way = quiet ? "dark" : "other";
    if (!quiet) tellOf(seen);
    return false;
  }
  function tellOf(seen) {
    rival = seen;
    // He is asked once. Whoever stays while the other phone goes on as well is only told from then on.
    if (seen.why === "new") tell(LINES.newer, 300);
    else if (offered) tell(LINES.other, 300);
    else { offered = true; pose(); }
  }
  // The question itself. Should he put it away it waits in the settings, and as long as it is open nothing of his game goes out: so he is
  // asked once more when he comes back to the page, and a minute after nobody has answered his choice.
  function pose() {
    if (posing) return;
    posing = true;
    calm(() => { posing = false; posed = now(); if (rival && rival.why !== "new") g.offer(rival); }, 300);
  }
  async function create(mine) {
    // Nobody would ever find it again.
    if (blind && win.navigator.cookieEnabled === false) return true;
    const r = await ask("new", { data: mine.raw, info: infoOf(rules, mine.game) }), code = digits(r?.got?.code);
    refused = [400, 413].includes(r?.status);
    return CODE.test(code) && whole(r.got.rev) ? done(code, r.got.rev, mine) : false;
  }
  async function renew(mine, quiet, once) {
    const { code, rev, head } = read();
    // force: what goes there is not part of this game, so the server keeps it for certain.
    const r = await ask("put", { code, rev, data: mine.raw, info: infoOf(rules, mine.game), force: !holds(mine.line, head) });
    refused = [400, 413].includes(r?.status);
    if (r?.status === 200 && whole(r.got?.rev)) return done(code, r.got.rev, mine);
    // Nobody knows whether it has arrived.
    if (!r || r.status === 200 || r.status >= 500) return false;
    if (r.status === 404) lost = true;
    if (r.status !== 409 || once) return false;
    const got = await inquire(mine);
    if (!got || got.none) return false;
    return got.other && !(await pass(got.other, mine, quiet)) ? true : renew(mine, quiet, true);
  }
  async function done(code, rev, mine) {
    // He has begun again or taken another game while the answer was on its way.
    if (ready && g && !on) return true;
    const first = !read().told;
    const was = codeOf(note);
    keep({ code, rev, head: headOf(mine.line), at: now(), seen: now(), over: undefined, stayed: undefined, anew: undefined, skip: undefined, apart: undefined, told: note.told || 1, ...(was && was !== code ? { was } : {}) });
    lost = false;
    if (first && g) tell(LINES.kept);
    // His account finds it also where nothing of it is left in the browser.
    if (bank && note.bound !== code && (await bank.bind(code))) keep({ bound: code });
    return true;
  }
  // The page goes away: what is new goes out at once.
  function flush() {
    if (!on || asleep || !text) return;
    keep({ seen: (seenAt = now()) });
    if (begun(state)) go();
  }
  // He comes back to a page that has been open all the time. Meanwhile he may have played in another window or on another phone: then the
  // page begins again, and he is asked there. Nothing is lost by that, what is here has been written down. Only when he is in the middle of
  // something he is asked later. A phone that has just been unlocked has no net yet, so it is asked again for a minute.
  function shown() {
    if (!awake()) return;
    const away = long(gone, now());
    if (way === "clear" && away && codeOf(read()) && begun(state)) peek(now());
    if (way !== "other") plan(Math.max(still, now() + MOMENT)); else if (away) pose();
  }
  const peek = (since) => one(async () => {
    if (!on || asleep || way !== "clear" || page.hidden) return;
    const mine = played(), got = await inquire(mine), soon = !long(since, now());
    if (!got) return void (soon && setTimeout(peek, 3000, since));
    const other = got.other && (await weigh(got.other, mine));
    if (!other || !on) return;
    if (soon && other.why !== "new" && g.idle()) return g.again();
    way = "other";
    tellOf(other);
  });

  // ---------- the code ----------
  // What lies behind a code that he has typed: { card } or { line }.
  async function find(code) {
    // His own one: of the game he plays, unless he has just begun again or another phone has gone on. Then it still leads there.
    if (code === codeOf(read()) && !note.anew && way !== "other") return { line: LINES.mine };
    const r = await one(() => ask("look", { code }));
    if (r?.status === 200 && whole(r.got?.rev)) return { card: { code, at: day(r.got.at), ...clean(r.got.info) } };
    return { line: r?.status === 429 ? LINES.often : nothing(r) || r?.status === 400 ? LINES.none : LINES.away };
  }
  // What he plays here, or what lies here as long as no game is loaded, or while this window sleeps: then that is the newer one. Only if he has
  // really begun.
  function own() {
    if (on) g.save?.();
    const mine = on && text && !asleep ? played() : here();
    return begun(mine?.game) ? mine : null;
  }
  // His own game goes to the server once more before another one takes its place. Without an answer it only stays beside.
  async function home(mine) {
    if (!mine || way === "other" || (!lost && codeOf(read()) && alike(headOf(mine.line), note.head))) return;
    await Promise.race([one(() => step(mine, true)), rest(PATIENCE.none)]).catch(() => {});
  }
  // He plays that one from now on. card: what he was shown, perhaps with the game itself: that is good enough when nobody answers now.
  // Returns a line when it cannot be.
  async function take(card) {
    const { code } = card;
    if (on && !awake()) return "";
    const mine = own();
    // Behind his own code still lies the game that he wants back: nothing may go over it now.
    if (code !== codeOf(read())) await home(mine);
    // In the running game the page has to be loaded once more after this. When nobody answers at all that would not work either.
    const r = await one(() => ask("get", { code })), other = sift(r, null)?.other || ((r || !g) && !nothing(r) && card.data ? card : null);
    if (!other) {
      if (on && !r && rival) setTimeout(pose, MINUTE);
      return r?.status === 429 ? LINES.often : nothing(r) ? LINES.none : LINES.away;
    }
    let seen = null;
    try { seen = await examine(other.data); } catch { return LINES.away; }
    if (seen.way !== "good") return seen.way === "new" ? LINES.newer : LINES.bad;
    leave();
    bring({ ...other, ...seen.info }, mine, !!g);
    g?.again();
    return "";
  }
  function leave() { on = false; turn++; way = "clear"; rival = null; g?.stop(); }

  // ---------- the game that he has given up ----------
  // Which one that was: because he took another one, stayed where he was, or began again. null: there is none.
  function beside() {
    const it = Array.isArray(read().left) ? note.left[0] : null;
    if (!isObject(it)) return null;
    try {
      const raw = store().getItem(names.BEFORE), line = lineOf(JSON.parse(raw), raw);
      if (alike(headOf(line), it.of)) return { it, raw, line };
    } catch { /* There was no room for it. */ }
    return CODE.test(it.code) && it.code !== codeOf(note) ? { it } : null;
  }
  async function earlier() {
    const was = beside();
    if (!was) return { line: LINES.none };
    if (!was.raw) return find(was.it.code);
    const seen = await examine(was.raw);
    return seen.way === "good" ? { card: { ...seen.info, at: was.it.at } } : { line: LINES.bad };
  }
  // It changes places with the one he plays, and so he can also come back from it.
  async function back() {
    if (on && !awake()) return "";
    const was = beside();
    if (!was) return LINES.none;
    if (!was.raw) return take(was.it);
    const seen = await examine(was.raw);
    if (seen.way !== "good") return LINES.bad;
    const mine = own();
    await home(mine);
    // The same here: first somebody has to answer.
    if (g && !(await one(() => ask("look", codeOf(read()) ? { code: codeOf(note) } : {})))) return LINES.away;
    leave();
    const n = { ...read() }, { code, rev, head, at } = was.it, same = !!codeOf(n) && code === codeOf(n);
    keep({ left: (n.left || []).slice(1) });
    // The same copy for both: it may go over what he has given up for it now.
    place(was.raw, mine, { ...(same ? { code, rev: n.rev, head: n.head, over: both(n.over, mine?.line) } : { code, rev, head, apart: !CODE.test(code) || undefined }), seen: at, news: g ? returned(seen.info) : undefined });
    g?.again();
    return "";
  }
  return {
    begin, join, save, flush, find, take, stay, earlier, back,
    // Before the game is loaded: from now on it is this window that writes it down. Another one that is still open may do so a last time.
    claim: async () => { if (claim()) await rest(LAST); },
    // Who plays here, before the game is loaded. null: nobody yet, or nothing that would be missed.
    async mine() { const mine = own(), seen = mine && (await examine(mine.raw)); return seen?.way === "good" ? { ...seen.info, at: read().seen || 0 } : null; },
    // He has looked at the start page for so long that somebody may have gone on elsewhere.
    late: () => long(asked, now()),
    // He begins once more: the code stays, and the new game goes over the old one as soon as it has really begun. raw: a game that everybody
    // had to put away, see game.js. That one lies beside already, and no way leads back to it.
    reset(raw) {
      const mine = raw ? null : own();
      let old = mine?.line || null;
      try { if (raw) old = lineOf(JSON.parse(raw), raw); } catch { /* No line, then. */ }
      if (mine) aside(mine);
      if (ready) { const { head, over } = read(); keep({ anew: true, over: both(over, old, head && { [head[0]]: head[1] }) }); }
      on = false;
      turn++;
    },
    // The start page has told him already.
    told() { news = ""; },
    watch(f) { eyes = f; },
    // The game is read in this very moment, see game.js. What is in here had no room in the browser, and is given from hand to hand.
    get handed() { here(); try { found = store().getItem(names.KEY); } catch { found = null; /* Blocked. */ } return handed; },
    get state() { const n = read(); return { on, code: codeOf(n), at: n.at || 0, way, rival, waits: tries > 0, refused, begun: begun(state), blind, left: !!beside() }; },
  };
}
export const cloud = createCloud();
