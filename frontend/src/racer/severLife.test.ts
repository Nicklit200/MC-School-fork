import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

// The people at home, in yards of paper and in the real game. Only the renderer is missing, and time passes when the test says so.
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
// The house is drawn with pictures from a file, and nobody loads them here.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))
// @ts-ignore: three comes without types
import { Group } from 'three'
import { intoHouse } from './severHouse'
// @ts-ignore: plain JS game module
import { IDS, sync, topOf } from '../../sever/estate.js'
// @ts-ignore: plain JS game module
import { createWorld } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { createLife } from '../../sever/life.js'
// @ts-ignore: plain JS game module
import { TALKS, choose, mood, partners } from '../../sever/gossip.js'
// @ts-ignore: plain JS game module
import { HOMES, home as house } from '../../sever/homes.js'
// @ts-ignore: plain JS game module
import { BUILDS, FOLK } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { SHELTER } from '../../sever/plot.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// Hours of play in one go: on a busy machine they take more than a minute, and vitest takes a run that has not listened to it
// for so long for dead. Between two tests it is heard.
afterEach(() => new Promise<void>((r) => { setImmediate(r) }))

const ALL = Object.keys(FOLK), DONE = -9999, ROOMS = ['workshop', 'carpentry', 'smeltery', 'garage', 'kitchen']
const HOMES_AT: Record<string, [number, number]> = { gunsmith: [-8, 14], carpenter: [-13, 8], smelter: [-14, 0], mechanic: [14, 8], farmer: [-8, -8] }
const folk = (who = ALL, t = DONE) => Object.fromEntries(who.map((k) => [k, { x: HOMES_AT[k][0], z: HOMES_AT[k][1], t }]))
const STATIONS = [{ t: 'bench', x: -3, z: 5, rot: 0 }, { t: 'saw', x: -6, z: 5, rot: 0 }, { t: 'furnace', x: -8.5, z: 2, rot: 0 }, { t: 'gunbench', x: -3, z: 9, rot: 0 }, { t: 'garage', x: 7, z: 7, rot: 0 }, { t: 'field', x: -3, z: -5, rot: 0, crop: 'cabbage', grown: 0.3 }, { t: 'coop', x: -4, z: 13, rot: 0, feed: 2, egg: 0, eggs: 0 }]
// The same luck in every run.
const luck = (n: number) => () => ((n = (n * 16807) % 2147483647) / 2147483647)
function village(more: object = {}, extra: Record<string, unknown> = {}) {
  const s = Object.assign(inv.fresh(), { x: 14, z: 14, built: structuredClone(STATIONS), folk: folk() }, more) as any
  // Everybody has a room in his wing of the great house, see estate.js.
  if (!(more as any).estate) { intoHouse(s); for (const k of ROOMS) s.estate[k] = Math.max(s.estate[k], k === 'kitchen' ? 1 : 2); sync(s) }
  const g: any = { s, world: createWorld(new Group(), s, true), foes: [], play: vi.fn(), burst: vi.fn(), clock: () => 0, called: () => null, usable: (o: any) => o.t !== 'friend', calm: () => true, point: (x: number, y: number, z: number) => [400 + x * 20, 200 + z * 16 - y * 12], finished: vi.fn(), dice: luck(4711), ...extra }
  document.getElementById('chatter')?.remove()
  const life = createLife(g)
  life.start()
  const run = (seconds: number, each?: (t: number) => void, dt = 0.05) => { for (let t = 0; t < seconds; t += dt) { s.time += dt; life.update(dt); life.show(dt, false, t); each?.(t) } }
  return { s, g, life, run, world: g.world, of: (k: string) => life.list.find((p: any) => p.k === k) }
}
// He steps out of his door or in: there he is allowed to be in the wall.
const doorway = (p: any) => p.inside || p.out || p.at?.enter
const stuckIn = (world: any, p: any) => !doorway(p) && world.blocked(p.o.x, p.o.z, 0.15, 'hero')

describe('Sever people at home', () => {
  it('have their round: work, fire, well, door and a word with each other, calmly and never through anything', () => {
    const v = village({}, { dice: luck(99) }), seen: Record<string, Set<string>> = Object.fromEntries(ALL.map((k) => [k, new Set()])), last: Record<string, [number, number]> = {}
    const watch = () => {
      for (const p of v.life.list) {
        expect(stuckIn(v.world, p), p.k + ' at ' + p.o.x + ':' + p.o.z).toBe(false)
        if (p.at && !p.way) seen[p.k].add(p.at.id)
        const [x, z] = last[p.k] || [p.o.x, p.o.z]
        // Nobody appears somewhere else all at once, and nobody runs without a reason.
        expect(Math.hypot(p.o.x - x, p.o.z - z), p.k).toBeLessThan(0.1 * 2.6)
        last[p.k] = [p.o.x, p.o.z]
      }
    }
    v.run(2700, watch, 0.1)
    // The mechanic is so much at his work that he comes to the well only now and then.
    for (let i = 0; i < 36 && ALL.some((k) => seen[k].size < 5); i++) v.run(100, watch, 0.1)
    for (const k of ALL) expect([...seen[k]].sort(), k).toEqual(['chat', 'door', 'fire', 'well', 'work'])
    // He stood somewhere else the whole time, and nobody touched him.
    expect([v.s.x, v.s.z]).toEqual([14, 14])
  }, 60000)

  it('work with their hands: strokes can be heard and seen, but only where he is near', () => {
    // Between the workshop, the smeltery and the carpenter's room.
    const v = village({ x: -8.6, z: -1.2 })
    v.run(240)
    const heard = new Set(v.g.play.mock.calls.map(([k]: [string]) => k))
    expect(['nail', 'handsaw', 'rasp', 'anvil', 'poke'].filter((k) => heard.has(k)).length).toBeGreaterThan(2)
    for (const [, loud] of v.g.play.mock.calls) expect(loud).toBeLessThanOrEqual(0.6)
    Object.assign(v.s, { x: 18, z: 18.4 })
    v.run(1)
    v.g.burst.mockClear()
    v.run(120)
    expect(v.g.burst).not.toHaveBeenCalled()
  })

  it('never stand inside anything, in an hour of play in houses of every size', () => {
    for (const n of [3, 77, 1234]) {
      const dice = luck(n), s = Object.assign(inv.fresh(), { x: 4.6, z: 4.4, folk: folk() }) as any
      for (const id of IDS) s.estate[id] = Math.max(id === 'workshop' ? 1 : 0, Math.floor(dice() * (topOf(id) + 1)))
      for (const b of STATIONS) if (b.t === 'bike') s.built.push(structuredClone(b))
      sync(s)
      const world = createWorld(new Group(), s, true)
      // Some of what grew there is cut and comes up again meanwhile, wherever somebody stands.
      for (const o of world.objects.filter((o: any) => o.node?.tool)) if (dice() < 0.5) inv.gone(s, o.id, true)
      const v = village({ ...s, x: 4.6, z: 4.4 }, { dice }), sick: Record<string, number> = {}
      let searches = 0, way: any[] = [], inside = 0, grown = 0
      const path = v.world.path
      v.world.path = (...a: any[]) => { searches++; return path(...a) }
      // He walks about in the yard himself, right through all of them.
      v.run(1200, (t) => {
        if (!way.length) way = path({ x: v.s.x, z: v.s.z }, { x: dice() * 36 - 18, z: dice() * 36 - 18 })
        const to = way[0]
        if (to) { const l = Math.hypot(to.x - v.s.x, to.z - v.s.z), k = Math.min(1, 1.05 / Math.max(l, 0.01)); v.s.x += (to.x - v.s.x) * k; v.s.z += (to.z - v.s.z) * k; if (l < 0.5) way.shift() }
        if (t - grown > 5) { grown = t; v.world.sprout() }
        // Whatever has just come up under him, he is out of it at once.
        for (const p of v.life.list) { sick[p.k] = stuckIn(v.world, p) ? (sick[p.k] || 0) + 1 : 0; if (sick[p.k] > 8) inside++ }
      }, 0.24)
      expect(inside, 'house ' + n + ' ' + JSON.stringify(s.estate)).toBe(0)
      // A new way is looked for when somebody sets out, and not in every picture.
      expect(searches / 20 / 3, 'searches for one of them in a minute').toBeLessThan(9)
    }
  }, 180000)

  it('make room for him and never hold him up', () => {
    const v = village(), p = v.of('gunsmith')
    v.world.blocked(0, 0, 1)
    for (const q of v.life.list) expect(q.o.r).toBe(0)
    // He runs straight at him: he is out of the way in time.
    let close = 9
    for (let i = 0; i < 12; i++) {
      Object.assign(p, { at: { id: 'wait', x: -2, z: 13 }, way: null, aside: null, left: 99, tried: 0 })
      Object.assign(p.o, { x: -2, z: 13 })
      const a = (i / 12) * Math.PI * 2, from = { x: -2 + Math.sin(a) * 3.4, z: 13 + Math.cos(a) * 3.4 }
      Object.assign(v.s, from)
      v.run(0.1)
      let least = 9
      v.run(1.4, () => { v.s.x -= Math.sin(a) * 4.5 * 0.05; v.s.z -= Math.cos(a) * 4.5 * 0.05; least = Math.min(least, Math.hypot(p.o.x - v.s.x, p.o.z - v.s.z)) })
      close = Math.min(close, least)
    }
    expect(close).toBeGreaterThan(0.33)
  })

  it('leave him the thing they stand at when he comes to it, and take it back when he is gone', () => {
    const v = village({ x: 14, z: 14 }), p = v.of('gunsmith'), bench = v.world.objects.find((o: any) => o.t === 'gunbench'), by = { x: bench.x + Math.sin(bench.rot) * 0.98, z: bench.z + Math.cos(bench.rot) * 0.98 }
    Object.assign(p, { at: { id: 'work', ...by, look: bench, bench, hands: 'file' }, way: null, left: 60 })
    Object.assign(p.o, by)
    for (const q of v.life.list) if (q !== p) Object.assign(q, { at: { id: 'wait', x: q.o.x, z: q.o.z }, way: null, left: 999 })
    v.run(0.2)
    Object.assign(v.s, { x: by.x + 0.7, z: by.z + 0.2 })
    v.run(2.5)
    // The room is small: he is out of the way, as far as the walls let him.
    expect(Math.hypot(p.o.x - v.s.x, p.o.z - v.s.z)).toBeGreaterThan(1.2)
    expect(v.life.close()).toBeNull()
    Object.assign(v.s, { x: 12, z: 12 })
    v.run(6)
    expect(Math.hypot(p.o.x - by.x, p.o.z - by.z)).toBeLessThan(0.3)
  })

  it('wait for him when he comes to talk, and turn to him', () => {
    const v = village({ x: 4, z: 12 }), p = v.of('carpenter')
    Object.assign(p.o, { x: -1, z: 13 })
    p.at = p.way = null
    v.run(1.5)
    v.g.called = () => p.o
    v.run(0.6)
    const at = [p.o.x, p.o.z]
    v.run(3, () => { v.s.x += (p.o.x + 1 - v.s.x) * 0.05; v.s.z += (p.o.z - v.s.z) * 0.05 })
    expect([p.o.x, p.o.z]).toEqual(at)
    expect(Math.cos(Math.atan2(v.s.x - p.o.x, v.s.z - p.o.z) - p.o.g.rotation.y)).toBeGreaterThan(0.95)
    expect(v.life.close()).toBe(p.o)
  })

  it('run home when an attack begins and come out again afterwards', () => {
    const v = village({ x: 2, z: 13 })
    v.run(30)
    v.s.wave = 1
    let fast = 0
    v.run(14, () => { for (const p of v.life.list) fast = Math.max(fast, p.v) })
    expect(fast).toBeGreaterThan(3.5)
    for (const p of v.life.list) {
      expect([p.inside, p.o.empty], p.k).toEqual([true, true])
      // He is in his room, or in the shelter by the house, and not before the door.
      expect(v.world.inHouse(p.o.x, p.o.z), p.k).toBe(true)
    }
    Object.assign(v.s, { x: v.of('gunsmith').o.x, z: v.of('gunsmith').o.z })
    expect(v.life.close()).toBeNull()
    v.run(60)
    expect(v.life.list.every((p: any) => p.inside)).toBe(true)
    v.s.wave = 0
    v.run(12)
    for (const p of v.life.list) expect([p.inside, p.o.g.visible, p.o.empty], p.k).toEqual([false, true, false])
    // The page was opened again in the middle of the fight.
    v.s.wave = 2
    v.life.start()
    expect(v.life.list.every((p: any) => p.inside)).toBe(true)
    // Somebody who has got into the yard is enough.
    v.s.wave = 0
    v.life.start()
    v.g.foes.push({ alert: true, sleep: false, spec: { timid: false } })
    v.run(14)
    expect(v.life.list.every((p: any) => p.inside)).toBe(true)
  })

  it('stand still while the house grows, and find their things again', () => {
    const v = village({ x: 2, z: 13 }), p = v.of('gunsmith')
    v.run(5)
    const before = v.life.list.map((q: any) => [q.o.x, q.o.z])
    for (let i = 0; i < 40; i++) v.life.show(0.05, true, i)
    expect(v.life.list.map((q: any) => [q.o.x, q.o.z])).toEqual(before)
    // Where he stands there may be a wall now: he steps beside it.
    Object.assign(p.o, { x: -10, z: -7 })
    v.life.show(0.05, true, 9)
    expect(v.world.blocked(p.o.x, p.o.z, 0.2)).toBe(false)
    let worked = false
    v.run(400, () => { expect(stuckIn(v.world, p)).toBe(false); worked ||= p.at?.id === 'work' && !p.way })
    expect(worked).toBe(true)
  })

  it('get along in any game: nobody there, one of them, an old one, without stations', () => {
    const none = village({ folk: {} })
    none.run(5)
    expect(none.life.list).toEqual([])
    // Games from before know no direction and only the gunsmith.
    const old = inv.restore(JSON.stringify({ ...inv.fresh(), time: 900, folk: { gunsmith: { x: -8, z: 14, t: 0 } } }), null) as any, one = village({ ...old, x: 14, z: 14 })
    one.run(300, () => expect(stuckIn(one.world, one.life.list[0])).toBe(false))
    expect([one.life.list.length, one.life.list[0].home.t]).toEqual([1, 'room'])
    // On the first day there is no station at all.
    const bare = village({ built: [], estate: inv.fresh().estate })
    bare.run(200)
    expect(bare.life.list.some((p: any) => p.at?.id === 'work')).toBe(false)
  })

  it('wait beside the hero and then at the fire as long as nobody has told them where they may live', () => {
    const all = folk(ALL) as any
    // The tent was put somewhere for the time being, long ago, and the game was opened again since then.
    all.smelter = { ...all.smelter, t: 0, raw: 1 }
    const v = village({ folk: all, time: 5000, x: -1.4, z: 3.6 }), p = v.of('smelter'), fire = v.world.objects.find((o: any) => o.t === 'fire')
    expect(p.home.t).toBe('room')
    let talks = 0
    // He has come home with the hero and stands beside him, with room over his head.
    expect([p.at.id, Math.abs(Math.hypot(p.o.x - v.s.x, p.o.z - v.s.z) - 2.4) < 0.1]).toEqual(['side', true])
    expect((p.o.x - v.s.x) * Math.sin(0.62) + (p.o.z - v.s.z) * Math.cos(0.62)).toBeGreaterThan(-0.6)
    v.run(60)
    v.run(1500, () => {
      if (v.life.talk) { talks++; expect(v.life.talk.who).not.toContain(p) }
      expect(v.life.list.some((q: any) => q !== p && q.at?.pal === p)).toBe(false)
      expect([stuckIn(v.world, p), p.at?.id === 'fire' || !p.at]).toEqual([false, true])
      expect(Math.hypot(p.o.x - fire.x, p.o.z - fire.z)).toBeLessThan(4)
    }, 0.1)
    expect(talks > 0).toBe(true)
    // In a fight he is under the roof like everybody else.
    v.s.wave = 1
    v.run(16)
    expect(p.inside).toBe(true)
    v.s.wave = 0
    v.run(30)
    expect([p.inside, p.at?.id]).toEqual([false, 'fire'])
    // He knows his room now, and begins to live like the others.
    delete v.s.folk.smelter.raw
    v.s.folk.smelter.t = v.s.time
    v.life.show(0.05, true, 1)
    const did = new Set<string>()
    v.run(400, () => { if (p.at && !p.way) did.add(p.at.id) }, 0.1)
    expect([did.has('work'), did.size > 1]).toEqual([true, true])
  }, 60000)

  it('leave no trace in the saved game', () => {
    const v = village({ x: 2, z: 13 }), keys = JSON.stringify(Object.keys(v.s)), people = JSON.stringify(v.s.folk)
    v.run(200)
    expect([JSON.stringify(Object.keys(v.s)), JSON.stringify(v.s.folk)]).toEqual([keys, people])
  })

  it('cost next to nothing', () => {
    const v = village({ x: 2, z: 13 }), empty = village({ x: 2, z: 13, folk: {} }), time = (q: any) => { const t = performance.now(); for (let i = 0; i < 4000; i++) q.life.update(1 / 60); return (performance.now() - t) / 4000 }
    time(v); time(empty)
    // Milliseconds for one picture, on a slow and busy machine.
    expect(time(v) - time(empty)).toBeLessThan(0.6)
  })
})

describe('Sever talks', () => {
  const said = (v: any) => (v.life.talk ? v.life.talk.lines.join(' / ') : '')

  it('come now and then, with an answer, when he is near and nothing else is going on', () => {
    const v = village({ x: -1.4, z: 3.6 }), starts: number[] = [], heard: string[] = []
    let now = '', t0 = 0
    v.run(3600, (t) => {
      const s = said(v)
      if (s && s !== now) { starts.push(t); heard.push(s); for (const p of v.life.talk.who) expect(Math.hypot(p.o.x - v.s.x, p.o.z - v.s.z)).toBeLessThan(8); t0 = t }
      if (s) expect(t - t0).toBeLessThan(14)
      now = s
    }, 0.12)
    expect(starts.length).toBeGreaterThan(9)
    for (let i = 1; i < starts.length; i++) expect(starts[i] - starts[i - 1]).toBeGreaterThan(90)
    // Nothing twice as long as there is something new, and an old one only after a long while.
    for (const [i, h] of heard.entries()) { const j = heard.indexOf(h, i + 1); if (j > 0) expect(starts[j] - starts[i], h).toBeGreaterThan(2000) }
    expect(new Set(heard).size).toBeGreaterThan(9)
    expect(heard.some((h) => h.includes(' / '))).toBe(true)
  }, 90000)

  it('stop at once when something important happens, and never begin then', () => {
    const v = village({ x: -1.4, z: 3.6 })
    let calm = false
    v.g.calm = () => calm
    v.run(400, () => expect(said(v)).toBe(''))
    calm = true
    // Most of the time it is a matter of seconds, now and then of minutes: that hangs on who goes where first.
    for (let i = 0; i < 900 && !said(v); i++) v.run(0.5)
    expect(said(v)).not.toBe('')
    calm = false
    v.run(0.1)
    expect(said(v)).toBe('')
    expect((document.getElementById('chatter') as HTMLElement).hidden).toBe(true)
    calm = true
    v.run(80, () => expect(said(v)).toBe(''))
    // He is far away.
    Object.assign(v.s, { x: 18, z: -18 })
    v.run(300, () => expect(said(v)).toBe(''))
  })

  it('greet him when he comes home, and have a word about the horde he has beaten', () => {
    const v = village({ x: 1.4, z: 3.8 }), first = () => { for (let i = 0; i < 200 && !said(v); i++) { for (const p of v.life.list) if (!p.inside && !p.at?.id?.match(/fire|chat/)) p.left = 0; v.run(0.5) } return said(v) }
    Object.assign(v.s, { zone: 1 })
    v.life.start()
    expect([v.life.list.length, v.life.close()]).toEqual([0, null])
    v.run(60)
    Object.assign(v.s, { zone: 0 })
    v.life.start()
    const hello = (TALKS as any[]).filter((t) => t.when?.({ ...mood(v.s), news: 'home' }) && !t.when(mood(v.s))).map((t) => t.say.map(([, x]: string[]) => x).join(' / '))
    expect(hello.length).toBe(ALL.length)
    expect(hello).toContain(first())
    v.run(10)
    v.s.wave = 3
    v.run(14)
    Object.assign(v.s, { wave: 0, hordes: 1 })
    v.life.hush = 5
    expect(first()).toMatch(/отбились|Отбились|Тишина|Шумные у тебя|Ушли/)
  })

  it('are shown over the head of the one who speaks, one line after the other', () => {
    const v = village({ x: -1.4, z: 3.6 }, { dice: luck(4) }), lines: string[] = [], names: string[] = []
    v.life.hush = 0
    v.run(300, () => { const el = document.getElementById('chatter') as HTMLElement; if (v.life.talk && !el.hidden && el.textContent !== lines.at(-1)) { lines.push(el.textContent as string); names.push(el.dataset.k as string) } })
    expect(lines.length).toBeGreaterThan(1)
    for (const [i, l] of lines.entries()) expect(l.startsWith((FOLK as any)[names[i]].name), l).toBe(true)
  })

  it('have something for everybody: every pair, all of them and each alone, short and in plain Russian', () => {
    const count = (...who: string[]) => TALKS.filter((t: any) => partners(t).sort().join() === who.sort().join()).length
    for (const k of ALL) expect(count(k), k).toBeGreaterThan(12)
    for (const [a, b] of [['gunsmith', 'carpenter'], ['carpenter', 'smelter'], ['gunsmith', 'smelter']]) expect(count(a, b), a + b).toBeGreaterThan(11)
    // The mechanic has come last: a few words with each of them, and with all of them around the fire.
    for (const k of ['gunsmith', 'carpenter', 'smelter']) expect(count('mechanic', k), k).toBeGreaterThan(3)
    for (const k of ['gunsmith', 'carpenter', 'smelter', 'mechanic']) expect(count('farmer', k), k).toBeGreaterThan(2)
    expect(count('gunsmith', 'carpenter', 'smelter')).toBeGreaterThan(1)
    expect(count('gunsmith', 'carpenter', 'smelter', 'mechanic')).toBeGreaterThan(1)
    expect(count(...ALL)).toBeGreaterThan(1)
    for (const t of TALKS as any[]) for (const [k, text] of t.say) {
      expect(ALL, text).toContain(k)
      expect(text.length, text).toBeLessThan(52)
      expect(text, text).toMatch(/^[А-ЯЁ](?:[а-яёА-ЯЁ ,.?:]|(?<=[а-яё])-(?=[а-яё]))+[.?]$/)
    }
    const texts = (TALKS as any[]).map((t) => JSON.stringify(t.say))
    expect(new Set(texts).size).toBe(texts.length)
  })

  it('know what is going on', () => {
    const s = inv.fresh() as any, all = (who: string[], q: any) => { const found = new Set<string>(), old = new Map(); for (let i = 0; i < 200; i++) { const t = choose(who, q, old, luck(i * 7 + 1)); if (!t) break; found.add(t.say[0][1]); old.set(t, i) } return [...found].join(' ') }
    s.count['open:chest'] = 1
    s.folk = folk()
    expect(all(['gunsmith'], mood(s))).not.toMatch(/живот|Перевяжись|Склад забит/)
    Object.assign(s, { food: 10, hp: 20 })
    s.chest = s.chest.map(() => ({ k: 'cloth', n: 20 }))
    expect(all(['gunsmith'], mood(s))).toMatch(/живот.*|Перевяжись/)
    expect(all(['gunsmith'], mood(s))).toMatch(/Склад забит/)
    // Everybody speaks only of the place where he was found himself, and of those who are there.
    expect(all(['gunsmith'], mood(s))).toMatch(/В клетке я спал/)
    s.cast = { cell: 'smelter', lodge: 'gunsmith', adit: 'carpenter' }
    expect(all(['gunsmith'], mood(s))).not.toMatch(/клетк|штольн/)
    expect(all(['gunsmith'], mood(s))).toMatch(/В сторожке/)
    expect(all(['carpenter', 'smelter'], mood(s))).toMatch(/на какую сторону/)
    expect(all(['carpenter', 'smelter'], mood({ ...s, folk: folk(['carpenter', 'smelter']) }))).not.toMatch(/на какую сторону/)
    expect(all(['carpenter', 'gunsmith'], mood(s))).not.toMatch(/сто лет простоит|От твоей пилы/)
    s.home.grade = 1
    s.count['craft:chainsaw'] = 1
    s.hordes = 2
    expect(all(['carpenter', 'gunsmith'], mood(s))).toMatch(/сто лет простоит/)
    expect(all(['carpenter', 'gunsmith'], mood(s))).toMatch(/От твоей пилы/)
    // What has just happened comes first.
    for (let i = 1; i < 9; i++) expect(choose(['smelter'], mood(s, 'won'), new Map(), luck(i * 99)).say[0][1]).toBe('Шумные у тебя соседи.')
    // Nothing in them breaks on an empty game.
    const none = mood(inv.fresh() as any)
    for (const t of TALKS as any[]) expect([true, false, undefined, null], t.say[0][1]).toContain(t.when ? !!t.when(none) : true)
  })
})

describe('Sever homes', () => {
  it('have a face for every trade and grow piece by piece until the roof is on', () => {
    const looks = ALL.map((k) => { const g = house('hut', k), n: number[] = []; g.traverse((m: any) => { if (m.isMesh) n.push(m.geometry.attributes.position.count / 3) }); expect([!!g.userData.leaf, g.userData.top.length, !!HOMES[k]], k).toEqual([true, 3, true]); expect(n.length, k).toBeLessThan(9); expect(n.reduce((a, b) => a + b, 0), k).toBeLessThan(6500); return n.join() })
    expect(new Set(looks).size).toBe(ALL.length)
    for (const k of ALL) {
      const g = house('camp', k), shown = () => { let n = 0; g.traverse((m: any) => { if (m.isMesh && m.visible && m.geometry.drawRange.count < 1e6) n += m.geometry.drawRange.count }); return n }, tent = g.children.at(-1)
      let last = -1
      for (let i = 0; i <= 20; i++) { g.userData.grow(i / 20); expect(shown(), k + i).toBeGreaterThanOrEqual(last); last = shown() }
      expect(g.userData.steps, k).toBeGreaterThan(20)
      expect(tent.visible, k).toBe(false)
      g.userData.grow(0.1)
      expect(tent.visible, k).toBe(true)
    }
    // Whoever is not known here gets a plain one: pictures in the windows ask without a name.
    expect(house('hut', 0).userData.top).toEqual(HOMES.gunsmith.top)
  })

})

describe('Sever people in the game', () => {
  let g: any, s: any
  const near = (t: string) => g.world.objects.find((o: any) => o.t === t), run = (sec: number) => { for (let t = 0; t < sec; t += 1 / 30) { g.update(1 / 30); g.animate(1 / 30) } }
  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // Somebody comes back to a yard with all of them.
    const old = Object.assign(inv.fresh(), { look: { sex: 0, skin: 0, tone: 0, hair: 0, beard: 0, name: 'Ник' }, step: 99, time: 9999, x: 14, z: 14, built: structuredClone(STATIONS), folk: folk() }) as any
    Object.assign(old.count, { 'open:chest': 1, 'open:truck': 1, kill: 1, 'kill:home': 1, house: 1, 'once:gate': 1, 'once:roll': 1, 'equip:weapon': 1, call: 1, 'call:carpenter': 1, 'call:smelter': 1 })
    localStorage.setItem('mindcrafti.sever.v2', JSON.stringify(old))
    // @ts-ignore: plain JS game module
    const game = await import('../../sever/game.js')
    await game.ready
    g = (window as any).sever
    s = g.s
    if (g.panel.mode) g.panel.close(true)
    g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
  }, 30000)

  it('never take the hand button away from a thing', () => {
    const man = near('friend')
    expect(g.life.list.length).toBe(ALL.length)
    for (const t of ['fire', 'furnace', 'saw', 'gunbench', 'bench', 'well', 'chest']) {
      const o = near(t)
      let mine = 0, all = 0
      for (let a = 0; a < 12; a++) for (let b = 0; b < 12; b++) {
        const [u, w] = [(a / 6) * Math.PI, (b / 6) * Math.PI], far = Math.max(o.hw || 0, o.hd || 0, o.r || 0) + 0.7
        Object.assign(man, { x: o.x + Math.sin(u) * 1.3, z: o.z + Math.cos(u) * 1.3 })
        Object.assign(s, { x: o.x + Math.sin(w) * far, z: o.z + Math.cos(w) * far })
        // Only where the thing is within his reach.
        if (o.hw && Math.hypot(Math.max(0, Math.abs(s.x - o.x) - o.hw), Math.max(0, Math.abs(s.z - o.z) - o.hd)) > 1.1) continue
        // And nothing is within reach through a wall.
        if (g.world.place.parted({ x: s.x, z: s.z }, o.desk || o, 0) || g.world.blocked(s.x, s.z, 0.1)) continue
        g.face(Math.atan2(o.x - s.x, o.z - s.z))
        all++
        if (g.nearest()?.t === 'friend') mine++
      }
      expect([t, mine, all > 11]).toEqual([t, 0, true])
    }
  })

  it('can be talked to wherever they are: with the hand and by a tap on them', () => {
    const plate = () => [...document.querySelectorAll<HTMLElement>('.plate')].filter((e) => !e.hidden).map((e) => e.textContent).join()
    const p = g.life.list[1]
    // Nothing else lies there for his hand.
    for (const q of [...g.world.objects]) if (q.node) { g.world.remove(q); q.g.removeFromParent() }
    Object.assign(p.o, { x: 0, z: 13.4 })
    Object.assign(p, { at: null, way: null, aside: null })
    Object.assign(s, { x: 1, z: 13.4 })
    g.face(-Math.PI / 2)
    expect(g.nearest()).toBe(p.o)
    g.use()
    run(0.1)
    // No window: one plate over his head with what he needs.
    expect([g.panel.mode, plate().includes('Егор'), plate().length > 12]).toEqual([null, true, true])
    g.bubble.hush()
    Object.assign(s, { x: 9, z: 13.4 })
    run(0.5)
    g.walkTo(p.o, p.o)
    run(4)
    // No window: one plate over his head with what he needs.
    expect([g.panel.mode, plate().includes('Егор'), plate().length > 12]).toEqual([null, true, true])
    g.bubble.hush()
  })

  it('open the gate for themselves, and are gone in a fight', () => {
    s.estate.fence = 1
    sync(s)
    g.load()
    g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
    const p = g.life.list[0], o = g.world.objects.find((q: any) => q.t === 'gate' && Math.abs(q.x) < 3)
    Object.assign(s, { x: 14, z: 6, hp: 100 })
    Object.assign(p.o, { x: o.x, z: o.z - 0.8 })
    p.at = { id: 'wait', x: o.x, z: o.z - 0.8 }
    p.left = 9
    p.way = null
    const turned = () => { let a = 0; o.g.traverse((m: any) => { a = Math.max(a, Math.abs(m.rotation.y)) }); return a }, shut = turned()
    run(0.8)
    expect(turned()).toBeGreaterThan(shut + 0.5)
    g.startRaid('horde')
    for (let i = 0; i < 14 * 30; i++) { s.hp = 100; g.update(1 / 30) }
    expect(g.life.list.every((q: any) => q.inside && q.o.empty)).toBe(true)
    Object.assign(s, { wave: 0, raid: null })
    g.reserve.length = 0
    g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
    // Everybody comes out again. Somebody may go home a moment later for reasons of his own.
    let free = false
    for (let i = 0; i < 20 * 30 && !free; i++) { s.hp = 100; g.update(1 / 30); free = g.life.list.every((q: any) => !q.inside) }
    expect(free).toBe(true)
  })

  it('hide in the hall when their wing is only a roof, and those who hear the signal come from two sides', () => {
    // Everybody has a bed, but no walls around it yet.
    Object.assign(s.estate, { workshop: 1, smeltery: 1, carpentry: 1, garage: 1, kitchen: 1 })
    sync(s)
    g.load()
    g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
    Object.assign(s, { x: 1, z: 3, hp: 100, wave: 0, raid: null })
    const shed = g.life.list.filter((q: any) => q.home.home?.shed)
    expect(shed.length).toBeGreaterThan(1)
    g.startRaid('signal')
    const from = new Map<any, [number, number]>()
    for (let i = 0; i < 14 * 30; i++) { s.hp = 100; g.update(1 / 30); for (const f of g.foes) if (!from.has(f)) from.set(f, [f.x, f.z]) }
    for (const q of shed) expect([q.inside, Math.hypot(q.o.x - SHELTER[0], q.o.z - SHELTER[1]) < 2.6], q.k).toEqual([true, true])
    // The first wave: some from the east, the others from the west, nobody from in between.
    const all = [...from.values()], edge = g.world.edge
    expect(all.length).toBeGreaterThan(4)
    expect(all.every(([x]) => Math.abs(x) > edge - 3)).toBe(true)
    expect(new Set(all.map(([x]) => Math.sign(x))).size).toBe(2)
    Object.assign(s, { wave: 0, raid: null })
    g.reserve.length = 0
    g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
  })
})
