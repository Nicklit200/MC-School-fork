// The ride in «Гром» as he sees it from his seat. It is the car out of his own yard, in its own paint and with everything that
// hangs on it: the bonnet with the scoop before him, the wheel in his hands, three dials that tell the truth, wipers that swing
// when there is blood on the glass, the lamps in the fog, fire from the pipes, and steam when it is over. See fog.js.
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { car } from "./car.js";
import { break8 } from "./ramming.js";

const { sin, cos, min, max, abs, exp, random, PI: P } = Math, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
// Seen from the middle of the car: his eye, the wheel, the glass from its lower to its upper edge, and how far the nose is
// before the point that counts in the rules. The glass is a hand higher than in the yard: so he sees the road and not the roof.
export const EYE = [0.36, 1.31, -0.36], WHEEL = [0.36, 0.875, 0.27], FRONT = 1.26;
const GLASS = { y0: 0.945, y1: 1.56, z0: 0.79, z1: 0.2, w0: 0.76, w1: 0.68 }, LEAN = -Math.atan2(GLASS.z0 - GLASS.z1, GLASS.y1 - GLASS.y0), SLOPE = Math.hypot(GLASS.z0 - GLASS.z1, GLASS.y1 - GLASS.y0);
const paper = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };

// Everything of one stuff that never moves by itself becomes one piece: forty small boxes would be forty orders to the phone.
function fuse(g) {
  const kinds = new Map();
  for (const m of g.children) if (m.isMesh && m.visible) kinds.set(m.material, [...(kinds.get(m.material) || []), m]);
  for (const [mat, list] of kinds) {
    if (list.length < 2) continue;
    const parts = list.map((m) => { m.updateMatrix(); const q = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix); for (const k of Object.keys(q.attributes)) if (!["position", "normal", "uv"].includes(k)) q.deleteAttribute(k); return q; }), one = new T.Mesh(mergeGeometries(parts), mat);
    one.frustumCulled = false;
    for (const m of list) { m.removeFromParent(); m.geometry.dispose(); }
    parts.forEach((q) => q.dispose());
    g.add(one);
  }
}

// ---------- pictures ----------
const PUMP = "M4 3h9v8h1.500a2 2 0 0 1 2 2v4.500a1 1 0 0 0 2 0V9l-2.500-2.500 1.200-1.200L20.500 8.600V17.500a2.800 2.800 0 0 1-5.600 0V13H13v8H4ZM6 5v4.500h5V5Z", WRENCH = "M15 3a5.500 5.500 0 0 1 2.300.500L14 6.800l.6 2.600 2.600.6L20.500 6.700A5.500 5.500 0 0 1 13.600 13.600L7 20.200A2.300 2.300 0 0 1 3.800 17L10.400 10.400A5.500 5.500 0 0 1 15 3Z";
// A dial: cream on black, the last part of it red. from the left below over the top to the right below.
function face({ marks, red, texts = [], glyph }) {
  return paper(256, 256, (c, n) => {
    const m = n / 2, g = c.createRadialGradient(m, m, 10, m, m, m);
    g.addColorStop(0, "#1d211f"); g.addColorStop(1, "#0b0d0c");
    c.fillStyle = g; c.beginPath(); c.arc(m, m, m - 2, 0, 7); c.fill();
    c.strokeStyle = "#b9bfbd"; c.lineWidth = 9; c.beginPath(); c.arc(m, m, m - 6, 0, 7); c.stroke();
    for (let i = 0; i <= marks; i++) { const u = i / marks, a = P * 0.75 + u * P * 1.5, big = i % 2 === 0, hot = red > 0 ? u >= red : u <= -red; c.strokeStyle = hot ? "#ff4a2c" : "#f3e7c4"; c.lineWidth = big ? 8 : 4; c.beginPath(); c.moveTo(m + cos(a) * (m - 16), m + sin(a) * (m - 16)); c.lineTo(m + cos(a) * (m - (big ? 38 : 28)), m + sin(a) * (m - (big ? 38 : 28))); c.stroke(); }
    c.fillStyle = "#f3e7c4"; c.font = "600 30px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
    for (const [u, t] of texts) { const a = P * 0.75 + u * P * 1.5; c.fillText(t, m + cos(a) * (m - 58), m + sin(a) * (m - 58)); }
    if (glyph) { c.save(); c.translate(m - 26, m + 36); c.scale(2.2, 2.2); c.fillStyle = "#e9b24a"; c.fill(new Path2D(glyph), "evenodd"); c.restore(); }
  });
}
// Blood on the glass: a splash with drops that ran on.
const splash = () => paper(384, 128, (c) => {
  for (let k = 0; k < 3; k++) {
    const x = 64 + k * 128, y = 64;
    for (let i = 0; i < 34; i++) { const a = random() * 6.28, d = (random() ** 1.7) * 50, r = max(1.4, (1 - d / 56) * (5 + random() * 13)); c.fillStyle = "rgba(" + (92 + random() * 40) + ",8,6," + (0.5 + random() * 0.42) + ")"; c.beginPath(); c.ellipse(x + cos(a) * d, y + sin(a) * d * 0.9, r, r * (0.7 + random() * 0.5), a, 0, 7); c.fill(); }
    for (let i = 0; i < 5; i++) { c.strokeStyle = "rgba(110,10,8,.7)"; c.lineWidth = 2 + random() * 3; c.beginPath(); const a = x - 26 + random() * 52; c.moveTo(a, y); c.lineTo(a + random() * 6, y + 18 + random() * 36); c.stroke(); }
  }
});
const crack = () => paper(256, 256, (c, n) => {
  const m = n / 2, rays = Array.from({ length: 13 }, (_, i) => { let a = (i / 13) * 6.28 + random() * 0.3, x = m, y = m; const l = [[x, y]]; for (let k = 0; k < 5; k++) { a += (random() - 0.5) * 0.4; const d = (7 + k * 9) * (0.6 + random() * 0.8); x += cos(a) * d; y += sin(a) * d; l.push([x, y]); } return l; });
  for (const [w, col] of [[3.4, "rgba(10,14,14,.5)"], [1.5, "rgba(240,246,244,.95)"]]) { c.strokeStyle = col; c.lineWidth = w; for (const l of rays) { c.beginPath(); l.forEach((p, i) => c[i ? "lineTo" : "moveTo"](...p)); c.stroke(); } for (const k of [1, 2, 3]) rays.forEach((l, i) => { if ((i + k) % 3 === 0) return; c.beginPath(); c.moveTo(...l[k]); c.lineTo(...rays[(i + 1) % 13][k]); c.stroke(); }); }
  const g = c.createRadialGradient(m, m, 0, m, m, 22); g.addColorStop(0, "rgba(250,252,252,.95)"); g.addColorStop(1, "rgba(250,252,252,0)"); c.fillStyle = g; c.fillRect(m - 24, m - 24, 48, 48);
});

// soft: a round soft spot, hand(): a gloved hand, both from fog.js. look: how the car looks, see shape() in grom.js.
export function createDash({ soft, hand, look = {}, kit = {}, steady = false }) {
  const root = new T.Group(), body = car({ rust: 0, flat: false, gone: false, crack: false, drop: false, dent: false, door: 0, worn: 0, bay: {}, ...look, ride: true }), junk = [], own = (t) => (junk.push(t), t);
  root.add(body);
  const u = body.userData;
  body.traverse((m) => { if (!m.isMesh) return; m.frustumCulled = false; m.castShadow = m.receiveShadow = false; if (m.name === "glass") m.visible = false; });
  const plain = (hex, more = {}) => own(new T.MeshStandardMaterial({ color: hex, roughness: 0.85, side: T.DoubleSide, ...more })), basic = (map, more = {}) => own(new T.MeshBasicMaterial({ map, fog: false, toneMapped: false, ...more }));
  const add = (to, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.frustumCulled = false; to.add(m); return m; };
  const cloth = plain(0x25211e), hide = plain(0x1d1a18), bright = plain(0xc4cacb, { roughness: 0.35, metalness: 0.5 }), dark = plain(0x141312, { roughness: 0.6 }), cab = new T.Group();
  u.body.add(cab);
  // The frame of the glass: a post left and right, in his paint outside and dark inside, and a bar above.
  const paint = plain(look.hex ?? 0xa83a08, { roughness: 0.45, metalness: 0.15 }), V1 = new T.Vector3(), V2 = new T.Vector3(), beam = (a, b, w, d, mat) => { V1.set(...a); V2.set(...b); const m = add(cab, new T.BoxGeometry(w, V1.distanceTo(V2), d), mat); m.position.copy(V1).lerp(V2, 0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), V2.sub(V1).normalize()); return m; };
  for (const s of [-1, 1]) { const a = [s * GLASS.w0, GLASS.y0 - 0.04, GLASS.z0 + 0.02], b = [s * GLASS.w1, GLASS.y1, GLASS.z1]; beam(a, b, 0.026, 0.05, cloth); beam([a[0] + s * 0.016, a[1], a[2] + 0.02], [b[0] + s * 0.016, b[1], b[2] + 0.02], 0.026, 0.05, paint); }
  add(cab, new T.BoxGeometry(1.42, 0.06, 0.09), cloth, 0, GLASS.y1 + 0.02, GLASS.z1 - 0.01, 0.4);
  add(cab, new T.BoxGeometry(1.42, 0.014, 0.02), bright, 0, GLASS.y1 - 0.012, GLASS.z1 + 0.045, 0.4);
  // The doors from inside: worn leather, a rest for the arm, a handle.
  const hideOf = plain(0x3a2417, { roughness: 0.75 });
  for (const s of [-1, 1]) { add(cab, new T.BoxGeometry(0.04, 0.6, 1.7), hideOf, s * 0.815, 0.6, 0.0); add(cab, new T.BoxGeometry(0.07, 0.05, 0.62), hide, s * 0.78, 0.68, 0.05); add(cab, new T.BoxGeometry(0.02, 0.02, 0.15), bright, s * 0.785, 0.78, 0.34); }
  add(cab, new T.BoxGeometry(1.6, 0.5, 0.04), hide, 0, 0.5, 0.66);
  // Bars before the glass, with a slot that he looks through.
  if (kit.plates) { const iron = plain(0x565c5f, { roughness: 0.55, metalness: 0.4 }); for (const x of [-0.6, -0.36, -0.12]) { const t = (y) => GLASS.z0 + (GLASS.z1 - GLASS.z0) * y; beam([x, GLASS.y0, t(0) + 0.05], [x * 0.94, GLASS.y1, t(1) + 0.05], 0.013, 0.01, iron); } for (const v of [0.62]) beam([-0.72, GLASS.y0 + (GLASS.y1 - GLASS.y0) * v, GLASS.z0 + (GLASS.z1 - GLASS.z0) * v + 0.06], [0.02, GLASS.y0 + (GLASS.y1 - GLASS.y0) * v, GLASS.z0 + (GLASS.z1 - GLASS.z0) * v + 0.06], 0.012, 0.012, iron); }
  // The mirror under the bar, and a tooth of a zombie that swings from it.
  const my = GLASS.y1 - 0.085;
  add(cab, new T.BoxGeometry(0.02, 0.07, 0.02), hide, -0.06, my + 0.05, GLASS.z1 + 0.02);
  add(cab, new T.BoxGeometry(0.26, 0.07, 0.025), hide, -0.06, my, GLASS.z1, -0.1, 0.3);
  add(cab, new T.PlaneGeometry(0.243, 0.056), basic(own(paper(128, 32, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#b8c4bd"); g.addColorStop(0.52, "#93a099"); g.addColorStop(0.55, "#4c5038"); g.addColorStop(1, "#6a5a3a"); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = "#3a3f2c"; for (let i = 0; i < 16; i++) c.fillRect(i * 8 + random() * 5, h * 0.5 - random() * 7, 5 + random() * 5, 9); }))), -0.06 - 0.0045, my, GLASS.z1 - 0.0155, -0.1, P + 0.3);
  const charm = new T.Group();
  charm.position.set(-0.07, my - 0.035, GLASS.z1);
  cab.add(charm);
  add(charm, new T.CylinderGeometry(0.0015, 0.0015, 0.09, 4), hide, 0, -0.045, 0);
  add(charm, new T.ConeGeometry(0.014, 0.05, 6), plain(0xe8dcc0), 0, -0.11, 0, P);
  add(charm, new T.TorusGeometry(0.012, 0.003, 5, 12), plain(0xc8501a), 0, -0.083, 0, P / 2);

  // ---------- the wheel ----------
  const wheel = new T.Group(), tilt = new T.Group();
  tilt.position.set(...WHEEL);
  tilt.rotation.x = 0.46;
  tilt.add(wheel);
  cab.add(tilt);
  add(wheel, new T.TorusGeometry(0.178, 0.0155, 8, 34), hide);
  // Three spokes, none of them upwards: there he looks through at the dials.
  for (const a of [-0.12, P + 0.12, -P / 2]) add(wheel, new T.BoxGeometry(0.15, 0.03, 0.008), bright, cos(a) * 0.088, sin(a) * 0.088, 0.004, 0, 0, a);
  add(wheel, new T.CylinderGeometry(0.044, 0.05, 0.03, 20), dark, 0, 0, -0.004, P / 2);
  const bolt = new T.Shape([[-0.34, 0.06], [0.1, 0.5], [0.02, 0.12], [0.36, 0.1], [-0.12, -0.5], [-0.02, -0.06]].map((p) => new T.Vector2(p[0] * 0.05, p[1] * 0.05)));
  add(wheel, new T.ShapeGeometry(bolt), basic(null, { color: 0xf0b83a, side: T.DoubleSide }), 0, 0, -0.021);
  add(cab, new T.CylinderGeometry(0.024, 0.03, 0.3, 10), dark, WHEEL[0], WHEEL[1] - 0.06, WHEEL[2] + 0.15, P / 2 + 0.42);
  // Two hands that hold it, at nine and three.
  for (const s of [-1, 1]) { const g = hand(null); g.traverse((m) => { if (m.isMesh) m.renderOrder = 0; }); g.scale.set(s * 0.86, 0.86, 0.86); g.position.set(s * 0.172, -0.012, -0.045); g.rotation.set(0.5, P - s * 0.42, s * 0.3, "YXZ"); wheel.add(g); }

  // ---------- the dials ----------
  const panel = new T.Group();
  // It looks up at him.
  panel.position.set(WHEEL[0], 0.905, 0.43);
  panel.rotation.x = 0.46;
  cab.add(panel);
  add(panel, new T.BoxGeometry(0.5, 0.19, 0.06), hide, 0, -0.012, 0.045);
  add(panel, new T.BoxGeometry(0.52, 0.014, 0.07), hide, 0, 0.083, 0.02);
  const needles = {};
  for (const [k, x, r, o] of [["speed", 0, 0.074, { marks: 12, red: 0.84, texts: [[0, "0"], [0.25, "60"], [0.5, "120"], [0.75, "180"], [1, "240"]] }], ["fuel", 0.152, 0.058, { marks: 8, red: -0.13, glyph: PUMP }], ["hp", -0.152, 0.058, { marks: 8, red: -0.26, glyph: WRENCH }]]) {
    add(panel, new T.CircleGeometry(r, 28), basic(own(face(o))), x, -0.012, 0.012, 0, P);
    const arm = new T.Group();
    arm.position.set(x, -0.012, 0.008);
    add(arm, new T.PlaneGeometry(0.006, r * 0.84), basic(null, { color: 0xff5a2a, side: T.DoubleSide }), 0, r * 0.32, 0);
    add(arm, new T.CircleGeometry(r * 0.13, 12), basic(null, { color: 0x2a2c2c }), 0, 0, -0.001, 0, P);
    panel.add(arm);
    needles[k] = arm;
  }
  const alarm = add(panel, new T.CircleGeometry(0.009, 12), basic(null, { color: 0xff2a14 }), -0.085, 0.068, 0.006, 0, P);

  // ---------- the glass ----------
  // A place on it: u from -1 to 1 to the side of the driver, v from its lower edge to the upper one.
  const pane = new T.Group();
  cab.add(pane);
  const spot = (x, v, out = 0) => [x, GLASS.y0 + (GLASS.y1 - GLASS.y0) * v - out * 0.5, GLASS.z0 + (GLASS.z1 - GLASS.z0) * v - out];
  const blood = own(splash()), drops = [], cracks = [];
  for (let i = 0; i < 16; i++) {
    const geo = new T.PlaneGeometry(1, 1), uv = geo.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setX(j, (uv.getX(j) + (i % 3)) / 3);
    const m = add(pane, geo, own(new T.MeshBasicMaterial({ map: blood, transparent: true, depthWrite: false, side: T.DoubleSide, opacity: 0, fog: false })), 0, 0, 0, LEAN);
    m.visible = false;
    m.renderOrder = 5;
    drops.push({ m, t: 0, x: 0, v: 0, on: false });
  }
  const shards = own(crack());
  for (const [x, v, size, at] of [[-0.12, 0.42, 0.42, 55], [0.62, 0.7, 0.34, 34], [0.2, 0.78, 0.5, 16]]) { const m = add(pane, new T.PlaneGeometry(size, size), own(new T.MeshBasicMaterial({ map: shards, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false })), ...spot(x, v, 0.012), LEAN, 0, x * 9); m.visible = false; m.renderOrder = 6; cracks.push({ m, at }); }
  // Two wipers. They lie on the lower edge, their tips to the right, and swing up over the glass and back.
  const ARM = 0.44, REST = 0.1, SWING = 1.95, wipers = [0.52, -0.06].map((x) => { const g = new T.Group(); g.position.set(...spot(x, 0.01, 0.004)); g.rotation.x = LEAN; const arm = new T.Group(); g.add(arm); add(arm, new T.BoxGeometry(ARM, 0.012, 0.008), hide, -ARM / 2, 0, 0); add(arm, new T.BoxGeometry(ARM * 0.8, 0.02, 0.006), dark, -ARM * 0.58, 0.004, -0.004); pane.add(g); return { x, arm }; });
  let wipe = 0, wiped = REST, sound = 0;
  // Something red hits the glass.
  function splat(x, big = 1) {
    const q = drops.find((d) => !d.on) || drops.reduce((a, b) => (a.t > b.t ? a : b)), v = 0.18 + random() * 0.62, size = (0.1 + random() * 0.12) * big;
    Object.assign(q, { on: true, t: 0, gone: 0, x: clamp(x, -0.62, 0.62), v });
    q.m.position.set(...spot(q.x, v, 0.006));
    q.m.scale.set(size * (random() < 0.5 ? -1 : 1), size, 1);
    q.m.rotation.set(LEAN, 0, (random() - 0.5) * 0.7);
    q.m.material.opacity = 0.92;
    q.m.visible = true;
  }
  function glass(dt, play) {
    for (const d of drops) if (d.on) { d.t += dt; if (d.gone) d.gone += dt; const k = d.gone ? 1 - d.gone / 0.12 : min(1, (16 - d.t) / 3); d.m.material.opacity = 0.92 * max(0, k); if (k <= 0) { d.on = false; d.m.visible = false; } }
    // Two splashes before his eyes, and they begin to swing. Three strokes are enough.
    if (wipe <= 0 && drops.filter((d) => d.on && !d.gone && d.x > -0.45 && d.t > 0.12).length > 1) { wipe = 3; sound = 0; }
    if (wipe > 0) { wipe = max(0, wipe - dt / 0.72); if (sound <= 0 && wipe > 0) { sound = 0.36; play("wiper", 1); } sound -= dt; }
    const was = wiped, turn = REST + SWING * sin((wipe % 1) * P);
    wiped = turn;
    for (const { x, arm } of wipers) {
      arm.rotation.z = -turn;
      // Whatever lies under the blade is gone.
      for (const d of drops) if (d.on && !d.gone) { const a = d.v * SLOPE, b = x - d.x, r = Math.hypot(a, b), q = Math.atan2(a, b); if (r < ARM + 0.05 && (q - was) * (q - turn) <= 0) d.gone = 0.001; }
    }
  }

  // ---------- light, fire and steam ----------
  // A few fans of light one above the other, as at the motorcycle, but from two lamps, and wider and brighter with the row on the
  // roof. And a warm pool on the ground.
  const beams = new T.Group(), LONG = kit.rack ? 60 : 38, WIDE = kit.rack ? 12 : 7.5, fan = new T.BufferGeometry(), pts = [], uv = [], idx = [];
  for (let i = 0; i <= 8; i++) { const v = (i / 8) ** 1.6; for (const q of [-1, 1]) { pts.push(q * (0.5 + v * WIDE), 0, -v * LONG); uv.push(q, v); } if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }
  fan.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
  fan.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  fan.setIndex(idx);
  const ray = own(new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { glow: { value: 0.09 }, hue: { value: new T.Color(0xffe2ac) } }, vertexShader: "varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "uniform float glow; uniform vec3 hue; varying vec2 vU; void main() { float s = abs(vU.x) - .34; float k = glow * (exp(-s * s * 9.) + .5 * exp(-vU.x * vU.x * 3.)) * pow(1. - vU.y, 1.2) * smoothstep(0., .03, vU.y); gl_FragColor = vec4(hue * k, 1.); }" }));
  for (const lift of [-0.05, -0.028, -0.008, 0.012]) { const m = add(beams, fan, ray, 0, 0, 0, lift); m.renderOrder = 3; }
  const pool = add(new T.Group(), new T.PlaneGeometry(kit.rack ? 19 : 13, kit.rack ? 46 : 34).rotateX(-P / 2), own(new T.MeshBasicMaterial({ map: soft, color: 0xffcf80, transparent: true, opacity: kit.rack ? 0.3 : 0.22, depthWrite: false, fog: false, blending: T.AdditiveBlending })));
  pool.renderOrder = 1;
  const puffs = (n, hex, more = {}) => Array.from({ length: n }, () => { const m = new T.Sprite(own(new T.SpriteMaterial({ map: soft, color: hex, transparent: true, opacity: 0, depthWrite: false, fog: false, ...more }))); m.visible = false; m.renderOrder = 4; cab.add(m); return { m, t: 1 }; });
  const fire = puffs(kit.turbo ? 18 : 0, 0xff9a3c, { blending: T.AdditiveBlending }), steam = puffs(14, 0xf0f4f2);
  let boil = 0, vapour = 0;

  // ---------- pieces that fly ----------
  const N = 46, bits = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), own(new T.MeshStandardMaterial({ roughness: 0.9 })), N), chips = [], M4 = new T.Matrix4(), Q = new T.Quaternion(), EU = new T.Euler(), V = new T.Vector3(), S = new T.Vector3(), C = new T.Color();
  bits.frustumCulled = false;
  for (let i = 0; i < N; i++) { bits.setMatrixAt(i, M4.makeScale(0, 0, 0)); bits.setColorAt(i, C.setHex(0xffffff)); }
  let last = 0;
  const HUES = { bale: [0xd8b04a, 0xc09a3a, 0xe8c868], crates: [0xc09a6a, 0x9a7a50, 0xd8b48a], pallets: [0xc09a6a, 0x9a7a50], drum: [0xa8543c, 0x7a3a2a], tub: [0x7d8588, 0x5a6266], wreck: [0x8a4a34, 0x5a6266, 0x2a2c2e], stump: [0x9a6d4a, 0x6a4a30], sparks: [0xffd060, 0xffb040, 0xfff2c0] };
  // x, z: where it was, in the world. k: what it was made of.
  function fly(k, x, z, n = 14, speed = 1) { const hue = HUES[k] || HUES.crates; for (let i = 0; i < n; i++) { const c = (chips[last++ % N] = { x: x + (random() - 0.5) * 1.6, y: 0.4 + random() * 0.9, z, vx: (random() - 0.5) * 9, vy: 2 + random() * 5, vz: -(10 + random() * 14) * speed, r: random() * 6, s: k === "sparks" ? 0.035 : 0.06 + random() * 0.16, t: 0 }); c.hex = hue[i % hue.length]; bits.setColorAt((last - 1) % N, C.setHex(c.hex)); } if (bits.instanceColor) bits.instanceColor.needsUpdate = true; }

  // ---------- how it moves ----------
  for (const g of [cab, wheel, panel, charm]) fuse(g);
  // Springs: how far it dives, leans and hops, each with its speed.
  const dive = [0, 0], tip = [0, 0], hop = [0, 0], spring = (q, k, c, dt) => { q[1] += (-k * q[0] - c * q[1]) * dt; q[0] += q[1] * dt; };
  let yaw = 0, roll = 0, turnBy = 0, pace = 0, revs = 0.2, shake = 0, wide = 0, tank = 1, hp = 100, clock = 0, gear = 0, dead = 0;
  const eye = new T.Vector3(), way = new T.Vector3(0, 0, -1);
  return {
    root, beams, pool, bits, body,
    // Somebody or something is hit. side: from where it comes, seen by him, from -1, on the left, to 1.
    bump(side, power = 1) { dive[1] += 0.5 * power; tip[1] += side * 0.45 * power; hop[1] += 0.25 * power; shake = max(shake, 0.35 * power); },
    stop(side) { dive[1] += 3.4; tip[1] += side * 1.6; hop[1] += 0.9; shake = 1; },
    jump() { hop[1] += 2.1; dive[1] -= 0.9; shake = max(shake, 0.4); },
    splat, fly,
    boil() { boil = 0.001; for (const p of steam) p.t = 1; },
    get revs() { return revs; }, get fog() { return vapour; },
    // The fuel in the tank, from 0 to 1, as it is at the far end of the road and at its beginning.
    // cam: his eyes. play: sounds. Returns how wide he opens them.
    move(run, dt, cam, play, share = 0) {
      clock += dt;
      const c = run.car, { x, m } = run, z = -(m - FRONT), out = !!run.wreck, sway = clamp(run.vx / (run.feel.strafe || 8), -1, 1), hot = c.boost > 0, calm = steady ? 0.35 : 1;
      // The gears: it turns faster and faster, and drops back when he shifts up.
      const v = run.pace, g = v < 0.3 ? 0 : v < 0.6 ? 1 : v < 0.95 ? 2 : 3, turns = out ? 0.05 : [0.25 + v * 2.2, 0.2 + (v - 0.3) * 2.2, 0.32 + (v - 0.6) * 1.7, hot ? 1 : 0.62 + (v - 0.95) * 3][g];
      if (g !== gear) { if (g > gear && !out) { play("shift", 0.7); dive[1] += 0.22; } gear = g; }
      revs += (clamp(turns, 0, 1) - revs) * min(1, dt * 8);
      const push = (v - pace) / max(dt, 1e-3);
      pace = v;
      dive[1] += clamp(-push, -3, 6) * dt * 0.12;
      for (let i = 0; i < 2; i++) { spring(dive, 90, 9, dt / 2); spring(tip, 80, 8, dt / 2); spring(hop, 150, 11, dt / 2); }
      yaw += (-sway * 0.1 - yaw) * min(1, dt * 6);
      roll += (-sway * 0.05 - roll) * min(1, dt * 5);
      turnBy += (sway * 0.62 - turnBy) * min(1, dt * 9);
      shake = max(0, shake - dt * 2.4);
      // Stones under the wheels, and eight cylinders that shake what they hang in.
      const rough = (sin(m * 1.9) * 0.0035 + sin(m * 4.7 + 1) * 0.0025) * min(1, v) + sin(clock * (90 + revs * 90)) * 0.0009 * (out ? 0 : 1);
      body.position.set(x, hop[0] * calm + rough, z);
      body.rotation.set(dive[0] * calm + rough * 0.6, P + yaw, (roll + tip[0]) * calm, "YXZ");
      body.updateMatrixWorld(true);
      if (u.hood) u.hood.j.rotation.x = rough * 0.5 + (out ? u.hood.open * 0.1 * ease(dead * 2) : 0);
      for (const r of u.rims) r.rotation.x = -m / 0.345;
      if (out) dead += dt;
      wheel.rotation.z = turnBy;
      charm.rotation.set(-dive[0] * 5 - clamp(push, -4, 4) * 0.04 + sin(clock * 3.1) * 0.05, 0, (sway * 0.5 + tip[0] * 6) * calm + sin(clock * 2.3) * 0.06);
      tank = 1 - share;
      hp += (c.hp - hp) * min(1, dt * 7);
      const dial = (u) => P * 0.75 - clamp(u, 0, 1) * P * 1.5;
      needles.speed.rotation.z = -dial((v * 128 + (out ? 0 : sin(clock * 9) * 1.5)) / 240);
      needles.fuel.rotation.z = -dial(tank + sin(clock * 1.7) * 0.01);
      needles.hp.rotation.z = -dial(hp / 100);
      alarm.visible = c.hp < 30 && sin(clock * 9) > -0.2;
      for (const q of cracks) q.m.visible = c.hp < q.at;
      glass(dt, play);
      // Fire from the pipes that come through the bonnet, and from those along the sills.
      for (const p of fire) { p.t += dt / 0.22; if (p.t >= 1) { if (!hot) { p.m.visible = false; continue; } const s = random() < 0.5 ? -1 : 1, i = Math.floor(random() * 3); Object.assign(p, { t: random() * 0.3, x: s * 0.67, y: 1.19, z: 1.12 + i * 0.16, s, vx: s * (0.7 + random() * 0.6), vy: 0.6 + random() * 0.9, vz: -2.4 - random() * 1.6 }); p.m.visible = true; } const q = p.t * 0.22; p.m.position.set(p.x + p.vx * q, p.y + p.vy * q, p.z + p.vz * q); p.m.scale.setScalar(0.1 + p.t * 0.34); p.m.material.opacity = (1 - p.t) * 0.95; p.m.material.color.setHex(p.t < 0.25 ? 0x9ac4ff : p.t < 0.55 ? 0xffb24a : 0xff5a1c); }
      // It boils over: a little when it has not much left, and all of it at the end.
      const hiss = out ? 1 : c.hp < 25 ? 0.25 : 0;
      if (hiss) for (const p of steam) { p.t += dt / (out ? 0.95 : 1.4); if (p.t < 1) { const q = p.t; p.m.position.set(p.x + p.vx * q, 0.98 + p.vy * q, p.z + p.vz * q); p.m.scale.setScalar(0.22 + q * (out ? 1.5 : 0.7)); p.m.material.opacity = (out ? 0.75 : 0.28) * sin(min(1, q * 1.3) * P); } else if (random() < dt * (out ? 22 : 3)) { Object.assign(p, { t: 0, x: (random() - 0.5) * 1.1, z: 1 + random() * 1.3, vx: (random() - 0.5) * 0.8, vy: 0.5 + random() * 0.7, vz: -1 - random() * 0.9 }); p.m.visible = true; } else p.m.visible = false; }
      else for (const p of steam) p.m.visible = false;
      vapour = out ? ease((dead - break8.OUT * 0.5) / (break8.OUT * 0.42)) : 0;
      // What flies stays behind: the car is faster.
      chips.forEach((q, i) => { if (!q) return; q.t += dt; q.vy -= 12 * dt; q.x += q.vx * dt; q.y = max(0.03, q.y + q.vy * dt); q.z += q.vz * dt * (q.y > 0.05 ? 1 : 0.2); const k = q.t > 1.6 ? 0 : q.s; bits.setMatrixAt(i, M4.compose(V.set(q.x, q.y, q.z), Q.setFromEuler(EU.set(q.r + q.t * 9, q.r, q.t * 7)), S.set(k, k * 0.5, k * 0.8))); });
      bits.instanceMatrix.needsUpdate = true;
      // His eyes: in the car, but his neck takes half of it away. In a turn he looks where it goes.
      u.body.localToWorld(eye.set(...EYE));
      const j = shake * shake * 0.02 * calm;
      cam.position.set(eye.x + sin(clock * 53) * j, eye.y + cos(clock * 47) * j, eye.z);
      cam.rotation.set(-0.085 - dive[0] * 0.6 * calm + sin(clock * 41) * j, yaw * 0.75 - sway * 0.02, -(roll * 0.7 + tip[0] * 0.6) * calm, "YXZ");
      beams.position.set(x, 0.72, z - 2.5);
      beams.rotation.set(-0.02 - dive[0], yaw, 0);
      pool.position.set(x + sin(-yaw) * 16, 0.05, z - 2.5 - (kit.rack ? 24 : 18));
      pool.rotation.y = yaw;
      const flick = out ? max(0, 1 - dead * 1.4) * (0.5 + 0.5 * random()) : 1;
      ray.uniforms.glow.value = (kit.rack ? 0.125 : 0.085) * flick;
      beams.visible = pool.visible = flick > 0.02;
      wide += ((hot ? 13 : clamp((v - 0.6) * 7, 0, 4)) - wide) * min(1, dt * 3);
      return wide;
    },
    clear() { fan.dispose(); bits.dispose(); junk.forEach((t) => t.dispose()); },
  };
}
