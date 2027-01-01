import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as fire from '../../sever/campfire.js'
// @ts-ignore: plain JS game module
import * as guns from '../../sever/guns.js'
// @ts-ignore: plain JS game module
import { BUILDS, ITEMS, NODES, RECIPES, LEVELS } from '../../sever/data.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

type Stack = { k: string; n: number; w?: number }
type Goods = Record<string, number>
// A game at home with empty shelves that he knows, and with what is asked for in the backpack and on the shelves.
const game = (bag: Goods = {}, shelf: Goods = {}, more: object = {}) => {
  const s = inv.fresh()
  for (const l of [s.chest, s.truck, s.gift]) l.fill(null)
  s.count['open:chest'] = 1
  s.gear.back = inv.make('pack')
  for (const [k, n] of Object.entries(shelf)) stock.stow(s, k, n)
  for (const [k, n] of Object.entries(bag)) inv.give(s, k, n)
  return Object.assign(s, more)
}
const shelf = (t: string) => ({ t, x: 0, z: 0, rot: 0 }) as never
const lists = (s: any): (Stack | null)[] => [...s.bag, ...s.chest, ...s.closet, ...Object.values(s.gear), ...s.built.flatMap((b: any) => b.store || [])] as never
const all = (s: any): Goods => stock.tally(lists(s))
const of = (list: any[], k: string) => inv.sumOf(list, k)
const filled = (n: number) => Array.from({ length: n }, () => ({ k: 'stone', n: 20 }))
// Every list is in order: nothing empty or too high, no thing nobody knows, and the shelves hold what they can.
const sound = (s: any) => {
  for (const o of lists(s)) if (o) { expect(ITEMS[o.k], o.k).toBeTruthy(); expect(o.n, o.k).toBeGreaterThan(0); expect(o.n, o.k).toBeLessThanOrEqual(ITEMS[o.k].max || 1); expect(!!o.w, o.k).toBe(!!ITEMS[o.k].wear) }
  expect(s.bag.slice(inv.slotCount(s)).some(Boolean)).toBe(false)
  expect(s.chest.length).toBe(Math.max(stock.room(s), stock.used(s)))
}
// Numbers that look random and are the same in every run.
const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

describe('Sever storehouse', () => {
  it('has a place for every place on the shelves: the old one first, then his own in the order he built them', () => {
    const s = game()
    expect([stock.room(s), stock.used(s), s.chest.length]).toEqual([15, 0, 15])
    s.built.push(shelf('box'), shelf('bench'), shelf('wardrobe'), shelf('smallbox'))
    stock.arrange(s)
    expect([stock.room(s), s.chest.length, stock.shelves(s).map((b: any) => b?.t ?? 'old')]).toEqual([70, 70, ['old', 'box', 'wardrobe', 'smallbox']])
    expect(Object.keys(BUILDS).filter((t) => BUILDS[t].shelf && !BUILDS[t].town).map((t) => [t, BUILDS[t].cells])).toEqual([['smallbox', 10], ['box', 15], ['wardrobe', 30]])
    // Sixteen piles: the first shelf is full, on the second one lies one of them.
    for (let i = 0; i < 16; i++) stock.stow(s, 'stone', 20)
    expect(stock.shelves(s).map((b: any) => stock.fillOf(s, b))).toEqual([4, 1, 0, 0])
    // Taken away in between, the ones behind it move up.
    s.built.splice(0, 1)
    stock.arrange(s)
    expect(stock.shelves(s).map((b: any) => stock.fillOf(s, b))).toEqual([4, 1, 0])
  })

  it('shows nothing, something, half, three quarters and full, on every kind of shelf', () => {
    for (const [t, cells] of [[null, 15], ['smallbox', 10], ['box', 15], ['wardrobe', 30]] as const) {
      const s = game(), b = t && shelf(t)
      if (b) { s.built.push(b); for (let i = 0; i < 15; i++) stock.stow(s, 'stone', 20) }
      const seen: number[] = [stock.fillOf(s, b)]
      for (let i = 0; i < cells; i++) { stock.stow(s, 'iron', 20); seen.push(stock.fillOf(s, b)) }
      // Something as soon as one thing lies there, and full only when nothing more finds a place.
      expect([seen[0], seen[1], seen[cells - 1], seen[cells]], String(t)).toEqual([0, 1, 3, 4])
      for (let i = 1; i < cells; i++) expect(seen[i], t + ' with ' + i).toBe(i < cells / 2 ? 1 : i < cells * 0.75 ? 2 : 3)
      expect(stock.stow(s, 'iron', 1)).toBe(1)
    }
  })

  it('keeps the same things together, tops up a pile before it begins a new one, and is always in order', () => {
    const s = game({}, { steel: 3, log: 15, nails: 5 })
    expect(s.chest.slice(0, 4)).toEqual([{ k: 'log', n: 15 }, { k: 'steel', n: 3 }, { k: 'nails', n: 5 }, null])
    expect(stock.stow(s, 'log', 12)).toBe(0)
    expect(s.chest.slice(0, 3)).toEqual([{ k: 'log', n: 20 }, { k: 'log', n: 7 }, { k: 'steel', n: 3 }])
    // On full shelves a pile that is not full yet still takes something.
    s.chest = [...filled(14), { k: 'log', n: 18 }] as never
    expect([stock.stow(s, 'log', 5), of(s.chest, 'log'), stock.stow(s, 'iron', 1)]).toEqual([3, 20, 1])
    sound(s)
  })

  it('loses nothing of an old game that holds more than the shelves can, but takes nothing new', () => {
    const s = game()
    s.chest = [...filled(20), { k: 'log', n: 7 }] as never
    stock.arrange(s)
    expect([stock.used(s), stock.room(s), s.chest.length, stock.fillOf(s)]).toEqual([21, 15, 21, 4])
    expect([stock.stow(s, 'iron', 3), stock.stow(s, 'log', 3), of(s.chest, 'log')]).toEqual([3, 0, 10])
    // Something is used, and still there are more things than places.
    inv.take(s, 'stone', 40)
    expect([stock.stow(s, 'iron', 3), stock.used(s)]).toEqual([3, 19])
    inv.take(s, 'stone', 100)
    expect([stock.stow(s, 'iron', 3), stock.used(s)]).toEqual([0, 15])
  })

  it('puts clothes and armour into the wardrobe, and on the shelves when that is full', () => {
    const s = game()
    expect([stock.stow(s, 'vest', 1), s.closet[0]?.k, stock.used(s)]).toEqual([0, 'vest', 0])
    s.closet.fill(inv.make('cap'))
    expect([stock.stow(s, 'helmet', 1), of(s.chest, 'helmet')]).toEqual([0, 1])
    // From there it is still the best he has.
    expect([inv.dress(s), s.gear.head?.k]).toEqual([1, 'helmet'])
    s.chest = filled(15) as never
    expect(stock.stow(s, 'vest', 1)).toBe(1)
  })
})

describe('Sever coming home', () => {
  it('lays everything new on the shelves among its kind, only his first axe, pick and crowbar stay with him', () => {
    const s = game()
    expect([stock.bring(s, 'log', 3), stock.bring(s, 'bandage', 2), stock.bring(s, 'roast', 1), stock.bring(s, 'spear', 1), stock.bring(s, 'zipgun', 1)]).toEqual([0, 0, 0, 0, 0])
    expect([of(s.chest, 'log'), stock.used(s), of(s.chest, 'bandage'), of(s.chest, 'roast'), of(s.chest, 'spear'), of(s.chest, 'zipgun'), s.bag.some(Boolean)]).toEqual([3, 5, 2, 1, 1, 1, false])
    for (const k of ['axe', 'pick', 'crowbar']) expect([stock.bring(s, k, 1), of(s.bag, k), stock.bring(s, k, 1), of(s.bag, k), of(s.chest, k)], k).toEqual([0, 1, 0, 1, 1])
    // One in his hand is one he has with him.
    const armed = game({}, {}, { gear: { ...game().gear, weapon: inv.make('axe') } })
    expect([stock.bring(armed, 'axe', 1), of(armed.bag, 'axe'), of(armed.chest, 'axe')]).toEqual([0, 0, 1])
    // What he picks to eat in his own yard he keeps on him, a stick goes to the shelves.
    expect([stock.pluck(s, 'berry', 3), of(s.bag, 'berry'), stock.pluck(s, 'log', 2), of(s.chest, 'log')]).toEqual([0, 3, 0, 5])
    for (const list of [s.bag, s.chest]) list.fill(null)
    // What finds no room goes to the other one.
    s.chest = filled(15) as never
    expect([stock.bring(s, 'log', 3), of(s.bag, 'log')]).toEqual([0, 3])
    const t = game()
    for (let i = 0; i < inv.slotCount(t); i++) t.bag[i] = { k: 'iron', n: 20 } as never
    expect([stock.bring(t, 'bandage', 2), of(t.chest, 'bandage')]).toEqual([0, 2])
    // Both are full.
    t.chest = filled(15) as never
    expect([stock.bring(t, 'bandage', 2), stock.bring(t, 'log', 2)]).toEqual([2, 2])
  })

  it('knows no shelves before he has looked at the first one, and none on the way', () => {
    const s = game()
    delete s.count['open:chest']
    expect([stock.knows(s), stock.bring(s, 'log', 3), of(s.bag, 'log'), stock.used(s)]).toEqual([false, 0, 3, 0])
    const t = game({}, {}, { zone: 1 })
    expect([stock.knows(t), stock.bring(t, 'log', 3), of(t.bag, 'log'), stock.used(t)]).toEqual([false, 0, 3, 0])
  })

  it('unloads by itself what he brought, and he keeps what he had taken along', () => {
    const s = game({ bandage: 3, water: 1, axe: 1, log: 2 })
    s.gear.weapon = inv.make('bat')
    s.gear.quick = { k: 'med', n: 2 } as never
    stock.pack(s)
    expect(s.took).toEqual({ bat: 1, med: 2, bandage: 3, water: 1, axe: 1 })
    // One bandage is used up, two are found, and much more.
    s.zone = 1
    inv.take(s, 'bandage', 1)
    for (const [k, n] of [['bandage', 2], ['can', 2], ['iron', 9], ['meat', 2], ['hide', 1], ['spear', 1], ['vest', 1], ['disc', 2], ['med', 1]] as const) inv.give(s, k, n)
    s.gear.quick!.n = 1
    const before = all(s)
    s.zone = 0
    const { moved, lack } = stock.unload(s)
    expect(lack).toEqual([])
    expect(Object.fromEntries(moved)).toEqual({ log: 2, bandage: 1, can: 2, iron: 9, meat: 2, hide: 1, spear: 1, vest: 1 })
    // As many bandages as before, the medicine he used is there again, and the discs belong to the saw.
    expect(stock.tally(s.bag)).toEqual({ bandage: 3, water: 1, axe: 1, disc: 2, med: 1 })
    expect([of(s.closet, 'vest'), of(s.chest, 'iron'), s.took]).toEqual([1, 9, undefined])
    expect(all(s)).toEqual(before)
    sound(s)
  })

  it('counts what was in his hands when he left, so nothing is put away only because he changed it', () => {
    const s = game()
    s.gear.weapon = inv.make('machete')
    s.gear.gun = inv.make('pistol')
    stock.pack(s)
    s.zone = 5
    inv.give(s, 'crowbar')
    inv.give(s, 'shotgun')
    inv.equip(s, s.bag, 0)
    inv.equip(s, s.bag, 1)
    s.zone = 0
    expect(stock.unload(s).moved).toEqual([])
    expect([s.gear.weapon!.k, s.gear.gun!.k, stock.tally(s.bag)]).toEqual(['crowbar', 'shotgun', { machete: 1, pistol: 1 }])
  })

  it('leaves the better one of two tools with him', () => {
    const s = game()
    s.bag[0] = { ...inv.make('axe'), w: 5 }
    s.bag[1] = { ...inv.make('pistol'), w: 9 }
    stock.pack(s)
    s.zone = 1
    s.bag[4] = { ...inv.make('axe'), w: 40 }
    s.bag[5] = { ...inv.make('pistol'), w: 33 }
    s.bag[6] = { ...inv.make('pistol'), w: 2 }
    s.zone = 0
    expect(Object.fromEntries(stock.unload(s).moved)).toEqual({ axe: 1, pistol: 2 })
    expect([s.bag.filter(Boolean).map((o: any) => o.w).sort(), s.chest.filter(Boolean).map((o: any) => o.w).sort()]).toEqual([[33, 40], [2, 5, 9]])
  })

  it('leaves him the first tool of a kind and one gun: without them he would stand before the next vein or the next zombie', () => {
    const s = game()
    stock.pack(s)
    s.zone = 5
    for (const k of ['pick', 'axe', 'crowbar', 'nailbat', 'zipgun', 'shotgun', 'cutter', 'disc']) inv.give(s, k)
    s.zone = 0
    expect(Object.keys(Object.fromEntries(stock.unload(s).moved)).sort()).toEqual(['nailbat', 'zipgun'])
    expect(Object.keys(stock.tally(s.bag)).sort()).toEqual(['axe', 'crowbar', 'cutter', 'disc', 'pick', 'shotgun'])
    // With a gun in his hand the found one goes onto the shelf.
    const t = game()
    t.gear.gun = inv.make('pistol')
    stock.pack(t)
    inv.give(t, 'shotgun')
    expect(stock.unload(t).moved).toEqual([['shotgun', 1]])
  })

  it('takes what he made on the way for his own', () => {
    const s = game({ log: 4, stone: 2, rope: 1, cloth: 2, berry: 2 })
    stock.pack(s)
    s.zone = 1
    expect([stock.produce(s, 'spear'), stock.produce(s, 'bandage', 2)]).toEqual([{ n: 1, hand: false }, { n: 2, hand: false }])
    s.zone = 0
    expect([stock.unload(s).moved, stock.tally(s.bag)]).toEqual([[], { spear: 1, bandage: 2 }])
  })

  it('leaves everything but raw things alone in a game that was on the way when this came', () => {
    const s = game({ bandage: 2, can: 1, iron: 5, spear: 1 })
    expect([stock.unload(s).moved, stock.tally(s.bag)]).toEqual([[['iron', 5]], { bandage: 2, can: 1, spear: 1 }])
  })

  it('puts everything away with the button, but never his weapons and tools', () => {
    const s = game({ bandage: 2, can: 1, iron: 5, spear: 1, pistol: 1, cutter: 1, disc: 2, cap: 1 })
    stock.pack(s)
    expect(Object.fromEntries(stock.unload(s, true).moved)).toEqual({ bandage: 2, can: 1, iron: 5, cap: 1 })
    expect([stock.tally(s.bag), !!s.took]).toEqual([{ spear: 1, pistol: 1, cutter: 1, disc: 2 }, true])
  })

  it('keeps in the backpack what finds no place, and says how many places are missing', () => {
    const s = game()
    s.chest = [...filled(14), null] as never
    for (const [k, n] of [['iron', 20], ['coal', 5], ['hide', 2]] as const) inv.give(s, k, n)
    const before = all(s), { moved, lack } = stock.unload(s)
    expect([moved, lack, stock.tally(s.bag)]).toEqual([[['iron', 20]], ['bag'], { coal: 5, hide: 2 }])
    expect(all(s)).toEqual(before)
    // One more shelf, and it goes on.
    s.built.push(shelf('smallbox'))
    expect([stock.unload(s).lack, s.bag.some(Boolean)]).toEqual([[], false])
  })

  it('empties the bicycle at home, as far as there is room', () => {
    const s = game(), bike = { t: 'bike', x: 0, z: 0, rot: 0, store: Array(15).fill(null) } as any
    s.built.push(bike as never)
    bike.store[3] = { k: 'oaklog', n: 20 }
    bike.store[7] = { k: 'bandage', n: 4 }
    expect([stock.unload(s).moved, bike.store.some(Boolean), of(s.chest, 'oaklog')]).toEqual([[['oaklog', 20], ['bandage', 4]], false, 20])
    s.chest = filled(15) as never
    bike.store[0] = { k: 'iron', n: 6 }
    expect([stock.unload(s).lack, bike.store[0]]).toEqual([['trunk'], { k: 'iron', n: 6 }])
  })

  it('brings home what lay in the box of his bicycle after he has died, and nothing out of the backpack', () => {
    const s = game({ bandage: 4, axe: 1 }), bike = { t: 'bike', x: 0, z: 0, rot: 0, store: [{ k: 'oaklog', n: 6 }, ...Array(14).fill(null)] }
    s.built.push(bike as never)
    stock.pack(s)
    s.zone = 2
    inv.give(s, 'iron', 9)
    inv.give(s, 'ingot', 3)
    expect(Object.fromEntries(inv.afterDeath(s))).toEqual({ bandage: 4, axe: 1, iron: 9, ingot: 3 })
    s.zone = 0
    // What he had put into its box is not in his backpack, so it is not lost.
    expect(Object.fromEntries(stock.unload(s).moved)).toEqual({ oaklog: 6 })
    expect([stock.tally(s.bag), bike.store.some(Boolean), of(s.chest, 'oaklog')]).toEqual([{}, false, 6])
  })

  it('leaves in the box of what he rides what he has put there himself at home, and a second time empties it', () => {
    const s = game({}, { rope: 6, bandage: 5 }), box = Array(15).fill(null) as any[]
    s.built.push({ t: 'bike', x: 0, z: 0, rot: 0, store: box } as never)
    const put = (k: string, n: number) => stock.packed(s, () => { inv.take({ ...s, zone: 9, bag: s.chest }, k, n); inv.put(box, 15, k, n) }), home = () => { s.zone = 0; return Object.fromEntries(stock.unload(s).moved) }
    put('rope', 4); put('bandage', 2)
    expect([s.stays, stock.spoils(s)]).toEqual([{ bike: { rope: 4, bandage: 2 } }, []])
    // Out there something of the same kind comes on top of it, and something new. He uses one of his own.
    stock.pack(s); s.zone = 1
    inv.put(box, 15, 'rope', 3); inv.put(box, 15, 'iron', 7); box.find((o) => o?.k === 'bandage').n = 1
    expect([home(), stock.tally(box), of(s.chest, 'rope')]).toEqual([{ rope: 3, iron: 7 }, { rope: 4, bandage: 1 }, 5])
    // There and back once more: it is still there. What he takes out at home is his own again.
    stock.pack(s); s.zone = 2
    expect([home(), stock.tally(box)]).toEqual([{}, { rope: 4, bandage: 1 }])
    stock.packed(s, () => { const o = box.find((v) => v?.k === 'rope'); o.n = 1; stock.stow(s, 'rope', 3) })
    expect([s.stays, of(s.chest, 'rope')]).toEqual([{ bike: { rope: 1, bandage: 1 } }, 8])
    expect([Object.fromEntries(stock.unload(s, true).moved), stock.tally(box), s.stays]).toEqual([{ rope: 1, bandage: 1 }, {}, undefined])
  })
  it('knows nothing of it in an older game: then all of the box is what he has brought, and nothing is lost or doubled', () => {
    const s = game(), box = [{ k: 'iron', n: 9 }, { k: 'med', n: 1 }, ...Array(13).fill(null)]
    s.built.push({ t: 'bike', x: 0, z: 0, rot: 0, store: box } as never)
    for (const stays of [undefined, null, 'x', { bike: 'x' }, { bike: { iron: NaN } }] as any[]) { const t = JSON.parse(JSON.stringify(s)); t.stays = stays; const before = all(t); expect(Object.fromEntries(stock.unload(t).moved), JSON.stringify(stays)).toEqual({ iron: 9, med: 1 }); expect(all(t)).toEqual(before) }
  })

  it('counts anew when a run was broken off and he leaves once more', () => {
    const s = game({ bandage: 1 })
    stock.pack(s)
    stock.produce(Object.assign(s, { chest: [{ k: 'cloth', n: 3 }, { k: 'berry', n: 3 }, ...Array(13).fill(null)] }), 'bandage', 3)
    expect([of(s.bag, 'bandage'), of(s.chest, 'bandage')]).toEqual([1, 3])
    inv.give(s, 'bandage', 3)
    stock.pack(s)
    s.zone = 1
    s.zone = 0
    expect([stock.unload(s).moved, of(s.bag, 'bandage')]).toEqual([[], 4])
  })

  it('never loses a prize: without any room it lies on top of the full shelves', () => {
    const s = game()
    s.chest = filled(15) as never
    for (let i = 0; i < inv.slotCount(s); i++) s.bag[i] = { k: 'iron', n: 20 } as never
    for (const [k, n] of [['receiver', 1], ['powder', 25], ['bandage', 3]] as const) stock.grant(s, k, n)
    expect([of(s.chest, 'receiver'), of(s.chest, 'powder'), of(s.chest, 'bandage')]).toEqual([1, 25, 3])
    sound(s)
    // On the way it goes into the backpack. What does not fit there never flies home: it stays where the gun broke.
    const t = game({}, {}, { zone: 5, skills: { smith: 10 } }), ground: string[] = []
    expect([guns.salvage(t, 'pistol'), of(t.bag, 'receiver'), of(t.chest, 'receiver')]).toEqual(['receiver', 1, 0])
    for (let i = 0; i < inv.slotCount(t); i++) t.bag[i] = { k: 'iron', n: 20 } as never
    expect([guns.salvage(t, 'pistol', true, (k: string) => ground.push(k)), of(t.chest, 'receiver'), ground]).toEqual([null, 0, ['receiver']])
    // On the road from home he is out already.
    const u = game({}, {}, { skills: { smith: 10 }, count: { 'open:chest': 1 } })
    expect([guns.salvage(u, 'pistol', true), of(u.bag, 'receiver'), of(u.chest, 'receiver')]).toEqual(['receiver', 1, 0])
  })
})

describe('Sever leaving home', () => {
  it('reminds him of a tool that lies on the shelves and is not with him', () => {
    const s = game({}, { bandage: 4, pick: 1, iron: 9, disc: 2 })
    expect([stock.forgot(s, ['pick']), stock.forgot(s, ['cutter', 'disc']), stock.forgot(s)]).toEqual([['pick'], ['disc'], []])
    // In his hand or in the backpack is with him.
    s.gear.weapon = inv.make('pick')
    inv.give(s, 'disc', 1)
    expect([stock.forgot(s, ['pick']), stock.forgot(s, ['cutter', 'disc'])]).toEqual([[], []])
    // What he does not have at all he cannot forget.
    expect(stock.forgot(game(), ['pick', 'disc'])).toEqual([])
  })

  it('takes it along with one tap, the best one of several', () => {
    const s = game({}, { disc: 9 })
    stock.stow(s, 'pick', 1, 7)
    stock.stow(s, 'pick', 1, 31)
    const before = all(s)
    expect(stock.carry(s, ['pick', 'disc', 'cutter'])).toEqual([])
    expect([s.bag.filter(Boolean), of(s.chest, 'pick'), of(s.chest, 'disc')]).toEqual([[{ k: 'pick', n: 1, w: 31 }, { k: 'disc', n: 5 }], 1, 4])
    expect(all(s)).toEqual(before)
    // Without room it stays where it is.
    const t = game({}, { pick: 1, disc: 9 })
    for (let i = 0; i < inv.slotCount(t); i++) t.bag[i] = (i ? { k: 'iron', n: 20 } : { k: 'disc', n: 8 }) as never
    const old = all(t)
    expect([stock.carry(t, ['pick', 'disc']), of(t.chest, 'pick'), of(t.chest, 'disc')]).toEqual([['pick'], 1, 7])
    expect(all(t)).toEqual(old)
  })
})

describe('Sever stations', () => {
  // The yard as it is before it becomes a settlement, and before he has a bicycle: with one he makes no pedals for it any more. The big buildings, and what is made by order only: severWorks.test.ts.
  const HAND = Object.keys(RECIPES).filter((k) => !RECIPES[k].order)
  const ready = (more: object = {}) => game({}, {}, { built: Object.keys(BUILDS).filter((t) => BUILDS[t].once && !BUILDS[t].town && t !== 'bike').map((t) => ({ t, x: 0, z: 0, rot: 0, ...(LEVELS[t] ? { grade: LEVELS[t].length } : {}) })), folk: { gunsmith: { x: 0, z: 0, t: 0 }, carpenter: { x: 0, z: 0, t: 0 }, smelter: { x: 0, z: 0, t: 0 }, mechanic: { x: 0, z: 0, t: 0 } }, ...more })
  const stocked = (k: string, times = 1) => { const s = ready(); s.plans = Object.fromEntries(HAND.map((q) => [q, 1])); s.built.push(shelf('wardrobe')); for (const [i, n] of Object.entries(stock.times(RECIPES[k].cost, times))) stock.stow(s, i, n as number); return s }

  it('make everything at once from what lies on the shelves, for the full price', () => {
    for (const k of HAND) {
      const s = stocked(k), before = all(s)
      expect(stock.most(s, k), k).toBe(1)
      const got = stock.produce(s, k, 1, guns.isGun(k) ? guns.shotsOf(s, k) : undefined), now = all(s)
      expect(got?.n, k).toBe(RECIPES[k].n || 1)
      for (const i of Object.keys({ ...before, ...now })) expect(now[i] || 0, i + ' for ' + k).toBe((before[i] || 0) - (RECIPES[k].cost[i] || 0) + (i === k ? got.n : 0))
      // It lies on the shelves among its kind, or in the wardrobe, and only the first tool of its kind is with him.
      const at = got.hand ? s.gear[ITEMS[k].slot] : (['axe', 'pick', 'crowbar'].includes(k) ? s.bag : [...s.chest, ...s.closet]).find((o: any) => o?.k === k)
      expect([!!at, at?.w], k).toEqual([true, ITEMS[k].wear])
      expect([stock.most(s, k), stock.produce(s, k)], k).toEqual([0, null])
      sound(s)
    }
  })

  it('make several of a kind in one go, but only one of what he wears or carries in his hand', () => {
    for (const k of HAND) {
      const s = stocked(k, 3), several = (ITEMS[k].max || 1) > 1
      expect([stock.many(k), stock.most(s, k)], k).toEqual([several, ITEMS[k].slot || ITEMS[k].one ? 1 : 3])
      const got = stock.produce(s, k, 99)
      expect(got.n, k).toBe((stock.many(k) || !(ITEMS[k].slot || ITEMS[k].one) ? 3 : 1) * (RECIPES[k].n || 1))
    }
    const s = stocked('ingot', 5)
    expect([stock.produce(s, 'ingot', 2), of(s.chest, 'ingot'), of(s.chest, 'iron'), stock.produce(s, 'ingot', 0), stock.produce(s, 'ingot', -3), stock.produce(s, 'ingot', NaN)]).toEqual([{ n: 2, hand: false }, 2, 6, null, null, null])
  })

  it('need the station, and the right level of it', () => {
    const s = stocked('smg')
    const bench = s.built.find((b: any) => b.t === 'gunbench') as any
    bench.grade = 0
    expect(stock.produce(s, 'smg')).toBeNull()
    bench.grade = 1
    expect(stock.produce(s, 'smg')?.hand).toBe(true)
    const none = game({}, { iron: 4, log: 4 })
    expect(stock.produce(none, 'ingot')).toBeNull()
  })

  it('put the first knife on his belt and the first gun into his hand, the next ones on the shelves', () => {
    const s = game({}, { stone: 4, log: 4, cloth: 4, nails: 9, tape: 3, bolts: 3 })
    expect([stock.produce(s, 'knife'), s.gear.knife?.k, stock.most(s, 'knife'), stock.produce(s, 'knife')]).toEqual([{ n: 1, hand: true }, 'knife', 0, null])
    expect([stock.produce(s, 'zipgun', 1, 12), s.gear.gun]).toEqual([{ n: 1, hand: true }, { k: 'zipgun', n: 1, w: 12 }])
    expect([stock.produce(s, 'zipgun', 1, 12)?.hand, s.chest.find((o: any) => o?.k === 'zipgun')]).toEqual([false, { k: 'zipgun', n: 1, w: 12 }])
  })

  it('work out of the backpack on the way, by hand only', () => {
    const s = game({ fiber: 9 }, { fiber: 20 }, { zone: 1 })
    expect([stock.most(s, 'rope'), stock.produce(s, 'rope', 9), of(s.bag, 'rope'), of(s.chest, 'fiber')]).toEqual([3, { n: 3, hand: false }, 3, 20])
  })

  it('make as many as there is room for, and nothing at all without any', () => {
    const s = ready()
    s.gear.back = null
    s.bag.fill(null)
    for (let i = 0; i < 10; i++) s.bag[i] = { k: 'copper', n: 20 } as never
    s.chest = [{ k: 'log', n: 20 }, { k: 'log', n: 20 }, { k: 'plank', n: 15 }, ...filled(12)] as never
    // Five more boards fit onto the pile, a twelfth log uses up no place yet.
    expect(stock.produce(s, 'plank', 12)).toEqual({ n: 5, hand: false })
    const before = JSON.stringify(s)
    expect(stock.produce(s, 'plank', 12)).toBe('full')
    expect(JSON.stringify(s)).toBe(before)
    // Fifteen of them do: where they lay is room for the boards.
    expect(stock.produce(s, 'plank', 20)).toEqual({ n: 20, hand: false })
    sound(s)
  })

  it('teach little: a few points for a batch of parts, and never much more than gathering the raw things for it did', () => {
    // Experience for one piece of every raw thing, from the source that gives least.
    const gave: Goods = { hide: 10, meat: 10 }
    for (const { gives: [k, n], xp } of Object.values(NODES) as any[]) gave[k] = Math.min(gave[k] ?? 99, xp / n)
    const none = game()
    for (const [k, r] of Object.entries(RECIPES) as [string, any][]) {
      const raw = Object.entries(stock.lacking(none, r.cost)).reduce((a, [i, n]) => a + (gave[i] ?? 2) * (n as number), 0)
      expect(stock.taught(k, r.n || 1), k).toBeLessThanOrEqual(raw * 1.5)
      expect(stock.taught(k, 5 * (r.n || 1)), k).toBe(5 * stock.taught(k, r.n || 1))
    }
    // As much as a batch in the furnace gave before. Powder was worth as much as a gun once, and it comes in tens now.
    expect(['plank', 'steel', 'powder', 'rope', 'bandage', 'machete', 'pistol'].map((k) => stock.taught(k, RECIPES[k].n || 1))).toEqual([3, 3, 3, 3, 8, 8, 20])
  })

  it('list everything raw that is missing for a thing, through all its parts, and count nothing twice', () => {
    const need = (shelf: Goods, cost: Goods, more: object = {}) => stock.lacking(game({}, shelf, more), cost)
    expect(need({}, { steel: 1 })).toEqual({ iron: 4, log: 2, coal: 2 })
    // What lies at home counts, also on the way, and so do parts that are finished already.
    expect(need({ ingot: 1, coal: 5 }, { steel: 1 }, { zone: 2 })).toEqual({ iron: 2, log: 1 })
    expect(need({ steel: 1, coal: 2, ingot: 2 }, { steel: 2 })).toEqual({})
    expect(need({ steel: 1 }, { spring: 1, disc: 1 })).toEqual({ iron: 4, log: 2, coal: 2, stone: 2 })
    // Powder comes in threes: six of it are two batches, and what is left of the second one serves the next.
    expect(need({}, { powder: 6 })).toEqual({ sulfur: 2, coal: 2 })
    expect(need({}, RECIPES.pistol.cost)).toEqual({ iron: 22, log: 11, coal: 12, birchlog: 1 })
    expect(need({ powder: 1 }, RECIPES.shotgun.cost)).toEqual({ iron: 30, log: 18, coal: 19, copper: 6, birchlog: 3, sulfur: 2 })
  })
})

describe('Sever roast', () => {
  it('is ready at once: one log for three pieces, and what is left of it goes on burning', () => {
    const s = game({ meat: 5 }, { log: 4 })
    expect([fire.most(s), fire.roast(s, 2), of(s.chest, 'roast'), of(s.chest, 'log'), s.fire.heat]).toEqual([5, 2, 2, 3, 1])
    // The third piece costs no wood.
    expect([fire.logsFor(s, 1), fire.roast(s, 1), of(s.chest, 'log'), s.fire.heat]).toEqual([0, 1, 3, 0])
    expect([fire.roast(s, 99), of(s.chest, 'roast'), of(s.chest, 'log'), s.fire.heat, fire.roast(s, 1)]).toEqual([2, 5, 2, 1, 0])
  })
})

describe('Sever things that wander about', () => {
  // Everything he can do with his things, in any order. Nothing appears and nothing disappears but what was paid or made.
  const KINDS = Object.keys(ITEMS)
  const play = (seed: number, steps: number) => {
    const r = dice(seed), pick = <T,>(l: T[]) => l[Math.floor(r() * l.length)], s = game({}, {}, { skills: {} })
    s.built.push({ t: 'bike', x: 0, z: 0, rot: 0, store: Array(15).fill(null) } as never, shelf('bench'), shelf('saw'), shelf('furnace'), { t: 'gunbench', grade: 2 } as never)
    const sum = all(s), add = (k: string, n: number) => { sum[k] = (sum[k] || 0) + n; if (!sum[k]) delete sum[k] }, log: string[] = []
    for (let i = 0; i < steps; i++) {
      const act = pick(['find', 'find', 'find', 'bring', 'leave', 'home', 'home', 'make', 'make', 'make', 'cook', 'store', 'fetch', 'equip', 'unequip', 'shelf', 'scrap', 'all', 'eat', 'forgot', 'prize', 'save', 'fall'])
      const k = pick(KINDS), n = 1 + Math.floor(r() * (ITEMS[k].max || 1)), w = ITEMS[k].wear ? 1 + Math.floor(r() * ITEMS[k].wear) : undefined
      log.push(act + ' ' + k + ' ' + n)
      if (act === 'find') add(k, n - inv.give(s, k, n, w))
      else if (act === 'bring') add(k, n - stock.bring(s, k, n, w))
      else if (act === 'prize') { add(k, n); stock.grant(s, k, n, w) }
      else if (act === 'leave') { if (!s.zone) stock.pack(s); s.zone = 1 + Math.floor(r() * 6) }
      else if (act === 'home') { s.zone = 0; const had = all(s), { moved } = stock.unload(s); expect(all(s)).toEqual(had); for (const [q, m] of moved) { expect(m, q).toBeGreaterThan(0) } }
      else if (act === 'all') { if (!s.zone) stock.unload(s, true) }
      else if (act === 'make') { const q = pick(Object.keys(RECIPES)), got = stock.produce(s, q, 1 + Math.floor(r() * 12)); if (got && got !== 'full') { const lots = got.n / (RECIPES[q].n || 1); for (const [c, m] of Object.entries(RECIPES[q].cost)) add(c, -(m as number) * lots); add(q, got.n) } }
      else if (act === 'cook') { if (!s.zone) { const had = all(s), got = fire.roast(s, 1 + Math.floor(r() * 9)); if (typeof got === 'number' && got) { const now = all(s); add('meat', -got); add('roast', got); for (const q of fire.WOOD) if (now[q] !== had[q]) add(q, (now[q] || 0) - had[q]) } } }
      else if (act === 'store') { const j = s.bag.findIndex((o: any) => o); if (!s.zone && j >= 0) { const o = s.bag[j] as any, rest = stock.stow(s, o.k, o.n, o.w); s.bag[j] = (rest ? { ...o, n: rest } : null) as never } }
      else if (act === 'fetch') { if (!s.zone) inv.pour(s.chest, s.chest.length, s.bag, inv.slotCount(s), () => r() < 0.8) }
      else if (act === 'equip') { const j = s.bag.findIndex((o: any) => o && inv.slotOf(o.k) && r() < 0.5); if (j >= 0) inv.equip(s, s.bag, j) }
      else if (act === 'unequip') inv.unequip(s, pick(Object.keys(s.gear)))
      else if (act === 'shelf') { const t = pick(['smallbox', 'box', 'wardrobe']); if (!s.zone && s.built.filter(stock.isShelf).length < 4) { s.built.push(shelf(t)); stock.arrange(s) } }
      else if (act === 'scrap') { const b = pick(s.built.filter(stock.isShelf)); if (!s.zone && b && stock.used(s) <= stock.room(s) - stock.cellsOf(b)) { s.built.splice(s.built.indexOf(b), 1); stock.arrange(s) } }
      else if (act === 'eat') { const j = s.bag.findIndex((o: any) => o); if (j >= 0) { const o = s.bag[j] as any; add(o.k, -1); if (!--o.n) s.bag[j] = null as never } }
      else if (act === 'forgot') { if (!s.zone) stock.carry(s, stock.forgot(s, ['pick', 'disc'])) }
      else if (act === 'save') { const now = inv.restore(JSON.stringify(s), null); expect(JSON.stringify(now)).toBe(JSON.stringify(inv.restore(JSON.stringify(now), null))); for (const key of Object.keys(s)) delete (s as any)[key]; Object.assign(s, now) }
      else if (act === 'fall') { const had = stock.tally(s.bag); inv.afterDeath(s); const now = stock.tally(s.bag); for (const q of Object.keys(had)) if (had[q] !== (now[q] || 0)) add(q, (now[q] || 0) - had[q]) }
      if (JSON.stringify(Object.entries(all(s)).sort()) !== JSON.stringify(Object.entries(sum).sort())) expect({ after: log.slice(-3), have: all(s) }).toEqual({ after: log.slice(-3), have: sum })
      for (const o of lists(s)) if (o && (!(o.n > 0) || o.n > (ITEMS[o.k].max || 1))) throw new Error(log.slice(-3).join(', ') + ': ' + JSON.stringify(o))
      if (s.bag.slice(inv.slotCount(s)).some(Boolean)) throw new Error('beyond the backpack after ' + log.slice(-3).join(', '))
    }
    return s
  }
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])('are never lost and never doubled, game %i', (seed) => { play(seed, 700) })
})

describe('Sever games with boxes and machines', () => {
  const box = (...l: any[]) => [...l, ...Array(15 - l.length).fill(null)]
  const old = (more: object) => ({ ...inv.fresh(), count: { 'open:chest': 1 }, fire: { t: 'fire', in: [null, null], out: [null, null, null], burnt: 0 }, ...more })
  const open = (s: object) => inv.restore(JSON.stringify(s), null)
  // Everything he had, wherever it lay. Written down without the code of the game.
  const owned = (s: any) => { const m: Goods = {}; for (const l of [s.bag, s.chest, s.closet, s.truck, Object.values(s.gear), ...s.built.flatMap((b: any) => [b.store, b.in, b.out, b.line]), s.fire.in, s.fire.out]) for (const o of (Array.isArray(l) ? l : []) as any[]) if (o) m[o.k] = (m[o.k] || 0) + o.n; return m }

  it('becomes one storehouse: what lay in boxes, in the furnace, on the saw and over the fire', () => {
    const s = old({
      chest: box({ k: 'log', n: 12 }, { k: 'nails', n: 3 }),
      built: [
        { t: 'smallbox', x: 1, z: 1, rot: 0, store: [{ k: 'log', n: 15 }, null, { k: 'pistol', n: 1, w: 7 }] }, { t: 'box', x: 3, z: 1, rot: 0, store: box({ k: 'steel', n: 4 }, { k: 'can', n: 10 }) }, { t: 'wardrobe', x: 5, z: 1, rot: 0, store: Array(30).fill({ k: 'stone', n: 20 }) },
        { t: 'furnace', x: 7, z: 1, rot: 0, k: 'ingot', in: [{ k: 'iron', n: 8 }, { k: 'log', n: 4 }], out: [{ k: 'ingot', n: 3 }, null, null], left: 2.5 }, { t: 'saw', x: 9, z: 1, rot: 0, k: null, in: [], out: [null, null, null] },
        { t: 'bike', x: 11, z: 1, rot: 0, store: box({ k: 'hide', n: 2 }) }, { t: 'wall', x: 13, z: 1, rot: 0, grade: 1, hp: 100 },
      ],
      fire: { t: 'fire', in: [{ k: 'meat', n: 3 }, { k: 'log', n: 2 }], out: [{ k: 'roast', n: 1 }, null, null], burnt: 1 },
    })
    // Such a game knows nothing of a great house.
    delete s.estate
    const now = open(s)
    // All of it is there, and what the shelves and the wall were worth beyond the price of their part comes on top.
    const lies = stock.tally(now.chest)
    for (const [k, n] of Object.entries({ log: 12 + 15 + 4 + 1, nails: 3, pistol: 1, steel: 4, can: 10, stone: 600, iron: 8, ingot: 3, meat: 3, roast: 1 })) expect(lies[k], k).toBeGreaterThanOrEqual(n)
    expect([now.chest.find((o: any) => o?.k === 'pistol').w, now.fire, now.news.store]).toEqual([7, { t: 'fire', heat: 2 }, true])
    // The shelves and the stations are bare and stand in the great house, the bicycle keeps its box, a single wall is stone again.
    expect([...new Set(now.built.map((b: any) => b.t))].sort()).toEqual(['bike', 'box', 'furnace', 'saw', 'smallbox', 'wardrobe'])
    expect(now.built.some((b: any) => b.in || b.out || (b.t !== 'bike' && b.store))).toBe(false)
    expect(now.built.find((b: any) => b.t === 'bike').store).toEqual(s.built[5].store)
    expect([stock.room(now), stock.used(now) < 45]).toEqual([70, true])
    sound(now)
    // Opened twice it stays the same, and it is told only once.
    delete now.news
    expect(JSON.stringify(open(now))).toBe(JSON.stringify(now))
    // Nobody is told of boxes he has never seen.
    expect(open(old({ count: {} })).news).toBeUndefined()
  })

  it('has more than the shelves can hold, if there was so much in the machines', () => {
    const now = open(old({ chest: Array(15).fill({ k: 'stone', n: 20 }), built: [{ t: 'furnace', x: 1, z: 1, rot: 0, k: 'ingot', in: [{ k: 'iron', n: 20 }, { k: 'log', n: 10 }], out: [{ k: 'ingot', n: 20 }, { k: 'ingot', n: 5 }, null] }] }))
    expect([stock.used(now), stock.room(now), stock.fillOf(now), stock.stow(now, 'hide', 1)]).toEqual([19, 15, 4, 1])
    expect(stock.produce(now, 'ingot', 10)).toEqual({ n: 10, hand: false })
  })

  it.each([1, 2, 3, 4])('loses nothing, whatever it holds, lot %i', (lot) => {
    const r = dice(lot * 77), pick = <T,>(l: T[]) => l[Math.floor(r() * l.length)], int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1)), KEYS = Object.keys(ITEMS)
    const pile = (k = pick(KEYS)) => ({ k, n: int(1, ITEMS[k].max || 1), ...(ITEMS[k].wear ? { w: int(1, ITEMS[k].wear) } : {}) }), some = (n: number, part: number) => Array.from({ length: n }, () => (r() < part ? pile() : null))
    for (let i = 0; i < 60; i++) {
      const part = pick([0.2, 0.7, 1]), s: any = old({}), at = { x: 1, z: 1, rot: 0 }
      s.gear.back = pick([null, inv.make('pack'), inv.make('bigpack')])
      s.bag = s.bag.map((_: unknown, j: number) => (j < inv.slotCount(s) && r() < part ? pile() : null))
      s.chest = some(15, part)
      for (const [t, n] of [['smallbox', 10], ['box', 15], ['wardrobe', 30], ['bike', 15]] as const) if (r() < 0.6) s.built.push({ t, ...at, store: some(n, part) })
      for (const t of ['saw', 'furnace']) {
        const k = pick([null, ...Object.keys(RECIPES).filter((q) => RECIPES[q].at === t)])
        if (r() < 0.2) s.built.push({ t, ...at, line: [{ k: k || 'ingot', n: int(1, 5), left: 3 }] })
        else if (r() < 0.8) s.built.push({ t, ...at, k, left: 1, in: k ? Object.entries(RECIPES[k].cost).map(([c, n]) => (r() < 0.8 ? { k: c, n: (n as number) * int(1, 10) } : null)) : [], out: [k && r() < 0.6 ? { k, n: int(1, ITEMS[k].max || 1) } : null, null, null] })
      }
      s.fire = { t: 'fire', in: [r() < 0.6 ? { k: 'meat', n: int(1, 10) } : null, r() < 0.7 ? { k: pick(fire.WOOD), n: int(1, 4) } : null], out: [r() < 0.6 ? { k: 'roast', n: int(1, 10) } : null, null, null], burnt: int(0, 2), left: 4 }
      const had = owned(s), lit = s.fire.burnt && s.fire.in[1]
      // The log that burns is no whole one any more, what is left of it is remembered.
      if (lit && !--had[lit.k]) delete had[lit.k]
      const now = open(s)
      expect(owned(now), JSON.stringify(s)).toEqual(had)
      expect(now.fire.heat).toBe(lit ? fire.LASTS - s.fire.burnt : 0)
      sound(now)
      expect(JSON.stringify(open(now))).toBe(JSON.stringify(now))
    }
  })

  it('opens damaged ones: nonsense disappears, everything else is still there', () => {
    const junk = [{ k: 'log', n: -4 }, { k: 'log', n: 'x' }, { k: 'log', n: null }, { k: 'unicorn', n: 3 }, { k: 'constructor', n: 2 }, 7, 'x', {}, [], { k: 'iron', n: 2.9 }, { k: 'coal', n: '6' }]
    const now = open(old({ chest: [{ k: 'log', n: 5 }, ...junk], built: [null, 4, { t: 'castle', store: [{ k: 'steel', n: 2 }], in: [{ k: 'hide', n: 1 }] }, { t: 'box', x: 1, z: 1, rot: 0, store: junk }, { t: 'smallbox', x: 1, z: 1, rot: 0, store: 'full' }, { t: 'furnace', x: 1, z: 1, rot: 0, k: 'magic', in: junk, out: { 0: 1 }, left: 'soon' }, { t: 'saw', x: 1, z: 1, rot: 0, line: [null, 5, { k: 'plank', n: 2 }, { k: 'plank' }, { k: 'constructor', n: 1 }] }] }))
    expect(stock.tally(now.chest)).toEqual({ log: 5, iron: 6, coal: 18, steel: 2, hide: 1, plank: 2 })
    expect(now.built).toEqual(['box', 'smallbox', 'furnace', 'saw'].map((t) => ({ t, x: 1, z: 1, rot: 0 })))
    sound(now)
    // A number out of this world does not fill the memory of the phone.
    const much = open(old({ chest: [{ k: 'log', n: 1e12 }, { k: 'ammo', n: 1e12 }], fire: { in: [{ k: 'meat', n: 1e12 }, { k: 'log', n: 1e12 }], out: [{ k: 'roast', n: 1e12 }] } }))
    expect(much.chest.length).toBeLessThan(1000)
    sound(much)
  })
})
