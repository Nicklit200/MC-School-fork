import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { covered, pairs, ROLL, somersault, upright } from '../../sever/roll.js'
// @ts-ignore: plain JS game module
import { flank, heavy, leadOf, reach, signOf, stage, tempo } from '../../sever/blows.js'
// @ts-ignore: plain JS game module
import { fresh, rollCost, tire, weak } from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { pose, survivor } from '../../sever/models.js'
// @ts-ignore: plain JS game module
import { FOES } from '../../sever/data.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
})

const enemies = Object.entries(FOES).filter(([, spec]: any) => !spec.timid).map(([kind, spec]) => ({ kind, spec, act: 0, aim: 0, alert: true })) as any[]

describe('Sever roll', () => {
  it('needs two presses close together, without having to hurry', () => {
    const say = (...times: number[]) => { const second = pairs(); return times.map((t) => second(t)) }
    expect(say(1000)).toEqual([false])
    expect(say(1000, 1400)).toEqual([false, true])
    expect(say(1000, 1430)).toEqual([false, false])
    // The third one begins a new pair, it does not make a second roll with the one before.
    expect(say(1000, 1100, 1200, 1300)).toEqual([false, true, false, true])
    expect(say(1000, 1450, 1550)).toEqual([false, false, true])
  })

  it('goes 2.8 metres in 0.42 seconds, fast at first, and ends at the pace of a run', () => {
    expect([ROLL.time, ROLL.way, ROLL.safe, ROLL.rest]).toEqual([0.42, 2.8, 0.32, 0.25])
    expect(covered(0)).toBe(0)
    for (const t of [ROLL.time, 9]) expect(covered(t)).toBeCloseTo(ROLL.way, 6)
    const pace = (t: number) => (covered(t + 0.01) - covered(t)) / 0.01
    for (let t = 0; t < 0.4; t += 0.02) expect(pace(t)).toBeGreaterThan(pace(t + 0.02) - 1e-9)
    expect(pace(0)).toBeGreaterThan(8)
    expect(pace(0.4)).toBeGreaterThan(4)
    expect(pace(0.4)).toBeLessThan(5)
  })

  it('takes four of the water and two of the food, and nothing when one of them is missing', () => {
    const s = Object.assign(fresh(), { water: 100, food: 100 })
    expect(rollCost(s)).toEqual({ water: 4, food: 2 })
    for (let i = 0; i < 10; i++) expect(tire(s)).toBe(true)
    expect([s.water, s.food]).toEqual([60, 80])
    for (const [water, food, lack] of [[3, 50, ['water']], [50, 1, ['food']], [0, 0, ['water', 'food']]] as [number, number, string[]][]) {
      Object.assign(s, { water, food })
      expect([weak(s), tire(s), s.water, s.food]).toEqual([lack, false, water, food])
    }
    // 3.2 stands as 4 in the corner, so it is enough, and nobody gets less than nothing.
    Object.assign(s, { water: 3.2, food: 1.1 })
    expect([tire(s), s.water, s.food]).toEqual([true, 0, 0])
  })

  it('turns the hero over once and leaves him where and how he was', () => {
    const r = survivor(fresh()), look = (t: number) => { pose(r, { idle: 1 }); r.g.position.set(5, 0.07, -3); somersault(r, t, 1.2); return { y: r.g.position.y, off: Math.hypot(r.g.position.x - 5, r.g.position.z + 3), turn: r.g.rotation.x, facing: r.g.rotation.y, hips: r.hips.position.y } }
    const start = look(0), middle = look(ROLL.time * 0.48), end = look(ROLL.time)
    for (const v of [start, end]) { expect(v.y).toBeCloseTo(0.07, 1); expect(v.off).toBeLessThan(0.1); expect(Math.sin(v.turn)).toBeCloseTo(0, 1); expect(v.hips).toBeCloseTo(0.92, 1) }
    // Head down in the middle, curled up, and above the ground.
    expect(Math.cos(middle.turn)).toBeLessThan(-0.9)
    expect(middle.hips).toBeLessThan(0.6)
    expect(middle.y).toBeGreaterThan(0.7)
    expect(middle.facing).toBeCloseTo(1.2)
    upright(r)
    expect([r.g.rotation.x, r.hold.rotation.z]).toEqual([0, 0])
  })
})

describe('Sever blows', () => {
  it('are announced long enough to roll away, heavy ones the longest', () => {
    for (const f of enemies) {
      expect(signOf(f), f.kind).toBeGreaterThanOrEqual(heavy(f) ? 0.9 : 0.55)
      expect(leadOf(f), f.kind).toBeGreaterThan(0)
    }
    const slow = enemies.filter(heavy), rest = enemies.filter((f) => !heavy(f))
    expect(slow.map((f) => f.kind).sort()).toEqual(['boss', 'brute', 'commandant', 'heavy', 'storekeeper', 'tug', 'zero'])
    expect(Math.min(...slow.map((f) => +signOf(f)))).toBeGreaterThan(Math.max(...rest.map((f) => +signOf(f))))
  })

  it('come neither later nor less often than without a sign', () => {
    for (const f of enemies) {
      // Quick ones took 0.6 seconds for a whole blow, all others 0.95, and hit just before the middle of it.
      const long = f.kind === 'runner' || f.spec.quick || f.spec.animal ? 0.6 : 0.95
      expect(signOf(f) - leadOf(f), f.kind).toBeCloseTo(long * 0.49, 5)
      // The next sign begins only after the last blow is over.
      expect(leadOf(f) + long, f.kind).toBeLessThan(f.spec.delay)
      expect(reach(f.spec), f.kind).toBeCloseTo(1.5 * f.spec.size + 0.25)
    }
  })

  it('run from the sign over the hit to the end without a jump', () => {
    for (const f of enemies) {
      const at = (aim: number) => stage({ ...f, aim }), dt = 1 / 600
      expect([at(0), stage({ ...f, aim: 1, alert: false })], f.kind).toEqual([0, 0])
      let t = leadOf(f), act = at(t)
      expect(act).toBeLessThan(0.5)
      for (; act < 0.5; t += dt) act += dt * tempo({ ...f, act })
      expect(t, f.kind).toBeCloseTo(signOf(f), 1)
    }
  })

  it('hit only in front once he has rolled around them', () => {
    const f = { x: 0, z: 0, dir: 0 }
    expect([flank(f, { x: 0, z: 1 }), flank(f, { x: 0.5, z: 1 }), flank(f, { x: 1, z: 0 }), flank(f, { x: 0, z: -1 })]).toEqual([false, false, true, true])
  })
})
