import { describe, expect, it, vi } from 'vitest'

// The people who live with him: from level two of their room on they make things by themselves, from level three on they go out for what they
// need as well. The rules, in yards of paper. How it looks in the real game: severFolkPlay.test.ts.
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
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import * as works from '../../sever/works.js'
// @ts-ignore: plain JS game module
import * as forage from '../../sever/forage.js'
// @ts-ignore: plain JS game module
import * as estate from '../../sever/estate.js'
// @ts-ignore: plain JS game module
import { honest } from '../../sever/honest.js'
// @ts-ignore: plain JS game module
import * as village from '../../sever/village.js'
// @ts-ignore: plain JS game module
import { NODES, SMALL } from '../../sever/nodes.js'
// @ts-ignore: plain JS game module
import { FOLK, ITEMS, RECIPES } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import * as labor from '../../sever/labor.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

const { PARTS, START, sync } = estate as Record<string, any>
type Goods = Record<string, number>
const ALL = Object.keys(FOLK), ROOM: Record<string, string> = { carpenter: 'carpentry', smelter: 'smeltery', gunsmith: 'workshop', mechanic: 'garage', farmer: 'kitchen' }
const lay = (s: any, things: Goods) => { for (const [k, n] of Object.entries(things)) for (let r = n; r > 0;) { const m = Math.min(r, ITEMS[k].max || 1); s.chest.push(inv.make(k, m)); r -= m } stock.arrange(s) }
const of = (s: any, k: string) => inv.sumOf(s.chest, k), sum = (o: Goods) => Object.values(o).reduce((a, n) => a + n, 0)
// A game at home: how far the house is, who lives in it and what lies on the shelves. Everything else of the house is as far as it can be, so that
// nobody has to leave anything for the next part of it.
const TOP = Object.fromEntries(Object.entries(PARTS as Record<string, any>).map(([id, p]) => [id, p.levels.length]))
const house = (levels: Goods, who: string[], things: Goods = {}, more: object = {}) => {
  const s = inv.fresh() as any
  for (const l of [s.chest, s.truck, s.gift, s.bag]) l.fill(null)
  s.count['open:chest'] = 1
  s.time = 5000
  Object.assign(s, { estate: { ...START, ...TOP, ...levels }, folk: Object.fromEntries(who.map((k) => [k, { x: 0, z: 0, rot: 0, t: -9999 }])), orders: {}, keep: {} }, more)
  sync(s)
  s.chest = []
  lay(s, things)
  return s
}
// Time passes in steps, as in the game. Returns what became ready and what was brought.
const pass = (s: any, sec: number, step = 2, each?: () => void) => { const out: any[] = []; for (let t = 0; t < sec; t += step) { s.time += step; out.push(...works.work(s)); each?.() } return out }
const again = (s: any) => inv.restore(JSON.stringify(s), null) as any
// Everything there is of everything: on the shelves, in somebody's hands, and with whoever is out.
const goods = (s: any) => { const m: Goods = {}, add = (k: string, n: number) => (m[k] = (m[k] || 0) + n); for (const o of s.chest) if (o) add(o.k, o.n); for (const o of Object.values(s.orders) as any[]) { for (const q of o.ready || []) add(q.k, q.n); for (const [k, n] of o.out?.load || []) add(k, n); for (const j of [...o.jobs, o.extra]) for (const [k, n] of Object.entries(j?.now?.took || {}) as [string, number][]) add(k, n) } return m }

describe('Sever people who work by themselves', () => {
  it('begins with level two of his room, for everybody who lives there, and nothing before', () => {
    const raw: Record<string, [Goods, string[]]> = { carpenter: [{ log: 40, birchlog: 20 }, ['plank', 'birchplank']], smelter: [{ iron: 40, copper: 40, coal: 40, log: 60 }, ['ingot', 'copperbar', 'steel']], gunsmith: [{ ingot: 40, sulfur: 20, coal: 40, steel: 40 }, ['nails', 'bolts', 'powder', 'spring', 'tube']], mechanic: [{ corn: 20, coal: 20, rubber: 20, can: 90 }, ['fuel', 'gasket']], farmer: [{ meat: 20, log: 30, egg: 20, potato: 20, can: 90 }, ['broth', 'omelet']] }
    for (const w of ALL) {
      const [things, made] = raw[w], low = house({ [ROOM[w]]: 1 }, [w], things), two = house({ [ROOM[w]]: 2, farm: 2 }, [w], things), none = house({ [ROOM[w]]: 2, farm: 2 }, [], things)
      for (const s of [low, two, none]) { village.live(s); pass(s, 500) }
      for (const k of made) expect([w, k, of(low, k) - (things[k] || 0), of(two, k) > (things[k] || 0) || ['ingot', 'steel'].includes(k), of(none, k) - (things[k] || 0)]).toEqual([w, k, 0, true, 0])
      expect([forage.self(low, w), forage.self(two, w), forage.walks(two, w), works.dutyOf(two, w).walk]).toEqual([false, true, false, undefined])
      // Until then whoever lives there takes orders, as ever.
      expect(works.refuses(low, works.WANT[w]), w).toMatch(w === 'mechanic' ? /улучшите/ : w === 'gunsmith' ? /верстак/ : /^$/)
    }
  })

  it('keeps a good deal ready and no more, also when he takes some of it away', () => {
    const s = house({ carpentry: 2 }, ['carpenter'], { log: 200, birchlog: 60, oaklog: 60, maplelog: 60 })
    pass(s, 2000)
    const all = forage.USUAL.carpenter
    for (const k of Object.keys(all)) expect([k, of(s, k)]).toEqual([k, all[k]])
    inv.pull([s.chest], 'plank', 25)
    pass(s, 400)
    expect([of(s, 'plank'), works.dutyOf(s, 'carpenter').extra]).toEqual([all.plank, undefined])
    // He learns nothing from what nobody has asked for, see mastered() in game.js.
    inv.pull([s.chest], 'plank', 2)
    expect(pass(s, 30).every((q: any) => q.usual && q.keep)).toBe(true)
  })

  it('always leaves some of it for him: never less than the next part of the house takes, or than what he has pinned', () => {
    const s = house({ carpentry: 2, fence: 3 }, ['carpenter'], { log: 30 })
    pass(s, 600)
    // No part that is still to come takes more logs than he leaves anyway.
    expect([of(s, 'log'), of(s, 'plank')]).toEqual([10, 20])
    const fence = house({ carpentry: 2, fence: 0 }, ['carpenter'], { log: 30 })
    pass(fence, 600)
    expect([of(fence, 'log'), of(fence, 'plank')]).toEqual([24, 6])
    const done = house({}, ['carpenter'], { log: 30 })
    done.orders.carpenter = { at: done.time, jobs: [], next: done.time + 9999 }
    pass(done, 600)
    expect(of(done, 'log')).toBe(10)
    done.pin = { id: 'craft:bat', so: 0 }
    lay(done, { log: 12 })
    expect(forage.leave(done, 'log')).toBe(10)
    done.estate.mine = 0
    done.pin = { id: 'part:mine', so: 0 }
    expect(forage.leave(done, 'log')).toBe(12)
    // What he carries himself nobody touches, and an order takes all there is, as ever.
    done.bag[0] = { k: 'log', n: 20 }
    works.order(done, 'plank', 30)
    pass(done, 400)
    expect([of(done, 'log'), works.jobsOf(done, 'carpenter').length]).toEqual([0, 0])
  })

  it('lets his word count more: so many, or none at all, also after a new start', () => {
    const s = house({ carpentry: 2 }, ['carpenter'], { log: 90, birchlog: 40 })
    expect([works.kept(s, 'plank'), works.kept(s, 'birchplank'), works.kept(s, 'ingot'), works.kept(house({ carpentry: 1 }, ['carpenter']), 'plank')]).toEqual([60, 20, 0, 0])
    works.hoard(s, 'birchplank', 0)
    works.hoard(s, 'plank', 5)
    const next = again(s)
    expect([next.keep, works.kept(next, 'birchplank'), works.kept(next, 'plank')]).toEqual([{ birchplank: 0, plank: 5 }, 0, 5])
    pass(next, 600)
    expect([of(next, 'plank'), of(next, 'birchplank')]).toEqual([5, 0])
    // And with one more touch he keeps as many of it as he says.
    works.hoard(next, 'birchplank', 20)
    pass(next, 300)
    expect(of(next, 'birchplank')).toBe(20)
  })

  it('is the same again when he switches it off and on: also then the last logs stay for him', () => {
    const s = house({ carpentry: 2 }, ['carpenter'], { log: 30 })
    pass(s, 600)
    const had = [of(s, 'log'), of(s, 'plank')]
    expect(had).toEqual([10, 20])
    works.hoard(s, 'plank', 0)
    expect([s.keep, works.kept(s, 'plank')]).toEqual([{ plank: 0 }, 0])
    works.hoard(s, 'plank', works.usual(s, 'plank'))
    expect([s.keep, works.kept(s, 'plank')]).toEqual([{}, 60])
    pass(s, 600)
    expect([of(s, 'log'), of(s, 'plank')]).toEqual(had)
    // Where nobody works by himself his word is all there is, as ever.
    const one = house({ carpentry: 1 }, ['carpenter'], { log: 30 })
    works.hoard(one, 'plank', 20)
    pass(one, 600)
    expect([one.keep, of(one, 'plank'), of(one, 'log')]).toEqual([{ plank: 20 }, 20, 10])
    works.hoard(one, 'plank', 0)
    expect(one.keep).toEqual({})
    // The first version of this wrote down what is usual as if it were a word of his: that is none either.
    const old = house({ carpentry: 2 }, ['carpenter'], { log: 30 })
    old.keep = { plank: 60, birchplank: 30, oakplank: 0 }
    const next = again(old)
    pass(next, 600)
    expect([next.keep, of(next, 'log'), of(next, 'plank')]).toEqual([{ birchplank: 30, oakplank: 0 }, 10, 20])
  })

  it('leaves alone what an order of anybody takes, and what he has begun with his own hands', () => {
    // There was enough for all of it when he ordered it: nobody makes nails or boards of that.
    const steel = house({ smeltery: 2, workshop: 2, carpentry: 2 }, ['smelter', 'gunsmith'], { ingot: 24, coal: 30, log: 30 })
    expect([works.plan(steel, 'steel', 12).lack, works.order(steel, 'steel', 12)]).toEqual([{}, true])
    const got = pass(steel, 900)
    expect([got.filter((q: any) => q.k === 'steel').length, works.jobsOf(steel, 'smelter').length, works.alarm(steel)]).toEqual([12, 0, ''])
    const ingot = house({ smeltery: 2, carpentry: 2 }, ['smelter', 'carpenter'], { iron: 60, log: 32 })
    expect([works.plan(ingot, 'ingot', 30).lack, works.order(ingot, 'ingot', 30)]).toEqual([{}, true])
    pass(ingot, 900)
    expect([of(ingot, 'ingot'), works.jobsOf(ingot, 'smelter').length]).toEqual([30, 0])
    // Also as long as the order waits for something else.
    const wait = house({ smeltery: 2, workshop: 2, carpentry: 2 }, ['smelter', 'gunsmith'], { ingot: 30, log: 30 })
    works.order(wait, 'steel', 12)
    pass(wait, 600)
    expect([of(wait, 'ingot'), Object.keys(works.stateOf(wait, 'smelter').stuck)]).toEqual([30, ['coal']])
    works.cancel(wait, 'smelter', 0)
    pass(wait, 600)
    expect(of(wait, 'nails')).toBeGreaterThan(5)
    const own = house({ smeltery: 2, carpentry: 2 }, ['carpenter', 'smelter'], { iron: 60, log: 34 })
    expect([labor.start(own, 'furnace', 'ingot', 30), labor.reach(own, 'furnace')]).toEqual([true, 30])
    pass(own, 900)
    expect(labor.reach(own, 'furnace')).toBe(30)
  })

  it('is never just free: it is told what he waits for, and only by the name of something the hero has found before', () => {
    const s = house({ carpentry: 2 }, ['carpenter'], { log: 9 }), why = () => Object.values(works.waits(s, 'carpenter'))
    expect(why()).toEqual(['done'])
    s.count['get:log'] = 9
    expect(why()).toEqual(['lack', 'log'])
    lay(s, { log: 90 })
    pass(s, 1200)
    expect([of(s, 'plank'), why()]).toEqual([60, ['done']])
    s.count['get:birchlog'] = 1
    expect(why()).toEqual(['lack', 'birchlog'])
    s.estate.carpentry = 1
    expect(why()).toEqual([''])
    // Whoever goes out fetches it himself.
    s.estate.carpentry = 3
    expect(why()).toEqual(['walk'])
    s.siege = { list: [{ n: 1, k: 'walker', v: 0 }], spots: [], doors: {} }
    expect(why()).toEqual(['dead'])
    for (const carpentry of [2, 3]) {
      const full = house({ store: 2, carpentry }, ['carpenter'], { log: 40 })
      lay(full, { stone: 20 * 62 })
      expect([stock.used(full), works.waits(full, 'carpenter').why]).toEqual([64, 'full'])
      pass(full, 300)
      expect([of(full, 'log'), of(full, 'plank')]).toEqual([40, 0])
    }
  })

  it('leaves each other what both of them need, and food as long as it does not last them for two days', () => {
    const s = house({ carpentry: 2, smeltery: 2 }, ['carpenter', 'smelter'], { log: 60, iron: 40, coal: 40 })
    pass(s, 1500)
    expect([of(s, 'ingot') + of(s, 'copperbar') > 5, of(s, 'plank') > 20, of(s, 'log') >= 10]).toEqual([true, true, true])
    const hungry = house({ kitchen: 2, farm: 2 }, ['farmer'], { meat: 6, log: 40 })
    village.live(hungry)
    hungry.village.auto = 'none'
    expect(village.status(hungry).days).toBeLessThan(2)
    pass(hungry, 300)
    expect([of(hungry, 'meat'), of(hungry, 'broth')]).toEqual([6, 0])
    lay(hungry, { can: 60 })
    village.live(hungry)
    pass(hungry, 300)
    expect([of(hungry, 'broth'), of(hungry, 'meat')]).toEqual([1, 3])
  })

  it('has Галина cook for all of them every day in her big kitchen, unless he says no', () => {
    const s = house({}, ['farmer', 'carpenter'], { can: 60, meat: 20, potato: 40 })
    village.live(s)
    expect([village.daily(s), s.village.auto]).toEqual(['dinner', ''])
    s.time += village.DAY * 2
    village.live(s)
    expect([s.village.log.length > 0, s.village.log.at(-1)[0]]).toEqual([true, 3])
    village.choose(s, 'dinner')
    expect([village.daily(s), again(s).village.auto]).toEqual(['', 'none'])
    village.choose(s, 'feast')
    expect(village.daily(s)).toBe('feast')
    // Nobody has asked her for it: some of the meat stays for him, unless he says himself that it is to be dinner every day.
    for (const [auto, left] of [['', 3], ['dinner', 2]] as [string, number][]) {
      const few = house({}, ['farmer', 'carpenter'], { meat: 7, potato: 20, can: 5 })
      for (const w of ['farmer', 'carpenter']) few.orders[w] = { at: few.time, jobs: [], next: 1e12 }
      village.live(few)
      few.village.auto = auto
      few.time += village.DAY
      village.live(few)
      expect([auto, few.village.pot[0]?.[0], of(few, 'meat')]).toEqual([auto, 'dinner', left])
    }
    const alone = house({ kitchen: 2 }, ['carpenter'], { can: 60 })
    village.live(alone)
    expect(village.daily(alone)).toBe('')
  })
})

describe('Sever people who fetch what they need', () => {
  const L3 = { carpentry: 3 }

  it('goes out from level three on, his bench is empty meanwhile, and what he brings lies on the shelves, once', () => {
    const s = house(L3, ['carpenter'], { log: 40 }), log: [number, string][] = []
    let was = ''
    const at0 = s.time, seen = () => { const now = works.outOf(s, 'carpenter') ? 'out' : works.busyAt(s, 'carpenter') ? 'work' : 'free'; if (now === 'out') expect([works.busyAt(s, 'carpenter'), works.hands(s, 'carpenter'), works.active(s, 'sawmill')]).toEqual([null, null, false]); if (now !== was && [now, was].includes('out')) log.push([s.time - at0, now]); was = now }
    const got = pass(s, forage.AWAY + 20, 2, seen)
    expect(log.map(([, v]) => v)).toEqual(['out', 'work'])
    expect(log[1][0] - log[0][0]).toBeGreaterThanOrEqual(forage.AWAY - 2)
    const brought = got.filter((q: any) => q.out)
    expect(brought.map((q: any) => [q.who, q.k, q.n])).toEqual([['carpenter', 'log', 5]])
    expect(of(s, 'log') + of(s, 'plank') + sum(works.dutyOf(s, 'carpenter').extra?.now?.took || {})).toBe(45)
    // He is at home for a while, and then he goes again.
    expect(works.dutyOf(s, 'carpenter').next - s.time).toBeGreaterThan(forage.STAY - 20)
    pass(s, forage.STAY)
    expect([works.dutyOf(s, 'carpenter').walk, !!works.outOf(s, 'carpenter')]).toEqual([2, true])
    // Nobody goes out from level two.
    const two = house({ carpentry: 2 }, ['carpenter'], { log: 5 })
    pass(two, 900)
    expect([of(two, 'log'), works.dutyOf(two, 'carpenter').walk]).toEqual([5, undefined])
  })

  it('brings everybody his own, every thing there is known, and the rest only now and then', () => {
    const own: Record<string, string[]> = { carpenter: ['log', 'birchlog', 'oaklog', 'maplelog'], smelter: ['iron', 'coal', 'copper', 'lead', 'sulfur', 'titan'] }
    for (const w of ALL) {
      const all = forage.LOADS[w].flatMap((l: Goods) => Object.entries(l)) as [string, number][]
      for (const [k] of all) expect(k === 'part' || (!!ITEMS[k] && forage.ENOUGH[k] > 0), w + ' ' + k).toBe(true)
      for (const l of forage.LOADS[w]) expect(sum(l), w + JSON.stringify(l)).toBeLessThanOrEqual(6)
      if (own[w]) expect([...new Set(all.map(([k]) => k))].sort()).toEqual([...own[w]].sort())
    }
    const much = (w: string, k: string) => forage.LOADS[w].reduce((a: number, l: Goods) => a + (l[k] || 0), 0)
    expect(much('carpenter', 'log')).toBeGreaterThan(2 * much('carpenter', 'birchlog'))
    expect(much('carpenter', 'oaklog') + much('carpenter', 'maplelog')).toBeLessThan(much('carpenter', 'birchlog'))
    // Titanium only when he has found the vein himself.
    const s = house({}, ['smelter'])
    for (let n = 0; n < 12; n++) expect(forage.find(s, 'smelter', n).some(([k]: [string]) => k === 'titan'), String(n)).toBe(false)
    s.count['get:titan'] = 1
    expect(Array.from({ length: 12 }, (_, n) => forage.find(s, 'smelter', n)).filter((l: any) => l.some(([k]: [string]) => k === 'titan')).length).toBe(1)
    // The mechanic finds what still fits the motorcycle or the car, and nothing of it when both of them drive.
    const m = house({}, ['mechanic'])
    expect(SMALL).toContain(forage.find(m, 'mechanic', 1)[0][0])
    m.built.push({ t: 'moto', x: 0, z: 0, rot: 0 })
    m.grom.on = Object.fromEntries(NODES.grom.map((v: any) => [v.id, 1]))
    const found = Array.from({ length: 24 }, (_, n) => forage.find(m, 'mechanic', n)).flat().map(([k]: [string]) => k)
    expect([...new Set(found)].filter((k) => SMALL.includes(k)).sort()).toEqual(['rubber', 'spoke', 'wire'])
  })

  it('brings so much in an hour: everybody some sixty pieces, five of them less than he carries home himself in the time of one outing', () => {
    const hour = (who: string[]) => { const s = house({}, who), got: Goods = {}; s.count['get:titan'] = 1; for (const q of pass(s, 3600, 2, () => { for (const [i, o] of s.chest.entries()) if (o) s.chest[i] = null })) if (q.out) got[q.who] = (got[q.who] || 0) + q.n; return got }
    const one = hour(['carpenter']), three = hour(['carpenter', 'smelter', 'gunsmith']), five = hour(ALL)
    for (const r of [one, three, five]) for (const [w, n] of Object.entries(r)) expect(n, w).toSatisfy((v: number) => v >= 40 && v <= 80)
    expect([Object.keys(one).length, Object.keys(three).length, Object.keys(five).length]).toEqual([1, 3, 5])
    // In the ten minutes of an outing: a backpack has fifteen places for twenty of a kind.
    expect(sum(five) / 6).toBeLessThan(60)
  })

  it('has enough at some time: then nobody goes out any more, and a storehouse that is nearly full is left to the hero', () => {
    const s = house({}, ALL)
    pass(s, 24 * 3600, 120, () => { s.village && (s.village.hungry = 0) })
    const walks = ALL.map((w) => works.dutyOf(s, w).walk), had = goods(s)
    for (const [k, n] of Object.entries(forage.ENOUGH) as [string, number][]) expect(of(s, k), k).toBeLessThanOrEqual(n + (forage.SMALL[k]?.n || 1))
    pass(s, 3600, 60)
    expect([ALL.map((w) => works.dutyOf(s, w).walk), goods(s)]).toEqual([walks, had])
    // A small one that has only a few places left.
    const full = house({ store: 2, carpentry: 3 }, ['carpenter'])
    lay(full, { stone: 20 * (stock.room(full) - 4) })
    pass(full, 900)
    expect([works.dutyOf(full, 'carpenter').walk, stock.used(full)]).toEqual([undefined, stock.room(full) - 4])
    // What stands on a shelf already may still get a little higher.
    full.chest[full.chest.findIndex((o: any) => !o)] = { k: 'log', n: 3 }
    pass(full, 200)
    expect([of(full, 'log'), stock.used(full), stock.room(full)]).toEqual([8, 67, 70])
  })

  it('leaves the hero room for what he brings himself, the more of them go out the more, and still has a pile of what he goes out for above all', () => {
    const fill = (who: string[], own: number, store = 2) => { const s = house({ store }, who); lay(s, { stone: 20 * own }); pass(s, 6 * 3600, 20, () => { if (s.village) s.village.hungry = 0 }); return s }
    const free = (s: any) => stock.room(s) - stock.used(s)
    // His storehouse of seventy places, and half of it is full with his own things.
    expect([free(fill(['carpenter'], 35)), free(fill(['carpenter', 'smelter', 'gunsmith'], 35))].map((n) => n >= 10)).toEqual([true, true])
    // For one of them the last six are his, for three of them the last eighteen. Only the first logs still find a place there.
    const goes = (who: string[], n: number) => { const s = house({ store: 2 }, who); lay(s, { stone: 20 * (stock.room(s) - n) }); return forage.find(s, 'carpenter', 2) }, three = ['carpenter', 'smelter', 'gunsmith']
    expect([goes(['carpenter'], 7), goes(['carpenter'], 6), goes(three, 19), goes(three, 18), goes(three, 6)]).toEqual([[['birchlog', 4]], null, [['birchlog', 4]], [['log', 5]], null])
    for (const [who, own] of [[['carpenter'], 58], [['carpenter', 'smelter', 'gunsmith'], 55], [ALL, 50]] as [string[], number][]) {
      const s = fill(who, own)
      expect(free(s), String(who)).toBeGreaterThanOrEqual(5)
      expect(of(s, 'log'), String(who)).toBeGreaterThanOrEqual(10)
    }
    // In a large one there is no less of anything for that.
    const large = fill(ALL, 60, 4)
    expect([of(large, 'log'), of(large, 'iron'), of(large, 'berry'), free(large) > 200]).toEqual([80, 60, 40, true])
    expect([forage.tight(fill(['carpenter'], 66), 'carpenter'), forage.tight(large, 'carpenter')]).toEqual([true, false])
  })

  it('loses nothing when there is no room any more by the time he is back: he waits with it', () => {
    const s = house({ store: 2, carpentry: 3 }, ['carpenter'])
    pass(s, 20)
    expect(works.outOf(s, 'carpenter').load).toEqual([['log', 5]])
    lay(s, { stone: 20 * stock.room(s) })
    // And nobody is told that there are more logs now.
    expect(pass(s, forage.AWAY).filter((q: any) => q.out).map((q: any) => [q.k, q.n, q.sum])).toEqual([['log', 0, 5]])
    expect([of(s, 'log'), works.dutyOf(s, 'carpenter').ready, works.stateOf(s, 'carpenter').full]).toEqual([0, [{ k: 'log', n: 5 }], true])
    pass(s, 600)
    expect(works.dutyOf(s, 'carpenter').walk).toBe(1)
    s.chest[0] = null
    pass(s, 4)
    expect([of(s, 'log'), works.dutyOf(s, 'carpenter').ready]).toEqual([5, undefined])
  })

  it('stays at home hungry, and nobody works then either', () => {
    const s = house({}, ALL, { log: 40, iron: 20, coal: 20 })
    village.live(s)
    s.village.hungry = village.TIMES
    const had = goods(s)
    pass(s, 900)
    expect([goods(s), ALL.map((w) => works.outOf(s, w))]).toEqual([had, ALL.map(() => null)])
    s.village.hungry = 0
    pass(s, 120)
    expect(ALL.some((w) => works.outOf(s, w))).toBe(true)
  })

  it('nobody goes out while the dead are at the house, and whoever is out waits until they are gone', () => {
    for (const danger of [(s: any, on: boolean) => (s.siege = { list: on ? [{ n: 1, k: 'walker', v: 0 }] : [], spots: [], doors: {} }), (s: any, on: boolean) => (s.wave = +on)]) for (const zone of [0, 2]) {
      const s = house({}, ['carpenter'])
      s.zone = zone
      danger(s, true)
      pass(s, 600)
      expect(works.dutyOf(s, 'carpenter').walk).toBeUndefined()
      danger(s, false)
      pass(s, 30)
      expect(works.outOf(s, 'carpenter')).toBeTruthy()
      danger(s, true)
      pass(s, 900)
      expect([of(s, 'log'), !!works.outOf(s, 'carpenter')]).toEqual([0, true])
      danger(s, false)
      pass(s, forage.HOME - 6)
      expect(of(s, 'log')).toBe(0)
      pass(s, 10)
      expect([of(s, 'log'), works.outOf(s, 'carpenter')]).toEqual([5, null])
    }
  })

  it('loses nothing whatever happens to the house or to him meanwhile: the dead come as he lays it down, his room grows, he is gone himself', () => {
    const s = house({}, ['carpenter'])
    pass(s, 120, 2, () => { const q = works.outOf(s, 'carpenter'); if (q) q.here = 1 })
    s.siege = { list: [{ n: 1, k: 'walker', v: 0 }], spots: [], doors: {} }
    works.lay(s, 'carpenter')
    pass(s, 2)
    expect([of(s, 'log'), works.outOf(s, 'carpenter')]).toEqual([5, null])
    for (const [id, from, w] of [['carpentry', 2, 'carpenter'], ['workshop', 3, 'gunsmith'], ['workshop', 4, 'gunsmith'], ['garage', 2, 'mechanic'], ['smeltery', 2, 'smelter'], ['farm', 2, 'farmer']] as [string, number, string][]) {
      const q = house({ [id]: from }, [w], { log: 60, iron: 40, coal: 40, ingot: 40, steel: 20, copper: 20, sulfur: 10, rubber: 20, corn: 20, can: 90 })
      for (let t = 3; t < 260; t += 12) { const o = again(q); pass(o, t, 1); const had = goods(o); estate.rise(o, id); expect([id, from, t, goods(again(o))]).toEqual([id, from, t, had]) }
    }
    // Whoever does not live here any more has still brought it.
    const gone = house({}, ['carpenter'])
    pass(gone, 20)
    expect(works.outOf(gone, 'carpenter').load).toEqual([['log', 5]])
    gone.folk = {}
    pass(gone, 600)
    expect([of(gone, 'log'), works.outOf(gone, 'carpenter'), works.dutyOf(gone, 'carpenter').walk]).toEqual([5, null, 1])
  })

  it('does what is ordered first, comes home for it, and looks for what it takes', () => {
    const s = house({}, ['carpenter'], { log: 60 })
    works.order(s, 'plank', 40)
    pass(s, 60)
    expect(works.outOf(s, 'carpenter')).toBeNull()
    pass(s, 120)
    // He is through with it and out: the next order calls him back at once, with what he has.
    expect([works.jobsOf(s, 'carpenter').length, !!works.outOf(s, 'carpenter')]).toEqual([0, true])
    works.order(s, 'birchplank', 3)
    expect(works.outOf(s, 'carpenter').till - s.time).toBeLessThanOrEqual(forage.HOME)
    expect([works.stateOf(s, 'carpenter').stuck, works.alarm(s)]).toEqual([null, ''])
    pass(s, forage.HOME + 4)
    expect(works.outOf(s, 'carpenter')).toBeNull()
    pass(s, forage.STAY + 4)
    expect(works.outOf(s, 'carpenter').load.map(([k]: [string]) => k)).toContain('birchlog')
    // And what somebody else has been asked for: it would be his turn with the birches, and ingots take logs of pine.
    for (const [n, k] of [[0, 'birchlog'], [20, 'log']] as [number, string][]) {
      const q = house({}, ['carpenter', 'smelter'], { iron: 60, log: 8 }, { keep: Object.fromEntries(Object.keys(forage.USUAL.carpenter).map((p) => [p, 0])) })
      q.orders = { carpenter: { at: q.time, jobs: [], next: q.time + 4, walk: 2 }, smelter: { at: q.time, jobs: [], next: 1e12 } }
      expect(works.order(q, 'ingot', n)).toBe(n > 0)
      pass(q, 20)
      expect([n, works.outOf(q, 'carpenter').load[0][0]]).toEqual([n, k])
    }
  })

  it('waits at home for what somebody makes for him, looks for it himself if nobody does, and turns back as soon as it is there', () => {
    const want = (things: Goods) => { const s = house({}, ['gunsmith', 'smelter'], { steel: 20, coal: 20, log: 40, birchplank: 4, receiver: 2, tube: 2, tape: 4, ...things }); s.plans = { pistol: 1 }; s.hands = { pistol: 9 }; s.keep = { spring: 0 }; s.orders = { gunsmith: { at: s.time, jobs: [], next: s.time }, smelter: { at: s.time, jobs: [], next: 1e12 } }; return s }
    const s = want({})
    expect(works.refuses(s, 'pistol')).toBe('')
    works.order(s, 'pistol')
    works.work(s)
    // He does not run away in the moment in which he is asked for it: there is time to order the spring from the other one.
    expect([Object.keys(works.stateOf(s, 'gunsmith').stuck), works.outOf(s, 'gunsmith')]).toEqual([['spring'], null])
    works.order(s, 'spring', 3)
    pass(s, 2 * works.secOf('spring', works.standOf(s, 'spring')) + 4)
    expect([works.outOf(s, 'gunsmith'), works.stateOf(s, 'gunsmith').at?.k]).toEqual([null, 'pistol'])
    // Nobody makes one: he goes and looks for it.
    const t = want({})
    works.order(t, 'pistol')
    pass(t, forage.AGAIN + 2)
    expect(Object.fromEntries(works.outOf(t, 'gunsmith').load).spring).toBe(1)
    lay(t, { spring: 1 })
    pass(t, 2)
    expect(works.outOf(t, 'gunsmith').till - t.time).toBeLessThanOrEqual(forage.HOME)
    pass(t, forage.HOME + 2)
    expect([works.outOf(t, 'gunsmith'), works.stateOf(t, 'gunsmith').at?.k, of(t, 'spring')]).toEqual([null, 'pistol', 1])
  })

  it('never leaves the house empty: no more than half of them are out, and never two at the same moment', () => {
    const s = house({}, ALL), left: number[] = []
    let most = 0
    pass(s, 3600, 1, () => { const out = ALL.map((w) => works.outOf(s, w)).filter(Boolean); most = Math.max(most, out.length); for (const q of out) if (!left.includes(q.at)) left.push(q.at) })
    expect(most).toBe(3)
    const gaps = [...left].sort((a, b) => a - b).map((t, i, l) => (i ? t - l[i - 1] : 99))
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(forage.APART - 1)
  })

  it('comes to the same in one step and in many, and in a year of chance nothing is lost and nothing doubled', () => {
    const a = house({}, ['carpenter'], { log: 30, birchlog: 9 })
    works.work(a)
    const b = JSON.parse(JSON.stringify(a))
    pass(a, 1000, 1)
    b.time += 1000
    works.work(b)
    expect([b.orders.carpenter.walk, goods(b)]).toEqual([a.orders.carpenter.walk, goods(a)])
    // Without orders a board is a log: both of them together are what there was, and what he has brought, without what was taken away.
    let seed = 7, c = house({}, ['carpenter'], { log: 60, birchlog: 20 }), wood = { log: 60, birchlog: 20 } as Goods
    const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
    for (let i = 0; i < 1500; i++) {
      const act = Math.floor(r() * 9), q = works.outOf(c, 'carpenter')
      if (act === 0) c.zone = c.zone ? 0 : 1
      else if (act === 1) c.wave = r() < 0.2 ? 1 : 0
      else if (act === 2) c.siege = { list: r() < 0.3 ? [{ n: 1, k: 'walker', v: 1 }] : [], spots: [], doors: {} }
      else if (act === 3) { const k = ['plank', 'log', 'birchlog', 'birchplank'][Math.floor(r() * 4)], n = Math.min(of(c, k), 1 + Math.floor(r() * 40)); inv.pull([c.chest], k, n); wood[k.replace('plank', 'log')] -= n }
      else if (act === 4) c = again(c)
      else if (act === 5) { if (q && !c.zone) q.here = 1 } else if (act === 6) works.lay(c, 'carpenter')
      else if (act === 7 && q) { works.stay(c, 'carpenter') }
      c.time += 1 + Math.floor(r() * 90)
      for (const v of works.work(c)) if (v.out && wood[v.k] !== undefined) wood[v.k] += v.n
      const now = goods(c), load = Object.fromEntries(works.outOf(c, 'carpenter')?.load || [])
      expect([i, (now.log || 0) + (now.plank || 0) - (load.log || 0), (now.birchlog || 0) + (now.birchplank || 0) - (load.birchlog || 0)]).toEqual([i, wood.log, wood.birchlog])
    }
  }, 60000)

  it('travels with the code of a saved game: whatever they are doing at that moment, nothing of it is taken for nonsense', () => {
    const s = house({}, ALL, { log: 60, birchlog: 20, iron: 40, copper: 20, coal: 30, meat: 12 }), seen = new Set<string>()
    for (let i = 0; i < 240; i++) {
      pass(s, 30)
      if (i % 40 === 20) s.siege = { list: [{ n: 1, k: 'walker', v: 1 }], spots: [], doors: {} }
      if (i % 40 === 23) s.siege = { list: [], spots: [], doors: {} }
      for (const w of ALL) seen.add(works.outOf(s, w) ? 'out' : works.busyAt(s, w) ? 'work' : 'free')
      const text = JSON.stringify(s)
      expect(JSON.stringify(honest(JSON.parse(text))), 'after ' + i).toBe(text)
    }
    expect([...seen].sort()).toEqual(['free', 'out', 'work'])
  })

  it('begins at once in a game that is further already, goes on after a new start, and puts up with a damaged one', () => {
    const old = house({}, ALL) as any
    for (const k of ['orders', 'keep', 'siege']) delete old[k]
    const s = again(old)
    pass(s, 40)
    expect(ALL.filter((w) => works.outOf(s, w)).length).toBeGreaterThan(0)
    const w = ALL.find((k) => works.outOf(s, k))!, next = again(s)
    expect([works.outOf(next, w).load, works.dutyOf(next, w).walk]).toEqual([works.outOf(s, w).load, 1])
    for (const bad of [{ at: 'x', till: 1, load: [['log', 5]] }, { at: 1, till: 1e9, load: [['log', 5000], ['nix', 3], null] }, { at: 1, till: 2, load: 'log' }, null, 7]) {
      const q = JSON.parse(JSON.stringify(s))
      q.orders.carpenter = { at: s.time, jobs: [], out: bad, next: 1e12, walk: 'x', found: { log: -1, nix: 2 } }
      const o = again(q)
      expect(() => pass(o, 400)).not.toThrow()
      expect([of(o, 'log') <= 60, works.dutyOf(o, 'carpenter').walk >= 1]).toEqual([true, true])
    }
    // Boards that were waiting for a place while he was out are not forgotten over what he brings.
    const both = house({}, ['carpenter']), { time } = both
    both.orders.carpenter = { at: time, jobs: [], next: 1e12, ready: [{ k: 'plank', n: 3 }], out: { at: time, till: time + 10, load: [['log', 5]] } }
    const o = again(both)
    pass(o, 20)
    expect([of(o, 'plank'), of(o, 'log'), works.dutyOf(o, 'carpenter').ready]).toEqual([3, 5, undefined])
  })

  it('is told on the card when he comes home, once and in one line for each of them', () => {
    const s = house({}, ['carpenter'], { log: 30 })
    s.zone = 1
    pass(s, 300)
    const [[who, things]] = works.harvest(s)
    expect([who, Object.fromEntries(things).log, Object.fromEntries(things).plank > 5]).toEqual(['carpenter', 5, true])
    expect(works.harvest(s)).toEqual([])
    // What comes while he is at home he sees himself.
    s.zone = 0
    pass(s, 300)
    expect(works.harvest(s)).toEqual([])
  })

  it('says it himself the first time, in one short line, and the plan of the house says it before', () => {
    // Whatever he may be waiting for while there is some of it, his line stays one line.
    for (const [w, all] of Object.entries(forage.USUAL) as [string, Goods][]) for (const k of Object.keys(all).flatMap((v) => Object.keys((forage.SMALL[v] || RECIPES[v]).cost))) expect(works.spares(k).length, w + ' ' + k).toBeLessThanOrEqual(48)
    for (const w of ALL) for (const text of forage.BEGINS[w]) { expect(text.length, text).toBeLessThanOrEqual(48); expect(text).toMatch(/^[А-ЯЁа-яё ,.!?]+$/); expect(text, text).not.toMatch(/\b(ты|твой|тебе|забирай|бери)\b/i) }
    const s = house({ carpentry: 2 }, ['carpenter'])
    expect([forage.news(s, 'carpenter'), forage.news(s, 'smelter')]).toEqual([forage.BEGINS.carpenter[0], ''])
    forage.told(s, 'carpenter')
    expect([forage.news(s, 'carpenter'), s.count['self:carpenter']]).toEqual(['', 1])
    s.estate.carpentry = 3
    expect(forage.news(s, 'carpenter')).toBe(forage.BEGINS.carpenter[1])
    // Галина may have her greenhouse before her big kitchen: then she goes out first, and each of the two is said once.
    const she = house({ kitchen: 1 }, ['farmer'])
    expect([forage.news(she, 'farmer'), works.waits(she, 'farmer').why]).toEqual([forage.BEGINS.farmer[1], 'walk'])
    forage.told(she, 'farmer')
    she.estate.kitchen = 2
    expect(forage.news(she, 'farmer')).toBe(forage.BEGINS.farmer[0])
    forage.told(she, 'farmer')
    expect(forage.news(she, 'farmer')).toBe('')
    // Whoever opens a game that is further already hears only the last of it.
    const far = house({}, ['gunsmith'])
    expect(forage.news(far, 'gunsmith')).toBe(forage.BEGINS.gunsmith[1])
    forage.told(far, 'gunsmith')
    expect(forage.news(far, 'gunsmith')).toBe('')
    // In the first version one number stood for both of them: nobody begins to tell it all over again.
    for (const [n, text] of [[0, forage.BEGINS.carpenter[1]], [1, forage.BEGINS.carpenter[1]], [2, '']] as [number, string][]) { const old = house({}, ['carpenter']); old.count['self:carpenter'] = n; expect([n, forage.news(again(old), 'carpenter')]).toEqual([n, text]) }
    for (const [w, steps] of Object.entries(forage.ROOM) as [string, [string, number][]][]) for (const [i, [id, l]] of steps.entries()) { const text = PARTS[id].levels[l - 1].gives.map((v: string[]) => v[1]).join('\n'); expect(text, w + i).toMatch(i ? /^Сам[а]? ходит за /m : /сам (делает|льёт) |^Обеды готовит /im) }
    expect(ALL.map((w) => forage.gone(w))).toEqual(['Ушёл за железом', 'Ушёл за брёвнами', 'Ушёл за рудой', 'Ушёл за деталями', 'Ушла за ягодами'])
  })
})
