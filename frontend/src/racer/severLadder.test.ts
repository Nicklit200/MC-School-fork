import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import { Group } from 'three'
// @ts-ignore: plain JS game module
import * as data from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { createWorld } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { lacking } from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import { RUNS } from '../../sever/roads.js'
// @ts-ignore: plain JS game module
import { FRAME, NEWS, WHY, NEAR as WRECKS, PARTS as RARE, RANGE, SMALL as SCRAPS, WRECK, afar, chance, depart, farOf, lack, loot, news } from '../../sever/cycle.js'
// @ts-ignore: plain JS game module
import { BOXES, PLACES } from '../../sever/boxes.js'
// @ts-ignore: plain JS game module
import { NODES as KNOTS, SMALL, total } from '../../sever/nodes.js'
// @ts-ignore: plain JS game module
import { RED, carries, haul, tableOf } from '../../sever/haul.js'
// @ts-ignore: plain JS game module
import { deal, fill, forget, remember } from '../../sever/finds.js'
// @ts-ignore: plain JS game module
import { LANDS, setOut } from '../../sever/wild.js'
// @ts-ignore: plain JS game module
import { KINDS as EVENTS } from '../../sever/events.js'
// @ts-ignore: plain JS game module
import { POOLS } from '../../sever/loot.js'
// @ts-ignore: plain JS game module
import { GUESTS, bag, knockAt, thanks } from '../../sever/knock.js'
// @ts-ignore: plain JS game module
import { boxesIn, roomsIn } from '../../sever/rooms.js'
// @ts-ignore: plain JS game module
import { WORDS, line, draw as seats } from '../../sever/people.js'
// @ts-ignore: plain JS game module
import { LIE } from '../../sever/wheels.js'
// @ts-ignore: plain JS game module
import * as strip from '../../sever/strip.js'
// @ts-ignore: plain JS game module
import * as rig from '../../sever/rig.js'
// @ts-ignore: plain JS game module
import { PARTS as ROOMS, START, aimOf, levelOf as levelIn, rise, stations } from '../../sever/estate.js'
// @ts-ignore: plain JS game module
import { LOADS, ROOM, SMALL as FINE } from '../../sever/forage.js'
// @ts-ignore: plain JS game module
import { CROPS } from '../../sever/field.js'
// @ts-ignore: plain JS game module
import { PLANS, chance as sheet, learn, seek } from '../../sever/prints.js'
// @ts-ignore: plain JS game module
import { lies } from '../../sever/village.js'
// @ts-ignore: plain JS game module
import * as vault from '../../sever/vault.js'
// @ts-ignore: plain JS game module
import * as mall from '../../sever/mall.js'
// @ts-ignore: plain JS game module
import * as flight from '../../sever/flight.js'
// @ts-ignore: plain JS game module
import { PRINT, TRADERS, amount } from '../../sever/market.js'
// @ts-ignore: plain JS game module
import { SPOTS as UNDER } from '../../sever/bunker.js'
// @ts-ignore: plain JS game module
import { SPOTS8 } from '../../sever/city.js'
// @ts-ignore: plain JS game module
import { SPOTS12 } from '../../sever/airfield.js'
// @ts-ignore: plain JS game module
import * as outfit from '../../sever/outfit.js'
// @ts-ignore: plain JS game module
import * as grom from '../../sever/grom.js'
// @ts-ignore: plain JS game module
import { CARE, IDS as MODS } from '../../sever/gunmods.js'

// The machine of the checks is a slow one: a long walk in a test may take its time.
vi.setConfig({ testTimeout: 90000, hookTimeout: 90000 })

// There is no picture in these tests: a canvas that accepts everything is enough to build the places.
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
})

// He begins with empty hands, and somebody walks through the whole game for him: what opens the places, what lies, grows, is dug there and falls
// out of whose pockets, what tool, door, bench, room, blueprint and neighbour it takes, every part of every vehicle, every task of the story. All
// of it comes out of the tables and out of the drawings of the game itself. He takes whatever he can get, then looks again, until nothing new comes
// any more. What is left then he never gets: it lies nowhere, or behind a door whose key lies behind the same door.
const { BUILDS, FOES, FOLK, ITEMS, NODES, RECIPES, SPOT, STEPS, CHAPTERS, ZONES } = data as Record<string, any>
// What only game.js knows: where its golden mark leads, and how good a box is when it comes to blueprints. These lines are taken out of it as they stand.
const page = (name: string) => readFileSync(resolve(__dirname, '../../sever/' + name), 'utf8')
function own(name: string, lines: string[], give: string, by: Record<string, unknown> = {}) {
  const all = page(name).split('\n'), code = lines.map((q) => { const l = all.find((v) => v.startsWith(q)); if (!l) throw new Error(name + ' has no line any more that begins with ' + q); return l })
  return new Function(...Object.keys(by), code.join('\n') + '\nreturn ' + give)(...Object.values(by))
}
const { SOURCE, CHESTS, secret } = own('game.js', ['const HOME = ', 'SOURCE.wheel = ', 'SOURCE.bikeframe = ', 'for (const k of SMALL)', 'const CHESTS = ', 'const secret = '], '{ SOURCE, CHESTS, secret }', { ZONES, FROM: data.FROM, SMALL }) as { SOURCE: Record<string, string[]>, CHESTS: Record<string, number>, secret: (f: any) => number }
// The mark itself, for somebody who is nowhere near and gets to these places.
const mark = (k: string, inReach: (v: string) => boolean, built: (s: object, t: string) => boolean) => own('game.js', ['const sourceOf = '], 'sourceOf', { SOURCE, CROPS, s: {}, isHere: () => false, inReach, built, firstLock: () => null, placeOf: (v: string) => +v.split(':')[1] || 0 })(k) as string
const FROM_START = 'с самого начала'
type Way = { by: string, needs: string[] }
type Chart = Map<string, Way[]>
type Got = Map<string, { n: number, way: Way }>
const dice = (seed: number) => { let n = seed; return () => (n = (n * 16807) % 2147483647) / 2147483647 }
const low = (t: string) => t.replace(/^[А-ЯЁ](?![А-ЯЁ])/, (v) => v.toLowerCase())

// ---------- what stands in the places, as the game draws them ----------
// keys: which locks are between him and a room, every way in that is not longer than another one. R: nothing under the open sky.
type View = { zone: number, event: string, w: any, s: any, W: any, keys: (R: any) => string[][] }
function view(zone: number, event = ''): View {
  // Somebody who digs lives with him, or he would not see the titanium. Nobody has been heard anywhere.
  const s = Object.assign(inv.fresh(), { zone, trips: 5, time: 1e5, folk: { smelter: { x: 0, z: 0 } }, count: { ['zone:' + zone]: 1, 'get:chip': 3 } }) as any
  if (event) setOut(s, zone, dice(zone * 31 + event.length), event)
  const w = createWorld(new Group(), s, true), W = w.place?.W || { rooms: [], doors: [], stairs: [], marks: w.objects.filter((o: any) => o.t === 'booth') }
  return { zone, event, w, s, W, keys: locks(W) }
}
function locks(W: any) {
  const ways = new Map<any, string[][]>([[null, [[]]]]), todo: [any, string[]][] = [[null, []]], next: [any, any, string][] = []
  for (const d of W.doors) next.push([d.a || null, d.b || null, d.lock || ''])
  for (const R of W.rooms) { if (R.bare) next.push([null, R, '']); for (const q of R.next) next.push([R, q, '']) }
  for (const f of W.stairs) { const [a, b] = [f.a, f.b].map((l: number) => W.roomAt(f.x0 + f.dx * f.run * 0.5, f.z0 + f.dz * f.run * 0.5, l)); next.push([a, b, '']) }
  while (todo.length) {
    const [at, had] = todo.pop()!
    for (const [a, b, lock] of next) {
      if (a !== at && b !== at) continue
      const to = a === at ? b : a, now = lock && !had.includes(lock) ? [...had, lock].sort() : had, all = ways.get(to) || []
      // Somebody who needs less for the same room has been there already.
      if (all.some((v) => v.every((k) => now.includes(k)))) continue
      ways.set(to, [...all.filter((v) => !now.every((k) => v.includes(k))), now])
      todo.push([to, now])
    }
  }
  return (R: any) => (ways.get(R || null) || []).map((v) => v.map((k) => 'door:' + k))
}
const room = (v: View, at: any) => v.keys(v.W.roomAt?.(at.x, at.z, at.l || 0))
let views: View[] = [], happened: View[] = []
beforeAll(() => {
  views = ZONES.map((_: unknown, zone: number) => view(zone))
  happened = Object.entries(EVENTS as Record<string, any>).flatMap(([k, v]) => v.zones.map((zone: number) => view(zone, k)))
})
const tierOf = (f: any) => Math.max(f.kind.tier ?? 0, f.R?.tier || 0, f.kind.lock === 'safe' ? 1 : 0)
// What can be in anybody's pockets: what is said of his kind, and what anyone may have.
const purses = new Map<string, string[]>()
function purse(kind: string) {
  if (!purses.has(kind)) {
    const r = dice(kind.length * 97 + 5), s = Object.assign(inv.fresh(), { zone: 1 }), all = new Set<string>(Object.keys(FOES[kind].loot || {}))
    for (let i = 0; i < 2500; i++) for (const o of carries(s, FOES[kind], new Set(), r)) if (o) all.add(o.k)
    purses.set(kind, [...all])
  }
  return purses.get(kind)!
}

// ---------- what one outing brings ----------
// The same place again and again, with his own door in between, thrown by the dice of the game: whose boxes stand there, what has happened in the
// wood, what is on the shelves and when they are full again, who knocks, what is in the pockets. He opens whatever he has a key for and picks the
// pockets of a dozen of the dead. keys: what he needs for it besides being there, one of these sets is enough. OUTING: so many seconds of play from
// one to the next.
type Lot = { trip: number, n: number, by: string, keys: string[][] }
const TRIPS = 160, OUTING = 900, DOZEN = 12, outings: Map<string, Lot[]>[] = [], papers: { worth: number, keys: string[][] }[][][] = []
function goOut(zone: number) {
  const r = dice(zone * 7919 + 11), v = views[zone], wild = !!LANDS[zone], open = Object.fromEntries((RUNS as any[]).map((q) => [q.id, { open: true }])), out = new Map<string, Lot[]>()
  const s = Object.assign(inv.fresh(), { step: STEPS.length, roads: open, time: 1e5 }) as any
  for (let trip = 0; trip < TRIPS; trip++) {
    s.zone = 0; setOut(s, 0, r); s.trips++; s.time += OUTING; s.zone = zone; setOut(s, zone, r)
    const put = (k: string, n: number, by: string, keys: string[][] = [[]]) => { if (!(n > 0) || !keys.length) return; out.set(k, [...(out.get(k) || []), { trip, n, by, keys }]); s.count['get:' + k] = (s.count['get:' + k] || 0) + n }
    const sheets = ((papers[zone] ??= [])[trip] = [] as { worth: number, keys: string[][] }[]), paper = (worth: number, keys: string[][] = [[]]) => { if (worth && keys.length) sheets.push({ worth, keys }) }
    const here = wild && s.wild.event ? happened.find((q) => q.zone === zone && q.event === s.wild.event)! : v, { W } = here, odd = new Set<string>()
    for (const o of v.w.objects) if (o.node) { const { name, tool, gives: [k, n, more = 0] } = NODES[o.t]; put(k, n + (r() < more ? 1 : 0), name, [[...(tool ? ['tool:' + tool] : []), ...(o.t === 'titan' ? ['who:smelter'] : [])]]) }
    if (W.finds) {
      W.state = s
      forget(s.places[zone] ??= {}, s.time)
      for (const f of W.finds) { f.list = null; f.at = new Map() }
      deal(W)
      for (const k of W.deal?.held.keys() || []) odd.add(k)
      for (const f of W.finds) if (!f.piece) {
        if (!s.places[zone].loot?.[f.id]) paper(Math.max(secret(f), f.o.print || 0), doorsTo(here, f))
        for (const o of fill(W, f)) if (o) put(o.k, o.n, calls(here, f), doorsTo(here, f))
        // He takes all of it. So it is as long empty as the game says.
        f.list = f.list.map(() => null)
        remember(W, f)
      }
    }
    const many = (t: string) => v.w.objects.filter((o: any) => o.t === t).length, h = haul(s, zone, PLACES[zone].n || many('crate'), many('cache'), W.deal)
    h.boxes.forEach(() => paper(CHESTS.crate)); h.reds.forEach(() => paper(CHESTS.cache))
    for (const b of h.boxes) for (const o of b.list) if (o) put(o.k, o.n, o.k === b.gift ? GIFT : 'ящики')
    for (const l of h.reds) for (const o of l) if (o) put(o.k, o.n, 'красные ящики')
    for (const k of h.odd) odd.add(k)
    for (const K of knockAt(s, zone, here.event || zone === 3 ? boxesIn(W.marks || []) : [], r)) { const keys = [K.lock === 'bar' ? ['door:bar'] : []]; if (K.what === 'left') paper(CHESTS.pouch, keys); if (K.what === 'left') for (const [k, n] of bag(zone, r, [...odd])) put(k, n, 'за дверью, где стучат', keys); else if (K.what === 'guest') for (const [k, n] of thanks(s, K.face, r).gives || []) put(k, n, 'подарок спасённого', keys) }
    s.signs = []
    const dead = [...v.w.spawns, ...(here === v ? [] : here.w.spawns.slice(v.w.spawns.length))]
    for (let i = 0; i < DOZEN && dead.length; i++) { const [f] = dead.splice(Math.floor(r() * dead.length), 1); for (const o of carries(s, FOES[f.kind], odd, r)) if (o) put(o.k, o.n, 'карманы: ' + low(FOES[f.kind].name), W.roomAt ? here.keys(W.roomAt(f.x, f.z, f.l || 0)) : [[]]) }
    for (const q of W.cars || []) if (strip.can({ zone }, carOf(q))) for (const [k, n] of Object.entries(strip.sum(carOf(q), 1 + Math.floor(r() * 1e9)) as Record<string, number>)) put(k, n, 'разобрать машину', [['thing:wrench']])
  }
  return out
}
const GIFT = 'редкая находка в ящике', carOf = (q: any) => ({ ...q, kind: q.o.kind, id: 'x' })
const calls = (v: View, f: any) => (v.event ? EVENTS[v.event].name : f.R ? f.name + ' (' + f.R.name + ')' : f.name), doorsTo = (v: View, f: any) => v.keys(f.R).map((q) => (f.lock && !q.includes('door:' + f.lock) ? [...q, 'door:' + f.lock] : q))
beforeAll(() => { ZONES.forEach((_: unknown, zone: number) => { if (zone) outings[zone] = goOut(zone) }) })
type Had = (id: string) => boolean
// How many of a thing every one of the outings brings, with what he can do by then.
function each(zone: number, k: string, had: Had) { const per = Array(TRIPS).fill(0) as number[]; for (const o of outings[zone].get(k) || []) if (o.keys.some((q) => q.every(had))) per[o.trip] += o.n; return per }
const mean = (per: number[]) => per.reduce((a, n) => a + n, 0) / per.length
// What most of it comes out of there, and the second as well if it gives half as much: that is what a hint should name.
function mostly(zone: number, k: string, had: Had) {
  const from: Record<string, number> = {}
  for (const o of outings[zone].get(k) || []) if (o.keys.some((q) => q.every(had))) from[o.by] = (from[o.by] || 0) + o.n
  const all = Object.entries(from).sort((a, b) => b[1] - a[1])
  return all.filter(([, n], i) => i < 2 && n * 2 >= all[0][1]).map(([by]) => low(by)).join(', ')
}
// So many outings until he has n of it, whenever he begins.
const wait = (per: number[], n: number) => { if (!per.some(Boolean)) return Infinity; let all = 0; for (let i = 0; i < per.length; i++) for (let left = n, j = i; left > 0; j++, all++) left -= per[j % per.length]; return all / per.length }
// What he can count on in a place: at least one in ten outings, all the ways there together, and the keys that takes. Everything rarer is luck.
const STEADY = 0.1
function steady(zone: number) {
  const out: { k: string, by: string, keys: string[], n: number }[] = []
  for (const [k, lots] of outings[zone]) {
    const sets = [...new Map(lots.flatMap((o) => o.keys).map((q) => [q.join(), q])).values()].sort((a, b) => a.length - b.length), fine: [string[], number][] = []
    for (const q of sets) {
      const n = mean(each(zone, k, (d) => q.includes(d)))
      // Another key is worth a way of its own only when it brings him twice as much.
      if (n < STEADY || fine.some(([v, m]) => v.every((d) => q.includes(d)) && n < m * 2)) continue
      const from: Record<string, number> = {}
      for (const o of lots) if (o.keys.some((v) => v.every((d) => q.includes(d)))) from[o.by] = (from[o.by] || 0) + o.n
      fine.push([q, n])
      out.push({ k, by: Object.entries(from).sort((a, b) => b[1] - a[1])[0][0], keys: q, n })
    }
  }
  return out.sort((a, b) => b.n - a.n)
}

// ---------- the chart: everything there is, and every way to it ----------
// "thing:piston", "place:4", "free:bor", "ride:moto", "part:moto:block", "room:garage:2", "at:furnace:1", "who:mechanic", "print:smg", "door:bar",
// "did:7:power", "make:axe", "foe:deer", "step:12". needs: all of them at once.
const things = (cost: object) => Object.keys(cost).map((k) => 'thing:' + k)
const RIDES = { bike: ['велосипеда', 'велосипеде'], moto: ['мотоцикла', 'мотоцикле'], grom: ['«Грома»', '«Громе»'] } as Record<string, string[]>
const STATION = (t: string) => low(BUILDS[t]?.name || data.LOOSE[t] || t)
// sure: only what he can count on, no stroke of luck.
function chart(sure = false): Chart {
  const c: Chart = new Map(), add = (id: string, by: string, ...needs: string[]) => { const l = c.get(id) || []; if (!l.some((v) => v.needs.join() === needs.join())) l.push({ by, needs }); c.set(id, l) }
  const thing = (k: string, by: string, ...needs: string[]) => { if (!ITEMS[k]) throw new Error('Nobody knows the thing ' + k); add('thing:' + k, by, ...needs) }

  // What he has when he wakes up, and what lies in the box where the path comes out of the fog.
  const s0 = inv.fresh() as any
  add('place:0', FROM_START)
  for (const o of [...s0.truck, ...s0.chest, ...Object.values(s0.gear)] as any[]) if (o) thing(o.k, FROM_START)
  for (const o of s0.gift) if (o) thing(o.k, 'ящик у тропы', 'place:1')
  for (const [k, v] of Object.entries(ITEMS as Record<string, any>)) if (v.slot === 'gun') add('gun', v.name, 'thing:' + k)

  // The roads. Where one is not free yet an engine burns petrol. On foot he needs something to shoot with to free it, in the saddle nothing.
  for (const r of RUNS as any[]) for (const by of ['', ...Object.keys(RANGE).reverse()]) {
    if (by ? RANGE[by] < farOf(r.to) : farOf(r.to)) continue
    const ride = by ? ['ride:' + by, ...(by === 'bike' ? [] : ['thing:fuel'])] : []
    add('place:' + r.to, by ? 'на ' + RIDES[by][1] : 'пешком', 'place:' + r.from, ...(r.after ? ['free:' + r.after] : []), ...ride)
    add('free:' + r.id, by ? 'на ' + RIDES[by][1] : 'пешком', 'place:' + r.to, ...ride, ...(by ? [] : ['gun']))
  }

  // Doors and locks. Whatever has rules of its own is asked what it waits for: everything is done, only this one thing not.
  for (const k of inv.KIN.lock) add('tool:lock', ITEMS[k].name, 'thing:' + k)
  add('tool:lock', ITEMS.cutter.name, 'thing:cutter', 'thing:disc')
  for (const k of ['axe', 'pick']) for (const t of inv.KIN[k]) add('tool:' + k, ITEMS[t].name, 'thing:' + t)
  for (let n = 1; n <= data.RANKS; n++) add('skill:lock:' + n, 'опыт')
  for (const k of inv.KIN.lock) add('door:bar', ITEMS[k].name, 'thing:' + k)
  add('door:saw', ITEMS.cutter.name, 'thing:cutter', 'thing:disc', 'skill:lock:' + data.HEAVY)
  add('door:safe', 'навык', 'skill:lock:' + data.SAFES)
  add('door:latch', 'рукой'); add('door:guard8', 'постучать'); add('door:yard', 'открывают изнутри', 'place:5', 'who:any')
  const bars = (no: (s: any) => string, DID: Record<string, string>) => Object.keys(DID).filter((k) => no({ count: Object.fromEntries(Object.entries(DID).filter(([q]) => q !== k).map(([, v]) => [v, 1])) }))
  for (const lock of ['blue', 'red', 'vault']) add('door:' + lock, 'бункер', ...bars((s) => vault.barred(s, lock), vault.DID).map((k) => 'did:7:' + k))
  add('door:guard', 'их открывает Комендант', 'did:7:boss')
  add('door:shutter', 'ток', ...bars((s) => mall.barred(s, 'shutter'), mall.DID8).map((k) => 'did:8:' + k))
  for (const lock of flight.LOCKS) add('door:' + lock, 'аэродром', ...bars((s) => flight.barred(s, lock), flight.DID12).map((k) => 'did:12:' + k))

  // What lies, grows and walks about in the places.
  for (const v of [...views, ...happened]) {
    const here = 'place:' + v.zone
    if (!v.event) for (const o of v.w.objects) if (o.node) { const { name, tool, gives } = NODES[o.t], needs = [here, ...(tool ? ['tool:' + tool] : []), ...(o.t === 'titan' ? ['who:smelter'] : [])]; add('node:' + o.t, name, ...needs); if (!sure || !v.zone) thing(gives[0], name, ...needs) }
    for (const f of v.w.spawns) for (const keys of v.W.roomAt ? v.keys(v.W.roomAt(f.x, f.z, f.l || 0)) : [[]]) { add('foe:' + f.kind, FOES[f.kind].name, here, ...keys); if (!sure) for (const k of purse(f.kind)) thing(k, 'карманы: ' + low(FOES[f.kind].name), here, ...keys) }
    if (sure) continue
    for (const f of v.W.finds || []) if (!f.piece) for (const k of new Set<string>([...Object.keys(f.sure), ...POOLS[f.pool].items.filter((q: any) => tierOf(f) >= (q[4] || 0)).map((q: any) => q[0])])) for (const keys of doorsTo(v, f)) thing(k, calls(v, f), here, ...keys)
    // Somebody knocks at a door from inside: his things, or what a stranger gives.
    const r = dice(v.zone + 3)
    if ((v.event || v.zone === 3 ? boxesIn(v.W.marks || []) : roomsIn(v.zone)).length) { for (let i = 0; i < 250; i++) for (const [k] of bag(v.zone, r)) thing(k, 'за дверью, где стучат', here, 'door:bar'); for (const g of Object.values(GUESTS as Record<string, any>)) for (const [k] of g.gives || g.or) thing(k, 'подарок спасённого', here, 'door:bar') }
    const cars = (v.W.cars || []).filter((q: any) => strip.can({ zone: v.zone }, carOf(q)))
    for (let i = 0; cars.length && i < 300; i++) for (const k of Object.keys(strip.sum(carOf(cars[i % cars.length]), 1 + i * 7919))) thing(k, 'разобрать машину', here, 'thing:wrench')
  }
  // The boxes outside: what the table of a place says, what its owners have, its small parts, and the one thing nobody expects.
  if (!sure) for (const zone of Object.keys(PLACES).map(Number)) {
    const p = PLACES[zone], here = 'place:' + zone, open = { roads: Object.fromEntries((RUNS as any[]).map((r) => [r.id, { open: true }])) }
    for (const more of [{}, open]) for (const k of Object.keys(tableOf(Object.assign(inv.fresh(), more), zone))) thing(k, 'ящики', here)
    for (const k of [...Object.keys(p.parts), ...Object.keys(p.odd || {})]) thing(k, 'ящики', here)
    if (p.n) for (const b of p.kinds) for (const [k] of BOXES[b].has || []) thing(k, 'ящики', here)
    if (zone === 3) for (const [k] of [...RED.items, ['chip']]) thing(k, 'красные ящики', here)
    for (const [k] of p.gift) thing(k, GIFT, here)
  }
  if (!sure) for (const [k, v] of Object.entries(LIE as Record<string, any>)) thing(k, 'большая удача', 'place:' + v.zone)
  // What lies somewhere once and for certain is no luck either.
  if (sure) for (const v of views) for (const f of v.W.finds || []) if (f.once) for (const k of Object.keys(f.sure)) for (const keys of doorsTo(v, f)) thing(k, calls(v, f), 'place:' + v.zone, ...keys)
  if (sure) outings.forEach((_, zone) => { for (const { k, by, keys } of steady(zone)) thing(k, by, 'place:' + zone, ...keys) })
  // The old bicycles: he looks for them from his first bench on, and the frame comes first.
  for (const zone of WRECKS) for (const k of [...RARE, ...SCRAPS]) if (k !== FRAME || zone === 1) thing(k, low(WRECK), 'place:' + zone, 'at:bench:1', ...(k === FRAME ? [] : ['thing:' + FRAME]))

  // The rooms of his house, the stations they bring, and how good those are.
  for (const [id, p] of Object.entries(ROOMS as Record<string, any>)) p.levels.forEach((l: any, i: number) => {
    const own = 'room:' + id + ':' + (i + 1)
    add(own, 'строят дома', ...(i ? ['room:' + id + ':' + i] : []), ...(l.at ? ['at:' + l.at + ':1'] : []), ...(l.who ? ['who:' + l.who] : []), ...(l.town ? ['town'] : []), ...things(l.cost))
    const e = { ...START, [id]: i + 1 }, s = { ...inv.fresh(), estate: e, home: { t: 'house', grade: 0 } } as any
    s.built = stations(s, e).map((b: any) => ({ ...b }))
    for (const t of new Set<string>([...s.built.map((b: any) => b.t), ...Object.keys(data.STANDS)])) if (inv.built(s, t)) for (let n = inv.levelOf(s, t); n; n--) add('at:' + t + ':' + n, l.name, own)
  })
  add('at:stove:1', 'стоит в доме')
  // What is made: with bare hands, at a station, and what only its master makes on order.
  for (const [k, r] of Object.entries(RECIPES as Record<string, any>)) for (const t of new Set([r.at, r.also || r.at])) {
    const needs = [...(t ? ['at:' + t + ':' + (r.lvl || 1)] : []), ...(r.who ? ['who:' + r.who] : []), ...(PLANS[k] ? ['print:' + k] : []), ...things(r.cost)], by = t ? 'делают: ' + STATION(t) : 'делают руками'
    add('make:' + k, by, ...needs); thing(k, by, ...needs)
  }
  thing('roast', 'жарят на костре', 'thing:meat', 'thing:log')
  for (const k of Object.keys(CROPS)) thing(k, 'своя грядка', 'at:field:1', 'thing:seeds')
  thing('egg', 'свой курятник', 'at:coop:1')
  thing('water', 'свой насос', 'room:house:2')
  for (const k of data.ORES) thing(k, 'своя шахта', 'at:mine:1', 'who:' + BUILDS.mine.hands)

  // Blueprints: in the boxes and safes of these places, or from the old man on the roof.
  for (const [k, p] of Object.entries(PLANS as Record<string, any>)) for (const zone of p.from) add('print:' + k, 'ящики и сейфы', 'place:' + zone)
  // Those who live with him: what each has with him, what he gives, makes by himself, and goes out for once his room is large enough.
  for (const [who, p] of Object.entries(FOLK as Record<string, any>)) {
    for (const [k] of [...p.gifts, ...(p.brings || [])]) thing(k, p.name + ', ' + p.job + ', дарит', 'who:' + who)
    thing(p.own[0], p.name + ', ' + p.job + ', отдаёт своё', 'who:' + who)
    for (const [k, v] of Object.entries(FINE as Record<string, any>)) if (v.who === who) thing(k, p.name + ', ' + p.job + ', делает сам', 'who:' + who, 'room:' + ROOM[who][0].join(':'), ...things(v.cost))
    for (const load of LOADS[who]) for (const k of Object.keys(load)) if (k !== 'part') thing(k, p.name + ', ' + p.job + ', приносит', 'who:' + who, 'room:' + ROOM[who][1].join(':'))
    add('who:any', p.name, 'who:' + who)
  }
  add('town', 'живут все пятеро', ...Object.keys(FOLK).map((k) => 'who:' + k))

  // What he drives: part by part, node by node, and what can be hung on it.
  add('stand:bike', 'верстак', 'at:bench:1'); add('stand:moto', 'гараж', 'at:garage:1'); add('stand:grom', 'место в гараже', 'at:carbay:1')
  add('ride:bike', 'собирают дома', 'stand:bike', ...things(BUILDS.bike.cost))
  for (const [v, list] of Object.entries(KNOTS as Record<string, any[]>)) {
    for (const { id, need } of list) { add('part:' + v + ':' + id, 'собирают дома', 'stand:' + v, ...things(need)); if (!sure) for (const k of Object.keys(rig.BIG[v][id] || {})) add('part:' + v + ':' + id, 'большая удача', 'stand:' + v, 'thing:' + k) }
    add('ride:' + v, 'собирают дома', 'stand:' + v, ...list.map(({ id }) => 'part:' + v + ':' + id))
  }
  add('kit:bike:trunk', 'гараж', 'ride:bike', 'at:garage:1', ...things(data.TRUNK.cost))
  for (const [k, v] of Object.entries(outfit.KIT as Record<string, any>)) add('kit:moto:' + k, 'гараж', 'ride:moto', 'at:garage:1', ...things(v.cost))
  for (const [k, v] of Object.entries(grom.KIT as Record<string, any>)) add('kit:grom:' + k, 'гараж', 'ride:grom', 'at:garage:' + grom.GARAGE, 'who:mechanic', ...(v.plan ? ['thing:' + grom.PLANS[v.plan][0]] : []), ...things(v.cost))
  add('kit:grom:plates', 'кузница на заказ', 'ride:grom', 'at:garage:' + grom.GARAGE, 'who:mechanic', 'thing:cararmor')
  add('kit:grom:paint', 'гараж', 'ride:grom', 'at:garage:' + grom.GARAGE, 'who:mechanic', ...things(grom.TIN))

  // What has to be done in the three places that run on current, one thing after the other. Where: as they are drawn.
  const deed = (zone: number, k: string, at: any, by: string, ...needs: string[]) => { for (const keys of at ? room(views[zone], at) : [[]]) add('did:' + zone + ':' + k, by, 'place:' + zone, ...keys, ...needs) }
  deed(7, 'power', UNDER.lever, 'запустить генератор', 'thing:fuel'); deed(7, 'blue', UNDER.blue, 'у офицера'); deed(7, 'red', UNDER.red, 'у дежурного'); deed(7, 'boss', UNDER.boss, 'победить Коменданта'); deed(7, 'vault', null, 'открыть хранилище', 'door:vault'); deed(7, 'plan', UNDER.plan, 'забрать схему')
  deed(8, 'power', SPOTS8.lever, 'запустить генератор', 'thing:fuel'); deed(8, 'boss', null, 'победить Кладовщика', 'did:8:power'); deed(8, 'plan', SPOTS8.safe, 'открыть сейф', ...bars(mall.safe, mall.DID8).map((k) => 'did:8:' + k)); deed(8, 'roof', SPOTS8.roof, 'подняться на крышу')
  deed(12, 'power', SPOTS12.gen, 'запустить генератор', 'thing:fuel'); deed(12, 'hush', SPOTS12.howler, 'убрать Крикуна'); deed(12, 'lights', SPOTS12.lights, 'включить огни', ...bars(flight.dark, flight.DID12).map((k) => 'did:12:' + k)); deed(12, 'boss', null, 'победить Буксира', 'did:12:lights'); deed(12, 'plan', SPOTS12.plan, 'забрать чертёж'); deed(12, 'radio', SPOTS12.radio, 'забрать рацию')
  for (const zone of [7, 8, 12]) { add('did:' + zone + ':go', 'доехать', 'place:' + zone); add('did:' + zone + ':home', 'отвезти домой', 'did:' + zone + ':plan') }
  add('did:7:arms', 'оружейная', ...room(views[7], UNDER.arms)[0], 'place:7')
  thing('plan', 'хранилище', 'did:7:plan'); thing('plan2', 'сейф автосалона', 'did:8:plan'); thing('gold', 'сейф автосалона', 'did:8:plan'); thing('gem', 'сейф автосалона', 'did:8:plan'); thing('plan3', 'мастерская', 'did:12:plan'); thing('airradio', 'вышка', 'did:12:radio')
  for (let trip = 0; trip < 12; trip++) for (let i = 0; i < flight.CASES; i++) for (const [k] of flight.inside(i, trip, () => 0.5)) for (const keys of room(views[12], SPOTS12.belt)) thing(k, 'чемоданы на ленте', 'did:12:power', ...keys)
  thing('fuel', 'насос на складе', 'place:12')
  for (const [zone, kind] of [[8, 'storekeeper'], [12, 'tug']] as [number, string][]) { add('foe:' + kind, FOES[kind].name, 'did:' + zone + ':boss'); for (const k of purse(kind)) thing(k, low(FOES[kind].name), 'did:' + zone + ':boss') }
  // The market: whoever has what one of them takes. Every fair price counts.
  for (const t of Object.values(TRADERS as Record<string, any>)) for (const [k, a, b] of t.gives) for (const pay of t.takes) if (pay !== k && Array.from({ length: b - a + 1 }, (_, i) => a + i).some((m) => amount(pay, k, m))) { if (k === PRINT) { for (const p of Object.keys(PLANS)) add('print:' + p, t.name + ' на крыше', 'did:8:roof', 'thing:' + pay) } else thing(k, t.name + ' на крыше', 'did:8:roof', 'thing:' + pay) }

  // The story, task by task, each after the one before.
  STEPS.forEach((step: any, i: number) => add('step:' + i, 'сюжет', ...(i ? ['step:' + (i - 1)] : []), ...step.tasks.flatMap((t: any) => task(t))))
  return c
}
// What a task of the story takes. Whoever writes a new kind of task tells it here, or the walk does not know how it is done.
function task({ key, goal = '' }: { key: string, goal?: string }): string[] {
  const [, zone] = goal.split(':')
  return [...does(key), ...(zone > '0' && zone < 'a' ? ['place:' + zone] : [])]
}
function does(key: string): string[] {
  const [a, k] = key.split(':'), part = () => { for (const [id, p] of Object.entries(ROOMS as Record<string, any>)) { const i = p.levels.findIndex((l: any) => l.marks?.includes(key)); if (i >= 0) return ['room:' + id + ':' + (i + 1)] } throw new Error('No room for the task ' + key) }
  if (['open:truck', 'open:chest', 'house', 'kill', 'kill:home'].includes(key)) return []
  if (key === 'equip:weapon') return ['thing:bat']
  if (key === 'eat') return ['thing:berry']
  if (key === 'open:crate' || key === 'once:gate' || key === 'kill:1') return ['place:1']
  if (a === 'get' || a === 'own') return ['thing:' + k]
  if (a === 'craft') return ['make:' + k]
  if (a === 'cut') return ['node:' + k]
  if (a === 'zone') return ['place:' + k]
  if (a === 'kill') return ['foe:' + k]
  if (a === 'clear') return ['free:' + k]
  if (a === 'rig') return ['stand:bike', 'thing:' + k]
  if (a === 'roast') return ['thing:roast']
  if (a === 'bits') return SMALL.filter((p: string) => rig.needs(k)[p]).map((p: string) => 'thing:' + p)
  if (a === 'with') return [k === 'mechanic' ? 'who:mechanic' : 'who:any']
  if (key === 'build:bike' || key === 'build:moto') return ['ride:' + k]
  if (a === 'build' || a === 'up') return part()
  throw new Error('Nobody knows how this task is done: ' + key)
}
// Who sits behind which door is drawn anew in every game: every table of who sits where that can come out, as far as it makes a difference.
function casts(n = 1500) {
  const all = new Map<string, { cast: Record<string, string>, n: number }>()
  for (let i = 1; i <= n; i++) {
    const cast = seats(Object.assign(inv.fresh(), { cast: {} }), dice(i * 7919)), key = Object.entries(cast as Record<string, string>).map(([p, k]) => k + SPOT[p].zone + SPOT[p].tool.join()).sort().join(), old = all.get(key)
    if (old) old.n++; else all.set(key, { cast: cast as Record<string, string>, n: 1 })
  }
  return [...all.values()].sort((a, b) => b.n - a.n)
}
// The first one is heard from the depot as soon as he has a bench, all the others when somebody lives with him already, see could() in people.js.
function people(c: Chart, cast: Record<string, string>) {
  for (const k of Object.keys(FOLK)) c.set('who:' + k, [])
  for (const [p, k] of Object.entries(cast)) for (const t of SPOT[p].tool.length ? SPOT[p].tool : ['']) c.get('who:' + k)!.push({ by: SPOT[p].title, needs: ['place:' + SPOT[p].zone, SPOT[p].zone === 3 ? 'at:bench:1' : 'who:any', ...(t === 'cutter' ? ['thing:cutter', 'thing:disc'] : t ? ['thing:' + t] : [])] })
  return c
}

// ---------- the walk ----------
// Round after round: everything he can get with what he has had before this round.
function walk(c: Chart): Got {
  const got: Got = new Map()
  for (let n = 1; ; n++) {
    const now: [string, Way][] = []
    for (const [id, ways] of c) if (!got.has(id)) { const way = ways.find((w) => w.needs.every((q) => got.has(q))); if (way) now.push([id, way]) }
    if (!now.length) return got
    for (const [id, way] of now) got.set(id, { n, way })
  }
}
// What something is called.
function nameOf(id: string): string {
  const [a, k, n] = id.split(':')
  if (a === 'thing' || a === 'make') return ITEMS[k].name
  if (a === 'place') return ZONES[+k].name
  if (a === 'free') return 'Свободная дорога ' + low(ZONES[(RUNS as any[]).find((r) => r.id === k).to].to)
  if (a === 'ride') return { bike: 'Велосипед', moto: 'Мотоцикл', grom: '«Гром»' }[k]!
  if (a === 'part') return nameOf('ride:' + k) + ', ' + low(rig.nameOf(k, n))
  if (a === 'kit') return nameOf('ride:' + k) + ', ' + low(k === 'bike' ? data.TRUNK.name : n === 'paint' ? 'Покраска' : (k === 'moto' ? outfit : grom).KIT[n].name)
  if (a === 'room') return ROOMS[k].levels[+n - 1].name
  if (a === 'at') return (BUILDS[k]?.name || data.LOOSE[k]) + (+n > 1 ? ', уровень ' + n : '')
  if (a === 'who') return FOLK[k] ? FOLK[k].name + ', ' + FOLK[k].job : 'Первый житель'
  if (a === 'print') return 'Чертёж: ' + low(ITEMS[k].name)
  if (a === 'foe') return FOES[k].name
  if (a === 'step') { const s = STEPS[+k]; return '«' + CHAPTERS[s.chapter].title + '»: ' + low(s.tasks.map((t: any) => t.text).join(', ')) }
  if (a === 'did') return ZONES[+k].name + ', ' + (DEEDS[id] || n)
  return { gun: 'Чем стрелять', town: 'Посёлок', tool: ITEMS[k]?.name || 'Лом', door: LOCKED[k] || 'Замок: ' + k, skill: 'Взломщик, ступень ' + n, stand: 'Место для ' + RIDES[k]?.[0], node: NODES[k]?.name }[a] || id
}
const LOCKED: Record<string, string> = { bar: 'Забитая дверь', saw: 'Решётка', safe: 'Сейф', latch: 'Щеколда', yard: 'Двор', blue: 'Синяя дверь', red: 'Красная дверь', vault: 'Хранилище', shutter: 'Ставни', tower12: 'Вышка', den12: 'Ангар', shop12: 'Мастерская' }
// What has to be done in the far places, in the words of his list.
const DEEDS: Record<string, string> = {}
// Why he never gets something, in one sentence. He follows what it waits for, and what that waits for, until he comes to something that lies nowhere or
// back to where he has been: then it is a circle.
const needed = (k: string) => { const [w] = ITEMS[k].name.split(' '); return /[ыи]$/.test(w) ? ['нужны', 'лежат', 'их'] : /[ая]$/.test(w) || ['Ткань', 'Сталь'].includes(w) ? ['нужна', 'лежит', 'её'] : /[ое]$/.test(w) ? ['нужно', 'лежит', 'его'] : ['нужен', 'лежит', 'его'] }
function why(c: Chart, got: Got, id: string): string {
  const path: string[] = [], kind = (q: string) => q.split(':')[0]
  let at = id
  while (!path.includes(at)) {
    path.push(at)
    const [less] = (c.get(at) || []).map((w) => w.needs.filter((q) => !got.has(q))).sort((a, b) => a.length - b.length)
    if (less) { at = less[0]; continue }
    const ride = [...path].reverse().find((q) => kind(q) === 'ride'), user = path.at(-2), [need, , it] = kind(at) === 'thing' ? needed(at.slice(6)) : ['нужно', '', 'этого']
    return low(nameOf(at)) + ': ' + (user ? need + ' для ' + (ride ? RIDES[ride.slice(5)][0] : '«' + nameOf(user) + '»') + ', но ' + it + ' нигде нет' : 'нигде нет')
  }
  const ring = path.slice(path.indexOf(at)), ride = ring.find((q) => kind(q) === 'ride'), thing = ring.find((q, i) => kind(q) === 'thing' && kind(ring[(i + 1) % ring.length]) === 'place')
  if (ride && thing) { const [gen, on] = RIDES[ride.slice(5)], [need, lies] = needed(thing.slice(6)); return low(nameOf(thing)) + ': ' + need + ' для ' + gen + ', но ' + lies + ' только там, куда едут на ' + on }
  return 'замкнутый круг: ' + [...ring, ring[0]].map((q) => '«' + nameOf(q).replace(/[«»]/g, '') + '»').join(' ждёт ')
}
// Every one of these sentences once: most of what is missing waits for the same thing.
const troubles = (c: Chart, got: Got, all = [...c.keys()]) => [...new Set(all.filter((id) => !got.has(id)).map((id) => why(c, got, id)))]

// ---------- every step, its price, and how long that takes ----------
// gate: what has to be there before he reads that price: the bench, somebody who can do it, the blueprint. cost: all the rest.
type Rung = { id: string, cost: Record<string, number>, gate: string[] }
const sum = (list: Record<string, number>[]) => list.reduce((all, v) => { for (const [k, n] of Object.entries(v)) all[k] = (all[k] || 0) + n; return all }, {} as Record<string, number>)
function rungs(c: Chart): Rung[] {
  const list: Rung[] = [], put = (id: string, cost: object, needs = c.get(id)![0].needs) => list.push({ id, cost: cost as Record<string, number>, gate: needs.filter((q) => !q.startsWith('thing:')) })
  for (const [k, r] of Object.entries(RECIPES as Record<string, any>)) put('make:' + k, r.cost)
  for (const [id, p] of Object.entries(ROOMS as Record<string, any>)) p.levels.forEach((l: any, i: number) => put('room:' + id + ':' + (i + 1), l.cost))
  put('ride:bike', BUILDS.bike.cost); put('kit:bike:trunk', data.TRUNK.cost)
  for (const [v, l] of Object.entries(KNOTS as Record<string, any[]>)) { for (const { id, need } of l) put('part:' + v + ':' + id, need); put('ride:' + v, total(v), ['stand:' + v]) }
  for (const [k, v] of Object.entries(outfit.KIT as Record<string, any>)) put('kit:moto:' + k, v.cost)
  for (const [k, v] of Object.entries(grom.KIT as Record<string, any>)) put('kit:grom:' + k, v.cost)
  put('kit:grom:paint', grom.TIN)
  return list
}
const at = (got: Got, ids: string[]) => Math.max(1, ...ids.map((q) => got.get(q)?.n ?? Infinity))
// The price of a task of the story.
function price({ key, n }: { key: string, n: number }): Record<string, number> {
  const [a, k] = key.split(':')
  if (a === 'get' || a === 'own') return { [k]: n }
  if (a === 'craft') return Object.fromEntries(Object.entries(RECIPES[k].cost as Record<string, number>).map(([q, m]) => [q, m * Math.ceil(n / (RECIPES[k].n || 1))]))
  if (key === 'build:bike') return BUILDS.bike.cost
  if (key === 'build:moto') return total('moto')
  const [part] = a === 'build' || a === 'up' ? task({ key }) : []
  return part ? ROOMS[part.split(':')[1]].levels[+part.split(':')[2] - 1].cost : {}
}
// The raw things behind a price, through everything that has to be made for it first. What grows at home takes a packet of seeds, what his hens and his
// carpenter give him takes no outing at all.
function raw(cost: Record<string, number>, had: Had) {
  const all = lacking(Object.assign(inv.fresh(), { chest: [], truck: [], bag: [] }), cost) as Record<string, number>
  for (const k of Object.keys(all)) if (k === 'engine' || (k === 'egg' && had('at:coop:1')) || RARE.includes(k)) delete all[k]; else if (CROPS[k] && had('at:field:1') && !had('place:4')) { delete all[k]; all.seeds = (all.seeds || 0) + 1 }
  return all
}
// What stands in his own yard: he takes it before he goes, and whenever he comes home it has grown again. Before his first outing there is also what
// he woke up with.
const yard = (k: string, had: Had) => views[0].w.objects.reduce((a: number, { node, t }: any) => a + (node && NODES[t].gives[0] === k && (!NODES[t].tool || had('tool:' + NODES[t].tool)) ? NODES[t].gives[1] : 0), 0) as number
const woke = (k: string) => { const s = inv.fresh() as any; return [...s.truck, ...s.chest].reduce((a: number, o: any) => a + (o?.k === k ? o.n || 1 : 0), 0) as number }
const athome = (k: string, had: Had) => yard(k, had) + (open(had).length ? 0 : woke(k))
type Wait = { k: string, n: number, zone: number, trips: number }
const open = (had: Had) => ZONES.map((_: unknown, z: number) => z).filter((z: number) => z && had('place:' + z)) as number[]
// The best place for each of them, and how many outings until he has enough of it there: the longest first.
const waits = (cost: Record<string, number>, had: Had): Wait[] => Object.entries(raw(cost, had)).map(([k, n]) => { const own = yard(k, had), more = n - athome(k, had); return (more > 0 && open(had).map((zone) => ({ k, n, zone, trips: wait(each(zone, k, had).map((v) => v + own), more) })).sort((x, y) => x.trips - y.trips)[0]) || { k, n, zone: 0, trips: more > 0 ? Infinity : 0 } }).sort((x, y) => y.trips - x.trips)
// All of it together from empty shelves: every time he goes where most of what he still lacks lies.
function whole(cost: Record<string, number>, had: Had, r = dice(77)) {
  const need = Object.fromEntries(Object.entries(raw(cost, had)).map(([k, n]) => [k, n - athome(k, had)]).filter(([, n]) => +n > 0)) as Record<string, number>, zones = open(had), per = new Map(zones.map((z) => [z, Object.fromEntries(Object.keys(need).map((k) => { const own = yard(k, had); return [k, each(z, k, had).map((v) => v + own)] }))])), even = new Map(zones.map((z) => [z, Object.fromEntries(Object.keys(need).map((k) => [k, mean(per.get(z)![k])]))])), GAMES = 80
  if (!Object.keys(need).length) return 0
  if (Object.keys(need).some((k) => !zones.some((z) => even.get(z)![k]))) return Infinity
  let all = 0
  for (let g = 0; g < GAMES; g++) for (const left = { ...need }; Object.keys(left).length; all++) {
    const worth = (z: number) => Object.entries(left).reduce((a, [k, n]) => a + Math.min(n, even.get(z)![k]) / need[k], 0), z = zones.reduce((a, b) => (worth(b) > worth(a) ? b : a)), i = Math.floor(r() * TRIPS)
    for (const k of Object.keys(left)) if ((left[k] -= per.get(z)![k][i]) <= 0) delete left[k]
  }
  return all / GAMES
}
// Everything he has to build, to make and to put together before he has this, in the way he gets there first: rooms, tools, vehicles. Whatever is a
// part of another price is counted there.
function behind(got: Got, list: Rung[], id: string, seen: Set<string>): Rung[] {
  if (seen.has(id)) return []
  seen.add(id)
  const { way } = got.get(id)!, all = list.find((v) => v.id === id), made = id.startsWith('tool:') || id === 'gun' || id.startsWith('who:') ? way.needs.filter((q) => q.startsWith('thing:') && RECIPES[q.slice(6)]).map((q) => list.find((v) => v.id === 'make:' + q.slice(6))!) : []
  return [...way.needs.flatMap((q) => behind(got, list, q, seen)), ...(all && !['ride:moto', 'ride:grom'].includes(id) ? [all] : []), ...made.filter((v) => !seen.has(v.id) && seen.add(v.id))]
}
// The bicycle has dice of its own. He looks at two out of three old bicycles and boxes, in the wood and in the quarry by turns, until he has these parts.
function bicycle(parts: string[] = RARE, r = dice(4711)) {
  return Array.from({ length: 200 }, (_, g) => {
    const s = Object.assign(inv.fresh(), { built: [{ t: 'bench', x: 0, z: 0, rot: 0 }], chest: [], bag: Array(60).fill(null), trips: 3 + g, time: g * 977, xp: g * 31 }) as any, take = (k: string | null) => { if (k) { inv.put(s.bag, 60, k, 1); news(s) } }
    let n = 0
    for (; lack(s).some((p: string) => parts.includes(p)) && n < 60; n++) {
      const zone = n % 2 ? 2 : 1
      depart(s, zone); s.trips++; s.time += OUTING; s.zone = zone; s.rests = {}
      for (const w of s.cycle.wrecks) if (w.frame || r() < 2 / 3) { const k = loot(s, w); w.got = k || 'no'; take(k) }
      for (let i = 0; i < LANDS[zone].crates; i++) if (r() < 2 / 3) take(chance(s, Array(10).fill(null), r))
      s.zone = 0
    }
    return n
  })
}

// ---------- what he is told ----------
// A place in a hint, whatever case it stands in. 0: at home, on the ground, in his own bed.
const SAID: [RegExp, number][] = [[/на земле|сво(я грядк|й курятник)/i, 0], [/(?<![а-яё])бор(у|а|ом)?(?![а-яё])/i, 1], [/карьер/i, 2], [/депо/i, 3], [/(?<![а-яё])ферм(?!ер)/i, 4], [/город(ок|к[аеуи])/i, 5], [/больниц/i, 6], [/бункер/i, 7], [/торгов[а-яё]* город/i, 8], [/дубов[а-яё]*( и ч[её]рн[а-яё]*)? лес/i, 9], [/рудник/i, 10], [/ч[её]рн[а-яё]* лес/i, 11], [/аэродром/i, 12]]
const spoken = (text: string) => SAID.map(([r, z]) => [text.search(r), z]).filter(([i]) => i >= 0).sort((a, b) => a[0] - b[0]).map(([, z]) => z), stems = (text: string) => (text.toLowerCase().match(/[а-яё]{4,}/g) || []).map((w) => w.slice(0, 4)), zoneOf = (w: Way) => { const q = w.needs.find((v) => /^(place|did):/.test(v)); return q ? +q.split(':')[1] : w.needs.some((v) => /^at:(field|coop):/.test(v)) ? 0 : -1 }
// The ways to a thing he finds in these words: a place that is named, or what it grows on, lies in, falls out of.
const meant = (c: Chart, k: string, text: string) => (c.get('thing:' + k) || []).filter((w) => spoken(text).includes(zoneOf(w)) || stems(w.by).some((v) => stems(text).includes(v)))
// From which round on nothing but this one thing is missing for something: that is when he looks where it lies. What is only good for making something
// else is asked for no sooner than that.
function moments(list: Rung[], got: Got) {
  const own = (k: string) => { const it = ITEMS[k]; return !!(it.slot || it.food || it.water || it.hp || it.carry || it.quick || it.one) || ['fuel', 'silencer', 'longbarrel', 'laser', 'foregrip', 'bigmag', 'cararmor', 'section'].includes(k) }, known = new Map<string, number>()
  const of = (k: string): number => {
    if (known.has(k)) return known.get(k)!
    known.set(k, Infinity)
    const n = Math.min(Infinity, ...list.filter((v) => v.cost[k]).map((v) => Math.max(at(got, [...v.gate, ...things(v.cost).filter((q) => q !== 'thing:' + k)]), v.id.startsWith('make:') && !own(v.id.slice(5)) ? of(v.id.slice(5)) : 1)))
    known.set(k, n)
    return n
  }
  return of
}
// How many outings to this place until he has the blueprint of this weapon, if he looks for nothing else there.
function printed(zone: number, k: string, had: Had, r = dice(99)) {
  const GAMES = 60
  let all = 0
  for (let g = 0; g < GAMES; g++) for (let s = { plans: Object.fromEntries(Object.keys(PLANS).filter((q) => q !== k).map((q) => [q, 1])), count: {} }, i = Math.floor(r() * TRIPS), n = 1; n <= 60; i++, n++, all++) if (papers[zone][i % TRIPS].some((q) => q.keys.some((v) => v.every(had)) && sheet(s, zone, q.worth, r) === k)) { all++; break }
  return all / GAMES
}
// What somebody who lives with him asks for, one thing after the other, until he has no wish left: each wish comes true here, and the next one comes.
function wishes(who: string) {
  const s = Object.assign(inv.fresh(), { town: { at: 0 }, folk: Object.fromEntries(Object.keys(FOLK).map((k) => [k, { x: 0, z: 0 }])) }) as any, out: string[] = []
  for (let e = line(s, who); e && out.length < 40; e = line(s, who)) {
    const [a, k] = e.goal.split(':'), aim = ['build', 'up'].includes(a) && k !== 'moto' && aimOf(s, e.goal)
    if (aim) { out.push('room:' + aim.id + ':' + aim.lvl); while (levelIn(s, aim.id) < aim.lvl) rise(s, aim.id) }
    else if (a === 'print') { out.push(e.goal); learn(s, k) } else if (a === 'craft') { out.push('make:' + k); s.count[e.goal] = 1 }
    else if (a === 'field') { out.push('thing:seeds'); for (const b of s.built) if (b.t === 'field') b.was = 'potato' }
    else if (k === 'moto') { out.push('ride:moto'); s.built.push({ t: 'moto', store: [] }) }
    else if (e.goal === 'grom:roll') { out.push('at:carbay:1'); s.built.find((b: any) => b.t === 'carbay').car = 1 }
    else { out.push('ride:grom'); for (const { id } of KNOTS.grom) s.grom.on[id] = 2 }
  }
  return out
}
// The three tales of the far places, step by step as he reads them in his list.
function tale(zone: number, next: (s: any) => any, DID: Record<string, string>) {
  const s = Object.assign(inv.fresh(), { count: { [DID.call]: 1 } }) as any, out: string[] = []
  for (let e = next(s); e && out.length < 20; e = next(s)) { out.push('did:' + zone + ':' + e.id); DEEDS[out.at(-1)!] = low(e.text); if (e.id === 'go') s.count['zone:' + zone] = 1; else if (e.id === 'arms') s.bag[0] = inv.make('smg'); else s.count[DID[e.id]] = 1 }
  return out
}
// What a thing is good for besides the prices he reads: he eats, wears, holds or plants it, it mends something, or somebody on the roof takes it.
function uses(k: string, list: Rung[]) {
  const it = ITEMS[k]
  return [list.some((v) => v.cost[k]) && 'цена', (it.food || it.water || it.hp) && 'еда и лечение', it.slot && 'носят или держат', (it.carry || k === 'disc') && 'инструмент', BUILDS[k]?.decor && 'сад', CROPS[k] && 'грядка', k === 'seeds' && 'грядка', k === 'fuel' && 'бензин', MODS.includes(k) && 'на ствол', LIE[k] && 'узел целиком', /^plan/.test(k) && 'схема', ['cararmor', 'section'].includes(k) && 'броня и забор',
    Object.values({ ...data.FIXES, ...CARE } as Record<string, object>).some((v) => k in v) && 'починка', Object.values(TRADERS as Record<string, any>).some((v) => v.takes.includes(k)) && 'рынок на крыше', page('radio.js').includes('radio12') && k === 'airradio' && 'эфир'].filter(Boolean) as string[]
}

describe('Sever ladder', () => {
  // What nobody finds any more: it lies in older games only, see STAYS in data.js.
  const GONE = ['bluecard', 'redcard', 'titanpick']
  let any: Chart, sure: Chart, got: Got, list: Rung[], seated: ReturnType<typeof casts>
  beforeAll(() => { any = chart(); sure = chart(true); seated = casts(); got = walk(people(sure, seated[0].cast)); list = rungs(sure) })

  it('knows every lock, every thing the dice bring, and every place by exactly one word', () => {
    for (const v of [...views, ...happened]) for (const d of v.W.doors) if (d.lock) expect(any.has('door:' + d.lock), d.lock).toBe(true)
    for (const v of [...views, ...happened]) for (const R of v.W.rooms) expect(v.keys(R).some((q) => !q.includes('door:yard')), ZONES[v.zone].name + ', ' + R.name).toBe(true)
    outings.forEach((m, zone) => { for (const [k, [o]] of m) expect(any.get('thing:' + k)?.some((w) => zoneOf(w) === zone), ITEMS[k].name + ': ' + o.by + ', ' + ZONES[zone].name).toBe(true) })
    ZONES.forEach((z: any, i: number) => { if (i) for (const text of [z.name, z.to]) expect(spoken(text), text).toEqual([i]) })
  })

  it('leads to everything there is, whoever sits behind which door', () => {
    for (const k of Object.keys(ITEMS)) expect(any.has('thing:' + k), ITEMS[k].name + ': нигде нет').toBe(!GONE.includes(k))
    for (const { cast } of seated.slice(0, 300)) expect(troubles(any, walk(people(any, cast)))).toEqual([])
  })

  it('takes no luck: whatever he needs comes at least once in ten outings, or for certain', () => {
    for (const { cast } of seated.slice(0, 300)) expect(troubles(sure, walk(people(sure, cast)))).toEqual([])
    // The big things of his engines are luck, and nothing waits for them. All the rest can be counted on.
    expect(Object.keys(ITEMS).filter((k) => !sure.has('thing:' + k)).sort()).toEqual([...GONE, ...Object.keys(LIE)].sort())
  })

  it('says what is wrong in a sentence one understands, should there ever be a circle', () => {
    const cast = seated[0].cast, say = (...of: string[]) => { const c = people(chart(true), cast); return troubles(c, walk(c), of) }, near = [1, 2, 3, 9, 10].map((z) => [z, outings[z].get('piston')] as [number, Lot[] | undefined])
    // His own words of this morning: the pistons lie on the farm, and to the farm one rides on the motorcycle.
    for (const [z] of near) outings[z].delete('piston')
    expect(say('ride:moto', 'thing:piston', 'step:' + STEPS.findIndex((s: any) => s.tasks.some((t: any) => t.key === 'build:moto')))).toEqual(['поршень: нужен для мотоцикла, но лежит только там, куда едут на мотоцикле'])
    for (const [z, l] of near) if (l) outings[z].set('piston', l)
    // A room that waits for somebody who waits behind the road this very room leads to.
    ROOMS.garage.levels[0].who = 'mechanic'
    expect(say('room:garage:1')).toEqual([expect.stringMatching(/^замкнутый круг: «Навес» ждёт «Михалыч, механик» ждёт .*«Тихая ферма» ждёт «Мотоцикл» ждёт .*«Гараж» ждёт «Навес»$/)])
    delete ROOMS.garage.levels[0].who
    const all = sure.get('thing:chain')!
    sure.delete('thing:chain')
    expect(troubles(sure, walk(people(sure, cast)), ['ride:bike', 'place:9'])).toEqual(['велосипедная цепь: нужна для велосипеда, но её нигде нет'])
    sure.set('thing:chain', all)
    expect(say()).toEqual([])
  })

  it('names in every hint a place where the thing really lies, and first the one that is open first', () => {
    const wrong: string[] = []
    for (const [k, text] of Object.entries(data.FROM as Record<string, string>)) {
      if (GONE.includes(k)) continue
      const real = new Set((any.get('thing:' + k) || []).map(zoneOf)), named = spoken(text), n = named.map((z) => at(got, ['place:' + z]))
      for (const z of named) if (!real.has(z)) wrong.push(ITEMS[k].name + ': «' + text + '», но там этого нет: ' + ZONES[z].name)
      // In one line of his phone the last ones are cut off.
      if (n.some((m, i) => i && m < n[i - 1])) wrong.push(ITEMS[k].name + ': «' + text + '», ближнее место названо не первым')
    }
    // What lies in the rooms of one place only is told by the room, or by what it lies in.
    for (const [k, text] of Object.entries(data.FROM as Record<string, string>)) {
      const zones = open((q) => got.has(q)).filter((z) => mean(each(z, k, (q) => got.has(q))) >= STEADY), [z] = zones, most = zones.length === 1 ? mostly(z, k, (q) => got.has(q)) : ''
      if (/\(/.test(most) && spoken(text).length === 1 && !stems(most).some((v) => stems(text.split(', ').slice(1).join()).includes(v))) wrong.push(ITEMS[k].name + ': «' + text + '», а лежит это здесь: ' + most)
    }
    // What is written on the thing itself, unless it tells what it is good for.
    for (const [k, { note = '' }] of Object.entries(ITEMS as Record<string, any>)) for (const said of (note.match(/[^.]+/g) || []).filter((q: string) => !/без него|Открывает|берут|меняют/.test(q))) for (const z of spoken(said)) if (!(any.get('thing:' + k) || []).some((w) => zoneOf(w) === z)) wrong.push(ITEMS[k].name + ': «' + said.trim() + '», но там этого нет: ' + ZONES[z].name)
    // Two of the places that have a blueprint, in the order in which he gets there.
    for (const k of Object.keys(PLANS)) { const n = spoken(seek(k)).map((z) => at(got, ['place:' + z])); expect(n.length, seek(k)).toBe(2); expect(Math.min(...n), seek(k)).toBe(Math.min(...PLANS[k].from.map((z: number) => at(got, ['place:' + z])))) }
    expect(wrong).toEqual([])
  })

  it('sends him nowhere that is still closed as long as the thing lies nearer', () => {
    const of = moments(list, got), wrong: string[] = []
    for (const k of Object.keys(ITEMS)) {
      if (RECIPES[k] || !list.some((v) => v.cost[k])) continue
      const text = data.FROM[k] as string | undefined, places = (sure.get('thing:' + k) || []).filter((w) => zoneOf(w) >= 0), first = Math.min(Infinity, ...places.map((w) => at(got, w.needs))), named = text ? Math.min(Infinity, ...meant(sure, k, text).map((w) => at(got, w.needs))) : Infinity
      if (!text) wrong.push(ITEMS[k].name + ': нет подсказки')
      else if (named > Math.max(of(k), first)) wrong.push(ITEMS[k].name + ': «' + text + '», но туда он попадёт только в круге ' + named + ', а есть это и ближе: ' + places.filter((w) => at(got, w.needs) < named).map((w) => w.by + ', ' + ZONES[zoneOf(w)].name).join('; '))
      // What nobody finds alone: then it says whose help that takes.
      const [who] = (sure.get('thing:' + k) || [])[0].needs.filter((q) => q.startsWith('who:') && sure.get('thing:' + k)!.every((w) => w.needs.includes(q)))
      if (who && !stems(text || '').includes(stems(FOLK[who.slice(4)].job)[0])) wrong.push(ITEMS[k].name + ': «' + text + '», но без того, кто это умеет, этого не взять: ' + FOLK[who.slice(4)].job)
    }
    // The same at the vehicle: what the window in which he puts it together says under the part he has touched.
    for (const [v, nodes] of Object.entries(KNOTS as Record<string, any[]>)) for (const p of new Set<string>(nodes.flatMap(({ need }) => Object.keys(need)))) {
      if (RECIPES[p]) continue
      const text = rig.whence(v, p).split(': ')[1], real = new Set((any.get('thing:' + p) || []).map(zoneOf)), named = Math.min(Infinity, ...meant(sure, p, text).map((w) => at(got, w.needs)))
      for (const z of spoken(text)) if (!real.has(z)) wrong.push(nameOf('ride:' + v) + ', ' + low(ITEMS[p].name) + ': «' + text + '», но там этого нет: ' + ZONES[z].name)
      if (named > Math.max(at(got, ['stand:' + v]), Math.min(...(sure.get('thing:' + p) || []).map((w) => at(got, w.needs))))) wrong.push(nameOf('ride:' + v) + ', ' + low(ITEMS[p].name) + ': «' + text + '», но туда он попадёт только в круге ' + named)
    }
    expect(wrong).toEqual([])
  })

  it('leads the golden mark to a place that is open by then, and never to one that has nothing of it', () => {
    const of = moments(list, got), wrong: string[] = [], place = (m: string) => +(m.split(':')[1] || 0), home = ['bikeframe', ...RARE]
    for (const [k, marks] of Object.entries(SOURCE)) for (const m of marks) if (place(m) && !(any.get('thing:' + k) || []).some((w) => zoneOf(w) === place(m))) wrong.push(ITEMS[k].name + ': метка ведёт туда, где этого нет: ' + ZONES[place(m)].name)
    // Everything raw his tasks can ask for: the story, what his people wish for, and the tools and the gun he needs on the way.
    const asked = [...STEPS.flatMap((s: any) => s.tasks.map(price)), ...[...Object.keys(FOLK).flatMap(wishes), ...['axe', 'pick', 'crowbar', 'cutter', 'zipgun'].map((k) => 'make:' + k)].map((id) => list.find((v) => v.id === id)?.cost || {})]
    for (const k of new Set<string>([...home, ...asked.flatMap((cost) => Object.keys(raw(cost, () => false)))])) {
      // Where it leads him from elsewhere in the moment in which nothing but this is missing.
      const first = Math.min(...(sure.get('thing:' + k) || []).filter((w) => zoneOf(w) > 0).map((w) => at(got, w.needs))), by = Math.max(of(k), first), reach = (m: string) => at(got, ['place:' + place(m)]) <= by, to = mark(k, reach, (_, t) => at(got, ['at:' + t + ':1']) <= by)
      if (!to) wrong.push(ITEMS[k].name + ': нет метки'); else if (!reach(to)) wrong.push(ITEMS[k].name + ': метка ведёт туда, где ещё закрыто: ' + ZONES[place(to)].name)
    }
    expect(wrong).toEqual([])
  })

  it('tells beside a price which vehicle gets him there, and only as long as he has none that does', () => {
    const order = ['bike', 'moto', 'grom'], word = ['', 'нужен велосипед', 'нужен мотоцикл', 'нужен «Гром»'], wrong = new Set<string>()
    // What he could have with so many of his vehicles and no more.
    const had = [0, 1, 2, 3].map((n) => { const g = walk(new Map([...sure].filter(([id]) => !order.slice(n).some((v) => id === 'ride:' + v)))); return (q: string) => g.has(q) })
    // The first of them that brings him some of it, and the first that brings him enough within ten outings.
    const far = (k: string, n: number, all: boolean) => had.findIndex((h) => Object.entries(raw({ [k]: n }, h)).every(([q, m]) => yard(q, h) || open(h).some((z) => { const per = each(z, q, (v) => v.startsWith('who:') || h(v)); return mean(per) >= STEADY && (!all || wait(per, m) <= 1 / STEADY) })))
    for (const v of list) if (!/^part:|^ride:|^kit:moto/.test(v.id)) had.slice(0, 3).forEach((h, n) => {
      if (!v.gate.every(h)) return
      const s = { ...inv.fresh(), built: order.slice(0, n).map((t) => ({ t })) }
      for (const [k, m] of Object.entries(v.cost)) { const some = far(k, m, false), need = far(k, m, true), says = afar(s, k); if (some < 0) continue; if (!word.some((q, i) => i >= some && i <= Math.max(some, need) && (i > n ? says.endsWith(q) && q : !says))) wrong.add(ITEMS[k].name + ' (' + nameOf(v.id) + '), есть ' + (order[n - 1] || 'только ноги') + ': сказано «' + says + '», а на деле ' + (word[need] || 'хватит ног')) }
    })
    expect([...wrong]).toEqual([])
  })

  it('says the same in the guide, in the windows and over the heads of his people', () => {
    const wrong: string[] = [], check = (ok: unknown, text: string) => { if (!ok) wrong.push(text) }, line = (name: string, r: RegExp) => page(name).match(r)?.[1] || ''
    const near = (k: string) => open((q) => got.has(q)).filter((z) => mean(each(z, k, (q) => got.has(q))) >= STEADY).sort((a, b) => at(got, ['place:' + a]) - at(got, ['place:' + b]))[0]
    // The trees and the seeds: the place that is open first comes first.
    for (const [text, k] of [[line('panel.js', /(Берёзы ищите [^,"]*)/), 'birchlog'], [line('panel.js', /, (дубы [^,"]*)/), 'oaklog'], [line('panel.js', /, (клёны [^,"]*)/), 'maplelog'], [line('panel.js', /([^".]*(?:[Сс]емян|Семена) (?:лежат|растут) [^,."]*)/), 'seeds'], [line('plots.js', /PACKET = "([^"]*)"/), 'seeds']]) check(spoken(text)[0] === near(k), '«' + text + '», а ближе всего ' + low(ITEMS[k].name) + ' есть здесь: ' + ZONES[near(k)].name)
    // What they would like to eat: a place he gets to, or what he needs to get there, in one line of his phone.
    for (const [n, built] of [[], ['bike'], ['bike', 'moto']].entries()) for (const k of ['meat', 'stew', 'jam', 'choco', 'apple']) { const text = lies({ built: built.map((t) => ({ t })) }, k), [z] = spoken(text); if (z) check(text.includes('нужен ' + ['велосипед', 'мотоцикл'][farOf(z) - 1]) === farOf(z) > n && ('Для Михалыча. ' + text).length < 49, ITEMS[k].name + ', есть ' + (built.at(-1) || 'только ноги') + ': «' + text + '»') }
    // What his locks take, and how long the wood grows.
    for (const text of ['Для решёток нужен «Взломщик» ' + data.HEAVY + ' ступени, для сейфов ' + data.SAFES, 'Всё отрастает примерно за ' + data.REGROW / 60 + ' минут']) check(page('panel.js').includes(text), 'В справке больше нет верных слов: «' + text + '»')
    // The drawings of the car in the same words as in his list.
    for (const [n, next, DID] of [[2, mall.errand, mall.DID8], [3, flight.errand, flight.DID12]] as [number, (s: any) => any, Record<string, string>][]) {
      const s = { count: Object.fromEntries([...Object.entries(DID).filter(([k]) => !['plan', 'home'].includes(k)).map(([, v]) => [v, 1]), ...[7, 8, 12].map((z) => ['zone:' + z, 1])]), roads: {}, bag: [], chest: [], truck: [], gear: {}, built: [] }, { text: task } = next(s)
      for (const text of [grom.PLANS[n][1], data.FROM[grom.PLANS[n][0]]]) check(stems(text.split(', ')[1]).some((v) => stems(task).includes(v)), '«' + text + '», а в заданиях: «' + task + '»')
    }
    // With an empty tank nothing but the bicycle takes him anywhere: the petrol it gets to comes first.
    for (const text of [WHY.empty.split('. ')[1], line('game.js', /Мотоциклу нужен бензин: ([^"]*)"/), data.FROM.fuel]) check(spoken(text.split(', ')[0])[0] === 3, 'Бензин: «' + text + '», а без бензина он доедет только до депо')
    // The crowbar is forged where the fire is, and the pot comes with a room.
    const s = Object.assign(inv.fresh(), { built: [{ t: 'furnace' }, { t: 'moto', store: [] }], roads: { farm: { open: true } } }) as any, pot = line('panel.js', /"Общий котёл", "([^."]*)/), room = got.get('at:pot:1')!.way.by
    expect(RECIPES.crowbar.at).toBe('furnace')
    for (const text of [inv.errands(s).find((e: any) => e.id === 'crowbar').text, WORDS.cell.lack]) check(/у печи/.test(text), 'Лом куют у печи, а сказано: «' + text + '»')
    check(stems(pot).includes(stems(room).at(-1)!), '«' + pot + '», а котёл стоит здесь: ' + room)
    // What gets him where.
    for (const [text, far] of [[NEWS.split('.')[0], 1], [BUILDS.bike.note.split('.')[0], 1], [BUILDS.moto.note.split('.')[1], 2]] as [string, number][]) { expect(spoken(text).length, text).toBeGreaterThan(1); for (const z of spoken(text)) check(farOf(z) === far, '«' + text.trim() + '», но туда на этом не доехать: ' + ZONES[z].name) }
    // The blueprints that come first lie where there is no safe at all.
    if ([3, 9, 10].every((zone) => !(views[zone].W.finds || []).some((f: any) => f.lock === 'safe'))) check(!/только в сейфе/i.test(page('gossip.js')), 'Чертежи «только в сейфе», а первые лежат там, где сейфов нет')
    expect(wrong).toEqual([])
  })

  it('has nothing in the game that is good for nothing', () => {
    expect(Object.keys(ITEMS).filter((k) => !GONE.includes(k) && !uses(k, list).length).map((k) => ITEMS[k].name)).toEqual([])
  })

  it('asks for nothing he cannot do: the wishes of his people, and the tales of the bunker, the trading city and the airfield', () => {
    for (const who of Object.keys(FOLK)) { const l = wishes(who); expect(l.length, who).toBeGreaterThan(2); expect(l.length, who).toBeLessThan(40); for (const id of l) expect(got.has(id), FOLK[who].name + ': ' + nameOf(id)).toBe(true) }
    for (const [zone, next, DID] of [[7, vault.errand, vault.DID], [8, mall.errand, mall.DID8], [12, flight.errand, flight.DID12]] as [number, (s: any) => any, Record<string, string>][]) {
      const l = tale(zone, next, DID)
      expect(l.length, ZONES[zone].name).toBeGreaterThan(5)
      // None of them waits for one that comes later in his list.
      l.forEach((id, i) => expect(walk(new Map([...sure].filter(([q]) => !l.slice(i + 1).includes(q)))).has(id), nameOf(id)).toBe(true))
    }
  })

  it('leaves him a way on when he has lost everything he began with', () => {
    const bare = new Map([...sure].map(([id, ways]) => [id, id === 'place:0' ? ways : ways.filter((w) => w.by !== FROM_START)]))
    expect(troubles(bare, walk(people(bare, seated[0].cast)))).toEqual([])
  })

  // LADDER=/some/file npx vitest run ...: the whole ladder as a table, for whoever wants to read it.
  it.runIf(process.env.LADDER)('writes itself down', () => {
    const all = seated.map(({ cast, n }) => ({ cast, n, got: walk(people(sure, cast)) })), games = all.reduce((a, v) => a + v.n, 0), out: string[] = [], pad = (v: unknown, n: number) => String(v).slice(0, n - 1).padEnd(n), num = (n: number) => (n === Infinity ? 'никогда' : n.toFixed(1).replace('.', ','))
    people(sure, seated[0].cast)
    const before = (n: number) => (q: string) => at(got, [q]) < n, bike = bicycle().sort((a, b) => a - b), of = moments(list, got), every = (q: string) => got.has(q), sorted = open(every).sort((a, b) => at(got, ['place:' + a]) - at(got, ['place:' + b]))
    // From the first to the last round, whoever sits behind which door.
    const range = (id: string) => { const n = all.map((v) => at(v.got, [id])), [a, b] = [Math.min(...n), Math.max(...n)]; return a === b ? '' : a + ' до ' + b }
    const old = (cost: Record<string, number>) => RARE.filter((k: string) => cost[k]), frame = mean(bicycle([FRAME]))
    const long = (cost: Record<string, number>, had: Had) => (old(cost).join() === FRAME ? low(ITEMS[FRAME].name) + ': ' + num(frame) + ', Сосновый бор' : old(cost).length ? 'колёса, цепь, руль и седло: ' + num(mean(bike)) + ' (в 8 играх из 10 от ' + bike[20] + ' до ' + bike[180] + '), старые велосипеды, бор и карьер' : waits(cost, had).slice(0, 1).map((w) => ITEMS[w.k].name + ' × ' + w.n + ': ' + num(w.trips) + ', ' + ZONES[w.zone].name).join())
    const row = (n: number, gate: number, name: string, cost: Record<string, number>, span = '') => {
      // The first rounds know what he has, but not how much of it.
      const had = whole(cost, before(n)) < Infinity ? before(n) : before(4)
      return pad(n, 5) + pad(span, 9) + pad(gate < n ? gate : '', 7) + pad(name, 66) + pad(Object.keys(cost).length ? num(Math.max(whole(cost, had), old(cost).join() === FRAME ? frame : old(cost).length ? mean(bike) : 0)) : '', 9) + long(cost, had)
    }
    const head = pad('круг', 5) + pad('иначе', 9) + pad('видно', 7) + pad('ступень', 66) + pad('вылазок', 9) + 'чего ждёт дольше всего: вещь × сколько: вылазок, где её больше всего'
    out.push('ЛЕСТНИЦА «СЕВЕРНОГО РУБЕЖА»', '', 'Кто это считал: frontend/src/racer/severLadder.test.ts, по таблицам и костям самой игры, по ' + TRIPS + ' вылазок в каждое место.', 'Круг: в каком по счёту обходе это впервые можно получить. Иначе: если жители сидят в других местах. Видно: с какого круга он видит цену.',
      'Вылазок: сколько в среднем нужно с пустым складом, если каждый раз ехать туда, где больше всего недостающего, открывать всё, к чему есть ключ, и обыскивать дюжину', 'мертвецов. Вылазка ' + OUTING / 60 + ' минут игры. Удача реже одного раза за десять вылазок не в счёт.', 'Жители в этой таблице: ' + Object.entries(seated[0].cast).map(([p, k]) => FOLK[k].name + ', ' + FOLK[k].job + ': ' + ZONES[SPOT[p].zone].name).join('; ') + '.', '')
    const tales = [[7, vault.errand, vault.DID], [8, mall.errand, mall.DID8], [12, flight.errand, flight.DID12]].map(([zone, next, DID]: any) => [zone, tale(zone, next, DID)] as [number, string[]])
    out.push('ВЕХИ: всё, что нужно построить, сделать и собрать от прошлой вехи до этой, вместе', pad('круг', 5) + pad('веха', 34) + pad('вылазок', 9) + 'чего ждёт дольше всего; что для этого строят и делают')
    const had = new Set<string>(), goals: [string, string[]][] = [...['ride:bike', 'ride:moto', 'ride:grom'].map((id) => [nameOf(id), [id]] as [string, string[]]), ['Все комнаты до последнего уровня', Object.entries(ROOMS as Record<string, any>).map(([id, p]) => 'room:' + id + ':' + p.levels.length)]]
    goals.forEach(([name, ids], i) => {
      const seen = new Set<string>(), more = ids.flatMap((id) => behind(got, list, id, seen)).filter((v) => !had.has(v.id)), cost = sum(more.map((v) => v.cost)), n = at(got, ids), by = before(i ? n : 8), trips = whole(cost, by)
      more.forEach((v) => had.add(v.id))
      out.push(pad(n, 5) + pad(name, 34) + pad(num(i ? trips : Math.max(trips, mean(bike))), 9) + long(cost, by) + '; ' + more.map((v) => low(nameOf(v.id))).join(', '))
    })
    out.push('', '1. ВСЁ, ЧТО СТРОЯТ, ДЕЛАЮТ И СОБИРАЮТ', head)
    for (const v of list.map((q) => ({ ...q, n: at(got, [q.id]), g: at(got, q.gate) })).sort((a, b) => a.n - b.n || a.g - b.g)) out.push(row(v.n, v.g, nameOf(v.id), v.cost, range(v.id)))
    out.push('', '2. СЮЖЕТ, ШАГ ЗА ШАГОМ', head.replace('видно', 'шаг  '))
    STEPS.forEach((step: any, i: number) => { const ids = step.tasks.flatMap(task), line = row(at(got, ids) + 1, 0, nameOf('step:' + i), sum(step.tasks.map(price))); out.push(line.slice(0, 14) + pad(i + 1, 7) + line.slice(21)) })
    out.push('', '3. ЧТО ПРОСЯТ ЖИТЕЛИ, И ТРИ ДАЛЬНИЕ ИСТОРИИ (в скобках круг)')
    for (const who of Object.keys(FOLK)) out.push(FOLK[who].name + ', ' + FOLK[who].job + ': ' + wishes(who).map((id) => nameOf(id) + ' (' + at(got, [id]) + ')').join(', '))
    for (const [zone, l] of tales) out.push(ZONES[zone].name + ': ' + l.map((id) => DEEDS[id] + ' (' + at(got, [id]) + ')').join(', '))
    out.push('', '4. МЕСТА И ДОРОГИ', pad('круг', 5) + pad('место', 20) + pad('чем', 16) + pad('после чего', 40) + 'мертвецов на дороге (на колёсах каждый сбитый за двоих)')
    for (const r of [...RUNS].sort((a: any, b: any) => at(got, ['place:' + a.to]) - at(got, ['place:' + b.to])) as any[]) out.push(pad(at(got, ['place:' + r.to]), 5) + pad(ZONES[r.to].name, 20) + pad(['пешком', 'велосипед', 'мотоцикл', '«Гром»'][farOf(r.to)], 16) + pad(r.after ? 'свободна ' + low(nameOf('free:' + r.after)).replace('свободная ', '') : r.from ? 'оттуда: ' + ZONES[r.from].name : '', 40) + r.groups.reduce((a: number, g: any) => a + g.n, 0))
    out.push('', '5. КТО ГДЕ СИДИТ (по ' + games + ' жеребьёвкам, ' + all.length + ' разных) И В КАКОМ КРУГЕ ОН ДОМА')
    for (const k of Object.keys(FOLK)) {
      const where: Record<number, number> = {}
      for (const { cast, n } of all) { const z = SPOT[Object.keys(cast).find((p) => cast[p] === k)!].zone; where[z] = (where[z] || 0) + n }
      out.push(pad(FOLK[k].name + ', ' + FOLK[k].job, 22) + pad('круг ' + range('who:' + k), 16) + Object.entries(where).sort((a, b) => b[1] - a[1]).map(([z, m]) => ZONES[+z].name + ' ' + Math.round((m / games) * 100) + '%').join(', '))
    }
    const late = (k: string) => all.filter((v) => at(v.got, ['who:' + k]) > at(v.got, ['ride:grom'])).reduce((a, v) => a + v.n, 0) / games, held = (k: string) => list.filter((v) => { const n = (q: boolean) => all.filter((w) => at(w.got, ['who:' + k]) > at(w.got, ['ride:grom']) === q).map((w) => at(w.got, [v.id]) > at(w.got, ['ride:grom'])); return n(true).every(Boolean) && !n(false).every(Boolean) }).map((v) => low(nameOf(v.id)))
    for (const k of ['gunsmith', 'farmer']) out.push(FOLK[k].name + ', ' + FOLK[k].job + ', только после «Грома»: ' + Math.round(late(k) * 100) + '% игр. Тогда так же поздно: ' + (held(k).join(', ') || 'больше ничего'))
    out.push('', '6. ЧЕРТЕЖИ: сколько вылазок, если ездить только туда, с ломом и без взлома сейфов')
    for (const [k, p] of Object.entries(PLANS as Record<string, any>)) out.push(pad(ITEMS[k].name, 14) + p.from.map((z: number) => ZONES[z].name + ' ' + num(printed(z, k, (q) => ['door:bar', 'door:latch'].includes(q)))).join(', '))
    out.push('', '7. ГДЕ НАЙТИ: что он читает, когда не хватает только этого', pad('вещь', 24) + pad('нужно', 7) + pad('есть', 6) + pad('открыто', 9) + pad('подсказка', 76) + 'где это на деле, штук за вылазку, ближние места первыми')
    const raws = Object.keys(ITEMS).filter((k) => !RECIPES[k] && list.some((v) => v.cost[k])), lies = (k: string) => sorted.map((z) => [z, mean(each(z, k, every))]).filter(([, n]) => n >= STEADY).slice(0, 5).map(([z, n]) => ZONES[z].name + ' ' + num(n) + ' (' + mostly(z, k, every) + ')').join(', ') || got.get('thing:' + k)?.way.by || 'большая удача'
    for (const k of raws) {
      const m = of(k), text = data.FROM[k] || ''
      out.push(pad(ITEMS[k].name, 24) + pad(m, 7) + pad(at(got, ['thing:' + k]), 6) + pad(meant(sure, k, text).some((w) => at(got, w.needs) <= m) ? 'да' : 'ещё нет', 9) + pad(text, 76) + lies(k))
    }
    out.push('То, чего ни одна цена не просит:')
    for (const k of Object.keys(data.FROM)) if (!raws.includes(k) && !GONE.includes(k)) out.push(pad(ITEMS[k].name, 31) + pad(at(got, ['thing:' + k]) < Infinity ? at(got, ['thing:' + k]) : '', 15) + pad(data.FROM[k], 76) + lies(k))
    const only = (why: string) => Object.keys(ITEMS).filter((k) => uses(k, list).join() === why).map((k) => low(ITEMS[k].name)).join(', ') || 'таких вещей нет'
    out.push('', 'Замкнутые круги: ' + (troubles(people(any, seated[0].cast), walk(any)).concat(troubles(sure, got)).join('; ') || 'нет ни одного, ни при какой жеребьёвке, и без удачи тоже'))
    out.push('Просят раньше, чем это можно найти (просят в круге, есть в круге): ' + raws.filter((k) => of(k) < at(got, ['thing:' + k]) && at(got, ['thing:' + k]) > 3).map((k) => low(ITEMS[k].name) + ' ' + of(k) + ', ' + at(got, ['thing:' + k])).join('; '))
    out.push('Никому ни для чего не нужно: ' + only(''), 'Годится только на обмен на крыше торгового города: ' + only('рынок на крыше'))
    out.push('Без метки на карте: ' + raws.filter((k) => !SOURCE[k]).map((k) => low(ITEMS[k].name)).join(', '))
    out.push('Нигде не найти, осталось только в старых играх: ' + GONE.map((k) => low(ITEMS[k].name)).join(', '))
    out.push('Только удача, ' + Object.keys(LIE).length + ' больших частей, каждая примерно раз в 16 вылазок: ' + Object.keys(LIE).map((k) => low(ITEMS[k].name)).join(', '))
    out.push('', '8. СКОЛЬКО ЧЕГО ПРИНОСИТ ОДНА ВЫЛАЗКА, если есть все ключи (в скобках: ещё столько даёт разводной ключ, разобрать машины)', pad('', 24) + sorted.map((z) => pad(ZONES[z].name.replace(/^(Дуб|Чёрн)\S+ лес$/, '$1. лес').split(/ (?!лес)/).at(-1), 13)).join(''))
    for (const k of Object.keys(ITEMS)) if (outings.some((m) => m?.has(k))) out.push(pad(ITEMS[k].name, 24) + sorted.map((z) => { const n = mean(each(z, k, (q) => q !== 'thing:wrench')), w = mean(each(z, k, () => true)) - n; return pad((n ? n.toFixed(2) : w ? '0' : '') + (w > 0.05 ? '(' + w.toFixed(1) + ')' : ''), 13) }).join(''))
    out.push('', '9. ВСЁ, ЧТО ЕСТЬ: в каком круге и каким путём впервые', pad('круг', 5) + pad('иначе', 9) + pad('что', 66) + 'как')
    const asks = (q: string) => !/^(thing|place:0|stand|node|foe)/.test(q) && nameOf(q)
    for (const [id, { n, way }] of got) if (!/^(tool|door|skill|stand|node|make|at)/.test(id)) { const z = zoneOf(way); out.push(pad(n, 5) + pad(range(id), 9) + pad(nameOf(id), 66) + way.by + (z > 0 ? ', ' + ZONES[z].name : '') + (way.needs.length > 1 || z < 0 ? ' (' + way.needs.filter((q) => q !== 'place:' + z).map((q) => asks(q) || (q.startsWith('thing:') ? low(nameOf(q)) : '')).filter(Boolean).join(', ') + ')' : '')) }
    writeFileSync(process.env.LADDER!, out.map((l) => l.replace(' ()', '').trimEnd()).join('\n') + '\n')
    expect(out.length).toBeGreaterThan(500)
  })
})
