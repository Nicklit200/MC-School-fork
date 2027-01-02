// What the people carry when they go out for what their room works with, and when they come home with it: the axe over the shoulder, logs on
// it, a box with ore in both hands, a tyre with the arm through it. All of it hangs on the trunk, and the hands lie on it, see clasp() in
// people3d.js. Who goes and what he finds: forage.js, how he walks: life.js.
import * as T from "three";
import { tool } from "./heldtools.js";
import { Kit, box, cyl, stones, torus } from "./models.js";
import { clasp } from "./people3d.js";

const P = Math.PI, E = P / 2;
// What he takes along.
const TAKES = { carpenter: "shoulder_axe", smelter: "shoulder_pick", gunsmith: "shoulder_crowbar", mechanic: "shoulder_wrench", farmer: "basket_none" };
export const toolOf = (k) => TAKES[k] || "";

// ---------- what he comes home with ----------
// Bark and the end of a log, and the colours of what lies in a box: [this one, the next one].
const LOGS = { log: [0xc8906a, 0xf2c98c], birchlog: [0xe9e4d8, 0xe9cf9c], oaklog: [0x94765e, 0xd0a066], maplelog: [0xb89a84, 0xf0cf9c] };
const LUMPS = { iron: [0xb0603a, 0x8a5a44], copper: [0x35a486, 0x8a5c44], coal: [0x33353c, 0x24262b], titan: [0x7ec0ec, 0x50545e], lead: [0x8e9aac, 0x6f7a8c], sulfur: [0xf2d82e, 0xd8bc34] };
const SMALL = { nails: [0x8b979e, 0x6c777e], bolts: [0xb4b0a4, 0xc8a04a], tape: [0x2c3034, 0xc8402c], plastic: [0xd8dce0, 0x4a90c0], spring: [0xaab6bc, 0x7f8d93], tube: [0x59666e, 0x7f8d93], wire: [0xc8402c, 0x3f78b0], spoke: [0xc3ccd0, 0xa8b2b8], fuel: [0xb8342a, 0x8c2620] };
const BASKET = ["berry", "apple", "hide", "fiber", "meat", "seeds", "honey"];
// What of a load is to be seen: the three logs of his bundle, or what there is most of. load: [[thing, how many], ...].
export function keyOf(load) {
  const list = [...load].sort((a, b) => b[1] - a[1]), [[first]] = list, all = list.reduce((n, [, m]) => n + m, 0);
  if (LOGS[first]) return "logs_" + [0, 1, 2].map((i) => { let n = ((i + 0.5) / 3) * all; return (list.find(([, m]) => (n -= m) < 0) || list[0])[0]; }).join("_");
  if (load.some(([k]) => k === "rubber")) return "tyre";
  const food = list.find(([k]) => BASKET.includes(k));
  return food ? "basket_" + food[0] : "box_" + (list.find(([k]) => LUMPS[k] || SMALL[k]) || ["bolts"])[0];
}
function bundle(kinds) {
  const g = new Kit();
  [[0.215, 0.585, 0], [0.35, 0.59, -0.05], [0.285, 0.702, 0.04]].forEach(([x, y, z], i) => {
    const birch = kinds[i] === "birchlog", [bark, cut] = LOGS[kinds[i]] || LOGS.log, long = 1.3 - i * 0.07, lean = E - 0.1, along = (e) => [x, y - Math.cos(lean) * e, z + Math.sin(lean) * e];
    g.add(birch ? "plain" : "bark", cyl, bark, [x, y, z], [0.126, long, 0.126], [lean, 0, 0]);
    for (const e of [-1, 1]) g.add("wood", cyl, cut, along((e * long) / 2), [0.108, 0.012, 0.108], [lean, 0, 0]);
    // A birch has its dark marks.
    if (birch) for (let j = 0; j < 6; j++) { const [u, v, w] = along(-0.5 + j * 0.2), a = j * 1.9; g.add("plain", box, 0x33302c, [u + Math.sin(a) * 0.052, v + Math.abs(Math.cos(a)) * 0.05, w], [0.045, 0.03, 0.022], [0, 0, -Math.sin(a) * 0.9]); }
  });
  return g;
}
// A box of boards with what he has found. Lumps lie in it, or many small things of metal.
function crate(k) {
  const g = new Kit(), y = 0.02, z = 0.36, w = 0.5, h = 0.2, d = 0.34, t = 0.028, lumps = LUMPS[k], [a, b] = lumps || SMALL[k] || SMALL.bolts;
  for (const e of [-1, 1]) { g.add("wood", box, 0xc89a62, [0, y + h / 2, z + (e * d) / 2], [w, h, t]).add("wood", box, 0xb5874f, [(e * w) / 2, y + h / 2, z], [t, h, d]); for (const u of [-1, 1]) g.add("wood", box, 0x9a7042, [(u * (w - 0.05)) / 2, y + h / 2, z + e * (d / 2 + 0.012)], [0.05, h + 0.01, 0.02]); }
  g.add("wood", box, 0x6a4a2c, [0, y + h * 0.42, z], [w - t, h * 0.7, d - t]);
  for (let i = 0; i < 11; i++) {
    const r = i < 3 ? 0.05 : 0.15, n = i * 2.4, x = Math.cos(n) * r * 1.25, v = z + Math.sin(n) * r * 0.78, up = y + h * (i < 3 ? 0.98 : 0.84), hex = i % 3 ? a : b;
    if (lumps) g.add("rock", stones[i % 4], hex, [x, up, v], [0.16, 0.13, 0.15], [0, n, 0]);
    else if (k === "tape") g.add("plain", torus, hex, [x, up, v], [0.12, 0.12, 0.16], [E + 0.3, n, 0]);
    else if (k === "fuel") { if (i < 2) g.add("plain", box, a, [i * 0.2 - 0.1, y + h * 1.1, z], [0.17, 0.26, 0.2]).add("plain", cyl, b, [i * 0.2 - 0.1, y + h * 1.85, z + 0.05], [0.05, 0.05, 0.05]); }
    else if (k === "plastic") g.add("plain", box, hex, [x, up, v], [0.15, 0.06, 0.12], [0.3, n, 0.2]);
    else g.add("shiny", i % 2 ? cyl : box, hex, [x, up, v], i % 2 ? [0.035, 0.17, 0.035] : [0.07, 0.05, 0.07], [E * 0.8, n, 0]);
  }
  return g;
}
const tyre = () => new Kit().add("plain", torus, 0x26282b, [0.29, 0.31, 0.02], [0.6, 0.6, 0.95], [0.12, E, 0]).add("plain", torus, 0x3a3d41, [0.345, 0.31, 0.02], [0.47, 0.47, 0.3], [0.12, E, 0]);
// His tool over the right shoulder: its head behind his back, what is sharp looks down.
const over = (k) => ({ mesh(at) { const g = new T.Group(), m = tool(k).mesh(g); m.position.set(0.225, 0.37, 0.26); m.rotation.set(-1.16, P, 0, "XYZ"); at?.add(g); return g; } });
export const tools = new Proxy({ tyre }, {
  // Every load looks a little different, so they are put together when somebody comes with one.
  get(own, name) {
    if (own[name] || typeof name !== "string") return own[name];
    const [what, ...more] = name.split("_");
    return what === "logs" ? () => bundle(more) : what === "box" ? () => crate(more[0]) : what === "shoulder" ? () => over(more[0]) : undefined;
  },
});
export const isBurden = (name) => /^(logs|box|shoulder)_|^tyre$/.test(name || "");

// ---------- his hands ----------
// hold: both arms, first the left one, then back and head, see life.js. This is for the old figures: those of today take hold of it.
export const arms = (hold) => ({
  shoulder() { hold(0.1, 0, -0.16, -0.4, 0, 0, -1.05, 0, 0.3, -2.05, 0, -0.35, 0.02, 0.02); },
  logs() { hold(-0.35, 0, -0.14, -0.5, 0, 0, -1.05, 0, 0.3, -2.05, 0, -0.35, 0.05, 0.02); },
  tyre() { hold(0.05, 0, -0.16, -0.35, 0, 0, -0.2, 0, 0.2, -1.1, 0, 0, 0.02, 0.02); },
  box() { hold(-0.5, 0, 0.14, -1.02, 0, 0.16, -0.5, 0, -0.14, -1.02, 0, -0.16, -0.06, 0.06); },
  // Down with it, and up again with empty hands.
  lay(t) { const u = Math.sin(Math.min(1, t / 1.4) * P); hold(-0.45 - u * 0.5, 0, 0.1, -0.95 + u * 0.75, 0, 0.1, -0.45 - u * 0.5, 0, -0.1, -0.95 + u * 0.75, 0, -0.1, 0.05 + u * 0.72, -0.1 * u); },
});
// Where each hand is, as his trunk sees it, and the line that goes through it: first the one on the side of +x. none: that one swings.
const HOLDS = {
  shoulder: [[0.225, 0.37, 0.26], [0, 0.4, -0.92]], logs: [[0.27, 0.52, 0.34], [0, 0.1, 1]], tyre: [[0.27, 0.07, 0.16], [0, 0.3, 1]],
  box: [[0.265, 0.05, 0.37], [0, 0, 1], [-0.265, 0.05, 0.37], [0, 0, 1]],
};
// After everything that moves his arms. w: how far he is into it, from 0 to 1.
const at = new T.Vector3(), line = new T.Vector3();
export function grasp(rig, name, w) {
  const q = isBurden(name) && rig.fists && HOLDS[name.split("_")[0]];
  if (!q || w <= 0) return;
  clasp(rig, 1, at.fromArray(q[0]), line.fromArray(q[1]).normalize(), w);
  if (q[2]) clasp(rig, 0, at.fromArray(q[2]), line.fromArray(q[3]).normalize(), w);
  rig.fists(true, !!q[2]);
}
