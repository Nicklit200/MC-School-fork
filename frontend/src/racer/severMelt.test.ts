import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { AIR, DEAD, DROP, FAR, FULL, GAIN, LOT, METAL, blow, fire, grip, lead, moulds, pour, settled, worth } from '../../sever/melt.js'
// @ts-ignore: plain JS game module
import * as labor from '../../sever/labor.js'

vi.setConfig({ testTimeout: 90000, hookTimeout: 60000 })

// The furnace. First its rules alone, played by thumbs of flesh and blood: each of them sees late, aims badly, trembles and is never the same
// twice. Then the furnace itself in the real game, with a renderer of paper: is everything in its place, is it light enough for his phone.
const { max, min, round, abs, hypot } = Math, DT = 1 / 60
const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
type Die = () => number
// At the bellows. late: seconds until he answers what he sees, see: how well he reads the needle, dare: how far into the gold he aims, dose: how often he measures his
// breath, err: how badly, pull: seconds of a full pull, gap: the pause after it.
type Breath = { late: number; see: number; dare: number; dose: number; err: number; pull: number; gap: number; rush?: boolean }
// At the ladle, in points of the glass. ahead: how much of his lateness he makes up for by thinking ahead, guess: how badly, learn: how much he takes from the last mould. tremble, slope: how
// much he strays aside when he pulls down, sink: how much he sinks when he goes aside, deep: how far he pulls, fast: points in a second, aim: how full he wants it. drag: he never rights it.
type Ladle = { ahead: number; guess: number; learn: number; tremble: number; slope: number; sink: number; deep: number; fast: number; aim: number; drag?: boolean }
type Thumb = Breath & Ladle & { soft?: boolean }
const THUMB: Record<string, Thumb> = {
  careful: { late: 0.18, see: 0.012, dare: 0.6, dose: 1, err: 0.12, pull: 0.3, gap: 0.08, ahead: 0.85, guess: 0.2, learn: 0.5, tremble: 1.5, slope: 0.25, sink: 0.25, deep: 44, fast: 420, aim: 0.96 },
  quick: { late: 0.18, see: 0.01, dare: 0.75, dose: 1, err: 0.1, pull: 0.26, gap: 0.02, ahead: 0.9, guess: 0.2, learn: 0.5, tremble: 1.5, slope: 0.25, sink: 0.25, deep: 75, fast: 800, aim: 0.96 },
  ordinary: { late: 0.25, see: 0.02, dare: 0.68, dose: 1, err: 0.2, pull: 0.32, gap: 0.12, ahead: 0.7, guess: 0.35, learn: 0.5, tremble: 2.5, slope: 0.35, sink: 0.3, deep: 60, fast: 420, aim: 0.97 },
  // His first time, with everything a little kinder.
  clumsy: { late: 0.36, see: 0.04, dare: 0.55, dose: 0.45, err: 0.35, pull: 0.4, gap: 0.3, ahead: 0.5, guess: 0.5, learn: 0.5, tremble: 4, slope: 0.5, sink: 0.4, deep: 80, fast: 350, aim: 1, soft: true },
  // Pumps whatever the needle says, and drags the ladle along the row without righting it once.
  careless: { late: 0.25, see: 0.04, dare: 2, dose: 0, err: 0.3, pull: 0.2, gap: 0, rush: true, ahead: 0.7, guess: 0.3, learn: 0, tremble: 2.5, slope: 0.3, sink: 0.3, deep: 60, fast: 420, aim: 0.95, drag: true },
}
function melt(r: Die, th: Breath, k: string, lot: number, o: object) {
  const q = fire(k, lot, o), [lo, hi] = q.gold, w = hi - lo, seen: number[] = [], p = [0, 0]
  let t = 0, down = false, rest = 0.3 + th.late, goal = 1, side = 0, pulls = 0
  for (; t < 90; t += DT) {
    seen.push(q.T + (r() - 0.5) * 2 * th.see)
    const T = seen[max(0, seen.length - 1 - round(th.late / DT))]
    if (!down) {
      p[0] = max(0, p[0] - DT / 0.3); p[1] = max(0, p[1] - DT / 0.3)
      const next = q.m.pair ? 1 - side : 0
      if ((rest -= DT) <= 0 && q.p[next] < 0.08) {
        // A good one also counts the breath that is still in the air.
        const ahead = T + (th.dose > 0.9 ? q.air : 0), miss = lo + w * th.dare - ahead
        if (th.rush || ahead < lo + w * (th.dare - 0.42)) { side = next; goal = th.rush || r() >= th.dose ? 1 : max(0.3, min(1, miss / q.m.gain + (r() + r() - 1) * th.err)); down = true; pulls++ }
      }
    } else if ((p[side] += DT / th.pull) >= goal) { down = false; rest = th.gap * (1 + r()) }
    if (blow(q, DT, p.map((v) => min(1, v)))) break
  }
  return { t, pulls, bad: q.bad as number }
}
// w: so many points from mould to mould, as on his phone.
function cast(r: Die, th: Thumb, k: string, lot: number, hot: number, soft: boolean, w = 57) {
  const q = moulds(k, lot, hot, soft), h = grip(), thumb = { down: false, hit: false, x: 0, y: 0 }, seen: any[] = [], about = () => (r() + r() + r() + r() - 2) * 1.73
  let t = 0, px = 300, py = 170, base = 170, mode = 'rest', wait = th.late + 0.1 * r(), goal = [0, 0], guess = 1, nx = 0, ny = 0, stop = th.aim, shy = 0, last = -1, want = -1
  const go = ([x, y]: number[], fast = th.fast) => { const dx = x - px, dy = y - py, d = hypot(dx, dy), v = min(fast, d * 14 + 40) * DT; if (d <= v) { px = x; py = y; return true } px += (dx / d) * v; py += (dy / d) * v; return false }
  for (; t < 60; t += DT) {
    seen.push({ x: q.x, lv: [...q.lv], runs: q.runs, rate: q.rate, on: q.on })
    const s = seen[max(0, seen.length - 1 - round(th.late / DT))], at = round(s.x), open = (not = -1) => s.lv.findIndex((v: number, i: number) => v < FULL && i !== not)
    wait -= DT; nx += (about() * th.tremble - nx) * 0.3; ny += (about() * th.tremble - ny) * 0.3; thumb.hit = false
    if (mode === 'rest') { if (wait <= 0) { thumb.down = thumb.hit = true; px = 270 + 60 * r(); py = base = 165 + 20 * r(); mode = 'look' } }
    else if (mode === 'look') {
      if (wait > 0 || s.on > 0 || open() < 0) { /* He waits and looks. */ } else {
        const i = s.lv[at] < FULL ? at : open()
        if (last >= 0 && s.lv[last] > 1) shy += th.learn * (s.lv[last] - 0.96)
        last = -1
        if (i !== round(h.x)) { const d = ((i - h.x) * w) / GAIN; goal = [px + d, py + abs(d) * th.sink * (r() - 0.3)]; mode = 'aside' } else if (abs(s.x - i) < 0.2) { const deep = th.deep * (0.8 + 0.4 * r()) + DEAD; last = i; guess = 1 + about() * th.guess; stop = max(0.87, th.aim - shy + about() * 0.03); goal = [px + (r() - 0.5) * 2 * th.slope * deep, py + deep]; mode = 'pull' }
      }
    } else if (mode === 'aside') { if (go(goal)) { mode = 'look'; wait = th.late * 0.5 } }
    else if (mode === 'pull' || mode === 'hold') {
      if (mode === 'pull' && go(goal)) mode = 'hold'
      // Whoever drags it along sees where it is, and goes on until it is over the next one.
      if (want >= 0 && abs(s.x - want) > 0.15) { px += Math.sign(want - s.x) * 80 * DT } else
      if ((s.lv[at] ?? 0) + (s.runs ? (s.rate / q.flow) * th.late * th.ahead * guess : 0) >= stop) { const next = open(at); if (th.drag && next >= 0) { want = next; goal = [px + ((next - at) * w) / GAIN, py]; mode = 'drag' } else { mode = r() < 0.35 ? 'lift' : 'up'; goal = [px + (r() - 0.5) * 10, base] } }
    } else if (mode === 'drag') { if (go(goal)) { mode = 'hold'; stop = th.aim } }
    else if (mode === 'up') { if (go(goal, 900)) { mode = 'look'; wait = th.late * 0.6 } }
    else { thumb.down = false; mode = 'rest'; wait = 0.12 + 0.1 * r() }
    thumb.x = px + nx; thumb.y = py + ny
    lead(h, DT, thumb, w, q.n - 1)
    if (pour(q, DT, settled(h.x), h.tip)) break
  }
  return { t, q, skill: worth(q) as number, lv: q.lv as number[] }
}
// All of it from the first picture to the last: opening, fire, slag, coal, lifting, pouring, the blow or the water, and what comes by itself.
function batch(r: Die, th: Thumb, k: string, n: number) {
  const m = METAL[k], soft = !!th.soft, lot = min(LOT, n), a = melt(r, th, k, lot, { soft }), b = cast(r, th, k, lot, a.bad, soft)
  return { ...b, fire: a.t, pour: b.t, t: 0.5 + a.t + 0.3 + (m.slag ? 0.9 + th.late : 0) + (m.coal || 0) * (0.8 + th.late) + 0.66 + b.t + (m.dip ? 2.1 + th.late : 1.4 + th.late * 0.3) + (n > lot ? 1.7 : 0.6) + 1, made: labor.yieldOf(n, b.skill) as number }
}
const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length
const many = (who: string, k: string, n: number, times = 120) => Array.from({ length: times }, (_, i) => batch(dice(i * 31 + n * 7 + 5), THUMB[who], k, n))
const MAIN = ['ingot', 'copperbar', 'steel', 'titanbar'], clean = (l: any[]) => mean(l.map((q) => +(q.skill === 1)))

describe('Sever furnace, its rules', () => {
  it('is done without a drop beside by whoever takes care, and a careless one loses clearly', () => {
    const table: string[] = []
    for (const k of MAIN) {
      const all = Object.fromEntries(Object.keys(THUMB).map((who) => [who, many(who, k, 35)]))
      table.push(k.padEnd(10) + Object.entries(all).map(([w, l]) => w + ' ' + round(clean(l) * 100) + '% clean, ' + mean(l.map((q) => q.made)).toFixed(1) + ' of 35').join(' | '))
      expect(clean(all.careful), k + ' careful').toBeGreaterThanOrEqual(k === 'titanbar' ? 0.6 : 0.8)
      expect(clean(all.ordinary), k + ' ordinary').toBeLessThanOrEqual(clean(all.careful))
      expect([clean(all.careless), max(...all.careless.map((q) => q.made)) <= 32], k + ' careless').toEqual([0, true])
    }
    // The better the metal, the more it asks for.
    expect(clean(many('ordinary', 'titanbar', 5))).toBeLessThan(clean(many('ordinary', 'ingot', 5)))
    console.info('thumbs at the furnace:\n' + table.join('\n'))
  })
  it('is finished by everybody, and nobody plays long', () => {
    for (const k of Object.keys(METAL)) for (const who of Object.keys(THUMB)) for (const n of [1, 3, 5]) for (const q of many(who, k, n, 16)) {
      expect(q.t, [k, who, n].join(' ')).toBeLessThan(who === 'careless' ? 60 : 42)
      expect(Math.min(...q.lv), [k, who, n].join(' ')).toBeGreaterThanOrEqual(FULL)
    }
  })
  it('asks for more the better the metal is, and ninety nine bars are little more than five', () => {
    const sec = (who: string, k: string, n: number) => mean(many(who, k, n, 40).map((q) => q.t)), lines: string[] = []
    for (const k of MAIN) lines.push(k.padEnd(10) + ['careful', 'quick', 'ordinary'].map((who) => who + ' ' + [1, 3, 5, 99].map((n) => sec(who, k, n).toFixed(1)).join(' ')).join(' | '))
    console.info('seconds for 1, 3, 5, 99:\n' + lines.join('\n'))
    for (const who of ['careful', 'quick', 'ordinary']) {
      const iron = sec(who, 'ingot', 5), steel = sec(who, 'steel', 5)
      expect(steel, who).toBeGreaterThan(iron + 2); expect(sec(who, 'titanbar', 5), who).toBeGreaterThan(steel)
      expect(iron, who).toBeGreaterThan(18); expect(iron, who).toBeLessThan(27); expect(sec(who, 'titanbar', 5), who).toBeLessThan(35)
      for (const k of MAIN) { expect(sec(who, k, 99) - sec(who, k, 5), k).toBeLessThan(1.5); expect(sec(who, k, 1), k).toBeLessThan(sec(who, k, 5) * 0.75) }
    }
    // Whoever pumps like mad and never rights the ladle is not even faster.
    for (const k of MAIN) expect(sec('careless', k, 5), k).toBeGreaterThan(sec('quick', k, 5))
  })
  it('melts nothing while it is cold, answers every breath, and tells when it is too hot', () => {
    const q = fire('steel', 5)
    for (let t = 0; t < 5; t += DT) blow(q, DT, [0, 0])
    expect(q.melt).toBe(0); expect(q.T).toBeLessThan(AIR.cold)
    const before = q.T
    for (let t = 0; t < 0.3; t += DT) blow(q, DT, [min(1, t / 0.2), 0])
    expect(q.T).toBeGreaterThan(before + 0.08)
    // A jab gives little, a whole pull gives all of it.
    const breath = (sec: number) => { const f = fire('ingot', 5); for (let t = 0; t < sec; t += DT) blow(f, DT, [1, 0]); for (let t = 0; t < 0.6; t += DT) blow(f, DT, [0, 0]); return f.T - AIR.cold }
    expect(breath(0.05)).toBeLessThan(breath(0.26) * 0.45)
    // For a moment it may be too hot, then it counts.
    const f = fire('ingot', 5); f.T = 0.95
    for (let t = 0; t < AIR.grace - 0.05; t += DT) { f.T = 0.95; blow(f, DT, [0, 0]) }
    expect(f.bad).toBe(0)
    for (let t = 0; t < 0.5; t += DT) { f.T = 0.95; blow(f, DT, [0, 0]) }
    expect(f.bad).toBeGreaterThan(0.3)
  })
  it('is softer the first time, and hot coals save him two breaths', () => {
    const strict = fire('titanbar', 5), soft = fire('titanbar', 5, { soft: true })
    expect(soft.gold[1] - soft.gold[0]).toBeCloseTo(strict.gold[1] - strict.gold[0] + 0.08)
    expect([moulds('titanbar', 5, 0, true).spare, moulds('titanbar', 5, 0, true).drop]).toEqual([2 * moulds('titanbar', 5).spare, 2 * DROP])
    const pulls = (hot: boolean) => mean(Array.from({ length: 60 }, (_, i) => melt(dice(i), THUMB.quick, 'ingot', 5, { hot }).pulls))
    expect(pulls(false) - pulls(true)).toBeGreaterThan(0.6)
  })
})

describe('Sever ladle', () => {
  const W = 57
  // A thumb that does as it is told: [seconds, aside, down] one after the other, or null: it is lifted for a moment.
  function hand(k = 'ingot', lot = 5) {
    const q = moulds(k, lot), h = grip(), thumb = { down: false, hit: false, x: 300, y: 170 }; let done = false
    const frame = () => { lead(h, DT, thumb, W, q.n - 1); done ||= pour(q, DT, settled(h.x), h.tip); thumb.hit = false }
    const go = (...list: ([number, number, number] | null)[]) => { for (const v of list) { if (!v) { thumb.down = false; for (let i = 0; i < 6; i++) frame(); continue } if (!thumb.down) { thumb.down = thumb.hit = true; frame() } const n = max(1, round(v[0] / DT)); for (let i = 0; i < n; i++) { thumb.x += v[1] / n; thumb.y += v[2] / n; frame() } } return q }
    return { q, h, thumb, go, get done() { return done } }
  }
  const STEP = W / GAIN
  it('goes along with his thumb, and nothing runs out, however far he leads it aside and sinks on the way', () => {
    for (const sink of [0, 0.3, 0.6, -0.4]) { const t = hand(); t.go([0.5, STEP * 2, STEP * 2 * sink], [0.6, STEP * 3, STEP * 3 * sink], [0.4, -STEP * 5, 0], [0.3, 0, 0]); expect([sink, abs(round(t.q.x)), t.q.bad, t.q.lv]).toEqual([sink, 0, 0, [0, 0, 0, 0, 0]]) }
    const t = hand(); t.go([0.3, STEP * 2, 0], [0.3, 0, 0])
    expect(t.q.x).toBeCloseTo(2, 1)
  })
  it('settles over the middle of a mould, so nobody has to hit it', () => {
    for (const off of [-0.3, -0.15, 0.2, 0.3]) { const t = hand(); t.go([0.3, STEP * (1 + off), 0], [0.3, 0, 0]); expect(abs(t.q.x - 1), '' + off).toBeLessThan(0.16); t.go(null, null); expect(t.q.x).toBeCloseTo(1, 1) }
  })
  it('only leans at first, then runs, and the further he pulls the faster', () => {
    const fills = (deep: number) => { const t = hand(); t.go([0.1, 0, deep], [0.5, 0, 0]); return t.q.lv[0] as number }
    expect([fills(6), fills(DEAD - 1)]).toEqual([0, 0])
    const l = [DEAD + 4, DEAD + 25, DEAD + 45, DEAD + FAR].map(fills)
    for (let i = 1; i < l.length; i++) expect(l[i], l.join()).toBeGreaterThan(l[i - 1] * 1.1)
    expect(l[0]).toBeGreaterThan(0.1); expect(fills(DEAD + FAR + 60)).toBeCloseTo(l[3], 1)
  })
  it('stops at once when he goes up again or lifts his thumb, and not when it only trembles', () => {
    for (const how of [[0.06, 0, -24], null] as const) { const t = hand(); t.go([0.1, 0, 60], [0.3, 0, 0], how as any); const at = t.q.lv[0]; expect(t.q.runs).toBe(how ? t.q.runs : false); t.go([0.4, 0, 0]); expect([t.q.runs, t.h.tip, t.q.lv[0] - at < 0.09], '' + how).toEqual([false, 0, true]) }
    const t = hand(); t.go([0.1, 0, 50]); for (let i = 0; i < 30; i++) t.go([DT, i % 2 ? 2 : -2, i % 2 ? 3 : -3]); expect([t.h.tip > 0.3, t.q.runs, t.q.bad]).toEqual([true, true, 0])
  })
  it('lets him stop, lead it aside and go on: down, up, aside, down, and not a drop is lost', () => {
    const t = hand()
    for (let i = 0; i < 6; i++) { t.go([0.12, 4, 58], [0.84, 2, 0], [0.08, 0, -58]); if (i < 5) t.go([0.16, STEP - 6, 3], [0.1, 0, -3]) }
    t.go(null)
    expect([t.done, t.q.bad, t.q.n, t.q.gift, worth(t.q)]).toEqual([true, 0, 6, true, 1])
    for (const v of t.q.lv) { expect(v).toBeGreaterThan(FULL); expect(v).toBeLessThan(METAL.ingot.brim) }
    // In two goes as well: what is half full waits, and is filled up later.
    const u = hand(); u.go([0.1, 0, 50], [0.4, 0, 0], null, [0.2, STEP, 0], null, [0.2, -STEP, 0], null, [0.1, 0, 50], [0.6, 0, 0], null)
    expect([u.q.lv[0] > FULL, u.q.lv[1], u.q.bad]).toEqual([true, 0, 0])
  })
  it('does him no harm at the lower edge: he lifts his thumb and takes hold of it again', () => {
    const t = hand(); t.go([0.1, 0, 50], [0.2, 0, 0], [0.05, 0, 12]); t.thumb.y = 365; t.go(null); const had = t.q.lv[0]; t.thumb.y = 180
    t.go([0.1, 0, 0]); expect([t.h.tip, t.q.lv[0]]).toEqual([0, had]); t.go([0.1, 0, 50], [0.2, 0, 0]); expect([t.q.lv[0] > had, t.q.bad]).toEqual([true, 0])
  })
  it('spills when he goes aside while it is tipped, and above the brim, and then the golden mould is gone', () => {
    const t = hand(); t.go([0.1, 0, 60], [0.3, 0, 0], [0.5, STEP * 1.6, 0], [0.3, 0, 0])
    expect([t.q.bad > 0.1, t.q.gift, t.q.spoil[0] + t.q.spoil[1] > 0.1]).toEqual([true, false, true])
    const u = hand(); u.go([0.1, 0, 60]); while (u.q.lv[0] < METAL.ingot.brim) u.go([DT, 0, 0]); expect([u.q.bad, u.q.gift]).toEqual([0, true]); u.go([0.2, 0, 0]); expect([u.q.bad > DROP, u.q.gift]).toEqual([true, false])
    // A thumb never pulls straight down. That is no going aside.
    const v = hand(); v.go([0.15, 20, 70], [0.3, 4, 0]); expect(v.q.bad).toBe(0)
  })
  it('is worth as much as went right', () => {
    const q = (bad: number, ...spoil: number[]) => worth({ ...moulds('ingot', 5), bad, spoil })
    expect([q(0), q(DROP), q(0.3, 0.3), q(0.6, 0.6), q(1.4, 0.3, 0.5, 0.6), q(9, 2, 2, 2, 2, 1)]).toEqual([1, 1, 0, -0.2, -0.6, -1])
    // What has burnt in the fire goes into the first moulds.
    expect([moulds('ingot', 5, 1.2).spoil.map((v: number) => +v.toFixed(2)), moulds('ingot', 5, 1.2).gift, moulds('ingot', 2, 3).spoil]).toEqual([[0.5, 0.5, 0.2, 0, 0], false, [0.5, 2.5]])
    for (const n of [1, 2, 3, 4]) expect(moulds('ingot', n).gift).toBe(false)
  })
})

// ---------- the furnace itself ----------
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
  HTMLCanvasElement.prototype.toDataURL = () => 'data:,'
  Element.prototype.setPointerCapture = () => {}
  Object.assign(globalThis, { Path2D: class {} })
  window.requestAnimationFrame = () => 0
  Object.assign(window, { innerWidth: 734, innerHeight: 373 })
})
vi.mock('three', async (load) => {
  const real = await load<Record<string, any>>()
  class WebGLRenderer {
    domElement = document.createElement('canvas'); shadowMap = {}; info = { render: {}, memory: {}, programs: [] }
    getPixelRatio() { return 1 }
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} render() {} compile() {}
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))

type At = [number, number]
describe('Sever furnace in the game', () => {
  let g: any, s: any, labor: any
  const now = () => g.crafts.now, at = (p: any): At => (Array.isArray(p) ? p : now().pixels(p)) as At
  const finger = (type: string, [x, y]: At, id = 3) => now()?.el.dispatchEvent(Object.assign(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true }), { pointerId: id, pointerType: 'touch' }))
  const size = (w: number, h: number) => { Object.assign(window, { innerWidth: w, innerHeight: h }) }
  let q: any = {}
  // The thumb that does what the small hand shows.
  function good(dt: number) {
    const w = now().want, put = (type: string, p: At) => { q.p = p; if (type === 'pointerdown') q.down = true; finger(type, p) }, up = () => { finger('pointerup', q.p); q.down = false; q.how = '' }
    if (q.up) { q.up = false; return up() }
    if (!w) { if (q.down) up(); return }
    if (q.how !== w.how && q.down) return up()
    q.how = w.how
    if (w.how === 'tap') { if (w.good && !q.down) { put('pointerdown', at(w.at)); q.up = true } }
    else if (w.how === 'drag') { const a = at(w.from), b = at(w.to); if (!q.down) { if (w.free) { q.a = a; q.u = 0; put('pointerdown', a) } } else { q.u = min(1, q.u + dt / 0.5); put('pointermove', [q.a[0] + (b[0] - q.a[0]) * q.u, q.a[1] + (b[1] - q.a[1]) * q.u + 22 * q.u]) } }
    else if (w.how === 'pull') { if (!q.down) { if (w.free) { q.a = at(w.at); q.u = 0; put('pointerdown', q.a) } } else { q.u += dt / 0.4; if (q.u > 1.1) up(); else put('pointermove', [q.a[0] + w.dir[0] * w.long * q.u, q.a[1] + w.dir[1] * w.long * q.u]) } }
    else if (w.how === 'swipe') { const p = at(w.next); if (!q.down) put('pointerdown', p); else { const k = min(1, dt * 9); put('pointermove', [q.p[0] + (p[0] - q.p[0]) * k, q.p[1] + (p[1] - q.p[1]) * k]) } }
  }
  function open(k: string, n: number, level = 1) {
    s.estate = { ...s.estate, smeltery: level }; s.built.forEach((b: any) => delete b.mine); s.chest.length = 0; s.bag.fill(null)
    for (const [i, m] of Object.entries({ iron: 40, coal: 40, log: 20, copper: 40, ingot: 20, titan: 40, steel: 20, stone: 20 })) s.chest.push({ k: i, n: m })
    q = {}
    // Titanium needs its master.
    s.folk = level > 1 ? { smelter: { x: -11, z: -3, rot: 0 } } : {}; s.built.find((b: any) => b.t === 'furnace').grade = level - 1
    expect(labor.start(s, 'furnace', k, n)).toBe(true)
    expect(g.crafts.open('furnace')).toBe(true)
  }
  const step = (sec: number, each?: () => void) => { for (let t = 0; t < sec && g.crafts.on; t += DT) { good(DT); g.crafts.frame(DT); each?.() } }
  // What is drawn just now, shadows with it: how many drawings, how many triangles.
  function load() {
    let calls = 0, faces = 0
    const seen = (m: any) => { for (let p = m; p; p = p.parent) if (!p.visible) return false; return true }
    now().scene.traverse((m: any) => {
      if (!(m.isMesh || m.isPoints) || !seen(m) || !m.geometry.attributes.position) return
      const v = m.geometry, n = m.isPoints ? 0 : (min(v.index ? v.index.count : v.attributes.position.count, v.drawRange.count) / 3) * (m.isInstancedMesh ? m.count : 1), twice = m.castShadow && now().k.light.sun.castShadow ? 2 : 1
      calls += twice; faces += n * twice
    })
    return { calls, faces }
  }
  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    await (await import('../../sever/game.js')).ready
    // @ts-ignore: plain JS game module
    labor = await import('../../sever/labor.js')
    // @ts-ignore: plain JS game module
    const { START } = await import('../../sever/estate.js')
    g = (window as any).sever; s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
    Object.assign(s.count, { 'open:chest': 1, 'equip:weapon': 1, 'craft:titanbar': 1 }); Object.assign(s, { zone: 0, step: 99, time: 5000, hp: 90, food: 90, water: 90 })
    s.estate = { ...START, house: 1, workshop: 1, smeltery: 1, carpentry: 1 }; s.folk = {}
    s.built.push({ t: 'furnace', x: -13.7, z: -2.7, rot: 1.57, grade: 0 }, ...Array.from({ length: 9 }, (_, i) => ({ t: 'wardrobe', x: i, z: -14, rot: 0 })))
    g.load(); g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
    if (g.panel.mode) g.panel.close(true)
  }, 180000)
  // Whatever goes wrong in there closes the picture without a word: here it is heard.
  let shouts: string[] = []
  beforeEach(() => { shouts = []; for (const k of ['error', 'warn'] as const) vi.spyOn(console, k).mockImplementation((...a) => { shouts.push(a.map(String).join(' ').slice(0, 300)) }) })
  afterEach(() => { vi.restoreAllMocks(); expect(shouts).toEqual([]); if (g.crafts.on) { g.crafts.close(); for (let i = 0; i < 40 && g.crafts.on; i++) g.crafts.frame(0.05) } size(734, 373) })

  it('stays light enough for a phone in every phase', () => {
    let most = { calls: 0, faces: 0 }
    const note: string[] = []
    for (const [k, level, n] of [['ingot', 1, 10], ['copperbar', 1, 5], ['spring', 1, 10], ['titanbar', 2, 10]] as const) {
      const top = { calls: 0, faces: 0 }
      open(k, n, level)
      let i = 0
      step(60, () => { if (i++ % 12 || !g.crafts.on) return; const v = load(); top.calls = max(top.calls, v.calls); top.faces = max(top.faces, v.faces) })
      note.push(k + ' ' + top.calls + ' calls, ' + round(top.faces) + ' triangles')
      most = { calls: max(most.calls, top.calls), faces: max(most.faces, top.faces) }
      expect(g.crafts.on, k).toBe(false)
    }
    console.info(note.join(' | '))
    expect(most.calls).toBeLessThanOrEqual(60); expect(most.faces).toBeLessThanOrEqual(40000)
  })
  it('shows what he has to see on every phone: the eye, the crucible, all moulds, the pile', () => {
    for (const [w, h] of [[734, 373], [844, 390], [667, 375]]) for (const level of [1, 2]) {
      size(w, h)
      open('ingot', 5, level)
      step(1.4)
      const what = w + 'x' + h + ' level ' + level, { k } = now(), O = k.site.items.find((v: any) => v.name === 'furnace'), front = (level > 1 ? 1.35 : 1.15) / 2 - 0.1
      const F = (a: number, b: number, c: number) => { const e = O.turn; return k.V(O.home.x + Math.cos(e) * a + Math.sin(e) * c, O.home.y + b, O.home.z - Math.sin(e) * a + Math.cos(e) * c) }
      const inside = (p: any, name: string, low = 0) => { const [x, y] = now().pixels(p); expect(x, name + ' x ' + what).toBeGreaterThan(6); expect(x, name + ' x ' + what).toBeLessThan(w - 6); expect(y, name + ' y ' + what).toBeGreaterThan(low); expect(y, name + ' y ' + what).toBeLessThan(h - 4) }
      // The line of text ends at 33 points from the top: the eye begins below it.
      const top = level > 1 ? 1.145 : 1.125
      inside(F(0, top + 0.128, front + 0.062), 'eye', 31); inside(F(0, 0.5, front - 0.08), 'crucible', 60)
      for (let i = 0; i < 900 && now().want?.how !== 'swipe'; i++) step(DT)
      step(0.8)
      const z = front + 0.8
      for (let i = 0; i < 6; i++) { const x = (i < 5 ? i - 2 : 3) * 0.2; for (const c of [-0.16, 0.16]) inside(F(x, 0.57, z + c), 'mould ' + i, 60) }
      inside(F(1.09, 0.27, z), 'pile', 60)
      g.crafts.close(); for (let i = 0; i < 40 && g.crafts.on; i++) g.crafts.frame(0.05)
    }
  })
  it('answers a breath in the same picture: the lamp, the flames, the sound', () => {
    const heard: string[] = []
    open('ingot', 5)
    const { k } = now(), lamp = k.glows[0], real = k.play
    k.play = (n: string, ...a: any[]) => { heard.push(n); return real(n, ...a) }
    for (let i = 0; i < 40; i++) g.crafts.frame(DT)
    const before = lamp.power
    finger('pointerdown', [220, 150]); g.crafts.frame(DT)
    finger('pointermove', [220, 190]); g.crafts.frame(DT)
    expect(heard).toContain('craft-breath')
    expect(lamp.power).toBeGreaterThan(before * 1.15)
    finger('pointerup', [220, 190])
  })
  it('leaves nothing behind when he goes', () => {
    const shared = () => { let n = 0; g.scene.traverse(() => n++); return n }, was = shared()
    for (const [k, level] of [['copperbar', 1], ['titanbar', 2]] as const) for (const sec of [0.4, 6, 12]) {
      open(k, 5, level); step(sec)
      const { scene } = now(), gone = new Set<any>(), all: any[] = []
      scene.traverse((m: any) => { if (m.geometry?.addEventListener && m.geometry.attributes.position && !String(m.material.customProgramCacheKey?.()).startsWith('land')) { all.push(m); m.geometry.addEventListener('dispose', () => gone.add(m.geometry)) } })
      if (g.crafts.on) g.crafts.close()
      for (let i = 0; i < 40 && g.crafts.on; i++) g.crafts.frame(0.05)
      expect(g.crafts.on).toBe(false)
      expect(all.filter((m) => !gone.has(m.geometry)).map((m) => m.material.type + ' ' + (m.userData.type || '') + ' ' + m.geometry.type), k + ' ' + sec).toEqual([])
      expect(document.querySelector('#hands')).toBe(null)
    }
    expect(shared()).toBe(was)
  })
  it('says little: one short line for a gesture, never a long dash, no figures', () => {
    const text = readFileSync(resolve(process.cwd(), 'sever/foundry.js')).toString(), words = [...text.matchAll(/"([^"\n]*[а-яё][^"\n]*)"/gi)].map((m) => m[1])
    expect(words.length).toBeGreaterThan(8)
    for (const w of words) { expect(w.length, w).toBeLessThanOrEqual(48); expect(w).not.toMatch(/[—–!0-9]/); expect(w).toMatch(/^[А-ЯЁ]/) }
  })
})
