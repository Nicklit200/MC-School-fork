// His inventory at the left edge of the large pictures, as he knows it from his bag: first the backpack with everything that is in it, and
// under a thin line what lies at home and fits. What fits is bright in a frame of gold: he pulls it out with his finger, or touches it and
// it rises in its cell. What becomes of it then is the affair of rigparts.js and rignodes.js, which both use this.
// Nothing is taken from him here. As long as something hangs on his finger it only looks as if the cell had one less.
import { ITEMS } from "./data.js";
import { glyph } from "./icons.js";
import { slotCount } from "./inventory.js";
import { within } from "./rig.js";
import { lineOf } from "./wear.js";

const { abs, ceil, exp, hypot, max, min, sin, PI: P } = Math, soft = (u) => u * u * (3 - 2 * u), out = (u) => 1 - (1 - u) ** 3, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// Four in a row. So far may his thumb slip, and it is still a touch. Pressed for so long it comes out as well. So long is its way home. So
// wide is a picture in its cell, and where the column ends when nobody can measure it.
const COLS = 4, SLIP = 10, PRESS = 0.32, HOME = 0.3, SMALL = 36, EDGE = 186;
// He knows how it is done: it stands in his game, so that nobody shows it to him again.
const KNOWN = "hint:pull";
// What is painted fills so much of its picture: the picture has to be as much larger.
const DRAWN = 1.12;

// t: { s, el, art(p), play, state(p): "fit", "wait" or nothing, see good() in rig.js, kinds(): what belongs here, in its order,
// tap(c): he has touched a cell, lift(c): he pulls it out, { n, size, lift }: how many he has in his hand, how large that is on the glass and
// how far above his finger it hangs, or nothing, drop(h): he lets go of it, true when it is in its place, miss(h): it is not,
// end(h): it lies in its cell again, aim(p): where on the glass it belongs, point(p): that place shall glow, free(): nothing else is going on }.
export function createBag(t) {
  const { s, el } = t, box = el.querySelector(".bag"), list = box.querySelector(".rows"), held = el.querySelector(".held"), guide = el.querySelector(".guide");
  // hand: what hangs on his finger or flies home. grip: the finger on the column. run: how fast it still rolls. picked: the cell he has touched.
  let cells = [], hand = null, grip = null, run = 0, picked = "", edge = EDGE;
  const find = (id) => list.querySelector('[data-cell="' + id + '"]'), again = (e, name) => { if (e) { e.classList.remove(name); void e.offsetWidth; e.classList.add(name); } };
  const count = (c) => within(s, c.where, c.p) - (hand?.cell.id === c.id ? hand.n : 0);

  // ---------- what one sees ----------
  const packed = () => s.bag.slice(0, slotCount(s)).flatMap((o, i) => (o ? [{ id: "bag:" + i, where: i, p: o.k, o }] : []));
  const shelved = () => t.kinds().filter((p) => t.state(p) && within(s, "home", p) > 0).map((p) => ({ id: "home:" + p, where: "home", p, o: { k: p } }));
  // Laid out once: nothing changes its place under his finger. What fits lies in front, the rest as it lies in his bag.
  function lay() {
    const mine = packed().sort((a, b) => !t.state(a.p) - !t.state(b.p)), home = shelved(), none = '<i class="cell none"></i>';
    const cell = (c) => '<button class="cell" data-cell="' + c.id + '" data-p="' + c.p + '">' + t.art(c.p) + "<b></b>" + lineOf(c.o) + "</button>", mark = (k) => '<p class="' + k + '">' + glyph(k) + "</p>";
    cells = [...mine, ...home];
    list.innerHTML = mark("pack") + '<div class="cells">' + mine.map(cell).join("") + none.repeat(max(1, ceil(mine.length / COLS)) * COLS - mine.length) + "</div>" + (home.length ? mark("shelf") + '<div class="cells">' + home.map(cell).join("") + "</div>" : "");
    list.scrollTop = run = 0;
    draw();
  }
  function draw() {
    // Something has come back to him that was not there before.
    if (!hand && [...packed(), ...shelved()].some((c) => !cells.some((v) => v.id === c.id && v.p === c.p))) { const was = list.scrollTop; cells = []; lay(); list.scrollTop = was; return; }
    for (const c of cells) {
      const b = find(c.id), n = count(c), mine = hand?.cell.id === c.id, state = n > 0 || mine ? t.state(c.p) : "", text = n > 0 && (state || n > 1 || (ITEMS[c.p].max || 1) > 1) ? n : "", e = b.querySelector("b");
      b.className = "cell " + (n > 0 ? state || "dim" : mine ? "away" : "none") + (picked === c.id && n > 0 ? " up" : "");
      if (e.textContent !== text + "") e.textContent = text;
      b.setAttribute("aria-label", n > 0 ? ITEMS[c.p].name + ", " + n + (state ? "" : ", сюда не подходит") : "Пусто");
    }
    fade();
  }
  // Where it goes on above or below the edge it fades out.
  const fade = () => { const rest = list.scrollHeight - list.clientHeight - list.scrollTop; list.classList.toggle("more", rest > 4); list.classList.toggle("less", list.scrollTop > 4); };
  // The middle of a cell on the glass, as far as it can be seen.
  function middle(c) {
    const r = find(c.id)?.getBoundingClientRect(), b = list.getBoundingClientRect();
    return r ? [r.left + r.width / 2, b.height ? clamp(r.top + r.height / 2, b.top + 12, b.bottom - 12) : r.top + r.height / 2] : [edge / 2, innerHeight / 2];
  }
  const shake = (c) => again(find(c.id), "no"), bump = (c) => again(find(c.id), "bump");
  // So that he sees the cell that is meant.
  const reveal = (c) => { const e = find(c.id); if (!e?.offsetHeight) return; const top = e.offsetTop - list.offsetTop - 6, low = top + e.offsetHeight + 12 - list.clientHeight; list.scrollTop = clamp(list.scrollTop, low, top); fade(); };

  // ---------- something on his finger ----------
  const own = (c) => { const r = find(c.id)?.getBoundingClientRect(); return !!r?.width && grip.x > r.left - 4 && grip.x < r.right + 4 && grip.y > r.top - 4 && grip.y < r.bottom + 4; };
  function lift() {
    const c = grip.cell;
    end();
    const got = c && count(c) > 0 && t.state(c.p) === "fit" ? t.lift(c) : null;
    grip.how = got ? "take" : "no";
    if (!got) return void (c && count(c) > 0 && t.tap(c));
    picked = "";
    hand = { cell: c, p: c.p, n: 1, size: 90, lift: 40, fx: grip.x, fy: grip.y, x: grip.x, y: grip.y, px: SMALL, t: 0, back: null, snap: false, out: 0, free: 0, beyond: false, ...got };
    held.innerHTML = t.art(c.p);
    draw();
    float();
  }
  // Over the column one sees its painted picture, beyond it the thing itself: in the same place, as large, and turned in the same way. Then
  // one fades into the other. out: how far that has come, free: for how long it has been the thing itself.
  function float(dt = 0) {
    const h = hand, left = h.x - h.px * 0.42 - edge, far = h.snap || left > (h.beyond ? -14 : -4);
    h.beyond = far;
    h.out = clamp(h.out + (far ? dt : -dt) / 0.09, 0, 1);
    h.free = h.out > 0 && far ? h.free + dt : 0;
    if (h.out === 1 && held.style.opacity === "0") return;
    const px = min(h.px, h.flat || 999) * DRAWN;
    Object.assign(held.style, { width: px + "px", height: px + "px", opacity: 1 - h.out, transform: "translate(" + (h.x - px / 2).toFixed(1) + "px," + (h.y - px / 2).toFixed(1) + "px)" });
  }
  // It flies back into its cell, and nothing has happened.
  function back(miss = false) {
    if (!hand || hand.back) return;
    hand.snap = false;
    hand.back = { x: hand.x, y: hand.y, px: hand.px, t: 0 };
    if (miss) t.miss(hand);
  }
  function end() {
    const h = hand;
    if (!h) return;
    hand = null;
    clear();
    t.end(h);
    draw();
    if (h.back) bump(h.cell);
  }
  function clear() { held.innerHTML = ""; held.style.opacity = 0; }

  // ---------- how it is done ----------
  // As long as he has never pulled anything out of it a hand shows him how: out of the cell and over to the place. It stops as soon as he
  // touches something himself. wait: so long until it begins, or begins again.
  let wait = 1.6, show = null;
  function teach(dt) {
    if (s.count[KNOWN] || grip || hand || picked || !t.free()) { if (show) hide(); return void (wait = max(wait, 1.6)); }
    if (!show) { if ((wait -= dt) > 0) return; const c = cells.find((v) => count(v) > 0 && t.state(v.p) === "fit"); if (!c || !t.aim(c.p)) return void (wait = 1); show = { c, t: 0 }; guide.innerHTML = t.art(c.p) + glyph("hand"); t.point(c.p); }
    const [x, y] = middle(show.c), to = t.aim(show.c.p), v = (show.t += dt), w = soft(clamp((v - 0.55) / 1.15, 0, 1));
    if (!to || v > 2.5) { hide(); return void (wait = 1.5); }
    guide.style.transform = "translate(" + (x + (to[0] - x) * w).toFixed(1) + "px," + (y + (to[1] - y) * w - sin(w * P) * 24).toFixed(1) + "px)";
    guide.style.opacity = min(1, v / 0.3) * (1 - clamp((v - 2.1) / 0.35, 0, 1));
    guide.classList.toggle("down", v > 0.4 && v < 1.85);
  }
  function hide() { show = null; guide.style.opacity = 0; guide.innerHTML = ""; t.point(""); }

  return {
    lay, draw, middle, shake, bump, reveal, end,
    get hand() { return hand; }, get cells() { return cells.map((c) => ({ ...c, n: count(c) })); }, get edge() { return edge; },
    get picked() { return cells.find((c) => c.id === picked && count(c) > 0) || null; },
    // id: this cell, or nothing any more.
    pick(id) { picked = id || ""; draw(); },
    // The cell he would take this from.
    of(p) { return cells.find((c) => c.p === p && count(c) > 0) || null; },
    // Measured anew when the glass has changed.
    fit() { edge = box.getBoundingClientRect().right || EDGE; fade(); return edge; },
    // He does something himself: the hand that shows it goes away for a while.
    hush() { if (show) hide(); wait = max(wait, 5); },
    // ---------- fingers ----------
    down(e) {
      if (!e.target.closest?.(".bag")) return false;
      // The first finger on the glass: whatever was there before is gone, even if nobody has told so.
      if (grip && e.isPrimary) this.off();
      if (grip) return true;
      const id = e.target.closest("[data-cell]")?.dataset.cell;
      run = 0;
      grip = { id: e.pointerId, cell: cells.find((c) => c.id === id) || null, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: 0, at: performance.now(), how: "", rolls: list.scrollHeight > list.clientHeight + 4 };
      // The cells may be drawn anew while it is down: its way is told to the whole page.
      try { el.setPointerCapture?.(e.pointerId); } catch { /* The finger is up again already. */ }
      return true;
    },
    move(e) {
      if (grip?.id !== e.pointerId) return false;
      const dy = e.clientY - grip.y, now = performance.now(), dt = max(0.004, (now - grip.at) / 1000);
      grip.x = e.clientX; grip.y = e.clientY;
      if (!grip.how) {
        const X = abs(grip.x - grip.x0), Y = abs(grip.y - grip.y0);
        if (hypot(X, Y) < SLIP) return true;
        // In a long list a finger that moves up or down rolls it, one that moves sideways takes the thing out.
        if (grip.rolls && (Y > X * 1.15 || !grip.cell)) grip.how = "roll"; else if (grip.cell) lift(); else grip.how = "no";
      }
      if (grip.how === "roll") { list.scrollTop -= dy; run = run * 0.5 + (dy / dt) * 0.5; fade(); }
      if (grip.how === "take" && hand) { hand.fx = grip.x; hand.fy = grip.y; }
      grip.at = now;
      return true;
    },
    up(e) {
      if (grip?.id !== e.pointerId) return false;
      grip.x = e.clientX; grip.y = e.clientY;
      const { cell, how } = grip, slip = how === "take" && hand && hand.t < 0.5 && own(cell);
      if (performance.now() - grip.at > 90) run = 0;
      if (how === "take" && hand) {
        hand.fx = grip.x; hand.fy = grip.y;
        // His thumb has only slipped in the cell: that was a touch. Or he has laid it back there himself.
        if (own(cell)) end(); else if (t.drop(hand)) { s.count[KNOWN] = 1; hand = null; clear(); draw(); } else back(true);
      }
      grip = null;
      if ((slip || !how) && cell && count(cell) > 0) t.tap(cell);
      return true;
    },
    // His hand was taken away from it, by a call, by the X or because the glass was turned. now: there is no time to fly.
    off(e, now = false) {
      if (e ? grip?.id !== e.pointerId : !grip && !hand) return false;
      grip = null; run = 0;
      if (now) end(); else back();
      return true;
    },
    // What was pushed home while his finger was still down is in its place: the finger has nothing left to do.
    gone() { s.count[KNOWN] = 1; hand = null; clear(); if (grip) grip.how = "no"; draw(); },
    wheel(e) { if (!e.target.closest?.(".bag")) return false; list.scrollTop += e.deltaY; fade(); return true; },
    step(dt) {
      if (abs(run) > 12 && !grip) { list.scrollTop += -run * dt; run *= exp(-dt * 4.2); fade(); }
      if (grip && !grip.how && grip.cell && (grip.t += dt) > PRESS && t.state(grip.cell.p) === "fit") lift();
      teach(dt);
      if (!hand) return;
      hand.t += dt;
      const h = hand, [x, y] = middle(h.cell);
      if (h.back) {
        const u = min(1, (h.back.t += dt) / HOME), w = soft(u);
        h.x = h.back.x + (x - h.back.x) * w; h.y = h.back.y + (y - h.back.y) * w - sin(u * P) * 22; h.px = h.back.px + (SMALL - h.back.px) * w;
        if (u >= 1) return end();
      } else {
        // It grows on the first bit of its way, and rises above his finger.
        h.px = SMALL + (h.size - SMALL) * max(0.28 * out(min(1, h.t / 0.14)), soft(clamp(hypot(h.fx - x, h.fy - y) / 130, 0, 1)));
        // Near the upper edge it stays on the glass and hangs beside his finger.
        h.x = h.fx; h.y = max(h.fy - h.lift * out(min(1, h.t / 0.2)), min(h.fy, h.px * 0.46 + 2));
      }
      float(dt);
    },
  };
}
