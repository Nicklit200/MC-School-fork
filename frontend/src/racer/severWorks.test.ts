import { describe, expect, it, vi } from 'vitest'

// The rules of a settlement: when it begins, the four big buildings and what they take the place of, and the orders of the
// masters. No picture is needed for them, only a yard of paper.
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
  HTMLCanvasElement.prototype.toDataURL = () => 'data:,'
})
vi.mock('three', async (load) => {
  const real = await load<Record<string, any>>()
  class TextureLoader { constructor(private manager: any) {} load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() } }
  return { ...real, TextureLoader }
})
// @ts-ignore: three comes without types
import { Group } from 'three'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import * as works from '../../sever/works.js'
// @ts-ignore: plain JS game module
import * as village from '../../sever/village.js'
// @ts-ignore: plain JS game module
import * as people from '../../sever/people.js'
// @ts-ignore: plain JS game module
import * as yard from '../../sever/yard.js'
// @ts-ignore: plain JS game module
import { PLAN, jobs, partsOf } from '../../sever/halls.js'
// @ts-ignore: plain JS game module
import { house as drawn } from '../../sever/hallview.js'
// @ts-ignore: plain JS game module
import { EDGE, createWorld, footprint } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import { BUILDS, FOLK, ITEMS, LEVELS, RECIPES, STANDS } from '../../sever/data.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

type Goods = Record<string, number>
const ALL = Object.keys(FOLK), Q = Math.PI / 2, TURNS = [0, Q, 2 * Q, 3 * Q], HALLS = ['smeltery', 'smithy', 'sawmill'], BIG = ['barn', ...HALLS]
const house = (k: string, i: number) => ({ [k]: { x: -15, z: 14 - i * 5, rot: 0, t: -9999 } })
const folk = (...who: string[]) => Object.assign({}, ...who.map(house))
// A game at home with this on the shelves. gone: the shelves hold as much as is needed.
const game = (things: Goods = {}, more: object = {}) => {
  const s = inv.fresh() as any
  for (const l of [s.chest, s.truck, s.gift]) l.fill(null)
  s.count['open:chest'] = 1
  s.time = 5000
  Object.assign(s, { town: { at: 0 }, folk: folk(...ALL) }, more)
  lay(s, things)
  return s
}
const lay = (s: any, things: Goods) => { for (const [k, n] of Object.entries(things)) for (let r = n; r > 0;) { const m = Math.min(r, ITEMS[k].max || 1); s.chest.push({ k, n: m }); r -= m } stock.arrange(s) }
const at = (t: string, more: object = {}) => ({ t, x: 0, z: 0, rot: 0, ...more })
const of = (s: any, k: string) => inv.sumOf(s.chest, k) + inv.sumOf(s.closet, k)
// Time passes in steps, as in the game.
const pass = (s: any, sec: number, step = 2) => { const out: any[] = []; for (let t = 0; t < sec; t += step) { s.time += step; out.push(...works.work(s)) } return out }
// What this one has to do.
const jobs1 = (s: any, k = 'smelter') => works.dutyOf(s, k).jobs as any[]
const again = (s: any) => inv.restore(JSON.stringify(s), null) as any
const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const plain = (t: any) => String(t ?? '').replace(/\u00a0/g, ' ').replace(/\u2011/g, '-')

describe('Sever settlement: the big buildings', () => {
  it('begins with the fifth one who has a place of his own, once, and never before', () => {
    const s = game({}, { town: undefined, folk: folk(...ALL.slice(0, 4)) })
    expect(works.grown(s)).toBe(false)
    // He is there, but he has no tent yet.
    Object.assign(s.folk, house(ALL[4], 4))
    s.folk[ALL[4]].raw = 1
    expect(works.grown(s)).toBe(false)
    delete s.folk[ALL[4]].raw
    expect(works.grown(s)).toBe(true)
    // Until he has ordered something for the first time he is told that he can, by whoever could do it.
    expect(works.errand(s)).toMatchObject({ line: 'works', id: 'order', text: 'Заказать обед у Галины', goal: 'hall:broth' })
    s.count['once:order'] = 1
    expect(works.errand(s)).toBeNull()
    works.found(s)
    expect([works.grown(s), s.town, again(s).town]).toEqual([false, { at: 5000 }, { at: 5000 }])
    // A third more room: for the ground as well as for what can be put up on it.
    expect((works.edgeOf(s, EDGE) / EDGE) ** 2).toBeCloseTo(4 / 3, 1)
    expect(works.edgeOf(game({}, { town: undefined }), EDGE)).toBe(EDGE)
  })

  it('knows for every old station what takes its place, and nothing of it is left out', () => {
    expect(works.BIG).toEqual(BIG)
    expect(works.HALLS).toEqual(HALLS)
    for (const t of BIG) {
      const b = BUILDS[t]
      expect([b.once, b.town, !!PLAN[t], b.instead.every((k: string) => BUILDS[k])], t).toEqual([true, true, true, true])
      expect([b.name, b.note, ITEMS[Object.keys(b.cost)[0]]].every(Boolean), t).toBe(true)
      for (const k of Object.keys(b.cost)) expect(ITEMS[k], t + k).toBeTruthy()
    }
    // The three shelves and the four stations, each once.
    const olds = BIG.flatMap((t) => BUILDS[t].instead)
    expect(olds.sort()).toEqual([...Object.keys(BUILDS).filter((t) => BUILDS[t].shelf && t !== 'barn'), ...Object.keys(STANDS)].sort())
    for (const [old, [now]] of Object.entries(STANDS) as [string, [string, number]][]) expect(BUILDS[now].instead, old).toContain(old)
    // Everything that was made at them is made in the big ones, and something comes on top.
    for (const [old, [now]] of Object.entries(STANDS) as [string, [string]][]) for (const k of Object.keys(RECIPES).filter((q) => RECIPES[q].at === old)) expect(works.makes(now), k).toContain(k)
    expect(Object.keys(RECIPES).filter((k) => RECIPES[k].order)).toEqual(['armorplate', 'beam', 'section', 'titanarmor', 'cararmor'])
  })

  it('does the work of the old stations: whoever asks for the furnace gets the smeltery, as good as it can be', () => {
    const s = game({}, { built: [at('smeltery'), at('smithy'), at('sawmill')] })
    expect(['furnace', 'saw', 'bench', 'gunbench'].map((t) => inv.built(s, t).t)).toEqual(['smeltery', 'sawmill', 'smithy', 'smithy'])
    expect(['furnace', 'saw', 'bench', 'gunbench'].map((t) => inv.levelOf(s, t))).toEqual([2, 2, 1, 2])
    for (const k of Object.keys(RECIPES).filter((q) => works.placeOf(q))) expect(inv.staffed(s, RECIPES[k]), k).toBe(k !== 'minigun')
    s.prints = [1, 2, 3]
    lay(s, LEVELS.smithy[0].cost)
    expect(inv.raise(s, s.built[1])).toBe(true)
    expect([inv.levelOf(s, 'gunbench'), inv.staffed(s, RECIPES.minigun)]).toEqual([3, true])
    // The old ones cannot be put up beside them, and the people do not ask for them either.
    for (const t of ['furnace', 'saw', 'bench', 'gunbench']) expect([inv.enough(s, t), inv.replaced(s, t)], t).toEqual([true, true])
    expect(inv.enough(s, 'box')).toBe(false)
    for (const k of ['smelter', 'carpenter', 'gunsmith']) expect(people.line(s, k)?.id, k).not.toMatch(/bench|up/)
    // Without them everything is as it was.
    const old = game({}, { built: [at('furnace')] })
    expect([inv.built(old, 'furnace').t, inv.levelOf(old, 'furnace'), inv.built(old, 'saw'), inv.enough(old, 'saw')]).toEqual(['furnace', 1, null, false])
  })

  it('is put up where it fits, in the place of the old one, and is walked into however it is turned', () => {
    const s = game({}, { built: [at('furnace', { x: -5, z: 13, grade: 1 })] }) as any, world = createWorld(new Group(), s, true)
    expect(world.edge).toBeGreaterThan(EDGE + 3)
    for (const t of BIG) lay(s, BUILDS[t].cost)
    expect(yard.hindrance(world, s, { t: 'smeltery', x: 7, z: -8, rot: 0 })).toBe('Плавильню ставят под открытым небом')
    expect(yard.lacks(game({}, { town: undefined }), 'barn')).toMatch(/посёлок/)
    // The furnace is no hindrance for the smeltery, for all the others it is.
    expect(yard.hindrance(world, s, { t: 'smithy', x: -5, z: 13.5, rot: 0 })).toMatch(/печь/)
    const spot = { t: 'smeltery', x: -5, z: 13.5, rot: 0 }
    expect(yard.hindrance(world, s, spot)).not.toMatch(/печь/)
    for (const t of BIG) for (const rot of TURNS) {
      const me = game({}, { built: [] }) as any, yardOf = createWorld(new Group(), me, true), q = yard.nearby(yardOf, me, { t, rot, turned: true }, -8, -10, 30)
      expect(yard.hindrance(yardOf, me, { t, ...q }), t + rot).toBe('')
      me.built.push({ t, ...q })
      const w = createWorld(new Group(), me, true), o = w.objects.find((v: any) => v.t === t), out = { x: 2, z: 5 }
      expect([o.parts.length, footprint(t, rot).hw > 2], t).toEqual([PLAN[t].solid.length, true])
      for (const p of jobs(o)) expect([w.blocked(p.x, p.z, 0.27), w.joined(p, out, 'hero'), w.joined(p, out, 'foe')], t + rot + JSON.stringify(p)).toEqual([false, true, true])
      // Its walls stop him, it has a floor, and its front stays free.
      expect(w.blocked(partsOf(o)[0].x, partsOf(o)[0].z, 0.1), t).toBe(true)
      expect([w.floor(o.x, o.z), w.hard(o.x, o.z)], t).toEqual([0.05, 2])
    }
  }, 60000)

  it('takes down what it stands for: the whole price comes back, and not one thing gets lost', () => {
    const r = dice(77), pick = <T,>(l: T[]) => l[Math.floor(r() * l.length)]
    for (let n = 0; n < 24; n++) {
      const things: Goods = {}
      for (let i = 0; i < 30; i++) things[pick(Object.keys(ITEMS))] = 1 + Math.floor(r() * 30)
      const grades = { furnace: n % 2, saw: (n >> 1) % 2, gunbench: n % 3 }, s = game(things, { built: [], prints: [1, 2, 3], home: { t: 'house', grade: 1 } }) as any, shelves = Array.from({ length: n % 6 }, () => pick(['smallbox', 'box', 'wardrobe']))
      s.built.push(at('bench', { x: -14, z: -14 }), ...Object.entries(grades).map(([t, grade], i) => at(t, { x: -14 + i * 3, z: -17, grade })), ...shelves.map((t, i) => at(t, { x: 4 + i * 1.4, z: -6 })))
      const t = pick(BIG), world = createWorld(new Group(), s, true), gone = s.built.filter((b: any) => BUILDS[t].instead.includes(b.t))
      lay(s, BUILDS[t].cost)
      const before: Goods = {}, sum = () => { const m: Goods = {}; for (const l of [s.chest, s.closet, s.bag]) for (const o of l) if (o) m[o.k] = (m[o.k] || 0) + o.n; return m }
      Object.assign(before, sum())
      // What they had cost, with every level.
      const back: Goods = {}
      for (const b of gone) { for (const [k, v] of Object.entries(BUILDS[b.t].cost) as [string, number][]) back[k] = (back[k] || 0) + v; for (const { cost } of (LEVELS[b.t] || []).slice(0, b.grade || 0)) for (const [k, v] of Object.entries(cost) as [string, number][]) back[k] = (back[k] || 0) + v }
      const q = yard.nearby(world, s, { t, rot: 0 }, -6, 4), b = yard.build(world, s, { t, ...q })
      expect(b, t).toBeTruthy()
      const after = sum(), want = { ...before }
      for (const [k, v] of Object.entries(BUILDS[t].cost) as [string, number][]) want[k] -= v
      for (const [k, v] of Object.entries(back)) want[k] = (want[k] || 0) + v
      for (const k of new Set([...Object.keys(want), ...Object.keys(after)])) expect(after[k] || 0, t + ' ' + k).toBe(want[k] || 0)
      expect(yard.cameBack(b), t).toEqual(back)
      // They are gone, from the game and from the yard, and for the story they have been built.
      expect(s.built.some((v: any) => BUILDS[t].instead.includes(v.t)), t).toBe(false)
      expect(world.objects.some((o: any) => o.built && BUILDS[t].instead.includes(o.t)), t).toBe(false)
      for (const k of BUILDS[t].instead) expect(s.count['build:' + k] > 0, k).toBe(true)
      // The third level of the gun bench is not lost.
      if (t === 'smithy') expect(inv.levelOf(s, 'gunbench')).toBe(Math.max(2, (grades.gunbench || 0) + 1))
      const v = again(s), saved: Goods = {}
      for (const l of [v.chest, v.closet, v.bag]) for (const o of l) if (o) saved[o.k] = (saved[o.k] || 0) + o.n
      expect(saved).toEqual(sum())
    }
  }, 60000)

  it('has 240 places in the storehouse, 400 on its second level, the old shelf in the house among them', () => {
    const s = game({}, { built: [at('barn')] })
    expect([stock.room(s), s.chest.length, stock.fillOf(s, s.built[0])]).toEqual([240, 240, 0])
    lay(s, LEVELS.barn[0].cost)
    expect(inv.raise(s, s.built[0])).toBe(true)
    stock.arrange(s)
    expect([stock.room(s), s.chest.length]).toEqual([400, 400])
    // Nothing, something, half, three quarters, all of it can be seen. The first fifteen lie on the old shelf in the house.
    const seen = [15, 16, 208, 304, 400].map((n) => { s.chest = Array.from({ length: n }, () => ({ k: 'stone', n: 20 })); stock.arrange(s); return stock.fillOf(s, s.built[0]) })
    expect(seen).toEqual([0, 1, 2, 3, 4])
    // And it can be seen in the house itself: with every stage there is more in it, and the second level has more of it.
    const faces = (grade: number, fill: number) => { let n = 0; drawn('barn', grade, fill).traverse((m: any) => { if (m.geometry && m.visible) n += Math.min(m.geometry.drawRange.count, m.geometry.index?.count || m.geometry.attributes.position.count) / 3 }); return n }
    for (const grade of [0, 1]) for (const fill of [1, 2, 3, 4]) expect(faces(grade, fill), grade + ':' + fill).toBeGreaterThan(faces(grade, fill - 1))
    // It cannot be taken apart as long as things would have no place.
    const world = createWorld(new Group(), s, true), o = world.objects.find((v: any) => v.t === 'barn')
    expect(yard.scrap(world, s, o)).toMatch(/слишком много вещей/)
    expect([stock.wider(s), stock.wider(game({}, { built: [at('barn')] })), stock.wider(game())]).toEqual(['Уберите лишнее', 'Улучшите склад', 'Поставьте ещё полку'])
  })
})

describe('Sever settlement: orders', () => {
  const RAW = { iron: 200, coal: 200, log: 200, ingot: 200, steel: 100, copper: 100, bolts: 60, oakplank: 60, oaklog: 60, birchlog: 60, maplelog: 60, stone: 100 }

  it('cost a fifth less, taken piece by piece, and never more than he would have paid himself', () => {
    for (const k of Object.keys(RECIPES).filter((q) => works.placeOf(q))) for (const n of [1, 2, 3, 7, 10, 20]) {
      const all = works.price(k, n)
      for (const [i, c] of Object.entries(RECIPES[k].cost) as [string, number][]) { expect(all[i], k + i + n).toBe(Math.round(c * n * 0.8)); expect(all[i]).toBeLessThanOrEqual(c * n) }
    }
    // For ten and more it is always the better choice: a fifth of everything stays on the shelves.
    for (const k of Object.keys(RECIPES).filter((q) => works.placeOf(q) && !RECIPES[q].order && (ITEMS[q].max || 1) > 1)) for (const [i, c] of Object.entries(RECIPES[k].cost) as [string, number][]) expect(works.price(k, 10)[i], k + i).toBe(c * 8)
    const s = game(RAW, { built: [at('barn'), at('smeltery')] }), had = { ingot: of(s, 'ingot'), coal: of(s, 'coal'), steel: of(s, 'steel') }
    expect(works.order(s, 'steel', 10)).toBe(true)
    // Nothing is taken before he begins.
    expect(of(s, 'ingot')).toBe(had.ingot)
    const got = pass(s, 14 * works.secOf('steel'))
    expect([had.ingot - of(s, 'ingot'), had.coal - of(s, 'coal'), of(s, 'steel') - had.steel]).toEqual([16, 16, 10])
    expect([got.length, got.at(-1), jobs1(s)]).toEqual([10, { t: 'smeltery', who: 'smelter', k: 'steel', n: 1, all: true, sum: 10 }, []])
    expect(s.count['craft:steel']).toBe(10)
  })

  it('are ready before he could have gathered what ten of a kind cost him by hand', () => {
    // Every raw thing takes him about three seconds. The parts of other houses are made there at the same time.
    const raw = (cost: Goods, n: number): number => Object.entries(cost).reduce((a, [k, c]) => a + (RECIPES[k] ? raw(RECIPES[k].cost, Math.ceil((c * n) / (RECIPES[k].n || 1))) : c * n), 0)
    const sec: Record<string, number> = {}, time = (k: string, n: number) => { const t = works.placeOf(k); if (!t) return; sec[t] = (sec[t] || 0) + works.secOf(k) * n; for (const [i, c] of Object.entries(works.price(k, n)) as [string, number][]) if (RECIPES[i]) time(i, Math.ceil(c / (RECIPES[i].n || 1))) }
    for (const k of Object.keys(RECIPES).filter((q) => works.placeOf(q) && (ITEMS[q].max || 1) > 1)) {
      for (const t of Object.keys(sec)) delete sec[t]
      time(k, 10)
      expect(Math.max(...Object.values(sec)), k).toBeLessThanOrEqual(3 * raw(RECIPES[k].cost, 10))
    }
  })

  it('stand in a row of three, the same thing twice is one bigger order, and what is refused says why', () => {
    const s = game(RAW, { built: [at('barn'), at('smeltery')] })
    expect(works.refuses(s, 'plank')).toMatch(/Сначала столярный стол/)
    expect([works.order(s, 'steel', 10), works.order(s, 'steel', 5), works.order(s, 'steel', works.MOST + 1), works.order(s, 'steel', 0)]).toEqual([true, true, false, false])
    // What does not fit into the last one any more becomes an order of its own.
    expect([works.order(s, 'steel', works.MOST), works.order(s, 'spring', 2)]).toEqual([true, true])
    expect([works.order(s, 'tube', 1), works.refuses(s, 'tube'), works.order(s, 'spring', 3)]).toEqual([false, 'Уже три заказа, больше не взять', true])
    expect(jobs1(s).map((q: any) => [q.k, q.n])).toEqual([['steel', 15], ['steel', works.MOST], ['spring', 5]])
    // The minigun waits for its plan.
    const g = game({}, { built: [at('smithy')], hands: { pistol: 2, minigun: 1 } })
    expect(works.refuses(g, 'minigun')).toBe('Нужен чертёж')
    g.plans = { minigun: 1 }
    expect(works.refuses(g, 'minigun')).toBe('Сначала улучшите: кузница')
    // What he has not put together himself often enough the gunsmith cannot know.
    expect([works.refuses(g, 'pistol'), works.lesson(g, 'pistol')]).toEqual(['', null])
    g.hands = { pistol: 1 }
    expect([works.refuses(g, 'pistol'), works.lesson(g, 'pistol'), works.order(g, 'pistol')]).toEqual(['Сначала соберите сами: 1 из 2', [1, 2], false])
    delete g.folk.gunsmith
    expect(works.refuses(g, 'pistol')).toMatch(/оружейник/)
  })

  it('are worked at one after the other, also while he is out, but never while the page is closed', () => {
    const s = game(RAW, { built: [at('barn'), at('smeltery')] })
    works.order(s, 'steel', 4)
    works.order(s, 'plate', 2)
    pass(s, 1.3 * works.secOf('steel'), 1)
    expect([jobs1(s)[0].done, jobs1(s)[1].done]).toEqual([1, 0])
    // The page is closed for a night: the clock of the game stands still.
    const next = again(s)
    expect(works.work(next)).toEqual([])
    expect([jobs1(next)[0].done, next.time]).toEqual([1, s.time])
    // On an outing it goes on.
    next.zone = 2
    next.trips++
    const steel = of(next, 'steel')
    pass(next, 3.5 * works.secOf('steel'), 1)
    expect([of(next, 'steel') - steel >= 3, jobs1(next).length]).toEqual([true, 1])
    // In one step or in many: the same.
    const a = game(RAW, { built: [at('barn'), at('smeltery')] }), b = JSON.parse(JSON.stringify(a))
    for (const q of [a, b]) { works.order(q, 'steel', 6); works.order(q, 'tube', 3) }
    pass(a, 9 * works.secOf('steel'))
    b.time += 9 * works.secOf('steel')
    works.work(b)
    expect(jobs1(b).map((q: any) => [q.k, q.done, Math.round(q.now?.t || 0)])).toEqual(jobs1(a).map((q: any) => [q.k, q.done, Math.round(q.now?.t || 0)]))
    expect([of(b, 'ingot'), of(b, 'steel')]).toEqual([of(a, 'ingot'), of(a, 'steel')])
    // Ten bars of steel are ready after one small outing, also when he only finds ore.
    expect(works.plan(game(RAW, { built: [at('smeltery')] }), 'steel', 10).sec).toBeLessThan(270)
    expect(works.plan(game({ iron: 60, log: 60, coal: 60 }, { built: [at('smeltery')] }), 'steel', 10)).toEqual({ sec: expect.closeTo(10 * works.secOf('steel') + 16 * works.secOf('ingot')), lack: {} })
  })

  it('wait for what is missing, and he does the next one meanwhile', () => {
    const s = game({ iron: 4, log: 4, coal: 2 }, { built: [at('barn'), at('smeltery')] })
    works.order(s, 'titanbar', 2)
    pass(s, 10)
    let q = works.stateOf(s, 'smeltery')
    expect([q.at, q.stuck, works.alarm(s)]).toEqual([null, { titan: 2 }, 'short'])
    expect(works.label(s, 'smeltery')).toBe('Плавильня: не хватает: титановая руда')
    works.order(s, 'ingot', 2)
    pass(s, 2)
    q = works.stateOf(s, 'smeltery')
    expect([q.at.k, q.stuck, q.lacks[0], works.alarm(s)]).toEqual(['ingot', null, { titan: 2 }, ''])
    pass(s, 20)
    lay(s, { titan: 4, coal: 4 })
    pass(s, 100)
    expect([of(s, 'titanbar'), works.stateOf(s, 'smeltery').free, works.alarm(s)]).toEqual([2, true, 'free'])
    // Before there is a settlement nobody is reminded of somebody who has nothing to do, only of what is missing.
    delete s.town
    expect(works.alarm(s)).toBe('')
    works.order(s, 'titanbar', 9)
    pass(s, 200)
    expect(works.alarm(s)).toBe('short')
  })

  it('go down to the raw things that are melted in the same house, and what is left over of a batch is his', () => {
    const s = game({ iron: 60, log: 30, coal: 60 }, { built: [at('barn'), at('smeltery')] })
    expect(works.plan(s, 'steel', 10).lack).toEqual({})
    works.order(s, 'steel', 10)
    pass(s, 900)
    // Sixteen bars of iron out of thirty two pieces of ore at most, with a fifth less for them as well.
    expect([of(s, 'steel'), of(s, 'ingot'), jobs1(s)]).toEqual([10, 0, []])
    expect(60 - of(s, 'iron')).toBeLessThanOrEqual(32)
    // What another house makes has to be there.
    const g = game({ titanbar: 4, kevlar: 4, hide: 2, steel: 9 }, { built: [at('smithy'), at('smeltery')] })
    expect(works.plan(g, 'titanarmor', 1).lack).toEqual({ armorplate: 2 })
    // Powder comes three at a time.
    const p = game({ sulfur: 20, coal: 20 }, { built: [at('barn'), at('smithy')] })
    works.order(p, 'powder', 2)
    pass(p, 60)
    expect(of(p, 'powder')).toBe(6)
  })

  it('hold still when there is no room, and lose nothing', () => {
    const s = game({ ingot: 20 }, { built: [at('smeltery')] })
    while (stock.used(s) < stock.room(s)) s.chest[s.chest.indexOf(null)] = { k: 'stone', n: 20 }
    works.order(s, 'plate', 5)
    // He is out: what is made meanwhile stands on the card.
    s.zone = 1
    pass(s, 200)
    s.zone = 0
    const b = works.dutyOf(s, 'smelter')
    expect([b.ready, works.stateOf(s, 'smeltery').full, b.jobs[0].done, works.alarm(s)]).toEqual([[{ k: 'plate', n: 1 }], true, 1, 'short'])
    expect(works.harvest(s)[0].slice(0, 2)).toEqual(['smelter', [['plate', 1]]])
    // A place is free: everything goes on.
    s.chest[s.chest.findIndex((o: any) => o?.k === 'stone')] = null
    pass(s, 200)
    expect([of(s, 'plate'), b.ready, b.jobs]).toEqual([5, undefined, []])
  })

  it('are taken back without a loss, and a house that is taken apart gives back what its master had in his hands', () => {
    const s = game(RAW, { built: [at('barn'), at('smithy')], hands: { pistol: 2 } }), had = JSON.stringify(stock.tally(s.chest))
    works.order(s, 'pistol', 1)
    lay(s, RECIPES.pistol.cost)
    pass(s, 20)
    // He pays as an order costs, and gets back what the master took, not what it would have cost by hand.
    expect(jobs1(s, 'gunsmith')[0].now.took).toEqual(works.price('pistol', 1))
    expect(works.cancel(s, 'smithy', 0)).toBe(true)
    const now = stock.tally(s.chest)
    for (const [k, n] of Object.entries(RECIPES.pistol.cost) as [string, number][]) now[k] -= n
    for (const k of Object.keys(now)) if (!now[k]) delete now[k]
    expect(JSON.stringify(Object.entries(now).sort())).toBe(JSON.stringify(Object.entries(JSON.parse(had)).sort()))
    works.order(s, 'section', 3)
    pass(s, 10)
    expect(jobs1(s, 'gunsmith')[0].now.took).toEqual({ steel: 1, ingot: 1, bolts: 1 })
    const world = createWorld(new Group(), s, true), o = world.objects.find((v: any) => v.t === 'smithy'), steel = of(s, 'steel')
    expect(yard.scrap(world, s, o)).toBe('')
    // His station is gone, so he gives back what he had in his hands, and nothing more is ordered from it.
    works.work(s)
    expect([of(s, 'steel') - steel, jobs1(s, 'gunsmith')]).toEqual([1 + Math.ceil(BUILDS.smithy.cost.steel / 2), []])
  })

  it('go faster with happy masters and not at all with hungry ones', () => {
    const time = (mood: number, hungry = 0) => { const s = game(RAW, { built: [at('barn'), at('smeltery')] }); village.live(s); s.village.mood = Object.fromEntries(ALL.map((k) => [k, mood])); s.village.hungry = hungry; works.order(s, 'steel', 5); let t = 0; for (; t < 400 && jobs1(s).length; t++) { s.time++; works.work(s) } return t }
    const calm = time(50), five = 5 * works.secOf('steel')
    expect(calm).toBe(five)
    expect(Math.abs(time(90) - five / 1.2)).toBeLessThanOrEqual(1)
    expect(time(50, village.TIMES)).toBe(400)
    const s = game(RAW, { built: [at('smeltery'), at('barn')] })
    village.live(s)
    // Whoever hides from an attack does not work either, and goes on as soon as it is over.
    works.order(s, 'plate', 3)
    s.wave = 1
    pass(s, 60)
    expect(jobs1(s)[0]).toEqual({ k: 'plate', n: 3, done: 0 })
    s.wave = 0
    pass(s, 60)
    expect(of(s, 'plate')).toBe(3)
    s.village.hungry = village.TIMES
    works.order(s, 'steel', 2)
    expect(works.label(s, 'smeltery')).toBe('Плавильня: никто не работает')
  })

  it('are the only way to get what the settlement is proud of', () => {
    const s = game({ steel: 40, ingot: 40, coal: 40, oakplank: 20, bolts: 40, titanbar: 8, armorplate: 10, kevlar: 8, hide: 4, plate: 10 }, { built: [at('barn'), ...HALLS.map((t) => at(t))] })
    for (const k of ['armorplate', 'beam', 'section', 'titanarmor', 'cararmor']) {
      expect([stock.most(s, k), stock.produce(s, k), works.refuses(s, k)], k).toEqual([0, null, ''])
      expect(works.order(s, k, 1), k).toBe(true)
    }
    pass(s, 900)
    for (const k of ['armorplate', 'beam', 'section', 'titanarmor', 'cararmor']) expect(of(s, k), k).toBeGreaterThan(0)
    // The best armour there is: nobody was ever guarded that well.
    Object.assign(s.gear, { head: inv.make('helmet'), body: inv.make('armor'), legs: inv.make('pads'), feet: inv.make('berets') })
    expect(inv.defence(s)).toBe(70)
    s.gear.body = inv.make('titanarmor')
    expect(inv.defence(s)).toBe(78)
    // A piece of the fence becomes a wall of steel at once.
    const world = createWorld(new Group(), s, true), b = yard.build(world, s, { t: 'steelfence', x: 6, z: -4, rot: 0 })
    expect([b.grade, b.hp, inv.isFort(b), yard.refund(b)]).toEqual([2, inv.fortHp({ grade: 2 }, s), true, { section: 1 }])
  })

  it('are open to everything he had before: also with damaged games', () => {
    // In the first version of the settlement the orders lay in the buildings.
    const s = game(RAW, { built: [at('barn'), at('smeltery', { jobs: [{ k: 'steel', n: 5, done: 1, now: { t: 3, all: 10, took: { ingot: 2, coal: 2, junk: 4 } } }, { k: 'pistol', n: 1, done: 0 }, { k: 'plate', n: -3, done: 0 }, null, { k: 'spring', n: 99, done: 2 }], ready: [{ k: 'nothing', n: 3 }], at: 1e9, made: { steel: 'x', plate: 2 } })], town: 'yes', orders: undefined }), v = again(s), b = works.dutyOf(v, 'smelter')
    expect([v.town, b.jobs, b.ready, b.at, b.made]).toEqual([undefined, [{ k: 'steel', n: 5, done: 1, now: { t: 3, all: 10, took: { ingot: 2, coal: 2 } } }, { k: 'spring', n: works.MOST, done: 2 }], undefined, v.time, { plate: 2 }])
    expect(v.built[1]).toEqual(at('smeltery'))
    pass(v, 100)
    expect(b.jobs[0].done).toBeGreaterThan(1)
    // Whatever stands there, only what makes sense is used, and a game that was opened twice is the same.
    const odd = again({ ...game(RAW, { built: [at('saw')] }), orders: { carpenter: { at: 'x', jobs: [{ k: 'plank', n: 3, done: 3 }, { k: 'steel', n: 2, done: 0 }, { k: 'plank', n: 4, done: 1 }], extra: { k: 'plank', done: 0, now: { t: 1, all: 5, took: { log: 1 } } }, ready: 7 }, nobody: { jobs: [] }, smelter: null }, keep: { plank: 20, pistol: 3, steel: -1, ingot: 'x', nothing: 4 } })
    expect([odd.orders, odd.keep]).toEqual([{ carpenter: { at: odd.time, jobs: [{ k: 'plank', n: 4, done: 1 }], extra: { k: 'plank', n: 1, done: 0, keep: 1, now: { t: 1, all: 5, took: { log: 1 } } } } }, { plank: 20 }])
    expect(again(odd).orders).toEqual(odd.orders)
  })

  it('are told on the card when he comes home, once', () => {
    const s = game({ ingot: 40, coal: 2 }, { built: [at('barn'), at('smeltery')] })
    works.order(s, 'steel', 3)
    s.zone = 1
    pass(s, 200)
    s.zone = 0
    expect(works.harvest(s)).toEqual([['smelter', [['steel', 1]], [['coal', 1]], false]])
    expect(works.harvest(s)[0][1]).toEqual([])
    // What he has seen lying down on the shelves himself is no news.
    lay(s, { coal: 9 })
    pass(s, 200)
    expect([of(s, 'steel'), works.harvest(s)]).toEqual([3, []])
    // Nothing to tell: no line.
    jobs1(s).length = 0
    expect(works.harvest(s)).toEqual([])
  })

  it('lead him: four buildings, the first order, the second level of the storehouse', () => {
    const s = game({}, { built: [], folk: folk(...ALL) }), ids = () => works.errand(s)?.id
    expect([ids(), works.errand(s)]).toEqual(['barn', { line: 'works', title: 'Посёлок', id: 'barn', text: 'Построить большой склад', p: 0, n: 4, goal: 'build:barn' }])
    for (const [i, t] of BIG.entries()) { s.built.push(at(t)); expect(ids(), t).toBe(BIG[i + 1] || 'order') }
    s.count['once:order'] = 1
    expect([ids(), works.errand(s).goal]).toEqual(['barn2', 'up:barn'])
    s.built[0].grade = 1
    expect(works.errand(s)).toBeNull()
    expect(inv.errands(game({}, { built: [] })).some((e: any) => e.line === 'works')).toBe(true)
  })

  it('are spoken about in short plain words', () => {
    const texts = [works.SPOKEN, works.PLAN, ...Object.values(works.REPLY), ...Object.values(works.SAYS).flatMap((v: any) => Object.values(v).flat())] as string[]
    for (const t of texts) { expect(t.length, t).toBeLessThanOrEqual(48); expect(t).not.toMatch(/[\u2013\u2014]/) }
    expect(plain(works.SPOKEN)).toBe('Это уже не двор. Это посёлок.')
    for (const k of ALL) for (const what of ['took', 'done', 'lack']) for (const n of [0, 1]) { const t = works.says(what, k, n, { mapleplank: 12 }); expect(t, k).toBeTruthy(); expect(t).not.toContain('%'); expect(t.length, t).toBeLessThanOrEqual(48) }
    expect(works.says('lack', 'carpenter', 0, { log: 4 })).toBe('Стою. Мне бы: сосновое бревно, 4')
    for (const k of ALL) expect(works.REPLY[k], k).toBeTruthy()
    for (const t of BIG) expect(JSON.stringify(BUILDS[t])).not.toMatch(/[\u2013\u2014]/)
    for (const k of Object.keys(RECIPES).filter((q) => RECIPES[q].at)) for (const t of [works.placeOf(k), RECIPES[k].at]) if (t) expect(works.doing(t, k), k).toMatch(/^[А-Я][а-яё]+: [а-яё«]/)
    expect([works.span(8), works.span(44), works.span(70), works.span(400)].map(plain)).toEqual(['10 с', '50 с', '1 мин', '7 мин'])
  })
})
