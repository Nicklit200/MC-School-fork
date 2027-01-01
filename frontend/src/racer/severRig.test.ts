import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as rig from '../../sever/rig.js'
// @ts-ignore: plain JS game module
import * as cycle from '../../sever/cycle.js'
// @ts-ignore: plain JS game module
import { total } from '../../sever/nodes.js'
// @ts-ignore: plain JS game module
import * as pins from '../../sever/pins.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { BUILDS, ITEMS, RECIPES, STAYS, STEPS } from '../../sever/data.js'
// @ts-ignore: three comes without types
import { Raycaster, Vector3 } from 'three'
// @ts-ignore: plain JS game module
import { START, sync } from '../../sever/estate.js'
import { finger } from './severFinger'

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
    // The other two are put together node by node, see severNodes.test.ts.
    expect([BUILDS.moto.cost, rig.needs('grom')]).toEqual([total('moto'), total('grom')])
  })

  it('has its place from the moment the bench or the garage is there, until the thing itself stands', () => {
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

  it('puts nuts, tape and iron on by the spot: fourteen pulls for the whole bicycle, whatever he has', () => {
    const s = game({ built: [BENCH], chest: [...things('bike'), ...Array(10).fill(null)] })
    // Nothing holds without the frame, and of a thing he does not have nothing goes on.
    expect([rig.lot(s, 'bike', 'bolts'), rig.spot(s, 'bike', 'bolts'), rig.lot(s, 'bike', 'bikeframe')]).toEqual([0, 4, 1])
    let pulls = 0
    const lots: Record<string, number[]> = {}
    for (const p of rig.list('bike')) for (let n; (n = rig.lot(s, 'bike', p)); pulls++) { (lots[p] ??= []).push(n); for (let i = 0; i < n; i++) expect(rig.put(s, 'bike', p), p).toBeGreaterThan(0) }
    expect(lots).toEqual({ bikeframe: [1], wheel: [1, 1], chain: [1], bikebar: [1], bikeseat: [1], pedals: [1], carrier: [1], bolts: [4, 1], tape: [8, 2], ingot: [2, 3] })
    expect([pulls, rig.full(s, 'bike')]).toEqual([14, true])
    // With fewer than belong there it takes as many as there are, and the next pull fills up the same spot.
    const few = game({ built: [BENCH], rig: { bike: { bikeframe: 1 } }, chest: [{ k: 'bolts', n: 3 }, ...Array(10).fill(null)] })
    expect(rig.lot(few, 'bike', 'bolts')).toBe(3)
    for (let i = 0; i < 3; i++) rig.put(few, 'bike', 'bolts')
    few.chest[1] = { k: 'bolts', n: 7 }
    expect([rig.spot(few, 'bike', 'bolts'), rig.lot(few, 'bike', 'bolts')]).toEqual([1, 1])
    // The last turns of tape go around the grips: they wait for the handlebar.
    few.chest[2] = { k: 'tape', n: 10 }
    for (let i = rig.lot(few, 'bike', 'tape'); i--; ) rig.put(few, 'bike', 'tape')
    expect([rig.on(few, 'bike', 'tape'), rig.lot(few, 'bike', 'tape'), rig.good(few, 'bike', 'tape')]).toEqual([8, 0, 'wait'])
  })

  it('takes a thing out of the cell he has reached into, and only then from wherever else it lies', () => {
    const fresh = () => { const s = game({ built: [BENCH, { t: 'box', x: 3, z: 3, rot: 0, store: [{ k: 'bolts', n: 2 }] }], rig: { bike: { bikeframe: 1 } }, chest: [{ k: 'bolts', n: 2 }, { k: 'wheel', n: 1 }, ...Array(13).fill(null)] }); s.bag[1] = { k: 'bolts', n: 1 }; s.bag[4] = { k: 'bolts', n: 2 }; s.bag[2] = { k: 'apple', n: 3 }; return s }
    let s = fresh()
    const cells = () => [rig.within(s, 1, 'bolts'), rig.within(s, 4, 'bolts'), rig.within(s, 'home', 'bolts')]
    expect([cells(), rig.within(s, 2, 'bolts'), rig.within(s, 7, 'bolts')]).toEqual([[1, 2, 4], 0, 0])
    rig.put(s, 'bike', 'bolts', 4)
    expect(cells()).toEqual([1, 1, 4])
    // That cell is empty after the next one: then the shelves, then the rest of his backpack.
    for (let i = 0; i < 2; i++) rig.put(s, 'bike', 'bolts', 4)
    expect([cells(), s.bag[4]]).toEqual([[1, 0, 3], null])
    s = fresh()
    for (let i = 0; i < 5; i++) rig.put(s, 'bike', 'bolts', 'home')
    expect([cells().slice(0, 2).reduce((a, n) => a + n), cells()[2], rig.on(s, 'bike', 'bolts')]).toEqual([2, 0, 5])
    // Without a word about it the shelves come first, as everywhere at home.
    s = fresh()
    rig.put(s, 'bike', 'bolts')
    expect(cells()).toEqual([1, 2, 3])
    expect(s.bag[2]).toEqual({ k: 'apple', n: 3 })
  })

  it('knows of everything he carries what it is good for here', () => {
    const s = game({ built: [BENCH], chest: [{ k: 'bikeframe', n: 1 }, { k: 'wheel', n: 1 }, ...Array(13).fill(null)] })
    s.bag[0] = { k: 'chain', n: 1 }
    expect(['bikeframe', 'wheel', 'chain', 'apple', 'gasket'].map((p) => rig.good(s, 'bike', p))).toEqual(['fit', 'wait', 'wait', '', ''])
    rig.put(s, 'bike', 'bikeframe')
    expect(['bikeframe', 'wheel', 'chain', 'apple'].map((p) => rig.good(s, 'bike', p))).toEqual(['', 'fit', 'fit', ''])
    expect(rig.good({ ...s, wave: 1 }, 'bike', 'wheel')).toBe('wait')
    expect(rig.kindsOf('bike')).toEqual(rig.list('bike'))
    s.built.push(bike())
    expect(rig.good(s, 'bike', 'chain')).toBe('')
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

  it('says everything in one line of his phone', () => {
    const s = game({ built: [BENCH] })
    for (const k of rig.KINDS) for (const p of rig.list(k)) { fits(rig.whence(k, p)); fits(rig.WORD[p] || ITEMS[p].name); fits(ITEMS[p].name); fits(rig.no(s, k, p)) }
    for (const k of ['bike', 'moto']) { fits(rig.label(s, k)); fits(rig.no({ ...s, zone: 1 }, k, rig.list(k)[0])); fits(rig.no({ ...s, wave: 1 }, k, rig.list(k)[0])) }
    for (const t of [rig.DONE, ...Object.values(cycle.SAYS).flat() as string[], cycle.WRECK]) fits(t)
    for (const f of ['rigview.js', 'rigparts.js', 'rigbag.js', 'rignodes.js', 'rig.js']) for (const [t] of readFileSync(resolve(process.cwd(), 'sever', f), 'utf8').matchAll(/"[А-ЯЁ][^"]*"/g)) if (![rig.NEWS, rig.LAID, rig.KNOTS].includes(t.slice(1, -1))) fits(t.slice(1, -1)) // Those three stand on a card with room for them.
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
    expect(STEPS.map((v: any) => v.tasks[0].key)).toEqual(WAS.map((k) => (({ 'own:wheel': 'own:bikeframe', 'own:frame': 'bits:moto', 'once:saddle': 'zone:3' }) as any)[k] || k))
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
  let wall = 0
  const $ = (q: string) => document.querySelector(q) as HTMLElement, look = (seconds: number) => { for (let t = 0; t < seconds - 1e-9 && g.rigs.on; t += DT) { wall += DT; g.rigs.now.step(DT) } }, rack = (k = 'bike') => g.world.objects.find((o: any) => o.t === 'rig' && o.k === k)
  // His finger pulls things out of his inventory, see severFinger.ts.
  const f = finger(() => g.rigs.now, look), key = (code: string) => window.dispatchEvent(new KeyboardEvent('keydown', { code, cancelable: true }))
  const sign = (p: string) => $('#rig .signs [data-p="' + p + '"]'), told = () => g.rigs.now.told
  // Everything there is of it: what is on, and what he has anywhere. Nothing may ever be lost or doubled.
  const sum = () => Object.fromEntries(rig.list('bike').map((p: string) => [p, rig.on(s, 'bike', p) + cycle.own(s, p)]))
  const MISS = 'Поднесите к светящемуся месту'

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
    Object.assign(window, { innerWidth: 734, innerHeight: 373 })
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
    wall = 0
  })
  const give = (...list: [string, number][]) => { for (const [k, n] of list) s.chest.push({ k, n }); g.changed() }

  it('goes from the empty place to the first ride: the frame, everything else, and then he sits on it', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    // Its place is there with the bench, and the mark leads into the wood for the frame.
    expect([rack().label, rack().sub, g.goal().zone]).toEqual(['Место для велосипеда', 'деталей: 0 из 10', 1])
    // The frame is in his backpack, where he has carried it home.
    s.bag[0] = { k: 'apple', n: 2 }; s.bag[1] = { k: 'bikeframe', n: 1 }
    g.changed()
    expect([rack().label, g.goal().at === rack(), s.step]).toEqual(['Поставить раму', true, at('own:bikeframe')])
    Object.assign(s, { x: rack().x - 1.2, z: rack().z })
    expect(g.nearest()).toBe(rack())
    g.use(rack())
    expect([g.rigs.on, g.paused, document.body.classList.contains('rigging')]).toEqual([true, true, true])
    look(0.5)
    expect(f.put('bikeframe', 'bag')).toBe(true)
    expect([s.rig, s.bag[0], s.bag[1]]).toEqual([{ bike: { bikeframe: 1 } }, { k: 'apple', n: 2 }, null])
    // The X in the middle: everything stays as it is, and the story goes on.
    $('#rig .shut').click()
    expect([g.rigs.on, g.paused, $('#rig'), s.rig, s.step]).toEqual([false, false, null, { bike: { bikeframe: 1 } }, at('build:bike')])
    expect([rack().label, rack().sub]).toEqual(['Собирать велосипед', 'деталей: 1 из 10'])
    // Whatever he finds goes on, in any order.
    give(['wheel', 2], ['chain', 1], ['bikebar', 1], ['bikeseat', 1], ['pedals', 1], ['carrier', 1], ['bolts', 2], ['tape', 10], ['ingot', 5])
    g.use(rack())
    look(0.5)
    // Nuts, tape and iron as many as belong to one spot with one pull. Everything else piece by piece.
    for (const [p, n] of [['bolts', 2], ['chain', 1], ['wheel', 1], ['wheel', 2], ['bikebar', 1], ['tape', 8], ['tape', 10], ['carrier', 1], ['pedals', 1], ['ingot', 2], ['ingot', 5], ['bikeseat', 1]] as [string, number][]) { expect(f.put(p), p).toBe(true); expect(rig.on(s, 'bike', p), p).toBe(n) }
    look(3)
    expect([g.rigs.now.phase, g.rigs.now.busy, s.built.some((b: any) => b.t === 'bike'), text('#rig header small')]).toEqual(['work', false, false, '9 из 10'])
    expect(rig.missing(s, 'bike')).toEqual([['bolts', 3]])
    give(['bolts', 5])
    g.rigs.now.work.tray()
    expect(f.put('bolts')).toBe(true)
    look(1)
    expect([rig.on(s, 'bike', 'bolts'), g.rigs.now.phase]).toEqual([4, 'work'])
    expect(f.take('bolts') && f.bring('bolts')).toBe(true)
    f.up()
    // The last one: it is his at once, also if the page went away now.
    expect(s.built.find((b: any) => b.t === 'bike').store.length).toBe(15)
    expect([s.rig, s.count['build:bike'], cycle.own(s, 'bolts')]).toEqual([{}, 1, 2])
    look(1.5)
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
  const text = (q: string) => $(q)?.textContent?.replace(/\s+/g, ' ').trim()

  // ---------- three robots ----------
  const ALL: [string, number][] = [['bikeframe', 1], ['wheel', 2], ['chain', 1], ['bikebar', 1], ['bikeseat', 1], ['pedals', 1], ['carrier', 1], ['bolts', 5], ['tape', 10], ['ingot', 5]]
  // Half of it he has with him, the rest lies at home. Everything in his backpack that does not belong here stays there.
  const pack = () => { s.bag[0] = { k: 'log', n: 5 }; s.bag[1] = { k: 'wheel', n: 1 }; s.bag[2] = { k: 'bolts', n: 1 }; s.bag[5] = { k: 'chain', n: 1 }; s.bag[7] = { k: 'bikeframe', n: 1 }; s.bag[8] = { k: 'apple', n: 2 }; give(['wheel', 1], ['bikebar', 1], ['bikeseat', 1], ['pedals', 1], ['carrier', 1], ['bolts', 4], ['tape', 12], ['ingot', 6]) }
  const next = () => ALL.map(([p]) => p).find((p) => rig.lot(s, 'bike', p)) as string

  it('is built by a robot that pulls well: at most fourteen pulls, and everything sits', () => {
    pack()
    const had = sum()
    g.rigs.open('bike')
    look(0.6)
    let pulls = 0
    for (let p; (p = next()); ) { expect(f.put(p), p).toBe(true); pulls++; if (!s.built.some((b: any) => b.t === 'bike')) expect(sum(), p).toEqual(had) }
    expect(pulls).toBeLessThanOrEqual(14)
    expect(s.built.filter((b: any) => b.t === 'bike').length).toBe(1)
    // What was left over is still his, and nothing else was touched.
    expect([cycle.own(s, 'tape'), cycle.own(s, 'ingot'), cycle.own(s, 'bolts'), s.bag.filter(Boolean)]).toEqual([2, 1, 0, [{ k: 'log', n: 5 }, { k: 'apple', n: 2 }]])
    for (let t = 0; t < 8 && g.rigs.now?.phase === 'last'; t += DT) look(DT)
    for (const q of g.rigs.now.pieces) { expect([q.real.visible, q.ghost.visible, q.job], q.k + q.n).toEqual([true, false, null]); expect(q.g.position.distanceTo(q.local), q.k + q.n).toBeLessThan(0.001) }
    // Less than half a minute of it, for a hand that knows where everything goes.
    expect(wall).toBeLessThan(30)
  }, 60000)

  it('is built by a robot that lets go in the wrong places: everything flies back into its cell, and nothing is lost', () => {
    pack()
    const had = sum(), before = JSON.stringify([s.bag, s.chest])
    g.rigs.open('bike')
    look(0.6)
    const wrong: [number, number][] = [[700, 340], [20, 360], [715, 12], [120, 200]]
    let n = 0, missed = 0
    for (let p; (p = next()); n++) {
      const on = JSON.stringify(s.rig), bag = JSON.stringify([s.bag, s.chest]), e = f.cell(p), shown = e.querySelector('b')!.textContent
      expect(f.take(p), p).toBe(true)
      // The cell has less already, but it is only his finger that has it.
      expect(+(e.querySelector('b')!.textContent || 0), p).toBeLessThan(+shown!)
      expect(JSON.stringify([s.bag, s.chest])).toBe(bag)
      const [x, y] = wrong[n % wrong.length], q = g.rigs.now.place(p)
      f.to(x, y)
      look(0.3)
      // Near its place he would have let go of it in the right place after all.
      if (!f.hand.snap && Math.hypot(q[0] - x, q[1] - y) > q[2] * 1.6) {
        f.up()
        missed++
        expect(told(), p).toBe(MISS)
        look(0.6)
        expect([f.hand, JSON.stringify(s.rig), JSON.stringify([s.bag, s.chest]), e.querySelector('b')!.textContent, sum()], p).toEqual([null, on, bag, shown, had])
      } else f.cancel()
      look(0.5)
      expect(f.put(p), p).toBe(true)
      if (!s.built.some((b: any) => b.t === 'bike')) expect(sum(), p).toEqual(had)
    }
    expect(missed).toBeGreaterThan(9)
    expect([n <= 14, before.length > 0, s.built.filter((b: any) => b.t === 'bike').length]).toEqual([true, true, 1])
    expect([cycle.own(s, 'tape'), cycle.own(s, 'ingot'), cycle.own(s, 'bolts')]).toEqual([2, 1, 0])
  }, 60000)

  it('is built by a robot that is interrupted all the time: a call, the X, the phone turned, the horde', () => {
    pack()
    const had = sum()
    g.rigs.open('bike')
    look(0.6)
    let n = 0
    const again = () => { if (!g.rigs.on) { expect(g.rigs.open('bike')).toBe(true); look(0.6) } }
    const STOPS: [string, () => void][] = [
      ['a call', () => f.cancel()],
      ['the X', () => { $('#rig .shut').click(); expect(g.rigs.on).toBe(false) }],
      ['the phone turned', () => { Object.assign(window, { innerWidth: 373, innerHeight: 734 }); look(0.1); expect(f.hand).toBe(null); Object.assign(window, { innerWidth: 734, innerHeight: 373 }); look(0.1); f.up() }],
      ['another window', () => { window.dispatchEvent(new Event('blur')); look(0.1); f.up() }],
      // It is at its door while he lets go: nothing goes on any more, and he is told why.
      ['the horde', () => { s.wave = 1; if (f.hand?.snap) { f.up(); expect(told()).toBe('Сначала отбейте атаку') } else f.up(); look(0.5); s.wave = 0 }],
    ]
    for (let p; (p = next()); n++) {
      for (const half of [true, false]) {
        const [name, stop] = STOPS[(n * 2 + (half ? 0 : 1)) % STOPS.length], on = JSON.stringify(s.rig)
        expect(f.take(p), p).toBe(true)
        // Once in the middle of the way, once at the magnet.
        if (half) { f.to(250, 120); look(0.1) } else expect(f.bring(p), p).toBe(true)
        stop()
        look(0.5)
        expect([name, p, JSON.stringify(s.rig), sum(), f.hand ?? null]).toEqual([name, p, on, had, null])
        again()
      }
      expect(f.put(p), p).toBe(true)
      if (!s.built.some((b: any) => b.t === 'bike')) expect(sum(), p).toEqual(had)
    }
    expect([s.built.filter((b: any) => b.t === 'bike').length, cycle.own(s, 'tape'), cycle.own(s, 'ingot'), cycle.own(s, 'bolts')]).toEqual([1, 2, 1, 0])
    // And when he goes while the very last one is still on its way.
    g.rigs.close()
    expect([s.rig, s.built.filter((b: any) => b.t === 'bike').length]).toEqual([{}, 1])
  }, 60000)

  it('survives a child that plays with it: ten fingers, calls, keys and the X at random, and nothing is lost or doubled', () => {
    for (const seed of [3, 8, 21, 34]) {
      const r = dice(seed), pick = <V,>(l: V[]) => l[Math.floor(r() * l.length)], second = finger(() => g.rigs.now, look, 9)
      if (g.rigs.on) g.rigs.close()
      s.bag.fill(null); s.chest = Array(15).fill(null); s.rig = {}; s.built.splice(1)
      pack()
      const had = sum(), rest = () => [...s.bag, ...s.chest].filter((o: any) => o && ['log', 'apple'].includes(o.k)).reduce((n: number, o: any) => n + o.n, 0)
      let down = false, puts = 0
      for (let i = 0; i < 260 && !s.built.some((b: any) => b.t === 'bike'); i++) {
        if (!g.rigs.on) { expect(g.rigs.open('bike')).toBe(true); look(0.4); down = false }
        const u = r(), cells = [...document.querySelectorAll('#rig [data-cell]')]
        // Now and then it even does the right thing.
        if (!down && u < 0.25 && next()) { if (f.put(next(), '', r() * 0.6)) puts++; down = false }
        else if (!down) { u < 0.8 ? f.down(pick(cells)) : f.down($('#rig'), 200 + r() * 500, r() * 370); down = true }
        else if (u < 0.45) f.to(r() * 734, r() * 373, 2000)
        else if (u < 0.7) { f.up(); down = false }
        else if (u < 0.78) { f.cancel(); down = false }
        else if (u < 0.84) second.touch(200 + r() * 500, r() * 370)
        else if (u < 0.88) second.tap(pick(cells))
        else if (u < 0.92) key(pick(['Enter', 'Space', 'ArrowLeft']))
        else if (u < 0.95) { $('#rig .shut').click(); down = false }
        else { s.wave = 1; f.up(); look(0.1); s.wave = 0; down = false }
        look(r() * 0.3)
        if (!s.built.some((b: any) => b.t === 'bike')) expect([seed, i, sum(), rest()]).toEqual([seed, i, had, 7])
      }
      expect([seed, puts > 3, s.built.filter((b: any) => b.t === 'bike').length <= 1]).toEqual([seed, true, true])
    }
  }, 60000)

  it('puts on every single part: what was a pale shape is a real thing then', () => {
    // The motorcycle grows node by node: severNodes.test.ts.
    s.chest = [...things('bike'), ...Array(10).fill(null)]
    g.changed()
    expect(g.rigs.open('bike')).toBe(true)
    const { pieces } = g.rigs.now, all = Object.values(rig.needs('bike')).reduce((a: number, n) => a + (n as number), 0)
    expect(pieces.length).toBe(all)
    for (const q of pieces) expect([q.real.visible, q.ghost.visible, q.real.children.length > 0], q.k).toEqual([false, true, true])
    for (const p of rig.list('bike')) while (rig.lot(s, 'bike', p) && !(p === 'ingot' && rig.on(s, 'bike', p))) {
      f.put(p); look(4)
      for (const v of pieces.filter((q: any) => q.k === p)) { const on = v.n <= rig.on(s, 'bike', p); expect([v.real.visible, v.ghost.visible, v.job], p + v.n).toEqual([on, !on, null]); expect(v.g.position.distanceTo(v.local)).toBeLessThan(0.01) }
    }
    g.rigs.close()
    expect(g.rigs.on).toBe(false)
  }, 60000)

  it('has a sign for every kind of part: it says where a missing one is to be had, and leads to the bench for what he can make', () => {
    s.rig = { bike: { bikeframe: 1, bolts: 2 } }
    s.bag[0] = { k: 'wheel', n: 1 }
    g.changed()
    g.rigs.open('bike')
    look(1)
    expect([...document.querySelectorAll('#rig .signs [data-p]')].map((e) => [(e as HTMLElement).dataset.p, e.className])).toEqual([['bikeframe', 'full'], ['wheel', 'own'], ['chain', 'none'], ['bikebar', 'none'], ['bikeseat', 'none'], ['pedals', 'none'], ['carrier', 'none'], ['bolts', 'half'], ['tape', 'none'], ['ingot', 'none']])
    f.tap(sign('chain'))
    expect([told(), $('#rig .line button').hidden]).toEqual(['Цепь: старые велосипеды в бору и карьере', true])
    // Its pale shape shines, and his eye goes there.
    const q = g.rigs.now.pieces.find((v: any) => v.k === 'chain'), plain = g.rigs.now.pieces.find((v: any) => v.k === 'bikeseat')
    expect([q.ghost.children[0].material !== plain.ghost.children[0].material, g.rigs.now.to.at]).toEqual([true, q.at])
    look(5)
    expect(q.ghost.children[0].material).toBe(plain.ghost.children[0].material)
    f.tap(sign('wheel'))
    expect([told(), rig.on(s, 'bike', 'wheel')]).toEqual([ITEMS.wheel.name + ': 0 из 2', 0])
    f.tap(sign('bikeframe'))
    expect(told()).toBe(ITEMS.bikeframe.name)
    f.tap(sign('pedals'))
    expect([told(), $('#rig .line button').hidden]).toEqual(['Педали: делают на верстаке', false])
    $('#rig .line button').click()
    expect([g.rigs.on, g.panel.mode, $('.window .plan h2')?.textContent]).toEqual([false, 'craft', ITEMS.pedals.name])
    g.panel.close(true)
  })

  it('shows his backpack first and the shelves below: what fits is bright, the rest is only there', () => {
    s.bag[0] = { k: 'log', n: 5 }; s.bag[2] = { k: 'wheel', n: 1 }; s.bag[3] = { k: 'axe', n: 1, w: 30 }
    give(['bikeframe', 1], ['tape', 12], ['stone', 9], ['apple', 3])
    g.rigs.open('bike')
    look(0.5)
    const cells = () => [...document.querySelectorAll('#rig [data-cell]')].map((e) => [(e as HTMLElement).dataset.cell, e.className.replace('cell ', ''), e.querySelector('b')!.textContent])
    // In his backpack everything lies where it lies. As long as there is no frame everything else waits for it. Of the shelves he sees all
    // there is, and what belongs here comes first.
    expect(cells()).toEqual([['bag:0', 'dim', '5'], ['bag:2', 'wait', '1'], ['bag:3', 'dim', ''], ['home:bikeframe', 'fit', '1'], ['home:tape', 'wait', '12'], ['home:stone', 'dim', '9'], ['home:apple', 'dim', '3'], ['home:bat', 'dim', ''], ['home:bandage', 'dim', '3'], ['home:water', 'dim', '2']])
    expect(document.querySelectorAll('#rig .cells:first-of-type > *').length).toBe(inv.slotCount(s))
    expect([...document.querySelectorAll('#rig .rows p')].map((e) => e.textContent)).toEqual(['Рюкзак3 / ' + inv.slotCount(s), 'Складподходит 2'])
    // It waits for the frame: it does not come out, and he is told why. What does not belong here says only what it is.
    expect(f.take('wheel')).toBe(false)
    expect(told()).toBe('Сначала рама')
    // And he sees where the frame lies.
    expect([f.cell('bikeframe').classList.contains('bump'), sign('bikeframe').classList.contains('on')]).toEqual([true, true])
    f.up()
    f.tap(f.cell('log'))
    expect([told(), g.rigs.now.work.bag.picked]).toEqual([ITEMS.log.name + ': сюда не подходит', null])
    // He may take it in his hand, but it is no part of it: it flies home again, and nothing has happened.
    expect(f.take('log')).toBe(false)
    f.to(420, 180)
    expect([g.rigs.now.work.bag.hand, $('#rig .held').innerHTML.length > 0, f.cell('log').classList.contains('dim')]).toEqual([null, true, true])
    f.up()
    look(0.6)
    expect([told(), $('#rig .held').innerHTML, s.bag[0], s.rig?.bike]).toEqual([ITEMS.log.name + ': сюда не подходит', '', { k: 'log', n: 5 }, undefined])
    f.put('bikeframe')
    expect(cells()).toEqual([['bag:0', 'dim', '5'], ['bag:2', 'fit', '1'], ['bag:3', 'dim', ''], ['home:bikeframe', 'none', ''], ['home:tape', 'fit', '12'], ['home:stone', 'dim', '9'], ['home:apple', 'dim', '3'], ['home:bat', 'dim', ''], ['home:bandage', 'dim', '3'], ['home:water', 'dim', '2']])
    expect([cycle.own(s, 'log'), s.bag[3]]).toEqual([5, { k: 'axe', n: 1, w: 30 }])
  })

  it('rolls a long backpack under his finger, and takes out only what he pulls to the side', () => {
    s.rig = { bike: { bikeframe: 1 } }
    for (let i = 0; i < 9; i++) s.bag[i] = { k: i ? 'log' : 'wheel', n: 1 }
    give(['chain', 1])
    g.rigs.open('bike')
    look(0.5)
    const rows = $('#rig .rows')
    Object.defineProperties(rows, { scrollHeight: { value: 900 }, clientHeight: { value: 320 } })
    f.down(f.cell('wheel'), 30, 200)
    f.to(34, 120)
    expect([rows.scrollTop > 60, f.hand]).toEqual([true, null])
    f.up()
    expect([g.rigs.now.work.bag.picked, rig.on(s, 'bike', 'wheel')]).toEqual([null, 0])
    look(1)
    rows.scrollTop = 0
    expect(f.take('wheel')).toBe(true)
    f.cancel()
    look(0.6)
    // Held for a moment it comes out as well, wherever he goes then.
    f.down(f.cell('chain'))
    look(0.5)
    expect(f.hand.p).toBe('chain')
    f.cancel()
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

  it('lets his eye go round it under one finger, far to both sides and from low to high, with a soft end, and lets a finger that opened it do nothing else', () => {
    s.rig = { bike: { bikeframe: 1 } }
    give(['tape', 1])
    g.rigs.open('bike')
    // The click of the finger that was still on the glass.
    f.cell('tape').click()
    expect([rig.on(s, 'bike', 'tape'), g.rigs.now.work.bag.picked]).toEqual([0, null])
    look(3)
    const el = $('#rig'), ev = (type: string, x: number, y: number) => el.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), { pointerId: 5, clientX: x, clientY: y, button: 0, pointerType: 'touch' })), R = 180 / Math.PI
    // Where he looks at it from, in degrees: to the side, and from how high. The bicycle itself stays where it leans.
    const from = () => { const { cam, body } = g.rigs.now, { x, y, z } = cam.position, far = Math.hypot(x, z); void body; return [Math.atan2(x, z) * R, Math.atan2(y - 0.68, far) * R] }, stands = () => g.rigs.now.body.matrixWorld.elements.map((v: number) => +v.toFixed(3)).join(), still = stands()
    const drag = (dx: number, dy: number) => { ev('pointerdown', 400, 180); for (let i = 1; i <= 24; i++) { ev('pointermove', 400 + (dx * i) / 24, 180 + (dy * i) / 24); look(0.03) } const most = from(); ev('pointerup', 400 + dx, 180 + dy); look(1.4); return [most, from()] }
    const ends: number[][][] = []
    // What he touches follows his finger: pulled to the left his eye goes to the right.
    for (const [dx, dy] of [[-900, 0], [1800, 0], [0, 900], [0, -1800]]) ends.push(...[drag(dx, dy)])
    const [right, left, high, low] = ends
    expect([Math.round(right[1][0]), Math.round(left[1][0])]).toEqual([75, -75])
    // It gives a little beyond the end, and comes back from there.
    for (const q of [right, left]) { expect(Math.abs(q[0][0])).toBeGreaterThan(76); expect(Math.abs(q[0][0])).toBeLessThan(86) }
    expect(high[1][1]).toBeGreaterThan(45); expect(high[1][1]).toBeLessThan(60)
    expect(low[1][1]).toBeGreaterThan(-4); expect(low[1][1]).toBeLessThan(6)
    expect([stands() === still, g.rigs.now.cam.position.y > 0.05]).toEqual([true, true])
    g.rigs.close()
  })

  it('has every place on his side: from where his eye goes for it he sees it, with everything else put on already', () => {
    const FULL = Object.fromEntries(things('bike').map((o) => [o.k, o.n])) as Record<string, number>
    s.rig = { bike: { ...FULL, ingot: FULL.ingot - 1 } }
    g.rigs.open('bike')
    look(0.5)
    const now = g.rigs.now, ray = new Raycaster(), from = new Vector3(), to = new Vector3(), bad: string[] = []
    ray.params.Mesh = {} as never
    for (const q of now.pieces) {
      const [yaw, pitch] = q.see
      // Nowhere does he have to go behind it, and never so far that the wall is in his way.
      if (Math.abs(yaw) > (52 * Math.PI) / 180 || pitch < 0 || pitch > 0.6) bad.push(q.k + q.n + ' is looked at from nowhere')
      now.look(...q.see, q.at, 60, q.turns ? now.lean.front : now.body)
      look(0.6)
      now.scene.updateMatrixWorld(true)
      from.copy(now.cam.position)
      const own: any[] = [], others: any[] = []
      for (const o of now.pieces) (o === q ? o.ghost : o.real).traverse((m: any) => { if (m.isMesh && !m.isInstancedMesh && (o === q || o.real.visible)) (o === q ? own : others).push(m) })
      if (!own.length) q.ghost.traverse((m: any) => m.isMesh && own.push(m))
      let seen = 0, all = 0
      for (const m of own) { const p = m.geometry.attributes.position, step = Math.max(1, Math.floor(p.count / (24 / own.length))); for (let i = 3; i < p.count; i += step) { to.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); all++; const far = from.distanceTo(to); ray.set(from, to.clone().sub(from).normalize()); ray.far = far - 0.012; if (!ray.intersectObjects(others, false).length) seen++ } }
      // Of a tape around a tube half is hidden by itself, and the chain runs under its case: a good part of it is enough.
      if (seen / all < (q.k === 'chain' ? 0.25 : 0.3)) bad.push(q.k + q.n + ' seen ' + seen + ' of ' + all)
    }
    expect(bad).toEqual([])
  })

  it('has behind it the place where it really leans, at the level the garage has, and the corner of the motorcycle follows that as well', () => {
    const at = (estate: object) => { Object.assign(s, { rig: { bike: { bikeframe: 1 } }, estate: { ...START, ...estate }, built: [] }); sync(s); g.load(); empty(); g.changed(); expect(g.rigs.open('bike')).toBe(true); look(0.4); const { hall, lean, scene } = g.rigs.now, all = { level: hall.level, wall: hall.wall.id, stage: hall.stage.children.length, high: hall.high, veils: hall.veils.length, crate: lean.base.visible, lights: [0, 0] }; scene.traverse((o: any) => { if (o.isPointLight) all.lights[0]++; if (o.isDirectionalLight) all.lights[1]++ }); g.rigs.close(); return all }
    const was = s.estate, own = s.built
    for (const [estate, level, wall] of [[{ house: 1, workshop: 1 }, 0, 'house'], [{ house: 2, workshop: 1, kitchen: 1 }, 0, 'kitchen'], [{ house: 1, workshop: 1, garage: 1 }, 1, 'shed'], [{ house: 2, workshop: 1, garage: 2 }, 2, 'garage'], [{ house: 3, workshop: 1, garage: 3 }, 3, 'garage']] as [object, number, string][]) {
      const q = at(estate)
      // No stage and no stand: it is on the ground itself, and nothing but the bicycle and its crate is there. One sun, as in the yard.
      expect([level, q.level, q.wall, q.high, q.stage, q.crate, q.lights[1]]).toEqual([level, level, wall, 0, 2, true, 1])
      expect(q.veils).toBeGreaterThan(0)
    }
    // Nothing of it stays behind, and the yard has its own numbers again.
    for (const garage of [1, 2, 3]) {
      Object.assign(s, { rig: {}, estate: { ...START, house: 1, workshop: 1, garage }, built: [] }); sync(s); g.load(); empty()
      expect(g.rigs.open('moto')).toBe(true)
      expect([garage, g.rigs.now.hall.style]).toEqual([garage, ['', 'shed', 'garage', 'works'][garage]])
      g.rigs.close()
    }
    Object.assign(s, { estate: was, built: own })
  })

  it('leans: a part that seats itself pushes it off the wall a little, and with both wheels on the crate goes aside', () => {
    s.rig = { bike: { bikeframe: 1, wheel: 1 } }
    give(['wheel', 1], ['bikebar', 1])
    g.rigs.open('bike')
    look(0.5)
    const { lean } = g.rigs.now, yaw = lean.now.yaw, under = lean.base.position.z
    expect([lean.off, Math.abs(under) < 0.15]).toEqual([0, true])
    f.put('bikebar', '', 0)
    let most = 0
    for (let t = 0; t < 1.6; t += DT) { look(DT); most = Math.max(most, lean.off) }
    // A degree or two, and then it lies against the wall again, a little differently than before.
    expect([most > 0.006, most < 0.09, lean.off, lean.now.yaw > yaw + 0.05]).toEqual([true, true, 0, true])
    f.put('wheel', '', 2.4)
    expect([lean.base.position.z > 1.2, rig.on(s, 'bike', 'wheel')]).toEqual([true, 2])
    g.rigs.close()
  })

  it('hangs on his finger, is caught by the magnet near its place, and comes loose again when he pulls it away', () => {
    s.rig = { bike: { bikeframe: 1 } }
    give(['wheel', 2])
    g.rigs.open('bike')
    look(0.5)
    const q = g.rigs.now.pieces.find((v: any) => v.k === 'wheel')
    expect(f.take('wheel')).toBe(true)
    f.to(260, 90)
    look(0.6)
    // It hangs a little above his finger, turned away, nothing is taken yet, and its place glows.
    expect([q.real.visible, q.ghost.visible, rig.on(s, 'bike', 'wheel'), f.hand.snap, f.hand.y < 90]).toEqual([true, true, 0, false, true])
    expect(q.g.position.distanceTo(q.local)).toBeGreaterThan(0.3)
    expect(f.bring('wheel')).toBe(true)
    look(0.5)
    // In line with its place, a hand's breadth before it.
    expect(q.g.position.distanceTo(q.local)).toBeLessThan(0.12)
    expect(Math.abs(q.g.quaternion.w)).toBeGreaterThan(0.999)
    expect([f.hand.snap, rig.on(s, 'bike', 'wheel')]).toEqual([true, 0])
    f.to(700, 340)
    expect([f.hand.snap, q.g.position.distanceTo(q.local) > 0.3]).toEqual([false, true])
    f.bring('wheel')
    f.up()
    expect([rig.on(s, 'bike', 'wheel'), cycle.own(s, 'wheel')]).toEqual([1, 1])
    look(1)
    expect([q.in, q.job, q.ghost.visible, q.g.position.distanceTo(q.local) < 1e-6]).toEqual([true, null, false, true])
    // A thumb that has slipped a little in the cell has only touched it.
    f.down(f.cell('wheel')); f.to(f.at[0] + 12, f.at[1] - 6); f.up()
    expect([rig.on(s, 'bike', 'wheel'), g.rigs.now.work.bag.picked.p, f.hand]).toEqual([1, 'wheel', null])
  })

  it('lets his thumb push it home at the magnet, or hold it until it is tight', () => {
    s.rig = { bike: { bikeframe: 1 } }
    give(['bikebar', 1], ['chain', 1])
    g.rigs.open('bike')
    look(0.5)
    f.take('bikebar'); f.bring('bikebar'); look(0.4)
    expect(rig.on(s, 'bike', 'bikebar')).toBe(0)
    // From above into the frame: his finger goes on downwards, and it is in although he still touches the glass.
    f.to(f.at[0], f.at[1] + 60, 200)
    expect([rig.on(s, 'bike', 'bikebar'), f.hand]).toEqual([1, null])
    f.up()
    look(1)
    expect(g.rigs.now.pieces.find((v: any) => v.k === 'bikebar').job).toBe(null)
    f.take('chain'); f.bring('chain')
    look(0.3)
    expect(rig.on(s, 'bike', 'chain')).toBe(0)
    look(1.4)
    expect([rig.on(s, 'bike', 'chain'), f.hand]).toEqual([1, null])
    f.up()
    look(1)
    expect([rig.on(s, 'bike', 'chain'), cycle.own(s, 'chain'), g.rigs.now.busy]).toEqual([1, 0, false])
  })

  it('takes two plain touches from whoever cannot pull: the cell, and the place that glows then', () => {
    s.rig = { bike: { bikeframe: 1 } }
    s.bag[0] = { k: 'wheel', n: 1 }
    give(['wheel', 1], ['bolts', 7])
    g.rigs.open('bike')
    look(0.5)
    f.tap(f.cell('wheel', 'bag'))
    // Nothing is on yet: it has risen in its cell, its place glows, and the stand turns there.
    const q = g.rigs.now.pieces.find((v: any) => v.k === 'wheel')
    expect([rig.on(s, 'bike', 'wheel'), f.cell('wheel', 'bag').className, g.rigs.now.to.at]).toEqual([0, 'cell fit up', q.at])
    f.tap(f.cell('wheel', 'bag'))
    expect([rig.on(s, 'bike', 'wheel'), told()]).toEqual([0, 'Коснитесь светящегося места'])
    look(1)
    const [x, y] = g.rigs.now.place('wheel')
    f.touch(x + 10, y - 10)
    expect([rig.on(s, 'bike', 'wheel'), s.bag[0], g.rigs.now.work.bag.picked]).toEqual([1, null, null])
    look(1.4)
    expect([q.job, q.g.position.distanceTo(q.local) < 1e-6]).toEqual([null, true])
    // Somewhere else on the glass: he has thought better of it.
    f.tap(f.cell('bolts'))
    look(1)
    f.touch(715, 355)
    expect([g.rigs.now.work.bag.picked, rig.on(s, 'bike', 'bolts')]).toEqual([null, 0])
    // And with a thumb that rests on the picture a touch counts as well.
    $('#rig').dispatchEvent(Object.assign(new MouseEvent('pointerdown', { bubbles: true, clientX: 420, clientY: 120 }), { pointerId: 1 }))
    f.tap(f.cell('bolts'))
    expect(g.rigs.now.work.bag.picked.p).toBe('bolts')
    $('#rig').dispatchEvent(Object.assign(new MouseEvent('pointerup', { bubbles: true, clientX: 420, clientY: 120 }), { pointerId: 1 }))
    g.rigs.close()
  })

  it('still goes by the keys, and puts what he leaves hanging in by itself, or with any tap', () => {
    const FULL = { bikeframe: 1, wheel: 1, chain: 1, bikebar: 1, bikeseat: 1, pedals: 1, carrier: 1, bolts: 5, tape: 10, ingot: 5 }
    s.rig = { bike: { ...FULL } }
    give(['wheel', 1])
    g.rigs.open('bike')
    look(1)
    const el = $('#rig'), ev = (type: string, x: number, y: number) => el.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), { pointerId: 5, clientX: x, clientY: y, button: 0, pointerType: 'touch' }))
    // The last wheel: he takes his hands off, and it still goes in.
    key('Enter')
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
    g.rigs.now.tap('wheel'); look(0.8)
    expect(g.rigs.now.held).toBe('wheel')
    ev('pointerdown', 300, 160); ev('pointerup', 300, 160)
    look(0.5)
    expect(g.rigs.now.held).toBe(null)
    g.rigs.now.tap('wheel'); look(0.8)
    ev('pointerdown', 300, 200)
    for (let i = 1; i <= 8; i++) { ev('pointermove', 300, 200 - i * 5); look(DT) }
    ev('pointerup', 300, 160)
    look(0.5)
    expect([g.rigs.now.held, rig.on(s, 'bike', 'wheel')]).toEqual([null, 2])
    g.rigs.close()
  })

  it('shows him once how it is done, and never again', () => {
    delete s.count['hint:pull']
    s.rig = { bike: { bikeframe: 1 } }
    give(['wheel', 2])
    g.rigs.open('bike')
    look(3)
    expect([$('#rig .guide').innerHTML.length > 0, +$('#rig .guide').style.opacity > 0]).toEqual([true, true])
    // As soon as he touches something himself it is gone.
    f.take('wheel')
    expect($('#rig .guide').innerHTML).toBe('')
    f.bring('wheel'); f.up(); look(1)
    expect(s.count['hint:pull']).toBe(1)
    g.rigs.close(); g.rigs.open('bike'); look(6)
    expect($('#rig .guide').innerHTML).toBe('')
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
    g.rigs.open('bike'); look(1); f.put('pedals'); g.rigs.close()
    expect([rig.on(s, 'bike', 'pedals'), inv.hasOne(s, 'pedals'), inv.hasOne(s, 'carrier')]).toEqual([1, true, false])
    s.rig = {}
    s.built.push(bike())
    expect([inv.hasOne(s, 'pedals'), inv.hasOne(s, 'carrier')]).toEqual([true, true])
  })
})
