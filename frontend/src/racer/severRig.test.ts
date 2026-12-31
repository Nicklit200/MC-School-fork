import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as rig from '../../sever/rig.js'
// @ts-ignore: plain JS game module
import * as cycle from '../../sever/cycle.js'
// @ts-ignore: plain JS game module
import * as grom from '../../sever/grom.js'
// @ts-ignore: plain JS game module
import * as pins from '../../sever/pins.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { BUILDS, ITEMS, RECIPES, STAYS, STEPS } from '../../sever/data.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// Bicycle, motorcycle and car are put together part by part, see rig.js and rigview.js: the rules, how long it takes to find
// everything, what becomes of older games, and the picture itself in the real game. Only the renderer is made of paper.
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
  Object.assign(window, { innerWidth: 734, innerHeight: 373 })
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

const game = (more: object = {}) => Object.assign(inv.fresh(), more) as any, again = (s: any) => inv.restore(JSON.stringify(s), null) as any
const BENCH = { t: 'bench', x: 0, z: 0, rot: 0 }, bike = () => ({ t: 'bike', x: 0, z: 0, rot: 0, store: Array(15).fill(null) }), moto = () => ({ t: 'moto', x: 0, z: 0, rot: 0, store: Array(30).fill(null) })
const things = (k: string) => Object.entries(rig.needs(k)).map(([p, n]) => ({ k: p, n })) as { k: string; n: number }[]
// Numbers that look random and are the same in every run.
const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
// One line of his phone, and no long dash.
const fits = (text: string) => { expect(text.length, text).toBeLessThanOrEqual(48); expect(text, text).not.toMatch(/[\u2013\u2014]/) }

describe('Sever rig, the rules', () => {
  it('takes a little more than before: five kinds to find, two to make, five of each small thing', () => {
    expect(BUILDS.bike.cost).toEqual({ bikeframe: 1, wheel: 2, chain: 1, bikebar: 1, bikeseat: 1, pedals: 1, carrier: 1, bolts: 5, tape: 10, ingot: 5 })
    expect(cycle.PARTS).toEqual(rig.RIG.bike.rare)
    expect(cycle.ALL).toBe(6)
    for (const k of cycle.PARTS) { expect(RECIPES[k], k).toBeUndefined(); expect(STAYS, k).not.toContain(k) }
    for (const k of ['pedals', 'carrier']) expect(RECIPES[k].at, k).toBe('bench')
    // The other two as they were.
    expect(BUILDS.moto.cost).toEqual({ frame: 1, block: 1, gastank: 1, tyre: 2, battery: 1, steel: 4, bolts: 8, tape: 2 })
    expect(rig.needs('grom')).toBe(grom.NEED)
  })

  it('has a stand from the moment the bench or the garage is there, until the thing itself stands', () => {
    const s = game()
    expect([rig.stands(s, 'bike'), rig.opens(s, 'bike')]).toEqual([false, false])
    s.built.push(BENCH)
    expect([rig.stands(s, 'bike'), rig.stands(s, 'moto'), rig.opens(s, 'bike')]).toEqual([true, false, true])
    expect([rig.opens({ ...s, zone: 1 }, 'bike'), rig.opens({ ...s, wave: 1 }, 'bike')]).toEqual([false, false])
    s.built.push({ t: 'garage', x: 0, z: 0, rot: 0 })
    expect(rig.stands(s, 'moto')).toBe(true)
    s.built.push(bike(), moto())
    expect(rig.KINDS.map((k: string) => rig.stands(s, k))).toEqual([false, false, false])
  })

  it('wants the frame first, and everything else as it pleases him', () => {
    const s = game({ built: [BENCH], chest: [...things('bike'), ...Array(10).fill(null)] })
    for (const p of rig.list('bike').slice(1)) expect(rig.no(s, 'bike', p), p).toBe('Сначала рама')
    expect(rig.ready(s, 'bike')).toEqual(['bikeframe'])
    expect(rig.put(s, 'bike', 'chain')).toBe(0)
    expect(rig.put(s, 'bike', 'bikeframe')).toBe(1)
    expect(rig.ready(s, 'bike').sort()).toEqual(rig.list('bike').slice(1).sort())
    // The last two turns of tape go around the grips.
    for (let i = 0; i < 8; i++) expect(rig.put(s, 'bike', 'tape')).toBe(i + 1)
    expect([rig.no(s, 'bike', 'tape'), rig.put(s, 'bike', 'tape')]).toEqual(['Сначала руль', 0])
    rig.put(s, 'bike', 'bikebar')
    expect([rig.put(s, 'bike', 'tape'), rig.put(s, 'bike', 'tape'), rig.put(s, 'bike', 'tape')]).toEqual([9, 10, 0])
    expect(rig.no(s, 'bike', 'tape')).toBe('Уже стоит')
  })

  it('takes what he puts on from the shelves and from the backpack, and never more than there is', () => {
    const s = game({ built: [BENCH], chest: [{ k: 'wheel', n: 1 }, { k: 'bolts', n: 3 }, ...Array(13).fill(null)] })
    s.bag[0] = { k: 'bikeframe', n: 1 }
    s.bag[1] = { k: 'wheel', n: 1 }
    rig.put(s, 'bike', 'bikeframe')
    expect(cycle.own(s, 'bikeframe')).toBe(0)
    expect([rig.put(s, 'bike', 'wheel'), rig.put(s, 'bike', 'wheel'), rig.put(s, 'bike', 'wheel')]).toEqual([1, 2, 0])
    expect(cycle.own(s, 'wheel')).toBe(0)
    for (let i = 1; i < 4; i++) expect(rig.put(s, 'bike', 'bolts')).toBe(i)
    expect([rig.put(s, 'bike', 'bolts'), rig.on(s, 'bike', 'bolts'), rig.have(s, 'bike', 'bolts')]).toEqual([0, 3, 0])
    expect(rig.missing(s, 'bike')).toEqual([['chain', 1], ['bikebar', 1], ['bikeseat', 1], ['pedals', 1], ['carrier', 1], ['bolts', 2], ['tape', 10], ['ingot', 5]])
    expect(rig.progress(s, 'bike')).toBe('2 из 10')
    // What is on the stand counts as found, and nobody finds it a second time.
    expect(cycle.lack(s)).toEqual(['chain', 'bikebar', 'bikeseat'])
  })

  it('tells the pinned recipe only what is not complete on the stand yet, and counts like the tiles do', () => {
    const s = game({ built: [BENCH], rig: { bike: { bikeframe: 1, wheel: 1, bolts: 2 } }, chest: [{ k: 'wheel', n: 1 }, { k: 'bolts', n: 1 }, ...Array(13).fill(null)] })
    expect(pins.toggle(s, 'build:bike')).toBe(true)
    const p = pins.pinned(s)
    expect(p.need.some(([k]: string[]) => k === 'bikeframe')).toBe(false)
    // One wheel is on, the other one lies at home. Two nuts are on, one lies there, two are missing.
    expect(p.need.find(([k]: string[]) => k === 'wheel')).toEqual(['wheel', 2, 2])
    expect(p.need.find(([k]: string[]) => k === 'bolts')).toEqual(['bolts', 3, 5])
    // Whatever he puts on, the number on his screen does not fall.
    rig.put(s, 'bike', 'bolts')
    expect(pins.pinned(s).need.find(([k]: string[]) => k === 'bolts')).toEqual(['bolts', 3, 5])
    expect(p.lack.map(([k, has, n]: [string, number, number]) => [k, n - has])).toEqual(expect.arrayContaining(rig.missing(s, 'bike')))
    expect(p.lack.length).toBe(rig.missing(s, 'bike').length)
    s.built.push(bike())
    expect(pins.done(s)).toBe(BUILDS.bike.name)
  })

  it('leaves the parts of the motorcycle that are on it where they are: none of them lies out there again', async () => {
    // @ts-ignore: plain JS game module
    const wheels = await import('../../sever/wheels.js')
    const s = game({ built: [{ t: 'garage', x: 0, z: 0, rot: 0 }], rig: { moto: { frame: 1, tyre: 1 } } })
    // On an outing on which it lies in its place at all, that is luck now.
    const lies = (k: string) => { let trips = 1; while (!wheels.lucky({ trips }, k)) trips++; return wheels.lies({ ...s, trips }, k) }
    expect([lies('frame'), lies('tyre'), lies('block'), wheels.got(s)]).toEqual([false, true, true, 2])
    s.bag[0] = { k: 'tyre', n: 1 }
    expect([lies('tyre'), wheels.got(s)]).toEqual([false, 3])
  })

  it('puts the parts of the car into the car, all four wheels at once, and says in few words what is in the way', () => {
    const s = game({ chest: [{ k: 'bigwheel', n: 3 }, { k: 'v8', n: 1 }, ...Array(13).fill(null)] })
    expect(rig.no(s, 'grom', 'v8')).toBe('Сначала постройте гараж с воротами')
    Object.assign(s, { folk: { mechanic: { l: 1 } } })
    s.built.push({ t: 'garage', x: 0, z: 0, rot: 0, grade: 2 }, { t: 'carbay', x: 0, z: 0, rot: 0, car: 1 })
    expect(rig.no(s, 'grom', 'v8')).toBe('Нужна схема двигателя из бункера')
    expect(rig.no(s, 'grom', 'bigwheel')).toBe('Колёса: Глубокий рудник')
    s.chest[0].n = 4
    expect([rig.put(s, 'grom', 'bigwheel'), s.grom.on, cycle.own(s, 'bigwheel')]).toEqual([1, { bigwheel: 1 }, 0])
    expect(rig.missing(s, 'grom').map(([k]: string[]) => k)).toEqual(['radiator', 'gearbox', 'pump', 'battery'])
  })

  it('says everything in one line of his phone', () => {
    const s = game({ built: [BENCH] })
    for (const k of rig.KINDS) for (const p of rig.list(k)) { fits(rig.whence(k, p)); fits(rig.WORD[p]); fits(ITEMS[p].name); fits(rig.no(s, k, p)) }
    for (const k of ['bike', 'moto']) { fits(rig.label(s, k)); fits(rig.no({ ...s, zone: 1 }, k, rig.list(k)[0])); fits(rig.no({ ...s, wave: 1 }, k, rig.list(k)[0])) }
    for (const t of [rig.DONE, ...Object.values(cycle.SAYS).flat() as string[], cycle.WRECK]) fits(t)
    for (const f of ['rigview.js', 'rig.js']) for (const [t] of readFileSync(resolve(process.cwd(), 'sever', f), 'utf8').matchAll(/"[А-ЯЁ][^"]*"/g)) if (![rig.NEWS, rig.LAID].includes(t.slice(1, -1))) fits(t.slice(1, -1)) // Those two stand on a card with room for them.
  })
})

describe('Sever old bicycles', () => {
  it('lie about in the woods and in the quarry, two or three of them, as long as he needs one', () => {
    const count = (more: object, zone: number) => Array.from({ length: 60 }, (_, i) => { const s = game({ trips: i, time: i * 13, built: [BENCH], ...more }); cycle.depart(s, zone); return s.cycle.wrecks })
    const some = { rig: { bike: { bikeframe: 1 } } }
    for (const zone of [1, 2]) {
      const all = count(some, zone)
      expect(new Set(all.map((l) => l.length))).toEqual(new Set([2, 3]))
      // No two on one map look alike.
      for (const l of all) expect(new Set(l.map((w: any) => w.look)).size).toBe(l.length)
    }
    // Not before he has a bench, not farther out, and not for somebody who has it.
    for (const l of [...count({ ...some, built: [] }, 1), ...count(some, 3), ...count({ built: [BENCH, bike()] }, 1)]) expect(l).toEqual([])
    // As long as he has no frame there is only that one, in every pine wood.
    for (const l of count({}, 1)) expect(l).toMatchObject([{ frame: true, zone: 1, got: '' }])
    expect(count({}, 2).flat()).toEqual([])
  })

  it('give the frame always, and never two rare parts in one trip', () => {
    const s = game({ built: [BENCH] })
    cycle.depart(s, 1)
    s.zone = 1
    expect(cycle.loot(s, s.cycle.wrecks[0])).toBe('bikeframe')
    s.bag[0] = { k: 'bikeframe', n: 1 }
    expect(cycle.news(s)).toMatchObject({ k: 'bikeframe', sum: 1 })
    // Of this trip he has had his share: what else he searches gives small things at best.
    for (let seed = 0; seed < 60; seed++) expect(cycle.PARTS).not.toContain(cycle.loot(s, { zone: 1, seed, look: 0, got: '' }))
    expect(cycle.chance(s, Array(10).fill(null), () => 0)).toBeNull()
  })

  it('give a nut or a bit of tape only as long as his bicycle needs that', () => {
    const got = (more: object) => new Set(Array.from({ length: 200 }, (_, seed) => cycle.loot(game({ zone: 1, trips: 5, built: [BENCH], cycle: { ...(inv.fresh() as any).cycle, day: 5 }, ...more }), { zone: 1, seed, look: 0, got: '' })))
    expect([...got({ rig: { bike: { bikeframe: 1 } } })].sort()).toEqual(['', 'bolts', 'tape'])
    expect([...got({ rig: { bike: { bikeframe: 1, bolts: 5 } }, chest: [{ k: 'tape', n: 10 }] })]).toEqual([''])
  })

  it('take ten to fourteen trips for everything: three hundred players', () => {
    const trips: number[] = [], frames: number[] = []
    let both = 0, empty = 0, searched = 0, bikes = 0, boxes = 0
    for (let i = 0; i < 300; i++) {
      const r = dice(i * 77 + 5), s = game({ time: i * 31, trips: 6, built: [BENCH] })
      let n = 0, had = 0
      while (cycle.lack(s).length) {
        const frame = cycle.lack(s)[0] === 'bikeframe', zone = frame || r() < 0.6 ? 1 : 2
        let rare = 0
        n++
        s.trips++
        s.time += 200 + r() * 300
        cycle.depart(s, zone)
        s.zone = zone
        // Of the old bicycles and of the boxes he finds and searches two out of three, one after the other as they come.
        for (const w of [...s.cycle.wrecks, null, null, null, null].sort(() => r() - 0.5)) {
          if (r() > (w?.frame ? 0.92 : 2 / 3)) continue
          const list = Array(10).fill(null), k = w ? cycle.loot(s, w) : cycle.chance(s, list, r)
          if (w && !w.frame) { searched++; if (!k) empty++ }
          if (!k) continue
          s.bag[had++] = { k, n: 1 }
          if (cycle.PARTS.includes(k)) { rare++; if (!w?.frame) { if (w) bikes++; else boxes++ } }
          if (cycle.news(s)?.k === 'bikeframe') frames.push(n)
        }
        if (rare > 1) both++
        s.zone = 0
        expect(n).toBeLessThan(60)
      }
      trips.push(n)
    }
    trips.sort((a, b) => a - b)
    const at = (p: number) => trips[Math.floor(300 * p)], shown = [0.05, 0.25, 0.5, 0.75, 0.95].map(at).join(' ') + ', at most ' + trips.at(-1)
    expect(at(0.5), shown).toBeGreaterThanOrEqual(10)
    expect(at(0.5), shown).toBeLessThanOrEqual(13)
    expect(at(0.75), shown).toBeLessThanOrEqual(14)
    expect(at(0.95), shown).toBeLessThan(19)
    expect(trips.at(-1), shown).toBeLessThan(28)
    expect(both).toBe(0)
    // Whoever goes to a pine wood has the frame within two trips.
    expect(frames.filter((n) => n <= 2).length / 300).toBeGreaterThan(0.97)
    // A good half of them are empty, and the boxes come second.
    expect(empty / searched).toBeGreaterThan(0.5)
    expect(empty / searched).toBeLessThan(0.62)
    expect(bikes).toBeGreaterThan(boxes * 3)
  })
})

describe('Sever rig, older games', () => {
  const at = (k: string) => STEPS.findIndex((v: any) => v.tasks.some((t: any) => t.key === k))

  it('find every task where it was: the chapter about the bicycle still has two steps', () => {
    // The first task of every step of the version before, by its number. A running game knows its place only by that.
    const WAS = ['open:truck', 'equip:weapon', 'kill', 'get:berry', 'eat', 'house', 'open:chest', 'get:stone', 'craft:axe', 'cut:tree', 'craft:pick', 'cut:rock', 'craft:knife', 'zone:1', 'once:gate', 'kill:deer', 'roast', 'craft:spear', 'kill:1', 'clear:bor', 'get:iron', 'build:bench', 'build:furnace', 'craft:ingot', 'craft:machete', 'own:wheel', 'build:bike', 'craft:crowbar', 'once:saddle', 'with:out', 'with:home', 'with:place', 'with:order', 'kill:boss', 'get:coal', 'craft:steel', 'build:gunbench', 'craft:pistol', 'own:frame', 'build:garage', 'with:mechanic', 'build:fort', 'up', 'build:siren', 'horde', 'build:radio', 'signal', 'wave']
    expect(STEPS.map((v: any) => v.tasks[0].key)).toEqual(WAS.map((k) => (k === 'own:wheel' ? 'own:bikeframe' : k)))
    for (let step = 0; step < STEPS.length; step++) expect(again(game({ step })).step).toBe(step)
  })

  it('keep a bicycle and a motorcycle that stand already, with all that lies in them', () => {
    const b = { ...bike(), store: [{ k: 'iron', n: 6 }, ...Array(14).fill(null)] }, s = again({ ...game({ step: 30, built: [BENCH, b, moto()] }), rig: undefined })
    expect([s.built.filter((v: any) => ['bike', 'moto'].includes(v.t)).length, s.built.find((v: any) => v.t === 'bike').store[0], s.rig, cycle.lack(s)]).toEqual([2, { k: 'iron', n: 6 }, {}, []])
    expect([rig.stands(s, 'bike'), rig.whole(s, 'bike'), cycle.news(s), cycle.errand(s)]).toEqual([false, true, null, null])
  })

  it('are told once how it goes now, if they were in the middle of it', () => {
    const { rig: _r, ...old } = game({ step: at('build:bike'), built: [BENCH] })
    const s = again(old)
    expect(s.news).toEqual({ rig: true })
    expect(rig.NEWS).not.toMatch(/[\u2013\u2014!]/)
    // The game tells it and forgets it, see news() in game.js.
    delete s.news
    expect(again(s).news).toBeUndefined()
    // Not somebody who has not come so far yet, who has it already, or who begins anew.
    for (const more of [{ step: at('own:bikeframe') - 1 }, { step: at('craft:crowbar'), built: [BENCH, bike()] }]) expect(again({ ...old, ...more }).news, JSON.stringify(more)).toBeUndefined()
    expect(again(inv.fresh()).news).toBeUndefined()
  })

  it('count what he has collected, and lose nothing of it', () => {
    // Two wheels and a chain, in the middle of the chapter, in both of its steps.
    for (const step of [at('own:bikeframe'), at('build:bike')]) {
      const { rig: _r, ...old } = game({ step, built: [BENCH], chest: [{ k: 'wheel', n: 2 }, { k: 'chain', n: 1 }, { k: 'ingot', n: 6 }, ...Array(12).fill(null)] })
      Object.assign(old.cycle, { had: { wheel: 2, chain: 1, bike: false }, wreck: { zone: 1, seed: 5, cart: true, got: '' }, wrecks: undefined })
      const s = again(old)
      // That was all that was asked for before: the frame lies at home for him, and he is told so.
      expect([s.step, cycle.own(s, 'wheel'), cycle.own(s, 'chain'), cycle.own(s, 'bikeframe'), cycle.lack(s)]).toEqual([step, 2, 1, 1, ['bikebar', 'bikeseat']])
      expect([s.rig, cycle.news(s), rig.missing(s, 'bike').length, s.news]).toEqual([{}, null, 6, { rig: 'laid' }])
      expect(rig.LAID).not.toMatch(/[\u2013\u2014!]/)
      // The one that lay there is one of the old bicycles now.
      expect(s.cycle.wrecks).toEqual([{ zone: 1, seed: 5, look: 0, got: '' }])
      expect(JSON.stringify(again(s))).toBe(JSON.stringify(s))
    }
  })

  it('and damaged ones: nonsense disappears, and nothing hangs on a stand without its frame', () => {
    for (const v of [5, 'x', [], null, { bike: 7 }, { bike: { wheel: 'a', chain: -3 } }, { car: { v8: 1 } }]) expect(again({ ...game({ built: [BENCH] }), rig: v }).rig, JSON.stringify(v)).toEqual({})
    expect(again({ ...game({ built: [BENCH] }), rig: { bike: { bikeframe: 9, wheel: 5, bolts: 2.7, gold: 4 } } }).rig).toEqual({ bike: { bikeframe: 1, wheel: 2, bolts: 2 } })
    const s = again({ ...game({ built: [BENCH] }), rig: { bike: { wheel: 2, tape: 1 } } })
    expect([s.rig, cycle.own(s, 'wheel'), cycle.own(s, 'tape')]).toEqual([{}, 2, 1])
    // Whoever has built it has nothing on a stand any more.
    expect(again({ ...game({ built: [BENCH, bike()] }), rig: { bike: { bikeframe: 1 } } }).rig).toEqual({})
  })
})

describe('Sever rig in the game', () => {
  let g: any, s: any
  const at = (k: string) => STEPS.findIndex((v: any) => v.tasks.some((t: any) => t.key === k))
  const DT = 1 / 30, empty = () => { g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()) }, run = (seconds: number) => { for (let t = 0; t < seconds - 1e-9; t += DT) { empty(); g.update(DT) } }
  const $ = (q: string) => document.querySelector(q) as HTMLElement, look = (seconds: number) => { for (let t = 0; t < seconds && g.rigs.on; t += DT) g.rigs.now.step(DT) }, rack = (k = 'bike') => g.world.objects.find((o: any) => o.t === 'rig' && o.k === k)
  // His thumb: a tap on a tile, and whatever the picture asks him to do then.
  const tap = (p: string) => { for (const type of ['pointerdown', 'pointerup']) $('#rig').dispatchEvent(Object.assign(new Event(type, { bubbles: true }), { pointerId: 9, clientX: 9, clientY: 9 })); $('#rig [data-p="' + p + '"]').click() }
  const put = (p: string) => { tap(p); look(0.8); g.rigs.now?.thumb(); look(0.7) }

  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const play = await import('../../sever/game.js')
    await play.ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  }, 60000)
  beforeEach(() => {
    if (g.rigs.on) g.rigs.close()
    if (g.panel.mode) g.panel.close(true)
    document.querySelectorAll('.brought').forEach((e) => e.remove())
    Object.assign(s, { zone: 0, x: 2, z: 4, hp: 100, food: 100, water: 100, step: at('own:bikeframe'), base: {}, wave: 0, rig: {}, pin: null, track: 'main', folk: {}, riding: '' })
    Object.assign(s.count, { 'equip:weapon': 1, kill: 9, 'kill:home': 1, house: 1, 'once:roll': 1, 'once:gate': 1, 'open:chest': 1, 'open:truck': 1, 'build:bike': 0, 'once:saddle': 0 })
    s.bag.fill(null)
    s.chest = Array(15).fill(null)
    s.built.length = 0
    s.built.push({ t: 'bench', x: -6.9, z: -8.1, rot: 0 })
    s.cycle = { ...(inv.fresh() as any).cycle }
    s.grom.on = {}
    g.load()
    empty()
    g.changed()
  })
  const give = (...list: [string, number][]) => { for (const [k, n] of list) s.chest.push({ k, n }); g.changed() }

  it('goes from the empty stand to the first ride: the frame, everything else, and then he sits on it', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    // The stand is there with the bench, and the mark leads into the wood for the frame.
    expect([rack().label, rack().sub, g.goal().zone]).toEqual(['Подставка для велосипеда', 'деталей: 0 из 10', 1])
    give(['bikeframe', 1])
    expect([rack().label, g.goal().at === rack(), s.step]).toEqual(['Поставить раму', true, at('own:bikeframe')])
    Object.assign(s, { x: rack().x - 1.2, z: rack().z })
    expect(g.nearest()).toBe(rack())
    g.use(rack())
    expect([g.rigs.on, g.paused, document.body.classList.contains('rigging')]).toEqual([true, true, true])
    put('bikeframe')
    expect(s.rig).toEqual({ bike: { bikeframe: 1 } })
    // The X in the middle: everything stays as it is, and the story goes on.
    $('#rig .shut').click()
    expect([g.rigs.on, g.paused, $('#rig'), s.rig, s.step]).toEqual([false, false, null, { bike: { bikeframe: 1 } }, at('build:bike')])
    expect([rack().label, rack().sub]).toEqual(['Собирать велосипед', 'деталей: 1 из 10'])
    // Whatever he finds goes on, in any order.
    give(['wheel', 2], ['chain', 1], ['bikebar', 1], ['bikeseat', 1], ['pedals', 1], ['carrier', 1], ['bolts', 2], ['tape', 10], ['ingot', 5])
    g.use(rack())
    // Nuts, tape and iron with one tap, as many as he has. Everything else piece by piece.
    for (const [p, n] of [['bolts', 2], ['chain', 1], ['wheel', 2], ['bikebar', 1], ['tape', 10], ['carrier', 1], ['pedals', 1], ['ingot', 5], ['bikeseat', 1]] as [string, number][]) {
      if (['bolts', 'tape', 'ingot'].includes(p)) { put(p); expect(rig.on(s, 'bike', p), p).toBe(n) } else for (let i = 0; i < n; i++) { put(p); expect(rig.on(s, 'bike', p), p).toBe(i + 1) }
    }
    expect([g.rigs.now.phase, s.built.some((b: any) => b.t === 'bike')]).toEqual(['work', false])
    expect(rig.missing(s, 'bike')).toEqual([['bolts', 3]])
    give(['bolts', 5])
    put('bolts')
    // The last one: it is his at once, also if the page went away now.
    expect(s.built.find((b: any) => b.t === 'bike').store.length).toBe(15)
    expect([s.rig, s.count['build:bike'], cycle.own(s, 'bolts')]).toEqual([{}, 1, 2])
    look(1.2)
    expect([g.rigs.now.phase, $('#rig .won').textContent]).toEqual(['won', rig.DONE])
    look(6)
    expect([g.rigs.on, rack(), s.step]).toEqual([false, undefined, at('craft:crowbar')])
    // It drops onto its wheels before his eyes, and he sits on it.
    for (let t = 0; t < 4; t += DT) g.animate(DT)
    const o = g.world.objects.find((v: any) => v.t === 'bike')
    expect([o.g.visible, Math.hypot(o.x - s.x, o.z - s.z) < 2.2]).toEqual([true, true])
    vi.runOnlyPendingTimers()
    vi.useRealTimers()
    run(0.2)
    const h = g.nearest()
    expect([h.t, h.label]).toEqual(['saddle', 'Сесть на велосипед'])
    g.use(h)
    run(1.2)
    expect(s.riding).toBe('bike')
  }, 60000)

  it('puts on every single part: what was a pale shape is a real thing then', () => {
    s.built.push({ t: 'garage', x: 13.6, z: -1.4, rot: 0 })
    g.load()
    empty()
    for (const k of ['bike', 'moto']) {
      s.rig = {}
      s.chest = [...things(k), ...Array(10).fill(null)]
      g.changed()
      expect(g.rigs.open(k)).toBe(true)
      const { pieces } = g.rigs.now, sum = Object.values(rig.needs(k)).reduce((a: number, n) => a + (n as number), 0)
      expect(pieces.length).toBe(sum)
      for (const q of pieces) expect([q.real.visible, q.ghost.visible, q.real.children.length > 0], q.k).toEqual([false, true, true])
      const order = rig.list(k)
      for (const p of order) for (let i = 0; i < rig.needs(k)[p]; i++) { if (p === order.at(-1) && i === rig.needs(k)[p] - 1) break; put(p); look(1); const q = pieces.find((v: any) => v.k === p && v.n === i + 1); expect([q.real.visible, q.ghost.visible, q.job], p + i).toEqual([true, false, null]); expect(q.g.position.distanceTo(q.local)).toBeLessThan(0.01) }
      g.rigs.close()
      expect(g.rigs.on).toBe(false)
    }
  }, 60000)

  it('says where a dark one is to be had, and leads to the bench for what he can make', () => {
    s.rig = { bike: { bikeframe: 1 } }
    g.changed()
    g.rigs.open('bike')
    tap('chain')
    expect([g.rigs.now.told, $('#rig .line button').hidden]).toEqual(['Цепь: старые велосипеды в бору и карьере', true])
    tap('pedals')
    expect([g.rigs.now.told, $('#rig .line button').hidden]).toEqual(['Педали: делают на верстаке', false])
    $('#rig .line button').click()
    expect([g.rigs.on, g.panel.mode, $('.window .plan h2')?.textContent]).toEqual([false, 'craft', ITEMS.pedals.name])
    g.panel.close(true)
  })

  it('opens from the windows of bench and garage as well, and comes back to them', () => {
    s.rig = { bike: { bikeframe: 1 } }
    g.changed()
    g.panel.open('craft', { tab: 'bench', recipe: 'bike' })
    expect(document.querySelectorAll('.plan.rig .tiles button').length).toBe(10)
    $('[data-op="rig:bike"]').click()
    expect(g.rigs.on).toBe(true)
    g.rigs.close()
    expect([g.rigs.on, g.panel.mode]).toEqual([false, 'craft'])
    g.panel.close(true)
    expect(g.paused).toBe(false)
  })

  it('turns under one finger all around, tips only a little, and lets a finger that opened it do nothing else', () => {
    s.rig = { bike: { bikeframe: 1 } }
    give(['tape', 1])
    g.rigs.open('bike')
    // The click of the finger that was still on the glass.
    $('#rig [data-p="tape"]').click()
    expect(rig.on(s, 'bike', 'tape')).toBe(0)
    look(3)
    const el = $('#rig'), ev = (type: string, x: number, y: number) => el.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), { pointerId: 5, clientX: x, clientY: y, button: 0, pointerType: 'touch' })), yaw = g.rigs.now.eye.yaw
    ev('pointerdown', 40, 120)
    for (let x = 40; x <= 700; x += 20) { ev('pointermove', x, 120); look(0.03) }
    ev('pointerup', 700, 120)
    expect(Math.abs(g.rigs.now.eye.yaw - yaw)).toBeGreaterThan(Math.PI * 1.7)
    for (const y of [900, -900]) { ev('pointerdown', 300, 100); for (let i = 0; i <= 10; i++) { ev('pointermove', 300, 100 + (y * i) / 10); look(0.03) } ev('pointerup', 300, 100 + y); expect(g.rigs.now.eye.pitch).toBeGreaterThanOrEqual(-0.07); expect(g.rigs.now.eye.pitch).toBeLessThanOrEqual(0.73) }
    g.rigs.close()
  })

  it('lets him pull a part out of the tray with his finger, and takes a thumb that has slipped for a tap', () => {
    s.rig = { bike: { bikeframe: 1 } }
    give(['wheel', 2], ['chain', 1], ['bolts', 4])
    g.rigs.open('bike')
    look(1)
    // The tray is the lowest part of the glass.
    const nav = $('#rig nav'), box = { left: 0, right: 700, top: 300, bottom: 370, width: 700, height: 70, x: 0, y: 300 } as DOMRect
    nav.getBoundingClientRect = () => box
    const tile = (p: string) => $('#rig nav [data-p="' + p + '"]'), real = (p: string) => g.rigs.now.pieces.find((q: any) => q.k === p && (q.job || !q.in))
    const ev = (el: HTMLElement, type: string, x: number, y: number) => el.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, detail: 1 }), { pointerId: 7, pointerType: 'touch' }))
    const pull = (p: string, x: number, y: number) => { ev(tile(p), 'pointerdown', 200, 330); for (let i = 1; i <= 8; i++) { ev(tile(p), 'pointermove', 200 + ((x - 200) * i) / 8, 330 + ((y - 330) * i) / 8); look(0.04) } }
    pull('wheel', 380, 160)
    // It hangs on his finger, nothing is taken yet, and its place glows.
    const q = real('wheel')
    expect([q.real.visible, q.ghost.visible, q.ghost.parent !== q.g, rig.on(s, 'bike', 'wheel')]).toEqual([true, true, true, 0])
    ev(tile('wheel'), 'pointerup', 380, 160)
    expect(rig.on(s, 'bike', 'wheel')).toBe(1)
    look(1.2)
    // It sits: no second push is asked for.
    expect([q.in, q.job, q.ghost.visible, q.ghost.parent === q.g, q.g.position.distanceTo(q.local) < 1e-6]).toEqual([true, null, false, true, true])
    // Back over the tray: nothing has happened.
    pull('wheel', 380, 160)
    ev(tile('wheel'), 'pointermove', 300, 340)
    ev(tile('wheel'), 'pointerup', 300, 340)
    look(0.6)
    expect([rig.on(s, 'bike', 'wheel'), rig.have(s, 'bike', 'wheel'), g.rigs.now.pieces.filter((v: any) => v.k === 'wheel' && v.in).length]).toEqual([1, 1, 1])
    // The thumb slips on the tile, and the click that follows is the same tap: one wheel, not two.
    ev(tile('wheel'), 'pointerdown', 200, 330)
    ev(tile('wheel'), 'pointermove', 212, 322)
    ev(tile('wheel'), 'pointerup', 212, 322)
    ev(tile('wheel'), 'click', 212, 322)
    expect(rig.on(s, 'bike', 'wheel')).toBe(2)
    look(0.8); g.rigs.now.thumb(); look(0.7)
    // The other thumb rests on the picture: the tap counts as well.
    $('#rig').dispatchEvent(Object.assign(new MouseEvent('pointerdown', { bubbles: true, clientX: 90, clientY: 120 }), { pointerId: 1 }))
    ev(tile('bolts'), 'pointerdown', 260, 330); ev(tile('bolts'), 'pointerup', 260, 330)
    expect(rig.on(s, 'bike', 'bolts')).toBe(4)
    $('#rig').dispatchEvent(Object.assign(new MouseEvent('pointerup', { bubbles: true, clientX: 90, clientY: 120 }), { pointerId: 1 }))
    look(3)
    give(['tape', 4])
    // All the tape with one pull. What he does not have cannot be pulled, and it says why.
    pull('tape', 380, 160); ev(tile('tape'), 'pointerup', 380, 160); look(3)
    expect(rig.on(s, 'bike', 'tape')).toBe(4)
    pull('bikeseat', 380, 160); ev(tile('bikeseat'), 'pointerup', 380, 160)
    expect([rig.on(s, 'bike', 'bikeseat'), g.rigs.now.told]).toEqual([0, rig.whence('bike', 'bikeseat')])
    // The X while it hangs on his finger: it is still his.
    pull('chain', 380, 160)
    $('#rig .shut').click()
    expect([g.rigs.on, rig.on(s, 'bike', 'chain'), cycle.own(s, 'chain')]).toEqual([false, 0, 1])
  })

  it('puts what he leaves hanging in by itself, or with any tap, and ends only when he has seen it', () => {
    const FULL = { bikeframe: 1, wheel: 1, chain: 1, bikebar: 1, bikeseat: 1, pedals: 1, carrier: 1, bolts: 5, tape: 10, ingot: 5 }
    s.rig = { bike: { ...FULL } }
    give(['wheel', 1])
    g.rigs.open('bike')
    look(1)
    const el = $('#rig'), ev = (type: string, x: number, y: number) => el.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), { pointerId: 5, clientX: x, clientY: y, button: 0, pointerType: 'touch' }))
    // The last wheel: he takes his hands off, and it still goes in.
    tap('wheel')
    look(1)
    expect([g.rigs.now.held, g.rigs.now.phase]).toEqual(['wheel', 'last'])
    look(4.6)
    expect([g.rigs.now.held, g.rigs.now.phase]).toEqual([null, 'won'])
    // A tap too many in the first moment ends nothing, a finger turns it, and as long as it turns the picture stays.
    ev('pointerdown', 300, 120); ev('pointerup', 300, 120)
    look(0.7)
    expect([g.rigs.on, g.rigs.now?.phase, $('#rig .won').hidden]).toEqual([true, 'won', false])
    const yaw = g.rigs.now.eye.yaw
    ev('pointerdown', 200, 120)
    for (let i = 1; i <= 160; i++) { ev('pointermove', 200 + (i % 2 ? 60 : 0) + i, 120); look(DT) }
    expect([g.rigs.on, Math.abs(g.rigs.now.eye.yaw - yaw) > 0.3]).toEqual([true, true])
    ev('pointerup', 300, 120)
    look(0.1)
    ev('pointerdown', 300, 120); ev('pointerup', 300, 120)
    look(1.2)
    expect(g.rigs.on).toBe(false)
    expect(s.built.some((b: any) => b.t === 'bike')).toBe(true)
  })

  it('takes a tap on the glass for a push, and a short push is enough', () => {
    s.rig = { bike: { bikeframe: 1 } }
    give(['wheel', 2])
    g.rigs.open('bike')
    look(1)
    const el = $('#rig'), ev = (type: string, x: number, y: number) => el.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), { pointerId: 5, clientX: x, clientY: y, button: 0, pointerType: 'touch' }))
    tap('wheel'); look(0.8)
    expect(g.rigs.now.held).toBe('wheel')
    ev('pointerdown', 300, 160); ev('pointerup', 300, 160)
    look(0.4)
    expect(g.rigs.now.held).toBe(null)
    tap('wheel'); look(0.8)
    ev('pointerdown', 300, 200)
    for (let i = 1; i <= 8; i++) { ev('pointermove', 300, 200 - i * 5); look(DT) }
    ev('pointerup', 300, 160)
    look(0.5)
    expect([g.rigs.now.held, rig.on(s, 'bike', 'wheel')]).toEqual([null, 2])
    g.rigs.close()
  })

  it('makes the pedals and the carrier only once, and leads him to the furnace and the bench before he goes out again', () => {
    s.step = at('build:bike')
    s.rig = { bike: { bikeframe: 1 } }
    s.built.push({ t: 'furnace', x: -11.9, z: -3.4, rot: 0 })
    g.load()
    empty()
    const mark = () => { const m = g.goal(); return [m.zone, m.at?.t, m.k].filter((v) => v !== undefined) }
    // Nothing lies at home: out for the wheels.
    expect(mark()[0]).toBe(1)
    // Two bars and two nuts are pedals.
    give(['ingot', 2], ['bolts', 2])
    expect(mark()).toEqual(['bench', 'pedals'])
    s.chest.length = 0
    give(['pedals', 1])
    expect([inv.hasOne(s, 'pedals'), mark()]).toEqual([true, ['rig']])
    g.rigs.open('bike'); look(1); put('pedals'); g.rigs.close()
    expect([rig.on(s, 'bike', 'pedals'), inv.hasOne(s, 'pedals'), inv.hasOne(s, 'carrier')]).toEqual([1, true, false])
    s.rig = {}
    s.built.push(bike())
    expect([inv.hasOne(s, 'pedals'), inv.hasOne(s, 'carrier')]).toEqual([true, true])
  })
})
