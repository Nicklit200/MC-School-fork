import { afterEach, describe, expect, it, vi } from 'vitest'

// This file plays for a minute and more without a pause. Between two tests the worker has to hear the answers of vitest, otherwise that
// one gives up on it although every test has passed.
const pause = globalThis.setImmediate
afterEach(() => new Promise<void>((done) => { pause(() => done()) }))
// @ts-ignore: three comes without types
import { Group } from 'three'
// @ts-ignore: plain JS game module
import { createWorld, footprint } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import { fresh, regrow, restore } from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { FOES, LOOT, NODES } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { SPOTS, spotsOf } from '../../sever/atlas.js'
// @ts-ignore: plain JS game module
import { GROUNDS, LANDS, SKIES, draw, mark, setOut, sweep, titleOf, wake } from '../../sever/wild.js'
// @ts-ignore: plain JS game module
import { KINDS, MOST, announce, arriving, createHappening, find, finish, happens, leftOf, ringOf, signsOn, voice, whither } from '../../sever/events.js'
// @ts-ignore: plain JS game module
import { TABLE, createRadio, plates } from '../../sever/radio.js'
// @ts-ignore: plain JS game module
import { MARKS } from '../../sever/icons.js'
// @ts-ignore: plain JS game module
import { LIE, lucky } from '../../sever/wheels.js'
// @ts-ignore: plain JS game module
import { random } from '../../sever/loot.js'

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

const ZONES = Object.keys(LANDS).map(Number)
// A wood of this kind. more: what else the save says, event, ground: what the dice would say.
const wood = (zone: number, seed: number, { ground = '', event = null as string | null, ...more }: Record<string, any> = {}) => {
  const s = Object.assign(fresh(), { zone, trips: seed }, more), needs = event && KINDS[event].ground?.(zone)
  s.wild = { zone, spot: spotsOf(zone)[0].id, seed: seed * 7919 + 31, ground: needs || ground || Object.keys(LANDS[zone].grounds)[seed % Object.keys(LANDS[zone].grounds).length], sky: Object.keys(LANDS[zone].skies)[0], event, trips: 4, dry: 0, last: [] }
  return { s, world: createWorld(new Group(), s, true) }
}
// An outing on which this big part lies in its place in one piece: that is luck now, see wheels.js.
const trip = (k: string) => { let n = 1; while (!lucky({ trips: n }, k)) n++; return n }
const count = (world: any) => { const n: Record<string, number> = {}; for (const o of world.objects) if (o.node || o.loot) n[o.t] = (n[o.t] || 0) + 1; return n }
// Everything one has to get to can be got to, and nothing stands in anything.
function check({ s, world }: any, id: string) {
  const [x, z] = world.start, job = world.chase({ x, z, l: 0 }, 900)
  expect(job.work(60000)).toBe(true)
  const m = job.maps[0], free = (X: number, Z: number) => m.cost({ x: X, z: Z }) < 1e8 && !world.blocked(X, Z, 0.24, 'foe', 0)
  const reach = (o: any, r: number) => { for (let a = 0; a < 6.28; a += 0.39) for (let q = r * 0.5; q <= r + 0.01; q += 0.25) if (free(o.x + Math.cos(a) * q, o.z + Math.sin(a) * q)) return true; return false }
  expect(world.blocked(x, z, 0.4, 'hero', 0), id).toBe(false)
  const things = world.objects.filter((o: any) => o.node || o.loot || o.store)
  expect(things.filter((o: any) => !reach(o, (o.r || 0.3) * (o.size || 1) + 0.9)).map((o: any) => o.t), id + ' out of reach').toEqual([])
  expect(things.filter((o: any) => world.place.hits(o.x, o.z, (o.r || 0) * (o.size || 1) * 0.85, null, 0)).map((o: any) => o.t), id + ' in something').toEqual([])
  expect(world.spawns.filter((f: any) => !reach(f, 1)).map((f: any) => f.kind), id + ' foes shut in').toEqual([])
  expect(world.spawns.filter((f: any) => Math.hypot(f.x - x, f.z - z) < 7.5).map((f: any) => f.kind), id + ' foes at the way in').toEqual([])
  for (const q of world.place.W.marks || []) expect(reach({ x: q.door.x + Math.sin(q.door.turn) * 0.8, z: q.door.z + Math.cos(q.door.turn) * 0.8 }, 0.6), id + ' door of ' + q.t).toBe(true)
  // He can leave on every side.
  for (const [nx, nz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { let ok = 0, all = 0; for (let u = 1 - world.edge; u < world.edge - 1; u += 0.5) { all++; if (m.cost({ x: nx ? nx * (world.edge - 0.5) : u, z: nz ? nz * (world.edge - 0.5) : u }) < 1e8) ok++ } expect(ok / all, id + ' side ' + [nx, nz]).toBeGreaterThan(0.3) }
  return s
}

describe('Sever: every wood is another one', () => {
  it('is drawn anew on every trip, and never looks like one of the last three', () => {
    for (const zone of ZONES) {
      const s = fresh(), dice = random(zone * 11), seen: string[] = [], skies: string[] = [], seeds = new Set()
      s.count['zone:' + zone] = 1
      for (let i = 0; i < 60; i++) {
        setOut(s, 0, dice); setOut(s, zone, dice)
        const w = s.wild
        expect(GROUNDS.includes(w.ground) || ['railway', 'siding', 'swath'].includes(w.ground)).toBe(true)
        expect(SKIES[w.sky], w.sky).toBeTruthy()
        if (!w.event) expect(seen.slice(-3)).not.toContain(w.ground)
        if (!(s.signs as any[]).some((q) => q.seed === w.seed && q.seen)) expect(skies.at(-1)).not.toBe(w.sky)
        seen.push(w.ground); skies.push(w.sky); seeds.add(w.seed)
      }
      expect(seeds.size).toBe(60)
      expect(new Set(seen).size, zone + ' ' + [...new Set(seen)]).toBeGreaterThanOrEqual([2, 10].includes(zone) ? 5 : 7)
    }
    expect(Object.keys(LANDS[1].grounds).length + Object.keys(LANDS[11].grounds).filter((k) => !LANDS[1].grounds[k]).length).toBeGreaterThanOrEqual(8)
    expect(new Set([...Object.keys(LANDS[2].grounds), ...Object.keys(LANDS[10].grounds)]).size).toBeGreaterThanOrEqual(5)
  })

  it('goes to the point of the map he has chosen, and starts friendly', () => {
    const s = fresh()
    s.bound = 'pine3'
    setOut(s, 1)
    expect(s.wild).toMatchObject({ zone: 1, spot: 'pine3', event: null, ground: 'glade', sky: 'day' })
    expect(titleOf(s, 1)).toBe('Южный бор')
    expect(titleOf(s, 3)).toBe('Грузовое депо')
    // A point that belongs to another kind of place counts for nothing.
    s.bound = 'pine3'
    setOut(s, 2)
    expect(s.wild.spot).toBe('mine1')
    // At home he keeps the memory of where he was.
    setOut(s, 0)
    expect(s.wild.zone).toBe(2)
  })

  it('is the same wood again when the page is loaded anew, whatever he has taken there', () => {
    const { s, world } = wood(1, 3), first = world.objects.filter((o: any) => o.node), gone = first.find((o: any) => o.t === 'tree')
    s.taken[gone.id] = s.time
    const again = createWorld(new Group(), restore(JSON.stringify(s), null), false), place = (o: any) => o.t + ':' + o.x.toFixed(3) + ':' + o.z.toFixed(3) + ':' + o.id
    expect(again.objects.filter((o: any) => o.node).map(place)).toEqual(first.filter((o: any) => o !== gone).map(place))
    expect(again.start).toEqual(world.start)
    expect(again.spawns).toEqual(world.spawns)
  }, 30000)

  it('leaves nothing behind in the save, however often he goes', () => {
    const s = fresh(), dice = random(5)
    for (let i = 0; i < 30; i++) {
      const zone = ZONES[i % 5]
      s.zone = zone; s.trips++
      setOut(s, zone, dice); regrow(s, zone)
      for (let k = 0; k < 40; k++) s.taken[mark(s.wild) + k] = s.time
      s.rests[mark(s.wild) + 99] = [{ k: 'nails', n: 2 }]
      ;(s.places[zone] = { loot: { a: { t: 0 } } })
    }
    expect(Object.keys(s.taken).length).toBe(40)
    setOut(s, 0, dice)
    expect(Object.keys(s.taken).length + Object.keys(s.rests).length + Object.keys(s.places).length).toBe(0)
    // What was taken at home is nobody else's business.
    s.taken['0:4'] = 7
    sweep(s)
    expect(s.taken).toEqual({ '0:4': 7 })
  })

  it('wakes up whoever stood in the old wood or the old quarry in a new one, where one comes in', () => {
    for (const zone of [1, 2]) {
      const old = JSON.parse(JSON.stringify(Object.assign(fresh(), { zone, x: 9, z: -9, follow: { k: 'carpenter', hp: 80, left: 3, met: 1, go: 1, x: 3, z: 3 } })))
      delete old.wild; delete old.signs
      const s = restore(JSON.stringify(old), null)
      expect(wake(s)).toBe(true)
      expect(wake(s)).toBe(false)
      expect(s.follow.x).toBeUndefined()
      const world = createWorld(new Group(), s, true)
      expect([s.x, s.z]).toEqual(world.start)
    }
    expect(wake(fresh())).toBe(false)
    // A damaged entry is no reason to lose a game.
    const s = restore(JSON.stringify(Object.assign(fresh(), { zone: 1, wild: { zone: 1, seed: 'x' }, signs: [{ spot: 'nowhere', kind: 'plane', left: 2 }, 7, { spot: 'pine1', kind: 'camp', left: 2 }] })), null)
    expect(s.wild).toBeUndefined()
    expect(s.signs).toEqual([{ spot: 'pine1', kind: 'camp', left: 2 }])
  }, 30000)

  it('knows the cells nobody fits in without asking for every one of them again when something goes', () => {
    // At home, in a wood, in the town and in the city: the quick way says the same as the slow one, for the hero and for the others.
    for (const zone of [0, 1, 5, 8]) {
      const s = Object.assign(fresh(), { zone, trips: 3 }), world = zone === 1 ? wood(1, 3).world : createWorld(new Group(), s, true), slow = (who: string) => { const { N, at } = world.grid(who), out = new Uint8Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) out[j * N + i] = world.blocked(at(i), at(j), 0.3, who) ? 1 : 0; return out }
      const same = (what: string) => { for (const who of ['hero', 'foe', 'any']) { const a = world.grid(who).cells, b = slow(who); let wrong = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) wrong++; expect(wrong, zone + ' ' + who + ' ' + what).toBe(0) } }
      same('at first')
      // Something is taken away, something new stands there.
      for (const o of world.objects.filter((v: any) => v.r && v.node).slice(0, 4)) world.remove(o)
      same('after four are gone')
    }
  }, 60000)

  it('shows everything he can gather: no tree is there only for the axe', () => {
    // Twice the same wood: what was drawn once is used again, and that must be a picture, too.
    for (const zone of ZONES) for (const seed of [3, 3, 8]) {
      const { world } = wood(zone, seed), points = (o: any) => { let n = 0; o.g.traverse((m: any) => { if (m.isMesh && m.visible) n += m.geometry.attributes.position.count }); return n }
      expect(world.objects.filter((o: any) => o.node && (points(o) < 12 || !o.g.parent)).map((o: any) => o.t), zone + ' ' + seed).toEqual([])
    }
  })

  it('draws by weight, and what is not wanted only when there is nothing else', () => {
    expect(draw({ a: 1, b: 3 }, () => 0.1)).toBe('a')
    expect(draw({ a: 1, b: 3 }, () => 0.9)).toBe('b')
    expect(draw({ a: 1, b: 3 }, () => 0.9, ['b'])).toBe('a')
    expect(draw({ a: 1 }, () => 0.9, ['a'])).toBe('a')
  })
})

describe.each(ZONES)('Sever: woods and mines of the kind %i', (zone) => {
  const land = LANDS[zone]
  it('bring as much as ever, and all of it can be reached', () => {
    for (let i = 0; i < 4; i++) {
      const ground = Object.keys(land.grounds)[(i * 2) % Object.keys(land.grounds).length], w = wood(zone, 40 + i, { ground, folk: i % 2 ? { smelter: { x: 0, z: 0, t: 0 } } : {} }), n = count(w.world), id = ground + ' ' + (40 + i)
      for (const [k, v] of Object.entries(land.grows) as [string, number][]) expect(Math.abs((n[k] || 0) - v), id + ' ' + k).toBeLessThanOrEqual(Math.ceil(v * 0.1))
      expect(n.crate, id).toBe(land.crates)
      // Titanium only for somebody who has been told where to look.
      expect(n.titan || 0).toBe(zone === 10 && i % 2 ? land.titan : 0)
      expect(Object.keys(n).every((k) => k === 'crate' || k === 'titan' || land.grows[k])).toBe(true)
      for (const f of w.world.spawns) expect(FOES[f.kind], f.kind).toBeTruthy()
      check(w, id)
    }
  }, 60000)
})

describe('Sever: what a trip brings', () => {
  it('stays within ten per cent of what the old wood and the old quarry had', () => {
    const old = { 1: { birch: 13, tree: 17, rock: 7, stick: 16, grass: 18, bush: 11, pebble: 7 }, 2: { ore: 14, copper: 8, coal: 9, rock: 6, lead: 3, sulfur: 2, tree: 5, pebble: 14, stick: 7, grass: 8, bush: 4 } } as Record<number, Record<string, number>>
    const sum = (l: object) => Object.values(l).reduce((a, b) => a + b, 0), worth = (l: Record<string, number>) => Object.entries(l).reduce((a, [k, n]) => a + n * NODES[k].gives[1], 0)
    for (const zone of [1, 2]) for (const f of [sum, worth]) expect(Math.abs(f(LANDS[zone].grows) / f(old[zone]) - 1)).toBeLessThan(0.1)
    // Easy ore near by: no lead, no sulfur and no titanium there.
    for (const k of ['lead', 'sulfur']) { expect(LANDS[2].grows[k]).toBeUndefined(); expect(LANDS[10].grows[k]).toBeGreaterThan(4) }
    expect(LANDS[2].titan).toBeUndefined()
    expect(LANDS[9].grows.oak).toBeGreaterThan(5)
    expect(LANDS[11].grows.maple).toBeGreaterThan(5)
  })
})

describe('Sever: something has happened', () => {
  it('about every second time, never on the first trip, never the same twice, and for certain after three times nothing', () => {
    const s = fresh(), dice = random(77)
    let n = 0, dry = 0, was = ''
    setOut(s, 1, dice)
    expect(s.wild.event).toBeNull()
    for (const zone of ZONES) s.count['zone:' + zone] = 1
    for (let i = 0; i < 1500; i++) {
      s.signs = []
      const zone = ZONES[i % 5]
      setOut(s, zone, dice)
      const e = s.wild.event
      if (e) { n++; expect(e).not.toBe(was); expect(KINDS[e].zones).toContain(zone); was = e; dry = 0 } else expect(++dry).toBeLessThanOrEqual(3)
    }
    expect(n / 1500).toBeGreaterThan(0.4)
    expect(n / 1500).toBeLessThan(0.55)
    expect(happens(s, 1, { trips: 0, dry: 9 }, dice)).toBeNull()
  })

  it('in the first oak wood, as long as he needs its parts, a motorcycle has gone into a tree', () => {
    const s = fresh(), old = { trips: 4, dry: 0, past: ['camp'] }, zone = LIE.frame.zone
    for (let i = 0; i < 20; i++) expect(happens(s, zone, old, random(i + 1))).toBe('moto')
    // Never the same twice, not a second time, and nobody tells him of one that he does not need any more.
    expect(happens(s, zone, { ...old, past: ['moto'] }, random(3))).not.toBe('moto')
    s.count['zone:' + zone] = 1
    expect(new Set(Array.from({ length: 40 }, (_, i) => happens(s, zone, old, random(i + 1)))).size).toBeGreaterThan(3)
    for (const k of ['frame', 'tyre']) {
      const w = wood(zone, 3, { event: 'moto', trips: trip(k) }), stage = w.world.place.W.stage
      const f = w.world.place.finds.find((v: any) => v.piece === k); expect(Math.hypot(f.x - stage.x, f.z - stage.z), k).toBeLessThan(6)
    }
    const w = wood(zone, 3, { event: 'moto' })
    // And in his bag the battery: without it nobody ever gets a motorcycle to run, and boxes have one only now and then.
    expect(w.world.place.finds.find((v: any) => v.o?.sure?.battery)?.o.title).toBe('Рюкзак мотоциклиста')
    expect(LOOT.depot.battery[2]).toBeGreaterThan(0.1)
  }, 30000)

  it.each(Object.keys(KINDS))('%s: it stands there with something to gain and somebody who guards it', (kind) => {
    const k = KINDS[kind]
    expect(MARKS[k.icon], k.icon).toBeTruthy()
    expect(k.name && k.hint && k.line.length > 1 && k.spy.length > 1).toBeTruthy()
    for (const text of [k.name, k.hint, ...k.line, ...k.spy]) expect(text).not.toMatch(/[—–]/)
    for (const zone of k.zones.slice(0, 2)) for (const seed of [2, 9]) {
      const w = wood(zone, seed, { event: kind }), { world } = w, W = world.place.W, id = [kind, zone, seed].join(' ')
      expect(W.stage, id).toMatchObject({ kind })
      const ring = ringOf(zone), guards = world.spawns.filter((f: any) => f.guard)
      expect(guards.length, id).toBeGreaterThanOrEqual(k.guard[ring].length + (k.dead?.[ring] || 0))
      expect(world.place.finds.filter((f: any) => f.o.prize).length, id).toBeGreaterThan(0)
      // What is good comes from the good ones, see prints.js.
      expect(Math.max(0, ...world.place.finds.map((f: any) => f.o.print || 0)), id).toBe(k.worth)
      check(w, id)
    }
  }, 90000)

  it('two things ROOMS can use: a wagon and a caravan, each a closed box with one door', () => {
    const train = wood(10, 4, { event: 'train' }).world, trailer = wood(9, 5, { event: 'trailer' }).world
    const boxes = [...train.objects.filter((o: any) => o.t === 'wagon'), ...trailer.objects.filter((o: any) => o.t === 'trailer')]
    expect(boxes.length).toBe(3)
    for (const o of boxes) {
      const world = o.t === 'wagon' ? train : trailer, d = world.place.doors.find((v: any) => Math.hypot(v.x - o.door.x, v.z - o.door.z) < 0.05), R = world.place.roomAt(o.x, o.z, 0)
      expect(d.lock).toBe('bar')
      expect(R.open).toBe(false)
      expect([d.a, d.b]).toContain(R)
      // He stands before it on the outside.
      expect(world.place.roomAt(o.door.x + Math.sin(o.door.turn) * 0.7, o.door.z + Math.cos(o.door.turn) * 0.7, 0)).toBeNull()
      expect(world.place.finds.filter((f: any) => f.R === R).length).toBeGreaterThan(0)
    }
  }, 60000)

  it('the dead of the column get up when he comes near', () => {
    const { s, world } = wood(11, 6, { event: 'convoy' }), foes = world.spawns.map((f: any) => ({ ...f })), said: string[] = []
    const h = createHappening({ s, world, foes, speak: (t: string) => said.push(t), save() {}, busy: () => false }), lying = foes.filter((f: any) => f.dormant)
    expect(lying.length).toBe(KINDS.convoy.dead[3])
    h.enter()
    Object.assign(s, { x: world.start[0], z: world.start[1] }); h.tick(1)
    expect(lying.every((f: any) => f.dormant)).toBe(true)
    expect(said).toEqual([])
    // The mark on the small map comes when he is near enough to see it.
    const st = h.stage
    Object.assign(s, { x: st.x + 60, z: st.z }); expect(h.mark()).toBeNull()
    Object.assign(s, { x: st.x + 24, z: st.z }); expect(h.mark()).toBe(st)
    Object.assign(s, { x: lying[0].x + 1, z: lying[0].z }); h.tick(1)
    expect(lying[0].dormant).toBe(false)
    expect(said.length).toBe(1)
    h.tick(1); expect(said.length).toBe(1)
    expect(s.signs).toMatchObject([{ kind: 'convoy', seen: 1, told: 0, left: 2 }])
  }, 30000)

  it('a part of a motorcycle or of the car that lies there by luck lies where it belongs, as long as he needs it', () => {
    const k = 'frame', was = LIE[k].zone
    LIE[k].zone = 9
    try {
      const trips = trip(k), a = wood(9, 12, { trips }).world, b = wood(9, 12, { trips, bag: [{ k: 'frame', n: 1 }, ...Array(39).fill(null)] }).world, c = wood(9, 13, { trips, event: 'moto' }).world
      const part = (w: any) => w.place.finds.find((f: any) => f.piece === k)
      expect(part(a)).toBeTruthy()
      expect(part(b)).toBeUndefined()
      // Nothing else has moved by that.
      const plan = (w: any) => w.objects.filter((o: any) => o.node).map((o: any) => o.t + o.x.toFixed(2) + o.z.toFixed(2))
      expect(plan(b)).toEqual(plan(a))
      // Where somebody has crashed they lie beside his motorcycle.
      const p = part(c), st = c.place.W.stage
      expect(Math.hypot(p.x - st.x, p.z - st.z)).toBeLessThan(4)
    } finally { LIE[k].zone = was }
  }, 60000)
})

describe('Sever: the marks on the map', () => {
  it('stay for two or three trips, and what was told is really there', () => {
    const s = fresh(), dice = random(3)
    s.wild = { trips: 3 }
    const sign = announce(s, (z: number) => z === 1, dice)
    expect(sign).toMatchObject({ told: 1 })
    expect(sign.left === 2 || sign.left === 3).toBe(true)
    expect(signsOn(s, sign.spot)).toEqual([sign])
    s.bound = sign.spot
    setOut(s, 1, dice)
    expect(s.wild).toMatchObject({ event: sign.kind, told: 1, spot: sign.spot })
    // Home, somewhere else, and it runs out.
    s.signs = [{ spot: 'pine1', kind: 'camp', left: 2, told: 1 }]
    arriving(s, null)
    expect(s.signs[0].left).toBe(2)
    arriving(s, 'far'); expect(s.signs[0].left).toBe(1)
    arriving(s, 'mine1'); expect(s.signs).toEqual([])
  })

  it('lead back into the same wood, as he has left it', () => {
    const s = fresh(), dice = random(9)
    s.signs = [{ spot: 'oak1', kind: 'plane', left: 3, told: 1 }]
    s.bound = 'oak1'; s.zone = 9; setOut(s, 9, dice)
    const { seed, ground, sky } = s.wild
    s.taken[mark(s.wild) + 4] = 100
    s.places[9] = { loot: { '0:1:1': { t: 100 } } }
    find(s)
    s.zone = 0; setOut(s, 0, dice)
    expect(Object.keys(s.taken)).toEqual([])
    expect(JSON.stringify(s).length).toBeLessThan(9000)
    const saved = restore(JSON.stringify(s), null)
    saved.bound = 'oak1'; saved.zone = 9; setOut(saved, 9, dice)
    expect(saved.wild).toMatchObject({ seed, ground, sky, event: 'plane' })
    expect(saved.taken).toEqual({ [mark(saved.wild) + 4]: 100 })
    expect(saved.places[9].loot['0:1:1']).toBeTruthy()
    // Nothing is left there: the mark goes.
    finish(saved)
    expect(saved.signs).toEqual([])
  })

  it('are never more than two, and what he finds himself is marked as well', () => {
    const s = fresh(), dice = random(21)
    s.wild = { trips: 3 }
    for (let i = 0; i < 6; i++) announce(s, () => true, dice)
    expect(s.signs.length).toBe(MOST)
    expect(new Set(s.signs.map((q: any) => q.kind)).size).toBe(2)
    s.wild = { zone: 1, spot: 'pine1', seed: 5, ground: 'glade', sky: 'day', event: 'den', trips: 4 }
    find(s); find(s)
    expect(s.signs.length).toBe(MOST)
    expect(s.signs.filter((q: any) => q.kind === 'den').length).toBe(1)
  })

  it('have words that fit, and tell the truth about the direction', () => {
    expect(whither('pine2')).toBe('к западу')
    expect(whither('pine1')).toBe('к северу')
    expect(whither('mine1')).toBe('к востоку')
    expect(whither('pine3')).toBe('к югу')
    for (const { id, zone } of SPOTS as any[]) for (const [kind, k] of Object.entries(KINDS) as any) if (k.zones.includes(zone)) for (const n of [0, 1]) {
      const text = voice({ spot: id, kind }, n)
      expect(text).not.toMatch(/%|undefined|[—–]/)
      expect(plates('Кшш... ' + text).length).toBeLessThanOrEqual(3)
    }
    expect([3, 1, 0].map((left) => leftOf({ left }))).toEqual(['ещё 3 вылазки', 'ещё 1 вылазка', 'последний раз'])
  })
})

describe('Sever: the radio at home', () => {
  afterEach(() => { vi.restoreAllMocks() })
  const set = (more: object, dice = () => 0.1) => {
    const s = Object.assign(fresh(), { trips: 6, wild: { trips: 3 }, x: 0, z: 0 }, more), said: any[] = [], g = { s, dice, play: vi.fn(), save: vi.fn(), speak: vi.fn(), after: (_: number, fn: () => void) => fn(), say: (who: any, list: string[]) => said.push([who, list]), can: (z: number) => z === 1 }
    return { s, g, said, radio: createRadio(g) }
  }
  it('crackles when it has been quiet for a while, once for every time he was out', () => {
    const { s, g, said, radio } = set({})
    expect(radio.call(1)).toBe(false)
    expect(radio.call(20)).toBe(true)
    expect(said.length).toBe(1)
    expect(said[0][1][0]).toMatch(/^Кшш\.\.\. /)
    expect(said[0][0].name).toBe('Рация')
    expect(s.signs.length).toBe(1)
    expect(g.play).toHaveBeenCalledWith('ether')
    // Not again before he has been out.
    expect(radio.call(99)).toBe(false)
    s.trips += 2
    expect(radio.call(99)).toBe(true)
    // Two marks are enough.
    s.trips += 2
    expect(radio.call(99)).toBe(false)
  })
  it('is silent for a beginner, and about every second time', () => {
    expect(set({ wild: undefined }).radio.call(99)).toBe(false)
    expect(set({ wild: { trips: 1 } }).radio.call(99)).toBe(false)
    const { s, radio } = set({}, () => 0.9)
    expect(radio.call(99)).toBe(false)
    expect(s.wild.air).toBe(s.trips)
  })
  it('speaks from the table when he is near it', () => {
    const { said, radio } = set({ x: TABLE.x, z: TABLE.z + 2 })
    radio.call(99)
    expect([said[0][0].x, said[0][0].z]).toEqual([TABLE.x, TABLE.z])
    expect(footprint('table')).toBeTruthy()
  })
})
