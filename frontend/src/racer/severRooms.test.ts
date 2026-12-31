import { beforeAll, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { FOLK, ITEMS, SPOT, ZONES } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { SPOTS, isWild } from '../../sever/atlas.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as knock from '../../sever/knock.js'
// @ts-ignore: plain JS game module
import * as people from '../../sever/people.js'
// @ts-ignore: plain JS game module
import { BOXES, ROOMS, boxOf, boxesIn, bunk, roomsIn } from '../../sever/rooms.js'
// @ts-ignore: plain JS game module
import { setOut } from '../../sever/wild.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// Who sits behind which locked door, who knocks where, and what becomes of games from the time of the lodge and the gallery.
// Only rules and words.
type Save = Record<string, any>
const ALL = Object.keys(FOLK), PLACES = Object.keys(SPOT), zone = (p: string) => (SPOT as Save)[p]?.zone as number
const dice = (seed: number) => { let a = (seed * 7919 + 13) | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const home = (...who: string[]) => Object.fromEntries(who.map((k, i) => [k, { x: -12 - i * 3, z: 10, rot: 0, t: 0 }]))
const game = (more: Save = {}) => { const s = inv.fresh() as Save; Object.assign(s, more, { count: { ...s.count, ...more.count } }); return s }
const free = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, { v: 2, open: true, been: true, dead: [] }]))
const RIDE = { built: [{ t: 'bench', x: 0, z: 0 }, { t: 'bike', x: 0, z: 0 }], roads: free('depot', 'oak', 'deep') }
const MOTO = { built: [...RIDE.built, { t: 'moto', x: 0, z: 0 }], roads: free('depot', 'oak', 'deep', 'farm', 'town') }

describe('Sever locked rooms', () => {
  it('are places that exist, each with a door of its own and words that fit for everybody', () => {
    for (const p of PLACES) {
      const q = (SPOT as Save)[p], w = people.WORDS[p]
      expect(ZONES[q.zone], p).toBeTruthy()
      expect([q.room ? !!ROOMS[p] : true, q.box ? !!BOXES[q.box] : true], p).toEqual([true, true])
      if (q.room) expect([ROOMS[p].zone, ROOMS[p].lock === 'bar'], p + ': what opens it').toEqual([q.zone, q.tool.length > 0])
      const texts = [q.title, q.text, ...w.call, w.smell, w.afar, w.post, w.enter]
      for (const t of texts) { expect(typeof t, p).toBe('string'); expect(t, p).not.toMatch(/[—–]|undefined|сторожк|штольн/) }
      expect(Math.max(...w.call.map((t: string) => t.length), w.smell.length), p + ' fits into a plate').toBeLessThanOrEqual(48)
    }
    // Everywhere in the district is somebody: the depot, the oak wood, the deep mine, the farm, the town, the hospital.
    expect([...new Set(PLACES.map(zone))].sort((a, b) => a - b)).toEqual([3, 4, 5, 6, 9, 10])
    expect(new Set(Object.values(ROOMS as Save).map((r) => r.door + r.zone)).size).toBe(Object.keys(ROOMS).length)
    for (const z of [4, 5, 6]) expect(roomsIn(z).length).toBeGreaterThanOrEqual(5)
  })

  it('are drawn anew in every game: 2000 of them', () => {
    const where: Save = {}, first: Save = {}
    for (let i = 0; i < 2000; i++) {
      const s = game(), cast = (s.cast = people.draw(s, dice(i))), at = (k: string) => zone(Object.keys(cast).find((p) => cast[p] === k)!)
      expect(Object.values(cast).sort()).toEqual([...ALL].sort())
      expect(new Set(ALL.map(at)).size, 'one in every place of the map').toBe(5)
      const one = ALL.find((k) => at(k) === 3)!
      expect(['carpenter', 'smelter']).toContain(one)
      expect([4, 5]).toContain(at('mechanic'))
      expect(ALL.some((k) => [9, 10].includes(at(k)))).toBe(true)
      for (const [p, k] of Object.entries(cast)) (where[p] ??= new Set()).add(k)
      first[one] = (first[one] || 0) + 1
      expect(people.draw(s, dice(i + 7)), 'nobody moves when the page is loaded again').toEqual(cast)
    }
    for (const p of PLACES) expect(where[p]?.size, p).toBeGreaterThanOrEqual(zone(p) === 3 || zone(p) === 6 ? 2 : 4)
    // Only the car gets to the hospital, and that is late: whose work he does himself until then never waits there.
    for (const p of PLACES) if (zone(p) === 6) expect([...where[p]].sort(), p).toEqual(['farmer', 'gunsmith'])
    expect(Math.min(first.carpenter, first.smelter)).toBeGreaterThan(850)
  })

  it('from trip to trip he sits behind another door of the same place, as long as nobody has heard him', () => {
    const s = game({ folk: home('carpenter'), cast: { cell: 'carpenter', trailer9: 'smelter', study: 'mechanic', flat: 'gunsmith', ward: 'farmer' } }), seen: Save = {}
    s.count['call:flat'] = 1
    s.count['out:farmer'] = 1
    const r = dice(5)
    for (let i = 0; i < 200; i++) { people.shift(s, r); for (const [p, k] of Object.entries(s.cast)) (seen[k as string] ??= new Set()).add(p) }
    expect(seen.smelter.size).toBe(PLACES.filter((p) => zone(p) === 9).length)
    expect(seen.mechanic.size).toBe(PLACES.filter((p) => zone(p) === 4).length)
    // Who has been heard, who has been out, and who is at home stay where they are.
    expect([[...seen.gunsmith], [...seen.farmer], [...seen.carpenter]]).toEqual([['flat'], ['ward'], ['cell']])
  })

  it('make themselves heard one after the other: first the depot, then the nearest he can get to', () => {
    const s = game({ cast: { office: 'carpenter', wagon10: 'smelter', study: 'mechanic', flat: 'gunsmith', ward: 'farmer' } }), on = () => PLACES.filter((p) => people.calling(s, p)), there = () => PLACES.filter((p) => people.there(s, p) && people.waits(s, s.cast[p]))
    expect([on(), there()], 'in the beginning he is alone').toEqual([[], ['office']])
    Object.assign(s, RIDE)
    expect(on()).toEqual(['office'])
    s.count['call:office'] = 1
    expect(on()).toEqual(['office'])
    // He is out and at home, but he has no place of his own yet.
    s.count['out:carpenter'] = 1
    s.folk = { carpenter: { ...home('carpenter').carpenter, raw: 1 } }
    expect(on()).toEqual([])
    delete s.folk.carpenter.raw
    expect([on(), there()]).toEqual([['wagon10'], ['wagon10', 'study', 'flat', 'ward']])
    s.count['call:wagon10'] = 1
    Object.assign(s, MOTO)
    expect(on(), 'nobody else as long as this one waits').toEqual(['wagon10'])
    s.folk.smelter = home('smelter').smelter
    expect(on()).toHaveLength(1)
    expect([4, 5]).toContain(zone(on()[0]))
    // Farther than his motorcycle goes nobody can be heard, unless he has been there.
    s.folk.mechanic = s.folk.gunsmith = home('gunsmith').gunsmith
    expect(on()).toEqual([])
    s.count['zone:6'] = 1
    expect(on()).toEqual(['ward'])
  })
})

describe('Sever games from the time of the lodge and the gallery', () => {
  const again = (s: Save) => { const q = inv.restore(JSON.stringify(s), null) as Save; q.cast = people.draw(q, dice(3)); return q }
  const seat = (s: Save, k: string) => Object.keys(s.cast).find((p) => s.cast[p] === k)!
  it('whoever was heard there, or was lost there, sits behind another door now, the same person, and that is said once', () => {
    for (const [from, words] of [['lodge', 'Человек из бора ушёл '], ['adit', 'Человек из карьера ушёл ']] as const) for (const who of ALL) for (const lost of [false, true]) {
      const cast = { [from]: who, cell: ALL.find((k) => k !== who)! }
      const s = again(game({ cast, track: from, trips: 9, count: { ['call:' + from]: 1, ...(lost ? { ['out:' + who]: 1, ['way:' + who]: 1, ['met:' + who]: 1 } : {}) } })), p = seat(s, who), z = zone(p)
      expect(z, from + ' ' + who).toBeGreaterThan(2)
      if (who === 'mechanic') expect([4, 5]).toContain(z)
      expect([s.count['call:' + from], s.count[people.heard(p)], s.count['out:' + who], s.track]).toEqual([undefined, 1, undefined, p])
      expect([people.waits(s, who), people.open(s, who), people.calling(s, p)]).toEqual([true, false, true])
      expect(s.news.moved).toHaveLength(1)
      const [line] = s.news.moved
      if (lost) expect(line).toMatch(new RegExp('^' + (FOLK as Save)[who].name + (who === 'farmer' ? ' ушла ' : ' ушёл ') + '.* (Его|Её) видели там\\.$')); else expect(line.startsWith(words)).toBe(true)
      expect(line).toMatch(/ (в депо|на ферму|в городок|в больницу|в дубовый лес|на глубокий рудник)\. /)
      expect(line).not.toMatch(/undefined|[—–]/)
      // Only once: the next time everything is as it should be.
      delete s.news
      const cast2 = { ...s.cast }, next = again(s)
      expect([next.cast, next.news?.moved]).toEqual([cast2, undefined])
    }
  })
  it('both of them at once, and the first one goes to the depot when nobody lives with him yet', () => {
    for (let i = 0; i < 60; i++) {
      const s = inv.restore(JSON.stringify(game({ cast: { lodge: 'gunsmith', adit: 'farmer', cell: 'carpenter', cab: 'mechanic', shop: 'smelter' }, count: { 'call:lodge': 1, 'call:adit': 1 } })), null) as Save
      s.cast = people.draw(s, dice(i))
      expect(s.news.moved).toHaveLength(2)
      expect(zone(seat(s, 'gunsmith')) === 3 || zone(seat(s, 'farmer')) === 3).toBe(true)
      expect(new Set(ALL.map((k) => zone(seat(s, k)))).size).toBe(5)
      expect([4, 5]).toContain(zone(seat(s, 'mechanic')))
    }
  })
  it('whoever has been told of the cage, the combine or the shop finds the same person there', () => {
    for (const [p, id] of [['cell', 'call'], ['cab', 'call:cab'], ['shop', 'call:shop']]) for (const who of ALL) {
      const rest = ALL.filter((k) => k !== who), others = ['lodge', 'adit', 'cell', 'cab', 'shop'].filter((q) => q !== p), cast = { [p]: who, ...Object.fromEntries(others.map((q, i) => [q, rest[i]])) }
      const s = again(game({ cast, count: { [id]: 1 } }))
      expect(s.cast[p], p + ' ' + who).toBe(who === 'mechanic' || !['cab', 'shop'].includes(p) ? who : s.cast[p])
      expect([s.news?.moved, new Set(ALL.map((k) => zone(seat(s, k)))).size]).toEqual([undefined, 5])
      // The mechanic sits where the motorcycle leads, unless he is known to be somewhere else.
      expect(p === 'cell' && who === 'mechanic' ? [3] : [4, 5]).toContain(zone(seat(s, 'mechanic')))
    }
  })
  it('who is at home keeps the place he has come from, and who walks beside the hero stays with him', () => {
    const s = again(game({ cast: { lodge: 'carpenter', adit: 'smelter', cell: 'gunsmith' }, folk: home('carpenter'), follow: { k: 'smelter', hp: 80, left: 0, met: 0, go: 0, x: 1, z: 1 }, zone: 2, count: { 'call:lodge': 1, 'call:adit': 1, 'out:carpenter': 1, 'out:smelter': 1 } }))
    expect([s.cast.lodge, s.cast.adit, s.follow.k, s.follow.yes, s.news?.moved]).toEqual(['carpenter', 'smelter', 'smelter', 1, undefined])
    expect([people.waits(s, 'carpenter'), people.waits(s, 'smelter')]).toEqual([false, false])
    // From before there was a draw at all.
    const old = again(game({ cast: {}, folk: home('gunsmith'), count: { call: 1, 'out:gunsmith': 1 } }))
    expect(old.cast.cell).toBe('gunsmith')
    expect(Object.values(old.cast).sort()).toEqual([...ALL].sort())
  })
  it('nonsense does no harm', () => {
    for (const cast of [null, { lodge: 'nobody', moon: 'carpenter' }, { study: 'carpenter', ward: 'carpenter' }, { cell: 'farmer', office: 'farmer' }]) expect(Object.values(again(game({ cast })).cast).sort()).toEqual([...ALL].sort())
  })
})

describe('Sever knocking', () => {
  const been = (z: number, more: Save = {}) => game({ zone: z, trips: 5, folk: home('carpenter'), cast: { cell: 'carpenter' }, count: { ['zone:' + z]: 1 }, ...more })
  it('half of them are dead, a quarter has left his things, a quarter lives, and nobody is unlucky for long', () => {
    const k: Save = {}, r = dice(9), got = Array.from({ length: 4000 }, () => knock.lot(k, r)), n = (what: string) => got.filter((v) => v === what).length / got.length
    expect([n('dead'), n('left'), n('guest')]).toEqual([0.5, 0.25, 0.25])
    expect(got.join(' ')).not.toContain('dead dead dead')
  })
  it('one or two doors on every trip, never on the first one, and the same after a new start of the page', () => {
    for (const z of [3, 4, 5, 6]) {
      const s = been(z), boxes = z === 3 ? ['booth'] : [], sizes = new Set<number>(), ids = new Set<string>(), r = dice(z)
      s.count = {}
      expect(knock.knockAt(s, z, boxes, r)).toEqual([])
      s.count['zone:' + z] = 1
      for (let i = 0; i < 300; i++) {
        s.trips++
        const list = knock.knockAt(s, z, boxes, r)
        sizes.add(list.length)
        for (const q of list) {
          ids.add(q.id)
          expect(['dead', 'left', 'guest']).toContain(q.what)
          expect(['bar', 'latch']).toContain(q.lock)
          if (q.what === 'dead') { expect(q.team.length).toBeGreaterThan(0); expect(q.team.length).toBeLessThanOrEqual(3) }
          if (q.what === 'guest') expect(knock.GUESTS[q.face]).toBeTruthy()
        }
        expect(new Set(list.map((q: Save) => q.id)).size).toBe(list.length)
        // Another start of the page: exactly the same doors.
        const twice = inv.restore(JSON.stringify(s), null) as Save
        expect(knock.knockAt(twice, z, boxes, dice(99))).toEqual(list)
      }
      expect([...sizes].sort()).toEqual(z === 3 ? [1] : [1, 2])
      expect(ids.size).toBe(z === 3 ? 1 : roomsIn(z).length)
    }
  })
  it('in the near wood never one of the five, only the dead, things, or a stranger', () => {
    for (const z of [1, 2]) for (const t of ['wagon', 'trailer']) {
      const s = been(z), what = new Set<string>(), locks = new Set<string>(), r = dice(z + 3)
      for (let i = 0; i < 200; i++) { s.trips++; for (const q of knock.knockAt(s, z, [t], r)) { what.add(q.what); locks.add(q.lock) } }
      expect([...what].sort()).toEqual(['dead', 'guest', 'left'])
      expect([...locks].sort(), 'a bare hand is enough for most of them').toEqual(['bar', 'latch'])
      expect(knock.needs(s, z)).toBe(null)
    }
  })
  it('the one who has been drawn for a place is behind one of them, on the first trip only if he has been heard', () => {
    for (const p of PLACES.filter((q) => (SPOT as Save)[q].room || (SPOT as Save)[q].box)) {
      const z = zone(p), box = (SPOT as Save)[p].box, boxes = box ? [box] : [], s = been(z, { cast: { cell: 'carpenter', [p]: 'gunsmith' } })
      s.count = {}
      expect(knock.knockAt(s, z, boxes), p).toEqual([])
      s.count[people.heard(p)] = 1
      s.trips++
      expect(knock.knockAt(s, z, boxes)).toMatchObject([{ id: p, what: 'one', who: 'gunsmith', lock: (SPOT as Save)[p].tool.length ? 'bar' : 'latch' }])
      s.count = { ['zone:' + z]: 1 }
      let others = 0
      for (let i = 0; i < 80; i++) {
        s.trips++
        const list = knock.knockAt(s, z, boxes, dice(i))
        expect(list.filter((q: Save) => q.what === 'one').map((q: Save) => q.id)).toEqual([p])
        expect(list.some((q: Save) => q.what === 'guest'), 'nobody else lives there').toBe(false)
        others += list.length - 1
      }
      // Beside him there is another door as a rule: which one is it? In a wood there is only one box.
      if (z > 3 && !isWild(z)) { expect(others).toBeGreaterThan(40); expect(others).toBeLessThan(80) }
      // He has been out before: he stands at his open door and does not knock.
      s.count['out:gunsmith'] = 1
      s.trips++
      expect(knock.knockAt(s, z, boxes)[0]).toMatchObject({ id: p, what: 'one', open: 1 })
    }
  })
  it('says which box has to stand in a wood', () => {
    const s = been(9, { cast: { cell: 'carpenter', trailer9: 'gunsmith', wagon10: 'farmer' } })
    expect([knock.needs(s, 9), knock.needs(s, 10)]).toEqual([{ box: 'trailer', event: 'trailer' }, null])
    s.count['call:wagon10'] = 1
    expect([knock.needs(s, 10), knock.needs(s, 1), knock.needs(s, 3), knock.needs(s, 5)]).toEqual([{ box: 'wagon', event: 'train' }, null, null, null])
    s.folk = {}
    delete s.count['call:wagon10']
    expect(knock.needs(s, 9), 'as long as he is alone nobody is there').toBe(null)
  })
  it('so that has happened there: a train or a trailer, on every trip until he is out, unless a sign on the map says something else', () => {
    for (const [p, event] of [['trailer9', 'trailer'], ['wagon9', 'train'], ['wagon10', 'train'], ['trailer10', 'trailer']]) {
      const z = zone(p), s = been(z, { cast: { cell: 'carpenter', [p]: 'gunsmith' } }), r = dice(z)
      for (let i = 0; i < 40; i++) { s.trips++; setOut(s, z, r, knock.needs(s, z)?.event); expect(s.wild.event, p).toBe(event) }
      const spot = s.wild.spot
      s.signs = [{ spot, kind: 'plane', left: 2 }]
      s.bound = spot
      setOut(s, z, r, knock.needs(s, z)?.event)
      expect(s.wild.event, 'he goes to what is marked on his map').toBe('plane')
      // He is at home: now anything may have happened, or nothing.
      s.signs = []
      s.folk.gunsmith = home('gunsmith').gunsmith
      const seen = new Set<string | null>()
      for (let i = 0; i < 60; i++) { s.trips++; setOut(s, z, r, knock.needs(s, z)?.event); seen.add(s.wild.event) }
      expect(seen.size, p).toBeGreaterThan(3)
    }
  })
  it('of a train only the second wagon counts, and a box is found by whoever is meant to sit in it', () => {
    const things = [{ t: 'tree' }, { t: 'wagon', first: true, n: 1 }, { t: 'wagon', n: 2 }, { t: 'trailer', n: 3 }]
    expect([boxesIn(things), boxesIn(things.slice(0, 2)), boxesIn([])]).toEqual([['wagon', 'trailer'], [], []])
    expect(['wagon9', 'wagon10', 'box:wagon', 'trailer9', 'box:trailer'].map((id) => boxOf(things, id)?.n)).toEqual([2, 2, 2, 3, 3])
    expect([boxOf(things, 'office'), boxOf(things.slice(0, 2), 'box:wagon')]).toEqual([null, null])
  })
  it('strangers: nine of them, all take their turn, and each gives something or shows a place that he can get to', () => {
    const all = Object.keys(knock.GUESTS), s = been(5, { ...MOTO, folk: home('carpenter') }), k: Save = { met: [] }, r = dice(4), seen: string[] = []
    expect(all.length).toBeGreaterThanOrEqual(6)
    for (let i = 0; i < 90; i++) {
      s.signs = []
      const face = knock.stranger(s, k, r), t = knock.thanks(s, face, r)
      expect(face, 'never the same twice in a row').not.toBe(seen.at(-1))
      seen.push(face)
      expect(!!t.gives !== !!t.sign).toBe(true)
      expect(t.says.length).toBeLessThanOrEqual(50)
      expect(t.says).not.toMatch(/[—–]/)
      for (const [thing, n] of t.gives || []) { expect((ITEMS as Save)[thing], thing).toBeTruthy(); expect(n).toBeGreaterThan(0) }
      if (t.sign) { const at = SPOTS.find((q: Save) => q.id === t.sign.spot); expect([at.zone > 0, t.sign.left, t.sign.told, s.signs]).toEqual([true, 3, 1, [t.sign]]); expect(knock.told(t.sign.spot, t.sign.kind)).not.toMatch(/undefined/) }
    }
    expect(new Set(seen).size).toBe(all.length)
    // On foot he is shown only what is near, and with two marks on the map nobody shows him another one.
    const poor = been(1, { built: [], folk: {} })
    for (let i = 0; i < 60; i++) { poor.signs = []; const t = knock.thanks(poor, 'student', r); expect(SPOTS.find((q: Save) => q.id === t.sign.spot).zone).toBe(1) }
    poor.signs = [{ spot: 'pine1', kind: 'camp', left: 2 }, { spot: 'pine2', kind: 'moto', left: 2 }]
    const t = knock.thanks(poor, 'student', r)
    expect([t.sign, t.gives.length > 0, poor.signs.length]).toEqual([undefined, true, 2])
  })
  it('what somebody has left is worth it, and more of it farther out', () => {
    const worth = (z: number) => { let n = 0; const r = dice(z); for (let i = 0; i < 300; i++) { const list = knock.bag(z, r); expect(list.length).toBeGreaterThan(2); expect(list.length).toBeLessThanOrEqual(10); expect(new Set(list.map((v: any[]) => v[0])).size).toBe(list.length); for (const [k, c, part] of list) { expect((ITEMS as Save)[k], k).toBeTruthy(); expect(c).toBeGreaterThan(0); if (part !== undefined) expect(part).toBeLessThan(0.8); n += c } } return n / 300 }
    expect(worth(1)).toBeGreaterThan(6)
    expect(worth(5)).toBeGreaterThan(worth(1) * 1.15)
  })
  it('his things lie where there is room, in sight of the door and never in the way', () => {
    // A room of four by four metres with a cupboard in it, and a door in each of its walls.
    for (const [x, z, turn] of [[2, 0, Math.PI], [2, 4, 0], [0, 2, -Math.PI / 2], [4, 2, Math.PI / 2]]) {
      const taken = (X: number, Z: number, r: number) => X < 1 + r && Z < 1.4 + r, at = bunk({ r: [0, 0, 4, 4] }, { x, z, turn, w: 1.2 }, taken), way = (X: number, Z: number) => { const c = Math.cos(turn), n = Math.sin(turn), u = (X - x) * c - (Z - z) * n, v = (X - x) * n + (Z - z) * c; return Math.abs(u) < 0.55 && v > -1.2 }
      for (const [X, Z] of [at.bed, at.candle, at.bag, at.food]) { expect([X > 0.1 && X < 3.9 && Z > 0.1 && Z < 3.9, taken(X, Z, 0), way(X, Z)], [x, z] + ' ' + [X, Z]).toEqual([true, false, false]) }
      expect(Math.hypot(at.bag[0] - at.candle[0], at.bag[1] - at.candle[1])).toBeGreaterThan(0.3)
    }
  })
})
beforeAll(() => { vi.spyOn(console, 'error').mockImplementation(() => {}) })
