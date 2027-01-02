import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as wear from '../../sever/wear.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import * as pack from '../../sever/pack.js'
// @ts-ignore: plain JS game module
import * as guns from '../../sever/guns.js'
// @ts-ignore: plain JS game module
import * as works from '../../sever/works.js'
// @ts-ignore: plain JS game module
import * as labor from '../../sever/labor.js'
// @ts-ignore: plain JS game module
import { bag as leftBehind } from '../../sever/knock.js'
// @ts-ignore: plain JS game module
import { lootFor } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import { FIXES, FOES, ITEMS, RECIPES, SEWN, WEARS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { POOLS, roll } from '../../sever/loot.js'
// @ts-ignore: plain JS game module
import { soundNames } from '../../sever/sound.js'

// Clothes and armour wear out: what a blow takes, what becomes of it in the end, how it is mended, where all of it can be seen, and
// what older games make of it. The last part plays the real game without a picture: only the renderer is made of paper.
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

const CLOTHES = Object.keys(ITEMS).filter((k) => ITEMS[k].def), SLOTS = ['head', 'body', 'legs', 'feet']
// A die that lands in the middle of what belongs to this place of his body.
const at: Record<string, number> = { body: 0.2, legs: 0.5, head: 0.75, feet: 0.95 }
const game = (more: object = {}) => Object.assign(inv.fresh(), more) as any, again = (s: any) => inv.restore(JSON.stringify(s), null) as any
const box = (...list: any[]) => [...list, ...Array(15 - list.length).fill(null)], of = (list: any[], k: string) => inv.sumOf(list, k)

describe('Sever clothes wear out', () => {
  it('each of them has so many blows in it, the better ones several times as many', () => {
    expect(CLOTHES.sort()).toEqual(['armor', 'assault', 'berets', 'boots', 'cap', 'chaps', 'cloak', 'flightjacket', 'goggles', 'greaves', 'helmet', 'highboots', 'hood', 'ironboots', 'jacket', 'jeans', 'leather', 'mask', 'nvhelmet', 'pads', 'platecarrier', 'platevest', 'softpants', 'suit', 'tacpants', 'titanarmor', 'vest', 'visor', 'wraps'])
    for (const k of CLOTHES) {
      expect(ITEMS[k].wear, k).toBeGreaterThan(9)
      expect(inv.make(k), k).toEqual({ k, n: 1, w: ITEMS[k].wear })
      // Whatever holds off more than the simple one in its place also lasts much longer.
      const plain = ['cap', 'jacket', 'jeans', 'boots'].find((q) => ITEMS[q].slot === ITEMS[k].slot)!
      if (k !== plain) expect(ITEMS[k].wear, k).toBeGreaterThanOrEqual(2 * ITEMS[plain].wear)
    }
    expect(ITEMS.titanarmor.wear / ITEMS.jacket.wear).toBeGreaterThan(4)
    // A backpack does not wear.
    for (const k of ['pack', 'bigpack', 'armypack']) expect(ITEMS[k].wear, k).toBeUndefined()
  })

  it('a blow hits one place of his body: the body most of all, then the legs, the head and the feet', () => {
    const hits: Record<string, number> = {}
    for (let i = 0; i < 1000; i++) { const p = wear.placeOf((i + 0.5) / 1000); hits[p] = (hits[p] || 0) + 1 }
    expect(hits).toEqual({ body: 400, legs: 250, head: 200, feet: 150 })
    for (const p of SLOTS) expect(wear.placeOf(at[p])).toBe(p)
    expect([wear.placeOf(0), wear.placeOf(0.999999), wear.placeOf(1)]).toEqual(['body', 'feet', 'body'])
  })

  it('takes one off, from the great ones and from hard blows two or three', () => {
    // [how hard, whose]: a walker, a runner, a townsman, the big one, a policeman, the one who rules the depot, the commandant.
    expect([[FOES.walker.hit, 0], [FOES.runner.hit, 0], [FOES.citizen.hit, 0], [FOES.heavy.hit, 1], [FOES.cop.hit, 0], [FOES.boss.hit, 2], [FOES.commandant.hit, 2], [70, 0]].map(([n, great]) => wear.harm(n, great))).toEqual([1, 1, 1, 2, 2, 3, 3, 3])
  })

  it('only what he wears there takes it, and it protects him as well as ever until it is through', () => {
    const s = game(), full = inv.defence(s)
    expect(full).toBe(8 + 5 + 4)
    // On bare skin nothing happens.
    expect(wear.tear(s, 1, at.head)).toBeNull()
    expect(wear.tear(s, 1, at.body)).toEqual({ slot: 'body', k: 'jacket', gone: false, rags: false })
    expect([s.gear.body.w, s.gear.legs.w, s.gear.feet.w]).toEqual([ITEMS.jacket.wear - 1, ITEMS.jeans.wear, ITEMS.boots.wear])
    // From a third downwards one can see it. That is told once.
    s.gear.body.w = ITEMS.jacket.wear / 3 + 0.5
    expect(wear.tear(s, 1, at.body)).toMatchObject({ gone: false, rags: true })
    expect(wear.tear(s, 1, at.body)).toMatchObject({ gone: false, rags: false })
    s.gear.body.w = 1
    expect([inv.defence(s), s.bag.some(Boolean)]).toEqual([full, false])
    // The last blow: it is gone, and nothing else takes its place by itself.
    s.bag[0] = inv.make('vest')
    expect(wear.tear(s, 3, at.body)).toEqual({ slot: 'body', k: 'jacket', gone: true, rags: false })
    expect([s.gear.body, inv.defence(s), s.bag[0].k]).toEqual([null, full - 8, 'vest'])
    expect(wear.tear(s, 1, at.body)).toBeNull()
    // A thing without a number is as good as new.
    s.gear.head = { k: 'cap', n: 1 }
    wear.tear(s, 1, at.head)
    expect(s.gear.head.w).toBe(ITEMS.cap.wear - 1)
  })

  it('a set of simple clothes lasts four to six outings of somebody who is hit a good deal, the best armour several times that', () => {
    // Measured with a robot in the wood and in the quarry: a clumsy player takes about twenty-two blows on one outing, and three more on
    // the road there as long as it is not free. Every fifth one is a hard one or comes from a great one. How many outings until the first
    // piece of the set is through, and how many on the average.
    const outings = (set: string[], blows = 25) => {
      let v = 7
      const dice = () => (v = (v * 16807) % 2147483647) / 2147483647, runs = Array.from({ length: 200 }, () => {
        const s = game({ gear: Object.fromEntries(set.map((k) => [ITEMS[k].slot, inv.make(k)])) }), end: number[] = []
        for (let n = 1; end.length < set.length && n < 9999; n++) if (wear.tear(s, dice() < 0.2 ? 2 : 1, dice())?.gone) end.push(n / blows)
        return [end[0], end.reduce((a, b) => a + b, 0) / end.length]
      })
      return [0, 1].map((i) => runs.reduce((a, r) => a + r[i], 0) / runs.length)
    }
    const [first, mean] = outings(['cap', 'jacket', 'jeans', 'boots']), best = outings(['visor', 'titanarmor', 'pads', 'berets'])
    expect(first).toBeGreaterThan(2.8)
    expect(first).toBeLessThan(5)
    expect(mean).toBeGreaterThan(4)
    expect(mean).toBeLessThan(6)
    expect(best[1] / mean).toBeGreaterThan(2.5)
  })

  it('never tears to nothing what there is only once: the jacket of the pilot hangs on him in rags until he mends it', () => {
    const s = game()
    s.gear.body = { k: 'flightjacket', n: 1, w: 2 }
    expect([wear.tear(s, 1, 0), wear.tear(s, 3, 0), wear.tear(s, 3, 0)].map((v: any) => [v.slot, v.gone])).toEqual([['body', false], ['body', false], ['body', false]])
    expect([s.gear.body, wear.toneOf(inv.leftOf(s.gear.body)), inv.canMend(s, s.gear.body)]).toEqual([{ k: 'flightjacket', n: 1, w: 0 }, 'bad', true])
    s.gear.body = { k: 'jacket', n: 1, w: 1 }
    expect([wear.tear(s, 1, 0)!.gone, s.gear.body]).toEqual([true, null])
  })

  it('and has a word of its own for the end, in its own gender, and a sound', () => {
    expect(Object.fromEntries(CLOTHES.map((k) => [k, wear.endOf(k)]))).toEqual({
      cap: 'Кепка порвалась', jacket: 'Куртка порвалась', flightjacket: 'Куртка пилота порвалась', jeans: 'Джинсы порвались', pads: 'Штаны с наколенниками порвались', boots: 'Ботинки развалились', berets: 'Берцы развалились',
      helmet: 'Каска раскололась', visor: 'Шлем с забралом раскололся', vest: 'Бронежилет пробит', armor: 'Тяжёлый бронежилет пробит', suit: 'Костюм сапёра пробит', titanarmor: 'Титановая броня пробита',
      hood: 'Капюшон с сеткой порвался', cloak: 'Накидка следопыта порвалась', softpants: 'Мягкие штаны порвались', wraps: 'Ботинки в обмотках развалились',
      goggles: 'Очки и шарф разбились', leather: 'Косуха порвалась', chaps: 'Кожаные штаны порвались', highboots: 'Высокие сапоги развалились',
      mask: 'Железная маска раскололась', platevest: 'Панцирь пробит', greaves: 'Стальные поножи пробиты', ironboots: 'Кованые ботинки развалились',
      nvhelmet: 'Шлем спецназа раскололся', platecarrier: 'Разгрузка спецназа пробита', tacpants: 'Тактические штаны порвались', assault: 'Штурмовые ботинки развалились',
    })
    for (const k of CLOTHES) expect(soundNames, k).toContain(wear.soundOf(k))
    expect(['jacket', 'helmet', 'vest', 'cloak', 'mask', 'platevest', 'ironboots'].map(wear.soundOf)).toEqual(['rend', 'shell', 'plates', 'rend', 'shell', 'plates', 'rend'])
  })
})

describe('Sever mending clothes', () => {
  it('anybody can, with a little of what they are made of, and then they are as good as new', () => {
    const s = game({ zone: 1, skills: {} })
    s.bag.fill(null)
    for (const k of CLOTHES) {
      const cost = FIXES[k], o = { k, n: 1, w: 2 }
      expect([!!cost, inv.canMend(s, o), Object.values(cost).reduce((a: number, n: any) => a + n, 0) <= 2], k).toEqual([true, true, true])
      // Nothing to do it with.
      expect([inv.mend(s, o), o.w], k).toEqual([false, 2])
      for (const [q, n] of Object.entries(cost)) inv.give(s, q, n)
      expect([inv.mend(s, o), o.w, Object.keys(cost).every((q) => !inv.count(s, q))], k).toEqual([true, ITEMS[k].wear, true])
      // Nobody mends what is whole.
      for (const [q, n] of Object.entries(cost)) inv.give(s, q, n)
      expect(inv.mend(s, o), k).toBe(false)
      s.bag.fill(null)
    }
    // Cloth for cloth, hide for leather, metal for armour. Tools still take a trained smith, and a gun nobody mends.
    expect([FIXES.cap, FIXES.jacket, FIXES.jeans, FIXES.boots, FIXES.vest, FIXES.titanarmor]).toEqual([{ cloth: 1 }, { cloth: 2 }, { cloth: 2 }, { hide: 1 }, { ingot: 1 }, { titanbar: 1 }])
    expect([inv.canMend(s, { k: 'axe', n: 1, w: 1 }), inv.canMend(s, { k: 'pistol', n: 1, w: 1 }), inv.canMend(s, { k: 'pack', n: 1 }), inv.canMend(s, null)]).toEqual([false, false, false, false])
    expect(CLOTHES.filter((k) => wear.mendWord(k) === 'Зашить').sort()).toEqual([...SEWN].sort())
    expect([...SEWN].sort()).toEqual(['cap', 'chaps', 'cloak', 'flightjacket', 'hood', 'jacket', 'jeans', 'leather', 'pads', 'softpants', 'tacpants', 'wraps'])
    expect(wear.mendWord('helmet')).toBe('Починить')
  })
})

describe('Sever clothes among his things', () => {
  it('the worst one goes first when something is made of them', () => {
    // Three pairs of trousers on the shelves and one in the backpack: the most worn one becomes the pads.
    const s = game({ built: [{ t: 'loom', x: 0, z: 0, rot: 0, grade: 1 }], chest: box({ k: 'kevlar', n: 9 }, { k: 'plastic', n: 9 }, { k: 'jeans', n: 1, w: 30 }, { k: 'jeans', n: 1, w: 12 }, { k: 'jeans', n: 1, w: 21 }), count: { 'open:chest': 1 } })
    s.bag[0] = { k: 'jeans', n: 1, w: 7 }
    const rest = () => [...s.chest, ...s.bag].filter((o: any) => o?.k === 'jeans').map((o: any) => o.w).sort((a: number, b: number) => a - b)
    for (const left of [[12, 21, 30], [21, 30], [30]]) {
      expect(stock.produce(s, 'pads', 1)).toBeTruthy()
      expect(rest()).toEqual(left)
    }
    // What he has made is new.
    expect([...s.chest, ...s.bag].filter((o: any) => o?.k === 'pads').map((o: any) => o.w)).toEqual([ITEMS.pads.wear, ITEMS.pads.wear, ITEMS.pads.wear])
    // Blades as well: a bat for the bat with nails.
    const t = game({ zone: 1, chest: box() })
    t.bag.fill(null)
    Object.assign(t.bag, [{ k: 'bat', n: 1, w: 60 }, { k: 'bat', n: 1, w: 9 }, { k: 'bat', n: 1, w: 40 }])
    inv.take(t, 'bat', 2)
    expect(t.bag.filter(Boolean)).toEqual([{ k: 'bat', n: 1, w: 60 }])
    // Of what does not wear the last pile goes first, as ever.
    t.bag.fill(null)
    Object.assign(t.bag, [{ k: 'log', n: 20 }, { k: 'log', n: 5 }])
    inv.take(t, 'log', 7)
    expect(t.bag.filter(Boolean)).toEqual([{ k: 'log', n: 18 }])
  })

  it('what lay half done at the bench or at a master before there was a loom is his again, and as worn as it was', () => {
    const jeans = (s: any) => [...s.chest, ...s.bag].filter((o: any) => o?.k === 'jeans'), took = { jeans: 1, kevlar: 2, plastic: 2 }
    const s = again(game({ built: [{ t: 'bench', x: 0, z: 0, rot: 0, mine: { k: 'pads', n: 1, done: 0, t: 3, took, worn: { jeans: 5 } } }], chest: box(), count: { 'open:chest': 1 } }))
    expect([labor.mineOf(s, 'bench'), jeans(s), of(s.chest, 'kevlar'), of(s.chest, 'plastic')]).toEqual([null, [{ k: 'jeans', n: 1, w: 5 }], 2, 2])
    // An order nobody can carry out any more is gone, what had been taken for it is not.
    const t = again(game({ built: [{ t: 'bench', x: 0, z: 0, rot: 0 }], folk: { gunsmith: { t: 0 } }, chest: box(), count: { 'open:chest': 1 }, orders: { gunsmith: { at: 0, jobs: [{ k: 'pads', n: 2, done: 0, now: { t: 1, all: 40, took, worn: { jeans: 5 } } }] } } }))
    expect([works.jobsOf(t, 'gunsmith'), jeans(t), of(t.chest, 'kevlar')]).toEqual([[], [{ k: 'jeans', n: 1, w: 5 }], 2])
    expect(works.order(t, 'pads', 1)).toBe(false)
  })

  it('lists with worn, whole and unnumbered ones keep every single piece', () => {
    const list: any[] = [{ k: 'jacket', n: 1, w: 3 }, { k: 'log', n: 4 }, { k: 'jacket', n: 1 }, null, { k: 'cap', n: 1, w: 20 }, { k: 'log', n: 18 }, { k: 'jacket', n: 1, w: 35 }, null]
    inv.tidy(list, list.length)
    expect(list.filter((o) => o?.k === 'jacket').map((o) => o.w).sort((a, b) => a - b)).toEqual([3, ITEMS.jacket.wear, 35].sort((a, b) => a - b))
    expect([of(list, 'log'), of(list, 'jacket'), of(list, 'cap')]).toEqual([22, 3, 1])
    // They never lie in one pile, and two of them can change places.
    const a = [{ k: 'cap', n: 1, w: 2 }], b = [{ k: 'cap', n: 1, w: 9 }]
    expect([inv.shift(a, 0, b, 0), a[0].w, b[0].w]).toEqual([true, 9, 2])
    // Onto the shelves and back with the same number.
    const s = game()
    expect([stock.stow(s, 'jacket', 1, 5), s.chest.find((o: any) => o?.k === 'jacket')]).toEqual([0, { k: 'jacket', n: 1, w: 5 }])
  })

  it('of two of a kind he puts on the more whole one, but never the weaker one', () => {
    const s = game()
    s.gear.body = { k: 'jacket', n: 1, w: 4 }
    s.chest[8] = { k: 'jacket', n: 1, w: 30 }
    s.chest[9] = { k: 'cap', n: 1, w: 1 }
    expect([inv.dress(s), s.gear.body.w, s.gear.head.k]).toEqual([2, 30, 'cap'])
    expect(inv.dress(s)).toBe(0)
    // A vest in rags still holds off more than a new jacket.
    s.gear.body = { k: 'vest', n: 1, w: 1 }
    expect([inv.dress(s), s.gear.body.k]).toEqual([0, 'vest'])
    // Before he leaves a whole one takes the place of the one in rags, but not of one that is only a little worn.
    const swaps = (w: number) => { s.gear.body = { k: 'jacket', n: 1, w }; s.chest = Array(15).fill(null); s.chest[0] = inv.make('jacket'); return !!(pack.grab(s, 'chest', 0) as any).old }
    expect([swaps(ITEMS.jacket.wear - 5), swaps(ITEMS.jacket.wear * 0.4), swaps(5)]).toEqual([false, false, true])
  })

  it('found ones have been worn before, but nobody keeps rags: never under forty of a hundred', () => {
    const seen: Record<string, number[]> = {}
    for (const name of Object.keys(POOLS)) for (const tier of [0, 1, 2]) for (let seed = 1; seed < 60; seed++) {
      if (!POOLS[name].items.some((v: any) => tier >= (v[4] || 0))) continue
      for (const o of roll(name, tier, seed * 7919, 12, seed % 9 ? {} : { armor: 1 })) if (ITEMS[o.k].def) (seen[o.k] ??= []).push(o.w / ITEMS[o.k].wear)
    }
    expect(Object.keys(seen).length).toBeGreaterThan(7)
    for (const [k, list] of Object.entries(seen)) { expect(Math.min(...list), k).toBeGreaterThanOrEqual(0.4); expect(Math.max(...list), k).toBeLessThanOrEqual(1.03) }
    // Out of pockets and out of the bag of somebody who had to leave it.
    for (let i = 0; i < 200; i++) for (const o of lootFor({ berets: [1, 1, 1], pistol: [1, 1, 1] }).filter(Boolean)) { const part = o.w / ITEMS[o.k].wear; expect(part, o.k).toBeGreaterThanOrEqual(o.k === 'berets' ? 0.4 : 0.1); expect(part, o.k).toBeLessThan(0.8) }
    expect([guns.worn('log'), guns.worn('axe')]).toEqual([undefined, undefined])
    for (let i = 0; i < 300; i++) for (const [k, , part] of leftBehind(5)) if (ITEMS[k].def) expect(part).toBeGreaterThanOrEqual(0.4)
  })
})

describe('Sever older games and their clothes', () => {
  const bare = (k: string) => ({ k, n: 1 })
  it('count every piece as new, wherever it lies', () => {
    const s = game({
      zone: 0, built: [{ t: 'bike', x: 0, z: 0, rot: 0, store: box(bare('boots')) }, { t: 'smithy', x: 4, z: 4, rot: 0 }], town: true,
      gear: { weapon: { k: 'bat', n: 1, w: 9 }, gun: null, knife: null, back: bare('pack'), quick: null, head: bare('cap'), body: bare('vest'), legs: bare('jeans'), feet: bare('boots') },
      chest: box(bare('jacket'), { k: 'log', n: 3 }, bare('helmet')), truck: box(bare('pads')), gift: box(bare('berets')),
      rests: { '3:1': [bare('jeans'), null] }, places: { 5: { loot: { shelf: { t: 1, g: 0, s: [['jacket', 1, 0], ['can', 2, 1], ['berets', 1, 2, 12]] } } } },
      orders: { gunsmith: { at: 0, jobs: [{ k: 'titanarmor', n: 1, done: 0 }], ready: [bare('titanarmor')] } },
    })
    s.closet = [null, bare('armor')]
    s.bag[2] = bare('visor')
    const t = again(s), all = [...t.bag, ...t.chest, ...t.truck, ...t.gift, ...Object.values(t.gear), ...t.built.flatMap((b: any) => b.store || []), ...Object.values(t.rests).flat()].filter((o: any) => ITEMS[o?.k]?.def) as any[]
    expect(all.map((o) => o.k).sort()).toEqual(['armor', 'berets', 'boots', 'boots', 'cap', 'helmet', 'jacket', 'jeans', 'jeans', 'pads', 'vest', 'visor'])
    for (const o of all) expect(o.w, o.k).toBe(ITEMS[o.k].wear)
    expect(t.places[5].loot.shelf.s).toEqual([['jacket', 1, 0, ITEMS.jacket.wear], ['can', 2, 1], ['berets', 1, 2, 12]])
    // The backpack on his back has no number, and the bat keeps its own.
    expect([t.gear.back, t.gear.weapon.w, inv.defence(t)]).toEqual([bare('pack'), 9, inv.defence(s)])
    // What a master has ready hangs there as a new one.
    t.count['open:chest'] = 1
    works.work(t)
    expect(t.chest.find((o: any) => o?.k === 'titanarmor')).toEqual(inv.make('titanarmor'))
    // A second start changes nothing any more.
    expect(again(t)).toEqual(t)
  })

  it('keep what is worn, and a damaged number never stops the game', () => {
    const load = (w: any) => { const s = game(); s.gear.body = { k: 'jacket', n: 1, w }; return again(s).gear.body }
    expect(load(7)).toEqual({ k: 'jacket', n: 1, w: 7 })
    for (const w of [0, -4, 'x', null, NaN, {}]) expect(load(w), String(w)).toEqual(inv.make('jacket'))
    expect(load(1e6)).toEqual(inv.make('jacket'))
    // The first edition of all had none of it.
    expect(inv.restore(null, JSON.stringify({ inv: { armor: 2 } })).chest.filter((o: any) => o?.k === 'vest')).toEqual([inv.make('vest'), inv.make('vest')])
  })
})

describe('Sever clothes beside the map', () => {
  const full = (k: string, w = ITEMS[k].wear) => ({ k, n: 1, w })

  it('are the four places of his body and nothing else, whatever he has in his hands and in his backpack', () => {
    const s = game()
    s.gear.weapon = full('bat')
    s.gear.gun = full('pistol')
    for (const [i, k] of ['axe', 'titanpick', 'crowbar'].entries()) s.bag[i] = full(k)
    expect(wear.carried(s).map((v: any) => [v.sign, v.slot, v.o?.k])).toEqual([['cap', 'head', undefined], ['jacket', 'body', 'jacket'], ['trousers', 'legs', 'jeans'], ['boots', 'feet', 'boots']])
  })

  it('have one colour each, the whole of it: green, yellow, red, and the last bit breathes', () => {
    const one = (w: number) => { const el = document.createElement('div'); el.innerHTML = wear.signOf({ sign: 'jacket', slot: 'body', o: full('jacket', w * ITEMS.jacket.wear) }); return el.firstElementChild as HTMLElement }
    expect([1, 0.61, 0.59, 0.31, 0.29, 0.16, 0.14].map((w) => one(w).className)).toEqual(['sign good', 'sign good', 'sign worn', 'sign worn', 'sign bad', 'sign bad', 'sign bad last'])
    expect([wear.toneOf(0.6), wear.toneOf(0.3), wear.toneOf(0)]).toEqual(['good', 'worn', 'bad'])
    // Nothing in it is filled in part: the picture of a whole one and of a torn one is the same, only the colour is another one.
    expect(one(1).innerHTML).toBe(one(0.05).innerHTML)
    expect(one(0.5).querySelectorAll('svg').length).toBe(1)
    // Bare skin is only an outline.
    const none = document.createElement('div')
    none.innerHTML = wear.signOf({ sign: 'cap', slot: 'head', o: null })
    expect(none.firstElementChild!.className).toBe('sign none')
    // No words and no numbers in it, and all signs are different.
    const s = game(), row = document.createElement('div')
    row.innerHTML = wear.rowOf(s)
    expect([row.textContent, row.querySelectorAll('.sign').length, new Set([...row.querySelectorAll('path')].map((e) => e.getAttribute('d'))).size]).toEqual(['', 4, 4])
    // Whoever cannot see it hears it.
    expect(wear.readOut(s)).toBe('Рюкзак. голова: ничего, Куртка 100%, Джинсы 100%, Ботинки 100%')
  })
})

// ---------- in the game ----------
describe('Sever wear in the game', () => {
  let g: any, s: any
  const DT = 1 / 30, run = (seconds: number) => { for (let t = 0; t < seconds - 1e-9; t += DT) g.update(DT) }, $ = (q: string) => document.querySelector(q) as HTMLElement, text = (q: string) => $(q)?.textContent?.replace(/\s+/g, ' ').trim()
  const until = async (fine: () => boolean) => { for (let i = 0; i < 800 && !fine(); i++) await new Promise((go) => setTimeout(go, 10)); expect(fine()).toBe(true) }
  const empty = () => { g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()) }, floats = () => [...document.querySelectorAll('#floats > span')].map((e) => e.textContent), quiet = () => document.querySelectorAll('#floats > span').forEach((e) => e.remove())
  // The next blow lands there. Every other die in the game stays as it is.
  const blow = (slot: string, n = 8) => { const m = vi.spyOn(Math, 'random').mockReturnValue(at[slot]); g.hurtHero(n); m.mockRestore() }
  const sign = (k: string) => $('#kit [data-s="' + k + '"]'), points = () => { let n = 0; g.hero().g.traverse((m: any) => { if (m.isMesh) n += m.geometry.attributes.position.count }); return n }

  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const play = await import('../../sever/game.js')
    await play.ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  }, 60000)
  beforeEach(async () => {
    if (g.runner) { g.runner.act('quit'); await until(() => !g.runner && !g.paused) }
    if (g.panel.mode) g.panel.close(true)
    if (s.zone) { g.travel(0); await until(() => !s.zone && !g.paused); if (g.panel.mode) g.panel.close(true) }
    empty()
    Object.assign(s, { x: -4, z: -1, hp: 100, food: 100, water: 100, step: 99, wave: 0, buff: null, skills: {}, risen: false })
    Object.assign(s.count, { 'open:chest': 1, 'once:gate': 1, 'equip:weapon': 1, house: 1, 'once:roll': 1, call: 1 })
    s.gear = { weapon: null, gun: null, knife: null, back: null, quick: null, head: inv.make('cap'), body: inv.make('jacket'), legs: inv.make('jeans'), feet: inv.make('boots') }
    s.bag.fill(null)
    s.chest = Array(15).fill(null)
    g.changed(true)
    run(0.3)
    quiet()
  }, 60000)

  it('every blow of a zombie takes one off what it hits, and its sign beside the map jumps at once', () => {
    expect([sign('body').className, sign('head').className, text('#kit')]).toEqual(['sign good', 'sign good', ''])
    blow('body')
    expect([s.gear.body.w, s.gear.legs.w, s.hp < 100]).toEqual([ITEMS.jacket.wear - 1, ITEMS.jeans.wear, true])
    expect([sign('body').classList.contains('hit'), sign('head').classList.contains('hit')]).toEqual([true, false])
    // The bite of a real one, his own hand: somewhere on him one is missing afterwards, and only one.
    const all = () => SLOTS.reduce((a, k) => a + s.gear[k].w, 0), had = all()
    g.spawn('walker', s.x + 1, s.z, { alert: true })
    let hp = s.hp
    for (let i = 0; i < 300 && s.hp >= hp; i++) { hp = Math.min(hp, s.hp); g.update(DT) }
    expect(had - all()).toBe(1)
    // The big one tears two off.
    empty()
    const then = all()
    g.spawn('heavy', s.x + 1, s.z, { alert: true })
    hp = s.hp
    for (let i = 0; i < 300 && s.hp >= hp; i++) g.update(DT)
    expect(then - all()).toBe(2)
    empty()
    // Green, yellow, red.
    const colour = (w: number) => { s.gear.legs.w = w * ITEMS.jeans.wear; g.hud(); return sign('legs').className.replace(' hit', '') }
    expect([colour(0.8), colour(0.5), colour(0.2), colour(0.1)]).toEqual(['sign good', 'sign worn', 'sign bad', 'sign bad last'])
  })

  it('from a third downwards one sees it on him, and in the end it is gone: a line, less protection, an empty outline', () => {
    const whole = points()
    s.gear.body.w = Math.ceil(ITEMS.jacket.wear / 3)
    blow('body')
    const rags = points()
    expect([rags > whole, s.gear.body.w < ITEMS.jacket.wear / 3, floats().some((t) => /порвал/.test(t!))]).toEqual([true, true, false])
    for (const [k, slot] of [['jeans', 'legs'], ['boots', 'feet'], ['cap', 'head']]) { const n = points(); s.gear[slot].w = Math.ceil(ITEMS[k].wear / 3); blow(slot); expect(points(), k).toBeGreaterThan(n) }
    s.gear.body.w = 1
    s.bag[0] = inv.make('vest')
    const def = inv.defence(s)
    quiet()
    blow('body')
    expect([s.gear.body, inv.defence(s), s.bag[0].k]).toEqual([null, def - ITEMS.jacket.def, 'vest'])
    expect(floats()).toContain('Куртка порвалась')
    expect(document.querySelector('#floats .warn.found .art')).not.toBeNull()
    expect([sign('body').className.replace(' hit', ''), sign('body').querySelector('u')]).toEqual(['sign none', null])
    // Bare skin: nothing more happens to his things.
    const rest = JSON.stringify([s.gear, s.bag])
    blow('body')
    expect(JSON.stringify([s.gear, s.bag])).toBe(rest)
    expect(g.panel.mode).toBeNull()
  })

  it('acid, fire and gas do not tear anything, a trained smith keeps his things longer', () => {
    const all = () => SLOTS.reduce((a, k) => a + s.gear[k].w, 0), had = all()
    const f = g.spawn('spitter', s.x + 6, s.z, { alert: true })
    let hp = s.hp, n = 0
    for (let i = 0; i < 900 && n < 3; i++) { s.x = -4; s.z = -1; g.update(DT); if (s.hp < hp - 0.5) n++; hp = s.hp; if (f.hp <= 0) break }
    // The spit itself is a blow, what burns him afterwards is none.
    expect([n, had - all() <= 1]).toEqual([3, true])
    empty()
    s.skills = { smith: 10 }
    const m = vi.spyOn(Math, 'random').mockReturnValue(0.2), w = s.gear.body.w
    g.hurtHero(8)
    m.mockRestore()
    expect(s.gear.body.w).toBe(w)
  })

  it('he sews it in his backpack and in the wardrobe, and the button says how', () => {
    s.gear.body.w = 9
    s.chest[0] = { k: 'cloth', n: 3 }
    g.panel.open('bag')
    const cell = () => $('[data-slot="gear:body"]')
    // The finger chooses with pointer events.
    const tap = (el: HTMLElement) => { for (const type of ['pointerdown', 'pointerup']) el.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX: 5, clientY: 5 }), { pointerId: 3 })) }
    tap(cell())
    expect([text('[data-op=mend]'), ($('[data-op=mend]') as HTMLButtonElement).disabled, cell().getAttribute('aria-label')]).toEqual(['Зашить', false, 'Куртка, цело на ' + Math.ceil((900 / ITEMS.jacket.wear)) + '%'])
    // What it takes stands on the plate over his finger.
    const rest = (el: HTMLElement) => { const at = (type: string, on: EventTarget) => on.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX: 5, clientY: 5 }), { pointerId: 3, pointerType: 'touch' })); vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }); at('pointerdown', el); vi.advanceTimersByTime(260); const t = text('.about'); at('pointerup', window); vi.useRealTimers(); return t }
    expect(rest(cell())).toMatch(/^Куртка ?ОбычноеЗашить: ткань 2\.Защита 8%\./)
    expect(cell().querySelector('em')!.className).toBe('bad')
    $('[data-op=mend]').click()
    expect([s.gear.body.w, of(s.chest, 'cloth'), cell().querySelector('em')!.className, $('[data-op=mend]')]).toEqual([ITEMS.jacket.wear, 1, 'good', null])
    g.panel.close(true)
    // The helmet on its peg in the storehouse: for that he needs a bar of steel, and he reads how much of it there is.
    s.chest = [{ k: 'helmet', n: 1, w: 10 }, ...Array(14).fill(null)]
    const o = g.world.objects.find((v: any) => v.tab === 'wear'), slot = () => $('.stock [data-slot="store:' + s.chest.findIndex((v: any) => v?.k === 'helmet') + '"]'), mend = () => $('.stock [data-op=mend]') as HTMLButtonElement
    expect([!!o, o.store]).toEqual([true, 'chest'])
    Object.assign(s, { x: o.x, z: o.z + 1 })
    g.use(o)
    tap(slot())
    expect([!!mend(), mend().disabled, slot().getAttribute('aria-label')]).toEqual([true, true, 'Каска, цело на ' + Math.ceil(1000 / ITEMS.helmet.wear) + '%'])
    expect(rest(slot())).toMatch(/^Каска ?РедкоеПочинить: слиток стали 1, есть 0\./)
    g.panel.close(true)
    s.chest[3] = { k: 'steel', n: 1 }
    g.use(o)
    tap(slot())
    mend().click()
    expect([s.chest.find((v: any) => v?.k === 'helmet').w, of(s.chest, 'steel')]).toEqual([ITEMS.helmet.wear, 0])
    g.panel.close(true)
  })

  it('the ring round his weapon and round his gun has the same colours, and no number says how much is left', () => {
    const ring = (id: string) => ($(id + ' .wear')?.getAttribute('class') || '').replace('wear ', '')
    s.gear.weapon = inv.make('bat')
    s.gear.gun = inv.make('pistol')
    const at2 = (part: number) => { s.gear.weapon.w = part * ITEMS.bat.wear; s.gear.gun.w = part * ITEMS.pistol.wear; g.hud(); return [ring('#hit'), ring('#fire'), /\d/.test(text('#fire') + text('#hit'))] }
    expect([at2(1), at2(0.5), at2(0.2)]).toEqual([['good', 'good', false], ['worn', 'worn', false], ['bad', 'bad', false]])
    // Beside the map there are only his clothes.
    s.bag[0] = { k: 'axe', n: 1, w: 40 }
    g.hud()
    expect([...document.querySelectorAll('#kit .sign')].map((e) => (e as HTMLElement).dataset.s)).toEqual(['head', 'body', 'legs', 'feet'])
    // A tap on it opens the backpack.
    $('#kit').click()
    expect(g.panel.mode).toBe('bag')
    g.panel.close(true)
  })

  it('on the road a bite is a blow and a fall as well, and what is through protects him no more', async () => {
    Object.assign(s, { hp: 100, roads: {} })
    g.travel(1)
    await until(() => !!g.runner)
    const { run: road } = g.runner, all = () => SLOTS.reduce((a, k) => a + (s.gear[k]?.w || 0), 0)
    expect(road.armor).toBe(inv.guard(s))
    g.runner.frame(0)
    // He runs straight on without looking, and a log lies in his way.
    Object.assign(road, { foes: [], near: [], next: Infinity, things: [{ k: 'log', x: road.x, z: road.m + 14, w: 1.7, d: 0.32, high: 0, hit: false, bumped: false, turn: 0, n: 0 }] })
    let had = all(), hp = s.hp, bites = 0
    s.gear.body.w = 1
    had = all()
    const m = vi.spyOn(Math, 'random').mockReturnValue(at.body)
    for (let i = 0; i < 900 && s.hp >= hp && road.state === 'run'; i++) g.runner.frame(DT)
    m.mockRestore()
    if (s.hp < hp) bites++
    expect([bites, s.gear.body, had - all()]).toEqual([1, null, 1])
    expect(text('#run .rent')).toBe('Куртка порвалась')
    expect(road.armor).toBe(inv.guard(s))
    expect(road.armor).toBe(ITEMS.cap.def + ITEMS.jeans.def + ITEMS.boots.def)
    g.runner.act('quit')
    await until(() => !g.runner && !g.paused)
  }, 60000)
})
