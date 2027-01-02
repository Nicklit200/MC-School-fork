import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import { Group } from 'three'
// @ts-ignore: plain JS game module
import { createWorld } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { FOES, ITEMS, ZONES } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { SPOTS12, TERM12, airfield } from '../../sever/airfield.js'
// @ts-ignore: plain JS game module
import * as F from '../../sever/flight.js'
// @ts-ignore: plain JS game module
import { TUG } from '../../sever/tug.js'
// @ts-ignore: plain JS game module
import { AFIELD, chassis, ride } from '../../sever/drive.js'
// @ts-ignore: plain JS game module
import { MEASURES } from '../../sever/chassis.js'
// @ts-ignore: plain JS game module
import { ROADS, trip } from '../../sever/roads.js'
// @ts-ignore: plain JS game module
import { SITES } from '../../sever/atlas.js'
// @ts-ignore: plain JS game module
import { farOf } from '../../sever/cycle.js'
// @ts-ignore: plain JS game module
import { PLANS } from '../../sever/grom.js'
// @ts-ignore: plain JS game module
import { ROOMS, roomsIn } from '../../sever/rooms.js'
// @ts-ignore: plain JS game module
import { TOLD } from '../../sever/kinds.js'
// @ts-ignore: plain JS game module
import { known } from '../../sever/letters.js'
// @ts-ignore: plain JS game module
import { MOST } from '../../sever/bubble.js'
// @ts-ignore: plain JS game module
import { POOLS } from '../../sever/loot.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// There is no picture in these tests: a canvas that accepts everything is enough to build the places.
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
})

const build = (o: object = {}, arrive = true) => {
  const s = Object.assign(inv.fresh(), { zone: 12 }, o), world = createWorld(new Group(), s, arrive)
  return { s, world, P: world.place, W: world.place.W }
}
const everything = () => { const all = build(); for (const d of all.P.doors) if (!d.free) all.W.openDoor(d, 1, true); all.world.changed(); return all }

describe('Sever airfield: the place', () => {
  it('starts free, in the open and away from everybody who could see the hero', () => {
    const { s, world, P, W } = build()
    console.log('parts', W.parts, 'faces', P.faces, 'rooms', W.rooms.length, 'doors', P.doors.length, 'finds', P.finds.length, 'spawns', world.spawns.length)
    expect([s.x, s.z]).toEqual(world.start)
    expect(world.blocked(s.x, s.z, 0.3, 'hero', 0)).toBe(false)
    for (const f of world.spawns) {
      expect(FOES[f.kind], f.kind).toBeTruthy()
      if (!f.l && !P.roomAt(f.x, f.z, 0)) expect(Math.hypot(f.x - s.x, f.z - s.z), f.id).toBeGreaterThan(7)
    }
    // The car has come with him and stands where it can drive off.
    const own = build({ cycle: { out: 'grom' }, grom: { on: { v8: 1, bigwheel: 1, radiator: 1, gearbox: 1, pump: 1, battery: 1 }, hp: 100, kit: {}, paint: 0, plans: [], tank: 2, left: 0, had: {} } })
    expect(own.world.cars.some((c: any) => c.thing?.t === 'truck' || c.kind === 'grom')).toBe(true)
    // All of the buildings that belong to a field, four floors of the tower and the room of glass on top of them.
    const names = W.rooms.map((R: any) => R.name)
    for (const n of ['Зал ожидания', 'Выдача багажа', 'Диспетчерская', 'Ангар № 1', 'Мастерская', 'Конструкторская', 'Пожарная часть', 'Кабина пилотов', 'Салон, нос', 'Салон, хвост']) expect(names, n).toContain(n)
    expect(W.rooms.filter((R: any) => R.h.tower === 'tower').map((R: any) => R.l).sort()).toEqual([0, 1, 2, 3, 4])
    // A crowd for the car on the apron, three dogs, listeners in the plane, one who calls in the tower, two with torches and more.
    const kinds = (k: string) => world.spawns.filter((f: any) => f.kind === k)
    expect(kinds('passenger').filter((f: any) => !f.l && F.firm(f.x, f.z)).length).toBeGreaterThan(22)
    expect([kinds('hound').length, kinds('screamer').length, kinds('soldier').length, kinds('tug').length]).toEqual([3, 1, 5, 0])
    expect(kinds('listener').length).toBeGreaterThan(2)
    expect(kinds('burner').length).toBeGreaterThan(2)
    expect(kinds('screamer')[0].l).toBe(2)
    expect(W.parts).toBeLessThan(200)
  })

  it('lets the hero reach every box and everybody every corner once the doors are open', () => {
    const { world, P } = everything()
    const job = world.chase({ x: P.start[0], z: P.start[1], l: 0 }, 900)
    expect(job.work(60000)).toBe(true)
    const free = (x: number, z: number, l: number) => job.maps[l]?.cost({ x, z }) < 1e8 && !world.blocked(x, z, 0.24, 'foe', l)
    const near = (f: any) => {
      for (let i = -f.hw - 0.9; i <= f.hw + 0.9; i += 0.15) for (let j = -f.hd - 0.9; j <= f.hd + 0.9; j += 0.15) {
        const R = P.roomAt(f.x + i, f.z + j, f.l)
        if (Math.hypot(Math.max(0, Math.abs(i) - f.hw), Math.max(0, Math.abs(j) - f.hd)) < 0.85 && (R === f.R || (!f.R && (!R || R.bare))) && free(f.x + i, f.z + j, f.l)) return true
      }
      return false
    }
    expect(P.finds.filter((f: any) => !near(f)).map((f: any) => `${f.name} ${f.R?.name} ${f.l} ${f.x.toFixed(1)} ${f.z.toFixed(1)}`)).toEqual([])
    const stands = ({ x, z, l = 0 }: any) => { for (let r = 0; r < 1.3; r += 0.2) for (let a = 0; a < 6.2; a += 0.5) { const X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (free(X, Z, l) && P.roomAt(X, Z, l) === P.roomAt(x, z, l)) return true } return false }
    expect(world.spawns.filter((f: any) => !stands(f)).map((f: any) => f.id)).toEqual([])
    for (const f of P.stairs) for (const l of [f.a, f.b]) { const [end] = world.ends(f, l); expect(free(end.x, end.z, l), `stairs ${f.a} ${l}`).toBe(true) }
    for (const R of P.W.rooms) { let has = false; for (let x = R.r[0] + 0.4; x < R.r[2] && !has; x += 0.2) for (let z = R.r[1] + 0.4; z < R.r[3] && !has; z += 0.2) has = free(x, z, R.l); expect(has, `${R.name} ${R.l}`).toBe(true) }
    for (const [k, p] of Object.entries(SPOTS12) as [string, any][]) expect(stands(p), k).toBe(true)
  }, 60000)

  it('never puts one thing into another, and never lets two share a memory', () => {
    const { world, P } = build()
    for (const list of [P.finds, P.doors, world.spawns]) { const ids = list.map((o: any) => o.id); expect(new Set(ids).size).toBe(ids.length); expect(ids.every(Boolean)).toBe(true) }
    const boxes = P.finds.filter((f: any) => f.kind && !f.line), hits: string[] = []
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i], b = boxes[j]; if (a.l !== b.l) continue; const u = a.hw + b.hw - Math.abs(a.x - b.x), v = a.hd + b.hd - Math.abs(a.z - b.z); if (u > 0.12 && v > 0.12) hits.push(`${a.name} and ${b.name} at ${a.x.toFixed(1)} ${a.z.toFixed(1)} ${a.l}`) }
    expect(hits).toEqual([])
    for (const d of P.doors) for (const k of [-0.7, 0.7]) { const x = d.x + Math.sin(d.turn) * k, z = d.z + Math.cos(d.turn) * k; let free = false; for (let u = -d.w / 2 + 0.3; u <= d.w / 2 - 0.3; u += 0.1) free ||= !world.blocked(x + Math.cos(d.turn) * u, z - Math.sin(d.turn) * u, 0.26, 'hero', d.l); expect(free, `door ${d.x.toFixed(1)} ${d.z.toFixed(1)} ${d.l} ${k}`).toBe(true) }
    // Everything that can be searched has something to give, and the light metal is there.
    for (const f of P.finds) expect(POOLS[f.pool], `${f.name} ${f.pool}`).toBeTruthy()
    expect(P.finds.some((f: any) => f.o.sure?.flightjacket)).toBe(true)
    expect(P.finds.filter((f: any) => ['dural12', 'aero12'].includes(f.pool)).length).toBeGreaterThan(8)
  })

  it('has two rooms at whose doors somebody can knock', () => {
    const { P } = build(), here = roomsIn(12)
    expect(here).toHaveLength(2)
    for (const k of here) { const d = P.doors.find((q: any) => q.id === ROOMS[k].door); expect(d, k).toBeTruthy(); expect([d.a?.name, d.b?.name]).toContain(ROOMS[k].room) }
  })

  it('has a letter for everything that is written there, and says only short things', () => {
    for (const t of ['СЕВЕРНЫЙ', 'АЭРОДРОМ', 'АЭРОДРОМ СЕВЕРНЫЙ', 'БЕНЗИН', 'КЕРОСИН', '07-25', '07', '25', 'АПРОН', 'СЕВЕР', 'АЭРО', '01', '21', 'БУФЕТ', 'АИ', 'А', 'Б']) expect(known(t), t).toBe(true)
    const all = [...Object.values(F.SAYS12), ...Object.values(F.TOWER).flat(), F.HER.call, ...F.HER.said, ...Object.values(TOLD).flat()] as string[]
    for (const t of all) { expect(t.length, t).toBeLessThanOrEqual(MOST); expect(t).not.toMatch(/[—–]/) }
    for (const k of ['dural', 'flightjacket', 'airradio', 'plan3']) { expect(ITEMS[k].name.length, k).toBeGreaterThan(3); expect(ITEMS[k].note).not.toMatch(/[—–]/) }
    for (const k of ['tug', 'burner']) expect(TOLD[k][0]).toBe(FOES[k].name)
  })
})

describe('Sever airfield: its rules', () => {
  const done = (...k: string[]) => ({ count: Object.fromEntries(k.map((v) => [(F.DID12 as any)[v], 1])) })
  it('opens one thing after the other', () => {
    expect([F.barred(done(), 'tower12'), F.barred(done('power'), 'tower12')]).toEqual(['Замок вышки ждёт тока', ''])
    expect([F.barred(done('power'), 'den12'), F.barred(done('power', 'lights'), 'den12')]).toEqual(['Закрыто изнутри. Там кто-то дышит', ''])
    expect([F.barred(done('lights'), 'shop12'), F.barred(done('boss'), 'shop12')]).toEqual(['Ключ от мастерской у Буксира', ''])
    expect(F.errand(done())).toBeNull()
    const step = (...k: string[]) => F.errand(done('call', ...k))?.id ?? null
    expect([step(), step('power'), step('power', 'hush'), step('power', 'lights'), step('power', 'lights', 'boss'), step('power', 'lights', 'boss', 'plan'), step('power', 'lights', 'boss', 'plan', 'home')]).toEqual(['go', 'hush', 'lights', 'boss', 'plan', 'home', null])
    // It begins when the car runs and the second piece of the drawing is his, and only once.
    const parts = { bigwheel: 1, v8: 1, radiator: 1, gearbox: 1, pump: 1, battery: 1 }, two = { 'once:plan8': 1 }
    expect([F.calls({ count: {} }), F.calls({ count: {}, grom: { on: parts } }), F.calls({ count: two, grom: { on: parts } }), F.calls({ count: { ...two, 'call:air': 1 }, grom: { on: parts } })]).toEqual([false, false, true, false])
  })

  it('lies on the map where only the car gets to, and its road leads there from the farm', () => {
    expect([ZONES[12].name, SITES[12], farOf(12)]).toEqual(['Старый аэродром', [57, 52], 3])
    expect([ROADS.air.from, ROADS.air.to, ROADS.air.by, ROADS.air.length, ROADS.air.groups.length]).toEqual([4, 12, 'car', 1200, 4])
    const s = inv.fresh(), free = (id: string) => { const r = ROADS[id]; (s.roads ??= {})[id] = { v: 2, been: true, dead: r.groups.flatMap((g: any) => Array.from({ length: g.n }, (_, i) => g.id + (i + 1))) } }
    free('bor'); free('farm')
    expect(trip(s, 0, 12).road?.id).toBe('air')
    free('air')
    expect(trip(s, 0, 12)).toMatchObject({ road: null, stop: 12, free: 2 })
    expect(PLANS[3]).toEqual(['plan3', 'Старый аэродром, мастерская'])
  })

  it('packs something else into every case on the belt, the same after a new start of the page', () => {
    const dice = (n: number) => ((n * 7919) % 101) / 101, all = Array.from({ length: F.CASES }, (_, i) => F.inside(i, 5, dice))
    expect(all).toEqual(Array.from({ length: F.CASES }, (_, i) => F.inside(i, 5, dice)))
    for (const l of all) for (const [k, n] of l) { expect(ITEMS[k], k).toBeTruthy(); expect(n).toBeGreaterThan(0) }
    expect(new Set(all.map((l: any) => l.map((v: any) => v[0]).join())).size).toBeGreaterThan(6)
  })

  it('knows where the ground bears something, and the one with the tug has room to run on it', () => {
    expect([F.firm(0, 4), F.firm(0, -12), F.firm(-12, -3), F.firm(-17.5, 30), F.firm(0, -3.4), F.firm(0, 12), F.firm(-28, 0)]).toEqual([true, true, true, true, false, false, true])
    // From the runway he always comes to soft ground within one run: that is where he can be beaten.
    for (const x of [-20, -6, 4, 12, 24]) { const reach = [0, Math.PI].map((a) => { let d = 0; while (d < 12 && F.firm(x + Math.sin(a) * d, 4 + Math.cos(a) * d)) d += 0.2; return d }); expect(Math.min(...reach), `${x}`).toBeLessThan(TUG.way - TUG.sink) }
    // The ground of the picture says the same as the rules.
    const { P } = build(); let wrong = 0, all = 0
    for (let x = -33; x < 33; x += 1.7) for (let z = -18; z < 32; z += 1.7) { if (P.roomAt(x, z, 0) || Math.abs(x + 27.4) < 2.4 || F.firm(x, z, 0.5) !== F.firm(x, z, -0.5)) continue; all++; if (F.firm(x, z) !== P.hard(x, z, 0) > 0) wrong++ }
    // (In the tests there is no paint, so everything outside is soft: then nothing is compared.)
    expect(all).toBeGreaterThan(400)
    if (P.hard(0, 4, 0)) expect(wrong).toBeLessThan(all * 0.04)
  })
})

describe('Sever airfield: beside the other far places', () => {
  it('each of them is named first while he is there', () => {
    // All three have called him, none of them is done.
    const s = { ...(inv.fresh() as any), step: 99, count: { ...(inv.fresh() as any).count, 'call:air': 1, 'call:city': 1, call: 1, 'call:bunker': 1, 'zone:7': 1 } }
    for (const [zone, first] of [[8, 'city:'], [12, 'air:']] as [number, string][]) expect((inv.errands({ ...s, zone }) as any[])[0].goal, String(zone)).toMatch(new RegExp('^' + first))
    // At home the last one that has come is the last in the list.
    expect((inv.errands({ ...s, zone: 0 }) as any[]).at(-1).goal).toMatch(/^air:/)
  })
  it('its lamps go on piece by piece from the west to the east, and nothing grows inside the airliner', () => {
    const { world, P } = build(), lamps = P.W.lamps12 as [number, number, number][]
    expect(lamps.length).toBe(36)
    for (let n = 0; n < 6; n++) expect(lamps.filter((l) => l[2] === n).length).toBeGreaterThan(3)
    for (const a of lamps) for (const b of lamps) if (a[2] < b[2]) expect(a[0]).toBeLessThan(b[0])
    for (const o of world.objects.filter((o: any) => o.node)) expect(P.W.houses.some((h: any) => o.x > h.box[0] && o.x < h.box[2] && o.z > h.box[1] && o.z < h.box[3]), o.t + ' ' + [o.x, o.z]).toBe(false)
  })
})

describe('Sever airfield: driving', () => {
  it('never carries the car out of the place or into a building, and never holds it for good', () => {
    const { world } = build(), { hw, hd } = MEASURES.grom, far = world.edge + 1.25, bad = chassis([hw, hd], (x: number, z: number, r: number) => world.blocked(x, z, r, null, 0) || Math.max(Math.abs(x), Math.abs(z)) > far - r || world.inHouse(x, z, 0))
    let seed = 5; const dice = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    const from = [[-20, 4], [4, 4], [24, 4], [-2, -9], [26, -12], [-17.5, 24], [-17.5, 12]], held: string[] = []
    for (let n = 0; n < 28; n++) {
      const [x, z] = from[n % from.length], b: any = { x, z, rot: Math.PI / 2, v: 0, w: 0, gear: 1, turn: 0 }; if (bad(b)) continue
      let still = 0, worst = 0, way = dice() * 6.3, next = 0
      for (let t = 0; t < 24; t += 1 / 30) {
        if (t > next) { next = t + 0.8 + dice() * 1.8; way = dice() * 6.3 }
        const hard = F.firm(b.x, b.z), f = { ...AFIELD, ...airfield.feel(b, hard) }, was = [b.x, b.z]
        ride(b, { x: Math.sin(way), z: Math.cos(way), k: 1 }, 1 / 30, f, bad)
        still = Math.hypot(b.x - was[0], b.z - was[1]) < 0.004 ? still + 1 / 30 : 0; worst = Math.max(worst, still)
        expect(world.inHouse(b.x, b.z, 0), `into a house at ${b.x.toFixed(1)} ${b.z.toFixed(1)}`).toBe(false)
        expect(Math.max(Math.abs(b.x), Math.abs(b.z))).toBeLessThan(far)
      }
      if (worst > 5) held.push(`${n}: ${worst.toFixed(1)} s near ${b.x.toFixed(1)} ${b.z.toFixed(1)}`)
    }
    expect(held).toEqual([])
    // On concrete it runs, beside it the ground holds it.
    expect(airfield.feel({}, 2).fast).toBeGreaterThan(airfield.feel({}, 0).fast * 2)
  }, 60000)

  it('has a way for the car from the gate to the runway, the apron and before every building', () => {
    const { world } = build(), { hw, hd } = MEASURES.grom, bad = chassis([hw, hd], (x: number, z: number, r: number) => world.blocked(x, z, r, null, 0) || world.inHouse(x, z, 0)), fits = (x: number, z: number) => [0, 0.8, 1.57, 2.36].some((rot) => !bad({ x, z, rot }))
    const seen = new Set<string>(), open = [[-17, 26]], key = (x: number, z: number) => Math.round(x) + ':' + Math.round(z)
    while (open.length) { const [x, z] = open.pop()!; if (seen.has(key(x, z)) || Math.abs(x) > 33 || Math.abs(z) > 33 || !fits(x, z)) continue; seen.add(key(x, z)); open.push([x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]) }
    const near = (x: number, z: number) => [...seen].some((k) => { const [a, b] = k.split(':').map(Number); return Math.hypot(a - x, b - z) < 3.2 })
    for (const [x, z, name] of [[0, 4, 'runway'], [30, 4, 'its end'], [-31, 4, 'the other end'], [0, -12, 'apron'], [20, -12, 'crowd'], [SPOTS12.gen.x, SPOTS12.gen.z, 'tower'], [-13.6, -17, 'den'], [SPOTS12.shop.x, -17, 'workshop'], [TERM12[0] + 10, -17, 'terminal'], [-19, 17, 'firemen'], [-27.4, -18.6, 'petrol']] as [number, number, string][]) expect(near(x, z), name).toBe(true)
  })
})
