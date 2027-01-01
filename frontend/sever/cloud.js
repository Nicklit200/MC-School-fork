// The game is never lost: a copy of it lies on the server, and a code of twelve digits leads to it from any other phone. Here are the
// rules without a screen: what is asked before the game starts, when the copy is renewed, and who wins when two phones have gone on.
// What he sees of it is in cloudwin.js. The code is the only key to a copy: it never stands in an address or in a log.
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
// Everything he is told, a line at a time.
export const LINES = {
  kept: "Прогресс теперь хранится и на сервере", code: "Код для другого телефона: в настройках", other: "Игра открыта и на другом телефоне",
  newer: "Игра из новой версии, обновите страницу", none: "Такого кода нет", often: "Слишком часто, подождите час", away: "Нет связи, попробуйте ещё раз",
  mine: "Это код этой игры", bad: "Эту игру не открыть",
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
const newId = () => Math.random().toString(36).slice(2, 12), whole = (n) => Number.isInteger(n) && n > 0, digits = (v) => String(v ?? "").replace(/\D/g, ""), day = (v) => Date.parse(v) || 0;
// What another phone has sent is never more than words, and no more of them than there may be.
const words = (v, n) => (typeof v === "string" ? v.slice(0, n).replace(/\p{C}/gu, "").trim() : "");
export const clean = (i) => ({ name: words(i?.name, 24) || "Выживший", level: Math.min(99, Math.max(1, Math.floor(i?.level) || 1)), title: words(i?.title, 60) });

// The rules of the game itself are large, and only needed when something has come from the server.
const load = () => Promise.all([import("./inventory.js"), import("./data.js")]);
// Who that is, how far and in which chapter.
const infoOf = ([{ level }, { CHAPTERS, STEPS }], s) => clean({ name: s.look?.name, level: level(s).l, title: CHAPTERS[STEPS[s.step]?.chapter ?? CHAPTERS.length - 1].title });
// A game is looked at with the eyes of this version before it may take the place of anything. way: "good", "old": from before everybody has
// begun again, "new": from a version that this page does not know yet, "bad": no game at all.
export async function examine(raw) {
  let g = null;
  try { g = JSON.parse(raw); } catch { /* No text of a game. */ }
  if (!g || typeof g !== "object") return { way: "bad" };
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
  // code, rev: the last version it has seen, sum: what that was, id: which game that is, sent: what has gone out and was never answered,
  // at: when the copy was renewed, seen: when he played here last, force: he has decided against the version on the server, anew: he has
  // begun again, bound: the code his account knows, told: what he was told already, skip: a copy nobody can read, was: the code before.
  let note = {}, blind = false;
  function read() {
    // What could not be written is only in the memory.
    if (!blind) try { const n = JSON.parse(store().getItem(names.CLOUD)); if (n && typeof n === "object") note = n; } catch { /* Blocked, or nobody can read it. */ }
    return note;
  }
  function keep(o) {
    note = { ...read(), ...o };
    try { store().setItem(names.CLOUD, JSON.stringify(note)); blind = false; } catch { blind = true; }
  }
  const codeOf = (n) => (CODE.test(n.code) && whole(n.rev) ? n.code : "");
  // Every game has a name of its own, see join(). Only the game of which this browser knows the copy may renew it, or one that he has put in
  // its place himself. Another one may lie here: in a second window, or when his own was lost and nobody has answered yet.
  const same = (g) => !!read().force || (!!g?.id && note.id === g.id);
  // The game that lies here. Whatever cannot be read is none.
  function here() {
    try {
      const raw = store().getItem(names.KEY) ?? store().getItem(names.LAST), game = JSON.parse(raw);
      return game?.v === 2 && Array.isArray(game.bag) ? { raw, game } : null;
    } catch { return null; }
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
  // What /get has answered. mine: see inquire(), its text and the game itself.
  function sift(r, mine) {
    if (nothing(r)) return { none: true };
    const { rev, at, data } = (r?.status === 200 && r.got) || {}, code = digits(r?.got?.code);
    if (!CODE.test(code) || !whole(rev) || typeof data !== "string" || !data) return null;
    const sum = sumOf(data), n = read();
    if (sum === n.skip) return { none: true };
    // An answer was lost on its way, but what was sent has arrived: this is his own.
    if (mine && (sum === sumOf(mine.raw) || (same(mine.game) && [...(n.sent || []), n.sum].includes(sum)))) { keep({ code, rev, sum, id: mine.game.id, sent: [] }); return { same: true }; }
    return { other: { code, rev, at: day(at), data, since: now() } };
  }
  // Where does this phone stand? null: no answer. none: there is nothing for it. same: the server has what this phone knows.
  // other: another phone has gone on, or there is a game this phone knows nothing of.
  // mine: the game that is played here, { raw, game }. Without one the other is fetched in any case.
  async function inquire(mine) {
    const code = codeOf(read());
    const seek = async (by) => {
      if (mine) {
        const r = await ask("look", by);
        if (nothing(r)) return { none: true };
        if (r?.status !== 200 || !whole(r.got?.rev)) return null;
        if (by.code && r.got.rev === read().rev && same(mine.game)) return { same: true };
      }
      return sift(await ask("get", by), mine);
    };
    const found = code ? await seek({ code }) : { none: true };
    if (!found?.none) return found;
    return bank ? sift(await bank.look(), mine) : link ? seek({}) : found;
  }
  // May it take the place of what is here? Only what this version can read, and what somebody has really played. Over anything else the
  // game of this phone goes, and the server keeps the other one. What nobody can read is left alone as long as nothing is here.
  async function weigh(other, mine) {
    const seen = await examine(other.data);
    if (seen.way === "new") return { ...other, why: "new" };
    if (seen.way === "good" && begun(seen.game)) return { ...other, ...seen.info, why: mine && codeOf(read()) === other.code && same(mine.game) ? "phone" : "found" };
    if (mine || seen.way !== "bad") keep({ code: other.code, rev: other.rev, force: true, sent: [] });
    else keep({ code: "", was: other.code, skip: sumOf(other.data) });
    return null;
  }
  // The game goes where the other one was, and that one beside it.
  let handed = null;
  function place({ code, rev, at, data, name, level }, tell) {
    const old = here(), was = codeOf(read()), sum = sumOf(data), game = JSON.parse(data), id = (game.id ||= newId());
    data = JSON.stringify(game);
    handed = null;
    try {
      const box = store(), aside = () => { if (old && begun(old.game)) box.setItem(names.BEFORE, old.raw); };
      try { aside(); } catch { for (const k of [names.KEY + ".yard", names.LAST, names.OLD]) box.removeItem(k); try { aside(); } catch { /* No room for two of them. */ } }
      box.setItem(names.KEY, data);
    } catch { handed = data; /* No storage at all, or no room: the game gets it from hand to hand. */ }
    // A trip the page was loaded again for belonged to the other game.
    try { win.sessionStorage.removeItem(names.TRIP); } catch { /* Blocked. */ }
    keep({ code, rev, id, sum, sent: [], at: at || now(), seen: at, force: undefined, anew: undefined, skip: undefined, news: tell ? returned({ name, level }) : undefined, ...(was && was !== code ? { was } : {}) });
  }

  // ---------- before the game is loaded ----------
  // way: "dark" as long as the server has not answered, "clear", or "other": then nothing goes out any more until he has chosen.
  // lost: the server knows nothing of this game any more, rival: the other one.
  // turn: goes on when he has taken a game by its code. What was still being asked for the one before is of no use then.
  let way = "dark", lost = false, rival = null, ready = false, news = "", turn = 0;
  // account: his own version asks his account as well. tapped: he wants to play. As long as he only looks at the start page nobody is in
  // a hurry. Answers { line }: what he is told, and { ask }: another phone has gone on, and he has to choose before the game is loaded.
  async function begin({ account = null, tapped = null } = {}) {
    bank = account;
    ready = true;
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
      const other = got.other && (await weigh(got.other, real));
      if (!other || turn !== since) return { line: news };
      way = "other";
      rival = other;
      if (other.why === "new") return { line: (news = LINES.newer) };
      const own = real && (await examine(all.raw));
      if (turn !== since) return { line: news };
      const bring = (o) => { place(o); way = "clear"; rival = null; return returned(o); };
      // This page is older than what lies here.
      if (own?.way === "new") return { line: (news = LINES.newer) };
      // Nothing of his own, or only what is put away when everybody begins again.
      if (own?.way !== "good") return { line: (news = bring(other)) };
      return { ask: {
        why: other.why, there: other, here: { ...own.info, at: n.seen || 0 }, behind: (all.game.xp || 0) > (JSON.parse(other.data).xp || 0),
        // He may have thought about it for a while, and the other phone has gone on meanwhile.
        take: async () => {
          let newest = other;
          try {
            const late = now() - other.since > MINUTE ? await Promise.race([one(() => inquire(null)), rest(PATIENCE.none)]) : null, seen = late?.other && (await examine(late.other.data));
            if (seen?.way === "good") newest = { ...late.other, ...seen.info };
          } catch { /* What he has been shown is good enough. */ }
          bring(newest);
        },
        stay: () => stay(),
      } };
    } catch { return { line: news }; }
  }
  // He stays with what is here: the next one goes over the version he has seen.
  function stay() {
    keep({ code: rival.code, rev: rival.rev, force: true, sent: [] });
    way = "clear";
    lost = false;
    rival = null;
    if (on) plan(now() + MOMENT);
  }

  // ---------- while he plays ----------
  // text: the game as it was written down last, state: the game itself, upAt: when something went out last, still: not before that.
  let on = false, g = null, rules = null, text = "", state = null, last = null, timer = 0, due = 0, queued = false, upAt = 0, still = 0, tries = 0, seenAt = 0, gone = 0, talk = 0, eyes = null;
  const stale = () => lost || !codeOf(read()) || sumOf(text) !== note.sum;
  // Said, or shown, when nobody is at his throat and no window is open.
  const calm = (f, wait = 1200) => { const at = Math.max(now() + wait, talk + 6000); talk = at; setTimeout(function look() { if (g.idle()) f(); else setTimeout(look, 3000); }, at - now()); };
  const tell = (words, wait) => calm(() => g.say(words, 5000), wait);
  // The game is there. s: the game itself, say: a line on the glass, idle: nothing happens that must not be disturbed, offer: a window with a game that was
  // found, stop: it writes nothing down any more, again: the page is loaded once more.
  function join(game) {
    // Without its start page nothing of this happens: in the tests of the game, and in a viewer.
    if (!ready || on) return;
    on = true;
    g = game;
    if (g.s) g.s.id ||= newId();
    upAt = now() - MINUTE + FIRST;
    load().then((v) => (rules = v)).catch(() => {});
    if (news) tell(news);
    plan(now() + FIRST);
    page.addEventListener("visibilitychange", () => { if (page.hidden) gone = now(); else back(); });
    win.addEventListener("online", () => { if (tries) { still = 0; plan(now() + MOMENT); } });
  }
  // The game has just been written down. This may happen in the middle of a picture, so nothing is done here but to remember it.
  function mark(s, raw) {
    if (!on) return;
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
    if (!on || queued || !text || way === "other" || !(real ? way === "dark" || stale() : way === "dark" && !read().anew)) return line;
    queued = true;
    return one(async () => {
      queued = false;
      if (!on) return;
      upAt = now();
      let ok = false;
      try { ok = await step(); } catch { /* As good as no answer. */ }
      tries = ok ? 0 : tries + 1;
      still = ok ? 0 : now() + AGAIN[Math.min(tries, AGAIN.length) - 1];
      // Whatever was planned while it was on its way waits as well.
      if (!ok) { clearTimeout(timer); timer = 0; plan(still); }
      try { eyes?.(); } catch { /* What is drawn must not stop what is kept. */ }
    });
  }
  // One errand. false: no answer.
  async function step() {
    const raw = text, real = begun(state) ? { raw, game: state } : null;
    // Before something new is created, and before he goes over something, it is asked what lies there.
    if (way === "dark" || lost || !codeOf(read()) || note.force || !same(state)) {
      const got = await inquire(real);
      if (!got) return false;
      way = "clear";
      lost = !!got.none;
      if (got.other && !(await pass(got.other, real))) return true;
    }
    if (!real) return true;
    rules ??= await load();
    if (lost || !codeOf(read())) return create(raw);
    // The one before has brought it already.
    return sumOf(raw) === note.sum && !note.force ? true : renew(raw);
  }
  // Somebody else is there. true: the game of this phone may go over it.
  async function pass(other, mine) {
    const seen = await weigh(other, mine);
    if (!seen) return true;
    way = "other";
    rival = seen;
    if (seen.why === "found") calm(() => g.offer(seen)); else tell(seen.why === "new" ? LINES.newer : LINES.other, 300);
    return false;
  }
  const sending = (sum) => keep({ id: state.id, sent: [...(read().sent || []), sum].slice(-6) });
  async function create(raw) {
    // Nobody would ever find it again.
    if (blind && win.navigator.cookieEnabled === false) return true;
    const sum = sumOf(raw);
    sending(sum);
    const r = await ask("new", { data: raw, info: infoOf(rules, state) }), code = digits(r?.got?.code);
    return CODE.test(code) && whole(r.got.rev) ? done(code, r.got.rev, sum) : false;
  }
  async function renew(raw, once) {
    const sum = sumOf(raw), { code, rev, force } = read(), before = note.sent || [];
    sending(sum);
    const r = await ask("put", { code, rev, data: raw, info: infoOf(rules, state), force: !!force });
    if (r?.status === 200 && whole(r.got?.rev)) return done(code, r.got.rev, sum);
    // Nobody knows whether it has arrived.
    if (!r || r.status === 200 || r.status >= 500) return false;
    keep({ sent: before });
    if (r.status === 404) lost = true;
    if (r.status !== 409 || once) return false;
    const mine = { raw, game: state }, got = await inquire(mine);
    if (!got || got.none) return false;
    return got.other && !(await pass(got.other, mine)) ? true : renew(raw, true);
  }
  async function done(code, rev, sum) {
    // He has begun again or taken another game while the answer was on its way.
    if (!on) return true;
    const first = !read().told, was = codeOf(note);
    keep({ code, rev, sum, id: state.id, sent: [], at: now(), seen: now(), force: undefined, anew: undefined, skip: undefined, told: note.told || 1, ...(was && was !== code ? { was } : {}) });
    lost = false;
    if (first) tell(LINES.kept);
    // His account finds it also where nothing of it is left in the browser.
    if (bank && note.bound !== code && (await bank.bind(code))) keep({ bound: code });
    return true;
  }
  // The page goes away: what is new goes out at once.
  function flush() {
    if (!on || !text) return;
    keep({ seen: (seenAt = now()) });
    if (begun(state)) go();
  }
  // He comes back to a page that has been open all the time. Meanwhile he may have played on another phone: then the page begins again, and
  // he is asked there. If something of this game would be lost, or he is in the middle of something, he is only told.
  function back() {
    const long = now() - gone > MINUTE, safe = !stale();
    if (way === "clear" && long && codeOf(read()) && begun(state)) one(async () => {
      const mine = { raw: text, game: state }, got = await inquire(mine), other = got?.other && (await weigh(got.other, mine));
      if (!other) return;
      if (safe && g.idle()) return g.again();
      way = "other";
      rival = other;
      tell(other.why === "new" ? LINES.newer : LINES.other, 300);
    });
    if (way !== "other") plan(Math.max(still, now() + MOMENT));
  }

  // ---------- the code ----------
  // What lies behind a code that he has typed: { card } or { line }.
  async function find(code) {
    if (code === codeOf(read())) return { line: LINES.mine };
    const r = await one(() => ask("look", { code }));
    if (r?.status === 200 && whole(r.got?.rev)) return { card: { code, at: day(r.got.at), ...clean(r.got.info) } };
    return { line: r?.status === 429 ? LINES.often : nothing(r) || r?.status === 400 ? LINES.none : LINES.away };
  }
  // He plays that one from now on. His own one is renewed on the server before it goes, if there is an answer. Returns a line when it cannot be.
  async function take({ code }) {
    if (way !== "other" && begun(state) && stale()) await Promise.race([go(), rest(PATIENCE.none)]).catch(() => {});
    const r = await one(() => ask("get", { code })), other = sift(r, null)?.other;
    if (!other) return r?.status === 429 ? LINES.often : nothing(r) ? LINES.none : LINES.away;
    let seen = null;
    try { seen = await examine(other.data); } catch { return LINES.away; }
    if (seen.way !== "good") return seen.way === "new" ? LINES.newer : LINES.bad;
    on = false;
    turn++;
    g?.stop();
    place({ ...other, ...seen.info }, !!g);
    g?.again();
    return "";
  }
  // Who plays here, before the game is loaded. null: nobody yet, or nothing that would be missed.
  async function mine() {
    const all = here(), own = begun(all?.game) && (await examine(all.raw));
    return own?.way === "good" ? { ...own.info, at: read().seen || 0 } : null;
  }
  return {
    begin, join, mark, flush, find, take, stay, mine, again: () => g.again(),
    // He begins once more: the code stays, and the server keeps the old game when the new one comes.
    reset() { if (ready) keep({ anew: true, force: true }); on = false; },
    // The start page has told him already.
    told() { news = ""; },
    watch(f) { eyes = f; },
    get handed() { return handed; },
    get state() { const n = read(); return { on, code: codeOf(n), at: n.at || 0, way, rival, waits: tries > 0, begun: begun(state), blind }; },
  };
}
export const cloud = createCloud();
