// Three times without a mistake, and his hands know it: from then on a thing is made at once and as well as his best, at the table, at the
// furnace and at the saw. And what is of iron is forged where the fire is.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { ITEMS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { RECIPES, forged, madeAt } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import * as table from '../../sever/table.js'
// @ts-ignore: plain JS game module
import * as labor from '../../sever/labor.js'
// @ts-ignore: plain JS game module
import * as works from '../../sever/works.js'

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

const of = (list: any[], k: string) => list.reduce((a, o) => a + (o?.k === k ? o.n : 0), 0)

describe('Sever what his hands know: the rules', () => {
  it('counts only what was made without a mistake, and never farther than three', () => {
    const s: any = inv.fresh(), now = () => [table.cleanOf(s, 'axe'), table.mastered(s, 'axe')]
    table.did(s, 'axe', 2); table.did(s, 'axe')
    expect(now()).toEqual([0, false])
    table.did(s, 'axe', 0); table.did(s, 'axe', 0)
    expect(now()).toEqual([2, false])
    for (let i = 0; i < 4; i++) table.did(s, 'axe', 0)
    expect([...now(), s.count['clean:axe'], table.mastered(s, 'pick')]).toEqual([3, true, 3, false])
  })
  it('says it in dots and a few words, without a long dash', () => {
    const s: any = inv.fresh(), box = document.createElement('div'), see = (n: number) => { s.count['clean:axe'] = n; box.innerHTML = table.skillLine(s, 'axe'); return [box.querySelectorAll('i').length, box.querySelectorAll('u').length, box.textContent] }
    expect(see(0)).toEqual([0, 3, 'Без ошибок 0 из 3, потом делаете сразу'])
    expect(see(2)).toEqual([2, 1, 'Без ошибок 2 из 3, потом делаете сразу'])
    expect(see(3)).toEqual([3, 0, 'Освоено: делаете сразу, без ошибок'])
  })
  it('forges at the furnace what is of iron, and only pours the rest', () => {
    expect(['machete', 'crowbar', 'sledge', 'wrench', 'helmet'].map((k) => [RECIPES[k].at, forged(k), labor.played('furnace', k)])).toEqual(Array(5).fill(['furnace', true, false]))
    expect(['ingot', 'steel', 'spring', 'disc'].map((k) => [forged(k), labor.played('furnace', k)])).toEqual(Array(4).fill([false, true]))
    // Nothing of iron is made out of the backpack.
    for (const [k, r] of Object.entries(RECIPES) as [string, any][]) if (!r.at) for (const q of ['ingot', 'steel', 'plate']) expect(r.cost[q], k).toBeUndefined()
  })
  it('gives an order for iron to the one at the furnace, and what was taken for it lies on the shelves again', () => {
    const s: any = Object.assign(inv.fresh(), { folk: { gunsmith: { x: 0, z: 0, t: 0 }, smelter: { x: 1, z: 0, t: 0 } } })
    s.built.push({ t: 'bench', x: 0, z: 0, rot: 0, mine: { k: 'machete', n: 2, done: 0, t: 3, took: { ingot: 3, log: 2, tape: 1 } } }, { t: 'furnace', x: 4, z: 0, rot: 0 }, { t: 'box', x: 8, z: 0, rot: 0 })
    s.orders = { gunsmith: { at: 0, jobs: [{ k: 'crowbar', n: 3, done: 1, now: { t: 2, all: 40, took: { ingot: 3, tape: 1 } } }, { k: 'vest', n: 1, done: 0 }] } }
    works.sane(s)
    expect([s.orders.gunsmith.jobs.map((q: any) => q.k), s.orders.smelter.jobs.map((q: any) => [q.k, q.n, q.done, q.now])]).toEqual([['vest'], [['crowbar', 3, 1, undefined]]])
    expect([of(s.chest, 'ingot'), of(s.chest, 'tape'), of(s.chest, 'log'), s.built[0].mine]).toEqual([6, 2, 2, undefined])
  })
})

describe('Sever what his hands know, in the game', () => {
  let g: any, s: any
  const DT = 1 / 20, $ = (q: string) => document.querySelector(q) as HTMLElement, run = (sec: number) => { for (let t = 0; t < sec; t += DT) { g.update(DT); g.panel.tick?.(DT) } }
  const page = (tab: string, recipe: string) => { if (g.panel.mode) g.panel.close(true); g.panel.open('craft', { tab, recipe }); return $('[data-op="make"]') as HTMLButtonElement }
  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const play = await import('../../sever/game.js')
    await play.ready
    g = (window as any).sever; s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  }, 60000)
  beforeEach(() => {
    if (g.table.on) g.table.close()
    if (g.panel.mode) g.panel.close(true)
    g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
    Object.assign(s, { zone: 0, l: 0, hp: 100, step: 99, wave: 0, folk: {}, town: undefined, riding: '', skills: {}, orders: {}, chest: [], closet: [], x: 2, z: -6 })
    Object.assign(s.estate, { house: 1, workshop: 1, smeltery: 1, carpentry: 1 })
    s.count = { 'open:chest': 1, house: 1 }
    s.bag.fill(null); s.built.length = 0
    s.gear = { weapon: null, gun: null, knife: null, back: inv.make('pack'), quick: null, head: null, body: null, legs: null, feet: null }
    s.built.push({ t: 'bench', x: -6.9, z: -8.1, rot: 0 }, { t: 'furnace', x: -13.7, z: -2.7, rot: 1.57 }, { t: 'saw', x: -12.8, z: 3.2, rot: 1.57 }, ...Array.from({ length: 4 }, (_, i) => ({ t: 'box', x: i, z: -13, rot: 0 })))
    s.chest = Object.entries({ log: 20, stone: 20, ingot: 20, tape: 10, iron: 20, coal: 10 }).map(([k, n]) => ({ k, n }))
    g.load()
  })
  it('opens the table until he has done it three times cleanly, then the button makes it by itself, and as good as his best', () => {
    page('items', 'axe').click()
    expect(g.table.on).toBe(true)
    g.table.close()
    s.count['clean:axe'] = 3
    expect(page('items', 'axe').textContent).toMatch(/^Сделать/)
    expect($('.knack').textContent).toBe('Освоено: делаете сразу, без ошибок')
    ;($('[data-op="make"]') as HTMLButtonElement).click()
    expect([g.table.on, g.panel.mode]).toEqual([false, 'craft'])
    for (let i = 0; i < 200 && !of([...s.bag, ...s.chest, s.gear.weapon], 'axe'); i++) run(DT)
    const axe = [...s.bag, ...s.chest, s.gear.weapon].find((o: any) => o?.k === 'axe')
    expect(axe.w ?? ITEMS.axe.wear).toBe(Math.round(ITEMS.axe.wear * 1.15))
  })
  it('forges a crowbar at the furnace: the table at the fire first, later with a few blows', () => {
    expect([madeAt('crowbar'), page('furnace', 'crowbar').textContent]).toEqual(['furnace', 'Выковатьсвоими руками'])
    ;($('[data-op="make"]') as HTMLButtonElement).click()
    expect([g.table.on, g.table.now.table.fire.length]).toEqual([true, 2])
    g.table.close()
    s.count['clean:crowbar'] = 3
    page('furnace', 'crowbar').click()
    expect(g.table.on).toBe(false)
    for (let i = 0; i < 300 && !of([...s.bag, ...s.chest, s.gear.weapon], 'crowbar'); i++) run(DT)
    expect([of([...s.bag, ...s.chest, s.gear.weapon], 'crowbar'), of(s.chest, 'ingot')]).toEqual([1, 17])
  })
  it('lets the metal he knows melt by itself, and the boards he knows he saws without looking', () => {
    s.count['clean:ingot'] = 3; s.count['clean:plank'] = 3
    labor.start(s, 'furnace', 'ingot', 2)
    expect([labor.mineOf(s, 'furnace').own, labor.burns('furnace', labor.mineOf(s, 'furnace')), g.crafts.open('furnace'), g.crafts.on]).toEqual([undefined, true, true, false])
    run(90)
    expect(of(s.chest, 'ingot')).toBe(22)
    labor.start(s, 'saw', 'plank', 1)
    const o = g.world.objects.find((v: any) => v.t === 'saw')
    Object.assign(s, { x: (o.desk || o).x + 1.2, z: (o.desk || o).z })
    // Whoever speaks to him meanwhile stops the time: here nobody does.
    if (g.panel.mode) g.panel.close(true)
    expect([g.crafts.open('saw'), g.crafts.on]).toEqual([true, false])
    for (let i = 0; i < 60 && !of([...s.bag, ...s.chest], 'plank'); i++) { if (g.panel.mode) g.panel.close(true); run(1) }
    expect(of([...s.bag, ...s.chest], 'plank')).toBe(1)
  })
})
