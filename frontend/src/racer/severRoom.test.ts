import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import { Group, Scene } from 'three'
// @ts-ignore: plain JS game module
import { createWorld } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as E from '../../sever/estate.js'
// @ts-ignore: plain JS game module
import { BUILDS, FOLK, ZONES } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { GARDEN } from '../../sever/plot.js'
// @ts-ignore: plain JS game module
import { createScaffold } from '../../sever/scaffold.js'
// @ts-ignore: plain JS game module
import { PLACES as KITS } from '../../sever/boxes.js'
// @ts-ignore: plain JS game module
import { KINDS } from '../../sever/events.js'
// @ts-ignore: plain JS game module
import { spotsOf } from '../../sever/atlas.js'
// @ts-ignore: plain JS game module
import { LANDS } from '../../sever/wild.js'
import { BODY, type Gap, blockedTables, gaps, pockets, tell, things, walk } from './severGaps'

// Room to walk. Between two things one either sees no gap at all, or one goes through it with ease: nothing in between, for that is where
// he gets caught. He comes to every piece of the floor, and around every table that stands free. Measured by severGaps.ts, which knows
// everything that stops somebody. What a new part of the house or a new place brings with it is measured here by itself.

vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
})
vi.setConfig({ testTimeout: 120000, hookTimeout: 120000 })

type Estate = Record<string, number>
const ALL = Object.keys(FOLK), TOP: Estate = Object.fromEntries(E.IDS.map((id: string) => [id, E.topOf(id)]))
// His yard as far as e says, with everybody who lives there or with nobody. more: what else is to be in the game.
function yard(e: Estate, folk = true, more: any = {}) {
  const s = Object.assign(inv.fresh(), { zone: 0, folk: folk ? Object.fromEntries(ALL.map((k) => [k, { x: 0, z: 9, t: 0 }])) : {}, ...(folk ? { town: { at: 1 } } : {}), estate: { ...E.START, ...e }, ...more }) as any
  E.sync(s)
  const w = createWorld(new Group(), s, true) as any
  // What is being built brings its trestle and its heaps along.
  if (more.site) (createScaffold({ s, scene: new Scene(), play() {}, burst() {}, puff() {}, near: () => 0, cost: (i: string, l: number) => E.PARTS[i].levels[l - 1].cost, get world() { return w } }) as any).enter()
  // Whoever lives here is no hindrance, see life.js.
  for (const o of w.objects) if (o.rig) o.r = 0
  return w
}
// What is wrong there, in words.
function wrong(w: any) {
  const list = things(w), map = walk(w, { list })
  return [
    ...gaps(w, { list }).map(tell),
    ...pockets(w, map).map((q) => `nobody gets to ${q.room || 'outside'} (${q.l}) ${q.x.toFixed(1)}, ${q.z.toFixed(1)}: ${q.area.toFixed(2)}`),
    ...blockedTables(w, map, list).map((q) => `no way around the ${q.name} in ${q.room || 'outside'} (${q.l}) ${q.x.toFixed(1)}, ${q.z.toFixed(1)}`),
  ]
}
// Every level of every part with all the others finished, the first one by itself as well, and the whole house step by step. One gets into the
// weaving room only through the workshop, and nobody can build it before that one: so it never stands alone. Whoever moves something in the
// house lets all of it be measured: with ROOM=all every level stands by itself, and the weaving room behind every level of the workshop.
const THROUGH: Record<string, string> = { tailor: 'workshop' }, WIDE = process.env.ROOM === 'all'
const STATES: [string, Estate, boolean][] = [
  ['nothing', {}, false],
  ...E.IDS.flatMap((id: string) => Array.from({ length: TOP[id] }, (_, i) => [...(THROUGH[id] ? Array.from({ length: WIDE ? TOP[THROUGH[id]] : 1 }, (_, k) => [`${THROUGH[id]} ${k + 1} with ${id} ${i + 1}`, { house: 1, [THROUGH[id]]: k + 1, [id]: i + 1 }, false]) : WIDE || !i ? [[`${id} ${i + 1} alone`, { house: 1, [id]: i + 1 }, false]] : []), [`${id} ${i + 1}, all the rest finished`, { ...TOP, [id]: i + 1 }, true]]).flat()),
  ...[1, 2, 3, 4].map((k) => [`everything on level ${k}`, Object.fromEntries(E.IDS.map((id: string) => [id, Math.min(k, TOP[id])])), true]),
] as [string, Estate, boolean][]

describe('Sever room: the ruler', () => {
  it('sees what the game sees', () => {
    const w = yard(TOP), map = walk(w), bad: string[] = []
    for (const [l, m] of map.maps) for (let j = 1; j < map.N; j += 4) for (let i = 1; i < map.N; i += 4) { const x = map.at(i), z = map.at(j); if ((!l || w.place.roomAt(x, z, l)) && m[j * map.N + i] > 0 === w.blocked(x, z, BODY, 'hero', l)) bad.push([x, z, l].join()) }
    expect(bad).toEqual([])
  })
  it('finds a stool between two cupboards, and the niche behind it, but not the corner of a wall', () => {
    const box = (name: string, x: number, z: number, hw: number, hd: number, more = {}) => ({ name, x, z, hw, hd, turn: 0, l: 0, ...more }), place = (...solids: any[]) => ({ place: { edge: 6, start: [0, 3], stairs: [], roomAt: () => null, W: { walls: [{ x: 0, z: -3, hw: 3, hd: 0.1, l: 0, line: 'n' }, { x: -3, z: 0, hw: 0.1, hd: 3, l: 0, line: 'w' }], solids, rooms: [] } }, objects: [] })
    const names = (...solids: any[]) => gaps(place(...solids)).map((g) => [g.a.name, g.b.name].sort().join(' ') + ' ' + g.d.toFixed(2)).sort()
    expect(names(box('a', 0, -2.6, 0.5, 0.3), box('b', 1.6, -2.6, 0.5, 0.3))).toEqual(['a b 0.60'])
    expect(names(box('a', 0, -2.6, 0.5, 0.3), box('b', 1.05, -2.6, 0.5, 0.3))).toEqual([])
    expect(names(box('a', 0, -2.6, 0.5, 0.3), box('b', 2, -2.6, 0.5, 0.3))).toEqual([])
    expect(names(box('table', 0, -2.2, 0.7, 0.4))).toEqual(['table wall 0.30'])
    expect(names(box('table', 0, 0, 0.7, 0.4), box('chair', -0.35, -0.42, 0.22, 0.2), box('chair', 0.35, -0.42, 0.22, 0.2))).toEqual([])
  })
})

describe('Sever room: his house', () => {
  it.each(STATES)('%s', (_, e, folk) => { expect(wrong(yard(e, folk))).toEqual([]) })
  it('with everything that has wheels in its place', () => {
    for (const garage of [1, 2, 3, 4]) {
      const w = yard({ ...TOP, garage }, true, { built: [{ t: 'bike', x: 0, z: 0, rot: 0, grade: 0 }, { t: 'moto', x: 0, z: 0, rot: 0, grade: 0 }] })
      expect([garage, wrong(w)]).toEqual([garage, []])
    }
  })
})

describe('Sever room: his yard', () => {
  const ONE = Object.fromEntries(E.IDS.map((id: string) => [id, 1]))
  it.each(Object.keys(BUILDS).filter((k) => BUILDS[k].decor))('with a %s on every spot of his garden', (t) => {
    for (const e of [TOP, ONE]) expect(wrong(yard(e, true, { built: GARDEN.map(([x, z, rot]: number[], i: number) => ({ t, x, z, rot, mod: 'garden', i })) }))).toEqual([])
  })
  // Where everything else is finished there is the least room for what is being built: the trestle and the heaps beside it need a way around them.
  it.each(E.IDS as string[])('while the last level of the %s is being built', (id) => {
    const w = yard({ ...TOP, [id]: TOP[id] - 1 }, true, { site: { id, to: TOP[id], all: 100, t: 50, hand: 0, at: 1 } }), its = (g: Gap) => [g.a.name, g.b.name].some((n) => n === 'heap' || n === 'site')
    expect(w.objects.filter((o: any) => o.t === 'site' || o.t === 'heap').length).toBeGreaterThan(1)
    expect(gaps(w).filter(its).map(tell)).toEqual([])
  })
})

// A wood or a mine as the seed grows it, with something that has happened there or without.
function wood(zone: number, n: number) {
  const s = Object.assign(inv.fresh(), { zone, trips: n }) as any, grounds = Object.keys(LANDS[zone].grounds), skies = Object.keys(LANDS[zone].skies), kinds = Object.keys(KINDS).filter((k) => KINDS[k].zones.includes(zone))
  const event = n % 2 ? kinds[((n - 1) / 2) % kinds.length] : null, ground = (event && KINDS[event].ground?.(zone)) || grounds[Math.floor(n / 2) % grounds.length]
  s.wild = { zone, spot: spotsOf(zone)[0].id, seed: n * 7919 + 31, ground, sky: skies[n % skies.length], event, trips: 4, dry: 0, past: [], last: [] }
  return { name: [n, ground, event || ''].join(' ').trim(), w: createWorld(new Group(), s, true) as any }
}
const open = (w: any) => { for (const d of w.place?.doors || []) if (!d.free) w.place.W.openDoor(d, 1, true); return w }

// The places that always look the same. A box stands somewhere else there on every trip: each of its spots has to be as good as the others.
describe('Sever room: where people used to live', () => {
  const PLACES = [3, 4, 5, 6, 7, 8, 12]
  it.each(PLACES.map((z) => [ZONES[z].name, z] as [string, number]))('%s, every house and every storey', (_, zone) => {
    const w = open(createWorld(new Group(), Object.assign(inv.fresh(), { zone }), true)), list = things(w).filter((t) => t.name !== 'crate' || t.raw.hw)
    expect(wrong(w)).toEqual([])
    const bad: string[] = []
    for (const [x, z] of KITS[zone]?.at || []) {
      const [box] = things({ objects: [{ t: 'crate', x, z, l: 0, r: 0.5 }] }), near = list.filter((t) => !t.l && t.box[0] < x + 2.5 && t.box[2] > x - 2.5 && t.box[1] < z + 2.5 && t.box[3] > z - 2.5)
      bad.push(...gaps(w, { list: [...near, box] }).filter((g) => g.a === box || g.b === box).map(tell))
      // The game leaves out where a box does not fit, see world.js: none of them may be one of those.
      if (near.some((t) => t.inside(x, z, 0.3)) || w.place.hits(x, z, 0.5, null, 0)) bad.push(`a box in something at ${x}, ${z}`)
    }
    expect(bad).toEqual([])
  })
})

describe('Sever room: where nobody tidies up', () => {
  it.each(Object.keys(LANDS).map((z) => [ZONES[z].name, +z] as [string, number]))('%s, grown from thirty seeds', (_, zone) => {
    const bad: string[] = []
    for (let n = 1; n <= 30; n++) { const { name, w } = wood(zone, n); bad.push(...wrong(open(w)).map((v) => name + ' ' + v)) }
    expect(bad).toEqual([])
  })
})
