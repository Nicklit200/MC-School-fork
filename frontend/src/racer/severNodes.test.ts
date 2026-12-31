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
import { NODES, SMALL, nodesOf, total } from '../../sever/nodes.js'
// @ts-ignore: plain JS game module
import { ITEMS, STEPS } from '../../sever/data.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// Motorcycle and car grow node by node out of small parts, see nodes.js, rig.js and rignodes.js: the rules, how many outings it takes, what
// becomes of older games, and the picture itself in the real game. Only the renderer is made of paper.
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
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))

const GARAGE = { t: 'garage', x: 0, z: 0, rot: 0, grade: 2 }, ROOM = { t: 'carbay', x: 0, z: 9, rot: 0, car: 1 }, moto = () => ({ t: 'moto', x: 0, z: 0, rot: 0, store: Array(30).fill(null) })
const game = (more: object = {}) => Object.assign(inv.fresh(), { truck: Array(15).fill(null), chest: [], built: [{ ...GARAGE }, { ...ROOM }] }, more) as any, again = (s: any) => inv.restore(JSON.stringify(s), null) as any
const things = (list: Record<string, number>) => Object.entries(list).map(([k, n]) => ({ k, n })), sum = (o: object) => (Object.values(o) as number[]).reduce((a, n) => a + n, 0)
const need = (k: string, id: string) => rig.nodeOf(k, id).need as Record<string, number>
const fits = (text: string) => { expect(text.length, text).toBeLessThanOrEqual(48); expect(text, text).not.toMatch(/[\u2013\u2014]/) }

describe('Sever nodes, the rules', () => {
  it('ask for many small parts, his twenty gaskets among them, and for none of the old big things', () => {
    expect(total('moto').gasket).toBe(20)
    // A motorcycle is hard, a car is harder.
    expect(sum(total('moto'))).toBeGreaterThan(100)
    expect(sum(total('grom'))).toBeGreaterThan(sum(total('moto')) * 1.5)
    const big = Object.values(rig.BIG).flatMap((v: any) => Object.values(v).flatMap((q: any) => Object.keys(q)))
    for (const k of ['moto', 'grom']) for (const { id, need } of nodesOf(k)) for (const [p, n] of Object.entries(need)) { expect(ITEMS[p], id + ' ' + p).toBeTruthy(); expect(big).not.toContain(p); expect(n).toBeGreaterThan(0) }
    // A carburettor out of several pieces, as he wants it.
    expect(Object.keys(need('moto', 'carb')).length).toBeGreaterThanOrEqual(5)
    // One wheel of two and one of four bring whole parts, and so does the drawing.
    for (const [k, v] of Object.entries(rig.BIG) as [string, any][]) for (const [id, q] of Object.entries(v) as [string, any][]) for (const n of Object.values(q) as number[]) for (const m of Object.values(need(k, id))) expect(m % n, k + ' ' + id).toBe(0)
  })

  it('take any number at any time, from the shelves and from the backpack, and what is in stays in', () => {
    const s = game({ chest: things({ gasket: 3, jet: 1 }) })
    s.bag[0] = { k: 'gasket', n: 2 }
    expect([rig.fill(s, 'moto', 'carb', 'gasket', 1), rig.into(s, 'moto', 'carb', 'gasket'), cycle.own(s, 'gasket')]).toEqual([1, 1, 4])
    expect([rig.fill(s, 'moto', 'carb', 'gasket'), cycle.own(s, 'gasket'), rig.fill(s, 'moto', 'carb', 'gasket'), rig.fill(s, 'moto', 'carb', 'float')]).toEqual([3, 1, 0, 0])
    expect(s.rig).toEqual({ moto: { carb: { gasket: 4 } } })
    expect([rig.filled(s, 'moto', 'carb'), rig.isIn(s, 'moto', 'carb'), rig.percent(s, 'moto', 'carb')]).toEqual([4, false, Math.floor(400 / sum(need('moto', 'carb')))])
    // It survives a new start of the page, and so does one that is complete.
    expect(again(s).rig).toEqual(s.rig)
    for (const [k, n] of Object.entries(need('moto', 'carb'))) s.chest.push({ k, n })
    for (const p of Object.keys(need('moto', 'carb'))) rig.fill(s, 'moto', 'carb', p)
    expect([s.rig, rig.isIn(s, 'moto', 'carb'), rig.isIn(s, 'moto', 'block'), again(s).rig]).toEqual([{ moto: { carb: 2 } }, true, false, { moto: { carb: 2 } }])
    // Not out there, and not while they attack.
    expect([rig.bar({ ...s, zone: 2 }, 'moto'), rig.fill({ ...s, zone: 2 }, 'moto', 'block', 'gasket'), rig.fill({ ...s, wave: 1 }, 'moto', 'block', 'gasket')]).toEqual(['Собирать можно только дома', 0, 0])
  })

  it('lie in the tray with the one first that is nearest to its end, and say how far all of it is', () => {
    const s = game({ rig: { moto: { block: { gasket: 8, bolts: 6 }, carb: { jet: 1 }, frame: 2, seat: { hide: 4, cloth: 4, bolts: 4 } } } })
    expect(rig.order(s, 'moto')).toEqual(['seat', 'block', 'carb', 'tyre', 'gastank', 'battery', 'drive', 'frame'])
    expect([rig.percent(s, 'moto'), rig.progress(s, 'moto')]).toEqual([Math.floor(((14 + 1 + sum(need('moto', 'frame')) + 12) / sum(total('moto'))) * 100), rig.percent(s, 'moto') + '%'])
    // A hundred only when it is true, and something is never nothing.
    const one = game({ rig: { moto: { block: { gasket: 1 } } } }), most = game({ rig: { moto: { ...Object.fromEntries(nodesOf('moto').map((v: any) => [v.id, 2])), seat: { ...need('moto', 'seat'), bolts: 3 } } } })
    expect([rig.percent(one, 'moto'), rig.percent(most, 'moto'), rig.full(most, 'moto')]).toEqual([1, 99, false])
    expect(rig.percent(game({ built: [moto()] }), 'moto')).toBe(100)
  })

  it('share out all he has so that as many nodes as possible become complete', () => {
    // Four gaskets: the engine could swallow all of them, the tank becomes complete with three.
    const s = game({ chest: things({ gasket: 4 }), rig: { moto: { gastank: { steel: 3, hose: 1, valve: 1 } } } }), done: string[] = []
    for (let q; (q = rig.next(s, 'moto')); ) { for (const [p] of q.parts) rig.fill(s, 'moto', q.id, p); if (rig.isIn(s, 'moto', q.id)) done.push(q.id) }
    expect([done, cycle.own(s, 'gasket')]).toEqual([['gastank'], 0])
    // Everything at once: all of it is on, and nothing is left over.
    const all = game({ chest: things(total('moto')) })
    let n = 0
    for (let q; (q = rig.next(all, 'moto')) && n++ < 40; ) for (const [p] of q.parts) rig.fill(all, 'moto', q.id, p)
    expect([rig.full(all, 'moto'), n, all.chest.filter(Boolean).length]).toEqual([true, 8, 0])
  })

  it('know how many of his things fit, for the word he hears when he comes home', () => {
    const s = game({ chest: things({ gasket: 30, plank: 20, jet: 1, frame: 1 }) })
    // Of thirty gaskets twenty go on the motorcycle, and the frame in one piece as well. The car takes its own share of the same things.
    expect(rig.fitsNow(s)).toEqual({ moto: 22, grom: total('grom').gasket + 1 })
    expect(rig.fitsNow({ ...s, zone: 3 })).toEqual(rig.fitsNow(s))
    expect(rig.fitsNow(game({ built: [], chest: s.chest }))).toEqual({ moto: 0, grom: 0 })
    expect(rig.fitsNow(game({ built: [moto(), { ...GARAGE }, { ...ROOM, car: 0 }], chest: s.chest }))).toEqual({ moto: 0, grom: 0 })
    expect([1, 2, 5, 7, 11, 12, 21, 22, 112].map((n) => rig.comes('moto', n))).toEqual(['К мотоциклу подходит 1 деталь', 'К мотоциклу подходят 2 детали', 'К мотоциклу подходит 5 деталей', 'К мотоциклу подходит 7 деталей', 'К мотоциклу подходит 11 деталей', 'К мотоциклу подходит 12 деталей', 'К мотоциклу подходит 21 деталь', 'К мотоциклу подходят 22 детали', 'К мотоциклу подходит 112 деталей'])
    expect(rig.comes('grom', 3)).toBe('К «Грому» подходят 3 детали')
  })

  it('gives him small parts for the drawing of an engine that is together already, once, and only at home', () => {
    const s = game({ built: [{ t: 'garage', x: 0, z: 0, rot: 0, grade: 2 }, { t: 'carbay', x: 0, z: 0, rot: 0, car: 1 }] }), many = (k: string) => cycle.own(s, k)
    s.chest[0] = { k: 'plan', n: 1 }
    // As long as the engine is open the drawing is worth half of it, and it stays.
    expect([rig.swap(s), many('plan')]).toEqual([null, 1])
    s.grom.on.v8 = true
    expect([rig.swap({ ...s, zone: 4 }), rig.bigs(s, 'grom', 'v8')]).toEqual([null, []])
    const was = Object.fromEntries(Object.keys(rig.WORTH).map((k) => [k, many(k)]))
    expect([rig.swap(s), many('plan'), rig.swap(s)]).toEqual([rig.WORTH, 0, null])
    for (const [k, n] of Object.entries(rig.WORTH as Record<string, number>)) expect(many(k) - was[k], k).toBe(n)
  })
  it('take a whole frame or two wheels as a stroke of luck, and give back what was in the node', () => {
    const s = game({ chest: things({ tyre: 2, frame: 1, block: 1 }), rig: { moto: { frame: { bolts: 5 }, tyre: { spoke: 8, rubber: 3 }, carb: { jet: 1, gasket: 2 } } } })
    expect([rig.fillBig(s, 'moto', 'frame', 'frame'), rig.isIn(s, 'moto', 'frame')]).toEqual([{ bolts: 5 }, true])
    // The first wheel is one half of it: of the spokes he had put in more than the other half.
    const half = need('moto', 'tyre').spoke / 2
    expect(rig.fillBig(s, 'moto', 'tyre', 'tyre')).toEqual({ spoke: 8 - half })
    expect([rig.isIn(s, 'moto', 'tyre'), rig.fillBig(s, 'moto', 'tyre', 'tyre'), rig.isIn(s, 'moto', 'tyre')]).toEqual([false, { spoke: half, rubber: 3 }, true])
    // A whole engine has its carburettor on it.
    expect([rig.fillBig(s, 'moto', 'block', 'block'), rig.isIn(s, 'moto', 'carb'), rig.bigs(s, 'moto', 'block')]).toEqual([{ jet: 1, gasket: 2 }, true, []])
    expect(['spoke', 'bolts', 'jet', 'gasket', 'frame', 'tyre', 'block'].map((k) => cycle.own(s, k))).toEqual([8, 5, 1, 2, 0, 0, 0])
    expect(again(s).rig).toEqual(s.rig)
  })

  it('stand on his screen as the one node he is after, with what it still lacks', () => {
    const s = game({ chest: things({ gasket: 4, jet: 2, hose: 1, filter: 1 }) })
    expect(rig.aim(s, 'moto')).toBe('carb')
    expect(pins.toggle(s, 'build:moto')).toBe(true)
    expect(pins.pinned(s)).toMatchObject({ name: 'Мотоцикл: карбюратор', lack: [['float', 0, 1]], to: 'к подставке' })
    // Whatever he puts on, the number does not fall. And with the last piece another node is the next one.
    rig.fill(s, 'moto', 'carb', 'gasket')
    expect(pins.pinned(s).need.find(([k]: string[]) => k === 'gasket')).toBeUndefined()
    s.chest.push({ k: 'float', n: 1 })
    expect(pins.pinned(s).name).not.toBe('Мотоцикл: карбюратор')
    expect(pins.pinned(s).lack.length).toBeGreaterThan(0)
    expect(pins.toggle(s, 'car:grom')).toBe(true)
    expect(pins.pinned(s).name).toMatch(/^«Гром»: /)
  })

  it('say everything in one line of his phone', () => {
    for (const k of ['moto', 'grom']) {
      for (const p of rig.list(k)) fits(rig.whence(k, p))
      for (const { id } of nodesOf(k)) { fits(rig.readyOf(k, id)); expect(rig.readyOf(k, id)).toMatch(/ готов[аы]?$/) }
      fits(rig.comes(k, 122)); fits(rig.label(game(), k))
    }
    expect(['frame', 'block', 'carb', 'tyre', 'battery', 'seat'].map((id) => rig.readyOf('moto', id))).toEqual(['Рама готова', 'Двигатель готов', 'Карбюратор готов', 'Колёса готовы', 'Электрика готова', 'Седло и сумки готовы'])
    expect(rig.KNOTS).not.toMatch(/[\u2013\u2014!]/)
  })
})

// What the places give: so many of each small part one outing brings to somebody who searches well. The tables of the places themselves as soon
// as they are there, see boxes.js, until then what stood in them on 31.12.
const [BOXES] = Object.values(import.meta.glob('../../sever/boxes.js', { eager: true })) as { PLACES: Record<string, { parts: Record<string, number> }> }[]
const PLACES: Record<number, Record<string, number>> = BOXES ? Object.fromEntries(Object.entries(BOXES.PLACES).map(([zone, v]) => [zone, v.parts])) : { 1: { spoke: 5.5, rubber: 2.6, bulb: 1.5, lever: 1.2 }, 2: { gasket: 3.4, cog: 2.4, bearing: 2.3, hose: 1.6, belt: 1.1 }, 3: { wire: 4.6, gasket: 3, plug: 1.8, fuse: 1.8, filter: 1.3 }, 4: { rubber: 4.6, valve: 4, hose: 3, piston: 2.5, belt: 1.5 }, 5: { gasket: 5.4, bulb: 3, jet: 2.6, cog: 2.6, float: 1.2 }, 7: { wire: 5, gasket: 4, fuse: 3, bearing: 2.6, filter: 1.8 }, 9: { rubber: 3.2, jet: 2.4, gasket: 2.4, float: 1.2, lever: 1.2, plug: 0.9 }, 10: { valve: 3.8, cog: 3, bearing: 2.4, piston: 1.9, gasket: 1.8, filter: 0.8 }, 11: { rubber: 5.4, bearing: 3.4, plug: 2.6, piston: 2.2, belt: 1.2, filter: 1.2 } }
const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

describe('Sever nodes, how long it takes', () => {
  // He goes where most of what he lacks lies in six cases out of ten, else wherever he likes, never twice in a row to the same place, and at
  // home everything goes on at once.
  const play = (seed: number) => {
    const r = dice(seed * 7919 + 3), s = game({ chest: things({ bolts: 12, ingot: 6, steel: 2, cloth: 6, hide: 4, copperbar: 2 }) }), grown: number[] = []
    let n = 0, last = 0
    const until = (k: string, zones: number[]) => {
      while (!rig.full(s, k) && n < 80) {
        const miss = Object.fromEntries(rig.missing(s, k)) as Record<string, number>, worth = (z: number) => Object.entries(PLACES[z]).reduce((a, [p, m]) => a + Math.min(miss[p] || 0, m), 0) + (miss.battery && z === 3 ? 1.5 : 0) + (miss.motor && [4, 5].includes(z) ? 1.5 : 0)
        const list = zones.filter((z) => z !== last), z = r() < 0.6 ? list.sort((a, b) => worth(b) - worth(a))[0] : list[Math.floor(r() * list.length)], was = rig.share(s, k)
        n++; last = z
        const got = Object.entries(PLACES[z]).map(([p, m]) => [p, m * (0.45 + r() * 1.1)]) as [string, number][], f = sum(PLACES[z]) / got.reduce((a, [, m]) => a + m, 0)
        let over = 0
        for (const [p, m] of got) { const v = m * f + over, c = Math.max(0, Math.round(v)); over = v - c; if (c) s.chest.push({ k: p, n: c }) }
        // What the boxes, the ore and the animals have given all along.
        for (const [p, m] of [['bolts', 3 + Math.floor(r() * 4)], ['ingot', [2, 10].includes(z) ? 6 : 1], ['steel', [2, 10].includes(z) ? 2 : +(r() < 0.4)], ['cloth', 2], ['hide', [1, 9].includes(z) ? 3 : 0], ['spring', +(r() < 0.35)], ['copperbar', z === 2 ? 3 : 0], ['battery', +(r() < (z === 3 ? 0.5 : [5, 7].includes(z) ? 0.35 : 0.1))], ['motor', +(r() < ([4, 5].includes(z) ? 0.35 : z === 10 ? 0.22 : 0.05))]] as [string, number][]) if (m) s.chest.push({ k: p, n: m })
        for (let q; (q = rig.next(s, k)); ) for (const [p] of q.parts) rig.fill(s, k, q.id, p)
        grown.push(rig.share(s, k) - was)
      }
      return n
    }
    const first = until('moto', [1, 2, 3, 9, 10])
    // It stands, and farther places are open.
    rig.finish(s, 'moto'); s.built.push(moto())
    const all = until('grom', [1, 2, 3, 4, 5, 7, 9, 10, 11])
    // grom: counted from the garage, with those of the motorcycle. alone: only those for the car.
    return { moto: first, grom: all, alone: all - first, grown }
  }

  it('is about eleven outings until the motorcycle stands and twenty odd until the car runs as well, and nearly every one of them brings it further', () => {
    const all = Array.from({ length: 120 }, (_, i) => play(i + 1)), at = (k: 'moto' | 'grom' | 'alone', p: number) => all.map((v) => v[k]).sort((a, b) => a - b)[Math.floor(120 * p)], shown = ['moto', 'grom', 'alone'].map((k) => k + ' ' + [0.05, 0.25, 0.5, 0.75, 0.95].map((p) => at(k as 'moto', p)).join(' ')).join(', ')
    expect(at('moto', 0.5), shown).toBeGreaterThanOrEqual(9)
    expect(at('moto', 0.5), shown).toBeLessThanOrEqual(12)
    expect(at('moto', 0.95), shown).toBeLessThanOrEqual(17)
    expect(at('grom', 0.5), shown).toBeGreaterThanOrEqual(20)
    expect(at('grom', 0.5), shown).toBeLessThanOrEqual(25)
    // The car is never the easier one of the two.
    expect(at('alone', 0.5), shown).toBeGreaterThanOrEqual(at('moto', 0.5))
    // So he sees it grow: of ten outings at most one brings nothing that fits.
    const grown = all.flatMap((v) => v.grown)
    expect(grown.filter((u) => u <= 0).length / grown.length).toBeLessThan(0.1)
  })
})

describe('Sever nodes, older games', () => {
  // A real one from before: a motorcycle half done on its stand, a car with its engine and two more parts in it.
  const OLD = () => { const { nodes: _n, ...s } = game({ step: STEPS.findIndex((v: any) => v.tasks[0].key === 'build:garage'), rig: { moto: { frame: 1, tyre: 1, block: 1, bolts: 8, steel: 3, tape: 2, battery: 1 } } }); s.grom = { on: { v8: true, pump: 1, battery: 1 }, hp: 100, kit: {}, paint: 1, plans: [1], tank: 0, left: 0, had: {} }; s.chest = things({ gastank: 1, steel: 5 }); return s as any }

  it('lose nothing: what hung there is a complete node, nuts, tape and steel lie on the shelves again', () => {
    const s = again(OLD())
    // The old engine had its carburettor on it.
    expect(nodesOf('moto').filter((v: any) => rig.isIn(s, 'moto', v.id)).map((v: any) => v.id)).toEqual(['frame', 'block', 'carb', 'tyre', 'battery'])
    expect([cycle.own(s, 'bolts'), cycle.own(s, 'tape'), cycle.own(s, 'steel')]).toEqual([8, 2, 8])
    expect(nodesOf('grom').filter((v: any) => rig.isIn(s, 'grom', v.id)).map((v: any) => v.id)).toEqual(['v8', 'carb', 'pump', 'battery'])
    expect([s.grom.paint, s.grom.plans, s.nodes, s.news.nodes]).toEqual([1, [1], 2, true])
    // The tank he has found goes on as it is.
    expect([rig.fillBig(s, 'moto', 'gastank', 'gastank'), rig.percent(s, 'moto') > 75]).toEqual([{}, true])
    // The page is loaded again before he has read it: he is told then. Told once, and nothing changes any more.
    expect([again(s).nodes, again(s).news.nodes]).toEqual([2, true])
    delete s.news; s.nodes = 1
    const twice = again(s)
    expect([twice.news, twice.rig, twice.grom.on, twice.chest]).toEqual([undefined, s.rig, s.grom.on, s.chest])
  })

  it('go on driving, whatever they drive', () => {
    const { nodes: _n, ...s } = game({ built: [{ ...GARAGE }, { ...ROOM }, { ...moto(), store: [{ k: 'iron', n: 4 }, ...Array(29).fill(null)] }] }) as any
    s.grom = { on: { bigwheel: 1, v8: 1, radiator: 1, gearbox: 1, pump: 1, battery: 1 }, hp: 64, kit: { ram: 1, rack: 1 }, paint: 3, plans: [1, 2], tank: 1, left: 0, had: {} }
    s.truck = [...Array(75)].map((_, i) => (i ? null : { k: 'gold', n: 3 }))
    const t = again(s)
    expect([grom.runs(t), t.grom.hp, t.grom.kit, t.grom.tank, t.truck.length, t.truck[0], cycle.owns(t, 'moto'), t.built.find((b: any) => b.t === 'moto').store[0]]).toEqual([true, 64, { ram: 1, rack: 1 }, 1, 75, { k: 'gold', n: 3 }, true, { k: 'iron', n: 4 }])
    // They have nothing to learn, and nothing is on a stand.
    expect([t.news?.nodes, t.rig, rig.fitsNow(t)]).toEqual([undefined, {}, { moto: 0, grom: 0 }])
  })

  it('are told once how it goes now only if it concerns them', () => {
    const plain = (more: object) => { const { nodes: _n, ...s } = game(more); return again(s).news?.nodes }
    expect([plain({}), plain({ chest: things({ frame: 1 }) }), plain({ rig: { moto: { frame: 1 } } }), plain({ built: [{ ...GARAGE }, moto()], chest: things({ v8: 1 }) }), again(inv.fresh()).news]).toEqual([undefined, true, true, true, undefined])
  })

  it('and damaged ones: nonsense disappears, too much is cut, and a complete one that is not there gives one piece back', () => {
    for (const v of [5, 'x', [], null, { moto: 7 }, { moto: { carb: 'x', block: { gasket: -3, gold: 9 } } }, { grom: { moon: { gasket: 2 } } }]) expect(again({ ...game(), rig: v }).rig, JSON.stringify(v)).toEqual({})
    expect(again({ ...game(), rig: { moto: { carb: { gasket: 99, jet: 1.7 } }, grom: { pump: { hose: 1 } } } }).rig).toEqual({ moto: { carb: { gasket: 4, jet: 1 } }, grom: { pump: { hose: 1 } } })
    // A node that is full is complete.
    const s = again({ ...game(), rig: { moto: { carb: need('moto', 'carb') }, grom: { pump: need('grom', 'pump') } } })
    expect([s.rig, s.grom.on]).toEqual([{ moto: { carb: 2 } }, { pump: 2 }])
    const full = again({ ...game(), rig: { moto: Object.fromEntries(nodesOf('moto').map((v: any) => [v.id, 2])) } })
    expect([rig.full(full, 'moto'), rig.missing(full, 'moto'), full.chest.filter(Boolean)]).toEqual([false, [], [{ k: 'bolts', n: 1 }]])
  })

  it('find a story that can be fulfilled: small parts first, then the garage and the motorcycle', () => {
    const at = STEPS.findIndex((v: any) => v.tasks[0].key === 'bits:moto'), [task] = STEPS[at].tasks, s = game({ step: at })
    expect(STEPS[at + 1].tasks.map((t: any) => t.key)).toEqual(['build:garage', 'build:moto'])
    expect(inv.progress(s, task)).toBe(0)
    // Only what is found for nothing else counts, wherever it is. More than it takes counts for nothing.
    s.chest = things({ gasket: 9, bolts: 20, float: 5 })
    expect(inv.progress(s, task)).toBe(10)
    rig.fill(s, 'moto', 'carb', 'gasket')
    expect(inv.progress(s, task)).toBe(10)
    // Whoever had found the old big parts has done with it, and so has whoever drives.
    expect(inv.progress(game({ chest: things({ tyre: 2 }) }), task)).toBe(task.n)
    expect(inv.progress(game({ built: [moto()] }), task)).toBe(task.n)
    expect(inv.howFar(game({ rig: { moto: { frame: 2 } } }), STEPS[at + 1].tasks[1])).toBe(rig.percent(game({ rig: { moto: { frame: 2 } } }), 'moto') + '%')
  })
})

describe('Sever nodes in the game', () => {
  let g: any, s: any
  const DT = 1 / 30, empty = () => { g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()) }, look = (seconds: number) => { for (let t = 0; t < seconds && g.rigs.on; t += DT) g.rigs.now.step(DT) }
  const $ = (q: string) => document.querySelector(q) as HTMLElement, text = (q: string) => $(q)?.textContent?.replace(/\s+/g, ' ').trim(), rack = () => g.world.objects.find((o: any) => o.t === 'rig' && o.k === 'moto')
  const tile = (key: string) => $('#rig nav [data-key="' + key + '"]'), keys = () => [...document.querySelectorAll('#rig nav [data-r="tile"]')].map((e) => (e as HTMLElement).dataset.key)
  const ev = (el: HTMLElement, type: string, x: number, y: number, id = 7) => el.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, detail: 1 }), { pointerId: id, pointerType: 'touch' }))
  const tap = (el: HTMLElement, x = 200, y = 330) => { ev(el, 'pointerdown', x, y); ev(el, 'pointerup', x, y) }
  const until = async (fine: () => boolean) => { for (let i = 0; i < 900 && !fine(); i++) await new Promise((go) => setTimeout(go, 10)); expect(fine()).toBe(true) }
  // The finger that opened it is still on the glass: only what it presses after that counts.
  const open = (k = 'moto') => { expect(g.rigs.open(k)).toBe(true); ev($('#rig'), 'pointerdown', 5, 5, 1); ev($('#rig'), 'pointercancel', 5, 5, 1); const box = { left: 0, right: 700, top: 300, bottom: 370, width: 700, height: 70, x: 0, y: 300 } as DOMRect; $('#rig nav').getBoundingClientRect = () => box }
  const give = (list: Record<string, number>) => { s.chest.push(...things(list)); g.changed() }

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
    Object.assign(s, { zone: 0, x: 2, z: 4, hp: 100, food: 100, water: 100, step: STEPS.findIndex((v: any) => v.tasks[0].key === 'build:garage'), base: {}, wave: 0, rig: {}, pin: null, track: 'main', folk: {}, riding: '' })
    Object.assign(s.count, { 'equip:weapon': 1, kill: 9, 'kill:home': 1, house: 1, 'once:roll': 1, 'once:gate': 1, 'open:chest': 1, 'open:truck': 1, 'build:bike': 1, 'build:garage': 1, 'build:moto': 0, 'once:saddle': 1 })
    s.bag.fill(null); s.truck.fill(null)
    s.chest = Array(15).fill(null)
    s.built.splice(0, 99, { t: 'bench', x: -6.9, z: -8.1, rot: 0 }, { t: 'garage', x: 13.6, z: -1.4, rot: 0, grade: 1 }, { t: 'bike', x: 8, z: 9, rot: 0, store: Array(15).fill(null) })
    s.cycle = { ...(inv.fresh() as any).cycle, had: { bike: true } }
    s.grom.on = {}
    g.load()
    empty()
    g.changed()
  })

  it('opens at the stand, goes to a node and back, and grows with every small part', () => {
    expect([rack().label, rack().sub]).toEqual(['Собирать мотоцикл', 'готово 0%'])
    give({ gasket: 6, jet: 1 })
    expect(rack().sub).toBe('готово 0%, есть 7 деталей')
    expect([g.goal().at === rack(), g.goal().tip]).toEqual([true, 'К мотоциклу подходит 7 деталей'])
    open()
    expect([text('#rig h1'), keys(), $('#rig .all').hidden]).toEqual(['Мотоцикл 0%', nodesOf('moto').map((v: any) => v.id), false])
    const { nodes } = g.rigs.now.work, carb = nodes.find((q: any) => q.id === 'carb')
    for (const q of nodes) expect([q.real.visible, q.ghost.visible], q.id).toEqual([false, true])
    tap(tile('carb'))
    expect([g.rigs.now.work.focus, keys()]).toEqual(['carb', Object.keys(need('moto', 'carb'))])
    expect([tile('gasket').className, tile('float').className, tile('gasket').textContent]).toEqual(['lit', 'none', '0 из 4+4'])
    // The click of the same finger comes a moment later and means nothing any more, whatever lies there now.
    $('#rig nav .back').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    expect(g.rigs.now.work.focus).toBe('carb')
    tap(tile('gasket'))
    // It stands in his book at once, and then all four of them fly in within about a second.
    expect([s.rig, cycle.own(s, 'gasket')]).toEqual([{ moto: { carb: { gasket: 4 } } }, 2])
    const seen: number[] = []
    for (let t = 0; t < 1.3; t += DT) { look(DT); if (seen.at(-1) !== carb.shown) seen.push(carb.shown) }
    expect(seen.length).toBeGreaterThanOrEqual(4)
    expect(seen).toEqual([...seen].sort((a, b) => a - b))
    expect(carb.shown).toBeCloseTo(4 / sum(need('moto', 'carb')), 6)
    // Part of the drawing is real now, the rest of the very same drawing is the pale shape.
    const count = (list: any[]) => list.reduce((a, m) => a + Math.max(0, Math.min(m.geometry.drawRange.count, m.geometry.index.count - m.geometry.drawRange.start)), 0), real: any[] = []
    carb.real.traverse((m: any) => { if (m.isMesh) real.push(m) })
    const whole = real.reduce((a, m) => a + m.geometry.index.count, 0)
    expect(count(real)).toBeGreaterThan(whole * 0.1)
    expect(count(real)).toBeLessThan(whole * 0.9)
    expect(count(real) + count(carb.ghost.children)).toBe(whole)
    expect([tile('gasket').className, text('#rig h1')]).toEqual(['done', 'Мотоцикл ' + rig.percent(s, 'moto') + '%'])
    // What he lacks says where it is found, below the head line and in the line over the tray.
    tap(tile('float'))
    expect([g.rigs.now.told, text('#rig header small')]).toEqual([rig.whence('moto', 'float'), rig.whence('moto', 'float')])
    expect(s.rig).toEqual({ moto: { carb: { gasket: 4 } } })
    look(0.5)
    $('#rig nav .back').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }))
    expect([g.rigs.now.work.focus, keys()[0]]).toEqual(['', 'carb'])
    $('#rig .shut').click()
    expect([g.rigs.on, rack().sub]).toEqual([false, 'готово ' + rig.percent(s, 'moto') + '%, есть 3 детали'])
  }, 60000)

  it('lets him pull a handful out of the tray onto the node, and back over the tray nothing has happened', () => {
    give({ bolts: 9, ingot: 2 })
    open()
    tap(tile('frame'))
    look(1)
    const pull = (key: string, x: number, y: number) => { const e = tile(key); ev(e, 'pointerdown', 200, 330); for (let i = 1; i <= 8; i++) { ev(e, 'pointermove', 200 + ((x - 200) * i) / 8, 330 + ((y - 330) * i) / 8); look(0.04) } return e }
    let e = pull('bolts', 380, 150)
    expect([rig.into(s, 'moto', 'frame', 'bolts'), e.classList.contains('out')]).toEqual([0, true])
    ev(e, 'pointermove', 300, 350); ev(e, 'pointerup', 300, 350)
    look(0.4)
    expect([rig.into(s, 'moto', 'frame', 'bolts'), cycle.own(s, 'bolts'), g.rigs.now.busy]).toEqual([0, 9, false])
    e = pull('bolts', 380, 150)
    ev(e, 'pointerup', 380, 150)
    expect([rig.into(s, 'moto', 'frame', 'bolts'), cycle.own(s, 'bolts')]).toEqual([6, 3])
    look(1.6)
    // What he has nothing of cannot be pulled, and it says where it lies.
    e = pull('bearing', 380, 150); ev(e, 'pointerup', 380, 150)
    expect(g.rigs.now.told).toBe(rig.whence('moto', 'bearing'))
    // A whole node pulled out of the tray brings everything he has for it.
    $('#rig nav .back').click()
    look(1)
    e = pull('frame', 380, 150); ev(e, 'pointerup', 380, 150)
    expect(rig.into(s, 'moto', 'frame', 'ingot')).toBe(2)
    look(1.5)
    // The X while something hangs on his finger: it is still his.
    pull('seat', 380, 150)
    $('#rig .shut').click()
    expect([g.rigs.on, cycle.own(s, 'bolts')]).toEqual([false, 3])
  }, 60000)

  it('puts on everything with one button, node after node, and says which one is ready', () => {
    give({ ...need('moto', 'carb'), hide: 4, gasket: 9 })
    open()
    $('#rig .all').click()
    const told = new Set<string>()
    for (let t = 0; t < 14; t += DT) { look(DT); if (g.rigs.now.told) told.add(g.rigs.now.told); if (!g.rigs.now.busy && t > 3) break }
    expect(told).toContain('Карбюратор готов')
    expect([rig.isIn(s, 'moto', 'carb'), rig.into(s, 'moto', 'seat', 'hide'), cycle.own(s, 'gasket'), g.rigs.now.busy, rig.fitsNow(s).moto]).toEqual([true, 4, 0, false, 0])
    expect([$('#rig .all').hidden, tile('carb').classList.contains('done')]).toEqual([true, true])
    // Whoever does not want to wait taps on the glass, and all that is in the air is there.
    give({ wire: 8 })
    g.rigs.close(); open()
    tap(tile('battery')); tap(tile('wire'))
    look(0.1)
    expect(g.rigs.now.busy).toBe(true)
    tap($('#rig'), 300, 120)
    look(0.05)
    expect(g.rigs.now.work.nodes.find((q: any) => q.id === 'battery').shown).toBeCloseTo(8 / sum(need('moto', 'battery')), 6)
    g.rigs.close()
  }, 60000)

  it('is his with the last small part, at once, and he sees it run', () => {
    s.rig = { moto: { ...Object.fromEntries(nodesOf('moto').map((v: any) => [v.id, 2])), tyre: { ...need('moto', 'tyre'), spoke: 10 } } }
    give({ spoke: 5 })
    open()
    tap(tile('tyre')); tap(tile('spoke'))
    // Also if the page went away now.
    expect([s.built.some((b: any) => b.t === 'moto'), s.rig, s.count['build:moto'], cycle.own(s, 'spoke')]).toEqual([true, {}, 1, 5 - (need('moto', 'tyre').spoke - 10)])
    look(2.2)
    expect(g.rigs.now.phase).toBe('won')
    look(1)
    expect(text('#rig .won')).toBe(rig.DONE)
    look(8)
    expect([g.rigs.on, rack()]).toEqual([false, undefined])
  }, 60000)

  it('shows in the yard how far it is, and leads him to the stand when he comes home with something that fits', async () => {
    const size = () => { let n = 0, meshes = 0; rack().g.traverse((m: any) => { if (m.isMesh) { meshes++; n += m.geometry.index?.count ?? m.geometry.attributes.position.count } }); return [n, meshes] }
    const [bare] = size()
    s.rig = { moto: { frame: { ...need('moto', 'frame'), bolts: 1 } } }
    g.changed()
    const [some, meshes] = size()
    s.rig = { moto: { frame: 2 } }
    g.changed()
    const [all] = size()
    expect([some > bare, all > some, meshes < 12]).toEqual([true, true, true])
    // He has been out, and something in his backpack fits.
    s.step = STEPS.findIndex((v: any) => v.tasks[0].key === 'horde')
    s.zone = 1
    s.bag[0] = { k: 'gasket', n: 5 }; s.bag[1] = { k: 'plank', n: 2 }
    g.arrive(0)
    empty()
    expect([...document.querySelectorAll('.brought .deeds li')].map((e) => e.textContent)).toContain('К мотоциклуподходит 5 деталей')
    expect([g.goal().at === rack(), g.goal().tip]).toEqual([true, 'К мотоциклу подходит 5 деталей'])
    // Once he has put it on the mark goes back to what he was after.
    open(); $('#rig .all').click(); look(4); g.rigs.close()
    expect(g.goal().at === rack()).toBe(false)
    // And whoever brings nothing for it hears nothing.
    document.querySelectorAll('.brought').forEach((e) => e.remove())
    s.zone = 1; s.bag.fill(null); s.bag[0] = { k: 'plank', n: 2 }
    g.arrive(0)
    empty()
    expect(text('.brought') || '').not.toMatch(/мотоцикл/)
    await until(() => !g.paused)
  }, 60000)

  it('leads him to where the next thing is found when nothing fits', () => {
    // Nothing at home: out for something small, or first what he can make himself.
    const m = g.goal()
    expect([m.at === rack(), !!(m.zone || m.at || m.button)]).toEqual([false, true])
    s.rig = { moto: { ...Object.fromEntries(nodesOf('moto').map((v: any) => [v.id, 2])), carb: { gasket: 4, jet: 2, hose: 1, filter: 1 } } }
    g.changed()
    expect([g.goal().zone, g.goal().tip]).toEqual([1, rig.whence('moto', 'float')])
    // Two springs he can cast at his own furnace.
    expect(NODES.moto.length).toBe(8)
    expect(SMALL.every((p: string) => typeof rig.whence('moto', p) === 'string')).toBe(true)
  })
})
