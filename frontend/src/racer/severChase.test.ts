import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: comes without types
import * as T from 'three'
// @ts-ignore: plain JS game module
import { THINGS, widthAt } from '../../sever/crowd.js'
// @ts-ignore: plain JS game module
import { BICYCLE, GNAW, LEAP, LIE, MOTORCYCLE, SEAT, at, closing, lead, scraper } from '../../sever/chase.js'
// @ts-ignore: plain JS game module
import { ROADS, RUN, canShoot, finishRun, startRun, stepRun } from '../../sever/roads.js'
// @ts-ignore: plain JS game module
import { createRunner } from '../../sever/runner.js'
// @ts-ignore: plain JS game module
import { go } from '../../sever/tools/robot.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// The ride through the fog on bicycle and motorcycle: who stands there, who hears him, runs after him, hangs on and tips him over, and what he does
// about it. First the rules, then the real thing with its clock and two thumbs, and a renderer made of paper.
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
    domElement = document.createElement('canvas'); shadowMap = {}; info = { render: {}, memory: {}, programs: [] }; to: unknown = null; small = 0; large = 0
    getPixelRatio() { return 1 }
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} compile() {} initTexture() {}
    getRenderTarget() { return this.to } setRenderTarget(v: unknown) { this.to = v } render() { if (this.to) this.small++; else this.large++ }
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})

const { bor, quarry, depot, oak, deep, farm, town, black, bunker } = ROADS as any, { abs, min, max } = Math
const breathe = () => new Promise((done) => setTimeout(done))
// What he rides where: every road that is ridden at all.
const RIDES: [any, string][] = [[bor, 'bike'], [quarry, 'bike'], [depot, 'bike'], [oak, 'bike'], [deep, 'bike'], [farm, 'moto'], [town, 'moto'], [black, 'moto'], [bunker, 'moto'], [depot, 'moto'], [oak, 'moto'], [deep, 'moto']]
// A way without anybody: whoever is needed is put there by hand.
function empty(by = 'bike', hero: object = {}, road = depot) {
  const run = startRun({}, road, false, 7, { by, ...hero })
  Object.assign(run, { foes: [], near: [], things: [] })
  Object.assign(run.chase, { waves: [{ i: 0, at: 0, kind: 'few', beat: 1, two: false, cried: null }], next: 0, sights: [] })
  return run
}
function add(run: any, away: number, x: number, more: object = {}) {
  const n = run.foes.length, f = { id: 'f' + n, n, look: 'sprinter', do: 'stand', x, z: run.m + away, side: 1, vx: 0, vz: 0, state: 'hidden', hit: false, aim: null, t: 0, r: run.feel.touch, v: 0, deaf: false, turn: 0, wave: 0, hp: 1, slow: false, breath: 8, dash: 1, lag: 0.5, ...more }
  run.foes.push(f); run.chase.next = run.foes.length; run.near.push(f)
  return f as any
}
const thing = (run: any, k: string, x: number, away: number) => { const o = { k, x, z: run.m + away, ...THINGS[k], high: THINGS[k].high || 0, hit: false, bumped: false, turn: 0, n: 0 }; run.things.push(o); return o as any }
const steps = (run: any, sec: number, input: any = {}) => { const log: any[] = []; for (let i = 0; i < Math.round(sec * 60) && run.state === 'run'; i++) log.push(...stepRun(run, typeof input === 'function' ? input(run, i) : input)); return log }
const until = (run: any, done: () => any, input: any = {}, sec = 12) => { const log: any[] = []; for (let i = 0; i < sec * 60 && run.state === 'run' && !done(); i++) log.push(...stepRun(run, typeof input === 'function' ? input(run, i) : input)); return log }
const run0 = (by: string) => (by === 'moto' ? MOTORCYCLE : BICYCLE) as any
const names = (log: any[]) => log.map((e) => e.t).filter((t) => t !== 'seen')
// Somebody runs right behind him already, and it is his turn.
const behind = (run: any, side: number, more: object = {}) => { const f = add(run, -2.2, side * 1.4, { do: 'chase', state: 'seen', side, vz: run.feel.speed, ...more }); run.chase.wave = 0; return f }

describe('Sever ride: who stands there', () => {
  it('is the same for the same seed, and never the same twice', () => {
    for (const [road, by] of RIDES) {
      const way = (seed: number) => { const r = startRun({}, road, false, seed, { by }); return JSON.stringify([r.foes.map((f: any) => [f.look, f.do, f.x, f.z]), r.things.map((o: any) => [o.k, o.x, o.z]), r.chase.sights]) }
      expect(new Set([1, 2, 3, 4, 5, 6].map(way)).size, road.id + by).toBe(6)
      expect(way(3)).toBe(way(3))
    }
    const end = () => { const { run, log } = go(depot, { by: 'bike', seed: 4, kind: 'normal', shots: 3 }); return JSON.stringify([run.m, run.x, run.hp, run.t, run.killed, log]) }
    expect(end()).toBe(end())
  })

  it('they stand one by one all along the road, never two at a time, everybody he sees comes, and nobody waits in the last sixty metres', () => {
    for (const [road, by] of RIDES) for (const back of [false, true]) for (let seed = 1; seed <= 8; seed++) {
      const run = startRun({}, road, back, seed, { by }), { waves } = run.chase, name = [road.id, by, back, seed].join(), all = run.foes, slow = all.filter((f: any) => f.slow), of = (i: number) => all.filter((f: any) => f.wave === i && f.look !== 'bloater')
      expect(all.map((f: any) => f.n)).toEqual(all.map((_: any, i: number) => i))
      expect(waves.length, name).toBeGreaterThanOrEqual(2)
      for (const w of waves) expect(of(w.i).length, name + w.kind).toBe(1)
      // So there are many of them on the way: one for every four to seven seconds of the ride, and time to get rid of one before the next one comes.
      const sec = road.length / run.feel.speed
      expect([waves.length >= sec / 7.2, all.length <= sec / 3.6], name + ' ' + all.length).toEqual([true, true])
      expect(min(...all.map((f: any) => f.z)), name).toBeGreaterThan(55)
      expect(max(...all.map((f: any) => f.z)), name).toBeLessThan(road.length - 60)
      for (let i = 1; i < waves.length; i++) expect(waves[i].at - waves[i - 1].at, name).toBeGreaterThan(run.feel.speed * 3.1)
      for (const f of all) if (!f.slow) expect(['sprinter', 'runner', 'patient', 'leaper'], name).toContain(f.look)
      // Who only stands in the way can be told from afar: a red giant for the motorcycle, somebody full of gas for the bicycle.
      for (const f of slow) expect(f.look, name).toBe(by === 'moto' ? 'heavy' : 'bloater')
    }
  })

  it('finds something in the middle of his way every second or two, seldom at the side, and there is always room to get past it', () => {
    for (const [road, by] of RIDES) for (let seed = 1; seed <= 6; seed++) {
      const run = startRun({}, road, false, seed, { by }), { feel } = run, name = [road.id, by, seed].join(), high = run.things.filter((o: any) => o.high), mid = high.filter((o: any) => abs(o.x) < 4.6), z = mid.map((o: any) => o.z)
      // Whoever has one of them on him never has to wait long for the next thing.
      for (let i = 1; i < z.length; i++) expect(z[i] - z[i - 1], name).toBeLessThan(feel.gates[1] * 2 + 3)
      expect([z[0] < 45, z.at(-1)! > road.length - 43 - feel.gates[1] * 2], name).toEqual([true, true])
      expect(mid.length, name).toBeGreaterThanOrEqual(high.length * 0.45)
      // Right before him, as often as anywhere else.
      expect(mid.filter((o: any) => abs(o.x) < o.w + 1.2).length, name).toBeGreaterThan(mid.length * 0.3)
      for (const o of mid) {
        const row = run.things.filter((q: any) => q.high && abs(q.z - o.z) < 4), W = widthAt(road, o.z, feel.side), free = []
        for (let x = -W; x <= W; x += 0.1) if (row.every((q: any) => abs(x - q.x) > q.w + 0.45)) free.push(x)
        expect(free.length * 0.1, name + o.k).toBeGreaterThan(2.4)
      }
      for (const f of run.foes) for (const o of run.things) expect(abs(f.x - o.x) > o.w || abs(f.z - o.z) > o.d, name).toBe(true)
      // What is slim at the edge stands behind it.
      for (const o of high) if (o.w < 0.4 && abs(o.x) > 5.5) expect(abs(o.x) - o.w - widthAt(road, o.z, feel.side), name + o.k).toBeGreaterThan(0.4)
    }
  })

  it('whoever rides along the edge has nobody left on that side as soon as the next tree comes, and nothing happens to him', () => {
    for (const s of [-1, 1]) {
      const run = empty('bike', { knife: 0 }), { feel } = run, W = widthAt(depot, run.m + 20, feel.side)
      const tree = thing(run, 'tree', s * (W + 0.46 + 0.3), 20), f = behind(run, s, { z: 0.4, x: 1.4, breath: 30 })
      Object.assign(f, { do: 'hang', state: 'grab', hit: true, t: 0, gnaw: 9, bites: 0, side: s })
      run.chase.hang[s] = f
      run.x = s * (W - 0.2)
      const hp = run.hp, log = until(run, () => run.m > tree.z + 2, { dir: s }, 6)
      expect([names(log).includes('wrecked'), names(log).includes('trip'), run.chase.hang[s], run.hp, run.state]).toEqual([true, false, null, hp, 'run'])
    }
  })

  it('a road that is free stays a short quiet tour, and on foot and in the car nothing of this happens', () => {
    for (const [by, tour] of [['foot', false], ['grom', false], ['moto', true], ['grom', true]] as const) { const run = startRun({}, farm, false, 3, { by, tour, car: by === 'grom' ? { hp: 100, kit: {} } : null }); expect([by, tour, run.chase]).toEqual([by, tour, undefined]) }
    expect(!!startRun({}, farm, false, 3, { by: 'moto' }).chase && !!startRun({}, bor, false, 3, { by: 'bike' }).chase).toBe(true)
  })
})

describe('Sever ride: who hears him', () => {
  it('at thirty metres the first one turns his head and cries, then the others, and they run', () => {
    const run = empty(), group = [0, 1, 2, 3].map((i) => add(run, 46 + i, 2 + i * 0.7, { lag: i / 4 }))
    const log = until(run, () => group.every((f) => f.do !== 'stand')), cry = log.filter((e) => e.t === 'cry')
    expect([cry.length, log.filter((e) => e.t === 'wake').length]).toEqual([1, 3])
    // Nobody before that, and never nearer than two thirds of it.
    const first = group.find((f) => f.id === cry[0].id)
    expect(46 - run.m).toBeLessThan(BICYCLE.ear)
    expect(first.z - run.m).toBeGreaterThan(BICYCLE.ear * 0.5)
    until(run, () => group.every((f) => f.do === 'chase' || f.do === 'reach'), {}, 5)
    expect(group.filter((f) => ['chase', 'reach', 'come', 'hang'].includes(f.do)).length).toBe(4)
  })

  it('hears him as well when he rides past on the other side', () => {
    const woken = (x: number) => { let n = 0; for (let k = 0; k < 8; k++) { const run = empty(); Object.assign(run, { m: 90, x }); const l = Array.from({ length: 5 }, (_, i) => add(run, 50 + (i % 3) * 1.5, 4 + i * 0.6, { lag: ((i * 3 + k) % 8) / 8 })); steps(run, 7); n += l.filter((f) => f.do !== 'stand').length } return n }
    expect([woken(1), woken(-7.4)]).toEqual([40, 40])
  })

  it('the engine is heard from farther away, and the searchlight wakes nobody: it only lets him see and hit them earlier', () => {
    const at = (by: string, kit: object = {}) => { const run = empty(by, { kit }, farm), f = add(run, 90, 1); until(run, () => f.do !== 'stand'); return f.z - run.m }
    expect(at('bike')).toBeCloseTo(BICYCLE.ear * 0.92, 0)
    expect(at('moto')).toBeGreaterThan(at('bike') * 1.3)
    expect(at('moto', { lamp: 1 })).toBeCloseTo(at('moto'), 5)
    expect(empty('moto', { kit: { lamp: 1 } }).feel.range).toBeGreaterThan(MOTORCYCLE.range * 1.15)
    expect(empty('moto', { kit: { lamp: 1 } }).feel.appear - empty('moto').feel.appear).toBeGreaterThan(12)
  })

  it('runs straight at him and has hold of the handlebar a few seconds after his cry: nobody runs behind him for long', () => {
    for (const by of ['bike', 'moto']) for (const lag of [0, 1]) for (const x of [-4, 3]) {
      const run = empty(by), f = add(run, 60, x, { lag, breath: 30, lead: true })
      until(run, () => f.do !== 'stand')
      const heard = run.t
      let least = 99
      until(run, () => { least = min(least, f.z - run.m); return f.do === 'hang' }, {}, 15)
      expect([f.do, f.side, least > 0.5], by + lag + x).toEqual(['hang', Math.sign(x), true])
      expect(run.t - heard, by + lag + x).toBeGreaterThan(1.9)
      expect(run.t - heard, by + lag + x).toBeLessThan(4.2)
      // He has thrown himself at him from some metres ahead, and he needs about a second for it: time enough to see what stands there.
      expect([f.along, f.along > 0.9]).toEqual([run.feel.along, true])
    }
  })

  it('gets to nearly everybody who only rides around what stands in his way: he does not miss him by chance', () => {
    for (const [road, by] of [[depot, 'bike'], [farm, 'moto']] as const) {
      let all = 0, got = 0
      for (let seed = 1; seed <= 10; seed++) {
        const run = startRun({ count: { 'met:run:scrape': 1 } }, road, false, seed, { by, hp: 1e4, max: 1e4 }), to = new Set<string>()
        until(run, () => false, () => { const o = run.things.find((v: any) => v.high && v.z > run.m + 1 && !v.bumped), x = o && o.z - run.m < run.feel.speed * 1.3 ? o.x - (o.x > run.x ? 1 : -1) * (o.w + 1.6) : 0, d = x - run.x - run.vx * 0.25; for (const f of run.near) if (['reach', 'hang', 'pounce', 'ride'].includes(f.do)) to.add(f.id); return { dir: abs(d) < 0.3 ? 0 : Math.sign(d) } }, 90)
        for (const f of run.foes) if (!f.slow && f.z < run.m - 2) { all++; if (to.has(f.id)) got++ }
      }
      expect([all > 30, got / all > 0.8], by + ' ' + got + ' of ' + all).toEqual([true, true])
    }
  })

  it('whoever swerves away before that is missed, and the other one lies in the grass', () => {
    for (const by of ['bike', 'moto']) {
      const run = empty(by, {}, farm), f = add(run, 60, 2.4, { breath: run0(by).breath[1], lead: true })
      until(run, () => f.do === 'come')
      // He waits until the other one has chosen his way, and then he is gone to the far side.
      until(run, () => f.z - run.m < run.feel.dash + (by === 'moto' ? 26 : 17))
      const log = until(run, () => f.state === 'past' || f.do === 'hang', { dir: -1 }, 12)
      expect([names(log).at(-1), f.do, run.chase.stats.came], by).toEqual(['close', 'fly', 0])
      steps(run, 3)
      expect([run.m - f.z > 15, run.hp, run.killed], by).toEqual([true, 100, []])
      // Too late: then he has hold of him.
      const late = empty(by, {}, farm), g = add(late, 60, 2.4, { breath: 9, lead: true })
      until(late, () => g.do === 'come' && g.z - late.m < late.feel.dash + 1)
      until(late, () => g.do === 'hang' || g.state === 'past', { dir: -1 }, 5)
      expect(g.do, by).toBe('hang')
    }
  })
})

describe('Sever ride: the pistol beforehand', () => {
  it('takes whoever stands there from fifty metres, one shot one dead, and he never runs after him', () => {
    const run = empty('bike', { aim: () => 0, rate: 0.4 }), a = add(run, 52, 1), b = add(run, 53.5, 2.2, { lag: 0.9 })
    stepRun(run)
    expect(canShoot(run, a)).toBe(false)
    steps(run, 0.3)
    expect([canShoot(run, a), a.z - run.m > 48]).toEqual([true, true])
    // Whoever stands still cannot be missed, however badly he aims.
    const log = stepRun(run, { shoot: a.id, armed: 5 })
    expect([names(log), a.state, run.shots, run.killed]).toEqual([['shot'], 'down', 1, [a.id]])
    // The other one has heard it: he wakes long before the chain would have woken him.
    until(run, () => b.do !== 'stand')
    expect(b.z - run.m).toBeGreaterThan(BICYCLE.ear * 0.95)
    steps(run, 9)
    expect([a.state, a.do]).toEqual(['down', 'stand'])
  })

  it('a big one needs two, and whoever runs can be missed', () => {
    const run = empty('bike', { aim: () => 0, rate: 0.3 }), big = add(run, 40, 0.5, { look: 'heavy', slow: true, hp: 2 })
    stepRun(run)
    expect(names(stepRun(run, { shoot: big.id, armed: 5 }))).toEqual(['shot'])
    expect(big.state).toBe('seen')
    steps(run, 0.3)
    stepRun(run, { shoot: big.id, armed: 5 })
    expect([big.state, run.killed.length]).toEqual(['down', 1])
    const quick = add(run, 24, 1, { do: 'come', state: 'seen' })
    steps(run, 0.35)
    expect(names(stepRun(run, { shoot: quick.id, armed: 5 }))).toEqual(['miss'])
    // With one hand he gets to the side a little more slowly for a moment.
    const side = (shot: boolean) => { const q = empty('bike'), f = add(q, 30, 6, { slow: true }); stepRun(q); stepRun(q, shot ? { shoot: f.id, armed: 3 } : {}); steps(q, 0.5, { dir: 1 }); return q.x }
    expect(side(true)).toBeLessThan(side(false) * 0.85)
  })

  it('helps: with a few shots on the way fewer of them reach for him', async () => {
    let bare = 0, armed = 0
    for (let seed = 1; seed <= 12; seed++, await breathe()) { bare += go(depot, { by: 'bike', kind: 'good', seed }).run.chase.stats.came; armed += go(depot, { by: 'bike', kind: 'good', seed, shots: 10, rate: 0.5 }).run.chase.stats.came }
    expect(armed).toBeLessThan(bare * 0.85)
  }, 180000)
})

describe('Sever ride: beside him', () => {
  // One of them comes up on that side and runs along there. Returns the run and him, at the first moment of it.
  const reached = (side = 1, by = 'bike', hero: object = {}) => { const run = empty(by, hero), f = behind(run, side); until(run, () => f.do === 'reach'); return { run, f } }

  it('runs along where he can be seen, nearer and nearer to the handlebar, and both thumbs go on steering', () => {
    for (const side of [-1, 1]) {
      const { run, f } = reached(side)
      expect([at(run, side), at(run, -side), f.along]).toEqual([f, null, BICYCLE.along])
      let last = -1, seen = 0
      while (run.chase.beside[side]) { const u = closing(run, side)!; expect(u).toBeGreaterThanOrEqual(last); last = u; if (f.z - run.m > 0.9 && abs(f.x - run.x) < 1.5) seen += 1 / 60; stepRun(run) }
      expect([last > 0.98, closing(run, side), f.do]).toEqual([true, null, 'hang'])
      // Most of that time he is right there, before the edge of the picture.
      expect(seen).toBeGreaterThan(BICYCLE.along * 0.6)
      const way = (dir: number) => { const q = reached(side).run, x = q.x; steps(q, 0.5, { dir }); return (q.x - x) * dir }
      expect([way(-1) > 1, way(1) > 1]).toEqual([true, true])
    }
  })

  it('close past a tree, a post or a wreck he is torn off before he has hold of anything: that counts, and costs nothing', () => {
    for (const side of [-1, 1]) for (const k of ['tree', 'wreck', 'crates', 'pole', 'drum']) {
      const { run, f } = reached(side), o = thing(run, k, run.x + side * (THINGS[k].w + 1.1), 8), log = until(run, () => f.do !== 'reach')
      expect([log.at(-1).t, log.at(-1).thing, f.state, run.killed, run.hp, run.off, at(run, side)], k).toEqual(['wrecked', o.k, 'down', [f.id], 100, null, null])
    }
    // On the other side nothing happens, and too far away neither.
    for (const x of [-1.6, 3.4]) { const { run, f } = reached(1), o = thing(run, 'tree', x, 6); until(run, () => run.m > o.z + 1); expect([f.do, run.killed.length], String(x)).toEqual(['reach', 0]) }
  })

  it('over something low who runs along only stumbles and stays behind, but nobody is dead, and who hangs there is dragged over it', () => {
    {
      const { run, f } = reached(1), hp = run.hp
      thing(run, 'tyres', run.x + THINGS.tyres.w + 0.6, 8)
      const log = until(run, () => f.state === 'past')
      expect([log.at(-1).t, log.at(-1).thing, run.hp, run.killed, at(run, 1)]).toEqual(['off', 'tyres', hp, [], null])
      steps(run, 3)
      expect(run.m - f.z).toBeGreaterThan(12)
    }
    const { run, f } = reached(1)
    until(run, () => f.do === 'hang')
    const o = thing(run, 'tyres', run.x + THINGS.tyres.w + 0.6, 12)
    until(run, () => run.m > o.z + 1)
    expect([f.do, run.killed]).toEqual(['hang', []])
  })

  it('what would tear him off is the next high thing ahead, on whichever side of it he has to pass, and the way there is told', () => {
    const run = empty(), near = thing(run, 'crates', 0.3, 12), far = thing(run, 'tree', 4, 24)
    thing(run, 'log', 2, 6)
    expect([scraper(run, 1), scraper(run, -1)]).toEqual([near, near])
    // Whoever hangs on his right is torn off when he passes it on its left, and the other way round.
    expect([lead(run, 1), lead(run, -1)]).toEqual([-1, 1])
    run.x = 0.3 - THINGS.crates.w - 1
    expect([lead(run, 1), lead(run, -1)]).toEqual([0, 1])
    run.x = 0
    near.bumped = true
    expect([scraper(run, 1), lead(run, 1)]).toEqual([far, 1])
    // Too far to the side to get there in time, or no room between it and the edge: that one does not count.
    run.x = -7
    far.z = run.m + 5
    expect([scraper(run, 1), lead(run, 1)]).toEqual([null, 0])
    run.x = 6
    Object.assign(far, { x: 7.4, z: run.m + 20 })
    expect([scraper(run, -1), scraper(run, 1)]).toEqual([null, far])
    until(run, () => run.m > far.z)
    expect(scraper(run, 1)).toBe(null)
  })

  it('whoever is not got rid of hangs on the handlebar and pulls, and after a while he bites', () => {
    const { run, f } = reached(-1), log = until(run, () => f.do === 'hang')
    // To be seized costs nothing yet: he has time for the next thing in his way.
    expect(log.filter((e) => e.t === 'grip').map((e) => [e.n, e.side])).toEqual([[0, -1]])
    expect([run.hp, at(run, -1), run.chase.tilt < 0]).toEqual([100, f, true])
    const t = run.t, first = until(run, () => run.hp < 100)
    expect([first.at(-1).t, run.hp, run.t - t > BICYCLE.gates[1] / run.feel.speed]).toEqual(['claw', 100 - GNAW.bite, true])
    // Armour helps, as against every claw.
    const hard = reached(1, 'bike', { armor: 70 })
    until(hard.run, () => hard.run.hp < 100)
    expect(hard.run.hp).toBe(99)
    // The bandage is torn off, and it is still his.
    const sick = reached(1, 'bike', { hp: 50 })
    stepRun(sick.run, { heal: 30, long: 3 })
    expect(!!sick.run.cure).toBe(true)
    const torn = until(sick.run, () => !sick.run.cure)
    expect([names(torn).includes('torn'), names(torn).includes('heal'), sick.run.hp]).toEqual([true, false, 50])
  })

  it('reaches for him only when nothing lies right ahead, and never two of them at once in the first group', () => {
    const run = empty(), f = behind(run, 1)
    thing(run, 'log', 0, 4.5)
    const log = until(run, () => f.do === 'reach')
    expect(names(log)).toContain('trip')
    const two = empty(), a = behind(two, 1), b = behind(two, -1)
    until(two, () => a.do === 'reach' || b.do === 'reach')
    steps(two, 0.7)
    expect(!!two.chase.beside[1] && !!two.chase.beside[-1]).toBe(false)
    // Later on both sides, one shortly after the other.
    const both = empty(), c = behind(both, 1), d = behind(both, -1)
    both.chase.waves[0].two = true; both.chase.waves[0].beat = 0.3
    until(both, () => both.chase.hang[1] && both.chase.hang[-1])
    expect([c.do, d.do, abs(c.t - d.t) > 0.25]).toEqual(['hang', 'hang', true])
  })
})

describe('Sever ride: tipping over', () => {
  const hung = (side = 1, more: object = {}, by = 'bike', hero: object = {}) => { const run = empty(by, hero), f = behind(run, side, { n: 1, ...more }); until(run, () => f.do === 'hang'); return { run, f } }

  it('whoever rides straight into something is dead, whoever catches it with his shoulder stumbles, and iron health gets him up once', () => {
    for (const by of ['bike', 'moto']) {
      const into = (k: string, off: number, more: object = {}, sec = 3) => { const run = empty(by, { knife: 0, ...more }); const o = thing(run, k, 0, 12); o.x = run.x + off; return { run, log: names(steps(run, sec)) } }
      const dead = into('tree', 0.1)
      expect([dead.log, dead.run.state, dead.run.hp, dead.run.taken || null, !!dead.run.off], by).toEqual([['thrown', 'lost'], 'lost', 0, null, true])
      // No armour and no health helps against that, and a wide thing is no better than a slim one.
      expect(into('crates', -0.15, { armor: 60, hp: 200, max: 200 }).run.state, by).toBe('lost')
      const brushed = into('tree', 0.3 + 0.14)
      expect([brushed.log, brushed.run.state, brushed.run.hp < 100 && brushed.run.hp > 60], by).toEqual([['trip'], 'run', true])
      // Over something low he only stumbles.
      expect([into('log', 0.1).log, into('log', 0.1).run.state], by).toEqual([['trip'], 'run'])
      const iron = into('tree', 0.1, { rise: true }, 4)
      expect([iron.log.slice(0, 2), iron.log.includes('lost'), iron.run.state, iron.run.hp, iron.run.rise], by).toEqual([['thrown', 'rise'], false, 'run', 50, false])
    }
    // With his last strength his shoulder is enough.
    const weak = empty('bike', { hp: 8, knife: 0 }), o = thing(weak, 'pole', 0, 9)
    o.x = weak.x + 0.3
    steps(weak, 2)
    expect(weak.state).toBe('lost')
  })

  it('takes six to nine seconds and costs twenty to twenty five, and whoever did it has him: without a knife that is the end', () => {
    for (const side of [-1, 1]) {
      const { run, f } = hung(side), t = run.t
      run.chase.gap = 99
      const log = until(run, () => run.off)
      expect(run.t - t).toBeGreaterThan(6)
      expect(run.t - t).toBeLessThan(9)
      const fall = log.find((e) => e.t === 'thrown')
      expect([fall.tip, fall.side, fall.n, f.do, run.state]).toEqual([true, side, BICYCLE.fall, 'pin', 'run'])
      expect(at(run, side)).toBe(null)
      // He slides, and it takes a moment until that one is over him. No tap gets him up before that.
      const m = run.m, end = until(run, () => run.state !== 'run', { tap: true, dir: side }, 2)
      expect([names(end), run.hp, run.taken, run.off.t > LIE.bend, run.off.t < LIE.bend + 0.1]).toEqual([['caught', 'lost'], 0, f.id, true, true])
      expect([run.m - m > 1 && run.m - m < 6]).toEqual([true])
    }
  })

  it('with a knife he is held down there, cuts himself free, and is up again with a tap: that of the army does it twice', () => {
    const { run, f } = hung(1, {}, 'bike', { knife: 2 }), g = behind(run, -1, { breath: 30 })
    run.chase.gap = 99
    until(run, () => run.held)
    expect([run.held.id, !!run.off, run.knife]).toEqual([f.id, true, 2])
    // In the grip nothing else moves, and the blow has to come in time.
    const was = [run.off.t, g.z]
    steps(run, 0.5, { tap: true, dir: 1 })
    expect([run.off.t, g.z, !!run.held]).toEqual([...was, true])
    const log = stepRun(run, { stab: true })
    expect([names(log), log[0].left, f.state, run.held, !!run.off]).toEqual([['stab'], 1, 'down', null, true])
    // Nobody touches him a second time before he sits on it again, however long he takes.
    const hp = run.hp
    expect(names(steps(run, 0.2))).toEqual([])
    expect(names(until(run, () => !run.off, { tap: true }, 1))).toEqual(['mount'])
    expect([run.hp, run.pace < 0.5, g.state]).toEqual([hp, true, 'seen'])
    run.hp = run.max
    for (const q of run.near) q.breath = 0
    steps(run, 1.5)
    expect([run.pace > 0.85, run.chase.tilt]).toEqual([true, 0])
    // And once more, later on. Then it is broken.
    const h = behind(run, 1, { n: 1 })
    run.chase.gap = 0
    until(run, () => run.held, {}, 14)
    expect([run.held.id, names(stepRun(run, { stab: true })), run.knife]).toEqual([h.id, ['stab'], 0])
    // Too late is too late, also with a knife in his hand.
    const late = hung(1, {}, 'bike', { knife: 1 }).run
    until(late, () => late.held)
    expect([names(until(late, () => late.state !== 'run', {}, 2)), late.knife, late.t > 3]).toEqual([['caught', 'lost'], 1, true])
    // Whoever does not tap gets up by himself a little later.
    const slow = hung(1, {}, 'bike', { knife: 1 }).run
    until(slow, () => slow.held)
    stepRun(slow, { stab: true })
    until(slow, () => !slow.off)
    expect(slow.state).toBe('run')
  })

  it('whoever comes running gets to him while he lies there, and whoever is far enough away is too late', () => {
    const fallen = (away: number, more: object = {}, tap = true) => {
      const run = empty('moto', { knife: 0, ...more }, farm)
      steps(run, 0.8)
      if (away) behind(run, 1, { z: run.m - away, x: 3.5, breath: 30 })
      run.chase.gap = 99
      // He lies there, whatever it was.
      Object.assign(run, { off: { t: 0, id: null }, vx: 0 })
      const log = until(run, () => !run.off || run.state !== 'run', { tap }, 5)
      return [names(log).filter((t) => !['bump', 'early'].includes(t)), run.state]
    }
    // With nobody near he gets up as he always did.
    expect(fallen(0)).toEqual([['mount'], 'run'])
    expect(fallen(6)).toEqual([['caught', 'lost'], 'lost'])
    expect(fallen(13)).toEqual([['caught', 'lost'], 'lost'])
    // They have to cover the ground: far behind him they come too late, unless he goes on lying there.
    expect(fallen(33)).toEqual([['mount'], 'run'])
    // A big one into whom he rides stands right there.
    const big = empty('moto', {}, farm), f = add(big, 20, 0.1, { look: 'heavy', slow: true, hp: 2, wave: 9 })
    expect([names(until(big, () => big.state !== 'run', {}, 4)), big.taken]).toEqual([['thrown', 'caught', 'lost'], f.id])
  })

  it('steering away only slows it down, a big one pulls harder, and nobody who is left there lets go by himself', () => {
    const tilt = (dir: number, look = 'sprinter') => { const { run } = hung(1, { look }); run.chase.gap = 99; run.hp = run.max = 1000; steps(run, 2, { dir }); return run.chase.tilt }
    expect(tilt(0)).toBeGreaterThan(0.24)
    expect(tilt(-1)).toBeLessThan(tilt(0) * 0.9)
    expect(tilt(-1)).toBeGreaterThan(0.11)
    expect(tilt(0, 'heavy')).toBeGreaterThan(tilt(0) * 1.2)
    const { run } = hung(1, {}, 'bike', { hp: 1e4, max: 1e4 })
    run.chase.gap = 99
    until(run, () => run.off, { dir: -1 }, 40)
    expect(!!run.off).toBe(true)
  })


  it('close past something high he is torn off: that counts, and costs nothing', () => {
    for (const side of [-1, 1]) for (const k of ['tree', 'wreck', 'crates', 'pole']) {
      const { run, f } = hung(side), o = thing(run, k, run.x + side * (THINGS[k].w + 1.1), 9), hp = run.hp, log = until(run, () => f.do !== 'hang')
      expect([log.at(-1).t, log.at(-1).thing, f.state, run.killed, run.hp, run.off], k).toEqual(['wrecked', o.k, 'down', [f.id], hp, null])
      expect(abs(run.chase.tilt), k).toBeLessThan(0.2)
    }
    // On the other side nothing happens, and too far away neither.
    const other = hung(1), o = thing(other.run, 'tree', -2.4, 8)
    until(other.run, () => other.run.m > o.z + 2)
    expect(other.f.do).toBe('hang')
  })

  it('he is not carried to the edge by himself: whoever does nothing is tipped over, and no tree helps him', () => {
    for (const side of [-1, 1]) { const { run } = hung(side), x = run.x; run.chase.gap = 99; steps(run, 4); expect(abs(run.x - x)).toBeLessThan(2.2) }
  })

  it('two at once hold each other upright but brake him, and they bite', () => {
    const { run, f } = hung(1), g = behind(run, -1, { n: 1 })
    run.chase.gap = 0
    run.hp = run.max = 1000
    until(run, () => g.do === 'hang')
    const tilt = run.chase.tilt, hp = run.hp
    steps(run, 2.5)
    expect([f.do, g.do, run.off, abs(run.chase.tilt) < abs(tilt) + 0.01]).toEqual(['hang', 'hang', null, true])
    expect(run.pace).toBeLessThan(0.8)
    expect(hp - run.hp).toBeGreaterThanOrEqual(GNAW.bite)
    // First against the one tree, then against the other one, and he is free.
    for (const side of [1, -1]) { thing(run, 'tree', run.x + side * 1.2, 10); until(run, () => !at(run, side), {}, 3) }
    expect([at(run, 1), at(run, -1), run.off, run.killed.length]).toEqual([null, null, null, 2])
  })

  it('has room for one of them on every side', () => {
    // Somebody hangs there already: whoever was on his way to the same side lets it be.
    const { run, f } = hung(1, {}, 'bike', { hp: 1e4, max: 1e4 }), g = behind(run, 1, { n: 1 })
    run.chase.turn = g; run.chase.due = 9
    steps(run, 1)
    expect([run.chase.turn === g, run.chase.beside[1], run.chase.hang[1]]).toEqual([false, null, f])
    // He had reached out before: then the first one loses his hold.
    Object.assign(g, { do: 'reach', state: 'grab', side: 1, along: 1, rest: 0.05, from: 1.25, start: -1.7 })
    run.chase.beside[1] = g
    steps(run, 0.1)
    expect([run.chase.hang[1], f.do]).toEqual([g, 'fly'])
    // The ride it was found on: he lay on the ground and never got up again.
    const ride = go(bor, { by: 'bike', kind: 'normal', seed: 103, knife: 1 }).run
    expect([ride.state === 'run', ride.t < 90]).toEqual([false, true])
  })

  it('behind a ram, and as long as the fire burns, he goes through crates and drums as if they were paper, but never through a stone', () => {
    const at2 = (k: string, kit: object, boost = false) => { const run = empty('moto', { kit }), o = thing(run, k, 0, 9); if (boost) stepRun(run, { boost: true }); const log = until(run, () => run.state !== 'run' || run.m > o.z + 3, {}, 3); return { run, o, log } }
    for (const k of ['crates', 'drum', 'bale']) {
      expect([at2(k, {}).run.state, at2(k, { turbo: 1 }).run.state], k).toEqual(['lost', 'lost'])
      for (const { run, o, log } of [at2(k, { ram: 1 }), at2(k, { turbo: 1 }, true)]) expect([run.state, run.hp, o.burst, run.off, names(log).includes('through')], k).toEqual(['run', 100, true, null, true])
    }
    for (const k of ['rock', 'tree', 'wreck']) {
      expect(at2(k, { ram: 1 }).run.state, k).toBe('lost')
      // In the fire it costs him the fire and a stumble, and nothing more.
      const { run, o, log } = at2(k, { turbo: 1 }, true)
      expect([run.state, run.hp < 100 && run.hp > 80, run.trim.boost, !!o.burst, names(log).includes('trip')], k).toEqual(['run', true, 0, false, true])
    }
  })

  it('whoever has no strength left is pulled down, and then it is his knife or the end', () => {
    const { run, f } = hung(1, {}, 'bike', { hp: 20 })
    const log = until(run, () => run.state !== 'run')
    expect([names(log).filter((t) => t !== 'claw'), run.hp, run.taken]).toEqual([['thrown', 'caught', 'lost'], 0, f.id])
    const armed = hung(1, {}, 'bike', { hp: 20, knife: 1 }).run
    until(armed, () => armed.held)
    stepRun(armed, { stab: true })
    until(armed, () => !armed.off, { tap: true })
    // With a little breath he rides on.
    expect([armed.state, armed.hp]).toEqual(['run', armed.max * LIE.breath])
    // Iron health gets up once more, before anybody lays a hand on him.
    const iron = hung(1, {}, 'bike', { hp: 12, rise: true }), up = until(iron.run, () => names(up0(iron.run)).length > 0 || iron.run.hp > 40, {}, 9)
    expect([iron.run.hp > 30, iron.run.state, names(up).includes('caught')]).toEqual([true, 'run', false])
  })
})
const up0 = (run: any) => (run.rise ? [] : [{ t: 'rise' }])

describe('Sever ride: whoever leaps', () => {
  const perched = (by = 'bike', x = 5) => { const run = empty(by, {}, oak), f = add(run, 60, x, { look: 'leaper', do: 'perch', side: 1 }); return { run, f } }

  it('crouches, and lands where he would be: he steers out of the line in time, or has him on the handlebar', () => {
    for (const x of [5, -5]) {
      const side = Math.sign(x), { run, f } = perched('bike', x), log = until(run, () => f.do === 'aim')
      expect([names(log), f.side, f.line.length]).toEqual([['coil'], side, 2])
      // To either side, and there is time for it.
      steps(run, 0.35)
      const miss = until(run, () => f.state === 'past', { dir: -side })
      expect([names(miss).includes('close'), run.hp]).toEqual([true, 100])
      const other = perched('bike', x)
      until(other.run, () => other.f.do === 'aim')
      steps(other.run, 0.35)
      until(other.run, () => other.f.state === 'past', { dir: side })
      expect([other.run.hp, at(other.run, side)]).toEqual([100, null])
      // Who goes straight on has him on the handlebar.
      const slow = perched('bike', x)
      until(slow.run, () => slow.f.do === 'hang')
      expect([slow.run.hp, slow.run.chase.hang[side]]).toEqual([100 - BICYCLE.claw, slow.f])
    }
    expect(LEAP.sign + LEAP.air).toBeGreaterThan(1.2)
  })

  it('on the motorcycle he lands on the seat: left, right, left shakes him off', () => {
    const { run, f } = perched('moto')
    until(run, () => run.chase.seat)
    expect([f.do, run.hp, run.chase.tilt]).toEqual(['ride', 100, 0])
    steps(run, 0.2, { dir: 1 })
    steps(run, 0.2, { dir: -1 })
    expect(!!run.chase.seat).toBe(true)
    const log = steps(run, 0.1, { dir: 1 })
    expect([names(log), run.chase.seat, f.do, run.hp]).toEqual([['shake', 'off'], null, 'fly', 100])
    // Slowly does not help, and he bites.
    const calm = perched('moto')
    until(calm.run, () => calm.run.chase.seat)
    steps(calm.run, 3.6, (_: any, i: number) => ({ dir: Math.floor(i / 72) % 2 ? 1 : -1 }))
    expect([!!calm.run.chase.seat, calm.run.hp]).toEqual([true, 100 - SEAT.bite * 2])
  })
})

describe('Sever ride: what hangs on the motorcycle', () => {
  const run = (kit: object = {}) => empty('moto', { kit }, farm)
  const caught = (kit: object, look = 'sprinter') => { const q = run(kit), f = behind(q, 1, { look, n: 1 }); until(q, () => f.do === 'hang'); return { q, f } }
  it('the plates halve what a grip costs, and with spikes at the wheels he gets to the side faster', () => {
    expect([100 - caught({}).q.hp, 100 - caught({ plates: 1 }).q.hp]).toEqual([MOTORCYCLE.claw, Math.round(MOTORCYCLE.claw / 2)])
    const far = (kit: object) => { const q = run(kit); steps(q, 0.7, { dir: 1 }); return q.x }
    expect(far({ spikes: 1 })).toBeGreaterThan(far({}) * 1.3)
  })
  it('the ram throws aside whoever stands there, the big ones too, and they count', () => {
    const q = run({ ram: 1 }), a = add(q, 20, 0.2), b = add(q, 26, -0.1, { look: 'heavy', slow: true, hp: 2 })
    for (const f of [a, b]) f.wave = 9
    steps(q, 2)
    expect([a.state, b.state, q.killed.length, q.off, q.hp > 80]).toEqual(['down', 'down', 2, null, true])
    // Without it a big one throws him.
    const bare = run(), c = add(bare, 20, 0.1, { look: 'heavy', slow: true, hp: 2, wave: 9 })
    until(bare, () => bare.off)
    expect([!!bare.off, bare.hp, c.state]).toEqual([true, 100 - MOTORCYCLE.fall, 'seen'])
  })
  it('the fire leaves all of them behind and nobody holds on', () => {
    const { q, f } = caught({ turbo: 1 }), g = behind(q, -1, { z: q.m - 4 }), log = stepRun(q, { boost: true })
    expect([names(log), f.do, at(q, 1)]).toEqual([['boost', 'off'], 'fly', null])
    steps(q, 2)
    expect([g.z - q.m < -7, q.hp]).toEqual([true, 100 - MOTORCYCLE.claw])
  })
})

describe('Sever ride: how it goes on', () => {
  it('whoever has to wait behind him gives up after a few seconds', () => {
    for (const by of ['bike', 'moto']) {
      const run = empty(by), l = [0, 1, 2].map((i) => behind(run, i % 2 ? 1 : -1, { breath: run.feel.breath[0] + i }))
      run.chase.gap = 1e3
      const log = until(run, () => l.every((f) => f.do === 'spent'), {}, 20)
      expect(log.filter((e) => e.t === 'spent').length, by).toBe(3)
      expect([run.feel.breath[0] >= 3, run.feel.breath[1] <= 5.5, run.t < run.feel.breath[0] + 3.5]).toEqual([true, true, true])
      steps(run, 2)
      for (const f of l) expect(run.m - f.z, by).toBeGreaterThan(8)
    }
  })

  it('beside him they keep away from his wheel, and whoever he swerves into is only pushed', () => {
    const run = empty(), f = behind(run, 1, { z: run.m + 0.4 })
    run.chase.gap = 99
    const log = steps(run, 1, { dir: 1 })
    expect([run.hp, f.state, log.filter((e) => e.t === 'grip').length]).toEqual([100, 'seen', 0])
    // Right into somebody who stands there is something else.
    const q = empty(), g = add(q, 12, 0.1, { wave: 9 })
    steps(q, 1.3)
    expect([g.do, q.hp]).toEqual(['hang', 100 - BICYCLE.claw])
  })

  it('whoever runs behind him runs around a post: only who is beside him can be led against it', () => {
    const run = empty(), f = behind(run, 1)
    run.chase.gap = 99
    thing(run, 'pole', 1.25, 12)
    const log = steps(run, 2)
    expect([names(log), f.do, run.hp]).toEqual([[], 'chase', 100])
  })

  it('puts on a bandage while he rides: slower, and they come sooner', () => {
    const run = empty('bike', { hp: 40 }), log = steps(run, 2.6, (_: any, i: number) => (i ? {} : { heal: 30, long: 2 }))
    expect([names(log), run.hp]).toEqual([['cure', 'heal'], 70])
    const free = empty()
    steps(free, 2.6)
    expect(run.m).toBeLessThan(free.m * 0.8)
  })

  it('the last sixty metres are free, whoever hangs there lets go, and it is over', () => {
    const run = empty(), road = depot, f = behind(run, 1), g = behind(run, -1, { breath: 99 })
    until(run, () => f.do === 'hang' || g.do === 'hang')
    run.m = road.length - BICYCLE.quiet - 1
    for (const q of run.near) q.z = run.m + 0.5
    const hp = run.hp, log = until(run, () => run.state !== 'run', {}, 20)
    expect([run.state, names(log).includes('calm'), run.hp, at(run, 1), at(run, -1)]).toEqual(['done', true, hp, null, null])
  })

  it('counts who was shot, torn off or run over, and nobody who only lost his hold', () => {
    const s: any = {}, { run } = go(depot, { by: 'bike', seed: 8, kind: 'good', shots: 3, rate: 0.5, hp: 1e4, max: 1e4 }), { stats } = run.chase
    expect([run.state, stats.torn > 1, run.killed.length > stats.torn]).toEqual(['done', true, true])
    for (const id of run.killed) expect(run.foes.find((f: any) => f.id === id).state).toBe('down')
    expect(run.foes.filter((f: any) => f.do === 'fly').every((f: any) => !run.killed.includes(f.id))).toBe(true)
    expect(finishRun(s, run).killed).toBe(run.killed.length * 2)
    // With the last one the road is free from the next time on. This ride goes on as it was: nobody makes way for him.
    const last = startRun({ roads: { depot: { v: 2, of: depot.groups.reduce((a: number, g: any) => a + g.n, 0), dead: depot.groups.flatMap((g: any) => Array.from({ length: g.n }, (_, i) => g.id + (i + 1))).slice(1) } } }, depot, false, 3, { by: 'bike' })
    const f = last.near.find((q: any) => q.do === 'stand') || (until(last, () => last.near.some((q: any) => q.state === 'seen')), last.near.find((q: any) => q.state === 'seen'))
    until(last, () => canShoot(last, f))
    stepRun(last, { shoot: f.id, armed: 1 })
    steps(last, 1)
    expect([last.free, last.chase.over, last.killed.length]).toEqual([true, false, 1])
  })

  it('the very first ride is gentle: fewer of them, and they run along for longer', () => {
    const size = (first: boolean) => { let n = 0; for (let seed = 1; seed < 9; seed++) n += startRun({}, depot, false, seed, { by: 'bike', first }).foes.length; return n }
    expect(size(true)).toBeLessThan(size(false) * 0.85)
    const run = Object.assign(empty('bike', { first: true })), f = behind(run, 1)
    until(run, () => f.do === 'reach')
    expect(f.along).toBeGreaterThan(BICYCLE.along * 1.3)
    expect(run.chase.waves.some((w: any) => w.two)).toBe(false)
  })
})

describe('Sever ride: how hard it is', () => {
  // Riders without armour and without a shot: one who leads them well against what stands there, an average one, and one who sleeps. With a knife at his
  // belt also one who plays it for the first time and does everything late, and one who only hammers on both buttons.
  const N = 14
  it.each(RIDES.map(([road, by]) => [road.id + ' with the ' + by, road, by] as const))('%s', async (_, road, by) => {
    const many = async (kind: string, knife: number) => { let ok = 0, hp = 0, sec = 0; for (let seed = 1; seed <= N; seed++, await breathe()) { const { run } = go(road, { by, kind, seed: seed * 5, back: seed % 2 === 0, knife }); if (run.state === 'done') { ok++; hp += run.hp; sec += run.t } } return { ok: ok / N, hp: ok ? hp / ok : 0, sec: ok ? sec / ok : 0 } }
    const good = await many('good', 0), normal = await many('normal', 0), armed = await many('normal', 1), sleepy = await many('sleepy', 1), slow = await many('slow', 1), wild = await many('wild', 0)
    expect(good.ok).toBeGreaterThan(0.6)
    expect(good.hp).toBeGreaterThan(30)
    expect(normal.ok).toBeGreaterThan(0.44)
    expect(armed.ok).toBeGreaterThanOrEqual(Math.max(0.6, normal.ok))
    // Somebody new gets there as well, with less of his health. Hammering on the buttons is worth nothing, and doing nothing even less.
    expect(slow.ok).toBeGreaterThan(road.length > 800 ? 0.3 : 0.42)
    if (road.length > 500) { expect(slow.hp).toBeLessThan(good.hp); expect(normal.hp).toBeLessThan(good.hp + 4) }
    // The two nearest roads are short: there even that may do.
    if (road.length > 500) expect([sleepy.ok < 0.3, wild.ok < 0.6, wild.ok < normal.ok - 0.25], [sleepy.ok, wild.ok, normal.ok].join()).toEqual([true, true, true])
    expect(good.sec).toBeGreaterThan(road.length / (by === 'bike' ? 11.2 : 17.2))
    expect(good.sec).toBeLessThan(75)
  }, 180000)
})

// ---------- the real thing ----------
type Way = { by?: string, gun?: string | null, seed?: number, s?: any, hung?: object, road?: any, knife?: number }
let r: any, R: any, shots = 0
const box = () => document.getElementById('run')!, $ = (q: string) => box().querySelector(q) as HTMLElement
const thumb = (type: string, x: number, id = 1, q?: string) => (q ? $(q) : box()).dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: innerHeight * 0.8 }), { pointerId: id, pointerType: 'touch' }))
const frames = (sec: number) => { for (let i = 0; i < Math.round(sec * 60) && !r.over; i++) r.frame(1 / 60) }
const wait = (done: () => any, sec = 14) => { for (let i = 0; i < sec * 60 && !r.over; i++) { if (done()) return true; r.frame(1 / 60) } return !!done() }
const start = ({ by = 'bike', gun = null, seed = 5, s = {}, hung = undefined, road = depot, knife = 0 }: Way = {}) => {
  document.getElementById('run')?.remove()
  shots = 0
  R = new T.WebGLRenderer()
  r = createRunner({ R, s, road, by, hung, gun, shots: () => 30 - shots, rate: 0.3, knife, seed, retry: true, names: { to: '', here: '', link: '', opens: '', advice: '', broke: '' }, onShot: () => { shots++ }, onStab() {}, onHeal() {}, onHurt() {}, onLost() {}, onEnd() {} })
  frames(0.1)
  return r.run
}
// Nobody else is on the way, one runs behind him on that side and it is his turn.
const alone = (side: number, more: object = {}) => {
  const { run } = r
  Object.assign(run, { foes: [], near: [], things: [] })
  Object.assign(run.chase, { waves: [{ i: 0, at: 0, kind: 'few', beat: 1, two: true, cried: null }], next: 0, wave: 0, gap: 0, sights: [] })
  return behind(run, side, more)
}
const XL = () => innerWidth * 0.08, XR = () => innerWidth * 0.92

describe('Sever ride: his thumbs', () => {
  beforeAll(() => {
    window.matchMedia = ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {} })) as never
    Object.assign(window, { innerWidth: 734, innerHeight: 373 })
  })
  beforeEach(() => { document.body.innerHTML = '' })

  it('the edge glows where somebody is, the arrow there turns gold when something stands ahead, and steering to it tears him off', () => {
    const run = start()
    thumb('pointerdown', XR())
    frames(0.5)
    expect([run.x > 0.5, $('.pad.r').className]).toEqual([true, 'pad r down'])
    thumb('pointerup', XR())
    frames(0.6)
    const f = alone(1)
    wait(() => f.do === 'reach')
    frames(0.4)
    expect([$('.pad.r').classList.contains('lure'), $('.pad.l').classList.contains('lure'), +$('.edge.r').style.opacity > 0.15, $('.edge.l').style.opacity || '0']).toEqual([false, false, true, '0'])
    const o = thing(run, 'tree', run.x + 4.4, 16)
    frames(1 / 60)
    expect([$('.pad.r').classList.contains('lure'), $('.pad.l').classList.contains('lure')]).toEqual([true, false])
    // The thumb comes down on that side, and he steers there: no blow, nothing else.
    const x = run.x
    thumb('pointerdown', XR())
    wait(() => run.x > o.x - 1.4 || run.m > o.z + 1)
    thumb('pointerup', XR())
    wait(() => f.state === 'down' || run.m > o.z + 1)
    frames(1 / 60)
    expect([run.x > x + 1, f.do, run.hp, run.killed, $('.pad.r').classList.contains('lure')]).toEqual([true, 'smash', 100, [f.id], false])
  })

  it('hammering on both buttons gets rid of nobody', () => {
    const run = start(), a = alone(1, { n: 1 }), b = behind(run, -1, { n: 1 })
    run.chase.waves[0].beat = 0.25
    wait(() => a.do === 'hang' && b.do === 'hang')
    expect([a.do, b.do]).toEqual(['hang', 'hang'])
    for (let i = 0; i < 6; i++) { thumb('pointerdown', XL(), 1); thumb('pointerdown', XR(), 2); frames(0.1); thumb('pointerup', XL(), 1); thumb('pointerup', XR(), 2); frames(0.1) }
    expect([a.do, b.do, run.killed.length]).toEqual(['hang', 'hang', 0])
  })

  it('the gun fires with its own button while the other thumb steers', () => {
    const run = start({ gun: 'pistol' }), f = alone(-1), g = add(run, 30, 0.5, { slow: true, do: 'stand' })
    frames(0.05)
    wait(() => f.do === 'reach')
    const x = run.x
    thumb('pointerdown', 600, 2, '[data-run=fire]')
    thumb('pointerdown', XL(), 1)
    frames(0.3)
    expect([run.x < x - 0.3, shots, g.state]).toEqual([true, 1, 'down'])
  })

  it('a pause in the middle of a grip stops everything, the phone can be turned, and afterwards there is a slow moment', () => {
    const run = start(), f = alone(1)
    wait(() => f.do === 'reach')
    thumb('pointerdown', XL(), 3)
    frames(0.3)
    const { rest } = f
    window.dispatchEvent(new Event('blur'))
    expect([r.paused, $('.slip').hidden]).toEqual([true, false])
    frames(2)
    expect([f.rest, f.do, run.hp]).toEqual([rest, 'reach', 100])
    // Upright, and back again.
    Object.assign(window, { innerWidth: 373, innerHeight: 734 }); window.dispatchEvent(new Event('resize')); frames(0.5)
    Object.assign(window, { innerWidth: 734, innerHeight: 373 }); window.dispatchEvent(new Event('resize')); frames(0.5)
    expect([r.paused, f.rest]).toEqual([true, rest])
    r.act('on')
    frames(0.2)
    // Less than half of it has gone by, and the thumb from before is forgotten.
    expect(rest - f.rest).toBeLessThan(0.11)
    // Whoever hangs there lets nobody turn round.
    wait(() => f.do === 'hang')
    r.act('pause')
    expect($('[data-run=quit]')).toBeTruthy()
  })

  it('he lies there, and one tap anywhere gets him up again', () => {
    const run = start({ knife: 1 }), f = alone(1, { n: 1 })
    expect([$('.blade').hidden, $('.blade').children.length]).toEqual([false, 1])
    wait(() => run.off)
    expect([f.do, run.off.tip]).toEqual(['pin', true])
    thumb('pointerdown', XL()); frames(0.1); thumb('pointerup', XL())
    // He is held down there: the red button, and wherever the thumb comes down, it is the knife.
    wait(() => run.held)
    frames(1 / 30)
    expect([$('.grip').hidden, box().classList.contains('held'), $('.grip').textContent]).toEqual([false, true, 'Бейте!'])
    thumb('pointerdown', XL()); frames(1 / 30); thumb('pointerup', XL())
    expect([run.held, f.state, run.knife, $('.tip').textContent, box().classList.contains('held'), $('.blade').hidden]).toEqual([null, 'down', 0, 'Нож сломан', false, true])
    // Then he only has to get up.
    expect([!!run.off, $('.pad.l').classList.contains('rise')]).toEqual([true, true])
    thumb('pointerdown', 367)
    frames(0.1)
    expect([run.off, $('.pad.l').classList.contains('rise')]).toEqual([null, false])
  })

  it('without a knife there is no button and no second chance: their hands, and then it is dark', () => {
    const run = start(), f = alone(-1, { n: 1 })
    expect($('.blade').hidden).toBe(true)
    wait(() => run.state !== 'run')
    expect([run.state, run.taken, r.over, r.view.gone, $('.grip').hidden]).toEqual(['lost', f.id, true, true, true])
    // A try begins anew with one tap.
    expect([$('.slip').hidden, $('[data-run=again]').textContent]).toEqual([false, 'Ещё раз'])
  })

  it('shows him how once: a hand and one line, kept in his save', () => {
    const s: any = { count: {} }, run = start({ s })
    expect(run.chase.gentle).toBe(true)
    let f = alone(-1)
    wait(() => f.do === 'reach')
    frames(0.05)
    expect([$('.tip').textContent, $('.hint').hidden, s.count['met:run:scrape']]).toEqual(['Проедьте впритирку к преграде: он слетит', false, 1])
    thing(run, 'tree', run.x - 1.4, 14)
    wait(() => f.state === 'down')
    frames(0.1)
    expect($('.hint').hidden).toBe(true)
    // The next ride is a real one, and nobody explains anything.
    const next = start({ s })
    f = alone(-1)
    wait(() => f.do === 'reach')
    frames(0.05)
    expect([next.chase.gentle, $('.hint').hidden, $('.tip').textContent!.includes('впритирку')]).toEqual([false, true, false])
    for (const text of ['Проедьте впритирку к преграде: он слетит', 'Скиньте его о преграду, пока не упали!', 'Он сзади! Влево, вправо, влево', 'Коснитесь экрана, чтобы встать', 'Нож сломан', 'Нож выдержит ещё раз']) expect(text.length).toBeLessThanOrEqual(48)
  })

  it('he sees himself from behind and above from the first picture to the last one, every picture is drawn once, and nobody stands right before the camera', () => {
    for (const by of ['bike', 'moto']) {
      const run = start({ by, road: by === 'bike' ? depot : farm }), { cam, scene } = r.view, groups = () => scene.children.filter((o: any) => o.rotation.order === 'YXZ' && o !== cam), me = groups().find((o: any) => o.children.some((q: any) => q.isSkinnedMesh))
      R.small = R.large = 0
      let n = 0, off = 0, low = 9, near = 99
      // One of them comes from behind, runs past the camera and pulls until it lies there, and nobody helps him.
      alone(1, { n: 1, z: run.m - 12 })
      for (; n < 1500 && !r.over; n++) {
        r.frame(1 / 60)
        cam.updateMatrixWorld()
        const at = new T.Vector3(me.position.x, 1, me.position.z).project(cam)
        expect([me.position.x === run.x, me.position.z <= -run.m, cam.position.z - me.position.z > 3.4, abs(at.x) < 0.3, at.y < 0.3 && at.y > -0.75]).toEqual([true, true, true, true, true])
        if (run.off) { off++; low = min(low, cam.position.y) } else expect(cam.position.y).toBeGreaterThan(3)
        for (const g of groups()) if (g !== me && g.visible) near = min(near, cam.position.z - g.position.z)
      }
      expect([run.state, off > 20, low < 3.5, near > 0.7 && near < 4, R.small, R.large]).toEqual(['lost', true, true, true, 0, n])
    }
  })

  it('goes from one end to the other with the picture on every road, and leaves nothing behind', async () => {
    for (const [road, by] of [[oak, 'bike'], [town, 'moto']] as const) {
      const run = start({ by, road, gun: 'pistol', hung: by === 'moto' ? { ram: 1, lamp: 1, turbo: 1 } : undefined, seed: 9, knife: 99 }), put = (s: number, q = 1) => { thumb('pointerdown', s < 0 ? XL() : XR(), q); r.frame(1 / 60); thumb('pointerup', 0, q) }
      const { rider, RIDERS } = await import('../../sever/tools/rider.js' as string), bot = rider({ ...RIDERS.good, seed: 9 })
      let held = 0
      for (let i = 0; i < 9000 && run.state === 'run'; i++) {
        run.hp = 100
        const q = bot(run)
        if (q.dir !== held) { if (held) thumb('pointerup', 0, 7); if (q.dir) thumb('pointerdown', q.dir < 0 ? XL() : XR(), 7); held = q.dir }
        if (run.held || q.tap) put(1)
        if (i % 300 === 0) { r.act('fire'); await breathe() }
        r.frame(1 / 60)
        expect(Number.isFinite(run.x + run.m + run.hp + run.chase.tilt + r.view.cam.position.y + r.view.cam.rotation.z)).toBe(true)
      }
      expect([road.id, run.state, run.killed.length > 0]).toEqual([road.id, 'done', true])
      r.end(true)
      expect(document.getElementById('run')).toBe(null)
    }
  }, 120000)
})
