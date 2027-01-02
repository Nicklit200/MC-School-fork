// A gun in the hands of somebody else, seen from across the road, where it is thirty points long. Of every piece of its drawing (gunparts.js) only the outline from the side is left, with a few corners, and as
// thick as that piece is: a dozen of plain blocks instead of four thousand triangles, and one knows at once which gun it is. Made once for every kind, all of them share it.
// It can be asked and moved like the one in the hands of the hero, see live() in gunlive.js, but only its magazine is a thing of its own. Good for long guns: what is not a plain block, like the grip of a pistol,
// needs more than the line around it.
import * as T from "three";
import { partsOf, pieces } from "./gunparts.js";
import { HOLD } from "./gunmoves.js";
import { M } from "./models.js";

const { abs, max, min } = Math;
// SMALL: what covers less than this from the side is not there. CORNERS: so many has an outline at the most, EVEN: and a corner that adds less than this part of it goes as well. MOST: so many pieces.
const SMALL = 0.0011, CORNERS = 6, EVEN = 0.05, MOST = 11;
const made = new Map();

const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
// The line around all of these points, the shortest one.
function around(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (l) => { const h = []; for (const q of l) { while (h.length > 1 && cross(h.at(-2), h.at(-1), q) <= 1e-9) h.pop(); h.push(q); } h.pop(); return h; };
  return [...half(p), ...half([...p].reverse())];
}
const area = (l) => abs(l.reduce((v, p, i) => { const q = l[(i + 1) % l.length]; return v + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
// The corner that matters least goes first.
function plain(l) {
  const all = area(l);
  while (l.length > 4) {
    let best = -1, bv = 9;
    l.forEach((q, i) => { const v = abs(cross(l[(i + l.length - 1) % l.length], q, l[(i + 1) % l.length])) / 2; if (v < bv) { bv = v; best = i; } });
    if (l.length <= CORNERS && bv > all * EVEN) break;
    l.splice(best, 1);
  }
  return l;
}
// One piece: [what it covers from the side, its outline, from and to across, its colour].
function block(g) {
  const p = g.attributes.position, c = g.attributes.color, n = p.count, pts = [], tint = [0, 0, 0];
  let from = 9, to = -9;
  for (let i = 0; i < n; i++) { pts.push([p.getY(i), p.getZ(i)]); from = min(from, p.getX(i)); to = max(to, p.getX(i)); if (c) for (let k = 0; k < 3; k++) tint[k] += c.getComponent(i, k) / n; }
  const l = plain(around(pts));
  return { size: area(l), l, from, to, tint };
}
function solid(blocks) {
  const pos = [], nor = [], col = [];
  for (const { l, from, to, tint } of blocks) {
    const put = (n, ...pts) => { for (const q of pts) { pos.push(...q); nor.push(...n); col.push(...tint); } }, at = (x, p) => [x, p[0], p[1]];
    for (let i = 2; i < l.length; i++) { put([1, 0, 0], at(to, l[0]), at(to, l[i - 1]), at(to, l[i])); put([-1, 0, 0], at(from, l[0]), at(from, l[i]), at(from, l[i - 1])); }
    l.forEach((a, i) => { const b = l[(i + 1) % l.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [0, (b[1] - a[1]) / d, -(b[0] - a[0]) / d]; put(n, at(from, a), at(from, b), at(to, b)); put(n, at(from, a), at(to, b), at(to, a)); });
  }
  const g = new T.BufferGeometry();
  for (const [name, v] of [["position", pos], ["normal", nor], ["color", col]]) g.setAttribute(name, new T.Float32BufferAttribute(v, 3));
  return g;
}
function draw(k) {
  const all = { body: [], mag: [] };
  for (const id of partsOf(k)) { const { main, more } = pieces(k, id, true); for (const kit of [main, ...more.map((o) => o.kit)]) for (const g of kit.parts.arms || []) { all[id === "mag" ? "mag" : "body"].push(block(g)); g.dispose(); } }
  const best = (l, n) => l.filter((b) => b.size > SMALL).sort((a, b) => b.size - a.size).slice(0, n), out = { body: solid(best(all.body, MOST)), mag: all.mag.length ? solid(best(all.mag, 2)) : null };
  out.body.computeBoundingBox();
  return out;
}
export function distant(k) {
  if (!made.has(k)) made.set(k, draw(k));
  const { body, mag } = made.get(k), g = new T.Group(), part = {}, h = HOLD[k] || {}, put = (geo, on) => { const m = new T.Mesh(geo, M.shiny); m.userData.shared = true; m.castShadow = m.receiveShadow = true; on.add(m); };
  put(body, g);
  if (mag) { part.mag = new T.Group(); g.add(part.mag); put(mag, part.mag); }
  g.userData.live = { k, look: k, part, mouth: new T.Vector3(0, max(h.mouth?.[0] || 0, body.boundingBox.max.y), h.mouth?.[1] || 0), held: part.mag || null, set(q) { if (part.mag) part.mag.visible = q.mag > 0; } };
  return g;
}
