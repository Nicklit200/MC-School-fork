// «Гром» in the large picture: the old car on four stands in the middle of the garage, its bonnet open, and where something is
// missing the pale shape of it. With every part he puts in some of the rust goes, as in the yard, see shape() in grom.js. The nodes
// themselves: gromparts.js. The nose looks along +z, y 0 is the ground.
import { box } from "./models.js";
import { car } from "./car.js";
import { shape } from "./grom.js";
import { carburettor, gearbox, pump, radiator, v8, wheel } from "./gromparts.js";
import { v8 as roar } from "./roar.js";
import { GHOST, pale } from "./rigkit.js";
import { rim } from "./rigmoto.js";

const P = Math.PI, D = P / 180, { min, random } = Math, soft = (u) => { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); };
export const LIFT = 0.16;
const FORE = 1.5, REAR = -1.36, WIDE = 0.83, HUB = 0.345;
// What lies inside or below shines through the sheet metal.
let through = null;
// The same in green for what is in it already.
let inside = null;
const within = () => (inside ??= Object.assign(GHOST.clone(), { depthTest: false, depthWrite: false, uniforms: { t: GHOST.uniforms.t, k: { value: 0.5 }, h: { value: 0 } }, fragmentShader: GHOST.fragmentShader.replace(/vec3\(\.24, [^)]*\)/, "vec3(.34, .7, .28)").replace("vec3(.78, .95, 1.)", "vec3(.84, 1., .7)") }));
const xray = (hot) => (through ??= [0, 1].map((h) => Object.assign(pale(h ? 1 : 0.62, h), { depthTest: false, depthWrite: false })))[hot ? 1 : 0];

// Four stands of iron under the sills: a foot of four legs, a pin with teeth, a head that holds the car.
export function stands(b) {
  for (const x of [-0.6, 0.6]) for (const z of [0.98, -0.86]) {
    const y = -LIFT, top = 0.2;
    for (let i = 0; i < 4; i++) { const a = (i / 4) * 2 * P + P / 4; b.rod("paint", 0xb8342a, [x + Math.sin(a) * 0.15, y + 0.012, z + Math.cos(a) * 0.15], [x + Math.sin(a) * 0.035, y + 0.2, z + Math.cos(a) * 0.035], 0.0135, { n: 8 }); }
    b.rod("paint", 0xb8342a, [x, y + 0.14, z], [x, y + 0.25, z], 0.036, { n: 12 }).rod("cast", 0xc6cfd2, [x, y + 0.2, z], [x, top, z], 0.021, { n: 12 }).add("cast", box, 0x8f999d, [x, top + 0.008, z], [0.16, 0.022, 0.075]);
    for (const s of [-1, 1]) b.add("cast", box, 0x8f999d, [x + s * 0.07, top + 0.026, z], [0.018, 0.03, 0.075]);
    b.add("paint", box, 0x8a241c, [x, y + 0.006, z], [0.27, 0.012, 0.27]);
  }
}
// The battery in the corner behind the grille, a box of fuses at the wall, and wires to both lamps and to the back.
function electrics(b, all = true) {
  const wire = (hex, ...pts) => { for (let i = 1; i < pts.length; i++) b.rod("plain", hex, ...pts[i - 1], ...pts[i], 0.011, 6).ball("plain", hex, ...pts[i], 0.0112, 0.0112, 0.0112, 6, 4); };
  b.box("*metal", 0x59646a, -0.56, 0.4, 2, 0.3, 0.018, 0.21).soft("*plain", 0x23272b, -0.56, 0.418, 2, 0.27, 0.2, 0.18, 0.014).box("*plain", 0xd0382c, -0.56, 0.475, 2, 0.276, 0.075, 0.186).box("*plain", 0x3a4046, -0.56, 0.618, 2, 0.28, 0.02, 0.19);
  for (const s of [-1, 1]) b.cyl("*metal", s < 0 ? 0xd8b060 : 0xc4cccf, -0.56 + s * 0.085, 0.636, 1.97, 0.016, 0.03, 10);
  if (!all) return void wire(0xb8302a, [-0.645, 0.665, 1.97], [-0.7, 0.76, 1.98], [-0.62, 0.8, 2.04], [-0.44, 0.76, 2.1], [-0.36, 0.6, 2.12]);
  b.soft("*plain", 0x2a2d30, 0.5, 0.62, 1.05, 0.22, 0.13, 0.06, 0.012); for (let i = 0; i < 6; i++) b.box("*plain", [0xd8a02c, 0x3a78b8, 0xb8342a, 0xd8a02c, 0x3f8a4c, 0xb8342a][i], 0.42 + i * 0.032, 0.65, 1.085, 0.018, 0.06, 0.016);
  wire(0xb8302a, [-0.645, 0.665, 1.97], [-0.66, 0.74, 1.8], [-0.62, 0.76, 1.2], [-0.2, 0.72, 0.98], [0.4, 0.7, 1.04]); wire(0x2c66a4, [-0.475, 0.665, 1.97], [-0.44, 0.7, 2.14], [-0.2, 0.68, 2.3], [0.3, 0.66, 2.32], [0.6, 0.65, 2.3]); wire(0xd8a02c, [0.6, 0.68, 1.08], [0.68, 0.7, 1.5], [0.66, 0.68, 2], [0.6, 0.65, 2.3]); wire(0xb8302a, [0.45, 0.62, 1.02], [0.5, 0.3, 0.6], [0.52, 0.26, -0.8], [0.5, 0.5, -1.9], [0.4, 0.62, -2.35]);
  for (const x of [-0.7, -0.47, 0.47, 0.7]) b.lathe("*metal", 0xd8dede, [[0, 0], [0.04, 0.01], [0.075, 0.05], [0.085, 0.09]], x, 0.65, 2.3, 16, P / 2).lathe("*plain", 0xfff2c4, [[0.08, 0], [0.05, 0.02], [0, 0.028]], x, 0.65, 2.39, 16, P / 2);
}
const see = (yaw, pitch, zoom) => [yaw * D, pitch, zoom], wipe = (m) => { m.removeFromParent(); m.traverse((o) => o.isMesh && o.geometry.dispose()); };
// g: { s }. Made anew for every picture, because the car changes under his hands.
export function grom({ s }) {
  let root = null, soon = null, holder = null, hood = 0, wish = 1, dust = null, lit = false;
  // Without its own wheels, and nothing under the bonnet: he puts in the ones that lie in the tray.
  const draw = () => { const m = car({ ...shape(s), bay: {}, door: 0, kit: {} }), { body } = m.userData; body.rotation.set(0, 0, 0); body.position.y = 0; for (const c of m.children) if (c !== body) c.visible = false; return m; };
  const show = (m) => { if (root) wipe(root); root = m; holder.add(m); lifted(); }, lifted = () => { const h = root.userData.hood; h.j.rotation.x = h.open * soft(hood); };
  // Each wheel turns around its own middle when it runs. They grow one after the other, from the hub outwards and then all around.
  const HUBS = [[-1, REAR], [-1, FORE], [1, FORE], [1, REAR]], near = (p) => HUBS.reduce((n, [x, z], i) => (Math.hypot(p.x - x * WIDE, p.z - z) < Math.hypot(p.x - HUBS[n][0] * WIDE, p.z - HUBS[n][1]) ? i : n), 0);
  const wheels = HUBS.map(([x, z], i) => ({ at: [x * WIDE, HUB, z], spin: true, batch: (b) => wheel(b, { w: i % 3 ? 0.24 : 0.29 }) }));
  return {
    lift: LIFT, mid: [0, 0.5, 0.1], wide: 2.85, high: 2.2, see: [0.92, 0.27], long: 5.2, room: { far: 3.7, round: 2.86, wide: 6.9, plate: true }, stand: stands,
    nodes: [
      { id: "bigwheel", at: [0, HUB, 0.1], see: see(66, 0.12, 1.04), sound: "wheel", bits: wheels, row: (m, size, box) => near(m) * 10 + rim(m.y - HUB, m.z - HUBS[near(m)][1], box), cell: (p) => Math.atan2(p.y - HUB, p.z - HUBS[near(p)][1]), icon: (b) => wheel(b, { w: 0.27 }) },
      { id: "v8", at: [0, 0.74, 1.44], see: see(38, 0.5, 1.6), sound: "block", bits: [{ batch: (b) => b.frame(0, 0.4, 1.44, 0, 0, 0, () => v8(b, { carb: false }), 0.94) }] },
      { id: "carb", at: [0, 0.88, 1.46], see: see(30, 0.62, 2.3), sound: "pedal", bits: [{ batch: (b) => b.frame(0, 0.4, 1.44, 0, 0, 0, () => carburettor(b), 0.94) }] },
      { id: "radiator", at: [0, 0.64, 2.12], see: see(28, 0.4, 1.7), sound: "iron", bits: [{ batch: (b) => b.frame(0, 0.4, 2.12, 0, 0, 0, () => radiator(b), 0.98) }] },
      { id: "gearbox", at: [0, 0.3, 0.42], see: see(84, 0.02, 1.45), sound: "block", hidden: true, bits: [{ batch: (b) => b.frame(0, 0.13, 0.42, 0, 0, 0, () => gearbox(b)) }] },
      { id: "pump", at: [0.76, 0.86, -1.78], see: see(-112, 0.4, 1.9), sound: "pedal", hidden: true, bits: [{ batch: (b) => b.frame(0.68, 0.74, -1.78, 0, 0.4, 0, () => pump(b), 1.25) }] },
      { id: "battery", at: [0, 0.6, 1.8], see: see(44, 0.46, 1.4), sound: "spark", hidden: true, bits: [{ batch: (b) => electrics(b) }], icon: (b) => electrics(b, false) },
    ],
    // The car itself. Its bonnet is still shut and opens as soon as he looks at it.
    base(to) { holder = to; show(draw()); },
    veil: (q, hot) => (q.hidden ? xray(hot) : GHOST), within,
    // He has put something in: its new look is made ready while the part is on its way.
    prepare() { if (soon) wipe(soon); soon = draw(); },
    seated() { if (!soon) return; show(soon); soon = null; for (const at of [[0, 0.75, 1.4], [-0.9, 0.5, 0], [0.9, 0.5, -0.4]]) dust?.(at, 5, 1.9); },
    step(dt, puff) { dust = puff; hood += (wish - hood) * min(1, dt * 3.4); if (root) lifted(); },
    ring: (play) => play("crank"),
    // The bonnet falls shut, the lamps come on, and then it roars.
    cheer({ t, dt, play, puff, shake, sprite, body }) {
      if (t > 0.25) wish = 0;
      if (t > 0.95 && !lit) {
        lit = true;
        play("shut");
        for (const x of [-0.7, -0.47, 0.47, 0.7]) { const q = sprite(0.9, 0.9, { opacity: 0.85 }); q.position.set(x, 0.65, 2.48); q.renderOrder = 8; body.add(q); }
      }
      const on = t - 1.35;
      if (on < 0 || t > 4.7) return;
      if (on < dt) { play("roar8", 0.8); shake(1.2); }
      const up = on < 0.7 ? 0.8 : on > 1.7 && on < 2.3 ? 0.65 : 0.05;
      roar(up, { load: 0.6 });
      shake((0.3 + up) * 0.05 * dt * 60);
      if (random() < dt * (8 + up * 22)) for (const x of [-0.5, 0.5]) puff([x, 0.26, -2.6], 1, 1.3 + up);
    },
    dispose() { for (const m of [root, soon]) if (m) wipe(m); root = soon = null; },
  };
}
