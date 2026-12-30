// What the smelter brings into the game, as far as it can be seen: titanium from the vein to the blade, and the furnace
// that is hot enough for it.
import * as T from "three";
import { Kit, M, ball, box, cone, cyl, rand, stones, torus } from "./models.js";

const P = Math.PI, SILVER = 0xa9d3ec, BLUE = 0x68abd8, DEEP = 0x3a7aa8, WHITE = 0xe2f4ff, STEEL = 0x3b464e;
// It shines more than any other metal, and a little by itself.
const metal = () => (M.titan ??= new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.32, emissive: 0x1f5f8a, emissiveIntensity: 0.6 }));
// A flat shape given as [across, up], as thick as wanted, standing with its edge towards +z.
const plate = (draw, thick, bevel = 0.012) => { const s = new T.Shape(); draw(s); return new T.ExtrudeGeometry(s, { depth: thick, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 9 }).translate(0, 0, -thick / 2).rotateY(-P / 2); };

// ---------- the vein ----------
// Crystals of silver and blue break out of a dark boulder. Each is a stump of six sides with a point.
function crystal(k, at, l, r, lean, turn, hex) {
  const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(lean, turn, 0, "YXZ")), up = (v) => new T.Vector3(0, v, 0).applyMatrix4(m).add(new T.Vector3(...at)).toArray();
  k.add("titan", new T.CylinderGeometry(0.5, 0.42, 1, 6), hex, up(l * 0.36), [r, l * 0.72, r], [lean, turn, 0]).add("titan", new T.ConeGeometry(0.5, 1, 6), hex === SILVER ? WHITE : SILVER, up(l * 0.86), [r, l * 0.28, r], [lean, turn, 0]);
  return up(l);
}
const TIPS = [];
export function vein() {
  metal();
  const k = new Kit(), first = !TIPS.length;
  const rock = (hex, at, size, turn) => k.add("rock", stones[Math.floor(rand() * 4)], hex, at, size, [0, turn, 0]);
  rock(0x6b6a76, [0, 0.4, 0], [1.4, 1.15, 1.25], 0.4); rock(0x5b5a66, [0.58, 0.24, 0.22], [0.8, 0.68, 0.78], 1.7); rock(0x747380, [-0.52, 0.2, 0.34], [0.76, 0.6, 0.7], 3); rock(0x62616d, [-0.1, 0.24, -0.5], [0.8, 0.6, 0.6], 2);
  // One big bunch on top, two small ones lower down in front.
  for (const [x, y, z, l, r, lean, turn, hex] of [
    [0, 0.72, 0, 1, 0.27, 0.1, 0.6, SILVER], [0.14, 0.7, 0.08, 0.74, 0.22, 0.42, 1.1, BLUE], [-0.15, 0.7, 0.06, 0.8, 0.21, 0.36, -1.1, SILVER], [0.02, 0.68, 0.2, 0.58, 0.2, 0.6, 0.15, BLUE], [-0.04, 0.7, -0.16, 0.7, 0.2, 0.4, 3, DEEP], [0.22, 0.64, -0.08, 0.5, 0.17, 0.75, 2, SILVER], [-0.24, 0.62, -0.06, 0.46, 0.16, 0.85, -2, BLUE],
    [0.56, 0.38, 0.34, 0.58, 0.2, 0.5, 0.9, SILVER], [0.68, 0.34, 0.3, 0.42, 0.16, 0.85, 1.4, BLUE], [0.5, 0.34, 0.46, 0.38, 0.15, 0.9, 0.3, DEEP],
    [-0.5, 0.34, 0.42, 0.52, 0.19, 0.5, -0.6, BLUE], [-0.62, 0.3, 0.36, 0.38, 0.15, 0.9, -1.2, SILVER], [-0.42, 0.28, 0.54, 0.34, 0.14, 0.95, 0, SILVER],
  ]) { const tip = crystal(k, [x, y, z], l, r, lean, turn, hex); if (first) TIPS.push(tip); }
  return k.mesh();
}
// Now and then a point of a crystal flashes, so that the vein is noticed from afar. A few stars are enough for all three.
export function createGlints(scene, many = 6) {
  const c = document.createElement("canvas"), x = c.getContext("2d");
  c.width = c.height = 64;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 13);
  g.addColorStop(0, "#ffffff"); g.addColorStop(0.3, "#e8f7ffa0"); g.addColorStop(1, "#bfe6ff00");
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  // Four rays.
  x.fillStyle = "#f2fbff";
  for (const [w, h] of [[31, 3], [3, 31]]) { x.beginPath(); x.moveTo(32 - w, 32); x.quadraticCurveTo(32, 32, 32, 32 - h); x.quadraticCurveTo(32, 32, 32 + w, 32); x.quadraticCurveTo(32, 32, 32, 32 + h); x.quadraticCurveTo(32, 32, 32 - w, 32); x.fill(); }
  const map = new T.CanvasTexture(c), stars = Array.from({ length: many }, () => { const m = new T.Sprite(new T.SpriteMaterial({ map, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false })); m.visible = false; scene.add(m); return m; });
  // In every frame. far: how far away the hero is.
  return (objects, clock, far) => {
    let n = 0;
    for (const o of objects) {
      if (o.t !== "titan" || n >= many || far(o) > 17) continue;
      for (let i = 0; i < 2 && n < many; i++) {
        const m = stars[n++], t = clock * 0.55 + i * 0.5 + Math.abs(o.x) * 0.37, u = t % 1, tip = TIPS[(Math.floor(t) * 3 + i * 5) % TIPS.length], cos = Math.cos(o.rot), sin = Math.sin(o.rot), big = u < 0.45 ? Math.sin((u / 0.45) * P) : 0;
        m.visible = big > 0.02;
        m.position.set(o.x + tip[0] * cos + tip[2] * sin, tip[1] * o.g.scale.y, o.z - tip[0] * sin + tip[2] * cos);
        m.scale.setScalar(0.35 + big * 0.95);
        m.material.rotation = u * 0.9;
        m.material.opacity = big;
      }
    }
    for (; n < many; n++) stars[n].visible = false;
  };
}

// ---------- in the hand and on the shelf ----------
const WRAP = 0x33261f;
const THINGS = {
  // A lump of dark rock with the metal breaking out.
  titan(k) {
    k.add("rock", stones[0], 0x6b6a76, [0, 0.12, 0], [0.62, 0.44, 0.52], [0.2, 0.4, 0]).add("rock", stones[2], 0x5b5a66, [0.2, 0.06, 0.14], [0.34, 0.28, 0.3]);
    for (const [x, y, z, l, r, lean, turn, hex] of [[0, 0.2, 0, 0.42, 0.15, 0.1, 0, SILVER], [0.1, 0.18, 0.06, 0.32, 0.12, 0.65, 1.3, BLUE], [-0.1, 0.18, 0.06, 0.34, 0.13, 0.6, -0.9, SILVER], [0.02, 0.16, 0.14, 0.24, 0.1, 0.9, 0.2, BLUE], [-0.16, 0.14, -0.04, 0.24, 0.1, 0.95, -1.8, DEEP]]) crystal(k, [x, y, z], l, r, lean, turn, hex);
  },
  titanbar(k) {
    const bar = new T.CylinderGeometry(0.5, 0.71, 1, 4).rotateY(P / 4).toNonIndexed();
    for (const [x, y] of [[-0.17, 0.08], [0.17, 0.08], [0, 0.23]]) k.add("titan", bar, y > 0.2 ? SILVER : 0x8cc3e2, [x, y, 0], [0.2, 0.15, 0.62]).add("titan", box, WHITE, [x, y + 0.077, 0], [0.1, 0.006, 0.42]).add("titan", box, BLUE, [x, y + 0.081, 0], [0.05, 0.006, 0.1]);
  },
  // Two long points in one curve, a dark collar, and leather where he holds it.
  titanpick(k) {
    const n = 8, line = (thick) => Array.from({ length: n * 2 + 1 }, (_, i) => { const x = (i - n) / n; return [x * 0.48, 0.07 - 0.26 * x * x + thick * (0.055 * (1 - Math.abs(x) ** 1.6) + 0.004)]; });
    const curve = (wide, thick) => plate((s) => s.setFromPoints([...line(wide), ...line(-wide).reverse()].map((p) => new T.Vector2(...p))), thick), head = curve(1, 0.05), ridge = curve(0.3, 0.075);
    k.add("wood", cyl, 0xc9b088, [0, 0.33, 0], [0.066, 0.92, 0.066]).add("plain", cyl, WRAP, [0, 0.03, 0], [0.08, 0.26, 0.08]);
    for (const y of [-0.08, 0.15]) k.add("titan", cyl, BLUE, [0, y, 0], [0.088, 0.03, 0.088]);
    k.add("titan", head, SILVER, [0, 0.7, 0]).add("titan", ridge, WHITE, [0, 0.7, 0], [1, 1, 0.97]);
    k.add("shiny", box, STEEL, [0, 0.76, 0], [0.11, 0.17, 0.14]).add("titan", ball, BLUE, [0.058, 0.77, 0], [0.03, 0.06, 0.06]).add("titan", ball, BLUE, [-0.058, 0.77, 0], [0.03, 0.06, 0.06]);
  },
  // Long and slim, with a bright edge and a dark groove.
  blade(k) {
    const body = plate((s) => { s.moveTo(-0.05, 0.12); s.lineTo(-0.042, 0.86); s.quadraticCurveTo(-0.01, 1.02, 0.075, 1.1); s.quadraticCurveTo(0.09, 0.9, 0.07, 0.62); s.lineTo(0.055, 0.12); s.lineTo(-0.05, 0.12); }, 0.016, 0.01), edge = plate((s) => { s.moveTo(0.05, 0.14); s.lineTo(0.066, 0.62); s.quadraticCurveTo(0.088, 0.9, 0.075, 1.1); s.quadraticCurveTo(0.05, 0.9, 0.042, 0.62); s.lineTo(0.03, 0.14); s.lineTo(0.05, 0.14); }, 0.03, 0.004);
    k.add("titan", body, 0x93c8e6, [0, 0, 0]).add("titan", edge, WHITE, [0, 0, 0]).add("titan", box, DEEP, [0, 0.47, -0.012], [0.04, 0.58, 0.02]);
    k.add("shiny", box, STEEL, [0, 0.1, 0.005], [0.06, 0.045, 0.24]).add("titan", ball, BLUE, [0, 0.1, 0.13], [0.06, 0.06, 0.06]).add("titan", ball, BLUE, [0, 0.1, -0.12], [0.06, 0.06, 0.06]);
    k.add("plain", cyl, WRAP, [0, -0.03, 0], [0.058, 0.22, 0.07]);
    for (let i = 0; i < 4; i++) k.add("plain", torus, 0x57402f, [0, -0.1 + i * 0.05, 0], [0.056, 0.068, 0.1], [P / 2 - 0.2, 0, 0]);
    k.add("titan", ball, BLUE, [0, -0.16, 0], [0.075, 0.065, 0.085]);
  },
};
export const isTitan = (k) => k in THINGS;
export function thing(k) { metal(); const g = new Kit(); THINGS[k](g); return g; }
// How they lie in their picture: flat to the eye and askew, like the other weapons.
const LIE = { titanpick: [0.18, 1.35, -0.55], blade: [0.12, 1.45, -0.8] };
export function lie(k, holder, m) {
  if (!LIE[k]) return;
  const [tip, turn, tilt] = LIE[k];
  m.rotation.set(0, turn, 0);
  holder.rotation.set(tip, 0, tilt);
}

// ---------- the furnace of the second level ----------
export function forge() {
  M.ember ??= new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const g = new Kit(), rock = (hex, at, size, turn) => g.add("rock", stones[Math.floor(rand() * 4)], hex, at, size, [0, turn, 0]), iron = 0x4a555c, copper = 0xb8683c;
  // A thick round body with two iron bands. In front its mouth, in which it never gets dark.
  for (let y = 0; y < 5; y++) for (let i = 0; i < 9; i++) { const a = (i * P * 2) / 9 + y * 0.35, r = 0.69 - y * 0.07; if ((y === 1 || y === 2) && Math.sin(a) > 0.84) continue; rock([0xc4babb, 0xaaa1a5, 0xd6cbca, 0x9b9296][(i + y * 3) % 4], [Math.cos(a) * r, 0.18 + y * 0.275, Math.sin(a) * r], [0.54, y > 3 ? 0.26 : 0.4, 0.44], -a + P / 2); }
  g.add("plain", cyl, 0x1a1412, [0, 0.8, 0], [1.05, 1.3, 1.05]);
  for (const [y, r] of [[0.3, 1.5], [1.18, 1.26]]) g.add("shiny", new T.TorusGeometry(0.5, 0.022, 5, 26), iron, [0, y, 0], [r, r, 1.6], [P / 2, 0, 0]);
  for (const x of [-0.33, 0.33]) g.add("shiny", box, iron, [x, 0.58, 0.68], [0.1, 0.72, 0.18]);
  g.add("shiny", box, iron, [0, 0.95, 0.68], [0.78, 0.12, 0.2]).add("shiny", box, iron, [0, 0.24, 0.74], [0.82, 0.09, 0.28]);
  g.add("ember", box, 0xa52a08, [0, 0.58, 0.53], [0.6, 0.66, 0.05]).add("ember", ball, 0xf0560c, [0, 0.46, 0.55], [0.56, 0.5, 0.16]).add("ember", ball, 0xff9a1e, [0, 0.4, 0.6], [0.44, 0.32, 0.14]).add("ember", ball, 0xffe08a, [0, 0.36, 0.64], [0.28, 0.17, 0.1]);
  for (let i = 0; i < 7; i++) g.add(i % 3 ? "plain" : "ember", stones[i % 4], i % 3 ? 0x1b1715 : 0xff7a14, [-0.24 + i * 0.08, 0.31 + (i % 2) * 0.03, 0.72], [0.12, 0.1, 0.11], [i, i, 0]);
  // The hood that takes the smoke, and its pipe with a cap.
  g.add("metal", new T.CylinderGeometry(0.3, 0.72, 1, 4, 1).rotateY(P / 4), 0x9fb0b6, [0, 1.68, -0.02], [1.14, 0.52, 1.14]).add("shiny", box, copper, [0, 1.42, -0.02], [1.2, 0.07, 1.2]);
  g.add("metal", cyl, 0x8b9ba2, [0, 2.32, -0.02], [0.4, 0.86, 0.4]).add("shiny", torus, copper, [0, 2.02, -0.02], [0.41, 0.41, 0.4], [P / 2, 0, 0]).add("shiny", torus, copper, [0, 2.62, -0.02], [0.41, 0.41, 0.4], [P / 2, 0, 0]);
  for (let i = 0; i < 3; i++) g.add("shiny", cyl, iron, [Math.cos(i * 2.1) * 0.15, 2.82, -0.02 + Math.sin(i * 2.1) * 0.15], [0.03, 0.18, 0.03]);
  g.add("shiny", cone, iron, [0, 2.96, -0.02], [0.62, 0.17, 0.62]);
  // A stand for the bellows on one side, a crucible with its tongs on the other.
  for (const z of [-0.22, 0.2]) g.add("wood", box, 0xb59d74, [0.82, 0.34, z], [0.1, 0.68, 0.1]);
  g.add("wood", box, 0xcbb488, [0.82, 0.69, -0.02], [0.44, 0.06, 0.62]).add("shiny", cone, copper, [0.52, 0.76, 0.02], [0.16, 0.34, 0.16], [0, 0, P / 2]);
  g.add("shiny", new T.CylinderGeometry(0.5, 0.36, 1, 10), 0x59646b, [-0.78, 0.15, 0.4], [0.32, 0.3, 0.32]).add("ember", cyl, 0xffa428, [-0.78, 0.302, 0.4], [0.24, 0.01, 0.24]);
  g.add("shiny", box, 0x7d8a90, [-0.66, 0.4, 0.36], [0.025, 0.72, 0.025], [0.12, 0, -0.42]).add("shiny", box, 0x7d8a90, [-0.62, 0.4, 0.3], [0.025, 0.72, 0.025], [-0.02, 0, -0.52]);
  const root = g.mesh(), air = new T.Group(), k = new Kit();
  // The bellows: two boards and folded leather between them. They are pressed while something melts.
  for (let i = 0; i < 4; i++) k.add("plain", box, i % 2 ? 0x5a3324 : 0x7a4632, [0, 0.05 + i * 0.075, 0], [0.4 - (i % 2) * 0.05, 0.075, 0.56 - (i % 2) * 0.05]);
  k.add("wood", box, 0xd8bf90, [0, 0.36, 0], [0.44, 0.05, 0.6]).add("shiny", box, iron, [0.12, 0.42, 0], [0.34, 0.035, 0.05]).add("shiny", ball, copper, [0, 0.39, 0], [0.09, 0.07, 0.09]);
  k.mesh(air);
  air.position.set(0.82, 0.72, -0.02);
  root.add(air);
  root.userData.air = air;
  return root;
}
// While something melts in it the bellows work and the flame is high and white, in between it only glows.
export function blow(o, hot, clock) {
  const { air } = o.g.userData;
  if (!air) return;
  air.scale.y = hot ? 0.72 + Math.sin(clock * 6) * 0.28 : 0.86 + Math.sin(clock * 0.9) * 0.05;
  o.flame.visible = true;
  o.flame.material.color.setHex(0xff8a30);
  o.flame.position.set(0, 0.52, 0.76);
  o.flame.material.opacity = hot ? 0.95 : 0.4;
  o.flame.scale.setScalar(hot ? 1.45 + Math.sin(clock * 13) * 0.16 : 0.85 + Math.sin(clock * 3.1) * 0.06);
}
