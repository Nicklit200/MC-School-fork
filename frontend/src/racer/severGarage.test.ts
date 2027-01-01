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
// The house is drawn with pictures from a file, and nobody loads them here.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))
// @ts-ignore: three comes without types
import { Group } from 'three'
import { intoHouse } from './severHouse'
// @ts-ignore: plain JS game module
import * as rig from '../../sever/rig.js'
// @ts-ignore: plain JS game module
import { sync } from '../../sever/estate.js'
// @ts-ignore: plain JS game module
import { WINGS } from '../../sever/plot.js'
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

const Q = Math.PI / 2
const rich = (s: any) => { s.count['open:chest'] = 1; s.chest = Object.keys(ITEMS).map((k) => ({ k, n: 99 })); return s }
const home = (more: object = {}) => { const s = intoHouse(rich(Object.assign(inv.fresh(), more))) as any; return { s, world: createWorld(new Group(), s, true) } }
const find = (world: any, t: string) => world.objects.find((o: any) => o.t === t)
const bike = (more: object = {}) => ({ t: 'bike', x: -9, z: 9, rot: 0, store: Array(15).fill(null), ...more })
const MAN = { mechanic: { x: 14, z: 8, t: -9999 } }
// The same luck in every run.
const luck = (n: number) => () => ((n = (n * 16807) % 2147483647) / 2147483647)

describe('Sever garage', () => {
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
    // Without the material nothing happens.
    const t = inv.fresh() as any
    t.built.push({ t: 'garage', x: 0, z: 0, rot: 0 }, bike())
    t.chest.fill(null)
    expect([bay.addTrunk(t), t.built[1].store.length]).toEqual([false, 15])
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
    const v = village({ x: 16.6, z: 1, built: [{ t: 'garage', x: -2, z: 11, rot: 0, grade: 1 }, bike()] }), { p } = v, W = find(v.world, 'garage')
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
    intoHouse(rich(s))
    g.load()
    g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
    g.setAuto(false)
  })

  it('gives the hand the bench at the back and the box of the bicycle beside it', () => {
    const to = (q: { x: number; z: number }) => Object.assign(s, q), desk = near('garage').desk, own = near('bike')
    to({ x: desk.x, z: desk.z + 0.8 }); g.face(Math.PI)
    expect(g.nearest().t).toBe('garage')
    to({ x: own.x + 0.75, z: own.z + 0.1 }); g.face(-Math.PI / 2)
    // Beside the bicycle it means the saddle, and behind it the box, as long as something lies in there.
    expect([g.nearest().t, g.nearest().what, g.nearest().label]).toEqual(['saddle', 'sit', 'Сесть на велосипед'])
    s.built.find((b: any) => b.t === 'bike').store[0] = { k: 'log', n: 1 }
    // Its nose looks to the north, so behind it is the south.
    to({ x: own.x + 0.3, z: own.z + 1.1 }); g.face(Math.PI)
    expect([g.nearest().t, g.nearest().what]).toEqual(['saddle', 'box'])
    g.use()
    expect([g.panel.mode, text('.store h2')]).toEqual(['store', 'Багажник'])
    g.panel.close(true)
    s.built.find((b: any) => b.t === 'bike').store[0] = null
    // From outside, behind its wall, the hand finds nothing of it. The shed of the first level has none.
    s.estate.garage = 2
    sync(s)
    g.load()
    g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
    to({ x: near('garage').desk.x, z: WINGS.garage[1] - 0.4 })
    expect(g.nearest()?.t).not.toBe('garage')
  })

  it('shows what is made there: the box, the motorcycle with its parts, petrol, and the car as a promise', () => {
    g.use(near('garage'))
    expect([g.panel.mode, cards()]).toEqual(['craft', ['recipe:up', 'recipe:trunk', 'recipe:moto', 'recipe:fuel', 'recipe:grom']])
    // The big box: it stays in the window, and the bicycle carries it at once.
    expect(text('.plan h2')).toBe('Большой короб')
    const own = near('bike'), was = own.g, box = s.built.find((b: any) => b.t === 'bike')
    // Three seconds by hand.
    op('trunk').click()
    expect([box.store.length, op('trunk').classList.contains('busy')]).toEqual([15, true])
    for (let t = 0; t < 3.1; t += 0.05) g.panel.tick(0.05)
    expect([box.store.length, own.g !== was, op('trunk').disabled, text('.plan .won'), text('.plan footer button')]).toEqual([20, true, true, 'Готово', 'Уже на велосипеде'])
    // The motorcycle shows its nodes, how far each of them is, and where the next thing it lacks is found.
    s.chest = s.chest.filter((o: any) => !['jet', 'spoke', 'fuse', 'frame', 'tyre', 'block', 'gastank'].includes(o.k))
    s.rig = { moto: { carb: { gasket: 3 } } }
    op('recipe:moto').click()
    expect([text('.plan small'), text('.plan .where')]).toEqual(['готово: ' + rig.percent(s, 'moto') + '%', 'Электрика. ' + rig.whence('moto', 'fuse')])
    expect([...document.querySelectorAll('.moto .tiles button')].map((e) => (e as HTMLElement).dataset.op)).toEqual(['carb', 'frame', 'block', 'tyre', 'gastank', 'battery', 'drive', 'seat'].map((id) => 'part:' + id))
    op('part:tyre').click()
    expect(text('.plan .where')).toBe('Колёса. ' + rig.whence('moto', 'spoke'))
    op('part:frame').click()
    expect(text('.plan .where')).toBe('Рама. Всё для этого узла есть')
    // He puts it together in its own picture, node by node, so nothing here has to be complete.
    expect([text('.plan .warn'), op('make'), op('rig:moto').disabled]).toEqual([undefined, null, false])
    op('recipe:grom').click()
    // The car: its nodes, and what has to be there first.
    expect([text('.plan h2'), document.querySelectorAll('.plan .tiles button').length, text('.plan .warn')]).toEqual(['«Гром»', 7, 'Сначала постройте гараж с воротами.'])
    op('recipe:up').click()
    expect(text('.plan')).toMatch(/Откроется: разводной ключ, канистра бензина/)
    // It gets better in the window of the base only.
    op('base:garage').click()
    expect([g.panel.mode, g.base.on, g.base.id]).toEqual([null, true, 'garage'])
    g.base.close()
    run(1)
  })

})
