import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import { Group } from 'three'
// @ts-ignore: plain JS game module
import { createWorld } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as E from '../../sever/estate.js'
// @ts-ignore: plain JS game module
import { AT, CHAMBERS, DOORS, PASSAGES, SHEDS, WINGS, inside, passages } from '../../sever/plot.js'
// @ts-ignore: plain JS game module
import { FOLK } from '../../sever/data.js'

vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
})
// The machine of the checks is a slow one.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

type Rect = [number, number, number, number]
type Estate = Record<string, number>
const ALL = Object.keys(FOLK), BODY = 0.26, HALL = [1, -5.5]
// A yard as far as e says. site: what is being built in it just now.
function yard(e: Estate, site?: { id: string; to: number }) {
  const s = Object.assign(inv.fresh(), { zone: 0, folk: Object.fromEntries(ALL.map((k) => [k, { x: 0, z: 9, t: 0 }])), town: { at: 1 }, estate: { ...E.START, ...e } }) as any
  if (site) s.site = { ...site, all: 100, t: 50, hand: 0, at: 1 }
  E.sync(s)
  const w = createWorld(new Group(), s, true) as any
  // Whoever lives here is no hindrance, see life.js.
  for (const o of w.objects) if (o.rig) o.r = 0
  return { s, w }
}
// Everything that has a roof, by its name: rooms, roofs on posts, passages. What is being built counts as what it becomes, if it has walls.
function roofs(s: any) {
  const e = E.plan(s), list: [string, Rect][] = [['house', WINGS.house]]
  for (const id of Object.keys(WINGS)) if (id !== 'house' && e[id] > 0) { if (E.roomy(id, e[id])) list.push([id, id === 'store' && e.store === 2 ? [-1.6, -15.2, 5, -11] : WINGS[id]]); else if (SHEDS[id]) list.push([id, SHEDS[id]]) }
  for (const id of passages(e, s.site?.id)) list.push(['way:' + id, PASSAGES[id]])
  return list
}
// Where one gets from the hall without ever leaving them. First as wide as he is, in steps of a quarter of a metre, then by the
// cells of the ways, as the game itself looks for them. Every step can be gone back, so the way there is the way home as well.
function reach(w: any, list: [string, Rect][]) {
  const under = (x: number, z: number) => list.some(([, r]) => inside(x, z, r, 0.2)), walk = (ok: (x: number, z: number) => boolean, from: number[], step: number) => {
    const seen = new Set<string>(), got = new Set<string>(), todo = [from]
    while (todo.length) {
      const [x, z] = todo.pop()!, k = x + ',' + z
      if (seen.has(k)) continue
      seen.add(k)
      if (!under(x, z) || !ok(x, z)) continue
      for (const [id, r] of list) if (inside(x, z, r, -0.5)) got.add(id)
      for (const [u, v] of [[step, 0], [-step, 0], [0, step], [0, -step]]) todo.push([x + u, z + v])
    }
    return list.map(([id]) => id).filter((id) => !got.has(id))
  }
  const { cells, N, at } = w.grid('hero'), cell = new Map(Array.from({ length: N }, (_, i) => [at(i), i])), free = (x: number, z: number) => !cells[cell.get(z)! * N + cell.get(x)!]
  return { body: walk((x, z) => !w.blocked(x, z, BODY, 'hero'), HALL, 0.25), ways: walk(free, [1.25, -5.25], 0.5) }
}
// Every way through a wall that is there now, with its width: the doors, and the gaps in the boards of a roof.
function gates(w: any, s: any) {
  const e = E.plan(s), over = passages(e, s.site?.id), stands = (id: string) => id === 'house' || e[id] > (id === 'store' ? 1 : 0) || over.includes(id)
  const list = w.place.doors.filter((d: any) => !d.l).map((d: any) => ({ x: d.x, z: d.z, w: d.w, along: Math.abs(Math.cos(d.turn)) > 0.5 }))
  for (const [k, a, b] of [['workshop', 'house', 'workshop'], ['smeltery', 'workshop', 'smeltery'], ['carpentry', 'smeltery', 'carpentry'], ['garage', 'kitchen', 'garage']]) if (stands(a) && stands(b)) { const q = DOORS[k]; list.push({ x: q.dir === 'v' ? q.line : q.at, z: q.dir === 'v' ? q.at : q.line, w: q.w, along: q.dir === 'h' }) }
  return list
}
// What stands nearer than this before the free width of a door, on either side of it.
const NEAR = 0.35
function shut(w: any, s: any) {
  const bad: string[] = []
  for (const q of gates(w, s)) for (let u = -q.w / 2 + 0.04; u <= q.w / 2 - 0.03; u += (q.w - 0.08) / 6) for (let v = -NEAR - 0.12; v <= NEAR + 0.121; v += 0.0783) {
    const x = q.x + (q.along ? u : v), z = q.z + (q.along ? v : u)
    if (w.blocked(x, z, 0.001, 'hero')) { bad.push([q.x, q.z].join() + ' at ' + [x, z].map((n) => n.toFixed(2)).join()); break }
  }
  return [...new Set(bad.map((t) => t.split(' at ')[0]))]
}
const named = (e: Estate) => Object.entries(e).filter(([, v]) => v).map(([k, v]) => k + v).join(' ')
function check(e: Estate, site?: { id: string; to: number }) {
  const { s, w } = yard(e, site), name = named(e) + (site ? ' site ' + site.id + site.to : ''), list = roofs(s)
  return { name, ...reach(w, list), shut: shut(w, s), s, w, list }
}

// The left and the right side of the house know nothing of each other, so one yard tries a state of both. Together they go through
// every mix of workshop, smeltery and carpentry, and every one of kitchen, garage and house.
const LEFT = [1, 2, 3, 5].flatMap((workshop) => [0, 1, 2, 3].flatMap((smeltery) => [0, 1, 2, 3].map((carpentry) => ({ workshop, smeltery, carpentry })))), RIGHT = [1, 2, 3].flatMap((house) => [0, 1, 2].flatMap((kitchen) => [0, 1, 2, 3, 4].map((garage) => ({ house, kitchen, garage }))))
const MIX = LEFT.map((l, i) => ({ ...l, ...RIGHT[(i * 7) % RIGHT.length], store: [2, 3, 4, 1][i % 4] }))

describe('Sever inside: from the hall into every part of the house, and back', () => {
  it('goes through every mix of them', () => {
    expect([MIX.length, new Set(MIX.map((e) => [e.house, e.kitchen, e.garage].join())).size]).toEqual([64, 45])
  })
  it.each([0, 1, 2, 3].map((i) => [i]))('never leads outside, on no level of any part (%i)', (i) => {
    const bad = MIX.slice(i * 16, i * 16 + 16).map((e) => check(e)).filter((q) => q.body.length || q.ways.length || q.shut.length).map(({ name, body, ways, shut }) => ({ name, body, ways, shut }))
    expect(bad).toEqual([])
  })
})
