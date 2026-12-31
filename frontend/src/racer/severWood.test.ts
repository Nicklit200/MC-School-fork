import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import { Group } from 'three'
// @ts-ignore: plain JS game module
import { createWorld } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import { fresh, gone, leaves, regrow } from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { BUILDS, FROM, isTree, NODES, RECIPES, ZONES } from '../../sever/data.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// There is no picture in these tests: a canvas that accepts everything is enough to build the places.
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
})

// Every place is built once, that takes long enough.
const seen = new Map<number, ReturnType<typeof look>>()
const trees = (zone: number) => { if (!seen.has(zone)) seen.set(zone, look(zone)); return seen.get(zone)! }
const look = (zone: number) => {
  const world = createWorld(new Group(), Object.assign(fresh(), { zone }), true), count: Record<string, number> = {}
  for (const o of world.objects) if (isTree(o.t)) count[o.t] = (count[o.t] || 0) + 1
  return { world, count, sorts: Object.keys(count).sort(), all: Object.values(count).reduce((a, b) => a + b, 0) }
}

describe('Sever trees', () => {
  it('grow only pines at home, every other wood lies further away', () => {
    expect(trees(0).sorts).toEqual(['tree'])
    expect(trees(1).sorts).toEqual(['birch', 'tree'])
    expect(trees(4).count.oak).toBeGreaterThan(5)
    expect(trees(5).sorts).toEqual(['maple'])
    expect(trees(6).count.maple).toBeGreaterThan(2)
    for (const zone of [0, 1, 2, 3, 5, 6]) expect(trees(zone).count.oak, 'oak in ' + zone).toBeUndefined()
    for (const zone of [0, 2, 3, 4, 5, 6]) expect(trees(zone).count.birch, 'birch in ' + zone).toBeUndefined()
    for (const zone of [0, 1, 2, 3, 4]) expect(trees(zone).count.maple, 'maple in ' + zone).toBeUndefined()
  }, 30000)

  it('and bushes give little, and grow again only after a while', () => {
    for (const [k, n] of Object.entries(NODES) as [string, { tool?: string; gives: [string, number, number?] }][]) {
      expect(n.gives[1], k).toBeLessThanOrEqual(2)
      if (!n.tool && k !== 'fruit') expect(n.gives[1], k).toBe(1)
      expect(n.gives[2] ?? 0, k).toBeLessThan(0.5)
    }
    // One bush of the yard, picked just now, ten minutes ago and a quarter of an hour ago.
    const yard = (ago: number | null) => {
      const s = Object.assign(fresh(), { time: 5000 }), first = trees(0).world.objects.find((o: any) => o.t === 'bush')
      if (ago !== null) s.taken[first.id] = s.time - ago
      return createWorld(new Group(), s, true).objects.some((o: any) => o.id === first.id)
    }
    expect([null, 1, 600, 900].map(yard)).toEqual([true, false, false, true])
  }, 30000)

  it('come up again at home while he is there, but not before his eyes', () => {
    const s = Object.assign(fresh(), { time: 5000 }), first = trees(0).world.objects.find((o: any) => o.t === 'bush')
    s.taken[first.id] = s.time - 900
    // He has just picked it, the yard is built, and then a quarter of an hour passes.
    Object.assign(s, { time: s.time - 890 })
    const world = createWorld(new Group(), s, true), there = () => world.objects.some((o: any) => o.id === first.id)
    expect(there()).toBe(false)
    Object.assign(s, { time: 5000, x: first.x + 3, z: first.z })
    world.sprout()
    expect(there()).toBe(false)
    s.x = first.x + 20
    world.sprout()
    expect(there()).toBe(true)
    expect(s.taken[first.id]).toBeUndefined()
    // Only once.
    const n = world.objects.length
    world.sprout()
    expect(world.objects.length).toBe(n)
  }, 30000)

  it('is back for a part on the next trip, all of it after a while, and boxes every time', () => {
    const s = Object.assign(fresh(), { zone: 1, time: 5000 }), ids = Array.from({ length: 80 }, (_, i) => '1:' + i)
    ids.forEach((id, i) => { s.time += 0.7; gone(s, id, i >= 4) })
    gone(s, '2:7', true)
    const away = () => Object.keys(s.taken).filter((k) => k.startsWith('1:'))
    regrow(s, 1)
    // The four boxes are full again, of the rest about half is there.
    expect(away().some((k) => +k.slice(2) < 4)).toBe(false)
    expect(away().length).toBeGreaterThan(20)
    expect(away().length).toBeLessThan(56)
    // Going in and out does not help.
    const before = away()
    for (let i = 0; i < 6; i++) regrow(s, 1)
    expect(away()).toEqual(before)
    s.time += 721
    regrow(s, 1)
    expect(away()).toEqual([])
    // Another place keeps its own time, and home is no trip.
    expect(s.taken['2:7']).toBeDefined()
    s.zone = 0
    gone(s, '0:3', false)
    regrow(s, 0)
    expect(s.taken['0:3']).toBe(s.time)
  })

  it('do not fill a box again that he has only looked into, a new trip does', () => {
    const s = Object.assign(fresh(), { zone: 1 }), load = () => createWorld(new Group(), s, true).objects.filter((o: any) => o.loot), say = (list: any[]) => list.map((o) => [o.id, o.loot.filter(Boolean)])
    const boxes = load()
    expect(boxes.length).toBe(4)
    // He takes all but the last thing out of three of them, and everything out of the fourth.
    for (const o of boxes) { leaves(s, o.id, o.loot); let kept = false; o.loot.forEach((v: unknown, i: number) => { if (v && kept) o.loot[i] = null; kept ||= !!v }) }
    boxes[3].loot.fill(null)
    gone(s, boxes[3].id, false)
    const left = say(boxes.slice(0, 3))
    expect(say(load())).toEqual(left)
    // The page was closed in between.
    Object.assign(s, JSON.parse(JSON.stringify(s)))
    expect(say(load())).toEqual(left)
    regrow(s, 2)
    expect(Object.keys(s.rests).length).toBe(3)
    regrow(s, 1)
    expect([Object.keys(s.rests), load().length]).toEqual([[], 4])
  }, 30000)

  it('and everything else stay where they are when the blueprint is taken', () => {
    for (const zone of [3]) {
      const at = (prints: number[]) => createWorld(new Group(), Object.assign(fresh(), { zone, prints, folk: { gunsmith: { x: -13, z: -8, t: -999 } } }), true).objects.filter((o: any) => o.t !== 'print').map((o: any) => [o.t, o.x, o.z])
      expect(at([zone]), 'place ' + zone).toEqual(at([]))
    }
  }, 30000)

  it('leave room to walk and to see', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map((zone) => trees(zone).all)).toEqual([18, 30, 5, 4, 10, 13, 10])
  })

  it('can all be cut, give their own wood and become their own board', () => {
    for (let zone = 0; zone < 7; zone++) for (const o of trees(zone).world.objects) if (isTree(o.t)) { expect(o.node, o.t + ' in ' + zone).toBe(NODES[o.t]); expect(o.node.tool).toBe('axe') }
    for (const t of ['birch', 'oak', 'maple']) {
      const log = NODES[t].gives[0]
      expect(FROM[log], log).toBeTruthy()
      expect(RECIPES[t + 'plank'].cost[log]).toBeGreaterThan(0)
      expect(Object.values({ ...RECIPES, ...BUILDS }).some((r: any) => r.cost?.[t + 'plank']), t + 'plank').toBe(true)
    }
  })

  it('are named on the map where they grow', () => {
    for (let zone = 0; zone < 7; zone++) for (const t of trees(zone).sorts) expect(ZONES[zone].marks, ZONES[zone].name).toContain(t)
  })

  it('keep the apple trees standing after the apples are picked', () => {
    const { world } = trees(4), tree = world.objects.find((o: any) => o.t === 'fruit'), before = world.objects.length
    tree.empty = true
    world.restyle(tree)
    expect(world.objects.length).toBe(before)
    expect(tree.g.parent).toBeTruthy()
  })
})
