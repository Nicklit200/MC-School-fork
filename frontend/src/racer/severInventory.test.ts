import { describe, expect, it } from 'vitest'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { BUILDS, ITEMS, NODES, RECIPES, STEPS } from '../../sever/data.js'

describe('Sever inventory', () => {
  it('keeps the pack closed until a backpack is worn', () => {
    const s = inv.fresh()
    expect(inv.slotCount(s)).toBe(inv.POCKETS)
    expect(inv.give(s, 'log', 20 * inv.POCKETS + 5)).toBe(5)
    s.gear.back = inv.make('pack')
    expect(inv.give(s, 'log', 5)).toBe(0)
    expect(inv.unequip(s, 'back')).toBe(false)
  })

  it('stacks, swaps and splits without losing items', () => {
    const s = inv.fresh()
    inv.give(s, 'stone', 18)
    s.bag[1] = inv.make('stone', 7)
    inv.shift(s.bag, 1, s.bag, 0)
    expect([s.bag[0].n, s.bag[1].n]).toEqual([20, 5])
    inv.split(s.bag, inv.slotCount(s), 0)
    expect(inv.sumOf(s.bag, 'stone')).toBe(25)
  })

  it('requires tools for trees, boulders and ore, and tools break', () => {
    expect([NODES.tree.tool, NODES.rock.tool, NODES.ore.tool]).toEqual(['axe', 'pick', 'pick'])
    const s = inv.fresh()
    expect(inv.findTool(s, 'axe')).toBeNull()
    inv.give(s, 'axe')
    const axe = inv.findTool(s, 'axe')
    axe.w = 1
    expect(inv.wearOut(s, axe)).toBe(true)
    expect(inv.findTool(s, 'axe')).toBeNull()
  })

  it('takes nothing when the cost is not covered', () => {
    const s = inv.fresh()
    inv.give(s, 'log', 2)
    expect(inv.take(s, 'log', 3)).toBe(false)
    expect(inv.count(s, 'log')).toBe(2)
  })

  it('only references items that exist', () => {
    for (const { cost } of [...Object.values(RECIPES), ...Object.values(BUILDS)] as { cost: object }[])
      for (const k of Object.keys(cost)) expect(ITEMS[k], k).toBeTruthy()
    for (const k of Object.keys(RECIPES)) expect(ITEMS[k], k).toBeTruthy()
  })

  it('can finish every campaign step', () => {
    const s = inv.fresh()
    for (const step of STEPS) {
      expect(inv.advance(s)).toBe(false)
      for (const task of step.tasks) inv.note(s, task.key, task.n)
      expect(inv.advance(s)).toBe(true)
    }
    expect(inv.current(s)).toBeNull()
  })

  it('keeps circuit boards and gear after death', () => {
    const s = inv.fresh()
    inv.give(s, 'chip', 2)
    inv.give(s, 'axe')
    inv.give(s, 'log', 10)
    inv.afterDeath(s)
    expect(inv.sumOf(s.bag, 'chip')).toBe(2)
    expect(inv.findTool(s, 'axe')).toBeTruthy()
    expect(inv.sumOf(s.bag, 'log')).toBeLessThan(10)
  })

  it('moves loot from a first edition save and survives damaged data', () => {
    const s = inv.restore(null, JSON.stringify({ xp: 300, inv: { tree: 30 }, built: [{ t: 'bench' }] }))
    expect(s.xp).toBe(300)
    expect(inv.sumOf(s.chest, 'log')).toBe(36)
    expect(inv.restore('{broken', null).step).toBe(0)
  })
})
