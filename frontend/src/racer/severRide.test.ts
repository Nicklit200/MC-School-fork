import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as rig from '../../sever/rig.js'
// @ts-ignore: plain JS game module
import { FOES } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { WINGS } from '../../sever/plot.js'
// @ts-ignore: plain JS game module
import * as drive from '../../sever/drive.js'
// @ts-ignore: plain JS game module
import * as cycle from '../../sever/cycle.js'
// @ts-ignore: plain JS game module
import * as grom from '../../sever/grom.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { homed } from '../../sever/carbay.js'
// @ts-ignore: plain JS game module
import * as roads from '../../sever/roads.js'
// @ts-ignore: plain JS game module
import { isWild } from '../../sever/atlas.js'
// @ts-ignore: three comes without types
import { Box3 } from 'three'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// He sits on his bicycle, on the motorcycle or in the car and drives himself: how that feels in numbers, that nothing holds him for
// ever, that nothing is left behind, and that a new start of the page changes nothing. The second half plays the real game
// without a picture: only the renderer is made of paper.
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

const { ROADS, foesOf } = roads as any
const { sin, cos, hypot, PI, abs, max, min } = Math
const DT = 1 / 60, dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
const body = (more: object = {}) => ({ x: 0, z: 0, rot: 0, v: 0, w: 0, ...more }) as any, no = () => 0
// The stick for so many seconds. a: the way in the world it points to, or nothing.
const steer = (b: any, f: any, sec: number, a: number | null, bad: (q: any) => number = no) => { let far = 0; for (let t = 0; t < sec - 1e-9; t += DT) far += drive.ride(b, a === null ? null : { x: sin(a), z: cos(a), k: 1 }, DT, f, bad).far; return far }

describe('Sever how it drives, seen from above', () => {
  const { FEEL, AFIELD } = drive as any

  it('leaves nobody quick behind on the bicycle, is a little faster than all of them on the motorcycle, and stands when his thumb is off', () => {
    const fast = Object.fromEntries(Object.entries(FEEL).map(([k, f]) => { const b = body(); steer(b, f, 3, 0); return [k, b.v] })) as any
    // His own feet carry him 4.5 metres a second. With a garage the bicycle is oiled, and even then a runner is faster.
    const { runner, sprinter, wolf, hound, walker } = FOES as any
    for (const f of [runner, sprinter, wolf, hound]) expect(fast.bike * 1.08).toBeLessThan(f.speed * 0.85)
    expect(fast.bike).toBeGreaterThan(walker.speed * 2)
    for (const f of [runner, sprinter, wolf, hound]) expect(fast.moto).toBeGreaterThan(f.speed * 1.1)
    expect(fast.moto).toBeLessThan(4.5 * 1.3)
    for (const [k, f] of Object.entries(FEEL)) { const b = body(); steer(b, f, 3, 0); const far = steer(b, f, 3, null); expect(b.v, k).toBe(0); expect(far, k).toBeLessThan(k === 'moto' ? 12 : 6.5) }
    expect(AFIELD.fast).toBeGreaterThan(FEEL.grom.fast)
  })

  it('has a real turning circle: he rides a bend, leans into it, and nobody spins on the spot at full speed', () => {
    for (const k of ['bike', 'moto']) {
      const f = FEEL[k], b = body()
      steer(b, f, 2, 0)
      const was = { x: b.x, z: b.z }, v = b.v
      let lean = 0, turned = 0, t = 0
      // A right angle: somewhere between a third of a second and one, with a lean to that side, not more than its rider can hold.
      while (turned < PI / 2 - 0.15 && t < 3) { const r = b.rot; steer(b, f, DT, PI / 2); turned += drive.around(b.rot - r); t += DT; lean = max(lean, b.lean) }
      expect(t, k).toBeGreaterThan(0.33); expect(t, k).toBeLessThan(1.3)
      expect([lean > 0.15, lean <= f.heel, b.v < v], k).toEqual([true, true, true])
      expect(hypot(b.x - was.x, b.z - was.z), k).toBeGreaterThan(1)
      // And all the way back takes less room than a room has.
      const c = body(); steer(c, f, 2, 0); const z = c.z; let wide = 0; for (let i = 0; i < 150; i++) { steer(c, f, DT, PI); wide = max(wide, abs(c.x)) }
      expect([c.z < z, wide < 5.5], k).toEqual([true, true])
    }
  })

  it('the car goes where the stick points, nose or tail first, and turns only while it rolls', () => {
    const f = FEEL.grom, b = body()
    steer(b, f, 1.5, PI)
    expect([b.v < -2.5, b.z < -2, abs(b.rot) < 0.05]).toEqual([true, true, true])
    steer(b, f, 2, null)
    const rot = b.rot
    // Its wheels turn first: on the spot nothing happens.
    b.v = 0; b.turn = 1; b.w = 0
    drive.ride(b, null, DT, f, no)
    expect(b.rot).toBeCloseTo(rot, 6)
    steer(b, f, 4, PI / 2)
    expect(drive.around(b.rot - PI / 2)).toBeCloseTo(0, 1)
    expect(b.v).toBeCloseTo(f.fast, 1)
    // It turns around the axle behind: that one never slides sideways.
    const c = body(); steer(c, f, 1.5, 0); let slides = 0
    for (let i = 0; i < 90; i++) { const a = { x: c.x - sin(c.rot) * f.axle, z: c.z - cos(c.rot) * f.axle, rot: c.rot }; steer(c, f, DT, 1.2); const dx = c.x - sin(c.rot) * f.axle - a.x, dz = c.z - cos(c.rot) * f.axle - a.z, m = (a.rot + c.rot) / 2; slides = max(slides, abs(dx * cos(m) - dz * sin(m))) }
    expect(slides).toBeLessThan(0.002)
  })

  it('rolls out the last metres when he arrives, exactly as far as asked', () => {
    for (const f of Object.values(FEEL) as any[]) { const b = body({ v: drive.coming(2, f) }); expect(abs(steer(b, f, 3, null) - 2)).toBeLessThan(0.25) }
  })

  // A yard of boxes and trunks from dice. Whatever he does with the stick: never in something, never through it, never held for good.
  it('slides along walls, never through one, and never stays in a corner for good', () => {
    for (const k of ['bike', 'moto', 'grom']) for (let seed = 1; seed <= 6; seed++) {
      const r = dice(seed * 977), f = FEEL[k], E = 14
      const boxes = Array.from({ length: 14 }, () => { const [x, z] = [r() * 24 - 12, r() * 24 - 12], long = 0.4 + r() * 3, side = r() < 0.5; return { x, z, hw: side ? long : 0.15 + r(), hd: side ? 0.15 + r() : long } }).filter((q) => hypot(q.x, q.z) > 4.5), rounds = Array.from({ length: 9 }, () => ({ x: r() * 24 - 12, z: r() * 24 - 12, r: 0.3 + r() * 0.6 })).filter((q) => hypot(q.x, q.z) > 4.5)
      const hit = (x: number, z: number, w: number) => max(abs(x), abs(z)) > E - w || boxes.some((q) => abs(q.x - x) < q.hw + w && abs(q.z - z) < q.hd + w) || rounds.some((q) => hypot(q.x - x, q.z - z) < q.r + w)
      const outline = f.four ? drive.chassis([0.98, 2.5], hit) : drive.outline(f, hit)
      const b = body(), log: string[] = []
      let a = r() * 7, until = 0, stood = 0, worst = 0
      for (let t = 0; t < 90; t += DT) {
        if (t > until) { a = r() * 7; until = t + 0.4 + r() * 2.2; stood = 0 }
        const was = { ...b }, got = drive.ride(b, { x: sin(a), z: cos(a), k: 1 }, DT, f, outline)
        if (outline(b)) log.push('in something at ' + t.toFixed(1))
        if (hypot(b.x - was.x, b.z - was.z) > 0.35) log.push('jumped at ' + t.toFixed(1))
        // Against a wall he may stand as long as he pulls that way, but every other way frees him: how long is the longest time in
        // which he neither moves nor turns although the stick has been pulled in several ways?
        stood = got.far > 0.002 || abs(drive.around(b.rot - was.rot)) > 0.001 ? 0 : stood + DT
        worst = max(worst, stood)
      }
      expect(log.slice(0, 3), k + ' ' + seed).toEqual([])
      // Three changes of mind at most.
      expect(worst, k + ' ' + seed).toBeLessThan(2.7)
      expect(Number.isFinite(b.x + b.z + b.rot + b.v)).toBe(true)
    }
  }, 60000)

  it('the car backs off by itself when its nose stands against a wall and the stick points along it, and stays when it points into it', () => {
    const f = FEEL.grom, bad = drive.chassis([0.98, 2.5], (_x: number, z: number, w: number) => z > 3 - w)
    for (const side of [1, -1]) {
      const b = body({ z: 0.45 })
      steer(b, f, 5, side * PI / 2, bad)
      expect(abs(b.x), String(side)).toBeGreaterThan(5)
      expect(drive.around(b.rot - side * PI / 2)).toBeCloseTo(0, 1)
      expect(bad(b)).toBe(0)
    }
    const c = body({ z: 0.45 })
    steer(c, f, 3, 0.1, bad)
    expect(abs(c.z - 0.5)).toBeLessThan(0.1)
    // A thin post does not slip through between two points of its edges.
    const post = drive.chassis([0.98, 2.5], (x: number, z: number, w: number) => hypot(x - 0.3, z - 6) < 0.15 + w), d = body()
    steer(d, f, 4, 0, post)
    expect(d.z).toBeLessThan(3.5)
  })

  it('gets out of a dead end that is narrower than it is long', () => {
    // A lane between two walls with a third one at its end: he can only push the bicycle back out.
    const f = FEEL.bike, bad = drive.outline(f, (x: number, z: number, w: number) => (z > 0 && z < 6 + w && abs(abs(x) - 0.6) < 0.1 + w) || (abs(x) < 0.6 && z > 6 - w))
    const b = body({ z: 4.9 })
    expect(bad(b)).toBe(0)
    steer(b, f, 9, PI, bad)
    expect(b.z).toBeLessThan(0)
  })
})

describe('Sever what he sits on, as rules', () => {
  const R = roads as any, C = cycle as any, G = grom as any, runs = Object.values(ROADS).filter((r: any) => R.isRun(r)) as any[]
  const all = () => ({ on: Object.fromEntries(G.PARTS.map((k: string) => [k, 1])), hp: 100, kit: {} })
  const game = (more: any = {}) => Object.assign((inv as any).restore(JSON.stringify(Object.assign((inv as any).fresh(), { built: [{ t: 'bike', x: 0, z: 0, rot: 0, store: Array(15).fill(null) }, { t: 'moto', x: 3, z: 0, rot: 0, store: Array(30).fill(null) }, { t: 'carbay', x: 9, z: 9, rot: 0, car: 1 }], grom: all() })), null), more) as any
  const free = () => Object.fromEntries((Object.values(ROADS) as any[]).filter((r) => r.groups.length).map((r) => [r.id, { v: 2, been: true, open: true, dead: r.groups.flatMap(foesOf) }]))

  it('a road is what he sits on makes of it, there and back, also the short one to the wood and the one to the bunker', () => {
    for (const r of runs) expect([R.feelOf(r, 'foot'), R.feelOf(r, 'bike'), R.feelOf(r, 'moto'), R.feelOf(r, 'grom', {}), R.feelOf(r, 'grom', { rack: 1 })].map((f) => [!!f.engine, !!f.car, f.speed]), r.id).toEqual([R.RUN, R.RIDE, R.MOTO, R.CAR, R.BEAM].map((f) => [!!f.engine, !!f.car, f.speed]))
  })

  it('out there an engine needs its canister for a road that is not free, and none for a free one', () => {
    for (const [k, out, from, to] of [['moto', 'moto', 4, 5], ['grom', 'grom', 4, 6]] as const) {
      const s = game({ zone: from, riding: k }); s.cycle.out = out; s.cycle.tank = 0; s.grom.tank = 0
      expect([C.grounded(s, to), C.grounded(s, 0)], k).toEqual([k === 'moto' ? 'tank' : 'thirst', ''])
      s.bag[0] = { k: 'fuel', n: 2 }
      expect(C.grounded(s, to), k).toBe('')
      s.bag[0] = null; s.roads = free()
      expect(C.grounded(s, to), k).toBe('')
    }
  })

  it('a car that has broken down is towed home and nothing else, and says so', () => {
    const s = game({ zone: 4, riding: '' }); s.cycle.out = 'grom'; s.grom.hp = 0; s.grom.left = 1
    expect([1, 3, 6, 8].map((i) => C.grounded(s, i))).toEqual(Array(4).fill('tow'))
    expect([C.grounded(s, 0), C.came(s), C.mountOf(s, 0), /Михалыч/.test(C.WHY.tow)]).toEqual(['', '', '', true])
  })

  it('what lies in the boot of the car he has never opened does not count as his, and from then on it does', () => {
    const s = game({ grom: { on: {}, hp: 100, kit: {} } }); s.truck[0] = { k: 'battery', n: 1 }; delete s.count['open:truck']
    expect([(inv as any).count(s, 'battery'), (inv as any).take(s, 'battery', 1)]).toEqual([0, false])
    s.count['open:truck'] = 1
    expect([(inv as any).count(s, 'battery'), rig.fits(s, 'grom', 'battery', 'battery'), (inv as any).take(s, 'battery', 1), s.truck[0]]).toEqual([1, 1, true, null])
  })

  it('shows on the car what the road has done to it', () => {
    const look = (hp: number) => { const s = game(); s.grom.hp = hp; return JSON.stringify(G.shape(s)) }, seen = [100, 70, 45, 30, 10, 0].map(look)
    expect(new Set(seen).size).toBe(6)
    expect([JSON.parse(seen[5]).flat, JSON.parse(seen[5]).lit, JSON.parse(seen[0]).flat]).toEqual([true, false, false])
  })

  it('does not send him to the bunker for the drawing as long as there is something to do at the car, wherever he is', () => {
    const s = game({ built: [{ t: 'garage', x: -9, z: 8, rot: 0, grade: 2 }, { t: 'carbay', x: 9, z: 9, rot: 0, car: 1 }], folk: { mechanic: { x: 1, z: 1, rot: 0, t: -9e3 } } }); s.grom.on = {}; s.grom.plans = []
    s.count['open:truck'] = 1; s.chest[0] = { k: 'battery', n: 1 }
    // At home he puts on what fits. Out there he goes on looking for the parts that are missing: neither home nor to the bunker.
    for (const zone of [0, 4, 6]) { s.zone = zone; expect([zone, G.task(s).id, G.task(s).goal]).toEqual(zone ? [zone, 'hunt', 'part:grom'] : [0, 'mount', 'grom:mount']) }
    s.grom.plans = [1]; for (const k of G.PARTS) s.grom.on[k] = 1; delete s.grom.on.v8; s.zone = 4; s.chest[0] = null; s.bag[0] = { k: 'v8', n: 1 }
    expect(G.task(s).id).not.toBe('plan')
  })
})

describe('Sever riding in the game', () => {
  let g: any, s: any, play: any
  const STEP = 1 / 30, text = (q: string) => document.querySelector(q)?.textContent?.replace(/\s+/g, ' ').trim() || ''
  const empty = () => { g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()) }
  const run = (sec: number, a: number | null = null) => { for (let t = 0; t < sec - 1e-9; t += STEP) { empty(); pull(a); g.update(STEP); g.animate(STEP); if (g.panel.mode || g.paused) break } if (a !== null) g.stick(0, 0) }
  // The way in the world to the way on the glass, see moveHero() in game.js.
  const C = cos(0.62), N = sin(0.62), pull = (a: number | null) => { if (a === null) return void g.stick(0, 0); const x = sin(a), z = cos(a); g.stick(x * C - z * N, x * N + z * C) }
  const until = async (fine: () => boolean) => { for (let i = 0; i < 1500 && !fine(); i++) await new Promise((go) => setTimeout(go, 8)); expect(fine()).toBe(true) }
  const there = async (zone: number) => { await until(() => !!g.runner || (s.zone === zone && !g.paused)); g.runner?.end(true); await until(() => s.zone === zone && !g.paused && !g.runner); empty(); if (g.panel.mode) g.panel.close(true); document.querySelectorAll('.brought').forEach((e) => e.remove()) }
  const find = (t: string) => g.world.objects.find((o: any) => o.t === t && (o.built || t === 'truck')), freed = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, { v: 2, been: true, open: true, dead: (ROADS as any)[id].groups.flatMap(foesOf) }]))
  // Under the roof of the garage: that wing of the great house is made for them.
  const roofed = (q: any) => q.x > WINGS.garage[0] - 0.3 && q.x < WINGS.garage[2] + 0.3 && q.z > WINGS.garage[1] && q.z < WINGS.garage[3] + 1.2
  const ALL = ['bor', 'quarry', 'depot', 'farm', 'hospital', 'town', 'bunker', 'city', 'oak', 'deep', 'black']
  // Beside it, as he would walk up to it, and on it by the hand button. The bicycle leans against a wall: he comes from the other side.
  const beside = (k: string) => { const o = k === 'grom' ? g.cars.grom : find(k), c = cos(o.rot), n = sin(o.rot), u = k === 'grom' ? o.m.hw + 0.45 : o.leans && c < 0 ? -0.9 : 0.9, v = k === 'grom' ? o.m.door : 0; Object.assign(s, { x: o.x + u * c + v * n, z: o.z + v * c - u * n }) }
  // He has looked at what he brought home, and now he gets on. At home the map opens at once: he closes it and only rides about.
  const mount = (k: string) => { if (g.panel.mode) g.panel.close(true); beside(k); run(0.15); g.use(); run(k === 'grom' ? 1.4 : 0.9); if (g.panel.mode === 'map') { g.panel.close(true); run(0.05) } }
  const on = () => (g.cars.drives ? 'grom' : g.saddle.on), at = () => (g.cars.drives ? g.cars.grom : g.saddle.body)
  // The page goes away and comes back.
  const again = () => { const raw = JSON.stringify(s); for (const k of Object.keys(s)) delete s[k]; Object.assign(s, inv.restore(raw, null)); g.load(); empty() }

  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    play = await import('../../sever/game.js')
    await play.ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  }, 60000)
  // A yard with a garage and the room of the car, all three of them ready.
  const yard = (more: { garage?: boolean; fuel?: number; roads?: object } = {}) => {
    const built: any[] = [{ t: 'bike', x: 2, z: 9, rot: 3.7, store: Array(15).fill(null) }, { t: 'moto', x: -2, z: 11, rot: 2.9, store: Array(30).fill(null) }, { t: 'carbay', x: 12, z: 10, rot: 0, car: 1 }]
    if (more.garage) built.push({ t: 'garage', x: -9, z: 8, rot: 0, grade: 1 })
    for (const k of Object.keys(s)) delete s[k]
    Object.assign(s, inv.fresh(), { look: { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }, step: 99, trips: 7, built, roads: more.roads ?? freed(...ALL), folk: { mechanic: { x: -14, z: -12, rot: 0, t: -9e3 } }, x: 4, z: 6, hp: 100, food: 100, water: 100 })
    Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, kill: 1, house: 1, 'once:roll': 1, 'once:gate': 1, call: 1, 'open:chest': 1, 'open:truck': 1, 'once:grom': 1 })
    for (const k of (grom as any).PARTS) s.grom.on[k] = 1
    while (s.truck.length < 60) s.truck.push(null)
    s.chest = Array(25).fill(null); if (more.fuel ?? 6) s.chest[0] = { k: 'fuel', n: Math.min(5, more.fuel ?? 5) }
    s.cycle.had.bike = true; s.cycle.parts = { moto: true }
    // Opened like an older game: garage and room of the car become the wing of the great house.
    delete s.estate
    Object.assign(s, inv.restore(JSON.stringify(s), null))
    delete s.news
    g.load(); empty(); g.changed()
    document.querySelectorAll('.brought').forEach((e) => e.remove())
  }
  // A free lane through the yard, towards -x: where it begins.
  const lane = (wide: number, len: number, skip: any = 'hero') => {
    const free = (x: number, z: number) => { for (let d = -3; d <= len; d += 0.4) for (let u = -wide; u < wide + 0.1; u += min(0.5, wide)) if (max(abs(x - d), abs(z + u)) > g.world.edge - 1 || g.world.inHouse(x - d, z + u, 0) || g.world.blocked(x - d, z + u, 0.35, skip, 0)) return false; return true }
    for (let z = 21; z > -21; z -= 0.5) for (let x = 20; x > -20; x -= 0.5) if (free(x, z)) return [x, z]
    throw new Error('no free lane')
  }
  beforeEach(async () => { if (g.runner) g.runner.end(false, 'quit'); if (g.panel.mode) g.panel.close(true); g.stick(0, 0); g.press(false); await until(() => !g.paused); yard() }, 60000)

  it('gets on with the hand, rides where the stick points, gets off with the same button, and there it stays, also after a new start', () => {
    for (const k of ['bike', 'moto']) {
      yard(); s.count['once:saddle'] = 0
      beside(k); run(0.2)
      expect([g.nearest().t, g.nearest().what, text('#tip')], k).toEqual(['saddle', 'sit', k === 'bike' ? 'Сесть на велосипед' : 'Сесть на мотоцикл'])
      g.use(); run(0.9)
      expect(g.panel.mode, k).toBe('map')
      g.panel.close(true); run(0.05)
      expect([g.saddle.on, s.riding, s.count['once:saddle'], !!find(k), g.hero().g.rotation.z === 0 || abs(g.hero().g.rotation.z) < 0.05], k).toEqual([k, k, 1, false, true])
      // Neither blow nor shot nor roll as long as he sits there.
      const from = { x: s.x, z: s.z }, way = g.saddle.body.rot
      // Far enough for it to stay there: near its place it would roll home by itself. The bicycle leaves its wall for the open yard.
      g.attack(); g.fire(); run(k === 'bike' ? 2.8 : 1.4, k === 'bike' ? 0.4 : way + 0.5)
      expect(hypot(s.x - from.x, s.z - from.z), k).toBeGreaterThan(3)
      run(1.6)
      expect(g.saddle.body.v, k).toBe(0)
      const stands = [s.x, s.z]
      ;(document.querySelector('#ridebar .out') as HTMLElement).dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true }))
      run(0.7)
      expect([g.saddle.on, s.riding, document.body.classList.contains('seated')], k).toEqual(['', '', false])
      const o = find(k)
      expect(hypot(o.x - stands[0], o.z - stands[1]), k).toBeLessThan(0.02)
      expect(hypot(s.x - o.x, s.z - o.z), k).toBeGreaterThan(0.5)
      again()
      expect(hypot(find(k).x - stands[0], find(k).z - stands[1]), k).toBeLessThan(0.02)
    }
  }, 60000)

  it('sits on it again when the page is loaded again in the middle of the ride, at home and out there, with each of the three', async () => {
    for (const k of ['bike', 'moto', 'grom']) {
      yard(); mount(k)
      expect(on(), k).toBe(k)
      run(0.9, 0.4)
      const q = { ...at() }, hero = [s.x, s.z]
      again()
      expect([on(), s.riding, document.body.classList.contains('seated')], k).toEqual([k, k, true])
      expect(hypot(at().x - q.x, at().z - q.z), k).toBeLessThan(0.05)
      expect(hypot(s.x - hero[0], s.z - hero[1]), k).toBeLessThan(0.1)
      run(0.5, 0.4)
      expect(on(), k).toBe(k)
      // Out there as well.
      g.leave(1); await there(1)
      expect([on(), s.zone], k).toEqual([k, 1])
      run(1.5); run(0.7, PI)
      const out = { ...at() }
      again()
      expect([on(), hypot(at().x - out.x, at().z - out.z) < 0.05, s.zone], k).toEqual([k, true, 1])
      // He gets off, and it waits exactly there, also after the next start.
      run(1.5)
      if (k === 'grom') g.cars.out(); else g.saddle.off()
      run(1.2)
      expect([on(), s.riding], k).toEqual(['', ''])
      const o = k === 'grom' ? g.cars.grom : find(k), p = [o.x, o.z]
      again()
      const r = k === 'grom' ? g.cars.grom : find(k)
      expect(hypot(r.x - p[0], r.z - p[1]), k).toBeLessThan(0.05)
      g.travel(0); await there(0)
    }
  }, 120000)

  it('is caught by a runner on the bicycle and thrown off it, and gets away from him on the motorcycle', () => {
    const after = (k: string, kind: string) => {
      yard(); mount(k)
      const b = g.saddle.body, [x, z] = lane(0.5, 16)
      Object.assign(b, { x, z, rot: PI * 1.5, v: 0 }); run(0.01)
      s.hp = 100
      const f = g.spawn(kind, x + 4, z, { alert: true }); f.x = x + 4; f.z = z
      let near = 9, t = 0
      for (; t < 8 && g.saddle.way === 'ride' && b.x > x - 15; t += STEP) { pull(PI * 1.5); g.update(STEP); near = min(near, hypot(f.x - b.x, f.z - b.z)) }
      g.stick(0, 0)
      const off = g.saddle.way === 'fall', hurt = s.hp < 100
      f.g.removeFromParent(); g.foes.length = 0; run(1.4)
      return { off, hurt, near }
    }
    for (const kind of ['sprinter', 'runner']) expect(after('bike', kind), kind).toMatchObject({ off: true, hurt: true })
    // Only the slow ones are left behind.
    expect(after('bike', 'walker')).toMatchObject({ off: false, hurt: false })
    const moto = after('moto', 'sprinter')
    expect([moto.off, moto.hurt, moto.near > 1.5]).toEqual([false, false, true])
  }, 60000)

  it('is thrown off by a blow and by a brute, picks it up again, and nobody hits him while he lies there', () => {
    for (const k of ['bike', 'moto']) {
      yard(); mount(k)
      const b = g.saddle.body, f = g.spawn('walker', b.x + 1, b.z, { alert: true })
      const hp = s.hp
      g.hurtHero(12)
      expect([g.saddle.way, s.riding, s.hp < hp], k).toEqual(['fall', '', true])
      const low = s.hp
      g.hurtHero(12)
      expect(s.hp, k).toBe(low)
      f.g.removeFromParent(); g.foes.length = 0
      run(1.4)
      const o = find(k)
      expect([g.saddle.on, !!o, abs(o.g.rotation.z) > 1, hypot(s.x - o.x, s.z - o.z) > 0.6, abs(g.hero().g.rotation.x) < 0.01], k).toEqual(['', true, true, true, true])
      Object.assign(s, { x: o.x + 0.9, z: o.z }); run(0.1)
      expect(g.nearest()?.label, k).toBe('Поднять и сесть')
      g.use(); run(1)
      expect([g.saddle.on, abs(g.hero().g.rotation.x) < 0.01], k).toEqual([k, true])
      // Who sits down on it at home is asked where he wants to go. He only wants to ride on.
      if (g.panel.mode === 'map') g.panel.close(true)
      // At full speed into a big one: he flies, the big one stands.
      const c = g.saddle.body, [x, z] = lane(0.5, 12); Object.assign(c, { x, z, rot: PI * 1.5, v: 0 }); run(0.01)
      const big = g.spawn('heavy', x - 9, z, {}); big.x = x - 9; big.z = z
      s.hp = 100
      for (let i = 0; i < 140 && g.saddle.way === 'ride'; i++) { pull(PI * 1.5); g.update(STEP) }
      g.stick(0, 0)
      expect([g.saddle.way, s.hp < 100, big.hp > 0], k).toEqual(['fall', true, true])
      big.g.removeFromParent(); g.foes.length = 0; run(1.4)
    }
  }, 60000)

  it('takes small ones along in the car, which costs the car a little and him nothing, and a brute stops it', () => {
    mount('grom')
    const c = g.cars.sat.body, [x, z] = lane(1.2, 15, g.cars.grom.thing), from = () => { Object.assign(c, { x, z, rot: PI * 1.5, v: 0, w: 0, turn: 0 }); g.update(STEP) }
    const put = (kind: string, d: number) => { const f = g.spawn(kind, x - d, z, {}); f.x = x - d; f.z = z; return f }
    from()
    const small = [put('walker', 6), put('runner', 7.6), put('walker', 9)], kills = s.kills
    for (let i = 0; i < 75; i++) { pull(PI * 1.5); g.update(STEP) }
    expect([s.kills - kills, s.hp, s.grom.hp < 100, s.grom.hp > 92, small.every((f) => !g.foes.includes(f))]).toEqual([3, 100, true, true, true])
    g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
    from()
    const big = put('heavy', 9), was = s.grom.hp
    for (let i = 0; i < 90 && big.hp === big.spec.hp; i++) { pull(PI * 1.5); g.update(STEP) }
    expect([big.hp < big.spec.hp, abs(c.v) < 1, was - s.grom.hp > 5]).toEqual([true, true, true])
    // With the last of it the engine dies: he sits in it like in any other, and it stays where it is until somebody pushes it.
    s.grom.hp = 1
    g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
    from()
    const last = put('heavy', 7)
    for (let i = 0; i < 90 && s.grom.hp > 0; i++) { pull(PI * 1.5); g.update(STEP) }
    g.stick(0, 0)
    expect([s.grom.hp, g.cars.drives, s.riding, g.cars.sat?.way, last.hp > 0]).toEqual([0, false, '', 'sit', true])
    g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
    g.cars.out(); run(1)
    expect([g.cars.sat, cycle.grounded(s, 6)]).toEqual([null, 'broken'])
  }, 60000)

  it('rides through his own gates and through no wall beside them, and the car finds them open as well', () => {
    for (const k of ['bike', 'moto']) {
      yard(); mount(k)
      const [x, z] = lane(2.6, 13), c = at()
      // A fence across his way with two gates in it, side by side.
      const put = (t: string, dz: number) => { const b = { t, x: x - 6, z: z + dz, rot: PI / 2, hp: 400 } as any; s.built.push(b); return g.world.add(t, b.x, b.z, b.rot, { built: b }) }
      const drop = (o: any) => { s.built.splice(s.built.indexOf(o.built), 1); g.world.remove(o); o.g.removeFromParent() }
      const go = () => { Object.assign(c, { x, z, rot: PI * 1.5, v: 0, w: 0 }); g.update(STEP); let far = 0; for (let i = 0; i < 170 && abs(at().z - z) < 2.5 && far < 11; i++) { pull(PI * 1.5); empty(); g.update(STEP); far = max(far, x - at().x) } g.stick(0, 0); if (g.panel.mode) g.panel.close(true); return far }
      const sides = [put('wall', -3), put('wall', 3)], gates = [put('gate', -1), put('gate', 1)], car = g.cars.grom.thing, open = (o: any) => !g.world.blocked(o.x, o.z, 0.2, car, 0)
      expect([gates.map(open), sides.map(open)], k).toEqual([[true, true], [false, false]])
      expect(go(), k).toBeGreaterThan(9)
      gates.forEach(drop); sides.push(put('wall', -1), put('wall', 1))
      expect(go(), k).toBeLessThan(6)
      sides.forEach(drop)
    }
  }, 60000)

  it('stands under its roof again when he gets off before the garage, and anywhere else where he left it', () => {
    yard({ garage: true })
    const slot = { x: find('bike').x, z: find('bike').z }
    expect(roofed(slot)).toBe(true)
    mount('bike')
    run(3.4, 0.3)
    expect(inv.built(s, 'bike').loose).toBe(1)
    run(1.5); g.saddle.off(); run(1.2)
    const o = find('bike')
    expect(hypot(o.x - slot.x, o.z - slot.z)).toBeGreaterThan(4)
    again()
    expect(hypot(find('bike').x - o.x, find('bike').z - o.z)).toBeLessThan(0.01)
    // Back before the gate: he only gets off, the rest it does by itself.
    mount('bike')
    Object.assign(g.saddle.body, { x: 13.2, z: 3.4, rot: PI, v: 0 }); run(0.2)
    g.saddle.off(); run(2)
    expect(hypot(find('bike').x - slot.x, find('bike').z - slot.z)).toBeLessThan(0.02)
    expect([inv.built(s, 'bike').loose, g.saddle.tidy]).toEqual([undefined, false])
  }, 60000)

  it('takes him to the border and away, and whoever does not sit on it yet leaves on it all the same, from wherever he stands', async () => {
    // At the border on his feet: the map opens, and he is on his bicycle from there on.
    Object.assign(s, { x: 0, z: g.world.edge - 0.6 })
    run(1.4, 0)
    expect([g.panel.mode, g.saddle.on]).toEqual(['map', ''])
    g.panel.close(true)
    g.leave(3)
    expect(s.riding).toBe('bike')
    await there(3)
    expect([s.zone, g.saddle.on, s.riding, s.count['once:rode'], s.cycle.out]).toEqual([3, 'bike', 'bike', 1, true])
    // At home it stands where he had taken it from, should it ever come back without him.
    expect(roofed(inv.built(s, 'bike'))).toBe(true)
    // It has rolled in and stands free, not far from where one comes in.
    run(1.5)
    expect([g.saddle.body.v, hypot(s.x - g.world.start[0], s.z - g.world.start[1]) < 3.2]).toEqual([0, true])
    // He gets off and walks to another border. Nobody sends him back for it: the map opens, and it takes him home.
    g.saddle.off(); run(0.8)
    Object.assign(s, { x: 9, z: g.world.edge - 0.5 })
    run(1.2, 0)
    expect([g.panel.mode, [...document.querySelectorAll('.voice, #speech, #tip, #toast')].some((v) => /забуду|[Сс]ядьте/.test(v.textContent || ''))]).toEqual(['map', false])
    g.panel.close(true)
    g.leave(0)
    expect(s.riding).toBe('bike')
    await there(0)
    // At home he gets off by himself as soon as it stands.
    run(1.8)
    expect([s.zone, g.saddle.on, s.cycle.out, s.riding]).toEqual([0, '', false, ''])
    // What he has brought home is shown to him first.
    run(0.6)
    if (g.panel.mode) g.panel.close(true)
    // And on the saddle over the green border, as ever.
    yard(); mount('bike'); run(18, 0)
    expect([g.panel.mode, Math.abs(s.z) > g.world.edge, g.saddle.on]).toEqual(['map', true, 'bike'])
  }, 90000)

  it('behind it at the border he gets at its box: the map waits until he really walks away', async () => {
    g.leave(3); await there(3)
    run(1.5); g.saddle.off(); run(0.8)
    const o = find('bike'), e = g.world.edge + 0.9
    // It stands at the very edge, and its box is on the other side of the line.
    g.world.set(o, 0, e - 0.6, PI)
    Object.assign(s, { x: 0.3, z: e })
    run(0.6)
    expect([g.panel.mode, g.nearest()?.what]).toEqual([null, 'box'])
    run(1, 0)
    expect(g.panel.mode).toBe('map')
    g.panel.close(true)
  }, 60000)

  it('goes there and back with each of the three, with a full tank and over free roads without one', async () => {
    for (const [k, zone] of [['bike', 3], ['moto', 5], ['moto', 7], ['grom', 6], ['grom', 8]] as const) for (const fuel of [5, 0]) {
      yard({ fuel, roads: fuel ? freed(...ALL.filter((id) => id !== 'town' && id !== 'depot')) : freed(...ALL) })
      const cans = () => inv.sumOf(s.chest, 'fuel')
      mount(k)
      expect([on(), k + zone + fuel]).toEqual([k, k + zone + fuel])
      const want = !fuel || !['3', '5'].includes(String(zone)) ? 0 : k === 'moto' ? 1 : 0
      g.leave(zone); await there(zone)
      expect([s.zone, on(), cans()], k + zone).toEqual([zone, k, fuel - want])
      run(1)
      const q = at(), free = !g.world.blocked(q.x, q.z, 0.2, k === 'grom' ? g.cars.grom.thing : 'hero', 0)
      expect([free, g.world.inHouse(q.x, q.z, 0)], k + zone).toEqual([true, false])
      run(1.2, 2)
      g.leave(0); await there(0)
      run(3.2)
      // Off the bicycle and the motorcycle he gets by himself, in the car he sits in its room.
      expect([s.zone, on(), cans(), s.cycle.out, s.cycle.tank, s.grom.tank], k + zone).toEqual([0, k === 'grom' ? k : '', fuel - want, false, 0, 0])
      if (k === 'grom') { g.cars.out(); run(1.2); expect([homed(s) !== 0, roofed(g.cars.grom), s.riding]).toEqual([true, true, '']) }
    }
  }, 240000)

  it('after the car has broken down on the way "once more" is on foot, and what he has come on shows on the way home as well', async () => {
    yard({ roads: {} })
    mount('grom')
    g.travel(1); await until(() => !!g.runner || s.zone === 1)
    expect([g.runner.run.by, !!g.runner.run.feel.car]).toEqual(['grom', true])
    s.grom.hp = 0
    g.runner.end(false, 'again'); await until(() => !!g.runner && g.runner.run.by !== 'grom')
    expect([g.runner.run.by, !!g.runner.run.feel.engine]).toEqual(['foot', false])
    g.runner.end(false, 'quit'); await until(() => !g.runner && !g.paused)
    expect([s.zone, s.riding, cycle.grounded(s, 1)]).toEqual([0, '', ''])
    // There and back over free roads: from behind the wheel, both times.
    for (const [k, feel] of [['grom', 'car'], ['moto', 'engine']]) {
      yard(); mount(k)
      for (const to of [1, 0]) {
        g.travel(to); await until(() => !!g.runner)
        expect([g.runner.run.by, !!g.runner.run.feel[feel], g.runner.run.tour], k + to).toEqual([k, true, true])
        g.runner.act('skip'); await until(() => s.zone === to && !g.paused)
        run(1.4)
      }
    }
  }, 120000)

  it('throws away no drawing that is there only once, and its lamps leave nothing behind', () => {
    s.bag[0] = inv.make('plan'); s.bag[1] = inv.make('stone')
    g.panel.open('bag')
    const tap = (q: string) => { const e = document.querySelector(q) as HTMLElement; e?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })) }
    for (const i of [0, 1]) { g.panel.pick?.('bag', i); tap('[data-slot="bag:' + i + '"]'); tap('[data-op=trash]'); tap('[data-op=trash]') }
    expect(s.bag[0]?.k).toBe('plan')
    g.panel.close(true)
    mount('grom')
    const long = () => { const b = new Box3().setFromObject(g.cars.grom.model); return b.max.distanceTo(b.min) }
    g.cars.lamps?.(); run(0.5); g.cars.grom.lit = false; run(1.5)
    g.cars.out(); run(1.5)
    expect(long()).toBeLessThan(6.5)
  }, 60000)

  it('the car that is wedged between trunks slips out to where there is room, and never before he has pulled for a moment', () => {
    yard({ garage: true })
    mount('grom')
    run(3, Math.PI)
    const c = g.cars.grom, real = g.world.blocked, { hw, hd } = c.m
    // One trunk at every corner and one before and behind it: no way to turn, none to go.
    const posts = [[-1, 0.7], [1, 0.7], [-1, -0.7], [1, -0.7], [0, 1], [0, -1]].map(([u, v]) => (drive as any).spot(c, u ? u * (hw + 0.14) : 0, u ? v * hd : v * (hd + 0.14)))
    g.world.blocked = (x: number, z: number, r: number, ...more: any[]) => posts.some((p: any) => hypot(x - p.x, z - p.z) < 0.1 + r) || real.call(g.world, x, z, r, ...more)
    try {
      const from = { x: c.x, z: c.z }, gone = () => hypot(c.x - from.x, c.z - from.z)
      run(1.8, c.rot + 1.2)
      const before = gone()
      for (let i = 0; i < 7; i++) run(1.5, c.rot + 1.2)
      expect([before < 0.45, gone() > 1], [before, gone()].join()).toEqual([true, true])
      expect(g.world.blocked(c.x, c.z, 0.3, c.thing, 0)).toBe(false)
    } finally { g.world.blocked = real }
  }, 60000)

  it('never ends in a wall for good, never leaves the world, never gets into a house: at home and in every place', async () => {
    const drives = async (zone: number, k: string, other = 0) => {
      const log: string[] = []
      yard({ garage: true })
      s.riding = k
      if (zone) { g.leave(zone); await there(zone) } else { s.riding = ''; mount(k) }
      if (on() !== k) { log.push([zone, k, 'does not sit on it'].join(' ')); return log }
      const r = dice(zone * 31 + k.length * 7 + 5 + other), edge = g.world.edge, skip = () => (k === 'grom' ? g.cars.grom.thing : 'hero')
      let a = r() * 7, left = 0, stood = 0, worst = 0, far = 0, ran = 0
      for (let t = 0; t < 28; t += STEP) {
        ran = t
        if ((left -= STEP) < 0) { a = r() * 7; left = 0.5 + r() * 2 }
        // Away from the border before the map opens.
        const q = at(); if (max(abs(q.x), abs(q.z)) > edge - 4) a = Math.atan2(-q.x, -q.z)
        const was = { x: q.x, z: q.z, rot: q.rot }
        empty(); pull(a); g.update(STEP)
        // Rolled over the border after all: then it is the map, and nothing else.
        if (g.panel.mode) { if (g.panel.mode !== 'map') log.push([zone, k, 'window ' + g.panel.mode].join(' ')); g.panel.close(true); break }
        const p = at()
        if (!p) { log.push([zone, k, 'thrown off'].join(' ')); break }
        if (g.world.inHouse(p.x, p.z, 0) && !(!zone && roofed(p))) log.push([zone, k, 'in a house', p.x.toFixed(1), p.z.toFixed(1)].join(' '))
        if (max(abs(p.x), abs(p.z)) > edge + 1.3) log.push([zone, k, 'out of the world', p.x.toFixed(1), p.z.toFixed(1)].join(' '))
        if (t > 4 && g.world.blocked(p.x, p.z, 0.1, skip(), 0)) log.push([zone, k, 'in something', p.x.toFixed(1), p.z.toFixed(1), t.toFixed(1)].join(' '))
        const d = hypot(p.x - was.x, p.z - was.z); far += d
        stood = d > 0.003 || abs(drive.around(p.rot - was.rot)) > 0.002 ? 0 : stood + STEP
        worst = max(worst, stood)
      }
      g.stick(0, 0)
      if (worst > (k === 'grom' ? 6 : 3)) log.push([zone, k, 'held for', worst.toFixed(1)].join(' '))
      // At home he comes out of the garage first, between walls.
      // The bicycle is slow out there, and every wood is another one.
      if (far < (!zone ? 18 : k === 'bike' ? 20 : 27) && ran > 18) log.push([zone, k, 'hardly moves', far.toFixed(0)].join(' '))
      s.riding = on() || s.riding
      if (s.zone) { g.travel(0); await there(0) }
      return log
    }
    const log: string[] = []
    for (const zone of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) for (const k of ['bike', 'moto', 'grom']) {
      if ((cycle as any).RANGE[k] < (cycle as any).farOf(zone)) continue
      let bad = await drives(zone, k)
      // Every wood is another one, and once in many he sits between two trunks for a while or turns on the spot. At home it is a free corner of
      // the garage these dice keep him in: there he gets others. Twice in a row it is no chance.
      if (bad.length && bad.every((v) => / held for | hardly moves /.test(v)) && (isWild(zone) || !zone)) bad = await drives(zone, k, zone ? 0 : 101)
      log.push(...bad)
    }
    expect([...new Set(log)].slice(0, 12)).toEqual([])
  }, 400000)
})
