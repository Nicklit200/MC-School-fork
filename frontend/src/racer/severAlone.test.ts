// The first part of the game is lonely: he does everything with his own hands. Then the first human being, whole blueprints, a mine
// that needs a miner, and how older games find their place in it. Rules only, no picture.
import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { BUILDS, CHAPTERS, FOLK, ITEMS, RECIPES, SPOT, STEPS, ZONES } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as prints from '../../sever/prints.js'
// @ts-ignore: plain JS game module
import { everyOf, income, manned } from '../../sever/income.js'
// @ts-ignore: plain JS game module
import { label } from '../../sever/cart.js'
// @ts-ignore: plain JS game module
import { ROADS, RUNS } from '../../sever/roads.js'
// @ts-ignore: plain JS game module
import { PINS, SPOTS } from '../../sever/atlas.js'
// @ts-ignore: plain JS game module
import { LIE } from '../../sever/wheels.js'
// @ts-ignore: plain JS game module
import * as people from '../../sever/people.js'
// @ts-ignore: plain JS game module
import { knockAt } from '../../sever/knock.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

const at = (key: string) => STEPS.findIndex((v: any) => v.tasks[0].key === key)
const again = (s: any) => inv.restore(JSON.stringify(s), null) as any
const home = (k: string, more = {}) => ({ [k]: { x: 0, z: 0, t: 0, ...more } })
// A game of the version before: it knows nothing of the new part.
const before = (more: any) => { const s = { ...(inv.fresh() as any), trips: 5, ...more }; delete s.parts; delete s.plans; return s }

describe('Sever alone', () => {
  it('begins with three parts, and the first human being comes right after the bicycle', () => {
    expect(CHAPTERS.map((c: any) => c.part).filter(Boolean)).toEqual(['Один', 'Люди', 'Рубеж'])
    expect(at('craft:crowbar')).toBe(at('build:bike') + 1)
    expect(CHAPTERS[STEPS[at('craft:crowbar')].chapter].part).toBe('Люди')
    // Until then nobody is asked for: every step is done with his own hands.
    for (const v of STEPS.slice(0, at('craft:crowbar'))) for (const t of v.tasks) expect(t.key).not.toMatch(/^with:/)
    // The motorcycle he can build himself, the car takes the mechanic.
    expect([BUILDS.moto.who, BUILDS.moto.lvl]).toEqual([undefined, undefined])
    expect(at('bits:moto')).toBeLessThan(at('with:mechanic'))
  })

  it('tells one after the other: free, at home, with a place of his own, at work', () => {
    const s = inv.fresh() as any, on = (k: string) => inv.progress(s, { key: 'with:' + k, n: 1 })
    const all = () => ['out', 'home', 'place', 'order', 'mechanic'].map(on)
    // Nobody lives here: then nobody can be given anything to do either.
    expect(all()).toEqual([0, 0, 0, 1, 0])
    s.follow = { k: 'carpenter', hp: 100 }
    expect(all()).toEqual([1, 0, 0, 1, 0])
    s.follow = null
    s.folk = home('carpenter', { raw: 1 })
    expect(all()).toEqual([1, 1, 0, 1, 0])
    s.folk = home('carpenter')
    // As long as his bench is missing there is nothing to order. As soon as it stands there is.
    expect(all()).toEqual([1, 1, 1, 1, 0])
    s.built.push({ t: 'saw', x: 0, z: 0 })
    expect(all()).toEqual([1, 1, 1, 0, 0])
    s.count['once:order'] = 1
    s.folk = { ...s.folk, ...home('mechanic') }
    expect(all()).toEqual([1, 1, 1, 1, 1])
  })

  it('finds the mechanic on the first trip, whoever else is heard and still waiting somewhere', () => {
    for (const p of ['study', 'nursery', 'flat', 'store', 'cells', 'shop', 'cab']) {
      const roads = Object.fromEntries(Object.keys(ROADS).map((id) => [id, { v: 1, been: true, dead: ROADS[id].groups.flatMap((v: any) => Array.from({ length: v.n }, (_, i) => v.id + (i + 1))) }]))
      const s = { ...(inv.fresh() as any), roads, step: at('with:mechanic'), folk: home('carpenter'), cast: { [p]: 'mechanic', wagon10: 'smelter' }, built: [{ t: 'bike' }, { t: 'moto' }], count: { 'call:wagon10': 1 } }
      expect([people.calling(s, p), people.there(s, p)], p).toEqual([true, true])
      // Behind a locked door: he is one of those who knock.
      if (SPOT[p].room) expect(knockAt(s, SPOT[p].zone, [], () => 0.5).map((k: any) => [k.id, k.what]), p).toEqual([[p, 'one']])
      // Before the story needs him the others come first, as always.
      expect(people.calling({ ...s, step: at('bits:moto') }, p), p).toBe(false)
    }
  })

  it('says it once: while the story is about him he stands in no second list', () => {
    const s = Object.assign(inv.fresh(), { step: at('with:out'), cast: { cell: 'carpenter' }, count: { call: 1 } }) as any
    s.built.push({ t: 'bench' }, { t: 'furnace' }, { t: 'bike', store: [] })
    expect([inv.voiced(s), inv.errands(s).some((e: any) => e.spot)]).toEqual([true, false])
    s.step = at('kill:boss')
    expect([inv.voiced(s), inv.errands(s).some((e: any) => e.spot === 'cell')]).toEqual([false, true])
  })

  it('counts what he has made alone', () => {
    const s = Object.assign(inv.fresh(), { count: { 'get:log': 40, 'get:birchlog': 6, 'get:stone': 30, 'get:iron': 20, 'get:copper': 2, 'craft:ingot': 9, 'craft:plank': 12 } })
    expect(inv.alone(s)).toEqual([['log', 46], ['stone', 30], ['iron', 22], ['ingot', 9], ['plank', 12]])
    expect(inv.alone(inv.fresh())).toEqual([])
  })

  it('older games go on where they were, and nobody has to find his first friend twice', () => {
    const old = STEPS.map((v: any) => v.tasks[0].key).filter((k: string) => !['craft:crowbar', 'zone:3', 'with:out', 'with:home', 'with:place', 'with:order', 'bits:moto', 'build:garage', 'with:mechanic'].includes(k))
    old.forEach((key: string, step: number) => {
      const s = again(before({ step }))
      // Whoever has just built his bicycle and is alone hears the voice now.
      expect(STEPS[s.step].tasks[0].key, key).toBe(key === 'kill:boss' ? 'craft:crowbar' : key)
      expect(again(s).step, key + ', opened once more').toBe(s.step)
      expect(STEPS[again(before({ step, folk: home('gunsmith') })).step].tasks[0].key).toBe(key)
    })
    expect(again(before({ step: old.length })).step).toBe(STEPS.length)
    // They are told once what is new.
    expect(again(before({})).news).toMatchObject({ district: true })
    expect((again(inv.fresh()).news || {}).district).toBeUndefined()
  })

  it('has no sword of titanium any more: whoever had one has a hammer now', () => {
    expect([ITEMS.blade, RECIPES.blade, RECIPES.titanpick, FOLK.smelter.own[0], FOLK.smelter.job]).toEqual([undefined, undefined, undefined, 'sledge', 'шахтёр'])
    const o = () => ({ k: 'blade', n: 1, w: 200 }), s = before({ gear: { ...(inv.fresh() as any).gear, weapon: o() }, built: [{ t: 'bike', x: 0, z: 0, store: [o()] }], rests: { '3:crate:1': [null, o()] } })
    s.bag[2] = o(); s.chest[1] = o(); (s as any).closet = [o()]
    const r = again(s)
    for (const v of [r.gear.weapon, r.bag[2], r.rests['3:crate:1'][1]]) expect(v).toEqual({ k: 'sledge', n: 1, w: ITEMS.sledge.wear })
    expect(JSON.stringify(r)).not.toContain('"blade"')
    expect(JSON.stringify(r).split('"sledge"').length - 1).toBe(6)
  })
})

describe('Sever blueprints', () => {
  it('in the beginning he can make a pistol and nothing better', () => {
    const s = inv.fresh() as any
    expect([prints.knows(s, 'pistol'), prints.knows(s, 'zipgun'), prints.known(s)]).toEqual([true, true, 0])
    for (const k of Object.keys(prints.PLANS)) expect([k, prints.knows(s, k), !!RECIPES[k], ITEMS[k].slot, prints.seek(k).length < 60]).toEqual([k, false, true, 'gun', true])
    expect(prints.learn(s, 'rifle')).toBe(true)
    expect([prints.learn(s, 'rifle'), prints.learn(s, 'pistol'), prints.knows(s, 'rifle'), prints.known(s)]).toEqual([false, false, true, 1])
  })

  it('are rare, never twice, and nobody waits for ever', () => {
    let seed = 7
    const dice = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
    for (const zone of [3, 9, 4, 5, 7, 6]) {
      // In full trips: everything that can be opened there has been opened.
      const took: number[] = []
      for (let i = 0; i < 400; i++) { const s = inv.fresh() as any; let n = 0; while (!prints.chance(s, zone, 1, dice)) n++; took.push((n + 1) / prints.FULL[zone]) }
      took.sort((a, b) => a - b)
      // Half of them have one only after five trips or more, one in ten has luck at once, and the last one of all has it too.
      expect([zone, took[200] > 4.5 && took[200] < 9, took[40] < 2.5, took[399] <= prints.LAST + 0.5], took[200] + ' ' + took[40] + ' ' + took[399]).toEqual([zone, true, true, true])
    }
    // A shelf in a kitchen holds none and counts for nothing. Whoever rules a place always has one, as long as there is a new one.
    const s = inv.fresh() as any
    for (let i = 0; i < 99; i++) expect(prints.chance(s, 5, 0, dice)).toBeNull()
    expect(s.count['print:dry'] || 0).toBe(0)
    const got = [prints.chance(s, 3, 9, dice)]
    prints.learn(s, got[0]); got.push(prints.chance(s, 3, 9, dice)); prints.learn(s, got[1])
    expect([got.sort(), prints.chance(s, 3, 9, dice), prints.chance(s, 1, 9, dice)]).toEqual([['crossbow', 'shotgun'], null, null])
  })

  it('older games keep what they could make', () => {
    expect(again(before({})).plans).toEqual({})
    expect(again(before({ count: { 'craft:rifle': 1 } })).plans).toEqual({ rifle: 1 })
    expect(again(before({ built: [{ t: 'gunbench', x: 0, z: 0 }] })).plans).toEqual({ shotgun: 1, rifle: 1 })
    expect(Object.keys(again(before({ built: [{ t: 'gunbench', x: 0, z: 0, grade: 1 }] })).plans).sort()).toEqual(['crossbow', 'rifle', 'shotgun', 'smg'])
    expect(again(before({ prints: [1, 2, 3] })).plans).toEqual({ minigun: 1 })
    // Not again when it is opened the next time.
    const s = again(before({ prints: [1, 2] }))
    s.built = [{ t: 'gunbench', x: 0, z: 0, grade: 1 }]
    expect(again(s).plans).toEqual({})
  })
})

describe('Sever mine', () => {
  it('can be built before there is a miner, but nobody goes down into it', () => {
    const s = Object.assign(inv.fresh(), { time: 100, count: { 'open:chest': 1 } }) as any
    expect([BUILDS.mine.who, inv.staffed(s, BUILDS.mine)]).toEqual([undefined, true])
    s.built.push({ t: 'mine', x: 0, z: 0 })
    income(s)
    expect([manned(s), everyOf(s, 'mine'), label(s)]).toEqual([false, Infinity, expect.stringMatching(/нужен шахтёр|в вагонетке/)])
    const first = s.income.mine.n
    s.time += 5000
    income(s)
    expect(s.income.mine.n - first).toBeLessThanOrEqual(1)
    // He comes, and from then on it runs, but nothing of the time before is made up for.
    s.folk = home('smelter')
    income(s)
    const then = s.income.mine.n
    s.time += everyOf(s, 'mine') * 3 + 1
    income(s)
    expect([manned(s), s.income.mine.n - then]).toEqual([true, 3])
  })
})

describe('Sever district', () => {
  it('lies in rings: feet, bicycle, motorcycle, car', () => {
    const by = (list: number[]) => list.map((i) => RUNS.find((r: any) => r.to === i)?.by)
    expect([by([1, 2]), by([3, 9, 10]), by([4, 5, 7, 11]), by([6, 8])]).toEqual([['foot', 'foot'], ['cycle', 'cycle', 'cycle'], ['moto', 'moto', 'moto', 'moto'], ['car', 'car']])
    for (const p of PINS) expect([p.name.length > 3, !!ZONES[p.zone]]).toEqual([true, true])
    // Of the near woods there are several, all around the house.
    expect(SPOTS.filter((p: any) => p.zone === 1).length).toBeGreaterThan(2)
    // Every road can be opened one after the other, without a circle.
    for (const r of RUNS) { let k = r.after, n = 0; while (k) { expect(ROADS[k], r.id + ' after ' + k).toBeTruthy(); k = ROADS[k].after; expect(++n).toBeLessThan(9) } }
  })
  it('what he needs for a vehicle never lies where only that vehicle gets him', () => {
    const far = (zone: number) => ['foot', 'cycle', 'moto', 'car'].indexOf(RUNS.find((r: any) => r.to === zone).by)
    for (const [k, v] of Object.entries(LIE) as any) expect([k, far(v.zone) < (v.car ? 3 : 2)]).toEqual([k, true])
  })
})

describe('Sever news', () => {
  it('has a sign for every line', async () => {
    // @ts-ignore: plain JS game module
    const { sign } = await import('../../sever/icons.js'), { readFileSync } = await import('node:fs'), { resolve } = await import('node:path')
    const text = readFileSync(resolve(process.cwd(), 'sever/game.js'), 'utf8'), from = text.indexOf('\nfunction news() {'), body = text.slice(from, text.indexOf('\n}\n', from)), all = [...body.matchAll(/\["(\w+)", /g)].map((m) => m[1])
    expect(all.length).toBeGreaterThan(8)
    for (const k of all) expect(() => sign(k), k).not.toThrow()
  })
})
