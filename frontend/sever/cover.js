// What stops a bullet, and who is hidden behind what. Only the dead who shoot ask this, and the hero when he hides from them or shoots at them, see sentry.js: every other
// fight goes on with world.between(), which knows nothing of low things. One question for both sides, and no picture in here.
import { isTree } from "./data.js";

const { abs, ceil, hypot, max, min } = Math;
// LOW: from this height on it stops a bullet, TALL: over this nobody shoots over it. NEAR: something low protects only whoever is so near behind it, and nearer to it than the one
// who shoots: bags help the man behind them, and not the one whose barrel already looks over them. KNEE: behind what is not higher than this he has to go down to be hidden.
export const LOW = 0.5, TALL = 1.3, NEAR = 2.2, KNEE = 1.7;
const STEP = 0.12;
// What looks solid on the map and lets a bullet through. Fences, hedges and wire say it themselves (thin), see outdoor.js and layout.js.
const THIN = new Set(["chair", "stool", "barstool", "seat", "seat8", "floorlamp", "ficus", "drip", "tray", "wheelchair", "cart", "bike", "parasol", "tent8", "scarecrow", "slide", "carousel", "barrier", "gatebar", "stander8"]);
// How high those things are that come and go and stand in no drawing of the place. What is not in here stops nothing: a bush, a bicycle, a fire, a sign.
const HIGH = { rock: 1.1, ore: 1, copper: 1, coal: 1, lead: 1, sulfur: 1, titan: 1, crate: 0.8, cache: 0.9, gift: 0.7, box: 0.7, barrel: 1, container: 2.6, truck: 1.9, pickup: 1.7, ruin: 1.9, cab: 3.4, booth: 2.6, wagon: 3, trailer: 2.6 };
// What it is made of: that is what flies and rings when a bullet hits it. Everything else is stone.
const WOODEN = /^(crate|cache|gift|box|table|round|desk|counter|workbench|bench|woodpile|dresser|wardrobe|book|bed|nightstand|piano|sofa|armchair|bale|roundbale|hay|stall|picnic|wagon|cab|messtable|pallet|maptable|stump|hive|doghouse|checkout|cask|trough)/, IRON = /^(barrel|container|truck|pickup|trailer|booth|car|tractor|barrow|dumpster|lockers|files|fridge|safe|vending|washer|stove|freezer|cooler|gondola|rack|generator|tank|apc|console|server|jerry|rocketbox|bagtrain|firebarrel|biobarrel|bath|gurney|hospbed|fieldbed|aircon|cistern|genset|bowser|fireengine|lathe|pump|engine|jeep|lorry)/;
export function stuffOf(o) {
  if (!o) return "stone";
  if (o.stuff) return o.stuff;
  const k = o.name || o.t || "";
  return isTree(k) || WOODEN.test(k) ? "wood" : IRON.test(k) ? "iron" : /^sand|^bag|^sacks/.test(k) ? "sand" : "stone";
}

const highOf = (o) => (isTree(o.t) ? 9 : HIGH[o.t] || 0), wideOf = (o) => (o.turned ? hypot(o.turned.hw, o.turned.hd) : o.hw ? hypot(o.hw, o.hd) : (o.r || 0) * (o.size || 1));
// A trunk is a little thinner than what one runs into.
const inside = (o, x, z) => { const q = o.turned, dx = x - o.x, dz = z - o.z; return q ? abs(dx * q.c - dz * q.s) < q.hw && abs(dx * q.s + dz * q.c) < q.hd : o.hw ? abs(dx) < o.hw && abs(dz) < o.hd : hypot(dx, dz) < (o.r || 0) * (o.size || 1) * (isTree(o.t) ? 0.85 : 1); };
// Those of them that are near this line at all. Nothing is made anew for it: it is asked in every step of a fight.
const close = [];
function gather(world, a, ux, uz, all, l) {
  close.length = 0;
  for (const o of world.objects) {
    if ((o.l || 0) !== l || !highOf(o)) continue;
    const dx = o.x - a.x, dz = o.z - a.z, r = wideOf(o), on = dx * ux + dz * uz;
    if (on > -r && on < all + r && abs(dx * uz - dz * ux) < r) close.push(o);
  }
}
const met = { of: null, high: 0 };
function at(world, x, z, l) {
  const q = world.place?.stops?.(x, z, l);
  met.of = null; met.high = 0;
  if (q && q.high >= LOW && !THIN.has(q.of.name)) { met.of = q.of; met.high = q.high; }
  for (const o of close) if (highOf(o) > met.high && inside(o, x, z)) { met.of = o; met.high = highOf(o); }
  return met.of;
}

// The first thing that stops a bullet from a to b, or nothing. up: whoever stands at b shows himself over what he is behind, or beside it when it is a trunk. to: what becomes of it:
// x, z: where it is stopped, far: so many metres from a, high, of: the thing, own: b is right behind it, down: and has to go down for it, hard: it stops them also when he shows himself.
export const blank = () => ({ x: 0, z: 0, far: 0, high: 0, of: null, own: false, down: false, hard: false });
const spare = blank(), STOREY = { t: "storey" };
export function stop(world, a, b, up = false, to = spare) {
  const l = a.l || 0, all = hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / (all || 1), uz = (b.z - a.z) / (all || 1), n = ceil(all / STEP);
  // Nobody shoots from one storey to another.
  if ((b.l || 0) !== l) return Object.assign(to, { x: a.x, z: a.z, far: 0, high: 9, of: STOREY, own: false, down: false, hard: true });
  gather(world, a, ux, uz, all, l);
  // Where the line went into something, what that is, and how high it is at its highest.
  let from = -1, of = null, high = 0, tree = false;
  for (let i = 1; i <= n + 1; i++) {
    const d = min(all, i * STEP), now = i <= n ? at(world, a.x + ux * d, a.z + uz * d, l) : null;
    if (now) { if (from < 0) { from = max(0, d - STEP * 0.5); of = now; high = 0; tree = false; } if (met.high > high) { high = met.high; of = now; } tree ||= isTree(now.t); continue; }
    if (from < 0) continue;
    // Out of it again. Whoever is nearer to it has it for himself, if he is near at all.
    const after = i > n ? 0 : max(0, all - d + STEP * 0.5), own = after <= NEAR && after < from, his = !own && from <= NEAR;
    const hard = tree ? !own && !his : high > TALL;
    if (hard || (own && !up)) return Object.assign(to, { x: a.x + ux * from, z: a.z + uz * from, far: from, high: tree ? 2 : high, of, own, down: own && (tree || high <= KNEE), hard });
    from = -1;
  }
  return null;
}
