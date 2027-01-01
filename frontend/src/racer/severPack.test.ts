import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as pack from '../../sever/pack.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { ITEMS, WEARS, ZONES } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { ROADS } from '../../sever/roads.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

type Stack = { k: string; n: number; w?: number }
type Goods = Record<string, number>
// A game at home. What is asked for lies on the shelves or in the wardrobe, he himself has nothing but the backpack.
const game = (home: Goods = {}, bag: Goods = {}, gear: Record<string, string> = {}) => {
  const s = inv.fresh()
  for (const l of [s.chest, s.truck, s.gift]) l.fill(null)
  s.count['open:chest'] = 1
  for (const k of Object.keys(s.gear)) s.gear[k] = gear[k] ? inv.make(gear[k]) : null
  s.gear.back ||= inv.make('pack')
  for (const [k, n] of Object.entries(home)) stock.stow(s, k, n)
  for (const [k, n] of Object.entries(bag)) inv.give(s, k, n)
  return s
}
const lists = (s: any): (Stack | null)[] => [...s.bag, ...s.chest, ...s.closet, ...Object.values(s.gear)] as never
const all = (s: any): Goods => stock.tally(lists(s))
// Every gun with its shots and every blade with what is left of it: moving them about changes nothing of that.
const marks = (s: any) => lists(s).filter((o) => o?.w).map((o) => o!.k + ' ' + o!.w).sort().join()
// Where the first one of a kind lies at home.
const at = (s: any, k: string) => { for (const where of ['chest', 'closet']) { const i = s[where].findIndex((o: Stack) => o?.k === k); if (i >= 0) return [where, i] as const } return ['chest', -1] as const }
const take = (s: any, k: string, to?: unknown[]) => pack.grab(s, ...at(s, k), to)
const worn = (s: any) => Object.fromEntries(Object.entries(s.gear as Record<string, Stack>).filter(([, o]) => o).map(([p, o]) => [p, o.k + (o.n > 1 ? o.n : '')]))
const bag = (s: any) => s.bag.filter(Boolean).map((o: Stack) => o.k + o.n)
// Every list is in order, nothing lies where he has no backpack.
const sound = (s: any) => {
  for (const o of lists(s)) if (o && (!ITEMS[o.k] || !(o.n > 0) || o.n > (ITEMS[o.k].max || 1) || !!o.w !== !!ITEMS[o.k].wear)) throw new Error('wrong: ' + JSON.stringify(o))
  if (s.bag.slice(inv.slotCount(s)).some(Boolean)) throw new Error('beyond the backpack')
  if (s.chest.length !== Math.max(stock.room(s), stock.used(s))) throw new Error('the shelves are not in order')
}
// Numbers that look random and are the same in every run.
const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

describe('Sever things for the way, by class', () => {
  it('has a class for everything, tools apart from weapons, materials last', () => {
    expect(Object.keys(pack.CLASSES)).toEqual(['arms', 'cure', 'tools', 'wear', 'food', 'raw'])
    for (const k of Object.keys(ITEMS)) expect(Object.keys(pack.CLASSES), k).toContain(pack.classOf(k))
    expect(['pistol', 'knife', 'machete', 'bandage', 'kit', 'axe', 'chainsaw', 'titanpick', 'crowbar', 'cutter', 'disc', 'vest', 'bigpack', 'roast', 'water', 'honey', 'log', 'wheel'].map(pack.classOf)).toEqual(['arms', 'arms', 'arms', 'cure', 'cure', 'tools', 'tools', 'tools', 'tools', 'tools', 'tools', 'wear', 'wear', 'food', 'food', 'food', 'raw', 'raw'])
  })

  it('shows shelves and wardrobe together, one entry for a pile, the best first', () => {
    const s = game({ bandage: 14, med: 1, spear: 1, machete: 1, bat: 1, pistol: 1, knife: 1, vest: 1, helmet: 1, cap: 1, log: 30, axe: 1 })
    s.chest[s.chest.indexOf(null)] = { k: 'pistol', n: 1, w: 3 }
    s.chest[s.chest.indexOf(null)] = { k: 'machete', n: 1, w: 2 }
    const seen = (cls: string | null, fit?: string) => pack.goods(s, cls, fit).map((o: Stack) => o.k + (o.n > 1 ? o.n : '') + (o.w ? '/' + o.w : ''))
    expect(seen('arms')).toEqual(['knife', 'pistol/' + ITEMS.pistol.wear, 'pistol/3', 'machete/80', 'spear/50', 'bat/60', 'machete/2'])
    expect([seen('cure'), seen('wear'), seen('raw'), seen('food')]).toEqual([['med', 'bandage14'], ['vest', 'helmet', 'cap'].map((k) => k + '/' + ITEMS[k].wear), ['log30'], []])
    // For his empty hand the axe comes after what was made for fighting, but before a blade that is about to break.
    expect(seen(null, 'weapon')).toEqual(['machete/80', 'spear/50', 'bat/60', 'machete/2', 'axe/45'])
  })
})

describe('Sever taking along and putting back', () => {
  it('puts a thing where it belongs when that place is empty or worse, otherwise into the backpack', () => {
    const s = game({ pistol: 1, crossbow: 1, bat: 1, machete: 1, axe: 1, vest: 1, cap: 1 }, {}, { body: 'jacket' })
    expect(take(s, 'pistol')).toMatchObject({ k: 'pistol', n: 1, to: [['gear', 'gun']] })
    // The better one takes its place, and the pistol stays with him: a spare gun is of use in the backpack.
    expect(take(s, 'crossbow')).toMatchObject({ to: [['gear', 'gun']], old: { k: 'pistol', home: false } })
    expect(take(s, 'machete')).toMatchObject({ to: [['gear', 'weapon']] })
    expect(take(s, 'bat')).toMatchObject({ to: [['bag', 1]] })
    expect(take(s, 'axe')).toMatchObject({ to: [['bag', 2]] })
    // Nobody carries his old jacket along.
    expect(take(s, 'vest')).toMatchObject({ to: [['gear', 'body']], old: { k: 'jacket', home: true } })
    expect([worn(s), bag(s), stock.tally(s.closet)]).toEqual([{ weapon: 'machete', gun: 'crossbow', back: 'pack', body: 'vest' }, ['pistol1', 'bat1', 'axe1'], { cap: 1, jacket: 1 }])
    sound(s)
  })
})

describe('Sever what is too heavy for the way', () => {
  it('leaves the minigun at home: he sees it, but neither his hand nor the backpack takes it', () => {
    const s = game({ minigun: 1, pistol: 1 })
    expect(pack.goods(s, 'arms').map((o: Stack) => o.k)).toEqual(['pistol', 'minigun'])
    expect([pack.isHeavy('minigun'), Object.keys(ITEMS).filter(pack.isHeavy)]).toEqual([true, ['minigun']])
    const was = marks(s)
    for (const to of [undefined, ['gear', 'gun'], ['bag', 0], ['bag']]) expect(take(s, 'minigun', to as never)).toBe('heavy')
    // The best for his hand is the best of what he can run with.
    expect([pack.best(s, 'gun').k, pack.takeBest(s).map((v: any) => v.k), worn(s).gun, marks(s)]).toEqual(['pistol', ['pistol'], 'pistol', was])
    sound(s)
  })
  it('puts it onto the shelves when he sets out, from his hands and out of the backpack, and never loses it', () => {
    for (const where of ['gear', 'bag']) {
      const s = game({ log: 20 }, where === 'bag' ? { minigun: 1 } : {}, where === 'gear' ? { gun: 'minigun' } : {}), was = marks(s)
      expect(all(s).minigun).toBe(1)
      expect(pack.lighten(s)).toEqual(['minigun'])
      expect([worn(s).gun, bag(s), at(s, 'minigun')[0], marks(s)]).toEqual([undefined, [], 'chest', was])
      expect(pack.lighten(s)).toEqual([])
      sound(s)
    }
    // Full shelves are no reason to lose it, and out there nothing is taken from him.
    const full = game({}, {}, { gun: 'minigun' })
    full.chest.forEach((_: unknown, i: number) => { full.chest[i] = { k: 'log', n: 20 } })
    pack.lighten(full)
    expect(all(full).minigun).toBe(1)
    const out = game({}, {}, { gun: 'minigun' })
    out.zone = 1
    expect([pack.lighten(out), worn(out).gun]).toEqual([[], 'minigun'])
  })
  it('does not ride along in a box either, and is back in his hands when he closes the page and stays', () => {
    const s = game({ pistol: 1 })
    s.truck = [null, { k: 'minigun', n: 1, w: 300 }, { k: 'log', n: 5 }]
    s.built.push({ t: 'moto', x: 3, z: 3, store: [{ k: 'minigun', n: 1, w: 200 }, null] })
    expect(pack.lighten(s)).toEqual(['minigun', 'minigun'])
    expect([s.truck.map((o: Stack | null) => o?.k), s.built.at(-1).store, s.chest.filter((o: Stack | null) => o?.k === 'minigun').map((o: any) => o.w).sort()]).toEqual([[undefined, undefined, 'log'], [null, null], [200, 300]])
    const root = document.createElement('div'), t = game({ pistol: 1, minigun: 1 }, {}, { gun: 'minigun' })
    t.gear.gun.w = 77
    const kit = pack.createPack({ s: t, root, g: {}, art: () => '', btn: () => '', facts: () => '', tracked: (fn: () => unknown) => fn(), render() {}, trip: () => ({}) })
    kit.begin()
    expect(t.gear.gun).toBeNull()
    kit.undo()
    expect([t.gear.gun, t.chest.filter((o: Stack | null) => o?.k === 'minigun').length]).toEqual([{ k: 'minigun', n: 1, w: 77 }, 1])
    // Whoever has taken another one keeps that one.
    kit.begin()
    t.gear.gun = { k: 'pistol', n: 1, w: 9 }
    kit.undo()
    expect([t.gear.gun.w, t.chest.filter((o: Stack | null) => o?.k === 'minigun').length]).toEqual([9, 2])
  })
})

describe('Sever words before an outing', () => {
  it('takes a sensible part of a pile: five bandages, three meals, one of what is rare', () => {
    expect(['bandage', 'med', 'kit', 'roast', 'can', 'water', 'berry', 'log', 'nails', 'pistol', 'vest', 'knife'].map(pack.lot)).toEqual([5, 2, 1, 3, 3, 3, 5, 5, 5, 1, 1, 1])
    // Not more than there is, and of a small backpack not more than it holds.
    const s = game({ can: 2 })
    expect(take(s, 'can')).toMatchObject({ n: 2 })
    const t = game({ can: 9 }, {}, {})
    t.gear.back = null
    for (let i = 0; i < 9; i++) t.bag[i] = { k: 'stone', n: 20 } as never
    t.bag[9] = { k: 'can', n: 9 } as never
    expect([take(t, 'can'), t.bag[9], inv.sumOf(t.chest, 'can'), take(t, 'can')]).toEqual([{ k: 'can', n: 1, to: [['bag', 9]] }, { k: 'can', n: 10 }, 8, 'full'])
  })

  it('names what is missing, the worst first, and nothing when he has it all', () => {
    const s = game()
    const said = (fog = true) => pack.lacks(s, fog)
    s.hp = 40
    expect(said()).toMatch(/^Здоровья мало/)
    s.hp = 100
    expect(said()).toBe('Без ножа захват отнимет здоровье')
    // Where nobody waits in the fog the knife is of no use.
    expect(said(false)).toBe('Лечиться в пути будет нечем')
    s.gear.knife = inv.make('knife')
    expect(said()).toMatch(/^Огнестрела нет/)
    s.gear.gun = inv.make('pistol')
    s.gear.quick = inv.make('bandage', 5)
    expect(said()).toMatch(/^В руке пусто/)
    s.gear.weapon = inv.make('bat')
    expect([said(), said(false)]).toEqual(['', ''])
  })

  it('tells the way: how far, how dangerous, on foot or by bicycle', () => {
    const bor = ROADS.bor, way = (j: object, place: number, zone = 0, on = '') => { const v = pack.route(j, place, zone, on); return [v.to, v.go, v.how, v.far, v.word] }
    expect(way({ road: bor, stop: 1 }, 1)).toEqual([1, 'Бежать', 'Пешком', bor.length + ' м', ZONES[1].risk])
    // Another place is on the way: he gets as far as that one.
    expect(way({ road: bor, stop: 1 }, 3)[0]).toBe(1)
    // That a road is free is said by the bar below, see clearing.js.
    expect(way({ road: null, stop: 1 }, 1)).toEqual([1, 'В путь', 'Пешком', '', ZONES[1].risk])
    // Home through the fog is no walk in the garden.
    expect(way({ road: bor, stop: 0, back: true }, 0, 1)).toEqual([0, 'Бежать', 'Пешком', bor.length + ' м', 'Опасно'])
    const ride = { ...ROADS.depot, by: 'cycle' }
    // What he sits on carries him over every road, and only that.
    expect(way({ road: ride, stop: 3 }, 3, 0, 'bike')).toEqual([3, 'Ехать', 'На велосипеде', ride.length + ' м', ZONES[3].risk])
    expect(way({ road: bor, stop: 1 }, 1, 0, 'bike')).toEqual([1, 'Ехать', 'На велосипеде', bor.length + ' м', ZONES[1].risk])
    expect(way({ road: null, stop: 3 }, 3, 0, 'moto')).toEqual([3, 'В путь', 'На мотоцикле', '', ZONES[3].risk])
  })

  it('reminds him of the tool for his task only as long as he has none that does the same work', () => {
    const s = game({ axe: 1, disc: 3 })
    expect([pack.needs(s, ['axe']), pack.needs(s, ['pick']), pack.needs(s, ['cutter', 'disc']), pack.needs(s)]).toEqual([['axe'], [], ['disc'], []])
    // The chainsaw fells trees as well.
    s.gear.weapon = inv.make('chainsaw')
    expect(pack.needs(s, ['axe'])).toEqual([])
    s.gear.weapon = null
    take(s, 'axe')
    expect(pack.needs(s, ['axe'])).toEqual([])
    s.zone = 1
    expect(pack.needs(s, ['disc'])).toEqual([])
  })

  it('offers for a place the best there is, for his body also something better than he wears', () => {
    const s = game({ pistol: 1, crossbow: 1, vest: 1, cap: 1, bandage: 3, med: 1, bigpack: 1 }, {}, { body: 'jacket', head: 'helmet', gun: 'zipgun' })
    const offers = () => Object.fromEntries(pack.PLACES.map((p: string) => [p, pack.offer(s, p)?.k ?? null]))
    expect(offers()).toEqual({ knife: null, gun: null, quick: 'med', weapon: null, head: null, body: 'vest', legs: null, feet: null, back: 'bigpack' })
    expect(pack.takeBest(s).map((v: Stack) => v.k)).toEqual(['med', 'vest', 'bigpack'])
    expect([worn(s), Object.values(offers()).filter(Boolean)]).toEqual([{ gun: 'zipgun', quick: 'med', head: 'helmet', body: 'vest', back: 'bigpack' }, []])
    expect(stock.tally(s.closet)).toEqual({ cap: 1, jacket: 1, pack: 1 })
  })
})

describe('Sever things on both sides', () => {
  const KINDS = Object.keys(ITEMS)
  // Everything he can do in the window, in any order, and outings in between.
  const play = (seed: number, steps: number) => {
    const r = dice(seed), pick = <T,>(l: T[]) => l[Math.floor(r() * l.length)], s = game(), log: string[] = []
    if (r() < 0.5) s.built.push({ t: 'box', x: 0, z: 0, rot: 0 } as never)
    stock.arrange(s)
    const sum = all(s), add = (k: string, n: number) => { sum[k] = (sum[k] || 0) + n; if (!sum[k]) delete sum[k] }
    for (let i = 0; i < steps; i++) {
      const act = pick(['take', 'take', 'take', 'take', 'to', 'to', 'back', 'back', 'back', 'cell', 'mine', 'best', 'tools', 'shift', 'find', 'find', 'heal', 'trip'])
      const was = marks(s)
      let got: any = null, news = act === 'find'
      if (act === 'find') { const k = pick(KINDS), n = 1 + Math.floor(r() * (ITEMS[k].max || 1)), w = ITEMS[k].wear ? 1 + Math.floor(r() * ITEMS[k].wear) : undefined; add(k, n - stock.stow(s, k, n, w)) }
      else if (act === 'take' || act === 'to') {
        const where = r() < 0.8 ? 'chest' : 'closet', full = s[where].map((o: Stack, j: number) => (o ? j : -1)).filter((j: number) => j >= 0), j = full.length ? pick(full) as number : 0, k = s[where][j]?.k
        got = pack.grab(s, where, j, act === 'take' ? undefined : r() < 0.5 && k && inv.slotOf(k) ? ['gear', inv.slotOf(k)] : ['bag', Math.floor(r() * 40)])
      } else if (act === 'back') got = r() < 0.5 ? pack.giveBack(s, 'gear', pick(Object.keys(s.gear))) : pack.giveBack(s, 'bag', Math.floor(r() * 40))
      else if (act === 'cell') got = pack.giveBack(s, 'gear', pick(Object.keys(s.gear)), Math.floor(r() * 41) - 1)
      else if (act === 'mine') { const j = s.bag.findIndex((o: Stack) => o && inv.slotOf(o.k) && r() < 0.6); if (j >= 0) got = pack.grab(s, 'mine', j) }
      else if (act === 'best') got = pack.takeBest(s)
      else if (act === 'tools') stock.carry(s, pack.needs(s, ['pick', 'disc', 'axe']))
      else if (act === 'shift') inv.shift(s.bag, Math.floor(r() * inv.slotCount(s)), s.bag, Math.floor(r() * inv.slotCount(s)))
      else if (act === 'heal') { if (s.gear.quick) { add(s.gear.quick.k, -1); if (!--s.gear.quick.n) s.gear.quick = null } }
      else {
        // Out and home again with nothing used: whatever he took along is still with him, only raw things lie on the shelves.
        stock.pack(s)
        const mine = Object.entries(stock.tally([...s.bag, ...Object.values(s.gear)]) as Goods).filter(([k]) => !stock.isLoot(k))
        s.zone = 1
        const f = pick(KINDS)
        if (r() < 0.6) { const j = s.bag.findIndex((o: Stack) => o && inv.slotOf(o.k)); if (j >= 0) pack.grab(s, 'mine', j) }
        if (r() < 0.3) pack.takeBest(s)
        if (r() < 0.3) pack.giveBack(s, 'gear', pick(Object.keys(s.gear)))
        if (r() < 0.5) { add(f, 1 - inv.give(s, f, 1)); news = !!ITEMS[f].wear }
        s.zone = 0
        const { lack } = stock.unload(s), now = stock.tally([...s.bag, ...Object.values(s.gear)]) as Goods
        // Clothes he changed on the way count as worn before and as taken along afterwards.
        for (const [k, n] of mine) if (!WEARS.includes(ITEMS[k].slot)) expect(now[k] || 0, k + ' after ' + log.slice(-4)).toBeGreaterThanOrEqual(lack.length ? 0 : n)
      }
      log.push(act + ' ' + JSON.stringify(got))
      if (JSON.stringify(Object.entries(all(s)).sort()) !== JSON.stringify(Object.entries(sum).sort())) expect({ after: log.slice(-4), have: all(s) }).toEqual({ after: log.slice(-4), have: sum })
      try { sound(s) } catch (e) { throw new Error((e as Error).message + ' after ' + log.slice(-4).join(' | ')) }
      if (!news && marks(s) !== was) expect({ after: log.slice(-4), have: marks(s) }).toEqual({ after: log.slice(-4), have: was })
      // What is refused leaves no trace, what is done says where it went.
      if (typeof got === 'string') expect(['gone', 'full', 'tight', 'back', 'shelf', 'heavy']).toContain(got)
    }
  }
  it.each(Array.from({ length: 12 }, (_, i) => i + 1))('are never lost and never doubled, game %i', (seed) => { play(seed, 700) }, 20000)
})
