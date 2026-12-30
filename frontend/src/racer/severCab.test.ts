import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { BACK, CROWD, HULL, LANE, MOWN, PARTS, POSTS, WORK, crowd, gang, part, third, work } from '../../sever/combine.js'
// @ts-ignore: plain JS game module
import * as people from '../../sever/people.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { FOES, FOLK, SPOT, STEPS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { MOST } from '../../sever/bubble.js'

// The combine on the farm: he works at the starter, the hero keeps them away from it, and at last it drives. First the
// rules, then the whole scene in the real game with a renderer made of paper, see severPlay.test.ts.
const heard = vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
  HTMLCanvasElement.prototype.toDataURL = () => 'data:,'
  Element.prototype.setPointerCapture = () => {}
  Object.assign(globalThis, { Path2D: class {} })
  window.requestAnimationFrame = () => 0
  Object.assign(window, { innerWidth: 844, innerHeight: 390 })
  return [] as any[][]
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
vi.mock('../../sever/sound.js', async (load) => ({ ...(await load<Record<string, any>>()), play: (...a: any[]) => void heard.push(a) }))
// The pictures of the farm never come here.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

const ALL = Object.keys(FOLK), PLACES = Object.keys(SPOT), again = (s: any) => inv.restore(JSON.stringify(s), null) as any

describe('Sever combine: the rules', () => {
  it('takes forty seconds of quiet work, stands still while somebody beats against it, and runs back slowly from three on', () => {
    let p = 0, t = 0
    for (; p < 1; t += 0.05) p = work(p, 0, 0.05)
    expect(t).toBeCloseTo(WORK, 0)
    expect([work(0.2, 1, 1), work(0.2, 2, 1)]).toEqual([0.2, 0.2])
    const lost = 0.2 - work(0.2, 3, 1)
    expect(lost).toBeCloseTo(BACK / WORK, 6)
    expect(work(0.2, 7, 1)).toBeCloseTo(0.2 - lost, 6)
    // What has been won with a cough is never lost again.
    for (const n of [1, 2]) { p = n / PARTS + 0.01; for (let i = 0; i < 100; i++) p = work(p, 5, 1); expect(p).toBeCloseTo(n / PARTS, 6); expect(third(p)).toBe(n) }
    expect([work(1, 0, 9), third(0), third(1), part({ open: {} }), part({ open: { cab: 7 } }), part({ open: { cab: 'x' } })]).toEqual([1, 0, PARTS - 1, 0, 1, 0])
  })

  it('everybody who comes has a name of his own and stays away once he has fallen, and there is a place for everybody at its hull', () => {
    const s = { dead: [] as string[] }, names = CROWD.flatMap((_: unknown, n: number) => gang(s, n).map((q: any) => q.id))
    expect(new Set(names).size).toBe(names.length)
    expect(CROWD.length).toBe(PARTS + 1)
    for (const { go, hunt } of CROWD) for (const k of [...go, ...hunt]) expect(FOES[k], k).toBeTruthy()
    s.dead = [names[1], names[5]]
    expect(CROWD.flatMap((_: unknown, n: number) => gang(s, n)).length).toBe(names.length - 2)
    expect(crowd(s, false).map((q: any) => q.id)).not.toContain(names[1])
    expect(crowd(s, true).length).toBeGreaterThan(1)
    // Each push is bigger than the one before, and in each of them some are after the combine and some after the hero.
    const size = CROWD.slice(1).map((v: any) => v.go.length + v.hunt.length)
    expect([...size].sort((a, b) => a - b)).toEqual(size)
    for (const v of CROWD.slice(1)) expect([v.go.length > 0, v.hunt.length > 0, v.from.length > 0]).toEqual([true, true, true])
    // They come from other sides each time.
    expect(new Set(CROWD.slice(1).map((v: any) => v.from[0])).size).toBe(PARTS)
    expect(POSTS.length).toBeGreaterThanOrEqual(8)
    for (const [x, z, look] of POSTS) {
      expect(HULL.some(([a, b, hw, hd]: number[]) => Math.abs(x - a) < hw + 0.2 && Math.abs(z - b) < hd + 0.2), 'he does not stand in it: ' + x + ' ' + z).toBe(false)
      // He looks at it, and his fists reach it.
      expect(HULL.some(([a, b, hw, hd]: number[]) => Math.abs(x + Math.sin(look) * 0.75 - a) < hw + 0.05 && Math.abs(z + Math.cos(look) * 0.75 - b) < hd + 0.05), x + ' ' + z).toBe(true)
    }
  })

  it('what is said there fits into a plate, and nobody knows who it is', () => {
    const w = people.WORDS.cab, said = [w.call[1], w.smell, w.hail, w.wheat, w.go, w.end, w.last, ...w.door, ...w.stuck, ...w.amid], names = Object.values(FOLK).flatMap((p: any) => [p.name.toLowerCase().slice(0, 4), p.job === 'фермер' ? p.job : p.job.slice(0, -1)])
    for (const t of said) { expect(t.length, t).toBeLessThanOrEqual(MOST); expect(t, t).toMatch(/^[А-ЯЁ].*[.!?]$/) }
    const all = JSON.stringify([SPOT.cab, w]).toLowerCase()
    expect(all).not.toMatch(/[–—]/)
    for (const n of names) expect(all.includes(n), n).toBe(false)
  })

  it('he makes himself heard when the bicycle stands, the farm is open and the first one has a roof', () => {
    const s = Object.assign(inv.fresh(), { cast: { lodge: 'carpenter', adit: 'smelter', cell: 'gunsmith', cab: 'mechanic' }, step: 99 }) as any, on = () => people.calling(s, 'cab')
    expect(on()).toBe(false)
    s.built.push({ t: 'bike', store: [] })
    s.folk.carpenter = { x: 0, z: 0, t: 0 }
    expect(on(), 'the farm is still closed').toBe(false)
    s.count['zone:4'] = 1
    expect(on()).toBe(true)
    s.folk = {}
    // He may be the first one of all: nobody else has been heard yet. But one after the other.
    expect(on()).toBe(true)
    for (const p of ['call', 'call:lodge']) { s.count[p] = 1; expect(on(), 'the first one is still out there').toBe(false); delete s.count[p] }
    s.folk.carpenter = { x: 0, z: 0, t: 0 }
    s.built = []
    expect(on(), 'no bicycle').toBe(false)
    // Who has been heard once does not fall silent.
    s.count['call:cab'] = 1
    expect(on()).toBe(true)
    const task = () => people.signal(s, 'cab') as any
    expect(task()).toMatchObject({ line: 'cab', title: SPOT.cab.title, text: SPOT.cab.text, goal: 'cab:4' })
    s.count['once:hold'] = 1
    expect([task().text, task().n]).toEqual([people.WORDS.cab.again, undefined])
    Object.assign(s, { zone: 4, open: { cab: 0.4 } })
    expect(task()).toMatchObject({ text: people.WORDS.cab.win, p: 1, n: PARTS })
    s.open.cab = 1
    expect([task().text, task().n]).toEqual([people.WORDS.cab.won, undefined])
    s.count['out:mechanic'] = s.count['met:mechanic'] = 1
    expect(task().text).toBe('Позвать механика в поселение')
  })

  it('any of them may sit in it, and a game that has drawn three already gives it to the fourth', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 200; i++) { const cast = people.draw(inv.fresh()); expect(Object.keys(cast).sort()).toEqual([...PLACES].sort()); expect(new Set(Object.values(cast)).size).toBe(PLACES.length); seen.add(cast.cab as string) }
    expect([...seen].sort()).toEqual([...ALL].sort())
    const three = ['carpenter', 'smelter', 'gunsmith']
    for (const a of three) for (const b of three.filter((k) => k !== a)) {
      const c = three.find((k) => k !== a && k !== b)!, old = { ...inv.fresh(), count: { 'call:lodge': 1 }, cast: { lodge: a, adit: b, cell: c } }
      expect(people.draw(again(old))).toEqual({ lodge: a, adit: b, cell: c, cab: 'mechanic', shop: 'farmer' })
      // Whoever lives there already, waits at his door or is on his way stays what he is.
      for (const more of [{ folk: { [a]: { x: 0, z: 0, t: 0 } } }, { count: { ['out:' + b]: 1 } }, { follow: { k: c, hp: 50, left: 2 } }]) { const s = again({ ...old, ...more }); s.cast = people.draw(s); expect([s.cast.cab, !!s.folk[a], people.spotOf(s, b), s.follow?.k]).toEqual(['mechanic', !!(more as any).folk, 'adit', (more as any).follow?.k]) }
    }
    // Somebody has him at home before there was a place for him: he is not found a second time.
    const s = again({ ...inv.fresh(), folk: { mechanic: { x: 0, z: 0, t: 0 } }, cast: { lodge: 'carpenter', adit: 'smelter', cell: 'gunsmith' } })
    s.cast = people.draw(s)
    expect([s.cast.cab, people.waits(s, 'mechanic'), people.calling(s, 'cab')]).toEqual(['mechanic', false, false])
  })
})

describe('Sever combine in the game', () => {
  const DT = 1 / 30
  let g: any, s: any
  const $ = (q: string) => document.querySelector(q) as HTMLElement, sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
  const run = (sec: number, each?: () => unknown) => { let t = 0; for (; t < sec - 1e-9; t += DT) { if (g.panel.mode) return null; Object.assign(s, { food: 100, water: 100 }); g.update(DT); g.animate(DT); if (each?.()) return t + DT } return null }
  const C = () => g.combine, crew = () => g.foes.filter((f: any) => f.cab), far = (a: any, b: any = s) => Math.hypot(a.x - b.x, a.z - b.z), voice = () => ($('.voice').hidden ? '' : $('.voice').textContent!.replace(/\u00a0/g, ' ').replace(/\u2011/g, '-')), it2 = () => g.world.objects.find((o: any) => o.t === 'cab')
  // Nobody else walks about there, and the hero feels nothing.
  const alone = (all = false) => { for (const f of [...g.foes]) if (all || !f.cab) { g.foes.splice(g.foes.indexOf(f), 1); f.g.removeFromParent() } }
  // Whoever has got up falls over after a while, by the hand of the hero.
  const fell = (after = 1.2) => { s.hp = 100; for (const f of crew()) if (!f.low && (f.aged = (f.aged || 0) + DT) > after) { f.hp = 0; g.kill(f) } }
  async function farm(o: any = {}) {
    if (g.panel.mode) g.panel.close(true)
    if (s.zone) { s.follow = null; g.travel(0); for (let n = 0; n < 300 && (s.zone || g.paused); n++) await sleep(10); if (g.panel.mode) g.panel.close(true) }
    const who = o.who || 'mechanic', rest = ALL.filter((k) => k !== who), free = PLACES.filter((p) => p !== 'cab')
    Object.assign(s, { hp: 100, food: 100, water: 100, step: STEPS.findIndex((v: any) => v.tasks[0].key === 'build:bike') + 1, skills: {}, track: 'main', wave: 0, follow: null, folk: {}, cast: { cab: who, ...Object.fromEntries(free.map((p, i) => [p, rest[i]])) }, open: {}, dead: [], built: [{ t: 'bike', x: 15, z: 15, rot: 0, store: Array(15).fill(null) }] })
    for (const k of Object.keys(s.count)) if (/^(out|own|met|way|once:hold)/.test(k)) delete s.count[k]
    Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'open:chest': 1, 'once:gate': 1, 'once:smoke': 1, 'once:cab': 1, call: 1, 'call:lodge': 1, 'call:adit': 1, 'call:cab': 1, called: 1e9, 'zone:3': 1, 'zone:4': 1 }, o.count)
    s.chest.fill(null)
    s.bag = s.bag.map(() => null)
    s.gear = { weapon: g.make('machete'), gun: null, knife: null, back: { k: 'pack', n: 1 }, quick: null, head: null, body: null, legs: null, feet: null }
    s.cycle.had = { wheel: 2, chain: 1, bike: true }
    s.roads = Object.fromEntries(Object.keys(g.ROADS).map((id) => [id, { v: 1, been: true, dead: g.ROADS[id].groups.flatMap((v: any) => Array.from({ length: v.n }, (_, i) => v.id + (i + 1))) }]))
    g.setAuto(false)
    g.travel(4)
    for (let n = 0; n < 500 && (s.zone !== 4 || g.paused); n++) await sleep(10)
    expect(s.zone).toBe(4)
    heard.length = 0
    alone()
  }
  // He stands beside it, and it has begun.
  const near = (dx = 1.6, dz = 3.2) => { const o = g.den.o; Object.assign(s, { x: o.x + dx, z: o.z + dz }); g.unstick(s) }
  const begin = async (o?: any) => { await farm(o); near(); run(0.1); expect(C().phase).toBe('work') }

  beforeAll(async () => {
    localStorage.clear()
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const game = await import('../../sever/game.js')
    await game.ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  }, 60000)
  beforeEach(() => { vi.restoreAllMocks() })

  it('stands deep in the wheat with room for everybody around it, nothing is in its way but a bale, and the farm is what it was', async () => {
    await farm()
    const w = g.world, o = it2(), start = { x: w.start[0], z: w.start[1] }
    expect([o.x, o.z, o.empty, !!o.open, !!o.node]).toEqual([LANE.from, LANE.z, false, false, true])
    expect(far(o, start)).toBeGreaterThan(50)
    expect([w.blocked(o.sill.x, o.sill.z, 0.3, 'hero', 0), far(w.path(start, o.sill).at(-1), o.sill) < 1]).toEqual([false, true])
    for (const [x, z] of POSTS) { const p = { x: o.x + x, z: o.z + z }; expect([w.blocked(p.x, p.z, 0.27, 'foe', 0), w.joined(p, start)], x + ' ' + z).toEqual([false, true]) }
    // The lane: only the bale, up to the apple tree that stops it.
    for (let x = LANE.from + 4.4; x < LANE.from + LANE.far + 3.4; x += 0.25) for (let z = -1.9; z <= 1.9; z += 0.38) if (Math.hypot(x - LANE.bale, z - 0.15) > 1.05) expect(w.blocked(x, LANE.z + z, 0.05, 'foe', 0), x + ' ' + z).toBe(false)
    expect(w.objects.some((q: any) => q.t === 'fruit' && Math.abs(q.x - LANE.from - LANE.far - 4.1) < 1.2 && Math.abs(q.z - LANE.z) < 1.5)).toBe(true)
    // Behind it there is room up to the border.
    expect(LANE.from - 3.05 - 0.9 + w.edge).toBeGreaterThan(0.8)
    // Boxes and shelves, and what grows here, are the same with it and without it.
    const all = () => [g.world.place.finds.map((f: any) => f.id), g.world.place.nodes.map((n: any) => [n.t, n.x, n.z]), g.world.place.doors.map((d: any) => d.id)]
    const before = all()
    s.folk.mechanic = { x: 0, z: 0, t: 0 }
    g.load()
    expect(all()).toEqual(before)
    // He has been brought home: it stands where it has died, nobody is in it, and nobody beats against it.
    expect([it2().x, it2().empty, crew().length, g.world.blocked(LANE.from, LANE.z, 0.3, 'hero', 0), g.world.blocked(LANE.from + LANE.far, LANE.z, 0.3, 'hero', 0)]).toEqual([LANE.from + LANE.far, true, 0, false, true])
    // A post at the gate points to it.
    const post = g.world.objects.find((q: any) => q.leads === 'cab')
    expect(far(post, start)).toBeLessThan(9)
  }, 60000)

  it('three blasts of its horn lead him there, and he shouts what he needs when the hero is near', async () => {
    await farm()
    Object.assign(s, { x: 2, z: 20 })
    run(12)
    const horns = heard.filter(([k]) => k === 'horn')
    expect([horns.length > 1, horns[0][1] > 0.1 && horns[0][1] < 0.6, horns[0][2] > 0.4]).toEqual([true, true, true])
    expect([C().phase, voice(), $('#crank').hidden]).toEqual(['wait', '', true])
    // Four beat against it, and do not see him from there.
    expect([crew().length, crew().every((f: any) => !f.alert)]).toEqual([4, true])
    near(5, 12)
    run(1)
    expect([voice(), $('.voice').className]).toEqual([people.WORDS.cab.hail, 'voice distant'])
    near(2, 6)
    run(0.1)
    expect([C().phase, voice(), $('#crank').hidden, s.track, s.count['once:hold']]).toEqual(['work', people.WORDS.cab.door[0], false, 'cab', 1])
    heard.length = 0
    run(9, () => { s.hp = 100 })
    // Now the battery is for the starter.
    expect(heard.some(([k]) => k === 'horn')).toBe(false)
    expect(heard.some(([k]) => k === 'tin')).toBe(true)
  }, 60000)

  it('the bar runs only in peace, stands still for one of them and falls back for three', async () => {
    await begin()
    const { state } = C()
    alone(true)
    Object.assign(state, { sent: 9, queue: [] })
    const p0 = C().share
    run(4)
    expect(C().share - p0).toBeCloseTo(4 / WORK, 2)
    expect([$('#crank').className, $('#crank em').textContent]).toEqual(['', people.WORDS.cab.busy])
    // One of them at its side: he has eyes for nothing but the noise in there.
    const beat = (n: number) => { const f = g.spawn('farmer', g.den.o.x + POSTS[n][0], g.den.o.z + POSTS[n][1], {}); Object.assign(f, { cab: true, go: true, plain: f.spec, spec: { ...f.spec, sight: 0.2 }, deaf: true, fist: 0.1, blows: 3, post: { x: g.den.o.x + POSTS[n][0], z: g.den.o.z + POSTS[n][1], look: POSTS[n][2] } }); return f }
    const one = beat(4)
    run(0.5)
    const p1 = C().share
    run(3)
    expect([C().share, C().beat, $('#crank').className, $('#crank em').textContent]).toEqual([p1, 1, 'held', people.WORDS.cab.held])
    // The golden mark stands over him.
    expect(g.den.mark(g.den.o)).toBe(one)
    beat(8); beat(6)
    run(0.5)
    const p2 = C().share
    run(3)
    expect(p2 - C().share).toBeCloseTo((3 * BACK) / WORK, 2)
    expect([$('#crank').className, one.alert]).toEqual(['back', false])
    expect(voice() === '' || people.WORDS.cab.stuck.includes(voice()) || people.WORDS.cab.door.includes(voice())).toBe(true)
    // The hero strikes him: now he is after the hero.
    near(-0.6, 2.5)
    g.face(Math.PI)
    g.attack()
    run(0.5)
    expect([one.alert || !g.foes.includes(one), C().beat < 3]).toEqual([true, true])
    // He runs far away: nobody works for him then.
    alone(true)
    Object.assign(s, { x: 10, z: 5 })
    const p3 = C().share
    run(2)
    expect(C().share).toBe(p3)
  }, 60000)

  it('they come in three pushes from other sides, out of the wheat on their bellies, and twice the engine coughs', async () => {
    await begin()
    const seen = new Map<string, any>(), low = new Set<string>(), coughs: number[] = [], back: number[] = []
    let last = '', hidden = true
    const t = run(110, () => {
      fell()
      for (const f of crew()) { if (!seen.has(f.id)) seen.set(f.id, { x: f.x, z: f.z, low: !!f.low, n: +f.id.split(':')[1] }); if (f.low) { low.add(f.id); if (f.low < 0.01) hidden &&= f.sleep && f.g.position.y < 0.05 } }
      const said = voice()!
      if (said !== last) { last = said; if (people.WORDS.cab.door.indexOf(said) > 0) { coughs.push(C().share); back.push(crew().filter((f: any) => f.busy && !f.alert).length) } }
      return C().phase !== 'work'
    })
    expect(t).toBeGreaterThan(WORK)
    expect(coughs.map((v) => Math.round(v * PARTS))).toEqual([1, 2])
    expect(hidden, 'nobody can aim at somebody who creeps').toBe(true)
    for (const n of [1, 2, 3]) {
      const list = [...seen.values()].filter((q) => q.n === n)
      expect(list.length, 'push ' + n).toBe(CROWD[n].go.length + CROWD[n].hunt.length)
      // The first and the last one out of the wheat, the second one also out of the orchard.
      expect(list.some((q) => q.low), 'push ' + n).toBe(true)
      // When there is no room in the wheat one of the first push may have to come from there as well.
      const wood = list.filter((q) => !q.low && q.x > -13).length
      expect(n > 1 ? wood > 0 : wood < 2, 'push ' + n).toBe(true)
    }
    expect(low.size).toBeGreaterThan(6)
    for (const k of ['starter', 'cough', 'backfire', 'rustle']) expect(heard.some(([q]) => q === k), k).toBe(true)
  }, 60000)

  it('a cough throws back whoever beats against it', async () => {
    await begin()
    const { state } = C()
    Object.assign(state, { sent: 9, queue: [] })
    near(9, 9)
    run(1.5)
    const list = crew().filter((f: any) => f.busy), at = list.map((f: any) => far(f, g.den.o))
    expect(list.length).toBeGreaterThan(2)
    // Nobody disturbs him for the last stroke.
    state.p = 1 / PARTS - 0.0004
    for (const f of list) f.stun = 0.2
    run(0.4)
    expect(state.cough).toBeGreaterThan(0)
    run(0.5)
    expect(list.filter((f: any, i: number) => far(f, g.den.o) > at[i] + 0.2).length).toBeGreaterThan(1)
    run(1)
    expect([state.cough, C().phase]).toEqual([0, 'work'])
  }, 60000)

  for (const who of ALL) it(who + ' sits in it: at last it runs, drives its lane, mows whoever stands before it, and the hero is only pushed aside', async () => {
    await begin({ who })
    const { state } = C(), o = g.den.o, from = o.x
    alone(true)
    // The field in its lane, and its picture.
    const lane = g.world.place.W.lane, stands = lane.corn.geometry.drawRange.count
    Object.assign(state, { sent: 9, queue: [], p: 0.999 })
    // He stands right before its nose.
    Object.assign(s, { x: o.x + 5.4, z: o.z + 0.3, hp: 100 })
    const kills = s.kills
    let hit = 100, top = 0, was = o.x, inside = 0, flown = 0
    expect(run(6, () => C().phase === 'roar'), 'it runs').toBeTruthy()
    expect(voice()).toBe(people.WORDS.cab.go)
    expect(run(5, () => C().phase === 'drive'), 'it drives').toBeTruthy()
    const t = run(12, () => {
      hit = Math.min(hit, s.hp)
      top = Math.max(top, (o.x - was) / DT)
      was = o.x
      if (o.parts.some((p: any) => Math.abs(p.x - s.x) < p.hw && Math.abs(p.z - s.z) < p.hd)) inside++
      flown = Math.max(flown, ...g.corpses.map((c: any) => c.y || 0))
      expect(o.g.position.x).toBeCloseTo(o.x, 1)
      return C().phase === 'end'
    })!
    expect([o.x - from, o.sill.x - from]).toEqual([expect.closeTo(LANE.far, 5), expect.closeTo(LANE.far + g.den.site.sill[0], 5)])
    expect(t, 'about four seconds').toBeGreaterThan(3)
    expect(t).toBeLessThan(6.5)
    expect(top).toBeGreaterThan(3)
    // Most of those who had come for it are mown, and they fly. The hero stands beside its way, unhurt.
    expect(s.kills - kills).toBeGreaterThanOrEqual(5)
    expect(s.kills - kills).toBeLessThanOrEqual(MOWN)
    expect(flown).toBeGreaterThan(0.8)
    expect([hit, inside < 6, Math.abs(s.z - o.z) > 1.9]).toEqual([100, true, true])
    // The lane is mown, the straw lies behind it, the bale is gone.
    expect(lane.corn.geometry.drawRange.count).toBeLessThan(stands * 0.05)
    expect([lane.straw.visible, lane.straw.geometry.drawRange.count > 100, g.world.objects.some((q: any) => q.t === 'block' && q.r === 0.72)]).toEqual([true, true, false])
    for (const k of ['ignite', 'mow', 'thresh', 'bump']) expect(heard.some(([q]) => q === k), k).toBe(true)
    // It is over: he says so, and as long as somebody is left he stays up there.
    const words: string[] = []
    // Whoever only ran after the noise strolls about now. Is he upon the hero, he has to be fought like anybody else.
    const out = run(40, () => { s.hp = 100; for (const f of [...g.foes]) if (!f.cab && f.alert) { f.hp = 0; g.kill(f) } const v = voice()!; if (v && words.at(-1) !== v) words.push(v); if (state.t > 3 && !words.includes(people.WORDS.cab.last)) near(3.5, 4); else if (state.t > 3) { near(3.5, 4); fell(0.5) } return g.mate })
    expect(out, 'he climbs down').toBeTruthy()
    expect(words).toContain(people.WORDS.cab.end)
    expect([o.empty, o.node, s.count['out:' + who], s.follow.k]).toEqual([true, null, 1, who])
    // Over the platform and down the ladder.
    const high: number[] = []
    expect(run(9, () => { alone(true); high.push(g.mate.g.position.y); return !g.mate.out })).toBeTruthy()
    expect([high[2] > 1.4, high.at(-1)! < 0.1, g.world.blocked(g.mate.x, g.mate.z, 0.2, 'hero', 0)]).toEqual([true, true, false])
    // And then as everywhere: he saves the hero, says who he is, and asks.
    expect(run(6, () => g.moment.on), 'the moment').toBeTruthy()
    expect(run(9, () => !g.moment.on)).toBeTruthy()
    expect(run(9, () => { alone(true); return g.bubble.seen }), 'he asks').toBeTruthy()
    expect([g.mate.name, g.bubble.who === g.mate]).toEqual([(FOLK as any)[who].name, true])
  })

  it('over the reaper a spear reaches whoever beats behind it: with the button held the hero does not just run against it', async () => {
    await begin()
    alone(true)
    Object.assign(C().state, { sent: 9, queue: [] })
    s.gear.weapon = g.make('spear')
    const o = g.den.o, f = g.spawn('farmer', o.x + 1.9, o.z - 1.54), full = f.hp, key = (type: string) => window.dispatchEvent(new KeyboardEvent(type, { code: 'Space' }))
    Object.assign(s, { x: o.x + 4.4, z: o.z - 1.54 })
    key('keydown')
    const t = run(3, () => { Object.assign(f, { x: o.x + 1.9, z: o.z - 1.54, alert: false, act: 0 }); return f.hp < full })
    key('keyup')
    expect(t, 'he strikes').toBeTruthy()
    // He is still before it: it was in his way.
    expect(s.x - o.x).toBeGreaterThan(4.1)
  })

  it('he stays up there while one of them comes for the hero, but does not wait for ever for one who is wedged somewhere', async () => {
    await begin()
    alone(true)
    Object.assign(C().state, { sent: 9, queue: [], p: 0.999 })
    expect(run(20, () => C().phase === 'end')).toBeTruthy()
    const v = C().state, o = g.den.o
    alone(true)
    // He walks up and down behind something and cannot get to him.
    const f = g.spawn('farmer', o.x + 6, o.z + 6, { alert: true }), x = f.x, z = f.z, hold = (dx = 0) => { alone(); near(3.5, 4); Object.assign(f, { x: x + dx, z, act: 0, stun: 0, aim: 0, wait: 1, alert: true }); s.hp = 100 }
    Object.assign(f, { cab: true, plain: f.spec })
    expect(run(16, () => { hold(Math.sin(v.t * 2)); return g.mate }), 'as long as he moves').toBeNull()
    expect(v.t).toBeGreaterThan(15)
    const t = run(12, () => { hold(); return g.mate })!
    expect(t, 'he has not moved any more').toBeGreaterThan(4)
    expect(t).toBeLessThan(8)
    expect(g.foes.includes(f)).toBe(true)
  }, 60000)

  it('the page is loaded again in the middle: he goes on where he was, and who has fallen stays away', async () => {
    await begin()
    run(90, () => { fell(); return C().share > 0.5 })
    const dead = s.dead.length, p = C().share
    expect(p).toBeGreaterThan(0.5)
    g.load()
    alone()
    expect([C().phase, C().share, s.dead.length]).toEqual(['work', expect.closeTo(p, 3), dead])
    const ids = new Set(s.dead)
    run(6, () => { s.hp = 100 })
    for (const f of crew()) expect(ids.has(f.id), f.id).toBe(false)
    // In its last moments: it starts anew and drives.
    s.open.cab = 1
    g.load()
    alone()
    expect(C().phase).toBe('roar')
    near(0, 5)
    expect(run(14, () => { s.hp = 100; return C().phase === 'end' })).toBeTruthy()
    expect(g.den.o.x).toBeCloseTo(LANE.from + LANE.far, 5)
  }, 60000)

  it('he runs away or faints: on the next trip everything begins anew', async () => {
    await begin()
    run(60, () => { fell(); return C().share > 0.4 })
    s.open = {}
    s.dead = []
    s.trips++
    g.load()
    alone()
    expect([C().phase, C().share, crew().length, it2().x]).toEqual(['wait', 0, 4, LANE.from])
    // The task knows by now what it is about.
    expect((people.signal(s, 'cab') as any).text).toBe(people.WORDS.cab.win)
  }, 60000)

  it('whoever was lost on the way waits beside it, where it has died', async () => {
    await farm()
    Object.assign(s.count, { 'out:mechanic': 1, 'met:mechanic': 1, 'way:mechanic': 1 })
    g.load()
    const o = it2(), m = g.invite.host
    expect([o.x, o.empty, o.open, !!o.node, m?.k]).toEqual([LANE.from + LANE.far, false, true, false, 'mechanic'])
    expect(far(m, o)).toBeLessThan(4)
    expect([g.world.blocked(m.x, m.z, 0.2, 'hero', 0), $('#crank').hidden, C().phase]).toEqual([false, true, ''])
    // Only a few of them are left around it.
    expect(g.foes.filter((f: any) => String(f.id).startsWith('again:')).length).toBeGreaterThan(1)
    alone(true)
    Object.assign(s, { x: m.x + 2, z: m.z + 2 })
    expect(run(4, () => g.bubble.seen)).toBeTruthy()
    expect(g.bubble.text).toContain('Заводим по новой?')
  })
})
