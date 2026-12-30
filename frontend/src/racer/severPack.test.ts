import { describe, expect, it } from 'vitest'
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
    expect(seen('arms')).toEqual(['knife', 'pistol/50', 'pistol/3', 'machete/80', 'spear/50', 'bat/60', 'machete/2'])
    expect([seen('cure'), seen('wear'), seen('raw'), seen('food')]).toEqual([['med', 'bandage14'], ['vest', 'helmet', 'cap'], ['log30'], []])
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
      let got: any = null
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
        if (r() < 0.5) add(f, 1 - inv.give(s, f, 1))
        s.zone = 0
        const { lack } = stock.unload(s), now = stock.tally([...s.bag, ...Object.values(s.gear)]) as Goods
        // Clothes he changed on the way count as worn before and as taken along afterwards.
        for (const [k, n] of mine) if (!WEARS.includes(ITEMS[k].slot)) expect(now[k] || 0, k + ' after ' + log.slice(-4)).toBeGreaterThanOrEqual(lack ? 0 : n)
      }
      log.push(act + ' ' + JSON.stringify(got))
      if (JSON.stringify(Object.entries(all(s)).sort()) !== JSON.stringify(Object.entries(sum).sort())) expect({ after: log.slice(-4), have: all(s) }).toEqual({ after: log.slice(-4), have: sum })
      try { sound(s) } catch (e) { throw new Error((e as Error).message + ' after ' + log.slice(-4).join(' | ')) }
      // What is refused leaves no trace, what is done says where it went.
      if (typeof got === 'string') expect(['gone', 'full', 'tight', 'back', 'shelf']).toContain(got)
    }
  }
  it.each(Array.from({ length: 16 }, (_, i) => i + 1))('are never lost and never doubled, game %i', (seed) => { play(seed, 900) })
})
