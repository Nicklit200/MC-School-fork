// Finds ways through the big places. Doors are narrow and rooms are full there, so every half-unit
// cell keeps the point where a body fits, and a step counts only if the body fits all along it.
const BODY = 0.26, WIDE = 0.64;
const SHIFT = [0, 0.13, -0.13, 0.24, -0.24], SPOTS = SHIFT.flatMap((x) => SHIFT.map((z) => [x, z])).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
// The second half are the same directions backwards.
const STEPS = [[1, 0], [0, 1], [1, 1], [-1, 1], [-1, 0], [0, -1], [-1, -1], [1, -1]];

export function push(heap, item) {
  heap.push(item);
  for (let i = heap.length - 1; i > 0;) {
    const p = (i - 1) >> 1;
    if (heap[p][0] <= heap[i][0]) break;
    [heap[p], heap[i]] = [heap[i], heap[p]];
    i = p;
  }
}
export function pop(heap) {
  const top = heap[0], last = heap.pop();
  if (heap.length) {
    heap[0] = last;
    for (let i = 0; ;) {
      let l = 2 * i + 1;
      if (l >= heap.length) break;
      if (l + 1 < heap.length && heap[l + 1][0] < heap[l][0]) l++;
      if (heap[l][0] >= heap[i][0]) break;
      [heap[l], heap[i]] = [heap[i], heap[l]];
      i = l;
    }
  }
  return top;
}

// `blocked(x, z, r, who)` says whether a body of radius r touches something, `parted(a, b)` whether a wall
// stands between two points. The field reaches from -half to half.
export function ways(half, blocked, parted) {
  const N = half * 4, cell = (v) => Math.max(0, Math.min(N - 1, Math.floor((v + half) * 2))), mid = (i) => i / 2 - half + 0.25;
  let maps = {};
  // Cells are looked at only when a way comes near them. Rooms: 0 closed, 1 tight, 2 wide, 3 not looked at yet.
  function map(who) {
    if (maps[who]) return maps[who];
    const X = new Float32Array(N * N), Z = new Float32Array(N * N), room = new Uint8Array(N * N).fill(3), link = new Uint8Array(N * N * 4);
    const look = (n) => {
      if (room[n] < 3) return room[n];
      const x = (X[n] = mid(n % N)), z = (Z[n] = mid(Math.floor(n / N)));
      if (!blocked(x, z, WIDE, who)) return (room[n] = 2);
      if (blocked(x, z, 0.04, who)) return (room[n] = 0);
      // The roomiest point of the cell. In a doorway that is its middle.
      let list = SPOTS.filter(([a, b]) => !blocked(x + a, z + b, BODY, who));
      for (const r of [0.34, 0.42, 0.52]) {
        const more = list.filter(([a, b]) => !blocked(x + a, z + b, r, who));
        if (!more.length) break;
        list = more;
      }
      if (!list.length) return (room[n] = 0);
      X[n] += list[0][0];
      Z[n] += list[0][1];
      return (room[n] = 1);
    };
    return (maps[who] = { X, Z, link, look, reset(n) { room[n] = 3; link.fill(0, n * 4, n * 4 + 4); } });
  }
  function clear(ax, az, bx, bz, who, r = BODY) {
    const l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / 0.1);
    for (let i = 1; i <= n; i++) if (blocked(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n, r, who)) return false;
    return true;
  }
  // The free cell closest to a point. A tap on a table leads to the table.
  function nearest(p, { X, Z, look }) {
    const ex = cell(p.x), ez = cell(p.z);
    let best = ez * N + ex, bd = 1e9;
    const here = (n) => !parted?.(p, { x: X[n], z: Z[n] });
    if (look(best) && here(best)) return best;
    // First without crossing a wall, then anywhere.
    for (const strict of parted ? [true, false] : [false]) {
      for (let j = Math.max(0, ez - 5); j <= Math.min(N - 1, ez + 5); j++) for (let i = Math.max(0, ex - 5); i <= Math.min(N - 1, ex + 5); i++) {
        const n = j * N + i, d = look(n) ? Math.hypot(X[n] - p.x, Z[n] - p.z) : 1e9;
        if (d < bd && (!strict || here(n))) { bd = d; best = n; }
      }
      if (bd < 1e9) break;
    }
    return best;
  }
  function path(from, to, who = "hero") {
    const m = map(who), { X, Z, link, look } = m, start = cell(from.z) * N + cell(from.x), end = nearest(to, m);
    look(start);
    // Whoever stands squeezed against a tree makes himself thin for the first step, or he would never get away.
    const tight = blocked(from.x, from.z, BODY - 0.02, who);
    if (start === end) return [{ x: X[end], z: Z[end] }];
    const open = (a, b, d) => {
      if (a === start) return clear(from.x, from.z, X[b], Z[b], who, tight ? 0.06 : BODY - 0.02);
      if (look(a) === 2 && look(b) === 2) return true;
      const key = d < 4 ? a * 4 + d : b * 4 + d - 4;
      return (link[key] ||= clear(X[a], Z[a], X[b], Z[b], who) ? 1 : 2) === 1;
    };
    const g = new Float32Array(N * N).fill(1e9), back = new Int32Array(N * N).fill(-1), heap = [[0, start]], h = (n) => Math.hypot(X[n] - X[end], Z[n] - Z[end]);
    let best = start, bestH = h(start);
    g[start] = 0;
    while (heap.length) {
      const [f, top] = pop(heap), left = h(top);
      if (f > g[top] + left + 0.001) continue;
      if (left < bestH) { best = top; bestH = left; }
      if (top === end) break;
      const x = top % N, z = Math.floor(top / N);
      for (let d = 0; d < 8; d++) {
        const i = x + STEPS[d][0], j = z + STEPS[d][1], n = j * N + i;
        if (i < 0 || j < 0 || i >= N || j >= N || !look(n)) continue;
        const cost = g[top] + Math.hypot(X[n] - X[top], Z[n] - Z[top]);
        if (cost >= g[n] || !open(top, n, d)) continue;
        g[n] = cost;
        back[n] = top;
        push(heap, [cost + h(n), n]);
      }
    }
    // The goal stands behind furniture: as close as possible, but on the same side of the walls.
    if (best !== end && parted) {
      const ex = cell(to.x), ez = cell(to.z);
      let bd = 1e9;
      for (let j = Math.max(0, ez - 8); j <= Math.min(N - 1, ez + 8); j++) for (let i = Math.max(0, ex - 8); i <= Math.min(N - 1, ex + 8); i++) {
        const n = j * N + i, d = g[n] < 1e8 ? Math.hypot(X[n] - to.x, Z[n] - to.z) : 1e9;
        if (d < bd && !parted(to, { x: X[n], z: Z[n] })) { bd = d; best = n; }
      }
    }
    const list = [];
    for (let i = best; i !== start && i >= 0; i = back[i]) list.unshift({ x: X[i], z: Z[i] });
    // Straightens the way: corners stay, everything between them goes.
    const way = [];
    let at = from;
    for (let i = 0; i < list.length; i++) {
      const q = list[i + 1];
      if (q && Math.hypot(q.x - at.x, q.z - at.z) < 14 && clear(at.x, at.z, q.x, q.z, who, at === from ? BODY - 0.02 : BODY)) continue;
      way.push((at = list[i]));
    }
    return way;
  }
  // The way to one goal from everywhere around, so a whole crowd can follow the same map. The work is
  // spread over many frames: every `yield` is a place to stop. What is near the goal is ready first.
  const STEP = 0.25;
  function field() {
    const cost = new Float32Array(N * N), next = new Int32Array(N * N), done = new Float32Array(N * N);
    let X, Z;
    // `seeds` are points with the cost they start at.
    function* spread(seeds, limit, who) {
      const m = map(who), { link, look } = m, rows = [];
      ({ X, Z } = m);
      cost.fill(1e9); done.fill(1e9); next.fill(-1);
      const put = (n, c) => { cost[n] = c; (rows[(c / STEP) | 0] ||= []).push(n); };
      for (const { x, z, c } of seeds) { const n = nearest({ x, z }, m); if (look(n) && c < cost[n]) put(n, c); }
      for (let k = 0, busy = 0; k < limit / STEP; k++) for (let i = 0; i < (rows[k]?.length || 0); i++) {
        const top = rows[k][i], c = cost[top];
        if (done[top] <= c) continue;
        done[top] = c;
        if (++busy % 24 === 0) yield;
        const x = top % N, z = Math.floor(top / N), open = look(top) === 2;
        for (let d = 0; d < 8; d++) {
          const i2 = x + STEPS[d][0], j = z + STEPS[d][1], n = j * N + i2;
          if (i2 < 0 || j < 0 || i2 >= N || j >= N || !look(n)) continue;
          const q = c + Math.hypot(X[n] - X[top], Z[n] - Z[top]);
          if (q >= cost[n]) continue;
          if (!(open && look(n) === 2)) { const key = d < 4 ? top * 4 + d : n * 4 + d - 4; if ((link[key] ||= clear(X[top], Z[top], X[n], Z[n], who) ? 1 : 2) !== 1) continue; }
          next[n] = top;
          put(n, q);
        }
      }
    }
    const at = (p) => { const n = cell(p.z) * N + cell(p.x); if (cost[n] < 1e8) return n; for (const [i, j] of STEPS) { const q = n + j * N + i; if (cost[q] < 1e8) return q; } return -1; };
    return {
      spread,
      cost: (p) => { const n = at(p); return n < 0 ? Infinity : cost[n]; },
      // Two cells ahead: enough to walk smoothly and not to cut corners.
      step(p) { const n = at(p); if (n < 0) return null; const a = next[n], b = a >= 0 && Math.hypot(X[a] - p.x, Z[a] - p.z) < 0.45 && next[a] >= 0 ? next[a] : a; return b < 0 ? null : { x: X[b], z: Z[b] }; },
    };
  }
  // Two fields take turns: one is read while the other is being filled.
  const fields = [];
  const flow = (turn) => (fields[turn] ??= field());
  // A door opened: look again at the cells around it, everything else stays known.
  function forget(p, r = 1.6) {
    if (!p) return void (maps = {});
    for (const m of Object.values(maps)) for (let j = cell(p.z - r); j <= cell(p.z + r); j++) for (let i = cell(p.x - r); i <= cell(p.x + r); i++) m.reset(j * N + i);
  }
  return { path, flow, forget, spot: (p) => { const { X, Z, look } = map("hero"), n = cell(p.z) * N + cell(p.x); look(n); return { x: X[n], z: Z[n] }; } };
}
