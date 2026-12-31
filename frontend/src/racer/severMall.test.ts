import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { SPOTS8 } from '../../sever/city.js'
// @ts-ignore: plain JS game module
import { DID8, SAYS8, errand } from '../../sever/mall.js'
// @ts-ignore: plain JS game module
import { TRADERS, offers } from '../../sever/market.js'
// @ts-ignore: plain JS game module
import { PORTER } from '../../sever/storekeeper.js'
// @ts-ignore: plain JS game module
import { ROADS, foesOf } from '../../sever/roads.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// The trading city in the real game without a picture, as in severObject.test.ts: a robot moves the clock and uses the hand button.
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
  HTMLCanvasElement.prototype.toDataURL = () => 'data:,'
  Element.prototype.setPointerCapture = () => {}
  Object.assign(globalThis, { Path2D: class {} })
  Object.assign(window, { innerWidth: 734, innerHeight: 373 })
  window.requestAnimationFrame = (f) => { Object.assign(globalThis, { frame: f }); return 0 }
})
vi.mock('three', async (load) => {
  const real = await load<Record<string, any>>()
  class WebGLRenderer {
    domElement = document.createElement('canvas'); shadowMap = {}; info = { render: {}, memory: {}, programs: [] }
    getPixelRatio() { return 1 }
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} render() {} compile() {} initTexture() {}
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})
// The pictures of the big places cannot be loaded here, so a trip would never end.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))

let g: any, s: any
const DT = 1 / 30, D = Math.hypot, plain = (t: string) => t.replace(/\u00a0/g, ' ').replace(/\u2011/g, '-')
const until = async (ok: () => unknown, most = 5000) => { const end = Date.now() + most; while (!ok() && Date.now() < end) await new Promise((r) => setTimeout(r, 20)); expect(ok()).toBeTruthy() }
const step = () => { g.update(DT); g.animate(DT) }
const run = (seconds: number, each?: () => unknown) => { for (let t = 0; t < seconds - 1e-9; t += DT) { step(); if (each?.()) return t + DT } return null }
// Time goes on while something that was ordered for later still has to come.
const wait = async (ok: () => unknown, most = 6000) => { const end = Date.now() + most; while (!ok() && Date.now() < end) { run(0.1); await new Promise((r) => setTimeout(r, 15)) } expect(ok()).toBeTruthy() }
const alone = () => g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
const tip = () => { g.update(0.3); return plain(document.getElementById('tip')!.textContent!) }
const word = () => [...document.querySelectorAll('#floats span')].at(-1)?.textContent
const plates = () => [...document.querySelectorAll('.plate')].filter((e) => !(e as HTMLElement).hidden).map((e) => plain(e.textContent!))
const stand = (at: any, dx = 0, dz = 0) => { Object.assign(s, { x: at.x + dx, z: at.z + dz, l: at.l || 0 }); step() }
const door = (lock: string, name: string) => g.world.place.doors.find((d: any) => (d.lock === lock || d.was === lock) && [d.a?.name, d.b?.name].includes(name))
const has = (k: string) => inv.count(s, k)
const whole = (road: any) => road.groups.flatMap(foesOf)
// A trip there with an empty memory of it, unless it says otherwise.
function arrive(o: any = {}, keep = false) {
  if (g.panel.mode) g.panel.close(true)
  Object.assign(s, { zone: 8, l: 0, hp: 100, food: 100, water: 100, step: 99, wave: 0, raid: null, buff: null, follow: null, dead: [], open: {}, trips: s.trips + 1, built: [], bag: Array(35).fill(null), gear: { weapon: inv.make('machete'), gun: null, knife: null, back: { k: 'bigpack', n: 1 }, quick: null, head: null, body: null, legs: null, feet: null } })
  if (!keep) { delete s.places[8]; for (const k of Object.values(DID8) as string[]) delete s.count[k]; for (const k of Object.keys(SAYS8)) delete s.count['said8:' + k]; delete s.count['once:book8']; s.count[(DID8 as any).call] = 1 }
  Object.assign(s.count, { 'equip:weapon': 1, 'zone:8': 1, 'once:smoke': 1, 'open:chest': 1, 'met:storekeeper': 1 }, o.count)
  g.load(true)
  Object.assign(s, { x: g.world.start[0], z: g.world.start[1], hp: 100 })
  if (!o.crowd) alone()
}
const work = (seconds = 6) => { g.use(); return run(seconds, () => !g.job) }

beforeAll(async () => {
  document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
  // @ts-ignore: plain JS game module
  const game = await import('../../sever/game.js')
  await game.ready
  g = (window as any).sever
  s = g.s
  s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
}, 60000)

describe('Sever trading city: what works in it', () => {
  it('stands dark before the screens until petrol is in the generator, then lamps, signs and the crowd', async () => {
    arrive({ crowd: true })
    const { grid, W } = g.world.place, crowd = g.foes.filter((f: any) => f.gaze && !f.l)
    expect([grid.on, errand(s).id, crowd.length > 11]).toEqual([false, 'power', true])
    // They have eyes for nothing but the screens: he can stand five metres behind them.
    for (const f of [...g.foes]) if (!f.gaze) { g.foes.splice(g.foes.indexOf(f), 1); f.g.removeFromParent() }
    Object.assign(s, { x: -3, z: -2.4 }); g.setSneak(true); run(2)
    expect(crowd.filter((f: any) => f.alert).length).toBe(0)
    expect(crowd.every((f: any) => Math.cos(f.dir - Math.atan2(f.gaze[0] - f.x, f.gaze[1] - f.z)) > 0.9)).toBe(true)
    g.setSneak(false)
    // The canister stands where the lorries were unloaded, for certain.
    const can = g.world.place.finds.find((f: any) => f.o.sure?.fuel)
    expect([can.R.name, can.l]).toEqual(['Разгрузка', 0])
    stand(SPOTS8.lever, 0.3)
    expect(tip()).toBe('Генератор: нужна канистра бензина')
    inv.give(s, 'fuel', 1)
    expect(tip()).toBe('Запустить генератор')
    expect(work()).toBeGreaterThan(2.8)
    expect([has('fuel'), grid.on, errand(s).id]).toEqual([0, true, 'boss'])
    run(9)
    expect(W.rooms.filter((R: any) => !R.l && R.wire && !R.lit).map((R: any) => R.name)).toEqual([])
    // The tune comes out of the middle of the hall: they turn around, and somebody else breaks in.
    await wait(() => g.foes.some((f: any) => f.kind === 'storekeeper'), 9000)
    expect(crowd.filter((f: any) => g.foes.includes(f) && f.gaze?.[1] > -8).length).toBeGreaterThan(6)
    // It stays on when he comes again, and the one with the trolleys is still there.
    arrive({ crowd: true }, true)
    step()
    expect([g.world.place.grid.on, g.foes.filter((f: any) => f.kind === 'storekeeper').length]).toEqual([true, 1])
    stand(SPOTS8.lever, 0.3)
    expect(g.nearest()?.k).not.toBe('lever')
  }, 40000)

  it('rolls up its shutters with current only, and what was behind them is there', async () => {
    arrive()
    for (const [name, x, z, l] of [['Электроника', 23.6, 7.9, 0], ['Ювелирный', 29.1, 10.5, 0], ['Автосалон', 29.1, 22, 0], ['Охотник', 27.8, 7.9, 1]] as [string, number, number, number][]) {
      delete s.count[(DID8 as any).power]
      const d = door('shutter', name), R = [d.a, d.b].find((q: any) => q?.name === name)
      expect([d.free, R.open]).toEqual([false, false])
      stand({ x: x - 22, z: z - 20, l })
      expect(tip(), name).toBe('Роллету поднимет только ток')
      g.use()
      expect([g.job, word()]).toEqual([null, 'Роллету поднимет только ток'])
      s.count[(DID8 as any).power] = 1
      expect(tip(), name).toBe('Поднять роллету')
      expect(work()).toBeGreaterThan(0.9)
      await wait(() => d.free)
      expect([R.open, s.open[d.id] !== undefined]).toEqual([true, true])
      run(3)
      expect(d.now).toBeGreaterThan(0.95)
      expect(g.world.blocked(d.x, d.z, 0.26, 'hero', l)).toBe(false)
    }
    // What a jeweller and a hunter have lies there, and what the car can be made of.
    const inside = (name: string) => new Set(g.world.place.finds.filter((f: any) => f.R?.name === name).flatMap((f: any) => g.world.place.fill(f).filter(Boolean).map((o: any) => o.k)))
    expect(inside('Ювелирный').has('gold')).toBe(true)
    expect([...inside('Охотник')].some((k) => ['shotgun', 'rifle', 'crossbow', 'pistol'].includes(k as string))).toBe(true)
    expect([...inside('Автосалон')].filter((k) => ['steel', 'plate', 'bolts', 'ingot'].includes(k as string)).length).toBeGreaterThan(1)
  }, 40000)

  it('has a door to the roof that opens for him when he knocks, and falls shut behind him', async () => {
    arrive()
    const d = door('guard8', 'Лестница на крышу')
    stand(SPOTS8.knock)
    expect(tip()).toBe('Постучать')
    work()
    // The first time he is asked who he is, and then he hears the words.
    await wait(() => plates().some((t) => /Живой\?/.test(t)))
    await wait(() => d.free)
    expect(plates().some((t) => /Живой\? Заходи\./.test(t))).toBe(true)
    expect(g.world.blocked(d.x, d.z, 0.2, 'foe', 1)).toBe(true)
    // Through, and it closes.
    for (let i = 0; i < 24; i++) { Object.assign(s, { z: s.z - 0.09 }); step() }
    expect(g.world.place.roomAt(s.x, s.z, 1).name).toBe('Лестница на крышу')
    await wait(() => !d.free)
    run(2)
    expect([d.lock, Math.abs(d.now) < 0.02, g.world.blocked(d.x, d.z, 0.2, 'hero', 1)]).toEqual(['guard8', true, true])
    // Up the stairs: there nobody can hurt him, and the story knows it.
    Object.assign(s, { x: SPOTS8.roof.x, z: SPOTS8.roof.z, l: 2 }); run(1)
    expect(s.count[(DID8 as any).roof]).toBe(1)
    expect(g.foes.filter((f: any) => f.l === 2).length).toBe(0)
    // From inside he pushes the bolt back himself.
    Object.assign(s, { x: d.x, z: d.z - 0.8, l: 1 }); step()
    expect(tip()).toBe('Выйти к магазинам')
    work()
    await wait(() => d.free)
    for (let i = 0; i < 24; i++) { Object.assign(s, { z: s.z + 0.09 }); step() }
    await wait(() => !d.free)
    // The next time he is one of them.
    await wait(() => !plates().length)
    stand(SPOTS8.knock)
    work()
    await wait(() => plates().some((t) => /Свой/.test(t)))
  }, 40000)

  it('has a goods lift from the car park to the roof: no current, no ride', async () => {
    arrive()
    stand(SPOTS8.hoist)
    expect(tip()).toBe('Подъёмник без питания')
    g.use()
    expect([g.job, s.l]).toEqual([null, 0])
    s.count[(DID8 as any).power] = 1
    expect(tip()).toBe('Подняться на рынок')
    work()
    await until(() => s.l === 2)
    expect(D(s.x - SPOTS8.top.x, s.z - SPOTS8.top.z)).toBeLessThan(1.6)
    await until(() => !g.paused)
    expect(tip()).toBe('Спуститься на парковку')
    work()
    await until(() => s.l === 0)
    expect(D(s.x - SPOTS8.hoist.x, s.z - SPOTS8.hoist.z)).toBeLessThan(1.6)
    await until(() => !g.paused)
  }, 30000)

  it('keeps the drawing in the safe of the car dealer, and the key is with the Storekeeper', async () => {
    arrive({ count: { [(DID8 as any).power]: 1 } })
    stand(SPOTS8.safe)
    expect(tip()).toBe('Ключ от сейфа у Кладовщика')
    g.use()
    expect(g.job).toBeNull()
    s.count[(DID8 as any).boss] = 1
    expect(tip()).toBe('Открыть сейф ключом')
    s.bag = Array(35).fill(null).map(() => ({ k: 'stone', n: 20 }))
    work()
    expect([has('plan2'), s.count[(DID8 as any).plan]]).toEqual([0, undefined])
    s.bag.fill(null)
    work()
    expect([has('plan2'), has('gold'), has('gem'), s.count[(DID8 as any).plan], errand(s).id]).toEqual([1, 4, 1, 1, 'roof'])
    step()
    expect(g.nearest()?.k).not.toBe('safe')
  }, 30000)

  it('has a book he can learn from, once', () => {
    arrive()
    const was = inv.points(s)
    stand(SPOTS8.book)
    expect(tip()).toBe('Прочитать учебник')
    expect(work()).toBeGreaterThan(3)
    // The experience for it may bring a level of its own.
    expect(inv.points(s) - was).toBeGreaterThanOrEqual(1)
    expect(s.count['once:book8']).toBe(1)
    step()
    expect(g.nearest()?.k).not.toBe('book')
    arrive({}, true)
    stand(SPOTS8.book)
    expect(g.nearest()?.k).not.toBe('book')
  })

  it('opens a window at every table of the market: one tap on a row and it is done', () => {
    arrive()
    const folk = g.circuit.trade.folk
    expect(folk.filter((p: any) => p.l === 2).length).toBeGreaterThan(7)
    for (const k of Object.keys(TRADERS)) {
      const o = g.circuit.deeds.find((q: any) => q.k === 'trade' && q.deed.key === 'Торговать: ' + TRADERS[k].name)
      Object.assign(s, { x: o.x + (o.hd > 1 ? 1.2 : 0), z: o.z + (o.hd > 1 ? 0 : 1.2), l: 2 }); step()
      expect(tip()).toBe('Торговать: ' + TRADERS[k].name)
      g.use()
      expect([g.panel.mode, g.circuit.trade.open]).toEqual(['trade', k])
      const rows = () => [...document.querySelectorAll('.bazaar li button')] as HTMLButtonElement[], list = offers(s, k)
      expect(rows()).toHaveLength(4)
      // Without anything in his bag all of them are pale, and a tap only says what is missing.
      expect(rows().every((b) => b.classList.contains('off'))).toBe(true)
      rows()[1].click()
      expect(inv.count(s, list[1].give)).toBe(0)
      inv.give(s, list[1].take, list[1].n)
      g.changed()
      g.panel.close(true); g.use()
      expect(rows()[1].classList.contains('off')).toBe(false)
      rows()[1].click()
      expect([inv.count(s, list[1].give), inv.count(s, list[1].take)]).toEqual([list[1].m, 0])
      expect(offers(s, k)[1].left).toBe(list[1].left - 1)
      expect(g.panel.mode).toBe('trade')
      g.panel.close(true)
      s.bag.fill(null)
    }
    // Whoever has sold something says thank you, and no window asks anything.
    run(1)
    expect(plates().length).toBeGreaterThan(0)
  })
})

describe('Sever trading city: the Storekeeper', () => {
  const fight = (o: any = {}) => {
    arrive({ count: { [(DID8 as any).power]: 1, 'said8:boss': 1, 'said8:hall': 1, 'said8:dark': 1 } })
    alone()
    Object.assign(s, { x: o.x ?? 0, z: o.z ?? -11.2, l: 0 })
    const f = g.spawn('storekeeper', o.fx ?? 4.6, o.fz ?? o.z ?? -11.2, { l: 0, id: 'b' + s.trips, alert: true })
    // He has stood there for the first look already.
    Object.assign(f, { dir: Math.atan2(s.x - f.x, s.z - f.z), rest: 9, met8: 9 }); f.face = f.dir
    step()
    return f
  }
  const go = (f: any, what: string) => Object.assign(f, { do: what, n: 0, u: 0, act: 0, rest: 9 })
  it('runs in the line he has shown, and three pillars later his hands are empty', () => {
    const f = fight()
    expect(f.row).toBe(PORTER.row)
    for (const left of [6, 3, 0]) {
      s.hp = 100; f.face = f.dir = f.dir > 0 ? Math.PI / 2 : -Math.PI / 2
      Object.assign(s, { x: f.x + Math.sin(f.dir) * 5, z: -11.2 })
      go(f, 'haul')
      expect(run(1.2, () => f.do === 'run')).toBeTruthy()
      // He has seen the line and stepped aside.
      Object.assign(s, { z: -8.4 })
      const [x, z, dir] = [f.x, f.z, f.dir]
      expect(run(3, () => f.do === 'daze')).toBeTruthy()
      expect(Math.abs((f.x - x) * Math.cos(dir) - (f.z - z) * Math.sin(dir))).toBeLessThan(0.05)
      expect([f.row, s.hp]).toEqual([left, 100])
      f.dir = f.face = f.dir + Math.PI
      if (left) run(3, () => !f.do)
    }
    expect(f.bare).toBeGreaterThan(5)
    // From now on every blow counts for more, from wherever it comes. Before, the trolleys took most of it.
    const hit = (dx: number) => g.kinds.takes(f, 100, 'smg', false, { x: f.x + Math.sin(f.dir) * dx, z: f.z + Math.cos(f.dir) * dx, l: 0 })
    f.do = ''
    expect([hit(3), hit(-3)]).toEqual([100 * PORTER.open, 100 * PORTER.open])
    f.row = 5
    expect(hit(3)).toBeCloseTo(100 * PORTER.front)
    expect(hit(-3)).toBeCloseTo(100 * PORTER.back)
    // And then he goes for new ones.
    f.row = 0; f.bare = 0; f.rest = 0
    expect(run(12, () => f.row === PORTER.row)).toBeTruthy()
  }, 30000)

  it('ploughs through everybody on his way, him as well', () => {
    const f = fight({ x: -4, fx: 5 }), crowd = [1.4, 0.2, -1.2].map((x, i) => g.spawn('citizen', x, -11.2 + (i % 2) * 0.3, { l: 0, id: 'c' + i, gaze: [0, -13] })), aside = g.spawn('citizen', 0.6, -8.6, { l: 0, id: 'c9', gaze: [0, -13] })
    go(f, 'haul')
    run(4, () => f.do === 'daze')
    // Only numbers: a figure is far too much to be printed.
    expect(crowd.filter((c) => g.foes.includes(c) && c.hp > 0).length).toBe(0)
    expect(g.foes.includes(aside)).toBe(true)
    expect(s.hp).toBeLessThan(60)
    expect(s.hp).toBeGreaterThan(0)
  })

  it('sends single trolleys over the floor: whoever steps aside or rolls is safe', () => {
    const f = fight({ x: -4, fx: 5 })
    go(f, 'hurl')
    run(1, () => g.kinds.porter.carts.length)
    expect([f.row, g.kinds.porter.carts.length]).toEqual([PORTER.row - 1, 1])
    Object.assign(s, { z: -9 })
    run(3, () => !g.kinds.porter.carts.length)
    expect(s.hp).toBe(100)
    Object.assign(s, { x: -4, z: -11.2 })
    f.face = f.dir = Math.atan2(s.x - f.x, s.z - f.z)
    go(f, 'hurl')
    run(3, () => s.hp < 100)
    expect(s.hp).toBeLessThan(80)
  })

  it('sweeps them round when somebody stays beside him, never runs through a wall and never leaves his floor', () => {
    const f = fight({ x: 3.4, z: -8.4 })
    f.rest = 0; f.close = 2
    expect(run(1, () => f.do === 'sweep')).toBeTruthy()
    Object.assign(s, { x: f.x - 1.2, z: f.z + 0.8 })
    expect(run(2, () => s.hp < 100)).toBeTruthy()
    // His back to the showroom, the wall right before the first of his trolleys: there is no room for a run.
    alone()
    const q = g.spawn('storekeeper', 6.4, -1.4, { l: 0, id: 'w', alert: true })
    Object.assign(s, { x: 11, z: -1.4, l: 0, hp: 100 }); Object.assign(q, { dir: Math.PI / 2, face: Math.PI / 2, rest: 9 })
    go(q, 'haul')
    run(4)
    expect(q.x).toBeLessThan(8)
    // On the gallery he is out of his reach.
    Object.assign(s, { x: 0, z: -1, l: 1, hp: 100 }); Object.assign(q, { do: '', rest: 0, alert: true })
    run(4)
    expect([q.l || 0, s.hp]).toEqual([0, 100])
  })

  it('leaves the key and a lot of gold, and the story goes on', async () => {
    const f = fight()
    f.hp = 0
    g.hit(f)
    expect(s.count[(DID8 as any).boss]).toBe(1)
    expect(errand(s).id).toBe('plan')
    const body = g.corpses.at(-1)
    expect(body.store.list.some((o: any) => o?.k === 'gold')).toBe(true)
  })
})

describe('Sever trading city: how he gets there', () => {
  it('is closed on the map as long as nobody can drive, and says why; the tests get there anyway', async () => {
    arrive()
    Object.assign(s, { zone: 0, x: 6, z: -7, l: 0 })
    g.load(true)
    g.panel.open('map', { place: 8 })
    const text = (q: string) => plain(document.querySelector(q)?.textContent || '')
    expect([text('.view-map .plan h1'), text('.view-map .plan .trail')]).toEqual(['Торговый город', 'Туда доедет только «Гром»'])
    expect(document.querySelector('[data-op=go]')).toBeNull()
    g.panel.close(true)
    const trips = s.trips
    g.travel(8)
    await until(() => s.zone === 8 && !g.paused, 9000)
    expect([s.trips, s.l || 0, D(s.x - g.world.start[0], s.z - g.world.start[1]) < 0.5]).toEqual([trips + 1, 0, true])
  }, 30000)

  it('lets him go at any time by the way he came, and the lamps are still burning when he has fainted', async () => {
    arrive({ count: { [(DID8 as any).power]: 1, [(DID8 as any).roof]: 1 } })
    // Nothing is shut behind him: the doors of the hall are open or give way (all other ways are in severCity.test.ts).
    for (const d of g.world.place.doors.filter((q: any) => !q.l && [q.a?.name, q.b?.name].includes('Атриум') && Math.abs(q.z - 10) < 0.5)) expect(d.free || !d.lock).toBe(true)
    // Over the green border the map opens, and home is one tap away.
    s.roads = Object.fromEntries(Object.values(ROADS).filter((r: any) => r.groups.length).map((r: any) => [r.id, { v: 2, of: whole(r).length, been: true, open: true, dead: whole(r) }]))
    Object.assign(s, { x: g.world.start[0], z: g.world.edge + 1 })
    // Nothing of his stands out there that he would have to sit on first.
    s.cycle.out = false
    g.panel.open('map', { place: 0 })
    const go = document.querySelector('[data-op=go]') as HTMLButtonElement
    expect(go).toBeTruthy()
    go.click()
    await until(() => s.zone === 0 && !g.paused, 9000)
    // And if he does not get out alive, everything that he has switched on stays on.
    arrive({}, true)
    Object.assign(s, { risen: true, hp: 1 })
    g.spawn('storekeeper', s.x + 1, s.z, { l: 0, id: 'x', alert: true })
    expect(run(12, () => s.zone === 0)).toBeTruthy()
    expect(plain(document.querySelector('.panel, #panel, .window')?.textContent || document.body.textContent!)).toContain('Вы потеряли сознание')
    g.panel.close(true)
    expect([s.count[(DID8 as any).power], s.count[(DID8 as any).roof], errand(s).id]).toEqual([1, 1, 'boss'])
  }, 30000)

  it('brings things for the yard, and the list of buildings shows them only as long as he has one', () => {
    arrive()
    Object.assign(s, { zone: 0, x: 6, z: -7, l: 0, chest: Array(60).fill(null) }); g.load(true); alone()
    const cards = () => { g.panel.open('craft', { tab: 'build', recipe: 'wall' }); const l = [...document.querySelectorAll('.recipes .card')].map((e) => plain(e.textContent!)); g.panel.close(true); return l }
    expect(cards().filter((t) => /гном|фламинго|сова/i.test(t))).toEqual([])
    s.chest[0] = { k: 'gnome', n: 1 }; s.bag[0] = { k: 'owl', n: 1 }
    expect(cards().filter((t) => /гном|фламинго|сова/i.test(t)).length).toBe(2)
  })

  it('hears a voice at home as soon as the car runs, and only then', async () => {
    arrive()
    Object.assign(s, { zone: 0, x: 6, z: -7, l: 0, track: 'main' })
    delete s.count[(DID8 as any).call]
    g.load(true); alone()
    for (let i = 0; i < 120; i++) expect(g.circuit.calling(i)).toBe(false)
    s.grom = { on: { bigwheel: 1, v8: 1, radiator: 1, gearbox: 1, pump: 1, battery: 1 } }
    let when = -1
    for (let i = 0; i < 120 && when < 0; i++) if (g.circuit.calling(i)) when = i
    expect(when).toBeGreaterThan(15)
    g.circuit.call()
    expect([s.count[(DID8 as any).call], s.track, errand(s).line]).toEqual([1, 'city', 'city'])
    expect(g.circuit.calling(200)).toBe(false)
    delete s.grom
  })
})
