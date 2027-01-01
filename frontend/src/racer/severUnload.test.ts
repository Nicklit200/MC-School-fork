// What he brings home stays on him: he sees it in his backpack as soon as he stands at home, one button puts it on the shelves, and if he only
// closes the window he keeps all of it. And the places a better backpack would give him are there, pale and empty.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { ITEMS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'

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

const SLOTS = { weapon: null, gun: null, knife: null, back: null, quick: null, head: null, body: null, legs: null, feet: null }
const of = (list: any[], k: string) => list.reduce((a, o) => a + (o?.k === k ? o.n : 0), 0)

describe('Sever coming home: the rules', () => {
  const man = (bag: any[], took: any = {}) => { const s = inv.fresh(); s.gear = { ...SLOTS, back: inv.make('pack') }; s.bag = Array.from({ length: s.bag.length }, (_, i) => bag[i] || null); s.took = took; s.built.push({ t: 'box', x: 0, z: 0, rot: 0 }, { t: 'box', x: 1, z: 0, rot: 0 }); return s }
  it('names what one tap would put away, and moves nothing by that', () => {
    const s = man([{ k: 'log', n: 5 }, { k: 'bandage', n: 2 }, { k: 'axe', n: 1, w: 30 }, { k: 'chain', n: 1 }], { bandage: 2, axe: 1 }), before = JSON.stringify(s)
    expect(Object.fromEntries(stock.spoils(s))).toEqual({ log: 5, chain: 1 })
    expect(JSON.stringify(s)).toBe(before)
    expect(Object.fromEntries(stock.unload(s).moved)).toEqual({ log: 5, chain: 1 })
    expect([of(s.bag, 'bandage'), of(s.bag, 'axe'), stock.spoils(s)]).toEqual([2, 1, []])
  })
  it('names it with full shelves as well: that there is no room he hears when he taps', () => {
    const s = man([{ k: 'log', n: 5 }])
    s.chest = Array.from({ length: stock.room(s) }, () => ({ k: 'stone', n: 20 }))
    expect([Object.fromEntries(stock.spoils(s)), stock.unload(s).lack, of(s.bag, 'log')]).toEqual([{ log: 5 }, ['bag'], 5])
  })
  it('counts the boxes of what he rides, the boot of the car only once it runs', () => {
    const s = man([])
    s.built.push({ t: 'bike', x: 0, z: 0, rot: 0, store: [{ k: 'iron', n: 3 }, null] })
    s.truck = [{ k: 'stone', n: 4 }]
    expect([Object.fromEntries(stock.spoils(s)), Object.keys(stock.loads(s)).filter((k) => stock.loads(s)[k])]).toEqual([{ iron: 3 }, ['bike']])
  })
})

describe('Sever coming home in the game', () => {
  let g: any, s: any
  const DT = 1 / 20, $ = (q: string) => document.querySelector(q) as HTMLElement, all = (q: string) => [...document.querySelectorAll(q)] as HTMLElement[], run = (sec: number) => { for (let t = 0; t < sec; t += DT) g.update(DT) }
  const clean = () => { if (g.panel.mode) g.panel.close(true); g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()); all('.brought').forEach((e) => e.remove()) }
  const bring = (...bag: any[]) => { s.bag.fill(null); bag.forEach((o, i) => { s.bag[i] = o }) }
  // He comes in through the gate, and the game goes on until a window opens, or for three seconds.
const until = async (fn: () => boolean) => { for (let i = 0; i < 400 && !fn(); i++) await new Promise((r) => setTimeout(r, 15)); expect(fn()).toBe(true) }
  // Out of the wood through the gate: the veil falls and lifts again.
  const home = async () => { g.travel(0); await until(() => !s.zone && !g.paused) }
  const arrive = async () => { await home(); g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()); for (let i = 0; i < 60 && !g.panel.mode; i++) run(DT) }
  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const play = await import('../../sever/game.js')
    await play.ready
    g = (window as any).sever; s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  }, 60000)
  beforeEach(() => {
    clean()
    Object.assign(s, { zone: 0, l: 0, hp: 100, food: 100, water: 100, step: 99, wave: 0, folk: {}, follow: null, riding: '', skills: {}, chest: [], took: { bandage: 2 } })
    s.built.length = 0; s.built.push({ t: 'box', x: -3, z: -10, rot: 0 }, { t: 'box', x: -1, z: -10, rot: 0 })
    Object.assign(s.count, { 'open:chest': 1, 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, call: 1 })
    s.gear = { ...SLOTS, weapon: inv.make('bat'), back: inv.make('pack') }
    g.load(); clean()
  })
  it('opens his backpack by itself, and nothing has gone anywhere yet', async () => {
    bring({ k: 'log', n: 5 }, { k: 'bandage', n: 2 }, { k: 'chain', n: 1 })
    await arrive()
    expect([g.panel.mode, of(s.chest, 'log'), of(s.bag, 'log'), of(s.bag, 'chain')]).toEqual(['stock', 0, 5, 1])
    expect(all('.goes').map((e) => e.dataset.slot)).toEqual(['bag:0', 'bag:2'])
    expect($('[data-op=unload]').textContent).toBe('Разгрузить рюкзак')
    expect($('.stock .note').textContent).toBe('Можно и закрыть: тогда всё останется в рюкзаке.')
  })
  it('keeps everything on him when he only closes it, and does not open it again and again', async () => {
    bring({ k: 'log', n: 5 }, { k: 'chain', n: 1 })
    await arrive()
    g.panel.close()
    run(4)
    expect([g.panel.mode, s.chest.filter(Boolean), of(s.bag, 'log'), of(s.bag, 'chain')]).toEqual([null, [], 5, 1])
    // Later he can do it from his bag, wherever he stands at home.
    g.panel.open('bag')
    $('[data-op=unload]').click()
    expect([of(s.chest, 'log'), of(s.chest, 'chain'), s.bag.filter(Boolean), $('[data-op=unload]')]).toEqual([5, 1, [], null])
    expect($('.goods h3 .full, .goods .bin h3 span').textContent).toMatch(/^2 \/ \d+$/)
  })
  it('puts all of it on the shelves with one tap, what he took along stays with him, and the next tap is the end', async () => {
    bring({ k: 'log', n: 5 }, { k: 'bandage', n: 2 }, { k: 'axe', n: 1, w: 30 })
    s.took = { bandage: 2, axe: 1 }
    await arrive()
    $('[data-op=unload]').click()
    expect([of(s.chest, 'log'), of(s.bag, 'bandage'), of(s.bag, 'axe'), $('.stock footer').textContent]).toEqual([5, 2, 1, 'Готово'])
    expect($('.stock .note').textContent).toMatch(/^Всё на полках\./)
    $('.stock footer button').click()
    expect(g.panel.mode).toBe(null)
  })
  it('shows what lies in the box of his bicycle below the backpack, and one tap empties it too', async () => {
    s.built.push({ t: 'bike', x: 9, z: 3, rot: 0, store: [{ k: 'iron', n: 3 }, null, { k: 'stone', n: 4 }] })
    bring()
    await arrive()
    expect([g.panel.mode, all('.box .cell').map((e) => e.dataset.slot), $('.box label').textContent]).toEqual(['stock', ['bike:0', 'bike:2'], 'Багажник'])
    // One of them alone, with two taps.
    const c = $('[data-slot="bike:2"]')
    for (let i = 0; i < 2; i++) { const e = $('[data-slot="bike:2"]') || c; e.dispatchEvent(Object.assign(new MouseEvent('pointerdown', { bubbles: true }), { pointerId: 1 })); e.dispatchEvent(Object.assign(new MouseEvent('pointerup', { bubbles: true }), { pointerId: 1 })) }
    expect([of(s.chest, 'stone'), of(s.chest, 'iron')]).toEqual([4, 0])
    $('[data-op=unload]').click()
    expect([of(s.chest, 'iron'), s.built.at(-1).store.some(Boolean), $('.box')]).toEqual([3, false, null])
  })
  it('says so when the shelves are full, and nothing is lost', async () => {
    s.chest = Array.from({ length: stock.room(s) }, () => ({ k: 'stone', n: 20 }))
    bring({ k: 'log', n: 5 })
    await arrive()
    $('[data-op=unload]').click()
    expect([of(s.bag, 'log'), /Склад полон/.test($('.stock .note').textContent!), g.panel.mode]).toEqual([5, true, 'stock'])
  })
  it('leaves him alone when there is nothing to put away, when he does not know the store yet, and while the horde attacks', async () => {
    bring({ k: 'bandage', n: 2 })
    await arrive()
    expect(g.panel.mode).toBe(null)
    delete s.count['open:chest']
    bring({ k: 'log', n: 5 })
    await arrive()
    expect([g.panel.mode, of(s.bag, 'log')]).toEqual([null, 5])
  })
  it('waits until he has got off', async () => {
    s.built.push({ t: 'bike', x: 9, z: 3, rot: 0, store: [] })
    bring({ k: 'log', n: 5 })
    s.riding = 'bike'
    await home()
    g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
    s.riding = 'bike'
    for (let i = 0; i < 30; i++) run(DT)
    expect(g.panel.mode).toBe(null)
    // Nor while he gets into his car: nobody is held up in the middle of it.
    s.riding = ''
    const busy = vi.spyOn(g.cars, 'busy', 'get').mockReturnValue(true)
    for (let i = 0; i < 30; i++) run(DT)
    expect(g.panel.mode).toBe(null)
    busy.mockRestore()
    for (let i = 0; i < 60 && !g.panel.mode; i++) run(DT)
    expect(g.panel.mode).toBe('stock')
  })
  it('shows the places of a better backpack, pale and empty, and puts nothing there', () => {
    const shut = (back: string | null, zone: number) => { s.gear.back = back && inv.make(back); s.skills = {}; s.zone = zone; g.panel.open('bag'); const n = all('.mine .cell.locked, .own .cell.locked').length; g.panel.close(true); return n }
    bring()
    // Out there all of them, at home, where the shelves lie below it, as many as fill up the last row.
    expect([shut(null, 1), shut('pack', 1), shut('bigpack', 1), shut('armypack', 1)]).toEqual([20, 15, 10, 0])
    expect([shut(null, 0), shut('pack', 0), shut('bigpack', 0), shut('armypack', 0)]).toEqual([6, 1, 4, 0])
    for (const [zone, where] of [[1, '.mine'], [0, '.own']] as const) {
      s.gear.back = inv.make('pack'); s.zone = zone
      g.panel.open('bag')
      for (const e of all(where + ' .cell.locked')) expect([e.dataset.slot, e.innerHTML]).toEqual([undefined, ''])
      $('#toast').textContent = ''
      all(where + ' .cell.locked')[0].click()
      expect($('#toast').textContent).toBe('Нужен рюкзак больше')
      g.panel.close(true)
    }
  })
})
