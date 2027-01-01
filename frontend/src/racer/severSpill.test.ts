// What the dead leave: the stronger one was, the better it is, it jumps out of his pockets and lies around him, whoever goes past takes it
// along, and with a full backpack it waits. And the packet of seeds with which a first bed begins.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { ITEMS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { FOES, LOOT } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { classOf, enrich } from '../../sever/haul.js'
// @ts-ignore: plain JS game module
import { rareOf } from '../../sever/rarity.js'
// @ts-ignore: plain JS game module
import { packets, seeds, sow } from '../../sever/field.js'
// @ts-ignore: plain JS game module
import { POOLS, random } from '../../sever/loot.js'

vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))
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
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} compile() {} render() {}
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})

const dice = (start: number) => random(start * 1000003)
const of = (list: any[], k: string) => list.reduce((a, o) => a + (o?.k === k ? o.n : 0), 0)

describe('Sever what the dead leave: the rules', () => {
  it('knows the many, those who ask for care, the strong ones and the bosses', () => {
    expect(['walker', 'runner', 'citizen', 'heavy', 'cop', 'riot', 'spitter', 'brute', 'soldier', 'boss', 'listener', 'commandant', 'wolf'].map((k) => classOf(FOES[k]))).toEqual([0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 0])
  })
  it('gives a strong one something rare every time, and one who asks for care something uncommon', () => {
    const s: any = Object.assign(inv.fresh(), { zone: 5, trips: 9, count: { 'get:seeds': 1 } }), best = (kind: string, n = 300) => Array.from({ length: n }, (_, i) => { const list = Array(10).fill(null); enrich(s, FOES[kind], list, new Set(), dice(i * 7 + 3)); return Math.max(0, ...list.filter(Boolean).map((o: any) => rareOf(o.k))) })
    expect(Math.min(...best('brute'))).toBe(3)
    expect(best('brute').filter((r) => r > 3).length / 300).toBeCloseTo(0.14, 1)
    expect(Math.min(...best('cop'))).toBe(2)
    expect(best('cop').filter((r) => r > 2).length / 300).toBeCloseTo(0.16, 1)
    // The many have what they always had: this adds next to nothing.
    expect(best('walker', 1000).filter(Boolean).length / 1000).toBeLessThan(0.03)
    // A worn thing is worn: no new helmet falls from the sky.
    for (let i = 0; i < 400; i++) { const list: any[] = Array(10).fill(null); enrich(s, FOES.brute, list, new Set(), dice(i * 11 + 5)); for (const o of list) if (o && ITEMS[o.k].wear) expect(o.w, o.k).toBeLessThan(ITEMS[o.k].wear * 0.75) }
  })
  it('leaves next to nothing on the many who come to his house, so that the horde is no harvest', () => {
    const s = Object.assign(inv.fresh(), { zone: 0, trips: 9 }), all = Array.from({ length: 600 }, (_, i) => { const list: any[] = [{ k: 'nails', n: 1 }, { k: 'cloth', n: 1 }]; enrich(s, FOES.walker, list, new Set(), dice(i * 13 + 1)); return list.filter(Boolean).length })
    expect(all.reduce((a, n) => a + n, 0) / 1200).toBeCloseTo(0.4, 1)
  })
  it('lets a packet of seeds be found in the first wood: very rarely, a little sooner as long as he has never had any, and plenty on the farm', () => {
    const s: any = Object.assign(inv.fresh(), { zone: 1, trips: 5 }), share = (n = 6000) => { let sum = 0; for (let i = 0; i < n; i++) { const list: any[] = Array(10).fill(null); enrich(s, FOES.walker, list, new Set(), dice(i * 3 + 7)); sum += +list.some((o) => o?.k === 'seeds') } return sum / n }
    expect(share()).toBeCloseTo(0.1, 1)
    s.count['get:seeds'] = 1
    const rare = share()
    expect([rare > 0.006, rare < 0.02]).toEqual([true, true])
    expect([LOOT.crate.seeds[2], LOOT.field.seeds[2]]).toEqual([0.04, 0.04])
    expect(POOLS.sack.items.find(([k]: any) => k === 'seeds')[3]).toBeGreaterThan(2)
  })
  it('becomes whatever he sows, and a potato of his own is used first', () => {
    const s: any = inv.fresh(), b: any = { t: 'field' }, c: any = { t: 'field' }
    s.chest[0] = { k: 'seeds', n: 2 }; s.chest[1] = { k: 'potato', n: 1 }
    expect([packets(s), seeds(s, 'corn'), seeds(s, 'potato')]).toEqual([2, 2, 3])
    expect([sow(s, b, 'potato'), b.crop, packets(s)]).toEqual([true, 'potato', 2])
    expect([sow(s, c, 'gourd'), c.crop, packets(s)]).toEqual([true, 'gourd', 1])
    s.chest.fill(null)
    expect(sow(s, { t: 'field' }, 'corn')).toBe(false)
  })
})

describe('Sever what the dead leave, in the game', () => {
  let g: any, s: any
  const DT = 1 / 20, run = (sec: number) => { for (let t = 0; t < sec; t += DT) { g.update(DT); g.show?.(DT) } }
  const clean = () => { if (g.panel.mode) g.panel.close(true); g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()); g.corpses.splice(0).forEach((c: any) => { c.lost = true; c.g.removeFromParent() }); g.spill.clear() }
  // One of them falls two steps away, with these things on him.
  const fall = (...list: any[]) => {
    g.spawn('walker', s.x + 3, s.z, {})
    const f = g.foes.at(-1); g.kill(f)
    const c = g.corpses.at(-1); g.spill.clear(); c.empty = false; c.store.list = [...list, ...Array(10 - list.length).fill(null)]; g.spill.drop(c)
    return c
  }
  const step = (sec: number, at: any = s) => { for (let t = 0; t < sec; t += DT) g.spill.step(DT, { x: at.x, y: 0, z: at.z, l: 0, busy: false }) }
  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const play = await import('../../sever/game.js')
    await play.ready
    g = (window as any).sever; s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  }, 60000)
  beforeEach(() => { clean(); Object.assign(s, { zone: 0, l: 0, hp: 100, step: 99, wave: 0, x: 4, z: 6, riding: '' }); s.bag.fill(null) })
  it('lies around him as soon as he falls, each thing in the light of how rare it is', () => {
    const c = fall({ k: 'cloth', n: 1 }, { k: 'steel', n: 2 }, { k: 'gold', n: 1 })
    expect(g.spill.list.map((q: any) => [q.o.k, q.rare])).toEqual([['cloth', 1], ['steel', 3], ['gold', 4]])
    for (const q of g.spill.list) expect(Math.hypot(q.x - c.x, q.z - c.z)).toBeLessThan(1.4)
    step(1.2)
    expect([g.spill.list.length, s.bag.filter(Boolean)]).toEqual([3, []])
    // A light under each of them and a beam over the good ones, drawn in two strokes however many there are.
    const lights = g.spill.list[0].g.parent.children.filter((m: any) => m.isInstancedMesh && m.material.blending === 2 && !m.material.fog && m.count)
    expect(lights.map((m: any) => m.count)).toEqual([3, 2])
  })
  it('flies to whoever goes past, and then the dead one has nothing more on him', () => {
    const c = fall({ k: 'cloth', n: 2 }, { k: 'steel', n: 1 })
    step(1)
    for (const q of [...g.spill.list]) step(0.5, { x: q.x, z: q.z })
    expect([of(s.bag, 'cloth'), of(s.bag, 'steel'), g.spill.list.length, c.empty]).toEqual([2, 1, 0, true])
    expect(s.count['get:steel']).toBeGreaterThan(0)
  })
  it('stays where it lies when his backpack is full, and comes along as soon as there is room', () => {
    fall({ k: 'steel', n: 3 })
    s.bag.fill({ k: 'log', n: 20 })
    const q = g.spill.list[0]
    step(2, q)
    expect([g.spill.list.length, q.o.n]).toEqual([1, 3])
    s.bag[0] = null
    step(1.5, q)
    expect([of(s.bag, 'steel'), g.spill.list.length]).toEqual([3, 0])
  })
  it('is gone from the ground when he has searched his pockets by hand, and nothing is there twice', () => {
    const c = fall({ k: 'steel', n: 3 }, { k: 'tape', n: 1 })
    step(1)
    c.store.list[0] = null
    step(0.5)
    expect(g.spill.list.map((q: any) => q.o.k)).toEqual(['tape'])
    c.lost = true
    step(0.1)
    expect([g.spill.list.length, s.bag.filter(Boolean)]).toEqual([0, []])
  })
  it('leaves meat and hides to his knife', () => {
    g.spawn('wolf', s.x + 3, s.z, {})
    g.kill(g.foes.at(-1))
    expect([g.spill.list.length, of(g.corpses.at(-1).store.list, 'meat') > 0]).toEqual([0, true])
    run(0.1)
  })
})
