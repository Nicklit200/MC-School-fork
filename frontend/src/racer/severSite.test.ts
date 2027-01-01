// The building site: a new part of the house takes its time, goes on while he plays, faster with others, and half as long with his hands.
import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as site from '../../sever/site.js'
// @ts-ignore: plain JS game module
import { IDS, PARTS, hindered, levelOf, settleIn, topOf } from '../../sever/estate.js'
// @ts-ignore: plain JS game module
import { FOLK, ITEMS } from '../../sever/data.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

const live = (...who: string[]) => Object.fromEntries(who.map((k) => [k, { x: 0, z: 0, t: 0 }]))
// Somebody who has everything for this level: enough of all things, everybody at home, what must stand before it.
const rich = (more: any = {}) => {
  const s = Object.assign(inv.fresh() as any, more)
  s.chest = Object.keys(ITEMS).flatMap((k) => [1, 2, 3].map(() => ({ k, n: Math.min(99, ITEMS[k].max || 1) })))
  return inv.restore(JSON.stringify(s), null) as any
}
// So many seconds go by on the wall. Says whether the site is ready.
let wall = 1e12
site.clock.now = () => wall
const pass = (s: any, sec: number) => { wall += sec * 1000; return site.work(s) }
const sum = (s: any) => s.chest.reduce((a: number, o: any) => a + (o?.n || 0), 0)

describe('Sever building site', () => {
  it('has a time for every level, the later the longer, minutes and not seconds, and never more than half an hour', () => {
    for (const id of IDS) {
      const all = PARTS[id].levels.map((_: any, i: number) => site.secsOf(id, i + 1))
      expect([id, all.length, all.every((n: number, i: number) => n >= 60 && n <= 1800 && (!i || n > all[i - 1]))]).toEqual([id, topOf(id), true])
    }
    // The whole house is many hours of work for one man, and about half of that for five.
    const total = IDS.reduce((a: number, id: string) => a + PARTS[id].levels.reduce((b: number, _: any, i: number) => b + site.secsOf(id, i + 1), 0), 0) / 3600
    expect([total > 6, total < 9]).toEqual([true, true])
  })

  it('is paid at once, goes on while he plays, and then the part stands, with all that belongs to it', () => {
    const s = rich(), was = sum(s), cost = Object.values(PARTS.workshop.levels[0].cost as Record<string, number>).reduce((a, n) => a + n, 0)
    expect(site.begin(s, 'workshop')).toMatchObject({ id: 'workshop', to: 1, t: 0, all: 90, hand: 0 })
    expect([was - sum(s), levelOf(s, 'workshop'), !!inv.built(s, 'bench')]).toEqual([cost, 0, false])
    expect([site.part(s), site.left(s), hindered(s)]).toEqual([0, 90, 'Сначала достроим: верстак'])
    // One at a time.
    expect(site.begin(s, 'store')).toBeNull()
    expect(pass(s, 60)).toBe(false)
    expect([+site.part(s).toFixed(2), site.left(s)]).toEqual([0.67, 30])
    // Nobody holds a hammer while they are attacked.
    s.wave = 1
    expect([pass(s, 500), site.left(s)]).toEqual([false, 30])
    s.wave = 0
    expect([pass(s, 31), levelOf(s, 'workshop'), site.due(s)]).toEqual([true, 0, true])
    expect(site.finish(s)).toEqual({ id: 'workshop', to: 1 })
    expect([s.site, levelOf(s, 'workshop'), !!inv.built(s, 'bench'), s.count['build:bench']]).toEqual([undefined, 1, true, 1])
    expect(site.told({ id: 'workshop', to: 1 })).toBe('Готово: верстак')
    // And the next one can begin.
    expect(site.begin(s, 'store')?.all).toBe(60)
  })

  it('goes faster with everybody who lives there, with the carpenter most of all, and twice as fast at the most', () => {
    const at = (id: string, ...who: string[]) => +site.pace(rich({ folk: live(...who) }), id).toFixed(2)
    expect([at('smeltery'), at('smeltery', 'carpenter'), at('smeltery', 'smelter'), at('smeltery', 'farmer')]).toEqual([1, 1.4, 1.25, 1.1])
    expect([at('house', ...Object.keys(FOLK)), at('garage', ...Object.keys(FOLK))]).toEqual([1.8, 1.95])
    // Whoever has no place of his own yet does not work.
    expect(site.pace(rich({ folk: { carpenter: { x: 0, z: 0, t: 0, raw: 1 } } }), 'house')).toBe(1)
    expect(site.crew(rich({ folk: live('farmer', 'smelter', 'carpenter') }), 'smeltery')).toEqual(['carpenter', 'smelter', 'farmer'])
  })

  it('is half built when he has done his half, once, and his part of that when he goes away in the middle', () => {
    const whole = rich(), twice = rich()
    for (const s of [whole, twice]) { site.begin(s, 'kitchen'); pass(s, 80) }
    // Six minutes in all: three of them are his.
    expect([site.left(whole), site.mayHelp(whole), site.after(whole), site.alone(whole)]).toEqual([280, true, 100, 80 / 360])
    expect([Math.round(site.lend(whole, 1)), Math.round(site.left(whole)), site.mayHelp(whole), site.alone(whole)]).toEqual([180, 100, false, 80 / 180])
    // Nothing more to be had from it.
    expect([site.lend(whole, 1), Math.round(site.left(whole))]).toEqual([0, 100])
    site.lend(twice, 0.4)
    expect([Math.round(site.left(twice)), site.mayHelp(twice)]).toEqual([208, true])
    site.lend(twice, 0.2)
    expect(Math.round(site.left(twice))).toBe(208)
    site.lend(twice, 1)
    expect(Math.round(site.left(twice))).toBe(100)
    expect(pass(twice, 95)).toBe(false)
    // If only a moment would be left after his work, it is ready, and he reads that before.
    Object.assign(twice.site, { hand: 0, t: twice.site.all - 200 })
    expect(site.after(twice)).toBe(0)
    site.lend(twice, 0.9)
    expect([Math.round(site.left(twice)), site.due(twice)]).toEqual([38, false])
    site.lend(twice, 1)
    expect([site.due(twice), site.mayHelp(twice)]).toEqual([true, false])
  })

  it('says how long in words that fit, and nothing is left of it after a new start of the page but what is true', () => {
    expect([4, 31, 49, 60, 89, 200, 1800].map(site.span)).toEqual(['5 с', '35 с', '50 с', '1 мин', '1 мин', '3 мин', '30 мин'])
    const s = rich()
    expect([site.promise(s, 'house'), site.promise(s, 'kitchen')]).toEqual(['2 мин', '6 мин'])
    site.begin(s, 'kitchen')
    expect(site.begun(s)).toBe('Стройка на 6 мин')
    pass(s, 120)
    site.lend(s, 0.5)
    expect([site.label(s), site.waits(s)]).toEqual(['Достроить свою половину: ещё 3 мин', 'Стройка: кухня, ещё 3 мин'])
    for (const id of IDS) for (let to = 1; to <= topOf(id); to++) for (const text of ['Стройка: ' + site.titleOf({ id, to }) + ', ещё 30 мин', site.told({ id, to }), 'Сначала достроим: ' + site.titleOf({ id, to })]) expect([text.length <= 48, /[\u2013\u2014]/.test(text)], text).toEqual([true, false])
    const open = (more: any) => (settleIn({ ...JSON.parse(JSON.stringify(s)), ...more }) as any).site
    expect(open({})).toEqual(s.site)
    // It has gone on while the game was shut. A clock that was turned back takes nothing away, and nobody gets it for nothing.
    const later = settleIn(JSON.parse(JSON.stringify(s))) as any, was = later.site.t
    expect([pass(later, 40), later.site.t - was]).toEqual([false, 40])
    wall -= 1e7
    expect([site.work(later), later.site.t - was]).toEqual([false, 40])
    expect(open({ site: { ...s.site, at: Date.now() * 2 } }).at / Date.now()).toBeCloseTo(1, 3)
    expect(open({ site: { ...s.site, at: 'x' } }).at / Date.now()).toBeCloseTo(1, 3)
    for (const bad of [null, 5, {}, { id: 'moon', to: 1 }, { id: 'house', to: 3, t: 1 }, { id: 'house', to: 0 }]) expect(open({ site: bad }), JSON.stringify(bad)).toBeUndefined()
    expect(open({ site: { id: 'house', to: 1, t: 'x', all: 7, hand: 9 } })).toEqual({ id: 'house', to: 1, t: 0, all: 120, hand: 1, at: expect.any(Number) })
  })
})
