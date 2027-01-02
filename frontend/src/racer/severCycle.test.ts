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
import { BUILDS, CHAPTERS, FOES, FROM, ITEMS, LEVELS, LOOT, NODES, RECIPES, STAYS, STEPS, ZONES } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { POOLS } from '../../sever/loot.js'
// @ts-ignore: plain JS game module
import { ROADS, foesOf, isRun, lockOf } from '../../sever/roads.js'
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
const bike = () => ({ t: 'bike', x: 0, z: 0, rot: 0, store: Array(15).fill(null) }) as any, BENCH = { t: 'bench', x: -14, z: -14, rot: 0 }
const game = (more: object = {}) => Object.assign(inv.fresh(), more) as any, again = (s: any) => inv.restore(JSON.stringify(s), null) as any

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
    expect([cycle.WHY.none, cycle.WHY.beast, cycle.WHY.car]).toEqual(['Нужен велосипед', 'Нужен мотоцикл', 'Нужен «Гром»'])
    // Which road has to be free first is a question of its own, and the answer stays what it was.
    expect([3, 9, 10].map((i) => lockOf(s, i).id)).toEqual(['bor', 'bor', 'quarry'])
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
    expect(hint({ chip: 1 })).toEqual([', нужен велосипед'])
    expect(hint(BUILDS.wardrobe.cost)).toEqual([', клён растёт в Чёрном лесу, нужен мотоцикл'])
    // The strong house, the better saw table and the bicycle itself can be made without it.
    for (const cost of [LEVELS.house[0].cost, LEVELS.saw[0].cost, BUILDS.bike.cost, RECIPES.pistol.cost, RECIPES.vest.cost]) expect(hint(cost)).toEqual([])
    // Each of them gets him as far as it goes and no further: on the bicycle the maple still waits for the motorcycle.
    s.built.push(bike())
    for (const cost of [BUILDS.gate.cost, LEVELS.gunbench[0].cost, { chip: 1 }]) expect(hint(cost)).toEqual([])
    expect(hint(BUILDS.wardrobe.cost)).toEqual([', клён растёт в Чёрном лесу, нужен мотоцикл'])
    s.built.push({ t: 'moto', x: 0, z: 0, rot: 0, store: [] })
    for (const { cost } of Object.values(BUILDS) as any[]) expect(hint(cost)).toEqual([])
  })
})

describe('Sever parts of the bicycle', () => {
  it('have their price and lie nowhere but in the wood and in the quarry', () => {
    expect(BUILDS.bike.cost).toEqual({ bikeframe: 1, wheel: 2, chain: 1, bikebar: 1, bikeseat: 1, pedals: 1, carrier: 1, bolts: 5, tape: 10, ingot: 5 })
    const lie = [...Object.values(LOOT), ...Object.values(FOES).map((f: any) => f.loot)].flatMap((t: any) => Object.keys(t)).concat(Object.values(POOLS).flatMap((p: any) => p.items.map((v: any) => v[0])))
    for (const k of cycle.PARTS) { expect(lie, k).not.toContain(k); expect(FROM[k]).toMatch(k === cycle.FRAME ? /ближнего бора/ : /^старые велосипеды в бору и карьере/); expect(STAYS, k).not.toContain(k) }
    // The rest is there for somebody on foot: nothing raw that only the far places have.
    for (const k of Object.keys(stock.lacking(game({ chest: Array(15).fill(null) }), BUILDS.bike.cost))) expect(cycle.afar(game(), k), k).toBe('')
  })

  it('come only when he still needs them, and never while one of them waits for him on the same trip', () => {
    // The bicycles are the main way, so a box has one only now and then. Both chances grow until he finds something.
    expect([cycle.odds(0), cycle.odds(5), cycle.odds(20), cycle.odds(99)]).toEqual([0.01, 0.05, 0.17, 0.5].map((v) => expect.closeTo(v, 5)))
    expect(cycle.omen(0)).toBeCloseTo(0.07)
    // The first thing after the frame comes soon: then he knows what he looks for.
    expect(cycle.omen(0, 1)).toBeGreaterThan(0.3)
    expect(cycle.omen(99)).toBe(0.9)
    const s = game({ zone: 1, built: [BENCH], rig: { bike: { bikeframe: 1 } } }), box = () => Array(10).fill(null), luck = () => 0.001
    const list = box()
    expect([cycle.chance(s, list, luck), list[0]]).toEqual(['wheel', { k: 'wheel', n: 1 }])
    // He left it in the box: the next one has none. Once he goes away without it, his luck is as good as before.
    s.rests['1:0'] = list
    expect(cycle.chance(s, box(), luck)).toBeNull()
    // In the quarry that one is out of reach.
    s.zone = 2
    expect(cycle.chance(s, box(), luck)).toBe('wheel')
    s.zone = 1
    expect(cycle.chance(s, box(), luck)).toBeNull()
    s.rests = {}
    s.cycle.dry = 14
    // Of the frame he has been told already. Now he has taken two wheels: a card, and on this trip there is no other part for him.
    s.cycle.had.bikeframe = 1
    s.bag[0] = { k: 'wheel', n: 2 }
    expect(cycle.news(s)).toEqual({ k: 'wheel', n: 2, sum: 3, all: false })
    expect([s.cycle.dry, cycle.news(s), cycle.lack(s), cycle.chance(s, box(), luck)]).toEqual([0, null, ['chain', 'bikebar', 'bikeseat'], null])
    s.trips++
    expect(cycle.chance(s, box(), luck)).toBe('chain')
    // Full boxes, other places and somebody who has it already get nothing.
    expect(cycle.chance(s, Array(10).fill({ k: 'log', n: 1 }), luck)).toBeNull()
    s.zone = 3
    expect(cycle.chance(s, box(), luck)).toBeNull()
    s.zone = 2
    s.built.push(bike())
    expect([cycle.chance(s, box(), luck), cycle.lack(s)]).toEqual([null, []])
    // Nor does somebody without a bench, or without the frame: that one lies in the grass, and nothing else would hold.
    for (const more of [{ built: [] }, { rig: {} }]) expect(cycle.chance(game({ zone: 1, built: [BENCH], rig: { bike: { bikeframe: 1 } }, ...more }), box(), luck), JSON.stringify(more)).toBeNull()
    // What a storehouse, the backpack or the stand holds counts as well.
    const t = game({ chest: [{ k: 'chain', n: 1 }], bag: [{ k: 'wheel', n: 1 }], rig: { bike: { bikeframe: 1, bikeseat: 1 } } })
    expect(cycle.lack(t)).toEqual(['wheel', 'bikebar'])
  })
})

describe('Sever old bicycles in the grass', () => {
  const wood = (more: object = {}) => game({ zone: 1, time: 5000, ...more }), build = (s: any) => createWorld(new Group(), s, true), all = (w: any) => w.objects.filter((o: any) => o.t === 'wreck')

  it('lie apart from each other, every time somewhere else, in reach, and move nothing', () => {
    const seen = new Set<string>()
    for (const zone of [1, 2]) {
      // The same wood every time, see wild.js.
      const wild = { zone, spot: zone === 1 ? 'pine1' : 'mine1', seed: 4711, ground: zone === 1 ? 'pond' : 'heaps', sky: 'day', event: null, trips: 3, last: [] }
      const plain = build(wood({ zone, wild })).objects.map((o: any) => [o.t, o.x, o.z])
      for (let seed = 1; seed < 7; seed++) {
        const s = wood({ zone, wild })
        s.cycle.wrecks = [0, 1, 2].map((i) => ({ zone, seed: seed * 7919 + i * 31, look: i, got: i === 2 ? 'no' : '' }))
        const w = build(s), list = all(w), [x0, z0] = w.start
        expect(list.map((o: any) => [o.fill.look, o.empty]), zone + '/' + seed).toEqual([[0, false], [1, false], [2, true]])
        // The first one not far from where he comes in, the others farther out, and never two of them side by side.
        expect(Math.hypot(list[0].x - x0, list[0].z - z0)).toBeLessThan(17)
        for (const [i, o] of list.entries()) {
          expect(Math.hypot(o.x - x0, o.z - z0), zone + '/' + seed + '/' + i).toBeGreaterThan(7)
          for (const q of list.slice(i + 1)) expect(Math.hypot(o.x - q.x, o.z - q.z)).toBeGreaterThan(9)
          // He can walk up to it.
          expect(w.joined({ x: x0, z: z0 }, { x: o.x + 1.2, z: o.z }, 'hero')).toBe(true)
          seen.add([zone, o.x.toFixed(1), o.z.toFixed(1)].join())
        }
        expect(w.objects.filter((v: any) => v.t !== 'wreck').map((v: any) => [v.t, v.x, v.z])).toEqual(plain)
        // They are still there after a new start, also when he has felled half of the wood meanwhile.
        const t = JSON.parse(JSON.stringify(s))
        for (let i = 4; i < 40; i++) t.taken[mark(wild) + i] = t.time
        expect(all(build(t)).map((o: any) => [o.x, o.z, o.rot])).toEqual(list.map((o: any) => [o.x, o.z, o.rot]))
      }
    }
    expect(seen.size).toBeGreaterThan(30)
    // Those of the wood do not lie in the quarry.
    const s = wood({ zone: 2 })
    s.cycle.wrecks = [{ zone: 1, seed: 5, look: 0, got: '' }]
    expect(all(build(s))).toEqual([])
  }, 60000)

  it('and the frame lies in the open, a few steps before him when he comes in', () => {
    for (let seed = 1; seed < 9; seed++) {
      const s = wood({ wild: { zone: 1, spot: 'pine1', seed: 4700 + seed, ground: 'pond', sky: 'day', event: null, trips: 3, last: [] } })
      s.cycle.wrecks = [{ zone: 1, seed: seed * 104729, look: 0, frame: true, got: '' }]
      const w = build(s), [o] = all(w), far = Math.hypot(o.x - w.start[0], o.z - w.start[1])
      expect(far, String(seed)).toBeGreaterThan(6)
      expect(far, String(seed)).toBeLessThan(13.6)
      // Nothing stands so close to it that he would not see it.
      for (const q of w.objects) if (q !== o && q.r) expect(Math.hypot(q.x - o.x, q.z - o.z), seed + q.t).toBeGreaterThan(1.2)
    }
  }, 60000)
})

describe('Sever a part he had no room for', () => {
  const rig = { bike: { bikeframe: 1 } }, w = (got: string, more: object = {}) => ({ zone: 1, seed: 7, look: 2, got, wait: true, ...more })
  const out = (s: any, zone: number) => { cycle.depart(s, zone); s.trips++; s.zone = zone; return s.cycle.wrecks }

  it('waits in the next wood of its kind, in front of all the others, until he takes it', () => {
    const s = game({ zone: 1, built: [BENCH], rig, trips: 5 })
    s.cycle.wrecks = [{ zone: 1, seed: 3, look: 0, got: 'no' }, w('chain'), w('bolts', { seed: 8 })]
    expect(cycle.owed(s).map((q: any) => q.got)).toEqual(['chain'])
    // At home, in the quarry and in the next wood it is the same one. The nut is gone with the wood, like everything he leaves in a box.
    expect(out(s, 0)).toEqual([w('chain')])
    expect(out(s, 2)[0]).toEqual(w('chain'))
    expect(s.cycle.wrecks.slice(1).every((q: any) => q.zone === 2 && !q.got && !q.wait)).toBe(true)
    out(s, 0)
    const next = out(s, 1)
    expect([next[0], next.length > 2]).toEqual([w('chain'), true])
    // Also after a new start of the page, on the way and at home.
    expect(again(s).cycle.wrecks[0]).toEqual(w('chain'))
    // Nobody finds a second chain meanwhile: the others hold what he has not seen yet.
    for (let i = 0; i < 300; i++) { s.cycle.dry = 60; s.trips++; expect(cycle.loot(s, { zone: 1, seed: i * 977, look: 0, got: '' })).not.toBe('chain') }
    for (let i = 0; i < 40; i++) { s.trips++; expect(cycle.chance(s, Array(10).fill(null), () => (i % 10) / 1000)).not.toBe('chain') }
    // As soon as the bicycle stands nobody needs it any more.
    s.built.push(bike())
    expect([cycle.owed(s), out(s, 0)]).toEqual([[], []])
  })

  it('and the frame as well: one frame, never two, and he sees it there', () => {
    const s = game({ zone: 1, built: [BENCH], trips: 2 })
    s.cycle.wrecks = [{ zone: 1, seed: 9, look: 0, frame: true, got: '' }]
    expect(cycle.loot(s, s.cycle.wrecks[0])).toBe(cycle.FRAME)
    Object.assign(s.cycle.wrecks[0], { got: cycle.FRAME, wait: true })
    out(s, 0)
    const list = out(s, 1)
    expect(list).toEqual([{ zone: 1, seed: 9, look: 0, frame: true, got: cycle.FRAME, wait: true }])
    expect([cycle.takeOf(list[0]), cycle.takeOf({ frame: true, got: '' }), cycle.takeOf({ got: '' }), cycle.takeOf(w('chain')), cycle.busyAt(w('bikebar'))]).toEqual(['Забрать раму', 'Забрать раму', 'Обыскать велосипед', 'Забрать цепь', 'Забираю руль'])
    // It stands in the wood with its picture, and the hand can reach it.
    const world = createWorld(new Group(), s, true), o = world.objects.find((v: any) => v.t === 'wreck')
    expect([o.empty, o.fill === list[0]]).toEqual([false, true])
    world.clear()
    // Somebody who lost his frame finds one again, whatever else waits for him.
    const t = game({ zone: 0, built: [BENCH], rig: {}, trips: 4 })
    t.cycle.wrecks = [w('chain')]
    expect(out(t, 1).map((q: any) => [q.got, !!q.frame])).toEqual([['chain', false], ['', true]])
  })

  it('that lay in a box is not gone either', () => {
    const s = game({ zone: 1, built: [BENCH], rig, trips: 3 })
    s.rests = { '1:x:4': [{ k: 'nails', n: 3 }, { k: 'wheel', n: 1 }, null], '1:x:5': [{ k: 'log', n: 2 }], '2:x:1': [{ k: 'bikebar', n: 1 }] }
    const [late, ...more] = out(s, 0)
    expect([late.zone, late.got, late.wait, more]).toEqual([1, 'wheel', true, []])
  })

  it('and whatever a damaged game says about it, only what makes sense waits', () => {
    const load = (wrecks: any[]) => again({ ...game(), cycle: { wrecks } }).cycle.wrecks
    expect(load([w('gold'), w(''), w('no'), w('chain', { zone: 5 })])).toEqual([{ zone: 1, seed: 7, look: 2, got: 'no' }, { zone: 1, seed: 7, look: 2, got: '' }, { zone: 1, seed: 7, look: 2, got: 'no' }])
    // Three old bicycles of this trip, and what waits beside them.
    const plain = (seed: number) => ({ zone: 1, seed, look: 0, got: '' })
    expect(load([w('chain'), w('wheel'), plain(1), plain(2), plain(3), plain(4)])).toEqual([w('chain'), w('wheel'), plain(1), plain(2), plain(3)])
  })
})

describe('Sever chapter about the bicycle', () => {
  const key = (i: number) => STEPS[i]?.tasks[0].key ?? 'end', at = (k: string) => STEPS.findIndex((v: any) => v.tasks.some((t: any) => t.key === k))
  // The story of the version before, task by task.
  const BEFORE = ['open:truck', 'equip:weapon', 'kill', 'get:berry', 'eat', 'house', 'open:chest', 'get:stone', 'craft:axe', 'cut:tree', 'craft:pick', 'cut:rock', 'craft:knife', 'zone:1', 'once:gate', 'kill:deer', 'roast', 'craft:spear', 'kill:1', 'clear:bor', 'get:iron', 'build:bench', 'build:furnace', 'craft:ingot', 'craft:machete', 'kill:boss', 'get:coal', 'craft:steel', 'build:gunbench', 'craft:pistol', 'build:fort', 'up', 'build:siren', 'horde', 'build:radio', 'signal', 'wave', 'end']

  it('comes before the first human being: the frame, its stand, and then the bicycle', () => {
    const i = CHAPTERS.findIndex((c: any) => c.title === 'На двух колёсах')
    expect([CHAPTERS[i - 1].title, CHAPTERS[i + 1].title, CHAPTERS[i].steps.length]).toEqual(['Огонь и металл', 'Голос в эфире', 2])
    expect(CHAPTERS[i].steps.flatMap((v: any) => v.tasks.map((t: any) => [t.key, t.n]))).toEqual([['own:bikeframe', 1], ['rig:bikeframe', 1], ['build:bike', 1]])
    expect(JSON.stringify(CHAPTERS[i])).not.toMatch(/[–—!]/)
    // Nothing up to here needs a far place.
    for (const step of STEPS.slice(0, at('craft:crowbar') + 1)) for (const { goal } of step.tasks) { const [g, z] = goal.split(':'), cost = RECIPES[z]?.cost || BUILDS[z]?.cost || {}; expect(FAR, goal).not.toContain(+z); expect(Object.keys(cost).map((k) => cycle.afar(game(), k)).join(''), goal).toBe(''); expect(NODES[g] || ITEMS[g] ? +z || 0 : 0).toBeLessThan(3) }
  })

  it('counts parts wherever they lie, and is over at once for somebody who has built it already', () => {
    const s = game({ step: at('own:bikeframe'), zone: 2, built: [BENCH] }), [frame, stand] = STEPS[s.step].tasks, far = () => [inv.progress(s, frame), inv.progress(s, stand), inv.advance(s)]
    expect(far()).toEqual([0, 0, false])
    s.chest[14] = { k: 'bikeframe', n: 1 }
    expect(far()).toEqual([1, 0, false])
    // On its stand it is still found, and from there on he may put on whatever he finds.
    s.chest[14] = null
    s.rig = { bike: { bikeframe: 1 } }
    expect([...far(), key(s.step), inv.advance(s)]).toEqual([1, 1, true, 'build:bike', false])
    const old = game({ step: at('own:bikeframe'), built: [bike()] })
    old.count['build:bike'] = 1
    expect([inv.advance(old), inv.advance(old), key(old.step)]).toEqual([true, true, 'craft:crowbar'])
  })

  it('takes no task away from a game that has begun, wherever it stands: only behind the fence there is none any more', () => {
    for (const [i, k] of BEFORE.entries()) {
      const { rides: _r, cycle: _c, parts: _p, ...old } = game({ step: i, wave: 0 }), s = again(old)
      // Nobody lives with him: then the voice from the depot comes before its boss.
      expect(key(s.step), i + ' ' + k).toBe(k === 'kill:boss' ? 'craft:crowbar' : i > BEFORE.indexOf('up') ? 'end' : k)
      // Only once.
      expect(again(s).step).toBe(s.step)
    }
    // Two versions back: the task to clear the first road came in between as well.
    const { rides: _r, cycle: _c, parts: _p, ...old } = game({ cleared: undefined })
    expect([18, 19, 24, 29].map((step) => key(again({ ...old, step }).step))).toEqual(['kill:1', 'get:iron', 'craft:crowbar', 'build:fort'])
  })

  it('stands beside the story for everybody who is past it and still walks', () => {
    const s = game({ step: at('own:bikeframe'), built: [BENCH] })
    expect(cycle.errand(s)).toBeNull()
    s.step = at('kill:boss')
    expect(inv.errands(s)[0]).toMatchObject({ line: 'ride', id: 'bikeframe', goal: 'own:bikeframe' })
    s.chest[14] = { k: 'bikeframe', n: 1 }
    expect(cycle.errand(s)).toMatchObject({ id: 'bike', p: 0, n: 10, goal: 'build:bike' })
    s.rig = { bike: { bikeframe: 1, wheel: 2, chain: 1, bolts: 4 } }
    expect(cycle.errand(s)).toMatchObject({ id: 'bike', p: 3, n: 10 })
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
    expect([s.cycle, cycle.news(s)]).toEqual([{ dry: 0, had: { bikeframe: 0, wheel: 1, chain: 0, bikebar: 0, bikeseat: 0, bike: false }, wrecks: [], out: false, tank: 0, parts: { frame: 0, gastank: 0, tyre: 0, block: 0, moto: false } }, null])
    for (const v of [5, 'x', [], { dry: 'a', had: 3, wreck: 7, out: 1 }, { dry: -4, had: { wheel: NaN }, wreck: { zone: 5, seed: 1 } }, { dry: 1e9, wreck: { zone: 1, seed: 'q' } }, { wrecks: 3 }, { wrecks: [null, 4, { zone: 6, seed: 2 }, { zone: 1 }] }]) {
      const q = again({ ...game(), cycle: v }).cycle
      expect(q.dry >= 0 && q.dry < 100 && q.wrecks.length === 0 && q.out === false, JSON.stringify(v)).toBe(true)
    }
    // The one wreck of the version before is one of the old bicycles now, searched or not.
    const w = again({ ...game(), cycle: { dry: 3, had: { wheel: 0, chain: 0, bike: false }, wreck: { zone: 1, seed: 9, cart: true, got: 'wheel' }, out: false } })
    expect(w.cycle.wrecks).toEqual([{ zone: 1, seed: 9, look: 0, got: 'wheel' }])
    // And of the new ones none is searched twice, whatever a game says about them.
    expect(again({ ...game(), cycle: { wrecks: [{ zone: 2, seed: 1, look: 9, got: 'no' }, { zone: 2, seed: 2, look: 1, got: 'gold' }, { zone: 2, seed: 3, look: 2, got: '' }, { zone: 2, seed: 4, look: 2, got: '' }] } }).cycle.wrecks).toEqual([{ zone: 2, seed: 1, look: 3, got: 'no' }, { zone: 2, seed: 2, look: 1, got: 'no' }, { zone: 2, seed: 3, look: 2, got: '' }])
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
    Object.assign(s, { x: -4, z: -1, hp: 100, food: 100, water: 100, step: step('kill:boss'), base: {}, buff: null, track: 'main', prints: [], folk: {}, roads: freed('bor', 'quarry', 'depot') })
    Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'once:gate': 1, 'call:carpenter': 1, call: 1, 'open:chest': 1 })
    s.gear = { weapon: { k: 'bat', n: 1, w: 60 }, gun: { k: 'pistol', n: 1, w: 30 }, knife: null, back: { k: 'pack', n: 1 }, quick: null, head: null, body: null, legs: null, feet: null }
    s.bag.fill(null)
    s.chest = Array(15).fill(null)
    s.built.length = 0
    s.rests = {}
    s.rig = {}
    s.cycle = { ...(inv.fresh() as any).cycle }
    g.changed()
  }, 30000)

  it('keeps him at home without one, and says why, on the map too', async () => {
    g.travel(3)
    expect([$('#toast').textContent, s.zone]).toEqual([cycle.WHY.none, 0])
    s.chest[0] = { k: 'wheel', n: 1 }
    s.bag[0] = { k: 'bolts', n: 6 }
    g.panel.open('map', { place: 3 })
    // One line, and not a table of all its parts.
    expect([text('.plan .why'), $('.plan .tiles'), $('.plan footer')]).toEqual([cycle.WHY.none, null, null])
    // Only what he can walk to is not locked: his house, the woods and the mines around it.
    expect([...document.querySelectorAll<HTMLElement>('.pin:not(.shut)')].map((e) => e.dataset.pin)).toEqual(['0', '1:pine1', '1:pine2', '1:pine3', '2:mine1', '2:mine2'])
    expect($('[data-op=go]')).toBeNull()
    $('.pin[data-pin="1:pine1"]').click()
    expect([text('.view-map h1'), text('.common .rare')]).toEqual(['Северный бор', 'Части велосипеда'])
  })

  it('leads the story to the bicycle first: its stand, the frame, what he finds, and then the rest', () => {
    const mark = () => { const m = g.goal(); return [m.zone, m.at?.t, m.k, m.tip].filter((v) => v !== undefined) }, sorted = () => Object.assign(s.chest, { 0: null, 1: null, 2: null, 3: null, 4: null })
    // The boss waits in the depot, and Семён too. Without a bench there is no stand yet: first the wood for that one,
    // and the mark lies on it.
    expect(mark()).toEqual(['stick'])
    s.built.push({ ...BENCH })
    g.world.add('bench', -14, -14, 0, { built: s.built[0] })
    g.changed()
    expect(mark()).toEqual([1, 'Рама: лежит в траве ближнего бора'])
    s.chest[0] = { k: 'bikeframe', n: 1 }
    g.changed()
    expect(mark()).toEqual(['rig', 'Поставить раму'])
    // The task of the story says the same.
    s.step = step('own:bikeframe')
    expect(mark()).toEqual(['rig', 'Поставить раму'])
    s.step = step('kill:boss')
    sorted()
    s.rig = { bike: { bikeframe: 1 } }
    g.changed()
    expect(mark()).toEqual([1, 'Колесо: старые велосипеды в бору и карьере'])
    // Whatever he has goes on at once.
    s.chest[0] = { k: 'chain', n: 1 }
    g.changed()
    expect(mark()).toEqual(['rig', 'Собирать велосипед: 1 из 10'])
    sorted()
    s.rig = { bike: { bikeframe: 1, wheel: 2, chain: 1, bikebar: 1, bikeseat: 1, pedals: 1, carrier: 1, bolts: 5, ingot: 5, tape: 3 } }
    g.changed()
    expect(mark()).toEqual([1, 'Изолента: ящики в бору и карьере'])
    s.rig = {}
    s.step = step('kill:boss')
    s.built.push(bike())
    // It stands in the yard: the mark leads to the border at once, he rides off on it wherever it stands.
    g.load(); empty()
    expect(mark()).toEqual([3])
    s.riding = 'bike'
    expect(mark()).toEqual([3])
    s.riding = ''
  })

  it('makes a moment of every find: the box rings, a card counts, he says a word, and the story knows it', async () => {
    s.step = step('build:bike')
    s.built.push({ ...BENCH })
    s.rig = { bike: { bikeframe: 1 } }
    g.changed()
    document.querySelectorAll('.brought').forEach((e) => e.remove())
    await go(1)
    const boxes = g.world.objects.filter((o: any) => o.t === 'crate'), open = (o: any) => { Object.assign(s, { x: o.x + 1, z: o.z }); g.use(o); for (let i = 0; i < 40 && g.job; i++) g.update(0.05) }
    // Rare as they are in a box: this time he is lucky.
    const luck = (o: any) => { const m = vi.spyOn(Math, 'random').mockReturnValue(0.001); open(o); m.mockRestore() }
    luck(boxes[0])
    // It is rare, and a spring may lie beside it that is just as rare.
    const cell = [...document.querySelectorAll('.store .art.r3')].map((e) => e.closest('.cell')!).find((e) => /^Велосипедн/.test(e.getAttribute('aria-label') || ''))
    expect(cell).toBeTruthy()
    // As long as the window is open there is no card.
    $('[data-op=takeall]').click()
    expect([g.panel.mode, text('.part h3')]).toEqual([null, ITEMS.wheel.name])
    // Six pieces: the frame on its stand is one of them.
    expect([text('.part strong'), document.querySelectorAll('.part i.have').length, s.cycle.dry]).toEqual(['2 из 6', 2, 0])
    // One in one trip: the next boxes have nothing more for him.
    luck(boxes[1])
    expect($('.store .cell.rare')).toBeNull()
    g.panel.close(true)
    // On the next trip auto mode takes it as well, and he is told just the same.
    document.querySelectorAll('.brought').forEach((e) => e.remove())
    s.trips++
    g.setAuto(true)
    luck(boxes[2])
    g.setAuto(false)
    expect([document.querySelectorAll('.part i.have').length, cycle.lack(s).length]).toEqual([3, 3])
  }, 30000)

  it('searches an old bicycle with one hand: no window opens, and the part is his or there was none', async () => {
    s.step = step('build:bike')
    s.built.push({ ...BENCH })
    s.rig = { bike: { bikeframe: 1 } }
    g.changed()
    await go(1)
    document.querySelectorAll('.brought').forEach((e) => e.remove())
    // Every wood is another one: here nothing else grows within his reach, and no box stands there.
    for (const q of [...g.world.objects]) if (q.t === 'wreck' || ((q.node || q.t === 'crate') && Math.hypot(q.x + 3, q.z - 12.6) < 3.5)) { g.world.remove(q); q.g.removeFromParent() }
    // Somebody may be knocking somewhere in this wood, that is another story.
    const floats = () => [...document.querySelectorAll('#floats > span')].map((e) => plain(e.textContent)).filter((v) => v !== 'тук'), plain = (v?: string | null) => v?.replace(/\u2011/g, '-').replace(/\s+/g, ' ').trim(), near = () => Object.assign(s, { x: -3, z: 13.3 })
    const lay = (seed: number) => { const w = { zone: 1, seed, look: seed % 4, got: '' }; s.cycle.wrecks = [w]; return g.world.add('wreck', -3, 12, 0.4, { r: 0.7, fill: w, name: cycle.WRECK }) }, gone = (o: any) => { g.world.remove(o); o.g.removeFromParent(); document.querySelectorAll('#floats > span').forEach((e) => e.remove()) }
    // The first one: he says what such a thing is good for, once and never again.
    s.count['once:wreck'] = 0
    document.querySelectorAll('#floats > span').forEach((e) => e.remove())
    const o = lay(11)
    s.cycle.dry = 60
    near()
    run(0.3)
    expect([g.nearest(), plain($('#speech').textContent), $('#tip').textContent]).toEqual([o, cycle.SAYS.wreck, 'Обыскать велосипед'])
    g.use(o)
    // He crouches at it for two or three seconds, and nothing opens.
    run(1.2)
    g.animate(0.05)
    expect([$('.does').textContent, g.panel.mode, !!o.empty]).toEqual(['Обыскиваю велосипед', null, false])
    run(1.4)
    const k = cycle.PARTS.find((v: string) => of(s.bag, v))!
    expect([!!k, o.empty, s.cycle.wrecks[0].got, g.panel.mode, floats()]).toEqual([true, true, k, null, ['+1 ' + ITEMS[k].name]])
    expect(text('.part strong')).toBe('2 из 6')
    // It stays where it is, and the hand leaves it alone.
    expect([g.world.objects.includes(o), g.nearest() === o]).toEqual([true, false])
    gone(o)
    // An empty one says so. On the same trip there is never a second part.
    s.rig.bike = { ...s.rig.bike, bolts: 5, tape: 10 }
    const e = lay(12)
    near()
    run(0.1)
    g.use(e)
    run(2.6)
    expect([e.empty, s.cycle.wrecks[0].got, floats()]).toEqual([true, 'no', ['Пусто']])
    gone(e)
    // Without any room with him the part stays where it is. Nothing flies home, and he is told so in one line, with its picture.
    document.querySelectorAll('.brought').forEach((e) => e.remove())
    s.trips++
    s.cycle.dry = 60
    s.bag.fill({ k: 'log', n: 20 })
    const f = lay(13), w = s.cycle.wrecks[0], rare = () => cycle.PARTS.reduce((a: number, v: string) => a + of(s.chest, v) + of(s.bag, v), 0), had = rare()
    near()
    run(0.1)
    g.use(f)
    run(2.6)
    const what = w.got
    expect([!!f.empty, w.wait, cycle.PARTS.includes(what), rare() - had, $('.part')]).toEqual([false, true, true, 0, null])
    expect(floats()).toEqual([cycle.FULL(what)])
    expect(cycle.FULL(what)).toMatch(/^Рюкзак полон\. \S+ ждёт здесь$/)
    expect(document.querySelector('#floats .found .art')).not.toBeNull()
    // The hand names it now, and the mark leads to it. He takes it without searching once more, but without room he cannot.
    s.step = step('build:bike')
    run(0.1)
    expect([g.nearest() === f, $('#tip').textContent, g.goal().at === f]).toEqual([true, cycle.takeOf(w), true])
    expect($('#tip').textContent).toMatch(/^Забрать (колесо|цепь|руль|седло)$/)
    const dice = [s.cycle.dry, s.cycle.day]
    document.querySelectorAll('#floats > span').forEach((e) => e.remove())
    g.use(f)
    run(1)
    expect([w.wait, rare() - had, floats()]).toEqual([true, 0, [cycle.FULL(what)]])
    // The page is loaded again: it still waits there.
    expect(again(s).cycle.wrecks).toEqual([{ zone: 1, seed: 13, look: 1, got: what, wait: true }])
    // With one free place it is his in less than a second: it lies in his backpack, with its picture and the row of parts.
    s.bag[3] = null
    document.querySelectorAll('#floats > span').forEach((e) => e.remove())
    g.use(f)
    run(1)
    expect([f.empty, w.wait, s.bag[3], floats(), [s.cycle.dry, s.cycle.day]]).toEqual([true, undefined, { k: what, n: 1 }, ['+1 ' + ITEMS[what].name], dice])
    expect([document.querySelector('#floats .found .art') !== null, text('.part h3')]).toEqual([true, ITEMS[what].name])
    gone(f)
    // At home it stays on him until he puts it away.
    await go(0)
    expect([of(s.bag, what), of(s.chest, what)]).toEqual([1, 0])
  }, 60000)

  it('lets what he left there wait in the next wood: near the way in, and he says so', async () => {
    s.step = step('build:bike')
    s.built.push({ ...BENCH })
    s.rig = { bike: { bikeframe: 1 } }
    s.cycle.wrecks = [{ zone: 1, seed: 4711, look: 0, got: 'chain', wait: true }]
    g.changed()
    // Beside the stand and on the glass he reads where it is.
    expect([g.goal().zone, g.goal().tip]).toEqual([1, 'Цепь: ждёт в бору на старом велосипеде'])
    const rig = await import('../../sever/rig.js' as string)
    expect(rig.no(s, 'bike', 'chain')).toBe('Цепь: ждёт в бору на старом велосипеде')
    await go(1)
    const o = g.world.objects.find((v: any) => v.t === 'wreck')
    expect([o.fill.got, o.fill.wait, o.empty, g.goal().at === o, g.goal().tip]).toEqual(['chain', true, false, true, 'Цепь ждёт на старом велосипеде'])
    expect(Math.hypot(o.x - s.x, o.z - s.z)).toBeLessThan(17)
    Object.assign(s, { x: o.x + 0.9, z: o.z })
    run(0.2)
    expect(text('#speech')).toBe('Цепь на месте.')
    g.use(o)
    run(1)
    expect([of(s.bag, 'chain'), s.cycle.wrecks.some((w: any) => w.wait)]).toEqual([1, false])
    // What he fetched is not the find of this day: the others here are as good as ever.
    expect(s.cycle.day).not.toBe(s.trips)
    // In automatic mode he does not run to it without any room, and with room he fetches it by himself.
    Object.assign(o.fill, { got: 'wheel', wait: true })
    o.empty = false
    for (const q of [...g.world.objects]) if (q !== o && (q.node || q.loot || q.t === 'wreck')) { g.world.remove(q); q.g.removeFromParent() }
    g.world.place?.finds.splice(0)
    // Nobody is near whom he would have to see to first.
    for (const f of g.foes.splice(0)) f.g.removeFromParent()
    s.bag.fill({ k: 'log', n: 20 })
    Object.assign(s, { x: o.x + 3, z: o.z + 1 })
    g.setAuto(true)
    run(0.5)
    expect([g.auto, o.fill.wait, g.job]).toEqual([false, true, null])
    s.bag[0] = null
    // From where he stood before: there he gets at it, whatever else stands around it in this wood.
    Object.assign(s, { x: o.x + 0.9, z: o.z })
    for (let i = 0; i < 20 && !o.empty; i++) { if (!g.auto) g.setAuto(true); run(1) }
    g.setAuto(false)
    expect([of(s.bag, 'wheel'), o.empty]).toEqual([1, true])
  }, 60000)

  it('comes along wherever he goes, and its box is emptied at home by one button', async () => {
    s.built.push(bike())
    g.changed()
    s.step = step('kill:boss')
    await go(1)
    const there = () => g.world.objects.find((o: any) => o.t === 'bike')
    expect([!!there(), s.cycle.out, s.riding]).toEqual([true, true, ''])
    // In an older game he is out there on foot: the depot is out of reach, and he walks home.
    s.cycle.out = false
    g.travel(3)
    expect([s.zone, $('#toast').textContent, g.goal().zone, g.goal().tip]).toEqual([1, cycle.WHY.home, 0, cycle.WHY.home])
    g.panel.open('map', { place: 3 })
    expect([text('.plan .why'), $('.plan .tiles')]).toEqual([cycle.WHY.home, null])
    g.panel.close(true)
    await go(0)
    expect([s.zone, s.riding, s.built.filter((b: any) => b.t === 'bike').length]).toEqual([0, '', 1])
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
    expect([of(s.chest, 'chip'), of(s.built[0].store, 'chip'), s.cycle.out, !!there()]).toEqual([0, 2, false, true])
    g.panel.open('stock', { home: true })
    $('[data-op=unload]').click()
    expect([of(s.chest, 'chip'), s.built[0].store.some(Boolean), $('.stock footer').textContent]).toEqual([2, false, 'Готово'])
    g.panel.close()
  }, 60000)

  it('opens the map as soon as it stands, and tells him where he can go now', async () => {
    s.step = 99
    s.built.push(bike())
    // The title of the place from his way home would have the first word.
    $('#banner').className = ''
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    g.changed()
    vi.advanceTimersByTime(700)
    vi.useRealTimers()
    expect(text('.part')).toMatch(/^Велосипед готовТеперь вы всегда на колёсах\. Доедет и туда: Грузовое депо, Дубовый лес/)
  })

  it('opens the map when he sits on it at home, not when he comes home on it, and lets him ride about in the yard', async () => {
    s.built.push(bike())
    g.load(); empty()
    Object.assign(s, { step: step('kill:boss') })
    const o = g.world.objects.find((v: any) => v.t === 'bike')
    Object.assign(s, { x: o.x + 0.9, z: o.z })
    run(0.1)
    g.use()
    run(1)
    expect([g.saddle.on, g.saddle.way, g.panel.mode, text('.plan h1')]).toEqual(['bike', 'ride', 'map', 'Грузовое депо'])
    $('#close').click()
    run(0.5)
    expect([g.saddle.on, g.panel.mode]).toEqual(['bike', null])
    // While somebody is after him nobody is asked where he wants to go.
    g.saddle.off(); run(2)
    const near = vi.spyOn(g.siege, 'near').mockReturnValue(true)
    Object.assign(s, { x: g.world.objects.find((v: any) => v.t === 'bike').x + 0.9, z: g.world.objects.find((v: any) => v.t === 'bike').z })
    run(0.1); g.use(); run(1)
    expect([g.saddle.on, g.panel.mode]).toEqual(['bike', null])
    near.mockRestore()
    g.saddle.off(); run(2)
  })

  it('at home he gets off by himself when he comes in on it, and out there he sits on it', async () => {
    s.built.push(bike())
    s.roads = Object.fromEntries((Object.values(ROADS) as any[]).filter(isRun).map((r) => [r.id, { v: 2, dead: r.groups.flatMap(foesOf) }]))
    g.load(); empty()
    const ride = async (i: number) => { if (g.panel.mode) g.panel.close(true); g.leave(i); for (let n = 0; n < 900 && (s.zone !== i || g.paused); n++) await new Promise((r) => setTimeout(r, 8)); empty() }
    await ride(1)
    expect([s.zone, g.saddle.on, s.riding, s.cycle.out]).toEqual([1, 'bike', 'bike', true])
    // He walks about, and leaves from wherever he stands: it comes home with him.
    run(1); g.saddle.off(); run(1)
    expect([g.saddle.on, s.riding]).toEqual(['', ''])
    await ride(0)
    run(2)
    expect([s.zone, g.saddle.on, s.riding, s.cycle.out, g.world.objects.filter((o: any) => o.t === 'bike').length]).toEqual([0, '', '', false, 1])
    if (g.panel.mode) g.panel.close(true)
  }, 60000)

  it('has its box behind it at home as well, beside all he owns, and what he puts there stays there', async () => {
    s.built.push({ ...bike(), x: 2, z: 9, rot: 3.7 })
    s.chest[0] = { k: 'zipgun', n: 1, w: 9 }; s.chest[1] = { k: 'log', n: 12 }; s.bag[2] = { k: 'rope', n: 4 }
    s.count['open:chest'] = 1
    g.load(); empty(); g.changed()
    const o = g.world.objects.find((v: any) => v.t === 'bike'), box = () => s.built.at(-1).store.map((v: any, i: number) => v && i + v.k + v.n).filter(Boolean)
    // It leans against its wall: he stands beside its rear wheel, on the side where he can.
    for (const u of [0.9, -0.9]) { Object.assign(s, { x: o.x - Math.sin(o.rot) * 0.6 + Math.cos(o.rot) * u, z: o.z - Math.cos(o.rot) * 0.6 - Math.sin(o.rot) * u }); run(0.1); if (g.nearest()) break }
    expect(g.nearest()).toMatchObject({ t: 'saddle', what: 'box', label: 'Багажник: 0 из 15' })
    g.use()
    expect([g.panel.mode, text('.store h2'), document.querySelectorAll('.store [data-slot^="bike:"]').length]).toEqual(['boot', 'Багажник', 15])
    // First his backpack, then all that lies at home.
    expect([...document.querySelectorAll('.goods h3')].map((e) => e.textContent)).toEqual([expect.stringMatching(/^(Рюкзак|Карманы)$/), expect.stringMatching(/^Склад\d+ \/ \d+$/)])
    const tap = (q: string) => { const e = $(q); e.dispatchEvent(Object.assign(new MouseEvent('pointerdown', { bubbles: true }), { pointerId: 1 })); e.dispatchEvent(Object.assign(new MouseEvent('pointerup', { bubbles: true }), { pointerId: 1 })) }
    tap('.goods button.ware'); tap('.goods [data-slot="bag:2"]'); tap('.goods button.ware')
    expect([box(), of(s.chest, 'log'), s.bag[2]]).toEqual([['0zipgun1', '1rope4', '2log5'], 7, null])
    // Back home with a tap on it.
    tap('.store [data-slot="bike:1"]')
    expect([box(), of(s.chest, 'rope')]).toEqual([['0zipgun1', '2log5'], 4])
    g.panel.close()
    // He goes and comes back: it still lies there, and unloading what he has brought leaves it there.
    await go(1)
    s.bag[0] = { k: 'iron', n: 3 }; s.built.at(-1).store[5] = { k: 'iron', n: 2 }
    await go(0)
    g.panel.open('stock', { home: true })
    $('[data-op=unload]').click()
    expect([box(), of(s.chest, 'iron'), s.bag.some(Boolean)]).toEqual([['0zipgun1', '2log5'], 5, false])
    g.panel.close(true)
  }, 60000)
})
