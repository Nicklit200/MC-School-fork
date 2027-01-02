// Whatever is said in this game stands in a small plate over the head of whoever says it: the hero, the people at home, and
// whoever he meets on his way. One look for all of them, and one way to find a place for it on the screen. A plate goes by
// itself. Where something has to be decided it stays, with two buttons right under it. Nothing stops for it: he can walk
// away, and when he comes back it is there again.

// So many letters fit into the two lines of a plate. NEAR: from so many metres on a question is out of sight. DEAF: a tap in
// the first moment was meant for something else.
export const MOST = 48, NEAR = 7, DEAF = 300;
// How long a plate stays when nobody has said it.
export const long = (text) => Math.max(2.2, Math.min(4.5, 1.35 + text.length * 0.055));

// ---------- where there is room ----------
// Nothing he needs may be covered. The title and the message below count only as long as they can be read.
// Where there is no room at all, the numbers and the lines he can do without are covered first.
const HUD = ["quest", "map", "gear", "build", "saw", "stick", "auto", "off", "more", "quick", "hit", "fire", "use", "sneak", "dock", "me", "foe", "tip", "settle", "howl", "kin"], NOW = ["banner", "toast"], SOFT = ["me", "foe", "tip", ...NOW], GAP = 4, HEAD = 9;
let read = -1e9, list = [], field = [0, 0, 0, 0];
// Reading where things are is dear, so it is done a few times in a second for all plates together.
function boxes(fresh) {
  const now = performance.now();
  if (!fresh && now - read < 220) return list;
  read = now;
  const area = (e, soft) => { const b = e.getBoundingClientRect(); return b.width > 0 && { left: b.left, top: b.top, right: b.right, bottom: b.bottom, soft }; };
  const of = (id) => { const e = document.getElementById(id); return e && !e.hidden && (!NOW.includes(id) || e.className === "on") && area(e, SOFT.includes(id)); }, css = getComputedStyle(document.documentElement), pad = (k) => parseFloat(css.getPropertyValue(k)) || 0;
  field = [pad("--sl") + 3, pad("--st") + 3, innerWidth - pad("--sr") - 3, innerHeight - pad("--sb") * 0.6 - 3];
  // While somebody comes to his help there are black strips above and below, see ally.css, and nothing else is on the screen.
  if (document.body.classList.contains("scene")) { const strip = innerHeight * 0.115 + 3; field[1] = Math.max(field[1], strip); field[3] = Math.min(field[3], innerHeight - strip); return (list = []); }
  // And the cards of what he has brought or found, which hang at the top for a while, the buttons he has in a car, and what he is doing.
  list = [...HUD, ...NOW].map(of).concat([...document.querySelectorAll(".brought")].map((e) => area(e, true)), [...document.querySelectorAll("#carbar:not([hidden]) button, .does.on")].map((e) => area(e))).filter(Boolean);
  return list;
}
const hits = (l, t, w, h, all) => all.some((b) => b.left < l + w + GAP && b.right > l - GAP && b.top < t + h + GAP && b.bottom > t - GAP);
// Over his head, or a little beside it: parts of its own width, and how much higher.
const SPOTS = [[0, 0], [0.24, 0], [-0.24, 0], [0.4, 0], [-0.4, 0], [0, 18], [0.4, 18], [-0.4, 18], [0, 30]];
// No line ends with a short word, and none with the hyphen inside of one.
export const tie = (text) => { for (let i = 0; i < 2; i++) text = text.replace(/(^|[\s«(])([а-яё]{1,2}) /gi, "$1$2\u00a0"); return text.replace(/([а-яё])-(?=[а-яё])/gi, "$1\u2011"); };
// A plate is as wide as its longest line: where words go on in the next one the box keeps its full width otherwise.
export function fit(el, words = el) {
  el.style.width = "";
  // Only the letters count: a block with a name in it is as wide as the whole plate.
  const of = document.createRange(), walk = document.createTreeWalker(words, NodeFilter.SHOW_TEXT), lines = [];
  while (of.getClientRects && walk.nextNode()) { of.selectNodeContents(walk.currentNode); lines.push(...of.getClientRects()); }
  const wide = Math.max(...lines.map((b) => b.right)) - Math.min(...lines.map((b) => b.left)), css = getComputedStyle(words);
  if (lines.length > 1 && wide > 0) el.style.width = Math.ceil(wide + (parseFloat(css.paddingLeft) || 0) + (parseFloat(css.paddingRight) || 0) + 1) + "px";
}
// The free place that is nearest to where a plate of this size should be: how far it is from there. all: what it may not
// cover, soft ones only if there is no other way. Then the edges of the screen.
export function seat(left, top, w, h, all, [l0, t0, r0, b0]) {
  const X = (v) => Math.max(l0, Math.min(r0 - w, v)), Y = (v) => Math.max(t0, Math.min(b0 - h, v)), xs = [X(left)], ys = [Y(top)];
  for (const b of all) { xs.push(X(b.left - w - GAP - 1), X(b.right + GAP + 1)); ys.push(Y(b.top - h - GAP - 1), Y(b.bottom + GAP + 1)); }
  for (const what of [all, all.filter((b) => !b.soft)]) {
    let best = null, bd = 1e9;
    for (const l of xs) for (const t of ys) { const d = Math.hypot(l - left, (t - top) * 1.25); if (d < bd && !hits(l, t, w, h, what)) { bd = d; best = [l - left, t - top]; } }
    if (best) return best;
  }
  return [X(left) - left, Y(top) - top];
}

// ---------- one plate ----------
// el: a box that is there already, or the name of a new one.
export function createPlate(el) {
  if (typeof el === "string") { const e = document.createElement("div"); e.id = el; document.body.append(e); el = e; }
  el.classList.add("plate");
  el.hidden = true;
  let w = 0, h = 0, spot = null, off = null, at = null, html = "";
  function move(l, t, tail, loose) {
    at = { left: l, top: t, right: l + w, bottom: t + h };
    el.style.transform = "translate(" + l.toFixed(1) + "px," + t.toFixed(1) + "px)";
    el.style.setProperty("--tail", Math.max(12, Math.min(w - 12, tail)).toFixed(0) + "px");
    el.classList.toggle("loose", loose);
  }
  return {
    el,
    get on() { return !el.hidden; },
    // Where it is, for the others.
    get box() { return el.hidden ? null : at; },
    hide() { el.hidden = true; html = ""; },
    // k: whose colour it has, name: what stands over the words, more: what stands under them.
    show(text, { k = "", name = "", more = "" } = {}) {
      const now = k + "|" + name + "|" + text + "|" + more;
      if (!el.hidden && now === html) return;
      html = now;
      el.dataset.k = k;
      el.classList.toggle("asks", !!more);
      el.classList.toggle("one", more.split("<button").length === 2);
      el.innerHTML = "<p>" + (name ? "<b></b>" : "") + "<span></span></p>" + more;
      if (name) el.querySelector("b").textContent = name;
      el.querySelector("p > span").textContent = tie(text);
      el.hidden = false;
      // It pops up anew each time.
      el.style.animation = "none";
      void el.offsetWidth;
      if (!more) fit(el, el.firstElementChild);
      el.style.animation = "";
      w = el.offsetWidth;
      h = el.offsetHeight;
      spot = off = null;
    },
    // Over the head at x and y, for words that need not be said: says whether there is room for them. look: 2 before he
    // begins, 1 while he speaks, and 0 only to move it along. more: what else may not be covered.
    over(x, y, look = 2, more = []) {
      const left = (q) => x + q[0] * w - w / 2, top = (q) => y - h - HEAD - q[1];
      if (look) {
        const all = [...boxes(look > 1), ...more], fits = (q) => left(q) > 2 && top(q) > 2 && left(q) + w < innerWidth - 2 && y < innerHeight - 6 && !hits(left(q), top(q), w, h, all);
        // While he speaks it stays where it is as long as it can.
        const free = look < 2 && spot && fits(spot) ? spot : SPOTS.find(fits);
        if (!free) return false;
        spot = free;
      }
      const q = spot || SPOTS[0];
      move(left(q), top(q), w / 2 - q[0] * w, false);
      return true;
    },
    // Right over a button of the game, whatever stands around it.
    at(x, y) { boxes(); const [l0, t0, r0] = field, l = Math.max(l0, Math.min(r0 - w, x - w / 2)); move(l, Math.max(t0, y - h - HEAD), x - l, false); },
    // Over the head at x and y, for words he has to read: if there is no room, then as near to it as possible.
    // feet: how far down he stands, for whoever asks. There a question may stand as well, or beside him, before it goes over to
    // somebody else.
    by(x, y, dt, more = [], feet = 0) {
      const left = x - w / 2, top = y - h - HEAD, all = [...boxes(!off), ...more], [l0, t0, r0, b0] = field, stays = spot && left + spot[0] >= l0 && left + spot[0] + w <= r0 && top + spot[1] >= t0 && top + spot[1] + h <= b0 && !hits(left + spot[0], top + spot[1], w, h, all), near = seat(left, top, w, h, all, field), fits = ([a, b]) => left + a >= l0 && left + a + w <= r0 && top + b >= t0 && top + b + h <= b0 && !hits(left + a, top + b, w, h, all),
        best = (feet && Math.hypot(...near) > w * 0.55 && [[x + 20 - left, y + 12 - top], [x - w - 20 - left, y + 12 - top], [0, feet + 12 - top]].find(fits)) || near;
      // Buttons stay under the thumb as long as nothing comes to lie on them.
      if (!stays || (!el.classList.contains("asks") && Math.hypot(...best) + 26 < Math.hypot(...spot))) spot = best;
      // It glides to its new place.
      const k = off ? 1 - Math.exp(-dt * 16) : 1;
      off = off ? [off[0] + (spot[0] - off[0]) * k, off[1] + (spot[1] - off[1]) * k] : [...spot];
      move(left + off[0], top + off[1], w / 2 - off[0], Math.abs(off[0]) > w / 2 + 8 || off[1] > 12 || off[1] < -70);
    },
  };
}

// ---------- everybody who speaks ----------
// g: what the game lends them. s: the hero. spot: where a point of the world is on the screen, foot: the floor under
// somebody, quiet: nobody attacks, art: signs of the buttons, own: the box for the words of the hero.
export function createBubble(g) {
  const { s } = g, said = [], word = createPlate("asks"), tip = createPlate("hint");
  let q = null, seen = false, since = 0, hint = null;
  const far = (o) => Math.hypot(o.x - s.x, o.z - s.z) + ((o.l || 0) === (s.l || 0) ? 0 : 40), whose = (who) => (who === s ? { k: "hero" } : { k: who.k || who.folk || "", name: who.name || "" });
  // Everybody has a plate of his own, and there are never more of them than speak at the same time.
  const plateOf = (who) => said.find((v) => v.who === who) || said.find((v) => v.left <= 0 && (v.own ? who === s : who !== s)) || (said.push({ plate: createPlate(who === s && g.own ? g.own : "said" + said.length), own: who === s, left: 0 }), said.at(-1));
  const body = (o) => { const [x, bottom] = g.spot(o.x, g.foot(o), o.z), [, top] = g.spot(o.x, g.foot(o) + 1.75, o.z); return { left: x - 13, right: x + 13, top, bottom, soft: true }; };
  function show(on) {
    if (seen === on) return;
    seen = on;
    if (!on) return word.hide();
    since = performance.now();
    const btn = ([label], op, cls, key) => '<button data-say="' + op + '" class="' + cls + '">' + label + "<kbd>" + key + "</kbd></button>";
    word.show(q.text, { ...whose(q.who), more: "<div>" + btn(q.yes, "yes", "gold", "E") + (q.no ? btn(q.no, "no", "", "Q") : "") + "</div>" });
  }
  function drop() { show(false); q = null; }
  function speak(v, who, text, rest, seconds) {
    Object.assign(v, { who, rest, seconds, left: seconds || long(text), high: who === s ? 2.05 : 2.12 });
    v.plate.show(text, whose(who));
  }
  function hush(v) { v.left = 0; v.rest = []; v.plate.hide(); }
  // His answer. A tap in the first moment does not count, and nothing that cannot be seen is answered.
  function answer(yes) {
    if (!seen || performance.now() - since < DEAF) return false;
    const way = yes ? q.yes : q.no;
    if (!way) return false;
    drop();
    g.play("click");
    way[1]?.();
    return true;
  }
  word.el.addEventListener("click", (e) => { const b = e.target.closest("[data-say]"); if (b) answer(b.dataset.say === "yes"); });
  // The browser makes no click while another finger is down. With the thumb on the joystick a second finger counts at once.
  word.el.addEventListener("pointerdown", (e) => { if (e.isPrimary || e.pointerType === "mouse") return; e.preventDefault(); e.target.closest("[data-say]")?.click(); });
  return {
    // Words over a head. who: the hero himself, or anybody with a place in the world. They go by themselves. text: or a list
    // of them, one after the other. patient: a thought that can wait until there is no title in the middle any more.
    say(who, text, seconds = 0, patient = false) {
      const [first, ...rest] = [].concat(text);
      if (!first) return;
      if (q?.who === who) drop();
      const v = plateOf(who);
      v.patient = patient;
      speak(v, who, first, rest, seconds);
    },
    // The same with one or two buttons under it. yes, no: what stands on it and what happens then. hand: what the hand button
    // says beside him, far: from how many metres on it is out of sight, last: it goes by itself after so many seconds.
    // There is only one question at a time: false when somebody else is asking.
    ask(who, text, yes, no = null, { hand = yes[0], far: wide = NEAR, last = 0 } = {}) {
      if (q && q.who !== who && !q.last) return false;
      if (q?.who === who && q.text === text) { q.yes = yes; q.no = no; return true; }
      drop();
      const v = said.find((p) => p.who === who);
      if (v) hush(v);
      q = { who, text, yes, no, hand, wide, last };
      return true;
    },
    // A word at a button of the game instead of a head: as long as it stands there all the others step back.
    hint(id, text, seconds) { hint = { el: document.getElementById(id), left: seconds }; tip.show(text, { k: "gold" }); document.body.classList.add("hinting"); },
    calm() { hint = null; tip.hide(); document.body.classList.remove("hinting"); },
    yes: () => answer(true),
    no: () => answer(false),
    // Is he asking, whether it can be seen now or not?
    asks: (who) => !!q && (!who || q.who === who),
    drop(who) { if (q && (!who || q.who === who)) drop(); },
    // Only what this one is saying: he has turned to something else.
    quiet(who) { const v = said.find((p) => p.who === who); if (v) { hush(v); v.who = null; } },
    // Somebody else was put into his place: a page that was loaded again, or the yard laid out anew.
    hush() { drop(); this.calm(); for (const v of said) { hush(v); v.who = null; } },
    // Can the question be seen, who is it that speaks to the hero, and does anybody say anything?
    get seen() { return seen; },
    get who() { return q?.who || null; },
    get text() { return seen ? q.text : ""; },
    get speaker() { return (seen && q.who) || said.find((v) => v.left > 0 && v.who !== s)?.who || null; },
    get busy() { return seen || said.some((v) => v.left > 0); },
    speaks: (who) => said.some((v) => v.who === who && v.left > 0),
    // What the hand button does while he stands beside him. other: what else it could do there.
    hand(other) { return seen && far(q.who) < 2.1 && (!other || other.who || far(other) > far(q.who) - 0.2) ? q.hand : ""; },
    // A small sign at x and y that may lie on nothing he reads: how far it has to move. r: half of its size.
    aside(x, y, r, more = []) {
      const all = [...boxes(false), ...[...said.map((v) => v.plate), word, tip].map((p) => p.box), ...more].filter(Boolean).map((b) => ({ ...b, soft: false }));
      return hits(x - r, y - r, r * 2, r * 2, all) ? seat(x - r, y - r, r * 2, r * 2, all, field) : [0, 0];
    },
    // Time goes on. wait: a title stands in the middle.
    step(dt, wait = false) {
      for (const v of said) if (v.left > 0 && !(wait && v.patient) && (v.left -= dt) <= 0) { if (v.rest.length) speak(v, v.who, v.rest[0], v.rest.slice(1), v.seconds); else hush(v); }
      if (hint && (hint.left -= dt) <= 0) this.calm();
      if (!q) return;
      if (q.last && ((seen && (q.last -= dt) <= 0) || far(q.who) > q.wide + 0.4)) return drop();
      show(far(q.who) < q.wide + (seen ? 0.4 : 0) && g.quiet());
    },
    // In every picture: they follow their heads. Nobody covers another one, and none of them the hero.
    show(dt, wait = false) {
      const all = [...said.map((v) => v.plate), word, tip], others = (me) => all.filter((p) => p !== me && p.box).map((p) => p.box), over = (plate, who, high) => { const [x, y] = g.spot(who.x, g.foot(who) + high, who.z); plate.by(x, y, dt, [...others(plate), body(s), ...(who === s ? [] : [body(who)])], plate === word ? g.spot(who.x, g.foot(who), who.z)[1] : 0); };
      if (seen) over(word, q.who, 2.12);
      for (const v of said) if (v.left > 0) { v.plate.el.classList.toggle("wait", wait && !!v.patient); over(v.plate, v.who, v.high); }
      if (hint?.el) { const b = hint.el.getBoundingClientRect(); tip.at(b.left + b.width / 2, b.top); }
    },
  };
}
