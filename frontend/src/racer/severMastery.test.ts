// Ten times, or three times without a mistake, and his hands know it: from then on a thing is made at once and as well as his best, at the
// table, at the furnace and at the saw. And what is of iron is forged where the fire is. How he gets there: severTable.test.ts.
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
    expect($('.knack').textContent).toBe('Освоено')
    ;($('[data-op="make"]') as HTMLButtonElement).click()
    // Nothing goes by: it is there.
    expect([g.table.on, g.panel.mode]).toEqual([false, 'craft'])
    const axe = [...s.bag, ...s.chest, s.gear.weapon].find((o: any) => o?.k === 'axe')
    expect(axe.w ?? ITEMS.axe.wear).toBe(Math.round(ITEMS.axe.wear * 1.15))
  })
  it('forges a crowbar at the furnace: the table at the fire first, later at once', () => {
    expect([madeAt('crowbar'), page('furnace', 'crowbar').textContent]).toEqual(['furnace', 'Выковатьсвоими руками'])
    ;($('[data-op="make"]') as HTMLButtonElement).click()
    expect([g.table.on, g.table.now.table.fire.length]).toEqual([true, 2])
    g.table.close()
    s.count['clean:crowbar'] = 3
    expect(page('furnace', 'crowbar').textContent).toBe('Выковатьсразу')
    ;($('[data-op="make"]') as HTMLButtonElement).click()
    expect(g.table.on).toBe(false)
    expect([of([...s.bag, ...s.chest, s.gear.weapon], 'crowbar'), of(s.chest, 'ingot')]).toEqual([1, 17])
  })
  it('has metal and boards he knows at once, from the window and where something of it had been begun', () => {
    s.count['clean:ingot'] = 3; s.count['table:plank'] = 9
    // Five of them in one tap, and one on top as for his clean work.
    const five = (tab: string, k: string) => { page(tab, k); for (let i = 1; i < 5; i++) ($('[data-op="times:' + (i + 1) + '"]') as HTMLButtonElement).click(); const b = $('[data-op="make"]') as HTMLButtonElement, said = b.textContent; b.click(); return [said, g.panel.mode, g.crafts.on, g.job, $('.plan .won')?.textContent] }
    expect(five('furnace', 'ingot')).toEqual(['Выплавить, 5сразу', 'craft', false, null, 'Слиток железа: 6'])
    expect([of(s.chest, 'ingot'), of(s.chest, 'iron'), labor.mineOf(s, 'furnace'), s.count['craft:ingot']]).toEqual([26, 10, null, 5])
    expect(five('saw', 'plank')).toEqual(['Распилить, 5сразу', 'craft', false, null, 'Сосновая доска: 5'])
    expect([of(s.chest, 'plank'), s.count['table:plank']]).toEqual([5, 10])
    // What lies there from before he knew it is finished with one tap as well, and he stays in the window.
    const log = of(s.chest, 'log')
    s.built.find((b: any) => b.t === 'saw').mine = { k: 'plank', n: 4, done: 1, t: 0, took: { log: 1 }, own: 1 }
    page('saw', 'plank')
    ;($('[data-op="order:go"]') as HTMLButtonElement).click()
    expect([labor.mineOf(s, 'saw'), of(s.chest, 'plank'), of(s.chest, 'log'), g.panel.mode, g.crafts.on]).toEqual([null, 8, log - 2, 'craft', false])
    // Nobody stands at the fire while they come over the fence.
    s.wave = 1
    page('furnace', 'ingot').click()
    expect([of(s.chest, 'ingot'), g.panel.mode]).toEqual([26, null])
    s.wave = 0
  })
})
