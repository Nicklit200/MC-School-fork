import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import { Group } from 'three'
// @ts-ignore: plain JS game module
import * as cycle from '../../sever/cycle.js'
// @ts-ignore: plain JS game module
import * as wheels from '../../sever/wheels.js'
// @ts-ignore: plain JS game module
import * as rig from '../../sever/rig.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import * as pack from '../../sever/pack.js'
// @ts-ignore: plain JS game module
import { line } from '../../sever/people.js'
// @ts-ignore: plain JS game module
import { BUILDS, FOES, LOOT, STAYS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { POOLS } from '../../sever/loot.js'
// @ts-ignore: plain JS game module
import { CAR, MOTO, RIDE, ROADS, RUN, feelOf, finishRun, foesOf, isRun, left, startRun, stepRun } from '../../sever/roads.js'
// @ts-ignore: plain JS game module
import { go } from '../../sever/tools/robot.js'
// @ts-ignore: plain JS game module
import { scenery } from '../../sever/models.js'
// @ts-ignore: plain JS game module
import { createWorld } from '../../sever/world.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// The motorcycle: where its four parts lie, that each of them is there once, the petrol, which of his two vehicles comes
// along, and the ride. The last part plays the real game without a picture: only the renderer is made of paper.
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
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} render() {} compile() {}
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})

// The pictures of the big places are not needed for the rules, and here nothing can load them.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))

const freed = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, { v: 2, been: true, dead: ROADS[id].groups.flatMap(foesOf) }]))
const bike = () => ({ t: 'bike', x: 0, z: 0, rot: 0, store: Array(15).fill(null) }) as any, moto = () => ({ t: 'moto', x: 3, z: 6, rot: 0, store: Array(45).fill(null) }) as any
const game = (more: object = {}) => Object.assign(inv.fresh(), more) as any, again = (s: any) => inv.restore(JSON.stringify(s), null) as any
const cans = (n: number) => [...(n ? [{ k: 'fuel', n }] : []), ...Array(15 - (n ? 1 : 0)).fill(null)]
const breathe = () => new Promise((done) => setTimeout(done))

describe('Sever petrol and what he sits on', () => {
  // He sits on it and is there: the rule of travel() in game.js without a picture. ride: is there a road through the fog?
  const go = (s: any, i: number, by: string | null = null, ride = true) => { if (by !== null) s.riding = by; cycle.mount(s, i, ride); cycle.depart(s, i); s.zone = i }

  it('knows what gets him where, and what he would best take', () => {
    const s = game({ built: [bike(), moto()], chest: cans(0) })
    // The depot by bicycle, the farm only with an engine, and without petrol that one stays where it is.
    expect([cycle.steed(s, 3), cycle.petrol(s), cycle.grounded(s, 3), cycle.grounded(s, 4)]).toEqual(['bike', 0, '', 'tank'])
    s.chest[0] = { k: 'fuel', n: 2 }
    expect([cycle.steed(s, 3), cycle.steed(s, 4), cycle.petrol(s), cycle.grounded(s, 4)]).toEqual(['moto', 'moto', 2, ''])
    // What he sat on last comes first, as far as it gets there.
    s.cycle.pick = 'bike'
    expect([cycle.steed(s, 3), cycle.steed(s, 4)]).toEqual(['bike', 'moto'])
    // A canister in the backpack or in one of the boxes counts as well.
    const t = game({ built: [bike(), moto()], chest: cans(0) })
    t.built[0].store[3] = { k: 'fuel', n: 1 }
    expect(cycle.steed(t, 4)).toBe('moto')
    // Without a bicycle and without petrol he does not get far, and hears why.
    const u = game({ built: [moto()], chest: cans(0) })
    expect([cycle.steed(u, 3), cycle.grounded(u, 3), cycle.grounded(u, 1)]).toEqual(['', 'dry', ''])
    expect(cycle.WHY.dry).toMatch(/канистра/)
    expect([cycle.grounded(game(), 3), cycle.grounded(game({ built: [moto()], chest: cans(1) }), 3)]).toEqual(['none', ''])
  })

  it('says what he has to sit on first, on foot, on the wrong one, and wherever something of his waits', () => {
    const s = game({ built: [bike(), moto()], chest: cans(2) })
    s.cycle.pick = 'bike'
    // On his feet: near by he walks, everything else asks for a saddle.
    expect([0, 1, 2, 3, 4].map((i) => cycle.afoot(s, i))).toEqual(['', '', '', 'bike', 'moto'])
    expect(cycle.lineOf(s, 3)).toBe('Пешком не дойти. Сядьте на велосипед')
    s.riding = 'bike'
    expect([1, 3, 4].map((i) => cycle.afoot(s, i))).toEqual(['', '', 'moto'])
    expect(cycle.lineOf(s, 4)).toBe('На этом не доехать. Сядьте на мотоцикл')
    s.riding = 'moto'
    expect([1, 3, 4].map((i) => cycle.afoot(s, i))).toEqual(['', '', ''])
    // Nothing in the tank and nothing on the shelves, and the roads are not free: with that he gets nowhere.
    s.chest = cans(0)
    expect([1, 3].map((i) => cycle.afoot(s, i))).toEqual(['bike', 'bike'])
    expect([1, 3].map((i) => cycle.afoot({ ...s, built: [moto()] }, i))).toEqual(['feet', ''])
    // Out there: whatever he has come on goes with him, wherever he goes, also home.
    s.chest = cans(2)
    go(s, 4, 'moto')
    expect([cycle.came(s), cycle.afoot(s, 0), cycle.afoot(s, 5)]).toEqual(['moto', '', ''])
    s.riding = ''
    expect([cycle.afoot(s, 0), cycle.afoot(s, 5), cycle.lineOf(s, 0)]).toEqual(['moto', 'moto', 'Сядьте на мотоцикл'])
    // Somebody he leads home walks beside him, and he pushes it.
    expect(cycle.afoot({ ...s, follow: { k: 'smelter' } }, 0)).toBe('')
    for (const t of [...Object.values(cycle.SIT), ...Object.values(cycle.FORGOT), ...Object.values(cycle.WHY)] as string[]) expect(t).not.toMatch(/[—–]|undefined/)
  })

  it('does not start with an empty tank, except where every road is free, and out there always', () => {
    const s = game({ built: [bike(), moto()], chest: cans(0) })
    expect([cycle.still(s, 'bike'), cycle.still(s, 'moto')]).toEqual(['', 'empty'])
    expect(cycle.WHY.empty).toMatch(/не заводится/)
    expect(cycle.still({ ...s, roads: freed('bor') }, 'moto')).toBe('')
    expect(cycle.still({ ...s, zone: 4 }, 'moto')).toBe('')
    s.chest[0] = { k: 'fuel', n: 1 }
    expect(cycle.still(s, 'moto')).toBe('')
  })

  it('costs one canister for the way there and back, however many places he sees on it', () => {
    const s = game({ built: [bike(), moto()], chest: cans(3) })
    go(s, 4, 'moto')
    expect([s.cycle.out, cycle.petrol(s), cycle.rides(s), cycle.waiting(s)?.t]).toEqual(['moto', 0, 'moto', 'moto'])
    go(s, 5); go(s, 7); go(s, 5)
    expect([s.cycle.out, inv.sumOf(s.chest, 'fuel')]).toEqual(['moto', 2])
    go(s, 0)
    expect([s.cycle.out, cycle.petrol(s), s.cycle.tank]).toEqual([false, 2, 0])
    // To the wood he walks, and that costs nothing.
    go(s, 1, '')
    expect([s.cycle.out, cycle.waiting(s), cycle.grounded(s, 3)]).toEqual([false, null, 'home'])
    go(s, 0)
    expect(cycle.petrol(s)).toBe(2)
    // The bicycle leaves the petrol at home, also when it goes to the wood with him.
    go(s, 1, 'bike')
    expect([s.cycle.out, cycle.waiting(s)?.t, cycle.grounded(s, 3)]).toEqual([true, 'bike', ''])
    go(s, 0)
    expect(cycle.petrol(s)).toBe(2)
  })

  it('takes the canister where it is needed: over free roads none, from there on a road that is not free one of those he has with him', () => {
    const s = game({ built: [bike(), moto()], chest: cans(1), roads: freed('bor', 'quarry', 'depot', 'farm') })
    go(s, 4, 'moto', false)
    expect([s.cycle.tank, s.cycle.drop, inv.sumOf(s.chest, 'fuel')]).toEqual([0, true, 1])
    // The road to the town is not free. What stands at home does not help him here.
    expect([cycle.grounded(s, 5), cycle.grounded(s, 0), cycle.grounded(s, 3)]).toEqual(['tank', '', ''])
    s.built[1].store[4] = { k: 'fuel', n: 1 }
    expect(cycle.grounded(s, 5)).toBe('')
    go(s, 5)
    expect([s.cycle.tank, s.built[1].store[4]]).toEqual([2, null])
    go(s, 4); go(s, 0)
    expect([s.cycle.tank, cycle.petrol(s)]).toEqual([0, 1])
  })

  it('loses none to a run that went wrong or to a new start of the page, and is empty after he fainted', () => {
    let s = game({ built: [bike(), moto()], chest: cans(2), riding: 'moto' })
    // Three attempts on the same road, one of them after the page was loaded again.
    cycle.mount(s, 4); cycle.mount(s, 4)
    s = again(s)
    expect([s.cycle.tank, s.cycle.out, cycle.petrol(s), cycle.steed(s, 4), s.riding]).toEqual([1, 'moto', 1, 'moto', 'moto'])
    cycle.mount(s, 4)
    expect(cycle.petrol(s)).toBe(1)
    // The last canister is in the tank: he can still go. If he takes the bicycle instead, it stays in there.
    s.chest = cans(0)
    expect(cycle.steed(s, 4)).toBe('moto')
    go(s, 3, 'bike')
    expect([s.cycle.out, s.cycle.tank]).toEqual([true, 1])
    go(s, 0)
    go(s, 4, 'moto')
    expect([s.cycle.out, s.cycle.tank, cycle.petrol(s)]).toEqual(['moto', 2, 0])
    // The page is loaded again far from home: it still stands there, and the way back is paid for.
    s = again(s)
    expect([s.zone, s.cycle.out, s.cycle.tank, cycle.waiting(s)?.t, cycle.grounded(s, 5), s.riding]).toEqual([4, 'moto', 2, 'moto', '', 'moto'])
    // He faints and is carried home: on his feet, and the tank is empty.
    cycle.carried(s)
    s.zone = 0
    expect([s.riding, s.cycle.out, s.cycle.tank, cycle.steed(s, 3)]).toEqual(['', false, 0, 'bike'])
    s.chest = cans(1)
    s.riding = 'moto'
    cycle.mount(s, 4)
    expect([s.cycle.tank, cycle.petrol(s)]).toEqual([1, 0])
  })

  it('stands at home where he had taken it from when it comes back without him, and where he left it otherwise', () => {
    const s = game({ built: [bike()] })
    // He has ridden to the border and is gone.
    Object.assign(s.built[0], { x: 20, z: 5, rot: 1, from: [2, 3, 0.5] })
    go(s, 3, 'bike')
    expect([s.built[0].x, s.built[0].z, s.built[0].rot, s.built[0].from]).toEqual([2, 3, 0.5, undefined])
    // On the saddle in the yard when the page goes away: that is written down as well, and anything odd is thrown away.
    const q = again({ ...game({ built: [{ ...bike(), from: [1, 2, 3] }] }), riding: 'bike' })
    expect([q.riding, q.built[0].from]).toEqual(['bike', [1, 2, 3]])
    for (const riding of ['moto', 'grom', 'horse', 7, null, undefined]) expect(again({ ...game({ built: [{ ...bike(), from: ['x'] }] }), riding }).riding, String(riding)).toBe('')
    expect(again({ ...game({ built: [bike()] }), riding: 'bike', zone: 2 }).riding).toBe('')
    expect(again({ ...game({ built: [bike()], cycle: { out: true, at: [3, 4, 1] } }), riding: 'bike', zone: 2 })).toMatchObject({ riding: 'bike', cycle: { out: true, at: [3, 4, 1] } })
  })

  it('stands in the window before an outing with what goes into its box, and there is nothing to choose', () => {
    const s = game({ built: [bike(), moto()], chest: cans(2), roads: freed('bor', 'quarry') }), road = { road: ROADS.farm, stop: 4 }
    expect([pack.route(road, 4, 0, 'moto').how, pack.route(road, 4, 0, 'bike').how, pack.route(road, 4, 0, 'grom').how, pack.route(road, 4).how]).toEqual(['На мотоцикле', 'На велосипеде', 'На «Громе»', 'Пешком'])
    expect([pack.boxOf(s, 'bike'), pack.boxOf(s, 'moto'), pack.boxOf(s, ''), pack.boxOf({ ...s, riding: 'moto' })]).toEqual([15, 45, 0, 45])
    // Whatever he sits on carries him over the near roads as well.
    expect(pack.route({ road: ROADS.bor, stop: 1 }, 3, 0, 'moto')).toMatchObject({ how: 'На мотоцикле', go: 'Ехать', goal: 3, engine: true })
    expect(pack.route({ road: ROADS.bor, stop: 1 }, 1, 0, '')).toMatchObject({ how: 'Пешком', go: 'Бежать' })
    // Nobody gets hold of him on a motorcycle: no word about the knife.
    Object.assign(s.gear, { knife: null, gun: null, quick: { k: 'bandage', n: 2 }, weapon: inv.make('machete') })
    expect([pack.lacks(s, true), pack.lacks(s, true, true)]).toEqual(['Без ножа захват отнимет здоровье', ''])
  })

  it('opens older games as before, and drops what makes no sense', () => {
    const old = again({ ...game({ built: [bike()] }), cycle: { dry: 2, had: { wheel: 0, chain: 0, bike: true }, wreck: null, out: true }, zone: 4 })
    expect([old.zone, old.cycle.out, old.cycle.tank, cycle.waiting(old)?.t]).toEqual([4, true, 0, 'bike'])
    // Somebody says he rides what he does not have.
    const odd = again({ ...game({ built: [bike()] }), cycle: { out: 'moto', tank: 7, pick: 'horse', parts: 3 }, zone: 4 })
    expect([odd.cycle.out, odd.cycle.tank, odd.cycle.pick, cycle.waiting(odd)?.t]).toEqual([true, 0, undefined, 'bike'])
    expect(wheels.found(odd)).toBe(null)
    // With only a motorcycle he is not carried home like somebody on foot.
    const far = again({ ...game({ built: [moto()] }), cycle: { out: 'moto', tank: 2 }, zone: 6 })
    expect([far.zone, far.cycle.out, far.news]).toEqual([6, 'moto', undefined])
  })

  it('empties its box at home like that of the bicycle', () => {
    const s = game({ built: [bike(), moto()] })
    s.count['open:chest'] = 1
    s.built[1].store[0] = { k: 'steel', n: 12 }; s.built[1].store[29] = { k: 'plastic', n: 7 }; s.built[0].store[1] = { k: 'nails', n: 4 }
    const { moved, lack } = stock.unload(s)
    expect(Object.fromEntries(moved)).toMatchObject({ steel: 12, plastic: 7, nails: 4 })
    expect([lack, s.built[0].store.some(Boolean), s.built[1].store.some(Boolean)]).toEqual([[], false, false])
    // No room left: it stays where it is, and he is told where.
    for (let i = 0; i < s.chest.length; i++) s.chest[i] = { k: 'log', n: 20 }
    s.built[1].store[2] = { k: 'steel', n: 3 }
    const full = stock.unload(s)
    expect([full.lack, stock.where(full.lack), s.built[1].store[2]]).toEqual([['moto'], 'в сумках мотоцикла', { k: 'steel', n: 3 }])
  })
})

// Out of the many outings one on which this thing lies in its place, or one on which it does not.
const outing = (k: string, lies = true) => { for (let trips = 1; ; trips++) if (wheels.lucky({ trips }, k) === lies) return trips }
describe('Sever big things of the motorcycle', () => {
  it('are asked for by nothing any more, and lie in nobody\'s pocket and in no box', () => {
    for (const k of wheels.BIGS.moto) expect(Object.keys(BUILDS.moto.cost), k).not.toContain(k)
    expect(Object.fromEntries(wheels.BIGS.moto.map((k: string) => [k, [wheels.LIE[k].zone, wheels.due(k)]]))).toEqual({ frame: [9, 1], gastank: [3, 1], tyre: [9, 2], block: [10, 1] })
    expect(Object.fromEntries(wheels.BIGS.grom.map((k: string) => [k, wheels.due(k)]))).toEqual({ bigwheel: 4, v8: 1, radiator: 1, pump: 1, gearbox: 1 })
    const lie = [...Object.values(LOOT), ...Object.values(FOES).map((f: any) => f.loot)].flatMap((t: any) => Object.keys(t)).concat(Object.values(POOLS).flatMap((p: any) => p.items.map((v: any) => v[0])))
    for (const k of wheels.BIGS.moto) { expect(lie, k).not.toContain(k); expect(STAYS, k).not.toContain(k) }
    expect(lie).toContain('fuel')
    for (const t of [...Object.values(wheels.LIE).flatMap((v: any) => [v.take, v.busy, v.spy]), ...wheels.BIGS.moto.map((k: string) => wheels.says(k)), wheels.RUNS]) expect(t).not.toMatch(/[—–]/)
  })

  it('are a rare stroke of luck: about one outing in sixteen has this one, and a new start of the page changes nothing', () => {
    for (const k of [...wheels.BIGS.moto, ...wheels.BIGS.grom]) {
      const n = Array.from({ length: 4000 }, (_, trips) => wheels.lucky({ trips }, k)).filter(Boolean).length / 4000
      expect(n, k).toBeGreaterThan(0.045)
      expect(n, k).toBeLessThan(0.075)
    }
    const s = game({ trips: outing('frame') })
    expect([wheels.lies(s, 'frame'), wheels.lies(again(s), 'frame'), wheels.lies({ ...s, trips: outing('frame', false) }, 'frame')]).toEqual([true, true, false])
  })

  it('are there as long as he can use them, never twice, and come back when one got lost', () => {
    const s = game({ trips: outing('frame') })
    expect(wheels.lies(s, 'frame')).toBe(true)
    // It lies at home, in a box, or in a cupboard far away: still his.
    s.bag[0] = { k: 'frame', n: 1 }
    expect(wheels.lies(s, 'frame')).toBe(false)
    s.bag[0] = null; s.places[4] = { loot: { '0:1:1': { t: 0, g: 0, s: [['frame', 1, 0]], k: 1 } } }
    expect(wheels.lies(s, 'frame')).toBe(false)
    s.places = {}
    // He dies with it in his backpack: it is gone, and it lies in its old place again.
    s.bag[0] = { k: 'frame', n: 1 }
    s.zone = 9
    expect([wheels.lies(s, 'frame'), inv.afterDeath(s).map(([k]: [string]) => k).includes('frame'), s.bag[0], wheels.lies(s, 'frame')]).toEqual([false, true, null, true])
    s.zone = 0
    // The node is complete, whatever it was put together from, or the motorcycle stands: nothing lies anywhere.
    s.rig = { moto: { frame: 2 } }
    expect(wheels.lies(s, 'frame')).toBe(false)
    s.rig = {}; s.built.push(moto())
    expect(wheels.lies(s, 'frame')).toBe(false)
  })

  it('are told once each, and he who had some already hears nothing', () => {
    const s = again(game())
    expect(wheels.found(s)).toBe(null)
    s.bag[0] = { k: 'gastank', n: 1 }
    expect([wheels.found(s), wheels.found(s)]).toEqual([{ k: 'gastank' }, null])
    s.bag[1] = { k: 'tyre', n: 2 }
    expect([wheels.found(s), wheels.found(s)]).toEqual([{ k: 'tyre' }, null])
    expect(wheels.found(again(s))).toBe(null)
    s.bag.fill(null); s.built.push(moto())
    expect([wheels.found(s), wheels.found(s)]).toEqual([{ k: 'moto' }, null])
    const had = game({ chest: [{ k: 'frame', n: 1 }, ...Array(14).fill(null)] })
    delete had.cycle.parts
    expect(wheels.found(again(had))).toBe(null)
  })

  it('are nothing the mechanic asks for: he wants the motorcycle, and says how far it is', () => {
    const s = game({ truck: Array(15).fill(null), chest: Array(15).fill(null), roads: freed('bor', 'quarry'), folk: { mechanic: { x: 1, z: 1, t: 0 } }, built: [bike(), { t: 'garage', x: 0, z: 0, rot: 0, grade: 1 }] })
    expect(line(s, 'mechanic')).toMatchObject({ id: 'parts', text: 'Собрать мотоцикл', far: '0%', goal: 'build:moto' })
    s.chest[0] = { k: 'gasket', n: 9 }
    expect(line(s, 'mechanic')).toMatchObject({ id: 'moto', far: '0%', goal: 'build:moto' })
    rig.fill(s, 'moto', 'block', 'gasket'); rig.fill(s, 'moto', 'carb', 'gasket')
    expect(line(s, 'mechanic')).toMatchObject({ id: 'parts', far: rig.percent(s, 'moto') + '%', goal: 'build:moto' })
    s.built.push(moto())
    // It stands. What comes next is the car, see severGrom.test.ts.
    expect(line(s, 'mechanic')).toMatchObject({ id: 'up3', goal: 'up:garage' })
  })
})

describe('Sever ride on the motorcycle', () => {
  const { farm, depot, town, hospital, bor } = ROADS as any
  // A road without a crowd: whoever is needed is put into the field by hand.
  const empty = (hero: object = {}) => { const run = startRun({}, farm, false, 7, { by: 'moto', ...hero }) as any; return Object.assign(run, { next: Infinity, foes: [], near: [], things: [] }) }
  const add = (run: any, x: number, away: number, look = 'walker', more: object = {}) => { const n = run.foes.length, f = { id: 'f' + n, n, look, do: 'stand', x, z: run.m + away, side: 1, vx: 0, state: 'hidden', hit: false, aim: null, t: 0, r: MOTO.touch, v: 1.5, wake: 0, deaf: true, turn: 0, closes: false, loud: false, close: false, gone: false, least: 9, fell: 0, from: 0, wide: 0, start: 0, ...more }; run.foes.push(f); run.near.push(f); return f as any }
  const steps = (run: any, sec: number, input: any = {}) => { const log: any[] = []; for (let t = 0; t < sec && run.state === 'run'; t += RUN.step) log.push(...stepRun(run, input)); return log }

  it('is chosen by what he rides, not by the road, and leaves the others as they are', () => {
    expect([feelOf(farm), feelOf(farm, 'moto'), feelOf(farm, 'bike'), feelOf(ROADS.air)]).toEqual([MOTO, MOTO, RIDE, CAR])
    // A road for his feet as well: he sits on what he sits on. Only when nobody says it the road has what it was made for.
    expect([feelOf(bor), feelOf(bor, 'foot'), feelOf(bor, 'bike'), feelOf(bor, 'moto'), feelOf(bor, 'grom'), feelOf(farm, 'foot')]).toEqual([RUN, RUN, RIDE, MOTO, CAR, RUN])
    expect([MOTO.speed, MOTO.ram, MOTO.fall, MOTO.down]).toEqual([17, 6, 25, 2])
    // The road to the airfield is one for the car.
    expect([ROADS.air.by, isRun(ROADS.air)]).toEqual(['car', true])
    for (const road of [farm, depot, hospital, town]) { const sec = road.length / MOTO.speed; expect(sec, road.id).toBeGreaterThan(30); expect(sec, road.id).toBeLessThan(50) }
  })

  it('knocks a small one aside for six health and a jolt, and he counts', () => {
    const run = empty(), f = add(run, 0.2, 14), log = steps(run, 1.4)
    expect(log.map((e) => e.t)).toEqual(['seen', 'ram'])
    expect([run.hp, f.state, run.rammed, run.killed.length, Math.abs(f.flung)]).toEqual([94, 'down', 1, 1, 1])
    // A bicycle would have been held or bitten at the same spot, and he goes on.
    expect(run.state).toBe('run')
    const m = run.m
    steps(run, 1)
    expect(run.m - m).toBeGreaterThan(MOTO.speed * 0.8)
    // Armour is made for teeth: here it helps half as much.
    const hard = empty({ armor: 40 })
    add(hard, 0, 10); steps(hard, 1)
    expect(hard.hp).toBe(95)
  })

  it('is thrown by a big one, twenty five health, and that one has him: only a knife gets him out of it, then he is safe for a moment', () => {
    const run = empty({ knife: 1 }), f = add(run, 0.1, 12, 'heavy')
    add(run, 0.4, 14)
    const log = steps(run, 0.9)
    expect(log.map((e) => e.t)).toEqual(['seen', 'seen', 'thrown'])
    expect([run.hp, !!run.off, run.knife, run.held, f.state === 'down']).toEqual([75, true, 1, null, false])
    const m = run.m
    expect(steps(run, 0.5, { dir: 1 }).map((e) => e.t)).toEqual(['held'])
    expect([run.m, run.vx, run.held.id]).toEqual([m, 0, f.id])
    // The knife in time, and one tap is enough.
    expect(steps(run, 1 / 60, { stab: true }).map((e) => e.t)).toEqual(['stab'])
    const up = steps(run, 1.4, { tap: true })
    expect(up.map((e) => e.t)).toContain('mount')
    // Whoever stands right behind the big one flies aside, and it costs nothing now.
    expect([run.off, run.hp, run.knife, up.filter((e) => e.t === 'ram').length]).toEqual([null, 75, 0, 1])
    // A tree does the same. A log only shakes him.
    const tree = empty()
    tree.things = [{ k: 'tree', x: 0.1, z: 9, w: 0.3, d: 0.3, high: 6, hit: false, bumped: false, turn: 0, n: 0 }]
    expect(steps(tree, 1).map((e) => e.t)).toEqual(['thrown'])
    const wood = empty()
    wood.things = [{ k: 'log', x: 0.1, z: 9, w: 1.7, d: 0.32, high: 0, hit: false, bumped: false, turn: 0, n: 0 }]
    expect(steps(wood, 1).map((e) => e.t)).toEqual(['trip'])
    expect(wood.hp).toBe(84)
  })

  it('leaves the bicycle as it is, only an oiled chain makes it a little quicker', () => {
    expect([cycle.oiled(game({ built: [bike()] })), cycle.oiled(game({ built: [bike(), { t: 'garage', x: 0, z: 0, rot: 0 }] }))]).toEqual([1, 1.08])
    const far = (smooth?: number) => { const run = Object.assign(startRun({}, farm, false, 7, { by: 'bike', ...(smooth ? { smooth } : {}) }) as any, { next: Infinity, foes: [], near: [], things: [] }); steps(run, 0.7, { dir: 1 }); return [run.m, run.x] }
    expect(far(1)).toEqual(far())
    expect(far()[0]).toBeCloseTo(RIDE.speed * 0.7, 0)
    expect(far(1.08)[0] / far()[0]).toBeCloseTo(1.08, 5)
    expect(far(1.08)[1]).toBeGreaterThan(far()[1])
  })

  it('can be lost, and nobody who only holds one finger down comes through', () => {
    const run = empty({ hp: 20 })
    add(run, 0, 12, 'heavy')
    expect(steps(run, 2).map((e) => e.t)).toEqual(['seen', 'thrown', 'caught', 'lost'])
    for (const dir of [0, -1, 1]) for (let seed = 1; seed <= 4; seed++) expect(go(farm, { dir, seed, by: 'moto', armor: 17 }).run.state, dir + ' ' + seed).toBe('lost')
  }, 60000)

  it('makes the road emptier with everybody it takes along, and only once', () => {
    const s: any = {}, { run } = go(town, { seed: 3, by: 'moto', hp: 1e4, max: 1e4, kind: 'normal', shots: 12 }), n = left(s, town).reduce((a: number, b: number) => a + b, 0)
    expect(run.killed.length).toBeGreaterThan(5)
    const end = finishRun(s, run)
    expect([end.killed, left(s, town).reduce((a: number, b: number) => a + b, 0)]).toEqual([run.killed.length, n - run.killed.length])
    expect(finishRun(s, run)).toBe(end)
  })

  it('is as hard as it should be: with half armour a normal one comes through, and who never strikes does not', async () => {
    const N = 40, share = async (kind: string) => { let ok = 0; for (let seed = 1; seed <= N; seed++, await breathe()) ok += go(farm, { kind, seed, by: 'moto', armor: 35 }).run.state === 'done' ? 1 : 0; return ok / N }
    const sleepy = await share('sleepy'), normal = await share('normal'), good = await share('good')
    // How much of him arrives, on every road: severChase.test.ts.
    expect(sleepy).toBeLessThan(0.05)
    expect(normal).toBeGreaterThan(0.8)
    expect(good).toBeGreaterThan(0.9)
  }, 120000)
})

describe('Sever motorcycle in the world', () => {
  const world = (s: any, zone: number) => { const w = createWorld(new Group(), Object.assign(s, { zone }), true); const list = w.objects; return { w, list, at: (t: string) => list.filter((o: any) => o.t === t) } }

  it('is drawn with four meshes and not too many corners, with its bags, whole and without its parts', () => {
    const size = (g: any) => { let n = 0, tris = 0; g.traverse((m: any) => { if (m.isMesh) { n++; tris += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3 } }); return [n, tris] }
    const [n, tris] = size(scenery('moto')), [m, rest] = size(scenery('oldmoto', { got: true })), [, more] = size(scenery('oldmoto', { got: false }))
    expect(n).toBeLessThanOrEqual(4)
    expect(tris).toBeLessThan(5000)
    expect([m <= 4, rest < more]).toEqual([true, true])
  })

  it('waits at the border with its own box, and the wreck in the depot loses its tank', () => {
    const s = game({ built: [bike(), moto()], cycle: { ...inv.fresh().cycle, out: 'moto', tank: 2 } }), one = world(s, 3)
    expect([one.at('moto').length, one.at('bike').length, one.at('moto')[0].store.t]).toEqual([1, 0, 'moto'])
    // On a lucky day its tank is whole.
    const day = { trips: outing('gastank') }, alone = world(game({ built: [bike()], ...day }), 3), [wreck] = alone.at('oldmoto')
    expect([wreck.piece, wreck.empty, world(game({ built: [bike()], trips: outing('gastank', false) }), 3).at('oldmoto')[0].empty]).toEqual(['gastank', false, true])
    // As long as nobody has asked for the tank only two walk about there. Then a strong group, and it is gone with the tank.
    const near = (w: any) => w.spawns.filter((f: any) => f.guard && Math.hypot(f.x - wreck.x, f.z - wreck.z) < 4).map((f: any) => f.kind)
    expect(near(alone.w)).toEqual(['walker', 'walker'])
    expect(near(world(game({ built: [bike()], folk: { mechanic: { x: 0, z: 0, t: 0 } }, ...day }), 3).w).sort()).toEqual(['heavy', 'heavy', 'runner', 'runner', 'walker', 'walker'])
    const has = game({ built: [bike()], ...day })
    has.bag[0] = { k: 'gastank', n: 1 }
    // And where the motorcycle stands already nobody has to look for anything.
    for (const w of [one, world(has, 3)]) expect([w.at('oldmoto')[0].empty, near(w.w)]).toEqual([true, []])
    // On foot in the wood nothing waits, with the bicycle that one does.
    expect(world(game({ built: [bike(), moto()] }), 1).list.some((o: any) => o.t === 'moto' || o.t === 'bike')).toBe(false)
    expect(world(game({ built: [bike(), moto()], cycle: { ...inv.fresh().cycle, out: true } }), 1).at('bike').length).toBe(1)
  })
})

describe('Sever motorcycle in the game', () => {
  let g: any, s: any
  const DT = 1 / 30, empty = () => { g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()) }, run = (seconds: number) => { for (let t = 0; t < seconds - 1e-9; t += DT) { empty(); g.update(DT) } }
  const text = (q: string) => document.querySelector(q)?.textContent?.replace(/\s+/g, ' ').trim(), of = (list: any[], k: string) => inv.sumOf(list, k)
  const until = async (fine: () => boolean) => { for (let i = 0; i < 900 && !fine(); i++) await new Promise((go) => setTimeout(go, 10)); expect(fine()).toBe(true) }
  // On a road that is free he rides a little, one tap takes him there at once.
  const travel = async (zone: number) => { g.travel(zone); await until(() => !!g.runner || (s.zone === zone && !g.paused)); g.runner?.act('skip'); await until(() => s.zone === zone && !g.paused); empty(); if (g.panel.mode) g.panel.close(true) }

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
    if (g.runner) g.runner.end(false, 'quit')
    if (g.panel.mode) g.panel.close(true)
    document.querySelectorAll('.brought').forEach((e) => e.remove())
    if (s.zone) await travel(0)
    empty()
    Object.assign(s, { x: -4, z: -1, hp: 100, food: 100, water: 100, step: 24, base: {}, wave: 0, buff: null, track: 'wheels', prints: [], folk: { mechanic: { x: -9, z: 9, rot: 0, t: 0 } }, roads: freed('bor', 'quarry', 'depot', 'farm', 'hospital', 'town') })
    Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'once:gate': 1, call: 1, 'open:chest': 1 })
    s.gear = { weapon: { k: 'machete', n: 1, w: 60 }, gun: { k: 'pistol', n: 1, w: 30 }, knife: { k: 'knife', n: 1 }, back: { k: 'pack', n: 1 }, quick: null, head: null, body: null, legs: null, feet: null }
    s.bag.fill(null)
    s.chest = Array(45).fill(null)
    s.chest[0] = { k: 'fuel', n: 2 }
    s.built.length = 0
    s.built.push(bike(), moto(), { t: 'garage', x: -14, z: -14, rot: 0, grade: 1 }, { t: 'box', x: 5, z: -9, rot: 0 }, { t: 'box', x: 7, z: -9, rot: 0 })
    Object.assign(s, { rests: {}, places: {}, cycle: { ...inv.fresh().cycle, had: { wheel: 0, chain: 0, bike: true }, parts: { moto: true } } })
    g.changed()
  }, 60000)

  it('shows in the window before the outing what he sits on, and does not start with an empty tank', async () => {
    const at = (k: string) => { g.load(); empty(); const o = g.world.objects.find((v: any) => v.t === k); Object.assign(s, { x: o.x + 0.2, z: o.z + 1.1 }); return o }, seat = () => text('.leave .seat b')
    s.chest[0] = null
    s.roads = { bor: { v: 2, dead: [], open: true } }
    g.changed()
    // No petrol and no free road: it coughs, he hears why, and stands beside it still.
    at('moto')
    run(0.1)
    expect([g.nearest()?.t, g.nearest()?.label]).toEqual(['saddle', 'Мотоцикл: бак пуст'])
    g.use()
    run(1)
    expect([g.saddle.on, s.riding, text('#toast')]).toEqual(['', '', expect.stringMatching(/^Бак пуст/)])
    s.chest[0] = { k: 'fuel', n: 2 }
    run(0.2)
    g.use()
    run(1)
    expect([g.saddle.on, s.riding, s.cycle.pick]).toEqual(['moto', 'moto', 'moto'])
    g.panel.open('map', { place: 1 })
    ;(document.querySelector('[data-op=go]') as HTMLElement).click()
    expect([seat(), text('.leave p')]).toEqual(['45', expect.stringMatching(/^На мотоцикле через туман, 300 м/)])
    expect(document.querySelector('.steeds')).toBeNull()
    g.panel.close(true)
    g.saddle.off()
    run(1)
    expect([g.saddle.on, s.riding]).toEqual(['', ''])
  })

  it('burns one canister for there and back where there is a road to ride, waits at the border, and keeps in its bags what he has put there until he unloads it at home', async () => {
    // All roads are free here: he is there at once, and that costs no petrol. The rule for the others is below.
    await travel(3)
    const stands = () => g.world.objects.filter((o: any) => o.t === 'moto' || o.t === 'bike').map((o: any) => o.t)
    expect([stands(), of(s.chest, 'fuel'), s.cycle.out, s.cycle.tank]).toEqual([['moto'], 2, 'moto', 0])
    const box = g.world.objects.find((o: any) => o.t === 'moto')
    Object.assign(s, { x: box.x + 1.2, z: box.z + 0.4 })
    // His hand means the saddle there, and behind it the box.
    run(0.1)
    expect(g.nearest()).toMatchObject({ t: 'saddle', what: 'sit', label: 'Сесть на мотоцикл', sub: 'сзади сумки: 0 из 45' })
    Object.assign(s, { x: box.x - Math.sin(box.rot) * 1.4, z: box.z - Math.cos(box.rot) * 1.4 })
    run(0.1)
    expect(g.nearest()).toMatchObject({ t: 'saddle', what: 'box', label: 'Сумки: 0 из 45' })
    g.use()
    expect([g.panel.mode, text('.store h2'), document.querySelectorAll('.store .cell')]).toEqual(['store', 'Сумки мотоцикла', expect.objectContaining({ length: 45 })])
    g.panel.close(true)
    s.built[1].store[7] = { k: 'plastic', n: 11 }
    await travel(0)
    expect([of(s.chest, 'plastic'), s.built[1].store[7], s.cycle.out, s.cycle.tank, of(s.chest, 'fuel')]).toEqual([0, { k: 'plastic', n: 11 }, false, 0, 2])
    g.panel.open('stock', { home: true })
    ;(document.querySelector('[data-op=unload]') as HTMLElement).click()
    expect([of(s.chest, 'plastic'), s.built[1].store.some(Boolean)]).toEqual([11, false])
    g.panel.close(true)
    // Through the fog: one canister goes into the tank, it is used up when he is home again.
    const q = JSON.parse(JSON.stringify(s))
    q.riding = 'moto'
    cycle.mount(q, 3, true)
    expect([q.cycle.out, q.cycle.tank, of(q.chest, 'fuel')]).toEqual(['moto', 1, 1])
    cycle.depart(q, 3)
    expect(q.cycle.tank).toBe(2)
    q.zone = 3
    cycle.depart(q, 0)
    expect([q.cycle.out, q.cycle.tank]).toEqual([false, 0])
    // A tank that is full from a ride he has lost stays full on a free road.
    Object.assign(q, { zone: 0 })
    q.cycle.tank = 1
    cycle.mount(q, 3, false)
    cycle.depart(q, 3)
    q.zone = 3
    cycle.depart(q, 0)
    expect([q.cycle.tank, of(q.chest, 'fuel')]).toEqual([1, 1])
  }, 60000)

  it('takes the tank off the wreck in the depot on a lucky day, once, with a word and a card', async () => {
    document.querySelectorAll('.brought').forEach((e) => e.remove())
    s.built.splice(1, 1)
    s.cycle.parts = {}
    s.chest.fill(null)
    g.changed()
    // Nothing tells him to look for it: he is after small parts, and those lie in boxes. On his feet the mark leads to the bicycle first.
    expect([g.errand().text, g.errand().goal, g.errand().far]).toEqual(['Собрать мотоцикл', 'build:moto', '0%'])
    expect(JSON.stringify(g.goal())).not.toMatch(/Бензобак|Рама мотоцикла/)
    s.trips = outing('gastank') - 1
    await travel(3)
    const wreck = g.world.objects.find((o: any) => o.piece)
    expect([wreck.t, wreck.empty]).toEqual(['oldmoto', false])
    Object.assign(s, { x: wreck.x + 1.3, z: wreck.z + 0.3 })
    run(0.2)
    expect([g.nearest() === wreck, text('#tip')]).toEqual([true, 'Снять бензобак'])
    g.use()
    run(0.3)
    expect(text('#tip')).toBe('Откручиваю бензобак')
    run(2.4)
    expect([of(s.bag, 'gastank'), wreck.empty, g.nearest() === wreck]).toEqual([1, true, false])
    expect([text('.brought h3'), text('.brought p')]).toEqual(['Бензобак', 'Редкая удача: на мотоцикл встанет целиком'])
    // At home it is the whole node, and it lies nowhere any more.
    await travel(0)
    expect([rig.bigs(s, 'moto', 'gastank'), rig.fillBig(s, 'moto', 'gastank', 'gastank'), s.rig]).toEqual([['gastank'], {}, { moto: { gastank: 1 } }])
    s.trips = outing('gastank') - 1
    await travel(3)
    expect(g.world.objects.find((o: any) => o.piece).empty).toBe(true)
  }, 60000)

  it('is ridden for the joy of it where the road is free: a few stand about, nothing is lost, one tap skips it', async () => {
    if (s.zone) await travel(0)
    Object.assign(s, { hp: 61, roads: freed('bor', 'quarry', 'depot', 'farm', 'hospital', 'town') })
    g.changed()
    // The other roads may get their entry on the way, those he knows stay as they are.
    const known = Object.keys(s.roads), now = () => JSON.stringify([Object.entries(s.roads).filter(([k]) => known.includes(k)).map(([k, v]: any) => [k, v.dead.length, v.been, v.last]), s.gear.gun, s.built[1].store]), was = now()
    g.travel(4)
    await until(() => !!g.runner)
    const { run } = g.runner
    g.runner.frame(0)
    // The last twelve seconds of the road. What is written down already is that he will be there.
    expect([run.by, run.tour, run.m, run.near.length > 5, run.things.length, s.due]).toEqual(['moto', true, 620 - 17 * 12, true, 0, 4])
    expect([text('#run .skip'), (document.querySelector('#run .fire') as HTMLElement).hidden]).toEqual(['Сразу на место', true])
    for (let i = 0; i < 1200 && g.runner && run.state === 'run'; i++) { g.runner.act('fire'); g.runner.frame(1 / 30) }
    expect([run.state, run.t > 11 && run.t < 15, run.rammed > 1, run.hp, run.off]).toEqual(['done', true, true, 61, null])
    await until(() => s.zone === 4 && !g.paused)
    expect([now() === was, s.hp, s.due, g.world.objects.some((o: any) => o.t === 'moto')]).toEqual([true, 61, undefined, true])
    // And home again at once.
    g.travel(0)
    await until(() => !!g.runner)
    ;(document.querySelector('[data-run=skip]') as HTMLElement).click()
    await until(() => s.zone === 0 && !g.paused)
    expect([s.hp, s.cycle.out]).toEqual([61, false])
  }, 60000)

  it('is ridden where the road is not free: he dies on it once, rides again, and only one canister is gone', async () => {
    s.roads = freed('bor', 'quarry', 'depot')
    g.changed()
    g.travel(4)
    await until(() => !!g.runner)
    expect([g.runner.run.by, of(s.chest, 'fuel'), s.cycle.tank]).toEqual(['moto', 1, 1])
    g.runner.run.hp = 4
    for (let i = 0; i < 4000 && g.runner.run.state === 'run'; i++) g.runner.frame(1 / 30)
    expect([g.runner.run.state, s.zone]).toEqual(['lost', 0])
    // There is no once more: he is dead, and at home. The motorcycle stands there as well, with the canister still in its tank.
    expect(document.querySelector('[data-run=again]')).toBe(null)
    ;(document.querySelector('[data-op="choose:0"]') as HTMLElement).click()
    await until(() => !g.runner && !g.paused)
    expect([s.zone, of(s.chest, 'fuel'), s.cycle.tank, s.cycle.out, s.riding, g.world.objects.some((o: any) => o.t === 'moto')]).toEqual([0, 1, 1, false, '', true])
    empty()
    g.travel(4)
    await until(() => g.runner?.run.state === 'run')
    expect([g.runner.run.by, of(s.chest, 'fuel'), s.cycle.tank, s.cycle.out]).toEqual(['moto', 1, 1, 'moto'])
    // Who gets out of nobody's way needs more than health: a knife for everybody who pulls him down.
    Object.assign(g.runner.run, { hp: 1e4, max: 1e4, knife: 99 })
    const strike = () => { for (const t of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(t, { code: 'KeyE' })) }
    for (let i = 0; i < 6000 && g.runner.run.state === 'run'; i++) { if (g.runner.run.held) strike(); g.runner.frame(1 / 30) }
    expect([g.runner.run.state, text('#run .slip')]).toEqual(['done', expect.stringMatching(/Трасса зачищена на \d+%/)])
    s.hp = 100
    ;(document.querySelector('[data-run=next]') as HTMLElement).click()
    await until(() => s.zone === 4 && !g.paused)
    expect([s.cycle.tank, of(s.chest, 'fuel'), g.world.objects.some((o: any) => o.t === 'moto')]).toEqual([2, 1, true])
  }, 90000)
})
