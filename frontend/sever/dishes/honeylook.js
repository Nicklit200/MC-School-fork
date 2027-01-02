// Honey: the jar it stands in, the dipper of wood it hangs on, and the thread that runs off it. The thread lags behind his hand, gets thin as it falls, and where it meets something while he holds
// still it lays itself in little coils. Porridge and pie have it from here; how it lies there is painted by the dish itself.
import * as T from "three";
import { back, dye, lin } from "../gloss.js";
import { mesh } from "../layers.js";
import { V } from "../palms.js";
import { more } from "../sound.js";
import { tune } from "../craftsound.js";

const P = Math.PI, { sin, cos, max, min, hypot, sqrt, exp } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v));

// Seen against the light: bright in its middle, dark where one looks along it, and the window of his kitchen stands in it.
export const amber = (name = "amber", more2 = {}) => dye(name, {
  uni: { glow: 1 }, head: "uniform float glow;", ...more2,
  paint: `float side = 1. - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0., 1.); vec3 c = mix(${lin(0xffa91c)}, ${lin(0xa84a04)}, smoothstep(.15, .98, side)); gloss = .07; diffuseColor = vec4(c, 1.);`,
  light: `totalEmissiveRadiance += mirror(normal, eye, 0.) * sheen(normal, eye, .07) * 1.25 + diffuseColor.rgb * vec3(.42, .25, .07) * glow;`,
});
// How honey lies on something: h: so many millimetres of it. What it lies on shows through where it is thin. For the painters of porridge and pie.
export const LIES = `vec3 honeyed(vec3 below, float h) { vec3 soaked = below * vec3(.98, .62, .2); vec3 c = mix(soaked, mix(${lin(0xde7c08)}, ${lin(0x7c3002)}, smoothstep(.5, 3.4, h)), 1. - exp(-h * 1.35)); return mix(below, c, smoothstep(.04, .3, h)); }`;
// The lamp over his head stands in it as well, wherever he looks from: a line of light on every slope that leans to him.
export const LAMP = `vec3 lamp(vec3 n, vec3 eye) { float up = inverseTransformDirection(reflect(-eye, n), viewMatrix).y; return vec3(1., .86, .62) * (.5 * smoothstep(.955, .992, up) + .06 * smoothstep(.7, 1., up)); }`;
// The light of the window goes through it and comes out on its far side: that makes it glow. h: as above, in the words of the painter. It belongs to what gives light.
export const through = (h) => `
  #if NUM_DIR_LIGHTS > 0
  { vec3 s = directionalLights[0].direction, up = normalize(vNormal), a = s - up * dot(s, up), b = normal - up * dot(normal, up); float far = clamp(-dot(b, normalize(a)) * 1.9, 0., 1.); totalEmissiveRadiance += vec3(1., .5, .05) * (.55 * far * far + .05) * (1. - exp(-(${h}) * 1.2)); }
  #endif
`;

// ---------- the jar and the dipper ----------
// A jar of thick glass, a piece of cloth around its neck. It stands on y = 0. high: where the honey in it ends.
export const JAR = { r: 0.046, high: 0.086 };
export function jar(paint) {
  const g = new T.Group(), full = new T.Mesh(new T.LatheGeometry([[0, 0.006], [0.036, 0.006], [0.0415, 0.012], [0.0425, 0.07], [0.036, 0.083], [0, 0.083]].map(([r, y]) => new T.Vector2(r, y)), 36), paint);
  const glass = new T.Mesh(new T.LatheGeometry([[0, 0], [0.038, 0], [0.045, 0.006], [0.046, 0.074], [0.039, 0.09], [0.0385, 0.103], [0.042, 0.106], [0.0405, 0.1095], [0.036, 0.1075], [0.0355, 0.092]].map(([r, y]) => new T.Vector2(r, y)), 36), pane()); glass.renderOrder = 4;
  g.add(full, glass, mesh((b) => { b.lathe("*metal", 0xc8a04a, [[0.0405, 0.088], [0.0425, 0.09], [0.0425, 0.0935], [0.0405, 0.0955]], 0, 0, 0, 30); b.rod("*metal", 0xc8a04a, 0.042, 0.0915, 0, 0.05, 0.087, 0.004, 0.0016, 6); b.box("canvas", 0xf3e6c4, 0.0468, 0.026, 0, 0.0012, 0.034, 0.05).box("plain", 0xb5652a, 0.0477, 0.044, 0, 0.0008, 0.005, 0.034).box("plain", 0xb5652a, 0.0477, 0.034, 0, 0.0008, 0.003, 0.026); }));
  full.castShadow = true; g.userData.glass = glass.material;
  return g;
}
const pane = () => dye("jarglass", { transparent: true, depthWrite: false, paint: `gloss = .05; diffuseColor = vec4(${lin(0xfff2dc)}, .05);`, light: "float f = sheen(normal, eye, .05); vec3 m = mirror(normal, eye, 0.) * f; totalEmissiveRadiance += m * 1.4; diffuseColor.a = min(.9, .05 + .5 * pow(1. - max(0., dot(normal, eye)), 3.) + (m.r + m.g) * .8);" });
// Its head at the origin, the stick goes up from there. Six rings with the honey between them, more of it all around, and at its lowest point a drop from which the thread runs: low.
export const DIPPER = { r: 0.0155, low: -0.0275, long: 0.27 };
export function dipper(paint) {
  const g = new T.Group(), rows = [[0, -0.019]]; for (let i = 0; i < 6; i++) { const y = -0.0175 + i * 0.0066, r = 0.0125 * sqrt(1 - ((i - 2.4) / 4.2) ** 2) + 0.002; rows.push([r * 0.86, y], [r, y + 0.0009], [r, y + 0.0031], [r * 0.86, y + 0.0039], [0.0068, y + 0.0043], [0.0068, y + 0.0062]); } rows.push([0.005, 0.024]);
  const stick = mesh((b) => { b.lathe("plain", 0xc08a4e, rows, 0, 0, 0, 22).rod("grain", 0xcf9a5e, 0, 0.022, 0, 0, DIPPER.long, 0, 0.0046, 12, 0.0052).ball("grain", 0xb98048, 0, DIPPER.long, 0, 0.0078, 0.0078, 0.0078, 12, 7); });
  const turned = (list, n) => { const m = new T.Mesh(new T.LatheGeometry(list.map(([r, y]) => new T.Vector2(r, y)), n), paint); m.castShadow = true; return m; }, skin = [[0, -0.0232], [0.0052, -0.0224], [0.0096, -0.0202]];
  for (let i = 0; i <= 15; i++) { const y = -0.0175 + i * 0.0027; skin.push([0.0125 * sqrt(max(0.05, 1 - ((y / 0.0066 + 0.25) / 4.2) ** 2)) + 0.0036 + 0.0006 * sin(y * 950), y]); } skin.push([0.0084, 0.0262], [0.0058, 0.0282], [0.0044, 0.0296]);
  const coat = turned(skin, 28), drop = turned([[0, -0.0275], [0.0017, -0.0268], [0.0031, -0.0245], [0.0042, -0.021], [0.0056, -0.0165], [0.0088, -0.0115], [0.0108, -0.006], [0, 0]], 18);
  stick.add(coat); g.add(stick, drop); g.visible = false;
  // left: how much of it still hangs there.
  return { g, r: DIPPER.r, left(u) { coat.scale.set(0.8 + 0.2 * u, 1, 0.8 + 0.2 * u); drop.scale.set(0.72 + 0.28 * u, 1, 0.72 + 0.28 * u); }, lean(a) { stick.rotation.z = -a; }, at: (d, to = V()) => to.set(0, d, 0).applyQuaternion(stick.quaternion), way: (to = V()) => to.set(0, 1, 0).applyQuaternion(stick.quaternion) };
}

// ---------- the thread ----------
// What has left the dipper falls by itself. runs(dt, tip, on, low): tip: where it leaves it, or nothing when it has left it for good, low(x, z): how high the thing is it falls on. Returns where it
// comes down just now: { x, y, z }, or nothing.
const RINGS = 22, ROUND = 7, FALL = 6.4, FIRST = 0.13, BEAT = 1 / 120, LONG = 64;
export function thread(paint) {
  const g = new T.BufferGeometry(), pos = new Float32Array(RINGS * ROUND * 3), nor = new Float32Array(RINGS * ROUND * 3), idx = [], list = []; let tip0 = null, rest = 0, turn = 0, calm = 1;
  for (let i = 0; i < RINGS - 1; i++) for (let j = 0; j < ROUND; j++) { const a = i * ROUND + j, b = i * ROUND + ((j + 1) % ROUND); idx.push(a, b, a + ROUND, b, b + ROUND, a + ROUND); }
  g.setAttribute("position", new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute("normal", new T.BufferAttribute(nor, 3).setUsage(T.DynamicDrawUsage)); g.setIndex(idx);
  const m = new T.Mesh(g, paint), land = V(); m.frustumCulled = false; m.castShadow = true; m.visible = false;
  return {
    m, land,
    // How thick it runs, in metres, and how much of it hangs in the air.
    wide: 0.0029, get hangs() { return list.length; },
    stop() { list.length = 0; tip0 = null; m.visible = false; },
    runs(dt, tip, on, low) {
      if (on && tip) { tip0 ??= tip.clone(); const v = V().copy(tip).sub(tip0).divideScalar(max(dt, 1e-3)); for (rest += dt; rest >= BEAT; ) { rest -= BEAT; const u = clamp(1 - rest / max(dt, 1e-3)); list.push({ x: tip0.x + (tip.x - tip0.x) * u, y: tip0.y + (tip.y - tip0.y) * u, z: tip0.z + (tip.z - tip0.z) * u, vx: v.x * 0.3, vz: v.z * 0.3, t: rest - dt }); } tip0.copy(tip); } else { tip0 = null; rest = 0; }
      let down = null, px = 0, pz = 0;
      for (const o of list) { o.t += dt; o.px = o.x + o.vx * (1 - exp(-o.t * 5)) / 5; o.pz = o.z + o.vz * (1 - exp(-o.t * 5)) / 5; o.py = o.y - FIRST * o.t - 0.5 * FALL * o.t * o.t; }
      while (list.length && list[0].py <= low(list[0].px, list[0].pz)) { down = list.shift(); }
      if (list.length > LONG) list.shift();
      if (down) { px = down.px; pz = down.pz; const v = hypot(px - land.x, pz - land.z) / max(dt, 1e-3); calm += ((1 - clamp(v / 0.16)) - calm) * (1 - exp(-dt * 9)); turn += dt * (13 + 9 * calm); land.set(px, low(px, pz), pz); }
      m.visible = list.length > 2; if (!m.visible) return down && coils();
      // From the dipper down to where it lies: a pipe that gets thinner, and sways in little rings at its foot.
      const n = list.length, foot = on || down ? 1 : 0;
      for (let i = 0; i < RINGS; i++) {
        const u = i / (RINGS - 1), f = (1 - u) * (n - 1), a = list[Math.floor(f)], b = list[min(n - 1, Math.floor(f) + 1)], w = f - Math.floor(f); let x = a.px + (b.px - a.px) * w, y = a.py + (b.py - a.py) * w, z = a.pz + (b.pz - a.pz) * w; const t = a.t + (b.t - a.t) * w, near = foot * clamp(1 - (y - land.y) / 0.034) ** 1.5;
        if (u > 0.96 && foot) y = land.y - 0.0006; x += cos(turn - (y - land.y) * 190) * near * COIL * calm; z += sin(turn - (y - land.y) * 190) * near * COIL * calm;
        // Its two ends: full where it hangs on the dipper, a point where it has torn.
        const r = (this.wide / sqrt(1 + 9 * t)) * (on ? 1 + 1.7 * exp(-u * 11) : min(1, u * 5 + 0.15)) * (foot ? 1 + 0.7 * clamp((u - 0.94) / 0.06) : min(1, (1 - u) * 6 + 0.2));
        for (let j = 0; j < ROUND; j++) { const c = (j / ROUND) * 2 * P, k = (i * ROUND + j) * 3; nor[k] = cos(c); nor[k + 1] = 0; nor[k + 2] = sin(c); pos[k] = x + cos(c) * r; pos[k + 1] = y; pos[k + 2] = z + sin(c) * r; }
      }
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
      return down && coils();
    },
  };
  function coils() { return { x: land.x + cos(turn) * COIL * calm, y: land.y, z: land.z + sin(turn) * COIL * calm }; }
}
const COIL = 0.0056;
export const gives = (...list) => list.forEach(back);

// ---------- what can be heard ----------
more(({ tone, hiss, rnd, sfx, echo }) => ({
  // The dipper comes out of the jar: a deep, slow sound of something thick that lets go.
  "honey-out"(t, v) { tone(rnd(180, 200), t, 0.22, 0.3 * v, "sine", sfx(), 0.03, 1.5); hiss(t, 0.18, 520, 0.16 * v, { attack: 0.05, bend: 1.5, type: "lowpass" }); tone(rnd(410, 440), t + 0.16, 0.09, 0.1 * v, "sine", sfx(), 0.01, 1.3); },
  // The last drop, and three notes, as warm as a lamp.
  "honey-drop"(t, v) { tone(rnd(520, 560), t, 0.07, 0.16 * v, "sine", sfx(), 0.004, 0.6); tone(rnd(820, 880), t + 0.05, 0.06, 0.07 * v, "sine", sfx(), 0.004, 1.3); },
  "honey-done"(t, v) { for (const [f, d] of [[523, 0], [659, 0.09], [988, 0.19]]) { tone(f, t + d, 0.9, 0.055 * v, "triangle", sfx(), 0.012).connect(echo()); } },
}));
tune({ honey: { air: ["lowpass", 180, 420, 0.8, 0.05], tones: [["sine", 236, 318, 0.03], ["sine", 354, 477, 0.012]] } });
