// What grows in the yard: a bed of boards with dark earth, and on it potatoes, cabbages, corn or pumpkins, bare, green, tall
// and ripe. Every crop has a shape and a colour of its own, so that one sees from above what it is and how far it is.
// The hen house with its run is here as well. Only how they look; what they bring is a rule, see field.js.
import * as T from "three";
import { Kit, ball, box, cone, cyl } from "./models.js";
import { apart, rand } from "./dice.js";

const P = Math.PI, any = (a) => a[Math.floor(rand() * a.length)], wob = (v) => (rand() - 0.5) * v;
// Few corners: a phone draws four beds full of them.
const pea = new T.SphereGeometry(0.5, 7, 5), soft = new T.SphereGeometry(0.5, 10, 7), rod = new T.CylinderGeometry(0.5, 0.5, 1, 6), clod = new T.IcosahedronGeometry(0.5, 0), petal = new T.CircleGeometry(0.5, 5).rotateX(-P / 2);
// A body with ribs.
const PUMPKIN = (() => { const g = new T.SphereGeometry(0.5, 16, 7), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.84 + 0.16 * Math.abs(Math.sin(Math.atan2(z, x) * 4)); p.setXYZ(i, x * k, (y - Math.max(0, 1 - Math.hypot(x, z) * 4.4) * 0.11 * Math.sign(y)) * 0.8, z * k); } g.computeVertexNormals(); return g; })();
// A leaf that starts at the stem, goes along +z and bends down at its end. n: from so many pieces, wide: how wide where (of
// its length), up: how high it goes before it bends, down: how far it falls. Seen from both sides.
function leaf(n, wide, up, down) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, w = wide(t) / 2, y = up * Math.sin(t * P * 0.62) - down * t * t;
    // A fold in the middle, so that light and shade fall on it.
    for (const s of [-1, 0, 1]) { pos.push(s * w, y + (s ? w * 0.34 : 0), t); uv.push((s + 1) / 2, t); }
  }
  for (let i = 0; i < n; i++) for (const s of [0, 1]) { const a = i * 3 + s, b = a + 1, c = a + 3, d = a + 4; idx.push(a, c, b, b, c, d); }
  const g = new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(pos, 3)).setAttribute("uv", new T.Float32BufferAttribute(uv, 2)).setIndex(idx).toNonIndexed(), k = g.attributes.position.count, both = new T.BufferGeometry();
  g.computeVertexNormals();
  for (const [name, size] of [["position", 3], ["normal", 3], ["uv", 2]]) {
    const a = g.attributes[name].array, all = new Float32Array(a.length * 2);
    all.set(a);
    for (let i = 0; i < k; i++) for (let c = 0; c < size; c++) all[a.length + i * size + c] = (name === "normal" ? -1 : 1) * a[(i - (i % 3) + 2 - (i % 3)) * size + c];
    both.setAttribute(name, new T.BufferAttribute(all, size));
  }
  return both;
}
const ROUND = leaf(3, (t) => 0.95 * Math.sin(P * Math.min(0.96, 0.08 + t * 0.9)), 0.2, 0.22), SMALL = leaf(2, (t) => [0.12, 0.78, 0.06][Math.round(t * 2)], 0.12, 0.2), LONG = leaf(4, (t) => 0.13 * Math.sin(P * (0.12 + t * 0.84)), 0.42, 0.72);
// l: how long, a: which way it points, tilt: how steep it stands (0 flat, 1 upright), wide: wider or narrower than usual.
const put = (g, geo, hex, [x, y, z], l, a, tilt = 0.4, wide = 1) => g.add("plain", geo, hex, [x, y, z], [l * wide, l, l], [-tilt * 1.35, a, 0]);

// ---------- the bed ----------
export const SIZE = [2.6, 1.8];
const ROWS = [-0.54, 0, 0.54], EARTH = [0x54392a, 0x4a3125, 0x5f4231], TOP = 0.15;
const SIGN = { potato: 0xd8a860, cabbage: 0x9fd05a, corn: 0xffcf3a, gourd: 0xff8a26 };
function earth(g, crop, dug) {
  const [w, d] = SIZE;
  g.add("plain", box, 0x3e2a20, [0, 0.045, 0], [w - 0.12, 0.09, d - 0.12]);
  // Three ridges, and clods on them. Where something has just been dug they are lower and wilder.
  for (const z of ROWS) g.add("plain", rod, any(EARTH), [0, 0.06, z], [dug ? 0.14 : 0.2, w - 0.16, 0.42], [0, 0, P / 2]);
  for (let i = 0; i < 34; i++) { const s = 0.05 + rand() * 0.07; g.add("plain", clod, any([0x6b4a37, 0x5a3d2d, 0x483024, 0x7a5742]), [wob(w - 0.3), 0.1 + rand() * 0.05, any(ROWS) + wob(0.36)], [s, s * 0.7, s], [rand() * 3, rand() * 3, 0]); }
  // Boards around it, grey from the rain, with a peg at every corner.
  const board = (x, z, l, turn) => g.add("wood", box, any([0xd2b48a, 0xc2a278, 0xdcc09a]), [x, 0.1, z], [l, 0.2, 0.06], [0, turn, wob(0.012)]);
  for (const s of [-1, 1]) { board(0, s * (d / 2 - 0.03), w, 0); board(s * (w / 2 - 0.03), 0, d - 0.1, P / 2); for (const q of [-1, 1]) g.add("wood", box, 0x8a6c48, [s * (w / 2 - 0.07), 0.13, q * (d / 2 - 0.07)], [0.09, 0.28, 0.09]); }
  // What is in the ground stands on a small sign.
  if (!crop) return;
  g.add("wood", box, 0xc8a878, [w / 2 - 0.2, 0.3, d / 2 - 0.12], [0.045, 0.6, 0.03], [0.12, 0, 0]).add("wood", box, 0xecd5a8, [w / 2 - 0.2, 0.55, d / 2 - 0.075], [0.34, 0.24, 0.035], [-0.42, 0, 0.05]);
  const at = (x, y) => [w / 2 - 0.2 + x, 0.565 + y, d / 2 - 0.045 - y * 0.44];
  if (crop === "corn") g.add("plain", pea, SIGN.corn, at(0, 0), [0.1, 0.17, 0.05], [-0.42, 0, 0.5]);
  else if (crop === "potato") g.add("plain", pea, SIGN.potato, at(-0.02, 0), [0.17, 0.12, 0.05], [-0.42, 0, 0.3]);
  else g.add("plain", pea, SIGN[crop], at(0, 0), [0.15, crop === "gourd" ? 0.12 : 0.14, 0.05], [-0.42, 0, 0]);
}

// ---------- what grows on it ----------
// step: 0 sown, 1 green, 2 tall, 3 ripe. low: it has been trampled, everything lies on the ground and has lost its colour.
const spots = (n, far = 0.96) => ROWS.flatMap((z, r) => Array.from({ length: n - (r % 2) }, (_, i) => [((i + 0.5) / n - 0.5) * SIZE[0] * far + (r % 2 ? (SIZE[0] * far) / n / 2 : 0) + wob(0.07), z + wob(0.06)]));
const GREEN = {
  // Dark bushes with white flowers. Ripe ones turn yellow, and what lay under them lies beside them.
  potato(g, step) {
    const l = [0, 0.17, 0.33, 0.33][step], n = [0, 5, 9, 5][step], tone = step === 3 ? [0x8f9a3c, 0xa8a044, 0x7a9040, 0x86903a] : step === 1 ? [0x6fb04a, 0x7fc055] : [0x3f8a3a, 0x4f9a44, 0x358034, 0x5aa84c];
    for (const [x, z] of spots(6)) {
      const a = rand() * 6;
      for (let i = 0; i < n; i++) put(g, SMALL, any(tone), [x + wob(0.05), TOP + (i % 3) * 0.05 * (step > 1), z + wob(0.05) - (step === 3) * 0.05], l * (0.8 + rand() * 0.4), step === 3 ? P + (i - 2) * 0.5 : a + i * 2.4, i % 3 ? 0.35 : 0.75, 1.15);
      if (step === 2) for (let i = 0; i < 2; i++) g.add("plain", petal, any([0xfdf6ff, 0xeadcff]), [x + wob(0.2), TOP + 0.26 + rand() * 0.05, z + wob(0.18)], [0.09, 1, 0.09], [0, rand(), 0]);
      if (step === 3) for (let i = 0; i < 4; i++) { const b = i * 1.6 + a, r = i ? 0.15 : 0.04; g.add("plain", pea, any([0xf0c078, 0xe2aa60, 0xf8d090, 0xd49a50]), [x + Math.cos(b) * r, TOP + (i ? 0.03 : 0.12), z + Math.sin(b) * r], [0.2 + rand() * 0.06, 0.15, 0.16], [0, rand() * 3, 0]); }
    }
  },
  // Blue green rosettes, and in the end pale round heads as big as a football.
  cabbage(g, step) {
    const l = [0, 0.16, 0.31, 0.35][step], n = [0, 4, 8, 7][step], tone = step === 1 ? [0x8fcf7a, 0x7cc06c] : [0x4f9a78, 0x5fae86, 0x458c6c, 0x6fb890];
    for (const [x, z] of spots(5)) {
      const a = rand() * 6;
      for (let i = 0; i < n; i++) put(g, ROUND, any(tone), [x, TOP + (i > 4) * 0.05, z], l * (i > 4 ? 0.78 : 1) * (0.92 + rand() * 0.16), a + i * 1.26 + (i > 4) * 0.6, i > 4 ? 0.55 : 0.16, 1.1);
      if (step === 2) g.add("plain", pea, 0xa8d684, [x, TOP + 0.08, z], [0.17, 0.17, 0.17]);
      if (step === 3) { g.add("plain", soft, any([0xc6e59a, 0xb8dc8c, 0xd4eeac]), [x, TOP + 0.15, z], [0.37, 0.32, 0.37], [0, a, 0]); for (let i = 0; i < 3; i++) put(g, ROUND, 0x9fcf86, [x + Math.cos(a + i * 2.1) * 0.05, TOP + 0.02, z + Math.sin(a + i * 2.1) * 0.05], 0.32, P / 2 - (a + i * 2.1), 0.72, 0.9); }
    }
  },
  // A small wood of its own, higher than a man, golden in the end.
  corn(g, step) {
    const tall = [0, 0.3, 1.15, 1.5][step], n = [0, 4, 7, 7][step], tone = step === 3 ? [0x7fa03e, 0x93a848, 0x6f963a, 0xa8a84a] : step === 1 ? [0x86c850, 0x74b846] : [0x4f9e3c, 0x62b048, 0x458c36];
    for (const [x, z] of spots(5, 0.92)) {
      const a = rand() * 6, h = tall * (0.9 + rand() * 0.2);
      if (step > 1) g.add("plain", rod, step === 3 ? 0xb0a850 : 0x6fae4c, [x, TOP + h / 2, z], [0.05, h, 0.05], [wob(0.08), 0, wob(0.08)]);
      for (let i = 0; i < n; i++) put(g, LONG, any(tone), [x, TOP + (step > 1 ? h * (0.12 + i * 0.12) : 0), z], (step > 1 ? 0.62 - Math.abs(i - 3) * 0.05 : 0.34) * (0.9 + rand() * 0.2), a + i * 2.5, step > 1 ? 0.62 : 0.9, step > 1 ? 1.25 : 1);
      if (step > 1) for (let i = 0; i < 3; i++) put(g, SMALL, step === 3 ? 0xf0cf80 : 0xc8c86a, [x, TOP + h, z], 0.24, a + i * 2.1, 0.95, 0.3);
      if (step === 3) for (const s of [0, 2.4]) { const c = Math.cos(a + s), q = Math.sin(a + s), y = TOP + h * (s ? 0.62 : 0.84); g.add("shiny", pea, any([0xffd22e, 0xffc01c, 0xffdc50]), [x + c * 0.13, y, z + q * 0.13], [0.19, 0.42, 0.19], [q * 0.5, 0, -c * 0.5]).add("plain", cone, 0xa8b858, [x + c * 0.07, y - 0.17, z + q * 0.07], [0.18, 0.2, 0.18], [q * 0.5, 0, -c * 0.5]); }
    }
  },
  // Big leaves that creep over the boards, yellow flowers, and between them something that shines as far as the house.
  gourd(g, step) {
    const n = [0, 9, 30, 24][step], l = [0, 0.2, 0.34, 0.34][step], tone = step === 1 ? [0x86c05a, 0x76b24e] : step === 3 ? [0x6f9a48, 0x5f8a40, 0x8aa050] : [0x4f8f40, 0x5fa04a, 0x427f38];
    if (step > 1) for (let i = 0; i < 9; i++) g.add("plain", rod, 0x6f9a48, [wob(1.9), TOP + 0.03, any(ROWS) + wob(0.2)], [0.035, 0.6, 0.035], [0, rand() * 3, P / 2]);
    for (let i = 0; i < n; i++) { const [x, z] = step === 1 ? [((i % 3) - 1) * 0.8 + wob(0.2), ROWS[Math.floor(i / 3)] * 0.8 + wob(0.12)] : [((i % 6) - 2.5) * 0.44 + wob(0.2), (Math.floor(i / 6) - 1.8) * 0.36 + wob(0.14)]; put(g, ROUND, any(tone), [x, TOP + (step > 1 ? 0.1 + rand() * 0.1 : 0.02), z - l / 2], l * (0.85 + rand() * 0.35), rand() * 6, step > 1 ? 0.08 : 0.45, 1.2); }
    if (step === 2) for (let i = 0; i < 7; i++) g.add("plain", petal, 0xffc82e, [((i % 4) - 1.5) * 0.6 + wob(0.2), TOP + 0.27, (Math.floor(i / 4) - 0.5) * 0.7 + wob(0.2)], [0.17, 1, 0.17], [0, i, 0]);
    if (step === 2) for (const [x, z] of [[-0.7, 0.3], [0.2, -0.35], [0.85, 0.35]]) g.add("plain", PUMPKIN, 0x9ab04a, [x, TOP + 0.08, z], [0.26, 0.24, 0.26]);
    if (step === 3) for (const [x, z, s] of [[-0.86, 0.34, 0.6], [-0.26, -0.4, 0.54], [0.16, 0.34, 0.66], [0.8, -0.32, 0.6], [0.88, 0.5, 0.42], [-0.92, -0.42, 0.42]]) g.add("shiny", PUMPKIN, any([0xff8418, 0xf5730e, 0xff9426]), [x, TOP + s * 0.33, z], [s, s, s], [wob(0.2), rand() * 6, wob(0.2)]).add("plain", rod, 0x5f7a32, [x + 0.01, TOP + s * 0.76, z], [0.055, 0.13, 0.055], [0.3, 0, 0.3]);
  },
};
// crop: what grows there, "" for nothing. flat: what has been trampled there.
export function bed({ crop = "", step = 0, flat = "" } = {}) {
  return apart(5100 + crop.length * 37 + step * 7 + (flat ? 300 : 0), () => {
    const g = new Kit();
    earth(g, crop, !!flat);
    // Holes where the seeds lie, one little heap beside the other.
    if (crop && !step) for (const [x, z] of spots(6)) g.add("plain", clod, 0x7a5742, [x, TOP + 0.01, z], [0.15, 0.09, 0.15], [0, rand() * 3, 0]);
    // Boots have been here.
    if (flat) for (let i = 0; i < 9; i++) g.add("plain", pea, 0x2c1d16, [wob(2), 0.145, wob(1.2)], [0.13, 0.03, 0.27], [0, rand() * 6, 0]);
    const root = g.mesh(), what = crop || flat, kit = new Kit();
    if (what && (flat || step)) GREEN[what](kit, flat ? (what === "corn" ? 2 : 1) : step);
    if (!Object.keys(kit.parts).length) return root;
    if (flat) for (const list of Object.values(kit.parts)) for (const a of list) { const c = a.attributes.color.array; for (let i = 0; i < c.length; i += 3) { const v = (c[i] + c[i + 1]) / 2; c[i] = v * 0.62; c[i + 1] = v * 0.46; c[i + 2] = v * 0.22; } }
    const green = kit.mesh(root);
    green.matrixAutoUpdate = false;
    root.userData.green = green;
    sway(root, { crop, step, flat }, 0.5, 0);
    return root;
  });
}
// The wind goes through it, and between two steps it grows a little every moment. part: how far it is in its step.
const SHEAR = new T.Matrix4();
export function sway(root, { step, flat }, part, clock, pop = 0) {
  const { green } = root.userData;
  if (!green) return;
  const tall = flat ? 0.16 : (step === 3 ? 1 : 0.72 + part * 0.34) * (1 + pop), w = flat ? 0 : Math.sin(clock * 1.5) * 0.035 + Math.sin(clock * 2.7 + 1) * 0.018, v = flat ? 0 : Math.cos(clock * 1.2) * 0.03;
  // Down to the ground on their heads nobody grows: everything is measured from the earth.
  green.matrix.makeTranslation(0, TOP, 0).multiply(SHEAR.makeShear(0, 0, w, v, 0, 0)).scale(ONE.set(1, tall, 1)).multiply(DOWN);
  green.matrixWorldNeedsUpdate = true;
}
const ONE = new T.Vector3(), DOWN = new T.Matrix4().makeTranslation(0, -TOP, 0);

// ---------- the hens ----------
// The house at the back, the run before it. In the middle of it lies 0, its front is +z. HOUSE: what no hen walks through.
export const RUN = [1.6, 1.3], HOUSE = { x: -0.72, z: -0.62, hw: 0.7, hd: 0.52 }, NESTS = { x: 0.1, y: 0.62, z: -0.72 }, TROUGH = { x: 0.95, z: 0.62 };
export function coop(eggs = 0) {
  return apart(6200, () => {
    const g = new Kit(), [W, D] = RUN, RED = 0xb8422e, WHITE = 0xf2ead8, STRAW = [0xe8c878, 0xd8b45e, 0xf2d890];
    // Trodden earth and straw.
    g.add("plain", box, 0x8a6a48, [0, 0.02, 0], [W * 2 - 0.06, 0.04, D * 2 - 0.06]);
    for (let i = 0; i < 70; i++) g.add("plain", box, any(STRAW), [wob(W * 1.86), 0.045 + rand() * 0.012, wob(D * 1.84)], [0.02, 0.012, 0.2 + rand() * 0.16], [0, rand() * 3.1, 0]);
    // The fence: low pickets, so that one sees them all, and a small gate at the front.
    const picket = (x, z, turn) => g.add("wood", box, any([0xf0dcb4, 0xe2c898, 0xf6e6c4]), [x, 0.28, z], [0.075, 0.54 + rand() * 0.04, 0.025], [0, turn, wob(0.06)]);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 18; i++) picket(-W + 0.08 + i * ((W * 2 - 0.16) / 17), s * (D - 0.03), 0);
      for (let i = 0; i < 14; i++) picket(s * (W - 0.03), -D + 0.12 + i * ((D * 2 - 0.24) / 13), P / 2);
      for (const y of [0.17, 0.42]) g.add("wood", box, 0xb8905c, [0, y, s * (D - 0.055)], [W * 2 - 0.04, 0.05, 0.03]).add("wood", box, 0xb8905c, [s * (W - 0.055), y, 0], [0.03, 0.05, D * 2 - 0.04]);
      for (const q of [-1, 1]) g.add("wood", box, 0x9a7444, [s * (W - 0.04), 0.33, q * (D - 0.04)], [0.1, 0.66, 0.1]);
    }
    for (const x of [0.35, 0.85]) g.add("wood", box, 0x9a7444, [x, 0.34, D - 0.03], [0.07, 0.68, 0.09]);
    g.add("wood", box, 0x7f5f38, [0.6, 0.3, D + 0.005], [0.52, 0.05, 0.03], [0, 0, 0.75]);
    // Their house on short legs: red boards, white edges, a roof of sheets, a hole to go in and a ramp.
    const { x, z, hw, hd } = HOUSE, y = 0.3;
    for (const s of [-1, 1]) for (const q of [-1, 1]) g.add("wood", box, 0x8a6c48, [x + s * (hw - 0.08), y / 2, z + q * (hd - 0.08)], [0.09, y, 0.09]);
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const v = rand() * 0.12, tone = new T.Color(RED).multiplyScalar(0.92 + v).getHex(); g.add("plain", box, tone, [x - hw + 0.1 + i * ((hw * 2 - 0.2) / 6), y + 0.33, z + s * hd], [0.19, 0.66, 0.03]); }
    for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) g.add("plain", box, i % 2 ? RED : 0xa83a28, [x + s * hw, y + 0.33 + (i === 2 ? 0.2 : i % 2 ? 0.13 : 0.02), z - hd + 0.12 + i * ((hd * 2 - 0.24) / 4)], [0.03, 0.66 + (i === 2 ? 0.36 : i % 2 ? 0.24 : 0.04), 0.2]); for (const q of [-1, 1]) g.add("plain", box, WHITE, [x + s * hw, y + 0.33, z + q * hd], [0.07, 0.7, 0.07]); }
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) g.add("metal", box, i % 2 ? 0x8fa6ac : 0x7f959c, [x - hw - 0.1 + ((i + 0.5) * (hw * 2 + 0.2)) / 5, y + 0.86, z + s * 0.31], [(hw * 2 + 0.2) / 5 + 0.02, 0.035, 0.76], [s * 0.62, 0, 0], 0.5);
    g.add("wood", box, 0xe8d8b4, [x, y + 1.08, z], [hw * 2 + 0.24, 0.05, 0.09]);
    g.add("plain", box, 0x1c1412, [x - 0.2, y + 0.24, z + hd + 0.012], [0.28, 0.36, 0.02]);
    for (const s of [-1, 1]) g.add("plain", box, WHITE, [x - 0.2 + s * 0.17, y + 0.24, z + hd + 0.02], [0.05, 0.42, 0.03]);
    g.add("plain", box, WHITE, [x - 0.2, y + 0.45, z + hd + 0.02], [0.4, 0.05, 0.03]);
    g.add("glow", box, 0xffcf80, [x + 0.35, y + 0.4, z + hd + 0.012], [0.24, 0.2, 0.02]).add("plain", box, WHITE, [x + 0.35, y + 0.4, z + hd + 0.024], [0.03, 0.22, 0.02]).add("plain", box, WHITE, [x + 0.35, y + 0.4, z + hd + 0.024], [0.26, 0.03, 0.02]);
    g.add("wood", box, 0xc8a06a, [x - 0.2, 0.17, z + hd + 0.35], [0.26, 0.035, 0.78], [0.42, 0, 0]);
    for (let i = 0; i < 5; i++) g.add("wood", box, 0x8a6a42, [x - 0.2, 0.3 - i * 0.062, z + hd + 0.09 + i * 0.13], [0.26, 0.03, 0.03], [0.42, 0, 0]);
    // The nests at the side of it, with a lid that stands open.
    const n = NESTS;
    g.add("wood", box, 0xc89a60, [n.x, 0.4, n.z], [0.32, 0.26, 0.76]).add("plain", box, 0xf0d27a, [n.x, 0.535, n.z], [0.25, 0.03, 0.68]).add("wood", box, 0xe0bc84, [n.x - 0.14, 0.66, n.z], [0.035, 0.32, 0.8], [0, 0, 0.35]);
    for (const q of [-1, 1]) g.add("wood", box, 0x9a7444, [n.x, 0.14, n.z + q * 0.32], [0.08, 0.28, 0.08]);
    for (let i = 0; i < 14; i++) g.add("plain", box, any(STRAW), [n.x + wob(0.24), 0.555, n.z + wob(0.62)], [0.018, 0.014, 0.16], [wob(0.4), rand() * 3, 0]);
    for (let i = 0; i < Math.min(5, eggs); i++) g.add("plain", pea, i % 3 ? 0xfdf3e2 : 0xe8c09a, [n.x + 0.01 + (i % 2) * 0.09 - 0.05, 0.59, n.z - 0.24 + i * 0.12], [0.1, 0.095, 0.135], [0, i, 0]);
    // A trough with corn, a bowl of water, a perch.
    const t = TROUGH;
    g.add("wood", box, 0xb08850, [t.x, 0.09, t.z], [0.7, 0.05, 0.2]).add("plain", box, 0xf2c43c, [t.x, 0.13, t.z], [0.62, 0.05, 0.13]);
    for (const q of [-1, 1]) g.add("wood", box, 0x9a7444, [t.x, 0.13, t.z + q * 0.1], [0.72, 0.12, 0.03]).add("wood", box, 0x9a7444, [t.x + q * 0.35, 0.12, t.z], [0.03, 0.14, 0.22]);
    g.add("metal", cyl, 0xaab6ba, [1.25, 0.08, -0.35], [0.34, 0.1, 0.34]).add("shiny", cyl, 0x4a90a8, [1.25, 0.125, -0.35], [0.29, 0.015, 0.29]);
    g.add("wood", cyl, 0xb08a5a, [0.98, 0.42, -0.85], [0.05, 0.7, 0.05], [0, 0, P / 2]);
    for (const q of [-1, 1]) g.add("wood", box, 0x8a6a42, [0.98 + q * 0.3, 0.2, -0.85], [0.05, 0.42, 0.05]);
    return g.mesh();
  });
}
// Every one of them another colour. Two meshes: the body, and the head that pecks.
export const FEATHERS = [[0xc8743a, 0x7a3a1c], [0xf6efe0, 0xd8ccb4], [0x8a4a26, 0x3a2418], [0xe0a050, 0xa86a2c], [0x3c3634, 0x241f1e]];
export function hen(i) {
  const [c, dark] = FEATHERS[i % FEATHERS.length], g = new Kit(), h = new Kit(), RED = 0xd83426, BEAK = 0xf0b030;
  g.add("plain", soft, c, [0, 0.22, 0], [0.24, 0.23, 0.33]).add("plain", soft, c, [0, 0.28, 0.1], [0.17, 0.2, 0.17]);
  for (const s of [-1, 1]) g.add("plain", soft, dark, [s * 0.105, 0.23, -0.02], [0.06, 0.15, 0.23], [0.15, 0, 0]).add("plain", rod, BEAK, [s * 0.05, 0.07, 0.01], [0.022, 0.15, 0.022]).add("plain", box, BEAK, [s * 0.05, 0.008, 0.04], [0.075, 0.014, 0.1]);
  for (let j = -1; j < 2; j++) g.add("plain", box, j ? dark : c, [j * 0.035, 0.35, -0.19], [0.035, 0.2, 0.11], [-0.55, 0, j * 0.18]);
  h.add("plain", soft, c, [0, 0.05, 0.015], [0.125, 0.16, 0.125]).add("plain", cone, BEAK, [0, 0.055, 0.095], [0.045, 0.075, 0.045], [P / 2, 0, 0]).add("plain", box, RED, [0, 0.145, 0.015], [0.022, 0.06, 0.11]).add("plain", pea, RED, [0, 0.01, 0.075], [0.03, 0.06, 0.03]);
  for (const s of [-1, 1]) h.add("plain", pea, 0x14100e, [s * 0.052, 0.07, 0.045], [0.022, 0.022, 0.022]);
  const root = g.mesh(), head = new T.Group();
  head.position.set(0, 0.34, 0.13);
  h.mesh(head);
  // Five little heads are not worth five shadows.
  head.traverse((m) => (m.castShadow = false));
  root.add(head);
  root.userData.head = head;
  return root;
}

// ---------- as a thing in his hand, and for the pictures in the windows ----------
export const isFruit = (k) => ["potato", "cabbage", "egg", "omelet", "field", "coop"].includes(k);
export function fruit(k) {
  if (k === "field") return { mesh: (at) => { const m = bed({ crop: "cabbage", step: 3 }); m.rotation.set(0.3, -0.5, 0, "XYZ"); at?.add(m); return m; } };
  if (k === "coop") return { mesh: (at) => { const m = coop(3); [[0.2, 0.6, 0.6], [0.9, 0.1, 2.4], [-0.6, 0.7, 4]].forEach(([x, z, a], i) => { const q = hen(i); q.position.set(x, 0.04, z); q.rotation.y = a; m.add(q); }); m.rotation.set(0.25, -0.5, 0, "XYZ"); at?.add(m); return m; } };
  return apart(77, () => {
    const g = new Kit();
    if (k === "potato") for (const [x, y, z, a, s] of [[-0.22, 0.16, 0, 0.3, 1], [0.22, 0.15, 0.08, -0.5, 0.94], [0.02, 0.4, -0.04, 0.9, 0.86]]) { g.add("plain", ball, any([0xdcab68, 0xe6b878]), [x, y, z], [0.46 * s, 0.32 * s, 0.34 * s], [0, a, wob(0.4)]); for (let i = 0; i < 3; i++) g.add("plain", pea, 0x9a6c38, [x + Math.cos(i * 2 + a) * 0.13 * s, y + 0.13 * s, z + 0.08 * s + Math.sin(i * 2) * 0.04], [0.035, 0.02, 0.035]); }
    if (k === "cabbage") {
      // One leaf over the other, the outer ones darker and a little open.
      g.add("plain", ball, 0xd2ecaa, [0, 0.33, 0], [0.54, 0.54, 0.54]);
      for (const [n, r, y, w, h, out, c] of [[5, 0.13, 0.31, 0.4, 0.5, 0.2, [0xb4dc8c, 0xc4e49c]], [6, 0.24, 0.24, 0.4, 0.44, 0.62, [0x8cc478, 0x7cb86c]], [7, 0.36, 0.13, 0.42, 0.34, 1.02, [0x5fa468, 0x529a62]]])
        for (let i = 0; i < n; i++) { const a = (i / n) * P * 2 + r * 5; g.add("plain", soft, c[i % 2], [Math.sin(a) * r, y, Math.cos(a) * r], [w, h, 0.09], [out, a, 0]); }
    }
    if (k === "egg") for (const [x, y, z, c, a] of [[-0.18, 0.2, 0, 0xfdf3e2, 0.2], [0.18, 0.2, 0.05, 0xe8bf96, -0.25], [0.01, 0.44, -0.06, 0xfaead2, 0.5]]) g.add("shiny", ball, c, [x, y, z], [0.32, 0.41, 0.32], [0.2, 0, a]);
    if (k === "omelet") {
      // A black pan with fried eggs and golden slices.
      g.add("shiny", cyl, 0x2c3034, [0, 0.05, 0], [0.98, 0.09, 0.98]).add("plain", cyl, 0xd8963a, [0, 0.1, 0], [0.86, 0.02, 0.86]).add("shiny", box, 0x3a3f44, [0.6, 0.1, 0.1], [0.3, 0.06, 0.12], [0, -0.2, 0.12]);
      for (let i = 0; i < 9; i++) { const a = i * 0.7; g.add("plain", cyl, any([0xe8b04a, 0xd89a38, 0xf0c060]), [Math.cos(a) * 0.32, 0.13, Math.sin(a) * 0.32], [0.17, 0.035, 0.14], [wob(0.3), a, wob(0.3)]); }
      for (const [x, z] of [[-0.12, -0.1], [0.14, -0.02], [-0.02, 0.17]]) g.add("plain", ball, 0xfffaf0, [x, 0.13, z], [0.32, 0.05, 0.28]).add("shiny", ball, 0xffb21e, [x + 0.01, 0.165, z], [0.13, 0.09, 0.13]);
      for (let i = 0; i < 6; i++) g.add("plain", box, 0x5fa040, [wob(0.6), 0.16, wob(0.6)], [0.05, 0.012, 0.02], [0, i, 0]);
    }
    return g;
  });
}
