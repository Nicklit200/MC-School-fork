import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as mods from '../../sever/gunmods.js'
// @ts-ignore: plain JS game module
import * as work from '../../sever/gunwork.js'
// @ts-ignore: plain JS game module
import * as guns from '../../sever/guns.js'
// @ts-ignore: plain JS game module
import * as view from '../../sever/gunview.js'
// @ts-ignore: plain JS game module
import * as DATA from '../../sever/data.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import { giveBack, goods, grab, stash, worth } from '../../sever/pack.js'
// @ts-ignore: plain JS game module
import { opened } from '../../sever/fallen.js'
// @ts-ignore: plain JS game module
import { handOver } from '../../sever/power.js'
// @ts-ignore: plain JS game module
import { fill, remember } from '../../sever/finds.js'
// @ts-ignore: plain JS game module
import { lineOf } from '../../sever/wear.js'
// @ts-ignore: plain JS game module
import { mood } from '../../sever/gossip.js'
// @ts-ignore: plain JS game module
import { ROADS, startRun, stepRun } from '../../sever/roads.js'
// @ts-ignore: plain JS game module
import { KINDS, robot } from '../../sever/tools/robot.js'

vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// The game paints some of its textures while it loads: a canvas that accepts everything is enough.
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
})

const { ITEMS, RECIPES, FOES, FROM } = DATA, { MODS, FITS, IDS } = mods
const GUNS = Object.keys(ITEMS).filter((k) => ITEMS[k].slot === 'gun'), LASTING = GUNS.filter((k) => k !== 'zipgun')
const gun = (k: string, w: number, ...list: string[]) => ({ k, n: 1, w, ...(list.length ? { mods: list } : {}) })
// A game with a gun bench at home and room on the shelves.
function home(grade = 1) {
  const s = inv.fresh()
  s.zone = null
  s.built.push({ t: 'gunbench', x: 0, z: 0, rot: 0, grade })
  s.chest = Array.from({ length: 40 }, () => null)
  return s
}
const lay = (s: any, k: string, n = 1) => stock.grant(s, k, n)

describe('Sever: the places of a gun', () => {
  it('has places on every gun he can make, but none on the one he has nailed together himself', () => {
    expect(mods.canTune('zipgun')).toBe(false)
    expect(LASTING.every((k) => mods.canTune(k))).toBe(true)
    expect(mods.placesOf('pistol')).toEqual(['muzzle', 'rail', 'mag'])
    expect(FITS.pistol).toEqual(['silencer', 'laser', 'bigmag'])
    for (const k of ['smg', 'rifle']) expect([...FITS[k]].sort()).toEqual([...IDS].sort())
    expect(FITS.minigun.length).toBeLessThan(2)
    for (const k of Object.keys(FITS)) for (const id of FITS[k]) expect(MODS[id], k + ' ' + id).toBeTruthy()
  })

  it('takes one thing in each place, always in the same order, and only what fits', () => {
    expect(mods.sane('smg', ['bigmag', 'laser', 'silencer', 'foregrip', 'longbarrel'])).toEqual(['silencer', 'laser', 'bigmag'])
    expect(mods.sane('pistol', ['longbarrel', 'foregrip', 'bigmag'])).toEqual(['bigmag'])
    expect(mods.sane('zipgun', ['laser'])).toEqual([])
    expect([mods.sane('pistol', 'laser'), mods.sane('pistol', null), mods.sane('nothing', ['laser'])]).toEqual([[], [], []])
  })

  it('does one thing with each part that he feels, and takes something for it: nothing is simply better', () => {
    const k = 'smg', plain = ITEMS[k], one = (id: string) => mods.specOf(gun(k, 100, id))
    // Quiet, but weaker and not so far.
    expect(one('silencer')).toMatchObject({ quiet: true, sound: 'hushes' })
    expect(one('silencer').dmg).toBeLessThan(plain.dmg)
    expect(one('silencer').range).toBeLessThan(plain.range)
    // Farther and surer, but slower to bring up.
    expect(one('longbarrel').range).toBeGreaterThan(plain.range)
    expect(one('longbarrel').aim).toBeGreaterThan(plain.aim)
    expect(one('longbarrel').lift).toBeGreaterThan(0)
    // Surer still, but the beam is seen.
    expect(one('laser').aim).toBeGreaterThan(one('longbarrel').aim)
    expect(one('laser').beam).toBe(true)
    // Calm on the move, but heavier, and so is the larger magazine, which lasts longer.
    expect([one('foregrip').steady, one('foregrip').load < 1, one('bigmag').load < 1]).toEqual([true, true, true])
    expect(mods.fullOf(gun(k, 1, 'bigmag'))).toBe(Math.round(plain.wear * 1.5))
    // A gun without parts is exactly what it always was.
    expect(mods.specOf(gun(k, 5))).toBe(plain)
    expect(mods.specOf(k)).toBe(plain)
  })

  it('says of each part in one short line what it does', () => {
    for (const id of IDS) {
      const { note, name, max } = ITEMS[id]
      expect(note, id).toMatch(/^[А-ЯЁ][а-яё ,]+\.$/)
      expect(note.length, id).toBeLessThanOrEqual(48)
      expect(note, id).toMatch(/ но /)
      expect([max, typeof name]).toEqual([1, 'string'])
    }
  })
})

describe('Sever: a gun carries what is put on it', () => {
  it('keeps the share of its shots, whatever goes on or comes off', () => {
    const o = mods.equipped(gun('pistol', 200), ['bigmag'])
    expect(o).toEqual(gun('pistol', 300, 'bigmag'))
    expect(mods.equipped(o, [])).toEqual(gun('pistol', 200))
    expect(mods.equipped(gun('pistol', 0), ['bigmag']).w).toBe(0)
    expect(mods.equipped(gun('pistol', 1, 'bigmag'), []).w).toBe(1)
    // The list itself is never changed.
    const list = ['laser'], q = mods.equipped(gun('pistol', 9, ...list), ['laser', 'silencer'])
    expect([list, q.mods]).toEqual([['laser'], ['silencer', 'laser']])
  })

  it('goes with it through every list: backpack, hand, shelves, trunk, and back again', () => {
    const s = home(), mine = gun('smg', 700, 'silencer', 'laser', 'bigmag')
    // The third place as well.
    s.skills = { ...s.skills, hands: 1 }
    s.bag[0] = { ...mine }
    expect(inv.equip(s, s.bag, 0)).toBe(true)
    expect(s.gear.gun).toEqual(mine)
    inv.unequip(s, 'gun')
    expect(s.bag.find((o: any) => o?.k === 'smg')).toEqual(mine)
    inv.tidy(s.bag, inv.slotCount(s))
    expect(s.bag[0]).toEqual(mine)
    // Onto the shelves, where everything is put in order, into his hand, the second one, the backpack and home again.
    giveBack(s, 'bag', 0, undefined)
    stock.arrange(s)
    const lies = () => s.chest.findIndex((o: any) => o?.k === 'smg')
    expect(s.chest[lies()]).toEqual(mine)
    grab(s, 'chest', lies(), ['gear', 'quick'])
    expect(s.gear.quick).toEqual(mine)
    giveBack(s, 'gear', 'quick', undefined)
    grab(s, 'chest', lies(), ['bag', '0'])
    expect(s.bag.find((o: any) => o?.k === 'smg')).toEqual(mine)
    // Into the box of what he rides and out of it.
    s.built.push({ t: 'bike', x: 0, z: 0, rot: 0, grade: 1 })
    s.trunk = Array.from({ length: 6 }, () => null)
    const box = Object.entries(stock.boxes(s)).find(([, l]) => l) as [string, any[]] | undefined
    if (box) {
      stash(s, 'bag', s.bag.findIndex((o: any) => o?.k === 'smg'), box[0])
      expect(box[1].find((o: any) => o?.k === 'smg')).toEqual(mine)
      grab(s, box[0], box[1].findIndex((o: any) => o?.k === 'smg'), ['bag', '0'])
    }
    expect([...s.bag, ...Object.values(s.gear)].find((o: any) => o?.k === 'smg')).toEqual(mine)
  })

  it('never lies on one heap with another one, however alike they are', () => {
    const list: any[] = [null, null, null]
    inv.put(list, 3, 'pistol', 1, mods.ownOf(gun('pistol', 50, 'laser')))
    inv.put(list, 3, 'pistol', 1, mods.ownOf(gun('pistol', 50)))
    inv.put(list, 3, 'pistol', 1, mods.ownOf(gun('pistol', 50, 'silencer')))
    expect(list.map((o) => o.mods)).toEqual([['laser'], undefined, ['silencer']])
    inv.tidy(list, 3)
    expect(list.map((o) => [o.n, (o.mods || []).join()]).sort()).toEqual([[1, ''], [1, 'laser'], [1, 'silencer']])
  })

  it('is another thing than one of the same age with something else on it, so nothing changes places under his finger', () => {
    const s = home(), all = [gun('pistol', 200, 'bigmag'), gun('pistol', 200), gun('pistol', 200, 'silencer')]
    all.forEach((o, i) => { s.chest[i] = o })
    const ids = goods(s, 'arms').map((o: any) => o.id), mine = (l: string[], look: string) => l.find((id) => id.startsWith(look + ' '))
    expect(new Set(goods(s, 'arms').map((o: any) => o.kind)).size).toBe(3)
    // One of them goes, and the other two are called what they were called.
    s.chest[0] = null
    const left = goods(s, 'arms').map((o: any) => o.id)
    for (const look of ['pistol', 'pistol+silencer']) expect(mine(left, look), look).toBe(mine(ids, look))
  })

  it('may lie on a shelf far from home, also over a new start of the page', () => {
    const spots = Array.from({ length: 4 }, () => [0, 0, 0, 1, 1, 1]), list = [gun('smg', 700, 'silencer', 'laser'), gun('pistol', 0, 'bigmag'), gun('rifle', 0), { k: 'bolts', n: 3 }]
    const s = home(), shelf = () => ({ id: 'box', spots, kind: {}, o: {}, at: new Map(), list: null as any, order: [0, 1, 2, 3] })
    s.zone = 3
    s.places = {}
    const W = (state: any) => ({ state, zone: 3, finds: [] }), f = shelf()
    f.list = list.map((o) => ({ ...o }))
    f.list.forEach((o: any, i: number) => f.at.set(o, i))
    remember(W(s), f, true)
    const again = inv.restore(JSON.stringify(s), null)
    expect(fill(W(again), shelf()).filter(Boolean)).toEqual(list)
  })

  it('is worth what it can do: the better one is taken for the road', () => {
    const s = home()
    expect(worth(s, gun('pistol', 200, 'laser'))).toBeGreaterThan(worth(s, gun('pistol', 200)))
    expect(guns.sureOf(s, gun('pistol', 200, 'laser'))).toBe(guns.sureOf(s, 'pistol') + 12)
    // One that has jammed is no gun for the road, whatever is on it.
    expect(worth(s, gun('pistol', 0, 'laser', 'bigmag'))).toBe(0)
  })

  it('opens older games as they are, and mends what a game says wrongly', () => {
    const open = (v: object) => inv.restore(JSON.stringify(v), null), s = open({ ...inv.fresh(), gear: { ...inv.fresh().gear, gun: gun('pistol', 77) } })
    expect(s.gear.gun).toEqual(gun('pistol', 77))
    let t = inv.fresh()
    t.gear.gun = { k: 'pistol', n: 1, w: 50, mods: ['longbarrel', 'bigmag', 'bigmag', 'nonsense'] }
    t.bag[0] = { k: 'zipgun', n: 1, w: 5, mods: ['laser'] }
    t.bag[1] = { k: 'pistol', n: 1, w: 50, mods: 'laser' }
    t.chest = [{ k: 'smg', n: 1, w: 0, mods: ['silencer'] }, null]
    t = open(t)
    expect(t.gear.gun).toEqual(gun('pistol', 50, 'bigmag'))
    expect(t.bag[0]).toEqual(gun('zipgun', 5))
    expect(t.bag[1]).toEqual(gun('pistol', 50))
    expect(t.chest.find((o: any) => o?.k === 'smg')).toEqual(gun('smg', 0, 'silencer'))
    // An older version of the game asks for this number.
    expect(t.arms).toBe(5)
    // Written down and read again it is the same.
    expect(JSON.stringify(open(t))).toBe(JSON.stringify(t))
  })
})

describe('Sever: whoever played before', () => {
  it('is told once what he can do at his gun bench now, and nobody else is', () => {
    const open = (v: object) => inv.restore(JSON.stringify(v), null), old = (built: object[]) => { const { tunes: _, ...s } = inv.fresh() as any; return { ...s, built } }
    const bench = { t: 'gunbench', x: 1, z: 1, rot: 0, grade: 1 }, s = open(old([bench]))
    expect([s.news?.tune, s.tunes]).toEqual([true, 1])
    delete s.news
    expect(open(s).news?.tune).toBe(undefined)
    expect([open(old([])).news?.tune, open(inv.fresh()).news?.tune]).toEqual([undefined, undefined])
  })
})

describe('Sever: a gun that is used up', () => {
  it('jams and stays his with everything on it, only the home made one falls apart', () => {
    const s = home()
    s.gear.gun = gun('pistol', 2, 'silencer', 'laser')
    expect(inv.spend(s)).toBe(false)
    expect(inv.spend(s)).toBe(true)
    expect(s.gear.gun).toEqual(gun('pistol', 0, 'silencer', 'laser'))
    expect([mods.jammed(s.gear.gun), mods.ready(s.gear.gun)]).toEqual([true, false])
    s.gear.gun = gun('zipgun', 1)
    expect(inv.spend(s)).toBe(true)
    expect(s.gear.gun).toBe(null)
  })

  it('says so in one line, and says something else of the one that is gone', () => {
    const s = home(), early = inv.fresh()
    for (const k of LASTING) expect(guns.wanted(s, k), k).toBe('Заклинило. Почините на верстаке')
    expect(guns.wanted(s, 'zipgun')).toBe('Самопал сломался. Нужен новый')
    // As long as he has no gun bench nothing sends him to the other one in vain.
    expect(guns.wanted(early, 'pistol')).toBe('Заклинило. Нужен оружейный верстак')
    expect(view.told(early, gun('pistol', 0))).toContain('Нужен оружейный верстак')
    expect(mods.EARLY.length).toBeLessThanOrEqual(48)
    expect([guns.broke('pistol'), guns.broke('rifle'), guns.broke('zipgun')]).toEqual(['Пистолет заклинило', 'Винтовку заклинило', 'Самопал сломался'])
    expect(mods.JAM.length).toBeLessThanOrEqual(48)
  })

  it('lets him go on with what else he has, and never with another one that has jammed', () => {
    const s = home()
    s.gear.gun = gun('pistol', 0)
    s.bag[1] = gun('smg', 0, 'laser')
    expect(guns.spareGun(s)).toBe(-1)
    s.bag[2] = gun('zipgun', 4)
    expect(guns.spareGun(s)).toBe(2)
  })

  it('makes room for a good one with one tap before he sets out, and stays at home itself', () => {
    const s = home()
    s.gear.weapon = { k: 'axe', n: 1, w: 50 }
    s.gear.gun = gun('smg', 0, 'laser', 'bigmag')
    s.chest[0] = gun('pistol', 30)
    s.chest[1] = gun('rifle', 0)
    expect(grab(s, 'chest', 1)).toMatchObject({ k: 'rifle', to: [['bag', 0]] })
    giveBack(s, 'bag', 0, undefined)
    expect(grab(s, 'chest', s.chest.findIndex((o: any) => o?.k === 'pistol'))).toMatchObject({ k: 'pistol', to: [['gear', 'gun']] })
    expect([s.gear.gun, s.bag.filter(Boolean), s.chest.find((o: any) => o?.k === 'smg')]).toEqual([gun('pistol', 30), [], gun('smg', 0, 'laser', 'bigmag')])
    // One that still shoots goes along as his second one, as ever.
    s.chest[20] = gun('rifle', 200)
    grab(s, 'chest', 20)
    expect([s.gear.gun.k, s.bag.filter(Boolean)]).toEqual(['rifle', [gun('pistol', 30)]])
  })

  it('is the first thing that leaves his hands, whatever he takes into them, and never pushes out one that fires', () => {
    const axe = { k: 'axe', n: 1, w: 50 }, bat = { k: 'bat', n: 1, w: 40 }, s = home(), lies = () => s.chest.filter((o: any) => ITEMS[o?.k]?.slot === 'gun')
    // With one hand free a good gun takes its place all the same, before he sets out: it would only be carried about.
    s.gear.gun = gun('smg', 0, 'laser')
    s.chest[0] = gun('pistol', 30, 'silencer')
    grab(s, 'chest', 0)
    expect([s.gear.weapon, s.gear.gun, lies()]).toEqual([null, gun('pistol', 30, 'silencer'), [gun('smg', 0, 'laser')]])
    // With both hands full a blade takes the place of the one that has jammed, and not that of the good gun.
    for (const [weapon, second] of [[gun('pistol', 30), gun('smg', 0, 'laser')], [gun('smg', 0, 'laser'), gun('pistol', 30)]]) {
      const t = home()
      Object.assign(t.gear, { weapon, gun: second })
      t.chest[0] = { ...axe }
      grab(t, 'chest', 0)
      expect([t.gear.weapon, t.gear.gun].map((o: any) => o.k).sort(), weapon.k).toEqual(['axe', 'pistol'])
      expect(t.chest.filter((o: any) => o?.k === 'smg')).toEqual([gun('smg', 0, 'laser')])
      // Out there the two change places.
      const u = home()
      u.zone = 1
      Object.assign(u.gear, { weapon, gun: second })
      u.bag[0] = { ...bat }
      expect(inv.equip(u, u.bag, 0)).toBe(true)
      expect([[u.gear.weapon.k, u.gear.gun.k].sort(), u.bag[0]]).toEqual([['bat', 'pistol'], gun('smg', 0, 'laser')])
    }
    // One that has jammed itself has no claim to the place of another one.
    const v = home()
    Object.assign(v.gear, { weapon: { ...axe }, gun: gun('pistol', 30) })
    v.chest[0] = gun('smg', 0)
    grab(v, 'chest', 0)
    expect([v.gear.weapon.k, v.gear.gun.k, v.bag[0]]).toEqual(['axe', 'pistol', gun('smg', 0)])
  })

  it('keeps what is on it when somebody gives him something, when he loses his backpack, and when an older game has to find another place for it', () => {
    // A present takes the place of a gun that has jammed, and that goes into his backpack as it is.
    const s = home()
    s.zone = 1
    Object.assign(s.gear, { weapon: { k: 'axe', n: 1, w: 50 }, gun: gun('pistol', 0, 'silencer', 'laser') })
    expect(handOver(s, 'sledge', 60)).toBe('Кувалда в руках. Пистолет в рюкзаке')
    expect([s.gear.gun.k, s.bag.filter(Boolean)]).toEqual(['sledge', [gun('pistol', 0, 'silencer', 'laser')]])
    // The same with one that fires, in exchange for a better one.
    Object.assign(s.gear, { weapon: { k: 'axe', n: 1, w: 50 }, gun: gun('pistol', 90, 'laser') })
    s.bag.fill(null)
    handOver(s, 'smg')
    expect([s.gear.gun.k, s.bag.filter(Boolean)]).toEqual(['smg', [gun('pistol', 90, 'laser')]])
    // Out of the backpack he has lost both his pistols come as they were.
    const l = home()
    l.zone = 1
    l.bag[0] = gun('pistol', 0, 'silencer', 'laser')
    l.bag[1] = gun('pistol', 120)
    inv.afterDeath(l)
    const m = inv.restore(JSON.stringify(l), null), lies = opened(m)
    expect([l.bag.filter(Boolean), lies.filter((o: any) => o?.k === 'pistol')]).toEqual([[], [gun('pistol', 0, 'silencer', 'laser'), gun('pistol', 120)]])
    inv.pour(lies, lies.length, m.chest, m.chest.length)
    expect(m.chest.filter((o: any) => o?.k === 'pistol')).toEqual([gun('pistol', 0, 'silencer', 'laser'), gun('pistol', 120)])
    // In older games a second gun lay where the third place is now, which he has not learnt: into the backpack with it, and with that full onto the shelves.
    for (const full of [false, true]) {
      const t = home()
      Object.assign(t.gear, { weapon: { k: 'axe', n: 1, w: 50 }, gun: gun('pistol', 77, 'bigmag'), quick: gun('smg', 0, 'silencer', 'laser') })
      if (full) for (let i = 0; i < inv.slotCount(t); i++) t.bag[i] = { k: 'log', n: 10 }
      const u = inv.restore(JSON.stringify(t), null), all = [...Object.values(u.gear), ...u.bag, ...u.chest].filter((o: any) => ITEMS[o?.k]?.slot === 'gun')
      expect([u.gear.quick, all]).toEqual([null, [gun('pistol', 77, 'bigmag'), gun('smg', 0, 'silencer', 'laser')]])
      expect(u.bag.some((o: any) => o?.k === 'smg')).toBe(!full)
    }
  })

  it('makes room for a new one that he has made, and lies among his things until he mends it', () => {
    const s = home(), cost = (n = 1) => { for (const [k, v] of Object.entries(RECIPES.pistol.cost)) lay(s, k, (v as number) * n) }
    s.count['open:chest'] = 1
    s.gear.gun = gun('pistol', 0, 'silencer')
    cost(2)
    expect(stock.produce(s, 'pistol', 1, 400)).toEqual({ n: 1, hand: true })
    expect(s.gear.gun).toEqual(gun('pistol', 400))
    expect(s.chest.filter((o: any) => o?.k === 'pistol')).toEqual([gun('pistol', 0, 'silencer')])
    expect(work.gunAt(work.pick(s, 'pistol'))).toEqual(gun('pistol', 0, 'silencer'))
    // One that shoots keeps its place.
    expect(stock.produce(s, 'pistol', 1, 400)).toEqual({ n: 1, hand: false })
    expect(s.gear.gun).toEqual(gun('pistol', 400))
    // Out there the jammed one goes into his backpack, and with a full one he keeps it in his hand and nothing is lost.
    const t = home()
    t.zone = 1
    t.gear.gun = gun('smg', 0, 'laser')
    Object.entries(RECIPES.zipgun.cost).forEach(([k, n], i) => { t.bag[i] = { k, n } })
    expect(stock.produce(t, 'zipgun', 1)).toEqual({ n: 1, hand: true })
    expect([t.gear.gun.k, t.bag.filter((o: any) => o?.k === 'smg')]).toEqual(['zipgun', [gun('smg', 0, 'laser')]])
  })

  it('shoots again after he has wiped it, for much less than a new one', () => {
    const s = home(), raw = (k: string, n = 1): number => (RECIPES[k] ? Object.entries(RECIPES[k].cost as Record<string, number>).reduce((a, [c, q]) => a + raw(c, (q * n) / (RECIPES[k].n || 1)), 0) : n)
    s.gear.gun = gun('pistol', 0, 'laser', 'bigmag')
    const at = work.pick(s, 'pistol')
    expect(work.care(s, at)).toBe(null)
    expect(s.gear.gun.w).toBe(0)
    lay(s, 'cloth'); lay(s, 'spring')
    expect(work.canCare(s, s.gear.gun)).toBe(true)
    expect(work.care(s, at)).toBeTruthy()
    expect(s.gear.gun).toEqual({ ...gun('pistol', 240, 'laser', 'bigmag'), fix: 1 })
    expect([inv.count(s, 'cloth'), inv.count(s, 'spring')]).toEqual([0, 0])
    // One that has just been mended needs nothing.
    expect(work.canCare(s, s.gear.gun)).toBe(false)
    for (const k of LASTING) {
      const cost = mods.CARE[k]
      expect(cost.cloth, k).toBeGreaterThan(0)
      for (const c of Object.keys(cost)) expect(ITEMS[c], c).toBeTruthy()
      if (RECIPES[k]) expect(Object.entries(cost).reduce((a, [c, n]) => a + raw(c, n as number), 0), k).toBeLessThan(raw(k) * 0.55)
    }
    // A master needs nothing but the rag.
    s.skills = { smith: 10 }
    expect(work.careOf(s, 'smg')).toEqual({ cloth: 1 })
  })

  it('gets a little weaker with every mending, and after the third time it has served: what is on it is his again', () => {
    for (const k of LASTING) {
      const s = home()
      s.gear.gun = gun(k, 0, FITS[k][0])
      lay(s, 'cloth', 9)
      for (const [c, n] of Object.entries(mods.CARE[k]) as [string, number][]) if (c !== 'cloth') lay(s, c, n * 3)
      const all = mods.fullOf(s.gear.gun), had: number[] = [all]
      while (work.care(s, work.pick(s, k))) { had.push(s.gear.gun.w); s.gear.gun.w = 0 }
      expect(had.map((w) => Math.round((10 * w) / all)), k).toEqual([10, 8, 6, 4])
      // Altogether it is nearly three guns in one, and never more.
      expect(had.reduce((a, b) => a + b, 0) / all, k).toBeCloseTo(2.8, 1)
      expect([mods.spent(s.gear.gun), mods.wantsCare(s.gear.gun), guns.wanted(s, k, s.gear.gun)], k).toEqual([true, false, k === 'rifle' ? 'Отслужила. Соберите новую' : 'Отслужил. Соберите новый'])
      // It is taken apart for much less than a new one takes.
      const cost = RECIPES[k]?.cost, before = Object.fromEntries(Object.keys(mods.SCRAP[k]).map((c) => [c, inv.count(s, c)]))
      for (const [c, n] of Object.entries(mods.SCRAP[k]) as [string, number][]) { expect(ITEMS[c], c).toBeTruthy(); if (cost && c in cost) expect(n, k + ' ' + c).toBeLessThanOrEqual(cost[c]) }
      expect(work.strip(s, work.pick(s, k)), k).toEqual({ [FITS[k][0]]: 1, ...mods.SCRAP[k] })
      expect([s.gear.gun, inv.count(s, FITS[k][0])], k).toEqual([null, 1])
      for (const [c, n] of Object.entries(mods.SCRAP[k]) as [string, number][]) expect(inv.count(s, c), k + ' ' + c).toBe(before[c] + n)
    }
  })

  it('is not mended before at least half of what that gives back is used up, or he would throw one of the three times away', () => {
    for (const k of LASTING) for (const fix of [0, 1, 2]) {
      const all = mods.fullOf(gun(k, 1)), back = all * mods.BEST[fix + 1], o = (w: number) => ({ ...gun(k, Math.round(w)), fix })
      expect([mods.wantsCare(o(back * 0.9)), mods.wantsCare(o(back * 0.55)), mods.wantsCare(o(back * 0.4)), mods.wantsCare(o(0))], k + ' ' + fix).toEqual([false, false, true, true])
    }
    expect([mods.wantsCare({ ...gun('pistol', 0), fix: 3 }), mods.wantsCare(gun('zipgun', 1)), mods.wantsCare(null)]).toEqual([false, false, false])
    // Whoever does it as soon as he can still gets nearly two guns out of one.
    let w = mods.fullOf(gun('pistol', 1)), sum = 0
    for (let fix = 0; fix < 3; fix++) { let n = w; while (!mods.wantsCare({ ...gun('pistol', n), fix })) n--; sum += w - n; w = 200 * mods.BEST[fix + 1] }
    expect((sum + w) / 200).toBeGreaterThan(1.85)
  })

  it('is told apart from one that can be mended on the road as well', () => {
    const o = { ...gun('pistol', 3), fix: 3 }
    expect([guns.broke('pistol', { ...o, w: 0 }), guns.broke('pistol', { ...gun('pistol', 3), w: 0 }), guns.broke('rifle', { ...gun('rifle', 0), fix: 3 })]).toEqual(['Пистолет отслужил', 'Пистолет заклинило', 'Винтовка отслужила'])
  })

  it('is not taken apart as long as it can be mended, and remembers how often that was wherever it lies', () => {
    const s = home(), again = { ...gun('pistol', 90, 'laser'), fix: 2 }
    s.gear.gun = gun('pistol', 0)
    expect(work.strip(s, work.pick(s, 'pistol'))).toBe(null)
    expect([mods.nextOf(s.gear.gun), mods.nextOf(again), mods.bestOf(again), mods.bestOf(gun('zipgun', 3)), mods.nextOf(gun('zipgun', 0))]).toEqual([0.8, 0.4, 0.6, 1, 0])
    // From one list into another, onto a shelf of a big place and back, and through a saved game.
    s.bag.fill(null)
    expect(inv.put(s.bag, 4, 'pistol', 1, mods.ownOf(again))).toBe(0)
    expect(s.bag[0]).toEqual(again)
    expect(mods.withOwn({ k: 'pistol', n: 1 }, mods.fromRow(JSON.parse(JSON.stringify(mods.rowOf(again)))))).toEqual(again)
    expect(mods.withOwn({ k: 'pistol', n: 1 }, mods.fromRow(mods.rowOf({ k: 'pistol', n: 1, w: 9, fix: 1 })))).toEqual({ k: 'pistol', n: 1, w: 9, fix: 1 })
    const t = inv.restore(JSON.stringify({ ...s, chest: [{ k: 'zipgun', n: 1, w: 5, fix: 2 }, { k: 'rifle', n: 1, w: 9, fix: 77 }, { k: 'smg', n: 1, w: 9, fix: 'x' }] }), null)
    expect(t.bag[0]).toEqual(again)
    expect(t.chest.filter(Boolean).map((o: any) => [o.k, o.fix])).toEqual([['zipgun', undefined], ['rifle', 3], ['smg', undefined]])
    // What he puts on it or takes off it does not make it younger.
    expect(mods.equipped(again, ['silencer', 'laser'])).toEqual({ k: 'pistol', n: 1, w: 90, mods: ['silencer', 'laser'], fix: 2 })
  })

  it('shows itself wherever its picture is', () => {
    expect(lineOf(gun('pistol', 0))).toContain('jam')
    expect(lineOf(gun('pistol', 400))).not.toContain('jam')
    const s = home()
    expect(view.told(s, gun('pistol', 0, 'laser'))).toContain('Заклинило. Почините на верстаке')
    expect(view.told(s, gun('pistol', 9, 'silencer', 'laser'))).toContain('глушитель, лазер')
    expect(view.told(s, gun('pistol', 9))).toBe('')
    // With a silencer on it nobody says any more that everybody hears it.
    expect([view.noteOf(gun('pistol', 9)), view.noteOf(gun('pistol', 9, 'silencer'))]).toEqual([ITEMS.pistol.note, ITEMS.pistol.note.replace(/ [^.]*слышат[^.]*\./, '')])
    for (const k of Object.keys(ITEMS)) expect(view.noteOf({ k, n: 1 }), k).toBe(ITEMS[k].note)
    s.gear.gun = gun('pistol', 0)
    expect([mood(s).jam, mood(s).bare]).toEqual([true, false])
  })
})

describe('Sever: what he does at the bench', () => {
  it('works only at home with a gun bench, or in the smithy that stands in its place', () => {
    const s = home()
    expect(work.atBench(s)).toBe(true)
    s.zone = 'bor'
    expect(work.atBench(s)).toBe(false)
    const t = inv.fresh()
    t.zone = null
    expect(work.atBench(t)).toBe(false)
  })

  it('finds every gun he has: what has jammed first, then the one in his hand', () => {
    const s = home()
    expect(work.pick(s)).toBe(null)
    s.gear.gun = gun('pistol', 50)
    s.gear.quick = gun('smg', 60)
    s.bag[0] = gun('zipgun', 5)
    s.chest[3] = gun('rifle', 0)
    expect(work.guns(s).map((at: any) => work.gunAt(at).k)).toEqual(['pistol', 'smg', 'rifle'])
    expect(work.gunAt(work.pick(s)).k).toBe('rifle')
    expect(work.gunAt(work.pick(s, 'smg')).k).toBe('smg')
    expect([work.waiting(s), work.pick(s, 'crossbow')]).toEqual(['rifle', null])
    s.chest[3].w = 10
    expect([work.gunAt(work.pick(s)).k, work.waiting(s)]).toEqual(['pistol', ''])
  })

  it('puts a part on, gives back what was there, and loses nothing by taking it off', () => {
    const s = home()
    s.gear.gun = gun('smg', 1500)
    for (const k of ['silencer', 'longbarrel', 'bigmag']) lay(s, k)
    let at = work.pick(s, 'smg')
    expect(work.mount(s, at, 'laser')).toBe(null)
    at = work.mount(s, at, 'silencer')
    expect([s.gear.gun, inv.count(s, 'silencer')]).toEqual([gun('smg', 1500, 'silencer'), 0])
    // Twice the same is not possible, and another one in its place gives the old one back.
    expect(work.mount(s, at, 'silencer')).toBe(null)
    at = work.mount(s, at, 'longbarrel')
    expect([s.gear.gun.mods, inv.count(s, 'silencer'), inv.count(s, 'longbarrel')]).toEqual([['longbarrel'], 1, 0])
    at = work.mount(s, at, 'bigmag')
    expect(s.gear.gun).toEqual(gun('smg', 2250, 'longbarrel', 'bigmag'))
    at = work.unmount(s, at, 'bigmag')
    at = work.unmount(s, at, 'longbarrel')
    expect(s.gear.gun).toEqual(gun('smg', 1500))
    expect(['silencer', 'longbarrel', 'bigmag'].map((k) => inv.count(s, k))).toEqual([1, 1, 1])
    // The same part on another gun.
    s.gear.quick = gun('pistol', 100)
    work.mount(s, work.pick(s, 'pistol'), 'silencer')
    expect(s.gear.quick.mods).toEqual(['silencer'])
  })

  it('does it on the shelves as well, and knows afterwards where the gun lies', () => {
    const s = home()
    lay(s, 'log', 30)
    s.chest[30] = gun('pistol', 70)
    s.chest[31] = gun('pistol', 300, 'silencer')
    for (const k of ['laser', 'cloth', 'spring', 'nails']) lay(s, k, 1)
    let at = work.guns(s).find((v: any) => work.gunAt(v).w === 70)
    at = work.mount(s, at, 'laser')
    expect(work.gunAt(at)).toEqual(gun('pistol', 70, 'laser'))
    at = work.care(s, at)
    expect(work.gunAt(at)).toEqual({ ...gun('pistol', 160, 'laser'), fix: 1 })
    at = work.unmount(s, at, 'laser')
    expect(work.gunAt(at)).toEqual({ ...gun('pistol', 160), fix: 1 })
    expect(s.chest.filter((o: any) => o?.k === 'pistol').length).toBe(2)
    expect(s.chest.some((o: any) => o?.k === 'pistol' && o.w === 300 && o.mods?.join() === 'silencer')).toBe(true)
  })

  it('knows how it is done after two times', () => {
    const s = home()
    s.gear.gun = gun('pistol', 400)
    lay(s, 'laser')
    expect(work.knowsFit(s)).toBe(false)
    for (let i = 0; i < 2; i++) { work.mount(s, work.pick(s, 'pistol'), 'laser'); work.unmount(s, work.pick(s, 'pistol'), 'laser') }
    expect(work.knowsFit(s)).toBe(true)
  })

  it('has a button on the gun he has, and only there', () => {
    const s = home(), art = (k: string) => '<i data-k="' + k + '"></i>'
    expect(view.row(s, 'pistol', art)).toBe('')
    expect(view.card(s, 'gunbench', art)).toBe('')
    s.gear.gun = gun('pistol', 400, 'laser')
    expect(view.row(s, 'pistol', art)).toMatch(/data-k="pistol\+laser".*Ваш пистолет.*data-op="tune:pistol".*Улучшить/)
    expect(view.card(s, 'gunbench', art)).toContain('Ваше оружие')
    expect([view.card(s, 'bench', art), view.row(s, 'rifle', art), view.row(s, 'powder', art)]).toEqual(['', '', ''])
    s.gear.gun.w = 0
    expect(view.row(s, 'pistol', art)).toMatch(/заклинило.*Починить/)
    // A part that lies ready leads to a gun that has none of it yet.
    expect(view.row(s, 'silencer', art, 1)).toMatch(/Подходит: пистолет.*data-op="tune:pistol:silencer".*Поставить/)
    expect([view.row(s, 'silencer', art, 0), view.row(s, 'laser', art, 1)]).toEqual(['', ''])
    s.zone = 'bor'
    expect([view.row(s, 'pistol', art), view.card(s, 'gunbench', art)]).toEqual(['', ''])
  })
})

describe('Sever: where the parts come from', () => {
  it('are made at the gun bench from what he finds anyway, the two best ones with the gunsmith or at a better bench', () => {
    for (const id of IDS) {
      const r = RECIPES[id]
      expect(r.at, id).toBe('gunbench')
      expect(Object.keys(r.cost).length, id).toBeGreaterThan(2)
      for (const k of Object.keys(r.cost)) expect(ITEMS[k], k).toBeTruthy()
      expect([id, r.who || '']).toEqual([id, ['laser', 'bigmag'].includes(id) ? 'gunsmith' : ''])
      expect(FROM[id] || '', id).not.toMatch(/—/)
    }
  })

  it('hang very seldom on a policeman or a soldier', () => {
    const of = (id: string) => Object.entries(FOES).filter(([, f]: any) => f.loot[id])
    for (const id of ['silencer', 'laser', 'bigmag']) { expect(of(id).length, id).toBeGreaterThan(0); for (const [, f] of of(id) as any) expect([f.loot[id]].flat().at(-1), id).toBeLessThanOrEqual(0.05) }
  })
})

describe('Sever: it is seen on the gun', () => {
  const size = (g: any) => { let n = 0; g.traverse((m: any) => { if (m.isMesh) n += m.geometry.attributes.position.count }); return n }, meshes = (g: any) => { let n = 0; g.traverse((m: any) => { n += +!!m.isMesh }); return n }
  it('in every drawing of it, and a gun without anything is drawn as ever', async () => {
    // @ts-ignore: plain JS game module
    const { item } = await import('../../sever/models.js')
    // @ts-ignore: three comes without types
    const { Box3 } = await import('three') as any
    for (const k of LASTING) {
      const plain = item(k).mesh()
      for (const id of FITS[k]) {
        const g = item(k + '+' + id).mesh()
        expect(size(g), k + ' ' + id).not.toBe(size(plain))
        // All of it stays one drawing: hardly a call more than without, and the quiet carbine has a drawing of its own.
        expect(meshes(g) - meshes(plain), k + ' ' + id).toBeLessThanOrEqual(k === 'carbine' ? 3 : 2)
        const a = new Box3().setFromObject(plain, true), b = new Box3().setFromObject(g, true)
        if (MODS[id].at === 'muzzle') expect(b.max.y, k + ' ' + id + ' reaches out in front').toBeGreaterThan(a.max.y + 0.03)
        if (id === 'foregrip' || id === 'bigmag') expect(b.max.z, k + ' ' + id + ' reaches down').toBeGreaterThan(a.max.z - 0.001)
      }
    }
    expect(size(item('pistol').mesh())).toBe(size(item(mods.looks(gun('pistol', 9))).mesh()))
  })

  it('knows for every gun where its parts sit, from where they come and where the red light leaves it', async () => {
    // @ts-ignore: plain JS game module
    const { eyeOf, spotOf, SEATS, WAY } = await import('../../sever/gunextras.js')
    for (const k of LASTING) {
      for (const at of mods.placesOf(k)) expect(spotOf(k, at).every(Number.isFinite), k + ' ' + at).toBe(true)
      expect(eyeOf(k).every(Number.isFinite), k).toBe(true)
      expect(SEATS[k], k).toBeTruthy()
    }
    for (const id of IDS) expect(WAY[id].some((v: number) => v !== 0), id).toBe(true)
  })

  it('shines a short way from where the barrel looks and grows dark there, never as far as whoever he aims at, and goes out again', async () => {
    // @ts-ignore: plain JS game module
    const { LONG, createBeam } = await import('../../sever/gunbeam.js')
    // @ts-ignore: three comes without types
    const { Group, Scene } = await import('three') as any
    const scene = new Scene(), mesh = new Group(), beam = createBeam(scene)
    scene.add(mesh)
    for (let i = 0; i < 20; i++) beam.shine(mesh, 'pistol', 0.05)
    expect([beam.on, beam.line.visible]).toEqual([true, true])
    // Along the barrel, and with the gun when that turns.
    const way = () => beam.to.clone().sub(beam.from)
    expect([way().x, way().y, way().z].map((v) => +v.toFixed(3))).toEqual([0, LONG, 0])
    mesh.rotation.z = -Math.PI / 2
    beam.shine(mesh, 'pistol', 0.05)
    expect([way().x, way().y, way().z].map((v) => +v.toFixed(3))).toEqual([LONG, 0, 0])
    expect(LONG).toBeLessThan(ITEMS.pistol.range / 3)
    // Bright at the gun and nothing at its end.
    const c = beam.line.geometry.attributes.color, p = beam.line.geometry.attributes.position, light = (z: number) => { let n = -1; for (let i = 0; i < p.count; i++) if (Math.abs(p.getZ(i) - z) < 1e-6) n = c.getW(i); return n }
    expect([light(0), light(1)]).toEqual([1, 0])
    expect(light(0.5)).toBeLessThan(0.3)
    // It does not go through whoever stands in it: it ends where he is, and is whole again without him.
    const index = beam.line.geometry.index, far = () => { const { count } = beam.line.geometry.drawRange; let z = 0; for (let i = 0; i < Math.min(count, index.count); i++) z = Math.max(z, p.getZ(index.getX(i))); return z * LONG }
    for (const d of [0.5, 1, 1.9]) { beam.shine(mesh, 'pistol', 0.05, { x: beam.from.x + d, z: beam.from.z }); expect(Math.abs(far() - d), String(d)).toBeLessThan(0.12) }
    beam.shine(mesh, 'pistol', 0.05, { x: beam.from.x + 9, z: beam.from.z })
    expect(far()).toBeCloseTo(LONG, 5)
    beam.shine(mesh, 'pistol', 0.05)
    expect(far()).toBeCloseTo(LONG, 5)
    for (let i = 0; i < 20; i++) beam.off(0.05)
    expect([beam.on, beam.line.visible]).toEqual([false, false])
    beam.dispose()
    expect(scene.children.length).toBe(1)
  })
})

describe('Sever: what he feels of it on the road', () => {
  const far = [0.1, 0.4, 0.7, 1], sum = (s: any, look: string) => far.reduce((a, v) => a + guns.roadSure(s, look, v), 0)
  it('hits surer there with a laser, a longer barrel and a second grip, and a silencer costs him something', () => {
    const s = home()
    for (const k of ['smg', 'rifle']) {
      const plain = sum(s, k)
      for (const id of ['laser', 'longbarrel', 'foregrip']) expect(sum(s, k + '+' + id), k + ' ' + id).toBeGreaterThan(plain)
      expect(sum(s, k + '+silencer'), k).toBeLessThan(plain)
      // Without anything it is what it always was.
      for (const v of far) expect(guns.roadSure(s, k, v)).toBe(guns.sureOf(s, k, v))
    }
    for (const k of LASTING) for (const id of FITS[k]) for (const v of far) expect(guns.roadSure(s, k + '+' + id, v)).toBeLessThanOrEqual(guns.MOST)
  })
  it('drives the same way and hits more often with more on the gun', () => {
    const drive = (o: any, seed: number) => {
      const s = home(), spec = mods.specOf(o), run = startRun(s, ROADS.bor, false, seed, { aim: (v: number) => guns.roadSure(s, mods.looks(o), v), rate: guns.rateOf(s, o, 0.35), punch: spec.dmg, noisy: spec.quiet ? 5 : 13, hp: 100, max: 100 }), bot = robot({ ...KINDS.good, seed, shoots: true })
      let shots = 99, hit = 0
      for (let i = 0; i < 20000 && run.state === 'run'; i++) { for (const e of stepRun(run, bot(run, shots))) if (e.t === 'shot' || e.t === 'miss') { shots--; hit += +(e.t === 'shot') } run.hp = 100 }
      return [hit, 99 - shots]
    }
    let plain = [0, 0], better = [0, 0]
    for (let seed = 1; seed < 9; seed++) { plain = plain.map((v, i) => v + drive(gun('pistol', 400), seed)[i]); better = better.map((v, i) => v + drive(gun('pistol', 400, 'laser'), seed)[i]) }
    expect(plain[1]).toBeGreaterThan(20)
    expect(better[0] / better[1]).toBeGreaterThan(plain[0] / plain[1])
  })
})

describe('Sever: words about it', () => {
  const file = (name: string) => readFileSync(resolve(__dirname, '../../sever/' + name), 'utf8')
  it('are short, polite and without long dashes', () => {
    for (const name of ['gunshop.js', 'gunview.js', 'gunmods.js', 'kits/gunbits.js']) {
      const lines = file(name).split('\n').map((l) => l.replace(/^\s*\/\/.*$/, '').replace(/\s\/\/ .*$/, '')).join('\n'), words = [...lines.matchAll(/"([^"\n]*[А-Яа-яЁё][^"\n]*)"/g)].map((m) => m[1].replace(/<[^>]*>/g, ''))
      expect(words.length, name).toBeGreaterThan(0)
      for (const w of words) { expect(w.length, w).toBeLessThanOrEqual(48); expect(w, w).not.toMatch(/—|\bты\b|\bтвой\b/i) }
    }
  })
})
