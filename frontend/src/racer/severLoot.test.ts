import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { POOLS, roll } from '../../sever/loot.js'
// @ts-ignore: plain JS game module
import { FOES, FROM, ITEMS, RECIPES } from '../../sever/data.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

type Stack = { k: string; n: number; w?: number }
const many = (pool: string, tier: number, room: number): Stack[][] => Array.from({ length: 200 }, (_, i) => roll(pool, tier, i * 7919 + 13, room))

describe('Sever loot', () => {
  it('knows everything that may lie somewhere, and tells where it comes from', () => {
    const found = [...Object.values(POOLS).flatMap((p: any) => p.items.map((v: any[]) => v[0])), ...Object.values(FOES).flatMap((f: any) => Object.keys(f.loot))]
    for (const k of found) {
      expect(ITEMS[k], k).toBeTruthy()
      expect(Boolean(FROM[k] || RECIPES[k]), k).toBe(true)
    }
  })

  it('gives the same things for the same seed', () => {
    expect(roll('store', 1, 4711, 24)).toEqual(roll('store', 1, 4711, 24))
    expect(roll('store', 1, 4711, 24)).not.toEqual(roll('store', 1, 4712, 24))
  })

  it.each(Object.keys(POOLS))('never overfills a box: %s', (name) => {
    for (const tier of [0, 1, 2]) for (const list of many(name, tier, 6)) {
      expect(list.length).toBeLessThanOrEqual(6)
      for (const o of list) expect(o.n >= 1 && o.n <= (ITEMS[o.k].max || 1), o.k).toBe(true)
    }
  })

  it('keeps open shelves poor, boarded ones fair and the ones behind a grille full', () => {
    const [open, bar, saw] = [0, 1, 2].map((tier) => many('store', tier, 24).map((l) => l.length))
    const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length
    expect(mean(open)).toBeLessThan(3)
    expect(mean(bar)).toBeGreaterThan(5)
    expect(mean(bar)).toBeLessThan(14)
    expect(Math.min(...saw)).toBe(24)
    for (const list of many('store', 2, 24)) for (const o of list) expect(o.n).toBeGreaterThanOrEqual(Math.floor((ITEMS[o.k].max || 1) * 0.6))
  })

  it('always gives what a place promises', () => {
    for (let seed = 0; seed < 50; seed++) expect(roll('parts', 1, seed, 12, { motor: 1, disc: 2 }).slice(0, 2)).toEqual([{ k: 'motor', n: 1 }, { k: 'disc', n: 2 }])
  })
})
