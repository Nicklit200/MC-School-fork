import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import { Group } from 'three'
// @ts-ignore: plain JS game module
import { createWorld, doorstep, footprint } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as yard from '../../sever/yard.js'
// @ts-ignore: plain JS game module
import { BUILDS, CHAPTERS, FORT, GRADES, ITEMS, LEVELS, LOOSE, MEND, STEPS } from '../../sever/data.js'

// There is no picture in these tests: a canvas that accepts everything is enough to build the places.
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
})

const Q = Math.PI / 2
const home = (more: object = {}) => { const s = Object.assign(inv.fresh(), more); return { s, world: createWorld(new Group(), s, true) } }
// A game that is written down and opened again.
const again = (s: any) => { const now = inv.restore(JSON.stringify(s), null); return { s: now, world: createWorld(new Group(), now) } }
const rich = (s: any, n = 60) => { s.chest = Object.keys(ITEMS).map((k) => ({ k, n })); return s }
const find = (world: any, t: string) => world.objects.find((o: any) => o.t === t)
const hole = (world: any, key = '8:-4') => world.objects.find((o: any) => o.hole === key)
const spots = (world: any) => Object.fromEntries(world.objects.filter((o: any) => o.spot).map((o: any) => [o.spot, [o.x, o.z, o.rot]]))
const wall = (world: any, s: any, t: string, x: number, z: number, rot = 0) => { const b = yard.build(world, s, { t, x, z, rot }); expect(b, t + ' at ' + x + ':' + z + ' ' + yard.hindrance(world, s, { t, x, z, rot })).toBeTruthy(); return b }

describe('Sever yard', () => {
  it('turns everything in quarters: four ways with a front, two for walls', () => {
    for (const t of [...Object.keys(BUILDS), ...Object.keys(LOOSE)]) {
      const seen = [0]
      while (seen.length < 9) seen.push(yard.turned(t, seen.at(-1)))
      expect(new Set(seen).size, t).toBe(FORT.includes(t) || ['floor', 'rug'].includes(t) ? 2 : 4)
      expect(seen[1], t).toBeCloseTo(Q)
    }
    // What stood askew comes to a straight side.
    expect([yard.turned('board', -0.35), yard.turned('chair', 1.8), yard.turned('chair', 3.4)]).toEqual([Q, 2 * Q, 3 * Q])
  })

  it('turns the collision box together with the thing', () => {
    const { s, world } = home()
    for (const t of Object.keys(BUILDS)) {
      const o = world.add(t, 0, 14), { hw, hd, r } = footprint(t)
      expect([o.rot, o.g.rotation.y], t).toEqual([0, 0])
      world.set(o, 0, 14, Q)
      const now = footprint(t, Q)
      expect(o.g.rotation.y, t).toBeCloseTo(Q)
      if (r) { expect(now.r, t).toBe(r); world.remove(o); continue }
      expect([now.hw, now.hd].map((v) => +v.toFixed(3)), t).toEqual([hd, hw])
      if (t !== 'floor') {
        // The hero feels the long side where he sees it.
        const [long, short] = [Math.max(hw, hd), Math.min(hw, hd)], alongZ = hw > hd
        expect(world.blocked(alongZ ? 0 : long - 0.05, alongZ ? 14 + long - 0.05 : 14, 0.01), t).toBe(true)
        if (long - short > 0.2) expect(world.blocked(alongZ ? long - 0.05 : 0, alongZ ? 14 : 14 + long - 0.05, 0.01), t).toBe(false)
      }
      world.remove(o)
    }
    // A game from before has everything at 0, and walls also along the other side.
    s.built.push({ t: 'bench', x: -6, z: 12, rot: 0 } as never, { t: 'wall', x: -10, z: 12, rot: Math.PI / 2, grade: 0, hp: 40 } as never, { t: 'saw', x: -6, z: 15, ...inv.machine() } as never)
    const old = again(s).world
    expect([find(old, 'bench').hw, find(old, 'bench').hd, find(old, 'saw').rot].map((v) => +v.toFixed(2))).toEqual([1, 0.5, 0])
    expect([find(old, 'wall').hw, find(old, 'wall').hd].map((v) => +v.toFixed(2))).toEqual([0.15, 1])
  })

  it('leaves the yard as it was: not a tree moves when something is put elsewhere, mended or torn down', () => {
    const plants = (w: any) => w.objects.filter((o: any) => o.id).map((o: any) => [o.id, o.t, o.x, o.z].join(' '))
    const before = home(), list = plants(before.world)
    const { world } = home({ spots: { fire: [-15, 14, 0], sofa: [5, -8, Q], chair2: [6, -10, 0] }, mended: ['8:-4', '17:-3'], ruins: [{ t: 'wall', x: -16, z: -2, rot: 0, g: 0 }] })
    const now = plants(world)
    expect(now.filter((v: string) => !list.includes(v))).toEqual([])
    // Only twigs and grass right beside it make room.
    expect(list.length - now.length).toBeLessThan(6)
  })

  it('keeps moved furniture where he put it, also after the game was closed', () => {
    const { s, world } = home(), from = spots(world)
    expect(Object.keys(from).sort()).toEqual(['barrel', 'board', 'cabinet', 'chair', 'chair2', 'chest', 'fire', 'junk', 'junk2', 'rug', 'sofa', 'stove', 'stump', 'table', 'tire'])
    const to: Record<string, [number, number, number]> = { fire: [-4, 12, Q], sofa: [5, -9.5, Q], chair2: [6.5, -10.5, 3 * Q], chest: [-2, 9, 2 * Q], stove: [13, -3, 0], stump: [-5, 10, 0] }
    for (const [k, [x, z, rot]] of Object.entries(to)) {
      const o = world.objects.find((v: any) => v.spot === k)
      expect(yard.move(world, s, o, { x, z, rot }), k + ': ' + yard.hindrance(world, s, { t: o.t, x, z, rot, o })).toBe(true)
      expect([o.x, o.z, o.rot, o.g.position.x, o.g.position.z], k).toEqual([x, z, rot, x, z])
    }
    const now = again(s)
    expect(spots(now.world)).toEqual({ ...from, ...to })
    // The box still holds what was in it, and it is found where it stands now.
    const chest = find(now.world, 'chest')
    expect([chest.store, now.s.chest.filter(Boolean).length]).toEqual(['chest', inv.fresh().chest.filter(Boolean).length])
    expect([now.world.blocked(-2, 9, 0.1), now.world.blocked(3.8, -6.2, 0.1)]).toEqual([true, false])
    // Everything can be turned where it stands, and nothing of the house can be left without a name.
    for (const o of now.world.objects.filter((v: any) => v.spot)) expect(yard.titleOf(o), o.spot).toBeTruthy()
    // The well and the pickup stay.
    for (const t of ['well', 'truck']) expect(yard.movable(find(now.world, t)), t).toBe(false)
  })

  it('does not let furniture seal a doorway, neither new nor moved', () => {
    const { s, world } = home()
    rich(s)
    expect(yard.hindrance(world, s, { t: 'smallbox', x: 6, z: -4, rot: 0 })).toBe('')
    // With the hole mended and the corridor walled up only the door is left.
    expect(yard.mend(world, s, hole(world))).toBe(true)
    wall(world, s, 'wall', 11, -7, Q)
    for (const t of ['smallbox', 'chair', 'barrel']) expect(yard.hindrance(world, s, { t, x: 6, z: -4, rot: 0 }), t).toBe('Так вы загородите проход')
    expect(yard.build(world, s, { t: 'smallbox', x: 6, z: -4, rot: 0 })).toBeNull()
    const chair = find(world, 'chair'), at = [chair.x, chair.z, chair.rot]
    expect(yard.move(world, s, chair, { x: 6, z: -4, rot: 0 })).toBe(false)
    expect([chair.x, chair.z, chair.rot, s.spots.chair, world.objects.includes(chair)]).toEqual([...at, undefined, true])
    // A gate in the door is a way for him, so it must not be blocked from inside either.
    wall(world, s, 'gate', 6, -4)
    expect(yard.hindrance(world, s, { t: 'box', x: 6, z: -4.5, rot: 0 })).not.toBe('')
    expect(yard.hindrance(world, s, { t: 'box', x: 6, z: -5, rot: 0 })).toBe('Так вы загородите проход')
    // Walls may do that.
    expect(yard.hindrance(world, s, { t: 'wall', x: 17, z: -3, rot: Q })).toBe('')
  })

  it('never closes the last way out of the house for good', () => {
    const { s, world } = home()
    rich(s)
    // Boxes in the door and in the corridor are fine as long as there is a hole in the wall. Then it has to stay.
    const door = yard.build(world, s, { t: 'smallbox', x: 6, z: -4, rot: 0 }), corridor = yard.build(world, s, { t: 'smallbox', x: 11, z: -7, rot: 0 }), before = JSON.stringify(s)
    expect([!!door, !!corridor]).toEqual([true, true])
    expect(yard.closing(world, hole(world))).toBe('Сначала освободите дверь или коридор, иначе из дома не выйти')
    expect([yard.mend(world, s, hole(world)), JSON.stringify(s) === before, world.openings.length]).toEqual([false, true, 4])
    // One of them away, and the wall can be closed. The way that is left stays a way.
    expect(yard.move(world, s, find(world, 'smallbox'), { x: -6, z: 12, rot: 0 })).toBe(true)
    expect([yard.closing(world, hole(world)), yard.mend(world, s, hole(world))]).toEqual(['', true])
    expect(yard.hindrance(world, s, { t: 'smallbox', x: 6, z: -4, rot: 0 })).toBe('Так вы загородите проход')
  })

  it('counts his own walls as ways, because they can be broken', () => {
    const { s, world } = home()
    rich(s)
    // All three passages walled up: that is what the story asks for.
    wall(world, s, 'wall', 6, -4); wall(world, s, 'wall', 11, -7, Q); wall(world, s, 'wall', 8, -4)
    expect(!!yard.build(world, s, { t: 'smallbox', x: 6, z: -4.5, rot: 0 })).toBe(true)
    expect(!!yard.build(world, s, { t: 'smallbox', x: 10.5, z: -5.5, rot: 0 })).toBe(true)
    // Behind the third one nothing may stand, or whoever breaks it would still not get in.
    expect([[8, -4.5], [8, -5], [7.5, -4.5], [8.5, -4.5]].map(([x, z]) => yard.hindrance(world, s, { t: 'box', x, z, rot: 0 }))).toContain('Так вы загородите проход')
    // With a barrier in the hole the wall of the house cannot be mended, and once it is gone the boxes are in the way.
    const [barrier] = s.built.filter((b: any) => b.t === 'wall' && b.x === 8)
    expect(yard.scrap(world, s, world.objects.find((o: any) => o.built === barrier))).toBe('')
    expect(yard.closing(world, hole(world))).toBe('Сначала освободите дверь или коридор, иначе из дома не выйти')
  })

  it('lets the infected in through a broken wall until it is mended', () => {
    const { s, world } = home(), way = () => world.path({ x: 9, z: 0 }, { x: 8.5, z: -7 }, 30000, 'foe'), near = (x: number, z: number) => way().some((p: any) => Math.hypot(p.x - x, p.z - z) < 0.8)
    rich(s)
    wall(world, s, 'wall', 6, -4); wall(world, s, 'wall', 11, -7, Q)
    // Door and corridor are closed, and still they come: through the hole.
    expect([near(8.4, -4), world.joined({ x: 9, z: 0 }, { x: 8.5, z: -7 }, 'foe')]).toEqual([true, true])
    expect(yard.mend(world, s, hole(world))).toBe(true)
    expect(world.joined({ x: 9, z: 0 }, { x: 8.5, z: -7 }, 'foe')).toBe(false)
    // The one in the workshop as well.
    const yardside = { x: 18.5, z: -3.5 }, inside = { x: 15.5, z: -3.5 }
    expect(world.path(yardside, inside, 30000, 'foe').length).toBeLessThan(9)
    expect(yard.mend(world, s, hole(world, '17:-3'))).toBe(true)
    expect(world.path(yardside, inside, 30000, 'foe').length).toBeGreaterThan(9)
  })

  it('clears what is left of the old wall under one that is moved there', () => {
    const { s, world } = home()
    rich(s)
    const b = wall(world, s, 'wall', -8, 13), other = wall(world, s, 'wall', -4, 13)
    s.built.splice(s.built.indexOf(b), 1)
    world.remove(world.objects.find((o: any) => o.built === b))
    yard.crumble(world, s, b)
    expect(yard.move(world, s, world.objects.find((o: any) => o.built === other), { x: -8, z: 13, rot: 0 })).toBe(true)
    expect([s.ruins, world.objects.filter((o: any) => o.ruin), yard.repairs(world, s, { x: -8, z: 13 })]).toEqual([[], [], []])
  })

  it('puts a fallen wall up again only where there is room by now', () => {
    const { s, world } = home()
    rich(s)
    const b = wall(world, s, 'wall', -8, 13)
    s.built.splice(s.built.indexOf(b), 1)
    world.remove(world.objects.find((o: any) => o.built === b))
    const o = yard.crumble(world, s, b), job = { k: 'rebuild', o }
    expect(yard.barred(world, s, job)).toBe('')
    wall(world, s, 'wall', -7, 13)
    expect([yard.barred(world, s, job), yard.rebuild(world, s, o), s.ruins.length]).toEqual(['Мешает: стена', null, 1])
  })

  it('counts a mended wall of the house as a strengthened one', () => {
    const { s, world } = home(), task = { key: 'up', n: 3 }
    rich(s)
    expect(inv.progress(s, task)).toBe(0)
    yard.mend(world, s, hole(world)); yard.mend(world, s, hole(world, '17:-3'))
    expect(inv.progress(s, task)).toBe(2)
    inv.note(s, 'up')
    expect(inv.progress(s, task)).toBe(3)
  })

  it('puts nobody into the wall he mends', () => {
    const { s, world } = home()
    rich(s)
    const o = hole(world), man = { x: o.x + 0.55, z: o.z }
    expect(world.blocked(man.x, man.z, 0.25, 'hero')).toBe(false)
    expect(yard.mend(world, s, o)).toBe(true)
    expect(world.blocked(man.x, man.z, 0.25, 'hero')).toBe(true)
    const to = yard.aside(world, man, o.part)
    expect([world.blocked(to.x, to.z, 0.3, 'hero'), Math.hypot(to.x - man.x, to.z - man.z) < 1]).toEqual([false, true])
    expect(yard.aside(world, { x: o.x, z: o.z + 2 }, o.part)).toBeNull()
  })

  it('says what is in the way', () => {
    const { s, world } = home(), why = (t: string, x: number, z: number, rot = 0) => yard.hindrance(world, s, { t, x, z, rot })
    const tree = find(world, 'tree')
    expect([why('box', Math.round(tree.x), Math.round(tree.z)), why('box', -0.8, -7.8), why('box', 4.5, -11)]).toEqual(['Мешает: сосна', 'Мешает: колодец', 'Мешает: диван'])
    expect([why('bench', 3, -8), why('box', 19.5, 0), why('floor', 6, -8)]).toEqual(['Здесь стена дома', 'Слишком близко к границе', 'В доме пол уже есть'])
    // The whole length counts, not only the middle: a bench has no room across a corner.
    expect([why('bench', 4, -10), why('bench', 4, -8.5, Q)]).toEqual(['Здесь стена дома', ''])
    // So does the length of what stands there already.
    inv.give(s, 'log', 6); inv.give(s, 'stone', 4)
    yard.build(world, s, { t: 'bench', x: -6, z: 12, rot: Q })
    expect([why('smallbox', -6, 13), why('smallbox', -5, 12), why('stove', -6, 10.5, Q)]).toEqual(['Мешает: верстак', '', ''])
    expect(yard.move(world, s, find(world, 'bench'), { x: -6, z: 12, rot: 0 })).toBe(true)
    expect([why('smallbox', -6, 13), why('smallbox', -5, 12)]).toEqual(['', 'Мешает: верстак'])
    // A floor goes under furniture and walls, but not under a tree. A carpet does not go into the fire.
    expect(why('floor', Math.round(tree.x), Math.round(tree.z))).toBe('Мешает: сосна')
    wall(world, rich(s), 'wall', -10, 14)
    expect([why('floor', -10, 14), why('wall', -10, 14), why('wall', -8, 14), why('wall', -9, 13, Q)]).toEqual(['', 'Здесь уже стоит стена', '', ''])
    expect([why('rug', 1.5, 0.5), why('rug', 6, -7)]).toEqual(['Мешает: костёр', ''])
  })

  it('lets walls click into the gaps of the house and lays everything on a grid', () => {
    const { s, world } = home(), at = (t: string, x: number, z: number, rot = 0) => { const v = yard.snap(world, s, { t, rot }, x, z); return [v.x, v.z, v.rot] }
    expect([at('wall', 6.6, -3.5, Q), at('gate', 10.7, -6.4), at('loop', 16.6, -2.4), at('wall', 8.4, -4.6, Q)]).toEqual([[6, -4, 0], [11, -7, Q], [17, -3, Q], [8, -4, 0]])
    expect([at('wall', -5.4, 9.6, Q), at('floor', -5.4, 9.6), at('box', -5.4, 9.8, Q)]).toEqual([[-5, 10, Q], [-5, 10, 0], [-5.5, 10, Q]])
    rich(s)
    wall(world, s, 'wall', 6, -4)
    expect(at('wall', 6.2, -4, Q)).toEqual([6, -4, Q])
    // The nearest free place is really free.
    const free = yard.nearby(world, s, { t: 'bench', rot: 0 }, 9, -6)
    expect(yard.hindrance(world, s, { t: 'bench', ...free })).toBe('')
  })

  it('builds for the full price, only once what is needed once, and only with the station it needs', () => {
    const { s, world } = home()
    expect(yard.lacks(s, 'furnace')).toBe('Сначала верстак')
    expect(yard.build(world, s, { t: 'bench', x: -6, z: 12, rot: 0 })).toBeNull()
    inv.give(s, 'log', 6); inv.give(s, 'stone', 4)
    const bench = yard.build(world, s, { t: 'bench', x: -6, z: 12, rot: Q })
    // The nails lay in the box at home.
    expect([bench.rot, inv.count(s, 'log'), inv.count(s, 'stone'), inv.count(s, 'nails'), s.count['build:bench']]).toEqual([Q, 0, 0, 2, 1])
    expect([yard.stands(s, 'bench'), yard.lacks(s, 'furnace')]).toEqual([true, ''])
    rich(s)
    expect(yard.build(world, s, { t: 'bench', x: -10, z: 12, rot: 0 })).toBeNull()
    const saw = yard.build(world, s, { t: 'saw', x: -9, z: 12, rot: 0 }), box = yard.build(world, s, { t: 'box', x: -12, z: 12, rot: 2 * Q })
    expect([saw.out.length, box.store.length, find(world, 'box').store, find(world, 'box').name]).toEqual([3, 15, box, 'Ящик'])
    // What stands is where it was after a new start, turned the same way.
    const now = again(s)
    for (const b of s.built) { const o = now.world.objects.find((v: any) => v.built?.t === b.t); expect([o.x, o.z, o.rot], b.t).toEqual([b.x, b.z, b.rot]) }
  })

  it('never loses what lies in a box or a machine', () => {
    const { s, world } = home()
    rich(s)
    const box = yard.build(world, s, { t: 'box', x: -12, z: 12, rot: 0 }), saw = yard.build(world, s, { t: 'bench', x: -6, z: 12, rot: 0 }) && yard.build(world, s, { t: 'saw', x: -9, z: 12, rot: 0 })
    inv.put(box.store, 15, 'steel', 3)
    saw.out[0] = { k: 'plank', n: 2 }
    const of = (b: any) => world.objects.find((o: any) => o.built === b)
    for (const b of [box, saw]) {
      expect(yard.scrap(world, s, of(b)), b.t).toBe('Сначала заберите вещи')
      expect([s.built.includes(b), !!of(b)]).toEqual([true, true])
      // Moving and turning take everything along.
      expect(yard.move(world, s, of(b), { x: b.x, z: 16, rot: Q }), b.t).toBe(true)
    }
    expect([inv.sumOf(box.store, 'steel'), box.x, box.z, box.rot, of(box).store, inv.sumOf(saw.out, 'plank')]).toEqual([3, -12, 16, Q, box, 2])
    box.store.fill(null)
    s.chest = Array(15).fill(null)
    expect([yard.scrap(world, s, of(box)), s.built.includes(box), inv.sumOf(s.bag, 'plank'), inv.sumOf(s.bag, 'nails')]).toEqual(['', false, 3, 1])
    // Half of it comes back into the backpack or the boxes. With no room at all nothing is taken apart.
    saw.out.fill(null)
    s.bag = s.bag.map(() => ({ k: 'stone', n: 20 }))
    expect([yard.scrap(world, s, of(saw)), inv.sumOf(s.chest, 'log'), inv.sumOf(s.chest, 'iron')]).toEqual(['', 4, 1])
    const bench = s.built.find((b: any) => b.t === 'bench')
    s.chest = Array(15).fill({ k: 'stone', n: 20 })
    expect([yard.scrap(world, s, of(bench)), s.built.includes(bench), inv.count(s, 'log')]).toEqual(['Некуда сложить материалы', true, 0])
  })

  it('gives back half of the price and of what was spent later, never more than was paid', () => {
    for (const t of Object.keys(BUILDS)) for (let grade = 0; grade < (FORT.includes(t) ? 3 : (LEVELS[t]?.length || 0) + 1); grade++) {
      const paid = { ...BUILDS[t].cost }, later = (FORT.includes(t) ? GRADES.slice(1) : LEVELS[t] || []).slice(0, grade)
      for (const { cost } of later) for (const [k, n] of Object.entries(cost) as [string, number][]) paid[k] = (paid[k] || 0) + n
      for (const [k, n] of Object.entries(yard.refund({ t, grade })) as [string, number][]) { expect(n, t + ' ' + k).toBeLessThanOrEqual(paid[k]); expect(n).toBeGreaterThan(0) }
    }
    expect([yard.refund({ t: 'wall', grade: 0 }), yard.refund({ t: 'wall', grade: 1 }), yard.refund({ t: 'wall', grade: 2 })]).toEqual([{ log: 2 }, { log: 2, stone: 2 }, { log: 2, stone: 2 }])
  })

  it('puts a broken wall of the house together for its price, for good, and counts it for the fortress', () => {
    expect(MEND).toEqual({ log: 4, nails: 2 })
    const { s, world } = home(), step = STEPS.findIndex((v: any) => v.tasks[0].key === 'build:fort'), task = STEPS[step].tasks[0]
    s.step = step
    expect(world.objects.filter((o: any) => o.hole).map((o: any) => [o.hole, o.x, o.z])).toEqual([['8:-4', 8, -4], ['17:-3', 17, -3]])
    expect(yard.repairs(world, s, { x: 8, z: -4 }).map((v: any) => [v.k, v.cost])).toEqual([['mend', MEND]])
    // There is a gap in it as long as it is broken.
    expect([world.blocked(8.55, -4, 0.2), world.openings.length, yard.mend(world, s, hole(world)), inv.progress(s, task)]).toEqual([false, 4, false, 0])
    inv.give(s, 'log', 4)
    expect(yard.mend(world, s, hole(world))).toBe(true)
    // Two nails of the six in the box were enough.
    expect([inv.count(s, 'log'), inv.count(s, 'nails'), s.mended, inv.progress(s, task)]).toEqual([0, 4, ['8:-4'], 1])
    const whole = (w: any) => [w.blocked(8.55, -4, 0.2), w.blocked(7.1, -4, 0.1), w.openings.some((o: any) => o.x === 8 && o.z === -4), !!hole(w), !!w.between({ x: 8.5, z: -3 }, { x: 8.5, z: -5 }, true)]
    expect(whole(world)).toEqual([true, true, false, false, true])
    const now = again(s)
    expect(whole(now.world)).toEqual([true, true, false, false, true])
    // It is a wall of the house now: nothing to upgrade, nothing to tear down, and no barrier fits there any more.
    expect([now.s.built.length, yard.hindrance(now.world, now.s, { t: 'wall', x: 8, z: -4, rot: 0 })]).toEqual([0, 'Здесь стена дома'])
    // With the door and the corridor all three passages of the story are closed.
    rich(now.s)
    wall(now.world, now.s, 'gate', 6, -4); wall(now.world, now.s, 'wall', 11, -7, Q)
    expect(inv.progress(now.s, task)).toBe(3)
    expect(now.world.joined({ x: 6, z: -8 }, { x: 0, z: 5 })).toBe(false)
  })

  it('leaves a barrier of an old game in the hole, where it counts as before', () => {
    const { s, world } = home({ built: [{ t: 'loop', x: 8, z: -4, rot: 0, grade: 1, hp: 200 }], count: { 'build:fort': 1 } })
    rich(s)
    expect([yard.repairs(world, s, { x: 8, z: -4 }), yard.mend(world, s, hole(world)), s.mended]).toEqual([[], false, []])
    const o = find(world, 'loop')
    expect([o.built.hp, world.blocked(8.55, -4, 0.2), yard.scrap(world, s, o)]).toEqual([200, true, ''])
    // When he takes it away himself, the hole is there again.
    expect(yard.repairs(world, s, { x: 8, z: -4 }).map((v: any) => v.k)).toEqual(['mend'])
  })

  it('keeps what is left of a wall, lets everybody over it and makes a plain wall of it for half the price', () => {
    const { s, world } = home()
    rich(s)
    const b = wall(world, s, 'gate', -8, 12, Q), o = find(world, 'gate'), forts = s.count['build:fort']
    inv.upgrade(s, b)
    s.built.splice(s.built.indexOf(b), 1)
    world.remove(o)
    yard.crumble(world, s, b)
    expect(s.ruins).toEqual([{ t: 'gate', x: -8, z: 12, rot: Q, g: 1 }])
    const now = again(s), ruin = now.world.objects.find((v: any) => v.ruin)
    expect([now.world.blocked(-8, 12, 0.3), yard.titleOf(ruin), ruin.rot]).toEqual([false, 'Обломки ворот', Q])
    expect(yard.hindrance(now.world, now.s, { t: 'box', x: -8, z: 12, rot: 0 })).toBe('Сначала уберите обломки')
    expect(yard.half('gate')).toEqual({ oakplank: 1, log: 1, nails: 1, bolts: 1 })
    now.s.chest = [null, null, { k: 'oakplank', n: 1 }, { k: 'log', n: 1 }, { k: 'nails', n: 1 }]
    expect(yard.rebuild(now.world, now.s, ruin)).toBeNull()
    now.s.chest[0] = { k: 'bolts', n: 1 } as never
    expect(yard.rebuild(now.world, now.s, ruin)).toMatchObject({ t: 'gate', x: -8, z: 12, rot: Q, grade: 0, hp: GRADES[0].hp })
    // The passage was counted when he closed it for the first time.
    expect([now.s.ruins, now.s.chest.some(Boolean), now.world.blocked(-8, 12, 0.3), now.s.count['build:fort']]).toEqual([[], false, true, forts])
  })

  it('clears a ruin away, also under a new wall and in a hole of the house', () => {
    const { s, world } = home({ ruins: [{ t: 'wall', x: -8, z: 12, rot: 0, g: 0 }, { t: 'loop', x: 8, z: -4, rot: 0, g: 2 }, { t: 'wall', x: -4, z: 12, rot: 0, g: 0 }] })
    rich(s)
    const at = (x: number, z: number) => world.objects.find((v: any) => v.ruin && v.x === x && v.z === z)
    yard.sweep(world, s, at(-8, 12))
    expect([at(-8, 12), s.ruins.length]).toEqual([undefined, 2])
    wall(world, s, 'wall', -4, 12)
    expect([at(-4, 12), s.ruins.length]).toEqual([undefined, 1])
    // In a hole both ways are open: the barrier again, or the wall of the house.
    expect(yard.repairs(world, s, { x: 8, z: -4 }).map((v: any) => v.k)).toEqual(['rebuild', 'mend', 'sweep'])
    expect([yard.mend(world, s, hole(world)), s.ruins, at(8, -4)]).toEqual([true, [], undefined])
  })

  it('moves the home of a survivor together with him', () => {
    const { s, world } = home({ folk: { gunsmith: { x: -10, z: 10, t: 0 } } }), tent = find(world, 'camp'), man = find(world, 'friend')
    expect([man.x, man.z]).toEqual([-9.1, 11.9])
    expect(yard.move(world, s, tent, { x: -8, z: 14, rot: Q }), yard.hindrance(world, s, { t: 'camp', x: -8, z: 14, rot: Q, o: tent, folk: 'gunsmith' })).toBe(true)
    expect(s.folk.gunsmith).toEqual({ x: -8, z: 14, rot: Q, t: 0 })
    expect([man.x, man.z].map((v) => +v.toFixed(2))).toEqual(doorstep(s.folk.gunsmith).map((v: number) => +v.toFixed(2)))
    const now = again(s).world
    expect([find(now, 'camp').x, find(now, 'camp').rot, +find(now, 'friend').x.toFixed(2)]).toEqual([-8, Q, -6.1])
  })

  it('opens games from before and odd ones without losing or breaking anything', () => {
    const { spots: _, mended: __, ruins: ___, ...old } = { ...inv.fresh(), built: [{ t: 'wall', x: 6, z: -4, rot: 0, grade: 0, hp: 30 }, { t: 'smallbox', x: -5, z: 9, rot: 0, store: [{ k: 'log', n: 7 }, ...Array(9).fill(null)] }] }
    const now = again(old)
    expect([now.s.spots, now.s.mended, now.s.ruins, now.s.built[0].hp, find(now.world, 'smallbox').store.store[0].n]).toEqual([{}, [], [], 30, 7])
    expect([find(now.world, 'fire').x, find(now.world, 'fire').z, find(now.world, 'chest').rot]).toEqual([1.4, 0.6, Q])
    const odd = again({ ...old, built: [...old.built, { t: 'tower', x: 1, z: 1, store: [] }], spots: { fire: [0, null, 1], sofa: 'x', nothing: [1, 2, 0], chest: [900, 0, 0], table: [5.5, -8, 0] }, mended: [4, '1:1', '8:-4'], ruins: [null, { t: 'tower', x: 1, z: 1, rot: 0 }, { t: 'wall', x: 'a', z: 1, rot: 0 }, { t: 'wall', x: 2, z: 12, rot: 0 }] })
    expect([find(odd.world, 'fire').x, find(odd.world, 'chest').x, find(odd.world, 'table').x, !!hole(odd.world), odd.s.ruins.length]).toEqual([1.4, 3.8, 5.5, false, 1])
  })

  it('tells the story of the fortress so that a mended wall belongs to it', () => {
    const fort = CHAPTERS.find((c: any) => c.title === 'Крепость').steps[0]
    expect(fort.tasks[0].n).toBe(3)
    for (const text of [fort.say, ...fort.tasks.map((t: any) => t.text), ...Object.values(BUILDS).map((b: any) => b.note)]) expect(text).not.toMatch(/[—–]/)
  })
})
