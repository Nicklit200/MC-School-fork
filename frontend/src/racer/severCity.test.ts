import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import { Group } from 'three'
// @ts-ignore: plain JS game module
import { createWorld } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { BUILDS, FOES, ITEMS, RECIPES } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { COLUMNS, SPOTS8 } from '../../sever/city.js'
// @ts-ignore: plain JS game module
import { DID8, GUARD8, SAYS8, X8, Z8, barred, calls, errand, lifts, safe } from '../../sever/mall.js'
// @ts-ignore: plain JS game module
import { DOG, DWELLERS, STALLS, behind } from '../../sever/rooftop.js'
// @ts-ignore: plain JS game module
import { PRINT, ROWS, SHARE, TRADERS, WORTH, amount, deal, dealNo, lackPrints, offers, sold } from '../../sever/market.js'
// @ts-ignore: plain JS game module
import { known } from '../../sever/letters.js'
// @ts-ignore: plain JS game module
import { MOST } from '../../sever/bubble.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// There is no picture in these tests: a canvas that accepts everything is enough to build the places.
// The game paints some of its textures while it loads, so this has to be there first.
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
})

const build = (o: object = {}, arrive = true) => {
  const s = Object.assign(inv.fresh(), { zone: 8 }, o), world = createWorld(new Group(), s, arrive)
  return { s, world, P: world.place, W: world.place.W }
}
const everything = () => { const all = build(); for (const d of all.P.doors) if (!d.free) all.W.openDoor(d, 1, true); all.world.changed(); return all }
const SHOPS = ['Продукты', 'Аптека', 'Инструменты', 'Электроника', 'Ювелирный', 'Автосалон', 'Игрушки', 'Одежда', 'Фудкорт', 'Книги', 'Охотник', 'Спорт', 'Мебель', 'Кинотеатр']

describe('Sever trading city: the place', () => {
  it('starts free, in the open and away from everybody who could see the hero', () => {
    const { s, world, P, W } = build()
    console.log('parts', W.parts, 'faces', P.faces, 'rooms', W.rooms.length, 'doors', P.doors.length, 'finds', P.finds.length, 'spawns', world.spawns.length)
    expect([s.x, s.z]).toEqual(world.start)
    expect(world.blocked(s.x, s.z, 0.3, 'hero', 0)).toBe(false)
    // The car he comes in has room beside him.
    expect(world.blocked(s.x + 4.2, s.z - 0.6, 0.9, 'hero', 0)).toBe(false)
    for (const f of world.spawns) {
      expect(FOES[f.kind], f.kind).toBeTruthy()
      if (!f.l && !P.roomAt(f.x, f.z, 0)) expect(Math.hypot(f.x - s.x, f.z - s.z), f.id).toBeGreaterThan(8)
    }
    // At least twelve shops, every one of them with a name and shelves of its own.
    const rooms = W.rooms.map((R: any) => R.name)
    expect(SHOPS.filter((n) => !rooms.includes(n))).toEqual([])
    expect(SHOPS.length).toBeGreaterThanOrEqual(12)
    for (const n of SHOPS.filter((v) => !['Мебель', 'Кинотеатр', 'Книги'].includes(v))) expect(P.finds.filter((f: any) => f.R?.name === n).length, n).toBeGreaterThan(2)
    // Four of them behind shutters, and dozens before the screens.
    expect(P.doors.filter((d: any) => d.lock === 'shutter')).toHaveLength(4)
    expect(world.spawns.filter((f: any) => f.gaze && !f.l).length).toBeGreaterThan(11)
    expect(world.spawns.filter((f: any) => !f.l && P.roomAt(f.x, f.z, 0)?.name === 'Атриум').length).toBeGreaterThan(20)
    // Nobody at all on the roof.
    expect(world.spawns.filter((f: any) => f.l === 2)).toEqual([])
  })

  it('lets the hero reach every shelf and the zombies every corner once the doors are open', () => {
    const { world, P } = everything()
    const job = world.chase({ x: P.start[0], z: P.start[1], l: 0 }, 900)
    expect(job.work(60000)).toBe(true)
    const free = (x: number, z: number, l: number) => job.maps[l]?.cost({ x, z }) < 1e8 && !world.blocked(x, z, 0.24, 'foe', l)
    // The roof is behind a door only he gets through: there his own way counts.
    const [foot] = world.ends(P.stairs.find((f: any) => f.b === 2), 2), own = (x: number, z: number) => !world.blocked(x, z, 0.26, 'hero', 2) && !!world.path({ ...foot, l: 2 }, { x, z, l: 2 }, 9000, 'hero')
    const ok = (x: number, z: number, l: number) => (l === 2 || P.roomAt(x, z, l)?.name === 'Лестница на крышу' ? !world.blocked(x, z, 0.26, 'hero', l) && (l !== 2 || own(x, z)) : free(x, z, l))
    const near = (f: any) => {
      for (let i = -f.hw - 0.9; i <= f.hw + 0.9; i += 0.15) for (let j = -f.hd - 0.9; j <= f.hd + 0.9; j += 0.15) {
        const R = P.roomAt(f.x + i, f.z + j, f.l)
        if (Math.hypot(Math.max(0, Math.abs(i) - f.hw), Math.max(0, Math.abs(j) - f.hd)) < 0.85 && (R === f.R || (!f.R && R?.bare)) && free(f.x + i, f.z + j, f.l)) return true
      }
      return false
    }
    expect(P.finds.filter((f: any) => !near(f)).map((f: any) => `${f.name} ${f.R?.name} ${f.l} ${(f.x - X8).toFixed(1)} ${(f.z - Z8).toFixed(1)}`)).toEqual([])
    const stands = ({ x, z, l = 0 }: any) => { for (let r = 0; r < 1.3; r += 0.2) for (let a = 0; a < 6.2; a += 0.5) { const X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (ok(X, Z, l) && P.roomAt(X, Z, l) === P.roomAt(x, z, l)) return true } return false }
    expect(world.spawns.filter((f: any) => !stands(f)).map((f: any) => f.id)).toEqual([])
    for (const f of P.stairs) for (const l of [f.a, f.b]) { const [end] = world.ends(f, l); expect(ok(end.x, end.z, l), `stairs ${f.a} ${l}`).toBe(true) }
    // Every room has a corner somebody can stand in.
    for (const R of P.W.rooms) { let has = false; for (let x = R.r[0] + 0.4; x < R.r[2] && !has; x += 0.4) for (let z = R.r[1] + 0.4; z < R.r[3] && !has; z += 0.4) has = ok(x, z, R.l); expect(has, `${R.name} ${R.l}`).toBe(true) }
    // And everything he has to find: spots with a name, and a place before every one of the four tables.
    for (const [k, p] of Object.entries(SPOTS8) as [string, any][]) expect(stands(p), k).toBe(true)
    for (const q of STALLS) expect(stands({ x: X8 + q.x + Math.sin(q.turn) * 1.1, z: Z8 + q.z + Math.cos(q.turn) * 1.1, l: 2 }), q.k).toBe(true)
    // Whoever lives up there stands in nothing, and the dog has a way from one of its places to the next.
    for (const q of [...STALLS.map(behind), ...DWELLERS.filter((v: any) => v.does !== 'sit')]) expect(world.blocked(X8 + q.x, Z8 + q.z, 0.12, 'hero', 2), `${q.x} ${q.z}`).toBe(false)
    DOG.forEach(([x, z]: number[], i: number) => { const [a, b] = DOG[(i + 1) % DOG.length]; for (let t = 0; t <= 1; t += 0.05) expect(world.blocked(X8 + x + (a - x) * t, Z8 + z + (b - z) * t, 0.12, 'hero', 2), `dog ${i} ${t}`).toBe(false) })
  }, 60000)

  it('keeps everybody but him away from the roof, also while the door stands open', () => {
    const { world, P } = everything()
    const job = world.chase({ x: P.start[0], z: P.start[1], l: 0 }, 900)
    job.work(60000)
    expect(P.doors.find((d: any) => d.l === 1 && Math.hypot(d.x - SPOTS8.knock.x, d.z - SPOTS8.knock.z) < 1.2).free).toBe(true)
    expect(job.maps[2]?.cost(SPOTS8.market) ?? 1e9).toBeGreaterThan(1e8)
    expect(world.blocked(SPOTS8.knock.x, Z8 + 7, 0.2, 'foe', 1)).toBe(true)
    expect(world.blocked(SPOTS8.knock.x, Z8 + 7, 0.2, 'hero', 1)).toBe(false)
  }, 60000)

  it('never puts one thing into another, and never lets two share a memory', () => {
    const { world, P, W } = build()
    for (const list of [P.finds, P.doors, world.spawns]) { const ids = list.map((o: any) => o.id); expect(new Set(ids).size).toBe(ids.length); expect(ids.every(Boolean)).toBe(true) }
    // What stands there: no two boxes on the same storey reach far into each other, and none stands in a doorway.
    const boxes = P.finds.filter((f: any) => f.kind && !f.line), hits: string[] = []
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i], b = boxes[j]; if (a.l !== b.l) continue; const u = a.hw + b.hw - Math.abs(a.x - b.x), v = a.hd + b.hd - Math.abs(a.z - b.z); if (u > 0.12 && v > 0.12) hits.push(`${a.name} and ${b.name} at ${(a.x - X8).toFixed(1)} ${(a.z - Z8).toFixed(1)} ${a.l}`) }
    expect(hits).toEqual([])
    for (const d of P.doors) for (const k of [-0.7, 0.7]) { const x = d.x + Math.sin(d.turn) * k, z = d.z + Math.cos(d.turn) * k; let free = false; for (let u = -d.w / 2 + 0.3; u <= d.w / 2 - 0.3; u += 0.1) free ||= !world.blocked(x + Math.cos(d.turn) * u, z - Math.sin(d.turn) * u, 0.26, 'hero', d.l); expect(free, `door ${(d.x - X8).toFixed(1)} ${(d.z - Z8).toFixed(1)} ${d.l}`).toBe(true) }
    // A run of the Storekeeper needs pillars.
    expect(COLUMNS).toHaveLength(5)
    expect(W.parts).toBeLessThan(200)
  })

  it('has a letter for everything that is written there', () => {
    for (const t of ['МЕРИДИАН', 'ПРОДУКТЫ', 'АПТЕКА', 'ИНСТРУМЕНТЫ', 'ТЕХНО', 'ЗОЛОТО', 'АВТОСАЛОН', 'ИГРУШКИ', 'ОДЕЖДА', 'ФУДКОРТ', 'КНИГИ', 'ОХОТНИК', 'СПОРТ', 'МЕБЕЛЬ', 'КИНО', 'ВЕСНА', 'ЦЕНТР', 'ФЕРМА', '-50%', ...STALLS.map((q: any) => q.text)]) expect(known(t), t).toBeTruthy()
  })

  it('says only short things, without a long dash, and every one of its people has a name', () => {
    const all = [...Object.values(SAYS8), ...Object.values(GUARD8), ...(Object.values(TRADERS) as any[]).flatMap((t) => [...t.hello, ...t.done, ...t.idle])] as string[]
    for (const t of all) { expect(t.length, t).toBeLessThanOrEqual(MOST); expect(t).not.toMatch(/[—–]/) }
    for (const k of ['gold', 'gem', 'plan2', 'sabre', 'carbine', 'visor', 'suit', 'gnome', 'flamingo', 'owl']) { expect(ITEMS[k].name.length, k).toBeGreaterThan(3); expect(ITEMS[k].note).not.toMatch(/[—–]/) }
    for (const k of ['gnome', 'flamingo', 'owl']) expect(BUILDS[k].cost).toEqual({ [k]: 1 })
  })
})

describe('Sever trading city: its rules', () => {
  const done = (...k: string[]) => ({ count: Object.fromEntries(k.map((v) => [(DID8 as any)[v], 1])) })
  it('opens one thing after the other', () => {
    expect([barred(done(), 'shutter'), barred(done('power'), 'shutter')]).toEqual(['Роллету поднимет только ток', ''])
    expect([lifts(done()), lifts(done('power'))]).toEqual(['Подъёмник без питания', ''])
    expect([safe(done('power')), safe(done('power', 'boss'))]).toEqual(['Ключ от сейфа у Кладовщика', ''])
    // The line of the story, step by step, in whatever order he does it.
    expect(errand(done())).toBeNull()
    const step = (...k: string[]) => errand(done('call', ...k))?.id ?? null
    expect([step(), step('power'), step('power', 'boss'), step('power', 'boss', 'plan'), step('power', 'boss', 'plan', 'roof'), step('power', 'boss', 'plan', 'roof', 'home'), step('roof')]).toEqual(['go', 'boss', 'plan', 'roof', 'home', null, 'go'])
    // It begins as soon as the car runs, and only once.
    const parts = { bigwheel: 1, v8: 1, radiator: 1, gearbox: 1, pump: 1, battery: 1 }
    expect([calls({ count: {} }), calls({ count: {}, grom: { on: { v8: 1 } } }), calls({ count: {}, grom: { on: parts } }), calls({ count: { 'call:city': 1 }, grom: { on: parts } })]).toEqual([false, false, true, false])
  })
})

describe('Sever trading city: the market on its roof', () => {
  const shopper = (o: object = {}) => { const s = Object.assign(inv.fresh(), { zone: 8, trips: 7, places: {}, folk: { gunsmith: { x: 0, z: 0 } } }, o); s.gear.back = { k: 'bigpack', n: 1 }; s.bag = Array(35).fill(null); return s }
  const keys = Object.keys(TRADERS)

  it('knows a value for everything it touches, and nothing is worth more than what it is made of', () => {
    for (const k of keys) for (const v of [...TRADERS[k].takes, ...TRADERS[k].gives.map((q: any) => q[0])]) if (v !== PRINT) { expect(ITEMS[v], v).toBeTruthy(); expect(WORTH[v], v).toBeGreaterThan(0) }
    for (const [k, r] of Object.entries(RECIPES) as [string, any][]) {
      if (!WORTH[k]) continue
      const cost = Object.entries(r.cost).map(([i, n]) => { expect(WORTH[i], `${i} for ${k}`).toBeGreaterThan(0); return WORTH[i] * (n as number) }).reduce((a, b) => a + b, 0)
      expect(WORTH[k] * (r.n || 1), k).toBeLessThanOrEqual(cost + 1e-9)
    }
  })

  it('never gives more than it takes, so whoever goes round in circles gets less every time', () => {
    const best: Record<string, Record<string, number>> = {}
    for (let trips = 0; trips < 400; trips++) for (const k of keys) {
      const list = offers(shopper({ trips }), k)
      expect(list, `${k} ${trips}`).toHaveLength(ROWS)
      expect(new Set(list.map((o: any) => o.give)).size).toBe(ROWS)
      for (const o of list) {
        expect([Number.isInteger(o.n), o.n > 0, o.m > 0, o.left > 0, o.take !== o.give]).toEqual([true, true, true, true, true])
        expect(o.n).toBeLessThanOrEqual(ITEMS[o.take].max || 1)
        if (o.give === PRINT) continue
        const share = (WORTH[o.give] * o.m) / (WORTH[o.take] * o.n)
        expect(share, `${trips} ${o.n} ${o.take} for ${o.m} ${o.give}`).toBeLessThanOrEqual(SHARE + 1e-9)
        expect(share).toBeGreaterThan(0.6)
        const row = (best[o.take] ??= {}); row[o.give] = Math.max(row[o.give] || 0, o.m / o.n)
      }
    }
    // The best rates of four hundred outings taken together, and everything he can make himself at once: no way round brings a gain.
    const names = [...new Set([...Object.keys(best), ...Object.values(best).flatMap((r) => Object.keys(r))])], rate = (a: string, b: string) => best[a]?.[b] || 0
    let have = Object.fromEntries(names.map((a) => [a, 1 / WORTH[a]])), top = 1
    for (let round = 0; round < 6; round++) { const next = Object.fromEntries(names.map((b) => [b, Math.max(...names.map((a) => have[a] * rate(a, b)))])); const now = Math.max(...names.map((a) => next[a] * WORTH[a])); expect(now).toBeLessThan(top); top = now; have = next }
    expect(top).toBeLessThan(0.4)
  })

  it('has the same on its tables after a new start of the page, and something else on the next outing', () => {
    const s = shopper(), text = (q: any) => JSON.stringify(keys.map((k) => offers(q, k)))
    expect(text(JSON.parse(JSON.stringify(s)))).toBe(text(s))
    const many = Array.from({ length: 12 }, (_, i) => text(shopper({ trips: 50 + i })))
    expect(new Set(many).size).toBe(12)
    // The armourer always has something for the hand and something to wear, and he takes nothing but gold and stones.
    for (let trips = 0; trips < 60; trips++) { const [a, b] = offers(shopper({ trips }), 'arms'); expect(ITEMS[a.give].slot).toMatch(/weapon|gun/); expect(ITEMS[b.give].def).toBeGreaterThan(0) }
    for (let trips = 0; trips < 60; trips++) for (const o of offers(shopper({ trips }), 'arms')) expect(['gold', 'gem']).toContain(o.take)
  })

  it('trades with one tap: what it costs goes, what he gets comes, and some day the table is empty', () => {
    const s = shopper(), o = offers(s, 'food')[0]
    expect(dealNo(s, o)).toBe('Не хватает: ' + ITEMS[o.take].name.toLowerCase())
    expect(deal(s, 'food', 0)).toBeNull()
    inv.give(s, o.take, o.n * (o.left + 1))
    for (let i = 0; i < o.stock; i++) { expect(dealNo(s, offers(s, 'food')[0])).toBe(''); expect(deal(s, 'food', 0)).toBeTruthy(); expect(inv.count(s, o.give)).toBe(o.m * (i + 1)) }
    expect(inv.count(s, o.take)).toBe(o.n)
    expect([offers(s, 'food')[0].left, dealNo(s, offers(s, 'food')[0])]).toEqual([0, 'Больше нет'])
    expect(deal(s, 'food', 0)).toBeNull()
    // It is written down, and on the next outing there is something again.
    expect(JSON.parse(JSON.stringify(s.places[8].market))).toEqual({ of: 7, sold: { ['food:' + o.give]: o.stock } })
    s.trips++
    expect(sold(s)).toEqual({})
    expect(offers(s, 'food').every((v: any) => v.left > 0)).toBe(true)
  })

  it('never loses anything: with a full bag nothing is taken', () => {
    const trips = Array.from({ length: 200 }, (_, i) => i).find((i) => offers(shopper({ trips: i }), 'arms')[0].take === 'gold')!, s = shopper({ trips }), o = offers(s, 'arms')[0]
    s.bag = Array(35).fill(null).map(() => ({ k: 'stone', n: 20 }))
    s.bag[0] = { k: 'gold', n: 10 }; s.bag[1] = { k: 'gold', n: 10 }
    // The gold it costs would leave a place for it only if a whole stack went.
    const before = JSON.stringify(s.bag), room = o.n === 10 || o.n === 20
    expect(dealNo(s, o)).toBe(room ? '' : 'Рюкзак полон')
    if (!room) { expect(deal(s, 'arms', 0)).toBeNull(); expect(JSON.stringify(s.bag)).toBe(before) }
    // A new weapon is a new one.
    s.bag[5] = null
    const got = deal(s, 'arms', 0), thing = s.bag.find((v: any) => v?.k === got.give)
    expect(thing).toEqual(inv.make(got.give))
  })

  it('sells a blueprint only to somebody who still lacks one, the simplest first', () => {
    const with1 = (o: object) => Array.from({ length: 300 }, (_, i) => offers(shopper({ trips: i, ...o }), 'maps')).flat().filter((o: any) => o.give === PRINT).length
    const all = { shotgun: 1, crossbow: 1, rifle: 1, smg: 1, minigun: 1 }, few = { shotgun: 1, crossbow: 1 }
    expect(with1({ plans: all })).toBe(0)
    expect(with1({ plans: few })).toBeGreaterThan(40)
    const trips = Array.from({ length: 300 }, (_, i) => i).find((i) => offers(shopper({ trips: i, plans: { ...few } }), 'maps').some((o: any) => o.give === PRINT))!, s = shopper({ trips, plans: { ...few } }), i = offers(s, 'maps').findIndex((o: any) => o.give === PRINT), o = offers(s, 'maps')[i]
    inv.give(s, o.take, o.n)
    expect(deal(s, 'maps', i)).toBeTruthy()
    expect([s.plans, lackPrints(s)]).toEqual([{ ...few, rifle: 1 }, ['smg', 'minigun']])
    // The rest of the table is what it was.
    expect(offers(s, 'maps').map((v: any) => v.give)).toEqual(offers(shopper({ trips, plans: { ...few } }), 'maps').map((v: any) => v.give))
    expect(offers(s, 'maps')[i].left).toBe(0)
  })

  it('counts out no silly heaps: nobody takes a ruby for a pumpkin', () => {
    expect(amount('gem', 'gourd', 3)).toBe(0)
    expect(amount('nails', 'stew', 4)).toBe(0)
    expect(amount('bolts', 'stew', 2)).toBe(11)
  })
})
