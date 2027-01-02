import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { COAL, FAIR, FLARE, FLICK, GOLD, HALF, IRON, OFF, REST, SOOT, begin, calls, climbs, doneAt, fault, gone, grip, heatAt, hold, inFlame, inside, push, raw, ready, sear, turn, way, worth } from '../../sever/sear.js'
// @ts-ignore: plain JS game module
import * as labor from '../../sever/labor.js'
// @ts-ignore: plain JS game module
import { CUT, HIGH, steak } from '../../sever/steak.js'

vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// The meat over the campfire: its rules alone, without a picture. First played by people of flesh and blood: each of them sees late, judges the brown
// by his eye, trembles and is never the same twice.
const { max, abs, round } = Math, DT = 1 / 60
const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
// So many points of glass from the middle of the iron to its end, and to its edge before him, as on his phone.
const W = 125, D = 16
// late: seconds until he answers what he sees, aim: how brown he wants it, eye: how badly he judges that, fast: points in a second, tremble: how much his thumb shakes. blind: he does not
// mind the flame. lays: between two deeds he lifts his thumb.
type Cook = { late: number; aim: number; eye: number; fast: number; tremble: number; blind?: boolean; lays?: boolean; soft?: boolean; brief?: number }
const COOK: Record<string, Cook> = {
  careful: { late: 0.25, aim: 1.05, eye: 0.08, fast: 700, tremble: 1, lays: true },
  ordinary: { late: 0.36, aim: 1.1, eye: 0.16, fast: 520, tremble: 2, lays: true },
  // He has done it often: all of it goes faster.
  trained: { late: 0.25, aim: 1.05, eye: 0.08, fast: 800, tremble: 1, brief: 0.5 },
  // The first time ever.
  new: { late: 0.55, aim: 1.15, eye: 0.3, fast: 380, tremble: 4, lays: true, soft: true },
  // Cannot wait, and looks away.
  hasty: { late: 0.25, aim: 0.42, eye: 0.15, fast: 800, tremble: 2, lays: true },
  dreamer: { late: 1.2, aim: 1.9, eye: 0.2, fast: 500, tremble: 2, blind: true, lays: true },
}
function cook(r: () => number, c: Cook, hot = -1) {
  const q = begin(raw({ soft: !!c.soft, brief: c.brief || 1, hot, dice: r })), h = grip(), thumb = { down: false, hit: false, x: 0, y: 0 }, seen: any[] = [], about = () => (r() + r() + r() + r() - 2) * 1.73
  let t = 0, px = 400, py = 240, nx = 0, ny = 0, goal: number[] | null = null, then = '', wait = 0.3, air = 0, eye = 1 + about() * c.eye, flares = 0, off = false
  const down = () => { if (!thumb.down) { px = 380 + 60 * r(); py = 220 + 40 * r(); thumb.down = thumb.hit = true } }
  for (; t < 60 && !off; t += DT) {
    thumb.hit = false; wait -= DT
    nx += (about() * c.tremble - nx) * 0.3; ny += (about() * c.tremble - ny) * 0.3
    seen.push({ a: [...q.a], i: q.down, x: q.x, f: q.flare && { ...q.flare }, on: q.on })
    const s = seen[max(0, seen.length - 1 - round(c.late / DT))]
    if (goal) {
      const dx = goal[0] - px, dy = goal[1] - py, d = Math.hypot(dx, dy), v = (then === 'turn' ? 1100 : c.fast) * DT
      if (d <= v) { px = goal[0]; py = goal[1]; goal = null; if (then === 'turn' || c.lays) thumb.down = false; wait = then === 'aside' ? 0.1 : 0.25 } else { px += (dx / d) * v; py += (dy / d) * v }
    } else if (wait <= 0 && q.on && s.on && s.i === q.down) {
      const f = s.f
      if (f && !c.blind && (f.t > 0.1 || f.u > 0) && abs(s.x - f.x) < FLARE.out) { down(); goal = [px + (way({ ...q, flare: f }) - q.x) * W, py + 12 * r()]; then = 'aside' }
      // When it is quiet again he goes back to where it is hotter.
      else if (!f && abs(q.x) > 0.6) { down(); goal = [px - q.x * W * (0.7 + 0.3 * r()), py]; then = 'back' }
      else if (s.a[s.i] * eye > c.aim) { down(); eye = 1 + about() * c.eye; if (q.a[1 - q.down] > 0.38) { goal = [px + 8 * about(), py + 130]; then = 'off' } else { goal = [px + 10 * about(), py - 90]; then = 'turn' } }
    }
    thumb.x = px + nx; thumb.y = py + ny
    hold(h, DT, thumb)
    if (air > 0) { sear(q, DT); if ((air -= DT) <= 0) { turn(q); q.on = true } continue }
    off = push(q, h, W, D) || gone(q); sear(q, DT); if (q.fell) flares++
    if (h.flick && !off) { q.on = false; air = 0.6 }
  }
  return { t, q, flares, skill: worth(q) as number, in: inside(q) as string }
}
const many = (who: string, times = 200) => Array.from({ length: times }, (_, i) => cook(dice(i * 37 + 11), COOK[who], i % 2 ? 1 : -1)), share = (l: any[], f: (q: any) => boolean) => l.filter(f).length / l.length, mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length

describe('Sever: the meat over the fire', () => {
  it('rewards whoever looks at it, forgives a small slip, and takes something from whoever does not look', () => {
    const all = Object.fromEntries(Object.keys(COOK).map((who) => [who, many(who)]))
    const table = Object.entries(all).map(([who, l]) => [who, 'clean ' + share(l, (q) => q.skill === 1).toFixed(2), 'even ' + share(l, (q) => q.skill === 0).toFixed(2), 'lost ' + share(l, (q) => q.skill < 0).toFixed(2), 'juicy ' + share(l, (q) => q.in === 'juicy').toFixed(2), mean(l.map((q) => q.t)).toFixed(1) + ' s', mean(l.map((q) => q.flares)).toFixed(1) + ' flares'].join(', '))
    console.info(table.join('\n'))
    const clean = (who: string) => share(all[who], (q) => q.skill === 1), lost = (who: string) => share(all[who], (q) => q.skill < 0)
    expect(clean('careful')).toBeGreaterThan(0.75); expect(lost('careful')).toBeLessThan(0.05)
    expect(clean('ordinary')).toBeGreaterThan(0.35); expect(clean('ordinary')).toBeLessThan(0.9); expect(lost('ordinary')).toBeLessThan(0.25)
    expect(clean('trained')).toBeGreaterThan(0.6)
    // Whoever does it for the first time loses nothing, whatever he does.
    expect(lost('new')).toBe(0); expect(clean('new')).toBeGreaterThan(0.2)
    expect(lost('hasty')).toBeGreaterThan(0.9); expect(lost('dreamer')).toBeGreaterThan(0.9)
    // And the cut shows why.
    expect(share(all.careful, (q) => q.in === 'juicy')).toBeGreaterThan(0.95)
    expect(share(all.hasty, (q) => q.in === 'raw')).toBeGreaterThan(0.9); expect(share(all.dreamer, (q) => q.in === 'dry')).toBeGreaterThan(0.6)
    // With laying down, turning and cutting that is less than half a minute, and a trained hand needs much less.
    for (const who of ['careful', 'ordinary']) { expect(mean(all[who].map((q) => q.t)), who).toBeGreaterThan(11); expect(mean(all[who].map((q) => q.t)), who).toBeLessThan(18) }
    expect(mean(all.trained.map((q) => q.t))).toBeLessThan(mean(all.careful.map((q) => q.t)) * 0.75)
    // His fat catches fire in most of the goes, and never without end.
    expect(mean(all.careful.map((q) => q.flares))).toBeGreaterThan(1); for (const q of all.careful) expect(q.flares).toBeLessThanOrEqual(4)
  })

  // By hand, without a thumb. flares: 0: no fat burns.
  const lies = (o: object = {}) => begin(raw({ flares: 0, dice: () => 0.5, ...o })), burn = (q: any, sec: number, each?: () => void) => { for (let t = 0; t < sec; t += DT) { sear(q, DT); each?.() } return q }
  const made = (a: number[], soot = [0, 0], soft = false) => Object.assign(lies({ soft }), { a, soot, turns: 1, down: 1 })

  it('browns from below, faster at the hot end and slower at the other one, wherever that is', () => {
    for (const hot of [-1, 1]) {
      const sec = (x: number) => { const q = lies({ hot }); q.x = x; let t = 0; while (q.a[0] < 1) { sear(q, DT); t += DT } expect(q.a[1]).toBe(0); return t }
      expect(sec(0)).toBeCloseTo(IRON.sec, 1)
      expect([sec(hot), sec(-hot)].map((v) => v / IRON.sec)).toEqual([expect.closeTo(1 / IRON.hot, 1), expect.closeTo(1 / IRON.cool, 1)])
      for (let x = -0.9; x < 1; x += 0.1) expect(heatAt({ hot }, x * hot)).toBeGreaterThan(heatAt({ hot }, (x - 0.1) * hot))
    }
    // In the air nothing browns, and after that it is the turn of the other side.
    const q = burn(lies(), 3), a = q.a[0]; q.on = false; burn(q, 2); expect(q.a).toEqual([a, 0])
    turn(q); q.on = true; burn(q, 1); expect(q.a[0]).toBe(a); expect(q.a[1]).toBeCloseTo(1 / IRON.sec, 1)
    // A trained hand waits less.
    expect(burn(lies({ brief: 0.4 }), 2).a[0]).toBeGreaterThan(burn(lies(), 2).a[0] * 1.5)
  })
  it('lets its fat drip only when it is warm, first the drop and then the flame, and not more often than that', () => {
    const q = begin(raw({ dice: dice(5) })); let fell = 0, at = 0, lit = 0
    burn(q, 30, () => { if (q.fell) { if (!fell++) { at = q.t; expect(q.a[0]).toBeGreaterThan(FLARE.runs); expect(q.flare.u).toBe(0) } } if (q.flare?.u > 0 && !lit) lit = q.t })
    expect(fell).toBe(2); expect(lit - at).toBeGreaterThan(FLARE.falls * 0.9); expect(q.flare).toBe(null)
    // The second side has its own.
    turn(q); fell = 0; burn(q, 30, () => { if (q.fell) fell++ }); expect(fell).toBe(2)
  })
  it('blackens it in the flame, and spares whoever pushes it out: seeing the drop is early enough', () => {
    const until = (f: (q: any) => boolean) => { const q = begin(raw({ dice: () => 0.5 })); for (let t = 0; t < 20 && !f(q); t += DT) sear(q, DT); return q }
    const stays = until((q) => q.fell), a0 = stays.a[0]; burn(stays, 2); const aside = until((q) => q.fell)
    expect(inFlame(aside)).toBe(1); aside.x = way(aside); expect([inFlame(aside), abs(aside.x) <= 1]).toEqual([0, true]); burn(aside, 2)
    expect([aside.flare, aside.soot[0]]).toEqual([null, 0]); expect(stays.soot[0]).toBeGreaterThan(SOOT[1]); expect(stays.a[0] - a0).toBeGreaterThan(aside.a[0] - a0)
    // Half a second late is only a little soot.
    const late = until((q) => q.flare?.u > 0.9); late.x = way(late); burn(late, 2); expect(late.soot[0]).toBeGreaterThan(0); expect(late.soot[0]).toBeLessThan(SOOT[0])
    // Out of every flame there is a way, and it ends on the iron.
    for (const hot of [-1, 1]) for (let x = -0.9; x <= 0.9; x += 0.1) { const q = { hot, on: true, x: 0, flare: { x, u: 1, t: 1 } } as any; q.x = way(q); expect(abs(q.x)).toBeLessThanOrEqual(1); expect(inFlame(q), x.toFixed(1)).toBe(0) }
  })
  it('is worth what both sides are worth: of ten pieces', () => {
    const of = (q: any, n = 10) => labor.yieldOf(n, worth(q)), mid = (GOLD[0] + GOLD[1]) / 2
    expect([of(made([mid, mid])), of(made([GOLD[0], GOLD[1]]))]).toEqual([11, 11])
    // One side a little off, or a breath of soot.
    expect([of(made([GOLD[1] + 0.05, mid])), of(made([mid, GOLD[0] - 0.05])), of(made([mid, mid], [SOOT[0] + 0.05, 0]))]).toEqual([10, 10, 10])
    // Both sides a little off, one that is black or raw, and both of them.
    expect([of(made([GOLD[1] + 0.05, GOLD[0] - 0.05])), of(made([COAL, mid])), of(made([mid, 0.3])), of(made([mid, mid], [SOOT[1] + 0.1, 0]))]).toEqual([9, 9, 9, 9])
    expect([of(made([COAL, COAL])), of(made([0.35, 0.35]))]).toEqual([8, 8])
    // A single one is never lost, of a small order no more than one, and of a large one every sixth.
    expect([1, 2, 4, 5, 99].map((n) => of(made([COAL, COAL]), n))).toEqual([1, 1, 3, 4, 82])
    expect([1, 4, 5, 99].map((n) => of(made([mid, mid]), n))).toEqual([1, 4, 6, 110])
    // The first one costs nothing, and the gold is wider for him.
    for (const a of [[COAL, COAL], [0.35, 0.35], [mid, 0.3]]) expect(worth(made(a, [3, 3], true))).toBe(0)
    expect([worth(made([GOLD[0] - 0.1, GOLD[1] + 0.1], [0.5, 0], true)), worth(made([GOLD[0] - 0.1, GOLD[1] + 0.1], [0.5, 0]))]).toEqual([1, expect.any(Number)])
    for (const i of [0, 1]) for (let v = 0; v < COAL; v += 0.02) { const q = made([1.05, 1.05]); q.a[i] = v; expect(fault(q, i), String(v)).toBe(v >= GOLD[0] && v <= GOLD[1] ? 0 : v >= FAIR[0] && v <= FAIR[1] ? 0.5 : 1) }
  })
  it('shows in the cut what has become of it', () => {
    expect([[1.05, 1.05], [GOLD[0], GOLD[0]], [GOLD[1], 1.05]].map((a) => inside(made(a)))).toEqual(['juicy', 'juicy', 'juicy'])
    expect([[0.4, 0.4], [0.6, 0.6], [1.05, 0.25]].map((a) => inside(made(a)))).toEqual(['raw', 'raw', 'raw'])
    expect([[1.8, 1.8], [2.4, 1]].map((a) => inside(made(a)))).toEqual(['dry', 'dry'])
    // The heat comes from both sides: browner outside, and redder the nearer to its middle.
    const q = made([1.05, 1.05]); for (let v = 0.05; v <= 0.5; v += 0.05) { expect(doneAt(q, v)).toBeLessThan(doneAt(q, v - 0.05)); expect(doneAt(q, v)).toBeCloseTo(doneAt(q, 1 - v), 6) }
  })
  it('tells on its flank how far it is: the brown climbs, and the last red is gone just when the second side is right', () => {
    for (const low of [true, false]) for (let v = 0.1; v < COAL; v += 0.1) expect(climbs(v, low)).toBeGreaterThan(climbs(v - 0.1, low))
    // From one second to the next he sees a difference, and when it is time to turn more than the half of it is brown, but never all of it.
    for (let v = 0.2; v < GOLD[1]; v += 1 / IRON.sec) expect(climbs(v + 1 / IRON.sec, true) - climbs(v, true), v.toFixed(2)).toBeGreaterThan(0.045)
    expect(climbs(GOLD[0], true)).toBeGreaterThan(0.5); expect(climbs(GOLD[1], true)).toBeLessThan(0.85)
    // What is red between both sides: a broad band at first, a thin one when it is nearly right, none when it is right, and one that stays as long as the other side is pale.
    const red = (a: number, b: number) => 1 - climbs(a, false) - climbs(b, true)
    expect([red(1.05, 0) > 0.5, red(1.05, 0.5) > 0.2, red(1.05, GOLD[0] - 0.06) > 0.05, red(1.05, 1) <= 0.01, red(GOLD[0], GOLD[1]) < 0, red(0.35, 1) > 0.15]).toEqual([true, true, true, true, true, true])
  })
  it('is cut as it has grown: the slices end as round as the piece does, and every place in them knows how deep it lies', () => {
    const m = steak(0.3)
    for (const part of [m.front, m.mid, m.back]) {
      const { position: p, rest, lie, normal } = part.geometry.attributes, cut = Array.from({ length: p.count }, (_, i) => i).filter((i) => lie.getZ(i) === 1), skin = Array.from({ length: p.count }, (_, i) => i).filter((i) => lie.getZ(i) === 0)
      for (const z of [-CUT, CUT]) {
        const all = cut.filter((i) => abs(p.getZ(i) - z) < 1e-6); if (!all.length) continue
        // As wide as its skin is there, and at its upper and its lower edge less wide than in the middle.
        const wide = (list: number[]) => Math.max(...list.map((i) => p.getX(i))) - Math.min(...list.map((i) => p.getX(i))), rim = skin.filter((i) => abs(p.getZ(i) - z) < 1e-6), at = (lo: number, hi: number) => wide(all.filter((i) => rest.getY(i) >= lo && rest.getY(i) <= hi))
        expect(abs(wide(all) - wide(rim))).toBeLessThan(0.004); expect(at(0.97, 1)).toBeLessThan(at(0.35, 0.65) - 0.01); expect(at(0, 0.03)).toBeLessThan(at(0.35, 0.65) - 0.01)
        // Nothing at its edge, half of it in the middle, and nowhere more. All of it looks the same way.
        const deep = all.map((i) => lie.getW(i)); expect([Math.min(...deep), Math.max(...deep) > HIGH * 0.38, Math.max(...deep) < HIGH * 0.56, new Set(all.map((i) => Math.sign(normal.getZ(i)))).size]).toEqual([0, true, true, 1])
      }
    }
    m.dispose()
  })
  it('never lets him wait for ever: whatever he forgets, it comes off the fire', () => {
    const q = lies(); let t = 0; while (!gone(q) && t < 99) { sear(q, DT); t += DT } expect(t).toBeGreaterThan(12); expect(t).toBeLessThan(20); expect(q.a[0]).toBe(COAL)
  })

  // One thumb on the glass: way: places it goes to, one in every picture.
  const drive = (q: any, h: any, list: [number, number][], down = true) => { let off = false; list.forEach(([x, y], i) => { hold(h, DT, { down, hit: down && i === 0 && !h.held, x, y }); off = push(q, h, W, D) || off }); return off }
  const path = (x0: number, y0: number, x1: number, y1: number, sec: number): [number, number][] => { const n = round(sec / DT); return Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]) }
  it('goes along with his thumb wherever that lies, and stays when he lifts it', () => {
    const q = lies(), h = grip()
    drive(q, h, path(300, 200, 300 + W * 0.5, 206, 0.3)); expect(q.x).toBeCloseTo(0.5, 2)
    drive(q, h, [[0, 0], [0, 0]], false); expect([q.x, h.held]).toEqual([expect.closeTo(0.5, 2), false])
    // Somewhere else, back, and over the end of the iron: there it stops, and turns back at once.
    drive(q, h, path(700, 90, 700 - W * 3, 110, 0.5)); expect(q.x).toBe(-1)
    drive(q, h, path(700 - W * 3, 110, 700 - W * 2.5, 110, 0.2)); expect(q.x).toBeCloseTo(-0.5, 2)
  })
  it('turns it over with a flick, once, and not when he only pushes it', () => {
    const flicks = (list: [number, number][]) => { const q = lies(), h = grip(); let n = 0; list.forEach(([x, y], i) => { hold(h, DT, { down: true, hit: i === 0, x, y }); push(q, h, W, D); if (h.flick) n++ }); return n }
    expect(flicks(path(300, 240, 306, 150, 0.1))).toBe(1)
    // A long one is still one, and so is one out of rest.
    expect(flicks([...path(300, 300, 300, 300, 0.6), ...path(300, 300, 310, 120, 0.16)])).toBe(1)
    // Slowly up, aside, aside and up a little, and a thumb that trembles.
    for (const list of [path(300, 240, 300, 150, 0.9), path(300, 240, 420, 236, 0.12), path(300, 240, 420, 180, 0.2), path(300, 240, 300, 240 - FLICK * 0.8, 0.05)]) expect(flicks(list)).toBe(0)
    // Until he lifts his thumb or lets it rest nothing more happens, then it does.
    const up = path(300, 300, 300, 200, 0.1), dwn = path(300, 200, 300, 300, 0.1)
    expect(flicks([...up, ...dwn, ...up])).toBe(1); expect(flicks([...up, ...path(300, 200, 300, 200, REST + 0.1), ...dwn, ...path(300, 300, 300, 300, 0.1), ...up])).toBe(2)
  })
  it('comes off when he pulls it to himself, but not before both sides have seen the fire, and not by pushing it aside', () => {
    const pull = (a: number[], list: [number, number][]) => { const q = made(a), h = grip(); return drive(q, h, list) }
    expect(pull([1, 1], path(300, 150, 300, 150 + D + OFF + 6, 0.3))).toBe(true)
    expect(pull([1, HALF - 0.01], path(300, 150, 300, 350, 0.3))).toBe(false)
    // Whoever pushes it aside sinks a little.
    expect(pull([1, 1], path(300, 150, 300 - W, 150 + 70, 0.3))).toBe(false)
    // Half the way and lifted: it lies on the iron again.
    const q = made([1, 1]), h = grip(); expect(drive(q, h, path(300, 150, 300, 150 + D + OFF * 0.6, 0.2))).toBe(false); expect(q.pull).toBeGreaterThan(OFF * 0.4); drive(q, h, [[0, 0]], false); expect(q.pull).toBe(0)
    // And slowly is fine as well.
    expect(pull([1, 1], path(300, 150, 305, 150 + D + OFF + 8, 1.6))).toBe(true)
  })
  it('tells what a good cook does now: wait, out of the flame, turn, off', () => {
    const q = made([0.5, 0]); Object.assign(q, { down: 0, turns: 0 }); expect(calls(q)).toBe('')
    q.a[0] = 1.06; expect(calls(q)).toBe('turn'); q.flare = { x: 0, u: 0.5, t: 1 }; expect(calls(q)).toBe('aside'); q.x = way(q); expect(calls(q)).toBe('turn')
    q.flare = null; turn(q); expect(calls(q)).toBe(''); q.a[1] = 1; expect(calls(q)).toBe('off')
    // A side that is still pale is turned down once more, and whoever does as he is told does it well.
    Object.assign(q, { a: [0.5, 1.06], down: 1 }); expect(calls(q)).toBe('turn')
    for (let i = 0; i < 20; i++) { const p = begin(raw({ dice: dice(i) })); for (let t = 0; t < 60; t += DT) { sear(p, DT); const c = calls(p); if (c === 'aside') p.x = way(p); else if (c === 'turn') turn(p); else if (c === 'off') break } expect([i, worth(p), inside(p)]).toEqual([i, 1, 'juicy']) }
  })
})
