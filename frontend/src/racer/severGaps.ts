// How much room there is between the things of a place. Everything that stops somebody is measured against everything beside it: what
// stands close together is one piece, and between all the rest one walks through with ease. What lies between is what he gets stuck
// in: too wide to be closed, too narrow to go through. Only for the checks, the game knows nothing of it.

// So close it is one piece, so wide he goes through without touching anything. BODY: half as wide as he is, see girth() in game.js.
// DENT: so deep a notch may be, between the backs of two chairs under a table for example: nobody gets into it, or caught in it.
// PASS: between two walls only what leads on counts, as a door or a passage does. The corner beside a door is no gap.
export const SHUT = 0.12, WIDE = 0.95, BODY = 0.25, DENT = 0.2, PASS = 0.8

type P = [number, number]
export type Thing = { name: string; l: number; x: number; z: number; pts: P[]; r: number; open: Set<number>; wall: boolean; line?: unknown; box: [number, number, number, number]; inside: (x: number, z: number, m?: number) => boolean; raw: any }
export type Gap = { a: Thing; b: Thing; d: number; x: number; z: number; l: number; room: string; p: P; q: P; both: string }

const { abs, hypot, min, max, floor, ceil, cos, sin, PI } = Math

// ---------- what stands there ----------
// A box that is turned, a circle, or something with a test of its own, like a pond: then its border is felt from its middle.
function shape(o: any, name: string, wall = false, line?: unknown): Thing {
  const { x, z } = o, l = o.l || 0
  let pts: P[], r = 0, inside: Thing['inside']
  // After which corners its border is open: the hill of the bunker has a way in.
  const open = new Set<number>()
  if (o.round) {
    r = o.round
    pts = [[x, z]]
    inside = (X, Z, m = 0) => hypot(X - x, Z - z) < r + m
  } else if (o.test) {
    pts = []
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * 2 * PI, far = hypot(o.hw, o.hd) + 0.3
      let q = far
      while (q > 0.05 && !o.test(x + cos(a) * q, z + sin(a) * q, 0)) q -= 0.05
      if (q > 0.05) pts.push([x + cos(a) * q, z + sin(a) * q])
      else open.add(pts.length - 1)
    }
    if (open.delete(-1)) open.add(pts.length - 1)
    inside = (X, Z, m = 0) => o.test(X, Z, m)
  } else if (o.hw) {
    const c = cos(o.turn || 0), s = sin(o.turn || 0)
    pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + i * o.hw * c + j * o.hd * s, z - i * o.hw * s + j * o.hd * c] as P)
    inside = (X, Z, m = 0) => { const dx = X - x, dz = Z - z; return abs(dx * c - dz * s) < o.hw + m && abs(dx * s + dz * c) < o.hd + m }
  } else {
    r = o.r
    pts = [[x, z]]
    inside = (X, Z, m = 0) => hypot(X - x, Z - z) < r + m
  }
  const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1])
  return { name, l, x, z, pts, r, open, wall, line: line ?? (wall ? o.line || o : undefined), box: [min(...xs) - r, min(...zs) - r, max(...xs) + r, max(...zs) + r], inside, raw: o }
}
// What does not count: whoever lives there walks about, and what has no body stops nobody.
const LOOSE = ['friend', 'room', 'gate']
// Everything that stops him in a place, storey by storey: walls, what is drawn with the place, and what the world has added to it.
export function things(w: any): Thing[] {
  const W = w.place?.W, list: Thing[] = []
  for (const q of W?.walls || w.walls || []) list.push(shape(q, 'wall', true))
  for (const q of W?.solids || []) if (!q.pass) list.push(shape(q, q.name || (q.test ? 'mound' : 'post')))
  for (const o of w.objects || []) {
    if (LOOSE.includes(o.t) || o.rig) continue
    // The pieces of his fence stand in four rows: each of them is one wall.
    if (o.built?.mod === 'fence' && o.hw) { list.push(shape({ x: o.x, z: o.z, l: o.l, hw: o.hw, hd: o.hd }, o.t, true, 'fence ' + (o.hw > o.hd ? 'z' + o.z.toFixed(1) : 'x' + o.x.toFixed(1)))); continue }
    if (o.parts) for (const p of o.parts) list.push(shape({ ...p, l: o.l }, o.t))
    else if (o.turned) list.push(shape({ x: o.x, z: o.z, l: o.l, hw: o.turned.hw, hd: o.turned.hd, turn: Math.atan2(o.turned.s, o.turned.c) }, o.t))
    else if (o.hw || o.r) list.push(shape({ x: o.x, z: o.z, l: o.l, hw: o.hw, hd: o.hd, r: o.r * (o.size || 1) }, o.t))
  }
  return list
}

// ---------- from one to the other ----------
const nearest = (p: P, t: Thing): [number, P] => {
  let bd = 1e9, best: P = t.pts[0]
  for (let i = 0; i < t.pts.length; i++) {
    const a = t.pts[i], b = t.open.has(i) ? a : t.pts[(i + 1) % t.pts.length], dx = b[0] - a[0], dz = b[1] - a[1], q = dx * dx + dz * dz, k = q ? max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / q)) : 0
    const x = a[0] + dx * k, z = a[1] + dz * k, d = hypot(p[0] - x, p[1] - z)
    if (d < bd) { bd = d; best = [x, z] }
  }
  if (t.r) { const d = bd || 1e-9; best = [best[0] + ((p[0] - best[0]) / d) * t.r, best[1] + ((p[1] - best[1]) / d) * t.r]; bd -= t.r }
  return [t.inside(p[0], p[1]) ? 0 : max(0, bd), best]
}
// Points all along its border, its corners among them.
function rim(t: Thing, step = 0.1): P[] {
  if (t.r) return Array.from({ length: 24 }, (_, i) => [t.x + cos((i / 12) * PI) * t.r, t.z + sin((i / 12) * PI) * t.r] as P)
  return t.pts.flatMap((a, i) => { const b = t.open.has(i) ? a : t.pts[(i + 1) % t.pts.length], n = max(1, ceil(hypot(b[0] - a[0], b[1] - a[1]) / step)); return Array.from({ length: n }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n] as P) })
}
// Quick questions about what is near a point: everything lies in squares of two metres.
export function field(list: Thing[]) {
  const cells = new Map<string, Thing[]>()
  for (const t of list) for (let x = floor((t.box[0] - 1) / 2); x <= floor((t.box[2] + 1) / 2); x++) for (let z = floor((t.box[1] - 1) / 2); z <= floor((t.box[3] + 1) / 2); z++) { const k = [t.l, x, z].join(); (cells.get(k) || cells.set(k, []).get(k)!).push(t) }
  return (x: number, z: number, l: number) => cells.get([l, floor(x / 2), floor(z / 2)].join()) || []
}
// Cuts the gap between p and q shut and looks how far one gets from it on that side, up to `far`. A notch ends soon.
// What is narrower there than SHUT is shut as well.
function depth(p: P, q: P, side: number, taken: (x: number, z: number) => boolean, far: number) {
  const d = hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / d, uz = (q[1] - p[1]) / d, nx = -uz * side, nz = ux * side, C = 0.04, seen = new Set<string>(), todo: [number, number][] = []
  // u runs from p to q, v away from the gap.
  const at = (i: number, j: number): [number, number] => [i * C + d / 2, j * C + C / 2]
  for (let i = -floor(d / 2 / C) + 1; i < d / 2 / C; i++) todo.push([i, 0])
  let best = 0
  while (todo.length) {
    const [i, j] = todo.pop()!, k = i + ',' + j
    if (seen.has(k)) continue
    seen.add(k)
    const [u, v] = at(i, j)
    if (abs(v) > far + 0.1 || u < -far - 0.3 || u > d + far + 0.3) continue
    if (taken(p[0] + ux * u + nx * v, p[1] + uz * u + nz * v)) continue
    if (v > best) best = v
    if (best >= far) return best
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      // Not back through the gap itself.
      if (j + b < 0 && u > 0 && u < d) continue
      todo.push([i + a, j + b])
    }
  }
  return best
}
const odd = (t: Thing) => t.raw.test && !t.raw.round
// Every gap that is neither shut nor wide enough. dent: notches less deep than this do not count.
export function gaps(w: any, { shut = SHUT, wide = WIDE, dent = DENT, list = things(w) } = {}): Gap[] {
  const near = field(list), out: Gap[] = [], done = new Set<string>(), no = new Map(list.map((t, i) => [t, i])), at = new Map<Thing, Set<unknown>>(), least = new Map<string, number>(), lines = new Map<unknown, number>(), side = (t: Thing) => (t.wall ? 'w' + (lines.get(t.line) ?? (lines.set(t.line, lines.size), lines.size - 1)) : 't' + no.get(t))
  // Every wall a thing stands right at: what is between it and the next piece of the same wall is a corner and no gap.
  for (const a of list) if (!a.wall) {
    const own = new Set<unknown>()
    for (let x = floor(a.box[0] / 2 - 0.1); x <= floor(a.box[2] / 2 + 0.1); x++) for (let z = floor(a.box[1] / 2 - 0.1); z <= floor(a.box[3] / 2 + 0.1); z++) for (const b of near(x * 2 + 1, z * 2 + 1, a.l)) if (b.wall && !own.has(b.line) && (rim(a).some((p) => nearest(p, b)[0] < shut) || rim(b).some((p) => nearest(p, a)[0] < shut))) own.add(b.line)
    at.set(a, own)
  }
  for (const a of list) {
    const beside = new Set<Thing>()
    for (let x = floor((a.box[0] - wide) / 2); x <= floor((a.box[2] + wide) / 2); x++) for (let z = floor((a.box[1] - wide) / 2); z <= floor((a.box[3] + wide) / 2); z++) for (const b of near(x * 2 + 1, z * 2 + 1, a.l)) beside.add(b)
    for (const b of beside) {
      if (a === b) continue
      const i = no.get(a)!, j = no.get(b)!, k = min(i, j) + ':' + max(i, j)
      if (done.has(k)) continue
      done.add(k)
      if ((b.wall && at.get(a)?.has(b.line)) || (a.wall && at.get(b)?.has(a.line)) || (a.wall && b.wall && a.line === b.line && a.line && typeof a.line === 'string')) continue
      if (a.box[0] - b.box[2] >= wide || b.box[0] - a.box[2] >= wide || a.box[1] - b.box[3] >= wide || b.box[1] - a.box[3] >= wide) continue
      // From every point of the one to the nearest of the other, and the other way round.
      const ways: [number, P, P][] = []
      for (const p of rim(a)) { const [d, q] = nearest(p, b); ways.push([d, p, q]) }
      for (const p of rim(b)) { const [d, q] = nearest(p, a); ways.push([d, p, q]) }
      ways.sort((p, q) => p[0] - q[0])
      // A wall is cut into pieces: what counts is how near the whole of it comes.
      const both = [side(a), side(b)].sort().join()
      least.set(both, min(least.get(both) ?? 9, ways[0][0]))
      if (ways[0][0] < shut || a.inside(b.pts[0][0], b.pts[0][1]) || b.inside(a.pts[0][0], a.pts[0][1])) continue
      for (const [d, p, q] of ways) {
        // Only straight across from the one to the other and back: a slanting line over the corner that two things form is no gap.
        if (d >= wide - 1e-6) break
        if (d > ways[0][0] + 0.015 && !odd(a) && !odd(b)) { const o = a.inside(p[0], p[1], 0.01) ? a : b, [, r] = nearest(q, o); if (hypot(r[0] - p[0], r[1] - p[1]) > 0.16) continue }
        const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2, others = [...new Set([...near(mx, mz, a.l), ...near(p[0], p[1], a.l), ...near(q[0], q[1], a.l)])], n = ceil(d / 0.04)
        let open = true
        for (let v = 1; v < n && open; v++) { const X = p[0] + ((q[0] - p[0]) * v) / n, Z = p[1] + ((q[1] - p[1]) * v) / n; for (const c of others) if (c !== a && c !== b && c.inside(X, Z, 0.01)) { open = false; break } }
        if (!open) continue
        const taken = (X: number, Z: number) => near(X, Z, a.l).some((c) => c.inside(X, Z, SHUT / 2 - 0.005)), deep = a.wall && b.wall ? PASS : dent
        if (depth(p, q, 1, taken, deep) < deep || depth(p, q, -1, taken, deep) < deep) continue
        out.push({ a, b, d, x: mx, z: mz, l: a.l, room: w.place?.roomAt(mx, mz, a.l)?.name || '', p, q, both })
        break
      }
    }
  }
  // A wall is cut into pieces by its windows: one thing and one wall are one gap, the narrowest of them.
  const best = new Map<string, Gap>()
  for (const g of out) { const k = g.both, v = best.get(k); if (g.d < least.get(k)! + 0.02 && (!v || g.d < v.d)) best.set(k, g) }
  return [...best.values()]
}
export const tell = (g: Gap) => `${g.room || 'outside'}${g.l ? ' (' + g.l + ')' : ''}: ${g.a.name} [${g.a.x.toFixed(2)}, ${g.a.z.toFixed(2)}] - ${g.b.name} [${g.b.x.toFixed(2)}, ${g.b.z.toFixed(2)}] ${g.d.toFixed(2)} m at ${g.x.toFixed(2)}, ${g.z.toFixed(2)}`

// ---------- where he gets ----------
// Every storey in squares of seventeen centimetres, just fine enough for every door: 1 he fits there, 2 he gets there from where one comes in. All doors are open. The same as
// asking blocked() for every square, only much quicker: every thing marks what lies under it.
export function walk(w: any, { step = 0.175, body = BODY, list = things(w) } = {}) {
  // So far over the border he walks before the map opens, see rim() in game.js.
  const E = (w.edge ?? w.place?.edge ?? 21.5) + 0.6, N = ceil((E * 2) / step), stairs = w.place?.stairs || [], levels = [...new Set<number>([0, ...stairs.flatMap((f: any) => [f.a, f.b])])], at = (i: number) => -E + (i + 0.5) * step, cell = (v: number) => floor((v + E) / step)
  const maps = new Map<number, Uint8Array>(), clip = (v: number) => max(0, min(N - 1, v))
  for (const l of levels) {
    const m = new Uint8Array(N * N)
    // Above and below only what has a floor counts: under open sky there is nothing to stand on.
    if (!l) m.fill(1)
    else for (const R of w.place.W.rooms) if (R.l === l) for (let j = clip(cell(R.r[1])); j <= clip(cell(R.r[3])); j++) for (let i = clip(cell(R.r[0])); i <= clip(cell(R.r[2])); i++) { const x = at(i), z = at(j); if (x > R.r[0] && x < R.r[2] && z > R.r[1] && z < R.r[3]) m[j * N + i] = 1 }
    maps.set(l, m)
  }
  for (const t of list) {
    const m = maps.get(t.l), far = body * 1.5
    if (!m) continue
    for (let j = clip(cell(t.box[1] - far)); j <= clip(cell(t.box[3] + far)); j++) for (let i = clip(cell(t.box[0] - far)); i <= clip(cell(t.box[2] + far)); i++) if (m[j * N + i] && t.inside(at(i), at(j), body)) m[j * N + i] = 0
  }
  const todo: [number, number, number][] = [], put = (x: number, z: number, l: number) => { for (let r = 0; r < 4; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const a = cell(x) + i, b = cell(z) + j; if (maps.get(l)?.[b * N + a] === 1) return void todo.push([a, b, l]) } }
  const [sx, sz] = w.start || w.place.start
  put(sx, sz, 0)
  while (todo.length) {
    const [i, j, l] = todo.pop()!, m = maps.get(l)!
    if (i < 0 || j < 0 || i >= N || j >= N || m[j * N + i] !== 1) continue
    m[j * N + i] = 2
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) todo.push([i + a, j + b, l])
    const f = stairs.find((q: any) => (q.a === l || q.b === l) && q.along(at(i), at(j)) !== null)
    if (f) { const t = f.along(at(i), at(j)), o = l === f.a ? f.b : f.a; if (l === f.a ? t > 0.4 : t < 0.6) put(at(i), at(j), o) }
  }
  return { N, step, at, cell, maps, got: (x: number, z: number, l = 0) => maps.get(l)?.[cell(z) * N + cell(x)] === 2, free: (x: number, z: number, l = 0) => (maps.get(l)?.[cell(z) * N + cell(x)] || 0) > 0 }
}
// Pieces of floor in the rooms and on the ground that are free but that he never gets to: [{ room, l, x, z, area }].
export function pockets(w: any, map = walk(w), least = 0.06) {
  const out: { room: string; l: number; x: number; z: number; area: number }[] = [], { N, at, step } = map, E = (w.edge ?? w.place?.edge) - 0.3
  for (const [l, was] of map.maps) {
    const m = was.slice()
    for (let k = 0; k < m.length; k++) {
      if (m[k] !== 1) continue
      const todo = [k]
      let n = 0, x = 0, z = 0
      while (todo.length) { const q = todo.pop()!; if (m[q] !== 1) continue; m[q] = 0; n++; x += at(q % N); z += at(floor(q / N)); for (const d of [1, -1, N, -N]) todo.push(q + d) }
      x /= n; z /= n
      if (n * step * step >= least && abs(x) < E && abs(z) < E) out.push({ room: w.place?.roomAt(x, z, l)?.name || '', l, x, z, area: n * step * step })
    }
  }
  return out
}
// ---------- round the tables ----------
const TABLES = ['table', 'round', 'coffee', 'desk', 'pingpong', 'optable']
// Tables that stand free, with everything that is pushed up to them, and round which he does not get. Whatever touches a wall, or
// something that does, stands at the wall and not free.
export function blockedTables(w: any, map = walk(w), list = things(w)) {
  const near = field(list), out: { name: string; x: number; z: number; l: number; room: string }[] = []
  for (const t of list) {
    if (!TABLES.includes(t.name)) continue
    const group = new Set([t]), todo = [t]
    while (todo.length) { const a = todo.pop()!; for (const b of near(a.x, a.z, a.l)) if (!group.has(b) && (rim(a).some((p) => nearest(p, b)[0] < SHUT) || rim(b).some((p) => nearest(p, a)[0] < SHUT))) { group.add(b); if (!b.wall) todo.push(b) } }
    if ([...group].some((b) => b.wall) || group.size > 14) continue
    const x0 = min(...[...group].map((b) => b.box[0])), z0 = min(...[...group].map((b) => b.box[1])), x1 = max(...[...group].map((b) => b.box[2])), z1 = max(...[...group].map((b) => b.box[3])), far = 1.25
    // One walk round it, never further away than one and a quarter metres.
    const ok = (x: number, z: number) => x > x0 - far && x < x1 + far && z > z0 - far && z < z1 + far && map.got(x, z, t.l), seen = new Set<string>(), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2
    const first = Array.from({ length: 400 }, (_, i) => [x1 + 0.1 + (i % 20) * 0.05, cz + (floor(i / 20) - 10) * 0.05] as P).find(([x, z]) => ok(x, z))
    const turns = new Set<number>()
    if (first) { const s = map.step, go = [[map.cell(first[0]), map.cell(first[1])]]; while (go.length) { const [i, j] = go.pop()!, k = i + ',' + j, x = map.at(i), z = map.at(j); if (seen.has(k) || !ok(x, z)) continue; seen.add(k); turns.add(floor(((Math.atan2(z - cz, x - cx) + PI) / (2 * PI)) * 24) % 24); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) go.push([i + a, j + b]) } void s }
    if (turns.size < 24) out.push({ name: t.name, x: t.x, z: t.z, l: t.l, room: w.place?.roomAt(t.x, t.z, t.l)?.name || '' })
  }
  return out
}
