import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import { Group } from 'three'
// @ts-ignore: plain JS game module
import { mark } from '../../sever/wild.js'
// @ts-ignore: plain JS game module
import * as cycle from '../../sever/cycle.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import { BUILDS, CHAPTERS, FOES, FROM, ITEMS, LEVELS, LOOT, NODES, RECIPES, STEPS, ZONES } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { POOLS } from '../../sever/loot.js'
// @ts-ignore: plain JS game module
import { ROADS, isRun, lockOf } from '../../sever/roads.js'
// @ts-ignore: plain JS game module
import { createWorld } from '../../sever/world.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// The bicycle: which places need it, how rare its parts are, the chapter about it, and what becomes of older games. The last
// part plays the real game without a picture: only the renderer is made of paper.
// The woods and the mines need the pictures of the big places, and here nobody ever loads one.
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
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} render() {}
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})

const FAR = [3, 4, 5, 6], freed = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, { v: 1, been: true, dead: ROADS[id].groups.flatMap((g: any) => Array.from({ length: g.n }, (_, i) => g.id + (i + 1))) }]))
const bike = () => ({ t: 'bike', x: 0, z: 0, rot: 0, store: Array(15).fill(null) }) as any
const game = (more: object = {}) => Object.assign(inv.fresh(), more) as any, again = (s: any) => inv.restore(JSON.stringify(s), null) as any
// Numbers that look random and are the same in every run.
const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

describe('Sever far places', () => {
  it('can only be reached on the bicycle, the wood and the quarry on foot, the bunker on the motorcycle, the trading city and the airfield in the car', () => {
    const s = game()
    // The rings of the district: his feet, the bicycle, the motorcycle, the car.
    const by = (kind: string) => (Object.values(ROADS) as any[]).filter((r) => isRun(r) && r.by === kind).map((r) => r.to).sort((a, b) => a - b)
    expect(['foot', 'cycle', 'moto', 'car'].map(by)).toEqual([[1, 2], [3, 9, 10], [4, 5, 7, 11], [6, 8, 12]])
    const all = ZONES.map((_: any, i: number) => i), no = (q: any) => all.map((i: number) => cycle.grounded(q, i)), ring = (a: string, b: string, c: string) => all.map((i: number) => ['', a, b, c][cycle.farOf(i)])
    expect(no(s)).toEqual(ring('none', 'beast', 'car'))
    s.built.push(bike())
    expect(no(s)).toEqual(ring('', 'beast', 'car'))
    expect(cycle.WHY.car).toBe('Туда доедет только «Гром»')
    expect(cycle.WHY.beast).toBe('Туда доедет только мотоцикл или «Гром»')
    // Which road has to be free first is a question of its own, and the answer stays what it was.
    expect([3, 9, 10].map((i) => lockOf(s, i).id)).toEqual(['bor', 'bor', 'quarry'])
    expect(cycle.WHY.none).toBe('Пешком не дойти: зомби там слишком быстрые. Нужен велосипед')
  })

  it('wait for him to fetch it when he went out on foot, but he may take it from one far place to the next', () => {
    // goal: where he is heading from home, if the road there leads over another place.
    const s = game({ built: [bike()] }), go = (i: number, goal = i, by = s.zone ? s.riding : cycle.isFar(goal) ? 'bike' : '') => { s.riding = by; cycle.mount(s, goal); cycle.depart(s, i); s.zone = i }
    go(1)
    expect([s.cycle.out, cycle.grounded(s, 3), cycle.grounded(s, 2), cycle.grounded(s, 0)]).toEqual([false, 'home', '', ''])
    go(0)
    go(3)
    expect([s.cycle.out, cycle.grounded(s, 9), cycle.grounded(s, 4)]).toEqual([true, '', 'beast'])
    // On the way back he rides through the wood, and from there he can turn round.
    go(1)
    expect([s.cycle.out, cycle.grounded(s, 3)]).toEqual([true, ''])
    go(0)
    go(2)
    expect([s.cycle.out, cycle.grounded(s, 10)]).toEqual([false, 'home'])
    // The first road to the depot is full of them again: he gets as far as the wood, and the bicycle is with him there.
    go(0)
    go(1, 3)
    expect([s.cycle.out, cycle.grounded(s, 3)]).toEqual([true, ''])
    // To the wood he may ride as well, for the box behind him.
    go(0)
    go(1, 1, 'bike')
    expect([s.cycle.out, cycle.came(s), cycle.waiting(s)?.t]).toEqual([true, 'bike', 'bike'])
    // Whoever is carried home from out there starts on foot again.
    cycle.carried(s)
    s.zone = 0
    expect([s.riding, s.cycle.out]).toEqual(['', false])
    go(1)
    expect(s.cycle.out).toBe(false)
  })

  it('and what grows only there is said beside every price that needs it', () => {
    const s = game(), hint = (cost: object) => Object.keys(cost).map((k) => cycle.afar(s, k)).filter(Boolean)
    expect(hint(BUILDS.gate.cost)).toEqual([', дуб растёт в Дубовом лесу, нужен велосипед'])
    expect(hint(LEVELS.gunbench[0].cost)).toEqual([', дуб растёт в Дубовом лесу, нужен велосипед'])
    expect(hint(BUILDS.radio.cost)).toEqual([', нужен велосипед'])
    expect(hint(BUILDS.wardrobe.cost)).toEqual([', клён растёт в Чёрном лесу, нужен велосипед'])
    // The strong house, the better saw table and the bicycle itself can be made without it.
    for (const cost of [LEVELS.house[0].cost, LEVELS.saw[0].cost, BUILDS.bike.cost, RECIPES.pistol.cost, RECIPES.vest.cost]) expect(hint(cost)).toEqual([])
    s.built.push(bike())
    for (const { cost } of Object.values(BUILDS) as any[]) expect(hint(cost)).toEqual([])
  })
})

describe('Sever parts of the bicycle', () => {
  it('have their price and lie nowhere but in the wood and in the quarry', () => {
    expect(BUILDS.bike.cost).toEqual({ wheel: 2, chain: 1, ingot: 6, bolts: 4, tape: 2 })
    const lie = [...Object.values(LOOT), ...Object.values(FOES).map((f: any) => f.loot)].flatMap((t: any) => Object.keys(t)).concat(Object.values(POOLS).flatMap((p: any) => p.items.map((v: any) => v[0])))
    for (const k of cycle.PARTS) { expect(lie, k).not.toContain(k); expect(FROM[k]).toMatch(/в бору и карьере/); expect(ITEMS[k].keep).toBe(true) }
    // The rest is there for somebody on foot: nothing raw that only the far places have.
    for (const k of Object.keys(stock.lacking(game({ chest: Array(15).fill(null) }), BUILDS.bike.cost))) expect(cycle.afar(game(), k), k).toBe('')
  })

  it('are very rare, but nobody waits for ever: a thousand players', () => {
    // He opens two boxes out of three, and every second time he sees the wreck. Everything else is the game itself.
    const trips: number[] = [], boxes: number[] = []
    let both = 0
    for (let i = 0; i < 1000; i++) {
      const r = dice(i * 77 + 5), s = game({ time: i * 31 })
      let n = 0, had = 0, dry = 0
      while (cycle.lack(s).length) {
        const zone = n < 3 || r() < 0.55 ? 1 : 2, before = had
        n++
        s.trips++
        s.time += 200 + r() * 300
        cycle.depart(s, zone)
        s.zone = zone
        s.count['zone:' + zone] = (s.count['zone:' + zone] || 0) + 1
        for (let j = 0; j < 5; j++) {
          const list = Array(10).fill(null), w = s.cycle.wreck
          if (j < 4 && r() < 0.65) { dry++; cycle.chance(s, list, r) }
          if (j === 4 && w && r() < 0.5) { list[0] = { k: cycle.loot(s, w), n: 1 }; w.got = list[0].k }
          const o = list.find((v) => v && v.k !== 'bolts')
          if (o) s.bag[had] = o
          if (cycle.news(s)) { had++; boxes.push(dry); dry = 0 }
        }
        if (had - before > 1) both++
        s.zone = 0
        expect(n).toBeLessThan(60)
      }
      expect([had, cycle.own(s, 'wheel'), cycle.own(s, 'chain')]).toEqual([3, 2, 1])
      trips.push(n)
    }
    trips.sort((a, b) => a - b)
    const at = (p: number) => trips[Math.floor(1000 * p)]
    expect([at(0.25), at(0.5), at(0.75)].every((v) => v >= 8 && v <= 13), String([at(0.25), at(0.5), at(0.75)])).toBe(true)
    expect(at(0.05)).toBeGreaterThan(4)
    expect(at(0.95)).toBeLessThan(18)
    expect(trips.at(-1)).toBeLessThan(32)
    expect([both, Math.max(...boxes) < 30]).toEqual([0, true])
  })

  it('come only when he still needs them, and never while one of them waits for him on the same trip', () => {
    const s = game({ zone: 1 }), box = () => Array(10).fill(null), luck = () => 0.001
    s.cycle.dry = 14
    expect([cycle.odds(14), cycle.odds(2)]).toEqual([1, 0])
    const list = box()
    expect([cycle.chance(s, list, luck), list[0]]).toEqual(['wheel', { k: 'wheel', n: 1 }])
    // He left it in the box: the next one has none. Once he goes away without it, his luck is as good as before.
    s.rests['1:0'] = list
    expect(cycle.chance(s, box(), luck)).toBeNull()
    // In the quarry that one is out of reach.
    Object.assign(s, { zone: 2 })
    s.cycle.dry = 14
    expect(cycle.chance(s, box(), luck)).toBe('wheel')
    Object.assign(s, { zone: 1 })
    s.cycle.dry = 14
    expect(cycle.chance(s, box(), luck)).toBeNull()
    s.rests = {}
    expect(s.cycle.dry).toBeGreaterThan(14)
    Object.assign(s.bag, { 0: { k: 'wheel', n: 2 } })
    expect(cycle.news(s)).toEqual({ k: 'wheel', n: 2, all: false })
    expect([s.cycle.dry, cycle.news(s), cycle.lack(s)]).toEqual([0, null, ['chain']])
    s.cycle.dry = 14
    expect(cycle.chance(s, box(), luck)).toBe('chain')
    // Full boxes, other places and somebody who has it already get nothing.
    expect(cycle.chance(s, Array(10).fill({ k: 'log', n: 1 }), luck)).toBeNull()
    s.zone = 3
    expect(cycle.chance(s, box(), luck)).toBeNull()
    s.zone = 2
    s.built.push(bike())
    expect([cycle.chance(s, box(), luck), cycle.lack(s)]).toEqual([null, []])
    // What a storehouse or the bicycle's own box holds counts as well.
    const t = game({ chest: [{ k: 'chain', n: 1 }], bag: [{ k: 'wheel', n: 1 }] })
    expect(cycle.lack(t)).toEqual(['wheel'])
  })

})

describe('Sever wreck in the grass', () => {
  const wood = (more: object = {}) => game({ zone: 1, time: 5000, ...more }), build = (s: any) => createWorld(new Group(), s, true), on = (w: any) => w.objects.find((o: any) => o.t === 'wreck')

  it('stands there now and then, never on the first trip and never for somebody who has everything', () => {
    let n = 0
    for (let i = 0; i < 400; i++) { const s = game({ trips: i, time: i * 13 }); s.count['zone:1'] = 2; cycle.depart(s, 1); if (s.cycle.wreck) n++ }
    expect(n).toBeGreaterThan(20)
    expect(n).toBeLessThan(80)
    for (let i = 0; i < 60; i++) {
      const first = game({ trips: i, time: i * 13 }), rich = game({ trips: i, time: i * 13, built: [bike()] })
      rich.count['zone:1'] = 4
      cycle.depart(first, 1)
      cycle.depart(rich, 1)
      expect([first.cycle.wreck, rich.cycle.wreck]).toEqual([null, null])
    }
  })

  it('lies far from where he comes in, every time somewhere else, and moves nothing', () => {
    const seen = new Set<string>()
    for (const zone of [1, 2]) {
      // The same wood every time, see wild.js.
      const wild = { zone, spot: zone === 1 ? 'pine1' : 'mine1', seed: 4711, ground: zone === 1 ? 'pond' : 'heaps', sky: 'day', event: null, trips: 3, last: [] }
      const plain = build(wood({ zone, wild })).objects.map((o: any) => [o.t, o.x, o.z])
      for (let seed = 1; seed < 7; seed++) {
        const s = wood({ zone, wild })
        s.cycle.wreck = { zone, seed: seed * 7919, cart: seed % 2 === 0, got: '' }
        const w = build(s), o = on(w)
        expect(Math.hypot(o.x - w.start[0], o.z - w.start[1]), zone + '/' + seed).toBeGreaterThan(10)
        expect(w.objects.filter((v: any) => v !== o).map((v: any) => [v.t, v.x, v.z])).toEqual(plain)
        // He can walk up to it.
        expect(w.joined({ x: w.start[0], z: w.start[1] }, { x: o.x + 1.2, z: o.z }, 'hero')).toBe(true)
        seen.add([zone, o.x.toFixed(1), o.z.toFixed(1)].join())
        // It is still there after a new start, also when he has felled half of the wood meanwhile.
        const t = JSON.parse(JSON.stringify(s))
        for (let i = 4; i < 40; i++) t.taken[mark(wild) + i] = t.time
        const p = on(build(t))
        expect([p.x, p.z, p.rot]).toEqual([o.x, o.z, o.rot])
      }
    }
    expect(seen.size).toBeGreaterThan(10)
    // The wreck of the wood does not stand in the quarry.
    const s = wood({ zone: 2 })
    s.cycle.wreck = { zone: 1, seed: 5, cart: false, got: '' }
    expect(on(build(s))).toBeUndefined()
  }, 30000)

  it('gives what he needs, but a cart has no chain', () => {
    const s = game({ zone: 1 }), w = { zone: 1, seed: 3, cart: true, got: '' }
    for (let seed = 0; seed < 20; seed++) expect(cycle.loot(s, { ...w, seed })).toBe('wheel')
    s.bag[0] = { k: 'wheel', n: 2 }
    expect([cycle.loot(s, w), cycle.loot(s, { ...w, cart: false })]).toEqual(['bolts', 'chain'])
    // When only the chain is missing no cart is sent any more.
    s.count['zone:1'] = 3
    s.cycle.dry = 20
    for (let i = 0; i < 80; i++) { Object.assign(s, { zone: 0, trips: i }); cycle.depart(s, 1); expect(s.cycle.wreck?.cart ?? false).toBe(false) }
  })
})

describe('Sever chapter about the bicycle', () => {
  const key = (i: number) => STEPS[i]?.tasks[0].key ?? 'end', at = (k: string) => STEPS.findIndex((v: any) => v.tasks.some((t: any) => t.key === k))
  // The story of the version before, task by task.
  const BEFORE = ['open:truck', 'equip:weapon', 'kill', 'get:berry', 'eat', 'house', 'open:chest', 'get:stone', 'craft:axe', 'cut:tree', 'craft:pick', 'cut:rock', 'craft:knife', 'zone:1', 'once:gate', 'kill:deer', 'roast', 'craft:spear', 'kill:1', 'clear:bor', 'get:iron', 'build:bench', 'build:furnace', 'craft:ingot', 'craft:machete', 'kill:boss', 'get:coal', 'craft:steel', 'build:gunbench', 'craft:pistol', 'build:fort', 'up', 'build:siren', 'horde', 'build:radio', 'signal', 'wave', 'end']

  it('comes before the first human being: wheels, chain, and then the bicycle', () => {
    const i = CHAPTERS.findIndex((c: any) => c.title === 'На двух колёсах')
    expect([CHAPTERS[i - 1].title, CHAPTERS[i + 1].title, CHAPTERS[i].steps.length]).toEqual(['Огонь и металл', 'Голос в эфире', 2])
    expect(CHAPTERS[i].steps.flatMap((v: any) => v.tasks.map((t: any) => [t.key, t.n]))).toEqual([['own:wheel', 2], ['own:chain', 1], ['build:bike', 1]])
    expect(JSON.stringify(CHAPTERS[i])).not.toMatch(/[–—!]/)
    // Nothing up to here needs a far place.
    for (const step of STEPS.slice(0, at('craft:crowbar') + 1)) for (const { goal } of step.tasks) { const [g, z] = goal.split(':'), cost = RECIPES[z]?.cost || BUILDS[z]?.cost || {}; expect(FAR, goal).not.toContain(+z); expect(Object.keys(cost).map((k) => cycle.afar(game(), k)).join(''), goal).toBe(''); expect(NODES[g] || ITEMS[g] ? +z || 0 : 0).toBeLessThan(3) }
  })

  it('counts parts wherever they lie, and is over at once for somebody who has built it already', () => {
    const s = game({ step: at('own:wheel') }), [wheels, chain] = STEPS[s.step].tasks
    s.chest[14] = { k: 'wheel', n: 1 }
    s.zone = 2
    expect([inv.progress(s, wheels), inv.progress(s, chain), inv.advance(s)]).toEqual([1, 0, false])
    s.bag[0] = { k: 'wheel', n: 1 }
    s.bag[1] = { k: 'chain', n: 1 }
    expect([inv.advance(s), key(s.step), inv.advance(s)]).toEqual([true, 'build:bike', false])
    const old = game({ step: at('own:wheel'), built: [bike()] })
    old.count['build:bike'] = 1
    expect([inv.advance(old), inv.advance(old), key(old.step)]).toEqual([true, true, 'craft:crowbar'])
  })

  it('takes no task away from a game that has begun, wherever it stands', () => {
    for (const [i, k] of BEFORE.entries()) {
      const { rides: _r, cycle: _c, parts: _p, ...old } = game({ step: i }), s = again(old)
      // Nobody lives with him: then the voice from the depot comes before its boss.
      expect(key(s.step), i + ' ' + k).toBe(k === 'kill:boss' ? 'craft:crowbar' : k)
      // Only once.
      expect(again(s).step).toBe(s.step)
    }
    // Two versions back: the task to clear the first road came in between as well.
    const { rides: _r, cycle: _c, parts: _p, ...old } = game({ cleared: undefined })
    expect([18, 19, 24, 29].map((step) => key(again({ ...old, step }).step))).toEqual(['kill:1', 'get:iron', 'craft:crowbar', 'build:fort'])
  })

  it('stands beside the story for everybody who is past it and still walks', () => {
    const s = game({ step: at('own:wheel') })
    expect(cycle.errand(s)).toBeNull()
    s.step = at('kill:boss')
    expect(inv.errands(s)[0]).toMatchObject({ line: 'ride', id: 'wheel', p: 0, n: 2, goal: 'own:wheel' })
    s.chest[14] = { k: 'wheel', n: 2 }
    expect(cycle.errand(s)).toMatchObject({ id: 'chain', goal: 'own:chain' })
    s.bag[0] = { k: 'chain', n: 1 }
    expect(cycle.errand(s)).toMatchObject({ id: 'bike', goal: 'build:bike' })
    s.built.push(bike())
    expect(cycle.errand(s)).toBeNull()
  })
})

describe('Sever games from before the bicycle', () => {
  const old = (more: object) => { const { rides: _r, cycle: _c, ...s } = game({ step: 25 }); return { ...s, ...more } }

  it('are told once, if he has been out there on foot', () => {
    const s = again(old({ count: { 'open:chest': 1, 'zone:3': 4 } }))
    expect([s.zone, s.news]).toEqual([0, { ride: true }])
    delete s.news
    expect(again(s).news).toBeUndefined()
    // Who has never been there learns it from the map.
    expect(again(old({ count: { 'zone:1': 4 } })).news).toBeUndefined()
    expect(cycle.NEWS.split('. ').length).toBeLessThan(3)
  })

  it('get home from a far place with everything, also when the road there had just been run', () => {
    const bag = [{ k: 'chip', n: 2 }, ...Array(39).fill(null)]
    for (const place of FAR) for (const more of [{ zone: place, l: 1 }, { zone: 1, due: place }]) {
      const s = again(old({ ...more, bag }))
      expect([s.zone, s.l, s.due, s.news.back, s.bag[0]], JSON.stringify(more)).toEqual([0, 0, 0, true, { k: 'chip', n: 2 }])
    }
    // The wood and the quarry stay where they are.
    expect([again(old({ zone: 2, x: 3, z: 3 })).zone, again(old({ zone: 2, x: 3, z: 3 })).x]).toEqual([2, 3])
  })

  it('keep a bicycle that is built, with all that lies in its box, and whoever rides it stays out there', () => {
    const b = { ...bike(), store: [{ k: 'iron', n: 6 }, ...Array(14).fill(null)] }, s = again(old({ zone: 4, x: 2, z: 20, built: [b], count: { 'zone:4': 2 } }))
    expect([s.zone, s.x, s.built[0].store[0], s.news, s.cycle.out, cycle.lack(s)]).toEqual([4, 2, { k: 'iron', n: 6 }, undefined, true, []])
    expect(cycle.news(s)).toBeNull()
  })

  it('and damaged ones: nonsense disappears, and wheels he had already are no news', () => {
    const s = again(old({ chest: [{ k: 'wheel', n: 1 }, ...Array(14).fill(null)] }))
    expect([s.cycle, cycle.news(s)]).toEqual([{ dry: 0, had: { wheel: 1, chain: 0, bike: false }, wreck: null, out: false, tank: 0, parts: { frame: 0, gastank: 0, tyre: 0, block: 0, moto: false } }, null])
    for (const v of [5, 'x', [], { dry: 'a', had: 3, wreck: 7, out: 1 }, { dry: -4, had: { wheel: NaN }, wreck: { zone: 5, seed: 1 } }, { dry: 1e9, wreck: { zone: 1, seed: 'q' } }]) {
      const q = again({ ...game(), cycle: v }).cycle
      expect(q.dry >= 0 && q.dry < 100 && q.wreck === null && q.out === false, JSON.stringify(v)).toBe(true)
    }
    const w = again({ ...game(), cycle: { dry: 3, had: { wheel: 0, chain: 0, bike: false }, wreck: { zone: 1, seed: 9, cart: true, got: 'wheel' }, out: false } })
    expect(w.cycle.wreck).toEqual({ zone: 1, seed: 9, cart: true, got: 'wheel' })
    expect(JSON.stringify(again(w))).toBe(JSON.stringify(w))
  })
})

describe('Sever bicycle in the game', () => {
  let g: any, s: any
  const DT = 1 / 30, run = (seconds: number) => { for (let t = 0; t < seconds - 1e-9; t += DT) { empty(); g.update(DT) } }, empty = () => { g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()) }
  const $ = (q: string) => document.querySelector(q) as HTMLElement, text = (q: string) => $(q)?.textContent?.replace(/\s+/g, ' ').trim(), of = (list: any[], k: string) => inv.sumOf(list, k)
  const until = async (fine: () => boolean) => { for (let i = 0; i < 600 && !fine(); i++) await new Promise((go) => setTimeout(go, 10)); expect(fine()).toBe(true) }
  const go = async (zone: number) => { g.travel(zone); await until(() => s.zone === zone && !g.paused); empty(); if (g.panel.mode) g.panel.close(true) }
  const step = (k: string) => STEPS.findIndex((v: any) => v.tasks.some((t: any) => t.key === k))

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
    if (g.panel.mode) g.panel.close(true)
    document.querySelectorAll('.brought').forEach((e) => e.remove())
    if (s.zone) await go(0)
    empty()
    Object.assign(s, { x: -4, z: -1, hp: 100, food: 100, water: 100, step: step('kill:boss'), base: {}, wave: 0, buff: null, track: 'main', prints: [], folk: {}, roads: freed('bor', 'quarry', 'depot') })
    Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'once:gate': 1, 'call:carpenter': 1, call: 1, 'open:chest': 1 })
    s.gear = { weapon: { k: 'bat', n: 1, w: 60 }, gun: { k: 'pistol', n: 1, w: 30 }, knife: null, back: { k: 'pack', n: 1 }, quick: null, head: null, body: null, legs: null, feet: null }
    s.bag.fill(null)
    s.chest = Array(15).fill(null)
    s.built.length = 0
    s.rests = {}
    s.cycle = { dry: 0, had: { wheel: 0, chain: 0, bike: false }, wreck: null, out: false }
    g.changed()
  }, 30000)

  it('keeps him at home without one, and says why, on the map too', async () => {
    g.travel(3)
    expect([$('#toast').textContent, s.zone]).toEqual([cycle.WHY.none, 0])
    s.chest[0] = { k: 'wheel', n: 1 }
    s.bag[0] = { k: 'bolts', n: 6 }
    g.panel.open('map', { place: 3 })
    expect(text('.far .trail')).toBe(cycle.WHY.none)
    expect([...document.querySelectorAll('.far .tiles i[aria-label]')].map((e) => e.getAttribute('aria-label'))).toEqual(['Велосипедное колесо: 1 из 2', 'Велосипедная цепь: 0 из 1', 'Слиток железа: 0 из 6', 'Болты: 6 из 4', 'Изолента: 0 из 2'])
    // Only what he can walk to is not locked: his house, the woods and the mines around it.
    expect([...document.querySelectorAll<HTMLElement>('.pin:not(.shut)')].map((e) => e.dataset.pin)).toEqual(['0', '1:pine1', '1:pine2', '1:pine3', '2:mine1', '2:mine2'])
    expect($('[data-op=go]')).toBeNull()
    $('.far [data-op^="place:1"]').click()
    expect([text('.view-map h1'), $('.marks .rare').getAttribute('aria-label')]).toEqual(['Северный бор', expect.stringMatching(/Части велосипеда/)])
  })

  it('leads the story to the bicycle first: its rare parts, then the rest, then the bench', () => {
    const mark = () => { const m = g.goal(); return [m.zone, m.at?.t, m.k, m.tip].filter((v) => v !== undefined) }
    // The boss waits in the depot, and Семён too.
    expect(mark()).toEqual([1, 'Сначала велосипед: нужны колёса'])
    s.chest[0] = { k: 'wheel', n: 2 }
    expect(mark()).toEqual([1, 'Сначала велосипед: нужна цепь'])
    s.chest[1] = { k: 'chain', n: 1 }
    s.built.push({ t: 'bench', x: -14, z: -14, rot: 0 }, { t: 'furnace', x: -14, z: -10, rot: 0 })
    g.world.add('bench', -14, -14, 0, { built: s.built[0] })
    Object.assign(s.chest, { 2: { k: 'ingot', n: 6 }, 3: { k: 'bolts', n: 4 } })
    expect(mark()).toEqual([1, 'Для велосипеда нужно: изолента'])
    s.chest[4] = { k: 'tape', n: 2 }
    expect(mark()).toEqual(['bench', 'bike', 'Соберите велосипед на верстаке'])
    // The task of the story says the same.
    s.step = step('build:bike')
    expect(mark()).toEqual(['bench', 'bike', 'Соберите велосипед на верстаке'])
    s.chest[4] = null
    expect(mark()).toEqual([1, 'Для велосипеда нужно: изолента'])
    s.step = step('kill:boss')
    s.built.push(bike())
    // It stands in the yard: first the mark leads to it, and as soon as he sits on it to the border.
    g.load(); empty()
    expect(mark()).toEqual(['Сядьте на велосипед'])
    s.riding = 'bike'
    expect(mark()).toEqual([3])
    s.riding = ''
  })

  it('makes a moment of every find: the box rings, a card counts, he says a word, and the story knows it', async () => {
    s.step = step('own:wheel')
    await go(1)
    const boxes = g.world.objects.filter((o: any) => o.t === 'crate'), open = (o: any) => { Object.assign(s, { x: o.x + 1, z: o.z }); g.use(o) }
    expect(g.goal().at.t).toBe('crate')
    s.cycle.dry = 15
    open(boxes[0])
    const cell = $('.store .cell.rare')
    expect(cell.getAttribute('aria-label')).toMatch(/^Велосипедн/)
    // As long as the window is open there is no card.
    $('[data-op=takeall]').click()
    const k = of(s.bag, 'wheel') ? 'wheel' : 'chain'
    expect([g.panel.mode, text('.part h3')]).toEqual([null, ITEMS[k].name])
    expect(text('.part strong')).toBe(k === 'wheel' ? '1 из 2' : 'Есть')
    expect([document.querySelectorAll('.part i.have').length, s.cycle.dry]).toEqual([1, 0])
    // Auto mode takes it as well, and he is told just the same.
    document.querySelectorAll('.brought').forEach((e) => e.remove())
    s.cycle.dry = 15
    g.setAuto(true)
    open(boxes[1])
    g.setAuto(false)
    expect([document.querySelectorAll('.part i.have').length, cycle.lack(s).length]).toEqual([2, 1])
    s.bag[20] = { k: cycle.lack(s)[0], n: 1 }
    g.changed()
    expect([document.querySelectorAll('.part i.have').length, s.step]).toEqual([3, step('build:bike')])
    // The next box has nothing more for him.
    s.cycle.dry = 15
    open(boxes[2])
    expect($('.store .cell.rare')).toBeNull()
  }, 30000)

  it('gives a part of the wreck once, and with a full backpack he can come back for it', async () => {
    await go(1)
    s.cycle.wreck = { zone: 1, seed: 11, cart: true, got: '' }
    // Every wood is another one: here nothing else grows within his reach.
    for (const q of [...g.world.objects]) if (q.node && Math.hypot(q.x + 3, q.z - 12.6) < 3) { g.world.remove(q); q.g.removeFromParent() }
    const o = g.world.add('wreck', -3, 12, 0.4, { r: 0.7, fill: s.cycle.wreck, name: 'Старая тележка' }), near = () => Object.assign(s, { x: -3, z: 13.3 })
    near()
    s.bag.fill({ k: 'log', n: 20 })
    run(0.3)
    expect([g.nearest(), $('#speech').textContent!.replace(/\u2011/g, '-').replace(/\u00a0/g, ' '), $('#tip').textContent]).toEqual([o, cycle.SAYS.wreck, 'Старая тележка: осмотреть'])
    g.use(o)
    run(2.2)
    expect([!!o.empty, s.cycle.wreck.got, $('.part')]).toEqual([false, '', null])
    s.bag.fill(null)
    near()
    g.use(o)
    run(2.2)
    expect([of(s.bag, 'wheel'), o.empty, s.cycle.wreck.got, text('.part strong')]).toEqual([1, true, 'wheel', '1 из 2'])
    // It stays there without its wheel, and nobody can search it again.
    expect([g.world.objects.includes(o), g.nearest() === o]).toEqual([true, false])
  }, 30000)

  it('comes to stand in the yard before his eyes as soon as he has built it', async () => {
    await go(0)
    for (const [k, n] of Object.entries(BUILDS.bike.cost)) inv.put(s.chest, s.chest.length, k, (n as number) + 1)
    s.built.push({ t: 'bench', x: 3, z: 3, rot: 0 })
    g.panel.open('craft', { tab: 'bench', recipe: 'bike' })
    $('[data-op=make]').click()
    g.panel.close(true)
    const o = g.world.objects.find((v: any) => v.t === 'bike')
    expect(!!o).toBe(true)
    // Sparks first, then it drops onto its wheels, and there it stays.
    for (let i = 0; i < 80; i++) g.animate(0.05)
    expect([o.g.visible, !!o.g.parent]).toEqual([true, true])
  }, 30000)

  it('comes along to the far places only, and its box is empty as soon as he is home', async () => {
    s.built.push(bike())
    g.changed()
    s.step = step('kill:boss')
    await go(1)
    const there = () => g.world.objects.find((o: any) => o.t === 'bike')
    expect(there()).toBeUndefined()
    // Out on foot, the depot is out of reach.
    g.travel(3)
    expect([s.zone, $('#toast').textContent, g.goal().zone, g.goal().tip]).toEqual([1, cycle.WHY.home, 0, cycle.WHY.home])
    g.panel.open('map', { place: 3 })
    expect([text('.far .trail'), $('.far .tiles')]).toEqual([cycle.WHY.home, null])
    g.panel.close(true)
    await go(0)
    await go(3)
    const o = there()
    expect([!!o, Math.hypot(o.x - s.x, o.z - s.z) < 4]).toEqual([true, true])
    s.bag[0] = { k: 'chip', n: 2 }
    Object.assign(s, { x: o.x - 1, z: o.z })
    g.use(o)
    expect(text('.store h2')).toBe('Багажник')
    $('[data-op=putall]').click()
    g.panel.close()
    expect([of(s.bag, 'chip'), of(s.built[0].store, 'chip')]).toEqual([0, 2])
    await go(0)
    expect([of(s.chest, 'chip'), s.built[0].store.some(Boolean), s.cycle.out, !!there()]).toEqual([2, false, false, true])
  }, 60000)

  it('opens the map as soon as it stands, and tells him where he can go now', async () => {
    s.step = 99
    s.built.push(bike())
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    g.changed()
    vi.advanceTimersByTime(700)
    vi.useRealTimers()
    expect(text('.part')).toMatch(/^Велосипед готовСядьте на него и выезжайте за зелёную границу\. Доедет: Грузовое депо, Дубовый лес/)
    // The mark stands over it until he sits on it.
    g.load(); empty()
    g.toward('bike')
    expect(g.goal()).toMatchObject({ tip: 'Сядьте на велосипед', at: { x: g.world.objects.find((o: any) => o.t === 'bike').x } })
    s.riding = 'bike'
    expect(g.goal().tip).not.toBe('Сядьте на велосипед')
    s.riding = ''
  })
})
