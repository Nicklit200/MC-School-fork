// A post on the old road that somebody has held until he died, and still holds: bags of sand across the asphalt, a fire in a drum, a
// lorry with a box that was meant for him, a sentry box on whose wall he has counted how long his relief has not come, and the graves
// of those who stood here with him, the last one still open. Those who came along the road lie on it where they were hit.
// Everything is measured along the road (u: metres away from whoever comes) and beside it (v: to the side from which the camera looks
// down, so that what is tall stands on the other one and hides nobody). Whoever comes finds things on his side that stop a bullet, and
// two ways from one to the next: many short ones, or two long ones. What the event is and when it happens is told by events.js.
import { rand } from "./dice.js";
import { kit } from "./props.js";
import { warning } from "./roadside/bunker.js";
import { BOX, PLAN, WHOLE, gun } from "./posts.js";

const P = Math.PI, E = P / 2, { pick, wob, wheel } = kit, { sin, cos, hypot, atan2, max, min, round } = Math;
const times = (n, draw) => { for (let i = 0; i < n; i++) draw(i, i / max(1, n - 1)); }, both = (draw) => { draw(-1); draw(1); };
// The first one of his life sees him a little earlier, two steps before the first block: then he has time to get behind it.
const FAR = { sight: 12 };
const SAGE = 0x74805a, DEEP = 0x4c5638, LID = 0x5c6844, IRON = 0x2c302a, RUST = 0xa8684a, RED = 0xb4382a, WHITE = 0xe8e4da, SAND = [0xd8bc88, 0xc8aa78, 0xe0c898, 0xbca070], STONE = 0xc8c4ba;

// ---------- what it is made of ----------
// Each of them stands in the middle of its own frame and looks along +z, to where they come from. Its size is what the grid knows of it.
// Bags of sand, laid like bricks. slot: where in the upper row a barrel lies.
function sandbags(b, l, rows = 5, slot = null) {
  const n = max(2, round(l / 0.62)), w = l / n;
  b.mark("shade", 0x000000, 0, 0, l + 0.9, 1.2, 0, 0.55, 0.007).mark("sand", 0xe4cc98, wob(0.4), 0.5, l * 1.05, 1.5, wob(0.2), 0.85, 0.013);
  for (let y = 0; y < rows; y++) for (let i = 0; i < n + (y % 2); i++) {
    const x = (i + (y % 2 ? 0 : 0.5)) * w - l / 2;
    if (y === rows - 1 && slot !== null && Math.abs(x - slot) < w * 0.55) continue;
    b.soft("fabric", pick(SAND), x, y * 0.18, wob(0.07), w - 0.01, 0.215, 0.46 - y * 0.015, 0.095, wob(0.08), wob(0.2), wob(0.1));
  }
}
// A block of concrete as they lie about on every building site. A burst has taken one of its corners: one sees the iron in it.
function slab(b, w = 1.9, h = 0.9, d = 0.56) {
  const q = w * 0.2;
  b.shade(w, d, 0.6).mark("rubble", 0xffffff, w * 0.32, -d, 1.5, 1.2, 0.4, 0.8, 0.014);
  b.soft("concrete", STONE, -q / 2, 0, 0, w - q, h, d, 0.045).soft("concrete", STONE, (w - q) / 2 - 0.01, 0, 0, q, h * 0.76, d, 0.05, 0, 0.03).soft("concrete", 0xb4b0a6, w / 2 - q * 0.8, h * 0.68, -0.06, q * 0.7, h * 0.18, d * 0.6, 0.06, 0.2, 0.3, -0.3);
  times(3, (i) => b.rod("*metal", RUST, w / 2 - q + 0.02, h * 0.84, -d * 0.3 + i * d * 0.3, w / 2 - q + 0.24 + i * 0.05, h * (0.88 + i * 0.04), -d * 0.32 + i * d * 0.34, 0.012, 4));
  for (const x of [-w * 0.34, w * 0.14]) b.ring("*metal", RUST, x, h, 0, 0.09, 0.014, E, 0.3, 0, 12, 4);
  // What is left of its paint, on the side everybody saw who came.
  const s = 0.22; times(5, (i) => { const x = -w / 2 + 0.16 + i * s * 1.18; b.face("plain", i % 2 ? WHITE : RED, [[x, 0.26, d / 2 + 0.006], [x + s, 0.26, d / 2 + 0.006], [x + s + 0.12, 0.6, d / 2 + 0.006], [x + 0.12, 0.6, d / 2 + 0.006]], 0, 1, 0.85); });
}
// A long box of the army with battens and loops of rope.
function case2(b, w, h, d, star = false) {
  b.box("plain", SAGE, 0, 0, 0, w, h * 0.84, d).box("plain", LID, 0, h * 0.84, 0, w + 0.04, h * 0.16, d + 0.04);
  both((s) => b.box("plain", LID, s * w * 0.34, 0, 0, 0.08, h + 0.012, d + 0.06).ring("fabric", 0xc8b080, s * (w / 2 + 0.01), h * 0.5, 0, 0.07, 0.014, 0, 0, E, 10, 4).box("*metal", 0x8a8e84, s * w * 0.18, h * 0.66, d / 2 + 0.02, 0.05, h * 0.24, 0.02));
  if (star) b.smear("star5", 0xd8d0b0, 0, h * 0.2, d / 2 + 0.008, h * 0.5, h * 0.5, 0, 0.8);
}
// Three of them on top of each other, and a helmet nobody wears any more. 1.7 x 0.92, 0.92 high.
function stack(b) {
  b.shade(1.7, 0.92, 0.6);
  b.frame(0, 0, 0.23, 0, 0.02, 0, () => case2(b, 1.62, 0.44, 0.44, true)).frame(0.03, 0, -0.24, 0, -0.02, 0, () => case2(b, 1.56, 0.44, 0.42)).frame(-0.06, 0.44, 0.02, 0, 0.09, 0, () => case2(b, 1.5, 0.44, 0.5, true));
  b.lathe("*plain", 0x5c6a48, [[0.17, 0], [0.16, 0.08], [0.09, 0.15], [0, 0.17]], 0.34, 0.88, 0, 12, 0.1, 0, -0.14);
}
// A drum with holes that somebody has hit into it, and what burns in it.
function drum(b) {
  b.shade(0.6, 0.6, 0.6).mark("soot", 0xffffff, 0, 0, 1.9, 1.9, 0, 0.8, 0.012);
  b.lathe("metal", 0x6a5a4c, [[0.285, 0], [0.285, 0.28], [0.3, 0.3], [0.285, 0.32], [0.285, 0.58], [0.3, 0.6], [0.285, 0.62], [0.285, 0.86], [0.26, 0.86], [0.25, 0.72], [0, 0.72]], 0, 0, 0, 14);
  times(10, (i) => { const a = i * 0.628; b.box("!plain", i % 3 ? 0xff7a20 : 0xffa838, sin(a) * 0.284, 0.16 + (i % 2) * 0.3, cos(a) * 0.284, 0.09, 0.075, 0.03, 0, a, 0.3); });
  times(5, (i) => b.rod("bark", 0x3a2c24, sin(i * 1.3) * 0.16, 0.66, cos(i * 1.3) * 0.16, sin(i * 1.3 + 0.5) * 0.26, 1.02 + wob(0.16), cos(i * 1.3 + 0.5) * 0.24, 0.03, 5)); times(4, (i) => b.box("!plain", 0xff6a1c, wob(0.26), 0.73, wob(0.26), 0.12, 0.05, 0.1, 0, i));
}
// A band of colour that runs slantwise over a board of w x h: what is outside of it is cut off. Points in its own plane.
function slant(w, h, from, to, rise) {
  let pts = [[-w / 2, from], [w / 2, from + rise], [w / 2, to + rise], [-w / 2, to]];
  for (const [low, k] of [[0, 1], [h, -1]]) { const out = []; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], a = (p[1] - low) * k, c = (q[1] - low) * k; if (a >= 0) out.push(p); if (a * c < 0) { const t = a / (a - c); out.push([p[0] + (q[0] - p[0]) * t, low]); } }); pts = out; }
  return pts;
}
// The box of a sentry with its stripes. open to +z. side: on which of its walls he has counted the days, 1: +x, -1: -x.
function sentrybox(b, side, days) {
  const w = 1.02, h = 2.05, t = w / 2;
  b.shade(w, w, 0.6);
  for (const [x, z, a] of [[t, 0, E], [-t, 0, -E], [0, -t, P]]) b.frame(x, 0, z, 0, a, 0, () => {
    b.box("plank", 0xe4e0d6, 0, 0, -0.03, w, h, 0.06);
    for (let k = -2; k < 6; k++) { const pts = slant(w, h, k * 0.62, k * 0.62 + 0.31, 0.62); if (pts.length > 2) b.face("plain", RED, pts.map(([X, Y]) => [X, Y, 0.004]), 0, 1, 0.9); }
  });
  for (const [x, z] of [[-t, t], [t, t], [-t, -t], [t, -t]]) b.box("wood", DEEP, x, 0, z, 0.1, h + 0.04, 0.1);
  b.box("plank", 0x3a3028, 0, 0.03, 0, w - 0.1, 0.05, w - 0.1).box("plain", 0x14100c, 0, 0.1, -t + 0.07, w - 0.1, h - 0.2, 0.02).box("wood", 0x6a5a48, 0, 0.5, -t + 0.24, w - 0.14, 0.05, 0.3);
  b.lathe("sheet", 0x6c7860, [[0.86, 0], [0.84, 0.05], [0.06, 0.46], [0, 0.46]], 0, h, 0, 4, 0, P / 4).ball("*metal", 0x8a9294, 0, h + 0.5, 0, 0.05, 0.05, 0.05, 7, 5);
  // The days: bundles of five in white chalk on a board, and over them the word for what he waits for.
  b.frame(side * (t + 0.008), 0, 0, 0, side * E, 0, () => {
    b.box("wood", 0x3c4434, 0, 0.62, 0, 0.86, 1.14, 0.02).smear("relief", 0xf0ece0, 0, 1.46, 0.013, 0.72, 0.24, 0, 0.95);
    times(days, (i) => { const g = Math.floor(i / 5), k = i % 5, x = -0.3 + (g % 3) * 0.28, y = 1.2 - Math.floor(g / 3) * 0.2; if (k < 4) b.box("plain", 0xece8dc, x + k * 0.045, y, 0.012, 0.014, 0.14, 0.004, 0, 0, wob(0.16)); else b.box("plain", 0xece8dc, x + 0.068, y + 0.06, 0.014, 0.22, 0.014, 0.004, 0, 0, 0.5); });
  });
}
// The bar over the road, up for ever. It stands at the end of the bags. Its arm points to -x, where the road is.
function bar(b, l = 5.3, up = 1.3) {
  b.shade(0.5, 0.5, 0.5).box("concrete", 0xa8a49a, 0, 0, 0, 0.5, 0.12, 0.5).box("*metal", 0xd8d2c4, 0, 0.12, 0, 0.3, 0.84, 0.28).box("*metal", RED, 0, 0.6, 0, 0.31, 0.14, 0.29);
  b.on({ tall: true }, () => b.frame(0, 1.02, 0.02, 0, 0, P - up, () => {
    b.cyl("*metal", IRON, 0, -0.07, 0, 0.1, 0.4, 10, 0.1, E); const n = 9; times(n, (i) => { const a = -0.7 + ((l + 0.7) * i) / n; b.box("*plain", i % 2 ? RED : WHITE, a + (l + 0.7) / n / 2, -0.05, 0, (l + 0.7) / n, 0.1, 0.075); });
    b.soft("*metal", 0x5a5e58, -0.66, -0.16, 0, 0.4, 0.34, 0.26, 0.03).cyl("!plain", 0xff3a20, l - 0.06, 0.05, 0, 0.045, 0.06, 8);
  }));
}
// A lorry of the army that has brought what he needed and has never driven back. Nose at +z. Its back is open, half of its canvas is
// torn: on its floor stands the box. flat: its tyres are empty.
function lorry(b, { bare = false } = {}) {
  const c = SAGE, d = DEEP, low = 0.14;
  b.shade(2.3, 6.2, 0.62).mark("oil", 0xffffff, 0.3, 1.4, 2.2, 2.2, 1, 0.85, 0.013);
  b.frame(0, -low, 0, 0, 0, 0.012, () => {
    b.box("*metal", IRON, 0, 0.52, -0.1, 1, 0.2, 6).soft("*plain", c, 0, 0.74, 1.55, 2, 1.34, 1.45, 0.1).soft("*plain", c, 0, 0.74, 2.6, 1.46, 0.64, 1.1, 0.08).box("*metal", IRON, 0, 0.8, 3.16, 1.1, 0.48, 0.03).box("*metal", d, 0, 0.44, 3.22, 2.1, 0.2, 0.14);
    times(6, (i) => b.box("*metal", 0x8a9080, -0.42 + i * 0.17, 0.82, 3.18, 0.05, 0.44, 0.02));
    both((s) => { b.cyl(s < 0 ? "!plain" : "*plain", s < 0 ? 0xf8e0a0 : 0x3a4040, s * 0.78, 0.99, 3.05, 0.12, 0.08, 12, 0.12, E).soft("*plain", c, s * 0.9, 0.68, 2.62, 0.5, 0.2, 1.24, 0.07).box("*plain", 0x18242a, s * 1.003, 1.44, 1.6, 0.02, 0.42, 0.9).rod("*metal", IRON, s * 1, 1.42, 2.2, s * 1.3, 1.57, 2.26, 0.016, 4).box("*metal", IRON, s * 1.3, 1.38, 2.26, 0.05, 0.34, 0.18); });
    b.box("*plain", 0x18242a, 0, 1.44, 2.278, 1.7, 0.44, 0.02).box("*plain", c, 0, 1.42, 2.285, 0.06, 0.48, 0.03).smear("star5", 0xd8d0b0, 0.72, 0.94, 2.29, 0.01, 0.01, 0, 0.1).soft("fabric", 0x5c5a40, -0.1, 2.1, 1.5, 1.3, 0.2, 0.8, 0.08, 0, 0.1);
    both((s) => b.smear("star5", 0xd8d0b0, s * 1.008, 0.86, 1.5, 0.42, 0.42, s * E, 0.85));
    // The floor, its walls, and the one behind that hangs down.
    b.box("wood", 0x9a9478, 0, 0.82, -1.28, 2.2, 0.08, 3.9); both((s) => times(3, (i) => b.box("plain", pick([0x74805a, 0x6a7652]), s * 1.08, 0.9 + i * 0.19, -1.28, 0.05, 0.17, 3.9))); times(3, (i) => { b.box("plain", 0x74805a, 0, 0.9 + i * 0.19, 0.64, 2.2, 0.17, 0.05); b.box("plain", pick([0x74805a, 0x6a7652]), 0, 0.3 + i * 0.18, -3.28 - (2 - i) * 0.02, 2.2, 0.16, 0.05); });
    both((s) => b.rod("*metal", 0x8a8e84, s * 1.02, 0.84, -3.3, s * 1.02, 0.34, -3.33, 0.012, 4));
    // Hoops, and the canvas on the front half of them. The rest hangs in rags.
    const arc = (z, k = 1) => [[1.12, 1.42], [1.12, 2.12], [0.84, 2.5], [0.3, 2.7], [-0.3, 2.7], [-0.84, 2.5], [-1.12, 2.12], [-1.12, 1.42]].map(([x, y]) => [x * k, 1.42 + (y - 1.42) * k, z]), cover = 0xb4bc8c, zs = [0.62, 0.1, -0.42, -0.94, -1.44];
    b.on({ tall: true }, () => {
      const rows = zs.map((z, i) => arc(z + (i === 4 ? 0 : 0), i % 2 ? 0.97 : 1)); rows[4] = rows[4].map(([x, y, z], i) => [x, y - [0, 0.1, 0.02, 0.12, 0, 0.1, 0, 0.2][i], z + [0.2, -0.16, 0.12, -0.2, 0.1, -0.12, 0.2, -0.1][i]]);
      b.loft("canvas", cover, rows, { closed: false, caps: false }).loft("canvas", 0x8c946c, rows.map((r) => r.slice().reverse()), { closed: false, caps: false }).face("canvas", cover, arc(0.66), 0, 1);
      for (const z of [-2.1, -3.14]) { const r = arc(z); for (let i = 1; i < r.length; i++) b.bar("*metal", 0x5c6450, ...r[i - 1], ...r[i], 0.045); }
      for (const [x, y, l] of [[0.7, 2.5, 0.7], [-0.5, 2.62, 0.5]]) b.face("canvas", cover, [[x - 0.2, y, -2.08], [x + 0.2, y, -2.08], [x + 0.1, y - l, -2.14], [x - 0.14, y - l * 0.8, -2.12]], 0, 1).face("canvas", cover, [[x + 0.2, y, -2.09], [x - 0.2, y, -2.09], [x - 0.14, y - l * 0.8, -2.13], [x + 0.1, y - l, -2.15]], 0, 1, 0.7);
    });
    if (!bare) { b.frame(0.5, 0.9, -1.2, 0, 0.2, 0, () => case2(b, 1, 0.42, 0.5)).frame(-0.44, 0.9, -0.5, 0, 1.5, 0, () => case2(b, 1.1, 0.42, 0.5)); b.soft("fabric", 0x7a7450, -0.66, 0.9, -1.7, 0.6, 0.22, 0.4, 0.09, 0, 0.3); }
  });
  both((s) => { for (const z of [2.6, -1.7, -2.85]) wheel(b, s * 0.92, 0.4, z, 0.44, 0.34, 0x5a6050); });
}
// The one who was first got a cross and his helmet on it, and so did all the others.
function grave(b, i) {
  b.mark("sand", 0x9c8468, 0, 0.5, 1.5, 2.5, wob(0.2), 0.95, 0.013).lathe("dirt", 0x9a8266, [[0.5, 0], [0.42, 0.13], [0.2, 0.22], [0, 0.24]], 0, 0, 0.62, 12, 0, 0, 0, 0.84, 1.75);
  b.frame(0, 0, -0.34, wob(0.08), wob(0.2), wob(0.14), () => b.box("wood", 0xb89c7c, 0, 0, 0, 0.1, 1.12, 0.08).box("wood", 0xc0a486, 0, 0.7, 0.01, 0.62, 0.1, 0.06, 0, 0, wob(0.1)).lathe("*plain", [0x5c6a48, 0x66744e, 0x566244][i % 3], [[0.18, 0], [0.17, 0.09], [0.1, 0.17], [0, 0.19]], 0, 1.04, 0.02, 12, 0.22, 0, wob(0.3)));
  if (i === 1) times(3, (k) => b.plant("bloom", [0xf0e0e8, 0xe8c8a0, 0xf0f0e0][k], -0.2 + k * 0.2, 0.3 + (k % 2) * 0.12, 0.3, 0.3, k, 2, 0.1, 0.16));
}

// A tent of the army for six of them. Its front at +z is open: one looks at the beds of those who lie outside now. 3 x 4.4, 2.25 high.
function barrack(b, w = 3, l = 4.4) {
  const c = 0xe4ecc0, h = 1.02, top = 2.25, q = w / 2, z = l / 2;
  b.shade(w, l, 0.6);
  b.on({ tall: true }, () => {
    for (const s of [-1, 1]) {
      const wall = [[s * q, 0, s * z], [s * q, 0, -s * z], [s * q, h, -s * z], [s * q, h, s * z]], roof = [[s * (q + 0.14), h - 0.1, s * (z + 0.12)], [s * (q + 0.14), h - 0.1, -s * (z + 0.12)], [0, top, -s * (z + 0.12)], [0, top, s * (z + 0.12)]];
      b.face("canvas", c, wall, 2, 1).face("canvas", s > 0 ? c : 0xd0d8ac, roof, 2, 1);
      // Two bands of a darker cloth over the ridge.
      for (const u of [-l * 0.22, l * 0.24]) b.face("canvas", 0xa8b088, [[s * (q + 0.145), h - 0.085, u + s * 0.1], [s * (q + 0.145), h - 0.085, u - s * 0.1], [0, top + 0.016, u - s * 0.1], [0, top + 0.016, u + s * 0.1]], 2, 1);
    }
    b.face("canvas", c, [[q, 0, -z], [-q, 0, -z], [-q, h, -z], [0, top, -z], [q, h, -z]], 0, 1, 0.9).bar("canvas", 0xa0a880, 0, top + 0.02, -z - 0.12, 0, top + 0.02, z + 0.12, 0.09, 0.05);
    // The front: both wings are tied back.
    both((s) => { const wing = [[s * 0.62, 0, z + 0.06], [s * q, 0, z], [s * q, h, z], [0, top, z], [s * 0.3, top * 0.72, z]]; b.face("canvas", c, s > 0 ? wing : wing.reverse(), 0, 1).soft("canvas", 0xb8c094, s * 0.66, 0.1, z + 0.08, 0.16, 1.1, 0.16, 0.06, 0, 0, s * 0.16); });
    b.face("plain", 0x1c1e16, [[-0.7, 0.01, z - 0.02], [0.7, 0.01, z - 0.02], [0.32, top * 0.72, z - 0.02], [0, top - 0.1, z - 0.02], [-0.32, top * 0.72, z - 0.02]], 0, 1);
  });
  both((s) => { for (const u of [-z, 0, z]) b.rod("plain", 0xe0dac4, s * (q + 0.1), h - 0.08, u, s * (q + 0.72), 0.02, u, 0.009, 3).rod("bark", 0xb89c84, s * (q + 0.72), 0, u, s * (q + 0.76), 0.16, u, 0.02, 4); });
}
// Drums of fuel, long empty. 1.24 x 1.1.
function barrels(b) {
  for (const [x, z, hex] of [[-0.32, 0.2, 0x5c6844], [0.33, 0.24, 0x66744e], [0.02, -0.34, 0xa04830]]) b.frame(x, 0, z, 0, x * 3, 0, () => b.shade(0.56, 0.56, 0.55).lathe("metal", hex, [[0.28, 0], [0.28, 0.28], [0.295, 0.3], [0.28, 0.32], [0.28, 0.58], [0.295, 0.6], [0.28, 0.62], [0.28, 0.88], [0.26, 0.88], [0.25, 0.86], [0, 0.86]], 0, 0, 0, 13).cyl("*metal", IRON, 0.12, 0.86, 0.06, 0.035, 0.03, 7));
}

// ---------- the sheet of it ----------
// Everything is put down with u and v. back: whoever comes, comes from behind them. first: the first post of his life. men: so many of them.
// help: what eventprops.js lends.
export function outpost(L, w, { place, prize, dead, brass, men = 2 }) {
  const { b, W } = L, S = L.site, F = w.back ? -1 : 1, [x0, z0, a0] = S.along(0), t0 = a0 + (F > 0 ? P : 0), ux = -sin(t0), uz = -cos(t0), covers = [];
  // To which side the camera looks down on it.
  const k = L.toward(cos(t0), -sin(t0)) > 0 ? 1 : -1, vx = cos(t0) * k, vz = -sin(t0) * k;
  // The road bends a little. How far its middle lies to the side at u, and how much it is turned there: everything follows it, and still
  // stands as far from its neighbour as it says here.
  const bend = (u) => { let q = u, p = S.along(F * q); for (let i = 0; i < 5; i++) { q += u - ((p[0] - x0) * ux + (p[1] - z0) * uz); p = S.along(F * q); } return [(p[0] - x0) * vx + (p[1] - z0) * vz, atan2(sin(p[2] - a0), cos(p[2] - a0))]; };
  const at = (u, v) => { const q = v + bend(u)[0]; return [x0 + ux * u + vx * q, z0 + uz * u + vz * q]; }, turn = (u, r = 0) => t0 + bend(u)[1] * 0.5 + k * r;
  // Draws something there and tells the grid how large it is. r: its front is turned by so much towards the side of v. size: half as wide as it is, half as deep, how high, and what
  // else the grid should know: what flies when a bullet hits it, or that one goes through it (thin), see cover.js.
  const put = (u, v, r, draw, [hw, hd, h, more] = []) => { const p = at(u, v); L.at(...p, turn(u, r)); draw(b); if (more?.round) L.round(...p, more.round, { h, ...more }); else if (hw) L.box(...p, hw, hd, turn(u, r), { h, ...more }); return p; };
  const wall = (u1, v1, u2, v2, slot = null, rows = 5) => {
    const [p, q] = [at(u1, v1), at(u2, v2)], l = hypot(q[0] - p[0], q[1] - p[1]), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], t = atan2(q[0] - p[0], q[1] - p[1]) - E, f = cos(t - turn((u1 + u2) / 2)) > 0 ? t : t + P;
    L.at(...m, f); sandbags(b, l, rows, slot); L.box(...m, l / 2 + 0.04, 0.28, f, { h: rows * 0.18 + 0.05, stuff: "sand" });
  };
  // What he can hide behind.
  const hide = {
    slab: (u, v, r, wide = 1.9) => { covers.push(["slab", u, v]); put(u, v, r, (b) => slab(b, wide), [wide / 2 + 0.02, 0.3, 0.9, { stuff: "stone" }]); },
    boxes: (u, v, r) => { covers.push(["boxes", u, v]); put(u, v, r, stack, [0.85, 0.47, 0.92, { stuff: "wood" }]); },
    bags: (u1, v1, u2, v2) => { covers.push(["bags", (u1 + u2) / 2, (v1 + v2) / 2]); wall(u1, v1, u2, v2); },
    drums: (u, v, r) => { covers.push(["drums", u, v]); put(u, v, r, barrels, [0.62, 0.58, 0.88, { stuff: "iron" }]); },
  };
  // One of them at his post, and what has fallen from his gun in all that time. r: he looks so far to the side of v.
  let n = 0;
  const man = (u, v, r = 0) => {
    if (n >= men) return;
    const p = at(u, v), first = !!w.first && !n, as = { ...gun(first, L.r), ...(first ? FAR : {}) };
    L.foe("sentry", ...p, { guard: true, keeps: { dir: L.turn(turn(u, r)), first }, ...(Object.keys(as).length ? { as } : {}) });
    L.keep(...p, 0.9); brass(L, ...at(u - 0.1, v + 0.3), 16, 0.7);
    n++;
  };
  // A plate on two legs, turned a little to where the camera stands, so that it can be read.
  const plate = (u, v, word, to = 0) => { const p = at(u, v), t = turn(u, to), d = atan2(sin(L.front - t), cos(L.front - t)), a = t + max(-0.7, min(0.7, d * 0.7)); L.raw(warning, ...p, a, word); L.box(...p, 0.5, 0.05, a, { h: 1.9, thin: true }); L.keep(...p, 1); };
  // Somebody came along the road, and a row of holes came to meet him.
  const felled = (u, v, r, from, look) => {
    const [x0, z0] = at(...(from || [u, v])), [x1, z1] = at(u, v);
    if (from) times(11, (i, t) => { const q = 0.16 * (1 - t) + 0.06; L.at(x0 + (x1 - x0) * t + wob(q * 3), z0 + (z1 - z0) * t + wob(q * 3)).mark("glow", 0xb4aca0, 0, 0, 0.52, 0.52, 0, 0.5, 0.017).mark("glow", 0x080706, 0, 0, 0.27, 0.27, 0, 1, 0.018); times(2, () => b.box("plain", 0xa09a90, wob(0.5), 0.005, wob(0.5), 0.05, 0.03, 0.04, 0, rand() * 3)); });
    L.at(x1, z1, turn(u, r)); dead(b, look); L.keep(x1, z1, 0.8);
  };
  // The one that is still open: whoever has dug all of them has nobody left to do it for him.
  const pit = (u, v) => {
    const hw = 0.4, hd = 0.95, p = at(u, v), t = turn(u) - E * k + 0.06, c = cos(t), s = sin(t), on = (x, z) => [p[0] + x * c + z * s, p[1] - x * s + z * c];
    // Its heap lies on the side that is away from the others.
    const q = -k;
    L.hole([[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([x, z]) => on(x, z)));
    L.at(...p, t); for (const [x0, z0, x1, z1] of [[-hw, hd, -hw, -hd], [hw, -hd, hw, hd], [-hw, -hd, hw, -hd], [hw, hd, -hw, hd]]) b.face("dirt", 0x7a6450, [[x0, -0.95, z0], [x1, -0.95, z1], [x1, 0.01, z1], [x0, 0.01, z0]], x0 === x1 ? 2 : 0, 1);
    b.face("dirt", 0x3c3026, [[-hw, -0.95, hd], [hw, -0.95, hd], [hw, -0.95, -hd], [-hw, -0.95, -hd]], 0, 2);
    b.lathe("dirt", 0x9a8266, [[0.62, 0], [0.44, 0.22], [0.16, 0.4], [0, 0.42]], q * (hw + 0.5), 0, 0.1, 12, 0, 0, 0, 0.8, 1.5).rod("wood", 0xb89c7c, q * (hw + 0.4), 0.2, 0.3, q * (hw + 0.62), 1.28, 0.16, 0.02, 6).box("wood", 0xa88c6c, q * (hw + 0.625), 1.26, 0.155, 0.13, 0.035, 0.035);
    L.box(...p, hw + 0.02, hd + 0.02, t, { h: 0.05 }); L.box(...on(q * (hw + 0.5), 0.1), 0.48, 0.85, t, { h: 0.4 });
  };
  const graves = (u, v, many = 3) => { L.paint.blob(2, ...L.to(...at(u + many * 0.8 - 0.4, v + 0.6)), 2.8, 0.5); times(many, (i) => put(u + i * 1.6, v, -E * k + wob(0.1), (b) => grave(b, i), [0.14, 0.1, 1.1, { thin: true }])); pit(u + many * 1.6 + 0.65, v + 0.2); };
  const fire = (u, v) => { const p = put(u, v, 0.3, drum, [0.3, 0.3, 0.9, { round: 0.3, stuff: "iron" }]); W.fire(b, 0, 0.84, 0); L.glow(p[0], 1.5, p[1], 0xff8a3c, 16, 10, 0.4); L.smoke(...p, 0.3, false, 1.2); };
  // Something to sit on, and his mug.
  const seat = (u, v, r) => put(u, v, r, (b) => { b.shade(1, 0.5, 0.5); case2(b, 0.96, 0.42, 0.46); b.cyl("*metal", 0x9aa2a0, 0.26, 0.42, 0.04, 0.045, 0.1, 9); }, [0.5, 0.25, 0.42]);
  const booth = (u, v, r = 0) => put(u, v, r, (b) => sentrybox(b, k, 43), [0.54, 0.54, 2.05, { tall: true, stuff: "wood" }]);
  // over: to which side its arm points, 1: to that of v.
  const barrier = (u, v, over) => put(u, v, 0, (b) => b.frame(0, 0, 0, 0, over * k > 0 ? P : 0, 0, () => bar(b)), [0.25, 0.25, 1.02, { stuff: "iron" }]);
  // In the dark one of its eyes is still open, and in a tent a lantern burns. x, z: where, in the frame of what has just been drawn.
  const shine = (x, y, z, hex, power, far, flicker) => { if (L.mood.dark) { const [X, Z] = W.world(x, z); W.lamp(X, y, Z, hex, power, far, flicker); } };
  const truck = (u, v, r) => { const p = put(u, v, r, lorry, [1.18, 3.15, 2.6, { tall: true, stuff: "iron" }]); if (L.mood.dark) b.mark("glow", 0xffe2a8, -0.9, 5.1, 2.6, 4.6, 0, 0.22, 0.019); shine(-0.8, 0.9, 4, 0xffe2a8, 13, 7, 0.5); return p; };
  const tent = (u, v) => { put(u, v, E, (b) => barrack(b), [1.56, 2.22, 2.2, { tall: true, thin: true }]); b.frame(0.42, 0.02, 2.55, 0, 0.4, 0, () => W.draw("lantern", b)); shine(0.3, 0.7, 2.8, 0xffb060, 9, 5, 0.3); };
  // The box he has come for.
  const box = (u, v, r, more) => prize(L, "armybox", ...at(u, v), turn(u, r), "Армейский ящик", "army", { ...BOX }, { print: 2, ...(w.no === WHOLE ? { plan: PLAN } : {}), ...more });
  place(L, "post", ...at(1, 0), 5.4); L.stage.r = W.stage.r = 8; if (w.first) L.stage.hush = 21;
  for (const u of [-9, -4, 6, 10]) L.keep(...at(u, 0), 4.6);
  const form = FORMS[w.form] ? w.form : "road";
  FORMS[form]({ L, W, b, men, back: !!w.back, first: !!w.first, at, turn, put, wall, hide, man, plate, felled, graves, fire, seat, booth, barrier, truck, box, tent });
  // For whoever measures it, and for the tests: where a point of the world lies, along the road and beside it, and what he can hide behind.
  W.held = { covers, k, form, back: !!w.back, q: L.q, m: L.m, at: (u, v) => L.to(...at(u, v)), uv: (X, Z) => { const [x, z] = L.back(X, Z), u = (x - x0) * ux + (z - z0) * uz; return [u, (x - x0) * vx + (z - z0) * vz - bend(u)[0]]; } };
}

// ---------- three ways it can look ----------
export const FORMS = {
  // Bags across the road with a gap in the middle. He has a block to begin with, from where his pistol reaches the first of them also when that one has been thrown back a step, then a block and boxes on the one side, close together, or the bags on the other one.
  road({ hide, wall, man, men, back, plate, felled, graves, fire, seat, booth, barrier, truck, box, first }) {
    plate(-12.6, -3.6, "halt");
    hide.slab(-6.1, 0.2, 0.06); hide.slab(-4.3, -3.5, -0.33, 1.8); hide.boxes(-1.9, -4.6, -0.5); hide.bags(-4.55, 2.2, -3.85, 4.2);
    felled(-9.9, 1.3, 0.5, [-5, 1.3], { coat: 0x7a4a44, legs: 0x3a3c48, up: true }); felled(-3.2, 0.3, 2.3, [-1.1, 1.5], { coat: 0x54606a, legs: 0x4a4038 }); felled(-2, -1.9, 4, null, { coat: 0x6a5a3a, legs: 0x34363a, up: true });
    wall(-0.05, -2.8, 0, -0.6, 0); wall(0, 0.6, 0.05, 2.8, 0); barrier(0.02, 3.06, 1);
    // The first one stands on the side of the camera: there he is in the free half of the picture, and not under his own name at its upper edge. The second one guards the other
    // end of it, until he hears that he is the last.
    man(0.8, 1.7); if (first) man(9.6, 0.5, P); else { man(0.8, -1.7); man(5.5, 2); }
    fire(2.7, 0.35); if (back || men > 2) hide.boxes(4.6, 2.05, 0.05); else seat(4.15, 1.75, -0.5); if (back) hide.drums(9.2, 2.6, 0.2); booth(2.45, -3.35); truck(7.9, -2.5, P + 0.05); box(5.18, -2.42, 0.04, { lift: 0.76, solid: 0 }); graves(1.4, -6.5);
  },
  // A camp beside the road. Its tents hide whoever goes round behind them, and stop no bullet: that is the long way. On the other side there are things enough.
  camp({ hide, put, wall, man, men, back, tent, plate, felled, graves, fire, seat, booth, barrier, box }) {
    plate(-12.6, -3.6, "halt");
    hide.boxes(-6.2, -0.6, 0.08); hide.bags(-4.3, 2, -3.8, 4); hide.drums(-1.3, 4.7, 0.2);
    felled(-9.4, 0.9, 0.4, [-5.2, 0.9], { coat: 0x54606a, legs: 0x3a3c48, up: true }); felled(-3, -1.9, 1.9, [-1.2, -1.5], { coat: 0x7a5a3a, legs: 0x34363a });
    for (const u of [-0.7, 3.9]) tent(u, -6.7);
    put(0, -1.25, 0, stack, [0.85, 0.47, 0.92, { stuff: "wood" }]); wall(1.05, 1.3, 1.1, 3.4, 0.1); barrier(0.02, -2.36, 1);
    man(0.9, -1.3); man(1.9, 2.3); man(6.7, 1.9);
    fire(3.5, 0.4); seat(4.2, -1.5, 0.3); if (back || men > 2) hide.boxes(5.8, 1.9, 0.05); if (back) hide.slab(10.2, 0.2, 0.1); box(3.9, -3.95, 0.1, {}); booth(7.6, -3.2); graves(7.8, -6.5, 2);
  },
  // A lorry that has never come any further stands across the road like a wall. Whoever runs up to it is seen by nobody, and can choose whom he comes to from the side.
  lorry({ hide, wall, man, men, back, plate, felled, graves, fire, seat, booth, truck, box, put }) {
    plate(-13, -3.6, "halt");
    hide.slab(-7.4, 0.3, 0.04); hide.boxes(-4.4, -5, -0.35); hide.bags(-4.3, 4.5, -3.6, 6.4);
    felled(-9.8, -1.2, 0.2, [-5.6, -1.6], { coat: 0x7a4a44, legs: 0x4a4038, up: true }); felled(-3.1, 2.3, 2.8, [-1.5, 3.4], { coat: 0x54606a, legs: 0x34363a });
    truck(0, 0.1, E); put(0.1, -4.14, 0.04, (b) => slab(b, 2), [1.02, 0.3, 0.9, { stuff: "stone" }]); wall(0.15, 3.3, 0.2, 5.5, -0.1);
    man(0.95, 4.3); man(0.95, -4.1); man(6.3, 2.9);
    fire(3.3, 1.5); if (back || men > 2) hide.boxes(5.4, 2.9, 0.05); else seat(4.9, -0.1, 0.4); if (back) { hide.slab(8.9, -1.6, -0.1); hide.drums(8.6, 4.4, 0.2); } booth(3.1, -2.9); box(0.02, -2.6, 0.06, { lift: 0.76, solid: 0 }); graves(4.6, -6.3);
  },
};
export { bar, barrack, barrels, case2, drum, grave, lorry, sandbags, sentrybox, slab, stack };
