// The dead at his own house: whenever he comes home some of them are there. Without a fence they bang at his doors and fight with those who live
// with him, behind one they stand in a crowd and push. First the rules, then the real game with a renderer made of paper.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as S from '../../sever/siege.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as E from '../../sever/estate.js'
// @ts-ignore: plain JS game module
import { FOES, ITEMS, STEPS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { ARRIVE, LINE, YARD, inside } from '../../sever/plot.js'
// @ts-ignore: plain JS game module
import { RUNS, foesOf } from '../../sever/roads.js'
// @ts-ignore: plain JS game module
import { random } from '../../sever/loot.js'

vi.setConfig({ testTimeout: 90000, hookTimeout: 90000 })
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))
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
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} compile() {} render() {}
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})

const dice = (start: number) => random(start * 1000003), fresh = (more: object = {}) => Object.assign(inv.fresh(), { time: 9000, trips: 5, step: S.FIRST + 1 }, more) as any
const count = (list: string[], k: string) => list.filter((v) => v === k).length

describe('Sever siege: when they come, how many and who', () => {
  it('leaves him alone as long as he has nothing but a bat: until the first road is free', () => {
    for (let step = 0; step <= S.FIRST; step++) expect(S.comes(fresh({ step })), STEPS[step].tasks[0].key).toBe(false)
    expect(S.comes(fresh())).toBe(true)
    // Whoever has cleared it before the story asked for it has opened the way for them as well.
    const s = fresh({ step: 15 }), road = RUNS.find((r: any) => r.id === 'bor')
    s.roads = { bor: { dead: road.groups.flatMap(foesOf) } }
    expect(S.comes(s)).toBe(true)
  })
  it('never at all where it is turned off', () => {
    const s = fresh({ siege: false })
    S.leaves(s)
    expect([S.comes(s), s.siege]).toEqual([false, false])
  })
  it('sends two or three after the first outings, more the longer he was away and the further the game has come, and never more than twelve', () => {
    const many = (more: object, away: number) => Array.from({ length: 200 }, (_, i) => S.strength(fresh(more), away, dice(i))), lo = (l: number[]) => Math.min(...l), hi = (l: number[]) => Math.max(...l), mid = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length
    const first = many({}, 400)
    expect([lo(first), hi(first)]).toEqual([2, 3])
    expect(mid(many({ step: 33 }, 900))).toBeGreaterThan(mid(many({ step: 33 }, 130)) + 1)
    expect(mid(many({ step: S.LATE }, 600))).toBeGreaterThan(mid(first) + 3.5)
    const last = many({ step: STEPS.length, siege: { won: 30 } }, 5000)
    expect([lo(last) > 10, hi(last)]).toEqual([true, S.MOST])
  })
  it('mixes them: slow ones and runners at first, a strong one now and then, and new ones the more of them have fallen at his fence', () => {
    const teams = (more: object, n: number) => Array.from({ length: 300 }, (_, i) => S.team(fresh(more), n, dice(i + 7)))
    for (const t of teams({}, 3)) expect([...t].sort()).toEqual(['runner', 'walker', 'walker'])
    const late = teams({ step: S.LATE }, 9), strong = late.filter((t) => t.some((k: string) => FOES[k].hp > 100)).length / 300
    expect(strong).toBeGreaterThan(0.4)
    expect(strong).toBeLessThan(0.95)
    for (const t of late) expect(t.filter((k: string) => FOES[k].hp > 100).length).toBeLessThan(3)
    // For every three crowds somebody new comes along, and one more of them: first who bursts, then who leaps and who spits, at last who calls.
    const NEW = ['bloater', 'leaper', 'spitter', 'screamer'], who = (won: number) => { const all = teams({ step: 99, siege: { won } }, 12).flat(); for (const k of all) expect(FOES[k], k).toBeTruthy(); return NEW.filter((k) => all.includes(k)) }
    expect([0, 2, 3, 5, 6, 8, 9, 50].map(who)).toEqual([[], [], NEW.slice(0, 1), NEW.slice(0, 1), NEW.slice(0, 3), NEW.slice(0, 3), NEW, NEW])
    expect([0, 3, 6, 9, 50].map((won) => S.strength(fresh({ step: 30, siege: { won } }), 300, () => 0) - S.strength(fresh({ step: 30 }), 300, () => 0))).toEqual([0, 1, 2, 3, 3])
    // They are larger, and the slow ones and the runners are still most of them.
    for (const t of teams({ step: 99, siege: { won: 9 } }, 12)) expect(t.filter((k: string) => !NEW.includes(k)).length).toBeGreaterThan(6)
  })
  it('sends nobody new when he comes straight back, or so shortly after the last one has fallen', () => {
    const s = fresh(), go = (sec: number) => { S.leaves(s); s.time += sec; return S.comes(s) }
    expect(go(60)).toBe(false)
    expect(go(600)).toBe(true)
    Object.assign(s.siege, { list: [], clear: s.time })
    expect([go(S.PAUSE - 30), go(S.PAUSE + 300)]).toEqual([false, true])
  })
  it('never counts anybody twice: who was there when he left is there still, and only as many come as are missing', () => {
    const s = fresh({ step: 40 })
    s.siege = { no: 40, list: [{ n: 39, k: 'heavy', v: 1, hp: 55, x: 3, z: 3 }, { n: 40, k: 'walker', v: 2, hp: 12, x: 4, z: 3, in: 1 }] }
    S.leaves(s); s.time += 50
    expect(S.comes(s)).toBe(true)
    expect(s.siege.list).toEqual([{ n: 39, k: 'heavy', v: 1, hp: 55 }, { n: 40, k: 'walker', v: 2, hp: 12 }])
    for (let i = 0; i < 12; i++) { S.leaves(s); s.time += 800; S.comes(s); expect(s.siege.list.length).toBeLessThanOrEqual(S.MOST); expect(new Set(s.siege.list.map((v: any) => v.n)).size).toBe(s.siege.list.length) }
    expect(s.siege.list.slice(0, 2).map((v: any) => v.n)).toEqual([39, 40])
  })
  it('makes sense of whatever a saved game says about them', () => {
    for (const siege of [undefined, null, 7, 'x', [], { list: 4, spots: 'a', doors: [] }, { list: [null, { k: 'unicorn', n: 1 }, { k: 'walker' }, { k: 'walker', n: 3 }], spots: [0, 99, 'b'], left: 'soon', heat: NaN }]) {
      const q = S.stateOf(fresh({ siege }))
      expect([Array.isArray(q.list), Array.isArray(q.spots), typeof q.doors]).toEqual([true, true, 'object'])
      expect(q.list.every((v: any) => FOES[v.k] && v.n > 0) && q.spots.every((i: number) => LINE[i])).toBe(true)
    }
    expect(S.stateOf(fresh({ siege: { list: [{ k: 'walker', n: 3 }], spots: [0, 99] } }))).toMatchObject({ list: [{ k: 'walker', n: 3 }], spots: [0] })
  })
})

describe('Sever siege: where they stand and how long it holds', () => {
  it.each([1, 2, 3])('puts them shoulder to shoulder outside of every piece of a fence of level %i', (lvl) => {
    LINE.forEach((q: any, i: number) => {
      const list = S.slots(i, lvl)
      expect(list.length, String(i)).toBeGreaterThan(5)
      for (const p of list) { expect(inside(p.x, p.z, YARD, 0.4), [i, p.x, p.z].join()).toBe(false); expect(Math.abs(p.u)).toBeLessThan(q.half) }
      for (const [a, p] of list.entries()) for (const o of list.slice(a + 1)) expect(Math.hypot(p.x - o.x, p.z - o.z)).toBeGreaterThan(0.44)
      // A heap and no line: the first ones stand at the bars, in the middle, and the next ones behind them before the ends are full.
      expect([list[0].row, Math.abs(list[0].u) < 0.3]).toEqual([0, true])
      if (!q.gate) expect(list.slice(0, 8).some((p: any) => p.row > 0)).toBe(true)
      // Through a gate of steel nobody gets his arms.
      expect(list.some((p: any) => p.slit)).toBe(!(lvl === 3 && q.gate))
    })
  })
  it('gathers them at one or two places and at a gate, and everybody has a place', () => {
    for (let i = 0; i < 300; i++) {
      const n = 1 + (i % 12), got = S.gather(n, () => 12, () => 0.7, dice(i)), places = got.map(([k]: number[]) => LINE[k])
      expect(got.reduce((a: number, [, m]: number[]) => a + m, 0)).toBe(n)
      expect(got.length).toBeLessThanOrEqual(n < 6 ? 1 : n < 10 ? 2 : 3)
      if (n > 5) expect(places.filter((q: any) => q.gate).length).toBe(1)
      for (const [a, p] of places.entries()) for (const q of places.slice(a + 1)) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(10)
      // One of them is a real crowd.
      if (n > 9) expect(Math.max(...got.map(([, m]: number[]) => m))).toBeGreaterThan(4)
    }
    // Only where somebody fits, and where he can get at them.
    expect(S.gather(5, (i: number) => (i === 4 ? 9 : 0), () => 0.7, dice(3))).toEqual([[4, 5]])
    expect(S.gather(5, (i: number) => (i === 4 ? 9 : 0), () => 0, dice(3))).toEqual([[4, 5]])
    expect(S.gather(5, () => 0, () => 1, dice(3))).toEqual([])
  })
  it('wears a fence down within some minutes and not within seconds, and the better it is the slower', () => {
    const holds = (lvl: number, n: number) => 1 / S.pressure(lvl, n)
    for (const lvl of [1, 2, 3]) { expect(holds(lvl, 12)).toBeGreaterThan(150); expect(holds(lvl, 5)).toBeCloseTo(S.HOLDS[lvl]); expect(holds(lvl, 2)).toBeGreaterThan(holds(lvl, 6)) }
    expect([1, 2, 3].map((l) => Math.round(holds(l, 7)))).toEqual([...[1, 2, 3].map((l) => Math.round(holds(l, 7)))].sort((a, b) => a - b))
    expect([S.pressure(1, 0), S.pressure(0, 9)]).toEqual([0, 0])
    // A door of his house gives way sooner, but not at once.
    for (const l of [1, 2, 3]) expect(1 / S.batter(l, 3)).toBeGreaterThan(100)
    expect(S.batter(1, 3)).toBeGreaterThan(S.batter(3, 3))
  })
  it('calls one more for every noise that goes on, up to what there is, and nobody for his steps', () => {
    const q: any = { list: [], more: 2 }, hear = (r: number, n: number) => { let got = 0; for (let i = 0; i < n; i++) got += +S.hears(q, r); return got }
    expect(hear(4, 900)).toBe(0)
    expect(hear(14, 5)).toBe(0)
    expect(hear(14, 1)).toBe(1)
    expect([hear(8, 900), q.more, hear(14, 900)]).toEqual([1, 0, 0])
    const full: any = { list: Array(S.MOST).fill({}), more: 5 }
    expect(S.hears(full, 500)).toBe(false)
  })
  it('lets those fight who are best at it, and nobody who does not live here', () => {
    expect([S.fighters([], 9), S.fighters(['farmer', 'carpenter', 'gunsmith'], 2), S.fighters(['farmer', 'carpenter', 'gunsmith'], 5), S.fighters(['farmer', 'mechanic', 'smelter', 'carpenter', 'gunsmith'], 12)]).toEqual([[], ['gunsmith'], ['gunsmith', 'carpenter'], ['gunsmith', 'carpenter', 'smelter']])
  })
  it('says it in one short line, without a long dash', () => {
    for (const t of Object.values(S.SAID).flat() as string[]) { expect(t.length, t).toBeLessThanOrEqual(48); expect(t).not.toMatch(/[—–]/) }
  })
})

describe('Sever siege in the game', () => {
  let g: any, s: any
  const DT = 1 / 20, $ = (q: string) => document.querySelector(q) as HTMLElement, mine = () => g.foes.filter((f: any) => f.siege), home = { workshop: 2, carpentry: 2 }
  const run = (sec: number, each?: () => unknown) => { for (let t = 0; t < sec - 1e-9; t += DT) { Object.assign(s, { food: 90, water: 90 }); g.update(DT); g.animate(DT); if (each?.()) return t + DT } return null }
  const clean = () => { if (g.panel.mode) g.panel.close(true); g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()); g.corpses.splice(0).forEach((c: any) => { c.lost = true; c.g.removeFromParent() }) }
  // His yard at these levels, and who lives there.
  const yard = (estate: object = {}, folk: string[] = [], more: object = {}) => {
    clean()
    Object.assign(s, { zone: 0, l: 0, hp: 100, step: S.LATE + 1, riding: '', follow: null, siege: {}, ruins: [], estate: { ...E.START, house: 1, ...estate }, folk: Object.fromEntries(folk.map((k) => [k, { x: 0, z: 9, t: 0, rot: 0 }])), ...more })
    s.built.length = 0
    E.sync(s)
    for (const k of folk) Object.assign(s.count, { ['own:' + k]: 1, ['met:' + k]: 1, ['out:' + k]: 1 })
  }
  // He comes home, and these are there. spots: the pieces of the fence they stand at.
  const come = (kinds: string[], spots: number[] = []) => {
    s.siege = { no: 0, more: 4, list: [], spots }
    s.siege.list = kinds.map((k) => S.one(s.siege, k))
    ;[s.x, s.z] = ARRIVE
    g.load(false, false)
    run(DT)
    // At the edge of the picture nothing waits for him to be read.
    $('#banner').className = ''
  }
  const arm = (k: string | null) => { s.gear.weapon = k ? { k, n: 1, w: ITEMS[k].wear } : null; g.changed(true) }
  const inHouse = () => mine().filter((f: any) => g.world.inHouse(f.x, f.z)).length
  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const play = await import('../../sever/game.js')
    await play.ready
    g = (window as any).sever; s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
    Object.assign(s.count, { kill: 9, 'kill:home': 1, house: 1, 'open:chest': 1, 'open:truck': 1, 'equip:weapon': 1, 'once:gate': 1, 'once:zipgun': 1, 'once:two': 1 })
  }, 90000)
  beforeEach(() => { s.bag.fill(null); s.skills = {} })

  it('finds his yard empty in the first chapters, and somebody there as soon as the first road is free', () => {
    for (const [step, some] of [[S.FIRST, false], [S.FIRST + 1, true]] as const) {
      yard(home, [], { step })
      s.siege = { left: s.time - 500 }
      s.zone = 1
      g.arrive(0)
      run(0.5)
      expect([step, mine().length > 1, g.siege.on]).toEqual([step, some, some])
    }
    expect(mine().length).toBeLessThanOrEqual(3)
  })

  it('without a fence they bang at his door: it shakes, and nobody gets in while nobody opens', () => {
    yard(home)
    come(['walker', 'walker', 'walker', 'walker'])
    ;[s.x, s.z] = [-2, -9]
    const door = g.siege.fronts.find((o: any) => o.d && o.posts.some((p: any) => p.f))
    expect([door.posts.filter((p: any) => p.f).length, door.d.barred]).toEqual([3, true])
    let shook = 0
    run(40, () => { shook = Math.max(shook, door.d.rattle || 0); expect(inHouse()).toBe(0); return false })
    expect(shook).toBeGreaterThan(0.2)
    // In here he is safe: nobody has seen him, and he can do what he likes.
    expect([mine().some((f: any) => f.alert), g.siege.near(12), s.hp >= 100]).toEqual([false, false, true])
    expect(s.siege.doors[door.d.id]).toBeGreaterThan(0.1)
  })

  it('a door that has been banged at for long gives way in the end, and then one comes in', () => {
    yard(home)
    come(['walker', 'walker', 'walker'])
    ;[s.x, s.z] = [-15, 6]
    const door = g.siege.fronts.find((o: any) => o.d && o.posts.some((p: any) => p.f))
    s.siege.doors[door.d.id] = 0.97
    const broke = run(30, () => door.d.broke)
    expect(broke).not.toBeNull()
    expect(door.d.barred).toBe(false)
    run(9)
    expect(inHouse()).toBe(1)
    // A new start of the page does not mend it.
    g.load(false, false); run(0.2)
    const same = g.siege.fronts.find((o: any) => o.d?.id === door.d.id)
    expect([!!same.d.broke, !!same.d.barred, inHouse()]).toEqual([true, false, 1])
    door.d = same.d
    // When the last one of them has gone it is whole again.
    for (const f of [...mine()]) g.kill(f)
    run(0.3)
    expect([g.siege.on, !!door.d.broke, !!door.d.barred, s.siege.list]).toEqual([false, false, false, []])
  })

  it('his people fight: who is good at it goes out, the others hide, they get hurt and nobody of them ever dies', () => {
    yard({ ...home, smeltery: 2 }, ['gunsmith', 'carpenter', 'smelter'])
    come(['walker', 'walker', 'runner', 'walker', 'walker', 'heavy'])
    ;[s.x, s.z] = [12, 12]
    run(0.5)
    expect(g.siege.guards.map((m: any) => m.k).sort()).toEqual(['carpenter', 'gunsmith'])
    expect(g.life.list.find((p: any) => p.k === 'smelter').inside).toBe(true)
    const was = mine().reduce((a: number, f: any) => a + f.hp, 0)
    let least = 100, back = 0
    run(25, () => { for (const m of g.siege.guards) { least = Math.min(least, m.hp); back += +(m.state !== 'out'); expect(m.hp).toBeGreaterThan(0) } s.hp = 100; return false })
    expect(least).toBeLessThan(100)
    expect(mine().reduce((a: number, f: any) => a + f.hp, 0)).toBeLessThan(was - 30)
    // One who is worn out falls back into the house, and comes again when he has got his breath.
    const m = g.siege.guards[0]
    Object.assign(m, { state: 'out', hp: 100 })
    g.siege.hurt(m, 1e4)
    expect([m.hp, m.state]).toEqual([1, 'back'])
    for (const f of mine().slice(1)) g.kill(f)
    mine()[0].hp = 1e6; mine()[0].spec = { ...mine()[0].spec, hit: 0 }
    expect(run(30, () => m.state === 'rest')).not.toBeNull()
    expect(run(30, () => m.state === 'out')).not.toBeNull()
    // It is over: everybody goes on with his day.
    for (const f of [...mine()]) g.kill(f)
    run(1)
    expect([g.siege.guards.length, g.life.list.some((p: any) => p.guard)]).toEqual([0, false])
    run(8)
    expect(g.life.list.filter((p: any) => !p.inside).length).toBeGreaterThan(0)
  })

  it.each([1, 2, 3])('behind a whole fence of level %i they stand in a crowd and stay there, and he goes on with his work', (fence) => {
    yard({ ...home, fence, kitchen: 1 }, ['gunsmith', 'carpenter'])
    come(Array(9).fill('walker'))
    expect(g.siege.places.length).toBe(2)
    run(15, () => { for (const f of mine()) expect(inside(f.x, f.z, YARD), [f.x, f.z].join()).toBe(false); return false })
    expect(mine().filter((f: any) => f.siege.there).length).toBe(9)
    expect([mine().some((f: any) => f.alert), g.siege.near(99), g.siege.alarm, s.hp >= 100]).toEqual([false, false, false, true])
    // Those who live here go on with their day.
    expect([g.siege.guards.length, g.life.list.every((p: any) => !p.inside)]).toEqual([0, true])
    // He sleeps, he cooks, he gives orders, he builds.
    const at = (t: string) => g.world.objects.find((o: any) => o.t === t)
    s.hp = 40
    ;[s.x, s.z] = [-2.6, -8.2]
    g.sitting.sit(g.world.place.W.seats.find((q: any) => q.kind === 'sofa'))
    run(4)
    expect(s.hp).toBeGreaterThan(48)
    s.hp = 150
    for (const t of ['stove', 'gunbench']) { const o = at(t); [s.x, s.z] = [o.x, o.z + 0.9]; run(0.6); g.use(o); expect([t, g.panel.mode]).toEqual([t, 'craft']); g.panel.close(true) }
  })

  it('opens the window of what he has brought although they stand at the fence, and waits with it as long as they are in the yard', () => {
    yard({ ...home, fence: 1 })
    const wood = () => { s.bag.fill(null); s.bag[0] = { k: 'log', n: 5 }; s.zone = 1; s.siege = { left: s.time - 500 }; g.arrive(0); $('#banner').className = '' }
    wood()
    expect(g.siege.on).toBe(true)
    run(6, () => g.panel.mode)
    expect(g.panel.mode).toBe('stock')
    g.panel.close(true)
    yard(home)
    wood()
    arm(null)
    expect([g.siege.on, g.siege.near(9)]).toEqual([true, true])
    run(2, () => { s.hp = 100; return g.panel.mode })
    expect(g.panel.mode || '').toBe('')
  })

  it('strikes through the bars with spear, machete and bat, the axe stops at them, and the next one steps over him into the gap', () => {
    for (const [k, through] of [['machete', true], ['bat', true], ['spear', true], ['axe', false]] as const) {
      yard({ ...home, fence: 2 })
      come(Array(7).fill('walker'), [17])
      const p = g.siege.places[0], front = p.slots[0].f
      ;[s.x, s.z] = [front.x, LINE[17].z - 1]
      g.face(0); arm(k); run(0.5)
      front.hp = 1
      g.attack(); run(0.8)
      expect([k, g.foes.includes(front)]).toEqual([k, !through])
      if (!through) continue
      const c = g.corpses.at(-1)
      expect([c.t, inside(c.x, c.z, YARD)]).toEqual(['corpse', false])
      run(4)
      // The gap is closed again, and nobody is left behind somebody who is not there.
      expect(p.slots.filter((v: any) => !v.row).slice(0, 5).every((v: any) => v.f?.siege.there)).toBe(true)
      expect(mine().length).toBe(6)
    }
  })

  it('leaves whoever falls at the fence where he stood, with what he had: nothing flies out of him', () => {
    yard({ ...home, fence: 1 })
    come(['heavy', 'heavy', 'heavy'], [2])
    const f = g.siege.places[0].slots[0].f, had = s.bag.filter(Boolean).length
    ;[s.x, s.z] = [f.x, -17.2]
    run(0.3)
    g.kill(f)
    run(1)
    const c = g.corpses.at(-1)
    expect([c.t, Array.isArray(c.store.list), inside(c.x, c.z, YARD), s.bag.filter(Boolean).length]).toEqual(['corpse', true, false, had])
  })

  it('scratches whoever stands right at the bars, and nobody who keeps a step away', () => {
    yard({ ...home, fence: 2 })
    come(Array(5).fill('walker'), [17])
    ;[s.x, s.z] = [LINE[17].x, LINE[17].z - 0.5]
    run(4)
    expect(s.hp).toBeLessThan(100)
    expect(s.hp).toBeGreaterThan(50)
    s.hp = 100
    s.z = LINE[17].z - 1.3
    run(6)
    expect(s.hp).toBeGreaterThanOrEqual(100)
  })

  it('wears a piece down slowly, and where it breaks they pour in and find him', () => {
    yard({ ...home, fence: 1 })
    come(Array(6).fill('walker'), [17])
    const b = s.built.find((v: any) => v.mod === 'fence' && v.i === 17), all = b.hp
    run(30)
    expect(b.hp).toBeLessThan(all)
    expect(b.hp).toBeGreaterThan(all * 0.8)
    // What is only bent looks whole, and nobody asks him to mend it. Then its rails and its tips go.
    const { line } = g.world.place.W.palings[17]
    for (const [k, whole] of [[0.9, true], [0.8, false]] as const) { b.hp = all * k; g.world.wear(); expect([k, line.high === line.full, !line.hurt, g.siege.worn({ built: b }) * all < b.hp]).toEqual([k, whole, whole, whole]) }
    b.hp = 0.5
    ;[s.x, s.z] = [-10, 12]
    expect(run(12, () => s.ruins.length)).not.toBeNull()
    expect([s.ruins.map((v: any) => v.i), g.siege.alarm]).toEqual([[17], true])
    s.hp = 1e5
    expect(run(20, () => mine().filter((f: any) => inside(f.x, f.z, YARD)).length > 3)).not.toBeNull()
    expect(mine().some((f: any) => f.alert)).toBe(true)
    s.hp = 100
    // He sets it up again: whoever is outside stays there, and the others are still in his yard.
    const some = mine().slice(0, 2)
    for (const f of mine().slice(2)) Object.assign(f, { x: LINE[17].x + 1, z: 20.4, alert: false })
    E.erect(Object.assign(s, { chest: [{ k: 'log', n: 20 }, { k: 'nails', n: 20 }] }), s.ruins[0])
    g.load(false, true)
    for (const f of some) expect(s.siege.list.some((v: any) => v.n === f.siege.n)).toBe(true)
    run(6, () => { s.hp = 100; return false })
    expect(S.whole(s)).toBe(true)
  })

  it('opens a gate with a crowd before it only when he walks into it, and the other one as always', () => {
    yard({ ...home, fence: 1 })
    come(Array(4).fill('walker'), [20])
    const gate = g.world.objects.find((o: any) => o.built?.i === 20), other = g.world.objects.find((o: any) => o.built?.i === 23), leaf = (o: any) => o.g.userData.leaf.rotation.y
    ;[s.x, s.z] = [0.5, 16.6]
    run(1.5)
    expect(leaf(gate)).toBeLessThan(0.1)
    s.z = 17.95
    run(0.8, () => { s.hp = 100; return false })
    expect([leaf(gate) > 0.5, gate.ajar]).toEqual([true, true])
    ;[s.x, s.z] = [14.8, 16.6]
    run(1.5, () => { s.hp = 100; return false })
    expect([leaf(other) > 1, leaf(gate) < 0.1, !!gate.ajar]).toEqual([true, true, false])
  })

  it('brings more of them as long as he makes noise, out of his sight, and up to what there is', () => {
    yard({ ...home, fence: 1 })
    come(Array(4).fill('walker'), [2])
    ;[s.x, s.z] = [0, 8]
    for (let i = 0; i < 900; i++) { g.siege.heard(14, s); run(DT) }
    run(30)
    expect(mine().length).toBe(8)
    expect(mine().every((f: any) => f.siege.there && !inside(f.x, f.z, YARD))).toBe(true)
    expect(new Set(mine().map((f: any) => f.siege.n)).size).toBe(8)
  })

  it('is written down: a new start of the page neither removes nor doubles them', () => {
    yard({ ...home, fence: 2 })
    come(['walker', 'heavy', 'runner', 'walker', 'walker', 'walker', 'walker'])
    mine()[1].hp = 33
    run(3)
    const who = () => mine().map((f: any) => [f.siege.n, f.kind, Math.ceil(f.hp)]).sort(), was = who(), spots = [...s.siege.spots]
    const kept = JSON.parse(JSON.stringify(s))
    g.load(false, false); run(1)
    expect([who(), s.siege.spots]).toEqual([was, spots])
    const again = inv.restore(JSON.stringify(kept)) as any
    expect(again.siege.list.map((v: any) => [v.n, v.k, v.hp]).sort()).toEqual(was)
    // One has fallen: he does not come back.
    g.kill(mine()[0]); run(1.2)
    g.load(false, false); run(0.3)
    expect(mine().length).toBe(6)
    // Somebody who was in the middle of the yard is there again as well.
    yard(home); come(['walker', 'walker', 'walker', 'walker']); ;[s.x, s.z] = [-15, 6]; run(2)
    const at = new Map<number, any>(mine().map((f: any) => [f.siege.n, { x: f.x, z: f.z }]))
    g.load(false, false)
    expect(mine().length).toBe(4)
    for (const f of mine()) expect(Math.hypot(f.x - at.get(f.siege.n).x, f.z - at.get(f.siege.n).z)).toBeLessThan(1.4)
    // Whoever has fallen this very moment does not get up again.
    g.kill(mine()[0])
    g.load(false, false)
    expect(mine().length).toBe(3)
  })

  it('tells him in one line when it is over, and then the yard is his until the next outing', () => {
    yard({ ...home, fence: 1 })
    come(['walker', 'walker'])
    run(1)
    const b = s.built.find((v: any) => v.mod === 'fence' && v.i === s.siege.spots[0]), all = inv.fortHp(b, s)
    b.hp = all * 0.9
    for (const f of [...mine()]) g.kill(f)
    const said: string[] = []
    run(6, () => { const t = $('#speech').hidden ? '' : $('#speech').textContent || ''; if (t && !said.includes(t)) said.push(t); return false })
    expect(said.map((t) => t.replace(/\u00a0/g, ' '))).toEqual([S.SAID.over[0]])
    run(30)
    expect([mine().length, g.siege.on, g.siege.signs()]).toEqual([0, false, []])
    // What they have only bent nobody has to mend.
    expect(b.hp).toBe(all)
  })

  it('puts the title of a new chapter and his own thoughts off until nobody is at his throat, and not for those at the fence', () => {
    const ends = STEPS.findIndex((q: any, i: number) => i > S.FIRST && STEPS[i + 1]?.chapter !== q.chapter && q.tasks.length === 1 && q.tasks[0].key.startsWith('craft:'))
    for (const fence of [0, 1]) {
      yard({ ...home, fence }, [], { step: ends })
      const { key, n } = STEPS[ends].tasks[0]
      delete s.count[key]
      come(['walker', 'walker', 'walker'])
      arm(null)
      s.count[key] = n
      g.changed(true)
      run(1.5, () => { s.hp = 100; return false })
      expect([s.step > ends, $('#banner').className, $('#speech').classList.contains('wait') || $('#speech').hidden]).toEqual(fence ? [true, 'on', true] : [true, '', true])
      if (fence) continue
      for (const f of [...mine()]) g.kill(f)
      expect(run(1, () => $('#banner').className === 'on')).not.toBeNull()
      expect($('#banner').textContent).toContain('Глава')
      $('#banner').className = ''
      // First what he has been thinking, then that it is over.
      const said: string[] = []
      run(12, () => { const t = $('#speech').hidden ? '' : ($('#speech').textContent || '').replace(/\u00a0/g, ' '); if (t && !said.includes(t)) said.push(t); $('#banner').className = ''; return false })
      expect(said.at(-1)).toBe(S.SAID.over[0])
    }
  })

  it('counts every crowd that has fallen at his fence, none in an open yard, and none before which he has fainted', () => {
    for (const [fence, won] of [[1, 1], [0, 0]]) {
      yard({ ...home, fence })
      come(['walker', 'walker', 'walker'])
      for (const f of mine().slice(1)) g.kill(f)
      run(1)
      expect([s.siege.won || 0, mine().length], 'one is left').toEqual([0, 1])
      g.kill(mine()[0])
      run(1)
      expect([g.siege.on, s.siege.won || 0]).toEqual([false, won])
    }
    yard({ ...home, fence: 1 })
    come(['walker', 'walker', 'walker'])
    s.hp = 1
    g.hurtHero(50)
    expect([g.siege.on, s.siege.won]).toEqual([false, undefined])
    if (g.panel.mode) g.panel.close(true)
  })

  it('has gone when he comes to after he has fainted in his own yard', () => {
    yard(home)
    come(['walker', 'walker', 'walker'])
    s.hp = 1
    g.hurtHero(50)
    expect([s.siege.list, s.hp > 0]).toEqual([[], true])
    if (g.panel.mode) g.panel.close(true)
  })

  it('leaves hardly anything in his yard: what grows there takes its time, and the many have next to nothing on them', () => {
    yard(home)
    let things = 0
    for (let i = 0; i < 40; i++) { g.spawn('walker', 6, 6, {}); g.kill(g.foes.at(-1)); things += g.corpses.at(-1).store.list.filter(Boolean).length }
    expect(things / 40).toBeLessThan(0.9)
    expect(count(S.team(fresh(), 3, dice(1)), 'walker')).toBe(2)
  })
})
