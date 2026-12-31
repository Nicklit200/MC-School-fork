import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { SPOTS, MINES } from '../../sever/bunker.js'
// @ts-ignore: plain JS game module
import { DID, SAYS7, errand } from '../../sever/vault.js'
// @ts-ignore: plain JS game module
import { WHY, grounded } from '../../sever/cycle.js'
// @ts-ignore: plain JS game module
import { ROADS, foesOf } from '../../sever/roads.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// The bunker in the real game without a picture, as in severKinds.test.ts: a robot moves the clock and uses the hand button.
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
const DT = 1 / 30, D = Math.hypot
const until = async (ok: () => unknown, most = 4000) => { const end = Date.now() + most; while (!ok() && Date.now() < end) await new Promise((r) => setTimeout(r, 20)); expect(ok()).toBeTruthy() }
// Rooms open and lamps come on while the picture is drawn, so that is part of every step.
const step = () => { g.update(DT); g.animate(DT) }
const run = (seconds: number, each?: () => unknown) => { for (let t = 0; t < seconds - 1e-9; t += DT) { step(); if (each?.()) return t + DT } return null }
const alone = () => g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
const tip = () => { g.update(0.3); return document.getElementById('tip')!.textContent }
// The last word over his head.
const word = () => [...document.querySelectorAll('#floats span')].at(-1)?.textContent
// Stands him before something of the bunker, and says what the hand button would do there.
const stand = (at: any, dx = 0, dz = 0.7) => { Object.assign(s, { x: at.x + dx, z: at.z + dz, l: at.l || 0 }); step() }
const door = (lock: string, l: number) => g.world.place.doors.find((d: any) => d.lock === lock && d.l === l)
const before = (d: any) => { const a = d.turn, side = d.side7 || 1; Object.assign(s, { x: d.x + Math.sin(a) * 0.8 * side, z: d.z + Math.cos(a) * 0.8 * side, l: d.l }) }
const has = (k: string) => inv.count(s, k)
// A trip to the bunker with an empty memory of it, unless it says otherwise.
function arrive(o: any = {}, keep = false) {
  if (g.panel.mode) g.panel.close(true)
  Object.assign(s, { zone: 7, l: 0, hp: 100, food: 100, water: 100, step: 99, wave: 0, raid: null, buff: null, follow: null, dead: [], open: {}, trips: s.trips + 1, built: [{ t: 'moto', x: 3, z: 6, rot: 0, store: Array(30).fill(null) }], bag: Array(20).fill(null), gear: { weapon: null, gun: null, knife: null, back: null, quick: null, head: null, body: null, legs: null, feet: null }, track: 'bunker' }, o)
  if (!keep) { delete s.places[7]; for (const k of Object.values(DID) as string[]) delete s.count[k]; for (const k of Object.keys(SAYS7)) delete s.count['said7:' + k]; s.count[(DID as any).call] = 1 }
  Object.assign(s.count, { 'equip:weapon': 1, 'zone:7': 1, 'once:smoke': 1, 'open:chest': 1 })
  g.load(true)
  Object.assign(s, { x: g.world.start[0], z: g.world.start[1], hp: 100 })
  alone()
}
const work = (seconds = 5) => { g.use(); return run(seconds, () => !g.job) }

beforeAll(async () => {
  document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
  // @ts-ignore: plain JS game module
  const game = await import('../../sever/game.js')
  await game.ready
  g = (window as any).sever
  s = g.s
  s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
}, 60000)

describe('Sever bunker: what works in it', () => {
  it('is dark until petrol is in the generator, then the lamps come on one after the other and stay on', async () => {
    arrive()
    const { grid } = g.world.place
    expect([grid.on, errand(s).id]).toEqual([false, 'power'])
    stand(SPOTS.lever)
    expect(tip()).toBe('Генератор: нужна канистра бензина')
    g.use()
    expect([g.job, word()]).toEqual([null, 'Генератор: нужна канистра бензина'])
    // The canister stands on this floor for certain.
    const can = g.world.place.finds.find((f: any) => f.o.sure?.fuel && f.l === -1)
    expect(can).toBeTruthy()
    inv.give(s, 'fuel', 1)
    expect(tip()).toBe('Запустить генератор')
    const rooms = g.world.place.W.rooms.filter((R: any) => R.l === -1), t = work()
    expect(t).toBeGreaterThan(2.8)
    expect(t).toBeLessThan(3.4)
    expect([has('fuel'), g.world.place.grid.on]).toEqual([0, true])
    const some = rooms.filter((R: any) => R.lit).length
    run(9)
    const all = rooms.filter((R: any) => R.lit).length
    expect(some).toBeLessThan(all)
    expect(all).toBe(rooms.length)
    // It stays on when he comes again, and nobody can start it twice.
    arrive({}, true)
    step()
    expect([g.world.place.grid.on, g.world.place.W.rooms.filter((R: any) => R.l === -1 && !R.lit).length, errand(s).id]).toEqual([true, 0, 'blue'])
    stand(SPOTS.lever)
    expect(g.nearest()?.k).not.toBe('lever')
  }, 60000)

  it('wakes those who seemed dead when the current comes on', async () => {
    arrive()
    g.load(true)
    // He has walked through all of it, so nobody waits behind a closed door.
    for (const R of g.world.place.W.rooms) if (R.l === -1) g.world.place.W.openRoom(R, true)
    const asleep = g.foes.filter((f: any) => f.dormant)
    expect(asleep.length).toBe(4)
    Object.assign(s, { ...SPOTS.lever, hp: 1e6 })
    s.z += 0.7
    g.foes.splice(0).forEach((f: any) => { if (f.dormant) g.foes.push(f); else f.g.removeFromParent() })
    run(3)
    expect(g.foes.every((f: any) => f.sleep && f.dormant && f.x === f.home.x)).toBe(true)
    inv.give(s, 'fuel', 1)
    expect(g.nearest()?.k).toBe('lever')
    g.use()
    run(3.3)
    expect(g.world.place.grid.on).toBe(true)
    await new Promise((r) => setTimeout(r, 1900))
    expect(g.foes.map((f: any) => !!f.dormant)).toEqual([false, false, false, false])
    run(6)
    expect(g.foes.filter((f: any) => !f.sleep && !f.dormant).length).toBe(4)
    s.hp = 100
  }, 60000)

  it('opens the doors with a reader only with current and the right card', () => {
    arrive()
    const blue = door('blue', -1), red = door('red', -2), arms = door('blue', -2), lab = door('red', -3)
    for (const d of [blue, red, arms, lab]) expect(d, 'a door').toBeTruthy()
    const at = (d: any) => { s.x = d.x; s.z = d.z; for (const side of [1, -1]) { d.side7 = side; before(d); if (!g.world.blocked(s.x, s.z, 0.26, 'hero', s.l)) break } return tip() }
    expect(at(blue)).toBe('Нет питания: запустите генератор')
    s.count[(DID as any).power] = 1
    g.load()
    alone()
    const b = door('blue', -1), same = (id: string) => g.world.place.doors.find((d: any) => d.id === id)
    expect(at(b)).toBe('Нужна синяя карта')
    g.use()
    expect([word(), b.free]).toEqual(['Нужна синяя карта', false])
    s.count[(DID as any).blue] = 1
    expect(at(b)).toBe('Приложить синюю карту')
    g.use()
    expect(run(2, () => !g.job)).toBeLessThan(1)
    return until(() => b.free).then(() => {
      run(1)
      expect(g.world.blocked(b.x, b.z, 0.26, 'hero', -1)).toBe(false)
      expect(at(door('red', -2))).toBe('Нужна красная карта')
      s.count[(DID as any).red] = 1
      expect(at(door('red', -2))).toBe('Приложить красную карту')
      // It is open for this outing, also after the page has been loaded again.
      g.load()
      alone()
      expect([same(b.id).free, door('red', -2).free]).toEqual([true, false])
    })
  })

  it('has both cards on a body, and what he once had in his hands counts for good', async () => {
    arrive()
    for (const [k, item, word] of [['blue', 'bluecard', 'Взять синюю карту'], ['red', 'redcard', 'Взять красную карту']] as const) {
      stand((SPOTS as any)[k], 0, 0)
      expect(g.nearest()?.k, k).toBe(k)
      expect(tip()).toBe(word)
      work(2)
      // It opens for good, and takes no place in his backpack.
      expect([has(item), s.count[(DID as any)[k]]]).toEqual([0, 1])
      expect(g.nearest()?.k).not.toBe(k)
    }
    s.bag.fill(null)
    s.count[(DID as any).power] = 1
    g.load()
    alone()
    before(door('blue', -1))
    expect(tip()).toBe('Приложить синюю карту')
  })

  it('leads over the stairs to what comes next, and tells the line of the story', () => {
    arrive()
    const goal = () => { const t = g.goal(); return t.at || t }
    expect(errand(s)).toMatchObject({ title: 'Объект под землёй', id: 'power', text: 'Запустить генератор' })
    // Above: the mark lies at the stairs down.
    let t = goal()
    expect(D(t.x - 0, t.z - (SPOTS.gate.z - 8))).toBeLessThan(6)
    Object.assign(s, { x: SPOTS.fuel.x, z: SPOTS.fuel.z, l: -1 })
    t = goal()
    expect(D(t.x - SPOTS.fuel.x, t.z - SPOTS.fuel.z)).toBeLessThan(0.1)
    inv.give(s, 'fuel', 1)
    t = goal()
    expect(D(t.x - SPOTS.lever.x, t.z - SPOTS.lever.z)).toBeLessThan(0.1)
    for (const [k, next] of [['power', 'blue'], ['blue', 'red'], ['red', 'arms'], ['boss', 'vault'], ['vault', 'plan'], ['plan', 'home'], ['home', undefined]] as const) { s.count[(DID as any)[k]] = 1; expect(errand(s)?.id).toBe(next) }
    // Whoever has a good gun with something left in it, or knows the way down already, is not sent to the armoury.
    for (const k of ['boss', 'vault', 'plan', 'home']) delete s.count[(DID as any)[k]]
    expect(errand(s).id).toBe('arms')
    s.gear.gun = inv.make('shotgun')
    expect(errand(s).id, 'against him a shotgun loses').toBe('arms')
    s.gear.gun = inv.make('smg')
    expect(errand(s).id).toBe('boss')
    s.gear.gun.w = 3
    expect(errand(s).id).toBe('arms')
    s.count[(DID as any).deep] = 1
    expect(errand(s).id).toBe('boss')
    s.gear.gun = null
  })

  it('fills no shelf behind a card door again on every trip', async () => {
    arrive()
    for (const k of ['power', 'blue', 'red', 'boss', 'vault', 'plan', 'deep']) s.count[(DID as any)[k]] = 1
    g.load()
    alone()
    const { W } = g.world.place, deep = W.finds.filter((f: any) => f.l === -3 && f.pool === 'vault7')
    expect(deep.length).toBeGreaterThan(2)
    // He takes everything out of them.
    s.time = 1e5
    const loot = ((s.places[7] ??= {}).loot ??= {})
    for (const f of W.finds) loot[f.id] = { t: s.time, g: 3, s: [] }
    for (const wait of [0, 1200]) {
      s.time += wait
      arrive({}, true)
      const now = g.world.place.W.finds.filter((f: any) => f.l === -3)
      expect(now.every((f: any) => f.seen), 'on the way back after ' + wait).toBe(true)
    }
    // And where he stands down there he still stands after a new start of the page.
    Object.assign(s, { x: SPOTS.vault.x, z: SPOTS.vault.z - 2, l: -3 })
    const at = [s.x, s.z, s.l]
    g.load()
    expect([s.x, s.z, s.l]).toEqual(at)
  })

  it('gives the lift and the vault free when the Commandant is dead, and the plan only once', async () => {
    arrive()
    stand(SPOTS.hoist, 0.4, 0)
    expect(g.nearest()?.k).toBe('hoist')
    expect(tip()).toBe('Лифт без питания')
    for (const k of ['power', 'blue', 'red']) s.count[(DID as any)[k]] = 1
    // He is down here: from now on it runs, so that nobody who faints has to fight his way through all the floors again.
    expect([tip(), s.count[(DID as any).deep]]).toEqual(['Подняться на поверхность', 1])
    delete s.count[(DID as any).deep]
    stand(SPOTS.top, 0.4, 0)
    expect(tip()).toBe('Лифт отпирают с нижнего этажа')
    s.count[(DID as any).deep] = 1
    expect(tip()).toBe('Спуститься на лифте')
    const v = door('vault', -3)
    const front = () => { Object.assign(s, { x: v.x, z: v.z + 0.9, l: -3 }); return tip() }
    expect(front()).toBe('Код хранилища у Коменданта')
    s.count[(DID as any).boss] = 1
    expect(front()).toBe('Открыть хранилище')
    g.use()
    const t = run(5, () => !g.job)!
    expect(t).toBeGreaterThan(3)
    await until(() => v.free)
    expect([s.count[(DID as any).vault], errand(s).id]).toEqual([1, 'plan'])
    run(3)
    stand(SPOTS.plan, 0, 0)
    expect(tip()).toBe('Забрать схему')
    work(3)
    expect([has('plan'), s.count[(DID as any).plan], errand(s).id, g.goal().zone]).toEqual([1, 1, 'home', 0])
    // The mark leads to the lift now, and from the second floor to the stairs, not to a wall of the cellar.
    g.hud()
    expect(D(g.aim.at.x - SPOTS.hoist.x, g.aim.at.z - SPOTS.hoist.z)).toBeLessThan(0.1)
    Object.assign(s, { x: SPOTS.door2.x, z: SPOTS.door2.z, l: -2 })
    g.hud()
    expect([g.aim.at.l, g.world.place.stairs.some((f: any) => D(f.x0 - g.aim.at.x, f.z0 - g.aim.at.z) < 9)]).toEqual([-2, true])
    // Up with the lift, and down again.
    stand(SPOTS.hoist, 0.4, 0)
    expect(tip()).toBe('Подняться на поверхность')
    work(3)
    await until(() => (s.l || 0) === 0)
    expect(D(s.x - SPOTS.top.x, s.z - SPOTS.top.z)).toBeLessThan(1.6)
    expect(g.world.blocked(s.x, s.z, 0.26, 'hero', 0)).toBe(false)
    await until(() => !g.paused)
    expect(tip()).toBe('Спуститься на лифте')
    // The vault stands open on every later outing, and the plan does not lie there again.
    arrive({}, true)
    expect(door('vault', -3)).toBeUndefined()
    stand(SPOTS.plan, 0, 0)
    expect(g.nearest()?.k).not.toBe('plan')
  })

  it('is not walked over its mines by the automatic mode', () => {
    arrive()
    alone()
    const [x, z] = MINES[3], left = g.circuit.mines.length
    // Straight across the field, along the rows, and to something that lies right beside a mine.
    expect(g.circuit.crosses({ x: x - 5, z }, [{ x: x + 5, z }])).toBe(true)
    expect(g.circuit.crosses({ x: x - 5, z: z - 14 }, [{ x: x + 5, z: z - 14 }])).toBe(false)
    expect([g.circuit.mined({ x: x + 0.5, z }), g.circuit.mined({ x: x + 5, z: z - 14 })]).toEqual([true, false])
    for (const [a, b] of [[7, 6], [20, 7], [14, 13]]) {
      Object.assign(s, { x: a, z: b, l: 0, hp: 100, food: 100, water: 100 })
      if (g.world.blocked(a, b, 0.3, 'hero', 0)) continue
      g.setAuto(true)
      run(14, () => { alone(); return false })
      g.setAuto(false)
      expect([g.circuit.mines.length, s.hp > 90], 'from ' + a + ',' + b).toEqual([left, true])
    }
  })

  it('has mines that hurt him, kill who follows him, and lie there again on the next outing', () => {
    arrive()
    const [x, z] = MINES[0]
    expect(g.circuit.mines.length).toBe(MINES.length)
    Object.assign(s, { x: x + 0.1, z, l: 0, hp: 100 })
    g.update(DT)
    expect([s.hp, g.circuit.mines.length]).toEqual([70, MINES.length - 1])
    // One who walks into it is gone, and he gets the credit.
    const [a, b] = MINES[3], f = g.spawn('soldier', a, b, { alert: true, id: 'x' })
    Object.assign(s, { x: a - 5, z: b })
    g.update(DT)
    expect([g.foes.includes(f), g.circuit.mines.length, s.hp]).toEqual([false, MINES.length - 2, 70])
    g.load()
    expect(g.circuit.mines.length).toBe(MINES.length - 2)
    arrive({}, true)
    expect(g.circuit.mines.length).toBe(MINES.length)
  })
})

describe('Sever bunker: the Commandant', () => {
  // Both in the middle of the hall, with nobody else on the floor. He knows already that somebody is there.
  function arena(x = 4.6, z = -5, X = 4.6, Z = -10, o = {}) {
    arrive({}, false)
    for (const k of ['power', 'blue', 'red', 'deep']) s.count[(DID as any)[k]] = 1
    for (const k of Object.keys(SAYS7)) s.count['said7:' + k] = 1
    s.count['met:commandant'] = 1
    g.load(true)
    alone()
    for (const R of g.world.place.W.rooms) if (R.l === -3) g.world.place.W.openRoom(R, true)
    Object.assign(s, { x, z, l: -3, hp: 1e4 })
    s.gear.weapon = { k: 'machete', n: 1, w: 999 }
    // met: he has shown himself already.
    const f = g.spawn('commandant', X, Z, { l: -3, id: 'boss', ...o })
    return Object.assign(f, { met: 9, ...o })
  }
  const hears = (f: any) => Object.assign(f, { alert: true, since: 0, rest: 9 })
  const quiet = (f: any) => Object.assign(f, { rest: 9 })

  it('waits in his hall on the third floor, and never again once he is beaten', () => {
    arrive()
    g.load(true)
    const f = g.foes.filter((v: any) => v.kind === 'commandant')
    expect([f.length, f[0].l, f[0].hp, g.world.place.roomAt(f[0].x, f[0].z, -3).name]).toEqual([1, -3, 900, 'Зал командования'])
    const xp = s.xp
    g.kill(f[0])
    // His gas goes with him.
    expect(g.kinds.clouds.length).toBe(0)
    expect([s.count[(DID as any).boss], s.xp > xp, document.getElementById('banner')!.textContent]).toEqual([1, true, expect.stringContaining('Комендант повержен')])
    arrive({}, true)
    g.load(true)
    expect(g.foes.some((v: any) => v.kind === 'commandant')).toBe(false)
  })

  it('has no eyes: he hears steps and shots, but not somebody who creeps', () => {
    const f = arena(4.6, -5, 4.6, -10)
    const at = (v: number, sneak: boolean, d: number) => { Object.assign(f, { x: s.x, z: s.z - d, alert: false, since: 9 }); g.setSneak(sneak); let heard = false; for (let i = 0; i < 12; i++) { s.x += v * DT * (i % 2 ? 1 : -1); f.x = s.x; f.z = s.z - d; f.do = ''; g.update(DT); heard ||= f.since === 0 } g.setSneak(false); return heard }
    expect(at(0, false, 5)).toBe(false)
    expect(at(0, true, 3)).toBe(false)
    // A shot tells everybody on the floor where he is.
    Object.assign(f, { alert: false, since: 9 })
    g.kinds.heard(25, { x: s.x, z: s.z, l: -3 })
    expect([f.alert, D(f.ear.x - s.x, f.ear.z - s.z) < 0.1]).toEqual([true, true])
  })

  it('charges along a line that is shown before, and lies stunned at the wall when he has missed', () => {
    const f = arena(4.6, -4.6, 4.6, -9.6)
    hears(f)
    run(0.1)
    Object.assign(f, { rest: 0, turn7: 0, since: 0 })
    expect(run(1.5, () => { f.since = 0; return f.do === 'brace' })).not.toBeNull()
    // He turns with him, then the line stays where it is for as long as it takes to roll aside.
    let locked = 0
    const dirs = new Set<string>()
    run(2, () => { f.since = 0; if (f.do === 'brace' && f.n > 0.95 - 0.42 + DT) { locked += DT; dirs.add(f.dir.toFixed(4)); s.x += 3.4 * DT } return f.do === 'charge' })
    expect([f.do, dirs.size]).toEqual(['charge', 1])
    expect(locked).toBeGreaterThan(0.33)
    const hp = s.hp
    expect(run(2, () => { s.x = 8.4; return f.do === 'lie' })).not.toBeNull()
    expect([s.hp, f.long]).toEqual([hp, 2.5])
    // Now whoever strikes does three times as much.
    expect(g.kinds.takes(f, 10)).toBe(30)
    const down = run(4, () => f.do !== 'lie')!
    expect(down).toBeGreaterThan(2.3)
    expect(down).toBeLessThan(2.7)
    expect(g.kinds.takes(f, 10)).toBe(10)
  })

  it('comes when somebody shoots at him from the door, and stays on his floor', () => {
    const f = arena(4.6, -4.6, 4.6, -9.6, { met: 0 })
    Object.assign(f, { den: g.world.place.roomAt(f.x, f.z, -3), woken: false, alert: false })
    Object.assign(s, { x: SPOTS.door2.x, z: 20, l: -3 })
    expect(g.kinds.takes(f, 10)).toBe(10)
    expect([f.woken, f.alert]).toEqual([true, true])
    // He runs up the stairs: he is rid of him.
    Object.assign(s, { x: f.x, z: f.z + 3, l: -2 })
    run(12, () => { f.alert = true; return false })
    expect(f.l).toBe(-3)
    // The mark leads down again.
    expect(g.goal().at?.l ?? -2).toBe(-2)
  })

  it('shows himself before he strikes for the first time, and only then', () => {
    const f = arena(4.6, -4.6, 4.6, -9.6, { met: 0 })
    hears(f)
    run(0.1)
    Object.assign(f, { rest: 0, turn7: 0, since: 0 })
    const t = run(6, () => { f.since = 0; return !!f.do })!
    expect(t).toBeGreaterThan(1.8)
    expect(t).toBeLessThan(3.5)
    // Whoever strikes first gets his answer at once.
    const q = arena(4.6, -4.6, 4.6, -9.6, { met: 0 })
    hears(q)
    run(0.1)
    Object.assign(q, { rest: 0, turn7: 0, since: 0, hp: 880 })
    expect(run(6, () => { q.since = 0; return !!q.do })!).toBeLessThan(1.2)
  })

  it('hits hard whoever stays on that line', () => {
    const f = arena(4.6, -4.6, 4.6, -9.6)
    hears(f)
    run(0.1)
    Object.assign(f, { rest: 0, turn7: 0 })
    run(1.5, () => { f.since = 0; return f.do === 'brace' })
    const hp = s.hp
    run(2, () => { f.since = 0; return s.hp < hp })
    expect(hp - s.hp).toBe(64)
  })

  it('throws gas: a ring shows where, the cloud burns whoever stays in it, and is gone after a while', () => {
    const f = arena(7, -5, 6, -11.4)
    hears(f)
    run(0.1)
    Object.assign(f, { rest: 0, turn7: 1, since: 0 })
    expect(run(2, () => { f.since = 0; return f.do === 'gas' })).not.toBeNull()
    run(3, () => { f.since = 9; quiet(f); return g.kinds.clouds.length > 0 })
    const c = g.kinds.clouds[0]
    expect(D(c.x - 7, c.z + 5)).toBeLessThan(1.2)
    f.g.removeFromParent()
    g.foes.splice(0)
    const out = s.hp
    Object.assign(s, { x: c.x + 4, z: c.z })
    run(1)
    expect(s.hp).toBe(out)
    Object.assign(s, { x: c.x, z: c.z })
    run(2, () => { Object.assign(s, { x: c.x, z: c.z }) })
    expect(out - s.hp).toBeGreaterThanOrEqual(32)
    expect(out - s.hp).toBeLessThanOrEqual(64)
    run(6)
    expect(g.kinds.clouds.length).toBe(0)
  })

  it('calls his soldiers once, when he is half beaten, and both shutters go up', async () => {
    const f = arena(4.6, -5, 4.6, -10)
    hears(f)
    const gates = g.world.place.doors.filter((d: any) => d.lock === 'guard')
    expect(gates.length).toBe(2)
    f.hp = 449
    expect(run(1, () => { f.since = 0; return f.do === 'call' })).not.toBeNull()
    run(1.6, () => { f.since = 0; quiet(f) })
    expect(gates.every((d: any) => d.free)).toBe(true)
    await until(() => g.foes.filter((v: any) => v.kind === 'soldier').length === 3)
    f.hp = 300
    run(2, () => { f.since = 0; quiet(f) })
    expect([f.do === 'call', g.foes.filter((v: any) => v.kind === 'soldier').length]).toEqual([false, 3])
  })
})

describe('Sever bunker: there and back', () => {
  const moto = () => ({ t: 'moto', x: 3, z: 6, rot: 0, store: Array(30).fill(null) })

  it('is reached only by somebody who rides the motorcycle, with petrol in it', () => {
    const s0 = (o: object) => Object.assign(inv.fresh(), { zone: 0, built: [] }, o) as any
    expect(grounded(s0({}), 7)).toBe('beast')
    expect(grounded(s0({ built: [{ t: 'bike', x: 0, z: 0, rot: 0, store: Array(15).fill(null) }] }), 7)).toBe('beast')
    expect(grounded(s0({ built: [moto()] }), 7)).toBe('tank')
    expect(grounded(s0({ built: [moto()], chest: [{ k: 'fuel', n: 1 }] }), 7)).toBe('')
    // On foot in the quarry: the motorcycle stands at home.
    expect(grounded(s0({ built: [moto()], zone: 2 }), 7)).toBe('stable')
    for (const k of ['beast', 'stable', 'tank']) { expect(WHY[k].length, k).toBeGreaterThan(9); expect(WHY[k], k).not.toMatch(/[—–]/) }
  })

  it('keeps the current, the cards and what he has opened when he faints down there', async () => {
    arrive()
    for (const k of ['power', 'blue', 'red']) s.count[(DID as any)[k]] = 1
    s.cycle.out = 'moto'
    Object.assign(s, { x: SPOTS.blue.x, z: SPOTS.blue.z + 1, l: -1, hp: 1, skills: {} })
    inv.give(s, 'bluecard', 1)
    inv.give(s, 'redcard', 1)
    inv.give(s, 'titanbar', 3)
    const f = g.spawn('soldier', s.x + 0.6, s.z, { l: -1, alert: true, id: 'last' })
    run(8, () => { f.alert = true; s.hp = Math.min(s.hp, 1); return g.panel.mode === 'dialog' || g.paused })
    await until(() => g.panel.mode === 'dialog')
    ;(document.querySelector('.dialog [data-op]') as HTMLElement).click()
    await until(() => s.zone === 0 && !g.paused, 8000)
    expect([has('bluecard'), has('redcard'), s.count[(DID as any).power], s.count[(DID as any).blue]]).toEqual([1, 1, 1, 1])
    // The motorcycle stands at home again, and with petrol he can go back at once.
    expect(s.built.some((b: any) => b.t === 'moto')).toBe(true)
    s.chest[0] = { k: 'fuel', n: 1 }
    expect(grounded(s, 7)).toBe('')
  })

  it('has everything for certain that is promised: petrol, two guns, armour, chips, medicine', () => {
    arrive()
    const sure = (l: number) => g.world.place.finds.filter((f: any) => f.l === l).reduce((a: any, f: any) => { for (const [k, n] of Object.entries(f.o.sure || {})) a[k] = (a[k] || 0) + (n as number); return a }, {})
    expect(sure(-1).fuel).toBe(1)
    expect(sure(-2)).toMatchObject({ smg: 1, kevlar: 3 })
    expect(sure(-3)).toMatchObject({ smg: 1, armor: 1, helmet: 1, titanbar: 6 })
    expect([sure(-3).chip >= 3, sure(-3).kit >= 2]).toEqual([true, true])
    // Whatever lies on the high racks and on the pallets is food, and it is plenty.
    const food = g.world.place.finds.filter((f: any) => f.pool === 'ration').flatMap((f: any) => g.world.place.fill(f).filter(Boolean))
    expect(food.length).toBeGreaterThan(90)
    expect(food.every((o: any) => ['can', 'stew', 'crackers', 'water', 'choco', 'jam'].includes(o.k))).toBe(true)
  })
})

describe('Sever bunker: words and old saves', () => {
  const motor = () => ({ t: 'moto', x: 3, z: 6, rot: 0, store: Array(30).fill(null) })
  it('says little, never with a long dash, and never more than fits over his head', () => {
    for (const [k, t] of Object.entries(SAYS7) as [string, string][]) { expect(t.length, k).toBeLessThanOrEqual(48); expect(t, k).not.toMatch(/[—–]/) }
  })

  it('calls him by radio once the motorcycle stands, not before, and leads him there', () => {
    if (g.panel.mode) g.panel.close(true)
    for (const k of [...(Object.values(DID) as string[]), 'zone:7']) delete s.count[k]
    s.chest[0] = { k: 'fuel', n: 1 }
    Object.assign(s, { zone: 0, l: 0, x: 4.6, z: 4.4, step: 99, wave: 0, raid: null, follow: null, folk: {}, cast: {}, track: 'main', built: [] })
    g.load()
    alone()
    run(26)
    expect(s.count[(DID as any).call]).toBeUndefined()
    s.built.push({ t: 'moto', x: 3, z: 6, rot: 0, store: Array(30).fill(null) })
    run(12)
    expect(s.count[(DID as any).call]).toBeUndefined()
    run(14)
    // First onto the motorcycle, then to the border.
    expect([s.count[(DID as any).call], s.track, errand(s).id, g.goal().tip]).toEqual([1, 'bunker', 'go', 'Сядьте на мотоцикл'])
    s.riding = 'moto'
    expect(g.goal()).toEqual({ zone: 7 })
    s.riding = ''
  })

  it('opens saves from before the bunker as they were', () => {
    const old = inv.restore(JSON.stringify({ ...inv.fresh(), zone: 2, trips: 40, step: 60, places: { 5: { loot: {} } } }), null)
    expect([old.zone, errand(old)]).toEqual([2, null])
    expect(Object.values(DID).every((k: any) => !old.count[k])).toBe(true)
  })

  it('takes him there and home again on the motorcycle, and over the army road as long as somebody waits on it', async () => {
    const free = (...ids: string[]) => Object.fromEntries((Object.values(ROADS) as any[]).filter((r) => r.groups.length && !ids.includes(r.id)).map((r) => { const dead = r.groups.flatMap(foesOf); return [r.id, { v: 2, of: dead.length, been: true, open: true, dead }] }))
    if (g.panel.mode) g.panel.close(true)
    Object.assign(s, { zone: 0, l: 0, x: 4.6, z: 4.4, hp: 100, food: 100, water: 100, step: 99, wave: 0, raid: null, follow: null, folk: {}, built: [motor()], bag: Array(20).fill(null), roads: free(), cycle: { ...s.cycle, out: false, tank: 0, pick: 'moto' } })
    s.chest.fill(null)
    s.chest[0] = { k: 'fuel', n: 1 }
    g.load()
    // Where the road is free he is there after a short ride, or at once with one tap.
    const ride = async (to: number) => { g.travel(to); await until(() => !!g.runner || (s.zone === to && !g.paused), 8000); expect(g.runner?.run.tour ?? true).toBe(true); g.runner?.act('skip'); await until(() => s.zone === to && !g.paused, 8000) }
    await ride(7)
    // Over a free road it costs nothing.
    expect([s.cycle.out, inv.sumOf(s.chest, 'fuel'), g.world.objects.some((o: any) => o.t === 'moto')]).toEqual(['moto', 1, true])
    expect(Math.hypot(s.x - g.world.start[0], s.z - g.world.start[1])).toBeLessThan(3)
    alone()
    await ride(0)
    expect(s.cycle.out).toBe(false)
    // Now the road is full: he has to ride through them himself.
    if (g.panel.mode) g.panel.close(true)
    alone()
    Object.assign(s, { roads: free('bunker') })
    s.chest[0] = { k: 'fuel', n: 1 }
    g.travel(7)
    await until(() => g.runner || s.zone === 2, 8000)
    if (!g.runner) { await until(() => s.zone === 2 && !g.paused, 8000); alone(); expect(s.cycle.out).toBe('moto'); g.travel(7) }
    await until(() => g.runner, 8000)
    expect([g.runner.run.road, g.runner.run.by]).toEqual(['bunker', 'moto'])
  }, 60000)
})
