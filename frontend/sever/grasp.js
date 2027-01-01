// What he sees when one of them has got him: two dead hands on his shoulders, and if he has nothing to defend himself with a third one that comes straight
// for his face. Then the picture is cut off, see .taken in chase.css. No blood and no teeth: the hands are enough. fog.js moves it, runner.js says when.
import * as T from "three";
import { Batch } from "./batch.js";

const P = Math.PI, { sin, cos, min, max, random } = Math, clamp = (v) => max(0, min(1, v)), ease = (v) => { const u = clamp(v); return u * u * (3 - 2 * u); }, mix = (a, b, t) => a + (b - a) * t;
// So long it takes from the first touch to the last picture.
export const CUT = 0.42;
// What is on their arms: the skin, and the sleeve, or none.
const SKINS = [0x93a87a, 0x8a9c8c, 0x9ca57a, 0x8b9a80], SLEEVES = { walker: 0x5b6a5c, citizen: 0x5c5a62, farmer: 0x9a4a3c, sprinter: 0xc8502a, runner: 0x7c4030, heavy: 0x46525a, soldier: 0x66744c, medic: 0xd4dad6, patient: 0x8fb8b4, cop: 0x34506e, bloater: 0x6b5236 };

// The hand lies along z: fingers to +z, towards him, the arm to -z, to whom it belongs. open: flat and spread, as it comes for his face.
// Otherwise it has closed on something: that is his shoulder.
function claw(skin, sleeve, open) {
  const b = new Batch(), nail = 0x3a3029, dark = 0x6d7c5c;
  b.at(0, 0);
  // The bones show under the skin of the wrist.
  b.rod("plain", skin, 0, -0.004, 0.01, 0, -0.012, -0.14, 0.025, 10, 0.03).rod("plain", skin, 0, -0.012, -0.14, 0.004, -0.02, -0.42, 0.03, 10, 0.041).ball("plain", skin, -0.021, 0.008, -0.012, 0.012, 0.011, 0.016, 7, 5);
  if (sleeve) {
    b.rod("fabric", sleeve, 0.002, -0.016, -0.2, 0.004, -0.02, -0.5, 0.05, 12, 0.062).ring("fabric", sleeve, 0.002, -0.016, -0.2, 0.05, 0.008, P / 2, 0, 0, 14, 5);
    // What is left of the cuff.
    for (let i = 0; i < 7; i++) { const a = i * 0.9, r = 0.05; b.soft("fabric", sleeve, cos(a) * r, -0.016 + sin(a) * r - 0.006, -0.185 + (i % 3) * 0.012, 0.022, 0.011, 0.05 + (i % 2) * 0.02, 0.004, 0, 0, a); }
  }
  b.soft("plain", skin, 0, -0.021, 0.052, 0.086, 0.036, 0.1, 0.014);
  for (let i = 0; i < 4; i++) {
    const x = -0.033 + i * 0.0222, k = [0.93, 1.06, 1, 0.84][i], out = (x * (open ? 2.3 : 1.25)) / 0.1, r = 0.0104;
    // Three pieces each, with a thick knuckle between them.
    const at = open ? [[x, 0, 0.096], [x + out * 0.046 * k, 0.005, 0.096 + 0.05 * k], [x + out * 0.082 * k, 0.001, 0.096 + 0.09 * k], [x + out * 0.11 * k, -0.01, 0.096 + 0.122 * k]] : [[x, 0.002, 0.096], [x + out * 0.03, 0.022, 0.096 + 0.046 * k], [x + out * 0.05, 0.004, 0.096 + 0.084 * k], [x + out * 0.055, -0.034, 0.096 + 0.094 * k]];
    for (let j = 0; j < 3; j++) { const [p, q] = [at[j], at[j + 1]]; b.rod("plain", skin, ...p, ...q, r * (1 - j * 0.1), 8, r * (1.04 - j * 0.1)).ball("plain", j ? skin : dark, ...p, r * 1.24, r * 1.2, r * 1.24, 7, 5); }
    const [p, q] = [at[2], at[3]], l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), d = q.map((v, j) => (v - p[j]) / l);
    b.rod("plain", nail, q[0] - d[0] * 0.004, q[1] - d[1] * 0.004 + 0.003, q[2] - d[2] * 0.004, q[0] + d[0] * 0.017, q[1] + d[1] * 0.017 + 0.001, q[2] + d[2] * 0.017, 0.0026, 5, 0.0078);
  }
  const s = open ? 1.35 : 1;
  b.rod("plain", skin, 0.036, -0.006, 0.022, 0.036 + 0.034 * s, -0.012, 0.058, 0.0125, 8, 0.014).rod("plain", skin, 0.036 + 0.034 * s, -0.012, 0.058, 0.036 + 0.05 * s, open ? -0.012 : -0.032, 0.096, 0.0104, 8, 0.0122).rod("plain", nail, 0.036 + 0.05 * s, open ? -0.01 : -0.03, 0.094, 0.036 + 0.055 * s, open ? -0.012 : -0.042, 0.112, 0.003, 5, 0.0084);
  const m = b.mesh();
  m.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.renderOrder = 8; } });
  return m;
}

// cam: they hang before his eyes. steady: he wants no shaking picture.
export function createGrasp(cam, steady = false) {
  const made = new Map(), all = new T.Group();
  let now = null, t = 0, dead = false, gone = 0, side = 1;
  all.visible = false;
  cam.add(all);
  const kit = (look, n) => {
    const key = look + (n % SKINS.length);
    if (!made.has(key)) {
      const skin = SKINS[n % SKINS.length], sleeve = look === "leaper" ? null : SLEEVES[look] ?? 0x5b6a5c, g = new T.Group(), l = claw(skin, sleeve, false), r = claw(skin, sleeve, false), f = claw(skin, sleeve, true);
      r.scale.x = -1;
      g.add(l, r, f);
      g.scale.setScalar(look === "heavy" ? 1.16 : 1);
      made.set(key, { g, l, r, f });
      all.add(g);
    }
    return made.get(key);
  };
  // wide: how far to the side it is for a narrow picture. u: how far they are there, e: how far the third one is.
  function place(wide, u, e, shake, clock) {
    const { l, r, f } = now, out = 1 - u, j = (k) => sin(clock * 37 + k * 2.1) * shake;
    for (const [m, s, k] of [[l, -1, 0], [r, 1, 1]]) {
      m.position.set(s * mix(0.23 * wide + 0.05, 0.62, out) + j(k) * 0.006, mix(-0.205, -0.5, out) + j(k + 2) * 0.007 - (k ? 0 : 0.012), mix(-0.44, -0.72, out) + j(k + 4) * 0.006);
      m.rotation.set(0.16 + j(k) * 0.03, s * (-0.34 - out * 0.9), s * (0.34 + j(k + 1) * 0.05), "YXZ");
    }
    f.visible = e > 0;
    if (e > 0) { const q = e ** 2.2; f.position.set(mix(side * 0.16, side * 0.01, q), mix(-0.3, -0.055, q), mix(-0.95, -0.2, q)); f.rotation.set(mix(0.5, 1.02, q), side * mix(0.3, 0.06, q), side * mix(-0.7, -0.16, q), "YXZ"); }
  }
  return {
    get on() { return !!now && !gone; },
    get dead() { return dead; },
    // f: who it is, at: on which side of him, end: he will not come free any more.
    seize(f, at, end) { if (!now || gone) { if (now) now.g.visible = false; now = kit(f?.look || "walker", f?.n || 0); now.g.visible = true; t = 0; gone = 0; } dead = end; if (end) t = min(t, 0.12); side = at || 1; all.visible = true; },
    // He has cut himself free, or is on his feet again.
    free() { if (now && !gone) gone = 0.001; dead = false; },
    // Returns how hard they pull at him, from 0 to 1, and how near the end is.
    move(dt, clock) {
      if (!now) return 0;
      const wide = min(1, cam.aspect / 1.9);
      if (gone) { gone += dt / 0.2; if (gone >= 1) { now.g.visible = all.visible = false; now = null; gone = 0; return 0; } place(wide, 1 - ease(gone), 0, 0.4, clock); return 1 - gone; }
      t += dt;
      const u = t < 0.11 ? (t / 0.11) ** 1.7 * 1.08 : 1 + 0.08 * max(0, 1 - (t - 0.11) / 0.12);
      place(wide, u, dead ? clamp((t - 0.13) / (CUT - 0.13)) : 0, steady ? 0.3 : 1, clock);
      return clamp(u);
    },
    clear() { cam.remove(all); },
  };
}
