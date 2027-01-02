// The building site: he presses the button, goes through the scene with his own hands, and it stands. No clock runs anywhere.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as site from '../../sever/site.js'
// @ts-ignore: plain JS game module
import { IDS, PARTS, hindered, levelOf, settleIn, topOf } from '../../sever/estate.js'
// @ts-ignore: plain JS game module
import { ITEMS } from '../../sever/data.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// Somebody who has everything for this level: enough of all things, and what must stand before it.
const rich = (more: any = {}) => {
  const s = Object.assign(inv.fresh() as any, more)
  s.chest = Object.keys(ITEMS).flatMap((k) => [1, 2, 3].map(() => ({ k, n: Math.min(99, ITEMS[k].max || 1) })))
  return inv.restore(JSON.stringify(s), null) as any
}
const sum = (s: any) => s.chest.reduce((a: number, o: any) => a + (o?.n || 0), 0)

describe('Sever building site', () => {
  it('is paid at once, waits for his hands and for nothing else, and then the part stands, with all that belongs to it', () => {
    const s = rich(), was = sum(s), cost = Object.values(PARTS.workshop.levels[0].cost as Record<string, number>).reduce((a, n) => a + n, 0)
    expect(site.begin(s, 'workshop')).toEqual({ id: 'workshop', to: 1, hand: 0 })
    expect([was - sum(s), levelOf(s, 'workshop'), !!inv.built(s, 'bench')]).toEqual([cost, 0, false])
    expect([site.part(s), site.due(s), site.mayHelp(s), hindered(s)]).toEqual([0, false, true, 'Сначала достройте: верстак'])
    // One at a time.
    expect(site.begin(s, 'store')).toBeNull()
    // However late it gets, nothing happens by itself.
    s.time += 1e6
    const late = settleIn(JSON.parse(JSON.stringify(s))) as any
    expect([late.site, site.due(late)]).toEqual([{ id: 'workshop', to: 1, hand: 0 }, false])
    site.lend(s, 1)
    expect([site.part(s), site.due(s), site.mayHelp(s), levelOf(s, 'workshop')]).toEqual([1, true, false, 0])
    expect(site.finish(s)).toEqual({ id: 'workshop', to: 1 })
    expect([s.site, site.part(s), site.due(s), levelOf(s, 'workshop'), !!inv.built(s, 'bench'), s.count['build:bench']]).toEqual([undefined, 0, false, 1, true, 1])
    expect(site.told({ id: 'workshop', to: 1 })).toBe('Готово: верстак')
    // And the next one can begin.
    expect(site.begin(s, 'store')).toEqual({ id: 'store', to: 1, hand: 0 })
  })

  it('keeps what he has done when he goes away in the middle, and never goes back', () => {
    const s = rich()
    site.lend(s, 0.5)
    expect(s.site).toBeUndefined()
    site.begin(s, 'kitchen')
    for (const [share, hand] of [[0.4, 0.4], [0.2, 0.4], [0, 0.4], [NaN, 0.4], [0.7, 0.7], [0.9995, 1], [0.3, 1]]) { site.lend(s, share); expect([share, s.site.hand]).toEqual([share, hand]) }
    // Out there and while they are attacked nobody holds a hammer.
    const t = rich()
    site.begin(t, 'kitchen')
    expect([{ zone: 1 }, { zone: 0, wave: 2 }, { wave: 0 }].map((o) => site.mayHelp(Object.assign(t, o)))).toEqual([false, false, true])
  })

  it('says what to do in words that fit, and never a word about time', () => {
    const s = rich()
    site.begin(s, 'kitchen')
    expect([site.label(s), site.waits(s)]).toEqual(['Построить: кухня', 'Достройте: кухня'])
    site.lend(s, 0.25)
    expect([site.label(s), site.waits(s)]).toEqual(['Достроить: кухня', 'Достройте: кухня'])
    site.lend(s, 1)
    expect([site.label(s), site.waits(s), site.waits({ ...s, zone: 1 })]).toEqual(['Почти готово', 'Построено: кухня', 'Построено: кухня, ждёт вас дома'])
    for (const id of IDS) for (let to = 1; to <= topOf(id); to++) for (const hand of [0, 0.5, 1]) for (const zone of [0, 1]) {
      const q = { zone, site: { id, to, hand }, estate: { [id]: to - 1 } }
      for (const text of [site.label(q), site.waits(q), site.told({ id, to }), hindered({ ...q, zone: 0 })]) expect([text.length <= 48, /[\u2013\u2014]|\d+ (с|мин)\b|ждать|ещё/.test(text)], text).toEqual([true, false])
    }
    // Nowhere in the rules, in the window of the house and in the plate over the site is there a clock left.
    for (const f of ['site', 'basewin', 'toil', 'scaffold']) expect(readFileSync(resolve(process.cwd(), 'sever/' + f + '.js')).toString(), f).not.toMatch(/site\.(t|all|at)\b|works\.(left|span|promise|pace)|Date\.now/)
  })

  it('takes over a site of an older game: what had gone by then is done, and what stood ready stands', () => {
    const s = rich(), open = (v: any) => (settleIn({ ...JSON.parse(JSON.stringify(s)), site: v }) as any).site
    const at = (ago: number) => Date.now() - ago * 1000
    // Two of its six minutes had been counted, and the page is opened again at once.
    expect(open({ id: 'kitchen', to: 1, t: 120, all: 360, hand: 0, at: at(0) }).hand).toBeCloseTo(1 / 3, 2)
    // A minute and a half more on the clock, and what he had done himself counts if it is more.
    expect(open({ id: 'kitchen', to: 1, t: 120, all: 360, hand: 0.1, at: at(90) }).hand).toBeCloseTo(210 / 360, 2)
    expect(open({ id: 'kitchen', to: 1, t: 120, all: 360, hand: 0.8, at: at(0) }).hand).toBe(0.8)
    // Begun yesterday: it stands.
    expect([open({ id: 'kitchen', to: 1, t: 5, all: 360, hand: 0, at: at(86400) }), open({ id: 'house', to: 1, t: 120, all: 120, hand: 0, at: 1 })]).toEqual([{ id: 'kitchen', to: 1, hand: 1 }, { id: 'house', to: 1, hand: 1 }])
    // A clock that was turned back takes nothing away. Of a new one nothing is counted.
    expect(open({ id: 'kitchen', to: 1, t: 90, all: 360, hand: 0, at: at(-9e6) }).hand).toBeCloseTo(0.25, 5)
    expect(open({ id: 'kitchen', to: 1, hand: 0.4 })).toEqual({ id: 'kitchen', to: 1, hand: 0.4 })
    // Once it has been taken over it stays as it is.
    const once = open({ id: 'kitchen', to: 1, t: 120, all: 360, hand: 0, at: at(0) })
    expect(open(once)).toEqual(once)
    for (const bad of [null, 5, {}, { id: 'moon', to: 1 }, { id: 'house', to: 3, hand: 1 }, { id: 'house', to: 0 }]) expect(open(bad), JSON.stringify(bad)).toBeUndefined()
    for (const [v, hand] of [[{ hand: 9 }, 1], [{ hand: -3 }, 0], [{ hand: 'x' }, 0], [{ t: 'x', all: 7, hand: 0.5 }, 0.5], [{ t: 1, all: 'x', hand: null }, 0], [{ t: 5, all: 0 }, 0]] as [object, number][]) expect(open({ id: 'house', to: 1, ...v }), JSON.stringify(v)).toEqual({ id: 'house', to: 1, hand })
  })
})
