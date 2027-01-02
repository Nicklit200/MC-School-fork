// The blueprint of a weapon: a blue sheet with white lines that shows it taken apart, every part with its number, so that the
// order can be read from it. Those he can make from the beginning he has drawn himself, in pencil on a page out of a school
// book. The lines come from the same drawings as the parts themselves, see gunparts.js, only the pen is another one here.
import { ITEMS } from "./data.js";
import { cord, partOf, partsOf, round } from "./gunparts.js";
import { gunwords } from "./gunforge.js";
import { penned } from "./bladeforge.js";
import { pens, remains } from "./brushes.js";
import { KITS } from "./kits.js";
import { mask, rings } from "./chalk.js";
import { needsPrint } from "./prints.js";
import { num } from "./guns.js";

export const WIDE = 320, HIGH = 220;
const P = Math.PI, BLUE = { paper: "#1d4c8c", deep: "#163c72", line: "#eaf4ff", thin: "#a9cbee", grid: "#ffffff14" }, GREY = { paper: "#ece4cf", deep: "#ded3b8", line: "#3b3a3d", thin: "#77747a", grid: "#5f86b030" };

// ---------- the pen ----------
// The same tools as in gunparts.js, but each of them leaves only a line: { top: how high it lies, path, holes, thin, open }.
// Whatever lies higher is drawn later and covers what is under it.
function pen(out, belly, own) {
  const ring = (y, z, r, n = 18) => Array.from({ length: n }, (_, i) => [y + Math.cos((i / n) * 2 * P) * r, z + Math.sin((i / n) * 2 * P) * r]);
  const add = (top, path, more = {}) => { if (out) out.push({ top, path, ...more }); return t; };
  // Something turned: its edge above, and the same again below.
  const turned = (pts, z, x) => { const l = pts, most = Math.max(...l.map(([r]) => r)); return add(most - x, [...l.map(([r, a]) => [a, z - r]), ...[...l].reverse().map(([r, a]) => [a, z + r])]); };
  const t = {
    // What is cut into its faces is a thin line, on the side from which one looks at it.
    slab: (kind, hex, pts, thick, { x = 0, hole = [], pocket = [] } = {}) => { add(thick / 2 - x, round(pts), { holes: hole.map(round) }); for (const q of pocket) if (!(q.side > 0)) add(thick / 2 - x + 0.0004, round(q.pts || q), { thin: true }); return t; },
    // Something that runs along the barrel: its upper edge, and the lower one back again.
    bar: (kind, hex, from, to, cut, { x = 0 } = {}) => { const rows = Array.isArray(from) ? from : [[from, cut], [to, cut]], most = (l, k) => Math.max(...l.map((v) => k * v[1])); return add(Math.max(...rows[0][1].map((v) => -v[0])) - x, [...rows.map(([y, l]) => [y, -most(l, -1)]), ...[...rows].reverse().map(([y, l]) => [y, most(l, 1)])]); },
    rod: (kind, hex, from, to, z, r, { x = 0, r2 = r } = {}) => turned([[r, from], [r2, to]], z, x),
    lathe: (kind, hex, pts, z, { x = 0 } = {}) => turned(pts, z, x),
    bore: () => t,
    pin: (kind, hex, y, z, r, thick, { x = 0 } = {}) => add(thick / 2 - x, ring(y, z, r), { thin: true }),
    screw: (y, z, r, thick) => add(thick / 2, ring(y, z, r), { thin: true }).line(0, [y - r * 0.6, z - r * 0.35], [y + r * 0.6, z + r * 0.35], 0, thick + 0.001),
    // Light leaves no line on paper.
    mark: (hex, pts, thick, { x = 0, kind, one = 0 } = {}) => (kind === "glow" || one > 0 ? t : add(thick / 2 - x + 0.0005, round(pts), { thin: true })),
    line: (hex, a, b, w, thick, { x = 0 } = {}) => add(thick / 2 - x + 0.0005, [a, b], { thin: true, open: true }),
    coil: (hex, from, to, z, R, r, turns, { x = 0 } = {}) => add(R - x, Array.from({ length: turns * 2 + 1 }, (_, i) => [from + ((to - from) * i) / (turns * 2), z + (i % 2 ? R : -R)]), { open: true }),
    wire: (kind, hex, pts) => (kind === "glow" ? t : add(0.02, pts.map(([x, y, z]) => (belly ? [y, -x] : [y, z])), { open: true })),
    ball: (kind, hex, y, z, r, { x = 0 } = {}) => add(r - x, ring(y, z, r)),
    // A skin over rings: the line around all of it.
    hull: (kind, hex, list, { x = 0 } = {}) => { const all = list.map((r) => r.pts || r), flat = []; let top = -1e9; for (const r of all) for (const p of r) top = Math.max(top, -p[0] - x); for (let r = 1; r < all.length; r++) for (let i = 0; i < all[r].length; i++) { const j = (i + 1) % all[r].length, [a, b, c, d] = [all[r - 1][i], all[r - 1][j], all[r][j], all[r][i]]; for (const q of [a, b, c, a, c, d]) flat.push(q[1], q[2]); } if (out) for (const path of rings(mask(flat, 0.004))) add(top, path); return t; },
    // A piece of his clothes: only the line around it.
    garb(pos) { const flat = []; let top = -1e9; for (let i = 0; i < pos.length; i += 3) { flat.push(pos[i + 1], pos[i + 2]); top = Math.max(top, -pos[i]); } for (const path of rings(mask(flat, 0.007))) add(top, path); return t; },
    own, top: () => (belly ? pen(belly, belly, own) : t),
  };
  // Screws and rails are drawn with the same lines, and nobody copies every letter.
  Object.assign(t, pens({ add, ring, round, self: () => t }), gunwords(() => t), penned({ add, self: () => t }), { stamp: () => t });
  // The crossbow is seen from above: what of it is told from the side leaves there only how long and how wide it is, and nobody counts its teeth and screws.
  return belly && !out ? Object.assign(t, above(belly, t), { rail: () => t, bolt: () => t, seam: () => t }) : t;
}
const above = (out, t) => {
  const add = (top, path) => { const a = path.map((p) => p[0]); if (Math.max(...a) - Math.min(...a) > 0.035) out.push({ top, path }); return t; }, ends = (l, c) => { const v = l.map((p) => p[c]); return [Math.min(...v), Math.max(...v)]; }, box = (top, a, b, x, r) => add(top, [[a, -x - r], [b, -x - r], [b, -x + r], [a, -x + r]]);
  return {
    slab: (kind, hex, pts, thick, { x = 0 } = {}) => box(-ends(pts, 1)[0], ...ends(pts, 0), x, thick / 2),
    bar(kind, hex, from, to, cut, { x = 0 } = {}) { const rows = Array.isArray(from) ? from : [[from, cut], [to, cut]]; return add(-ends(rows.flatMap((r) => r[1]), 1)[0], [...rows.map(([y, l]) => [y, -x - ends(l, 0)[1]]), ...[...rows].reverse().map(([y, l]) => [y, -x - ends(l, 0)[0]])]); },
    hull(kind, hex, list, { x = 0 } = {}) { const all = list.map((r) => r.pts || r), rows = all.map((r) => [ends(r, 1), ends(r, 0)]); return add(-ends(all.flat(), 2)[0], [...rows.map(([y, v]) => [(y[0] + y[1]) / 2, -x - v[1]]), ...[...rows].reverse().map(([y, v]) => [(y[0] + y[1]) / 2, -x - v[0]])]); },
    rod: (kind, hex, from, to, z, r, { x = 0 } = {}) => box(r - z, from, to, x, r),
    lathe: (kind, hex, pts, z, { x = 0 } = {}) => add(ends(pts, 0)[1] - z, [...pts.map(([r, a]) => [a, -x - r]), ...[...pts].reverse().map(([r, a]) => [a, -x + r])]),
  };
};
// The lines of one part. loose: as it lies on the table before it is in.
function lines(k, id, loose) {
  const belly = k === "crossbow", main = [], more = {};
  if (id === "string") return [{ top: 0.05, path: cord(0).map(([x, y]) => [y, -x]), open: true, fat: true }];
  // What hangs under the crossbow cannot be seen from above.
  const own = (name) => pen(belly ? null : (more[name] ??= []), belly ? main : null, own);
  partOf(k, id).draw(pen(belly ? null : main, belly ? main : null, own));
  const roll = Object.keys(more).find((n) => n[0] === "_"), rest = Object.keys(more).filter((n) => n[0] !== "_" && !(loose && n[0] === "+")).flatMap((n) => more[n]);
  // Everything but a weapon: what is cut off later is still on it, and at the end one sees what his hand has done.
  if (KITS[k]) { if (!loose) { remains(pen(main, null, own), partOf(k, id).then); if (id === partsOf(k).at(-1)) remains(pen(main, null, own), KITS[k].last); } return [...main, ...rest, ...(loose ? Object.keys(more).filter((n) => n[0] === "_").flatMap((n) => more[n]) : [])].sort((a, b) => a.top - b.top); }
  return (loose && roll ? more[roll] : [...main, ...rest]).sort((a, b) => a.top - b.top);
}
const ACROSS = ["bow", "string"], across = (list) => list.map((q) => ({ ...q, path: q.path.map(([a, b]) => [b, -a]), holes: q.holes?.map((h) => h.map(([a, b]) => [b, -a])) }));
const edges = (list) => { const b = [1e9, 1e9, -1e9, -1e9]; for (const { path } of list) for (const [x, y] of path) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); } return b; };

// ---------- the sheet ----------
// Where every part has its place: in rows, in their order, as large as they can be. Thin ones get some height for their number.
function rows(all, wide, high, gap = 14) {
  const lay = (s) => {
    const list = [];
    let x = 0, y = 0, tall = 0, row = [];
    const end = () => { for (const q of row) q.x += (wide - x + gap) / 2; y += tall + gap; x = tall = 0; row = []; };
    for (const p of all) {
      const w = Math.max(18, (p.box[2] - p.box[0]) * s), h = Math.max(15, (p.box[3] - p.box[1]) * s);
      if (x && x + w > wide) end();
      row.push(list[list.push({ ...p, x, y, w, h }) - 1]);
      x += w + gap;
      tall = Math.max(tall, h);
      for (const q of row) q.mid = y + tall / 2;
    }
    end();
    return { list, s, high: y - gap, fits: y - gap <= high && list.every((q) => q.w <= wide) };
  };
  let lo = 40, hi = 1200;
  for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; if (lay(mid).fits) lo = mid; else hi = mid; }
  return lay(lo);
}
// The page: a canvas of 320 to 220, sharp: how many points of the picture one of these has.
export function sheet(k, sharp = 2) {
  const c = document.createElement("canvas"), own = !needsPrint(k), ink = own ? GREY : BLUE;
  c.width = WIDE * sharp;
  c.height = HIGH * sharp;
  const g = c.getContext("2d");
  let seed = k.length * 91 + k.charCodeAt(0);
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), wob = (n) => (own ? (rnd() - 0.5) * n : 0);
  g.scale(sharp, sharp);
  g.lineCap = g.lineJoin = "round";
  // Paper: a little darker towards its edges, squares on it, two folds where it was in a pocket.
  const shade = g.createRadialGradient(WIDE * 0.42, HIGH * 0.4, 20, WIDE / 2, HIGH / 2, WIDE * 0.62);
  shade.addColorStop(0, ink.paper);
  shade.addColorStop(1, ink.deep);
  g.fillStyle = shade;
  g.fillRect(0, 0, WIDE, HIGH);
  g.strokeStyle = ink.grid;
  g.lineWidth = 0.6;
  g.beginPath();
  for (let x = 10; x < WIDE; x += 10) { g.moveTo(x, 0); g.lineTo(x, HIGH); }
  for (let y = 10; y < HIGH; y += 10) { g.moveTo(0, y); g.lineTo(WIDE, y); }
  g.stroke();
  for (const [x, y, w, h] of [[WIDE / 3, 0, 5, HIGH], [(WIDE * 2) / 3, 0, 5, HIGH], [0, HIGH / 2, WIDE, 5]]) {
    const f = w < h ? g.createLinearGradient(x - w, 0, x + w, 0) : g.createLinearGradient(0, y - h, 0, y + h);
    f.addColorStop(0, "#00000000"); f.addColorStop(0.49, "#0000001c"); f.addColorStop(0.51, "#ffffff22"); f.addColorStop(1, "#ffffff00");
    g.fillStyle = f;
    g.fillRect(w < h ? x - w : 0, w < h ? 0 : y - h, w < h ? w * 2 : WIDE, w < h ? HIGH : h * 2);
  }
  const trace = (path, X, Y, open) => { g.beginPath(); path.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](X(x) + wob(0.7), Y(y) + wob(0.7))); if (!open) g.closePath(); };
  // One drawing: what lies higher covers what is below.
  function draw(list, X, Y, s, fat = 1.15) {
    for (const q of list) {
      if (q.thin && s < 90) continue;
      if (!q.open) {
        g.fillStyle = ink.paper;
        trace(q.path, X, Y);
        for (const h of q.holes || []) h.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](X(x), Y(y)));
        g.fill("evenodd");
      }
      g.strokeStyle = q.thin ? ink.thin : ink.line;
      g.lineWidth = q.thin ? 0.55 : q.fat ? fat * 1.7 : fat;
      for (const p of [q.path, ...(q.holes || [])]) { trace(p, X, Y, q.open); g.stroke(); }
      // A pencil goes over a line twice.
      if (own && !q.thin) { g.globalAlpha = 0.35; trace(q.path, X, Y, q.open); g.stroke(); g.globalAlpha = 1; }
    }
  }
  const font = (n, bold = 600) => (g.font = bold + " " + n + "px 'Roboto Condensed','Arial Narrow','Segoe UI',system-ui,sans-serif");
  // Frame, and below it a strip with the whole weapon and its name.
  const strip = 50, m = 9, base = HIGH - m - strip;
  g.strokeStyle = ink.line;
  g.lineWidth = 1.1;
  trace([[m, m], [WIDE - m, m], [WIDE - m, HIGH - m], [m, HIGH - m]], (x) => x, (y) => y);
  g.stroke();
  g.lineWidth = 0.7;
  trace([[m, base], [WIDE - m, base]], (x) => x, (y) => y, true);
  g.stroke();
  const ids = partsOf(k), all = ids.map((id) => { const l = lines(k, id, true), list = k === "crossbow" && ACROSS.includes(id) ? across(l) : l; return { id, list, box: edges(list) }; }), { list, s, high } = rows(all, WIDE - 2 * m - 26, base - m - 24), top = m + 14 + (base - m - 24 - high) / 2, left = m + 15;
  // From one part to the next, so that nobody has to look for the following number.
  g.setLineDash([3, 2.5]);
  g.strokeStyle = ink.thin;
  g.lineWidth = 0.7;
  for (let i = 1; i < list.length; i++) { const a = list[i - 1], b = list[i]; if (Math.abs(a.y - b.y) < 1) { trace([[left + a.x + a.w, top + a.mid], [left + b.x, top + b.mid]], (x) => x, (y) => y, true); g.stroke(); } }
  g.setLineDash([]);
  list.forEach((q, i) => {
    const x = left + q.x + (q.w - (q.box[2] - q.box[0]) * s) / 2, y = top + q.mid - ((q.box[3] - q.box[1]) * s) / 2;
    draw(q.list, (a) => x + (a - q.box[0]) * s, (b) => y + (b - q.box[1]) * s, s);
    // Its number, in a ring above its left end.
    const u = left + q.x - 1, v = Math.max(m + 9, y - 4.5);
    g.fillStyle = ink.line;
    g.beginPath(); g.arc(u, v, 6.6, 0, 7); g.fill();
    g.fillStyle = ink.deep;
    font(9.5, 700);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(i + 1, u, v + 0.4);
  });
  // The whole of it.
  const whole = ids.flatMap((id) => lines(k, id)).sort((a, b) => a.top - b.top), [x0, y0, x1, y1] = edges(whole), z = Math.min((WIDE * 0.52) / (x1 - x0), (strip - 11) / (y1 - y0)), X = m + 8, Y = base + (strip - (y1 - y0) * z) / 2;
  draw(whole, (a) => X + (a - x0) * z, (b) => Y + (b - y0) * z, z, 0.8);
  g.fillStyle = ink.line;
  g.textAlign = "right";
  g.textBaseline = "alphabetic";
  const title = ITEMS[k].name.toUpperCase();
  font(19, 600);
  font(Math.max(11, Math.min(19, (19 * WIDE * 0.42) / (g.measureText(title).width || 1))), 600);
  g.fillText(title, WIDE - m - 8, base + 25);
  g.fillStyle = ink.thin;
  font(9.5, 500);
  g.fillText((KITS[k]?.where === "kitchen" ? num(ids.length, "шаг", "шага", "шагов") : num(ids.length, "деталь", "детали", "деталей")) + (own ? ", по памяти" : ", сборка по номерам"), WIDE - m - 8, base + 39);
  // The ring of a mug on one, a rubbed corner on the other.
  g.globalAlpha = own ? 0.16 : 0.1;
  g.strokeStyle = own ? "#8a5a2a" : "#ffffff";
  g.lineWidth = own ? 3.4 : 2.4;
  g.beginPath(); g.arc(own ? WIDE * 0.86 : WIDE * 0.1, own ? 34 : HIGH * 0.98, 24, 0.4, own ? 5.6 : 6.6); g.stroke();
  g.globalAlpha = 1;
  return c;
}
