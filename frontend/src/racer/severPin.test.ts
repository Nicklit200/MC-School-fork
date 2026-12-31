import { describe, expect, it } from 'vitest'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { BUILDS, ITEMS, RECIPES } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { IDS, PARTS, START, partOf } from '../../sever/estate.js'
// @ts-ignore: plain JS game module
import { KIT } from '../../sever/grom.js'
// @ts-ignore: plain JS game module
import * as pins from '../../sever/pins.js'

const game = (more: object = {}) => Object.assign(inv.fresh(), { estate: { ...START } }, more) as any
const tools = { glyph: (k: string) => '<svg data-g="' + k + '"></svg>', art: (k: string) => '<i class="art" data-k="' + k + '"></i>' }
const words = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()

describe('Sever pinned things', () => {
  it('can be everything he makes: every recipe, everything he builds, every part of the house, the car and what hangs on it', () => {
    const s = game(), all = [...Object.keys(RECIPES), ...Object.keys(BUILDS).filter((k) => !partOf(k)), ...IDS, 'grom', ...Object.keys(KIT)]
    for (const k of all) {
      const id = pins.idOf(k)
      expect(id, k).toMatch(/^(craft|build|part|car|kit):/)
      if (!pins.mayPin(s, id)) continue
      expect(pins.toggle(s, id), id).toBe(true)
      const p = pins.pinned(s), short = pins.html(s, tools), long = pins.html(s, { ...tools, open: true })
      expect([p.id, p.need.length > 0, pins.isPinned(s, id)], id).toEqual([id, true, true])
      for (const t of [short, long, pins.button(s, id, tools), pins.said(p.name)]) expect(t, id).not.toMatch(/undefined|NaN|\bnull\b|\[object|[—–]/)
      // Short: a picture and a number for everything that is missing. Long: its name as well.
      expect([(short.match(/<li>/g) || []).length, (short.match(/data-k=/g) || []).length], id).toEqual([p.lack.length, p.lack.length])
      for (const [i] of p.lack) expect(long, id).toContain(ITEMS[i].name)
      expect(pins.said(p.name).length, id).toBeLessThanOrEqual(48)
      // A second tap takes it off again.
      expect([pins.toggle(s, id), s.pin], id).toEqual([false, null])
    }
    // The parts of the house he has none of yet can all be pinned, and nearly every recipe.
    expect(IDS.filter((k: string) => !pins.mayPin(s, 'part:' + k))).toEqual([])
    expect(Object.keys(RECIPES).filter((k) => !pins.mayPin(s, 'craft:' + k))).toEqual([])
  })

  it('counts what he has wherever it lies, also when he is far from home', () => {
    const s = game({ zone: 1 }), cost = PARTS.garage.levels[0].cost
    s.chest.fill(null)
    pins.toggle(s, 'part:garage')
    const of = (k: string) => pins.pinned(s).need.find(([i]: any) => i === k).slice(1)
    expect(of('plank')).toEqual([0, cost.plank])
    s.chest[0] = { k: 'plank', n: 5 }
    s.bag[0] = { k: 'plank', n: 3 }
    expect(of('plank')).toEqual([8, cost.plank])
    // Of what is still missing he is told, of what he had enough of he is not.
    expect([pins.wants(s, 'plank'), pins.tally(s, 'plank', 3)]).toEqual([true, ', 8/' + cost.plank])
    s.chest[1] = { k: 'nails', n: cost.nails + 5 }
    expect([pins.wants(s, 'nails'), pins.tally(s, 'nails', 1), pins.tally(s, 'nails', 9)]).toEqual([false, '', ', ' + cost.nails + '/' + cost.nails])
    expect([pins.wants(s, 'berry'), pins.tally(s, 'berry', 1)]).toEqual([false, ''])
    // All there: it says where to go.
    for (const [k, n] of Object.entries(cost)) inv.put(s.chest, s.chest.length, k, n as number)
    expect([pins.pinned(s).lack, words(pins.html(s, tools))]).toEqual([[], 'Навес Всё есть: нажмите «База»'])
  })

  it('goes by itself when it has been made, and not before', () => {
    const s = game()
    pins.toggle(s, 'craft:axe')
    expect(pins.done(s)).toBe('')
    inv.note(s, 'craft:axe')
    expect([pins.done(s), s.pin]).toEqual(['Топор', null])
    // Planks he finds are not yet planks he has sawn.
    pins.toggle(s, 'craft:plank')
    inv.give(s, 'plank', 3)
    expect(pins.done(s)).toBe('')
    inv.note(s, 'craft:plank', 1)
    expect(pins.done(s)).toBe(ITEMS.plank.name)
    // A part of the house: as soon as it is being built. Then the name is that of what he wanted.
    pins.toggle(s, 'part:garage')
    s.site = { id: 'garage', to: 1, t: 0, all: 420, hand: 0, at: 1 }
    expect(pins.done(s)).toBe('Навес')
    delete s.site
    pins.toggle(s, 'build:bike')
    s.built.push({ t: 'bike', x: 0, z: 0, rot: 0, store: [] })
    expect(pins.done(s)).toBe(BUILDS.bike.name)
    // What stands already cannot be pinned.
    expect([pins.toggle(s, 'build:bike'), s.pin]).toEqual([null, null])
  })

  it('says what else stands in the way', () => {
    const s = game()
    pins.toggle(s, 'part:mine')
    expect(pins.pinned(s).no).toMatch(/^Нужен /)
    s.pin = null
    pins.toggle(s, 'craft:rifle')
    expect(pins.pinned(s).no).toBe('Нужен чертёж')
  })

  it('stays when the game is opened again, and a damaged one is no reason to lose a game', () => {
    const s = game()
    pins.toggle(s, 'craft:machete')
    const again = inv.restore(JSON.stringify(s), null)
    expect(again.pin).toEqual(s.pin)
    for (const pin of [7, 'x', {}, { id: 5 }, { id: 'craft:moon' }, { id: 'moon:axe' }, { id: 'part:' }, { id: 'toString:axe' }, { id: 'craft:toString' }, { id: 'part:constructor' }, null]) expect(inv.restore(JSON.stringify({ ...s, pin }), null).pin, JSON.stringify(pin)).toBeNull()
    expect(inv.restore(JSON.stringify({ ...s, pin: { id: 'craft:axe', so: 'x' } }), null).pin).toEqual({ id: 'craft:axe', so: 0 })
    // A game from before knows nothing of it.
    const old = { ...s }
    delete old.pin
    expect(inv.restore(JSON.stringify(old), null).pin).toBeNull()
  })
})
