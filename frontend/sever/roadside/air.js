// The road to the old airfield: straight as a string, slabs of concrete between fields of dry grass. The lamps that once led the planes
// down still blink in the fog, a glider hangs in a tree, a wing lies across the ditch and reaches over the road, and at the end a radar
// turns that nobody looks at any more.
import * as T from "three";
import { Batch, U } from "../batch.js";
import { rand } from "../models.js";
import { write, span } from "../letters.js";
import { skin, wing } from "../planes.js";
import { P, pick, wob } from "./kit.js";

const E = P / 2, ORANGE = 0xe8701c, WHITE = 0xe9ebe6, TEAL = 0x2f8a88, PALE = 0xd4d0c4, { sin, cos, abs, max, min } = Math, both = (draw) => { draw(-1); draw(1); };
// raw: nothing is drawn out with the way, so here everything is as wide as it will be.
const broad = (k, m, draw) => { const [, n] = k.moved(0, m); k.b.raw = true; k.b.at(0, -n); draw(k.b, n); k.b.raw = false; };

// ---------- what moves ----------
// The lights of the way, all of them in one call: a soft glow each, and four of them share a beat, so that they run towards the field
// one after the other like in the old days. Each is drawn as if it were a little nearer: seen from above half of it would be in the ground.
// [x, y, metres of the long way, size, beat, colour]
function lights(k, list) {
  const g = new T.BufferGeometry(), set = (name, n, get) => g.setAttribute(name, new T.Float32BufferAttribute(list.flatMap(get), n));
  set("position", 3, ([x, y, n]) => [x, y, -n]); set("look", 2, ([, , , size, beat]) => [size, beat]); set("tint", 3, (q) => [16, 8, 0].map((v) => ((q[5] >> v) & 255) / 255));
  const look = new T.ShaderMaterial({
    uniforms: { wind: U.wind, high: { value: 400 } }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec2 look; attribute vec3 tint; uniform float wind, high; varying vec3 glow; varying float force;
      void main() { vec4 p = modelViewMatrix * vec4(position, 1.); float d = max(.1, -p.z), t = fract(wind * 1.5 - look.y);
      glow = tint; force = clamp((104. - d) / 60., 0., 1.) * clamp((d - 1.5) / 5., 0., 1.) * (.34 + .66 * max(0., 1. - t * 1.7)); gl_PointSize = look.x * projectionMatrix[1][1] * high / d; p.xyz *= 1. - min(.4, 3.6 / d); gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying vec3 glow; varying float force; void main() { float r = length(gl_PointCoord - .5) * 2., v = max(0., 1. - r), hot = 1. - smoothstep(.08, .3, r); gl_FragColor = vec4(mix(glow, vec3(1., .95, .8), hot), min(1., pow(v, 1.4) * 1.1 + hot) * force); }`,
  }), o = new T.Points(g, look), size = new T.Vector2();
  o.frustumCulled = false; o.renderOrder = 3; o.onBeforeRender = (R) => { look.uniforms.high.value = R.getDrawingBufferSize(size).y / 2; };
  k.root.add(o);
}
function turning(k, x, m, y, draw, pace) {
  const [X, n] = k.moved(x, m), b = new Batch(); b.at(0, 0); draw(b); const o = b.mesh(), list = []; o.traverse((q) => q.isMesh && list.push(q)); o.position.set(X, y, -n);
  for (const q of list) { q.castShadow = false; q.onBeforeRender = () => { o.rotation.y = U.wind.value * pace; o.updateMatrixWorld(); }; }
  k.root.add(o);
}

// ---------- what stands there ----------
// A lamp on a thin stem at the edge of the concrete, its glass is still whole. A wheel rolls over it like over the grass.
const lamp = (b, x, n) => b.at(x, -n).cyl("*metal", 0xd8a838, 0, 0, 0, 0.13, 0.05, 6, 0.1).cyl("*metal", 0xd8a838, 0, 0.05, 0, 0.03, 0.34, 5).cyl("!plain", 0xffe0a0, 0, 0.39, 0, 0.08, 0.13, 7, 0.05);
// Bars across the field, lamps on them: so the pilot saw in the fog where down is.
function approach(k, m, wide) { broad(k, m, (b) => { for (const s of [-1, 1]) { const x0 = 8.6, x1 = 8.6 + wide; b.box("*metal", ORANGE, s * (x0 + x1) / 2, 1.9, 0, x1 - x0, 0.1, 0.1); for (let i = 0; i <= 3; i++) { const x = x0 + ((x1 - x0) * i) / 3; b.bar("*metal", i % 2 ? ORANGE : WHITE, s * x, 0, 0.3, s * x, 1.95, 0, 0.07).bar("*metal", i % 2 ? ORANGE : WHITE, s * x, 0, -0.3, s * x, 1.95, 0, 0.07); b.ball("!plain", 0xfff0c8, s * x, 2.08, 0, 0.12, 0.1, 0.12, 8, 5); } } }); }
// White and long, its nose in the crown of a tree, one wing bent upwards.
function glider(b, x, m, turn, k) {
  b.at(x, -m, turn, 0, k).frame(0, 4, 0, 0.62, 0, 0.13, () => {
    const rings = [[2.6, 0.06, 0.06, 0], [2.3, 0.28, 0.3, 0.02], [1.4, 0.36, 0.46, 0.06], [0.2, 0.3, 0.36, 0.08], [-1.6, 0.13, 0.15, 0.12], [-4, 0.07, 0.09, 0.2]], n = 10, at = ([z, w, h, y], a) => [sin(a) * w, y + cos(a) * h, z];
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const s = (2 * P * j) / n, t = (2 * P * (j + 1)) / n; b.face("*metal", cos((s + t) / 2) < -0.4 ? 0xc8402c : 0xf0f0ea, [at(rings[i], s), at(rings[i + 1], s), at(rings[i + 1], t), at(rings[i], t)], 2, 1); }
    b.ball("*plain", 0x2a4450, 0, 0.32, 1.5, 0.27, 0.27, 0.72, 12, 7);
    wing(b, "*metal", 0xf0f0ea, [[0, 0.95], [7.4, 0.5], [7.5, 0], [0, -0.35]], 0.34, 0.1, { tip: 1.2 }); wing(b, "*metal", 0xf0f0ea, [[0, -0.35], [-6.6, 0], [-6.5, 0.5], [0, 0.95]], 0.34, 0.1, { tip: -0.4 }); both((s) => b.box("*metal", 0xc8402c, s * 5.9, 0.44 + (s > 0 ? 0.7 : -0.24), 0.28, 1, 0.1, 0.42));
    b.box("*metal", 0xc8402c, 0, 0.2, -3.8, 0.05, 1, 0.62).box("*metal", 0xf0f0ea, 0, 1.16, -3.85, 1.7, 0.05, 0.4);
  });
}
// The wing of an airliner: it lies on its own engine, its tip hangs high over the road.
function relic(k, m) { broad(k, m, (b, n) => {
  b.shade(38, 6, 0.32);
  b.frame(-4, 3.9, 0, 0, 0.1, -0.235, () => { b.frame(0, 0, 0, 0, 0, 0, () => { wing(b, "*metal", WHITE, [[-16, -3.4], [-16, 3], [16, 1.1], [16.4, -0.4]], 0, 0.5); for (let i = 0; i < 9; i++) b.box("*metal", 0xb8c0c0, -14 + i * 3.4, 0.505, 0.2 - i * 0.02, 0.05, 0.02, 5 - i * 0.42); b.box("*metal", TEAL, 13.6, 0.5, 0.3, 4.6, 0.03, 1.7).box("*metal", 0xd8a838, 10.9, 0.5, 0.3, 0.5, 0.035, 2.2); b.bar("*metal", 0x8a9498, -15, 0.2, 3.2, 15.6, 0.2, 1.2, 0.3, 0.1); }); for (let i = 0; i < 10; i++) b.rod("*metal", 0x8a9498, -16, 0.1 + (i % 3) * 0.16, -3 + i * 0.6, -17 - rand() * 1.4, wob(0.9), -3 + i * 0.6 + wob(0.6), 0.05, 4); });
  // The engine, a trench it has dug, what fell out of the hold.
  b.at(-15.4, -n + 0.4, 0.3); b.cyl("*metal", 0x8a8078, 0, 1.3 - 2.2, 0, 1.35, 4.4, 20, 1.05, E).ring("*metal", 0xc8d0d0, 0, 1.3, 2.2, 1.28, 0.14, E, 0, 0, 22, 6).cyl("plain", 0x101214, 0, 1.3 - 0.08, 2.12, 1.2, 0.16, 20, 1.2, E); b.mark("soot", 0xffffff, 0, -2, 7, 11, 0, 0.9, 0.03);
  for (let i = 0; i < 16; i++) { const y = 3.4 + i * 0.6, q = 1.2 + i * 0.16; b.card("clump", pick([0x4a4644, 0x5a5452, 0x3e3a38]), i * 0.2 + wob(0.8), y, -1.6 + wob(0.8), q * 1.4, q * 1.2, rand() * 6, { roll: rand() * 6, up: 1 }); }
}); }
// A tower of steel, and on it the dish.
function mast(k, x, m) {
  const { b } = k; b.at(x, -m).shade(3, 3, 0.5); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.bar("*metal", ORANGE, u * 1.1, 0, v * 1.1, u * 0.5, 6.4, v * 0.5, 0.13); for (let i = 0; i < 4; i++) for (let y = 0; y < 5; y++) { const a = i * E, q = (h) => 1.1 - h * 0.094, c = cos(a) - sin(a), s = sin(a) + cos(a), d = cos(a) + sin(a), e = sin(a) - cos(a), h0 = y * 1.28, h1 = h0 + 1.28; b.bar("*metal", y % 2 ? WHITE : ORANGE, c * q(h0), h0, s * q(h0), d * q(h1), h1, e * q(h1), 0.06).bar("*metal", WHITE, c * q(h1), h1, s * q(h1), d * q(h1), h1, e * q(h1), 0.05); }
  b.box("*metal", 0x5a6468, 0, 6.4, 0, 1.4, 0.14, 1.4).cyl("*metal", 0x3a4246, 0, 6.5, 0, 0.26, 0.5, 12, 0.2);
  turning(k, x, m, 7.1, (q) => { for (let i = -5; i < 6; i++) { const u = i * 0.46, z = 0.3 - 0.022 * i * i; q.bar("*metal", 0xe0e4de, u, 0, z, u, 1.5, z - 0.1, 0.07, 0.04); if (i < 5) for (const y of [0.05, 0.5, 0.95, 1.4]) q.bar("*metal", 0xe8eae4, u, y, z, u + 0.46, y, 0.3 - 0.022 * (i + 1) * (i + 1), 0.045, 0.04); } q.bar("*metal", ORANGE, 0, 0.1, 0.1, 0, 0.7, 1.3, 0.07).box("*metal", ORANGE, 0, 0.6, 1.24, 0.34, 0.26, 0.2); }, 0.9);
  const [X, n] = k.moved(x, m); return [X, 9, n, 3.4, x * 0.1, 0xff4a30];
}
// Yellow and black, as high as his knees, with a number.
const plate = (b, x, m, turn, text) => { const h = 0.62, w = span(text) * h * 0.66 + 0.4; b.at(x, -m, turn).shade(w, 0.3, 0.4); both((s) => b.box("*metal", 0x6a7478, s * w * 0.34, 0, 0, 0.08, 0.4, 0.08)); b.box("*metal", 0x16181a, 0, 0.38, 0, w, h * 1.3, 0.14).box("*plain", 0xf0bc2c, 0, 0.42, 0.072, w - 0.1, h * 1.18, 0.008).box("*plain", 0x16181a, 0, 0.47, 0.078, w - 0.2, h * 1.02, 0.008); write(b, text, { y: 0.58, z: 0.095, h: h * 0.66, t: 0.08, d: 0.02, hex: 0xffcf4a }); };

// ---------- the airfield, for everybody who comes out of the fog there ----------
const own = (x, z, outline, draw) => ({ t: "own", x, z, outline, draw }), rect = (x, y, w, h) => [[x - w / 2, y], [x - w / 2, y + h], [x + w / 2, y + h], [x + w / 2, y]];
const arc = (x, w, h, r) => [[x - w, 0], ...Array.from({ length: 13 }, (_, i) => { const a = P - (i / 12) * P; return [x + cos(a) * w, h + sin(a) * r]; }), [x + w, 0]];
function tower(b) {
  b.box("plaster", 0xe4e0d4, 0, 0, 0, 5.4, 12, 5.4).box("plaster", 0xc2503c, 0, 3, 0, 5.46, 2.8, 5.46).box("plaster", 0xc2503c, 0, 8.6, 0, 5.46, 2.6, 5.46).box("concrete", 0xb8b2a8, 0, 11.9, 0, 7.2, 0.3, 7.2); both((s) => { for (const y of [1, 4, 6.8, 9.4]) b.box("*plain", 0x1c2a32, s * 1.3, y, 2.74, 1.1, 1.3, 0.04); });
  for (let i = 0; i < 4; i++) b.frame(0, 12.2, 0, 0, i * E, 0, () => b.face("!plain", 0xf0c888, [[-2.7, 0.6, 2.7], [2.7, 0.6, 2.7], [3.2, 2.4, 3.2], [-3.2, 2.4, 3.2]], 0, 1).box("*metal", 0x39454b, 0, 0, 2.7, 5.4, 0.7, 0.1)); b.box("*metal", 0xc2503c, 0, 14.6, 0, 6.8, 0.3, 6.8).rod("*metal", 0xd8dcd6, 0.6, 14.9, 0, 0.6, 18.4, 0, 0.07, 6, 0.03).ball("!plain", 0xff3a20, 0.6, 18.5, 0, 0.2);
}
function hangar(b, no, hex) { b.frame(0, 0, 0, 0, E, 0, () => skin(b, "sheet", hex, [{ x: -7, y: 3.4, r: 3, w: 7 }, { x: 6, y: 3.4, r: 3, w: 7 }], -E, E, 12)); b.box("sheet", 0x9aa8a4, 0, 0, 0, 14, 3.4, 12); const pts = Array.from({ length: 13 }, (_, i) => { const a = E - (P * i) / 12; return [sin(a) * 7, 3.4 + cos(a) * 3, 6.02]; }); b.face("sheet", 0xa8b0a8, pts, 0, 1).box("*metal", 0x4a565c, 0, 0, 6.05, 8.6, 3.5, 0.06); for (let i = 0; i < 6; i++) b.box("*metal", 0x39454b, -3.6 + i * 1.44, 0, 6.1, 0.1, 3.5, 0.04); write(b, no, { y: 4, z: 6.1, h: 1.5, t: 0.3, d: 0.06, m: "*plain", hex: 0xe8b83a }); }
export const end = {
  wide: 60, at: 0, swap: true,
  list: [
    own(-13, 12, [rect(0, 0, 5.4, 12), rect(0, 12, 7.2, 0.3), [[-2.7, 12.2], [-3.3, 14.9], [3.3, 14.9], [2.7, 12.2]], rect(0.6, 14.9, 0.2, 3.6)], tower),
    own(8, 20, [arc(0, 7, 3.4, 3)], (b) => hangar(b, "1", 0x8a9c98)), own(23.6, 22, [arc(0, 7, 3.4, 3)], (b) => hangar(b, "2", 0xa89c84)),
    own(-24, 15, [[[-1.4, 0], [-3.4, 6], [-1.6, 6], [2, 1.2], [2, 0]]], (b) => { for (const s of [1, -1]) b.face("*metal", TEAL, s > 0 ? [[-1.4, 0, 0.12], [2, 0, 0.12], [2, 1.2, 0.12], [-1.6, 6, 0.12], [-3.4, 6, 0.12]] : [[-3.4, 6, -0.12], [-1.6, 6, -0.12], [2, 1.2, -0.12], [2, 0, -0.12], [-1.4, 0, -0.12]], 0, 1); b.box("*metal", 0xd8a838, -2.5, 6, 0, 2, 0.16, 0.3); }),
  ],
};

export const air = {
  air: 0xb4b2ac,
  drift: [0xd8c08a, 0xc8a868, 0xe8dcb4, 0xb89c68],
  sky: "trees",
  ground: { lane: ["concrete", [0.86, 0.84, 0.78]], stones: ["gravel", [0.58, 0.54, 0.46]], field: ["straw", [0.66, 0.6, 0.42]], turf: [1, 0.92, 0.62], mix: 0.5, ruts: 0, middle: 0, edge: 4.4, tar: 6.4, tone: [1.1, 1.06, 0.98] },
  build(k) {
    const { b, put, fence, bush, tree, length } = k;
    // Slabs with tar between them, dashes, black stripes of wheels that have come down.
    for (let m = -6; m < length + 6; m += 3) b.at(0, -m).mark("stripe", 0x4a4640, 0, 0, 0.1, 7, E, 0.45, 0.04); for (let m = -5; m < length + 6; m += 6) b.at(wob(0.04), -m).mark("stripe", 0xf4f2e4, 0, 0, 0.24, 3, 0, 0.8, 0.045); both((s) => { for (let m = -6; m < length + 6; m += 6) b.at(s * 3.5, -m).mark("stripe", 0xf0c43c, 0, 0, 0.14, 6, 0, 0.6, 0.045); });
    for (let i = 0; i < 52; i++) { const q = 1.6 + rand() * 2; b.at(wob(7), -rand() * length).mark(i % 2 ? "crackA" : "crackB", 0xffffff, 0, 0, q, q, rand() * 6, 0.55, 0.045); } for (let i = 0; i < 16; i++) b.at(wob(4), -rand() * length).mark("smear", 0x1c1a18, 0, 0, 0.4, 6, wob(0.1), 0.7, 0.046);
    // Lamps on both sides of the lane: they run towards the field.
    const lit = []; b.raw = true; for (let n = 26, i = 0; n < k.road.length - 6; n += 13, i++) both((s) => { lamp(b, s * 4.55, n); lit.push([s * 4.55, 0.46, n, 2.4, i * 0.25, 0xff8c1a]); }); b.raw = false;
    // 45 m: the bars of lamps, and the number of the runway.
    for (const m of [37, 41, 45, 49, 53]) approach(k, m, 7 - abs(m - 45) * 0.4); plate(b, -6.6, 31, 0.2, "07"); plate(b, 6.8, 58, -0.2, "07-25"); put("windsock", 7.4, 33, 0.4); put("barrel", 6.4, 47, 0, { hex: 0xc86a40 }); put("barrel", -6.6, 42.6, 0, { hex: 0xd8b03a }); put("cone", 4.5, 40, 0); put("cone", -4.6, 50.6, 0);
    // 87 m: a tree with a glider in it.
    tree(-7.2, 86.4, { kind: "round", tone: "gold", h: 4.6, k: 2.3, r: 2.4 }); glider(b, -6.2, 84.6, 0.3, 1.6); tree(10.6, 92, { kind: "bare", h: 3.6, k: 1.3 }); put("suitcase", -5, 82, 0.6, { hex: 0x3f5a6a, loot: 0 }); b.at(-6.2, -89).mark("mesh", 0xf0f0ea, 0, 0, 2, 1.4, 0.6, 0.7, 0.05);
    // 130 m: the wing.
    relic(k, 130); for (const [x, m, t, h] of [[4.7, 124, 0.4, 0x7a4a30], [-4.8, 121.6, 1.2, 0x8a3a4a], [5.4, 127, 2, 0xc8a04a], [4.9, 137, 0.3, 0x4a6a4a], [-5, 139.4, 1.6, 0x2f3a4a]]) put("suitcase", x, m, t, { hex: h, loot: 0 }); for (const [x, m, t] of [[6.2, 121, 0.4], [6.8, 122.4, 2.4], [-6.4, 137.4, 1.2]]) put("seats", x, m, t, { n: 3, hex: 0x2f6f78 }); put("barrier", 5.4, 114, -0.2); for (const [x, m, r] of [[2, 126, 4], [-2.4, 133, 4.6]]) b.at(x, -m).mark("rubble", 0xffffff, 0, 0, r, r, rand() * 6, 0.8, 0.046);
    // 172 m: the radar, a fence, the last plates.
    lit.push(mast(k, 6.4, 172), mast(k, -8.4, 181)); lights(k, lit); fence(5.6, 160, 5.8, 190, "mesh"); fence(-5.8, 166, -5.6, 194, "mesh"); put("generator", 6.6, 167, 0.4); plate(b, -6.8, 158, 0.2, "АПРОН"); put("booth", 6.8, 193.4, -E); put("gatebar", 4.7, 195, P, { up: 1.2 }); put("cone", 4.5, 186, 0); put("truck", -7.4, 189, 0.12, { cover: 0xb8b0a0, loot: 0 });
    // The name over the way in.
    broad(k, 199, (q) => { both((s) => q.box("*metal", 0x5a6468, s * 11, 0, 0, 0.34, 7.2, 0.34).box("concrete", PALE, s * 11, 0, 0, 1.2, 0.5, 1.2)); q.box("*metal", 0x1f5f66, 0, 5.4, 0, 21.4, 1.7, 0.24).box("*plain", 0xe8ecea, 0, 5.5, 0.13, 21, 0.06, 0.01).box("*plain", 0xe8ecea, 0, 6.94, 0.13, 21, 0.06, 0.01); write(q, "АЭРОДРОМ СЕВЕРНЫЙ", { y: 5.82, z: 0.15, h: 0.86, t: 0.15, d: 0.03, hex: 0xf4f0dc }); });
    for (const [x, m] of [[-7, 18], [7.2, 24], [-7.4, 62], [7, 70], [-7.2, 104], [7.4, 108], [-7, 148], [7.6, 152]]) bush(x, m, { tone: pick(["gold", "olive", "gold"]), k: 0.7 + rand() * 0.5 }); for (const [x, m, h] of [[-13, 26, 3], [13.4, 64, 3.2], [-14, 112, 3], [13.6, 146, 3.4], [-13.4, 156, 3]]) tree(x, m, { kind: "round", tone: pick(["gold", "olive"]), h, k: 1.3 }); for (const [x, m] of [[-9, 22], [9.4, 80], [-9.6, 152]]) put("roundbale", x, m, rand() * 3);
    k.grass({ step: 0.11, near: ["hay", "grass"], far: ["wheat", "hay", "wheat", "hay"], tones: [0xe0c890, 0xd0b478, 0xecd8a4, 0xc4a468, 0xd8c088], tall: 1.05, middle: 16, dry: [0xc8b080, 0xb09c68] });
  },
};
