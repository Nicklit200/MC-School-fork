import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as outfit from '../../sever/outfit.js'
// @ts-ignore: plain JS game module
import * as cycle from '../../sever/cycle.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as pins from '../../sever/pins.js'
// @ts-ignore: plain JS game module
import { fleet } from '../../sever/gromview.js'
// @ts-ignore: plain JS game module
import { BUILDS, ITEMS, STAYS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { SMALL } from '../../sever/nodes.js'
// @ts-ignore: plain JS game module
import { MOTO, ROADS, RUN, feelOf, foesOf, startRun, stepRun } from '../../sever/roads.js'
// @ts-ignore: plain JS game module
import { BLOW, bumps } from '../../sever/bumper.js'
// @ts-ignore: plain JS game module
import { go } from '../../sever/tools/robot.js'
// @ts-ignore: plain JS game module
import { item, scenery } from '../../sever/models.js'
// @ts-ignore: plain JS game module
import '../../sever/turntable.js'
// @ts-ignore: plain JS game module
import { mount } from '../../sever/mounts.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// What he can hang on his motorcycle, see outfit.js: what it takes and where it is written down, older games, what it does in the fog and
// on the maps, that all of it can be seen, and the way from the window of the garage to the motorcycle in the yard. The last part plays the
// real game without a picture: only the renderer is made of paper.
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
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))

const KITS = outfit.KITS as string[], KIT = outfit.KIT as Record<string, any>
const freed = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, { v: 2, been: true, dead: (ROADS as any)[id].groups.flatMap(foesOf) }]))
const moto = (more: object = {}) => ({ t: 'moto', x: 3, z: 6, rot: 0, store: Array(45).fill(null), ...more }) as any, garage = () => ({ t: 'garage', x: -14, z: -14, rot: 0, grade: 1 }) as any
const game = (more: object = {}) => Object.assign(inv.fresh(), { chest: Array(90).fill(null) }, more) as any, again = (s: any) => inv.restore(JSON.stringify(s), null) as any
const stock = (s: any, cost: Record<string, number>) => { for (const [k, n] of Object.entries(cost)) expect(inv.put(s.chest, s.chest.length, k, n), k).toBe(0); return s }
const has = (s: any, cost: Record<string, number>) => Object.fromEntries(Object.keys(cost).map((k) => [k, inv.count(s, k)]))
const breathe = () => new Promise((done) => setTimeout(done))

describe('Sever what hangs on the motorcycle, the rules', () => {
  it('is work: many small parts and metal for each of them, nothing that is there only once, and every word fits on his phone', () => {
    expect(KITS).toEqual(['ram', 'plates', 'lamp', 'spikes', 'bags', 'turbo', 'can'])
    for (const [k, { name, cost, gives, note }] of Object.entries(KIT)) {
      const all = Object.entries(cost) as [string, number][], small = all.filter(([p]) => SMALL.includes(p)).reduce((a, [, n]) => a + n, 0), rest = all.reduce((a, [, n]) => a + n, 0) - small
      expect([small >= 10, small <= 30, rest >= 6, all.length <= 6], k).toEqual([true, true, true, true])
      // By the handful, never a single lucky find.
      for (const [p, n] of all) { expect(n, k + ' ' + p).toBeGreaterThan(1); expect(ITEMS[p], p).toBeTruthy(); expect([STAYS.includes(p), !!ITEMS[p].one], p).toEqual([false, false]) }
      expect([name.length <= 18, gives.length <= 32, note.length <= 78], k).toEqual([true, true, true])
      expect(name + gives + note).not.toMatch(/[—–]/)
      // Where the rest of it is to be had is told for every single thing.
      for (const [p] of all) expect(outfit.whence(p), p).toMatch(/^[а-яё]/i)
    }
    // Harder than anything he could make in the garage before, and all of them together as much as a motorcycle.
    const sum = KITS.flatMap((k) => Object.values(KIT[k].cost) as number[]).reduce((a, b) => a + b, 0)
    expect(sum).toBeGreaterThan(200)
  })

  it('takes its price once from wherever it lies, is written down on the motorcycle, and says what is in the way', () => {
    const s = game({ built: [garage()] })
    expect([outfit.hangNo(s, 'ram'), outfit.hang(s, 'ram')]).toEqual(['Сначала соберите мотоцикл', false])
    s.built.push(moto())
    for (const k of KITS) {
      const { cost } = KIT[k]
      expect([outfit.hangNo(s, k), outfit.canHang(s, k), outfit.hang(s, k), outfit.lacks(s, k) in cost], k).toEqual(['', false, false, true])
      stock(s, cost)
      // Half of it may lie in his backpack.
      const [p] = Object.keys(cost)
      inv.pour(s.chest, 1, s.bag, 5)
      expect([outfit.canHang({ ...s, zone: 3 }, k), outfit.hang(s, k), outfit.hung(s, k), inv.count(s, p)], k).toEqual([false, true, true, 0])
      expect(Object.values(has(s, cost)).every((n) => n === 0), k).toBe(true)
      stock(s, cost)
      expect([outfit.hangNo(s, k), outfit.hang(s, k)], k).toEqual(['Уже стоит', false])
      for (const list of [s.chest, s.bag]) list.fill(null)
    }
    expect(s.built[1].kit).toEqual(Object.fromEntries(KITS.map((k) => [k, 1])))
    // All of it is still there after a new start of the page, nonsense is not, and nothing hangs on a thing that is no motorcycle.
    const t = again({ ...s, built: [{ ...garage(), kit: { ram: 1 } }, { ...s.built[1], kit: { ...s.built[1].kit, wings: 1, ram: 0 } }] })
    expect([t.built[0].kit, Object.keys(t.built[1].kit)]).toEqual([undefined, KITS.filter((k) => k !== 'ram')])
    for (const kit of [null, 7, 'ram', [], {}]) expect(again({ ...s, built: [moto({ kit })] }).built[0].kit, JSON.stringify(kit)).toBeUndefined()
  })

  it('can be pinned: what is missing for it stands on his screen until it hangs', () => {
    const s = game({ built: [garage(), moto()] }), id = pins.idOf('moto-ram')
    expect([id, pins.toggle(s, id), pins.pinned(s).name, pins.pinned(s).art, pins.pinned(s).lack.length]).toEqual(['gear:ram', true, 'Таран', 'moto-ram', Object.keys(KIT.ram.cost).length])
    expect(pins.check(again(s)).pin.id).toBe('gear:ram')
    stock(s, KIT.ram.cost)
    expect([pins.pinned(s).lack, pins.done(s), outfit.hang(s, 'ram'), pins.done(s), s.pin, pins.mayPin(s, id)]).toEqual([[], '', true, 'Таран', null, false])
  })
})

describe('Sever bags and canister', () => {
  it('has forty five places, sixty with the second pair, and an older motorcycle keeps every single thing where it lies', () => {
    expect([BUILDS.moto.cells, outfit.cells(game({ built: [moto()] })), outfit.cells(game({ built: [moto({ kit: { bags: 1 } })] }))]).toEqual([45, 45, 60])
    // A game from before: thirty places in a box of boards, the last one of them full as well.
    const store = Array.from({ length: 30 }, (_, i) => (i % 3 ? null : { k: 'plank', n: i + 1 }))
    store[29] = { k: 'steel', n: 7 }
    const old = game({ built: [garage(), moto({ store })], zone: 4, cycle: { ...inv.fresh().cycle, out: 'moto', tank: 2 } }), s = again(old), b = s.built[1]
    expect([b.store.length, b.store.slice(0, 30), b.store.slice(30).every((v: any) => v === null)]).toEqual([45, store, true])
    // Once more, with the second pair on it: nothing moves, and it never gets smaller.
    b.kit = { bags: 1 }
    const t = again(s)
    expect([t.built[1].store.length, t.built[1].store.slice(0, 30), again(t).built[1].store.length]).toEqual([60, store, 60])
    // Damaged ones as well.
    for (const odd of [undefined, null, []]) expect(again(game({ built: [moto({ store: odd })] })).built[0].store.length, String(odd)).toBe(45)
    // The map says it.
    const f = fleet(game({ built: [moto({ kit: { bags: 1 } })] }), 4)
    expect(f).toContain('Мотоцикл, мест: 60')
    // With a full tank an outing takes no canister, and the map does not say it does.
    const full = game({ built: [moto()], chest: [{ k: 'fuel', n: 1 }] }); full.cycle.tank = 0
    expect(fleet(full, 4)).toContain('Мотоцикл, мест: 45, бензин: 1')
    full.cycle.tank = 1
    expect(fleet(full, 4)).toContain('Мотоцикл, мест: 45, бак полон')
  })

  it('makes one canister last for two outings with the holder, and for one without it', () => {
    const out = (s: any, i: number) => { cycle.mount(s, i, true); cycle.depart(s, i); s.zone = i }, fuel = (s: any) => inv.sumOf(s.chest, 'fuel'), trip = (s: any) => { s.riding = 'moto'; out(s, 4); const tank = s.cycle.tank; out(s, 0); s.zone = 0; return [tank, s.cycle.tank, fuel(s)] }
    const s = game({ built: [garage(), moto()] })
    inv.put(s.chest, 9, 'fuel', 5)
    expect([trip(s), trip(s)]).toEqual([[2, 0, 4], [2, 0, 3]])
    s.built[1].kit = { can: 1 }
    // There and back, and the tank counts as full once more. Also after a new start of the page in between.
    expect([trip(s), cycle.fuelled(s), cycle.still({ ...s, chest: [] }, 'moto')]).toEqual([[2, 1, 2], true, ''])
    const t = again(s)
    expect([t.cycle.tank, t.cycle.half, trip(t), t.cycle.half]).toEqual([1, 1, [2, 0, 2], undefined])
    expect([trip(t), trip(t)]).toEqual([[2, 1, 1], [2, 0, 1]])
    // A second place out there costs nothing more, and over free roads the half stays in it.
    t.riding = 'moto'; out(t, 4); out(t, 5); out(t, 0); t.zone = 0
    expect([t.cycle.tank, t.cycle.half, fuel(t)]).toEqual([1, 1, 0])
    t.riding = 'moto'; cycle.mount(t, 4, false); cycle.depart(t, 4); t.zone = 4; cycle.depart(t, 0); t.zone = 0
    expect([t.cycle.tank, t.cycle.half]).toEqual([1, 1])
  })
})

describe('Sever ride with something on it', () => {
  const { farm, town } = ROADS as any
  // A road without a crowd: whoever is needed is put into the field by hand.
  const empty = (kit: object = {}, hero: object = {}) => Object.assign(startRun({}, farm, false, 7, { by: 'moto', kit, ...hero }) as any, { next: Infinity, foes: [], near: [], things: [] })
  const add = (run: any, x: number, away: number, look = 'walker') => { const n = run.foes.length, f = { id: 'f' + n, n, look, do: 'stand', x, z: run.m + away, side: 1, vx: 0, state: 'hidden', hit: false, aim: null, t: 0, r: MOTO.touch, v: 1.5, wake: 0, deaf: true, turn: 0, closes: false, loud: false, close: false, gone: false, least: 9, fell: 0, from: 0, wide: 0, start: 0 }; run.foes.push(f); run.near.push(f); return f as any }
  const steps = (run: any, sec: number, input: any = {}) => { const log: any[] = []; for (let t = 0; t < sec && run.state === 'run'; t += RUN.step) log.push(...stepRun(run, input)); return log }, names = (log: any[]) => log.map((e) => e.t).filter((t) => !['seen', 'grab'].includes(t))

  it('changes only what it says, and nothing at all as long as nothing hangs on it', () => {
    expect([feelOf(farm, 'moto'), feelOf(farm, 'moto', {}), feelOf(farm, '', null), feelOf(farm, 'moto', { bags: 1, can: 1, turbo: 1 })]).toEqual([MOTO, MOTO, MOTO, MOTO])
    const more = (kit: object) => { const f = feelOf(farm, 'moto', kit); return Object.keys(f).filter((k) => f[k] !== (MOTO as any)[k]).sort() }
    expect([more({ lamp: 1 }), more({ plates: 1 }), more({ spikes: 1 })]).toEqual([['appear', 'clear', 'lay'], ['hurt'], ['brake', 'drag', 'ease', 'gear', 'strafe', 'stumble']])
    // It never gets faster by itself: seventeen metres a second, with everything on it as well.
    expect(feelOf(farm, 'moto', Object.fromEntries(KITS.map((k) => [k, 1]))).speed).toBe(MOTO.speed)
    // The searchlight shows a brute most of a second earlier.
    expect((feelOf(farm, 'moto', { lamp: 1 }).appear - MOTO.appear) / MOTO.speed).toBeGreaterThan(0.85)
    // Whatever hangs on a motorcycle does nothing for his feet, for the bicycle and for the car.
    expect(['foot', 'bike', 'grom'].map((by) => feelOf(farm, by, { lamp: 1, spikes: 1, plates: 1 }) === feelOf(farm, by))).toEqual([true, true, true])
  })

  it('with the ram a brute flies aside, high and far, and he stays in the saddle; a tree is still the end', () => {
    const run = empty({ ram: 1 }), f = add(run, 0.1, 12, 'heavy'), log = steps(run, 1.2)
    expect([names(log), run.off, run.hp, f.state, run.killed, run.rammed]).toEqual([['ram'], null, 92, 'down', [f.id], 1])
    expect([log.find((e) => e.t === 'ram').big, f.high > 1, f.speed > 0]).toEqual([true, true, true])
    const tree = empty({ ram: 1 })
    tree.things = [{ k: 'tree', x: 0.1, z: 9, w: 0.3, d: 0.3, high: 6, hit: false, bumped: false, turn: 0, n: 0 }]
    expect([names(steps(tree, 1)), tree.hp, tree.state]).toEqual([['thrown', 'lost'], 0, 'lost'])
  })

  it('with the plates every blow takes half: a small one, a brute and a log, but not a tree', () => {
    const at = (kit: object, what: string) => { const run = empty(kit); if (['tree', 'log'].includes(what)) run.things = [{ k: what, x: 0.1, z: 9, w: what === 'log' ? 1.7 : 0.3, d: 0.3, high: what === 'log' ? 0 : 6, hit: false, bumped: false, turn: 0, n: 0 }]; else add(run, 0.1, 12, what); steps(run, 1.1); return 100 - run.hp }
    expect(['walker', 'heavy', 'tree', 'log'].map((w) => [at({}, w), at({ plates: 1 }, w)])).toEqual([[6, 3], [25, 13], [100, 100], [16, 8]])
    expect(at({ plates: 1, ram: 1 }, 'heavy')).toBe(4)
  })

  it('with studs he is at the side sooner, and a blow holds him up less', () => {
    const side = (kit: object) => { const run = empty(kit); steps(run, 0.8, { dir: 1 }); return run.x }, held = (kit: object) => { const run = empty(kit); add(run, 0, 6); steps(run, 1.6); return run.m }
    expect(side({ spikes: 1 })).toBeGreaterThan(side({}) * 1.35)
    expect(held({ spikes: 1 })).toBeGreaterThan(held({}) + 1)
  })

  it('has fire for three seconds: faster, everybody flies and nothing hurts, then it rests, and lying in the grass he gets none', () => {
    const run = empty({ turbo: 1 }), before = steps(empty({}), 1).length
    expect(before).toBe(0)
    expect(names(steps(empty({}), 0.1, { boost: true }))).toEqual([])
    expect(names(steps(run, RUN.step, { boost: true }))).toEqual(['boost'])
    const small = add(run, 0, 20), big = add(run, 0.1, 40, 'heavy'), m = run.m
    const log = steps(run, 2.2)
    expect([names(log), run.hp, small.state, big.state, run.off]).toEqual([['ram', 'ram'], 100, 'down', 'down', null])
    expect(run.m - m).toBeGreaterThan(MOTO.speed * 2.2 * 1.3)
    steps(run, 1)
    // Out: the same brute throws him now, and pressing helps nothing until it has rested.
    expect([run.trim.boost, run.trim.cool > 10]).toEqual([0, true])
    add(run, 0.1, 10, 'heavy')
    expect(names(steps(run, 1, { boost: true }))).toEqual(['thrown'])
    run.trim.cool = 0
    // Nobody is left who could get hold of him while he lies there.
    run.foes.length = run.near.length = 0
    expect([!!run.off, names(steps(run, 0.5, { boost: true })), run.trim.boost]).toEqual([true, [], 0])
  })

  it('leaves the crowd as it is: what hangs on it makes nobody disappear from the road', () => {
    // A ghost whom nothing stops rides down the middle, so that everybody is laid out for the same ride. The searchlight once made one of
    // seven vanish: it knew them from farther away, but no more of them at a time. top: so many have to be drawn at once, and there is a
    // body for each of them, see mob.js, or he would be hit by somebody he cannot see.
    const crowd = (kit: object) => {
      let all = 0, big = 0, top = 0
      for (let seed = 1; seed <= 12; seed++) {
        const run = startRun({}, town, false, seed, { by: 'moto', hp: 1e9, max: 1e9, kit }) as any
        run.things = []
        for (let i = 0; run.state === 'run'; i++) { Object.assign(run, { mercy: 9, slow: 0, off: null, pace: 1, vx: 0, x: 0 }); stepRun(run); if (i % 10 === 0) top = Math.max(top, run.near.filter((f: any) => f.z - run.m > -1.25 && f.z - run.m < run.feel.appear * 1.36).length) }
        all += run.foes.length; big += run.foes.filter((f: any) => f.look === 'heavy').length
      }
      return [all, big, top]
    }
    const [all, big] = crowd({})
    for (const k of KITS) { const [n, m, top] = crowd({ [k]: 1 }), f = feelOf(town, 'moto', { [k]: 1 }); expect(top, k).toBeLessThanOrEqual(((f.bodies || f.most) + 3) * 1.25 + 5); expect(Math.abs(n / all - 1), k).toBeLessThan(0.05); expect(Math.abs(m / big - 1), k + ' big').toBeLessThan(0.12) }
  })

  it('does on the road what it promises: none of them makes the way harder, plates and fire spare him, and the searchlight helps whoever shoots', async () => {
    // Half armour and a knife, the road into the town: the same crowds for everybody.
    // One ride in forty-eight is two of a hundred: a few of them more or less is luck, and so are some points of his health.
    const N = 48, share = async (kit: object, more: object = { knife: 1 }) => { let ok = 0, hp = 0; for (let seed = 1; seed <= N; seed++, await breathe()) { const { run } = go(town, { kind: 'normal', seed, by: 'moto', armor: 35, kit, ...more }); ok += run.state === 'done' ? 1 : 0; hp += Math.max(0, run.hp) } return { ok: ok / N, hp: hp / N } }
    const bare = await share({})
    for (const k of ['ram', 'lamp', 'spikes']) { const q = await share({ [k]: 1 }); expect(q.ok, k).toBeGreaterThan(bare.ok - 0.13); expect(q.hp, k).toBeGreaterThan(bare.hp * 0.85) }
    for (const [k, more] of [['plates', 2], ['turbo', -4]] as const) { const q = await share({ [k]: 1 }); expect(q.ok, k).toBeGreaterThan(bare.ok - 0.13); expect(q.hp, k).toBeGreaterThan(bare.hp + more) }
    const all = await share({ ram: 1, plates: 1, lamp: 1, spikes: 1, turbo: 1 })
    // On the way through the crates he pays nothing with a ram: whoever has hung everything on it arrives at least as often, and in better health.
    expect([all.ok > bare.ok - 0.13, all.hp > bare.hp]).toEqual([true, true])
    // Without a knife, but with a pistol: he hits them before they reach him.
    const gun = { knife: 0, shots: 60 }, dark = await share({}, gun), light = await share({ lamp: 1 }, gun)
    expect([light.hp > dark.hp - 5, light.ok > dark.ok - 0.13]).toEqual([true, true])
  }, 120000)
})

describe('Sever ram and plates on the maps', () => {
  const at = (kit: object, v = 5) => { const b = { x: 0, z: 0, rot: 0, v }, hits: any[] = [], f: any = { x: 0, z: 1.1, l: 0, hp: 200, kind: 'heavy', spec: { big: true, size: 1.4 } }, g: any = { time: 1, foes: [f], folk: () => [], ram: (...a: any[]) => hits.push(a), slide() {} }; return { out: bumps(g, b, 'moto', [0.4, 1.2], 0.016, kit), b, hits } }
  it('pushes a brute out of the way instead of flying over the handlebar, and costs him half of his speed', () => {
    const bare = at({}), ram = at({ ram: 1 })
    expect([!!bare.out.thrown, bare.b.v, !!ram.out.thrown, ram.b.v > 1.5 && ram.b.v < 3]).toEqual([true, 0, false, true])
    expect(ram.hits[0][1]).toBeGreaterThan(bare.hits[0][1])
    expect(BLOW.moto.hurt).toBe(12)
  })
})

describe('Sever how it looks', () => {
  const size = (g: any) => { let n = 0, tris = 0; g.traverse((m: any) => { if (m.isMesh) { n++; tris += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3 } }); return [n, tris] }
  it('can be seen: each of them in the yard, on what he sits on, and as a small picture, and none of it costs too much', () => {
    const [, bare] = size(scenery('moto')), on = (kit: object) => size(mount('moto', 0, kit).g)[1]
    for (const k of KITS) {
      const [n, tris] = size(scenery('moto', { kit: { [k]: 1 } }))
      expect([n <= 4, tris > bare + 80, tris < bare + 1400, on({ [k]: 1 }) > on({}) + 80], k).toEqual([true, true, true, true])
      expect(size(item('moto-' + k).mesh())[1], k).toBeGreaterThan(60)
    }
    const [n, all] = size(scenery('moto', { kit: Object.fromEntries(KITS.map((k) => [k, 1])) }))
    expect([n <= 4, all < 9500]).toEqual([true, true])
  })
})

describe('Sever from the garage to the road', () => {
  let g: any, s: any
  const DT = 1 / 30, empty = () => { g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()) }, run = (seconds: number) => { for (let t = 0; t < seconds - 1e-9; t += DT) { empty(); g.update(DT); g.animate(DT) } }
  const text = (q: string) => document.querySelector(q)?.textContent?.replace(/\s+/g, ' ').trim(), op = (name: string) => document.querySelector(`#overlay [data-op="${name}"]`) as HTMLButtonElement
  const until = async (fine: () => boolean) => { for (let i = 0; i < 900 && !fine(); i++) await new Promise((go) => setTimeout(go, 10)); expect(fine()).toBe(true) }
  const ride = () => g.world.objects.find((o: any) => o.t === 'moto'), tris = (o: any) => { let n = 0; o.g.traverse((m: any) => { if (m.isMesh) n += (m.geometry.index?.count ?? 0) / 3 }); return n }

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
    if (g.runner) g.runner.end(false, 'quit')
    if (g.panel.mode) g.panel.close(true)
    document.querySelectorAll('.brought').forEach((e) => e.remove())
    Object.assign(s, { zone: 0, x: -4, z: -1, hp: 100, food: 100, water: 100, step: 24, base: {}, buff: null, track: 'wheels', prints: [], riding: '', pin: null, folk: { mechanic: { x: -9, z: 9, rot: 0, t: 0 } }, roads: freed('bor', 'quarry', 'depot') })
    Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'once:gate': 1, call: 1, 'open:chest': 1, 'build:moto': 1 })
    s.gear = { weapon: { k: 'machete', n: 1, w: 60 }, gun: { k: 'pistol', n: 1, w: 30 }, knife: { k: 'knife', n: 1 }, back: { k: 'pack', n: 1 }, quick: { k: 'bandage', n: 2 }, head: null, body: null, legs: null, feet: null }
    s.bag.fill(null)
    s.chest = Array(90).fill(null)
    s.chest[0] = { k: 'fuel', n: 2 }
    s.built.length = 0
    s.built.push({ t: 'bike', x: 0, z: 0, rot: 0, store: Array(15).fill(null) }, moto(), garage(), { t: 'box', x: 5, z: -9, rot: 0 }, { t: 'box', x: 7, z: -9, rot: 0 }, { t: 'box', x: 9, z: -9, rot: 0 }, { t: 'box', x: 11, z: -9, rot: 0 }, { t: 'box', x: 13, z: -9, rot: 0 })
    Object.assign(s, { rests: {}, places: {}, cycle: { ...inv.fresh().cycle, had: { wheel: 0, chain: 0, bike: true }, parts: { moto: true } } })
    g.load()
    empty()
    g.changed()
  }, 60000)

  it('has a card and a page for each of them, which says what is missing, and with one tap it hangs on the motorcycle in the yard', () => {
    g.panel.open('craft', { tab: 'garage', recipe: 'moto' })
    const cards = [...document.querySelectorAll('.list [data-op^=recipe]')].map((e: any) => e.dataset.op)
    expect(cards.slice(cards.indexOf('recipe:moto'), cards.indexOf('recipe:moto') + 8)).toEqual(['recipe:moto', ...KITS.map((k) => 'recipe:moto-' + k)])
    // It stands there large, with how it is: petrol, places, how many things hang on it.
    expect([document.querySelectorAll('.plan .turns canvas').length, [...document.querySelectorAll('.facts b')].map((e) => e.textContent)]).toEqual([1, ['2 / 1', '45 мест', '0 из 7']])
    op('recipe:moto-ram').click()
    const { cost } = KIT.ram, first = Object.keys(cost)[0]
    expect([text('.plan h2'), op('moto:ram').disabled, document.querySelectorAll('.plan .tiles button').length, (document.querySelector('.plan .turns') as HTMLElement).dataset.look]).toEqual(['Таран', true, Object.keys(cost).length, 'ram'])
    expect(text('.plan .where')).toMatch(/: ./)
    // A tap on one of the things tells where that one is to be had.
    op('part:' + first).click()
    expect(text('.plan .where')).toContain(ITEMS[first].name)
    stock(s, cost)
    g.changed()
    g.panel.open('craft', { tab: 'garage', recipe: 'moto-ram' })
    expect([op('moto:ram').disabled, document.querySelector('.plan .warn')]).toEqual([false, null])
    const was = tris(ride()), xp = s.xp
    op('moto:ram').click()
    // The window is gone, it is written down at once, and before his eyes it becomes another motorcycle.
    expect([g.panel.mode, s.built[1].kit, s.xp > xp, g.saddle.busy, tris(ride()) > was]).toEqual([null, { ram: 1 }, true, true, true])
    run(2.2)
    expect([g.saddle.busy, tris(ride()) > was + 200, ride().g.position.y < 0.6]).toEqual([false, true, true])
    // He goes away in the middle of it: nothing is lost, and nothing hangs in the air.
    stock(s, KIT.can.cost)
    g.panel.open('craft', { tab: 'garage', recipe: 'moto-can' })
    op('moto:can').click()
    run(0.4)
    g.saddle.leave()
    expect([g.saddle.busy, s.built[1].kit, ride().g.children.length]).toEqual([false, { ram: 1, can: 1 }, expect.any(Number)])
    g.load()
    expect(tris(ride())).toBeGreaterThan(was + 400)
    g.panel.open('craft', { tab: 'garage', recipe: 'moto-can' })
    expect([op('moto:can').textContent, op('moto:can').disabled, document.querySelector('.plan .tiles')]).toEqual(['Стоит на мотоцикле', true, null])
  })

  it('is found from the motorcycle itself: before its front wheel his hand opens its page, beside it he sits down, and behind it are its bags', () => {
    const o = ride(), stand = (u: number, v: number) => { Object.assign(s, { x: o.x + Math.cos(o.rot) * u + Math.sin(o.rot) * v, z: o.z + Math.cos(o.rot) * v - Math.sin(o.rot) * u }); run(0.1); return g.nearest() }
    expect(stand(0, 1.4)).toMatchObject({ t: 'saddle', what: 'tune', label: 'Улучшить мотоцикл', sub: 'стоит улучшений: 0 из 7', sign: 'gears' })
    g.use()
    expect([g.panel.mode, text('.plan h2')]).toEqual(['craft', 'Мотоцикл'])
    g.panel.close(true)
    expect(stand(0.9, 0.1)).toMatchObject({ what: 'sit' })
    expect(stand(0, -1.4)).toMatchObject({ what: 'box', label: 'Сумки: 0 из 45' })
    s.built[1].store[3] = { k: 'steel', n: 2 }
    expect(stand(0, -1.4)).toMatchObject({ what: 'box', label: 'Сумки: 1 из 45' })
  })

  it('lets him sit down from the front as well when there is nothing left to hang on it', () => {
    s.built[1].kit = Object.fromEntries(KITS.map((k: string) => [k, 1])); g.load(); empty()
    const o = ride(); Object.assign(s, { x: o.x + Math.sin(o.rot) * 1.4, z: o.z + Math.cos(o.rot) * 1.4 }); run(0.1)
    expect(g.nearest()).toMatchObject({ t: 'saddle', what: 'sit' })
  })

  it('on the maps the plates take half of a blow, and with the ram a brute does not throw him off', () => {
    const brute = { kind: 'heavy', spec: { name: 'Громила', big: true }, x: 0, z: 0 }, walker = { kind: 'walker', spec: { name: 'Зомби' }, x: 0, z: 0 }
    const blow = (kit: Record<string, number>, by: any) => {
      s.built[1].kit = kit; g.load(); empty()
      const o = ride(); Object.assign(s, { x: o.x + Math.cos(o.rot) * 0.9, z: o.z - Math.sin(o.rot) * 0.9, hp: 100 }); s.gear.body = s.gear.head = null; run(0.1)
      g.use(); run(1.2)
      // The map that opens when he gets on is closed again: he only rides about.
      g.panel.close(true)
      expect(g.saddle.on).toBe('moto')
      g.hurtHero(20, by)
      const out = [100 - s.hp, g.saddle.way]
      run(2.5); if (g.saddle.on) g.saddle.leave?.(); s.riding = ''
      return out
    }
    expect(blow({}, brute)).toEqual([20, 'fall'])
    expect(blow({ plates: 1 }, brute)).toEqual([10, 'fall'])
    expect(blow({ plates: 1, ram: 1 }, brute)).toEqual([10, 'ride'])
    expect(blow({ ram: 1 }, walker)).toEqual([20, 'fall'])
  })

  it('carries sixty places after the second pair, and what lay in the first stays there', () => {
    s.built[1].store[44] = { k: 'steel', n: 3 }
    stock(s, KIT.bags.cost)
    g.panel.open('craft', { tab: 'garage', recipe: 'moto-bags' })
    op('moto:bags').click()
    run(2)
    expect([s.built[1].store.length, s.built[1].store[44]]).toEqual([60, { k: 'steel', n: 3 }])
    g.panel.open('craft', { tab: 'garage', recipe: 'moto' })
    expect(document.querySelector('.facts')!.textContent).toContain('60 мест')
  })

  it('burns on a road that is free as well, for the joy of it, on the motorcycle as in the car', async () => {
    for (const by of ['moto', 'grom']) {
      g.runRoad(4, ROADS.farm, { tour: true, trial: { by, kit: { turbo: 1 } } })
      await until(() => g.runner?.run.state === 'run')
      const { run } = g.runner, hot = () => document.querySelector('#run .boost') as HTMLElement
      g.runner.frame(0)
      expect([run.tour, hot().hidden, hot().classList.contains('on')], by).toEqual([true, false, true])
      g.runner.act('boost')
      for (let i = 0; i < 8; i++) g.runner.frame(1 / 30)
      expect([(by === 'grom' ? run.car : run.trim).boost > 2, hot().classList.contains('burns')], by).toEqual([true, true])
      g.runner.end(false, 'quit')
      await until(() => !g.runner && !g.paused)
    }
  }, 60000)

  it('has its button in the fog, the only one there, only when the bottle hangs there, and it burns', async () => {
    const start = async (kit: object) => { s.built[1].kit = kit; g.changed(); s.riding = 'moto'; g.travel(4); await until(() => g.runner?.run.state === 'run'); g.runner.frame(0) }, fire = () => document.querySelector('#run .boost') as HTMLElement
    await start({ ram: 1 })
    expect([g.runner.run.trim.kit, fire().hidden, document.querySelector('#run')!.className, text('#run .tip')]).toEqual([{ ram: 1 }, true, 'riding outer', expect.stringMatching(/^Таран/)])
    g.runner.end(false, 'quit')
    await until(() => !g.runner && !g.paused)
    await start({ turbo: 1, lamp: 1 })
    const { run } = g.runner
    // Nobody and nothing in his way.
    run.near.length = 0
    Object.assign(run, { next: Infinity, things: [] })
    expect([fire().hidden, (document.querySelector('#run .fire') as HTMLElement).hidden, fire().classList.contains('on')]).toEqual([false, true, true])
    g.runner.act('boost')
    for (let i = 0; i < 12; i++) g.runner.frame(1 / 30)
    expect([run.trim.boost > 2, fire().classList.contains('burns'), run.pace > 1]).toEqual([true, true, true])
    for (let i = 0; i < 100; i++) g.runner.frame(1 / 30)
    // It has burnt out and rests.
    expect([run.trim.boost, fire().classList.contains('burns'), fire().classList.contains('on')]).toEqual([0, false, false])
    // As long as he lies in the grass there is nothing to press.
    run.off = { t: 0, id: 'x' }
    g.runner.frame(1 / 30)
    expect(fire().hidden).toBe(true)
    g.runner.end(false, 'quit')
    await until(() => !g.runner && !g.paused)
    expect([s.zone, s.built[1].kit]).toEqual([0, { turbo: 1, lamp: 1 }])
  }, 60000)
})
