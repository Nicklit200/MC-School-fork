// The front of the bicycle as he sees it: the bar with both grips, the bell, a lamp and the wheel that turns below.
import * as T from "three";
import { Batch } from "./batch.js";

const P = Math.PI, { sin, cos } = Math;
export function handlebar() {
  const all = new T.Group(), b = new Batch(), STEEL = 0xd8dcd8, DARK = 0x4a4642, PAINT = 0xb8482c;
  b.at(0, 0);
  // One bent tube from grip to grip.
  const bend = [[-0.37, -0.012, 0.075], [-0.25, 0, 0.03], [-0.15, 0.012, -0.03], [-0.06, 0.002, -0.05], [0.06, 0.002, -0.05], [0.15, 0.012, -0.03], [0.25, 0, 0.03], [0.37, -0.012, 0.075]];
  for (let i = 1; i < bend.length; i++) b.rod("*metal", STEEL, ...bend[i - 1], ...bend[i], 0.0125, 10);
  for (const [x, y, z] of bend.slice(1, -1)) b.ball("*metal", STEEL, x, y, z, 0.0125, 0.0125, 0.0125, 8, 5);
  for (const s of [-1, 1]) {
    b.rod("plain", DARK, s * 0.375, -0.013, 0.077, s * 0.255, 0, 0.034, 0.019, 10).ring("plain", 0x3a3632, s * 0.377, -0.013, 0.078, 0.017, 0.006, 0, s * 0.35, P / 2, 10, 5);
    // Brake levers and their cables.
    b.box("*metal", STEEL, s * 0.225, -0.012, 0.012, 0.03, 0.024, 0.03).rod("*metal", 0xc8ccc8, s * 0.23, -0.004, -0.006, s * 0.345, -0.026, 0.012, 0.0055, 6);
    b.rod("plain", 0x3a3834, s * 0.215, 0, 0, s * 0.13, 0.055, -0.07, 0.0042, 5).rod("plain", 0x3a3834, s * 0.13, 0.055, -0.07, s * 0.045, 0.02, -0.135, 0.0042, 5).rod("plain", 0x3a3834, s * 0.045, 0.02, -0.135, s * 0.02, -0.1, -0.12, 0.0042, 5);
  }
  // The stem, the head of the frame, the lamp in front of it.
  b.rod("*metal", STEEL, 0, 0.004, -0.05, 0, -0.016, 0.03, 0.016, 10).cyl("*metal", STEEL, 0, -0.024, 0.03, 0.02, 0.03, 12).cyl("*plain", PAINT, 0, -0.21, 0.035, 0.024, 0.19, 12).rod("*plain", PAINT, 0, -0.12, 0.035, 0, -0.22, 0.4, 0.02, 10);
  b.cyl("*metal", STEEL, 0, -0.035, -0.115, 0.036, 0.075, 14, 0.03, P / 2).cyl("*metal", 0xb8bcb8, 0, -0.03, -0.155, 0.04, 0.014, 14, 0.04, P / 2).box("*metal", STEEL, 0, -0.05, -0.05, 0.014, 0.014, 0.1);
  // The bell: a bright dome with a small lever.
  b.box("*metal", 0xb8bcb8, -0.175, 0.006, -0.012, 0.028, 0.014, 0.026).lathe("*metal", 0xfff4d8, [[0.027, 0], [0.026, 0.008], [0.021, 0.018], [0.012, 0.025], [0, 0.028]], -0.175, 0.02, -0.012, 14).rod("*metal", STEEL, -0.175, 0.012, -0.012, -0.138, 0.018, 0.012, 0.0035, 5).ball("plain", DARK, -0.136, 0.018, 0.014, 0.007, 0.005, 0.007, 7, 5);
  // Two round mirrors on thin stalks, one on each side: what is in them is drawn by chaseview.js.
  for (const s of [-1, 1]) b.rod("*metal", STEEL, s * 0.262, 0.004, 0.022, s * 0.29, 0.07, -0.03, 0.0058, 6).rod("*metal", STEEL, s * 0.29, 0.07, -0.03, s * 0.335, 0.11, -0.066, 0.0055, 6).cyl("*metal", 0x3a3e3e, s * 0.352, 0.162, -0.052, 0.074, 0.02, 18, 0.058, P / 2, s * -0.24);
  const bar = b.mesh();
  all.add(bar);
  // The wheel and its mudguard, further down and ahead.
  const w = new Batch(), R = 0.34;
  w.at(0, 0);
  w.ring("plain", 0x4e4a46, 0, 0, 0, R, 0.02, 0, 0, P / 2, 30, 6).ring("*metal", STEEL, 0, 0, 0, R - 0.028, 0.009, 0, 0, P / 2, 30, 5).cyl("*metal", STEEL, 0, -0.03, 0, 0.022, 0.06, 8, 0.022, 0, 0, P / 2);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * 2 * P; w.rod("*metal", 0xc8ccc8, (i % 2 ? 0.02 : -0.02), 0, 0, 0, sin(a) * (R - 0.03), cos(a) * (R - 0.03), 0.0022, 3); }
  const wheel = w.mesh(), g = new Batch();
  g.at(0, 0);
  for (let i = 0; i < 9; i++) { const a = -0.75 + i * 0.22, c = a + 0.22, q = R + 0.035; g.face("*plain", PAINT, [[-0.03, cos(a) * q, -sin(a) * q], [0.03, cos(a) * q, -sin(a) * q], [0.03, cos(c) * q, -sin(c) * q], [-0.03, cos(c) * q, -sin(c) * q]], 0, 2, 1); }
  for (const s of [-1, 1]) g.rod("*plain", PAINT, s * 0.045, 0.42, 0.12, s * 0.045, 0, 0, 0.012, 8);
  const guard = g.mesh(), front = new T.Group();
  front.add(wheel, guard);
  front.position.set(0, -0.66, -0.42);
  all.add(front);
  all.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.renderOrder = 6; } });
  return {
    all, glass: { at: all, x: 0.3495, y: 0.162, z: -0.0395, r: 0.07, turn: 0.24 },
    // steer: from -1 to 1. wobble: how badly he has lost his balance.
    move(steer, wobble, metres, clock) {
      wheel.rotation.x = -metres / R;
      all.rotation.y = -steer * 0.2 + sin(clock * 19) * wobble * 0.22;
      all.rotation.z = -steer * 0.05 + sin(clock * 23) * wobble * 0.08;
    },
  };
}
