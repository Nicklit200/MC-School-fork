import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

// The garage at home: where it finds room, what stands in it and goes with it, how it grows, its window, and the mechanic at
// his work. Only the renderer is made of paper.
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
})
vi.mock('three', async (load) => {
  const real = await load<Record<string, any>>()
  class WebGLRenderer {
    domElement = document.createElement('canvas'); shadowMap = {}; info = { render: {}, memory: {}, programs: [] }
    getPixelRatio() { return 1 }
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} render() {}
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})
// @ts-ignore: three comes without types
import { Group } from 'three'
// @ts-ignore: plain JS game module
import { createWorld } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as yard from '../../sever/yard.js'
// @ts-ignore: plain JS game module
import * as bay from '../../sever/bay.js'
// @ts-ignore: plain JS game module
import { SLOTS, garage } from '../../sever/garage.js'
// @ts-ignore: plain JS game module
import { createLife } from '../../sever/life.js'
// @ts-ignore: plain JS game module
import { more } from '../../sever/sound.js'
// @ts-ignore: plain JS game module
import { oiled } from '../../sever/cycle.js'
// @ts-ignore: plain JS game module
import { BUILDS, ITEMS, LEVELS, TRUNK } from '../../sever/data.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

const Q = Math.PI / 2, TURNS = [0, Q, 2 * Q, 3 * Q]
const rich = (s: any) => { s.count['open:chest'] = 1; s.chest = Object.keys(ITEMS).map((k) => ({ k, n: 99 })); return s }
const home = (more: object = {}) => { const s = rich(Object.assign(inv.fresh(), more)) as any; return { s, world: createWorld(new Group(), s, true) } }
const again = (s: any) => { const now = inv.restore(JSON.stringify(s), null) as any; return { s: now, world: createWorld(new Group(), now) } }
const find = (world: any, t: string) => world.objects.find((o: any) => o.t === t)
const bike = (more: object = {}) => ({ t: 'bike', x: -9, z: 9, rot: 0, store: Array(15).fill(null), ...more })
const MAN = { mechanic: { x: 14, z: 8, t: -9999 } }
// The same luck in every run.
const luck = (n: number) => () => ((n = (n * 16807) % 2147483647) / 2147483647)
const round = (...v: number[]) => v.map((q) => +q.toFixed(3) + 0)

describe('Sever garage', () => {
  it('is a room one can walk into, however it is turned and with everything that stands in it', () => {
    for (const rot of TURNS) for (const grade of [0, 1]) for (const moto of [false, true]) {
      if (moto && !grade) continue
      const { world } = home({ built: [{ t: 'garage', x: -7, z: 12, rot, grade }, bike(), ...(moto ? [{ t: 'moto', x: 0, z: 0, rot: 0, store: Array(30).fill(null) }] : [])] }), o = find(world, 'garage'), out = { x: 2, z: 6 }
      const label = [rot.toFixed(1), grade, moto].join(' ')
      // His place at the bench, beside the bicycle, and every place where somebody works.
      for (const q of [{ x: -0.95, z: -0.6 }, { x: -1, z: 0.7 }, ...bay.jobs({ x: 0, z: 0, rot: 0 }, grade, moto)]) {
        const at = bay.inYard(o, q)
        expect(world.blocked(at.x, at.z, 0.26), label + ' at ' + q.x + ':' + q.z).toBe(false)
        expect(world.joined(at, out, 'hero'), label).toBe(true)
        expect(world.joined(at, out, 'foe'), label).toBe(true)
      }
      // The walls stop him, and shots as well. Over the bench one can shoot.
      for (const q of [{ x: -2.23, z: 0.4 }, { x: 1, z: -1.73 }, bay.DESK]) { const at = bay.inYard(o, q); expect(world.blocked(at.x, at.z, 0.1), label).toBe(true) }
      const a = bay.inYard(o, { x: -3, z: 0.5 }), b = bay.inYard(o, { x: -1, z: 0.5 })
      expect(!!world.between(a, b, true), label).toBe(true)
      expect(world.between(bay.inYard(o, { x: -1, z: 2.5 }), bay.inYard(o, { x: -1, z: -1.5 }), true), label).toBeNull()
      // Nobody takes it for a wall that can be torn down.
      expect(world.between(a, b)?.built, label).toBeUndefined()
      // Its floor is of concrete.
      expect([world.floor(b.x, b.z), world.hard(b.x, b.z)], label).toEqual([0.05, 2])
    }
  }, 60000)

  it('finds its place in the yard: under the sky, with a free way in, and never a second one', () => {
    const { s, world } = home(), no = (x: number, z: number, rot = 0) => yard.hindrance(world, s, { t: 'garage', x, z, rot })
    expect(no(7, -8)).toBe('Гараж ставят под открытым небом')
    expect(no(-7, 12)).toBe('')
    expect([no(-7, 19), no(18.5, 8)]).toEqual(['Слишком близко к границе', 'Слишком близко к границе'])
    // Right before its front stands the fire, or the wall of the house.
    const fire = find(world, 'fire')
    yard.move(world, s, fire, { x: -7, z: 14.5, rot: 0 })
    expect(no(-7, 12)).toBe('Перед гаражом мешает: костёр')
    expect(no(-7, 12, 2 * Q)).not.toMatch(/костёр/)
    yard.move(world, s, fire, { x: -14, z: -14, rot: 0 })
    const b = yard.build(world, s, { t: 'garage', x: -7, z: 12, rot: 0 })
    expect([b.t, inv.count(s, 'plank'), s.count['build:garage']]).toEqual(['garage', 99 - BUILDS.garage.cost.plank, 1])
    // Nothing that he picks by hand is left on its ground, and nothing comes up there again.
    const weeds = () => world.objects.filter((o: any) => o.node && bay.covers(b, o))
    expect(weeds()).toEqual([])
    s.time = 99999
    world.sprout()
    expect([weeds().length, again(s).world.objects.filter((o: any) => o.node && bay.covers(b, o)).length]).toEqual([0, 0])
    // The way out stays free: no box, no wall, no house before it. Behind it and beside it there is room.
    for (const t of ['smallbox', 'wall', 'mine']) expect(yard.hindrance(world, s, { t, x: -7, z: t === 'mine' ? 16 : 14.5, rot: 0 }), t).toBe('Здесь выезд из гаража')
    expect(yard.hindrance(world, s, { t: 'camp', x: -7, z: 15, rot: 0, folk: 'smelter' })).toBe('Здесь выезд из гаража')
    expect(yard.hindrance(world, s, { t: 'smallbox', x: -7, z: 9.5, rot: 0 })).toBe('')
    expect(yard.hindrance(world, s, { t: 'floor', x: -7, z: 15, rot: 0 })).toBe('')
    expect(yard.hindrance(world, s, { t: 'smallbox', x: -7, z: 12, rot: 0 })).toBe('Мешает: гараж')
    expect(yard.build(world, s, { t: 'garage', x: 8, z: 12, rot: 0 })).toBeNull()
  })

  it('finds room in yards that are full already, with its front to the eye if that is possible', () => {
    let found = 0, seen = 0, slow = 0
    const all = 5
    for (let n = 1; n <= all; n++) {
      const dice = luck(n * 7919), { s, world } = home()
      const things = ['bench', 'saw', 'furnace', 'gunbench', 'siren', 'bike', 'radio', ...Array.from({ length: 22 }, () => ['wall', 'wall', 'loop', 'gate', 'smallbox', 'box', 'wardrobe', 'floor'][Math.floor(dice() * 8)])]
      s.folk = Object.fromEntries(['gunsmith', 'carpenter', 'smelter'].map((k) => [k, { x: 0, z: 0, t: 0 }]))
      let now = world
      for (const k of ['gunsmith', 'carpenter', 'smelter']) { delete s.folk[k]; now = createWorld(new Group(), s, true); const at = yard.nearby(now, s, { t: 'camp', rot: 0, folk: k }, dice() * 30 - 15, dice() * 30 - 15, 14); s.folk[k] = { x: at.x, z: at.z, rot: at.rot, t: -999 } }
      now = createWorld(new Group(), s, true)
      s.built.push({ t: 'mine', ...yard.nearby(now, s, { t: 'mine', rot: 0 }, dice() * 30 - 15, dice() * 30 - 15, 20) })
      now = createWorld(new Group(), s, true)
      for (const t of things) for (let i = 0; i < 9; i++) if (yard.build(now, s, { t, rot: 0, ...yard.snap(now, s, { t, rot: Math.floor(dice() * 4) * Q }, dice() * 34 - 17, dice() * 34 - 17) })) break
      expect(s.built.length).toBeGreaterThan(22)
      const t0 = performance.now(), at = yard.nearby(now, s, { t: 'garage', rot: 0 }, 0, 6)
      slow = Math.max(slow, performance.now() - t0)
      if (yard.hindrance(now, s, { t: 'garage', ...at })) continue
      found++
      if (at.rot <= Q) seen++
      expect(yard.build(now, s, { t: 'garage', ...at })).toBeTruthy()
    }
    // Where there is none he has to move something or to fell a tree: it says what is in the way.
    console.log('room for the garage in', found, 'of', all, 'full yards, front to the eye in', seen, ', the longest search took', Math.round(slow), 'ms')
    expect([found, seen > all / 2]).toEqual([all, true])
  }, 60000)

  it('takes the bicycle in, and from then on both go together', () => {
    const { s, world } = home({ built: [bike({ store: [{ k: 'log', n: 7 }, ...Array(14).fill(null)] })] }), own = find(world, 'bike')
    expect([own.housed, yard.movable(own), oiled(s)]).toEqual([undefined, true, 1])
    // It stood right there where the garage comes to stand: that is no reason against it.
    expect(yard.hindrance(world, s, { t: 'garage', x: -8, z: 10, rot: 0 })).toBe('')
    const b = yard.build(world, s, { t: 'garage', x: -8, z: 12, rot: 0 }), o = find(world, 'garage'), at = () => [own.x, own.z, own.rot, own.g.position.x, own.g.position.z]
    expect(round(...at())).toEqual(round(-8 + SLOTS.bike.x, 12 + SLOTS.bike.z, 0, -8 + SLOTS.bike.x, 12 + SLOTS.bike.z))
    expect([own.housed, yard.movable(own), s.built[0].x, own.store.store[0], oiled(s)]).toEqual([true, false, -8 + SLOTS.bike.x, { k: 'log', n: 7 }, 1.08])
    // Moved and turned: every time it stands in its place again, also when the game is opened again.
    for (const [x, z, rot] of [[-7, 13, Q], [-9, 12, 2 * Q], [-7, 12, 3 * Q], [-8, 12, 0]] as [number, number, number][]) {
      expect(yard.move(world, s, o, { x, z, rot }), yard.hindrance(world, s, { t: 'garage', x, z, rot, o })).toBe(true)
      const to = bay.inYard({ x, z, rot }, SLOTS.bike)
      expect(round(...at())).toEqual(round(to.x, to.z, rot, to.x, to.z))
      const q = find(again(s).world, 'bike')
      expect([round(q.x, q.z, q.rot), q.housed]).toEqual([round(to.x, to.z, rot), true])
    }
    // Taken apart: half of the price comes back, and the bicycle stands free.
    const planks = inv.count(s, 'plank')
    expect(yard.scrap(world, s, o)).toBe('')
    expect([inv.count(s, 'plank') - planks, s.built.map((v: any) => v.t), own.housed, yard.movable(own), oiled(s), b.t]).toEqual([BUILDS.garage.cost.plank / 2, ['bike'], false, true, 1, 'garage'])
    expect(yard.move(world, s, own, { x: -5, z: 9, rot: 0 })).toBe(true)
  })

  it('has a place for a bicycle that is built later, without anybody putting it there', () => {
    const { s, world } = home({ built: [{ t: 'garage', x: -8, z: 12, rot: 0 }, { t: 'bench', x: 2, z: 12, rot: 0 }] })
    const b = yard.build(world, s, { t: 'bike' })
    expect([round(b.x, b.z), b.store.length, find(world, 'bike').housed]).toEqual([round(-8 + SLOTS.bike.x, 12 + SLOTS.bike.z), 15, true])
    // Everything else still has to be put somewhere.
    expect(yard.build(world, s, { t: 'saw', x: -8, z: 12, rot: 0 })).toBeNull()
  })

  it('makes the big box for the bicycle: twenty places, once, and nothing of what lies in it gets lost', () => {
    const s = rich(inv.fresh()) as any
    expect([bay.trunkNo(s), bay.addTrunk(s)]).toEqual(['Сначала гараж', false])
    s.built.push({ t: 'garage', x: 0, z: 0, rot: 0 })
    expect(bay.trunkNo(s)).toBe('Сначала соберите велосипед')
    s.built.push(bike({ store: Array.from({ length: 15 }, () => ({ k: 'stone', n: 20 })) }))
    const own = inv.built(s, 'bike'), before = inv.count(s, 'stone'), plank = inv.count(s, 'plank')
    expect([bay.trunkNo(s), bay.canTrunk(s), bay.addTrunk(s)]).toEqual(['', true, true])
    expect([own.store.length, own.grade, inv.count(s, 'stone'), plank - inv.count(s, 'plank'), TRUNK.cells]).toEqual([20, 1, before, TRUNK.cost.plank, 20])
    expect([bay.addTrunk(s), bay.trunkNo(s), inv.restore(JSON.stringify(s), null).built[1].store.length]).toEqual([false, 'Уже стоит на велосипеде', 20])
    // Whoever takes the bicycle apart gets half of it back as well.
    expect(yard.refund({ t: 'bike', grade: 1 }).plank).toBe(2)
    expect(yard.refund({ t: 'bike' }).plank).toBeUndefined()
    // Without the material nothing happens.
    const t = inv.fresh() as any
    t.built.push({ t: 'garage', x: 0, z: 0, rot: 0 }, bike())
    t.chest.fill(null)
    expect([bay.addTrunk(t), t.built[1].store.length]).toEqual([false, 15])
  })

  it('gets its second bay from the mechanic, and there the motorcycle stands on the lift, which he can build before', () => {
    const { s, world } = home({ built: [{ t: 'garage', x: -8, z: 12, rot: Q }] }), b = s.built[0], o = find(world, 'garage')
    expect([inv.canRaise(s, b), yard.lacks(s, 'moto')]).toEqual([false, ''])
    s.folk = MAN
    const before = o.parts.length
    expect(inv.raise(s, b)).toBe(true)
    world.restyle(o)
    expect([inv.levelOf(s, 'garage'), o.parts.length > before]).toEqual([2, true])
    const m = yard.build(world, s, { t: 'moto' }), at = bay.inYard(b, SLOTS.moto), v = find(world, 'moto')
    expect([round(m.x, m.z, m.rot), round(v.x, v.z), v.g.position.y, m.store.length, v.housed]).toEqual([round(at.x, at.z, Q), round(at.x, at.z), SLOTS.moto.y, 30, true])
    expect([inv.count(s, 'frame'), inv.count(s, 'tyre')]).toEqual([98, 97])
    // Now it cannot be taken apart any more, and it says why. It can still be moved with everything in it.
    expect(yard.scrap(world, s, o)).toBe('В гараже стоит мотоцикл, без крыши его не оставить')
    expect(yard.move(world, s, o, { x: -8, z: 12, rot: 0 })).toBe(true)
    expect([round(v.x, v.z), v.g.position.y]).toEqual([round(-8 + SLOTS.moto.x, 12 + SLOTS.moto.z), SLOTS.moto.y])
    const now = again(s)
    expect([find(now.world, 'moto').g.position.y, find(now.world, 'garage').parts.length]).toEqual([SLOTS.moto.y, o.parts.length])
    // What it takes for the places of the motorcycle: everything is there.
    expect(bay.airway(s).map(([ok]: [boolean]) => ok)).toEqual([true, true])
    expect(bay.airway(inv.fresh()).map(([ok]: [boolean]) => ok)).toEqual([false, false])
  })

  it('leaves games without a garage and without a mechanic as they were', () => {
    const old = { ...inv.fresh(), time: 5000, built: [bike({ x: 3, z: 12, rot: Q }), { t: 'bench', x: -3, z: 5, rot: 0 }], folk: { gunsmith: { x: -8, z: 14, t: 0 } } } as any
    const { s, world } = again(old), q = find(world, 'bike')
    expect([s.built[0].x, s.built[0].z, q.x, q.z, q.housed, q.g.position.y, yard.movable(q)]).toEqual([3, 12, 3, 12, undefined, 0, true])
    expect(Object.keys(s).sort()).toEqual(Object.keys(inv.restore(JSON.stringify(old), null)).sort())
    expect([bay.garageOf(s), bay.berthOf(s, 'bike'), bay.airway(s).some(([ok]: [boolean]) => ok)]).toEqual([null, null, false])
    // A bicycle of a game from before the second box knows no level.
    expect(bay.hasTrunk(s)).toBe(false)
  })
})

describe('Sever garage in the picture', () => {
  const parts = (g: any) => { const list: [number, number][] = []; g.traverse((m: any) => { if (m.isMesh) list.push([1, (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3]) }); return [list.length, list.reduce((a, [, n]) => a + n, 0)] }

  it('costs little and stays within the ground it takes', () => {
    for (const grade of [0, 1]) {
      const [meshes, triangles] = parts(garage(grade))
      console.log('garage level', grade + 1, 'meshes', meshes, 'triangles', triangles)
      expect(meshes).toBeLessThan(7)
      expect(triangles).toBeLessThan(6200)
      const g = garage(grade)
      g.traverse((m: any) => { if (!m.isMesh || m.userData.light) return; m.geometry.computeBoundingBox(); const { min, max } = m.geometry.boundingBox; expect(Math.max(-min.x, max.x), 'wide').toBeLessThan(2.55); expect(Math.max(-min.z, max.z), 'deep').toBeLessThan(2.1); expect(max.y).toBeLessThan(3.2) })
    }
  })

  it('grows piece by piece, and the second bay changes nothing of the first', () => {
    const a = garage(0), b = garage(1), shown = (g: any) => { let n = 0; g.children.forEach((m: any) => { if (m.visible && !m.userData.light) n += Math.min(m.geometry.drawRange.count, m.geometry.attributes.position.count) }); return n }
    expect([a.userData.steps.length, a.userData.base]).toEqual([b.userData.base, b.userData.base])
    expect(b.userData.steps.length).toBeGreaterThan(b.userData.base + 10)
    let last = -1
    for (let i = 0; i <= b.userData.steps.length; i++) { b.userData.grow(i); const n = shown(b); expect(n).toBeGreaterThanOrEqual(last); last = n; expect(b.children.at(-1).visible).toBe(i === b.userData.steps.length) }
    b.userData.grow(b.userData.base)
    a.userData.grow(99)
    expect(shown(b)).toBe(shown(a))
  })
})

describe('Sever mechanic at work', () => {
  function village(more: object = {}) {
    const { s, world } = home({ x: 14, z: 14, built: [{ t: 'garage', x: -2, z: 11, rot: 0 }, bike()], folk: MAN, ...more })
    const g: any = { s, world, foes: [], play: vi.fn(), burst: vi.fn(), clock: () => 0, called: () => null, usable: (o: any) => o.t !== 'friend', calm: () => true, point: () => [400, 200], finished: vi.fn(), dice: luck(4711) }
    const life = createLife(g)
    life.start()
    const run = (seconds: number, each?: () => void, dt = 0.05) => { for (let t = 0; t < seconds; t += dt) { s.time += dt; life.update(dt); life.show(dt, false, t); each?.() } }
    return { s, g, life, run, world, p: life.list[0] }
  }

  it('is busy all day: at the bench, at the tyres, at the engine, with the torch and under the old car', () => {
    for (const [grade, moto, want] of [[0, false, ['kick', 'turn', 'under', 'wipe']], [1, false, ['kick', 'listen', 'turn', 'under', 'weld', 'wipe']], [1, true, ['kick', 'listen', 'turn', 'under', 'weld', 'wipe']]] as [number, boolean, string[]][]) {
      const v = village({ built: [{ t: 'garage', x: -2, z: 11, rot: 0, grade }, bike(), ...(moto ? [{ t: 'moto', x: 0, z: 0, rot: 0, store: Array(30).fill(null) }] : [])] }), did = new Set<string>()
      let busy = 0, all = 0, low = 0, stuck = 0
      v.run(1900, () => {
        const { p } = v
        all++
        if (p.at?.id === 'work' && !p.way) { busy++; if (p.lit) did.add(p.at.hands) }
        if (p.low > 0.9) { low++; expect([p.at?.hands, p.lit, Math.abs(p.o.g.rotation.x + Q) < 0.2]).toEqual(['under', 1, true]) }
        // Whoever walks is on his feet.
        if (p.v > 0.6) expect(p.low || 0).toBeLessThan(0.2)
        if (!p.inside && !p.out && v.world.blocked(p.o.x, p.o.z, 0.15, 'hero')) stuck++
      }, 0.1)
      expect([...did].sort(), grade + ' ' + moto).toEqual(want)
      console.log('mechanic at work', grade, moto, Math.round((100 * busy) / all) + '%', 'on his back', Math.round((100 * low) / all) + '%')
      expect([busy / all > 0.35, low > 0, stuck], grade + ' ' + moto).toEqual([true, true, 0])
    }
  }, 60000)

  it('can be heard and seen at it, and every sound of it is there', () => {
    const v = village({ x: -1, z: 15.5, built: [{ t: 'garage', x: -2, z: 11, rot: 0, grade: 1 }, bike()] }), { p } = v, W = find(v.world, 'garage')
    const put = (hands: string) => { const j = [...bay.jobs(W, 1, false), ...bay.under(find(v.world, 'truck'))].find((q: any) => q.hands === hands); Object.assign(p, { at: { id: 'work', ...j, bench: W }, way: null, aside: null, left: 99, t: 0, n: 0, tried: 1e9 }); Object.assign(p.o, { x: j.x, z: j.z }); v.g.play.mockClear(); v.g.burst.mockClear(); v.run(9); return new Set(v.g.play.mock.calls.map(([k]: [string]) => k)) }
    for (const [hands, sound] of [['turn', 'ratchet'], ['weld', 'weld'], ['kick', 'boot'], ['under', 'ratchet']]) { expect([...put(hands)], hands).toContain(sound); expect(Object.keys(more(() => ({}))), sound).toContain(sound) }
    put('weld')
    expect([v.g.burst.mock.calls.length > 3, p.mask.visible]).toEqual([true, true])
    put('wipe')
    expect(p.mask.visible).toBe(false)
  })

  it('gets up and runs home when somebody comes over the fence', () => {
    const v = village({ x: 2, z: 13 }), { p } = v, car = find(v.world, 'truck'), j = bay.under(car)[0]
    Object.assign(p, { at: { id: 'work', ...j, bench: car }, way: null, aside: null, left: 99, t: 0, n: 0 })
    Object.assign(p.o, { x: j.x, z: j.z })
    v.run(3)
    expect(p.low).toBe(1)
    v.s.wave = 1
    v.run(22)
    expect([p.inside, p.low]).toEqual([true, 0])
  })
})

describe('Sever garage in the game', () => {
  let g: any, s: any
  const $ = (q: string) => document.querySelector(q) as HTMLElement, op = (k: string) => $('[data-op="' + k + '"]') as HTMLButtonElement, text = (q: string) => $(q)?.textContent?.replace(/\s+/g, ' ').trim()
  const run = (sec: number) => { for (let t = 0; t < sec; t += 1 / 30) { g.update(1 / 30); g.animate(1 / 30) } }
  const near = (t: string) => g.world.objects.find((o: any) => o.t === t)
  const cards = () => [...document.querySelectorAll('.card')].map((e) => (e as HTMLElement).dataset.op)
  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const game = await import('../../sever/game.js')
    await game.ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  }, 60000)
  beforeEach(() => {
    if (g.panel.mode) g.panel.close(true)
    Object.assign(s, { zone: 0, x: -7, z: 13, hp: 100, food: 60, water: 60, step: 99, wave: 0, built: [{ t: 'garage', x: -6, z: 12, rot: 0 }, bike()], folk: {}, closet: Array(12).fill(null), fire: { t: 'fire', heat: 0 } })
    Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'once:gate': 1, 'open:chest': 1, kill: 1, call: 1, 'call:lodge': 1, 'call:adit': 1, called: 1e9 })
    rich(s)
    g.load()
    g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
    g.setAuto(false)
  })

  it('gives the hand the bench at the back and the box of the bicycle beside it', () => {
    const to = (q: { x: number; z: number }) => { const at = bay.inYard(near('garage'), q); Object.assign(s, { x: at.x, z: at.z }) }
    to({ x: -0.9, z: -0.55 }); g.face(Math.PI)
    expect(g.nearest().t).toBe('garage')
    to({ x: -1.1, z: 0.7 }); g.face(-Math.PI / 2)
    // Beside the bicycle it means the saddle, and behind it the box, as long as something lies in there.
    expect([g.nearest().t, g.nearest().what, g.nearest().label]).toEqual(['saddle', 'sit', 'Сесть на велосипед'])
    s.built.find((b: any) => b.t === 'bike').store[0] = { k: 'log', n: 1 }
    to({ x: -1.4, z: -0.45 }); g.face(0)
    expect([g.nearest().t, g.nearest().what]).toEqual(['saddle', 'box'])
    g.use()
    expect([g.panel.mode, text('.store h2')]).toEqual(['store', 'Багажник'])
    g.panel.close(true)
    s.built.find((b: any) => b.t === 'bike').store[0] = null
    // From outside, behind its wall, the hand finds nothing of it.
    to({ x: 1.8, z: 1.9 })
    expect(g.nearest()?.t).not.toBe('garage')
  })

  it('shows what is made there: the box, the motorcycle with its parts, the spanner, petrol, and the car as a promise', () => {
    g.use(near('garage'))
    expect([g.panel.mode, cards()]).toEqual(['craft', ['recipe:up', 'recipe:trunk', 'recipe:moto', 'recipe:wrench', 'recipe:fuel', 'recipe:grom']])
    // The big box: it stays in the window, and the bicycle carries it at once.
    expect(text('.plan h2')).toBe('Большой короб')
    const own = near('bike'), was = own.g
    // Three seconds by hand.
    op('trunk').click()
    expect([s.built[1].store.length, op('trunk').classList.contains('busy')]).toEqual([15, true])
    for (let t = 0; t < 3.1; t += 0.05) g.panel.tick(0.05)
    expect([s.built[1].store.length, own.g !== was, op('trunk').disabled, text('.plan .won'), text('.plan footer button')]).toEqual([20, true, true, 'Готово', 'Уже на велосипеде'])
    // The motorcycle tells where its next part lies, and where every other one of them.
    s.chest = s.chest.filter((o: any) => !['frame', 'tyre', 'block'].includes(o.k))
    op('recipe:moto').click()
    expect(text('.plan .where')).toBe('Рама мотоцикла: Дубовый лес, разбитый мотоцикл')
    expect(document.querySelectorAll('.moto .tiles button').length).toBe(5)
    op('part:tyre').click()
    expect(text('.plan .where')).toBe('Мотоколесо: Дубовый лес')
    op('part:battery').click()
    expect(text('.plan .where')).toBe('Аккумулятор: уже на складе')
    expect([text('.plan .warn'), op('make').disabled]).toEqual([undefined, true])
    op('recipe:grom').click()
    // The car: what it takes, and where each of it will be found.
    expect([text('.plan h2'), document.querySelectorAll('.plan .tiles button').length, text('.plan .where'), text('.plan .warn')]).toEqual(['«Гром»', 6, 'Широкое колесо: лежит дома', 'Сначала постройте автобокс.'])
    op('recipe:up').click()
    expect(text('.plan')).toMatch(/Откроется: разводной ключ, канистра бензина/)
    expect(op('raise').disabled).toBe(true)
  })

  it('grows its second bay before his eyes, and the motorcycle stands on the lift without being put there', () => {
    s.folk = structuredClone(MAN)
    g.load()
    g.use(near('garage'))
    op('recipe:up').click()
    op('raise').click()
    // The window is gone, and the new pieces come one after the other.
    const o = near('garage'), light = () => o.g.children.at(-1).visible
    expect([g.panel.mode, s.built[0].grade, light()]).toEqual([null, 1, false])
    run(1.2)
    expect(light()).toBe(false)
    run(2.4)
    expect([light(), $('#banner').textContent]).toEqual([true, 'Михалыч: «Вот это мастерская. Неси железо»Гараж: уровень 2'])
    g.use(near('garage'))
    op('recipe:moto').click()
    expect([op('make').disabled, text('.plan footer button')]).toEqual([false, 'Собрать'])
    op('make').click()
    const m = near('moto')
    expect([g.panel.mode, g.builder.on, m.housed, m.g.visible, s.count['build:moto']]).toEqual([null, false, true, false, 1])
    run(3.5)
    expect([m.g.visible, m.g.position.y]).toEqual([true, SLOTS.moto.y])
    g.use(near('garage'))
    op('recipe:moto').click()
    expect([text('.plan footer button'), op('make').disabled]).toEqual(['Стоит в гараже', true])
    // The spanner and petrol are made like everything else.
    op('recipe:fuel').click()
    const had = inv.count(s, 'fuel')
    op('make').click()
    // It takes its time, and he stands beside it.
    run(17)
    expect([inv.count(s, 'fuel') - had, inv.count(s, 'corn')]).toEqual([1, 94])
    // The old airfield is for the car: a motorcycle is not enough for it.
    g.panel.close(true)
    g.panel.open('map')
    op('place:12').click()
    expect([text('.plan h1'), document.querySelectorAll('.plan .needs li').length, text('.plan .trail')]).toEqual(['Старый аэродром', 3, 'Туда доедет только «Гром»'])
  })

  it('is lifted and put down with everything that stands in it', () => {
    s.folk = structuredClone(MAN)
    s.built[0].grade = 1
    s.built.push({ t: 'moto', x: 0, z: 0, rot: 0, store: Array(30).fill(null) })
    g.load()
    const o = near('garage'), v = [near('bike'), near('moto')]
    g.builder.open()
    g.builder.choose(o)
    g.builder.turn()
    // Turned where it stands, or in his hand if there is no room: then the two of them are in his hand as well.
    if (g.builder.hand) g.builder.key({ code: 'Escape', preventDefault() {} })
    const to = yard.nearby(g.world, s, { t: 'garage', rot: 0, o }, 6, 10)
    // Picked up: none of the three stands in the yard now. Nothing is put down where he does not see it, so the picture follows.
    const b = g.builder, look = () => { for (let i = 0; i < 40; i++) g.animate(0.05) }
    b.choose(o)
    b.redraw()
    document.querySelector<HTMLElement>('[data-b=move]')!.click()
    expect([b.hand.t, [o, ...v].some((q) => g.world.objects.includes(q)), v.every((q) => !q.g.visible)]).toEqual(['garage', false, true])
    b.aim(to.x, to.z)
    while (Math.abs(b.hand.rot - to.rot) > 0.1) b.turn()
    expect(b.hand.no).toBe('')
    b.put()
    if (b.hand) { look(); b.put() }
    expect(b.hand).toBeNull()
    for (const q of v) { const at = bay.berthOf(s, q.t); expect([round(q.x, q.z), q.g.visible, g.world.objects.includes(q)], q.t).toEqual([round(at.x, at.z), true, true]) }
    expect([o.x, o.z]).toEqual([to.x, to.z])
    // Let go of again: everything is where it was.
    look()
    b.choose(o)
    b.redraw()
    document.querySelector<HTMLElement>('[data-b=move]')!.click()
    b.key({ code: 'Escape', preventDefault() {} })
    expect([o.x, o.z, v.every((q) => q.g.visible && g.world.objects.includes(q))]).toEqual([to.x, to.z, true])
    // The bicycle alone is not to be had: his finger means the garage.
    const [x, y] = b.onScreen(v[0].x, 0.5, v[0].z)
    expect(b.hit(x, y)?.t).toBe('garage')
    b.choose(o)
    b.redraw()
    document.querySelector<HTMLElement>('[data-b=scrap]')!.click()
    document.querySelector<HTMLElement>('[data-b=scrap]')!.click()
    expect([$('#toast').textContent, s.built.length]).toEqual(['В гараже стоит мотоцикл, без крыши его не оставить', 3])
    b.close()
  })

  it('is no wall for the horde: nobody beats against it, and they come in by the front', () => {
    g.startRaid('horde')
    const f = g.spawn('walker', -6, 8, { alert: true, id: 'wave9' })
    // Behind the back wall, and the hero stands inside.
    Object.assign(s, { x: -6, z: 12.3, hp: 100 })
    let hit = 0
    for (let i = 0; i < 30 * 14; i++) { const hp = s.hp; s.hp = 100; g.update(1 / 30); if (f.at) hit = 9; if (s.hp < 100 && hp) hit ||= 1; if (g.panel.mode) g.panel.close(true) }
    Object.assign(s, { wave: 0, raid: null })
    g.reserve.length = 0
    expect([hit, s.built.length, LEVELS.garage.length]).toEqual([1, 2, 2])
  })
})
