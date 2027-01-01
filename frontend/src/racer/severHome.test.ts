import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { BUFFS, FROM, ITEMS, madeAt, RECIPES, WEARS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { ROADS, startRun, stepRun } from '../../sever/roads.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

const dishes = Object.keys(RECIPES).filter((k) => RECIPES[k].at === 'stove')

describe('Sever house', () => {
  it('cooks a dish for every strength, each from things that can be found', () => {
    expect(dishes.map((k) => ITEMS[k].buff).sort()).toEqual(Object.keys(BUFFS).sort())
    // Bottles only lie in boxes: no dish may wait for one, there is a well in the yard.
    for (const k of dishes) expect(RECIPES[k].cost.water, k).toBeUndefined()
    for (const k of dishes) {
      expect(madeAt(k), k).toBe('stove')
      expect(ITEMS[k].long, k).toBeGreaterThanOrEqual(480)
      // More filling than what goes into it is worth raw, or nobody would cook.
      expect(ITEMS[k].food, k).toBeGreaterThan(Object.entries(RECIPES[k].cost).reduce((sum, [i, n]) => sum + (ITEMS[i].food || 0) * (n as number), 0))
      for (const i of Object.keys(RECIPES[k].cost)) expect(FROM[i] || ITEMS[i].note, i + ' for ' + k).toBeTruthy()
    }
    // The first one needs nothing from far away, and the stove is there from the beginning.
    expect(Object.keys(RECIPES.skewer.cost).sort()).toEqual(['berry', 'log', 'meat'])
    expect(inv.staffed(inv.fresh(), RECIPES.skewer)).toBe(true)
  })

  it('lets one meal work at a time and only for a while', () => {
    const s = inv.fresh()
    expect(inv.buffed(s)).toBeNull()
    inv.feast(s, 'broth')
    expect([inv.buffed(s, 'tough')?.k, inv.maxHp(s), inv.lasts(s)]).toEqual(['tough', 130, '8 мин'])
    inv.feast(s, 'porridge')
    expect([inv.buffed(s, 'tough'), inv.maxHp(s)]).toEqual([null, 100])
    // Of what gets through the clothes a fifth stays away.
    expect(inv.guard(s)).toBe(Math.round(100 - (100 - inv.defence(s)) * 0.8))
    s.time += ITEMS.porridge.long - 30
    expect(inv.lasts(s)).toBe('30 с')
    s.time += 30
    expect([inv.buffed(s), inv.guard(s)]).toEqual([null, inv.defence(s)])
    // Plain food does nothing but fill.
    inv.feast(s, 'berry')
    expect(inv.buffed(s)).toBeNull()
  })

  it('steps aside faster on light feet', () => {
    const way = (quick: number) => { const run = startRun({}, ROADS.bor, false, 3, { quick }); for (let i = 0; i < 20; i++) stepRun(run, { dir: 1 }); return run.x }
    expect(way(1.25)).toBeGreaterThan(way(1) * 1.2)
  })

  it('keeps clothes and armour in the storehouse, where recipes find them', () => {
    const s = inv.fresh()
    s.chest = [inv.make('vest'), inv.make('cap'), inv.make('helmet')]
    expect(WEARS).toEqual(['head', 'body', 'legs', 'feet', 'back'])
    // At home it counts, on a trip it is far away.
    expect(inv.count(s, 'vest')).toBe(1)
    expect(inv.count({ ...s, zone: 2 }, 'vest')).toBe(0)
    // The best of everything goes on, what he wore before stays there.
    expect(inv.dress(s)).toBe(2)
    expect([s.gear.head.k, s.gear.body.k, s.chest.filter(Boolean).map((o: any) => o.k).sort()]).toEqual(['helmet', 'vest', ['cap', 'jacket']])
    expect(inv.dress(s)).toBe(0)
    // A better piece in the backpack counts as well, what he wore goes there.
    s.bag[4] = inv.make('armor')
    expect([inv.dress(s), s.gear.body.k, s.bag[4].k]).toEqual([1, 'armor', 'vest'])
    // A game from the days of the wardrobe brings what hung in it along, see severStoreroom.test.ts.
    const { buff: _, ...old } = s, now = inv.restore(JSON.stringify({ ...old, closet: [inv.make('jeans'), null] }), null)
    expect([now.closet, inv.count(now, 'jeans'), now.buff]).toEqual([undefined, 1, null])
  })
})
