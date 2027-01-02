// What the dead leave: hardly anything, and one has to open their pockets to get it. Nothing jumps out of them. And the packet of seeds with
// which a first bed begins.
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
import { ARMED, HAS, PART, classOf, carries } from '../../sever/haul.js'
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
  const game = (more: object = {}): any => Object.assign(inv.fresh(), { zone: 5, trips: 9, count: { 'get:seeds': 1 } }, more)
  const many = (kind: string, n = 3000, s = game()) => Array.from({ length: n }, (_, i) => carries(s, FOES[kind], new Set(), dice(i * 7 + 3)).filter(Boolean) as any[])
  const share = (all: any[][], f: (o: any) => boolean) => all.filter((l) => l.some(f)).length / all.length, things = (all: any[][]) => all.reduce((a, l) => a + l.length, 0) / all.length
  it('is nothing for more than half of the many, and one small thing of their own for the others', () => {
    const all = many('walker')
    expect(share(all, () => true)).toBeCloseTo(HAS[0], 1)
    expect(things(all)).toBeLessThan(0.52)
    for (const l of all) { expect(l.length).toBeLessThan(3); for (const o of l) expect([o.k, o.n <= 2]).toEqual([o.k, true]) }
  })
  it('is a little better on whoever was strong: now and then a part of an engine, never a heap of treasure', () => {
    const [brute, cop] = [many('brute'), many('cop')], good = (o: any) => ['cog', 'bolts', 'spring', 'bearing', 'belt', 'hose', 'plug', 'filter', 'battery'].includes(o.k)
    expect([things(brute) < 1.6, things(cop) < 1.1, things(brute) > things(cop), things(cop) > things(many('citizen'))]).toEqual([true, true, true, true])
    expect(share(brute, (o) => o.k === 'cog')).toBeGreaterThan(0.03)
    expect(share(brute, good)).toBeGreaterThan(share(cop, good))
    expect(PART[2]).toBeLessThan(0.5)
    for (const l of [...brute, ...cop]) { expect(l.length).toBeLessThan(5); expect(l.some((o) => rareOf(o.k) > 4)).toBe(false) }
  })
  it('is very rarely a tool or a gun, and that is a worn one', () => {
    const arms = (o: any) => ['weapon', 'gun', 'knife'].includes(ITEMS[o.k].slot)
    for (const [kind, top] of [['walker', 0.01], ['citizen', 0.01], ['cop', 0.05], ['soldier', 0.06], ['brute', 0.06]] as const) { const all = many(kind, 6000), n = share(all, arms); expect([kind, n > 0, n < top]).toEqual([kind, true, true]); for (const l of all) for (const o of l) if (ITEMS[o.k].wear) expect(o.w, o.k).toBeLessThan(ITEMS[o.k].wear * 0.65) }
    expect(ARMED[0]).toBeLessThan(0.01)
  })
  it('is next to nothing on the many who come to his house, so that a crowd at his fence is no harvest', () => {
    expect(things(many('walker', 3000, game({ zone: 0 })))).toBeLessThan(0.2)
  })
  it('lets a packet of seeds be found in the first wood: very rarely, a little sooner as long as he has never had any, and plenty on the farm', () => {
    const s = game({ zone: 1, trips: 5, count: {} }), seed = () => share(many('walker', 6000, s), (o) => o.k === 'seeds')
    expect(seed()).toBeCloseTo(0.1, 1)
    s.count['get:seeds'] = 1
    const rare = seed()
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
  const DT = 1 / 20, run = (sec: number) => { for (let t = 0; t < sec; t += DT) { g.update(DT); g.animate(DT) } }
  const clean = () => { if (g.panel.mode) g.panel.close(true); g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()); g.corpses.splice(0).forEach((c: any) => { c.lost = true; c.g.removeFromParent() }) }
  // One of them falls two steps away, with these things on him.
  const fall = (...list: any[]) => {
    g.spawn('walker', s.x + 1.6, s.z, {})
    g.kill(g.foes.at(-1))
    const c = g.corpses.at(-1); c.store.list = [...list, ...Array(10 - list.length).fill(null)]; c.empty = !list.length; c.age = 0
    return c
  }
  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const play = await import('../../sever/game.js')
    await play.ready
    g = (window as any).sever; s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  }, 60000)
  beforeEach(() => { clean(); Object.assign(s, { zone: 0, l: 0, hp: 100, step: 99, x: 4, z: 6, riding: '' }); s.bag.fill(null) })
  it('stays in his pockets: nothing lies about, nothing comes to him by itself', () => {
    const c = fall({ k: 'cloth', n: 1 }, { k: 'cog', n: 1 }), before = g.scene.children.length
    run(1.5)
    Object.assign(s, { x: c.x, z: c.z }); run(1)
    expect([g.scene.children.length <= before, s.bag.filter(Boolean), c.store.list.filter(Boolean).length]).toEqual([true, [], 2])
  })
  it('is opened with the hand like a box, and he takes what he wants', () => {
    const c = fall({ k: 'cloth', n: 2 }, { k: 'cog', n: 1 })
    run(1.5)
    Object.assign(s, { x: c.x - 0.8, z: c.z }); run(0.2)
    expect(g.nearest()).toBe(c)
    g.use(); run(0.4)
    expect(g.panel.mode).toBe('store')
    const cell = [...document.querySelectorAll<HTMLElement>('.window [data-slot^="store:"]')].find((e) => /Шестерня/.test(e.getAttribute('aria-label') || ''))
    expect(!!cell).toBe(true)
    g.panel.close(true)
    expect([of(c.store.list, 'cloth'), of(c.store.list, 'cog')]).toEqual([2, 1])
  })
  it('and whoever has nothing on him offers nothing and is soon gone', () => {
    g.spawn('walker', s.x + 1.6, s.z, {})
    const r = Math.random; Math.random = () => 0.999
    try { g.kill(g.foes.at(-1)) } finally { Math.random = r }
    const c = g.corpses.at(-1)
    expect([c.empty, c.store.list.filter(Boolean)]).toEqual([true, []])
    run(1.5); Object.assign(s, { x: c.x - 0.8, z: c.z }); run(0.2)
    expect(g.nearest()).not.toBe(c)
  })
  it('leaves meat and hides to his knife', () => {
    g.spawn('wolf', s.x + 3, s.z, {})
    g.kill(g.foes.at(-1))
    expect(of(g.corpses.at(-1).store.list, 'meat')).toBeGreaterThan(0)
    run(0.1)
  })
})
