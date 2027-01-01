// The front of the motorcycle as he sees it from the saddle: the wide bar, two clocks whose needles move, the tank between his
// knees, the lamp from behind, the wheel that turns below, and its light in the fog.
import * as T from "three";
import { Batch } from "./batch.js";
import { OLIVE, canister, pouch, wheel as tyre } from "./moto.js";
import { bottle } from "./motokit.js";

const P = Math.PI, { sin, cos, min, max } = Math, STEEL = 0xc4cccc, DARK = 0x2a2c2d, CREAM = 0xefe6cc, TILT = 0.95;
// A dial of cream with fine marks. from, to: the red part of it.
function dial(b, x, y, z, r, marks, red) {
  b.frame(x, y, z, TILT, 0, 0, () => {
    b.cyl("*metal", DARK, 0, -0.07, 0, r * 1.02, 0.07, 18, r * 1.12).cyl("*plain", CREAM, 0, 0, 0, r, 0.002, 20).ring("*metal", STEEL, 0, 0.003, 0, r * 1.05, r * 0.13, 0, 0, 0, 20, 5);
    for (let i = 0; i <= marks; i++) { const a = -2.3 + (i / marks) * 4.6, big = i % 2 === 0, l = r * (big ? 0.24 : 0.14); b.box("plain", i / marks >= red ? 0xb8301e : 0x23211e, sin(a) * (r * 0.84 - l / 2), 0.003, -cos(a) * (r * 0.84 - l / 2), r * (big ? 0.07 : 0.045), 0.0015, l, 0, -a); }
  });
}
// What hangs on it, see outfit.js, as he sees it from up here: his left is the side of the canister. b: turns with the bar, body: does not.
const IRON = 0x565d61, STEELY = 0x8d979b, PLATE = 0x79838a, BRIGHT = 0xc4cccd, BRASS = 0xe2b24a;
const sides = (fn) => { fn(-1); fn(1); };
const HUNG = {
  // The prow before the wheel: he looks over its upper edge and the points on it.
  ram(b, body) {
    const Z = -1, W = 0.52, on = (x) => Z + Math.abs(x) * 0.5;
    for (const y of [-0.6, -0.36, -0.13]) sides((s) => body.rod("*metal", STEELY, 0, y, Z, s * W, y - 0.02, on(W), 0.024, 8));
    for (const x of [-W, -0.26, 0, 0.26, W]) body.rod("*metal", x ? STEELY : BRIGHT, x, -0.66, on(x), x, -0.1, on(x), 0.021, 7);
    for (const x of [-0.47, -0.36, -0.24, -0.12, 0.12, 0.24, 0.36, 0.47]) body.rod("*metal", BRIGHT, x, -0.13, on(x), x * 1.06, -0.03, on(x) - 0.03, 0.02, 7, 0.001);
    sides((s) => body.rod("*metal", IRON, s * 0.36, -0.36, -0.12, s * 0.44, -0.33, on(0.44), 0.017, 6));
  },
  // A shield before each hand: from here he sees its back, with the strap that holds it.
  plates(b) {
    sides((s) => {
      const at = [s * 0.385, -0.03, -0.075], turn = [P / 2 + 0.3, s * -0.42, 0, 1, 0.7];
      b.lathe("metal", 0xb4bcc0, [[0, -0.006], [0.1, -0.006], [0.1, 0.006], [0, 0.006]], ...at, 26, ...turn).lathe("*metal", 0xe6eaea, [[0.098, -0.011], [0.111, -0.011], [0.111, 0.011], [0.098, 0.011]], ...at, 26, ...turn);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * P; b.frame(...at, turn[0], turn[1], 0, () => b.ball("*metal", BRASS, cos(a) * 0.083, 0.008, sin(a) * 0.058, 0.007, 0.004, 0.007, 7, 4)); }
      b.rod("*metal", IRON, s * 0.275, -0.004, 0.0, s * 0.345, -0.025, -0.06, 0.009, 6);
    });
  },
  // The housing from behind, its hoop and its handle: as large as both clocks together. And a small one to each side.
  lamp(b, body) {
    b.lathe("*metal", 0x5d676b, [[0, 0], [0.07, 0.004], [0.135, 0.05], [0.166, 0.13], [0.172, 0.19], [0.16, 0.19]], 0, -0.1, -0.235, 28, -P / 2).ring("*metal", 0xdfe6e6, 0, -0.1, -0.425, 0.17, 0.014, P / 2, 0, 0, 30, 6).box("*metal", IRON, 0, 0.05, -0.34, 0.05, 0.028, 0.09).cyl("*metal", BRASS, 0, -0.112, -0.236, 0.016, 0.02, 10, 0.016, P / 2);
    sides((s) => body.lathe("*metal", 0x5d676b, [[0, 0], [0.045, 0.005], [0.062, 0.05], [0.066, 0.085], [0.058, 0.085]], s * 0.235, -0.12, -0.36, 16, -P / 2).ring("*metal", 0xffd890, s * 0.235, -0.12, -0.445, 0.064, 0.008, P / 2, 0, 0, 18, 5).rod("*metal", IRON, s * 0.235, -0.16, -0.38, s * 0.12, -0.24, -0.26, 0.01, 6));
  },
  // The pair over the tank: their lids with straps and buckles.
  bags(b, body) {
    sides((s) => {
      pouch(body, s, { x: 0.275, y: -0.275, w: 0.2, h: 0.3, z: -0.03, l: 0.34 }, { hex: 0x8a8a5c, fine: true, straps: [-0.36, -0.02] });
      for (const z of [-0.155, -0.037]) body.box("*metal", BRASS, s * 0.262, -0.117, z, 0.05, 0.01, 0.044, 0, 0, s * -0.12).box("plain", 0x3a2a1c, s * 0.262, -0.112, z, 0.026, 0.01, 0.022, 0, 0, s * -0.12);
      // A pale seam along the edge of the leather.
      body.bar("fabric", 0xe0c898, s * 0.205, -0.13, -0.19, s * 0.205, -0.128, 0.09, 0.006, 0.004);
    });
    for (const z of [-0.09, 0.05]) body.loft("plain", 0x4e3826, [[0.2, -0.17], [0.14, -0.115], [0.06, -0.098], [-0.06, -0.098], [-0.14, -0.115], [-0.2, -0.17]].map(([x, y]) => [[x, y, z - 0.018], [x, y, z + 0.018]]), { closed: false, caps: false, crease: 0.2 });
  },
  // The bottle beside the fork, and in the middle of the bar the red knob that opens it.
  turbo(b, body) {
    bottle(body, 0.255, -0.47, -0.27);
    b.box("*metal", 0x2f3436, 0, 0.018, -0.105, 0.052, 0.03, 0.04).cyl("*metal", BRASS, 0, 0.046, -0.105, 0.019, 0.01, 14).cyl("*plain", 0xd8301e, 0, 0.055, -0.105, 0.02, 0.016, 16, 0.017).rod("*plain", 0x2f72b8, 0.02, 0.03, -0.11, 0.1, -0.04, -0.2, 0.006, 6);
  },
  can(b, body) { body.frame(-0.25, -0.41, -0.33, 0, P / 2, 0, () => canister(body), 0.86).rod("*metal", IRON, -0.19, -0.2, -0.29, -0.1, -0.22, -0.16, 0.012, 6); },
};
// One tongue of flame: bright below, torn above.
function tongue() {
  const q = document.createElement("canvas"), c = q.getContext("2d");
  q.width = 48; q.height = 96;
  for (const [w, h, stops] of [[22, 90, [[0, "rgba(255,120,30,.9)"], [0.55, "rgba(255,90,20,.5)"], [1, "rgba(255,60,10,0)"]]], [13, 62, [[0, "rgba(255,240,190,1)"], [0.5, "rgba(255,190,90,.7)"], [1, "rgba(255,150,50,0)"]]]]) {
    const g = c.createLinearGradient(0, 94, 0, 94 - h);
    for (const [at, hex] of stops) g.addColorStop(at, hex);
    c.fillStyle = g;
    c.filter = "blur(2px)";
    c.beginPath(); c.moveTo(24, 94 - h); c.bezierCurveTo(24 + w * 0.5, 94 - h * 0.6, 24 + w * 1.05, 94 - h * 0.35, 24 + w * 0.6, 92); c.lineTo(24 - w * 0.6, 92); c.bezierCurveTo(24 - w * 1.05, 94 - h * 0.3, 24 - w * 0.2, 94 - h * 0.62, 24, 94 - h); c.fill();
  }
  const t = new T.CanvasTexture(q);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
// kit: what hangs on it.
export function cockpit(soft, kit = {}) {
  const all = new T.Group(), b = new Batch(), meshes = [];
  b.at(0, 0);
  // The bar, bent back to his hands, with grips, levers and their cables.
  const bend = [[-0.42, -0.02, 0.1], [-0.27, 0.012, 0.02], [-0.16, 0.012, -0.06], [-0.07, -0.02, -0.1], [0.07, -0.02, -0.1], [0.16, 0.012, -0.06], [0.27, 0.012, 0.02], [0.42, -0.02, 0.1]];
  for (let i = 1; i < bend.length; i++) b.rod("*metal", STEEL, ...bend[i - 1], ...bend[i], 0.0145, 10);
  for (const [x, y, z] of bend.slice(1, -1)) b.ball("*metal", STEEL, x, y, z, 0.0145, 0.0145, 0.0145, 8, 5);
  for (const s of [-1, 1]) {
    b.rod("plain", 0x33302c, s * 0.425, -0.021, 0.103, s * 0.29, 0.007, 0.034, 0.0215, 10).ring("plain", 0x24221f, s * 0.426, -0.021, 0.104, 0.021, 0.007, 0, s * 0.46, P / 2, 10, 5);
    b.box("*metal", 0x9aa2a2, s * 0.262, -0.008, 0.008, 0.034, 0.034, 0.036).rod("*metal", 0xd8dcd8, s * 0.262, 0.004, -0.018, s * 0.4, -0.022, 0.036, 0.0066, 6).ball("*metal", 0xd8dcd8, s * 0.402, -0.022, 0.037, 0.0095, 0.0095, 0.0095, 7, 5);
    b.rod("plain", DARK, s * 0.25, 0, -0.01, s * 0.15, 0.05, -0.12, 0.005, 5).rod("plain", DARK, s * 0.15, 0.05, -0.12, s * 0.06, -0.03, -0.22, 0.005, 5);
  }
  // A mirror on each side: a pale round glass. Who sees somebody in them is told by chaseview.js.
  for (const s of [-1, 1]) b.rod("*metal", STEEL, s * 0.29, 0.01, 0.02, s * 0.36, 0.07, -0.03, 0.006, 6).rod("*metal", STEEL, s * 0.36, 0.07, -0.03, s * 0.405, 0.105, -0.046, 0.006, 6).cyl("*metal", 0x3a3e3e, s * 0.42, 0.155, -0.03, 0.076, 0.02, 18, 0.064, P / 2, s * -0.26).cyl("*plain", 0xbcccca, s * 0.4175, 0.155, -0.0185, 0.069, 0.004, 18, 0.069, P / 2, s * -0.26);
  // The head with the clocks, the key and the lamp in front of it.
  b.box("*metal", 0x8a9090, 0, -0.045, -0.13, 0.2, 0.028, 0.11).cyl("*metal", DARK, 0, -0.02, -0.075, 0.019, 0.02, 12).box("*metal", 0xd8c070, 0, 0, -0.075, 0.007, 0.03, 0.022, 0, 0.4);
  dial(b, -0.083, 0.052, -0.17, 0.064, 12, 2);
  dial(b, 0.083, 0.052, -0.17, 0.064, 8, 0.78);
  if (!kit.lamp) b.lathe("*plain", OLIVE, [[0, 0], [0.05, 0.006], [0.094, 0.05], [0.108, 0.12], [0.1, 0.125], [0, 0.125]], 0, -0.055, -0.23, 18, -P / 2).ring("*metal", 0xdce4e2, 0, -0.055, -0.352, 0.106, 0.01, P / 2, 0, 0, 20, 5);
  // The legs of the fork and the guard over the wheel.
  for (const s of [-1, 1]) b.rod("*metal", STEEL, s * 0.105, -0.06, -0.12, s * 0.105, -0.5, -0.33, 0.021, 9);
  const body = new Batch();
  body.at(0, 0);
  for (const k of Object.keys(kit)) if (kit[k]) HUNG[k]?.(b, body);
  meshes.push(b.mesh());
  const w = new Batch();
  w.at(0, 0);
  tyre(w, { studs: !!kit.spikes, knobs: !!kit.spikes });
  // Over studs the guard is short and sits behind: he sees them turn.
  const wheel = w.mesh(), g = new Batch(), front = new T.Group(), R = kit.spikes ? 0.42 : 0.36;
  g.at(0, 0);
  for (let i = 0; i < (kit.spikes ? 3 : 9); i++) { const a = (kit.spikes ? -1.1 : -0.5) + i * 0.2, c = a + 0.2; g.bar("*plain", OLIVE, 0, cos(a) * R, -sin(a) * R, 0, cos(c) * R, -sin(c) * R, 0.17, 0.014).bar("*plain", CREAM, 0, cos(a) * (R + 0.009), -sin(a) * (R + 0.009), 0, cos(c) * (R + 0.009), -sin(c) * (R + 0.009), 0.03, 0.003); }
  front.add(wheel, g.mesh());
  front.position.set(0, -0.72, -0.5);
  // What moves with the bar, and what belongs to the frame: the tank does not turn when he steers.
  const turning = new T.Group();
  turning.add(meshes[0], front);
  const N = 14, ring = ([z, hw, y0, y1]) => Array.from({ length: N }, (_, i) => { const a = -1.2 + (i / (N - 1)) * (P + 2.4), c = cos(a), s = sin(a); return [Math.sign(c) * Math.abs(c) ** 0.74 * hw, (y0 + y1) / 2 + Math.sign(s) * Math.abs(s) ** 0.8 * ((y1 - y0) / 2), z]; });
  body.loft("*plain", OLIVE, [[-0.1, 0.05, -0.29, -0.2], [-0.06, 0.12, -0.36, -0.155], [0.03, 0.17, -0.42, -0.118], [0.16, 0.18, -0.42, -0.108], [0.32, 0.15, -0.42, -0.13], [0.5, 0.1, -0.42, -0.17]].map(ring).reverse(), { crease: 0.5 });
  for (const s of [-1, 1]) for (const [z0, z1, x0, x1, y0, y1] of [[-0.03, 0.07, 0.108, 0.13, -0.148, -0.128], [0.07, 0.22, 0.13, 0.126, -0.128, -0.13]]) body.bar("*plain", CREAM, s * x0, y0 + 0.005, z0, s * x1, y1 + 0.005, z1, 0.016, 0.006);
  body.cyl("*metal", STEEL, 0, -0.118, 0.06, 0.05, 0.02, 18, 0.045).cyl("*metal", 0x8a9090, 0, -0.098, 0.06, 0.022, 0.012, 9).box("*metal", 0x8a9090, 0, -0.088, 0.06, 0.044, 0.008, 0.01);
  const trunk = body.mesh();
  all.add(turning, trunk);
  // The needles turn over their dials.
  const needle = (x, hex) => { const n = new Batch(), pivot = new T.Group(), lean = new T.Group(); n.at(0, 0); n.box("*plain", hex, 0, 0.0055, -0.019, 0.005, 0.003, 0.054).cyl("*metal", DARK, 0, 0.004, 0, 0.0085, 0.007, 10); pivot.add(n.mesh()); lean.add(pivot); lean.position.set(x, 0.052, -0.17); lean.rotation.x = TILT; turning.add(lean); return pivot; };
  const speed = needle(-0.083, 0xc83a20), revs = needle(0.083, 0xc83a20);
  all.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.renderOrder = 6; } });

  // The light of the lamp in the fog: he looks along it from behind, so it is a few fans of light, one above the other, that
  // begin at the lamp and grow wide and pale. And a warm pool on the ground. The searchlight goes farther, and wider.
  const strong = !!kit.lamp, GLOW = strong ? 0.135 : 0.085, beam = new T.Group(), fan = new T.BufferGeometry(), LONG = strong ? 46 : 30, WIDE = strong ? 9.5 : 5.4, pts = [], uv = [], idx = [];
  for (let i = 0; i <= 8; i++) { const v = (i / 8) ** 1.6; for (const u of [-1, 1]) { pts.push(u * (0.13 + v * WIDE), 0, -v * LONG); uv.push(u, v); } if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }
  fan.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
  fan.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  fan.setIndex(idx);
  // It is added to the picture as it is, and it stays pale: nobody may be lost in it who comes towards him.
  const light = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { glow: { value: GLOW }, hue: { value: new T.Color(0xffe0a6) } },
    vertexShader: "varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: "uniform float glow; uniform vec3 hue; varying vec2 vU; void main() { float k = glow * exp(-vU.x * vU.x * 3.4) * pow(1. - vU.y, 1.25) * smoothstep(0., .03, vU.y); gl_FragColor = vec4(hue * k, 1.); }",
  });
  for (const lift of [-0.055, -0.03, -0.008, 0.012]) { const m = new T.Mesh(fan, light); m.rotation.x = lift; m.renderOrder = 3; m.frustumCulled = false; beam.add(m); }
  const pool = new T.Mesh(new T.PlaneGeometry(strong ? 15 : 9, strong ? 36 : 26).rotateX(-P / 2), new T.MeshBasicMaterial({ map: soft, color: 0xffcf80, transparent: true, opacity: strong ? 0.32 : 0.2, depthWrite: false, fog: false, blending: T.AdditiveBlending }));
  pool.renderOrder = 1;
  pool.frustumCulled = false;
  // While the fire burns: tongues of it lick up on both sides, its light lies on his sleeves, and in the mirror behind him it is bright.
  const flare = (map, hex, x, y, z, w, h, k, at = all) => { const m = new T.Sprite(new T.SpriteMaterial({ map, color: hex, transparent: true, opacity: 0, depthWrite: false, depthTest: false, fog: false, blending: T.AdditiveBlending })); m.position.set(x, y, z); m.userData = { w, h, k, y }; m.renderOrder = 7; m.visible = false; at.add(m); return m; };
  const tip = kit.turbo ? tongue() : null, blaze = !tip ? [] : [-1, 1].flatMap((s) => [flare(soft, 0xff7a24, s * 0.6, -0.42, -0.16, 1.5, 1.2, 0.75), ...[0.44, 0.53, 0.63, 0.74].map((x, i) => flare(tip, i % 2 ? 0xffb860 : 0xff8a3c, s * x, -0.4 + (i % 2) * 0.03, -0.2, 0.17, 0.34 + (i % 3) * 0.06, 0.95))]).concat(flare(soft, 0xffb050, -0.4175, 0.15, -0.01, 0.18, 0.18, 0.95, turning));
  let turn = 0, burn = 0;
  return {
    all, beam, pool, glass: { at: turning, x: 0.4165, y: 0.155, z: -0.0155, r: 0.071, turn: 0.26 },
    // How far the grips are apart, for his hands.
    reach: 0.36,
    // steer: from -1 to 1. wobble: how badly he has lost his balance. pace: from 0 to 1, rev: how fast the engine turns. hot: is there fire
    // in the pipes.
    move(steer, wobble, metres, clock, pace, rev, hot = false) {
      turn += ((-steer * 0.24 + sin(clock * 19) * wobble * 0.3) - turn) * 0.35;
      wheel.rotation.x = -metres / 0.337;
      turning.rotation.y = turn;
      all.rotation.z = -steer * 0.06 + sin(clock * 23) * wobble * 0.1;
      // A heavy engine shakes everything it hangs in, most of all when it turns slowly.
      const shiver = 0.0012 + 0.002 * max(0, 0.6 - rev);
      turning.position.y = sin(clock * (60 + rev * 60)) * shiver;
      speed.rotation.y = 2.3 - 4.6 * min(1, pace * 0.72 + sin(clock * 7) * 0.006);
      revs.rotation.y = 2.3 - 4.6 * min(1, rev * 0.86 + sin(clock * 31) * 0.012);
      light.uniforms.glow.value = GLOW + sin(clock * 27) * 0.004;
      burn += ((hot ? 1 : 0) - burn) * 0.14;
      blaze.forEach((m, i) => { const { w, h, k, y } = m.userData, q = 0.8 + 0.2 * sin(clock * (29 + i * 3.7) + i * 2.1) + 0.12 * sin(clock * 61 + i); m.visible = burn > 0.02; m.material.opacity = burn * k * q; m.scale.set(w * (0.9 + q * 0.12), h * (0.55 + q * 0.5), 1); m.position.y = y + (h > w ? h * q * 0.22 : 0); });
      return turn;
    },
    // How bright the fire is by now, for the eye that opens wider.
    get burn() { return burn; },
    drop() { tip?.dispose(); blaze.forEach((m) => m.material.dispose()); fan.dispose(); light.dispose(); pool.geometry.dispose(); pool.material.dispose(); },
  };
}
