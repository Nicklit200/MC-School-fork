// The front of the motorcycle as he sees it from the saddle: the wide bar, two clocks whose needles move, the tank between his
// knees, the lamp from behind, the wheel that turns below, and its light in the fog.
import * as T from "three";
import { Batch } from "./batch.js";
import { OLIVE, wheel as tyre } from "./moto.js";

const P = Math.PI, { sin, cos, min, max } = Math, STEEL = 0xc4cccc, DARK = 0x2a2c2d, CREAM = 0xefe6cc, TILT = 0.95;
// A dial of cream with fine marks. from, to: the red part of it.
function dial(b, x, y, z, r, marks, red) {
  b.frame(x, y, z, TILT, 0, 0, () => {
    b.cyl("*metal", DARK, 0, -0.07, 0, r * 1.02, 0.07, 18, r * 1.12).cyl("*plain", CREAM, 0, 0, 0, r, 0.002, 20).ring("*metal", STEEL, 0, 0.003, 0, r * 1.05, r * 0.13, 0, 0, 0, 20, 5);
    for (let i = 0; i <= marks; i++) { const a = -2.3 + (i / marks) * 4.6, big = i % 2 === 0, l = r * (big ? 0.24 : 0.14); b.box("plain", i / marks >= red ? 0xb8301e : 0x23211e, sin(a) * (r * 0.84 - l / 2), 0.003, -cos(a) * (r * 0.84 - l / 2), r * (big ? 0.07 : 0.045), 0.0015, l, 0, -a); }
  });
}
export function cockpit(soft) {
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
  // A mirror on the left: a pale round glass.
  b.rod("*metal", STEEL, -0.29, 0.01, 0.02, -0.4, 0.13, -0.02, 0.006, 6).cyl("*metal", 0x3a3e3e, -0.42, 0.13, -0.03, 0.058, 0.018, 16, 0.05, P / 2, 0.3).cyl("*plain", 0xbcccca, -0.4175, 0.128, -0.018, 0.051, 0.004, 16, 0.051, P / 2, 0.3);
  // The head with the clocks, the key and the lamp in front of it.
  b.box("*metal", 0x8a9090, 0, -0.045, -0.13, 0.2, 0.028, 0.11).cyl("*metal", DARK, 0, -0.02, -0.075, 0.019, 0.02, 12).box("*metal", 0xd8c070, 0, 0, -0.075, 0.007, 0.03, 0.022, 0, 0.4);
  dial(b, -0.083, 0.052, -0.17, 0.064, 12, 2);
  dial(b, 0.083, 0.052, -0.17, 0.064, 8, 0.78);
  b.lathe("*plain", OLIVE, [[0, 0], [0.05, 0.006], [0.094, 0.05], [0.108, 0.12], [0.1, 0.125], [0, 0.125]], 0, -0.055, -0.23, 18, -P / 2).ring("*metal", 0xdce4e2, 0, -0.055, -0.352, 0.106, 0.01, P / 2, 0, 0, 20, 5);
  // The legs of the fork and the guard over the wheel.
  for (const s of [-1, 1]) b.rod("*metal", STEEL, s * 0.105, -0.06, -0.12, s * 0.105, -0.5, -0.33, 0.021, 9);
  meshes.push(b.mesh());
  const w = new Batch();
  w.at(0, 0);
  tyre(w);
  const wheel = w.mesh(), g = new Batch(), front = new T.Group(), R = 0.36;
  g.at(0, 0);
  for (let i = 0; i < 9; i++) { const a = -0.5 + i * 0.2, c = a + 0.2; g.bar("*plain", OLIVE, 0, cos(a) * R, -sin(a) * R, 0, cos(c) * R, -sin(c) * R, 0.17, 0.014).bar("*plain", CREAM, 0, cos(a) * (R + 0.009), -sin(a) * (R + 0.009), 0, cos(c) * (R + 0.009), -sin(c) * (R + 0.009), 0.03, 0.003); }
  front.add(wheel, g.mesh());
  front.position.set(0, -0.72, -0.5);
  // What moves with the bar, and what belongs to the frame: the tank does not turn when he steers.
  const turning = new T.Group(), body = new Batch();
  turning.add(meshes[0], front);
  body.at(0, 0);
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
  // begin at the lamp and grow wide and pale. And a warm pool on the ground.
  const beam = new T.Group(), fan = new T.BufferGeometry(), LONG = 30, WIDE = 5.4, pts = [], uv = [], idx = [];
  for (let i = 0; i <= 8; i++) { const v = (i / 8) ** 1.6; for (const u of [-1, 1]) { pts.push(u * (0.13 + v * WIDE), 0, -v * LONG); uv.push(u, v); } if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }
  fan.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
  fan.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  fan.setIndex(idx);
  // It is added to the picture as it is, and it stays pale: nobody may be lost in it who comes towards him.
  const light = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { glow: { value: 0.085 }, hue: { value: new T.Color(0xffe0a6) } },
    vertexShader: "varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: "uniform float glow; uniform vec3 hue; varying vec2 vU; void main() { float k = glow * exp(-vU.x * vU.x * 3.4) * pow(1. - vU.y, 1.25) * smoothstep(0., .03, vU.y); gl_FragColor = vec4(hue * k, 1.); }",
  });
  for (const lift of [-0.055, -0.03, -0.008, 0.012]) { const m = new T.Mesh(fan, light); m.rotation.x = lift; m.renderOrder = 3; m.frustumCulled = false; beam.add(m); }
  const pool = new T.Mesh(new T.PlaneGeometry(9, 26).rotateX(-P / 2), new T.MeshBasicMaterial({ map: soft, color: 0xffcf80, transparent: true, opacity: 0.2, depthWrite: false, fog: false, blending: T.AdditiveBlending }));
  pool.renderOrder = 1;
  pool.frustumCulled = false;
  let turn = 0;
  return {
    all, beam, pool,
    // How far the grips are apart, for his hands.
    reach: 0.36,
    // steer: from -1 to 1. wobble: how badly he has lost his balance. pace: from 0 to 1, rev: how fast the engine turns.
    move(steer, wobble, metres, clock, pace, rev) {
      turn += ((-steer * 0.24 + sin(clock * 19) * wobble * 0.3) - turn) * 0.35;
      wheel.rotation.x = -metres / 0.337;
      turning.rotation.y = turn;
      all.rotation.z = -steer * 0.06 + sin(clock * 23) * wobble * 0.1;
      // A heavy engine shakes everything it hangs in, most of all when it turns slowly.
      const shiver = 0.0012 + 0.002 * max(0, 0.6 - rev);
      turning.position.y = sin(clock * (60 + rev * 60)) * shiver;
      speed.rotation.y = 2.3 - 4.6 * min(1, pace * 0.72 + sin(clock * 7) * 0.006);
      revs.rotation.y = 2.3 - 4.6 * min(1, rev * 0.86 + sin(clock * 31) * 0.012);
      light.uniforms.glow.value = 0.085 + sin(clock * 27) * 0.004;
      return turn;
    },
    drop() { fan.dispose(); light.dispose(); pool.geometry.dispose(); pool.material.dispose(); },
  };
}
