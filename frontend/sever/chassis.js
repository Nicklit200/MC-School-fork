// A car that is a thing of its own: the same picture as in the big drawing of a place, taken apart, so that its door and its
// lid swing, its wheels turn and its roof becomes thin for whoever sits inside. «Гром» has a drawing of its own, see car.js;
// both give the rules in cars.js the same handles (userData): body, door, lids, roof, rims, seat, lamps, nose.
import * as T from "three";
import { Batch, MAT } from "./batch.js";
import { apart } from "./dice.js";
import { unpack } from "./models.js";
import { kit } from "./props.js";
import { YARD, car } from "./outdoor.js";

const P = Math.PI;
// Half as wide and half as long, where the driver's door is (along the car), how fast he pushes it, and how far its wheels
// are before and behind the middle.
export const MEASURES = {
  grom: { hw: 0.98, hd: 2.5, door: 0.06, pace: 0.9, axle: 1.42 },
  sedan: { hw: 0.9, hd: 2.15, door: 0.24, pace: 0.9, axle: 1.32 },
  hatch: { hw: 0.9, hd: 2.15, door: 0.24, pace: 0.9, axle: 1.32 },
  pickup: { hw: 0.9, hd: 2.15, door: 0.24, pace: 0.75, axle: 1.32 },
  van: { hw: 0.9, hd: 2.15, door: 1.1, pace: 0.5, axle: 1.55 },
  tractor: { hw: 0.9, hd: 1.6, door: -0.5, pace: 0.35, axle: 0.9 },
};
const joint = (parent, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };

// o: what the place says about it. seed: where the dice were when it was drawn. yard: drawn with the materials of the yard,
// for places that do without the pictures of the big ones.
export function chassis(name, o = {}, { seed = 1, yard = false } = {}) {
  const kind = name === "tractor" ? "tractor" : o.kind || "sedan", van = kind === "van", { hw, hd } = MEASURES[kind], root = new T.Group(), body = joint(root);
  const sheet = (draw) => { const b = new Batch(); b.name = "car"; b.at(0, 0); draw?.(b); return b; };
  const mesh = (b) => {
    if (!yard) return b.mesh();
    const g = unpack(b, [Infinity], 1);
    for (const q of b.squares.values()) if (q.glass) { const m = new T.Mesh(q.glass.geometry(), MAT.glass); m.renderOrder = 3; g.add(m); }
    return g;
  };
  const roof = sheet(), ground = sheet(), live = { roof, ground, hex: 0 }, lower = sheet();
  apart(seed, () => (kind === "tractor" ? YARD.tractor[3] : car)(lower, { ...o, live }));
  body.add(mesh(lower));
  const top = mesh(roof), hex = live.hex, skin = o.burnt || o.old ? "metal" : "*plain", w = van ? 0.95 : 0.86, L = van ? 2.55 : 2.12, dark = 0x0c0d0e;
  body.add(top);
  const soot = ground.squares.size ? mesh(ground) : null;
  if (!yard) root.add(mesh(sheet((b) => b.shade(hw * 2, hd * 2, 0.5))));
  const u = { kind, body, roof: top.children.slice(), rims: [], lids: [], door: null, soot, lamps: [-1, 1].map((s) => [s * w * 0.68, van ? 0.73 : 0.62, L]), nose: L, seat: van ? [0.42, 0.86, 1.02] : [0.36, 0.5, 0.06] };
  if (kind === "tractor") { Object.assign(u, { seat: [0, 1.1, -0.84], lamps: [[-0.24, 1.1, 1.62], [0.24, 1.1, 1.62]], nose: 1.65 }); root.userData = u; return root; }

  // Without air it lies lower, and one or the other hangs to a side.
  body.position.y = o.flat ? -0.12 : 0;
  body.rotation.set(o.tilt || 0, 0, o.roll || 0, "YXZ");
  const ax = van ? 1.55 : 1.32;
  for (const x of [-1, 1]) for (const z of [-ax, ax]) {
    if (o.bare === true || o.bare === x * z) { root.add(mesh(sheet((b) => b.box("brick", 0xd8c4b8, x * 0.62, 0, z, 0.24, 0.24, 0.2)))); continue; }
    const g = mesh(sheet((b) => { kit.wheel(b, 0, 0, 0, 0.33, 0.24, o.burnt ? 0x3a2f2a : 0xaab0b2); for (let i = 0; i < 5; i++) { const a = (i / 5) * P * 2; b.box("plain", 0x33383a, x * 0.098, Math.cos(a) * 0.115 - 0.03, Math.sin(a) * 0.115, 0.012, 0.06, 0.06); } }));
    g.position.set(x * (w - 0.1), 0.33 + (o.flat ? -0.06 : 0), z);
    g.rotation.x = x * z;
    root.add(g);
    u.rims.push(g);
  }
  // His door, and the dark one sees behind it.
  if (!o.burnt) {
    const at = van ? [0.955, 0.36, 1.6] : [w, 0.3, 0.74], gap = mesh(sheet((b) => (van ? b.box("plain", dark, 0.952, 0.38, 1.12, 0.012, 1.38, 0.94) : b.box("plain", dark, w + 0.002, 0.32, 0.23, 0.012, 0.58, 0.98)))), j = joint(body, ...at);
    j.add(mesh(sheet((b) => (van ? b.box(skin, hex, 0.02, 0, -0.49, 0.05, 1.4, 0.96).box("*plain", 0x1b282e, 0.05, 0.78, -0.44, 0.012, 0.48, 0.66) : b.box(skin, hex, 0.02, 0, -0.52, 0.06, 0.56, 1.02).box("*plain", 0x1b282e, 0, 0.56, -0.5, 0.03, 0.4, 0.9)).box("*metal", 0xc0c6c8, 0.06, van ? 0.62 : 0.42, -0.9, 0.02, 0.03, 0.14))));
    body.add(gap);
    u.door = { j, gap, open: van ? -1.15 : -1.05, rest: o.open ? -0.95 : 0 };
  }
  // What it is opened by: a lid behind, two doors, a door that goes up, or the bonnet of one that burnt out.
  const lid = (at, axis, shut, open, panel, inside) => { const j = joint(body, ...at), gap = inside ? mesh(sheet(inside)) : null; j.add(mesh(sheet(panel))); if (gap) body.add(gap); u.lids.push({ j, gap, axis, shut, open }); };
  if (o.burnt) lid([0, 0.92, 0.95], "x", 0, -0.95, (b) => b.box("metal", 0x4a3a32, 0, 0, 0.5, 1.45, 0.04, 1), (b) => b.box("plain", 0x0a0908, 0, 0.84, 1.45, 1.3, 0.02, 0.8));
  else if (van) for (const s of [-1, 1]) lid([s * 0.9, 0.42, -L - 0.03], "y", 0, s * -1.9, (b) => b.box(skin, hex, -s * 0.445, 0, 0, 0.88, 1.5, 0.05).box("*plain", 0x1b282e, -s * 0.42, 0.82, -0.03, 0.56, 0.44, 0.012), s > 0 ? (b) => { b.box("plain", dark, 0, 0.45, -L - 0.012, 1.7, 1.4, 0.012); for (const y of [0.42, 0.92]) b.box("*metal", 0x4a5054, 0, y, -L - 0.2, 1.7, 0.035, 0.4); } : null);
  else if (kind === "hatch") lid([0, 1.4, -1.6], "x", -0.98, 0.35, (b) => b.box(skin, hex, 0, 0, -0.45, 1.36, 0.045, 0.9).box("*plain", 0x1b282e, 0, 0.046, -0.4, 1.1, 0.006, 0.5), (b) => b.box("plain", dark, 0, 0.45, -L - 0.012, 1.3, 0.5, 0.012).box("*metal", 0x4a5054, 0, 0.42, -L - 0.2, 1.3, 0.035, 0.4));
  else if (kind === "sedan") lid([0, 0.955, -1.27], "x", 0, 1.15, (b) => b.box(skin, hex, 0, 0, -0.4, 1.5, 0.045, 0.8), (b) => b.box("plain", dark, 0, 0.945, -1.66, 1.4, 0.012, 0.74));
  root.userData = u;
  return root;
}
