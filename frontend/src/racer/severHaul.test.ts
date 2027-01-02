import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import { Group } from 'three'
// @ts-ignore: plain JS game module
import { createWorld, lootFor } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import { fresh, note, regrow, restore } from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { BUILDS, FOES, FROM, ITEMS, LOOT, ZONES } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { BOXES, KINDS, PLACES, places } from '../../sever/boxes.js'
// @ts-ignore: plain JS game module
import { AGAIN, WONDER, aims, fallen, goesInto, haul, inLine, luckOf, once, parts, carries, tableOf, turn } from '../../sever/haul.js'
// @ts-ignore: plain JS game module
import { bag } from '../../sever/knock.js'
// @ts-ignore: plain JS game module
import { SPECIAL } from '../../sever/loot.js'
// @ts-ignore: plain JS game module
import { SMALL, total } from '../../sever/nodes.js'
// @ts-ignore: plain JS game module
import { farOf } from '../../sever/cycle.js'
// @ts-ignore: plain JS game module
import { LIE, lies, lucky } from '../../sever/wheels.js'
// @ts-ignore: plain JS game module
import { LANDS, setOut } from '../../sever/wild.js'
// @ts-ignore: plain JS game module
import { spotsOf } from '../../sever/atlas.js'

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

const ALL = Object.keys(PLACES).map(Number), WILD = Object.keys(LANDS).map(Number), BIG = ALL.filter((z) => PLACES[z].n)
const dice = (seed: number) => { let n = seed; return () => (n = (n * 16807) % 2147483647) / 2147483647 }
// He leaves his door for this place. The same game goes on and on, so what he found last time is remembered.
const game = () => { const s = Object.assign(fresh(), { step: 60 }); s.count['get:chip'] = 3; return s }
function leave(s: any, zone: number, r: () => number) {
  s.zone = 0; setOut(s, 0, r)
  s.trips++; s.time += 1900; s.zone = zone; s.bound = spotsOf(zone)[0]?.id
  setOut(s, zone, r); regrow(s, zone)
}
// An outing on which this big part lies in its place.
const trip = (k: string) => { let n = 1; while (!lucky({ trips: n }, k)) n++; return n }
const boxes = (zone: number) => (zone === 3 ? [4, 4] : [PLACES[zone].n || LANDS[zone].crates, 0])
const sums = (lists: any[][]) => { const n: Record<string, number> = {}; for (const o of lists.flat()) if (o) n[o.k] = (n[o.k] || 0) + o.n; return n }
const all = (h: any) => [...h.boxes.map((b: any) => b.list), ...h.reds]
const small = (n: Record<string, number>) => SMALL.reduce((a: number, k: string) => a + (n[k] || 0), 0)
const world = (s: any) => createWorld(new Group(), s, true)

describe('Sever: whose box it is', () => {
  it('gives every place three owners of its own, and every owner a name, a look and things', () => {
    expect(KINDS.length).toBeGreaterThanOrEqual(8)
    expect(new Set(KINDS.map((k: string) => BOXES[k].name)).size).toBe(KINDS.length)
    for (const k of KINDS) {
      expect(BOXES[k].name.length, k).toBeLessThan(24)
      expect(typeof BOXES[k].draw, k).toBe('function')
      expect(BOXES[k].parts.every((p: string) => SMALL.includes(p)), k).toBe(true)
      expect(ALL.some((z) => PLACES[z].kinds.includes(k)), k).toBe(true)
    }
    for (const z of ALL) { expect(new Set(PLACES[z].kinds).size, ZONES[z].name).toBe(3); expect(PLACES[z].kinds.every((k: string) => BOXES[k])).toBe(true) }
    expect(new Set(ALL.map((z) => [...PLACES[z].kinds].sort().join())).size).toBe(ALL.length)
  })
  it('puts two or three of them into every outing, and other ones the next time', () => {
    for (const z of ALL) {
      const s = game(), r = dice(z * 31 + 7), seen = new Set<string>()
      for (let i = 0; i < 40; i++) { leave(s, z, r); const own = haul(s, z, ...boxes(z)).boxes.map((b: any) => b.kind), n = new Set(own).size; expect(n).toBeGreaterThanOrEqual(2); expect(n).toBeLessThanOrEqual(3); seen.add([...own].sort().join()) }
      expect(seen.size, ZONES[z].name).toBeGreaterThan(6)
    }
  })
  it('knows a place for every small part, all of the motorcycle within reach of feet and bicycle, and no two places are alike', () => {
    for (const k of SMALL) { expect(places(k).length, k).toBeGreaterThan(0); expect(FROM[k], k).toBeTruthy(); expect(FROM[k].length, k).toBeLessThan(34) }
    for (const k of Object.keys(total('moto')).filter((p) => SMALL.includes(p))) expect(places(k).some((z: number) => farOf(z) < 2), k).toBe(true)
    for (const k of Object.keys(total('grom')).filter((p) => SMALL.includes(p))) expect(places(k).some((z: number) => farOf(z) < 3), k).toBe(true)
    // And he is not sent to where only the motorcycle gets to while he still puts it together: no such place is named.
    for (const k of Object.keys(total('moto')).filter((p) => SMALL.includes(p))) expect(FROM[k].split(', ').map((n: string) => farOf(ZONES.findIndex((z: any) => z.name === n)) < 2), k).not.toContain(false)
    // What a place has most of is not what any other one has most of together with the same second thing.
    const top = ALL.map((z) => Object.entries(PLACES[z].parts as Record<string, number>).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k).sort().join())
    expect(new Set(top).size).toBe(ALL.length)
    // Rubber rings he meets in many places, long before he knows what they are good for.
    expect(places('gasket').filter((z: number) => farOf(z) < 2).length).toBeGreaterThanOrEqual(3)
  })
  it('promises on the card of a place only what he meets there again and again: what grows there, and what the boxes are full of', () => {
    for (const z of ALL) {
      const { common, parts: own } = PLACES[z], s = game(), n: Record<string, number> = {}
      leave(s, z, dice(z * 19 + 3))
      for (const o of world(s).objects) if (o.node) n[o.node.gives[0]] = (n[o.node.gives[0]] || 0) + 1
      expect([common.length, new Set(common).size], ZONES[z].name).toEqual([4, 4])
      for (const k of common) { expect(ITEMS[k], k).toBeTruthy(); if (SMALL.includes(k)) expect(own[k], ZONES[z].name + ' ' + k).toBeGreaterThan(1.5); else expect(n[k] || 0, ZONES[z].name + ' ' + k).toBeGreaterThan(3) }
      // What kind of wood stands there he reads on it, if any does.
      const wood = ['log', 'birchlog', 'oaklog', 'maplelog'].sort((a, b) => (n[b] || 0) - (n[a] || 0))[0]
      if ((n[wood] || 0) > 9 && wood !== 'log') expect(common, ZONES[z].name).toContain(wood)
    }
  })
})

describe('Sever: what an outing brings', () => {
  it('brings ten to sixteen small parts near his home and more farther out, never a single one and never a heap', () => {
    const mean: Record<number, number> = {}
    for (const z of ALL) {
      const s = game(), r = dice(z * 77 + 5); let sum = 0
      for (let i = 0; i < 200; i++) { leave(s, z, r); const n = small(parts(s, z)); expect(n, ZONES[z].name).toBeGreaterThanOrEqual(9); expect(n, ZONES[z].name).toBeLessThanOrEqual(21); sum += n / 200 }
      mean[z] = sum
    }
    for (const z of ALL) { const [low, high] = [[10, 12.5], [11, 14.5], [14, 17.5], [17, 19.5]][farOf(z)]; expect(mean[z], ZONES[z].name).toBeGreaterThan(low); expect(mean[z], ZONES[z].name).toBeLessThan(high) }
  })
  it('puts exactly these parts into the boxes, and one thing that nobody expects', () => {
    for (const z of ALL) {
      const s = game(), r = dice(z * 13 + 3), gifts: string[] = []
      for (let i = 0; i < 60; i++) {
        leave(s, z, r)
        const h = haul(s, z, ...boxes(z)), n = sums(all(h)), want = parts(s, z), gift = h.boxes.find((b: any) => b.gift)?.gift
        for (const k of SMALL) expect(n[k] || 0, ZONES[z].name + ' ' + k).toBeGreaterThanOrEqual(want[k] || 0)
        expect(small(n) - small(want)).toBeLessThanOrEqual(4)
        expect(gift, ZONES[z].name).toBeTruthy()
        // Nobody opens a box for nothing, and there is room for all of it.
        for (const l of all(h)) { expect(l.length).toBe(10); expect(l.some(Boolean)).toBe(true); for (const o of l) if (o) expect(o.n).toBeLessThanOrEqual(ITEMS[o.k].max || 1) }
        gifts.push(gift)
      }
      expect(new Set(gifts).size, ZONES[z].name).toBeGreaterThan(3)
    }
  })
  it('has something for his engines in nearly every box he opens, the red ones of the depot as well', () => {
    for (const z of ALL) {
      const s = game(), r = dice(z * 41 + 9); let n = 0, none = 0
      for (let i = 0; i < 150; i++) { leave(s, z, r); for (const l of all(haul(s, z, ...boxes(z)))) { n++; if (!l.some((o: any) => o && SMALL.includes(o.k))) none++ } }
      expect(none / n, ZONES[z].name).toBeLessThan(0.14)
    }
  })
  it('leaves food, bandages, iron and all the rest as much of it as ever', () => {
    // By the table of the place: chance times amount for every box, whoever it belongs to.
    for (const z of WILD) {
      const s = game(), r = dice(z * 5 + 1), n = LANDS[z].crates, got: Record<string, number> = {}
      s.cleared = 9; for (const road of ['bor', 'quarry']) s.count['clear:' + road] = 1
      for (let i = 0; i < 500; i++) { leave(s, z, r); for (const [k, m] of Object.entries(sums(all(haul(s, z, n))))) got[k] = (got[k] || 0) + m / 500 }
      for (const [k, [a, b, c]] of Object.entries(tableOf(s, z) as Record<string, number[]>)) {
        if (SPECIAL.includes(k)) continue
        const want = n * c * (a + b) / 2, gift = PLACES[z].gift.some((g: any[]) => g[0] === k)
        expect(got[k], ZONES[z].name + ' ' + k).toBeGreaterThan(want * 0.8); if (!gift && want > 0.4) expect(got[k], ZONES[z].name + ' ' + k).toBeLessThan(want * 1.2)
      }
    }
    // What may be a surprise is neither food nor medicine nor metal he builds with.
    for (const z of ALL) for (const [k] of PLACES[z].gift) if (k !== 'honey') { expect(!!ITEMS[k].food || !!ITEMS[k].water || !!ITEMS[k].hp, k).toBe(false); expect(['iron', 'ingot', 'steel', 'log', 'plank', 'plate'].includes(k), k).toBe(false) }
  })
  it('never has two handfuls of one special thing, in boxes, cupboards and pockets together', () => {
    for (const z of [2, 3, 9, 11, 4, 5]) {
      const s = game(), r = dice(z * 3 + 11)
      for (let i = 0; i < (z > 3 && z < 9 ? 4 : 14); i++) {
        leave(s, z, r); s.places = {}
        const w = world(s), stacks: Record<string, number> = {}, see = (l: any[]) => { for (const o of l) if (o && SPECIAL.includes(o.k)) stacks[o.k] = (stacks[o.k] || 0) + 1 }
        for (const o of w.objects) if (o.loot) see(o.loot)
        for (const f of w.place?.finds || []) if (!f.piece) see(w.place.fill(f))
        for (let k = 0; k < 30; k++) for (const kind of ['soldier', 'cop', 'riot']) see(carries(s, FOES[kind], w.odd))
        for (const [k, n] of Object.entries(stacks)) expect(n, ZONES[z].name + ' ' + k).toBe(1)
      }
    }
  })
  it.each(BIG)('has no second handful behind doors he has broken open before, and the same things after a new start: place %i', (z) => {
    const s = game(), r = dice(z * 29 + 5), lay = (W: any) => Object.fromEntries(W.place.finds.filter((f: any) => !f.piece).map((f: any) => [f.id, W.place.fill(f).filter(Boolean).map((v: any) => v.k + ' ' + v.n).sort().join(', ')]))
    for (let visit = 0; visit < 3; visit++) {
      leave(s, z, r); s.open = {}
      const W = world(s), here = lay(W), n: Record<string, number> = {}
      for (const text of Object.values(here) as string[]) for (const k of SPECIAL) if (text.split(', ').some((v) => v.startsWith(k + ' '))) n[k] = (n[k] || 0) + 1
      for (const [k, many] of Object.entries(n)) expect(many, ZONES[z].name + ' ' + k + ' on visit ' + (visit + 1)).toBe(1)
      // He opens all the doors, and the page is loaded again while he is there.
      for (const d of W.place.doors) if (!d.free && d.lock !== 'held') s.open[d.id] = 1
      expect(lay(world(s)), ZONES[z].name + ' after a new start').toEqual(here)
      // The locks stay broken for a while, also for the next outing.
      for (const d of W.place.doors) if (d.lock && d.lock !== 'held') ((s.places[z] ??= {}).cut ??= {})[d.id] = { t: s.time, g: d.lock === 'saw' ? 2 : 1 }
    }
  })
  it('puts something else into the rucksack behind a door when the place has that already', () => {
    for (const z of ALL) for (let i = 0; i < 200; i++) {
      const s = game(), r = dice(z * 997 + i * 13 + 1), odd = new Set(['spring', 'battery']); luckOf(s).not = ['motor']
      const list = once(s, odd, (not: string[]) => bag(z, r, not)), kinds = list.map(([k]: [string]) => k)
      expect(kinds.length, ZONES[z].name).toBeGreaterThan(0)
      for (const k of ['spring', 'battery', 'motor']) expect(kinds, ZONES[z].name).not.toContain(k)
      // What it holds of them now lies nowhere else any more.
      for (const k of kinds) if (SPECIAL.includes(k)) expect(odd.has(k), k).toBe(true)
    }
    // Nobody has told it anything: then it is what it always was.
    const seen = new Set<string>(); for (let i = 0; i < 300; i++) seen.add(bag(9, dice(i * 31 + 5))[0][0])
    expect(seen.has('spring') && seen.has('battery') && seen.has('motor')).toBe(true)
  })
  it('has what he brought home last time less often', () => {
    const s = game(), r = dice(99); let one = 0, two = 0, last = false
    for (let i = 0; i < 1500; i++) {
      leave(s, 9, r)
      const has = !!sums(all(haul(s, 9, 4))).spring
      if (last) { two++; if (has) one++ }
      if (has) note(s, 'get:spring', 1)
      last = has
    }
    const again = one / two
    let base = 0; const q = game(), r2 = dice(7); for (let i = 0; i < 1500; i++) { leave(q, 9, r2); if (sums(all(haul(q, 9, 4))).spring) base += 1 / 1500 }
    expect(base).toBeGreaterThan(0.35)
    expect(again).toBeLessThan(base * (AGAIN + 0.12))
  })
  it('has what he lost when he died out there again the very next time, as often as ever', () => {
    const r = dice(77), has = (s: any) => sums(all(haul(s, 3, ...boxes(3)))).battery > 0, n = { ever: 0, home: 0, dead: 0 }, N = 900
    for (let i = 0; i < N; i++) {
      const s = game(); leave(s, 3, r); if (has(s)) n.ever++
      note(s, 'get:battery', 1)
      const d = JSON.parse(JSON.stringify(s))
      leave(s, 3, r); if (has(s)) n.home++
      // He dies: his next way leads out of his own yard, without having come home.
      fallen(d); d.trips++; d.time += 1900; d.zone = 3; setOut(d, 3, r); if (has(d)) n.dead++
    }
    expect(n.ever / N).toBeGreaterThan(0.1)
    expect(n.home / n.ever).toBeLessThan(0.6)
    expect(Math.abs(n.dead - n.ever) / N).toBeLessThan(0.06)
  })
  it('gives the boards in one red box, as long as the story asks for them', () => {
    const s = fresh(), r = dice(21), chips = () => { leave(s, 3, r); const { reds } = haul(s, 3, 4, 4); return [reds.filter((l: any[]) => l.some((o) => o?.k === 'chip')).length, sums(reds).chip || 0] }
    for (let i = 0; i < 30; i++) expect(chips()).toEqual([1, 3])
    // He has found as many: from now on they are a rare thing like the others, and never more than two.
    note(s, 'get:chip', 3)
    const later = Array.from({ length: 60 }, () => { const [boxes, n] = chips(); if (n) note(s, 'get:chip', n); return [boxes, n] })
    expect(later.every(([boxes, n]) => boxes < 2 && n < 3)).toBe(true)
    expect([later.some(([, n]) => n > 0), later.some(([, n]) => !n)]).toEqual([true, true])
  })
  it('is the same after a new start of the page, and other games lose nothing by it', () => {
    for (const z of [1, 3, 9]) {
      const s = game()
      // Nobody is out there without what he came on.
      if (z > 2) { s.built.push({ t: 'bike', x: 3, z: 3, rot: 0, store: Array(6).fill(null) }); s.cycle.out = true }
      leave(s, z, dice(z + 40))
      const look = (w: any) => w.objects.filter((o: any) => o.loot).map((o: any) => [o.t, o.box, o.x, o.z, o.name, o.loot])
      const before = look(world(s)), again = restore(JSON.stringify(s))
      expect(again.luck.seed).toBe(s.luck.seed)
      expect(look(world(again))).toEqual(before)
    }
    // A game that knows nothing of it, and one that says nonsense about it.
    for (const luck of [undefined, null, 7, 'x', {}, { seed: -4 }, { seed: 5, not: 'all', last: [1, 'spring'], sum: 3, gifts: {}, t: 'now' }] as any[]) {
      const s = game(); s.zone = 2; s.wild = { zone: 2, spot: spotsOf(2)[0].id, seed: 77, ground: 'pit', sky: 'day', event: null, trips: 3 }; s.luck = luck
      const back = restore(JSON.stringify(s)), w = world(back)
      expect(luckOf(back).seed).toBeGreaterThan(0)
      expect(w.objects.filter((o: any) => o.box).length).toBe(4)
      expect(Array.isArray(back.luck.not) && Array.isArray(back.luck.last) && Array.isArray(back.luck.gifts)).toBe(true)
    }
    // What he has left in a box he has looked into is still there.
    const s = game(); leave(s, 1, dice(3)); const box = world(s).objects.find((o: any) => o.box); s.rests[box.id] = [{ k: 'gasket', n: 7 }, null]
    expect(world(restore(JSON.stringify(s))).objects.find((o: any) => o.id === box.id).loot[0]).toEqual({ k: 'gasket', n: 7 })
  })
  it('keeps what he finds on one way through two places in mind, and starts anew at his own door', () => {
    const s = game(), r = dice(5)
    leave(s, 9, r); note(s, 'get:spring', 2)
    s.zone = 11; setOut(s, 11, r)
    expect(s.luck.not).toContain('spring')
    s.zone = 0; setOut(s, 0, r); turn(s, 0, r)
    expect(s.luck.last).toEqual(['spring'])
    // What is made at the furnace at home is no find.
    note(s, 'craft:spring', 4)
    let free = 0; for (let i = 0; i < 300; i++) { const q = JSON.parse(JSON.stringify(s)); q.zone = 9; setOut(q, 9, r); if (!q.luck.not.includes('spring')) free++ }
    expect(free / 300).toBeGreaterThan(0.15); expect(free / 300).toBeLessThan(0.45)
  })
})

describe('Sever: the boxes in the big places', () => {
  it.each(BIG)('stand outside in place %i, where he gets to them, and never in anything', (zone) => {
    const s = game(), r = dice(zone + 2)
    for (let i = 0; i < 3; i++) {
      leave(s, zone, r)
      const w = world(s), own = w.objects.filter((o: any) => o.box), [x0, z0] = w.start, job = w.chase({ x: x0, z: z0, l: 0 }, 4000)
      for (let k = 0; k < 400 && !job.work(4000); k++);
      expect(own.length).toBe(PLACES[zone].n)
      for (const o of own) {
        expect(w.place.roomAt(o.x, o.z, 0)).toBeNull()
        expect(w.place.hits(o.x, o.z, 0.45, null, 0), ZONES[zone].name + [o.x, o.z]).toBeFalsy()
        let near = false; for (let a = 0; a < 6.28 && !near; a += 0.39) near = job.maps[0].cost({ x: o.x + Math.cos(a) * 1.2, z: o.z + Math.sin(a) * 1.2 }) < 1e8
        expect(near, ZONES[zone].name + [o.x, o.z]).toBe(true)
      }
    }
  })
  it('have many more corners in every place than boxes, so that they stand elsewhere every time', () => {
    for (const zone of BIG) { const w = createWorld(new Group(), Object.assign(game(), { zone }), true) as any; expect(PLACES[zone].at.filter(([x, z]: any) => !w.place.hits(x, z, 0.5)).length, ZONES[zone].name).toBeGreaterThanOrEqual(PLACES[zone].n + 4) }
  })
  it('put a part of it into workbenches, boots and shelves, and altogether it is what the place is good for', () => {
    for (const z of [4, 5]) {
      const s = game(), r = dice(z + 60)
      for (let i = 0; i < 3; i++) {
        leave(s, z, r); s.places = {}
        const w = world(s), inside = sums(w.place.finds.filter((f: any) => !f.piece).map((f: any) => w.place.fill(f))), out = sums(w.objects.filter((o: any) => o.box).map((o: any) => o.loot)), want = parts(s, z)
        expect(small(inside)).toBeGreaterThan(1)
        for (const k of Object.keys(want)) expect((inside[k] || 0) + (out[k] || 0), k).toBeGreaterThanOrEqual(want[k])
        expect(small(inside) + small(out)).toBeLessThanOrEqual(small(want) + 4)
      }
    }
  })
})

describe('Sever: the big parts are luck now', () => {
  it('lie somewhere about once in fifteen outings, and no task asks for one', () => {
    // What has a spot in which place, see layout.js, world.js and the plans of farm, town and hospital: five places have none.
    const spots: Record<number, string[]> = { 3: ['gastank', 'v8'], 4: ['frame', 'radiator'], 5: ['gearbox', 'block'], 6: ['pump', 'tyre'], 9: ['frame', 'tyre'], 10: ['block', 'bigwheel'], 11: ['pump'] }
    let n = 0
    for (const z of ALL) for (let i = 0; i < 400; i++) if ((spots[z] || []).some((k) => lies({ ...fresh(), zone: z, trips: i }, k))) n++
    expect(ALL.length * 400 / n).toBeGreaterThan(11); expect(ALL.length * 400 / n).toBeLessThan(21)
  })
  it('lies at its old spot then, and nowhere in all other outings', () => {
    for (const [z, k] of [[3, 'v8'], [3, 'gastank'], [9, 'frame'], [10, 'block'], [4, 'radiator'], [5, 'gearbox']] as [number, string][]) {
      const s = game(); leave(s, z, dice(8))
      const there = (w: any) => [...w.objects, ...(w.place?.finds || [])].filter((o: any) => o.piece && (o.find ? w.place.fill(o).some(Boolean) : !o.empty)).map((o: any) => o.piece)
      s.trips = 0; while (Object.keys(LIE).some((q) => lucky(s, q))) s.trips++; expect(there(world(s)), k).toEqual([])
      s.trips = trip(k); expect(there(world(s)), k).toContain(k)
      // He has it: then it lies nowhere any more.
      s.chest[0] = { k, n: LIE[k].car || 1 }; if (k !== 'tyre') expect(there(world(s)), k).not.toContain(k)
    }
  })
})

describe('Sever: what it is good for', () => {
  it('stays dark until he has a stand for the motorcycle, then it is one line', () => {
    const s = fresh()
    for (const k of SMALL) { expect(goesInto(s, k), k).toEqual(['пока непонятно']); expect(WONDER[k].length, k).toBeLessThanOrEqual(48); expect(WONDER[k]).not.toMatch(/[—–]/) }
    expect(goesInto(s, 'log')).toEqual([])
    // Nuts have always been good for something.
    expect(goesInto(s, 'bolts', 3)).toEqual([])
    s.built.push({ t: 'garage', x: 0, z: 0, rot: 0 })
    expect(goesInto(s, 'gasket')).toEqual(['мотоцикл, двигатель'])
    expect(goesInto(s, 'jet')).toEqual(['мотоцикл, карбюратор'])
    expect(goesInto(s, 'spring', 5)).toEqual(['мотоцикл'])
    s.built.push({ t: 'carbay', x: 0, z: 0, rot: 0 })
    expect(goesInto(s, 'gasket')).toEqual(['мотоцикл и «Гром»'])
    s.built.push({ t: 'moto', x: 0, z: 0, rot: 0, store: [] })
    expect(goesInto(s, 'gasket')).toEqual(['«Гром», двигатель V8'])
    for (const k of SMALL) expect(('Для чего: ' + goesInto(s, k)[0]).length, k).toBeLessThan(42)
  })
  it('names the vehicle once, not before its stand is there, and no longer when it drives', () => {
    // The price of the motorcycle in the table of buildings is all of its nodes in one sum: its name must not come in by that door.
    const s = fresh(), name = BUILDS.moto.name
    for (const k of SMALL) expect(aims(s, k, [name]), k).toEqual(['пока непонятно'])
    expect(aims(s, 'bolts', ['Лом', name, 'Кувалда'])).toEqual(['лом', 'кувалда'])
    s.built.push({ t: 'garage', x: 0, z: 0, rot: 0 })
    expect(aims(s, 'gasket', [name])).toEqual(['мотоцикл, двигатель'])
    expect(aims(s, 'bolts', ['Лом', name, 'Кувалда'])).toEqual(['мотоцикл', 'лом', 'кувалда'])
    s.built.push({ t: 'moto', x: 0, z: 0, rot: 0, store: [] })
    // From then on it is what can still be hung on it, and when all of that hangs there as well he need not keep any more of them.
    expect(aims(s, 'bolts', ['Лом', name])).toEqual(['таран', 'щитки', 'большие сумки', 'канистра на раме', 'лом'])
    expect(aims(s, 'spoke', [name])).toEqual(['шипы', 'большие сумки'])
    s.built.at(-1).kit = { ram: 1, plates: 1, lamp: 1, spikes: 1, bags: 1, turbo: 1, can: 1 }
    expect([aims(s, 'bolts', ['Лом', name]), aims(s, 'spoke', [name])]).toEqual([['лом'], ['всё уже собрано']])
    // Unless there is a room for the car: then its nodes want them.
    s.built.push({ t: 'carbay', x: 0, z: 0, rot: 0, car: 1 })
    expect(aims(s, 'gasket', [name])).toEqual(['«Гром», двигатель V8'])
    // A big part in one piece is a whole node, whoever sees it knows of what.
    expect(aims(fresh(), 'block', [name])).toEqual(['мотоцикл, двигатель']); expect(aims(fresh(), 'bigwheel', [])).toEqual(['«Гром», колёса'])
    for (const k of Object.keys(LIE)) expect(('Для чего: ' + aims(fresh(), k, [])[0]).length, k).toBeLessThan(43)
  })
  it('says where a thing is found and what it is for in one line each', () => {
    const text = (h: string) => h.replace(/<[^>]+>/g, '')
    expect(text(inLine('Для чего', ['мотоцикл', 'бензопила', 'пистолет', 'дробовик'], ' и другое'))).toBe('Для чего: мотоцикл, бензопила и другое.')
    expect(text(inLine('Для чего', ['пистолет', 'дробовик'], ' и другое'))).toBe('Для чего: пистолет, дробовик.')
    expect(text(inLine('Где взять', ['полиция', 'карманы полицейских и всех, кто у них служил']))).toBe('Где взять: полиция.')
    // Every place in the game, on a wide glass and on a narrow one. The bicycle keeps its old words: they are three letters longer.
    const wide = globalThis.innerWidth
    for (const w of [734, 667]) {
      globalThis.innerWidth = w
      for (const [k, v] of Object.entries(FROM as Record<string, string>)) { const l = text(inLine('Где взять', v.split(', '))); expect(l, k).not.toMatch(/[—–]|undefined/); if (!/^старые велосипеды/.test(v)) expect(l.length, l).toBeLessThanOrEqual(w < 720 ? 39 : 43) }
      for (const k of SMALL) expect(text(inLine('Где взять', FROM[k].split(', '))), k).toContain(ZONES[places(k)[0]].name)
    }
    globalThis.innerWidth = wide
    // No box in the quarry has a spring any more, see tableOf().
    expect(LOOT.army.spring).toBeUndefined()
  })
})
