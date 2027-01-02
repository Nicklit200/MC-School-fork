import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game modules
import * as inv from '../../sever/inventory.js'
// @ts-ignore
import * as fallen from '../../sever/fallen.js'
// @ts-ignore
import * as wayside from '../../sever/wayside.js'
// @ts-ignore
import { ROADS, finishRun, startRun, stepRun } from '../../sever/roads.js'
// @ts-ignore
import { spoils, unload } from '../../sever/stock.js'
// @ts-ignore
import * as wheels from '../../sever/wheels.js'
// @ts-ignore
import { ITEMS, STAYS } from '../../sever/data.js'

vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })
// The real game with a renderer of paper, as in severDeath.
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
  // The loop of the game waits in "frame": only the tests let it go on.
  window.requestAnimationFrame = (f) => { Object.assign(globalThis, { frame: f }); return 0 }
})
vi.mock('three', async (load) => {
  const real = await load<Record<string, any>>()
  class WebGLRenderer {
    domElement = document.createElement('canvas'); shadowMap = {}; info = { render: {}, memory: {}, programs: [] }
    getPixelRatio() { return 1 }
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} render() {} compile() {}
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})

const game = (o: object = {}) => Object.assign(inv.fresh(), { count: { 'open:chest': 1 } }, o) as any
const goods = (s: any, o: Record<string, number>) => { s.bag.fill(null); Object.entries(o).forEach(([k, n], i) => { s.bag[i] = inv.make(k, n) }); return s }
const has = (list: any[]) => list.filter(Boolean).map((o) => [o.k, o.n]).sort()
const free = (s: any, ...ids: string[]) => { s.roads = { ...s.roads, ...Object.fromEntries(ids.map((id) => [id, { been: true, dead: ROADS[id].groups.flatMap((v: any) => Array.from({ length: v.n }, (_, i) => v.id + (i + 1))) }])) }; return s }
const again = (s: any) => inv.restore(JSON.stringify(s), null) as any

describe('Sever: the backpack lies where he fell', () => {
  it('on a road: with all that was in it, and the backpack itself is gone from his back', () => {
    const s = goods(game(), { log: 12, chain: 1, plan: 1 })
    s.gear.back = inv.make('bigpack'); s.gear.weapon = inv.make('axe')
    const at = fallen.stretch({ back: false, m: 141.237, x: -3.1 }, ROADS.bor, 'pine2')
    expect(inv.afterDeath(s, true, at).sort()).toEqual([['chain', 1], ['log', 12]])
    expect([s.fallen, has(s.bag), s.gear.back, s.gear.weapon.k]).toEqual([{ at: { road: 'bor', m: 141.24, x: -3.1, spot: 'pine2' }, back: { k: 'bigpack', n: 1 }, list: [{ k: 'log', n: 12 }, { k: 'chain', n: 1 }] }, [['plan', 1]], null, 'axe'])
    // The same after a new start of the page.
    expect(again(s).fallen).toEqual(s.fallen)
  })

  it('whoever runs back falls at the same spot of the same road, seen from its near end', () => {
    expect(fallen.stretch({ back: true, m: 100, x: 2 }, ROADS.quarry)).toEqual({ road: 'quarry', m: 260, x: -2 })
  })

  it('in a place as well, without a backpack in a bundle, and which wood it was is written down', () => {
    const s = goods(game({ zone: 4, x: 7.123, z: -3, l: 1 }), { corn: 4 })
    inv.afterDeath(s)
    expect(s.fallen).toEqual({ at: { zone: 4, x: 7.12, z: -3, l: 1 }, back: null, list: [{ k: 'corn', n: 4 }] })
    const w = goods(game({ zone: 1, x: 1, z: 2, wild: { zone: 1, spot: 'pine3', seed: 77, sky: 'day', ground: 'glade' } }), { log: 1 })
    inv.afterDeath(w)
    expect(w.fallen.at).toEqual({ zone: 1, spot: 'pine3', seed: 77, x: 1, z: 2, l: 0 })
  })

  it('with empty pockets nothing changes, and at home he loses nothing', () => {
    const s = game({ zone: 4 })
    s.gear.back = inv.make('pack')
    s.fallen = { at: { road: 'bor', m: 100, x: 1, spot: 'pine1' }, back: null, list: [{ k: 'log', n: 3 }] }
    const was = structuredClone(s.fallen)
    inv.afterDeath(s)
    expect([s.fallen, s.gear.back.k]).toEqual([was, 'pack'])
    const h = goods(game(), { log: 3 })
    inv.afterDeath(h)
    expect([h.fallen, has(h.bag)]).toEqual([undefined, [['log', 3]]])
  })

  it('what nobody finds twice stays with him, also when it lay in the rows of the backpack', () => {
    const s = game({ zone: 7 })
    s.gear.back = inv.make('armypack')
    STAYS.forEach((k: string, i: number) => { s.bag[i + 12] = inv.make(k) })
    s.bag[3] = inv.make('log', 5)
    inv.afterDeath(s)
    expect([has(s.bag.slice(0, 10)), has(s.bag.slice(10)), has(s.fallen.list), s.fallen.back.k]).toEqual([STAYS.map((k: string) => [k, 1]).sort(), [], [['log', 5]], 'armypack'])
  })

  it('there is only one of it: the next one takes the place of the last, unless he had that with him or had carried it there', () => {
    const old = (at: object, more = {}) => ({ at, back: { k: 'pack', n: 1 }, list: [{ k: 'chain', n: 1 }], ...more })
    const far = goods(game({ zone: 4, fallen: old({ road: 'bor', m: 50, x: 1, spot: 'pine1' }) }), { log: 2 })
    inv.afterDeath(far)
    expect([far.fallen.at.zone, far.fallen.back, has(far.fallen.list)]).toEqual([4, null, [['log', 2]]])
    // On his way home with it: both of them lie here now.
    const both = goods(game({ zone: 4, fallen: old({ road: 'farm', m: 50, x: 1 }, { got: 1 }) }), { log: 2 })
    both.gear.back = inv.make('bigpack')
    inv.afterDeath(both, true, { road: 'farm', m: 300, x: 0 })
    expect(both.fallen).toEqual({ at: { road: 'farm', m: 300, x: 0 }, back: { k: 'bigpack', n: 1 }, list: [{ k: 'log', n: 2 }, { k: 'pack', n: 1 }, { k: 'chain', n: 1 }] })
    // With nothing else on him than that: it only lies somewhere else.
    const only = game({ zone: 4, fallen: old({ road: 'farm', m: 50, x: 1 }, { got: 1 }) })
    only.gear.back = inv.make('bigpack')
    inv.afterDeath(only, true, { road: 'farm', m: 300, x: 0 })
    expect([only.fallen, only.gear.back.k]).toEqual([old({ road: 'farm', m: 300, x: 0 }), 'bigpack'])
    // He had brought it to this very place and has not emptied it yet.
    const there = goods(game({ zone: 4, x: 5, z: 5, fallen: old({ zone: 4, x: 1, z: 1, l: 0, out: 1 }) }), { log: 2 })
    inv.afterDeath(there)
    expect([there.fallen.at, there.fallen.back.k, has(there.fallen.list)]).toEqual([{ zone: 4, x: 5, z: 5, l: 0 }, 'pack', [['chain', 1], ['log', 2]]])
  })

  it('a whole engine in it does not lie in its old place once more', () => {
    // The luck of this outing says that it lies there.
    const trips = Array.from({ length: 999 }, (_, i) => i).find((i) => wheels.lucky({ trips: i }, 'block'))!, s = game({ zone: 10, trips })
    expect(wheels.lies(s, 'block')).toBe(true)
    s.bag[0] = inv.make('block')
    inv.afterDeath(s)
    expect([wheels.lies(s, 'block'), s.fallen.list[0].k]).toEqual([false, 'block'])
    delete s.fallen
    expect(wheels.lies(s, 'block')).toBe(true)
  })

  it('what lies in his own yard is never lost: it goes onto the shelves', () => {
    const s = goods(game({ chest: Array(15).fill(null), fallen: { at: { zone: 0, x: 1, z: 1, l: 0, out: 1 }, back: { k: 'pack', n: 1 }, list: [{ k: 'chain', n: 1 }] } }), { log: 2 })
    inv.afterDeath(s, true, { road: 'bor', m: 80, x: 0, spot: 'pine1' })
    expect([has(s.chest), has(s.fallen.list), s.fallen.at.road]).toEqual([[['chain', 1], ['pack', 1]], [['log', 2]], 'bor'])
  })
})

describe('Sever: the backpack beside the road', () => {
  const at = { m: 120, x: 6 }
  // As runner.js does it: the backpack is put beside the road before the first step.
  const begin = (road: any, back: boolean, seed: number, o: object, where: object = at) => { const r = startRun({}, road, back, seed, { hp: 1e9, max: 1e9, ...o }); r.pack = wayside.stand(r, road, where); wayside.room(r, r.foes); return r }
  // Straight to it, or past it on the other side. Nobody hurts him, and he rides around everything that stands farther away: only this
  // counts here.
  const run = (road: any, back: boolean, o: any, aim: (p: any) => number) => {
    const r = begin(road, back, 11, o), seen: any[] = []
    r.things = r.things.filter((v: any) => !v.high || Math.abs(v.z - r.pack.m) < v.d + 10)
    for (let i = 0; i < 60 * 240 && r.state === 'run'; i++) {
      r.near.length = 0; r.foes.length = 0; r.next = Infinity
      const goal = aim(r.pack), dir = Math.abs(goal - r.x) < 0.25 ? 0 : Math.sign(goal - r.x)
      for (const e of stepRun(r, { dir })) if (e.t === 'pack') seen.push([Math.round(r.m), Math.abs(r.m - r.pack.m) < 2])
      r.hp = r.max
    }
    return { r, seen }
  }

  it('stands beside the middle of the way, where nothing else lies, and not before the eyes at either end', () => {
    for (const road of Object.values(ROADS) as any[]) for (const back of [false, true]) for (const by of ['foot', 'bike', 'moto', 'grom']) for (let seed = 1; seed < 6; seed++) for (const m of [0, 3, road.length / 2, road.length - 1]) {
      const r = begin(road, back, seed, { by }, { m, x: 11 }), p = r.pack
      expect(Math.abs(p.x) >= 1 && Math.abs(p.x) <= 2.4 && p.m >= 14 && p.m <= road.length - 14, road.id + by + m).toBe(true)
      for (const o of r.things) if (Math.abs(o.z - p.m) < o.d + 0.6) expect(Math.abs(o.x - p.x), road.id + by + seed + o.k).toBeGreaterThan(o.w + 0.5)
    }
  })

  it('is taken in passing, there and back, on his feet and on everything he rides, and only once', () => {
    for (const [id, by] of [['bor', 'foot'], ['depot', 'bike'], ['farm', 'moto'], ['hospital', 'grom']] as const) for (const back of [false, true]) {
      const { r, seen } = run(ROADS[id], back, { by }, (p) => p.x)
      expect([id, back, seen.length, seen[0]?.[1], r.pack.got, r.state]).toEqual([id, back, 1, true, true, 'done'])
      // The same spot of the road, from whichever end he comes.
      expect(Math.abs((back ? ROADS[id].length - r.pack.m : r.pack.m) - Math.max(at.m, by === 'foot' ? 14 : 36))).toBeLessThan(8)
    }
  })

  it('stays where it is when he runs past too far away', () => {
    const { r, seen } = run(ROADS.bor, false, { by: 'foot' }, (p) => p.x - Math.sign(p.x) * 2.6)
    expect([seen, r.pack.got, r.state]).toEqual([[], false, 'done'])
    expect([wayside.REACH.foot, wayside.REACH.wheels]).toEqual([1.3, 1.8])
  })

  it('nobody waits right on top of it: to both sides there is room for whoever takes it', () => {
    for (const [id, by] of [['bor', 'foot'], ['quarry', 'foot'], ['depot', 'bike'], ['farm', 'moto']] as const) for (let seed = 1; seed < 7; seed++) {
      const r = begin(ROADS[id], seed % 2 === 0, seed, { by }, { m: 60 + seed * 23, x: 1.6 }), p = r.pack
      // As he comes nearer, piece by piece: whoever is not in sight yet keeps away from it.
      for (let i = 0; i < 60 * 90 && r.state === 'run' && r.m < p.m - 30; i++) { r.hp = r.max; stepRun(r, {}); for (const f of r.near) if (f.state === 'hidden' && Math.abs(f.z - p.m) < 1.7) expect(Math.abs(f.x - p.x), id + seed + f.do).toBeGreaterThan(2.05) }
    }
  })

  it('a run without it knows nothing of it', () => {
    expect(startRun({}, ROADS.bor, false, 1).pack).toBeUndefined()
  })
})

describe('Sever: which way he takes', () => {
  const lost = (at: object) => ({ at, back: { k: 'pack', n: 1 }, list: [{ k: 'log', n: 1 }] })

  it('of the three woods near the house each has its own line, and it lies on one of them', () => {
    const s = game({ fallen: lost({ road: 'bor', m: 90, x: 1, spot: 'pine2' }) })
    const { bor } = ROADS
    expect([fallen.lineOf(s, 1, bor, 'pine2'), fallen.lineOf(s, 1, bor, 'pine1'), fallen.lineOf(s, 1, bor)]).toEqual(['pine2', 'pine1', 'pine1'])
    expect([fallen.beside(s, bor, 'pine2'), fallen.beside(s, bor, 'pine1'), fallen.beside(s, ROADS.quarry, 'mine1')]).toEqual([{ m: 90, x: 1 }, null, null])
    // Home again from that wood.
    Object.assign(s, { zone: 1, wild: { zone: 1, spot: 'pine2' } })
    expect([fallen.lineOf(s, 0, bor), fallen.noteOf(s, 0), fallen.noteOf(s, 1, 'pine2'), fallen.noteOf(s, 1, 'pine3')]).toEqual(['pine2', 'Ваш рюкзак на этой дороге', 'Ваш рюкзак на этой дороге', ''])
  })

  it('where the way is free he comes past it without a run, before the run or after it', () => {
    const s = free(game({ fallen: lost({ road: 'bor', m: 90, x: 1, spot: 'pine1' }) }), 'bor')
    // To the depot he goes through the northern wood.
    expect([fallen.passing(s, 0, 1, 'pine1'), fallen.passing(s, 0, 1, 'pine2'), fallen.passing(s, 0, 3, null, ROADS.depot)]).toEqual(['now', '', 'now'])
    s.zone = 3
    expect([fallen.passing(s, 3, 0, null, ROADS.depot), fallen.noteOf(s, 0), fallen.noteOf(s, 4)]).toEqual(['then', 'Ваш рюкзак на этой дороге', 'Ваш рюкзак на этой дороге'])
    // On the road he runs it has to be picked up by himself.
    s.fallen.at = { road: 'depot', m: 90, x: 1 }
    expect(fallen.passing(s, 3, 0, null, ROADS.depot)).toBe('')
    // From one wood into another one he goes past his own door.
    Object.assign(s, { zone: 1, wild: { zone: 1, spot: 'pine3' }, fallen: lost({ road: 'bor', m: 90, x: 1, spot: 'pine1' }) })
    expect([fallen.passing(s, 1, 1, 'pine1'), fallen.passing(s, 1, 1, 'pine2'), fallen.passing(s, 1, 1, 'pine3')]).toEqual(['now', '', ''])
  })

  it('and where it lies in a place only the card of that place says so', () => {
    const s = game({ fallen: lost({ zone: 1, spot: 'pine3', x: 1, z: 1, l: 0 }) })
    expect([fallen.noteOf(s, 1, 'pine3'), fallen.noteOf(s, 1, 'pine1'), fallen.noteOf(s, 0), fallen.noteOf(game(), 1, 'pine3')]).toEqual(['Здесь ваш рюкзак', '', '', ''])
    // Without a backpack he has lost a bundle: then it is his things.
    s.fallen.back = null
    expect(fallen.noteOf(s, 1, 'pine3')).toBe('Здесь ваши вещи')
    s.fallen.at = { road: 'farm', m: 9, x: 1 }
    expect([fallen.noteOf(s, 4), fallen.noteOf(s, 1, 'pine3')]).toEqual(['Ваши вещи на этой дороге', ''])
    for (const t of ['Здесь ваш рюкзак', 'Ваш рюкзак на этой дороге', 'Ваши вещи на этой дороге']) expect(t.length).toBeLessThanOrEqual(48)
  })
})

describe('Sever: he opens it', () => {
  it('the backpack lies among the things, there is room for more, and what he leaves is still there', () => {
    const s = game({ zone: 4, fallen: { at: { zone: 4, x: 1, z: 1, l: 0, out: 1 }, back: { k: 'pack', n: 1 }, list: [{ k: 'log', n: 3 }, { k: 'chain', n: 1 }] } })
    const list = fallen.opened(s)
    expect([list, list === s.fallen.list, s.fallen.back]).toEqual([[{ k: 'pack', n: 1 }, { k: 'log', n: 3 }, { k: 'chain', n: 1 }, ...Array(7).fill(null)], true, null])
    // The page goes away while it is open: nothing is lost and nothing is there twice.
    expect(again(s).fallen).toEqual({ at: { zone: 4, x: 1, z: 1, l: 0, out: 1 }, back: { k: 'pack', n: 1 }, list: [{ k: 'log', n: 3 }, { k: 'chain', n: 1 }] })
    list[0] = null; list[8] = { k: 'nails', n: 5 }
    expect([fallen.shut(s), s.fallen.back, has(s.fallen.list)]).toEqual([false, null, [['chain', 1], ['log', 3], ['nails', 5]]])
    fallen.opened(s).fill(null)
    expect([fallen.shut(s), s.fallen, fallen.shut(s)]).toEqual([true, undefined, true])
  })

  it('at home one button puts it away with everything else, and he puts the backpack on when he has none', () => {
    const lost = () => ({ at: { road: 'bor', m: 90, x: 1, spot: 'pine1' }, back: { k: 'bigpack', n: 1 }, list: [{ k: 'log', n: 3 }, { k: 'axe', n: 1, w: 9 }], got: 1 }), s = goods(game({ chest: Array(15).fill(null), fallen: lost() }), { nails: 4 })
    fallen.layDown(s, { x: 1, z: 1 })
    expect([s.fallen.back, has(s.fallen.list), spoils(s).map(([k]: any) => k).sort()]).toEqual([null, [['axe', 1], ['bigpack', 1], ['log', 3]], ['axe', 'bigpack', 'log', 'nails']])
    expect(again(s).fallen).toEqual(s.fallen)
    expect(unload(s).lack).toEqual([])
    expect([s.fallen, s.gear.back.k, has(s.chest), has(s.bag)]).toEqual([undefined, 'bigpack', [['axe', 1], ['log', 3], ['nails', 4]], []])
    // The shelves are full: what finds no place stays in it.
    const f = game({ chest: Array.from({ length: 15 }, () => inv.make('stone', 1e3)), fallen: lost() })
    f.gear.back = inv.make('pack')
    fallen.layDown(f, { x: 1, z: 1 })
    unload(f)
    expect([has(f.fallen.list), f.gear.back.k]).toEqual([[['axe', 1], ['bigpack', 1], ['log', 3]], 'pack'])
  })
})

describe('Sever: what a game says about it', () => {
  const read = (v: unknown, more = {}) => again({ ...game(more), fallen: v }).fallen
  const fine = { at: { road: 'bor', m: 90, x: 1, spot: 'pine1' }, back: null, list: [{ k: 'log', n: 3 }] }

  it('games from before know nothing of it, and nonsense is thrown out', () => {
    expect([read(undefined), 'fallen' in again(game())]).toEqual([undefined, false])
    for (const v of [null, 7, 'x', [], {}, { at: null, list: [] }, { ...fine, at: { road: 'nowhere', m: 1, x: 1 } }, { ...fine, at: { road: 'bor', m: 1e9, x: 0 } }, { ...fine, at: { road: 'bor', m: 'x', x: 0 } }, { ...fine, at: { zone: 99, x: 1, z: 1 } }, { ...fine, at: { zone: 1, x: null, z: 1 } }, { ...fine, at: { road: 'constructor', m: 1, x: 1 } }, { ...fine, list: [] }, { ...fine, list: [{ k: 'nothing', n: 3 }, { k: 'log', n: 0 }, null, 4] }]) expect(read(v), JSON.stringify(v)).toBeUndefined()
  })

  it('what makes sense is kept', () => {
    expect(read(fine)).toEqual(fine)
    expect(read({ ...fine, at: { road: 'bor', m: 90, x: 1, spot: 'deep1' } })!.at.spot).toBe('pine1')
    expect(read({ at: { road: 'farm', m: 9, x: 1 }, back: { k: 'log', n: 2 }, list: [{ k: 'axe', n: 1 }, { k: 'log', n: 1e9 }, { k: 'armypack', n: 1 }] })).toEqual({ at: { road: 'farm', m: 9, x: 1 }, back: { k: 'armypack', n: 1 }, list: [{ k: 'log', n: 2 }, { k: 'axe', n: 1, w: ITEMS.axe.wear }, { k: 'log', n: ITEMS.log.max }] })
  })

  it('whoever had it with him when the page went away has it only if he had got through already', () => {
    expect([read({ ...fine, got: 1 }), read({ ...fine, got: 1 }, { due: 1 })]).toEqual([fine, { ...fine, got: 1 }])
  })
})

// A hundred lives: he finds things, sets out, falls, fetches it, arrives, opens it, leaves something in it, comes home, the page is loaded again in
// between. After every step everything there ever was is counted: on him, on his shelves and in what he has lost.
describe('Sever: a hundred lives', () => {
  const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  const KINDS = ['log', 'nails', 'chain', 'axe', 'bandage', 'plan', 'pack', 'bigpack', 'armypack', 'hide', 'flightjacket', 'fork', 'can', 'pistol', 'bolts', 'bikeframe']
  const all = (s: any) => { const m: Record<string, number> = {}; for (const o of [...s.bag, ...s.chest, ...Object.values(s.gear), ...fallen.allOf(s.fallen)] as any[]) if (o) m[o.k] = (m[o.k] || 0) + o.n; return m }

  it('and nothing is ever there twice, and nothing is lost but what lay out there when he fell again', () => {
    let falls = 0, fetched = 0, merged = 0, gone = 0
    for (let life = 1; life <= 100; life++) {
      const r = dice(life * 977), any = <T,>(l: T[]) => l[Math.floor(r() * l.length)]
      let s = game({ chest: Array(15).fill(null), built: [{ t: 'bike', x: -14, z: -8, rot: 0, store: Array(15).fill(null) }] }), sum = all(s)
      const add = (m: Record<string, number>, k = 1) => { for (const [q, n] of Object.entries(m)) { sum[q] = (sum[q] || 0) + n * k; if (!sum[q]) delete sum[q] } }, check = (what: string) => expect(all(s), life + ': ' + what).toEqual(sum)
      const reload = () => { if (r() < 0.3) { s = again(s); check('reload') } }
      const find = () => { for (let i = 0; i < 1 + r() * 6; i++) { const k = any(KINDS), n = Math.min(ITEMS[k].max || 1, 1 + Math.floor(r() * 5)), left = inv.give(s, k, n); add({ [k]: n - left }) } check('found') }
      const die = (at: object | null) => {
        const old = s.fallen && fallen.allOf(s.fallen), his = !!s.fallen?.got || (!at && s.fallen?.at.out && fallen.isHere(s)), home = s.fallen?.at.zone === 0 && !his, had = s.bag.some((o: any) => o && !STAYS.includes(o.k))
        inv.afterDeath(s, true, at)
        falls++
        if (old && had && his) merged++
        if (old && had && !his && !home) { gone++; for (const o of old) add({ [o.k]: o.n }, -1) }
        s.zone = 0
        check('died')
        reload()
      }
      const look = () => {
        if (!fallen.isHere(s)) return
        const list = fallen.opened(s)
        if (r() < 0.3) { s = again(s); check('reload while it is open'); return }
        for (let i = 0; i < list.length; i++) if (list[i] && r() < 0.6) { const o = list[i]; if (!s.gear.back && inv.slotOf(o.k) === 'back') inv.equip(s, list, i); else { const left = inv.give(s, o.k, o.n, o.w); list[i] = left ? { ...o, n: left } : null } }
        if (r() < 0.4) inv.pour(s.bag, inv.slotCount(s), list, list.length)
        fallen.shut(s)
        check('opened')
      }
      for (let day = 0; day < 12; day++) {
        // At home: he puts away what he has brought, or not, and takes a backpack from the shelves.
        find()
        look()
        if (r() < 0.5) { unload(s, true); check('unloaded') }
        if (!s.gear.back) for (const list of [s.chest, s.bag]) { const i = list.findIndex((o: any) => o && inv.slotOf(o.k) === 'back'); if (i >= 0) { inv.equip(s, list, i); break } }
        check('packed')
        reload()
        // Out through the fog, and back again.
        const [road, to, spot] = any([['bor', 1, 'pine1'], ['bor', 1, 'pine2'], ['quarry', 2, 'mine1'], ['depot', 3, null], ['farm', 4, null]] as const)
        for (const back of [false, true]) {
          const way = fallen.beside(s, ROADS[road], back ? fallen.lineOf(s, 0, ROADS[road]) : fallen.lineOf(s, to, ROADS[road], spot)), m = 20 + r() * (ROADS[road].length - 40)
          const line = fallen.lineOf(s, back ? 0 : to, ROADS[road], spot), near = way && (back ? ROADS[road].length - way.m : way.m)
          if (way && r() < 0.8 && near! < m) { fallen.pickUp(s); fetched++; check('picked up') }
          if (r() < 0.3) { die(fallen.stretch({ back, m, x: (r() - 0.5) * 20 }, ROADS[road], line)); break }
          Object.assign(s, { zone: back ? 0 : to, x: r() * 9, z: r() * 9, l: 0, wild: !back && spot ? { zone: to, spot, seed: 1 + Math.floor(r() * 1e6), sky: 'day', ground: 'glade' } : s.wild })
          if (s.fallen?.got) fallen.layDown(s, { x: s.x + 1, z: s.z, l: 0 })
          check('arrived')
          reload()
          if (back) break
          find()
          look()
          if (r() < 0.25) { die(null); break }
        }
      }
    }
    // All of that has really happened, many times.
    expect([falls > 300, fetched > 60, merged > 15, gone > 30]).toEqual([true, true, true, true])
  })
})

describe('Sever: in the game', () => {
  let g: any, s: any
  const DT = 1 / 30, KEY = 'mindcrafti.sever.v3', $ = (q: string) => document.querySelector(q) as HTMLElement, text = (q: string) => $(q)?.textContent ?? null
  const until = async (fine: () => boolean) => { for (let i = 0; i < 900 && !fine(); i++) await new Promise((go) => setTimeout(go, 10)); expect(fine()).toBe(true) }
  const written = () => inv.restore(localStorage.getItem(KEY), null) as any
  const empty = () => { g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()) }
  const wait = (sec: number) => { for (let i = 0; i < sec / DT; i++) { g.update(DT); g.animate(DT) } }
  const press = async () => { $('#overlay [data-op="choose:0"]').click(); await until(() => !g.runner && !g.paused && !g.panel.mode) }
  const bag = () => g.world.objects.filter((o: any) => o.stray)
  const there = (i: number) => until(() => s.zone === i && !g.paused && !g.runner)
  const setOut = async (to: number, spot: string | null = null) => { g.leave(to, spot); await until(() => !!g.runner && !document.querySelector('#fade')!.className) }
  // Nobody stands in his way, and he gets there in a moment. aim: to the side of the backpack, or past it.
  const quiet = () => { const { run } = g.runner; run.near.length = run.foes.length = run.things.length = 0; run.next = 1e9; run.mercy = 1e3; return run }
  const past = (off: number) => { const run = quiet(); Object.assign(run, { m: run.pack.m - 2, x: run.pack.x - Math.sign(run.pack.x) * off }); for (let i = 0; i < 40; i++) g.runner.frame(DT); return run }
  const through = async () => { const run = quiet(); run.m = (ROADS as any)[run.road].length - 1; for (let i = 0; i < 30 && !g.runner.over; i++) g.runner.frame(DT); $('#run [data-run=next]').click() }
  // He is bitten at the next step, and with that he is ten centimetres further.
  const fall = (at: number) => { const m = at - 0.1, run = quiet(); Object.assign(run, { m, x: 7, mercy: 0, hp: 1 }); run.near.push({ id: 'f0', n: 0, look: 'walker', do: 'drift', state: 'grab', x: 7, z: m + 0.3, r: 0.72, t: 9, v: 0, vx: 0, vz: 0, aim: 7, side: 1, least: 9, hit: false }); for (let i = 0; i < 60 && !g.runner.over; i++) g.runner.frame(DT); expect(g.runner.over).toBe(true) }

  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const play = await import('../../sever/game.js')
    await play.ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  }, 180000)
  beforeEach(async () => {
    if (g.runner) g.runner.end(false, 'quit')
    if (g.panel.mode) g.panel.close(true)
    document.querySelectorAll('.brought').forEach((e) => e.remove())
    for (const k of ['due', 'dueAt', 'fallen', 'took', 'bound', 'news']) delete s[k]
    Object.assign(s, { zone: 0, x: -4, z: -1, l: 0, hp: 100, food: 100, water: 100, step: 99, base: {}, wave: 0, raid: null, buff: null, risen: false, track: 'main', folk: {}, follow: null, riding: '', roads: {}, skills: { hands: 1 }, chest: Array(15).fill(null), places: {} })
    s.built.length = 0
    Object.assign(s.cycle, { out: false, tank: 0 })
    Object.assign(s.count, { 'open:chest': 1, 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'call:lodge': 1, 'call:adit': 1, call: 1 })
    s.gear = { weapon: inv.make('bat'), gun: null, knife: null, back: inv.make('pack'), quick: inv.make('bandage', 2), head: null, body: inv.make('jacket'), legs: null, feet: null }
    goods(s, { log: 12, chain: 1, axe: 1 })
    g.load()
    empty()
    await until(() => !g.paused)
  })

  it('he dies on the road, sees it on the map, runs again, takes it, and it lies beside him where he arrives', async () => {
    await setOut(1, 'pine2')
    fall(150)
    expect([written().fallen, s.gear.back, has(s.bag)]).toEqual([{ at: { road: 'bor', m: 150, x: 7, spot: 'pine2' }, back: { k: 'pack', n: 1 }, list: [{ k: 'log', n: 12 }, { k: 'chain', n: 1 }, { k: 'axe', n: 1, w: ITEMS.axe.wear }] }, null, []])
    await press()
    // The sign is on that line of the map, a tap on it leads to the card of the wood, and that has one line about it. The other woods know nothing.
    g.panel.open('map', { place: 1, spot: 'pine1' })
    expect([document.querySelectorAll('.pins .flare').length, $('.pins .flare').dataset.op, text('.plan .stray')]).toEqual([1, 'place:1:pine2', null])
    $('.pins .flare').click()
    expect([text('.plan h1'), text('.plan .stray')]).toEqual(['Западный бор', 'Ваш рюкзак на этой дороге'])
    g.panel.close(true)
    // On the road to another wood it is not.
    await setOut(1, 'pine1')
    expect([g.runner.run.pack, $('#run .way .flare')]).toEqual([undefined, null])
    g.runner.end(false, 'quit')
    await until(() => !g.runner && !g.paused)
    await setOut(1, 'pine2')
    const at = g.runner.run.pack.m
    expect([Math.abs(at - 150) < 8, parseFloat($('#run .way .flare').style.left)]).toEqual([true, (100 * at) / 300])
    const run = past(0.5)
    expect([run.pack.got, text('#run .tip'), $('#run .way .flare').classList.contains('got'), !!g.runner.view.pack.taken, s.fallen.got, has(s.bag)]).toEqual([true, 'Рюкзак у вас!', true, true, 1, []])
    await through()
    await there(1)
    empty()
    const [o] = bag()
    expect([bag().length, s.fallen.at.zone, s.fallen.at.spot, s.fallen.at.out, s.fallen.got, Math.hypot(o.x - s.x, o.z - s.z) < 1.3, o.loot.length]).toEqual([1, 1, 'pine2', 1, undefined, true, 3])
    // A new start of the page: it lies where it lay.
    expect(written().fallen).toEqual(s.fallen)
    g.load()
    empty()
    expect([bag().length, bag()[0].x, bag()[0].z]).toEqual([1, s.fallen.at.x, s.fallen.at.z])
    // His hand opens it: on the left his own things, on the right what is in it, the backpack among them.
    wait(0.3)
    g.use(bag()[0])
    expect([g.panel.mode, text('.store h2'), [...document.querySelectorAll('.store .cell')].map((e) => e.getAttribute('aria-label')).filter((t) => t !== 'Пусто'), written().fallen.back?.k]).toEqual(['store', 'Ваш рюкзак', ['Рюкзак', 'Сосновое бревно, 12', 'Велосипедная цепь', 'Топор, цело на 100%'], 'pack'])
    $('[data-op=takeall]').click()
    expect([g.panel.mode, s.fallen, written().fallen, s.gear.back.k, has(s.bag), bag().length]).toEqual([null, undefined, undefined, 'pack', [['axe', 1], ['chain', 1], ['log', 12]], 0])
  })

  it('whoever runs past leaves it there, and the next time it is still there', async () => {
    await setOut(1)
    fall(90)
    await press()
    await setOut(1)
    const run = past(2.2)
    expect([run.pack.got, text('#run .tip') === 'Рюкзак у вас!', $('#run .way .flare').className]).toEqual([false, false, 'flare off'])
    await through()
    await there(1)
    expect([bag().length, s.fallen.at.road, s.fallen.at.m]).toEqual([0, 'bor', 90])
    // On his way home he meets it again, from the other side.
    empty()
    await setOut(0)
    expect([g.runner.run.back, Math.abs(g.runner.run.pack.m - 210) < 8]).toEqual([true, true])
    past(0.5)
    await through()
    await there(0)
    expect([bag().length, s.fallen.at.zone, has(s.fallen.list)]).toEqual([1, 0, [['axe', 1], ['chain', 1], ['log', 12], ['pack', 1]]])
    // At home he sees it as soon as he stands, and one button puts it all away. He has his backpack on again.
    for (let i = 0; i < 90 && !g.panel.mode; i++) g.update(DT)
    expect([g.panel.mode, document.querySelectorAll('.mine .box .goes').length]).toEqual(['stock', 4])
    $('#overlay [data-op=unload]').click()
    expect([s.fallen, s.gear.back.k, has(s.chest), bag().length]).toEqual([undefined, 'pack', [['axe', 1], ['chain', 1], ['log', 12]], 0])
  })

  it('at home he may also put it away piece by piece, and with the last one it is gone', async () => {
    s.fallen = { at: { zone: 0, x: -3, z: -1, l: 0, out: 1 }, back: null, list: [{ k: 'gem', n: 2 }, { k: 'hide', n: 1 }] }
    s.bag.fill(null)
    g.load()
    g.panel.open('stock', { home: true })
    for (const left of [1, 0]) {
      const q = '[data-slot="fallen:' + (1 - left) + '"]'
      // Two taps on it, as he does it.
      for (let i = 0; i < 2; i++) for (const t of ['pointerdown', 'pointerup']) $(q).dispatchEvent(Object.assign(new MouseEvent(t, { bubbles: true }), { pointerId: 1 }))
      expect([s.fallen ? has(s.fallen.list).length : 0, bag().length]).toEqual([left, left])
    }
    expect(has(s.chest)).toEqual([['gem', 2], ['hide', 1]])
  })

  it('he falls again with it: now it lies there, with what he had on him besides', async () => {
    s.fallen = { at: { road: 'bor', m: 60, x: 2, spot: 'pine1' }, back: { k: 'bigpack', n: 1 }, list: [{ k: 'gem', n: 1 }] }
    await setOut(1)
    past(0)
    expect(s.fallen.got).toBe(1)
    fall(200)
    expect([written().fallen.at, written().fallen.back.k, has(written().fallen.list), written().fallen.got]).toEqual([{ road: 'bor', m: 200, x: 7, spot: 'pine1' }, 'pack', [['axe', 1], ['bigpack', 1], ['chain', 1], ['gem', 1], ['log', 12]], undefined])
    await press()
  })

  it('whoever turns round with it has it at home', async () => {
    s.fallen = { at: { road: 'bor', m: 60, x: 2, spot: 'pine1' }, back: null, list: [{ k: 'gem', n: 1 }] }
    await setOut(1)
    past(0)
    expect(text('#run .tip')).toBe('Вещи у вас!')
    g.runner.act('pause'); g.runner.act('quit')
    await until(() => !g.runner && !g.paused)
    expect([s.fallen.at.zone, bag().length, bag()[0].label, has(s.bag)]).toEqual([0, 1, 'Развязать узел', [['axe', 1], ['chain', 1], ['log', 12]]])
  })

  it('on a free way he picks it up without a run', async () => {
    free(s, 'bor')
    s.fallen = { at: { road: 'bor', m: 60, x: 2, spot: 'pine3' }, back: null, list: [{ k: 'gem', n: 1 }] }
    g.leave(1, 'pine1'); await there(1)
    expect([bag().length, s.fallen.at.road]).toEqual([0, 'bor'])
    empty()
    g.leave(1, 'pine3'); await until(() => s.wild.spot === 'pine3' && !g.paused)
    expect([bag().length, s.fallen.at.spot, s.fallen.at.zone]).toEqual([1, 'pine3', 1])
  })

  it('in a place it stands where he fell, and in another wood at the same point of the map near his way in', async () => {
    free(s, 'bor')
    g.leave(1, 'pine1'); await there(1); empty()
    Object.assign(s, { x: 3, z: 4 }); g.unstick(s)
    const { x, z } = s, { seed } = s.wild
    g.hurtHero(500)
    expect(written().fallen.at).toMatchObject({ zone: 1, spot: 'pine1', seed })
    expect(Math.hypot(s.fallen.at.x - x, s.fallen.at.z - z)).toBeLessThan(0.02)
    await press()
    g.leave(1, 'pine1'); await there(1); empty()
    const [o] = bag(), [x0, z0] = g.world.start
    expect([s.wild.seed !== seed, s.fallen.at.seed === s.wild.seed, bag().length, s.fallen.at.out]).toEqual([true, true, 1, undefined])
    const d = Math.hypot(o.x - x0, o.z - z0)
    expect([d > 4, d < 9.5, g.world.blocked(o.x, o.z, 0.3, null, 0)]).toEqual([true, true, false])
    // He can walk there.
    const end = (g.world.path({ x: x0, z: z0, l: 0 }, { x: o.x, z: o.z, l: 0 }) || []).at(-1)
    expect(Math.hypot(end.x - o.x, end.z - o.z)).toBeLessThan(1.1)
    // Once more: this wood is the same one as long as he is in it.
    g.load(); empty()
    expect([bag()[0].x, bag()[0].z]).toEqual([o.x, o.z])
  })

  it('the automatic mode takes it along, the backpack on his back first, and what finds no room stays in it', async () => {
    free(s, 'bor')
    goods(s, Object.fromEntries(['nails', 'hide', 'iron', 'coal', 'rope', 'cloth', 'tape', 'bolts', 'berry'].map((k) => [k, 1])))
    s.gear.back = null
    s.fallen = { at: { road: 'bor', m: 60, x: 2, spot: 'pine1' }, back: { k: 'pack', n: 1 }, list: ['pistol', 'axe', 'pick', 'machete', 'spear', 'bat', 'crowbar', 'helmet'].map((k) => inv.make(k)) }
    g.leave(1, 'pine1'); await there(1); empty()
    Object.assign(s, { x: s.fallen.at.x + 0.5, z: s.fallen.at.z })
    g.setAuto(true)
    g.use(bag()[0])
    expect([g.panel.mode, g.auto, s.gear.back.k, s.bag.filter(Boolean).length, s.fallen.list.length, s.fallen.back, bag().length]).toEqual([null, false, 'pack', 15, 2, null, 1])
  })

  it('at home it is never lost: when he falls out there the next time it goes onto the shelves', async () => {
    s.fallen = { at: { zone: 0, x: -3, z: -1, l: 0, out: 1 }, back: null, list: [{ k: 'pack', n: 1 }, { k: 'gem', n: 2 }] }
    g.load()
    expect(bag().length).toBe(1)
    await setOut(1)
    fall(100)
    expect([has(written().chest), written().fallen.at.road]).toEqual([[['gem', 2], ['pack', 1]], 'bor'])
    await press()
    expect(bag().length).toBe(0)
  })
})
