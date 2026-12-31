// The mill: grinds the sculpted pieces down to the light mesh of the game, gives every piece its place in the sheet and writes people.bin
// and people.json. What a piece is: see the head of form.js and people.js. How the files look: people.js.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { clamp } from "../tracer.js";
import { lines, when } from "./look.js";

const { abs, acos, floor, hypot, max, min, round } = Math;
export const SHEET = 2048, RIM = 4, UNIT = 16384, LIMBS = 5;
export const BONES = ["hips", "torso", "head", "up", "low", "hand", "thigh", "shin", "up-", "low-", "hand-", "thigh-", "shin-"];

// Everything that is there: a part that is still being made is no reason to stop.
export async function collect(files = "body.js,head.js,gear.js") {
  const all = [], seen = new Set();
  for (const f of files.split(",")) {
    const url = f.startsWith("/") ? pathToFileURL(f) : new URL("./" + f, import.meta.url);
    if (!existsSync(fileURLToPath(url))) { console.log("not there yet:", f); continue; }
    for (const p of (await import(url)).PIECES) { if (seen.has(p.id)) throw new Error("two pieces are called " + p.id); seen.add(p.id); all.push(p); }
  }
  return all;
}

// ---------- the light mesh ----------
// Each corner is the middle of what lies around it (half of the way to its neighbours), so that no single fold pulls it away; the folds
// themselves are in the painted relief. sharp: true takes the very point. The edges of an open piece stay where they are.
export function mill(p, lady = 0) {
  const [gu, gv] = lines(p.grid), W = gu.length, H = gv.length, o = { lady, light: true }, pos = new Float64Array(W * H * 3), nor = new Float64Array(W * H * 3), K = [[-1, 1], [-0.5, 2], [0, 3], [0.5, 2], [1, 1]], soft = p.sharp ? 0 : (p.soft ?? 0.5);
  const at = (u, v) => p.at(p.ring ? u - floor(u) : clamp(u), clamp(v), o);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const n = (j * W + i) * 3;
    if (p.ring && i === W - 1) { for (let c = 0; c < 3; c++) pos[n + c] = pos[n + c - (W - 1) * 3]; continue; }
    const before = i ? gu[i] - gu[i - 1] : p.ring ? 1 - gu[W - 2] : 0, after = i < W - 1 ? gu[i + 1] - gu[i] : 0, du = min(before, after) * soft, dv = (j && j < H - 1 ? min(gv[j] - gv[j - 1], gv[j + 1] - gv[j]) : 0) * soft;
    let x = 0, y = 0, z = 0, sum = 0;
    for (const [a, k] of du ? K : [[0, 1]]) for (const [b, l] of dv ? K : [[0, 1]]) { const q = at(gu[i] + a * du, gv[j] + b * dv), w = k * l; x += q[0] * w; y += q[1] * w; z += q[2] * w; sum += w; }
    pos[n] = x / sum; pos[n + 1] = y / sum; pos[n + 2] = z / sum;
  }
  // Two triangles for every field, cut along the line that lies closer to the real surface; none where a row runs together in one point.
  const idx = [], cut = new Uint8Array(W * H), P = (n) => [pos[n * 3], pos[n * 3 + 1], pos[n * 3 + 2]], far = (a, b, q) => hypot((a[0] + b[0]) / 2 - q[0], (a[1] + b[1]) / 2 - q[1], (a[2] + b[2]) / 2 - q[2]);
  const face = (a, b, c) => { const A = P(a), B = P(b), C = P(c), ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], wx = C[0] - A[0], wy = C[1] - A[1], wz = C[2] - A[2]; if (hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) > 1e-9) idx.push(a, b, c); };
  for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
    const a = j * W + i, b = a + 1, c = a + W, d = c + 1, m = at((gu[i] + gu[i + 1]) / 2, (gv[j] + gv[j + 1]) / 2);
    if (far(P(b), P(c), m) < far(P(a), P(d), m)) { cut[a] = 1; face(a, b, c); face(b, d, c); } else { face(a, b, d); face(a, d, c); }
  }
  // Soft normals: every face counts as much as its corner is open there.
  const add = (n, x, y, z) => { nor[n * 3] += x; nor[n * 3 + 1] += y; nor[n * 3 + 2] += z; };
  for (let t = 0; t < idx.length; t += 3) {
    const q = [idx[t], idx[t + 1], idx[t + 2]], A = q.map(P), e = (a, b) => [A[b][0] - A[a][0], A[b][1] - A[a][1], A[b][2] - A[a][2]], u = e(0, 1), w = e(0, 2), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = hypot(...n) || 1;
    for (let k = 0; k < 3; k++) { const a = e(k, (k + 1) % 3), b = e(k, (k + 2) % 3), g = acos(clamp((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (hypot(...a) * hypot(...b) || 1), -1, 1)) / l; add(q[k], n[0] * g, n[1] * g, n[2] * g); }
  }
  const weld = (list) => { let x = 0, y = 0, z = 0; for (const n of list) { x += nor[n * 3]; y += nor[n * 3 + 1]; z += nor[n * 3 + 2]; } for (const n of list) { nor[n * 3] = x; nor[n * 3 + 1] = y; nor[n * 3 + 2] = z; } };
  for (let j = 0; j < H; j++) {
    const line = Array.from({ length: W }, (_, i) => j * W + i), a = P(line[0]);
    if (line.every((n) => hypot(...P(n).map((v, c) => v - a[c])) < 6e-4)) weld(line); else if (p.ring) weld([line[0], line[W - 1]]);
  }
  for (let n = 0; n < W * H; n++) { const l = hypot(nor[n * 3], nor[n * 3 + 1], nor[n * 3 + 2]) || 1; for (let c = 0; c < 3; c++) nor[n * 3 + c] /= l; }
  return { W, H, gu, gv, pos, nor, cut, idx };
}
// Inside out? The sum over all faces of a closed ring tells it: a mistake that is made easily and seen late.
export function inside(p, m) {
  if (!p.ring) return false;
  let s = 0, cx = 0, cy = 0, cz = 0;
  const n = m.pos.length / 3;
  for (let i = 0; i < n; i++) { cx += m.pos[i * 3] / n; cy += m.pos[i * 3 + 1] / n; cz += m.pos[i * 3 + 2] / n; }
  for (let i = 0; i < n; i++) s += (m.pos[i * 3] - cx) * m.nor[i * 3] + (m.pos[i * 3 + 1] - cy) * m.nor[i * 3 + 1] + (m.pos[i * 3 + 2] - cz) * m.nor[i * 3 + 2];
  return s < 0;
}
// Three joints at most for every corner, together 255.
export function weights(p, m) {
  const n = m.W * m.H, own = new Uint8Array(n * 3), w = new Uint8Array(n * 3);
  for (let j = 0; j < m.H; j++) for (let i = 0; i < m.W; i++) {
    const k = j * m.W + i, x = m.pos[k * 3], list = p.bones(m.gu[i], m.gv[j], [x, m.pos[k * 3 + 1], m.pos[k * 3 + 2]]).filter((q) => q[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 3), sum = list.reduce((a, q) => a + q[1], 0);
    let left = 255;
    list.forEach(([name, v], c) => { let q = BONES.indexOf(name); if (q < 0) throw new Error(p.id + ": no joint " + name); if (!p.sides && q > 2 && x < 0) q += LIMBS; own[k * 3 + c] = q; const t = c === list.length - 1 ? left : min(left, round((v / sum) * 255)); w[k * 3 + c] = t; left -= t; });
  }
  return { own, w };
}

// ---------- the places in the sheet ----------
// Everybody tells how large he would like to be painted; if that is too much for the sheet, all of them become smaller alike.
export function places(list, sheet = SHEET, most = 1) {
  const eight = (v) => max(8, round(v / 8) * 8);
  for (let s = most; s > 0.2; s *= 0.985) {
    const q = list.map((p, i) => ({ i, w: eight(p.size[0] * s), h: eight(p.size[1] * s) })).sort((a, b) => b.h - a.h || b.w - a.w), sky = [[0, 0, sheet]], out = [];
    let fits = true;
    for (const r of q) {
      const w = r.w + RIM * 2, h = r.h + RIM * 2;
      let best = null;
      for (let a = 0; a < sky.length; a++) {
        const x = sky[a][0];
        if (x + w > sheet) break;
        let y = 0, lost = 0;
        for (let b = a; b < sky.length && sky[b][0] < x + w; b++) y = max(y, sky[b][1]);
        if (y + h > sheet) continue;
        for (let b = a; b < sky.length && sky[b][0] < x + w; b++) lost += (y - sky[b][1]) * (min(x + w, sky[b][0] + sky[b][2]) - sky[b][0]);
        const cost = (y + h) * 4 + lost / w;
        if (!best || cost < best.cost) best = { x, y, cost };
      }
      if (!best) { fits = false; break; }
      out[r.i] = { x: best.x, y: best.y, w: r.w, h: r.h };
      const next = [], end = best.x + w;
      for (const [x, y, l] of sky) { if (x + l <= best.x || x >= end) { next.push([x, y, l]); continue; } if (x < best.x) next.push([x, y, best.x - x]); if (x + l > end) next.push([end, y, x + l - end]); }
      next.push([best.x, best.y + h, w]);
      sky.splice(0, sky.length, ...next.sort((a, b) => a[0] - b[0]));
      for (let a = 0; a < sky.length - 1; ) if (sky[a][1] === sky[a + 1][1]) { sky[a][2] += sky[a + 1][2]; sky.splice(a + 1, 1); } else a++;
    }
    if (fits) return { out, s, used: q.reduce((a, r) => a + (r.w + RIM * 2) * (r.h + RIM * 2), 0) / sheet / sheet };
  }
  throw new Error("the sheet is much too small");
}

// ---------- the files ----------
export function write(list, where) {
  const parts = [], table = [];
  let at = 0;
  const put = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); parts.push(b); at += b.length; };
  list.forEach((p, i) => {
    const m = mill(p), n = m.W * m.H, her = mill(p, 1), other = her.pos.some((v, k) => abs(v - m.pos[k]) > 2e-4), r = where[i], { own, w } = weights(p, m), short = (a) => Int16Array.from(a, (v) => clamp(round(v * UNIT), -32767, 32767)), tiny = (a) => Int8Array.from(a, (v) => round(v * 127)), uv = new Uint16Array(n * 2);
    if (inside(p, m)) console.log("INSIDE OUT:", p.id);
    for (let j = 0; j < m.H; j++) for (let k = 0; k < m.W; k++) { uv[(j * m.W + k) * 2] = round(((r.x + RIM + m.gu[k] * r.w) / SHEET) * 65535); uv[(j * m.W + k) * 2 + 1] = round((1 - (r.y + RIM + (1 - m.gv[j]) * r.h) / SHEET) * 65535); }
    const q = { id: p.id, for: when(p), at, n, m: m.idx.length };
    if (p.sides) q.sides = 1;
    if (other) q.lady = 1;
    q.tint = p.tint || "";
    table.push(q);
    put(short(m.pos)); if (other) put(short(her.pos));
    put(uv); put(Uint16Array.from(m.idx)); put(tiny(m.nor)); if (other) put(tiny(her.nor));
    put(own); put(w);
    if (at % 4) put(new Uint8Array(4 - (at % 4)));
  });
  return { bin: Buffer.concat(parts), json: { v: 1, sheet: SHEET, unit: UNIT, bones: BONES, pieces: table } };
}
