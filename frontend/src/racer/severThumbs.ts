// Two thumbs for whoever plays a scene of handiwork.js without a screen: a good one that does what the small hand shows, and a clumsy
// one that comes too early, slips off, lets go and forgets what it was doing. now: the scene that is on, size: how large the glass is.
// Things of the table are laid down where they belong (lift: 0), those of the furnace go in as soon as they are there.
export type At = [number, number]
export function thumbs(now: () => any, size: () => At) {
  const at = (p: any): At => (Array.isArray(p) ? p : now().pixels(p)) as At
  const finger = (type: string, [x, y]: At, id = 3) => now()?.el.dispatchEvent(Object.assign(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true }), { pointerId: id, pointerType: 'touch' }))
  let q: any = {}
  function good(dt: number) {
    const w = now().want, put = (type: string, p: At) => { q.p = p; if (type === 'pointerdown') q.down = true; finger(type, p) }, up = () => { finger('pointerup', q.p); q.down = false; q.how = '' }
    if (q.up) { q.up = false; return up() }
    if (!w) { if (q.down) up(); return }
    if (q.how !== w.how && q.down) return up()
    q.how = w.how
    if (w.how === 'tap') { if (w.good && !q.down) { put('pointerdown', at(w.at)); q.up = true } }
    else if (w.how === 'hold') { if (!q.down) put('pointerdown', at(w.at)) }
    else if (w.how === 'drag') { const a = at(w.from), b = at(w.to); if (!q.down) { if (w.free) { q.a = a; q.u = 0; put('pointerdown', a) } } else { q.u = Math.min(1, q.u + dt / 0.5); put('pointermove', [q.a[0] + (b[0] - q.a[0]) * q.u, q.a[1] + (b[1] - q.a[1]) * q.u + (w.lift ?? 22) * q.u]); if (q.u >= 1 && w.lift === 0) q.up = true } }
    else if (w.how === 'pull') { if (!q.down) { if (w.free) { q.a = at(w.at); q.u = 0; put('pointerdown', q.a) } } else { q.u += dt / 0.4; if (q.u > 1.1) up(); else put('pointermove', [q.a[0] + w.dir[0] * w.long * q.u, q.a[1] + w.dir[1] * w.long * q.u]) } }
    else if (w.how === 'turn') { const c = at(w.at); q.an = (q.an || 0) + dt * (w.speed || 9); put(q.down ? 'pointermove' : 'pointerdown', [c[0] + Math.cos(q.an) * w.r, c[1] + Math.sin(q.an) * w.r]) }
    else if (w.how === 'swipe') { const p = at(w.next); if (!q.down) put('pointerdown', p); else { const k = Math.min(1, dt * 9); put('pointermove', [q.p[0] + (p[0] - q.p[0]) * k, q.p[1] + (p[1] - q.p[1]) * k]) } }
  }
  // A die of its own, so that every run is the same.
  let seed = 7
  const die = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 }, off = (n: number) => (die() - 0.5) * 2 * n
  function clumsy(dt: number) {
    const [W, H] = size()
    const w = now().want, put = (type: string, p: At) => { q.p = p; if (type === 'pointerdown') q.down = true; finger(type, p) }, up = (kind = 'pointerup') => { finger(kind, q.p); q.down = false; q.wait = 0.1 + die() * 0.4 }
    if ((q.wait = (q.wait || 0) - dt) > 0) return
    // A second finger, a palm on the edge, a tap somewhere: all of that happens.
    if (die() < 0.02) { finger('pointerdown', [die() * W, H - 30], 9); finger('pointerup', [die() * W, H - 30], 9) }
    if (!w) { if (q.down) up(); else if (die() < 0.04) { put('pointerdown', [W * 0.2 + die() * W * 0.6, H * 0.4 + die() * H * 0.5]); q.t = 0.1 } return }
    if (q.how !== w.how && q.down) { q.how = w.how; return up() }
    q.how = w.how
    // Now and then somebody rings, and his thumb is gone.
    if (q.down && die() < 0.006) return up('pointercancel')
    if (w.how === 'tap') { if (q.down) up(); else { const [x, y] = at(w.at); put('pointerdown', [x + off(26), y + off(26)]); q.wait = 0.05 } }
    else if (w.how === 'hold') { if (!q.down) { const [x, y] = at(w.at); put('pointerdown', [x + off(22), y + off(22)]); q.t = 0.25 + die() * 0.7 } else if ((q.t -= dt) < 0) up() }
    else if (w.how === 'drag') {
      const b = at(w.to)
      if (!q.down) { const a = at(w.from); q.a = [a[0] + off(24), a[1] + off(24)]; q.u = 0; q.bad = die() < 0.35; put('pointerdown', q.a) }
      else { q.u = Math.min(1, q.u + dt / 0.7); const c: At = q.bad ? [b[0] + (q.a[0] > W / 2 ? -190 : 190), b[1] + 60] : [b[0] + 16, b[1] + 26]; put('pointermove', [q.a[0] + (c[0] - q.a[0]) * q.u + off(5), q.a[1] + (c[1] - q.a[1]) * q.u + off(5)]); if (q.u >= 1 && (q.bad || die() < 0.1)) up() }
    }
    else if (w.how === 'pull') { if (!q.down) { const [x, y] = at(w.at); q.a = [x + off(28), y + off(28)]; q.u = 0; q.far = 0.45 + die() * 0.8; put('pointerdown', q.a) } else { q.u += dt / 0.45; if (q.u > q.far) up(); else put('pointermove', [q.a[0] + w.dir[0] * w.long * q.u + off(9), q.a[1] + w.dir[1] * w.long * q.u + off(9)]) } }
    else if (w.how === 'turn') { const c = at(w.at); q.an = (q.an || 0) + dt * (die() < 0.12 ? -6 : 7); put(q.down ? 'pointermove' : 'pointerdown', [c[0] + Math.cos(q.an) * w.r * (0.7 + die() * 0.6), c[1] + Math.sin(q.an) * w.r * (0.7 + die() * 0.6)]) }
    else if (w.how === 'swipe') { const p = at(w.next); if (!q.down) put('pointerdown', [p[0] + off(14), p[1] + off(14)]); else { const k = Math.min(1, dt * 6); put('pointermove', [q.p[0] + (p[0] - q.p[0]) * k + off(4), q.p[1] + (p[1] - q.p[1]) * k + off(4)]); if (die() < 0.015) up() } }
  }
  // One who never lifts his thumb: from one thing to the next he draws it over the glass, and where there is nothing to do it lies still. As long as there is something to do no thumb is quite still.
  function stays(dt: number) {
    const w = now().want; if (!w) return
    const to = (p: At, k = 9) => { const s = Math.min(1, dt * k); q.p = q.down ? [q.p[0] + (p[0] - q.p[0]) * s, q.p[1] + (p[1] - q.p[1]) * s] : p; finger(q.down ? 'pointermove' : 'pointerdown', q.p); q.down = true }, there = (p: At) => q.down && Math.hypot(q.p[0] - p[0], q.p[1] - p[1]) < 6
    const what = w.how + (w.kind || ''); if (q.what !== what) { q.what = what; q.u = 0 }
    q.an = (q.an || 0) + dt * (w.speed || 9)
    if (w.how === 'swipe') { const p = at(w.next); to([p[0] + Math.cos(q.an) * 14, p[1] + Math.sin(q.an) * 14], 12) }
    else if (w.how === 'turn') { const c = at(w.at); to([c[0] + Math.cos(q.an) * w.r, c[1] + Math.sin(q.an) * w.r], 30) }
    else if (w.how === 'pull' || w.how === 'drag') {
      if (!q.u) { const a = at(w.how === 'pull' ? w.at : w.from); to(a); if (there(a)) { q.u = 0.001; q.a = a } return }
      const b: At = w.how === 'pull' ? [q.a[0] + w.dir[0] * w.long * 1.2, q.a[1] + w.dir[1] * w.long * 1.2] : at(w.to); q.u += dt / 0.6; to([q.a[0] + (b[0] - q.a[0]) * Math.min(1, q.u), q.a[1] + (b[1] - q.a[1]) * Math.min(1, q.u)], 30); if (q.u > 1.6) q.u = 0
    }
  }
  // Before every scene: nothing is held. die: the same run every time.
  const fresh = (die2?: number) => { q = {}; if (die2 !== undefined) seed = die2 }
  return { at, finger, good, clumsy, stays, fresh }
}
