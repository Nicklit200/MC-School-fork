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
    expect(CLOTHES.sort()).toEqual(['armor', 'berets', 'boots', 'cap', 'flightjacket', 'helmet', 'jacket', 'jeans', 'pads', 'suit', 'titanarmor', 'vest', 'visor'])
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

  it('and has a word of its own for the end, in its own gender, and a sound', () => {
    expect(Object.fromEntries(CLOTHES.map((k) => [k, wear.endOf(k)]))).toEqual({
      cap: 'Шапка порвалась', jacket: 'Куртка порвалась', flightjacket: 'Куртка пилота порвалась', jeans: 'Джинсы порвались', pads: 'Штаны с наколенниками порвались', boots: 'Ботинки развалились', berets: 'Берцы развалились',
      helmet: 'Каска раскололась', visor: 'Шлем с забралом раскололся', vest: 'Бронежилет пробит', armor: 'Тяжёлый бронежилет пробит', suit: 'Костюм сапёра пробит', titanarmor: 'Титановая броня пробита',
    })
    for (const k of CLOTHES) expect(soundNames, k).toContain(wear.soundOf(k))
    expect([wear.soundOf('jacket'), wear.soundOf('helmet'), wear.soundOf('vest')]).toEqual(['rend', 'shell', 'plates'])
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
    expect([...SEWN].sort()).toEqual(['cap', 'flightjacket', 'jacket', 'jeans', 'pads'])
    expect(wear.mendWord('helmet')).toBe('Починить')
  })
})

describe('Sever clothes among his things', () => {
  it('the worst one goes first when something is made of them', () => {
    // Two pairs of trousers on the shelves, one in the wardrobe and one in the backpack: the most worn one becomes the pads.
    const s = game({ built: [{ t: 'bench', x: 0, z: 0, rot: 0 }], chest: box({ k: 'kevlar', n: 9 }, { k: 'plastic', n: 9 }, { k: 'jeans', n: 1, w: 30 }, { k: 'jeans', n: 1, w: 12 }), count: { 'open:chest': 1 } })
    s.closet[0] = { k: 'jeans', n: 1, w: 21 }
    s.bag[0] = { k: 'jeans', n: 1, w: 7 }
    const rest = () => [...s.chest, ...s.closet, ...s.bag].filter((o: any) => o?.k === 'jeans').map((o: any) => o.w).sort((a: number, b: number) => a - b)
    for (const left of [[12, 21, 30], [21, 30], [30]]) {
      expect(stock.produce(s, 'pads', 1)).toBeTruthy()
      expect(rest()).toEqual(left)
    }
    // What he has made is new.
    expect([...s.chest, ...s.closet, ...s.bag].filter((o: any) => o?.k === 'pads').map((o: any) => o.w)).toEqual([ITEMS.pads.wear, ITEMS.pads.wear, ITEMS.pads.wear])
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

  it('what he takes back from the bench or from a master is as worn as before, not new', () => {
    const s = game({ built: [{ t: 'bench', x: 0, z: 0, rot: 0 }], chest: box({ k: 'kevlar', n: 9 }, { k: 'plastic', n: 9 }, { k: 'jeans', n: 1, w: 5 }), count: { 'open:chest': 1 } }), jeans = () => [...s.chest, ...s.closet, ...s.bag].filter((o: any) => o?.k === 'jeans')
    expect([labor.start(s, 'bench', 'pads', 1), jeans(), labor.mineOf(s, 'bench').worn]).toEqual([true, [], { jeans: 5 }])
    // Also after a new start of the page.
    expect(labor.mineOf(again(s), 'bench').worn).toEqual({ jeans: 5 })
    expect([labor.drop(s, 'bench'), jeans()]).toEqual([true, [{ k: 'jeans', n: 1, w: 5 }]])
    const t = game({ built: [{ t: 'smithy', x: 0, z: 0, rot: 0 }], town: { at: 0 }, folk: { gunsmith: { t: 0 } }, chest: box({ k: 'kevlar', n: 9 }, { k: 'plastic', n: 9 }, { k: 'jeans', n: 1, w: 5 }), count: { 'open:chest': 1 }, orders: {} })
    expect(works.order(t, 'pads', 1)).toBe(true)
    t.time += 1
    works.work(t)
    const [job] = works.jobsOf(t, 'gunsmith')
    expect([job.now?.worn, t.chest.concat(t.closet).some((o: any) => o?.k === 'jeans')]).toEqual([{ jeans: 5 }, false])
    works.cancel(t, 'gunsmith', 0)
    expect(t.chest.concat(t.closet).filter((o: any) => o?.k === 'jeans')).toEqual([{ k: 'jeans', n: 1, w: 5 }])
  })

  it('lists with worn, whole and unnumbered ones keep every single piece', () => {
    const list: any[] = [{ k: 'jacket', n: 1, w: 3 }, { k: 'log', n: 4 }, { k: 'jacket', n: 1 }, null, { k: 'cap', n: 1, w: 20 }, { k: 'log', n: 18 }, { k: 'jacket', n: 1, w: 35 }, null]
    inv.tidy(list, list.length)
    expect(list.filter((o) => o?.k === 'jacket').map((o) => o.w).sort((a, b) => a - b)).toEqual([3, ITEMS.jacket.wear, 35].sort((a, b) => a - b))
    expect([of(list, 'log'), of(list, 'jacket'), of(list, 'cap')]).toEqual([22, 3, 1])
    // They never lie in one pile, and two of them can change places.
    const a = [{ k: 'cap', n: 1, w: 2 }], b = [{ k: 'cap', n: 1, w: 9 }]
    expect([inv.shift(a, 0, b, 0), a[0].w, b[0].w]).toEqual([true, 9, 2])
    // Into the wardrobe and out of it with the same number.
    const s = game()
    expect([stock.stow(s, 'jacket', 1, 5), s.closet.find(Boolean)]).toEqual([0, { k: 'jacket', n: 1, w: 5 }])
  })

  it('of two of a kind he puts on the more whole one, but never the weaker one', () => {
    const s = game()
    s.gear.body = { k: 'jacket', n: 1, w: 4 }
    s.closet[0] = { k: 'jacket', n: 1, w: 30 }
    s.closet[1] = { k: 'cap', n: 1, w: 1 }
    expect([inv.dress(s), s.gear.body.w, s.gear.head.k]).toEqual([2, 30, 'cap'])
    expect(inv.dress(s)).toBe(0)
    // A vest in rags still holds off more than a new jacket.
    s.gear.body = { k: 'vest', n: 1, w: 1 }
    expect([inv.dress(s), s.gear.body.k]).toEqual([0, 'vest'])
    // Before he leaves he is offered a whole one for the one in rags, but not for one that is only a little worn.
    const offer = (w: number) => { s.gear.body = { k: 'jacket', n: 1, w }; s.closet.fill(null); s.closet[0] = inv.make('jacket'); return pack.offer(s, 'body')?.k || null }
    expect([offer(ITEMS.jacket.wear - 5), offer(ITEMS.jacket.wear * 0.4), offer(5)]).toEqual([null, null, 'jacket'])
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
    s.closet[3] = bare('armor')
    s.bag[2] = bare('visor')
    const t = again(s), all = [...t.bag, ...t.chest, ...t.truck, ...t.closet, ...t.gift, ...Object.values(t.gear), ...t.built.flatMap((b: any) => b.store || []), ...Object.values(t.rests).flat()].filter((o: any) => ITEMS[o?.k]?.def) as any[]
    expect(all.map((o) => o.k).sort()).toEqual(['armor', 'berets', 'boots', 'boots', 'cap', 'helmet', 'jacket', 'jeans', 'jeans', 'pads', 'vest', 'visor'])
    for (const o of all) expect(o.w, o.k).toBe(ITEMS[o.k].wear)
    expect(t.places[5].loot.shelf.s).toEqual([['jacket', 1, 0, ITEMS.jacket.wear], ['can', 2, 1], ['berets', 1, 2, 12]])
    // The backpack on his back has no number, and the bat keeps its own.
    expect([t.gear.back, t.gear.weapon.w, inv.defence(t)]).toEqual([bare('pack'), 9, inv.defence(s)])
    // What a master has ready goes into the wardrobe as a new one.
    t.count['open:chest'] = 1
    works.work(t)
    expect(t.closet.concat(t.chest).find((o: any) => o?.k === 'titanarmor')).toEqual(inv.make('titanarmor'))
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

describe('Sever row under the map', () => {
  const signs = (s: any) => wear.carried(s).map((v: any) => v.sign), full = (k: string, w = ITEMS[k].wear) => ({ k, n: 1, w })

  it('has the four places of his body and what he has with him, in his hand or in the backpack, eight at most', () => {
    const s = game()
    expect(signs(s)).toEqual(['cap', 'jacket', 'trousers', 'boots'])
    s.gear.weapon = full('bat')
    s.bag[0] = full('axe')
    s.bag[1] = full('pistol')
    expect(signs(s).slice(4)).toEqual(['weapon', 'gun', 'axe'])
    // The axe in his hand is an axe: then the bat out of the backpack stands for his weapon.
    s.gear.weapon = s.bag[0]
    s.bag[0] = full('bat')
    expect(signs(s).slice(4)).toEqual(['weapon', 'gun', 'axe'])
    s.bag[2] = full('titanpick')
    expect(signs(s).slice(4)).toEqual(['weapon', 'gun', 'axe', 'pick'])
    // With a crowbar there would be nine. His weapon has a ring of its own round its button.
    s.bag[3] = full('crowbar')
    expect(signs(s)).toEqual(['cap', 'jacket', 'trousers', 'boots', 'gun', 'axe', 'pick', 'crowbar'])
    // What lies at home, the saw that has its own button, and what is in rows he has no backpack for do not count.
    const t = game({ chest: box(full('axe'), full('pistol')) })
    t.bag[0] = full('chainsaw')
    t.bag[12] = full('pick')
    expect(signs(t)).toEqual(['cap', 'jacket', 'trousers', 'boots'])
    // Of several tools the one he would take, of several blades the hardest.
    t.bag[1] = full('bat', 3)
    t.bag[2] = full('machete', 40)
    expect(wear.carried(t)[4]).toEqual({ sign: 'weapon', o: full('machete', 40) })
  })

  it('fills every sign from below and colours it: green, yellow, red, and the last bit breathes', () => {
    const one = (w: number) => { const el = document.createElement('div'); el.innerHTML = wear.signOf({ sign: 'jacket', slot: 'body', o: full('jacket', w * ITEMS.jacket.wear) }); return el.firstElementChild as HTMLElement }
    expect([1, 0.61, 0.59, 0.31, 0.29, 0.16, 0.14].map((w) => one(w).className)).toEqual(['sign good', 'sign good', 'sign worn', 'sign worn', 'sign bad', 'sign bad', 'sign bad last'])
    expect([wear.toneOf(0.6), wear.toneOf(0.3), wear.toneOf(0)]).toEqual(['good', 'worn', 'bad'])
    const high = (w: number) => parseFloat((one(w).querySelector('u') as HTMLElement).style.height)
    expect([high(1) > 88, high(0.5) > 45 && high(0.5) < 55, high(0.02) > 5 && high(0.02) < 14, high(0.9) > high(0.8)]).toEqual([true, true, true, true])
    // Bare skin is only an outline.
    const none = document.createElement('div')
    none.innerHTML = wear.signOf({ sign: 'cap', slot: 'head', o: null })
    expect([none.firstElementChild!.className, none.querySelector('u')]).toEqual(['sign none', null])
    // No words and no numbers in it, and all signs are different.
    const s = game()
    s.gear.weapon = full('bat')
    for (const [i, k] of ['pistol', 'axe', 'pick'].entries()) s.bag[i] = full(k)
    const row = document.createElement('div')
    row.innerHTML = wear.rowOf(s)
    expect([row.textContent, row.querySelectorAll('.sign').length, new Set([...row.querySelectorAll('.sign > svg path')].map((e) => e.getAttribute('d'))).size, row.firstElementChild!.className]).toEqual(['', 8, 8, 'row many'])
    // Whoever cannot see it hears it.
    expect(wear.readOut(s)).toBe('Рюкзак. голова: ничего, Куртка 100%, Джинсы 100%, Ботинки 100%, Бита 100%, Пистолет 100%, Топор 100%, Кирка 100%')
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
    s.closet.fill(null)
    g.changed(true)
    run(0.3)
    quiet()
  }, 60000)

  it('every blow of a zombie takes one off what it hits, and its sign under the map jumps at once', () => {
    expect([sign('body').className, sign('head').className, text('#kit')]).toEqual(['sign good', 'sign good', ''])
    const high = () => parseFloat((sign('body').querySelector('u') as HTMLElement).style.height), was = high()
    blow('body')
    expect([s.gear.body.w, s.gear.legs.w, s.hp < 100]).toEqual([ITEMS.jacket.wear - 1, ITEMS.jeans.wear, true])
    expect([sign('body').classList.contains('hit'), sign('head').classList.contains('hit'), high() < was]).toEqual([true, false, true])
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
    const colour = (w: number) => { s.gear.legs.w = w * ITEMS.jeans.wear; g.hud(); return sign('legs').className }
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
    expect(text('.hero .note')).toMatch(/^Зашить: ткань 2\.Цело на \d+%, защита 8%\./)
    expect(cell().querySelector('em')!.className).toBe('bad')
    $('[data-op=mend]').click()
    expect([s.gear.body.w, of(s.chest, 'cloth'), cell().querySelector('em')!.className, ($('[data-op=mend]') as HTMLButtonElement).disabled]).toEqual([ITEMS.jacket.wear, 1, 'good', true])
    g.panel.close(true)
    // The helmet in the wardrobe: for that he needs a bar of steel, and he reads how much of it there is.
    s.closet[0] = { k: 'helmet', n: 1, w: 10 }
    const o = g.world.objects.find((v: any) => v.store === 'closet'), slot = () => $('.store [data-slot="store:0"]'), mend = () => $('[data-op=mend]') as HTMLButtonElement
    expect(!!o).toBe(true)
    Object.assign(s, { x: o.x, z: o.z + 1 })
    g.use(o)
    tap(slot())
    expect([mend().textContent, mend().disabled, slot().getAttribute('aria-label')]).toEqual(['Починить', true, 'Каска, цело на ' + Math.ceil(1000 / ITEMS.helmet.wear) + '%'])
    expect(text('.store .note')).toMatch(/^Починить: слиток стали 1, есть 0\./)
    g.panel.close(true)
    s.chest[3] = { k: 'steel', n: 1 }
    g.use(o)
    tap(slot())
    mend().click()
    expect([s.closet[0].w, of(s.chest, 'steel'), mend().disabled]).toEqual([ITEMS.helmet.wear, 0, true])
    g.panel.close(true)
  })

  it('the ring round his weapon and round his gun has the same colours, the number of shots stays', () => {
    const ring = (id: string) => ($(id + ' .wear')?.getAttribute('class') || '').replace('wear ', '')
    s.gear.weapon = inv.make('bat')
    s.gear.gun = inv.make('pistol')
    const at2 = (part: number) => { s.gear.weapon.w = part * ITEMS.bat.wear; s.gear.gun.w = part * ITEMS.pistol.wear; g.hud(); return [ring('#hit'), ring('#fire'), text('#fire b')] }
    expect([at2(1), at2(0.5), at2(0.2)]).toEqual([['good', 'good', '50'], ['worn', 'worn', '25'], ['bad', 'bad', '10']])
    // In the row as well: his weapon, his gun, and a tool out of the backpack.
    s.bag[0] = { k: 'axe', n: 1, w: 40 }
    g.hud()
    expect([...document.querySelectorAll('#kit .sign')].map((e) => (e as HTMLElement).dataset.s)).toEqual(['head', 'body', 'legs', 'feet', 'weapon', 'gun', 'axe'])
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
    // He runs straight on without looking, until something has bitten him.
    let had = all(), hp = s.hp, bites = 0
    s.gear.body.w = 1
    had = all()
    const m = vi.spyOn(Math, 'random').mockReturnValue(at.body)
    for (let i = 0; i < 3000 && s.hp >= hp && road.state === 'run'; i++) g.runner.frame(DT)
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
