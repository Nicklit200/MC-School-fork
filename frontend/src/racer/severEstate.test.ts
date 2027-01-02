import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import { Group } from 'three'
// @ts-ignore: plain JS game module
import { createWorld } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as E from '../../sever/estate.js'
// @ts-ignore: plain JS game module
import { AT, CHAMBERS, GATES, LINE, PINES, RECOVER, STONES, TRAIL, LAWN, WINGS, YARD, inside } from '../../sever/plot.js'
// @ts-ignore: plain JS game module
import { BUILDS, FOLK, FORT, GRADES, ITEMS, LEVELS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { room, used } from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import * as works from '../../sever/works.js'
// @ts-ignore: plain JS game module
import * as labor from '../../sever/labor.js'
// @ts-ignore: plain JS game module
import { site } from '../../sever/growth.js'

vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
})

const { worth } = works
const ALL = Object.keys(FOLK), folk = (...who: string[]) => Object.fromEntries(who.map((k) => [k, { x: 0, z: 9, t: 0 }]))
// Somebody who has everything, and whoever is needed lives with him.
const rich = (more: object = {}) => {
  const s = Object.assign(inv.fresh(), { zone: 0, folk: folk(...ALL), town: { at: 1 } }, more) as any
  // As much as the whole house takes, and a little more.
  const all: Record<string, number> = {}
  for (const id of E.IDS) for (const l of E.PARTS[id].levels) for (const [k, n] of Object.entries(l.cost as Record<string, number>)) all[k] = (all[k] || 3) + n
  s.chest = Object.entries(all).map(([k, n]) => ({ k, n }))
  E.sync(s)
  return s
}
const tally = (s: any) => { const all: Record<string, number> = {}; for (const l of [s.bag, s.chest, ...s.built.map((b: any) => b.store || [])]) for (const o of l) if (o) all[o.k] = (all[o.k] || 0) + o.n; return all }
const dice = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
const world = (s: any) => createWorld(new Group(), s, true) as any
const again = (s: any) => inv.restore(JSON.stringify(s), null) as any

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

describe('Sever estate: the rules', () => {
  it('has known things in every price, a sign for every gift, and words without long dashes', () => {
    for (const id of E.IDS) for (const l of E.PARTS[id].levels) {
      expect(Object.keys(l.cost).every((k) => ITEMS[k]), id + l.name).toBe(true)
      expect(l.gives.length).toBeGreaterThan(0)
      expect(JSON.stringify(l)).not.toMatch(/[—–]/)
      expect(!l.who || !!FOLK[l.who]).toBe(true)
      for (const m of l.marks || []) if (m.startsWith('build:') && !['build:fort', 'build:kitchen', 'build:home'].includes(m)) expect(BUILDS[m.slice(6)], m).toBeTruthy()
    }
  })

  it('takes about as much as the single buildings did', () => {
    const sum = (list: any[]) => list.reduce((a, c) => a + Object.values(c as Record<string, number>).reduce((x, n) => x + n, 0), 0)
    const now = sum(E.IDS.flatMap((id: string) => E.PARTS[id].levels.map((l: any) => l.cost)))
    // Everything that could be built once, all its levels, four beds, and a dozen walls of steel around the old house.
    const single = Object.entries(BUILDS).filter(([k, b]: any) => !FORT.includes(k) && !b.decor && !['bike', 'moto', 'floor'].includes(k)).map(([k, b]: any) => [b.cost, k === 'field' ? 4 : 1]).flatMap(([c, n]: any) => Array(n).fill(c))
    const then = sum([...single, ...Object.values(LEVELS).flat().map((l: any) => l.cost), ...Array(12).fill(BUILDS.wall.cost), ...Array(12).fill(GRADES[1].cost), ...Array(12).fill(GRADES[2].cost)])
    expect(now).toBeGreaterThan(then * 0.75)
    expect(now).toBeLessThan(then * 1.35)
    // The first level of everything is cheap.
    for (const id of ['house', 'workshop', 'carpentry', 'smeltery', 'store', 'farm']) expect(sum([E.PARTS[id].levels[0].cost])).toBeLessThan(18)
  })

  it.each([1, 2, 3, 4, 5, 6])('builds every part from the first to the last level in any order (%i)', (seed) => {
    const s = rich(), roll = dice(seed * 7919), done: string[] = []
    s.hp = inv.maxHp(s)
    for (let i = 0; i < 400; i++) {
      const open = E.open(s)
      if (!open.length) break
      const id = open[Math.floor(roll() * open.length)], cost = E.next(s, id).cost, had = tally(s), was = E.levelOf(s, id)
      expect(E.build(s, id)).toBeTruthy()
      done.push(id)
      expect(E.levelOf(s, id)).toBe(was + 1)
      const now = tally(s)
      for (const k of Object.keys(ITEMS)) expect((had[k] || 0) - (now[k] || 0), id + was + ' ' + k).toBe(cost[k] || 0)
      // What stands is what the levels say, each thing once and at its place.
      const want = E.stations(s), have = s.built.filter((b: any) => b.mod)
      expect(have.map((b: any) => [b.t, b.x, b.z, b.grade || 0, b.i])).toEqual(want.map((q: any) => [q.t, q.x, q.z, q.grade || 0, q.i]))
      expect(new Set(have.map((b: any) => b.t + ':' + b.i)).size).toBe(have.length)
      expect(s.built.every((b: any) => !FORT.includes(b.t) || b.hp === inv.fortHp(b, s))).toBe(true)
      const see = (v: any) => v.built.map((b: any) => [b.t, b.x, b.z, b.rot, b.grade || 0, b.i, b.mod, b.hp])
      expect(see(again(s))).toEqual(see(s))
    }
    expect(done.length).toBe(E.IDS.reduce((a: number, id: string) => a + E.topOf(id), 0))
    expect(E.IDS.every((id: string) => !E.next(s, id))).toBe(true)
    // Everything the story asks for has been counted, and every station is as good as it gets.
    for (const k of ['bench', 'saw', 'furnace', 'gunbench', 'smithy', 'smeltery', 'sawmill', 'barn', 'garage', 'carbay', 'pot', 'field', 'coop', 'siren', 'radio', 'mine', 'smallbox', 'box', 'wardrobe', 'wall', 'loop', 'gate']) expect(s.count['build:' + k], k).toBeGreaterThan(0)
    expect([s.count['build:fort'], s.count.up, s.count['build:field']]).toEqual([1, 2, 4])
    expect(['gunbench', 'saw', 'furnace', 'garage', 'smithy'].map((t) => inv.levelOf(s, t))).toEqual([3, 2, 2, 3, 2])
    expect(room(s)).toBe(400)
    expect(inv.maxHp(s)).toBe(inv.maxHp({ ...s, estate: { ...s.estate, house: 0 } }) + 25)
    expect(s.hp).toBe(inv.maxHp(s))
  })

  it('says what is missing: a bench, a master, five people, material, peace', () => {
    const s = rich({ folk: {}, town: undefined })
    delete s.town
    expect(E.needs(s, 'carpentry')).toEqual([{ ok: false, text: 'Сначала верстак' }])
    expect(E.can(s, 'carpentry')).toBe(false)
    E.build(s, 'workshop'); E.build(s, 'carpentry')
    expect(E.needs(s, 'carpentry')[0]).toMatchObject({ ok: false, folk: 'carpenter' })
    s.folk = folk('carpenter')
    expect(E.build(s, 'carpentry')).toBeTruthy()
    // Level three takes its master and nobody else. Five of them have to live here only for the greatest storehouse and for the forge.
    expect(E.needs(s, 'carpentry').map((q: any) => [q.ok, q.folk])).toEqual([[true, 'carpenter']])
    for (let i = 0; i < 3; i++) expect(E.build(s, 'store')).toBeTruthy()
    expect(E.needs(s, 'store').at(-1)).toMatchObject({ ok: false, text: 'Нужно пять жителей' })
    s.wave = 1
    expect([E.can(s, 'house'), E.hindered(s)]).toEqual([false, 'Сначала отбейте атаку'])
    s.wave = 0; s.zone = 4
    expect(E.can(s, 'house')).toBe(false)
    s.zone = 0; s.chest = []
    expect([E.ready(s, 'house'), E.can(s, 'house'), E.build(s, 'house')]).toEqual([true, false, null])
  })

  it('leads every task of the story to a part', () => {
    const s = inv.fresh() as any
    for (const goal of ['build:bench', 'build:saw', 'build:furnace', 'build:gunbench', 'build:siren', 'build:radio', 'build:garage', 'build:mine', 'build:wall', 'build:loop', 'fort', 'up:house', 'up:gunbench', 'up:saw', 'up:furnace', 'up:garage', 'build:carbay', 'build:field', 'build:coop', 'build:pot', 'build:barn']) expect(E.aimOf(s, goal), goal).toBeTruthy()
  })
})

describe('Sever estate: who lives where', () => {
  it('gives everybody a sleeping bag first, then a bed under the roof, then a chamber in his own wing', () => {
    const s = rich({ folk: folk(...ALL) })
    for (const k of ALL) {
      const { part } = CHAMBERS[k]
      expect(E.homeOf(s, k)).toMatchObject({ bag: true, part })
      while (E.next(s, part)) { E.build(s, 'workshop'); E.build(s, part) }
      const h = E.homeOf(s, k)
      expect(h.bag).toBeUndefined()
      expect(inside(h.spot[0], h.spot[1], WINGS[part]), k).toBe(true)
      expect(inside(h.spot[0], h.spot[1], CHAMBERS[k].r), k).toBe(true)
    }
  })
})

describe('Sever estate: the ground', () => {
  it('closes the yard with sections that touch each other, and two gates in them', () => {
    const [x0, z0, x1, z1] = YARD
    expect(LINE.filter((q: any) => q.gate).map((q: any) => [q.x, q.z])).toEqual([[GATES.path.x, 18], [GATES.drive.x, 18]])
    for (const [along, at] of [[true, z0], [true, z1], [false, x0], [false, x1]] as [boolean, number][]) {
      const side = LINE.filter((q: any) => q.along === along && (along ? q.z : q.x) === at).map((q: any) => [(along ? q.x : q.z) - q.half, (along ? q.x : q.z) + q.half]).sort((a: number[], b: number[]) => a[0] - b[0])
      expect(side[0][0]).toBeCloseTo(along ? x0 : z0)
      expect(side.at(-1)![1]).toBeCloseTo(along ? x1 : z1)
      side.slice(1).forEach((q: number[], i: number) => expect(q[0]).toBeCloseTo(side[i][1]))
    }
  })
  it('keeps what grows wild off everything that is built one day', () => {
    for (const [x, z] of [...PINES, ...STONES]) for (const r of Object.values(WINGS) as number[][]) expect(inside(x, z, r, 0.4), [x, z].join()).toBe(false)
    expect(LAWN.map((q: any) => q[0])).toEqual(TRAIL.map((q: any) => q[0]))
  })
  it('knows the ground of every level for the picture', () => {
    for (const id of E.IDS) for (let l = 1; l <= E.topOf(id); l++) { const q = site(id, l); expect(q.r[2] - q.r[0], id).toBeGreaterThan(1); expect(q.high).toBeGreaterThan(1) }
  })
})

// The same way for everybody: from the court to a place before every station, to every bed, and out of both gates.
const before = (w: any, o: any) => { const q = o.desk || o, hw = q.hw ?? q.r ?? 0.3, hd = q.hd ?? q.r ?? 0.3; for (let d = 0.3; d < 1.1; d += 0.15) for (let a = 0; a < 6.28; a += 0.26) { const at = { x: q.x + Math.cos(a) * (hw + d), z: q.z + Math.sin(a) * (hd + d) }; if (!w.blocked(at.x, at.z, 0.26, 'hero') && w.joined({ x: 4.6, z: 4.4 }, at, 'hero')) return at } return null }
const TOP = Object.fromEntries(E.IDS.map((id: string) => [id, E.topOf(id)]))
const STAGES: Record<string, object> = {
  empty: {}, 'first hour': { house: 1, workshop: 1, carpentry: 1, smeltery: 1, store: 1 }, 'only the wings on the left': { workshop: 2, smeltery: 2, carpentry: 2 }, 'the garage alone': { garage: 2 }, 'carpentry without smeltery': { workshop: 1, carpentry: 3 },
  half: { house: 2, workshop: 3, carpentry: 2, smeltery: 1, store: 2, garage: 1, kitchen: 1, farm: 2, fence: 1, mast: 1, mine: 1 }, finished: TOP,
}
describe.each(Object.entries(STAGES))('Sever estate: the ways when it is %s', (_, levels) => {
  const s = rich({ estate: { ...E.START, ...levels } }), w = world(s)
  // Whoever lives here is no hindrance, see life.js.
  for (const o of w.objects) if (o.rig) o.r = 0
  it('lets the hero reach everything he can use', () => {
    for (const o of w.objects) {
      if (!['bench', 'gunbench', 'saw', 'furnace', 'smithy', 'smeltery', 'sawmill', 'barn', 'garage', 'carbay', 'pot', 'coop', 'siren', 'radio', 'mine', 'chest', 'stand', 'smallbox', 'box', 'wardrobe', 'stove', 'sofa', 'board', 'well', 'fire', 'truck', 'field'].includes(o.t)) continue
      expect(before(w, o), o.t + ' ' + [o.x, o.z]).toBeTruthy()
    }
  })
  it('lets everybody get to his bed and out of the gates', () => {
    for (const k of ALL) { const h = E.homeOf(s, k).spot, near = [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].map(([x, z]) => ({ x: h[0] + x, z: h[1] + z })).find((q) => !w.blocked(q.x, q.z, 0.24, 'hero')); expect(near, k).toBeTruthy(); expect(w.joined({ x: 4.6, z: 4.4 }, near, 'hero'), k).toBe(true) }
    for (const x of [GATES.path.x, GATES.drive.x]) expect(w.joined({ x: 4.6, z: 4.4 }, { x, z: 20.3 }, 'hero')).toBe(true)
  })
  it('lets him come to himself in the hall after a fall, not in the grass', () => {
    expect(w.blocked(RECOVER[0], RECOVER[1], 0.28, 'hero')).toBe(false)
    expect(w.joined({ x: RECOVER[0], z: RECOVER[1] }, { x: 4.6, z: 4.4 }, 'hero')).toBe(true)
    expect(inside(RECOVER[0], RECOVER[1], WINGS.house)).toBe(true)
  })
  it('keeps the horde out as long as the fence is whole, and not longer', () => {
    const at = { x: -20.3, z: 3 }, hero = { x: 4.6, z: 4.4 }, shut = !!(levels as any).fence
    expect(w.joined(at, hero, 'foe')).toBe(!shut)
    if (!shut) return
    const b = s.built.find((q: any) => q.mod === 'fence' && !q.gate && q.x === YARD[0]), o = w.objects.find((q: any) => q.built === b)
    s.built.splice(s.built.indexOf(b), 1)
    w.remove(o)
    expect(w.joined(at, hero, 'foe')).toBe(true)
  })
})

describe('Sever estate: the fence', () => {
  it('is mended piece by piece, and set up again where it has fallen', () => {
    const s = rich()
    E.build(s, 'fence')
    const all = E.fence(s), n = all.length
    expect(E.damage(s).n).toBe(0)
    all[3].hp = 10
    const b = all[7]
    s.built.splice(s.built.indexOf(b), 1)
    s.ruins.push({ t: b.t, mod: 'fence', i: b.i, x: b.x, z: b.z, rot: b.rot, g: 0 })
    expect(E.damage(s)).toEqual({ n: 2, fallen: 1, cost: { log: 4, nails: 1 } })
    // What has fallen stays down when the game is opened again.
    expect([again(s).ruins.length, E.fence(again(s)).length]).toEqual([1, n - 1])
    expect(E.mendAll(s)).toBe(2)
    expect([E.damage(s).n, E.fence(s).length, s.ruins.length]).toEqual([0, n, 0])
    // A better one is whole at once.
    all[1].hp = 1
    E.build(s, 'fence')
    expect(E.damage(s).n).toBe(0)
  })
})

describe('Sever estate: the bill of the fence', () => {
  it('takes every section from the forge once, and says when there is nothing to mend with', () => {
    const s = rich()
    Object.assign(s.estate, { house: 1, workshop: 2, fence: 3 })
    E.sync(s)
    const f = E.fence(s)
    s.chest = [{ k: 'section', n: 2 }]
    for (const b of f.slice(3, 8)) { s.built.splice(s.built.indexOf(b), 1); s.ruins.push({ t: b.t, mod: 'fence', i: b.i, x: b.x, z: b.z, rot: b.rot, g: b.grade }) }
    // Two of the five are lying ready, the others are made of stone and plates.
    expect(E.damage(s)).toEqual({ n: 5, fallen: 5, cost: { section: 2, stone: 12, plate: 3 } })
    expect(E.mendable(s)).toBe(true)
    s.chest = [{ k: 'stone', n: 3 }]
    expect(E.mendable(s)).toBe(false)
  })
})

describe('Sever estate: older games', () => {
  const old = (built: object[], more: object = {}) => { const s = Object.assign(inv.fresh(), { zone: 0, x: 3, z: 9, folk: {}, built }, more) as any; delete s.estate; return s }
  it('turns every station into its part and keeps its level', () => {
    const s = again(old([{ t: 'bench', x: -6, z: 4, rot: 0 }, { t: 'saw', x: -9, z: 4, rot: 0, grade: 1 }, { t: 'furnace', x: -9, z: 8, rot: 0 }, { t: 'gunbench', x: 5, z: -9, rot: 0, grade: 2 }, { t: 'garage', x: -8, z: 12, rot: 0, grade: 2 }, { t: 'siren', x: 1, z: 1, rot: 0 }, { t: 'pot', x: 2, z: 2, rot: 0 }, { t: 'mine', x: -15, z: 9, rot: 0 }]))
    expect(s.estate).toMatchObject({ workshop: 4, carpentry: 2, smeltery: 1, garage: 3, mast: 1, kitchen: 2, mine: 1, fence: 0 })
    expect(['bench', 'saw', 'furnace', 'gunbench', 'garage', 'carbay', 'siren', 'pot', 'mine'].every((t) => inv.built(s, t))).toBe(true)
    expect(['saw', 'gunbench', 'garage'].map((t) => inv.levelOf(s, t))).toEqual([2, 3, 3])
    expect(s.news.estate).toBeTruthy()
  })
  it('gives back what has no place any more, and loses nothing on the shelves', () => {
    const wall = (t: string, x: number, grade = 0) => ({ t, x, z: 0, rot: 0, grade, hp: 50 }), s0 = old([wall('wall', 1), wall('wall', 3, 1), wall('loop', 5, 1), wall('gate', 7, 1), { t: 'floor', x: 1, z: 1, rot: 0 }, { t: 'smallbox', x: 2, z: 3, rot: 0 }, { t: 'wardrobe', x: 5, z: 3, rot: 0 }, { t: 'wardrobe', x: 6, z: 3, rot: 0 }], { count: { 'open:chest': 1, 'build:fort': 4 } })
    s0.chest = [{ k: 'iron', n: 20 }, { k: 'gold', n: 7 }]
    const had = tally(s0), s = again(s0), now = tally(s)
    for (const [k, n] of Object.entries(had)) expect(now[k], k).toBeGreaterThanOrEqual(n)
    expect(s.estate).toMatchObject({ fence: 2, store: 3 })
    expect(room(s)).toBeGreaterThanOrEqual(15 + 10 + 30 + 30)
    expect(s.built.some((b: any) => b.t === 'floor' || (FORT.includes(b.t) && b.mod !== 'fence'))).toBe(false)
    // The floor and the walls beyond the price of the fence are his again.
    expect((now.log || 0) + (now.plank || 0) + (now.oakplank || 0)).toBeGreaterThan(0)
    // Opened a second time nothing changes.
    expect(tally(again(s))).toEqual(now)
    expect(again(s).estate).toEqual(s.estate)
  })
  it('keeps what grows on the beds, the eggs, the orders and what lies in the boot', () => {
    const s = again(old([{ t: 'field', x: 1, z: 9, rot: 0, crop: 'corn', grown: 0.7, at: 0 }, { t: 'field', x: 4, z: 9, rot: 0, crop: 'potato', grown: 1, at: 0 }, { t: 'field', x: 8, z: 9, rot: 0, crop: '', grown: 0, at: 0 }, { t: 'coop', x: 9, z: 9, rot: 0, feed: 1, egg: 0.4, eggs: 3, at: 0 }, { t: 'bike', x: 3, z: 5, rot: 0, store: Array(15).fill(null) }]))
    expect(s.estate.farm).toBe(2)
    expect(s.built.filter((b: any) => b.t === 'field').map((b: any) => b.crop)).toEqual(['corn', 'potato', '', ''])
    expect(s.built.find((b: any) => b.t === 'coop')).toMatchObject({ eggs: 3, feed: 1 })
    expect(s.built.filter((b: any) => b.t === 'bike').length).toBe(1)
  })
  it('keeps what he has bought for his garden, when a game is opened again and when the house grows', () => {
    const s = again(old([{ t: 'bench', x: 1, z: 1, rot: 0 }, { t: 'gnome', x: 5, z: 9, rot: 0 }], { chest: [{ k: 'flamingo', n: 1 }, { k: 'log', n: 20 }, { k: 'nails', n: 20 }] })), decor = (v: any) => v.built.filter((b: any) => b.mod === 'garden').map((b: any) => b.t + b.i).sort()
    expect(decor(s)).toEqual(['gnome0'])
    expect(E.plant(s)).toEqual(['flamingo'])
    expect(decor(s)).toEqual(['flamingo1', 'gnome0'])
    expect(decor(again(again(s)))).toEqual(['flamingo1', 'gnome0'])
    expect(E.build(s, 'store')).toBeTruthy()
    expect(decor(s)).toEqual(['flamingo1', 'gnome0'])
    const w = world(s)
    for (const t of ['gnome', 'flamingo']) expect(w.objects.filter((o: any) => o.t === t).length, t).toBe(1)
  })
  it('counts a fence as one piece of work, whatever he had set up of it', () => {
    const wall = (x: number, grade = 0) => ({ t: 'wall', x, z: 0, rot: 0, grade, hp: 50 })
    // Two walls in the grass are no fence yet: they come back, and the task is still open.
    const few = again(old([wall(1), wall(3)], { count: { 'build:fort': 2, up: 1 } }))
    expect([few.estate.fence, few.count['build:fort'], few.count.up]).toEqual([0, 0, 0])
    const many = again(old([wall(1, 1), wall(3, 1), wall(5, 1), wall(7, 1)], { count: { 'build:fort': 4, up: 2 } }))
    expect([many.estate.fence, many.count['build:fort'], many.count.up]).toEqual([2, 1, 1])
  })
  it('puts the hero on free ground when his old yard stood where a wing stands now', () => {
    const s = again(old([{ t: 'bench', x: 1, z: 1, rot: 0 }], { x: 0, z: -8 })), w = world(s)
    expect(w.blocked(s.x, s.z, 0.25, 'hero')).toBe(false)
  })
  it('goes on with what lies half done at the stations, and with every order', () => {
    const s0 = old([{ t: 'bench', x: 1, z: 1, rot: 0 }, { t: 'furnace', x: 3, z: 9, rot: 0 }, { t: 'saw', x: 3, z: 12, rot: 0 }, { t: 'smithy', x: 9, z: 12, rot: 0, grade: 1 }], { folk: folk('carpenter', 'smelter'), time: 900 })
    s0.chest = [['log', 60], ['iron', 60], ['coal', 40]].map(([k, n]) => ({ k, n }))
    labor.start(s0, 'furnace', 'ingot', 4)
    labor.toil(s0, 'furnace', 2)
    works.order(s0, 'plank', 30)
    s0.time += 30
    works.work(s0)
    const s = again(s0), find = (v: any, t: string) => v.built.find((b: any) => b.t === t)
    expect(find(s0, 'furnace').mine).toBeTruthy()
    expect(find(s, 'furnace').mine).toEqual(find(again(s), 'furnace').mine)
    expect(find(s, 'furnace').mine).toMatchObject({ k: 'ingot', n: 4 })
    expect(s.orders.carpenter.jobs[0]).toMatchObject({ k: 'plank' })
    // Even when the furnace becomes the great smeltery: what lay in it comes back.
    s.town = { at: 1 }
    s.folk = folk(...ALL)
    for (const id of E.IDS) for (const l of E.PARTS[id].levels) for (const [k, n] of Object.entries(l.cost as Record<string, number>)) s.chest.push({ k, n })
    const iron = tally(s).iron, took = find(s, 'furnace').mine.took?.iron || 0
    while (E.levelOf(s, 'smeltery') < 3) expect(E.build(s, 'smeltery')).toBeTruthy()
    expect(tally(s).iron).toBe(iron + took)
    expect(s.orders.carpenter.jobs[0]).toMatchObject({ k: 'plank' })
  })
  it('knows what everything was worth', () => { expect(worth({ t: 'saw', grade: 1 }).log).toBe(8); expect(used(inv.fresh())).toBeGreaterThan(0); expect(AT.carbay.length).toBe(3) })
})
