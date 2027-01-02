// Loading on the road: on foot before his own eyes, and out of the window of the car, it is the same rule as in the yard. First the rule without a picture, then the
// real run with real thumbs: how long it is silent, the line, the word over it and the ring, what breaks it off, and the second gun.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: comes without types
import * as T from 'three'
// @ts-ignore: plain JS game module
import { ITEMS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { createEyes } from '../../sever/guneyes.js'
// @ts-ignore: plain JS game module
import { HOLD } from '../../sever/gunmoves.js'
// @ts-ignore: plain JS game module
import { roadSure } from '../../sever/guns.js'
// @ts-ignore: plain JS game module
import * as MAG from '../../sever/magazine.js'
// @ts-ignore: plain JS game module
import { ROADS, RUN, startRun, stepRun } from '../../sever/roads.js'
// @ts-ignore: plain JS game module
import { KINDS, robot } from '../../sever/tools/robot.js'
// @ts-ignore: plain JS game module
import { createRunner } from '../../sever/runner.js'
// @ts-ignore: plain JS game module
import { hasty } from '../../sever/skills.js'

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
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} render() {} compile() {} initTexture() {} getRenderTarget() { return null } setRenderTarget() {}
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})

const make = (k: string, ...mods: string[]) => ({ k, n: 1, w: 900, ...(mods.length ? { mods } : {}) })
// Somebody who always stands there and never gets him.
const dummy = (run: any, x = 0.4, away = 9) => { const f = { id: 'd' + run.foes.length, n: 0, look: 'walker', do: 'stand', x, z: run.m + away, side: 1, vx: 0, state: 'seen', hit: false, aim: null, t: 0, r: 0.1, v: 1, wake: 0, deaf: true, turn: 0, closes: false, loud: false, close: false, gone: false, least: 9, fell: 0, from: 0, wide: 0, start: 0 } as any; run.foes.push(f); run.near.push(f); return f }

describe('Sever road: what is in his gun', () => {
  // A road with nobody on it but the one he shoots at, and a gun whose every shot goes past.
  const ready = (o: any, s: object = {}) => {
    const run = Object.assign(startRun({}, ROADS.bor, false, 5, { rate: ITEMS[o.k].rate, aim: () => 0, hp: 50, knife: 1 }) as any, { next: Infinity, foes: [], near: [], things: [] })
    run.loads = MAG.createLoader(); run.loads.take(o, MAG.fillOf(s, o))
    const f = dummy(run)
    return { run, f, at: [] as number[], step(sec: number, input: any = {}) { const log: string[] = []; for (let t = 0; t < sec - 1e-9; t += RUN.step) { f.z = run.m + 9; f.state = 'seen'; for (const e of stepRun(run, { shoot: f.id, armed: 99, ...input })) { log.push(e.t); if (e.t === 'miss') this.at.push(run.t) } } return log } }
  }
  it('so many shots and no more, then it is silent for as long as it takes him, and he goes on by himself', () => {
    for (const k of ['pistol', 'smg', 'shotgun', 'rifle', 'carbine', 'crossbow', 'zipgun']) {
      const { mag, rate, fill } = ITEMS[k], q = ready(make(k))
      q.step(mag * rate + fill + rate * 2 + 1)
      const gaps = q.at.slice(1).map((v, i) => v - q.at[i])
      for (let i = 0; i < mag - 1; i++) expect(gaps[i], k + ' ' + i).toBeLessThan(rate + 2 * RUN.step)
      expect(Math.abs(gaps[mag - 1] - Math.max(rate, MAG.SETTLE + fill)), k).toBeLessThan(3 * RUN.step)
    }
  })
  it('twice as many with the larger magazine, and sooner with quick hands', () => {
    const q = ready(make('pistol', 'bigmag')); q.step(24 * 0.37 + 2); const gaps = q.at.slice(1).map((v, i) => v - q.at[i])
    expect([gaps.findIndex((v) => v > 0.8), q.at.length > 24]).toEqual([23, true])
    const s = { skills: { hands: 5 } }, fast = ready(make('rifle'), s); fast.step(8)
    const gap = Math.max(...fast.at.slice(1).map((v, i) => v - fast.at[i]))
    expect(Math.abs(gap - (MAG.SETTLE + 1.5 * (1 - hasty(s))))).toBeLessThan(3 * RUN.step); expect(hasty(s)).toBeGreaterThan(0.1)
  })
  it('a bandage, a grip and another gun in his hand break it off, and nothing is lost by that', () => {
    const q = ready(make('shotgun')), { run } = q
    q.step(1.1); q.step(0.7); expect([q.at.length, run.loads.share > 0.3]).toEqual([2, true])
    q.step(0.1, { shoot: null, heal: 20, long: 0.5 }); expect([run.loads.share, run.loads.left, !!run.cure]).toEqual([null, 0, true])
    q.step(0.5, { shoot: null }); expect(run.cure).toBe(null); q.step(0.6, { shoot: null }); expect(run.loads.share).toBeGreaterThan(0)
    run.held = { id: q.f.id, t: 0 }; q.step(0.1, { shoot: null }); expect([run.loads.share, run.loads.left]).toEqual([null, 0])
    q.step(0.05, { stab: true, shoot: null }); expect(run.held).toBe(null)
    q.step(1.6, { shoot: null }); expect(run.loads.left).toBe(2)
    // Another one comes to the front: as long as it is on its way it is not loaded, and the first one stays as it was.
    const a = run.loads.o, b = make('rifle'); run.loads.fired(); MAG.spendOne(b)
    run.draws = 0.8; run.loads.take(b, 1.5); q.step(0.7, { shoot: null }); expect([run.loads.share, MAG.shotsIn(a), MAG.shotsIn(b)]).toEqual([null, 1, 4])
  })
  it('in a quiet moment he fills it up, and a shot is worth more than that', () => {
    const q = ready(make('smg')), { run } = q
    q.step(0.5); const n = run.loads.left; expect(n).toBeLessThan(30)
    expect(q.step(MAG.QUIET + 0.4, { shoot: null })).not.toContain('loaded'); expect(run.loads.share).toBeGreaterThan(0.1)
    q.step(0.05); expect([run.loads.share, run.loads.left]).toEqual([null, n - 1])
    expect(q.step(MAG.QUIET + 1.4, { shoot: null })).toContain('loaded'); expect(run.loads.left).toBe(30)
  })
  it('makes no road harder than it was: as many fall, and as many get through', () => {
    // How fast each of them fired before there were magazines. The same eyes and thumbs run both times.
    const OLD: Record<string, number> = { pistol: 0.4, zipgun: 1.1, shotgun: 1.1, rifle: 0.75, smg: 0.35, crossbow: 1.1, carbine: 0.8 }
    const way = (road: any, k: string, seed: number, old: boolean) => {
      const o = make(k), run = startRun({}, road, false, seed, { rate: Math.max(RUN.rate, old ? OLD[k] : ITEMS[k].rate), aim: (part: number) => roadSure({ skills: {} }, o, part), hp: 100, knife: 2 }) as any, bot = robot({ ...KINDS.normal, seed, shoots: true })
      if (!old) { run.loads = MAG.createLoader(); run.loads.take(o, MAG.fillOf({}, o)) }
      for (let i = 0; i < 60 * 150 && run.state === 'run'; i++) stepRun(run, bot(run, 400))
      return [run.state === 'done' ? 1 : 0, run.killed.length, run.m / road.length]
    }
    const all: number[][] = [[0, 0, 0], [0, 0, 0]]
    for (const k of Object.keys(OLD)) for (let seed = 1; seed < 5; seed++) for (const old of [0, 1]) way(ROADS.bor, k, seed, !!old).forEach((v, i) => { all[old][i] += v })
    expect(all[0][1] / all[1][1]).toBeGreaterThan(0.9); expect(all[0][2] / all[1][2]).toBeGreaterThan(0.93)
  })
  it('a run that knows nothing of it is as it always was', () => {
    const q = ready(make('zipgun')); delete q.run.loads; q.run.rate = RUN.rate
    q.step(3); expect(q.at.length).toBeGreaterThan(7)
  })
})

describe('Sever road: his guns before his own eyes', () => {
  const GUNS = ['pistol', 'zipgun', 'smg', 'shotgun', 'rifle', 'carbine', 'crossbow'], DT = 1 / 60
  const eyes = (look: string, ...more: string[]) => { const cam = new (T as any).PerspectiveCamera(65, 2.16, 0.06, 150), scene = new (T as any).Scene(); scene.add(cam); const e = createEyes(cam, { guns: [look, ...more], soft: null }) as any; return { e, cam, scene, go(sec: number, what: object = {}) { for (let t = 0; t < sec - 1e-9; t += DT) e.move(DT, { step: t * 8, ...what }); scene.updateMatrixWorld(true) } } }
  // Where something on the gun is on the picture, from -1 to 1, and how far before him.
  const seen = ({ e, cam }: any, along: number, down: number) => { const v = e.mesh.localToWorld(new (T as any).Vector3(0, along, down)), z = -v.z; v.project(cam); return [v.x, v.y, z] }
  it('every one of them is in the picture, looks at the road when he aims, and leaves the middle of it free', () => {
    const at: any[] = []
    for (const k of GUNS) {
      const q = eyes(k), h = HOLD[k]; q.go(1.2, { sight: true })
      const [x, y, z] = seen(q, h.grip[0], h.grip[1]), [mx, my] = seen(q, ...(h.mouth as [number, number]))
      expect([k, x > 0 && x < 0.45, y > -1.05 && y < -0.3, z > 0.2, mx > -0.05 && mx < 0.3, my < 0.02]).toEqual([k, true, true, true, true, true])
      at.push([x, y, z]); q.go(1.2); const [rx, ry] = seen(q, ...(h.mouth as [number, number])); at.at(-1).push(rx, ry)
      // Nothing of his hands is a number that is none.
      q.scene.traverse((o: any) => expect(o.matrixWorld.elements.every(Number.isFinite), k).toBe(true))
      q.e.clear(); expect(q.cam.children.length).toBe(0)
    }
    for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) expect(Math.hypot(...at[i].map((v: number, n: number) => v - at[j][n])), GUNS[i] + ' ' + GUNS[j]).toBeGreaterThan(0.03)
  })
  it('his right hand stays at the grip, his left one goes to the magazine and comes back with a new one', () => {
    for (const k of GUNS) {
      const q = eyes(k), { e } = q, [right, work, other, under] = e.all.children, size = e.mesh.scale.x, grip = () => e.mesh.localToWorld(new (T as any).Vector3(0, HOLD[k].grip[0], HOLD[k].grip[1]))
      q.go(1, { sight: true }); expect(grip().distanceTo(right.position), k).toBeLessThan(0.012); expect([right.visible, work.visible, other.visible !== under.visible]).toEqual([true, false, true])
      let low = 9, carried = 0
      for (let u = 0; u < 1; u += 0.02) { e.load(u); q.go(0.02, {}); low = Math.min(low, (other.visible ? other : under).position.y); carried += e.m.carries ? 1 : 0 }
      e.load(null); q.go(0.6, { sight: true })
      expect([k, low < -0.25, carried > 5, e.m.does, size > 0.3]).toEqual([k, true, true, '', true]); expect(grip().distanceTo(right.position), k).toBeLessThan(0.012)
      e.clear()
    }
  })
  it('another one comes up, and only one of them is there at a time', () => {
    const q = eyes('pistol', 'rifle'), shown = () => q.e.all.children.slice(4).filter((o: any) => o.visible).length, ys: number[] = []
    q.go(1); q.e.arm('rifle', 0.8); for (let i = 0; i < 48; i++) { q.go(DT); expect(shown()).toBe(1); ys.push(seen(q, 0.3, 0)[1]) }
    expect([q.e.gun, Math.min(...ys) < -1.1, ys.at(-1)! > -0.9]).toEqual(['rifle', true, true])
    // Both hands are needed for something else: it goes down, and comes up again.
    q.go(0.5, { hide: true }); expect(q.e.down).toBeGreaterThan(0.9); q.go(0.8); expect(q.e.down).toBeLessThan(0.05); q.e.clear()
  })
  it('kicks before him and is back in its place, and the picture is quiet for whoever wants that', () => {
    for (const k of GUNS) {
      // Up, aside, or forward like the crossbow: each in its own way.
      const q = eyes(k), calm = { sight: true, on: 0 }, end = () => seen(q, ...(HOLD[k].mouth as [number, number])), off = () => Math.hypot(...end().map((v, i) => (v - at[i]) * (i > 1 ? 2 : 1)))
      q.go(1, calm); const at = end(); let most = 0
      q.e.shot(1, false, false); q.e.m.heard.length = 0
      for (let i = 0; i < 8; i++) { q.go(DT, calm); most = Math.max(most, off()) }
      q.go(1.6, calm); expect([k, most > 0.025, off() < 0.03]).toEqual([k, true, true]); q.e.clear()
    }
    const cam = new (T as any).PerspectiveCamera(), calm = createEyes(cam, { guns: ['shotgun'], steady: true }) as any; calm.shot(1, false, false); calm.move(DT, {}); expect(calm.kick).toBe(0); calm.clear()
  })
})

describe('Sever road: loading in the run', () => {
  let r: any, mine: any[] = [], ended = 0
  const $ = (q: string) => document.querySelector('#run ' + q) as HTMLElement
  const gunFor = (o: any) => ({ of: o, gun: o.k + (o.mods ? '+' + o.mods.join('+') : ''), art: '<svg></svg>', jams: true, punch: 40, few: 20, aim: () => 0, rate: ITEMS[o.k].rate, calm: 0, broke: 'Сломан' })
  const kept = new Map(), arms = () => mine.filter((o) => o.w > 0).map((o) => { if (!kept.has(o)) kept.set(o, gunFor(o)); return kept.get(o) })
  const start = (guns: any[], more: object = {}) => {
    mine = guns
    r = createRunner({ R: new T.WebGLRenderer(), s: {}, road: ROADS.bor, seed: 11, arms, shots: () => mine[0].w, swap: 0.8, hp: 60, onSwap: () => { mine.push(mine.shift()); return true }, balm: { art: '', hp: 30, long: 1, left: () => 1 },
      names: { to: '', here: '', link: '', opens: '', advice: '', broke: '' }, onShot: () => { mine[0].w-- }, onStab() {}, onHeal() {}, onHurt() {}, onLost() {}, onEnd() { ended++ }, ...more })
    Object.assign(r.run, { next: Infinity }); for (const k of ['foes', 'near', 'things']) r.run[k].length = 0
    r.f = dummy(r.run); frames(0.1)
  }
  const frames = (sec: number, each?: () => unknown) => { for (let t = 0; t < sec - 1e-9; t += 0.02) { r.f.z = r.run.m + 9; r.f.state = 'seen'; r.frame(0.02); if (each?.()) return t } return null }
  const button = (q: string, type = 'pointerdown', id = 9) => $(q).dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true }), { pointerId: id, pointerType: 'touch' }))
  const loads = () => $('.does').classList.contains('on') && $('.does').textContent === 'Перезаряжаюсь', line = () => $('.doing').classList.contains('on'), ring = () => ($('.fire').classList.contains('fills') ? +$('.fire').style.getPropertyValue('--fill') : null)
  const empties = (o: any, n: number) => { const from = o.w; button('.fire'); frames(20, () => from - o.w >= n); button('.fire', 'pointerup') }
  beforeAll(() => { window.matchMedia = ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {} })) as never })
  beforeEach(() => { document.body.innerHTML = '' })
  afterEach(() => { r?.end(false, 'quit'); r = null })

  it('whoever keeps his thumb down hears twelve shots, sees the line, the word and the ring, and it goes on', () => {
    const o = make('pistol'), rings: number[] = [], at: number[] = []; start([o]); let w = o.w
    button('.fire'); frames(7, () => { if (o.w < w) { w = o.w; at.push(r.run.t) } if (ring() !== null) { rings.push(ring()!); expect([loads(), line()]).toEqual([true, true]) } return false }); button('.fire', 'pointerup')
    const gaps = at.slice(1).map((v, i) => v - at[i])
    expect([gaps.findIndex((v) => v > 0.8), at.length > 13, rings.length > 30, rings[0] < 0.1, rings.at(-1)! > 0.9, rings.every((v, i) => !i || v >= rings[i - 1])]).toEqual([11, true, true, true, true, true])
    expect(Math.abs(Math.max(...gaps) - (MAG.SETTLE + 0.9))).toBeLessThan(0.06)
    expect([loads(), line(), ring(), $('.fire').classList.contains('filled'), $('.fire').textContent]).toEqual([false, false, null, true, ''])
    // And his hands did it: the gun before his eyes knows the same share.
    expect(r.view.eyes.m.k).toBe('pistol')
  })
  it('a tap in the last moment of it is kept, one too early is not', () => {
    const o = make('shotgun'); start([o]); empties(o, 2); frames(0.6); let w = o.w
    button('.fire'); button('.fire', 'pointerup'); frames(1.5); expect(o.w).toBe(w)
    empties(o, 2); frames(5, () => r.run.loads.share > 0.8); w = o.w
    button('.fire'); button('.fire', 'pointerup'); frames(0.5); expect(o.w).toBe(w - 1)
  })
  it('the bandage has its own word, and he begins anew behind it', () => {
    const o = make('rifle'); start([o]); empties(o, 5); frames(0.8); expect(loads()).toBe(true)
    button('.balm'); frames(0.3); expect([$('.does').textContent, line(), ring(), MAG.shotsIn(o)]).toEqual(['Перевязываюсь', true, null, 0])
    expect(frames(3, loads)).not.toBe(null); expect(ring()!).toBeLessThan(0.1); frames(1.6); expect(MAG.shotsIn(o)).toBe(5)
  })
  it('a pause breaks it off', () => {
    const o = make('pistol'); start([o]); empties(o, 12); frames(0.6); expect(loads()).toBe(true)
    r.act('pause'); frames(1); r.act('on'); frames(0.04); expect([loads(), MAG.shotsIn(o)]).toEqual([false, 0]); expect(frames(1, loads)).not.toBe(null)
  })
  it('one tap on the small button: the second gun is there, and loaded', () => {
    const a = make('pistol'), b = make('smg'); start([a, b]); empties(a, 12); frames(0.1)
    button('.swap'); const w = b.w, t0 = r.run.t; button('.fire'); frames(3, () => b.w < w); button('.fire', 'pointerup')
    expect([b.w < w, r.run.t - t0 < 0.8 + 0.1, r.run.t - t0 > 0.7, loads(), MAG.shotsIn(a), r.view.eyes.m.k]).toEqual([true, true, true, false, 0, 'smg'])
  })
  it('a gun that jams is out of his hands a moment later, and his fists are free', () => {
    const o = { ...make('pistol'), w: 1 }; start([o]); expect(r.view.eyes.down).toBeLessThan(0.05)
    empties(o, 1); frames(0.6); expect(r.view.eyes.m.does).toBe('jam'); frames(2.4); expect(r.view.eyes.down).toBeGreaterThan(0.9)
  })
  it('out of the window of the car it is the same', () => {
    const o = make('pistol'); start([o], { road: ROADS.hospital, by: 'grom', car: { hp: 100, kit: {} } })
    const { run } = r, f = Object.assign(r.f, { board: 'on', do: 'cling', side: 1, slot: 1, beat: 1e9, hit: true, hp: 1e9, x: run.x + 1.3 }); run.m = 200; run.board.on[1].push(f); run.board.gap = 1e9
    const at: number[] = []; let w = o.w, seen = 0
    button('.fire'); frames(9, () => { Object.assign(run.car, { hp: 100 }); f.beat = 1e9; if (o.w < w) { w = o.w; at.push(run.t) } if (loads() && line() && ring() !== null) seen++; return false }); button('.fire', 'pointerup')
    const gaps = at.slice(1).map((v, i) => v - at[i])
    expect([at.length > 13, gaps.findIndex((v) => v > 0.95), seen > 20]).toEqual([true, 11, true])
  })
})
