import { describe, expect, it } from 'vitest'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { BRANCHES, BUILDS, FIXES, FROM, GRADES, ITEMS, NODES, madeAt, RECIPES, SKILLS, STEPS } from '../../sever/data.js'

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

  it('makes every item reachable from raw things found in the world', () => {
    const have = new Set(Object.keys(FROM).filter(k => !RECIPES[k]))
    for (const k of ['truck', 'rag', 'bat']) if (ITEMS[k]) have.add(k)
    for (let i = 0; i < 12; i++)
      for (const [k, r] of Object.entries(RECIPES) as [string, { cost: object }][])
        if (Object.keys(r.cost).every(c => have.has(c))) have.add(k)
    for (const k of Object.keys(RECIPES)) expect(have.has(k), k).toBe(true)
    for (const b of Object.values(BUILDS) as { cost: object }[]) for (const k of Object.keys(b.cost)) expect(have.has(k), k).toBe(true)
  })

  it('melts batches one after another and hands them over once', () => {
    const s = inv.fresh()
    expect(inv.smelt(s, 'ingot')).toBe(false)
    s.built.push({ t: 'furnace', line: [] })
    inv.give(s, 'iron', 4)
    inv.give(s, 'log', 2)
    expect([inv.smelt(s, 'ingot'), inv.smelt(s, 'ingot'), inv.smelt(s, 'ingot')]).toEqual([true, true, false])
    expect(inv.heat(s, 7.9)).toBe(false)
    expect(inv.heat(s, 0.2)).toBe(true)
    expect(inv.unload(s)).toEqual({ ingot: 1 })
    expect(inv.unload(s)).toEqual({})
    expect(s.built[0].line).toHaveLength(1)
  })

  it('upgrades and repairs walls only for the full price', () => {
    const s = inv.fresh(), wall = { t: 'loop', grade: 0, hp: 10 }
    expect(inv.upgrade(s, wall)).toBe(false)
    expect(inv.repair(s, wall)).toBe(false)
    inv.give(s, 'log', 1)
    expect(inv.repair(s, wall)).toBe(true)
    expect(wall.hp).toBe(GRADES[0].hp)
    inv.give(s, 'stone', 4)
    expect(inv.upgrade(s, wall)).toBe(true)
    expect([wall.grade, wall.hp, inv.count(s, 'stone')]).toEqual([1, GRADES[1].hp, 0])
  })

  it('loads the gun from the bag and never invents rounds', () => {
    const s = inv.fresh()
    expect(inv.reload(s)).toBe(0)
    s.gear.gun = inv.make('pistol')
    inv.give(s, 'ammo', 5)
    expect([inv.reload(s), s.gear.gun.m, inv.sumOf(s.bag, 'ammo'), inv.reload(s)]).toEqual([5, 5, 0, 0])
  })

  it('carries a save from before the furnace into the new story', () => {
    const old = { v: 2, look: {}, step: 8, xp: 420, count: {}, base: {}, bag: inv.fresh().bag, gear: { weapon: { k: 'bat', n: 1, w: 20 } }, built: [{ t: 'wall', x: 1, z: 1, rot: 0, hp: 5 }] }
    const s = inv.restore(JSON.stringify(old), null)
    expect([s.step, s.xp, s.gear.weapon.k, s.gear.gun, s.built[0].hp]).toEqual([8, 420, 'bat', null, GRADES[0].hp])
    const late = inv.restore(JSON.stringify({ ...old, step: 23, won: true }), null)
    expect(STEPS[late.step].tasks[0].key).toBe('get:coal')
    expect(inv.restore(JSON.stringify(s), null).step).toBe(8)
  })

  it('gives one skill point per level and fills the tree at level 100', () => {
    const s = inv.fresh()
    expect([inv.level(s).l, inv.points(s), inv.maxHp(s)]).toEqual([1, 1, 100])
    expect(inv.learn(s, 'mine')).toBe(false)
    expect(inv.learn(s, 'wood')).toBe(true)
    expect(inv.learn(s, 'wood')).toBe(false)
    s.xp = 1e9
    expect(inv.level(s).l).toBe(100)
    expect(BRANCHES.flatMap((b: [string, string[]]) => b[1]).sort()).toEqual(Object.keys(SKILLS).sort())
    for (const [, list] of BRANCHES) for (const k of list) while (inv.rank(s, k) < 10) expect(inv.learn(s, k), k).toBe(true)
    expect([inv.points(s), inv.maxHp(s), inv.bonus(s, 'melee')]).toEqual([0, 120, 0.2])
    s.gear.back = inv.make('pack')
    expect(inv.slotCount(s)).toBe(s.bag.length)
  })

  it('mends tools at rank five and guns at rank ten', () => {
    const s = inv.fresh(), axe = { k: 'axe', n: 1, w: 3 }, gun = { k: 'pistol', n: 1, w: 3 }
    for (const k of Object.keys(FIXES)) expect(ITEMS[k].wear, k).toBeGreaterThan(0)
    for (const k of ['log', 'stone', 'steel']) inv.give(s, k, 1)
    expect(inv.mend(s, axe)).toBe(false)
    s.skills.craft = 5
    expect([inv.mend(s, axe), axe.w, inv.count(s, 'log'), inv.mend(s, gun)]).toEqual([true, ITEMS.axe.wear, 0, false])
    s.skills.craft = 10
    expect(inv.mend(s, gun)).toBe(true)
  })

  it('shows real furnace seconds and speeds them up with the skill', () => {
    const s = inv.fresh()
    s.built.push({ t: 'furnace', x: 0, z: 0, rot: 0, line: [{ k: 'ingot', n: 1, left: 12 }] })
    const b = s.built[0].line[0]
    expect(inv.secondsOf(s, b)).toBe(12)
    s.skills.smelt = 10
    expect(inv.secondsOf(s, b)).toBe(10)
    inv.heat(s, 5)
    expect(inv.secondsOf(s, b)).toBe(5)
    expect(inv.heat(s, 5.1)).toBe(true)
  })

  it('starts the base with a handmade bench that makes the other stations', () => {
    for (const k of ['bench', 'smallbox']) expect(madeAt(k)).toBe('items')
    for (const k of ['furnace', 'gunbench', 'siren', 'radio', 'machete']) expect(madeAt(k)).toBe('bench')
    for (const k of ['wall', 'loop', 'gate', 'floor', 'box']) expect(madeAt(k)).toBe('build')
    // Nothing the bench or the first furnace needs may come out of a furnace.
    for (const k of ['bench', 'furnace']) for (const i of Object.keys(BUILDS[k].cost)) expect(RECIPES[i]?.at, i).not.toBe('furnace')
    for (const k of Object.keys(BUILDS)) expect(RECIPES[k], k).toBeUndefined()
  })

  it('lets the hero make a small box by hand', () => {
    const s = inv.fresh(), b = BUILDS.smallbox
    expect([b.hand, b.at, b.cells]).toEqual([true, undefined, 10])
    expect(b.cells).toBeLessThan(BUILDS.box.cells)
    inv.give(s, 'log', 4)
    expect(inv.canMake(s, 'smallbox')).toBe(true)
    // Its content counts for crafting at home.
    s.built.push({ t: 'smallbox', x: 0, z: 0, rot: 0, store: Array(b.cells).fill(null) })
    inv.put(s.built[0].store, b.cells, 'iron', 3)
    expect(inv.count(s, 'iron')).toBe(3)
  })

  it('moves loot from a first edition save and survives damaged data', () => {
    const s = inv.restore(null, JSON.stringify({ xp: 300, inv: { tree: 30 }, built: [{ t: 'bench' }] }))
    expect(s.xp).toBe(300)
    expect(inv.sumOf(s.chest, 'log')).toBe(36)
    expect(inv.restore('{broken', null).step).toBe(0)
  })
})
