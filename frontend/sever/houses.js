// Houses are built from a plan: rooms, openings in the wall lines, a roof. A house can have storeys
// above and a cellar below, joined by stairs. Every wall line can sink and every roof can vanish, so the
// hero stays visible in any room. A room stays dark until one of its doors opens.
import { Batch, MAT, LOW, OPENING, BRIGHT, fading, setCut, shape } from "./batch.js";
import { rand } from "./models.js";

export const HIGH = 2.6, FLOOR = 0.1, STOREY = 2.7;
// How far in front of a wall the dark of a closed room hangs: just before the door frames.
const DARK = 0.075;
const TOP = 0x40372f, P2 = Math.PI / 2;
const within = (p, [x0, z0, x1, z1], m = 0) => p.x > x0 - m && p.x < x1 + m && p.z > z0 - m && p.z < z1 + m;
// The same for one piece of ground or for a list of them.
const beside = (p, r) => (r[0]?.length ? r.some((q) => within(p, q)) : r.length > 0 && within(p, r));

// Sorted runs of a wall line, each with the room on either side.
function runs(rooms, dir) {
  const [a, b, lo, hi] = dir === "h" ? [1, 3, 0, 2] : [0, 2, 1, 3], out = [];
  for (const line of new Set(rooms.flatMap((r) => [r.r[a], r.r[b]]))) {
    const own = rooms.filter((r) => r.r[a] === line || r.r[b] === line), cuts = [...new Set(own.flatMap((r) => [r.r[lo], r.r[hi]]))].sort((x, y) => x - y);
    let last = null, chain = 0;
    for (let i = 0; i < cuts.length - 1; i++) {
      const from = cuts[i], to = cuts[i + 1], mid = (from + to) / 2, on = own.filter((r) => r.r[lo] < mid && r.r[hi] > mid);
      if (!on.length) { last = null; continue; }
      const before = on.find((r) => r.r[b] === line), after = on.find((r) => r.r[a] === line);
      if (!last || last.to !== from) chain++;
      if (last && last.to === from && last.before === before && last.after === after) last.to = to;
      else out.push((last = { dir, line, from, to, before, after, chain: line + ":" + chain }));
    }
  }
  return out;
}
// Takes the holes of the stairs out of a floor.
function carve(rect, holes) {
  let list = [rect];
  for (const [a, c, d, e] of holes) list = list.flatMap(([x0, z0, x1, z1]) => {
    if (a >= x1 || d <= x0 || c >= z1 || e <= z0) return [[x0, z0, x1, z1]];
    const l = Math.max(a, x0), r = Math.min(d, x1), out = [];
    if (l > x0) out.push([x0, z0, l, z1]);
    if (r < x1) out.push([r, z0, x1, z1]);
    if (c > z0) out.push([l, z0, r, c]);
    if (e < z1) out.push([l, e, r, z1]);
    return out;
  });
  return list;
}

// ---------- stairs ----------
const GO = { n: [0, -1, 0], s: [0, 1, Math.PI], e: [1, 0, -P2], w: [-1, 0, P2] };
// `at` is the middle of the lowest step, `go` the way up, `from` the lower storey.
// draw: it has a look of its own and brings its own rails, like an escalator.
function flight(o, { from = 0, at: [x, z], go, run = 3.2, w = 1.1, look = "concrete", hex = 0xc8c2b8, draw = null }, yOf) {
  const [dx, dz, turn] = GO[go], x0 = o.at[0] + x, z0 = o.at[1] + z, x1 = x0 + dx * run, z1 = z0 + dz * run, sx = (Math.abs(dz) * w) / 2, sz = (Math.abs(dx) * w) / 2;
  return {
    a: from, b: from + 1, tower: o.id, x0, z0, x1, z1, dx, dz, turn, run, w, look, hex, draw, y0: yOf(from) + FLOOR, y1: yOf(from + 1) + FLOOR,
    box: [Math.min(x0, x1) - sx, Math.min(z0, z1) - sz, Math.max(x0, x1) + sx, Math.max(z0, z1) + sz],
    // 0 at the foot, 1 at the top, null beside the stairs.
    along(px, pz) { const u = (px - x0) * dx + (pz - z0) * dz, v = Math.abs((px - x0) * dz - (pz - z0) * dx); return v > w / 2 + 0.03 || u < 0 || u > run ? null : u / run; },
  };
}
// Steps and what keeps people from falling. `walls` tells on which sides a wall stands anyway.
function steps(W, f, lower, walls) {
  const b = W.batch, n = Math.round((f.y1 - f.y0) / 0.19), q = f.run / n, r = (f.y1 - f.y0) / n, y = f.y0 - b.base, wood = f.look === "grain";
  b.at(f.x0, f.z0, f.turn);
  for (let i = 0; i < n; i++) b.box(f.look, f.hex, 0, y + (i + 1) * r - 0.24, -(i + 0.5) * q, f.w - 0.02, 0.24, q + 0.015).box(wood ? "grain" : "*metal", wood ? 0x5a3e2a : 0x6a7276, 0, y + (i + 1) * r, -i * q - 0.025, f.w - 0.04, 0.012, 0.05);
  if (!lower) return;
  for (const s of [-1, 1]) {
    if (walls[s < 0 ? "left" : "right"]) continue;
    const x = s * (f.w / 2 - 0.03);
    b.bar(wood ? "grain" : "*metal", wood ? 0x8a6244 : 0x4a5256, x, y + 0.95, 0, x, y + 0.95 + r * n, -f.run, 0.06, 0.07);
    for (let i = 0; i < n; i += 2) b.box(wood ? "grain" : "*metal", wood ? 0x8a6244 : 0x5a6266, x, y + (i + 1) * r, -(i + 0.5) * q, 0.035, 0.84, 0.035);
    W.post2(f, (s * f.w) / 2, f.run / 2, 0.05, f.run / 2);
  }
  W.post2(f, 0, f.run - 0.05, f.w / 2, 0.06);
}
// A rail around the hole, open at the top of the stairs.
function guard(W, f, walls) {
  const b = W.batch, wood = f.look === "grain", m = wood ? "grain" : "*metal", c = wood ? 0x8a6244 : 0x4a5256, rail = (x1, z1, x2, z2) => {
    const l = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(l / 0.45));
    for (const y of [0.5, 0.95]) b.bar(m, c, x1, FLOOR + y, z1, x2, FLOOR + y, z2, 0.045, 0.05);
    for (let i = 0; i <= n; i++) b.box(m, c, x1 + ((x2 - x1) * i) / n, FLOOR, z1 + ((z2 - z1) * i) / n, 0.04, 0.95, 0.04);
  };
  b.at(f.x0, f.z0, f.turn);
  for (const s of [-1, 1]) if (!walls[s < 0 ? "left" : "right"]) { rail((s * f.w) / 2, 0.02, (s * f.w) / 2, -f.run + 0.1); W.post2(f, (s * f.w) / 2, f.run / 2, 0.06, f.run / 2); }
  if (!walls.foot) rail(-f.w / 2, 0.02, f.w / 2, 0.02);
  W.post2(f, 0, 0, f.w / 2, 0.06);
}

// ---------- the house ----------
export function house(W, o) {
  // Below: one cellar, or a list of them, one under the other.
  const cellars = [o.below || []].flat(), H = o.high || HIGH, deep = cellars[0]?.deep || 2.9, yOf = (l) => (l < 0 ? deep * l : l ? H + (l - 1) * STOREY : 0), flights = (o.stairs || []).map((q) => flight(o, q, yOf)), plan = { ...o, flights };
  W.stairs.push(...flights);
  for (const f of flights) if (f.b === 0) W.pits.push(f.box);
  const main = storey(W, plan, 0, 0, H), more = (f) => ({ ...plan, roof: null, roofs: null, porches: null, h: {}, v: {}, inside: null, wells: null, ...f });
  (o.above || []).forEach((f, i) => storey(W, more(f), i + 1, yOf(i + 1), f.high || HIGH));
  cellars.forEach((f, i) => storey(W, more({ skin: ["rock", 0x6a6460], base: null, plinth: 0, trim: 0x8a7a68, post: ["rock", 0xa89e92], ...f }), -1 - i, yOf(-1 - i), f.high || 2.6));
  return main;
}
function storey(W, o, l, y, H) {
  const b = W.batch, [X, Z] = o.at, rooms = o.rooms, trim = o.trim ?? 0xe9e2d2, skin = o.skin, base = o.base || ["rock", 0xb9b4b0], old = [W.l, W.level, b.base, b.name, b.split];
  const x0 = Math.min(...rooms.map((r) => r.r[0])), z0 = Math.min(...rooms.map((r) => r.r[1])), x1 = Math.max(...rooms.map((r) => r.r[2])), z1 = Math.max(...rooms.map((r) => r.r[3]));
  const h = { id: l ? o.id + ":" + l : o.id, tower: o.id, l, y, name: l || o.apart ? "lvl:" + o.id + ":" + l : "", apart: !!o.apart, box: [X + x0, Z + z0, X + x1, Z + z1], rooms: [], high: H, lines: [], tops: [], own: [], shown: !l && !o.apart };
  W.l = l; W.level = h; b.base = y; b.name = h.name; b.split = h.apart;
  W.houses.push(h);
  const own = new Map(rooms.map((r) => [r, { id: 0, name: r.name, l, h, y, r: [X + r.r[0], Z + r.r[1], X + r.r[2], Z + r.r[3]], open: false, bare: !!r.bare, sink: 0, q: y + H + 0.012, sides: new Set(), next: new Set(), doors: [], tier: 9 }]));
  h.rooms.push(...own.values());
  W.rooms.push(...h.rooms);
  const list = [...runs(rooms, "h"), ...runs(rooms, "v")], parts = new Map(), holesOf = (r) => (o[r.dir]?.[r.line] || []).filter((q) => q[1] > r.from && q[1] < r.to).sort((p, q) => p[1] - q[1]);
  // Rooms joined by an arch open together, and what an arch joins with the yard is never dark.
  for (const r of list) for (const [type, , , q = {}] of holesOf(r)) {
    if ((q.sill ?? OPEN[type].sill) > 0.02 || !(type === "arch" || q.leaf === null || (type === "gate" && !q.lock))) continue;
    const p = own.get(r.before), t = own.get(r.after);
    if (p && t) { p.next.add(t); t.next.add(p); } else (p || t).bare = true;
  }
  const flood = (R) => { if (R.open) return; R.open = R.bare = true; R.next.forEach(flood); };
  h.rooms.filter((R) => R.bare).forEach(flood);
  for (const R of h.rooms) if (!R.open) R.id = W.part();
  const part = (r) => {
    // A wall between rooms that are only being built is one of its own, whatever stands in the same line: it is lower for a while.
    const fresh = [r.before, r.after].every((v) => !v || v.site), key = r.dir + r.chain + (fresh ? "+" : ""), go = r.dir === "h" ? X : Z;
    let n = parts.get(key);
    if (!n) { n = { id: W.part(), dir: r.dir, at: (r.dir === "h" ? Z : X) + r.line, now: y + H, high: y + H, from: go + r.from, to: go + r.to, spans: [], fresh }; parts.set(key, n); h.lines.push(n); }
    n.to = Math.max(n.to, go + r.to);
    if (!n.spans.includes(r)) { n.spans.push(r); r.th = r.before && r.after ? 0.08 : 0.12; for (const t of [r.before, r.after]) if (t) own.get(t).sides.add(n); }
    return n.id;
  };
  // Floors and the soft shadow along the walls.
  // wells: where one looks down from a gallery. sheet: the floor of a room belongs to another drawing, see city.js.
  const holes = o.flights.filter((f) => f.b === l).map(({ box: q }) => [q[0] - X, q[1] - Z, q[2] - X, q[3] - Z]).concat(o.wells || []);
  b.at(X, Z);
  for (const r of rooms) {
    const [m, hex] = r.floor || ["floor", 0xffffff], WOODEN = ["floor", "herring", "plank", "wood", "grain"];
    b.name = r.sheet || h.name;
    for (const [a, c, d, e] of carve(r.r, holes)) {
      const w = (d - a) / 2, k = (e - c) / 2;
      b.X = X + (a + d) / 2; b.Z = Z + (c + e) / 2;
      b.face(m, hex, [[-w, FLOOR, k], [w, FLOOR, k], [w, FLOOR, -k], [-w, FLOOR, -k]], 0, 2);
      if (l > 0) b.box("concrete", 0xb0aaa0, 0, -0.08, 0, w * 2, 0.17, k * 2);
    }
    const [a, c, d, e] = r.r, w = (d - a) / 2, k = (e - c) / 2;
    b.X = X + (a + d) / 2; b.Z = Z + (c + e) / 2;
    for (const [x, z, len, turn] of [[0, -k, w, 0], [0, k, w, Math.PI], [-w, 0, k, P2], [w, 0, k, -P2]]) {
      const q = [(a + d) / 2 + x - (z ? len : 0.5), (c + e) / 2 + z - (z ? 0.5 : len), (a + d) / 2 + x + (z ? len : 0.5), (c + e) / 2 + z + (z ? 0.5 : len)];
      if (!holes.some((g) => g[0] < q[2] && g[2] > q[0] && g[1] < q[3] && g[3] > q[1])) b.mark("edge", 0x000000, x - Math.sign(x) * 0.32, z - Math.sign(z) * 0.32, len * 2, 0.5, turn, 0.5, FLOOR + 0.012);
    }
    W.floors.push({ box: [X + a, Z + c, X + d, Z + e], y: y + FLOOR, inside: true, wood: WOODEN.includes(m) });
  }
  b.name = h.name;

  for (const r of list) {
    const id = part(r), outer = !r.before || !r.after, th = r.th, flat = r.dir === "h";
    // A big house grows wing by wing: every one of them may have a skin and a base of its own.
    const own2 = r.before || r.after, face = own2.skin || skin, foot = own2.base || base;
    const mat = (room) => (room ? room.wall || ["plaster", 0xffffff] : face), out = r.before ? 1 : -1, mid = (r.from + r.to) / 2;
    // One skin: front, top and, over an opening, the lower side.
    const slab = (a, c, y0, y1, ends) => {
      b.at(X, Z);
      b.X = X + (flat ? mid : r.line); b.Z = Z + (flat ? r.line : mid);
      a -= mid; c -= mid;
      const P = (t, y, n) => (flat ? [t, y, n] : [n, y, t]), ax = flat ? 0 : 2;
      // The top of a wall sinks with it, otherwise one looks into a hollow wall.
      b.on({ part: id, sinks: y0 ? 0 : 1 }, () => {
        for (const n of [-1, 1]) {
          const [m, hex] = mat(n < 0 ? r.before : r.after), go = flat ? n > 0 : n < 0, s = go ? a : c, e = go ? c : a;
          b.face(m, hex, [P(s, y0, n * th), P(e, y0, n * th), P(e, y1, n * th), P(s, y1, n * th)], ax, 1);
        }
        const q = flat ? 1 : -1;
        b.face("plain", TOP, [P(a, y1, q * th), P(c, y1, q * th), P(c, y1, -q * th), P(a, y1, -q * th)], 0, 2);
        if (y0 > 0) b.face("plain", trim, [P(a, y0, -q * th), P(c, y0, -q * th), P(c, y0, q * th), P(a, y0, q * th)], 0, 2, 0.6);
        for (const [t, e] of [[a, -1], [c, 1]]) if (ends) { const k = q * e; b.face("plain", TOP, [P(t, y0, k * th), P(t, y0, -k * th), P(t, y1, -k * th), P(t, y1, k * th)], flat ? 2 : 0, 1); }
      });
    };
    // Plinth outside, skirting inside.
    const strip = (a, c) => {
      if (c - a < 0.05) return;
      b.at(X + (flat ? (a + c) / 2 : r.line), Z + (flat ? r.line : (a + c) / 2), flat ? 0 : P2);
      for (const n of [-1, 1]) {
        const room = n < 0 ? r.before : r.after;
        if (room) { if (room.skirt !== 0) b.box("grain", room.skirt ?? trim, 0, FLOOR, n * (th + 0.015), c - a, 0.12, 0.03); }
        else if (o.plinth !== 0 && own2.plinth !== 0 && !l) b.box(foot[0], foot[1], 0, 0, n * (th + 0.03), c - a + 0.1, own2.plinth ?? o.plinth ?? 0.3, 0.07);
      }
    };
    const solid = (a, c, see) => { if (c - a > 0.02) W.walls.push({ see, l, house: h, line: h.lines.find((n) => n.id === id), ...(flat ? { x: X + (a + c) / 2, z: Z + r.line, hw: (c - a) / 2, hd: th } : { x: X + r.line, z: Z + (a + c) / 2, hw: th, hd: (c - a) / 2 }) }); };
    let at = r.from, low = r.from;
    for (const [type, c, w, q = {}] of holesOf(r)) {
      const kind = OPEN[type], a = c - w / 2, e = c + w / 2, sill = q.sill ?? kind.sill, top = kind.whole ? H : Math.min(H - 0.04, q.top ?? kind.top);
      if (a > at) { slab(at, a, 0, H, true); solid(at, a, false); }
      if (sill > 0) { slab(a, e, 0, sill); solid(a, e, sill); }
      if (top < H) slab(a, e, top, H);
      if (sill <= 0.02) { strip(low, a); low = e; }
      const wx = X + (flat ? c : r.line), wz = Z + (flat ? r.line : c), turn = flat ? 0 : P2;
      b.at(wx, wz, turn);
      b.on({ part: id }, () => kind.draw(b, { W, w, sill, top, th, out, outer: outer && !l, trim: own2.trim ?? trim, id, wx, wz, turn, H, a: own.get(r.before), b: own.get(r.after), ...q }));
      if (sill <= 0.02 && !l) W.openings.push({ x: wx, z: wz, along: flat });
      at = e;
    }
    if (r.to > at) { slab(at, r.to, 0, H, true); solid(at, r.to, false); }
    strip(low, r.to);
    // The dark hangs on the inside of every wall and sinks with it.
    for (const n of [-1, 1]) {
      const R = own.get(n < 0 ? r.before : r.after);
      if (!R?.id) continue;
      b.at(X + (flat ? mid : r.line), Z + (flat ? r.line : mid));
      const P = (t, y) => (flat ? [t, y, n * (th + DARK)] : [n * (th + DARK), y, t]), k = (r.to - r.from) / 2, go = (flat ? n > 0 : n < 0) ? 1 : -1;
      b.on({ room: R.id, veil: 1, part: id }, () => b.face("plain", 0, [P(-k * go, FLOOR), P(k * go, FLOOR), P(k * go, H + 0.006), P(-k * go, H + 0.006)], flat ? 0 : 2, 1)
        // The gap between the wall and its dark is closed on top.
        .face("plain", 0, (flat ? [[-k, 1], [k, 1], [k, 0], [-k, 0]] : [[k, 0], [k, 1], [-k, 1], [-k, 0]]).map(([t, far]) => { const q = (far === (n > 0 ? 1 : 0) ? th + DARK + 0.012 : th - 0.01) * n; return flat ? [t, H + 0.004, q] : [q, H + 0.004, t]; }), 0, 2)
        // So is its open end, where the next wall was lowered. Only this end can face the camera.
        .face("plain", 0, (flat ? [[1, 0], [0, 0], [0, 1], [1, 1]] : [[0, 0], [1, 0], [1, 1], [0, 1]]).map(([far, up]) => { const q = (far === (n > 0 ? 1 : 0) ? th + DARK + 0.012 : th - 0.01) * n, y = up ? H + 0.004 : FLOOR; return flat ? [k, y, q] : [q, y, k]; }), flat ? 2 : 0, 1));
    }
  }
  for (const [r, R] of own) if (R.id) {
    const [a, c, d, e] = r.r, w = (d - a) / 2, k = (e - c) / 2;
    b.at(X + (a + d) / 2, Z + (c + e) / 2).on({ room: R.id, veil: 1, part: 0 }, () => { for (const t of [FLOOR + 0.03, H + 0.012]) b.face("plain", 0, [[-w, t, k], [w, t, k], [w, t, -k], [-w, t, -k]], 0, 2); });
  }
  // Posts close the corners. Each belongs to the wall that stays up longer.
  const has = (x, z) => rooms.some((r) => x > r.r[0] && x < r.r[2] && z > r.r[1] && z < r.r[3]);
  for (const key of new Set(rooms.flatMap(({ r }) => [[r[0], r[1]], [r[2], r[1]], [r[0], r[3]], [r[2], r[3]]].map(String)))) {
    const [x, z] = key.split(",").map(Number), q = [[-1, -1], [1, -1], [-1, 1], [1, 1]].filter(([a, c]) => has(x + a * 0.05, z + c * 0.05)), own3 = rooms.filter((v) => (v.r[0] === x || v.r[2] === x) && (v.r[1] === z || v.r[3] === z)), post = own3.find((v) => v.post)?.post || o.post;
    if (q.length !== 1 && q.length !== 3) continue;
    const west = q.length === 1 && q[0][0] === 1 && q[0][1] === -1, r = list.find((l) => (west ? l.dir === "v" && l.line === x && l.from <= z && l.to >= z : l.dir === "h" && l.line === z && l.from <= x && l.to >= x));
    b.at(X + x, Z + z).on({ part: part(r) }, () => b.box(post?.[0] || "grain", post?.[1] ?? trim, 0, 0, 0, post?.[2] || 0.32, H, post?.[2] || 0.32));
  }
  // Stairs that start here, and the holes of those that end here.
  for (const f of o.flights) {
    // Left and right as seen by somebody who looks up the stairs.
    const beside = (r, k) => (k ? X : Z) + r.r[1 - k] < f.box[3 - k] - 0.1 && (k ? X : Z) + r.r[3 - k] > f.box[1 - k] + 0.1;
    const near = (v, k) => rooms.some((r) => beside(r, k) && (Math.abs((k ? Z : X) + r.r[k] - v) < 0.24 || Math.abs((k ? Z : X) + r.r[k + 2] - v) < 0.24)), side = f.dz ? 0 : 1, lo = near(f.box[side], side), hi = near(f.box[side + 2], side), plain = f.dz < 0 || f.dx > 0;
    const walls = { left: plain ? lo : hi, right: plain ? hi : lo, foot: f.dz ? near(f.z0, 1) : near(f.x0, 0) }, R = W.roomAt(f.x0 + f.dx * f.run * 0.5, f.z0 + f.dz * f.run * 0.5);
    if (f.draw) { if (f.a === l) b.on({ room: R?.id || 0, tall: true }, () => f.draw(W, f)); continue; }
    if (f.a === l) b.on({ room: R?.id || 0, tall: true }, () => steps(W, f, true, walls));
    if (f.b === l) b.on({ room: R?.id || 0 }, () => {
      guard(W, f, walls);
      if (f.a >= 0) return;
      // Down into the cellar: a shaft with steps, seen from above.
      steps(W, f, false, walls);
      const w = (f.box[2] - f.box[0]) / 2, k = (f.box[3] - f.box[1]) / 2, d = f.y0 - b.base;
      b.at(f.box[0] + w, f.box[1] + k);
      b.face("rock", 0x8a847c, [[-w, d, -k], [w, d, -k], [w, FLOOR, -k], [-w, FLOOR, -k]], 0, 1, 0.8).face("rock", 0x8a847c, [[-w, d, k], [-w, d, -k], [-w, FLOOR, -k], [-w, FLOOR, k]], 2, 1, 0.7).face("plain", 0x050505, [[-w, d, k], [w, d, k], [w, d, -k], [-w, d, -k]], 0, 2);
    });
  }
  if (!l) {
    const top = (name, box, draw, near) => { const q = { name: name + o.id, box, shown: 1, high: 0, near }; h.tops.push(q); b.on({ name: q.name }, () => { b.at(X, Z); q.high = draw(); }); };
    if (o.roof) top("roof:", h.box, () => H + roof(b, { x0, z0, x1, z1, H, skin, trim, ...o.roof }));
    for (const q of o.roofs || []) top("roof:" + q.id + ":", [X + q.r[0], Z + q.r[1], X + q.r[2], Z + q.r[3]], () => q.draw(b), q.near);
    for (const [i, p] of (o.porches || []).entries()) porch(W, b, h, { X, Z, trim, ...p }, (box, draw) => top("porch" + i + ":", box, draw));
  }
  W.chart.push({ t: "house", l, house: h, hex: o.map || "#8a6f5c" });
  o.inside?.((name, x, z, turn, q) => W.put(name, X + x, Z + z, turn, q), (kind, x, z, q) => W.foe(kind, X + x, Z + z, q));
  [W.l, W.level, b.base, b.name, b.split] = old;
  return h;
}

const frame = (b, o, y0, y1) => {
  const d = o.th * 2 + 0.08, m = o.metal ? "metal" : "grain";
  for (const s of [-1, 1]) b.box(m, o.trim, s * (o.w / 2 + 0.03), y0, 0, 0.1, y1 - y0, d);
  b.box(m, o.trim, 0, y1 - 0.02, 0, o.w + 0.2, 0.1, d + 0.03);
};
const OPEN = {
  window: { sill: 0.88, top: 2.05, draw: windowIn },
  shop: { sill: 0.35, top: 2.3, draw: windowIn },
  high: { sill: 1.5, top: 2.1, draw: windowIn },
  door: { sill: 0, top: 2.12, draw: doorIn },
  // Where a wall has fallen: what is left of it on both sides, and nothing over it.
  breach: { sill: 0, whole: true, draw: breachIn },
  arch: { sill: 0, top: 2.2, draw(b, o) { frame(b, o, 0, o.top); b.box(o.metal ? "*metal" : "grain", o.metal ? 0x4e585b : 0x7c6a58, 0, 0, 0, o.w, FLOOR + 0.012, o.th * 2 + 0.06); } },
  gate: { sill: 0, top: 2.42, draw: gateIn },
};
function breachIn(b, o) {
  const { w, H } = o, n = Math.round(w / 0.17);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (w * (i + 0.5)) / n, u = Math.abs(x) / (w / 2), h = H * Math.max(0.05, (u - 0.32) / 0.68) ** 1.25 * (0.75 + rand() * 0.3);
    b.box("wood", [0xd8c4a8, 0xbfa88c, 0xc9b498][i % 3], x, 0, (rand() - 0.5) * 0.06, w / n - 0.015, Math.max(0.1, h), 0.09, (rand() - 0.5) * 0.05, 0, (rand() - 0.5) * 0.07);
  }
  for (let i = 0; i < 5; i++) b.box("wood", [0xc9b498, 0xa8927a][i % 2], (rand() - 0.5) * w * 0.8, 0.01 + i * 0.012, o.out * (0.4 + rand() * 0.7), 0.16, 0.04, 0.9 + rand() * 0.6, 0, rand() * 3, 0);
}
function windowIn(b, o) {
  const { w, sill, top, out, trim } = o, h = top - sill, bars = o.bars ?? (sill < 0.5 ? Math.max(1, Math.round(w / 1.1)) : w > 1.7 ? 3 : 2), m = o.metal ? "metal" : "grain";
  frame(b, o, sill, top);
  b.box(m, trim, 0, sill - 0.05, out * 0.05, w + 0.26, 0.07, o.th * 2 + 0.2);
  for (let i = 1; i < bars; i++) b.box(m, trim, -w / 2 + (w * i) / bars, sill, 0, 0.05, h, 0.07);
  if (sill >= 0.5) b.box(m, trim, 0, sill + h * 0.62, 0, w, 0.05, 0.07);
  if (o.lit) b.box("!plain", o.lit, 0, sill, -out * 0.03, w, h, 0.01);
  if (o.glass !== null && !o.broken) b.glass(0, sill, 0, w, h, 0, o.glass ?? 0xbfe0e6, 0.26);
  else for (let i = 0; i < bars; i++) { const x = -w / 2 + (w * (i + 0.5)) / bars, q = w / bars / 2; b.pane(0xd6ecf0, 0.35, [[x - q, sill, 0], [x + q, sill, 0], [x + q * (rand() - 0.2), sill + h * (0.2 + rand() * 0.3), 0]]).pane(0xd6ecf0, 0.35, [[x - q, sill, 0], [x - q * 0.3, sill + h * 0.4, 0], [x - q, sill + h * (0.5 + rand() * 0.4), 0]]); }
  if (o.board) for (let i = 0; i < 3; i++) b.box("wood", 0xe6cfae, (rand() - 0.5) * 0.1, sill + 0.12 + i * h * 0.31, out * (o.th + 0.09), w + 0.35, 0.17, 0.04, 0, 0, (rand() - 0.5) * 0.24);
  if (o.shutter !== undefined) for (const s of [-1, 1]) {
    const x = s * (w / 2 + 0.29), z = out * (o.th + 0.05);
    b.box("grain", o.shutter, x, sill, z, 0.38, h, 0.04);
    for (let i = 0; i < 7; i++) b.box("grain", o.shutter, x, sill + 0.09 + (i * (h - 0.2)) / 7, z + out * 0.025, 0.28, 0.05, 0.03, 0.5 * out);
    for (const y of [sill, top - 0.08]) b.box("grain", o.shutter, x, y, z + out * 0.02, 0.38, 0.08, 0.05);
  }
  if (o.flowers) {
    b.box("wood", 0xd9b48c, 0, sill - 0.3, out * (o.th + 0.18), w + 0.1, 0.22, 0.26).box("dirt", 0x9a8a80, 0, sill - 0.1, out * (o.th + 0.18), w, 0.03, 0.18);
    for (let i = 0; i < w * 4; i++) b.plant("bloom", o.flowers[i % o.flowers.length], -w / 2 + (i + 0.5) / 4, out * (o.th + 0.18), 0.42, 0.34, rand() * 3, 2, 0.2, sill - 0.09);
  }
  // Curtains hang in the room and are as dark as it is.
  if (o.curtain !== undefined) b.on({ hung: 1, room: (out > 0 ? o.a : o.b)?.id || 0 }, () => {
    const z = -out * (o.th + 0.09), y = Math.max(0.12, sill - 0.25);
    b.rod("*metal", 0xa58f68, -w / 2 - 0.3, top + 0.12, z, w / 2 + 0.3, top + 0.12, z, 0.018, 5);
    for (const s of [-1, 1]) b.soft("drape", o.curtain, s * (w / 2 - 0.02), y, z, 0.42, top + 0.1 - y, 0.09, 0.03);
  });
  b.on({ hung: 1 }, () => {
    if (o.awning) {
      const n = Math.round((w + 0.5) / 0.4), [c1, c2] = o.awning, y = top + 0.22;
      for (let i = 0; i < n; i++) { const x = -(w + 0.5) / 2 + ((i + 0.5) * (w + 0.5)) / n, q = (w + 0.5) / n; b.box("canvas", i % 2 ? c1 : c2, x, y - 0.27, out * (o.th + 0.44), q, 0.04, 0.98, out * 0.42).box("canvas", i % 2 ? c1 : c2, x, y - 0.61, out * (o.th + 0.88), q, 0.2, 0.03); }
    }
    if (o.sign) b.box("metal", 0x5a5f62, 0, o.signY ?? top + 0.06, out * (o.th + 0.06), o.signW + 0.12, o.signW / 5.12 + 0.12, 0.08).sign(o.sign, 0, (o.signY ?? top + 0.06) + 0.06, out * (o.th + 0.105), o.signW, undefined, out > 0 ? 0 : Math.PI);
  });
}

// Swinging leaves are separate meshes with the hinge at their left edge.
const LEAF = {
  wood(b, w, hex) {
    b.box("grain", hex, w / 2, 0.03, 0, w, 2.05, 0.05);
    for (const n of [-1, 1]) { for (const [y, h] of [[0.18, 0.72], [1.05, 0.88]]) b.box("grain", hex, w / 2, y, n * 0.03, w - 0.3, h, 0.02); b.ball("*metal", 0xd0b070, w - 0.1, 1.02, n * 0.07, 0.035); }
  },
  plank(b, w, hex) {
    b.box("plank", hex, w / 2, 0.03, 0, w, 2.05, 0.06);
    for (const n of [-1, 1]) { for (const y of [0.25, 1.6]) b.box("wood", hex, w / 2, y, n * 0.045, w - 0.06, 0.16, 0.03); b.bar("wood", hex, 0.1, 0.42, n * 0.045, w - 0.1, 1.6, n * 0.045, 0.03, 0.14); b.box("*metal", 0x5a5450, w - 0.12, 0.95, n * 0.08, 0.03, 0.22, 0.04); }
  },
  glass(b, w, hex) {
    for (const x of [0.05, w - 0.05]) b.box("metal", hex, x, 0.03, 0, 0.1, 2.05, 0.05);
    for (const [y, h] of [[0.03, 0.24], [1.98, 0.1]]) b.box("metal", hex, w / 2, y, 0, w - 0.1, h, 0.05);
    b.glass(w / 2, 0.27, 0, w - 0.2, 1.71, 0, 0xbfe0e6, 0.24);
    for (const n of [-1, 1]) b.rod("*metal", 0xc8ccd0, 0.12, 1.05, n * 0.07, w - 0.12, 1.05, n * 0.07, 0.022, 6);
  },
  metal(b, w, hex) {
    b.box("metal", hex, w / 2, 0.03, 0, w, 2.05, 0.06);
    for (const n of [-1, 1]) { b.box("metal", hex, w / 2, 0.15, n * 0.035, w - 0.2, 0.75, 0.02).box("metal", hex, w / 2, 1.1, n * 0.035, w - 0.2, 0.78, 0.02).box("*metal", 0x3a3c3e, w - 0.12, 0.95, n * 0.07, 0.05, 0.2, 0.06); }
  },
  ward(b, w, hex) {
    b.box("*plain", hex, w / 2, 0.03, 0, w, 1.12, 0.05).box("*plain", hex, w / 2, 1.8, 0, w, 0.28, 0.05).box("*plain", hex, 0.17, 1.15, 0, 0.34, 0.65, 0.05).box("*plain", hex, w - 0.17, 1.15, 0, 0.34, 0.65, 0.05).glass(w / 2, 1.15, 0, w - 0.68, 0.65, 0, 0xcfe8e6, 0.3);
    for (const n of [-1, 1]) b.box("*metal", 0xc8ced0, w / 2, 0.05, n * 0.03, w - 0.06, 0.28, 0.015).rod("*metal", 0xc8ccd0, w - 0.22, 1, n * 0.07, w - 0.07, 1, n * 0.07, 0.02, 6);
  },
  bars(b, w) {
    for (const y of [0.05, 1.05, 2.02]) b.box("*metal", 0x4a5054, w / 2, y, 0, w, 0.07, 0.05);
    for (let i = 0; i <= 7; i++) b.rod("*metal", 0x6a7276, 0.03 + ((w - 0.06) * i) / 7, 0.05, 0, 0.03 + ((w - 0.06) * i) / 7, 2.05, 0, 0.022, 6);
    b.box("*metal", 0x3a3c3e, w - 0.14, 0.95, 0, 0.18, 0.22, 0.1);
  },
  // Half of a garage gate, and a shutter that rolls up.
  gate(b, w, hex, trim = 0x6a5a50) {
    b.box("plank", hex, w / 2, 0.03, 0, w, 2.2, 0.07);
    for (const y of [0.08, 1.98]) b.box("grain", trim, w / 2, y, 0, w, 0.18, 0.12);
    for (const x of [0.09, w - 0.09]) b.box("grain", trim, x, 0.03, 0, 0.18, 2.2, 0.12);
    b.bar("grain", trim, 0.12, 0.2, 0, w - 0.12, 2.05, 0, 0.11, 0.15);
  },
  // Half of a sliding door of steel, its edge striped, and a round door as thick as a fist is long.
  slide(b, w, hex) {
    b.box("*metal", hex, w / 2, 0.03, 0, w, 2.06, 0.09);
    for (const n of [-1, 1]) {
      b.box("*metal", 0x2a2f31, w / 2, 0.5, n * 0.047, w - 0.16, 0.05, 0.01).box("*metal", 0x2a2f31, w / 2, 1.56, n * 0.047, w - 0.16, 0.05, 0.01).box("*metal", hex, w / 2 - 0.03, 0.62, n * 0.05, w - 0.24, 0.86, 0.02);
      for (let i = 0; i < 9; i++) b.box("*plain", i % 2 ? 0x16181a : 0xe0b02c, w - 0.05, 0.05 + i * 0.226, n * 0.05, 0.09, 0.226, 0.012);
    }
  },
  vault(b, w, hex) {
    const c = [w / 2, 1.2, 0], r = w / 2 - 0.04, P = Math.PI;
    b.cyl("*metal", hex, c[0], c[1] - 0.17, 0, r, 0.34, 34, r, P / 2).ring("*metal", 0x9aa6aa, c[0], c[1], 0.17, r - 0.06, 0.045, P / 2, 0, 0, 34, 6);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * P; b.cyl("*metal", 0xc8d0d2, c[0] + Math.cos(a) * (r - 0.18), c[1] + Math.sin(a) * (r - 0.18) - 0.03, 0.19, 0.055, 0.06, 9, 0.05, P / 2); }
    // The wheel, its spokes, and the bolts that go into the frame.
    b.ring("*metal", 0xd8a838, c[0], c[1], 0.36, 0.42, 0.035, P / 2, 0, 0, 26, 7).cyl("*metal", 0x8a9294, c[0], c[1] - 0.12, 0.26, 0.1, 0.24, 12, 0.08, P / 2);
    for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.3; b.rod("*metal", 0xd8a838, c[0], c[1], 0.36, c[0] + Math.cos(a) * 0.42, c[1] + Math.sin(a) * 0.42, 0.36, 0.022, 6); }
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.52; b.rod("*metal", 0xc8d0d2, c[0] + Math.cos(a) * (r - 0.3), c[1] + Math.sin(a) * (r - 0.3), 0.21, c[0] + Math.cos(a) * (r + 0.02), c[1] + Math.sin(a) * (r + 0.02), 0.21, 0.04, 7); }
    b.box("*metal", 0x4a5256, 0.02, 0.5, 0.02, 0.2, 0.34, 0.46).box("*metal", 0x4a5256, 0.02, 1.56, 0.02, 0.2, 0.34, 0.46);
  },
  roll(b, w, hex) {
    for (let i = 0; i < 13; i++) b.box("metal", i % 2 ? hex : 0xc4c8ca, w / 2, 0.03 + i * 0.205, 0, w, 0.2, 0.05 + (i % 2) * 0.015);
    b.box("*metal", 0x3a3e40, w / 2, 0.1, 0.06, 0.4, 0.06, 0.05);
  },
};
export function hinge(W, x, z, turn, w, type, hex, id = 0, y = W.batch.base) {
  const b = new Batch();
  b.at(0, 0).on({ part: id }, () => LEAF[type](b, w, hex));
  return W.own(b.mesh(), x, y, z, turn);
}
const doorId = (W, x, z) => [W.l, Math.round(x * 4), Math.round(z * 4)].join(":");
function hang(W, o, leaves, more = {}) {
  const { wx, wz, turn, w, a, b, id } = o, d = { id: doorId(W, wx, wz), x: wx, z: wz, turn, leaves, w, a, b, h: W.level, l: W.l, y: W.batch.base, part: id, now: 0, to: 0, free: false, still: true, lock: o.lock || null, ...more };
  W.doors.push(d);
  for (const R of [a, b]) R?.doors.push(d);
  return d;
}
// What keeps a door shut, on the side people come from: boards for the crowbar, a grille with a lock
// for the saw.
export function bolt(W, d) {
  // What a card opens needs no boards: a reader hangs beside it, see circuit.js.
  if (d.lock !== "bar" && d.lock !== "saw") return;
  const b = new Batch(), w = d.w + 0.24, before = d.a?.tier || 0, after = d.b?.tier || 0, old = [W.l, W.level];
  b.at(0, 0);
  for (const s of [-1, 1]) {
    if (s < 0 ? before > after : after > before) continue;
    const z = s * 0.2;
    // In a dark room they are dark as well.
    b.on({ part: d.part, hung: 1, room: (s < 0 ? d.a : d.b)?.id || 0 }, () => {
      if (d.lock === "saw") {
        for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) b.box("*metal", 0x3a4246, x, 0.05, z, 0.1, 2.15, 0.07);
        for (const y of [0.25, 1.05, 1.9]) b.box("*metal", 0x4a5256, 0, y, z, w - 0.1, 0.09, 0.06);
        const n = Math.round(w / 0.17);
        for (let i = 1; i < n; i++) b.rod("*metal", 0x7a868a, -w / 2 + (w * i) / n, 0.08, z, -w / 2 + (w * i) / n, 2.16, z, 0.022, 6);
        b.box("*plain", 0xb8382c, 0, 0.98, z + s * 0.06, 0.24, 0.26, 0.09).ring("*metal", 0xc8ced0, 0, 1.27, z + s * 0.06, 0.08, 0.022, P2, 0, 0, 12, 5).box("plain", 0x14181a, 0, 1.06, z + s * 0.108, 0.04, 0.09, 0.005);
      } else for (const [y, r, k] of [[0.42, 0.1, 0], [1.02, -0.14, 1], [1.55, 0.07, 2]]) { b.box("wood", [0xe6cfae, 0xd0b088, 0xdcc09a][k], (rand() - 0.5) * 0.06, y, z, w + 0.1, 0.2, 0.05, 0, 0, r); for (const x of [-w / 2 + 0.06, w / 2 - 0.06]) for (const t of [0.05, 0.14]) b.cyl("*metal", 0x4a4e50, x, y + t + x * Math.sin(r), z + s * 0.028, 0.017, 0.012, 6, 0.017, P2); }
    });
  }
  [W.l, W.level] = [d.l, d.h];
  d.guard = W.own(b.mesh(), d.x, d.y, d.z, d.turn);
  [W.l, W.level] = old;
}
function doorIn(b, o) {
  const { W, w, out, wx, wz, turn, id } = o, y = b.base;
  frame(b, o, 0, o.top);
  b.box(o.metal ? "metal" : "wood", 0xb09a80, 0, 0, 0, w, FLOOR + 0.014, o.th * 2 + 0.1);
  if (o.outer) {
    if (o.step !== 0) b.box("concrete", 0xd8d2c8, 0, 0, out * (o.th + 0.3), w + 0.5, 0.07, 0.5);
    if (o.mat !== 0) b.box("fabric", 0x6a5444, 0, 0.07, out * (o.th + 0.32), w * 0.7, 0.02, 0.36);
    if (o.light) b.on({ hung: 1 }, () => b.box("metal", 0x3a3c3e, 0, o.top + 0.18, out * (o.th + 0.1), 0.16, 0.2, 0.12).box("!plain", 0xffd89a, 0, o.top + 0.1, out * (o.th + 0.14), 0.12, 0.12, 0.12));
    if (o.canopy !== undefined) b.on({ hung: 1 }, () => { b.box("metal", o.canopy, 0, o.top + 0.3, out * (o.th + 0.45), w + 0.7, 0.06, 1, out * 0.16); for (const s of [-1, 1]) b.bar("metal", 0x4a4e50, s * (w / 2 + 0.2), o.top - 0.1, out * o.th, s * (w / 2 + 0.2), o.top + 0.27, out * (o.th + 0.8), 0.04); });
  }
  if (o.sign) {
    const side = o.signSide ?? (out || 1), h = o.signH ?? o.signW / shape(o.sign), y = o.signY ?? o.top + 0.12;
    b.on({ hung: 1 }, () => b.box("metal", 0x5a5f62, 0, y, side * (o.th + 0.05), o.signW + 0.08, h + 0.08, 0.06).sign(o.sign, 0, y + 0.04, side * (o.th + 0.09), o.signW, h, side > 0 ? 0 : Math.PI));
  }
  if (o.leaf === null) return;
  const type = o.leaf || "wood", hex = o.hex ?? 0xa9825c, both = type === "slide" || (type !== "vault" && w > 1.7), lw = both ? w / 2 - 0.01 : w - 0.02, c = Math.cos(turn), s = Math.sin(turn), leaves = [];
  for (const side of both ? [-1, 1] : [o.right ? 1 : -1]) {
    const g = hinge(W, wx + side * (w / 2 - 0.01) * c, wz - side * (w / 2 - 0.01) * s, turn + (side > 0 ? Math.PI : 0), lw, type, hex, id, y);
    leaves.push({ g, home: g.rotation.y, side });
  }
  // Leaves that slide go apart along the wall.
  if (type === "slide") for (const l of leaves) l.way = [l.side * c * (lw - 0.06), -l.side * s * (lw - 0.06), l.g.position.x, l.g.position.z];
  hang(W, o, leaves, { see: type === "glass" || type === "bars", ...(o.wide && { wide: o.wide, near: o.near, side: o.side }), ...(type === "slide" ? { slide: true } : {}), ...(type === "vault" ? { wide: 1.9, slow: 1.1, side: -(o.swing || 1) } : {}) });
}
function gateIn(b, o) {
  const { w, top, out, W, wx, wz, turn, id } = o;
  frame(b, o, 0, top);
  b.box("concrete", 0xb8b2a8, 0, 0, 0, w, FLOOR + 0.012, o.th * 2 + 0.1);
  if (o.sign) {
    const h = o.signH ?? o.signW / shape(o.sign), y = o.signY ?? top + 0.12;
    b.on({ hung: 1 }, () => b.box("metal", 0x3a3e40, 0, y, out * (o.th + 0.06), o.signW + 0.2, h + 0.1, 0.08).sign(o.sign, 0, y + 0.05, out * (o.th + 0.11), o.signW, h, out > 0 ? 0 : Math.PI));
  }
  if (o.lock) {
    // Shut: two leaves that swing out, or a shutter that slides up.
    const c = Math.cos(turn), n = Math.sin(turn), leaves = [];
    for (const side of o.roll ? [-1] : [-1, 1]) {
      const g = hinge(W, wx + side * (w / 2 - 0.02) * c, wz - side * (w / 2 - 0.02) * n, turn + (side > 0 ? Math.PI : 0), o.roll ? w - 0.04 : w / 2 - 0.03, o.roll ? "roll" : "gate", o.roll ? 0x9aa4a8 : o.hex, id);
      leaves.push({ g, home: g.rotation.y, side });
    }
    hang(W, o, leaves, { roll: !!o.roll, wide: 1.75, side: out });
    return;
  }
  if (o.roll) {
    b.on({ hung: 1 }, () => { b.cyl("sheet", 0xb8bec0, 0, top - 0.32, -out * 0.28, 0.17, w + 0.1, 10, 0.17, 0, 0, Math.PI / 2); for (let i = 0; i < 4; i++) b.box("metal", i % 2 ? 0xa8aeb0 : 0xc4c8ca, 0, top - 0.12 - i * 0.12, -out * 0.02, w - 0.06, 0.115, 0.05); });
    for (const s of [-1, 1]) b.box("metal", 0x6a7072, s * (w / 2 - 0.02), 0, -out * 0.14, 0.08, top, 0.1);
    return;
  }
  // Big leaves stand wide open against the outer wall.
  const lw = w / 2;
  for (const s of [-1, 1]) {
    const a = o.swing ?? 2.5, dx = Math.cos(Math.PI - a), x = s * (w / 2 + 0.06), z = out * (o.th + 0.06);
    b.frame(x, 0.04, z, 0, s > 0 ? -out * (Math.PI - a) : Math.PI + out * (Math.PI - a), 0, () => {
      b.box("plank", o.hex, lw / 2, 0, 0, lw, top - 0.06, 0.07);
      for (const y of [0.06, top - 0.3]) b.box("grain", o.trim, lw / 2, y, 0, lw, 0.18, 0.12);
      for (const q of [0.09, lw - 0.09]) b.box("grain", o.trim, q, 0, 0, 0.18, top - 0.06, 0.12);
      b.bar("grain", o.trim, 0.12, 0.2, 0, lw - 0.12, top - 0.2, 0, 0.11, 0.15);
    });
    const c = Math.cos(turn), n = Math.sin(turn), mx = x + s * dx * lw * 0.5, mz = z + out * Math.sin(Math.PI - a) * lw * 0.5;
    W.solids.push({ x: wx + mx * c + mz * n, z: wz - mx * n + mz * c, hw: Math.abs(dx * lw * 0.5 * c) + Math.abs(Math.sin(a) * lw * 0.5 * n) + 0.06, hd: Math.abs(dx * lw * 0.5 * n) + Math.abs(Math.sin(a) * lw * 0.5 * c) + 0.06, tall: true });
  }
}

// A window of an upper floor: lit, dark, boarded or broken, some with a balcony.
function windowUp(b, o, x, z, w, side, f, i) {
  const r = rand(), t = o.trim, dark = 0x222c33;
  b.box(r < 0.16 && o.lit !== 0 ? "!plain" : "*plain", r < 0.16 && o.lit !== 0 ? 0xe8b468 : r < 0.3 ? 0x12171a : dark, x, 0.85, z - 0.14, w, 1.3, 0.02);
  for (const s of [-1, 0, 1]) b.box("grain", t, x + s * (w / 2 - (s ? 0.03 : 0)), 0.85, z - 0.09, 0.07, 1.3, 0.06);
  b.box("grain", t, x, 0.83, z - 0.09, w, 0.06, 0.06).box("grain", t, x, 2.1, z - 0.09, w, 0.06, 0.06).box("concrete", 0xd8d2c8, x, 0.78, z + 0.05, w + 0.2, 0.07, 0.22);
  if (r > 0.3 && r < 0.62) { const c = [0xc8a878, 0xa8b8a0, 0xc88a7a, 0xd8d0c0][Math.floor(rand() * 4)]; for (const s of [-1, 1]) b.box("drape", c, x + s * w * 0.32, 0.88, z - 0.12, w * 0.28, 1.22, 0.02); }
  if (r > 0.86) for (let k = 0; k < 3; k++) b.box("wood", 0xd8c0a0, x, 1 + k * 0.38, z + 0.02, w + 0.3, 0.17, 0.04, 0, 0, (rand() - 0.5) * 0.2);
  if (r > 0.2 && r < 0.27) b.smear("soot", 0xffffff, x, 1.7, z + 0.012, w * 1.5, 1.6, 0, 0.85);
  if (o.balcony?.(side, f, i)) {
    b.box("concrete", 0xc0bab0, x, 0.02, z + 0.5, w + 0.9, 0.12, 1.05).box("*metal", 0x5a6266, x, 1, z + 1, w + 0.9, 0.05, 0.05);
    for (const s of [-1, 1]) b.box("*metal", 0x5a6266, x + s * (w / 2 + 0.42), 1, z + 0.5, 0.05, 0.05, 1);
    if (rand() < 0.5) { b.box("sheet", [0x9ab0a8, 0xb89a80, 0x8a9aa8][Math.floor(rand() * 3)], x, 0.14, z + 1, w + 0.86, 0.84, 0.03); for (const s of [-1, 1]) b.box("sheet", 0x9ab0a8, x + s * (w / 2 + 0.42), 0.14, z + 0.5, 0.03, 0.84, 0.98); }
    else for (let k = 0; k <= 9; k++) b.box("*metal", 0x5a6266, x - w / 2 - 0.42 + (k * (w + 0.84)) / 9, 0.14, z + 1, 0.025, 0.86, 0.025);
    if (rand() < 0.45) b.card("clothes", 0xffffff, x, 1.05, z + 0.8, w * 0.95, 0.75, 0, { sway: 0.4 });
    if (rand() < 0.4) for (let k = 0; k < 4; k++) b.plant("bloom", [0xe88aa0, 0xf0e4c0][k % 2], x - w * 0.3 + k * 0.2, z + 0.92, 0.4, 0.34, rand() * 3, 1, 0.2, 0.98);
  }
}

// All roofs are drawn in the frame of the house. Returns how far they rise above the walls.
function roof(b, o) {
  const { x0, z0, x1, z1, H, skin, trim } = o, [m, hex] = o.mat || ["shingle", 0xd8d2cc], v = o.over ?? 0.45, X = b.X, Z = b.Z, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  b.X = X + cx; b.Z = Z + cz;
  const W = (x1 - x0) / 2, D = (z1 - z0) / 2, along = o.axis !== "z", L = (along ? W : D) + v, S = along ? D : W, rise = o.rise ?? S * 0.62, t = 0.1;
  // `P` puts the ridge along x or along z.
  const P = (l, y, s) => (along ? [l, y, s] : [s, y, l]), ua = along ? 0 : 2, va = along ? 2 : 0;
  const slope = (s0, y0, s1, y1, mat = m, col = hex) => {
    // From the eave (s0, y0) up to (s1, y1).
    const q = s0 > s1 ? 1 : -1, go = along ? q : -q, up = -q;
    b.face(mat, col, [P(-L * go, y0 + t, s0), P(L * go, y0 + t, s0), P(L * go, y1 + t, s1), P(-L * go, y1 + t, s1)], ua, va, 1, up);
    b.face("plank", 0x8a7460, [P(L * go, y0, s0), P(-L * go, y0, s0), P(-L * go, y1, s1), P(L * go, y1, s1)], ua, va, 0.6);
    for (const e of [-1, 1]) b.bar("grain", trim, ...P(e * (L - 0.03), y0 + 0.03, s0), ...P(e * (L - 0.03), y1 + 0.03, s1), 0.07, 0.2);
    return b.bar("grain", trim, ...P(-L, y0 + 0.02, s0), ...P(L, y0 + 0.02, s0), 0.07, 0.17);
  };
  const end = (pts) => { for (const e of [-1, 1]) { const l = e * (L - v + 0.12), r = (along ? e < 0 : e > 0) ? [...pts].reverse() : pts; b.face(skin[0], skin[1], r.map(([s, y]) => P(l, y, s)), along ? 2 : 0, 1); } };
  if (o.type === "flat") {
    const q = o.wall ?? 0.42;
    b.box("concrete", 0xc8c2b8, 0, H, 0, W * 2 + 0.3, 0.14, D * 2 + 0.3).face(o.deck || "gravel", o.deckHex ?? 0xb8b0a8, [[-W, H + 0.15, D], [W, H + 0.15, D], [W, H + 0.15, -D], [-W, H + 0.15, -D]], 0, 2);
    for (const e of [-1, 1]) {
      b.box(skin[0], skin[1], 0, H, e * (D + 0.04), W * 2 + 0.3, q + 0.14, 0.22).box(skin[0], skin[1], e * (W + 0.04), H, 0, 0.22, q + 0.14, D * 2 - 0.14);
      b.box("metal", trim, 0, H + q + 0.14, e * (D + 0.04), W * 2 + 0.42, 0.06, 0.34).box("metal", trim, e * (W + 0.04), H + q + 0.14, 0, 0.34, 0.06, D * 2 - 0.2);
      b.mark("edge", 0x000000, 0, e * (D - 0.35), W * 2, 0.7, e > 0 ? Math.PI : 0, 0.5, H + 0.165).mark("edge", 0x000000, e * (W - 0.35), 0, D * 2, 0.7, e > 0 ? -Math.PI / 2 : Math.PI / 2, 0.5, H + 0.165);
    }
    b.frame(0, H + 0.15, 0, 0, 0, 0, () => o.top?.(b, W, D));
    b.X = X; b.Z = Z;
    return q + 0.14;
  }
  if (o.draw) {
    const high = o.draw(b, W, D);
    b.X = X; b.Z = Z;
    return high;
  }
  if (o.type === "floors") {
    // Upper floors with windows, balconies and a flat roof. They vanish together when somebody is below.
    const n = o.floors || 1, h = 2.7, gone = o.gone || (() => false);
    for (let f = 0; f < n; f++) {
      const y = H + f * h;
      for (const [len, dep, turn, side] of [[W * 2, D, 0, "s"], [W * 2, D, Math.PI, "n"], [D * 2, W, Math.PI / 2, "e"], [D * 2, W, -Math.PI / 2, "w"]]) b.frame(0, y, 0, 0, turn, 0, () => {
        const z = dep + 0.02, bays = side === "s" ? o.bays || Math.round(len / 2.6) : Math.round(len / 2.8), q = len / bays;
        for (let i = 0; i < bays; i++) {
          const x = -len / 2 + q * (i + 0.5), wide = Math.min(1.5, q * 0.56), blind = side === "n" || side === "w" || (side === "e" && i % 2 === 1);
          if (gone(side, f, i)) continue;
          if (blind) { b.box(skin[0], skin[1], x, 0, z - 0.1, q, h, 0.2); continue; }
          b.box(skin[0], skin[1], x, 0, z - 0.1, q, 0.85, 0.2).box(skin[0], skin[1], x, 2.15, z - 0.1, q, h - 2.15, 0.2);
          for (const s of [-1, 1]) b.box(skin[0], skin[1], x + s * (q + wide) * 0.25, 0.85, z - 0.1, (q - wide) / 2, 1.3, 0.2);
          windowUp(b, o, x, z, wide, side, f, i);
        }
        b.box("concrete", 0xc8c2b8, 0, h - 0.14, z + 0.01, len + 0.1, 0.14, 0.08);
      });
      b.box("concrete", 0xb0aaa0, 0, y - 0.06, 0, W * 2 - 0.1, 0.1, D * 2 - 0.1);
    }
    b.frame(0, n * h, 0, 0, 0, 0, () => roof(b, { type: "flat", ...o.crown, H, skin, trim, x0: -W, z0: -D, x1: W, z1: D }));
    b.X = X; b.Z = Z;
    return n * h + (o.crown?.rise ?? 0.56);
  }
  if (o.type === "glass") {
    // Panes on thin ribs, for greenhouses.
    const n = Math.round((L - v) * 2 / 1.3), A = L - v + 0.05, B = S + 0.1;
    for (const q of [-1, 1]) {
      const pts = [P(-A * q, H, q * B), P(A * q, H, q * B), P(A * q, H + rise, 0), P(-A * q, H + rise, 0)];
      b.pane(0xc8e4e0, 0.24, along ? pts : pts.reverse());
      for (let i = 0; i <= n; i++) b.bar("*metal", trim, ...P(-A + (i * A * 2) / n, H, q * B), ...P(-A + (i * A * 2) / n, H + rise, 0), 0.06, 0.07);
      b.bar("*metal", trim, ...P(-A, H, q * B), ...P(A, H, q * B), 0.1, 0.12).bar("*metal", trim, ...P(-A, H + rise * 0.5, q * B * 0.5), ...P(A, H + rise * 0.5, q * B * 0.5), 0.05, 0.05);
      const end = [P(q * A, H, -B), P(q * A, H, B), P(q * A, H + rise, 0)];
      b.pane(0xc8e4e0, 0.24, end).bar("*metal", trim, ...P(q * A, H, 0), ...P(q * A, H + rise, 0), 0.06, 0.06).bar("*metal", trim, ...P(q * A, H, -B), ...P(q * A, H, B), 0.08, 0.1);
    }
    b.bar("*metal", trim, ...P(-A, H + rise, 0), ...P(A, H + rise, 0), 0.12, 0.12).mark("leavesA", 0xffffff, 0.9, 1, 1.5, 1.5, 1, 0.9, H + rise * 0.62);
    b.X = X; b.Z = Z;
    return rise;
  }
  const drop = (v * rise) / S;
  if (o.type === "gambrel") {
    const k = S * 0.42, r1 = rise * 0.62, d = (v * r1) / k;
    for (const q of [-1, 1]) { slope(q * (S + v), H - d, q * (S - k), H + r1); slope(q * (S - k + 0.05), H + r1 - 0.02, 0, H + rise); }
    end([[-S, H], [-S + k, H + r1], [0, H + rise], [S - k, H + r1], [S, H]]);
  } else if (o.type === "hip") {
    const q = Math.min(S, L - v), R = L - v - q, y0 = H - drop, y1 = H + rise, A = L, B = S + v;
    for (const s of [-1, 1]) {
      const g = along ? s : -s, pts = [P(-A * g, y0 + t, s * B), P(A * g, y0 + t, s * B), P(R * g, y1 + t, 0), P(-R * g, y1 + t, 0)];
      b.face(m, hex, R > 0.05 ? pts : pts.slice(0, 3), ua, va, 1, -s);
      b.face(m, hex, [P(s * A, y0 + t, B * g), P(s * A, y0 + t, -B * g), P(s * R, y1 + t, 0)], va, ua, 1, -s);
      b.bar("grain", trim, ...P(-A, y0 + 0.02, s * B), ...P(A, y0 + 0.02, s * B), 0.07, 0.17).bar("grain", trim, ...P(s * A, y0 + 0.02, -B), ...P(s * A, y0 + 0.02, B), 0.07, 0.17);
      for (const e of [-1, 1]) b.bar(o.cap || "metal", o.capHex ?? 0x8a8078, ...P(e * A, y0 + t + 0.02, s * B), ...P(e * R, y1 + t + 0.02, 0), 0.14, 0.06);
    }
    const low = [P(-A, y0, -B), P(A, y0, -B), P(A, y0, B), P(-A, y0, B)];
    b.face("plank", 0x8a7460, along ? low : low.reverse(), 0, 2, 0.5);
  } else if (o.type === "shed") {
    const q = o.low === "north" || o.low === "west" ? -1 : 1, r = o.rise ?? 0.8, d = (v * r) / (2 * S);
    slope(q * (S + v), H - d, -q * (S + v), H + r + d);
    for (const e of [-1, 1]) { const l = e * (L - v + 0.12), tri = [[q * S, H], [-q * S, H], [-q * S, H + r]], ccw = (along ? e > 0 : e < 0) === q > 0; b.face(skin[0], skin[1], (ccw ? tri : [...tri].reverse()).map(([s, y]) => P(l, y, s)), along ? 2 : 0, 1); }
    const s = -q * (S + 0.12), go = along ? -q : q;
    b.face(skin[0], skin[1], [P(-(L - v) * go, H, s), P((L - v) * go, H, s), P((L - v) * go, H + r, s), P(-(L - v) * go, H + r, s)], ua, 1);
    b.X = X; b.Z = Z;
    o.top?.(b, W, D);
    return r + 0.2;
  } else {
    for (const q of [-1, 1]) slope(q * (S + v), H - drop, 0, H + rise);
    end([[-S, H], [0, H + rise], [S, H]]);
  }
  if (o.type !== "hip") b.bar(o.cap || "metal", o.capHex ?? 0x8a8078, ...P(-L, H + rise + t + 0.03, 0), ...P(L, H + rise + t + 0.03, 0), 0.3, 0.07);
  else if (L - v > S + 0.1) b.bar(o.cap || "metal", o.capHex ?? 0x8a8078, ...P(-(L - v - S), H + rise + t + 0.03, 0), ...P(L - v - S, H + rise + t + 0.03, 0), 0.24, 0.07);
  // Attic windows in the gables.
  if (o.attic && o.type !== "hip") for (const e of [-1, 1]) b.frame(...P(e * (L - v + 0.14), H + rise * 0.24, 0), 0, along ? (e * Math.PI) / 2 : e > 0 ? 0 : Math.PI, 0, () => { b.box("*plain", 0x26323a, 0, 0, 0, 0.7, 0.8, 0.02).box("grain", trim, 0, 0.36, 0.02, 0.7, 0.05, 0.04).box("grain", trim, 0, 0, 0.02, 0.05, 0.8, 0.04); for (const s of [-1, 1]) b.box("grain", trim, s * 0.38, -0.06, 0.02, 0.09, 0.92, 0.07); for (const y of [-0.08, 0.8]) b.box("grain", trim, 0, y, 0.02, 0.94, 0.09, 0.09); });
  for (const [x, z, w = 0.62, h = rise + 0.7] of o.chimneys || []) b.box("brick", 0xe6d4cc, x - cx, H, z - cz, w, h, w).box("concrete", 0xb0a8a0, x - cx, H + h, z - cz, w + 0.16, 0.1, w + 0.16).cyl("claytile", 0xe0c8b8, x - cx, H + h + 0.1, z - cz, 0.13, 0.3, 8, 0.11);
  o.top?.(b, W, D);
  b.X = X; b.Z = Z;
  return rise;
}

// A deck with posts and a roof of its own in front of a wall.
function porch(W, b, h, o, top) {
  const [x0, z0, x1, z1] = o.r, { X, Z, trim } = o, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, high = o.high ?? 2.35, south = o.side !== "east", y = o.y ?? FLOOR;
  b.at(X + cx, Z + cz);
  if (o.deck !== null) { const [m, hex] = o.deck || ["wood", 0xc8b49c]; b.box(m, hex, 0, 0, 0, w, y, d); W.floors.push({ box: [X + x0, Z + z0, X + x1, Z + z1], y, wood: m === "wood" || m === "plank" }); b.shade(w, d, 0.45); }
  const n = Math.max(1, Math.round((south ? w : d) / (o.step || 2.4)));
  for (let i = 0; i <= n; i++) {
    const [x, z] = south ? [-w / 2 + 0.1 + ((w - 0.2) * i) / n, d / 2 - 0.1] : [w / 2 - 0.1, -d / 2 + 0.1 + ((d - 0.2) * i) / n];
    b.box("grain", trim, x, 0, z, 0.13, high, 0.13);
    if (o.brace !== 0) for (const s of [-1, 1]) if ((i || s > 0) && (i < n || s < 0)) south ? b.bar("grain", trim, x, high - 0.5, z, x + s * 0.4, high - 0.05, z, 0.07) : b.bar("grain", trim, x, high - 0.5, z, x, high - 0.05, z + s * 0.4, 0.07);
    W.solids.push({ x: X + cx + x, z: Z + cz + z, hw: 0.08, hd: 0.08, turn: 0 });
    if (o.rail && i < n && !o.gaps?.includes(i)) {
      const l = ((south ? w : d) - 0.2) / n, [mx, mz] = south ? [x + l / 2, z] : [x, z + l / 2];
      b.box("grain", trim, mx, 0.82, mz, south ? l : 0.08, 0.06, south ? 0.08 : l).box("grain", trim, mx, 0.24, mz, south ? l : 0.05, 0.05, south ? 0.05 : l);
      for (let k = 1; k < l / 0.17; k++) { const q = -l / 2 + k * 0.17; b.box("grain", trim, mx + (south ? q : 0), 0.28, mz + (south ? 0 : q), 0.04, 0.55, 0.04); }
      W.solids.push({ x: X + cx + mx, z: Z + cz + mz, hw: south ? l / 2 : 0.05, hd: south ? 0.05 : l / 2, turn: 0 });
    }
  }
  if (o.mat === null) return;
  const [m, hex] = o.mat || ["shingle", 0xd8d2cc], rise = o.rise ?? 0.55, v = 0.28;
  top([X + x0, Z + z0, X + x1, Z + z1], () => {
    b.X = X + cx; b.Z = Z + cz;
    const lo = high, hi = high + rise, t = 0.08, A = w / 2 + v, B = d / 2 + v, C = d / 2, E = w / 2;
    // The high edge leans against the house.
    const pts = south ? [[-A, lo, B], [A, lo, B], [A, hi, -C], [-A, hi, -C]] : [[E + v, lo, d / 2 + v], [E + v, lo, -d / 2 - v], [-E, hi, -d / 2 - v], [-E, hi, d / 2 + v]];
    b.face(m, hex, pts.map(([x, q, z]) => [x, q + t, z]), south ? 0 : 2, south ? 2 : 0, 1, south ? -1 : -1).face("plank", 0x8a7460, [...pts].reverse(), south ? 0 : 2, south ? 2 : 0, 0.6);
    if (south) { b.bar("grain", trim, -A, lo, B, A, lo, B, 0.07, 0.18); for (const s of [-1, 1]) b.bar("grain", trim, s * A, lo + 0.03, B, s * A, hi + 0.03, -C, 0.07, 0.16); }
    else { b.bar("grain", trim, E + v, lo, -d / 2 - v, E + v, lo, d / 2 + v, 0.07, 0.18); for (const s of [-1, 1]) b.bar("grain", trim, E + v, lo + 0.03, s * (d / 2 + v), -E, hi + 0.03, s * (d / 2 + v), 0.07, 0.16); }
    b.X = X; b.Z = Z;
    return hi;
  });
}

// Roofs vanish and walls sink where they would hide someone. `who` starts with the hero, everybody
// brings the storey (l) and the height (y) of the own feet.
const DX = 0.581, DZ = 0.814, UP = 4 / 3;
export function reveal(W, who, dt) {
  const ease = Math.min(1, dt * 10), hero = who[0], L = hero.l || 0;
  const at = W.houses.find((h) => h.l === L && within(hero, h.box, 0.1) && h.rooms.some(({ r }) => within(hero, r, 0.1))) || null, tower = at?.tower;
  // Does the line of sight to somebody cross this box below `high`?
  const hides = (p, box, high) => { for (let t = 0; t < (high - 0.5 - (p.y || 0)) / UP; t += 0.35) if (within({ x: p.x + DX * t, z: p.z + DZ * t }, box, 0.3)) return true; return false; };
  W.root.visible = L >= 0;
  W.deep.visible = L < 0;
  for (const h of W.houses) {
    // apart: so big that only the storey he is on is drawn. From its roof he sees the walls below him, see city.js.
    const home = h.tower === tower && !(h.apart && !h.l && L > 1), here = h === at;
    if (h.l || h.apart) {
      // Storeys above and below are there only for somebody inside.
      const show = h.apart ? L === h.l && (home || !h.l) : home && (h.l < 0 ? L === h.l : L >= h.l);
      if (h.shown !== show) { h.shown = show; for (const m of [...(W.groups.get(h.name) || []), ...h.own]) m.visible = show; }
      if (!show && !(h.apart && !h.l)) continue;
    } else if (L < 0) continue;
    const out = who.filter((p, i) => (p.l || 0) >= 0 && (!i || !within(p, h.box)));
    for (const q of h.tops) {
      // wait: it is not there yet, see scaffold.js. top: so high the wall has been built by now.
      const want = q.wait ? 0 : !(h.apart && L > 1) && (home || (q.near && !L && beside(hero, q.near)) || out.some((p) => hides(p, q.box, q.high))) ? 0 : 1;
      if (q.shown === want) continue;
      q.shown += (want - q.shown) * ease;
      if (Math.abs(q.shown - want) < 0.02) q.shown = want;
      const m = q.shown < 1 ? (q.mat ??= fading()) : MAT.solid;
      if (q.mat) q.mat.opacity = q.shown;
      for (const o of W.groups.get(q.name) || []) { o.visible = q.shown > (o.userData.type === "solid" ? 0.02 : 0.6); if (o.userData.type === "solid") { o.material = m; o.castShadow = q.shown > 0.5; } }
    }
    if (h.apart && !h.shown) continue;
    for (const l of h.lines) {
      const across = l.dir === "h", cut = here ? l.at > (across ? hero.z : hero.x) - 0.12 : !home && out.some((p) => { const t = across ? (l.at - p.z) / DZ : (l.at - p.x) / DX, u = across ? p.x + DX * t : p.z + DZ * t; return t > -0.2 && t < (l.high - 0.4 - (p.y || 0)) / UP && u > l.from - 0.5 && u < l.to + 0.5; });
      const goal = Math.min(cut ? h.y + LOW : l.high, l.top ?? 99);
      if (l.now === goal) continue;
      l.now += (goal - l.now) * ease;
      if (Math.abs(l.now - goal) < 0.015) l.now = goal;
      setCut(l.id, l.now === l.high && !l.hurt ? 99 : l.now);
    }
    // The dark over closed rooms lies on the lowest wall around and runs off when a door opens.
    for (const R of h.rooms) {
      if (!R.id || R.done) continue;
      if (R.open) {
        R.sink += dt * 2.6;
        R.done = R.sink >= 1;
        setCut(R.id, R.done ? BRIGHT : OPENING + R.q + (h.y - R.q) * R.sink);
        continue;
      }
      let q = h.y + h.high;
      for (const l of R.sides) q = Math.min(q, l.now);
      if (Math.abs(q + 0.012 - R.q) > 0.004 || !R.set) { R.set = true; setCut(R.id, (R.q = q + 0.012)); }
    }
  }
  return (W.inside = at);
}
// A closed door opens when the hero walks into it, and stays open. Returns the ones that start to move.
// by: at home every door opens for whoever comes, and falls shut behind him. Nothing is ever locked there. broke: who has broken it: it
// hangs open.
export function swing(W, who, dt, by) {
  const moved = [], hero = who[0];
  for (const d of W.doors) {
    if (by && !d.lock) {
      const m = d.near || d.w / 2 + 0.7, p = d.broke || by.find((q) => (q.l || 0) === d.l && Math.abs(q.x - d.x) < m && Math.abs(q.z - d.z) < m);
      d.free = true;
      if (!!p !== !!d.on) { if (p) { d.to = d.side ? -d.side : (p.x - d.x) * Math.sin(d.turn) + (p.z - d.z) * Math.cos(d.turn) > 0 ? 1 : -1; if (p === by[0]) moved.push(d); } d.on = !!p; d.still = false; }
    }
    // Somebody bangs against it from inside, or at home from outside.
    if (d.rattle > 0) { d.rattle -= dt; if (!(by && d.on)) for (const l of d.leaves) if (!d.roll && !d.slide) l.g.rotation.y = l.home + (d.free && !by ? 0 : Math.sin(d.rattle * 70) * Math.max(0, d.rattle) * 0.07); }
    if (!d.free && !d.lock && (hero.l || 0) === d.l) {
      const c = Math.cos(d.turn), s = Math.sin(d.turn), x = hero.x - d.x, z = hero.z - d.z, u = Math.abs(x * c - z * s), v = x * s + z * c, push = -((hero.dx || 0) * s + (hero.dz || 0) * c) * Math.sign(v || 1);
      if (u < d.w / 2 + 0.12 && (Math.abs(v) < 0.42 || (Math.abs(v) < 0.85 && push > 0.35))) { W.openDoor(d, v > 0 ? 1 : -1); moved.push(d); }
    }
    if (d.still) continue;
    const goal = by && !d.on ? 0 : d.roll || d.slide ? 1 : d.to * (d.wide || 1.5);
    d.now += (goal - d.now) * Math.min(1, dt * (d.slow || (d.roll ? 2.4 : d.slide ? 4.5 : 8)));
    if (Math.abs(d.now - goal) < 0.004) { d.now = goal; d.still = true; }
    for (const l of d.leaves) { if (d.slide) { l.g.position.x = l.way[2] + l.way[0] * d.now; l.g.position.z = l.way[3] + l.way[1] * d.now; } else if (d.roll) { l.g.position.y = d.y + d.now * 2.35; l.g.visible = d.now < 0.97; } else l.g.rotation.y = l.home + d.now * (l.side < 0 ? 1 : -1); }
  }
  return moved;
}
