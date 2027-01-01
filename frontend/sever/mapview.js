// The map one sees when leaving: the miniature of the district, bigger than the screen, that is moved with a finger. He drags
// it, two fingers or the wheel bring it closer, a small button shows all of it. The pins with the names are buttons over the
// picture, the card of a place is the business of mapcard.js. All of it is made when the map opens and gone when it closes.
import * as T from "three";
import { PINS, RINGS } from "./atlas.js";
import { bend, besideOf, curve } from "./mapland.js";
import { LENS, TILT, createStage } from "./mapstage.js";

const { min, max, hypot, sin, cos, tan, exp, abs, PI } = Math;
const mix = (a, b, t) => a + (b - a) * t, hold = (v, a, b) => max(a, min(b, v));
// Points on the screen for one metre of the map: from close by, on a phone 373 points high.
const NEAR = 11, HIGH = 373, CLOSER = 1.7, TALL = 1.02, HALF = tan((LENS * PI) / 360);
// How far the point in the middle of the screen may go, and how much of a pull beyond it is felt.
const WORLD = { l: -46, r: 68, t: -33, b: 58 }, GIVE = 0.32;
// Where the name of a place stands: in front of it, so that it covers nothing. In metres of the map.
const FRONT = { 0: 5.2, 3: 6.6, 4: 9.6, 5: 7.8, 6: 6, 7: 5.6, 8: 8.4, 12: 5.4, pine1: 2.7, pine2: 2.5, pine3: 2.5, mine1: 5.2, mine2: 4.7, oak1: 3.2, oak2: 3.2, deep1: 5.2, black1: 3.4, black2: 3.4 };
// The same from far away: his house is only a sign then, and the depot makes room for the wood before it.
const AFAR = { 0: 0.6, 3: -6 };
// How big a place is for a finger that points at it and not at its name.
const WIDE = { 0: 5, 3: 7, 4: 8, 5: 8, 6: 6, 7: 5, 8: 9, 12: 9 };

export function createMapView({ renderer: R, soil, shadow, chart, size = () => [innerWidth, innerHeight], calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches }) {
  let stage = null, host = null, layer = null, pins = [], rings = [], eye = { x: 0, z: 0, px: NEAR }, goal = null, run = null, still = 0, drawn = "", full = null, tapped = null, moved = false, last = "", born = 0, whole = null;
  const fingers = new Map(), v = new T.Vector3();
  const near = () => { const [, h] = size(); return hold((NEAR * h) / HIGH, 10, 20); };
  // What the card leaves free of the screen: left, top, right, bottom. It is measured once for every card, not in every picture.
  let room = null;
  function free() {
    const [w, h] = size();
    if (room?.w === w && room.b === h) return room;
    const card = host?.querySelector(".plan"), left = card?.offsetWidth > 20 ? card.offsetLeft : 0;
    return (room = { w, l: 0, t: 0, r: left > w * 0.3 ? left : w, b: h });
  }
  const inset = () => full?.offsetLeft || 0;
  // The farther away, the more it is seen from above.
  const tilt = (px) => mix(TALL, TILT, hold((px - (whole?.px || 4)) / (near() - (whole?.px || 4)), 0, 1)), far = (px) => size()[1] / 2 / px / HALF;
  function aim({ x, z, px } = eye) {
    const [w, h] = size(), { cam } = stage;
    if (abs(cam.aspect - w / h) > 1e-4) { cam.aspect = w / h; cam.updateProjectionMatrix(); }
    stage.look(x, z, far(px), tilt(px));
  }
  // From the land to the screen, and back to the ground.
  const project = (x, y, z) => { const [w, h] = size(); v.set(x, y, z).project(stage.cam); return [((v.x + 1) * w) / 2, ((1 - v.y) * h) / 2]; };
  function groundAt(sx, sy) {
    const [w, h] = size(), o = stage.cam.position;
    v.set((sx / w) * 2 - 1, 1 - (sy / h) * 2, 0.5).unproject(stage.cam).sub(o);
    const t = v.y < -1e-3 ? -o.y / v.y : 400;
    return [o.x + v.x * t, o.z + v.z * t];
  }

  // ---------- what stands on it ----------
  const spotOfKey = (key) => key.split(":")[1] || key;
  // What he has chosen: the ring around it, how wide that is, and the way from him to there.
  let goalOf = null;
  function choose() {
    const all = layer.querySelector(".chosen"), el = all.querySelector(".goal"), p = pins.find((q) => q.key && !q.me && q.el.classList.contains("on"));
    all.hidden = !p;
    all.classList.toggle("shut", !!p?.el.classList.contains("shut"));
    goalOf = p ? { el, lines: [...layer.querySelectorAll(".route polyline")], at: p.mid, wide: p.wide + 0.6, way: chart.way(p.key).flatMap((path) => curve(path, 1.1)) } : null;
  }
  const over = (x, z) => max(0.3, stage.ground(x, z)) + 0.2;
  function shine() {
    if (!goalOf) return;
    const { el, lines, at: [x, z], wide } = goalOf, [sx, sy] = project(x, over(x, z), z), w = 2 * wide * eye.px;
    el.style.cssText = "transform:translate3d(" + sx.toFixed(1) + "px," + sy.toFixed(1) + "px,0);--w:" + w.toFixed(0) + "px;--h:" + (w * sin(tilt(eye.px))).toFixed(0) + "px";
    // It ends at the ring and does not run through it.
    const pts = goalOf.way.filter(([a, b]) => hypot(a - x, b - z) > wide * 0.9).map(([a, b]) => project(a, over(a, b), b).map((q) => q.toFixed(1)).join()).join(" ");
    for (const l of lines) l.setAttribute("points", pts);
  }
  function attach(root) {
    host = root;
    layer = root.querySelector(".atlas");
    if (!layer) return;
    full = root.querySelector(".whole");
    const all = PINS;
    pins = [...layer.querySelectorAll("[data-pin]")].map((el) => { const p = all.find((q) => q.key === el.dataset.pin), [x, z] = p.at, id = spotOfKey(p.key); return { el, key: p.key, x, z: z + (FRONT[id] ?? 3), y: 0.4, mid: [x, z], wide: WIDE[id] ?? 3.4, wild: !!p.spot, me: el.classList.contains("me"), w: el.offsetWidth }; });
    pins.push(...[...layer.querySelectorAll("[data-news]")].map((el) => { const p = PINS.find((q) => q.spot === el.dataset.news), by = besideOf(p.spot); return { el, news: true, x: p.at[0] + by[0], z: p.at[1] + by[1], y: 5, w: el.offsetWidth }; }));
    // The backpack he has lost keeps its room among the names like something that has been announced.
    pins.push(...[...layer.querySelectorAll("[data-flare]")].map((el) => { const [x, z] = el.dataset.flare.split(",").map(Number); return { el, news: true, flare: true, x, z, y: 0.3, w: el.offsetWidth }; }));
    choose();
    rings = [...layer.querySelectorAll("[data-ring]")].map((el) => ({ el, ...RINGS[el.dataset.ring], at: 0, w: el.offsetWidth, h: el.offsetHeight }));
    listen();
    last = drawn = "";
    room = null;
    lay(true);
  }
  // Every sign to its place on the screen. rest: the picture stands still, now the names may find their room.
  let sorted = 0;
  function lay(rest) {
    if (!layer) return;
    const small = eye.px < near() * 0.62;
    // From far away the sign of a wood lies on the wood itself, so that every one of them has room for a finger.
    for (const p of pins) { const [x, y] = small && p.wide && (p.wild || p.key in AFAR) ? project(p.mid[0], 1, p.mid[1] + (AFAR[p.key] ?? 0.6)) : project(p.x, p.y, p.z); p.sx = x; p.sy = y; p.el.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0) translate(-50%,-50%)"; }
    shine();
    if (small !== layer.classList.contains("small")) { layer.classList.toggle("small", small); full?.classList.toggle("on", small); }
    // While it moves they find their room again several times in a second.
    if (rest || performance.now() - sorted > 160) { sorted = performance.now(); settle(); }
    for (const r of rings) { const [x, y] = project(...onRing(r, r.at)); r.el.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0) translate(-50%,-50%)"; }
  }
  // The last ring has no end: its word stands behind the line of the one before it.
  const onRing = ({ by, edge }, a) => { const r = bend(a, by === "car" ? 67 : edge); return [sin(a) * r, 0.5, cos(a) * r]; };
  // No two names lie on top of each other: where there is no room for both, the less important one keeps only its sign. And the
  // line of every ring gets its word where one can read it.
  function settle() {
    // The two round buttons have their corners for themselves.
    const area = free(), [w, h] = size(), boxes = [], corners = [[0, h - 66, 66 + inset(), h], [w - 62, 0, w, 62]], hit = (b) => boxes.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]);
    const rank = (p) => (p.flare ? 2.5 : p.news ? 0 : p.el.classList.contains("on") ? 1 : p.el.classList.contains("me") ? 2 : p.wild ? (p.el.classList.contains("shut") ? 5 : 4) : 3);
    const small = layer.classList.contains("small"), dot = (p) => (p.flare ? [p.sx - 11, p.sy - 11, p.sx + 11, p.sy + 11] : p.news ? (small ? [p.sx - 16, p.sy - 16, p.sx + 16, p.sy + 16] : [p.sx - p.w / 2 - 3, p.sy - 16, p.sx + p.w / 2 + 3, p.sy + 16]) : [p.sx - 13, p.sy - 13, p.sx + 13, p.sy + 13]), order = [...pins].sort((a, b) => rank(a) - rank(b));
    for (const p of order) {
      const box = p.news ? dot(p) : [p.sx - p.w / 2 - 2, p.sy - 13, p.sx + p.w / 2 + 2, p.sy + (p.me ? 28 : 13)];
      // From far away the woods and mines around the house are only signs.
      const bare = !p.news && ((small && (p.wild || p.key === "0") && !p.me) || hit(box) || pins.some((q) => { if (q === p) return false; const b = dot(q); return box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]; }));
      p.el.classList.toggle("bare", bare);
      boxes.push(bare ? dot(p) : box);
    }
    boxes.push(...corners);
    for (const r of rings) {
      let best = null;
      // First where it was, then lower left, where nothing lies over it.
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * 2 * PI, [x, y] = project(...onRing(r, a)), b = [x - r.w / 2 - 4, y - r.h / 2 - 3, x + r.w / 2 + 4, y + r.h / 2 + 3];
        if (b[0] < area.l + 8 || b[2] > area.r - 8 || b[1] < 8 || b[3] > area.b - 8 || hit(b)) continue;
        const worth = (i === r.i ? 90 : 0) - hypot(x - mix(area.l, area.r, 0.3), y - area.b * 0.8);
        if (!best || worth > best.worth) best = { worth, a, i, b };
      }
      r.el.classList.toggle("off", !best);
      if (best) { r.at = best.a; r.i = best.i; boxes.push(best.b); }
    }
  }

  // ---------- his fingers ----------
  // Beyond the edge it goes harder and harder.
  // kept: where it has been opened. From there he sees what he has chosen beside the card, and nothing pulls it back.
  let kept = null;
  const limit = (px = eye.px) => { const k = hold((px - all().px) / (near() - all().px), 0, 1), c = all(), f = free(), side = (size()[0] - f.r) / 2 / px, q = { l: mix(c.x, WORLD.l, k), r: mix(c.x, WORLD.r, k) + side, t: mix(c.z, WORLD.t, k), b: mix(c.z, WORLD.b, k) }; return kept && px >= kept.px - 0.01 ? { l: min(q.l, kept.x), r: max(q.r, kept.x), t: min(q.t, kept.z), b: max(q.b, kept.z) } : q; };
  function shift(dx, dz) {
    const q = limit();
    if ((eye.x < q.l && dx < 0) || (eye.x > q.r && dx > 0)) dx *= GIVE;
    if ((eye.z < q.t && dz < 0) || (eye.z > q.b && dz > 0)) dz *= GIVE;
    eye.x += dx;
    eye.z += dz;
  }
  // As far away as it takes to see all of it. Worked out once for every size of the screen.
  function all() {
    const [w, h] = size(), key = w + "x" + h;
    if (whole?.key === key || !stage) return whole || { x: 10, z: 14, px: 4 };
    const was = { ...eye }, c = { key, x: 10, z: 14, px: 4.2 }, edge = min(26, w * 0.035);
    whole = c;
    for (let i = 0; i < 6; i++) {
      stage.cam.aspect = w / h;
      stage.cam.updateProjectionMatrix();
      stage.look(c.x, c.z, far(c.px), TALL);
      // Every place with all that stands on it, and with its name below it.
      let [l, t, r, b] = [1e9, 1e9, -1e9, -1e9];
      for (const [key2, x, z] of PINS.map((p) => [p.key, ...p.at])) { const id = spotOfKey(key2), d = WIDE[id] ?? 3.4, [x1, y1] = project(x - d, id === "8" ? 9 : 2.5, z - d * 0.7), [x2, y2] = project(x + d, 0, z + (FRONT[id] ?? 3)); l = min(l, x1, (x1 + x2) / 2 - 44); r = max(r, x2, (x1 + x2) / 2 + 44); t = min(t, id in AFAR ? project(x, 1, z + AFAR[id])[1] - 16 : y1); b = max(b, y2 + 14); }
      const k = min((w - 2 * edge) / (r - l), (h - 2 * edge * 0.5) / (b - t));
      c.x += ((l + r) / 2 - w / 2) / c.px;
      c.z += ((t + b) / 2 - h / 2) / c.px / sin(TALL);
      c.px *= mix(1, k, 0.9);
    }
    Object.assign(eye, was);
    aim();
    return whole;
  }
  function zoom(k, sx, sy) {
    const before = groundAt(sx, sy), lo = all().px;
    eye.px = hold(eye.px * k, lo * 0.92, near() * CLOSER);
    aim();
    const after = groundAt(sx, sy);
    eye.x += before[0] - after[0];
    eye.z += before[1] - after[1];
    aim();
  }
  function listen() {
    const el = layer, at = (e) => { const b = el.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    fingers.clear();
    el.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      const [x, y] = at(e);
      if (!fingers.size) moved = false;
      fingers.set(e.pointerId, { x, y, x0: x, y0: y, t: e.timeStamp, on: e.target.closest("[data-op]"), trail: [] });
      goal = run = null;
      if (fingers.size > 1) moved = true;
    });
    const move = (e) => {
      const f = fingers.get(e.pointerId);
      if (!f || !stage) return;
      const [x, y] = at(e), [a, b] = [...fingers.values()];
      if (!moved && hypot(x - f.x0, y - f.y0) < 7) return;
      if (!moved) { moved = true; f.x = f.x0; f.y = f.y0; try { el.setPointerCapture(e.pointerId); } catch { /* The finger is gone already. */ } layer.classList.add("drag"); }
      if (b) {
        // Two fingers: how far they are apart, and where their middle is.
        const was = [hypot(a.x - b.x, a.y - b.y), (a.x + b.x) / 2, (a.y + b.y) / 2];
        f.x = x; f.y = y;
        const now = [hypot(a.x - b.x, a.y - b.y), (a.x + b.x) / 2, (a.y + b.y) / 2], from = groundAt(was[1], was[2]), to = groundAt(now[1], now[2]);
        shift(from[0] - to[0], from[1] - to[1]);
        aim();
        zoom(max(40, now[0]) / max(40, was[0]), now[1], now[2]);
      } else {
        const from = groundAt(f.x, f.y), to = groundAt(x, y), x1 = eye.x, z1 = eye.z;
        f.x = x; f.y = y;
        shift(from[0] - to[0], from[1] - to[1]);
        f.trail.push([e.timeStamp, eye.x - x1, eye.z - z1]);
        if (f.trail.length > 8) f.trail.shift();
        aim();
      }
      still = 0;
    };
    const up = (e) => {
      const f = fingers.get(e.pointerId);
      if (!f) return;
      fingers.delete(e.pointerId);
      const [x, y] = at(e);
      if (!moved) {
        tapped = [x, y];
        // While another finger rests on the glass the browser makes no click. What came down before he could see the map is no tap.
        if (e.type === "pointerup" && !e.isPrimary && e.pointerType !== "mouse" && performance.now() - born > 400) f.on?.click();
        return;
      }
      if (fingers.size) return;
      layer?.classList.remove("drag");
      // Let go while it moves, and it glides on.
      const list = f.trail.filter(([t]) => e.timeStamp - t < 90), span = list.length > 1 ? (e.timeStamp - list[0][0]) / 1000 : 0;
      if (span > 0.012 && !calm()) run = { x: list.reduce((q, [, dx]) => q + dx, 0) / span, z: list.reduce((q, [, , dz]) => q + dz, 0) / span };
      still = 0;
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    // What the finger leaves behind after it has moved the map is no tap on the pin below it.
    el.addEventListener("click", (e) => { if (e.detail && moved) { e.stopPropagation(); e.preventDefault(); } }, true);
    host.querySelector(".atlas").addEventListener("wheel", (e) => { e.preventDefault(); goal = run = null; const [x, y] = at(e); zoom(exp(-hold(e.deltaY, -160, 160) * 0.0022), x, y); still = 0; }, { passive: false });
  }

  // With keys: the arrows or W A S D move it, plus and minus bring it closer.
  const KEYS = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
  function press(e) {
    if (!layer?.isConnected) return;
    const [w, h] = size(), k = KEYS[e.code], by = { Equal: 1.18, NumpadAdd: 1.18, Minus: 1 / 1.18, NumpadSubtract: 1 / 1.18 }[e.code];
    if (!k && !by) return;
    e.preventDefault();
    goal = null;
    if (k) run = { x: hold((run?.x || 0) + (k[0] * 260) / eye.px, -900 / eye.px, 900 / eye.px), z: hold((run?.z || 0) + (k[1] * 260) / eye.px, -900 / eye.px, 900 / eye.px) };
    else zoom(by, w / 2, h / 2);
    still = 0;
  }

  // ---------- where it looks ----------
  // Glides there. now: at once.
  function go(to, now = false) {
    run = null;
    const q = { x: eye.x, z: eye.z, px: eye.px, ...to };
    if (now || calm()) { Object.assign(eye, q); goal = null; aim(); lay(true); still = 0; return; }
    goal = { from: { ...eye }, to: q, t: 0, long: hold(hypot(q.x - eye.x, q.z - eye.z) / 60 + abs(q.px - eye.px) / 22, 0.25, 0.7) };
  }
  // The point in the middle of the screen that brings a place into the middle of what the card leaves free.
  const centred = ([x, z], px) => { const [w] = size(), f = free(); return { x: x + (w - (f.l + f.r)) / 2 / px, z: z + 2.7, px }; };
  // What a place takes on the screen: left, top, right, bottom, with its name below it and the sign above it.
  const box = (p) => { const [x, y] = project(p.x, p.y, p.z), half = max(p.w / 2, p.wide * eye.px * 0.9) + 6; return [x - half, project(p.mid[0], p.key === "8" ? 9 : 3, p.mid[1] - p.wide * 0.8)[1] - 34, x + half, y + 20]; };
  // Can it be seen completely beside the card?
  const seen = (p) => { const f = free(), [l, t, r, b] = box(p); return l > f.l && r < f.r && t > f.t && b < f.b; };
  // Moves the view just so far that all of these can be seen, and into the middle of them when they are too far apart. Is there room for them?
  function take(list) {
    const f = free(), by = (a, z) => (a + z < 0 ? (a - z) / 2 : a < 0 ? a : z < 0 ? -z : 0);
    let fits = true;
    // Three times, because what is farther away on the land is smaller on the screen.
    for (let i = 0; i < 3; i++) {
      const at = list.map(box), l = min(...at.map((q) => q[0])) - f.l, t = min(...at.map((q) => q[1])) - f.t, r = f.r - max(...at.map((q) => q[2])), b = f.b - max(...at.map((q) => q[3]));
      fits = l + r >= 0 && t + b >= 0;
      eye.x += by(l, r) / eye.px;
      eye.z += by(t, b) / eye.px / sin(tilt(eye.px));
      aim();
    }
    return fits;
  }
  // Only when it cannot be seen like that. Then it comes into the middle of what is free.
  function show(key) {
    const p = pins.find((q) => q.key === key);
    if (!p || !stage) return;
    const px = goal ? goal.to.px : eye.px, small = px < near() * 0.62;
    if (small) return go(centred(p.mid, near()));
    const was = { ...eye };
    if (goal) Object.assign(eye, goal.to);
    aim();
    const ok = seen(p), to = { ...eye };
    Object.assign(eye, was);
    aim();
    if (!ok) go(centred([p.mid[0], p.mid[1] - (p.key === "8" ? 4 : 2)], px)); else if (goal) go(to);
  }
  // The pin a finger means that has come down on the land: the nearest one, by its name or by the place itself.
  function under() {
    if (!tapped || !stage) return null;
    const [x, y] = tapped, hits = pins.filter((p) => p.key).map((p) => { const [mx, my] = project(p.mid[0], 1, p.mid[1]); return [p.key, min(hypot(mx - x, (my - y) * 1.15) - min(30, p.wide * eye.px * 0.42), hypot(p.sx - x, p.sy - y))]; }).sort((a, b) => a[1] - b[1]);
    return hits[0] && hits[0][1] < 30 ? hits[0][0] : null;
  }
  function overview() {
    const c = all();
    if (eye.px > near() * 0.62) go({ x: c.x, z: c.z, px: c.px });
    else go(centred(chart.point(chart.me), near()));
  }

  return {
    get on() { return !!stage; }, get eye() { return { ...eye }; }, get stage() { return stage; }, get busy() { return !!(goal || run || fingers.size); },
    // key: the place he may want to go to. It looks at where he is, a little drawn towards that.
    open(root, key) {
      if (!stage) {
        const from = performance.now();
        stage = createStage(R, { soil, shadow: shadow?.(), state: chart.state() });
        this.took = performance.now() - from;
        window.addEventListener("keydown", press);
        eye = { x: 0, z: 0, px: near() };
        aim();
        this.fresh = true;
        born = performance.now();
      }
      attach(root);
      if (!this.fresh) return;
      this.fresh = false;
      // It goes only so far that both can be seen, and as long as his own place stays in the picture. When there is no room for both it
      // looks from higher up: what he has chosen, and the way there, he sees at once.
      const here = chart.point(chart.me), there = chart.point(key || chart.me), f = free(), low = FRONT[spotOfKey(chart.me)] ?? 3, least = all().px, two = pins.filter((p) => p.key && [chart.me, key].includes(p.key));
      const pull = (d, a, b) => hold(d * 0.04 + (d < -a ? d + a : d > b ? d - b : 0), -b, a);
      for (let px = near(); ; px = max(px * 0.94, least)) {
        const wide = ((f.r - f.l) / px / 2) * 0.86 - 5, up = (f.b - f.t) / px / 2 / sin(TILT);
        Object.assign(eye, centred([here[0] + pull(there[0] - here[0], wide, wide), here[1] + pull(there[1] - here[1], up - 4, max(0, up - 6.5 - low))], px));
        aim();
        if (take(two) || px <= least) break;
      }
      kept = { ...eye };
      go({ ...eye }, true);
      if (!calm()) { const end = { ...eye }; Object.assign(eye, { px: end.px * 0.8, z: eye.z + 1.5 }); aim(); go(end); goal.long = 0.55; }
    },
    attach, show, under, overview, choose: () => { if (layer) { choose(); shine(); } }, look: (x, z, px = eye.px) => go({ x, z, px }, true),
    // The next picture. It is only drawn when something has moved.
    frame(dt) {
      if (!stage) return;
      if (goal) {
        goal.t = min(1, goal.t + dt / goal.long);
        const u = 1 - (1 - goal.t) ** 3;
        for (const k of ["x", "z", "px"]) eye[k] = mix(goal.from[k], goal.to[k], u);
        if (goal.t >= 1) goal = null;
        still = 0;
      } else if (!fingers.size) {
        if (run) {
          shift(run.x * dt, run.z * dt);
          const f = exp(-dt * 4.2);
          run.x *= f; run.z *= f;
          if (hypot(run.x, run.z) * eye.px < 12) run = null;
          still = 0;
        }
        // Pulled too far it comes back by itself.
        const q = limit(), x = hold(eye.x, q.l, q.r), z = hold(eye.z, q.t, q.b), low = max(eye.px, all().px), back = 1 - exp(-dt * 11);
        if (abs(x - eye.x) + abs(z - eye.z) + abs(low - eye.px) > 0.01) { eye.x = mix(eye.x, x, back); eye.z = mix(eye.z, z, back); eye.px = mix(eye.px, low, back); if (run) { run.x *= 0.8; run.z *= 0.8; } still = 0; }
      }
      const [w, h] = size(), now = [eye.x.toFixed(3), eye.z.toFixed(3), eye.px.toFixed(3), w, h].join();
      if (now !== drawn) { drawn = now; aim(); lay(false); stage.draw(); still = 0; }
      else if (!still++ && !fingers.size && now !== last) { last = now; lay(true); }
    },
    // The card has changed, or something else has been drawn where the land was.
    redraw() { drawn = last = ""; room = null; },
    close() {
      if (!stage) return;
      window.removeEventListener("keydown", press);
      stage.gone();
      stage = host = layer = goal = run = whole = full = kept = null;
      pins = rings = [];
      goalOf = null;
      fingers.clear();
      drawn = last = "";
      room = null;
    },
  };
}
