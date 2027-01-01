import { describe, expect, it } from 'vitest'
// @ts-ignore: plain JS game modules
import { ITEMS, LEVELS, RECIPES, forged } from '../../sever/data.js'
// @ts-ignore
import * as inv from '../../sever/inventory.js'
// @ts-ignore
import { cutFree, cuts } from '../../sever/knives.js'
// @ts-ignore
import { KITS } from '../../sever/kits.js'
// @ts-ignore
import { WORTH } from '../../sever/market.js'
// @ts-ignore
import { longOf, rareOf } from '../../sever/rarity.js'
// @ts-ignore
import { startRun, ROADS } from '../../sever/roads.js'
// @ts-ignore
import { produce } from '../../sever/stock.js'
// @ts-ignore
import { prizeOf } from '../../sever/table.js'

// The knives he wears at his belt for the road: what they are good for, where the better one comes from, and what is left of it.
const game = (o: object = {}) => Object.assign(inv.fresh(), { count: {} }, o) as any

describe('Sever knives for the road', () => {
  it('cut him free once, that of the army twice, and then they are gone', () => {
    const s = game()
    s.gear.knife = inv.make('knife')
    expect([cuts(s.gear.knife), cutFree(s), s.gear.knife]).toEqual([1, 0, null])
    s.gear.knife = inv.make('armyknife')
    expect([cuts(s.gear.knife), cutFree(s), s.gear.knife, inv.leftOf(s.gear.knife)]).toEqual([2, 1, { k: 'armyknife', n: 1, w: 1 }, 0.5])
    expect([cuts(s.gear.knife), cutFree(s), s.gear.knife, cuts(null)]).toEqual([1, 0, null, 0])
    // As often as it cuts him free it does so in the run.
    for (const [k, n] of [['knife', 1], ['armyknife', 2]] as const) expect(startRun({}, ROADS.bor, false, 1, { knife: cuts(inv.make(k)) }).knife).toBe(n)
    expect(startRun({}, ROADS.bor, false, 1, {}).knife).toBe(0)
  })

  it('keep what is left of them in the save, and whatever makes no sense is still a knife', () => {
    const again = (knife: any) => { const s = game(); s.gear.knife = knife; return (inv.restore(JSON.stringify(s), null) as any).gear.knife }
    expect([again({ k: 'armyknife', n: 1, w: 1 }), again({ k: 'armyknife', n: 1, w: 2 }), again({ k: 'knife', n: 1 })]).toEqual([{ k: 'armyknife', n: 1, w: 1 }, { k: 'armyknife', n: 1, w: 2 }, { k: 'knife', n: 1 }])
    for (const w of [0, -3, 99, 'x', null]) { const o = again({ k: 'armyknife', n: 1, w }); expect(cuts(o), String(w)).toBeGreaterThanOrEqual(1); expect(cuts(o), String(w)).toBeLessThanOrEqual(2) }
  })

  it('of the army is forged at the second furnace, one step rarer than the ordinary one', () => {
    const r = RECIPES.armyknife
    expect([r.at, r.lvl, forged('armyknife'), inv.slotOf('armyknife'), ITEMS.armyknife.one]).toEqual(['furnace', 2, true, 'knife', true])
    expect([rareOf('armyknife') - rareOf('knife'), longOf('armyknife') > longOf('knife'), WORTH.armyknife > WORTH.knife * 3]).toEqual([1, true, true])
    // The page of the better furnace tells of it.
    expect(LEVELS.furnace[0].gives).toContain('armyknife')
    const s = game({ built: [{ t: 'furnace', x: 0, z: 0, rot: 0 }] })
    expect(inv.staffed(s, r)).toBe(false)
    s.built[0].grade = 1
    expect(inv.staffed(s, r)).toBe(true)
    // It is made by hand like its brothers: three parts, a cord that is wound around the grip, and the whetstone at the end.
    const kit = KITS.armyknife
    expect([kit.where, kit.parts.map((p: any) => p.name), kit.parts[2].then.do, kit.last.do, prizeOf('armyknife')]).toEqual(['forge', ['Клинок', 'Рукоять', 'Верёвка'], 'wind', 'rub', 'left'])
  })

  it('go to his belt when there is none yet, and two of them can be his', () => {
    const s = game({ zone: 0, chest: Array(30).fill(null), built: [{ t: 'furnace', x: 0, z: 0, rot: 0, grade: 1 }] })
    for (const k of ['steel', 'hide', 'rope']) s.chest[s.chest.indexOf(null)] = inv.make(k, 6)
    expect(produce(s, 'armyknife')).toMatchObject({ n: 1, hand: true })
    expect(s.gear.knife).toEqual({ k: 'armyknife', n: 1, w: 2 })
    expect([inv.hasOne(s, 'armyknife'), inv.hasOne(s, 'knife')]).toEqual([true, false])
  })
})
