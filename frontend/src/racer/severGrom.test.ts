import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { intoHouse } from './severHouse'
import { finger } from './severFinger'
// @ts-ignore: plain JS game module
import { WINGS } from '../../sever/plot.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as grom from '../../sever/grom.js'
// @ts-ignore: plain JS game module
import * as cycle from '../../sever/cycle.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import { line } from '../../sever/people.js'
// @ts-ignore: plain JS game module
import { STAYS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import * as rig from '../../sever/rig.js'
// @ts-ignore: plain JS game module
import { SMALL, total } from '../../sever/nodes.js'
// @ts-ignore: plain JS game module
import { BEAM, CAR, MOTO, ROADS, RUN, canShoot, feelOf, finishRun, leg, startRun, stepRun } from '../../sever/roads.js'
// @ts-ignore: plain JS game module
import { break8 } from '../../sever/ramming.js'
// @ts-ignore: plain JS game module
import { go } from '../../sever/tools/robot.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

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

// «Гром» runs again: what it takes, what can be hung on it, its petrol, its boot, the ride, and that nothing of it is ever lost.
// The last part plays the real game without a picture: only the renderer is made of paper.
const room = { t: 'carbay', x: -10, z: -5, rot: 0, car: 1 }, garage = { t: 'garage', x: 0, z: 14, rot: 0, grade: 2 }, moto = () => ({ t: 'moto', x: 3, z: 6, rot: 0, store: Array(30).fill(null) })
// Everything all its nodes take, out of nodes.js.
const all = total('grom')
const game = (more: object = {}) => Object.assign(inv.fresh(), { truck: Array(15).fill(null), chest: Array(15).fill(null), folk: { mechanic: { x: 1, z: 1, t: 0 } }, built: [{ ...room }, { ...garage }] }, more) as any
const again = (s: any) => inv.restore(JSON.stringify(s), null) as any
const put = (s: any, list: Record<string, number>) => { for (const [k, n] of Object.entries(list)) s.chest.push({ k, n }); return s }
const whole = (more: object = {}) => { const s = game(more); for (const k of grom.PARTS) grom.fitted(s, k); s.grom.plans = [1]; return s }

describe('the repair of the car', () => {
  it('takes seven nodes in any order, each out of small parts, any number at any time', () => {
    expect(grom.PARTS).toEqual(['bigwheel', 'v8', 'carb', 'radiator', 'gearbox', 'pump', 'battery'])
    for (const order of [grom.PARTS, [...grom.PARTS].reverse()]) {
      const s = put(game(), all)
      for (const [i, id] of order.entries()) {
        const need = Object.entries(rig.nodeOf('grom', id).need) as [string, number][]
        // Half of everything first: it stays in, and the node is not complete yet.
        for (const [p, n] of need) expect(rig.fill(s, 'grom', id, p, Math.floor(n / 2)), id + ' ' + p).toBe(Math.floor(n / 2))
        expect([grom.isOn(s, id), grom.done(s)]).toEqual([false, i])
        for (const [p, n] of need) expect(rig.fill(s, 'grom', id, p), id + ' ' + p).toBe(Math.ceil(n / 2))
        expect([grom.isOn(s, id), grom.done(s), rig.fill(s, 'grom', id, need[0][0])]).toEqual([true, i + 1, 0])
      }
      expect([grom.runs(s), s.grom.hp, s.truck.length, s.rig, rig.list('grom').map((p: string) => cycle.own(s, p)).every((n: number) => !n)]).toEqual([true, 100, 60, {}, true])
    }
    // Whoever dies loses what he carries with his backpack. The drawings lie there once: they stay with him.
    for (const k of [...grom.PARTS, ...SMALL]) expect(STAYS, k).not.toContain(k)
    expect(STAYS).toEqual(expect.arrayContaining(['plan', 'plan2', 'plan3']))
  })

  it('takes a whole big thing as well: the node is complete at once, and what was in it is his again', () => {
    const s = put(game(), { valve: 6, gasket: 3, jet: 2, v8: 1, bigwheel: 3 })
    rig.fill(s, 'grom', 'v8', 'valve'); rig.fill(s, 'grom', 'v8', 'gasket', 2); rig.fill(s, 'grom', 'carb', 'jet')
    expect([cycle.own(s, 'valve'), cycle.own(s, 'jet'), rig.bigs(s, 'grom', 'v8')]).toEqual([0, 0, ['v8']])
    // Its carburettor sits on it.
    expect(rig.fillBig(s, 'grom', 'v8', 'v8')).toEqual({ jet: 2, valve: 6, gasket: 2 })
    expect([s.grom.on, grom.isOn(s, 'carb'), s.rig, cycle.own(s, 'valve'), cycle.own(s, 'gasket'), cycle.own(s, 'jet'), cycle.own(s, 'v8')]).toEqual([{ v8: 1, carb: 1 }, true, {}, 6, 3, 2, 0])
    // Every wheel brings its quarter.
    expect([0, 1, 2].map(() => rig.fillBig(s, 'grom', 'bigwheel', 'bigwheel'))).toEqual([{}, {}, {}])
    expect([rig.percent(s, 'grom', 'bigwheel'), grom.isOn(s, 'bigwheel'), rig.fillBig(s, 'grom', 'bigwheel', 'bigwheel')]).toEqual([75, false, null])
  })

  it('makes good use of the drawing of the engine: it is worth half of it', () => {
    const s = put(game(), { plan: 1, valve: 16 })
    rig.fill(s, 'grom', 'v8', 'valve', 12)
    // Of the valves he had put in more than half: four of them are his again.
    expect([rig.fillBig(s, 'grom', 'v8', 'plan'), s.grom.plans, cycle.own(s, 'plan'), cycle.own(s, 'valve')]).toEqual([{ valve: 4 }, [1], 0, 8])
    expect(Object.fromEntries(Object.keys(rig.nodeOf('grom', 'v8').need).map((p) => [p, rig.into(s, 'grom', 'v8', p)]))).toEqual({ piston: 4, valve: 16, gasket: 5, plug: 4, cog: 2, bolts: 6, steel: 2 })
    expect(again(s).grom.plans).toEqual([1])
  })

  it('asks only for its room and for the car in it: small parts he puts in alone, what hangs on it takes the mechanic', () => {
    const s = put(game({ built: [], folk: {} }), all), why = () => rig.bar(s, 'grom')
    expect([why(), rig.fill(s, 'grom', 'gearbox', 'cog'), rig.next(s, 'grom') && rig.fitsNow(s).grom]).toEqual(['Сначала постройте гараж с воротами', 0, 0])
    s.built.push({ ...room, car: 0 })
    expect(why()).toBe('Сначала закатите «Гром» в гараж')
    s.built[0].car = 1
    expect([why(), rig.ready(s, 'grom').length, rig.fitsNow(s).grom]).toEqual(['', 7, (Object.values(all) as number[]).reduce((a, n) => a + n, 0)])
    expect([rig.bar({ ...s, zone: 4 }, 'grom'), rig.bar({ ...s, wave: 1 }, 'grom')]).toEqual(['Собирать можно только дома', 'Сначала отбейте атаку'])
    expect(grom.barred(s)).toMatch(/^Нужен механик/)
    s.folk.mechanic = { x: 1, z: 1, t: 0 }
    expect(grom.barred(s)).toBe('Сначала улучшите гараж до 3 уровня')
    s.built.push({ ...garage })
    expect(grom.barred(s)).toBe('')
  })

  it('stands in the list of the mechanic, step by step', () => {
    const s = game({ built: [{ ...garage, grade: 1 }, moto()] }), at = () => { const e = line(s, 'mechanic'); return [e?.id, e?.goal, e?.far] }
    expect(at()).toEqual(['up3', 'up:garage', undefined])
    s.built[0].grade = 2
    expect(at()).toEqual(['carbay', 'build:carbay', undefined])
    s.built.push({ ...room, car: 0 })
    expect(at()).toEqual(['roll', 'grom:roll', undefined])
    s.built.at(-1).car = 1
    expect(at()).toEqual(['hunt', 'part:grom', '0%'])
    put(s, all)
    expect(at()).toEqual(['mount', 'grom:mount', '0%'])
    // Out there he is not sent home for what lies on his shelves: he goes on looking for the rest.
    expect(line({ ...s, zone: 3 }, 'mechanic')).toMatchObject({ id: 'hunt', goal: 'part:grom' })
    for (const id of grom.PARTS.slice(1)) for (const p of Object.keys(rig.nodeOf('grom', id).need)) rig.fill(s, 'grom', id, p)
    expect(at()).toEqual(['mount', 'grom:mount', rig.percent(s, 'grom') + '%'])
    for (const p of Object.keys(rig.nodeOf('grom', 'bigwheel').need)) rig.fill(s, 'grom', 'bigwheel', p)
    expect(line(s, 'mechanic')).toBe(null)
  })
})

describe('the car on its way', () => {
  it('takes two canisters, and neither a lost run nor a new start costs them twice', () => {
    const s = whole({ built: [{ ...room }, { ...garage }, moto()] })
    put(s, { fuel: 1 })
    expect(cycle.steed(s, 4)).toBe('moto')
    put(s, { fuel: 1 })
    expect(cycle.steed(s, 4)).toBe('grom')
    // Without a hand on its wheel it stays where it is.
    cycle.mount(s, 4)
    expect([s.cycle.out, s.grom.tank, cycle.petrol(s)]).toEqual([false, 0, 2])
    s.riding = 'grom'
    cycle.mount(s, 4)
    cycle.mount(s, 4)
    expect([s.cycle.out, s.grom.tank, cycle.petrol(s)]).toEqual(['grom', 1, 0])
    const r = again(s)
    expect([r.grom.tank, r.cycle.out, cycle.steed(r, 4), grom.runs(r), r.riding]).toEqual([1, 'grom', 'grom', true, 'grom'])
    cycle.depart(r, 4)
    r.zone = 4
    expect([r.grom.tank, cycle.rides(r), cycle.waiting(r)]).toEqual([2, 'grom', { t: 'truck' }])
    cycle.depart(r, 0)
    r.zone = 0
    expect([r.grom.tank, cycle.steed(r, 4)]).toEqual([0, ''])
  })

  it('breaks down far from home: he can only go home, and there it stands with all that lies in it', () => {
    const s = put(whole(), { fuel: 2 })
    s.count['open:chest'] = 1
    s.riding = 'grom'
    cycle.mount(s, 4)
    cycle.depart(s, 4)
    s.zone = 4
    s.truck[40] = { k: 'steel', n: 7 }
    grom.dents(s, 0)
    expect([grom.towed(s), cycle.rides(s), cycle.came(s), cycle.waiting(s), cycle.grounded(s, 6), cycle.grounded(s, 1), cycle.grounded(s, 0), cycle.mountOf(s, 0)]).toEqual([true, '', '', null, 'tow', 'tow', '', ''])
    const r = again(s)
    expect([r.zone, r.grom.left, r.truck[40], r.riding]).toEqual([4, 1, { k: 'steel', n: 7 }, ''])
    cycle.depart(r, 0)
    r.zone = 0
    const { moved } = stock.unload(r)
    expect([Object.fromEntries(moved).steel, r.truck.some(Boolean), r.grom.left, r.grom.hp, cycle.steed(r, 4)]).toEqual([7, false, 0, 0, ''])
    expect([grom.bars(r), grom.mend(r), r.grom.hp, inv.count(r, 'steel')]).toEqual([5, 5, 100, 2])
  })
})

describe('a road that only the car can take', () => {
  it('is told apart from the others: who has nothing for it, whose car is broken, dry or stands at home', () => {
    expect([(ROADS as any).city.by, (ROADS as any).air.by, cycle.farOf(12)]).toEqual(['car', 'car', 3])
    {
      const mine = (more: object = {}, hp = 100) => { const s = whole({ ...more }); s.built.push(moto()); s.grom.hp = hp; inv.put(s.chest, s.chest.length, 'fuel', 2); return s }
      const no = game({ built: [moto()] })
      inv.put(no.chest, no.chest.length, 'fuel', 2)
      expect([cycle.farOf(8), cycle.grounded(no, 8), cycle.steed(no, 8)]).toEqual([3, 'car', ''])
      expect([cycle.grounded(mine(), 8), cycle.steed(mine(), 8), cycle.grounded(mine({}, 0), 8)]).toEqual(['', 'grom', 'broken'])
      const dry = mine(); dry.chest = dry.chest.map((o: any) => (o?.k === 'fuel' ? { k: 'fuel', n: 1 } : o))
      expect([cycle.grounded(dry, 8), cycle.grounded(dry, 4)]).toEqual(['thirst', ''])
      expect([cycle.still(dry, 'grom'), cycle.still(mine({}, 0), 'grom'), cycle.still(mine(), 'grom')]).toEqual(['thirst', 'broken', ''])
      const out = Object.assign(mine(), { zone: 4 })
      out.cycle.out = 'moto'
      expect(cycle.grounded(out, 8)).toBe('boxed')
      // For a road that is not free it takes a canister, also from out there.
      out.cycle.out = 'grom'
      expect(cycle.grounded(out, 8)).toBe('thirst')
      inv.put(out.bag, out.bag.length, 'fuel', 2)
      expect(cycle.grounded(out, 8)).toBe('')
      for (const k of ['car', 'boxed', 'broken', 'thirst', 'tow']) expect((cycle.WHY as any)[k], k).toMatch(/Гром/)
    }
  })
})

describe('what hangs on it', () => {
  it('waits for its drawing where it needs one, and the rack makes the boot bigger', () => {
    const s = whole()
    expect(grom.KITS.map((k: string) => grom.kitNo(s, k) === '')).toEqual([false, false, true, true, false])
    expect([grom.kitNo(s, 'ram'), grom.kitNo(s, 'turbo')]).toEqual([expect.stringMatching(/часть 2 из 3.*Торговый город/), expect.stringMatching(/часть 3 из 3.*аэродром/)])
    put(s, { ingot: 8, bolts: 6, battery: 1, plastic: 3 })
    expect([grom.hang(s, 'rack'), grom.cells(s), s.truck.length, grom.hang(s, 'rack')]).toEqual([true, 75, 75, false])
    put(s, { plan2: 1 })
    expect(grom.kitNo(s, 'ram')).toBe('')
  })

  it('takes the armour from the smithy at once, without a drawing and without other iron', () => {
    const s = whole()
    expect([grom.kitNo(s, 'plates').startsWith('Нужна схема'), grom.priceOf(s, 'plates')]).toEqual([true, grom.KIT.plates.cost])
    put(s, { cararmor: 1 })
    expect([grom.kitNo(s, 'plates'), grom.priceOf(s, 'plates'), grom.canKit(s, 'plates')]).toEqual(['', { cararmor: 1 }, true])
    // It is good for nothing else.
    expect(grom.kitNo(s, 'ram').startsWith('Нужна схема')).toBe(true)
    expect(grom.hang(s, 'plates')).toBe(true)
    expect([grom.hung(s, 'plates'), inv.count(s, 'cararmor')]).toEqual([true, 0])
  })
  it('opens older and damaged games as they make sense', () => {
    const old = inv.fresh() as any
    delete old.grom
    const s = again(old)
    expect([s.grom.on, s.grom.hp, grom.done(s), s.truck.length]).toEqual([{}, 100, 0, 15])
    // An engine from before there were nodes was a whole one, with its carburettor.
    const odd = again({ ...inv.fresh(), grom: { on: { v8: 1, nonsense: 1 }, hp: 900, kit: { ram: 1 }, paint: 44, plans: 'x', tank: 7, left: 1 } })
    expect(odd.grom).toMatchObject({ on: { v8: 1 }, hp: 100, kit: {}, paint: 0, plans: [], tank: 0, left: 0 })
  })
})

describe('the ride in the car', () => {
  const { farm, town, hospital, depot } = ROADS as any, breathe = () => new Promise((go) => setTimeout(go))
  // A road without a crowd: whoever is needed is put into the field by hand.
  const empty = (kit: object = {}, hp = 100, more: object = {}) => Object.assign(startRun({}, farm, false, 7, { by: 'grom', car: { hp, kit }, ...more }) as any, { next: Infinity, foes: [], near: [], things: [] })
  const add = (run: any, x: number, away: number, look = 'walker', more: object = {}) => { const n = run.foes.length, f = { id: 'f' + n, n, look, do: 'stand', x, z: run.m + away, side: 1, vx: 0, state: 'hidden', hit: false, aim: null, t: 0, r: CAR.touch, v: 1.5, wake: 0, deaf: true, turn: 0, closes: false, loud: false, close: false, gone: false, least: 9, fell: 0, from: 0, wide: 0, start: 0, ...more }; run.foes.push(f); run.near.push(f); return f as any }
  const steps = (run: any, sec: number, input: any = {}) => { const log: any[] = []; for (let t = 0; t < sec && run.state === 'run'; t += RUN.step) log.push(...stepRun(run, input)); return log }, names = (log: any[]) => log.map((e) => e.t).filter((t) => !['seen', 'past', 'wake', 'grab', 'close'].includes(t))

  it('is one and a half times as fast as the motorcycle, wide and heavy, and with lamps on the roof he sees further', () => {
    expect([feelOf(farm, 'grom'), feelOf(farm, 'grom', { rack: 1 }), CAR.speed / MOTO.speed, CAR.strafe / CAR.speed < MOTO.strafe / MOTO.speed, CAR.ease > MOTO.ease, BEAM.appear / CAR.appear]).toEqual([CAR, BEAM, 1.5, true, true, 1.25])
    const run = empty()
    steps(run, 2, { dir: 1 })
    expect([run.x > 5, run.m > 48]).toEqual([true, true])
  })

  it('sends a small one over the bonnet or aside for a little, and counts them', () => {
    const run = empty(), a = add(run, 0.2, 14), b = add(run, 1.1, 20), c = add(run, 4, 20)
    const log = steps(run, 1.2)
    expect([names(log), log.filter((e) => e.t === 'bonk').map((e) => e.n), a.over, b.over, a.flung, c.state]).toEqual([['bonk', 'bonk'], [CAR.bump, CAR.bump], 1, 0, 1, 'past'])
    expect([+run.car.hp.toFixed(3), run.hp, run.rammed, run.killed, run.pace > 0.8]).toEqual([100 - 2 * CAR.bump, 100, 2, ['f0', 'f1'], true])
  })

  it('is stopped by a big one, and with the ram he flies as well', () => {
    const meet = (kit: object, input: object = {}) => { const run = empty(kit), f = add(run, 0, 12, 'heavy'), log: any[] = []; while (!f.hit) log.push(...stepRun(run, input)); return [log.find((e) => e.t === 'slam8'), +run.pace.toFixed(2), +run.car.hp.toFixed(1), f.over] as any }
    const [stop, still, left] = meet({})
    expect([stop.hard, stop.n, still, left]).toEqual([true, CAR.wall, 0.08, 100 - CAR.wall])
    const [fly, on, rest, over] = meet({ ram: 1 })
    expect([fly.hard, fly.n, on > 0.7, rest, over]).toEqual([false, 3, true, 97, 1])
    // Plates take half of it.
    expect(meet({ plates: 1 })[2]).toBe(100 - CAR.wall / 2)
  })

  it('goes through straw and boxes, over a rail, along the side of a tree, and stands before it', () => {
    const lay = (o: any, kit: object = {}, x = 0) => { const run = empty(kit); run.x = x; run.things = [{ x: 0, z: 14, w: 0.8, d: 0.7, high: 1.4, hit: false, bumped: false, n: 0, turn: 0, ...o }]; const log: any[] = []; while (!names(log).length) log.push(...stepRun(run)); return [names(log)[0], run.pace > 0.5, +(100 - run.car.hp).toFixed(1)] }
    expect(lay({ k: 'bale', high: 1.5 })).toEqual(['burst8', true, 3])
    expect(lay({ k: 'rail', w: 2.3, d: 0.16, high: 0 })).toEqual(['hop8', true, 4])
    expect(lay({ k: 'wreck', w: 1, d: 2.1, high: 1.5 })).toEqual(['crash8', false, CAR.crash])
    expect(lay({ k: 'wreck', w: 1, d: 2.1, high: 1.5 }, { ram: 1 })).toEqual(['burst8', true, 1])
    expect(lay({ k: 'tree', w: 0.3, d: 0.3, high: 6 })[0]).toBe('crash8')
    expect(lay({ k: 'tree', w: 0.3, d: 0.3, high: 6 }, {}, 1)[0]).toBe('scrape')
  })

  it('burns for three seconds, and nothing costs anything then, and rests for eight', () => {
    const run = empty({ turbo: 1 })
    expect(steps(empty(), 0.5, { boost: true }).some((e) => e.t === 'boost')).toBe(false)
    expect(names(steps(run, 0.05, { boost: true }))).toEqual(['boost'])
    add(run, 0, 30, 'heavy')
    steps(run, 1.4, { boost: true })
    expect([run.rammed, run.car.hp, run.pace > 1.3]).toEqual([1, 100, true])
    steps(run, 2)
    expect([run.car.boost, run.car.cool > 7, names(steps(run, 0.1, { boost: true }))]).toEqual([0, true, []])
    steps(run, break8.COOL)
    expect(names(steps(run, 0.1, { boost: true }))).toEqual(['boost'])
  })

  it('has spikes for whoever stands beside, and out of the car nobody can be shot', () => {
    const [bare, sharp] = [{}, { spikes: 1 }].map((kit) => { const run = empty(kit), f = add(run, CAR.touch + 0.6, 12); expect(canShoot(run, Object.assign(f, { state: 'seen' }))).toBe(false); return [names(steps(run, 0.8)), run.rammed] })
    expect([bare, sharp]).toEqual([[[], 0], [['spiked'], 1]])
  })

  it('breaks down when it has had enough: he gets out and goes on by foot to the end, and his own health is his own', async () => {
    const run = startRun({}, farm, false, 3, { by: 'grom', car: { hp: 9, kit: {} } }) as any, log: any[] = []
    while (!run.wreck) log.push(...stepRun(run, { dir: 0 }))
    const at = run.m
    expect([run.car.hp, run.hp, run.state, run.by, names(log).at(-1)]).toEqual([0, 100, 'run', 'grom', 'broken'])
    log.length = 0
    while (run.by === 'grom') log.push(...stepRun(run, { dir: 1 }))
    expect([names(log), run.feel, run.left - at < 14, run.t > break8.OUT]).toEqual([['alight'], RUN, true, true])
    // Nobody stands there at once, and from now on they come for somebody on foot.
    expect(run.near.filter((f: any) => f.state !== 'down' && f.z - run.m < 20)).toEqual([])
    steps(run, 6)
    expect([run.m - run.left > 20, run.m - run.left < 40, run.near.filter((f: any) => f.state !== 'down').length > 3]).toEqual([true, true, true])
    expect(run.foes.filter((f: any) => f.state === 'hidden').every((f: any) => f.z > run.m)).toBe(true)
    // Whoever is good at it gets there, and it is written down as one run.
    const s: any = {}
    let ok = 0
    for (let seed = 1; seed <= 10; seed++, await breathe()) { const { run: r } = go(depot, { kind: 'good', seed, by: 'grom', armor: 35, car: { hp: 5, kit: {} } }); if (r.state === 'done' && r.by === 'foot') { ok++; finishRun(s, r) } }
    expect(ok).toBeGreaterThan(4)
    expect(s.roads.depot.dead.length).toBeGreaterThan(3)
  }, 60000)

  it('gets there in about eighty of a hundred as it is, and nearly always with ram and plates, but not without a hand on the wheel', async () => {
    const share = async (road: any, n: number, o: object) => { let ok = 0; for (let seed = 1; seed <= n; seed++, await breathe()) { const { run } = go(road, { seed, by: 'grom', armor: 35, ...o }); if (run.state === 'done' && run.by === 'grom') ok++ } return ok / n }
    const bare = { car: { hp: 100, kit: {} } }, both = { car: { hp: 100, kit: { ram: 1, plates: 1 } } }
    const [easy, hard] = [await share(farm, 24, bare), await share(town, 24, bare)]
    expect((easy + hard) / 2).toBeGreaterThan(0.66)
    expect((easy + hard) / 2).toBeLessThan(0.96)
    expect(await share(hospital, 20, both)).toBeGreaterThanOrEqual(0.95)
    for (const dir of [0, 1, -1]) expect(await share(farm, 5, { ...bare, dir }), String(dir)).toBe(0)
  }, 120000)

  it('is a pleasure trip where the road is free: twelve seconds, a few stragglers, not a scratch', () => {
    for (const [by, hero] of [['grom', { car: { hp: 7, kit: {} } }], ['moto', { hp: 9 }]] as any) for (const road of [farm, town]) for (const back of [false, true]) {
      const s: any = {}, run = startRun(s, road, back, 5, { by, tour: true, ...hero }) as any, before = JSON.stringify(s), log = steps(run, 20)
      expect([run.state, run.hp, run.car?.hp, run.off || null, run.rammed > 1, run.foes.every((f: any) => f.look !== 'heavy')], by + road.id).toEqual(['done', by === 'moto' ? 9 : 100, by === 'moto' ? undefined : 7, null, true, true])
      expect(run.t).toBeGreaterThan(11)
      expect(run.t).toBeLessThan(15)
      expect([JSON.stringify(s) === before, names(log).at(-1), run.free]).toEqual([true, 'done', false])
    }
    // The last road on the way there is the one he sees, from the end he comes from.
    const free = { roads: Object.fromEntries(Object.values(ROADS as any).filter((r: any) => r.groups.length).map((r: any) => [r.id, { dead: r.groups.flatMap((g: any) => Array.from({ length: g.n }, (_, i) => g.id + (i + 1))) }])) }
    expect([leg(free, 0, 5), leg(free, 5, 0), leg(free, 0, 3), leg(free, 4, 4)].map((l: any) => l && [l.road.id, l.back])).toEqual([['town', false], ['town', true], ['depot', false], null])
  })
})

describe('«Гром» in the game', () => {
  let g: any, s: any
  const DT = 1 / 30, empty = () => { g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()) }, run = (seconds: number) => { for (let t = 0; t < seconds - 1e-9; t += DT) { empty(); g.update(DT); g.animate(DT) } }
  const plain = (v?: string | null) => v?.replace(/\s+/g, ' ').replace(/\u2011/g, '-').trim(), text = (q: string) => plain(document.querySelector(q)?.textContent), op = (k: string) => document.querySelector<HTMLButtonElement>('[data-op="' + k + '"]')!
  const until = async (fine: () => boolean) => { for (let i = 0; i < 900 && !fine(); i++) await new Promise((go) => setTimeout(go, 10)); expect(fine()).toBe(true) }
  const there = async (zone: number) => { await until(() => s.zone === zone && !g.paused); empty(); if (g.panel.mode) g.panel.close(true) }
  const freed = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, { v: 2, been: true, open: true, dead: (ROADS as any)[id].groups.flatMap((q: any) => Array.from({ length: q.n }, (_, i) => q.id + (i + 1))) }]))
  // Before its nose, two steps away.
  const before = () => { const q = g.cars.grom; Object.assign(s, { x: q.x, z: q.z + q.m.hd + 1.2 }); run(0.2) }
  const own = (k: string) => cycle.own(s, k)

  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const play = await import('../../sever/game.js')
    await play.ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
    if (g.panel.mode) g.panel.close(true)
    Object.assign(s, { hp: 100, food: 100, water: 100, step: 24, folk: { mechanic: { x: -2, z: 12, rot: 0, t: 0 } }, roads: freed('bor', 'quarry', 'depot', 'farm', 'hospital', 'town') })
    Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'once:gate': 1, call: 1, 'open:chest': 1, 'build:moto': 1, 'once:seat': 1 })
    s.gear = { weapon: { k: 'machete', n: 1, w: 60 }, gun: { k: 'pistol', n: 1, w: 30 }, knife: null, back: { k: 'pack', n: 1 }, quick: { k: 'med', n: 2 }, head: null, body: null, legs: null, feet: null }
    s.bag.fill(null); s.chest = Array(60).fill(null); s.truck.fill(null)
    s.built.splice(0, 99, { t: 'garage', x: 12, z: 12, rot: 0, grade: 2 }, { t: 'carbay', x: -10, z: -5, rot: 0, car: 1 }, { t: 'moto', x: 8, z: 9, rot: 0, store: Array(30).fill(null) }, { t: 'bike', x: 8, z: 6, rot: 0, store: Array(15).fill(null) }, { t: 'box', x: 5, z: -9, rot: 0 }, { t: 'box', x: 7, z: -9, rot: 0 })
    s.cycle = { ...inv.fresh().cycle, had: { wheel: 0, chain: 0, bike: true }, parts: { frame: 0, gastank: 0, tyre: 0, block: 0, moto: true } }
    // Garage and room of the car are the wing of the great house now.
    intoHouse(s)
    g.load(true)
    empty()
  }, 60000)

  it('is put together in its own picture, node by node, and every node changes how it looks', () => {
    // The hand at the car opens the picture, see rigview.js and rignodes.js.
    const $ = (q: string) => document.querySelector(q) as HTMLElement, look = (seconds: number) => { for (let t = 0; t < seconds && g.rigs.on; t += DT) g.rigs.now.step(DT) }
    const tap = (key: string) => { $('#rig').dispatchEvent(new Event('pointerdown', { bubbles: true })); $('#rig .signs [data-key="' + key + '"]').click() }, f = finger(() => g.rigs.now, look)
    before()
    expect([g.nearest()?.what, plain(g.nearest()?.label), g.nearest()?.sub]).toEqual(['fix', 'Собирать «Гром»', 'готово 0%'])
    g.use()
    // With nothing at home the picture says where the first missing thing is found, and so does every small part he touches.
    expect([g.rigs.on, text('#rig h1'), document.querySelectorAll('#rig .signs [data-r="tile"]').length, $('#rig .all').hidden]).toEqual([true, '«Гром» 0%', 7, true])
    tap('radiator')
    expect([g.rigs.now.work.focus, [...document.querySelectorAll('#rig .signs [data-r="tile"]')].map((e) => (e as HTMLElement).dataset.key)]).toEqual(['radiator', ['copperbar', 'hose', 'gasket', 'belt', 'bolts']])
    tap('hose')
    expect([g.rigs.now.told, text('#rig header small'), s.grom.on]).toEqual([rig.whence('grom', 'hose'), rig.whence('grom', 'hose'), {}])
    $('#rig .shut').click()
    // The window about it says the same, and its button leads to the picture.
    g.panel.open('craft', { tab: 'carbay', recipe: 'grom' })
    expect([text('.plan h2'), text('.plan small'), document.querySelectorAll('.plan .nodes button').length]).toEqual(['«Гром»', 'готово: 0%', 7])
    op('grom:see:v8').click()
    expect(text('.plan .where')).toMatch(/^Двигатель V8\. Поршень: /)
    op('rig:grom').click()
    expect(g.rigs.on).toBe(true)
    g.rigs.close()
    if (g.panel.mode) g.panel.close(true)
    // Through the wall of its room nobody works on it.
    const q = g.cars.grom
    Object.assign(s, { x: q.x, z: WINGS.garage[1] - 0.4 }); run(0.1)
    expect(g.cars.hand()?.what).toBeUndefined()
    const looks = new Set([g.cars.grom.model])
    for (const [i, id] of ['radiator', 'bigwheel', 'battery', 'gearbox', 'pump', 'carb'].entries()) {
      const need = Object.entries(rig.nodeOf('grom', id).need) as [string, number][]
      for (const [p, n] of need) cycle.lists(s)[1].push({ k: p, n })
      g.changed(); before()
      const all = need.reduce((a, [, n]) => a + n, 0)
      expect([id, g.nearest()?.what, g.nearest()?.sub]).toEqual([id, 'fix', 'готово ' + rig.percent(s, 'grom') + '%, есть ' + rig.pieces(all)])
      g.use()
      tap(id)
      look(1)
      // Out of his inventory onto the node, one kind of parts after the other.
      for (const [p] of need) { expect(f.put(p, '', 0.1), id + ' ' + p).toBe(true); expect([id, p, rig.lacks(s, 'grom', id).length]).toEqual([id, p, 0]) }
      // Written down at once, whatever happens to the picture.
      expect([grom.isOn(s, id), need.every(([p]) => !own(p)), grom.done(s)]).toEqual([true, true, i + 1])
      look(2)
      expect(g.rigs.now.told).toBe(rig.readyOf('grom', id))
      $('#rig .shut').click()
      expect(g.rigs.on).toBe(false)
      looks.add(g.cars.grom.model)
    }
    expect(looks.size).toBe(7)
    // The engine: everything with one button, and with the last piece it roars.
    for (const [p, n] of Object.entries(rig.nodeOf('grom', 'v8').need)) s.chest.push({ k: p, n })
    g.changed(); before()
    g.use()
    $('#rig').dispatchEvent(new Event('pointerdown', { bubbles: true })); $('#rig .all').click()
    look(0.1)
    expect([grom.runs(s), s.truck.length, g.rigs.now.phase]).toEqual([true, 60, 'last'])
    look(12)
    expect(g.rigs.on).toBe(false)
    run(1)
    expect([text('#banner b') || text('#banner'), s.grom.hp]).toEqual([expect.stringMatching(/Гром на ходу/), 100])
    run(8)
  }, 60000)

  it('carries its kit where he can see it, and what lacks a drawing says where that lies', () => {
    Object.assign(s.chest, [{ k: 'ingot', n: 9 }, { k: 'bolts', n: 40 }, { k: 'battery', n: 1 }, { k: 'plastic', n: 9 }, { k: 'cloth', n: 9 }, { k: 'steel', n: 30 }])
    const cards = () => [...document.querySelectorAll('.recipes .card')].map((e) => [(e as HTMLElement).dataset.op, !!e.querySelector('u')])
    g.panel.open('craft', { tab: 'carbay', recipe: 'ram' })
    expect(cards()).toEqual([['recipe:grom', false], ['recipe:ram', true], ['recipe:plates', true], ['recipe:rack', false], ['recipe:spikes', false], ['recipe:turbo', true], ['recipe:paint', false]])
    expect([text('.plan .where'), op('grom:kit:ram').disabled]).toEqual(['Нужна схема, часть 2 из 3: Торговый город, автосалон', true])
    op('recipe:rack').click()
    op('grom:kit:rack').click()
    expect([g.panel.mode, grom.hung(s, 'rack'), s.truck.length, own('ingot')]).toEqual([null, true, 75, 1])
    run(4)
    // The drawing is found: what it is for can be made, and it is used up for all of it.
    inv.give(s, 'plan2', 1)
    g.panel.open('craft', { tab: 'carbay', recipe: 'ram' })
    op('grom:kit:ram').click(); run(4)
    expect([grom.hung(s, 'ram'), own('plan2'), s.grom.plans, own('steel')]).toEqual([true, 0, [2], 20])
    g.panel.open('craft', { tab: 'carbay', recipe: 'paint' })
    op('grom:see:2').click()
    op('grom:paint:2').click(); run(4)
    expect([s.grom.paint, g.cars.grom.model.userData.hex, own('cloth')]).toEqual([2, 0x123a78, 7])
  }, 60000)

  it('is mended with steel, as far as there is some', () => {
    s.grom.hp = 35
    g.changed(); before()
    expect(plain(g.nearest()?.label)).toBe('Починить «Гром», уйдёт стали: 4')
    g.use(); run(4)
    expect([s.grom.hp, own('steel')]).toEqual([100, 16])
    s.grom.hp = 10
    s.chest.forEach((o: any, i: number) => { if (o?.k === 'steel') s.chest[i] = { k: 'steel', n: 2 } })
    g.changed(); before(); g.use(); run(4)
    expect([s.grom.hp, own('steel')]).toEqual([50, 0])
    before()
    expect(plain(g.nearest()?.label)).toBe('«Гром» побит, нужна сталь: 3')
  }, 60000)

  it('can be sat in at home, and from its seat he goes to the map', () => {
    const q = g.cars.grom
    // Nothing that has been announced somewhere calls him there instead.
    Object.assign(s, { signs: [], track: 'main', x: q.x + q.m.hw + 0.5, z: q.z + q.m.door }); run(0.2)
    expect([g.nearest()?.what, plain(g.nearest()?.label)]).toEqual(['seat', 'Сесть в «Гром»'])
    g.use(); run(1.6)
    // He is asked at once where he wants to go, and when he has closed the map the button opens it again.
    expect([g.cars.drives, s.riding, g.panel.mode]).toEqual([true, 'grom', 'map'])
    g.panel.close(true)
    run(0.3)
    const go = document.querySelector<HTMLButtonElement>('#carbar [data-c=go]')!
    expect([plain(go.getAttribute('aria-label')), g.panel.mode]).toEqual([expect.stringMatching(/Карта/), null])
    go.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true }))
    expect([g.panel.mode, text('.panel h1') || text('#overlay h1')]).toEqual(['map', 'Грузовое депо'])
    g.panel.close(true)
    g.cars.out(); run(1.2)
    expect(s.riding).toBe('')
  })

  it('is taken by itself where the bicycle does not get, as long as there is petrol for it, and its boot stands in the window before the outing', () => {
    s.chest[20] = { k: 'fuel', n: 1 }
    s.roads.farm.dead.pop()
    s.riding = ''
    // One canister is enough for the motorcycle only, two of them for the car.
    expect(cycle.mountOf(s, 4)).toBe('moto')
    s.chest[20].n = 5
    expect(cycle.mountOf(s, 4)).toBe('grom')
    g.panel.open('map', { place: 4 })
    expect([document.querySelector('.fleet'), text('.plan .why'), text('.plan .road')]).toEqual([null, undefined, expect.stringMatching(/^Дорога зачищена на \d+%$/)])
    op('go').click()
    expect([document.querySelectorAll('.kit [data-slot^="grom:"]').length, text('.kit .box label'), text('[data-op=depart]')]).toEqual([75, 'Багажник', 'Ехать'])
    g.panel.close(true)
    // Behind it at home its boot opens beside all he owns.
    const q = g.cars.grom
    Object.assign(s, { x: q.x - Math.sin(q.rot) * (q.m.hd + 0.5), z: q.z - Math.cos(q.rot) * (q.m.hd + 0.5) }); run(0.2)
    g.use(); run(1)
    expect([g.panel.mode, document.querySelectorAll('.store [data-slot^="grom:"]').length, !!document.querySelector('.goods')]).toEqual(['boot', 75, true])
    g.panel.close(true)
  })

  it('goes through the fog: two canisters, every dent is written down at once, a new start of the page costs nothing', async () => {
    s.roads.farm = { v: 2, dead: [], open: true }
    s.grom.hp = 90
    g.changed()
    g.travel(4)
    await until(() => !!g.runner)
    expect([g.runner.run.by, own('fuel'), s.grom.tank, g.runner.run.car.hp, g.runner.view.dash !== null]).toEqual(['grom', 3, 1, 90, true])
    g.runner.frame(0)
    // His gun is there for whoever hangs on the car, and without the turbine there is no fire.
    expect([text('#run .life b'), (document.querySelector('#run .fire') as HTMLElement).hidden, (document.querySelector('#run .boost') as HTMLElement).hidden]).toEqual(['«Гром» 90', !s.gear.gun, true])
    for (let i = 0; i < 900 && g.runner.run.car.hp > 80; i++) g.runner.frame(DT)
    expect([s.grom.hp < 90, s.grom.hp > 40, s.zone]).toEqual([true, true, 0])
    // The page goes away in the middle: at home it stands, with that dent, and the petrol is still in it.
    const back = again(s)
    expect([back.zone, back.grom.hp, back.grom.tank, cycle.own(back, 'fuel'), back.truck.length, grom.runs(back)]).toEqual([0, s.grom.hp, 1, 3, 75, true])
    // He turns round: nothing is gone either.
    g.runner.act('quit')
    await until(() => !g.runner && !g.paused)
    expect([s.zone, s.grom.tank, own('fuel')]).toEqual([0, 1, 3])
  }, 60000)

  it('breaks down: on by foot to the end, no way on from there, and Mikhalych brings car and load home', async () => {
    s.grom.hp = 3
    s.truck[4] = { k: 'plastic', n: 6 }
    g.changed()
    s.grom.kit = {}
    g.travel(4)
    await until(() => !!g.runner)
    Object.assign(g.runner.run, { hp: 1e4, max: 1e4 })
    // From where the car stands he goes on on foot. Whoever is caught then is dead, so this time nobody is in his way.
    for (let i = 0; i < 9000 && g.runner.run.state === 'run'; i++) { const { run } = g.runner; if (run.by === 'foot') run.foes.length = run.near.length = 0; g.runner.frame(DT); if (i % 400 === 0) await new Promise((r) => setTimeout(r)) }
    expect([g.runner.run.state, g.runner.run.by, g.runner.view.dash, s.grom.hp]).toEqual(['done', 'foot', null, 0])
    expect(text('#run .slip')).toMatch(/Трасса зачищена на \d+%/)
    s.hp = 100
    ;(document.querySelector('[data-run=next]') as HTMLElement).click()
    await there(4)
    expect([s.grom.left, grom.towed(s), g.world.objects.some((o: any) => o.t === 'truck'), s.truck[4]]).toEqual([1, true, false, { k: 'plastic', n: 6 }])
    // Not a word lost when the page is loaded again out here.
    const back = again(s)
    expect([back.zone, back.grom.left, back.grom.hp, back.truck[4]]).toEqual([4, 1, 0, { k: 'plastic', n: 6 }])
    g.panel.open('map', { place: 6 })
    expect(plain(text('.plan .why'))).toMatch(/^«Гром» заглох/)
    g.panel.open('map', { place: 0 })
    expect(text('.plan .road')).toBe('Дорога свободна')
    g.panel.close(true)
    const had = own('plastic')
    g.travel(0)
    await there(0)
    expect([s.grom.left, s.grom.hp, s.grom.tank, s.truck.some(Boolean), own('plastic'), g.cars.grom.x.toFixed(1)]).toEqual([0, 0, 0, true, had, '14.8'])
    // What lies in its boot stays there until he unloads it himself.
    g.panel.open('stock', { home: true })
    ;(document.querySelector('[data-op=unload]') as HTMLElement).click()
    expect([s.truck.some(Boolean), own('plastic')]).toEqual([false, had])
    g.panel.close(true)
    // It does not drive until it is mended, the motorcycle does.
    expect([cycle.steed(s, 4), cycle.grounded(s, 4)]).toEqual(['moto', ''])
  }, 90000)

  it('waits at the arrival with its boot, and what he puts in it comes home with him, even if he faints', async () => {
    Object.assign(s.grom, { hp: 100 })
    s.roads = freed('bor', 'quarry', 'depot', 'farm', 'hospital', 'town')
    s.chest[20] = { k: 'fuel', n: 3 }
    g.changed()
    g.travel(6)
    await until(() => !!g.runner)
    expect([g.runner.run.tour, g.runner.run.by]).toEqual([true, 'grom'])
    g.runner.act('skip')
    await there(6)
    const car = g.world.objects.find((o: any) => o.t === 'truck')
    expect([!!car, s.cycle.out]).toEqual([true, 'grom'])
    const q = g.cars.grom, back = [q.x - Math.sin(q.rot) * (q.m.hd + 0.5), q.z - Math.cos(q.rot) * (q.m.hd + 0.5)]
    Object.assign(s, { x: back[0], z: back[1] }); run(0.2)
    expect([g.nearest()?.what, plain(g.nearest()?.label)]).toEqual(['boot', 'Багажник: занято 0 из 75'])
    g.use(); run(1)
    expect([g.panel.mode, document.querySelectorAll('.store .cell').length]).toEqual(['store', 75])
    g.panel.close(true)
    s.truck[59] = { k: 'chip', n: 2 }
    const had = own('chip')
    // He faints out there: car and boot come home with him.
    s.hp = 0.5; s.food = 0; s.water = 0
    for (let i = 0; i < 3000 && s.zone; i++) { empty(); g.update(DT) }
    expect([s.zone, g.panel.mode, own('chip'), s.truck.some(Boolean), s.grom.hp]).toEqual([0, 'dialog', had, true, 100])
  }, 60000)

  it('is led through the place he has come to, and by the story again at home', () => {
    if (g.panel.mode) g.panel.close(true)
    // The story still has something to do at home, and somebody has called him to the airfield.
    Object.assign(s, { hp: 100, food: 100, water: 100, step: g.STEPS.findIndex((v: any) => v.tasks[0].key === 'horde'), track: 'main', follow: null })
    s.count['call:air'] = 1
    g.arrive(12)
    empty()
    expect([s.zone, s.track]).toEqual([12, 'air'])
    expect(g.goal().zone).not.toBe(0)
    // One tap on the list, and the mark is with the story: it stays so when the page is opened again out there.
    s.track = 'main'
    g.load()
    expect(s.track).toBe('main')
    s.track = 'air'
    g.arrive(0)
    empty()
    expect([s.zone, s.track]).toEqual([0, 'main'])
  }, 60000)
})
