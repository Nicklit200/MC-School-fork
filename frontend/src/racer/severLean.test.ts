import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

// The bicycle has no stand: it leans against a wall of his house, under a poor little lean-to as long as he has no garage, later against the
// boards of the shed and the wall of the garage. Here is the yard: on no level of any part of the house it is in anybody's way, he gets to
// it and sits on it, older games find it there, and what he sees is what he has put on. The large picture: severRig.test.ts. Only the
// renderer is made of paper.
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
  Object.assign(window, { innerWidth: 734, innerHeight: 373 })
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
// The house is drawn with pictures from a file, and nobody loads them here.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))
// @ts-ignore: three comes without types
import { Box3, Group, Scene, Vector3 } from 'three'
// @ts-ignore: plain JS game module
import { createWorld } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as E from '../../sever/estate.js'
// @ts-ignore: plain JS game module
import * as bay from '../../sever/bay.js'
// @ts-ignore: plain JS game module
import * as lean from '../../sever/lean.js'
// @ts-ignore: plain JS game module
import * as rig from '../../sever/rig.js'
// @ts-ignore: plain JS game module
import { resting } from '../../sever/mounts.js'
// @ts-ignore: plain JS game module
import { look, rigged } from '../../sever/rigstand.js'
// @ts-ignore: plain JS game module
import { createScaffold } from '../../sever/scaffold.js'
// @ts-ignore: plain JS game module
import { ARRIVE, CHAMBERS, NOOKS, PASSAGES, PORT, SHEDS, TERRACE, VERANDA, WINGS, inside, passages } from '../../sever/plot.js'
// @ts-ignore: plain JS game module
import { FOLK } from '../../sever/data.js'

// The machine of the checks is a slow one.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

type Estate = Record<string, number>
const ALL = Object.keys(FOLK), D = 180 / Math.PI, bike = (more: object = {}) => ({ t: 'bike', x: 0, z: 0, rot: 0, store: Array(15).fill(null), ...more }) as any
// A yard as far as e says. site: what is being built in it just now. built: what stands in it besides.
function yard(e: Estate, site?: { id: string; to: number }, built: any[] = [bike()]) {
  const s = Object.assign(inv.fresh(), { zone: 0, folk: Object.fromEntries(ALL.map((k) => [k, { x: 0, z: 9, t: 0 }])), town: { at: 1 }, estate: { ...E.START, ...e }, built: [...built] }) as any
  if (site) s.site = { ...site, all: 100, t: 50, hand: 0, at: 1 }
  E.sync(s)
  const w = createWorld(new Group(), s, true) as any
  if (site) (createScaffold({ s, scene: new Scene(), play() {}, burst() {}, puff() {}, near: () => 0, cost: (i: string, l: number) => E.PARTS[i].levels[l - 1].cost, get world() { return w } }) as any).enter()
  for (const o of w.objects) if (o.rig) o.r = 0
  return { s, w, b: s.built.find((v: any) => v.t === 'bike'), o: w.objects.find((v: any) => v.t === 'bike') }
}
const named = (e: Estate, site?: { id: string; to: number }) => Object.entries(e).filter(([, v]) => v).map(([k, v]) => k + v).join(' ') + (site ? ' site ' + site.id + site.to : '')
// House, kitchen and garage on every level, and the other wings somewhere in between.
const MIX = [0, 1, 2, 3].flatMap((house) => [0, 1, 2].flatMap((kitchen) => [0, 1, 2, 3].map((garage, i) => ({ house, kitchen, garage, workshop: [1, 2, 3, 5][(i + house) % 4], store: [0, 1, 2, 4][(i + kitchen) % 4], carpentry: [0, 1, 2, 3][(house + kitchen + i) % 4], smeltery: [2, 0, 1, 3][(house + i) % 4] }))))
// The ground it takes: from the wall to the pedal on his side, and from tyre to tyre.
const ground = (w: any) => [w.face - 0.1, w.at[1] - 1.05, w.face + 0.72, w.at[1] + 1.03]
const meets = (a: number[], b: number[], m = 0) => a[0] < b[2] + m && a[2] > b[0] - m && a[1] < b[3] + m && a[3] > b[1] - m

describe('Sever lean: how it rests', () => {
  const STATES = [0, 1, 2].flatMap((wheel) => [0, 1].flatMap((bar) => [0, 1].flatMap((seat) => [0, 1].map((carrier) => ({ wheel, bar, seat, carrier })))))
  it('touches the wall in two places with whatever it has, one before and one behind its weight, and never goes into it', () => {
    for (const on of [...STATES, { wheel: 2, bar: 1, seat: 1, carrier: 1, trunk: 1 }]) {
      const q = lean.rest(on), f = lean.feelers(on), near = f.filter((p: any) => p.far < 0.006), name = JSON.stringify(on)
      expect([name, Math.min(...f.map((p: any) => p.far)) > -0.002]).toEqual([name, true])
      expect([name, near.some((p: any) => p.z < -0.08), near.some((p: any) => p.z > -0.08)]).toEqual([name, true, true])
      // Six to nine degrees, the front wheel turned towards the wall a little, and nowhere askew by more than a quarter of a right angle.
      expect([name, q.tilt * D > 6 && q.tilt * D < 9, q.turn * D > 5 && q.turn * D < 38, Math.abs(q.yaw * D) < 23]).toEqual([name, true, true, true])
      // What has wheels stands on them.
      const low = (n: string) => Math.min(...f.filter((p: any) => p.name === n).map((p: any) => p.y))
      if (on.wheel > 0) expect(Math.abs(low('rear')), name + ' rear').toBeLessThan(0.005)
      if (on.wheel > 1) expect(Math.abs(low('fore')), name + ' fore').toBeLessThan(0.005)
    }
  })
  it('lies there with its saddle and with one grip, as soon as it has both', () => {
    const near = (on: object, n: string) => Math.min(...lean.feelers(on).filter((p: any) => p.name === n).map((p: any) => p.far))
    for (const wheel of [0, 1, 2]) for (const n of ['seat', 'grip']) expect([wheel, n, near({ wheel, bar: 1, seat: 1 }, n) < 0.006]).toEqual([wheel, n, true])
    // The box of boards is wider than the saddle: then that lies against the wall, and the grip still does.
    for (const n of ['box', 'grip']) expect([n, near({ wheel: 2, bar: 1, seat: 1, carrier: 1 }, n) < 0.003]).toEqual([n, true])
  })
  it('is the same bicycle in the yard: nothing of it sticks in the wall or in the ground', () => {
    for (const grade of [0, 1]) {
      const g = resting(grade, 0.33)
      g.updateMatrixWorld(true)
      const box = new Box3().setFromObject(g, true)
      // Its wall is at x 0.33, and the rail stands out a hand's breadth from it.
      expect([grade, box.max.x < 0.33 + 0.03, box.max.x > 0.33 - 0.03, box.min.y > -0.02, box.min.y < 0.02]).toEqual([grade, true, true, true, true])
    }
  })
})

describe('Sever lean: where it stands', () => {
  it('leans against a real wall, and on no level of any part it is in the way', () => {
    const bad: string[] = []
    for (const e of MIX) {
      const { s, w, b, o } = yard(e), name = named(e), q = bay.wallOf(s), at = ground(q), say = (t: string) => bad.push(name + ': ' + t)
      if (q.level !== Math.min(3, e.garage) || b.x !== q.at[0] || b.z !== q.at[1] || !o.leans) say('not at its place')
      // A wall stands behind it from one end to the other: no door in it, no window, no gap.
      for (let z = at[1] + 0.08; z < at[3] - 0.05; z += 0.1) if (!w.blocked(q.face - 0.13, z, 0.02, 'hero')) { say('no wall at ' + z.toFixed(1)); break }
      for (const d of w.place.doors) if (!d.l && Math.abs(d.x - q.face) < 0.5 && Math.abs(d.z - q.at[1]) < 1 + d.w / 2) say('a door at ' + d.z)
      for (const v of w.place.W.walls) if (v.see && !v.l && Math.abs(v.x - q.face) < 0.5 && Math.abs(v.z - q.at[1]) < 1.02 + v.hd) say('a window at ' + v.z)
      // Nobody has built or will build there, unless it goes away with that: no wing but the one it stands at, no passage, nothing before the house.
      const own = q.id === 'house' ? 'kitchen' : 'garage', ways = passages(e).map((k: string) => PASSAGES[k])
      for (const [k, r] of [...Object.entries(WINGS).filter(([k]) => e[k as keyof typeof e] > 0 || (k !== own)), ...ways.map((r: number[]) => ['way', r]), ['port', PORT], ...(e.house > 1 ? [['veranda', VERANDA]] : []), ...(e.kitchen > 1 ? [['terrace', TERRACE]] : [])] as [string, number[]][]) if (k !== 'garage' && meets([at[0] + 0.25, ...at.slice(1)], r)) say('stands in ' + k)
      if (q.level === 1 && !inside(b.x, b.z, SHEDS.garage)) say('not under its roof')
      // He gets to it, and everybody else gets everywhere he got to before.
      const beside = { x: q.face + 1.15, z: q.at[1] }
      if (w.blocked(beside.x, beside.z, 0.28, 'hero') || !w.joined({ x: ARRIVE[0], z: ARRIVE[1] }, beside, 'hero')) say('he does not get there')
      if (w.lost({ x: b.x, z: b.z, hw: o.hw, hd: o.hd }, 'hero') > 30) say('cuts something off')
      for (const k of ALL) { const [x, z] = E.homeOf(s, k).spot; if (!w.joined({ x: ARRIVE[0], z: ARRIVE[1] }, { x, z }, 'foe')) say(k + ' does not get home') }
      // From his camera, in the south east, the wall is behind it: on that side nothing stands before it that does not sink for him.
      if (q.level < 2) for (let u = 0.5; u < 2.2; u += 0.1) { const x = b.x + Math.sin(0.62) * u, z = b.z + Math.cos(0.62) * u, v = w.place.near(x, z, false, 0); if (v) { say('hidden by something at ' + [x, z].map((n) => n.toFixed(1))); break } }
    }
    expect(bad).toEqual([])
  })

  it('moves with the house: from the house to the kitchen, into the shed and into the garage, and the lean-to is gone with the first garage', () => {
    const s = yard({ house: 1, workshop: 1 }).s, at = () => { E.sync(s); const b = s.built.find((v: any) => v.t === 'bike'); return [bay.wallOf(s).id, !!bay.nookOf(s), b.x, b.z] }
    expect(at()).toEqual(['house', true, 5.52, -5.1])
    // From the first day on which the kitchen is being built the lean-to stands at its corner.
    s.site = { id: 'kitchen', to: 1, all: 100, t: 1, hand: 0, at: 1 }
    expect(at()).toEqual(['kitchen', true, 11.52, -5.1])
    delete s.site; s.estate.kitchen = 1
    expect(at()).toEqual(['kitchen', true, 11.52, -5.1])
    s.site = { id: 'garage', to: 1, all: 100, t: 1, hand: 0, at: 1 }
    expect(at().slice(0, 2)).toEqual(['kitchen', true])
    delete s.site; s.estate.garage = 1
    expect(at()).toEqual(['shed', false, 11.56, -1.45])
    s.estate.garage = 2
    expect(at()).toEqual(['garage', false, 11.52, 0.45])
    s.estate.garage = 3
    expect(at()).toEqual(['garage', false, 11.52, 0.45])
  })

  it('shows what the wall is made of, as far as the house is', () => {
    const skin = (e: Estate) => bay.wallOf(yard(e).s).skin
    expect([0, 1, 2, 3].map((house) => skin({ house }))).toEqual(['old', 'mended', 'strong', 'modern'])
    expect([1, 2].map((kitchen) => skin({ house: 3, kitchen }))).toEqual(['mended', 'strong'])
    expect([1, 2, 3].map((garage) => skin({ house: 1, garage }))).toEqual(['boards', 'steel', 'steel'])
  })

  it('is in nobody’s way either while something is being built: no scaffolding, no heap and no trestle stands in the lean-to', () => {
    for (const [e, site] of [[{ house: 0 }, { id: 'house', to: 1 }], [{ house: 1, workshop: 1 }, { id: 'house', to: 2 }], [{ house: 2, workshop: 1 }, { id: 'house', to: 3 }], [{ house: 1, workshop: 1 }, { id: 'kitchen', to: 1 }], [{ house: 1, workshop: 1, kitchen: 1 }, { id: 'kitchen', to: 2 }], [{ house: 1, workshop: 1, kitchen: 1 }, { id: 'garage', to: 1 }], [{ house: 1, workshop: 1 }, { id: 'garage', to: 1 }], [{ house: 1, garage: 1 }, { id: 'garage', to: 2 }], [{ house: 1, garage: 2 }, { id: 'garage', to: 3 }]] as [Estate, { id: string; to: number }][]) {
      const { s, w, b } = yard(e, site), name = named(e, site), nook = bay.nookOf(s), q = bay.wallOf(s), at = nook || ground(q)
      for (const o of w.objects) if (['site', 'heap'].includes(o.t)) expect([name, o.t, inside(o.x, o.z, at as never, 0.3)]).toEqual([name, o.t, false])
      expect([name, w.joined({ x: ARRIVE[0], z: ARRIVE[1] }, { x: q.face + 1.15, z: b.z }, 'hero')]).toEqual([name, true])
    }
  })

  it('has the lean-to from the first minute, before there is a bench or a bicycle', () => {
    const { w } = yard({}, undefined, []), names = (v: any) => v.place.W.houses.map((h: any) => h.id)
    expect(names(w)).toContain('nook')
    // Its two posts are all that stands there.
    const [x0, z0, , z1] = NOOKS.house, mid = (z0 + z1) / 2
    expect([w.blocked(x0 + 0.75, mid, 0.5, 'hero'), w.blocked(x0 + 1.22, z0 + 0.12, 0.05, 'hero'), w.blocked(x0 + 1.22, z1 - 0.12, 0.05, 'hero')]).toEqual([false, true, true])
    expect(names(yard({ house: 1, garage: 1 }, undefined, []).w)).not.toContain('nook')
    // Whoever lives in the kitchen wing sleeps behind another wall.
    expect(meets(NOOKS.kitchen, CHAMBERS.farmer.r)).toBe(false)
  })
})

describe('Sever lean: what one sees of it', () => {
  const parts = (g: any) => { let n = 0; g.traverse((m: any) => { if (m.isMesh) n += m.geometry.attributes.position.count }); return n }
  const state = (book: Record<string, number>) => Object.assign(inv.fresh(), { estate: { ...E.START, house: 1, workshop: 1 }, built: [{ t: 'bench', x: 0, z: 0, rot: 0 }], rig: { bike: book } }) as any
  it('shows every single thing he has put on, and nothing else', () => {
    const book: Record<string, number> = {}
    let was = parts(rigged(state(book), 'bike')), key = look(state(book), 'bike')
    // The crate waits there from the first day.
    expect(was).toBeGreaterThan(100)
    for (const [p, n] of [['bikeframe', 1], ['wheel', 1], ['wheel', 2], ['chain', 1], ['bikebar', 1], ['bikeseat', 1], ['pedals', 1], ['carrier', 1], ['tape', 10], ['ingot', 1], ['ingot', 2], ['ingot', 3], ['ingot', 4]] as [string, number][]) {
      book[p] = n
      const now = parts(rigged(state(book), 'bike'))
      expect([p, n, now > was, look(state(book), 'bike') !== key]).toEqual([p, n, true, true])
      was = now; key = look(state(book), 'bike')
    }
  })
  it('stands on the crate with its bare frame, and on its wheels as soon as it has both: then the crate stands beside it', () => {
    const under = (wheel: number) => rig.needs('bike') && (rigged(state({ bikeframe: 1, ...(wheel ? { wheel } : {}) }), 'bike', 0.33) as any), box = (g: any) => new Box3().setFromObject(g.children[0], true), frame = (g: any) => new Box3().setFromObject(g.children[1], true)
    for (const wheel of [0, 1, 2]) {
      const g = under(wheel), c = box(g), f = frame(g), mid = c.getCenter(new Vector3())
      // On the ground stands the crate, or the tyre.
      expect([wheel, Math.abs(c.min.y) < 0.03, c.max.y > 0.35 && c.max.y < 0.4, wheel ? Math.abs(f.min.y) < 0.02 : f.min.y > 0.33]).toEqual([wheel, true, true, true])
      expect([wheel, wheel < 2 ? Math.abs(mid.z + 0.05) < 0.08 && mid.x < 0.33 : mid.z > 1.2]).toEqual([wheel, true])
    }
  })
})

describe('Sever lean: games from before', () => {
  const old = (more: object) => inv.restore(JSON.stringify(Object.assign(inv.fresh(), { zone: 0, folk: {}, ...more })), null) as any, own = (s: any) => s.built.find((b: any) => b.t === 'bike')
  it('find it at its wall, with everything that lies in it', () => {
    const store = [{ k: 'iron', n: 6 }, ...Array(14).fill(null)]
    // Without a garage it stood in the open yard, with one in the middle of it.
    for (const [estate, at, to] of [[{ house: 1, workshop: 1 }, [9.5, 3, 0], [5.52, -5.1]], [{ house: 1, workshop: 1, garage: 1 }, [12, -2.6, 0], [11.56, -1.45]], [{ house: 2, workshop: 2, garage: 2, kitchen: 1 }, [11.8, 1.9, 0], [11.52, 0.45]], [{ house: 1, kitchen: 1 }, [-3, 9, 1], [11.52, -5.1]]] as [Estate, number[], number[]][]) {
      const s = old({ estate: { ...E.START, ...estate }, built: [{ t: 'bike', x: at[0], z: at[1], rot: at[2], store }] })
      expect([own(s).x, own(s).z, own(s).loose, own(s).store[0]]).toEqual([...to, undefined, { k: 'iron', n: 6 }])
      // Once and for all: a second look changes nothing.
      expect(JSON.stringify(inv.restore(JSON.stringify(s), null))).toBe(JSON.stringify(s))
    }
  })
  it('and where he has left it, if he has left it somewhere: there it stands free, on its own two legs', () => {
    const s = old({ estate: { ...E.START, house: 1, garage: 1 }, built: [bike({ x: 2, z: 9, rot: 1, loose: 1 })] }), w = createWorld(new Group(), s, true) as any, o = w.objects.find((v: any) => v.t === 'bike')
    expect([own(s).x, own(s).z, own(s).loose, o.leans, o.x]).toEqual([2, 9, 1, undefined, 2])
    // Upright, and as low as its wheels and its feet: what leans hangs tilted in a group of its own.
    const up = new Box3().setFromObject(o.g, true)
    expect([o.g.children.every((m: any) => m.isMesh), o.g.rotation.z, up.min.y > -0.02, up.min.y < 0.02, resting(0, 0.33).children[0].rotation.z < -0.1]).toEqual([true, 0, true, true, true])
  })
})

describe('Sever lean in the game', () => {
  let g: any, s: any
  const DT = 1 / 30, empty = () => { g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()) }, own = () => g.world.objects.find((o: any) => o.t === 'bike'), book = () => s.built.find((b: any) => b.t === 'bike')
  const run = (seconds: number, until: () => boolean = () => false) => { for (let t = 0; t < seconds - 1e-9; t += DT) { empty(); g.update(DT); g.animate(DT); if (until()) return true } return false }
  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const play = await import('../../sever/game.js')
    await play.ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  }, 60000)
  beforeEach(() => { if (g.rigs.on) g.rigs.close(); if (g.panel.mode) g.panel.close(true) })
  const begin = (e: Estate, built: any[] = [bike()]) => {
    Object.assign(s, { zone: 0, l: 0, hp: 100, food: 100, water: 100, wave: 0, rig: {}, pin: null, folk: {}, riding: '', estate: { ...E.START, ...e }, built: [...built], ruins: [], x: ARRIVE[0], z: ARRIVE[1] })
    delete s.site
    Object.assign(s.count, { 'equip:weapon': 1, kill: 9, 'kill:home': 1, house: 1, 'once:gate': 1, 'open:chest': 1, 'open:truck': 1, 'once:saddle': 1 })
    E.sync(s)
    g.load()
    empty()
    document.querySelectorAll('.brought').forEach((v) => v.remove())
  }
  // The stick, so that he goes in this direction of the world.
  const pull = (x: number, z: number) => { const C = Math.cos(0.62), N = Math.sin(0.62); g.stick(x * C - z * N, x * N + z * C) }

  it.each([[{ house: 1, workshop: 1 }], [{ house: 2, workshop: 2, kitchen: 1 }], [{ house: 1, workshop: 1, garage: 1 }], [{ house: 2, workshop: 2, kitchen: 2, garage: 2 }], [{ house: 3, workshop: 3, kitchen: 2, garage: 3 }]] as [Estate][])('he walks to it, takes it from the wall and rides away, and brings it back: %o', (e) => {
    begin(e)
    const q = bay.wallOf(s), o = own()
    expect([o.leans?.id, o.housed]).toEqual([q.id, true])
    // By the ways of the game.
    const way = g.world.path(s, { x: q.face + 1.1, z: q.at[1], l: 0 })
    expect(way.length).toBeGreaterThan(1)
    const end = way.at(-1)
    expect(Math.hypot(end.x - q.face - 1.1, end.z - q.at[1])).toBeLessThan(1.6)
    Object.assign(s, { x: q.face + 1.1, z: q.at[1] }); g.face(-Math.PI / 2)
    const h = g.nearest()
    expect([h?.t, h?.label]).toEqual(['saddle', 'Сесть на велосипед'])
    g.use(h)
    run(1)
    // The map opens as soon as he sits on it. He closes it: today he only rides about.
    expect([s.riding, book().loose, g.panel.mode]).toEqual(['bike', undefined, 'map'])
    g.panel.close(true)
    // Out into the open, whichever way he pulls first: to the east, and round to the south.
    const from = [s.x, s.z], far = () => Math.hypot(s.x - from[0], s.z - from[1])
    pull(1, 0.1)
    expect([run(9, () => far() > 1.6), book().loose]).toEqual([true, 1])
    pull(0, 0)
    // He gets off so near to its place that it is rolled home by itself, and falls against its wall again.
    document.querySelector<HTMLElement>('#ridebar [data-c="out"]')!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    run(3)
    const left = own()
    expect([s.riding, left.leans?.id, left.g.rotation.z, book().x, book().z, book().loose]).toEqual(['', q.id, 0, q.at[0], q.at[1], undefined])
  })

  it('leans against its wall again when he gets off near it, and stays where he leaves it far away', () => {
    begin({ house: 1, workshop: 1 })
    const q = bay.wallOf(s)
    Object.assign(s, { x: q.face + 1.1, z: q.at[1] }); g.face(-Math.PI / 2)
    g.use(g.nearest())
    run(1)
    g.panel.close(true)
    expect(s.riding).toBe('bike')
    const off = () => document.querySelector<HTMLElement>('#ridebar [data-c="out"]')!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    off()
    run(2.5)
    expect([s.riding, own().leans?.id, book().x, book().z, book().loose, own().g.rotation.z]).toEqual(['', 'house', q.at[0], q.at[1], undefined, 0])
    // And far away from it, in the middle of the yard.
    Object.assign(s, { x: q.face + 1.1, z: q.at[1] }); g.face(-Math.PI / 2)
    g.use(g.nearest())
    run(1)
    g.panel.close(true)
    pull(0.4, 1)
    expect(run(14, () => s.z > 3)).toBe(true)
    pull(0, 0)
    run(1)
    off()
    run(1.6)
    expect([s.riding, own().leans, book().loose]).toEqual(['', undefined, 1])
    const [x, z] = [book().x, book().z]
    // After a new start of the page it is still there.
    g.load()
    expect([own().x, own().z, own().leans]).toEqual([x, z, undefined])
  })

  it('shows in the large picture what leans in the yard, and the other way round', () => {
    for (const e of [{ house: 1, workshop: 1 }, { house: 1, workshop: 1, garage: 1 }, { house: 2, workshop: 1, garage: 2 }] as Estate[]) {
      begin(e, [])
      s.rig = { bike: { bikeframe: 1, wheel: 1, bikebar: 1, bolts: 2, tape: 3 } }
      s.chest = [{ k: 'wheel', n: 1 }, ...Array(9).fill(null)]
      g.changed()
      const rack = () => g.world.objects.find((o: any) => o.t === 'rig' && o.k === 'bike'), key = rack().key
      expect([rack().x, rack().z]).toEqual(bay.wallOf(s).at.slice(0, 2))
      g.rigs.open('bike')
      const now = g.rigs.now
      expect([now.hall.level, now.hall.wall.id]).toEqual([e.garage || 0, bay.wallOf(s).id])
      for (const q of now.pieces) expect([q.k + q.n, q.real.visible]).toEqual([q.k + q.n, q.n <= rig.on(s, 'bike', q.k)])
      // Both of them rest in the same way.
      const pose = lean.rest({ wheel: 1, bar: 1, seat: 0, carrier: 0 })
      expect([now.lean.now.yaw, now.lean.now.gap, now.lean.now.turn]).toEqual([pose.yaw, pose.gap, pose.turn])
      rig.put(s, 'bike', 'wheel')
      g.rigs.close()
      g.changed()
      expect(rack().key).not.toBe(key)
      s.rig = {}
      g.changed()
    }
  })
})
