import { describe, expect, it } from 'vitest'
// @ts-ignore: plain JS game module
import * as pack from '../../sever/pack.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { ITEMS } from '../../sever/data.js'

// Before he leaves home: on the left everything that lies there, sorted, on the right what he has with him, and the box of what he rides.
// The rules without a picture. In the window: severWindows.test.ts.
type O = { k: string; n: number; w?: number } | null
const SLOTS = { weapon: null, gun: null, knife: null, back: null, quick: null, head: null, body: null, legs: null, feet: null }
const m = (k: string, n = 1, w?: number): O => ({ ...(inv.make as any)(k, n), ...(w ? { w } : {}) })
const fill = (list: O[], n: number) => [...list, ...Array(n - list.length).fill(null)] as O[]
const game = (chest: O[] = [], bag: O[] = [], gear: object = {}, more: object = {}) => {
  const s: any = inv.fresh()
  s.gear = { ...SLOTS, back: m('pack'), ...gear }
  s.bag = fill(bag, s.bag.length)
  s.chest = fill(chest, 40)
  s.truck = Array(15).fill(null)
  Object.assign(s.count, { 'open:chest': 1 })
  for (let i = 0; i < 4; i++) s.built.push({ t: 'box', x: i, z: 0, rot: 0 })
  return Object.assign(s, more)
}
const bike = (...box: O[]) => ({ t: 'bike', x: 0, z: 0, rot: 0, store: fill(box, 15) }), moto = (...box: O[]) => ({ t: 'moto', x: 3, z: 0, rot: 0, store: fill(box, 45) })
// Everything he owns, wherever it is: nothing may ever get lost or come twice.
const all = (s: any) => { const t: Record<string, number> = {}; for (const o of [...s.bag, ...s.chest, ...s.truck, ...Object.values(s.gear), ...s.built.flatMap((b: any) => b.store || [])] as O[]) if (o) t[o.k] = (t[o.k] || 0) + o.n; return t }
const at = (list: O[], k: string) => list.findIndex((o) => o?.k === k), sum = (list: O[], k: string) => list.reduce((a, o) => a + (o?.k === k ? o.n : 0), 0)
const keys = (s: any, c: string, on = '') => pack.goods(s, c, on).map((o: any) => o.k)

describe('Sever all he owns at home, in one list', () => {
  it('has a section for everything, tools apart from weapons, materials last', () => {
    expect(Object.keys(pack.CLASSES)).toEqual(['arms', 'cure', 'tools', 'wear', 'food', 'raw'])
    for (const k of Object.keys(ITEMS)) expect(Object.keys(pack.CLASSES), k).toContain(pack.classOf(k))
    expect(['knife', 'zipgun', 'bat', 'machete', 'spear'].map(pack.classOf)).toEqual(Array(5).fill('arms'))
    expect(['axe', 'pick', 'crowbar', 'disc', 'chainsaw'].map(pack.classOf)).toEqual(Array(5).fill('tools'))
    expect(['bandage', 'med', 'vest', 'bigpack', 'roast', 'water', 'log', 'wheel'].map(pack.classOf)).toEqual(['cure', 'cure', 'wear', 'wear', 'food', 'food', 'raw', 'raw'])
  })

  it('shows every single gun, one entry for a pile, and the best first', () => {
    const s = game([m('zipgun', 1, 14), m('zipgun', 1, 14), m('zipgun', 1, 3), m('bandage', 9), m('bandage', 4), m('bat'), m('pistol', 1, 40), m('knife'), m('log', 20), m('log', 5)])
    expect(pack.goods(s, 'arms').map((o: any) => o.k + o.w)).toEqual(['knifeundefined', 'pistol40', 'zipgun14', 'zipgun14', 'zipgun3', 'bat' + ITEMS.bat.wear])
    expect([pack.goods(s, 'cure').map((o: any) => o.n), pack.goods(s, 'raw').map((o: any) => o.n)]).toEqual([[13], [25]])
    // Each has a name of its own, so that its place stays empty when it has gone.
    expect(new Set(pack.goods(s, 'arms').map((o: any) => o.id)).size).toBe(6)
  })

  it('leaves out nothing that is his: the clothes, the box of what he leaves at home, and the boot he has looked into', () => {
    const s = game([m('bat')], [], {}, {}) as any
    s.chest[7] = m('vest')
    s.truck[2] = m('water', 2)
    s.built.push(bike(m('zipgun', 1, 9)), moto(m('rope', 4), m('zipgun', 1, 9)))
    expect([keys(s, 'wear'), keys(s, 'arms', 'bike'), keys(s, 'raw', 'bike'), keys(s, 'food')]).toEqual([['vest'], ['zipgun', 'bat'], ['rope'], []])
    // On the motorcycle it is the box of the bicycle that stays at home.
    expect([pack.goods(s, 'arms', 'moto').map((o: any) => o.where), keys(s, 'raw', 'moto')]).toEqual([['bike', 'chest'], []])
    s.count['open:truck'] = 1
    expect(pack.goods(s, 'food', 'bike').map((o: any) => [o.k, o.n, o.where])).toEqual([['water', 2, 'grom']])
    // Wherever something lies, it is on one of both sides.
    const left = Object.keys(pack.CLASSES).flatMap((c) => pack.goods(s, c, 'bike')), right = [...s.bag, ...Object.values(s.gear), ...s.built.find((b: any) => b.t === 'bike').store] as O[], seen: Record<string, number> = {}
    for (const o of [...left, ...right]) if (o) seen[o.k] = (seen[o.k] || 0) + o.n
    expect(seen).toEqual(all(s))
  })

  it('points to the tool for his task only as long as he has none that does the same work', () => {
    const s = game([m('axe'), m('pick')])
    expect([pack.needs(s, ['pick']), pack.needs(s, ['disc'])]).toEqual([['pick'], []])
    s.bag[0] = m('pick')
    expect([pack.needs(s, ['pick', 'axe']), pack.needs({ ...s, zone: 2 }, ['axe'])]).toEqual([['axe'], []])
  })
})

describe('Sever taking along and putting back', () => {
  it('puts a thing where it belongs when that place is empty or worse, otherwise into the backpack', () => {
    const s = game([m('bat'), m('machete'), m('zipgun', 1, 14), m('pistol', 1, 40), m('log', 20)]), before = all(s)
    expect(pack.grab(s, 'chest', at(s.chest, 'bat'))).toMatchObject({ k: 'bat', n: 1, to: [['gear', 'weapon']] })
    // The gun goes into the hand that is free. Then the better one takes its place, and what is no good on the way goes home.
    expect(pack.grab(s, 'chest', at(s.chest, 'zipgun'))).toMatchObject({ to: [['gear', 'gun']] })
    expect(pack.grab(s, 'chest', at(s.chest, 'machete'))).toMatchObject({ k: 'machete', to: [['gear', 'weapon']], old: { k: 'bat', home: true } })
    expect(pack.grab(s, 'chest', at(s.chest, 'bat'))).toMatchObject({ k: 'bat', to: [['bag', 0]] })
    // A second gun is of use in the backpack.
    expect(pack.grab(s, 'chest', at(s.chest, 'pistol'))).toMatchObject({ k: 'pistol', to: [['gear', 'gun']], old: { k: 'zipgun', home: false } })
    expect([sum(s.bag, 'zipgun'), pack.grab(s, 'chest', at(s.chest, 'log'))]).toEqual([1, expect.objectContaining({ k: 'log', n: 5, to: [['bag', 2]] })])
    expect(all(s)).toEqual(before)
  })

  it('takes a sensible part of a pile: five bandages, three meals, one of what is rare, and fills a pile up', () => {
    expect(['bandage', 'med', 'kit', 'roast', 'log', 'zipgun'].map(pack.lot)).toEqual([5, 2, 1, 3, 5, 1])
    const s = game([m('bandage', 9), m('bandage', 6)])
    for (const n of [5, 10, 15]) { pack.grab(s, 'chest', at(s.chest, 'bandage')); expect(sum(s.bag, 'bandage') + (s.gear.gun?.n || 0)).toBe(n) }
    expect([s.gear.gun.n, pack.grab(s, 'chest', 0)]).toEqual([ITEMS.bandage.max, 'gone'])
  })

  it('lets go of it over a place of his choice, and says in one word why not', () => {
    const s = game([m('bat'), m('zipgun', 1, 14), m('rope', 7)])
    expect(pack.grab(s, 'chest', at(s.chest, 'bat'), ['bag', 6])).toMatchObject({ to: [['bag', 6]] })
    expect(pack.grab(s, 'chest', at(s.chest, 'zipgun'), ['gear', 'weapon'])).toMatchObject({ to: [['gear', 'weapon']] })
    s.bag.forEach((o: O, i: number) => { if (!o) s.bag[i] = m('stone', 20) })
    expect([pack.grab(s, 'chest', at(s.chest, 'rope')), pack.grab(s, 'chest', 33)]).toEqual(['full', 'gone'])
  })

  it('goes home again from his hands and out of the backpack, and nothing is thrown away', () => {
    const s = game([], [m('rope', 3), m('vest')], { weapon: m('bat'), gun: m('bandage', 4) }), before = all(s)
    expect([pack.giveBack(s, 'gear', 'weapon'), pack.giveBack(s, 'bag', 0), pack.giveBack(s, 'bag', 1)]).toMatchObject([{ k: 'bat', to: [['home']] }, { k: 'rope', n: 3 }, { k: 'vest' }])
    expect([sum(s.chest, 'vest'), sum(s.chest, 'bat'), s.gear.weapon]).toEqual([1, 1, null])
    // Dragged onto a cell of the backpack it stays with him.
    expect([pack.giveBack(s, 'gear', 'gun', 7), s.bag[7]]).toMatchObject([{ to: [['bag', 7]] }, { k: 'bandage', n: 4 }])
    expect(all(s)).toEqual(before)
    // The backpack only when what it holds finds room in his pockets.
    s.bag.forEach((_: O, i: number) => { if (i < inv.slotCount(s)) s.bag[i] = m('stone', 20) })
    expect(pack.giveBack(s, 'gear', 'back')).toBe('back')
    s.chest = Array.from({ length: 75 }, () => m('stone', 20))
    expect(pack.giveBack(s, 'bag', 0)).toBe('shelf')
  })

  it('far from home what he takes off goes into the backpack, and out of it into his hand', () => {
    const s = game([], [m('pistol', 1, 30)], { weapon: m('axe'), gun: m('zipgun', 1, 5) }, { zone: 1 })
    expect([pack.grab(s, 'bag', 0), s.gear.gun.k, sum(s.bag, 'zipgun')]).toMatchObject([{ old: { k: 'zipgun', home: false } }, 'pistol', 1])
    expect([pack.giveBack(s, 'gear', 'gun'), s.gear.gun, sum(s.bag, 'pistol')]).toMatchObject([{ to: [['bag', expect.any(Number)]] }, null, 1])
  })
})

describe('Sever the box of what he rides', () => {
  const riding = () => { const s = game([m('log', 20), m('log', 9), m('zipgun', 1, 14), m('bat')], [m('rope', 3), m('vest')], { weapon: m('axe'), gun: m('bandage', 4) }); s.built.push(bike(m('iron', 4))); return s }, box = (s: any) => s.built.at(-1).store as O[]

  it('takes a portion from the shelves, all of it out of the backpack or from him, into the cell he means or beside its kind', () => {
    const s = riding(), before = all(s)
    expect(pack.stash(s, 'chest', at(s.chest, 'log'), 'bike')).toMatchObject({ k: 'log', n: 5, to: [['bike', 1]] })
    expect(pack.stash(s, 'chest', at(s.chest, 'log'), 'bike')).toMatchObject({ n: 5, to: [['bike', 1]] })
    expect(pack.stash(s, 'chest', at(s.chest, 'zipgun'), 'bike', 9)).toMatchObject({ n: 1, to: [['bike', 9]] })
    expect([pack.stash(s, 'bag', 0, 'bike'), pack.stash(s, 'gear', 'gun', 'bike', 14), s.gear.gun]).toMatchObject([{ k: 'rope', n: 3 }, { k: 'bandage', n: 4, to: [['bike', 14]] }, null])
    expect(box(s).map((o) => o && o.k + o.n).filter(Boolean)).toEqual(['iron4', 'log10', 'rope3', 'zipgun1', 'bandage4'])
    expect(all(s)).toEqual(before)
  })

  it('gives it back: home, into the backpack, or into his hand', () => {
    const s = riding(), before = all(s)
    box(s)[3] = m('pistol', 1, 50); box(s)[4] = m('rope', 2); Object.assign(before, { pistol: 1, rope: 5 })
    expect([pack.giveBack(s, 'bike', 0), sum(s.chest, 'iron')]).toMatchObject([{ k: 'iron', n: 4, to: [['home']] }, 4])
    // Beside its kind in the backpack, or into the cell he means.
    expect([pack.giveBack(s, 'bike', 4, -1), s.bag[0]]).toMatchObject([{ k: 'rope', to: [['bag', 0]] }, { n: 5 }])
    // What he had in that hand lies where the pistol was.
    expect(pack.grab(s, 'bike', 3, ['gear', 'gun'])).toMatchObject({ k: 'pistol', to: [['gear', 'gun']] })
    expect([box(s).filter(Boolean), box(s)[3]?.k, all(s)]).toEqual([[m('bandage', 4)], 'bandage', before])
  })

  it('is full some day, and never takes what is too heavy', () => {
    const s = riding()
    box(s).forEach((o, i) => { box(s)[i] = o || m('stone', 20) })
    expect([pack.stash(s, 'bag', 1, 'bike'), pack.stash(s, 'chest', 39, 'bike'), pack.stash(s, 'bag', 1, 'moto')]).toEqual(['full', 'gone', 'gone'])
    box(s)[5] = null
    s.chest[20] = m('minigun')
    expect([pack.stash(s, 'chest', at(s.chest, 'minigun'), 'bike'), box(s)[5]]).toEqual(['heavy', null])
  })

  it('whatever he does with both hands for a while, nothing is lost and nothing comes twice', () => {
    let x = 7
    const r = () => (x = (x * 16807) % 2147483647) / 2147483647, any = <T,>(l: T[]) => l[Math.floor(r() * l.length)]
    for (let round = 0; round < 12; round++) {
      const s = riding(); s.built.push(moto(m('zipgun', 1, 3), m('log', 7)))
      const before = all(s), sides = ['chest', 'bag', 'gear', 'bike', 'moto'], spot = (side: string) => (side === 'gear' ? any(Object.keys(SLOTS)) : Math.floor(r() * (pack.listOf(s, side) as O[]).length))
      for (let i = 0; i < 160; i++) {
        const side = any(sides), a = spot(side), to = any(sides)
        if (to === 'bike' || to === 'moto') { if (side !== to) pack.stash(s, side, a, to, r() < 0.5 ? Math.floor(r() * 15) : -1) }
        else if (to === 'chest') { if (side !== 'chest') pack.giveBack(s, side, a) }
        else if (side !== 'gear') pack.grab(s, side, a, to === 'gear' ? ['gear', r() < 0.5 ? ['weapon', 'gun', 'quick'][Math.floor(r() * 3)] : undefined] : r() < 0.5 ? [] : ['bag', Math.floor(r() * 15)])
        else pack.giveBack(s, 'gear', a, r() < 0.5 ? Math.floor(r() * 15) : undefined)
        expect(all(s), round + ':' + i).toEqual(before)
      }
      for (const o of [...s.bag.slice(inv.slotCount(s))]) expect(o).toBeNull()
    }
  })
})

describe('Sever what is too heavy for the way', () => {
  it('leaves the minigun at home: he sees it, but neither his hand nor the backpack takes it', () => {
    const s = game([m('minigun'), m('zipgun', 1, 9)])
    expect(keys(s, 'arms')).toEqual(['zipgun', 'minigun'])
    expect([pack.grab(s, 'chest', at(s.chest, 'minigun')), pack.grab(s, 'chest', at(s.chest, 'minigun'), ['gear', 'gun']), s.gear.gun, pack.fits(s, 'gun', 'minigun'), pack.fits(s, 'weapon', 'minigun')]).toEqual(['heavy', 'heavy', null, false, false])
  })
  it('puts it onto the shelves when he sets out, from his hands, out of the backpack and out of a box, and never loses it', () => {
    for (const where of ['gear', 'bag', 'bike']) {
      const s = game(); s.built.push(bike())
      if (where === 'gear') s.gear.gun = m('minigun'); else (pack.listOf(s, where) as O[])[2] = m('minigun')
      const before = all(s)
      expect([pack.lighten(s), sum(s.chest, 'minigun'), all(s)], where).toEqual([['minigun'], 1, before])
    }
    expect(pack.lighten(Object.assign(game([], [m('minigun')]), { zone: 2 }))).toEqual([])
  })
})
