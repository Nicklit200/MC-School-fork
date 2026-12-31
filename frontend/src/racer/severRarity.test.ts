import { describe, expect, it } from 'vitest'
// @ts-ignore: plain JS game module
import { BUILDS, ITEMS, RECIPES } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { GRADE, RARITY, gradeOf, gradeTag, longOf, rareOf } from '../../sever/rarity.js'

describe('Sever rarity', () => {
  it('gives every single thing one of five steps, and nothing else', () => {
    expect(Object.keys(ITEMS).filter((k) => !(RARITY[k] >= 1 && RARITY[k] <= 5))).toEqual([])
    expect(Object.keys(RARITY).filter((k) => !ITEMS[k])).toEqual([])
    for (const n of [1, 2, 3, 4, 5]) expect(Object.values(RARITY).filter((v) => v === n).length, GRADE[n]).toBeGreaterThan(8)
    for (const k of Object.keys(BUILDS)) if (!ITEMS[k]) expect([gradeOf(k), gradeTag(k)], k).toEqual(['', ''])
  })
  it('calls the better thing of one kind never the more ordinary one', () => {
    for (const row of [['zipgun', 'pistol', 'rifle', 'minigun'], ['bat', 'nailbat', 'wrench', 'sledge'], ['axe', 'chainsaw'], ['pick', 'titanpick'], ['cap', 'helmet', 'visor'], ['jacket', 'vest', 'armor', 'titanarmor'], ['jeans', 'pads'], ['boots', 'berets'], ['pack', 'bigpack', 'armypack'], ['bandage', 'med', 'kit'], ['iron', 'ingot', 'steel', 'titanbar'], ['log', 'oaklog']])
      row.reduce((a: string, b: string) => { expect(rareOf(b), a + ' < ' + b).toBeGreaterThan(a === 'jacket' ? 1 : rareOf(a) - 1); return b })
    // And what is made is never more ordinary than all of what it is made from.
    for (const [k, r] of Object.entries<any>(RECIPES)) expect(rareOf(k), k).toBeGreaterThanOrEqual(Math.min(...Object.keys(r.cost).map((v) => rareOf(v) as number)))
  })
  it('takes longer over the rare ones when he makes them by hand', () => {
    expect([longOf('rope'), longOf('axe'), longOf('pack'), longOf('helmet'), longOf('armor'), longOf('minigun')]).toEqual([4.5, 6.5, 10, 16, 24, 32])
  })
})
