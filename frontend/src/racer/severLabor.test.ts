import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

// His own work takes time: by hand, at a station, over the fire. And whoever lives with him takes orders at his ordinary
// station, from the first man on. First the rules, then the real game without a picture.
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
// What he makes in the window, with time and a second tap to stop, is only for things that have no table. Today everything has one, but
// a station still works like this, and so does whatever comes new.
vi.mock('../../sever/kits.js', () => ({ KITS: {}, isKit: () => false }))
vi.mock('three', async (load) => {
  const real = await load<Record<string, any>>()
  class WebGLRenderer {
    domElement = document.createElement('canvas'); shadowMap = {}; info = { render: {}, memory: {}, programs: [] }
    getPixelRatio() { return 1 }
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} render() {}
  }
  class TextureLoader { constructor(private manager: any) {} load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() } }
  return { ...real, WebGLRenderer, TextureLoader }
})
// The house is drawn with pictures from a file, and nobody loads them here.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))
// @ts-ignore: three comes without types
import { Group } from 'three'
import { intoHouse } from './severHouse'
// @ts-ignore: plain JS game module
import { PARTS, build as rise } from '../../sever/estate.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import * as labor from '../../sever/labor.js'
// @ts-ignore: plain JS game module
import * as works from '../../sever/works.js'
// @ts-ignore: plain JS game module
import * as village from '../../sever/village.js'
// @ts-ignore: plain JS game module
import * as yard from '../../sever/yard.js'
// @ts-ignore: plain JS game module
import { createWorld } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import { isGun } from '../../sever/guns.js'
// @ts-ignore: plain JS game module
import { PLANS } from '../../sever/prints.js'
// @ts-ignore: plain JS game module
import { BUILDS, FOLK, ITEMS, RECIPES, STEPS } from '../../sever/data.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })


type Goods = Record<string, number>
const ALL = Object.keys(FOLK), HALLS = ['smeltery', 'smithy', 'sawmill'], OLD = ['bench', 'saw', 'furnace', 'gunbench', 'garage']
const at = (t: string, more: object = {}) => ({ t, x: 0, z: 0, rot: 0, ...more })
const every = { plans: Object.fromEntries(Object.keys(PLANS).map((k) => [k, 1])), hands: Object.fromEntries(Object.keys(RECIPES).filter((k) => isGun(k)).map((k) => [k, 9])) }
const folk = (...who: string[]) => Object.fromEntries(who.map((k, i) => [k, { x: -15, z: 14 - i * 5, rot: 0, t: -9999 }]))
const lay = (s: any, things: Goods) => { for (const [k, n] of Object.entries(things)) for (let r = n; r > 0;) { const m = Math.min(r, ITEMS[k].max || 1); s.chest.push(inv.make(k, m)); r -= m } stock.arrange(s) }
const game = (things: Goods = {}, more: object = {}) => {
  const s = inv.fresh() as any
  for (const l of [s.chest, s.truck, s.gift, s.bag]) l.fill(null)
  s.count['open:chest'] = 1
  s.time = 5000
  // Room for everything: ten big shelves.
  Object.assign(s, { built: [...OLD.map((t) => at(t, { grade: 2 })), ...Array.from({ length: 10 }, () => at('wardrobe'))], folk: {}, ...every }, more)
  lay(s, things)
  return s
}
const of = (s: any, k: string) => inv.sumOf(s.chest, k) + inv.sumOf(s.bag, k)
const goods = (s: any) => { const m: Goods = {}; const add = (o: Goods) => { for (const [k, n] of Object.entries(o)) m[k] = (m[k] || 0) + n }; add(stock.tally([...s.chest, ...s.bag])); for (const b of [...s.built, s.stove]) add(b.mine?.took || {}); for (const o of Object.values(s.orders) as any[]) { for (const q of [...o.jobs, ...(o.extra ? [o.extra] : [])]) add(q.now?.took || {}); for (const q of o.ready || []) add({ [q.k]: q.n }) } return m }
const again = (s: any) => inv.restore(JSON.stringify(s), null) as any
// What was put on the fire before metal had a game of its own burns alone, see crafts.js.
const before = (s: any, t: string) => { delete labor.mineOf(s, t).own }
const pass = (s: any, sec: number, step = 2) => { const out: any[] = []; for (let t = 0; t < sec; t += step) { s.time += step; out.push(...works.work(s)) } return out }
const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const OWN = Object.keys(RECIPES).filter((k) => RECIPES[k].at && RECIPES[k].at !== 'loom' && !RECIPES[k].order && !isGun(k))
const times = (cost: Goods, n: number) => Object.fromEntries(Object.entries(cost).map(([k, c]) => [k, c * n])) as Goods

describe('Sever own work', () => {
  it('takes about two seconds by hand, longer at a station, and never so long that he has to sit and wait', () => {
    for (const k of Object.keys(RECIPES).filter((q) => !RECIPES[q].at)) expect(labor.handOf(k), k).toSatisfy((v: number) => v >= 1.2 && v <= 3)
    expect(['axe', 'knife', 'spear', 'bandage', 'rope'].map(labor.handOf)).toEqual([3, 3, 3, 1.2, 2])
    for (const k of OWN) expect(labor.ownOf(k), k).toSatisfy((v: number) => v >= 3 && v <= 90)
    expect(['plank', 'oakplank', 'ingot', 'steel', 'spring', 'tube', 'receiver', 'plate', 'disc', 'crowbar', 'machete', 'helmet', 'cutter', 'powder'].map(labor.ownOf)).toEqual([3, 5, 5, 12, 8, 16, 20, 8, 12, 25, 30, 45, 60, 6])
    for (const k of OWN.filter((q) => RECIPES[q].at === 'stove')) expect(labor.ownOf(k), k).toSatisfy((v: number) => v >= 8 && v <= 18)
    // A weapon he puts together himself, on the table: it has no time.
    for (const k of Object.keys(RECIPES).filter((q) => isGun(q))) expect(labor.ownOf(k), k).toBe(0)
    // What he wears is sewn on the table as well, and nobody does it for him.
    for (const k of Object.keys(RECIPES).filter((q) => RECIPES[q].at === 'loom')) expect([labor.ownOf(k), works.masterOf(works.standOf(game(), k)), works.refuses(game(), k)], k).toEqual([0, null, 'Это делают руками'])
    expect(Object.keys(works.WHO).filter(labor.isFire).sort()).toEqual(['furnace', 'smeltery', 'stove'])
  })

  it('costs the full price, taken piece by piece, and gives exactly what it should', () => {
    for (const k of OWN) for (const n of [1, 3]) {
      const s = game(times(RECIPES[k].cost, n + 1), { folk: folk(...ALL) }), t = works.standOf(s, k), had = goods(s)
      expect(labor.start(s, t, k, n), k).toBe(true)
      // One piece of it lies there now, and nothing more.
      for (const [i, c] of Object.entries(RECIPES[k].cost) as [string, number][]) expect(of(s, i), k + i).toBe(had[i] - c)
      expect(labor.toil(s, t, labor.ownOf(k) * n - 0.1).end).toBe('')
      expect(of(s, k), k).toBe((n - 1) * labor.batch(k))
      const { got, end } = labor.toil(s, t, 0.2)
      expect([end, got.length, labor.mineOf(s, t), of(s, k)], k).toEqual(['done', 1, null, n * labor.batch(k)])
      for (const [i, c] of Object.entries(RECIPES[k].cost) as [string, number][]) expect(of(s, i), k + i).toBe(had[i] - c * n)
      // Nothing more comes out of an empty station.
      expect(labor.toil(s, t, 999)).toEqual({ got: [], end: '' })
    }
  })

  it('waits as it is when he leaves it, and goes on from there, also after a new start of the page', () => {
    let s = game({ log: 9 })
    labor.start(s, 'saw', 'plank', 4)
    labor.toil(s, 'saw', 3 + 1.7)
    expect([labor.count(labor.mineOf(s, 'saw')), labor.waits(s, 'saw'), labor.label(s, 'saw')]).toEqual(['1 из 4', true, 'сосновая доска, 1 из 4'])
    // A night without the game, an outing: it lies there.
    s = again(s)
    s.time += 900
    s.zone = 1
    works.work(s)
    expect(labor.fires(s)).toEqual([])
    s.zone = 0
    expect(s.built.find((b: any) => b.t === 'saw').mine).toEqual({ k: 'plank', n: 4, done: 1, t: expect.closeTo(1.7), took: { log: 1 }, own: 1 })
    expect(labor.toil(s, 'saw', 1.4).got).toEqual([{ k: 'plank', n: 1, home: true }])
    // The same again is more of it, something else takes its place, and what lay there comes back.
    labor.start(s, 'saw', 'plank', 2)
    expect(labor.mineOf(s, 'saw').n).toBe(6)
    lay(s, { birchlog: 3 })
    const had = goods(s)
    expect(labor.start(s, 'saw', 'birchplank', 1)).toBe(true)
    expect([goods(s), of(s, 'log'), labor.mineOf(s, 'saw').took]).toEqual([had, 7, { birchlog: 1 }])
    expect([labor.drop(s, 'saw'), labor.drop(s, 'saw'), goods(s), of(s, 'birchlog')]).toEqual([true, false, had, 3])
  })

  it('burns alone only what was put on in an older game, and only while he is at home', () => {
    const s = game({ iron: 20, log: 20, meat: 9 })
    labor.start(s, 'furnace', 'ingot', 3)
    labor.start(s, 'stove', 'broth', 1)
    labor.start(s, 'saw', 'plank', 3)
    // Metal and his dinner wait for his hands like a board.
    expect([labor.fires(s), labor.waits(s, 'furnace'), labor.waits(s, 'stove'), labor.label(s, 'furnace')]).toEqual([[], true, true, 'слиток железа, 0 из 3'])
    before(s, 'furnace'); before(s, 'stove')
    expect([labor.fires(s).sort(), labor.waits(s, 'furnace')]).toEqual([['furnace', 'stove'], false])
    for (const t of labor.fires(s)) labor.toil(s, t, 7)
    s.zone = 2
    expect(labor.fires(s)).toEqual([])
    const back = again(s)
    back.zone = 0
    expect([labor.mineOf(back, 'furnace').t, labor.mineOf(back, 'furnace').done, labor.mineOf(back, 'stove').t, labor.fires(back).sort()]).toEqual([2, 1, 7, ['furnace', 'stove']])
    expect(labor.label(back, 'furnace')).toBe('слиток железа, готово 1 из 3')
  })

  it('stands still when there is no room, and loses nothing', () => {
    const s = game({ iron: 9, log: 9 }, { built: [at('furnace')] })
    while (stock.used(s) < stock.room(s)) s.chest[s.chest.indexOf(null)] = { k: 'stone', n: 20 }
    s.bag.fill({ k: 'stone', n: 20 }, 0, 10)
    labor.start(s, 'furnace', 'ingot', 2)
    before(s, 'furnace')
    const had = goods(s)
    expect(labor.toil(s, 'furnace', 9)).toEqual({ got: [], end: 'full' })
    expect([goods(s), labor.mineOf(s, 'furnace').full, labor.fires(s)]).toEqual([had, s.time, []])
    s.time += 1.5
    expect(labor.fires(s)).toEqual(['furnace'])
    s.chest[s.chest.findIndex((o: any) => o?.k === 'stone')] = null
    expect(labor.toil(s, 'furnace', 0.1).got).toHaveLength(1)
    // What somebody else has taken meanwhile cannot be made: then it is over, with all that is ready.
    s.chest.forEach((o: any, i: number) => { if (o?.k === 'iron') s.chest[i] = null })
    expect([labor.toil(s, 'furnace', 9).end, labor.mineOf(s, 'furnace'), of(s, 'ingot')]).toEqual(['done', null, 2])
    lay(s, { iron: 2 })
    s.chest[s.chest.findIndex((o: any) => o?.k === 'stone')] = null
    labor.start(s, 'furnace', 'ingot', 5)
    expect([labor.toil(s, 'furnace', 20).end, labor.mineOf(s, 'furnace'), of(s, 'ingot')]).toEqual(['short', null, 3])
  })

  it('gives back what lies there when the great smeltery takes the place of the furnace', () => {
    const s = game({ iron: 9, log: 9 }, { built: [at('furnace', { x: -8, z: 12, grade: 1 }), at('saw', { x: -4, z: 12 }), at('barn', { x: 6, z: 14 })], folk: folk(...ALL), town: { at: 1 } }) as any
    intoHouse(s)
    const { cost } = PARTS.smeltery.levels[2]
    for (const [k, n] of Object.entries(cost) as [string, number][]) stock.stow(s, k, n)
    labor.start(s, 'furnace', 'ingot', 2)
    labor.start(s, 'saw', 'plank', 2)
    works.order(s, 'ingot', 4)
    works.work(s)
    s.time += 1
    works.work(s)
    const had = goods(s), saw = labor.mineOf(s, 'saw')
    expect(rise(s, 'smeltery')).toBeTruthy()
    // The orders of the furnace go on in the smeltery, and so does what lies at the saw.
    for (const [k, n] of Object.entries(cost) as [string, number][]) had[k] -= n
    for (const k of Object.keys(had)) if (!had[k]) delete had[k]
    const now = goods(s)
    for (const k of Object.keys(now)) if (!now[k]) delete now[k]
    expect([now, s.built.find((b: any) => b.t === 'smeltery').mine, works.jobsOf(s, 'smelter').length, labor.mineOf(s, 'saw')]).toEqual([had, undefined, 1, saw])
    pass(s, 60)
    expect(of(s, 'ingot')).toBeGreaterThanOrEqual(4)
  })

  it('loses nothing and makes nothing twice, whatever happens: a year of chance', () => {
    const r = dice(31), pick = <T,>(l: T[]) => l[Math.floor(r() * l.length)]
    for (let n = 0; n < 40; n++) {
      const big = n % 2, start: Goods = {}
      for (const k of ['log', 'birchlog', 'oaklog', 'iron', 'coal', 'copper', 'ingot', 'steel', 'stone', 'bolts', 'sulfur', 'meat', 'berry', 'corn', 'tape', 'oakplank', 'lead', 'plastic', 'hide', 'cloth', 'birchplank', 'copperbar']) start[k] = 10 + Math.floor(r() * 50)
      let s = game(start, { folk: folk(...ALL), ...(big ? { town: { at: 1 }, built: [...HALLS.map((t) => at(t)), at('garage', { grade: 1 }), ...Array.from({ length: 9 }, () => at('wardrobe'))] } : {}) })
      const want = goods(s), book = (k: string, lots: number, cost: Goods) => { want[k] = (want[k] || 0) + lots * labor.batch(k); for (const [i, c] of Object.entries(cost)) want[i] = (want[i] || 0) - c }
      // What the masters take is written down when they take it: the price of a piece in a row of them is rounded once for all.
      const seen = new Map<string, Goods>()
      for (let i = 0; i < 160; i++) {
        const k = pick(OWN), t = works.standOf(s, k), act = Math.floor(r() * 11)
        if (act === 0) labor.start(s, t, k, 1 + Math.floor(r() * 5))
        else if (act === 1) labor.drop(s, pick(OLD))
        else if (act === 2) works.order(s, pick(Object.keys(RECIPES)), 1 + Math.floor(r() * 6))
        else if (act === 3) works.cancel(s, pick(ALL), Math.floor(r() * 3))
        else if (act === 4) works.hoard(s, k, Math.floor(r() * 12))
        else if (act === 5) s.zone = s.zone ? 0 : 1
        else if (act === 6) s = again(s)
        else {
          const sec = r() * 40
          if (!s.zone) for (const [t2] of labor.all(s)) for (const v of labor.toil(s, t2, sec).got) book(v.k, 1, RECIPES[v.k].cost)
          s.time += sec
          const before = goods(s), got = works.work(s), now = goods(s)
          // Everything the masters have finished costs what an order costs, never more.
          for (const v of got) book(v.k, 1, {})
          // An ingot that is made and goes into a crowbar in the same breath has been there as well.
          for (const q of new Set([...Object.keys(before), ...Object.keys(now), ...got.map((v: any) => v.k)])) { const made = got.filter((v: any) => v.k === q).reduce((a: number, v: any) => a + v.n, 0), used = (before[q] || 0) + made - (now[q] || 0); if (used) want[q] = (want[q] || 0) - used; if (used < 0) seen.set(q, { [q]: used }) }
        }
        const now = goods(s)
        for (const q of new Set([...Object.keys(want), ...Object.keys(now)])) expect(now[q] || 0, n + ' step ' + i + ' act ' + act + ' ' + q).toBe(want[q] || 0)
        for (const l of [s.chest, s.bag]) for (const o of l) if (o) expect(o.n > 0 && o.n <= (ITEMS[o.k].max || 1), o.k + o.n).toBe(true)
      }
      // The only things that may appear out of a master's hands are the ones left over of a batch.
      for (const q of seen.keys()) expect(labor.batch(q), q).toBeGreaterThan(1)
    }
  }, 60000)
})

describe('Sever how well he does it', () => {
  const N = Array.from({ length: 99 }, (_, i) => i + 1)
  it('gives one more for every nine without a mistake, from five on, and with a small one just what was ordered', () => {
    expect([1, 4, 5, 10, 12, 13, 14, 22, 23, 35, 99].map((n) => labor.yieldOf(n, 1) - n)).toEqual([0, 0, 1, 1, 1, 1, 2, 2, 3, 4, 11])
    for (const n of N) expect(labor.yieldOf(n, 0), '' + n).toBe(n)
  })
  it('takes as much of it as went wrong, every sixth at the worst, one of a few, and never the only one', () => {
    expect([1 / 3, 2 / 3, 1].map((u) => labor.yieldOf(35, -u))).toEqual([33, 31, 29])
    expect([1 / 3, 2 / 3, 1].map((u) => labor.yieldOf(10, -u))).toEqual([9, 9, 8])
    expect([1, 2, 3, 4, 5, 6, 99].map((n) => labor.yieldOf(n, -1))).toEqual([1, 1, 2, 3, 4, 5, 82])
    // Every mistake beyond the small one is felt, and another one never helps him.
    for (const n of N) { let last = labor.yieldOf(n, 1); for (let bad = 0; bad <= 24; bad++) { const got = labor.yieldOf(n, -bad / 24); expect(Number.isInteger(got) && got >= 1 && got <= last, n + ' ' + bad).toBe(true); if (bad && n > 1) expect(got, n + ' ' + bad).toBeLessThan(n); expect(n - got).toBeLessThanOrEqual(n / 6 + 0.5 + +(n < 5)); last = got } }
    // And whoever orders more never gets less.
    for (const n of N.slice(1)) for (const u of [1, 0, -0.2, -0.5, -1]) expect(labor.yieldOf(n, u), n + ' ' + u).toBeGreaterThanOrEqual(labor.yieldOf(n - 1, u))
  })
  it('forgives one of four or more of those he makes himself', () => {
    expect([[0, 6], [1, 6], [2, 6], [6, 6], [1, 4], [1, 3], [0, 1], [1, 1]].map(([bad, all]) => +labor.skillOf(bad, all).toFixed(2))).toEqual([1, 0, -0.33, -1, 0, -0.33, 1, -1])
  })
  it('says what has become of his order in one short line', () => {
    const line = (k: string, n: number, skill: number) => labor.verdict(k, n, labor.yieldOf(n, skill), skill)
    expect([line('plank', 10, 1), line('plank', 10, 0), line('plank', 10, -1), line('plank', 35, 1)]).toEqual(['Чисто! 11 досок вместо 10', 'Ровно 10 досок', 'Испорчено 2: вышло 8 досок', 'Чисто! 39 досок вместо 35'])
    expect([line('ingot', 20, 1), line('ingot', 21, 0), line('steel', 2, -1), line('titanbar', 3, -1), line('oakplank', 1, 1), line('oakplank', 1, -1)]).toEqual(['Чисто! 22 слитка вместо 20', 'Ровно 21 слиток', 'Испорчено 1: вышел 1 слиток', 'Испорчено 1: вышло 2 слитка', 'Чисто! 1 доска', 'Готово: 1 доска'])
    // Of some there are two in one go.
    expect([line('disc', 10, 1), line('disc', 10, -1), line('spring', 24, -1), line('tube', 5, 1), line('receiver', 2, 1), line('plate', 7, 0)]).toEqual(['Чисто! 22 диска вместо 20', 'Испорчено 4: вышло 16 дисков', 'Испорчено 4: вышло 20 пружин', 'Чисто! 6 стволов вместо 5', 'Чисто! 2 затвора', 'Ровно 7 листов'])
    for (const k of Object.keys(RECIPES).filter((q) => ['furnace', 'saw'].some((t) => labor.played(t, q)))) for (const n of N) for (const u of [1, 0, -0.4, -1]) { const text = line(k, n, u); expect(text.length, text).toBeLessThanOrEqual(48); expect(text).not.toMatch(/[–—]|undefined|NaN/) }
  })
  it('takes what is spoilt off the order, with its material, and lays nothing down for it', () => {
    let s = game({ log: 6 })
    labor.start(s, 'saw', 'plank', 5)
    expect([labor.piece(s, 'saw').got.length, labor.waste(s, 'saw'), labor.mineOf(s, 'saw').done, of(s, 'plank'), goods(s).log]).toEqual([1, { got: [], end: '' }, 2, 1, 4])
    // He goes, and comes back another day: what is spoilt stays spoilt, what is not done yet waits.
    s = again(s)
    expect([labor.reach(s, 'saw'), labor.label(s, 'saw')]).toEqual([3, 'сосновая доска, 2 из 5'])
    expect([labor.waste(s, 'saw').end, labor.piece(s, 'saw').end, labor.waste(s, 'saw').end, labor.mineOf(s, 'saw'), of(s, 'plank'), goods(s).log]).toEqual(['', '', 'done', null, 2, 1])
  })
})

describe('Sever orders at the ordinary stations', () => {
  it('are taken from the first man on, for the full price, and twice as long as in a big building', () => {
    const s = game({ log: 40 }, { folk: folk('carpenter'), built: [at('saw'), at('wardrobe'), at('wardrobe')] })
    expect([works.refuses(s, 'plank'), works.refuses(s, 'ingot'), works.refuses(s, 'oakplank')]).toEqual(['', 'Сначала плавильная печь', ''])
    expect(works.plan(s, 'plank', 20)).toEqual({ sec: 20 * 2 * works.secOf('plank'), lack: {} })
    expect(works.order(s, 'plank', 20)).toBe(true)
    // He works wherever the hero is.
    s.zone = 1
    pass(s, 100)
    expect([of(s, 'plank'), of(s, 'log'), works.jobsOf(s, 'carpenter')]).toEqual([20, 20, []])
    s.zone = 0
    expect(works.harvest(s)).toEqual([['carpenter', [['plank', 20]], [], false]])
    // Great things take long, that is why others make them: minutes at a bench, half of it in the smithy.
    const min = (k: string, t: string) => works.secOf(k, t) / 60
    expect(['pistol', 'shotgun', 'rifle', 'crossbow', 'smg', 'minigun'].map((k) => min(k, 'gunbench'))).toEqual([2, 3, 3, 3, 4, 8])
    expect(min('cutter', 'bench')).toBe(1.5)
    for (const k of Object.keys(RECIPES).filter((q) => works.placeOf(q) && !RECIPES[q].order)) expect(works.secOf(k, RECIPES[k].at), k).toBe(2 * works.secOf(k, works.placeOf(k)))
    for (const [k, t] of [['steel', 'furnace'], ['machete', 'furnace'], ['cutter', 'bench']]) { expect(works.price(k, 10, t)).toEqual(times(RECIPES[k].cost, 10)); expect(works.price(k, 10, works.placeOf(k))).toEqual(works.price(k, 10)) }
  })

  it('have a master for every station, one man with two benches is one man', () => {
    const s = game({ steel: 40, ingot: 40, sulfur: 20, coal: 20, tape: 9, bolts: 9, tube: 4, receiver: 4, spring: 4, birchplank: 9, copperbar: 20, powder: 20, meat: 9, log: 9, corn: 20 }, { folk: folk(...ALL) })
    // Titanium he melts himself once before anybody does it for him.
    expect(works.refuses(s, 'titanbar')).toBe('Сначала выплавьте сами: 0 из 1')
    s.count['craft:titanbar'] = 1
    for (const k of Object.keys(RECIPES).filter((q) => RECIPES[q].at && RECIPES[q].at !== 'loom' && !RECIPES[q].order)) expect(works.refuses(s, k), k).toBe('')
    // The gunsmith has his hands full with three things. What is of iron is the smelter's, he has room for it.
    inv.put(s.chest, s.chest.length, 'hide', 9)
    expect([works.order(s, 'pedals'), works.order(s, 'pistol'), works.order(s, 'powder', 2), works.order(s, 'carrier'), works.masterOf(works.standOf(s, 'helmet'))]).toEqual([true, true, true, false, 'smelter'])
    expect(works.jobsOf(s, 'gunbench')).toBe(works.jobsOf(s, 'bench'))
    works.work(s)
    // He is at one of them at a time.
    s.time += 1
    works.work(s)
    expect([works.busyAt(s, 'gunsmith'), works.active(s, 'bench'), works.active(s, 'gunbench')]).toEqual(['bench', true, false])
    pass(s, 2 * works.secOf('pedals') + 4)
    expect([works.busyAt(s, 'gunsmith'), of(s, 'pedals')]).toEqual(['gunbench', 1])
    works.order(s, 'broth', 2)
    works.order(s, 'fuel', 1)
    pass(s, 60)
    expect([of(s, 'broth'), of(s, 'fuel')]).toEqual([2, 1])
    // Whoever has nothing to do has nothing in his hands.
    expect([works.busyAt(s, 'farmer'), works.busyAt(s, 'carpenter')]).toEqual([null, null])
  })

  it('for a weapon only when he has its blueprint and has put it together himself often enough', () => {
    const s = game({}, { folk: folk('gunsmith'), plans: {}, hands: {} })
    expect([works.refuses(s, 'rifle'), works.refuses(s, 'pistol')]).toEqual(['Нужен чертёж', 'Сначала соберите сами: 0 из 2'])
    s.plans.rifle = 1
    s.hands.rifle = 1
    expect(works.refuses(s, 'rifle')).toBe('Сначала соберите сами: 1 из 2')
    s.hands.rifle = 2
    expect(works.refuses(s, 'rifle')).toBe('')
    // Without the blueprint his own hands cannot do it either.
    lay(s, RECIPES.shotgun.cost)
    expect([stock.most(s, 'shotgun'), stock.produce(s, 'shotgun'), works.unknown(s, 'shotgun')]).toEqual([0, null, expect.stringMatching(/^Чертёж: /)])
    s.plans.shotgun = 1
    expect([stock.most(s, 'shotgun'), works.unknown(s, 'shotgun')]).toEqual([1, ''])
  })

  it('take from his backpack as well while he is at home, never while he is out', () => {
    const s = game({}, { folk: folk('smelter') })
    s.bag[0] = { k: 'iron', n: 4 }
    s.bag[1] = { k: 'log', n: 2 }
    works.order(s, 'ingot', 2)
    s.zone = 1
    pass(s, 60)
    expect([of(s, 'ingot'), works.stateOf(s, 'smelter').stuck]).toEqual([0, { iron: 2, log: 1 }])
    s.zone = 0
    pass(s, 60)
    expect([of(s, 'ingot'), of(s, 'iron'), of(s, 'log')]).toEqual([2, 0, 0])
  })

  it('keep so many of a thing ready as he has said, after everything that is ordered, and only from the shelves', () => {
    const s = game({ log: 30, birchlog: 9, plank: 15 }, { folk: folk('carpenter') })
    expect([works.piles('plank'), works.piles('broth'), works.piles('steel'), works.piles('pistol'), works.piles('vest'), works.piles('bandage'), works.hoard(s, 'machete', 5)]).toEqual([true, true, true, false, false, false, false])
    works.hoard(s, 'plank', 20)
    works.order(s, 'birchplank', 3)
    pass(s, 16)
    expect([of(s, 'birchplank'), of(s, 'plank')]).toEqual([3, 15])
    pass(s, 200)
    expect([of(s, 'plank'), of(s, 'log'), works.dutyOf(s, 'carpenter').extra]).toEqual([20, 25, undefined])
    // He takes some of them away, and they are made again. What he carries himself nobody touches for that.
    inv.take(s, 'plank', 4)
    for (const [i, o] of s.chest.entries()) if (o?.k === 'log') s.chest[i] = null
    s.bag[0] = { k: 'log', n: 9 }
    pass(s, 60)
    expect(of(s, 'plank')).toBe(16)
    lay(s, { log: 2 })
    pass(s, 60)
    expect([of(s, 'plank'), inv.sumOf(s.bag, 'log'), works.alarm(s)]).toEqual([18, 9, ''])
    expect(works.kept(again(s), 'plank')).toBe(20)
    works.hoard(s, 'plank', 0)
    lay(s, { log: 9 })
    pass(s, 60)
    expect(of(s, 'plank')).toBe(18)
  })

  it('are known to whoever looks for the way to something: nobody has to fetch what is being made', () => {
    const s = game({ log: 30, iron: 9 }, { folk: folk('carpenter') })
    works.order(s, 'plank', 12)
    works.work(s)
    labor.start(s, 'furnace', 'ingot', 2)
    // What he makes himself waits for him: the mark leads there and not to the ore that lies in his crucible.
    expect(works.due(s)).toEqual({ plank: { n: 12, sec: 60, who: 'carpenter', t: 'saw' }, ingot: { n: 2, sec: 0, who: '', t: 'furnace', own: true } })
    before(s, 'furnace')
    expect(works.due(s)).toEqual({ plank: { n: 12, sec: 60, who: 'carpenter', t: 'saw' }, ingot: { n: 2, sec: 0, who: '', t: 'furnace' } })
    // An order that cannot go on is no help.
    works.order(s, 'oakplank', 2)
    expect(works.due(s).oakplank).toBeUndefined()
  })
})

describe('Sever work in the game', () => {
  let g: any, s: any
  const DT = 1 / 20, HOMES: Record<string, [number, number]> = { carpenter: [-12, 8], smelter: [-13, 2], gunsmith: [-15, 14], mechanic: [-9, -14], farmer: [-15, -8] }
  const YARD = [{ t: 'bench', x: -3, z: 5 }, { t: 'saw', x: -6, z: 5 }, { t: 'furnace', x: -8.5, z: 1.5 }, { t: 'gunbench', x: -3, z: 8.5 }, { t: 'wardrobe', x: -4, z: -4 }, { t: 'wardrobe', x: -6, z: -4 }]
  const $ = (q: string) => document.querySelector(q) as HTMLElement, text = (q: string) => String($(q)?.textContent ?? '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim()
  const empty = () => g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
  const quiet = () => { $('#banner').className = ''; $('#toast').className = ''; document.querySelectorAll('.brought').forEach((e) => e.remove()) }
  const run = (sec: number, each?: () => unknown) => { for (let t = 0; t < sec; t += DT) { empty(); Object.assign(s, { food: 90, water: 90, hp: 100 }); if (g.panel.mode) g.panel.tick(DT); else { g.update(DT); g.animate(DT) } if (each?.()) return t } return sec }
  const op = (name: string) => { const b = $('[data-op="' + name + '"]') as HTMLButtonElement; expect(b, name).toBeTruthy(); expect(b.disabled, name).toBe(false); b.click() }
  const near = (t: string) => g.world.objects.find((o: any) => o.t === t), stand = (t: string, dz = 1.2) => { const o = near(t); Object.assign(s, { x: o.x, z: o.z + dz }); g.update(0.01); return o }
  const home = (who: string[], things: Goods = {}, more: object = {}) => {
    if (g.panel.mode) g.panel.close(true)
    g.founding.stop()
    g.stick(0, 0)
    delete s.town
    delete s.village
    Object.assign(s, { zone: 0, wave: 0, folk: Object.fromEntries(who.map((k) => [k, { x: HOMES[k][0], z: HOMES[k][1], t: -9999, rot: 0 }])), built: YARD.map((b) => ({ rot: 0, ...b })), follow: null, chest: [], buff: null, orders: {}, keep: {}, stove: { t: 'stove' }, ...every, ...more })
    s.bag.fill(null)
    lay(s, { can: 60, ...things })
    g.load()
    Object.assign(s, { x: 4.6, z: 9 })
    g.unstick(s)
    g.changed(true)
    quiet()
    run(0.2)
    village.live(s)
    if (s.village) s.village.t = s.time
  }
  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    await (await import('../../sever/game.js')).ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
    if (g.panel.mode) g.panel.close(true)
  }, 60000)
  beforeEach(() => {
    s.roads = Object.fromEntries(Object.keys(g.ROADS).map((id) => [id, { v: 1, been: true, dead: g.ROADS[id].groups.flatMap((v: any) => Array.from({ length: v.n }, (_, i) => v.id + (i + 1))) }]))
    Object.assign(s, { step: 99, skills: {}, track: 'main', trips: 9 })
    Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, kill: 1, house: 1, 'once:roll': 1, 'once:gate': 1, 'open:chest': 1, 'open:truck': 1, 'call:lodge': 1, 'call:adit': 1, call: 1, called: 1e9, 'once:mine': 1, 'once:food': 1, 'zone:1': 1, 'once:order': 1 })
  })

  it('lets him work before our eyes: the window closes, he stops when he walks, and one tap on the hand goes on', () => {
    home([], { sulfur: 9, coal: 9 })
    const desk = stand('gunbench')
    g.use(desk)
    op('recipe:powder')
    op('times:2')
    op('times:3')
    expect(text('[data-op="make"]')).toMatch(/, 918 с$/)
    op('make')
    expect([g.panel.mode, g.job.o, g.job.word]).toEqual([null, desk, 'Смешиваю: порох'])
    run(6.4)
    expect([of(s, 'powder'), of(s, 'coal'), text('.toil.own b')]).toEqual([3, 7, '3 из 9'])
    // He walks away: it lies there as it is.
    g.stick(1, 0)
    run(0.5)
    g.stick(0, 0)
    run(1)
    expect([g.job, of(s, 'powder'), text('.toil.idle b')]).toEqual([null, 3, 'Начато: 3 из 9'])
    run(20)
    expect(of(s, 'powder')).toBe(3)
    stand('gunbench')
    run(0.3)
    expect(text('#tip')).toBe('Продолжить: порох, 3 из 9')
    g.use()
    expect([g.panel.mode, g.job.o]).toEqual([null, desk])
    // While he works the hand opens the window, and there it can be taken back.
    run(1)
    g.use()
    op('recipe:powder')
    expect([g.panel.mode, text('.queue.own p'), text('[data-op="order:go"]')]).toMatchObject(['craft', 'НачатоПорох', expect.stringMatching(/^Продолжить3 из 9/)])
    op('order:go')
    run(12)
    expect([of(s, 'powder'), of(s, 'coal'), g.job, $('.toil')]).toEqual([9, 6, null, null])
    expect(s.count['craft:powder']).toBeGreaterThanOrEqual(9)
  }, 60000)

  it('lets the fire of an older game burn while he does something else, and only at home', async () => {
    home([], { iron: 20, log: 20 })
    g.use(stand('furnace'))
    // The window comes with as many bars as his bicycle still needs. Today he wants only two.
    expect(text('.dial b')).toBe('5')
    for (const n of [4, 3, 2]) op('times:' + n)
    g.panel.close()
    labor.start(s, 'furnace', 'ingot', 2)
    before(s, 'furnace')
    g.panel.open('craft', { tab: 'furnace', recipe: 'ingot' })
    // He sees it burn, closes the window, and does something else meanwhile.
    run(2)
    expect(text('.queue.own .job')).toMatch(/^0 \/ 2[89] с/)
    g.panel.close()
    run(3.5)
    expect([of(s, 'ingot'), $('.toil.fire') !== null]).toEqual([1, true])
    expect(near('furnace').hot).toBeGreaterThan(0)
    const t = labor.mineOf(s, 'furnace').t
    s.zone = 1
    run(8)
    expect([labor.mineOf(s, 'furnace').t, of(s, 'ingot')]).toEqual([t, 1])
    s.zone = 0
    run(5)
    expect([of(s, 'ingot'), labor.mineOf(s, 'furnace')]).toEqual([2, null])
  }, 60000)

  it('makes a thing by hand in the open window, stops with the second tap, and takes nothing for what is not ready', () => {
    home([], { cloth: 9, berry: 9 })
    // Every tap is an unhurried one here.
    let now = performance.now()
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => (now += 400))
    g.panel.open('craft', { tab: 'items', recipe: 'bandage', times: 4 })
    op('make')
    run(0.6)
    expect([text('[data-op="make"]'), of(s, 'cloth')]).toEqual(['Делаю: 1 из 4стоп', 9])
    run(0.8)
    expect([of(s, 'bandage'), of(s, 'cloth'), text('[data-op="make"]')]).toEqual([1, 8, 'Делаю: 2 из 4стоп'])
    run(0.4)
    op('make')
    run(5)
    expect([of(s, 'bandage'), of(s, 'cloth'), text('[data-op="make"]')]).toEqual([1, 8, 'Сделать, 3своими руками'])
    // Whoever closes the window finishes the one he is at, and is told so. Not when somebody is after him.
    op('make')
    run(0.5)
    g.panel.close()
    expect([of(s, 'bandage'), of(s, 'cloth'), text('#toast')]).toEqual([2, 7, 'Готово: бинт'])
    run(3)
    expect([of(s, 'bandage'), of(s, 'cloth')]).toEqual([2, 7])
    g.panel.open('craft', { tab: 'items', recipe: 'bandage' })
    op('make')
    run(0.5)
    g.panel.close(true)
    expect([of(s, 'bandage'), of(s, 'cloth')]).toEqual([2, 7])
    clock.mockRestore()
  }, 60000)

  it('has everybody at his station as long as he has an order, also when the hero works at the same one', () => {
    const who = ['carpenter', 'smelter', 'gunsmith', 'farmer']
    home(who, { log: 60, iron: 60, coal: 60, sulfur: 60, meat: 60 })
    for (const [k, n] of [['plank', 60], ['ingot', 60], ['powder', 60], ['broth', 60]] as const) expect(works.order(s, k, n), k).toBe(true)
    works.work(s)
    // Half a minute to come from wherever they were.
    run(30)
    stand('saw')
    g.panel.open('craft', { tab: 'saw', recipe: 'plank', times: 9 })
    op('make')
    const there: Goods = {}, busy: Goods = {}
    run(60, () => { for (const p of g.life.list) { busy[p.k] = (busy[p.k] || 0) + 1; if (p.at?.id === 'work' && !p.way && p.at.duty) there[p.k] = (there[p.k] || 0) + 1 } })
    // The one at whose station the hero works steps aside for him now and then.
    for (const k of who) expect((there[k] || 0) / busy[k], k).toBeGreaterThan(k === 'carpenter' ? 0.7 : 0.8)
    for (const p of g.life.list) expect(Number.isFinite(p.dir), p.k).toBe(true)
    // The farmer cooks, the smith is at the bench where powder is mixed.
    expect(g.life.list.map((p: any) => p.at?.duty).sort()).toEqual(['furnace', 'gunbench', 'saw', 'stove'])
  }, 90000)

  it('leads nobody to a tree for what is being made already, and to the next task while the fire burns', () => {
    // The second level of the storehouse needs beams, and those can only be ordered.
    const big = [{ t: 'barn', x: -6, z: 16 }, { t: 'smeltery', x: 1, z: 5 }, { t: 'smithy', x: 8, z: 10 }, { t: 'sawmill', x: -13, z: -12 }].map((b) => ({ rot: 0, ...b }))
    home(ALL, { plank: 60, steel: 12, bolts: 30, oakplank: 30, ingot: 12 }, { town: { at: 1 }, built: big, track: 'works' })
    s.town = { at: 1 }
    // What stands there are parts of his house.
    Object.assign(s.estate, { store: 3, smeltery: 3, workshop: 5, carpentry: 3 })
    expect(works.errand(s).id).toBe('barn2')
    expect([g.goal().k, g.goal().n, g.goal().at?.t, g.goal().tip]).toEqual(['beam', 6, 'sawmill', undefined])
    works.order(s, 'beam', 6)
    works.work(s)
    expect(g.goal()).toEqual({ tip: expect.stringMatching(/^Егор делает: усиленная балка, ещё .*мин$/) })
    // Half of them are ordered: he orders the rest, and nothing else is missing.
    works.cancel(s, 'carpenter', 0)
    works.order(s, 'beam', 3)
    works.work(s)
    expect([g.goal().k, g.goal().n, g.goal().at?.t]).toEqual(['beam', 6, 'sawmill'])
    // The story asks for bars and boards. While the bars are over the fire the mark goes to the saw.
    home([], { iron: 9, log: 20 }, { built: YARD.map((b) => ({ rot: 0, ...b })), track: 'main' })
    for (const k of ['craft:ingot', 'craft:plank']) delete s.count[k]
    Object.assign(s, { step: STEPS.findIndex((v: any) => v.tasks.some((t: any) => t.key === 'craft:ingot')), base: {} })
    expect([g.goal().at?.t, g.goal().k, g.goal().n, g.goal().tip, g.goal().zone]).toEqual(['furnace', 'ingot', 3, undefined, undefined])
    labor.start(s, 'furnace', 'ingot', 3)
    // What he has begun with his hands he goes on with, and nobody sends him for ore that lies in his crucible already.
    expect([g.goal().at.t, g.goal().k]).toEqual(['furnace', 'ingot'])
    // The same when he only needs it for something else: a machete takes bars, and they are half made already.
    { const at = s.step; s.step = STEPS.findIndex((v: any) => v.tasks.some((t: any) => t.key === 'craft:machete')); s.chest = s.chest.filter((o: any) => o?.k !== 'iron' && o?.k !== 'ingot'); lay(s, Object.fromEntries(Object.entries(RECIPES.machete.cost as Goods).filter(([k]) => k !== 'ingot'))); lay(s, { iron: 4 }); expect([g.goal().at?.t, g.goal().zone]).toEqual(['furnace', undefined]); s.zone = 2; expect(g.goal()).toEqual({ zone: 0 }); s.zone = 0; s.step = at }
    before(s, 'furnace')
    expect([g.goal().at.t, g.goal().k, g.goal().n]).toEqual(['saw', 'plank', 6])
    s.count['craft:plank'] = 6
    expect(g.goal()).toEqual({ tip: 'В печи: слиток железа, ещё 15\u00a0с' })
    // It burns only while he is at home: out there the mark leads back.
    s.zone = 1
    expect(g.goal().zone).toBe(0)
    s.zone = 0
    s.step = 99
  }, 60000)

  it('shows orders beside his own work, tells who needs what in pictures, and leads to where it is made', () => {
    home(['smelter', 'gunsmith'], { ingot: 9, tape: 9, log: 9, birchplank: 9, copperbar: 20, powder: 20, tube: 2, receiver: 2, steel: 3, coal: 3 })
    g.panel.open('craft', { tab: 'gunbench', recipe: 'pistol' })
    expect([text('.queue p'), text('[data-op="order:put"]'), text('.plan .wait span'), text('.plan .wait button')]).toEqual(['СемёнСобирается за железом', expect.stringMatching(/^Заказать/), 'Не хватает: 1', 'К печи'])
    op('order:put')
    expect(works.jobsOf(s, 'gunsmith')).toHaveLength(1)
    works.work(s)
    g.panel.refresh()
    expect([text('.queue p'), text('.queue.short p b'), text('.job.lack small')]).toEqual(['СемёнНет: 1', 'Семён', 'ждёт'])
    op('order:to:spring:1')
    expect([g.panel.mode, text('.recipes h2'), text('.plan h2'), text('.dial b')]).toEqual(['craft', 'Плавильная печь', 'Пружина', '1'])
    op('order:put')
    g.panel.close()
    run(2 * works.secOf('spring') + 5)
    expect(works.stateOf(s, 'gunsmith').at?.k).toBe('pistol')
    // The switch for a stock of it.
    g.panel.open('craft', { tab: 'furnace', recipe: 'ingot' })
    // In the big smeltery so many of them always lie ready, and his word counts more: none at all, and as many as he says.
    expect([text('.keep'), text('.card.on .keeps')]).toEqual(['20держит', '20'])
    op('order:keep')
    expect([s.keep, $('.card.on .keeps')]).toEqual([{ ingot: 0 }, null])
    op('order:keep')
    expect([s.keep, text('.keep'), text('.card.on .keeps')]).toEqual([{ ingot: 20 }, '20держит', '20'])
    // A weapon nobody can build yet.
    s.plans = {}
    g.panel.open('craft', { tab: 'gunbench', recipe: 'rifle' })
    expect([$('.card.on').className, text('.plan .wait'), $('.plan footer')]).toEqual([expect.stringContaining('dark'), expect.stringMatching(/^Нужен чертёж\. Искать: /), null])
    expect($('#overlay').textContent).not.toMatch(/[–—]|undefined|NaN/)
    for (const t of Object.keys(works.WHO).filter((v) => v === 'stove' || s.built.some((b: any) => b.t === v))) {
      g.panel.open('craft', { tab: t })
      for (const c of [...document.querySelectorAll('.recipes .card')].map((e) => (e as HTMLElement).dataset.op!)) { op(c); expect($('#overlay').textContent, c).not.toMatch(/[–—]|undefined|NaN/); expect(text('.plan h1') + text('.plan h2'), c).not.toBe('') }
    }
    g.panel.close()
  }, 60000)
})
