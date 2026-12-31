import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

// Every car is a thing: its boot, its seat, how it is pushed, the room where «Гром» stands at last. First the rules, then the
// real game with a robot. Only the renderer is made of paper.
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
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))
// @ts-ignore: three comes without types
import { Group } from 'three'
// @ts-ignore: plain JS game module
import { createWorld } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as yard from '../../sever/yard.js'
// @ts-ignore: plain JS game module
import * as rules from '../../sever/cars.js'
// @ts-ignore: plain JS game module
import { horn } from '../../sever/parking.js'
// @ts-ignore: plain JS game module
import * as hall from '../../sever/carbay.js'
// @ts-ignore: plain JS game module
import { under } from '../../sever/bay.js'
// @ts-ignore: plain JS game module
import { horn } from '../../sever/parking.js'
// @ts-ignore: plain JS game module
import { car } from '../../sever/car.js'
// @ts-ignore: plain JS game module
import { MEASURES, chassis } from '../../sever/chassis.js'
// @ts-ignore: plain JS game module
import { BUILDS, ITEMS } from '../../sever/data.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

const Q = Math.PI / 2, near = (a: number, b: number, d = 0.02) => Math.abs(a - b) < d
const rich = (s: any) => { s.count['open:chest'] = 1; s.chest = Object.keys(ITEMS).map((k) => ({ k, n: 99 })); return s }
const home = (more: object = {}) => { const s = rich(Object.assign(inv.fresh(), more)) as any; return { s, world: createWorld(new Group(), s, true) } }
const find = (world: any, t: string) => world.objects.find((o: any) => o.t === t)
const thing = (o: object = {}) => ({ x: 0, z: 0, rot: 0, v: 0, pace: 0.9, l: 0, m: MEASURES.sedan, ...o }) as any

describe('a car on paper', () => {
  it('knows its sides however it is turned', () => {
    for (const rot of [0, 0.7, -2.1, 3]) {
      const c = thing({ x: 3, z: -5, rot }), p = rules.spot(c, 1.2, -2.6), [u, v] = rules.seen(c, p)
      expect([near(u, 1.2), near(v, -2.6)]).toEqual([true, true])
      expect(rules.hull(c, p)).toBeCloseTo(Math.hypot(0.3, 0.45), 5)
      expect(rules.hull(c, rules.spot(c, 0.4, 1))).toBe(0)
    }
  })
  it('rolls along its own axis, turns after the stick and never sideways', () => {
    const push = (dir: object, seconds: number, c = thing()) => { let far = 0; for (let t = 0; t < seconds; t += 1 / 30) { const n = rules.steer(c, dir, 1 / 30); const dx = n.x - c.x, dz = n.z - c.z; far += Math.hypot(dx, dz); Object.assign(c, { x: n.x, z: n.z, rot: n.rot }) } return { c, far } }
    const on = push({ x: 0, z: 1 }, 4)
    expect([near(on.c.x, 0), near(on.c.rot, 0)]).toEqual([true, true])
    // So fast and no faster: 0.9 m in a second, after it has begun to roll.
    expect(on.far).toBeGreaterThan(2.8)
    expect(on.far).toBeLessThan(3.6)
    const back = push({ x: 0, z: -1 }, 3)
    expect(back.c.z).toBeLessThan(-1.8)
    // The stick to the side: it does not slide there, it comes round.
    const side = push({ x: 0.8, z: 0.6 }, 5)
    expect(side.c.rot).toBeGreaterThan(0.6)
    expect(side.c.rot).toBeLessThan(1.1)
    expect(push({ x: 1, z: 0 }, 1).far).toBeLessThan(0.45)
    // At a corner it turns a little by itself.
    const c = thing({ v: 0.9 })
    expect(rules.steer(c, { x: 0, z: 1 }, 0.1, 1).rot).toBeGreaterThan(0)
    expect(rules.steer(thing({ v: 0.9 }), { x: 0, z: 1 }, 0.1, -1).rot).toBeLessThan(0)
  })
  it('asks along its whole outline whether there is room', () => {
    const c = thing(), wall = (x: number, z: number) => z > 2.4 && Math.abs(x) < 0.3
    expect([rules.touches(c, 0, 0, 0, wall), rules.touches(c, 0, 0.4, 0, wall) > 0, rules.touches(c, 2, 0.4, 0, wall)]).toEqual([0, true, 0])
  })
  it('is drawn whole, with everything the rules take in their hands, new as well as rusty', () => {
    for (const m of [car(), car({ rust: 0 }), car({ rust: 0.5, kit: { ram: 1, plates: 1, spikes: 1, rack: 1, lamps: 1, pipes: 1 } }), ...['sedan', 'hatch', 'van', 'pickup'].map((kind) => chassis('car', { kind, hex: 0x7f9aa6 })), chassis('car', { burnt: true }), chassis('tractor')]) {
      const u = m.userData, bad: number[] = []
      m.traverse((o: any) => { if (o.isMesh) for (const v of o.geometry.attributes.position.array.slice(0, 900)) if (!Number.isFinite(v)) bad.push(v) })
      expect([bad.length, !!u.body, u.roof.length > 0, u.seat.length, u.lamps.length > 1, u.nose > 1]).toEqual([0, true, true, 3, true, true])
    }
    let tris = 0, meshes = 0
    car().traverse((o: any) => { if (o.isMesh) { meshes++; tris += o.geometry.index.count / 3 } })
    expect(meshes).toBeLessThan(18)
    expect(tris).toBeLessThan(32000)
  })
  it('has sounds of its own and takes none away from anybody', () => {
    const read = (f: string) => readFileSync(resolve(process.cwd(), 'sever/' + f)).toString(), names = (text: string) => [...text.matchAll(/^ {2}(\w+)\(t(?:,|\))/gm)].map((m) => m[1]), own = names(read('cars.js'))
    expect(own.length).toBeGreaterThan(5)
    for (const f of ['sound.js', 'workshop.js', 'saw.js', 'moto.js', 'crowd.js', 'cage.js', 'knocker.js', 'mine.js']) expect(names(read(f)).filter((k) => own.includes(k)), f).toEqual([])
  })
  it('is locked or not for good, and whoever burnt out has no seat', () => {
    const zone = 5, list = Array.from({ length: 60 }, (_, i) => ({ id: '0:' + i * 7 + ':3', o: {}, kind: 'sedan' })), locked = list.filter((c) => rules.nature(c, zone).locked)
    expect(list.every((c) => rules.nature(c, zone).pocket[1] > 0)).toBe(true)
    expect(locked.length).toBeGreaterThan(8)
    expect(locked.length).toBeLessThan(30)
    expect(list.map((c) => rules.nature(c, zone).locked)).toEqual(list.map((c) => rules.nature(c, zone).locked))
    expect([rules.nature({ id: 'grom', o: {}, kind: 'grom' }, 0).locked, rules.nature({ id: 'x', o: { open: true }, kind: 'sedan' }, 5).locked]).toEqual([false, false])
  })
})

describe('the room of the car', () => {
  it('is built once, for its full price, and leaves the way in free', () => {
    const { s, world } = home(), { cost } = BUILDS.carbay
    expect(cost).toEqual({ plank: 20, ingot: 10, stone: 16, nails: 16, bolts: 8 })
    expect(yard.lacks(s, 'carbay')).toBe('')
    expect(yard.hindrance(world, s, { t: 'carbay', x: 7, z: -8 })).toBe('Автобокс ставят под открытым небом')
    expect(yard.hindrance(world, s, { t: 'carbay', x: 18, z: 4, rot: 0 })).toBe('Слишком близко к границе')
    const at = yard.nearby(world, s, { t: 'carbay', rot: 0 }, -10, -5), b = yard.build(world, s, { t: 'carbay', ...at })
    expect([at.rot, !!b, inv.count(s, 'plank'), yard.build(world, s, { t: 'carbay', x: 0, z: 14, rot: 0 })]).toEqual([0, true, 79, null])
    const o = find(world, 'carbay'), way = hall.driveOf(b)
    expect(yard.hindrance(world, s, { t: 'smallbox', x: Math.round(way.x), z: Math.round(way.z), rot: 0 })).toBe('Здесь въезд в автобокс')
    // One walks in through the gate and nowhere else.
    expect([world.blocked(b.x, b.z + 3.2, 0.3), world.blocked(b.x, b.z, 0.3), world.blocked(b.x, b.z - 3.13, 0.2), world.blocked(b.x - 2.6, b.z, 0.2), world.blocked(b.x + 2.6, b.z, 0.2)]).toEqual([false, false, true, true, true])
    expect(o.parts.length).toBe(hall.SOLID.length)
  })
  it('catches the car before its gate when it stands about straight, from either end', () => {
    for (const rot of [0, Q, 2 * Q, -Q]) {
      const at = { x: 4, z: -3, rot }, put = (u: number, v: number, turn: number) => { const n = Math.sin(rot), k = Math.cos(rot); return { x: at.x + u * k + v * n, z: at.z + v * k - u * n, rot: rot + turn } }
      expect([hall.catches(at, put(0.2, 7, 0.2)), hall.catches(at, put(0.2, 7, Math.PI + 0.3)), hall.catches(at, put(0.2, 8.4, 0)), hall.catches(at, put(2.6, 7, 0)), hall.catches(at, put(0.2, 7, 1.2)), hall.catches(at, put(0, -7, 0))]).toEqual([1, -1, 0, 0, 0, 0])
      for (const way of [1, -1]) {
        const from = put(0.4, 7, way > 0 ? 0.25 : Math.PI - 0.25), to = hall.berth({ built: [] }, at, way)
        const a = hall.glide(from, to, way, 0), z = hall.glide(from, to, way, 1)
        expect([near(a.x, from.x), near(a.z, from.z), near(z.x, to.x), near(z.z, to.z), near(Math.sin(z.rot - to.rot), 0)]).toEqual([true, true, true, true, true])
        // It never leaves the way between the posts.
        for (let t = 0; t <= 1; t += 0.05) { const q = hall.glide(from, to, way, t), n = Math.sin(rot), k = Math.cos(rot), u = (q.x - at.x) * k - (q.z - at.z) * n; expect(Math.abs(u)).toBeLessThan(1.4) }
      }
    }
  })
  it('takes the car along when it is put elsewhere, and leaves it where it is when it is taken down', () => {
    const { s, world } = home(), at = yard.nearby(world, s, { t: 'carbay', rot: 0 }, -10, -5), b = yard.build(world, s, { t: 'carbay', ...at })
    b.car = 1
    yard.rollIn(world, s)
    const o = find(world, 'truck')
    expect([near(o.x, b.x + hall.BERTH.x), near(o.z, b.z + hall.BERTH.z), o.rot]).toEqual([true, true, 0])
    const room = find(world, 'carbay'), to = yard.nearby(world, s, { t: 'carbay', rot: 0 }, 4, 12)
    expect(yard.move(world, s, room, { x: to.x, z: to.z, rot: to.rot })).toBe(true)
    expect([near(o.x, hall.berth(s).x), near(o.z, hall.berth(s).z)]).toEqual([true, true])
    // After a new start as well.
    const next = createWorld(new Group(), inv.restore(JSON.stringify(s), null) as any), again = find(next, 'truck')
    expect([near(again.x, o.x), near(again.z, o.z)]).toEqual([true, true])
    const was = [o.x, o.z]
    expect(yard.scrap(world, s, room)).toBe('')
    expect([hall.homed(s), o.x, o.z, near(s.spots.truck[0], was[0])]).toEqual([0, ...was, true])
  })
  it('has the mechanic lie under the end of the car that looks outside', () => {
    const o = { x: 0, z: 0, rot: 0 }
    expect(under(o).map((q: any) => Math.sign(q.z))).toEqual([1, 1])
    expect(under(o, true).map((q: any) => Math.sign(q.z))).toEqual([-1, -1])
    const [q] = under({ x: 2, z: 1, rot: 0.6 })
    expect(Math.hypot(q.x - 2, q.z - 1)).toBeCloseTo(Math.hypot(0.2, 3.7), 5)
  })
})

describe('a yard with a car in it', () => {
  it('stands as before for everybody else, and the car where he left it', () => {
    const a = home(), b = home({ spots: { truck: [-3, 11, 1.1] } }), list = ({ world }: any) => world.objects.filter((o: any) => o.node && Math.hypot(o.x + 3, o.z - 11) > 4).map((o: any) => [o.t, o.x.toFixed(2), o.z.toFixed(2)].join()).sort()
    const o = find(b.world, 'truck')
    expect([o.x, o.z, o.rot]).toEqual([-3, 11, 1.1])
    // No tree has moved because of it.
    const old = new Set(list(a)), now = list(b)
    expect(now.filter((k: string) => !old.has(k)).filter((k: string) => { const [, x, z] = k.split(',').map(Number); return Math.hypot(x + 11.2, z - 5) > 4 })).toEqual([])
  })
  it('stops whoever walks against it, along its real sides', () => {
    const { world } = home({ spots: { truck: [-3, 11, Math.PI / 4] } }), o = find(world, 'truck'), at = (u: number, v: number) => rules.spot({ x: o.x, z: o.z, rot: o.rot }, u, v)
    const hit = (u: number, v: number) => { const q = at(u, v); return world.blocked(q.x, q.z, 0.25, null) }
    expect([hit(0, 0), hit(0.9, 2.3), hit(1.1, 0), hit(1.4, 0), hit(1.6, 2.2), hit(0, 2.9)]).toEqual([true, true, true, false, false, false])
  })
})

// ---------- the real game ----------
let g: any, s: any
const DT = 1 / 30, run = (seconds: number, each?: () => unknown) => { for (let t = 0; t < seconds - 1e-9; t += DT) { g.update(DT); if (g.paused) return t; g.animate(DT); if (each?.()) return t + DT } return null }
const c = () => g.cars.list[0], beside = (u: number, v: number, q = c()) => { const p = rules.spot(q, u, v); Object.assign(s, p, { l: q.l || 0 }); g.face(Math.atan2(q.x - s.x, q.z - s.z)) }
const empty = () => g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()), tip = () => document.getElementById('tip')!.textContent
const hands = (on: boolean) => { g.press(on); if (on) g.use() }
// The stick, so that he goes in this direction of the world.
const pull = (x: number, z: number) => { const C = Math.cos(0.62), I = Math.sin(0.62); g.stick(x * C - z * I, x * I + z * C) }
beforeAll(async () => {
  document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
  // @ts-ignore: plain JS game module
  const game = await import('../../sever/game.js')
  await game.ready
  g = (window as any).sever
  s = g.s
  s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
}, 60000)
beforeEach(() => {
  if (g.panel.mode) g.panel.close(true)
  Object.assign(s, { hp: 100, food: 100, water: 100, zone: 0, step: 99, wave: 0, spots: {}, built: [], x: -6, z: 9, l: 0 })
  Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'call:lodge': 1, 'call:adit': 1, call: 1, 'open:truck': 0, 'glove:grom': 0 })
  s.gear = { weapon: null, gun: null, knife: null, back: null, quick: null, head: null, body: null, legs: null, feet: null }
  g.press(false); g.stick(0, 0)
  g.load()
  empty()
  run(0.2)
})

describe('«Гром» in the yard', () => {
  it('means the boot behind it, the seat at his door, and pushing everywhere else', () => {
    // His very first task is the boot of his own car: then it is enough to stand at the rear wheel.
    delete s.count['open:truck']
    beside(1.4, -1.8); run(0.2)
    expect([g.nearest()?.what, tip()]).toEqual(['boot', 'Открыть багажник'])
    s.count['open:truck'] = 1
    for (const [u, v, what] of [[0, -2.9, 'boot'], [1.4, 0.1, 'seat'], [0, 2.9, 'push'], [-1.4, 0.4, 'push'], [1.4, -1.8, 'push'], [1.4, 1.9, 'push']] as const) { beside(u, v); run(0.2); expect([u, v, g.nearest()?.what]).toEqual([u, v, what]) }
    beside(0, 4.2); run(0.1)
    expect(g.nearest()?.t).not.toBe('car')
    beside(1.4, 0.1); run(0.2)
    expect(tip()).toBe('Сесть в «Гром»')
  })
  it('behind it a short tap opens the boot, and whoever keeps his thumb on the button pushes', () => {
    s.count['open:truck'] = 1
    beside(0, -2.9); run(0.2)
    // Two things in one place: what a tap does, and in small letters what holding does.
    expect([g.nearest()?.what, tip(), document.querySelector<HTMLElement>('#tip')!.dataset.sub]).toEqual(['boot', 'Багажник', 'держать: толкать'])
    hands(true); run(0.1)
    expect([g.cars.grip, g.panel.mode]).toEqual([null, null])
    g.press(false); run(1.2)
    expect(g.panel.mode).toBe('store')
    g.panel.close(); run(0.4)
    // Held: he has the car in his hands and the stick moves it, away from him. No window comes.
    const from = { x: c().x, z: c().z }, l = Math.hypot(from.x - s.x, from.z - s.z), way = { x: (from.x - s.x) / l, z: (from.z - s.z) / l }
    hands(true); run(0.35)
    expect(g.cars.grip?.c).toBe(c())
    pull(way.x, way.z); run(1.5)
    const far = (c().x - from.x) * way.x + (c().z - from.z) * way.z
    g.press(false); g.stick(0, 0); run(1)
    expect([far > 0.3, g.cars.grip, g.panel.mode]).toEqual([true, null, null])
    // Whoever pulls the stick while his thumb is on the button does not want its boot: it moves at once.
    beside(0, -2.9); run(0.2)
    const next = { x: c().x, z: c().z }
    hands(true); run(0.03); pull(way.x, way.z); run(0.12)
    expect(g.cars.grip?.c).toBe(c())
    run(0.9)
    expect((c().x - next.x) * way.x + (c().z - next.z) * way.z).toBeGreaterThan(0.1)
    g.press(false); g.stick(0, 0); run(1)
    expect([g.cars.grip, g.panel.mode]).toEqual([null, null])
  })
  it('opens its boot: the lid goes up, the window comes, and it counts for the first task', () => {
    beside(0, -2.9); run(0.2)
    const lid = c().model.userData.lids[0].j
    expect(lid.rotation.x).toBe(0)
    hands(true); g.press(false)
    run(0.5)
    expect(lid.rotation.x).toBeGreaterThan(0.3)
    run(1)
    expect([g.panel.mode, !!s.count['open:truck']]).toEqual(['store', false])
    g.panel.close()
    expect(s.count['open:truck']).toBeGreaterThan(0)
    // It stays open as long as he is near, and falls shut behind him.
    run(1)
    expect(lid.rotation.x).toBeGreaterThan(0.9)
    beside(0, -9); run(1.5)
    expect(lid.rotation.x).toBe(0)
  })
  it('lets him in: he sits, has four buttons, and nobody finds him who has not seen him', () => {
    beside(1.4, 0.1); run(0.2)
    const far = g.spawn('walker', s.x + 14, s.z - 3), door = c().model.userData.door
    far.alert = true
    hands(true); g.press(false)
    expect(run(2, () => g.cars.hides)).toBeLessThan(1.2)
    const p = rules.seen(c(), s)
    expect([near(p[0], 0.36, 0.05), near(p[1], -0.1, 0.05), document.body.classList.contains('seated'), document.querySelectorAll('#carbar:not([hidden]) button').length]).toEqual([true, true, true, 4])
    expect([far.alert, tip() || 'Вас не видно', !!g.nearest()]).toEqual([false, 'Вас не видно', false])
    // Its roof is only a shadow now.
    expect(c().model.userData.roof.find((m: any) => m.name === 'paint').material.opacity).toBeLessThan(0.3)
    // Somebody walks past his window and sees nothing.
    empty()
    const by = g.spawn('walker', s.x + 2.4, s.z)
    run(4)
    expect([by.alert, s.hp]).toEqual([false, 100])
    // The stick takes him out, beside the door he has come through.
    g.stick(0, 1); run(1.2); g.stick(0, 0)
    expect([!!g.cars.sat, document.body.classList.contains('seated')]).toEqual([false, false])
    expect(rules.hull(c(), s)).toBeGreaterThan(0.2)
    run(1.5)
    expect(door.j.rotation.y).toBeCloseTo(door.rest, 2)
    expect(c().model.userData.roof.find((m: any) => m.name === 'paint').material.opacity).toBe(1)
  })
  it('does not save him from those who saw him: they beat against it and pull him out', () => {
    beside(1.4, 0.1); run(0.2)
    for (const [x, z] of [[2, 1.4], [2.4, -1.2], [-1, 3]]) Object.assign(g.spawn('walker', s.x + x, s.z + z), { alert: true })
    hands(true); g.press(false)
    let most = 0
    const t = run(16, () => { most = Math.max(most, g.cars.sat?.hits || 0); return s.hp < 100 })
    expect(most).toBeGreaterThanOrEqual(rules.BLOWS)
    expect(t).toBeGreaterThan(rules.HOLD)
    expect(t).toBeLessThan(14)
    expect([s.hp, !!g.cars.sat]).toEqual([90, false])
    // They have let go of him for a moment.
    run(0.6)
    expect(s.hp).toBe(90)
  })
  it('draws everybody in the yard with its horn, and they stay at the car when he is gone', () => {
    beside(1.4, 0.1); run(0.2)
    hands(true); g.press(false); run(1.4)
    const a = g.spawn('walker', c().x + 9, c().z + 5), b = g.spawn('walker', c().x + 14, c().z - 9), d = g.spawn('walker', c().x + 24, c().z)
    document.querySelector('#floats')!.innerHTML = ''
    g.cars.key('Space'); run(0.1)
    expect([!!a.lure, !!b.lure, !!d.lure, a.alert, b.alert]).toEqual([true, true, true, false, false])
    // He sees who has heard it.
    expect([...document.querySelectorAll('#floats .spot')].filter((e) => e.textContent === '!').length).toBeGreaterThan(1)
    // In other places it reaches twenty metres.
    expect([rules.LOUD, horn([{ x: 0, z: 19 }, { x: 0, z: 21 }], { x: 0, z: 0 }, rules.LOUD, 0).length]).toEqual([20, 1])
    g.foes.splice(g.foes.indexOf(d), 1)[0].g.removeFromParent()
    g.cars.out(); run(0.8)
    Object.assign(s, { x: -18, z: 18 }); g.setSneak(true)
    run(12)
    expect([+rules.hull(c(), a).toFixed(1), a.alert]).toEqual([expect.closeTo(0.7, 0), false])
    // After a while they have enough of it.
    run(26)
    expect([a, b].map((f: any) => !!f.lure && !f.alert)).toEqual([false, false])
    g.setSneak(false)
  })
  it('has something small in its glove box, once', () => {
    s.bag.fill(null)
    beside(1.4, 0.1); run(0.2); hands(true); g.press(false); run(1.4)
    const [k, n] = c().is.pocket
    g.cars.key('KeyG'); g.cars.key('KeyG')
    expect([inv.sumOf(s.bag, k), s.count['glove:grom']]).toEqual([n, 1])
    g.cars.out(); run(1)
  })
  it('rolls when he leans against it, stops at a wall, and stands there after a new start', () => {
    beside(0.2, 3); run(0.2)
    const from = { x: c().x, z: c().z }, n = { x: -Math.sin(c().rot), z: -Math.cos(c().rot) }
    hands(true); pull(n.x, n.z)
    run(3)
    const far = Math.hypot(c().x - from.x, c().z - from.z)
    expect([!!g.cars.grip, tip()]).toEqual([true, 'Толкаю'])
    expect(far).toBeGreaterThan(1.2)
    expect(far).toBeLessThan(2.6)
    expect(rules.hull(c(), s)).toBeGreaterThan(0.3)
    const wheel = c().model.userData.rims[0]
    expect(Math.abs(wheel.rotation.x - wheel.userData.from)).toBeGreaterThan(2)
    // A wall in its way.
    const w = rules.spot(c(), 0, -4.2)
    g.world.objects.push({ t: 'crate', g: new Group(), x: w.x, z: w.z, l: 0, rot: 0, r: 0.6, size: 1 })
    run(6)
    expect(rules.hull(c(), w)).toBeGreaterThan(0.5)
    expect(tip()).toBe('Дальше не едет')
    hands(false); g.stick(0, 0); run(0.2)
    expect([!!g.cars.grip, near(s.spots.truck[0], c().x), near(s.spots.truck[1], c().z)]).toEqual([false, true, true])
    const at = [c().x, c().z]
    g.load(); empty()
    expect([near(c().x, at[0]), near(c().z, at[1])]).toEqual([true, true])
  })
  it('says what stops it, where he pulls it to, and goes on as soon as he pulls it away from there', () => {
    for (const [thing, name] of [[{ t: 'oak' }, 'дерево'], [{ t: 'crate', name: 'Ящик с хламом' }, 'ящик с хламом'], [{ t: 'crate' }, '']] as const) {
      beside(0.2, 3); run(0.2)
      hands(true); pull(-Math.sin(c().rot), -Math.cos(c().rot)); run(0.8)
      const w = rules.spot(c(), 0, -3.4), o = { ...thing, g: new Group(), x: w.x, z: w.z, l: 0, rot: 0, r: 0.5, size: 1 }
      g.world.objects.push(o)
      expect(run(8, () => tip().startsWith('Дальше не едет')), name).toBeTruthy()
      run(0.3)
      expect([tip(), g.cars.grip.by.o === o]).toEqual(['Дальше не едет' + (name && ': ' + name), true])
      // Away from it: it rolls, and the line says so.
      const at = { x: c().x, z: c().z }
      pull(Math.sin(c().rot), Math.cos(c().rot)); run(2)
      expect([tip(), Math.hypot(c().x - at.x, c().z - at.z) > 0.5]).toEqual(['Толкаю', true])
      hands(false); g.stick(0, 0); run(0.2)
      g.world.objects.splice(g.world.objects.indexOf(o), 1)
    }
  })
  it('never sets him into a wall behind him when he takes hold of it', () => {
    for (const gapTo of [0.5, 0.56, 0.62]) {
      const q = c(), p = rules.spot(q, -q.m.hw - gapTo / 2, 0.6), w = rules.spot(q, -q.m.hw - gapTo - 0.4, 0.6), wall = { t: 'crate', g: new Group(), x: w.x, z: w.z, l: 0, rot: 0, r: 0.4, size: 1 }
      g.world.objects.push(wall)
      Object.assign(s, p); g.face(Math.atan2(q.x - s.x, q.z - s.z))
      expect(g.world.blocked(s.x, s.z, 0.2, 'hero'), 'he fits in there').toBe(false)
      g.cars.grab(q); run(0.4); g.cars.release(); run(0.1)
      expect(g.world.blocked(s.x, s.z, 0.12, 'hero'), 'and stands free afterwards, ' + gapTo).toBe(false)
      g.world.objects.splice(g.world.objects.indexOf(wall), 1)
    }
  })
  it('keeps the place it has been pushed to, also when the page goes away in the middle of it', () => {
    beside(0.2, 3); run(0.2)
    hands(true); pull(-Math.sin(c().rot), -Math.cos(c().rot)); run(2.5)
    const saved = [...s.spots.truck]
    expect(Math.hypot(saved[0] - c().x, saved[1] - c().z)).toBeLessThan(0.8)
    // Another place, or a faint: the place counts to the last step.
    const at = [c().x, c().z]
    g.cars.leave()
    expect([near(s.spots.truck[0], at[0]), near(s.spots.truck[1], at[1])]).toEqual([true, true])
    g.press(false); g.stick(0, 0); g.load(); empty()
  })
  it('takes acid for him, and says so when somebody knows where he is', () => {
    beside(1.4, 0.1); run(0.2); hands(true); g.press(false); run(1.4)
    expect(tip()).toBe('Вас не видно')
    const f = Object.assign(g.spawn('spitter', s.x + 6, s.z + 2), { alert: true })
    let line = ''
    run(14, () => { if (f.alert) line = tip()!; return false })
    expect([line, s.hp, !!g.cars.sat]).toEqual(['Вас заметили', 100, true])
    g.cars.out(); run(1)
  })
  it('pushes a zombie out of its way', () => {
    beside(0.2, 3); run(0.2)
    const p = rules.spot(c(), 0.3, -3), f = Object.assign(g.spawn('walker', p.x, p.z), { think: 99 })
    hands(true); pull(-Math.sin(c().rot), -Math.cos(c().rot)); run(2.4)
    expect(rules.hull(c(), f)).toBeGreaterThan(0.1)
    hands(false)
  })
  it('does not begin to roll when he only walks past with his thumb on the button', () => {
    beside(-1.9, 3); run(0.1)
    g.press(true); const x = c().x
    pull(-Math.sin(c().rot), -Math.cos(c().rot)); run(2)
    expect([!!g.cars.grip, c().x]).toEqual([false, x])
    g.press(false); g.stick(0, 0)
  })
  it('comes home: before the gate it rolls in by itself, the lamps go on, and it stays there', () => {
    s.built.push({ t: 'carbay', x: -10, z: -5, rot: 0 })
    s.spots.truck = [-9.6, 3.4, 0.2]
    g.load(); empty(); run(0.2)
    const room = find(g.world, 'carbay')
    expect(room.g.userData.lights).toBeTypeOf('function')
    beside(0.2, 3); run(0.2)
    hands(true); pull(0, -1)
    expect(run(9, () => !!g.cars.dock)).not.toBeNull()
    g.press(false); g.stick(0, 0)
    run(7)
    expect([s.built[0].car, g.cars.busy, near(c().x, -9.88), near(c().z, -4.64), c().rot, room.g.children.at(-1).visible]).toEqual([1, false, true, true, 0, true])
    expect(document.getElementById('speech')!.textContent!.replace(/\u00a0/g, ' ')).toBe('Вот теперь ты дома.')
    // Nobody pushes it out again: in here it is worked on, see severGrom.test.ts. One can still sit in it and open the boot.
    beside(0, 2.95); run(0.2)
    expect([g.nearest()?.what, g.nearest()?.label]).toEqual(['fix', 'Чего не хватает «Грому»'])
    beside(1.4, 0.1); run(0.2)
    expect(g.nearest()?.what).toBe('seat')
    g.panel.open('craft', { tab: 'carbay', recipe: 'grom' })
    expect([document.querySelector('.plan h2')!.textContent, document.querySelectorAll('.plan .tiles button').length, document.querySelectorAll('.recipes .card').length]).toEqual(['«Гром»', 6, 7])
  })
})

describe('the cars of the big places', () => {
  it('are part of the big drawing until he stands beside one, then it has a body of its own', async () => {
    for (const [zone, least] of [[4, 2], [5, 20], [6, 12]]) {
      s.zone = zone
      g.load(true); empty()
      const { list } = g.cars, place = g.world.place
      expect([zone, list.length >= least, list.every((q: any) => q.trace.length && q.solid && !q.model)]).toEqual([zone, true, true])
      const q = list.find((v: any) => v.kind === 'sedan' && !v.is.burnt && !v.find?.R) || list[0], [key, a, b] = q.trace[0], faces = () => { let n = 0; for (const m of place.root.children) if (m.isMesh && m.userData.square) { const i = m.geometry.index.array; for (let k = 0; k < i.length; k += 3) if (i[k] !== i[k + 1]) n++ } return n }, was = faces()
      expect(b).toBeGreaterThan(a)
      expect(key).toMatch(/\|/)
      g.cars.wakeUp(q)
      expect([!!q.model, q.trace.length, was - faces() > 100]).toEqual([true, 0, true])
      // Its collision box goes with it.
      const old = { x: q.x, z: q.z }
      g.cars.place(q, q.x + 0.3, q.z, q.rot)
      expect([q.solid.x, q.find ? q.find.x : q.x]).toEqual([q.x, q.x])
      expect(g.world.blocked(old.x, old.z, 0.2, null, q.l)).toBe(true)
      expect(g.world.blocked(old.x, old.z, 0.02, q.solid, q.l)).toBe(false)
    }
    s.zone = 0
    g.load()
  }, 60000)
  it('open their boot, keep what lies in it, and stay where he pushed them until he leaves', () => {
    s.zone = 5
    g.load(true); empty()
    const q = g.cars.list.find((v: any) => v.kind === 'sedan' && !v.is.burnt && v.find && !v.find.R), { m } = q
    beside(0, -m.hd - 0.45, q); run(0.3)
    // Two things in one place: what a tap does, and in small letters what holding does.
    expect([g.nearest()?.what, tip(), document.querySelector<HTMLElement>('#tip')!.dataset.sub]).toEqual(['boot', 'Багажник', 'держать: толкать'])
    hands(true); g.press(false); run(1.2)
    expect(q.find.seen).toBe(true)
    if (g.panel.mode) g.panel.close()
    run(0.8)
    expect(q.lid).toBe(1)
    const from = q.x
    s.open['car:' + q.id] = [q.x + 1, q.z, q.rot]
    g.load(); empty()
    const same = g.cars.list.find((v: any) => v.id === q.id || Math.abs(v.x - from - 1) < 0.01)
    expect([!!same?.model, near(same.x, from + 1), same.find.seen]).toEqual([true, true, true])
    s.zone = 0
    s.open = {}
    g.load()
  }, 60000)
})
