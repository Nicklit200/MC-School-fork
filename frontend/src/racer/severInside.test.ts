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
import * as labor from '../../sever/labor.js'
// @ts-ignore: plain JS game module
import { createScaffold } from '../../sever/scaffold.js'
// @ts-ignore: plain JS game module
import { AT, DOORS, PASSAGES, SHEDS, WINGS, inside, passages } from '../../sever/plot.js'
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
  // Its scaffolding, its trestle and its heaps stand about as well.
  if (site) (createScaffold({ s, scene: new Scene(), play() {}, burst() {}, puff() {}, near: () => 0, cost: (i: string, l: number) => E.PARTS[i].levels[l - 1].cost, get world() { return w } }) as any).enter()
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
  for (const [k, a, b] of [['tailor', 'workshop', 'tailor'], ['back', 'workshop', 'back'], ['workshop', 'house', 'workshop'], ['smeltery', 'workshop', 'smeltery'], ['carpentry', 'smeltery', 'carpentry'], ['garage', 'kitchen', 'garage']]) if (stands(a) && stands(b)) { const q = DOORS[k]; list.push({ x: q.dir === 'v' ? q.line : q.at, z: q.dir === 'v' ? q.at : q.line, w: q.w, along: q.dir === 'h' }) }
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
// No inner door leads into the open: half a metre before and behind it there is a roof.
const stray = (w: any, list: [string, Rect][]) => Object.entries(DOORS as Record<string, any>).filter(([, q]) => w.place.doors.some((d: any) => Math.abs(d.x - (q.dir === 'v' ? q.line : q.at)) < 0.01 && Math.abs(d.z - (q.dir === 'v' ? q.at : q.line)) < 0.01)).filter(([, q]) => [-0.5, 0.5].some((o) => { const x = q.dir === 'v' ? q.line + o : q.at, z = q.dir === 'v' ? q.at : q.line + o; return !list.some(([, r]) => inside(x, z, r)) })).map(([k]) => k)
const named = (e: Estate) => Object.entries(e).filter(([, v]) => v).map(([k, v]) => k + v).join(' ')
function check(e: Estate, site?: { id: string; to: number }) {
  const { s, w } = yard(e, site), name = named(e) + (site ? ' site ' + site.id + site.to : ''), list = roofs(s)
  return { name, ...reach(w, list), shut: [...shut(w, s), ...stray(w, list)], s, w, list }
}

// The left and the right side of the house know nothing of each other, so one yard tries a state of both. Together they go through
// every mix of workshop, smeltery and carpentry, and every one of kitchen, garage and house.
const LEFT = [1, 2, 3, 5].flatMap((workshop) => [0, 1, 2, 3].flatMap((smeltery) => [0, 1, 2, 3].map((carpentry) => ({ workshop, smeltery, carpentry })))), RIGHT = [1, 2, 3].flatMap((house) => [0, 1, 2].flatMap((kitchen) => [0, 1, 2, 3, 4].map((garage) => ({ house, kitchen, garage }))))
const MIX = LEFT.map((l, i) => ({ ...l, ...RIGHT[(i * 7) % RIGHT.length], store: [2, 3, 4, 1][i % 4], tailor: Math.floor(i / 4) % 4 }))

describe('Sever inside: from the hall into every part of the house, and back', () => {
  it('goes through every mix of them', () => {
    expect([MIX.length, new Set(MIX.map((e) => [e.house, e.kitchen, e.garage].join())).size, new Set(MIX.map((e) => [e.workshop, e.tailor].join())).size]).toEqual([64, 45, 16])
  })
  it.each([0, 1, 2, 3].map((i) => [i]))('never leads outside, on no level of any part (%i)', (i) => {
    const bad = MIX.slice(i * 16, i * 16 + 16).map((e) => check(e)).filter((q) => q.body.length || q.ways.length || q.shut.length).map(({ name, body, ways, shut }) => ({ name, body, ways, shut }))
    expect(bad).toEqual([])
  })
})

describe('Sever inside: straight on', () => {
  // A thumb on the stick knows no ways: he walks as the crow flies, a little broader than he is.
  const line = (w: any, pts: number[][], r = 0.3) => { const bad: string[] = []; pts.slice(1).forEach(([x1, z1], i) => { const [x0, z0] = pts[i], n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.05); for (let k = 0; k <= n; k++) { const x = x0 + ((x1 - x0) * k) / n, z = z0 + ((z1 - z0) * k) / n; if (w.blocked(x, z, r, 'hero')) { bad.push([x, z].map((v) => v.toFixed(2)).join()); break } } }); return bad }
  const door = (k: string, o = 0) => { const q = DOORS[k]; return q.dir === 'v' ? [q.line + o, q.at] : [q.at, q.line + o] }
  it.each([1, 2, 3, 4, 5].map((l) => [l]))('from one door of the workshop to the other, level %i, and through the smeltery to the carpentry', (workshop) => {
    const { w } = yard({ house: Math.min(3, workshop), workshop, smeltery: Math.min(3, workshop), carpentry: Math.min(3, workshop) })
    expect(line(w, [door('workshop', 1), door('workshop'), door('smeltery'), [-11.25, -5.25], [-11.25, 0], [-11.25, 2.6]])).toEqual([])
  })
  it.each([1, 2, 3, 4, 5].map((l) => [l]))('from the workshop to the loom behind it, level %i', (workshop) => {
    for (const tailor of [1, 2, 3]) { const { w } = yard({ house: 1, workshop, tailor, store: tailor + 1 }); expect([tailor, line(w, [door('workshop', -1), [-4.75, -7], door('back'), door('tailor', 1), door('tailor'), door('tailor', -1.2), [-5.6, -12.6]])]).toEqual([tailor, []]) }
  })
  it('from the door of the house to the storehouse behind the hall', () => {
    for (const house of [1, 2, 3]) expect([house, line(yard({ house, store: house + 1 }).w, [[0.5, -3.6], [0.5, -4.4], [1.1, -10.2], door('store', -1)])]).toEqual([house, []])
  })
  it('through both passages', () => {
    for (const l of [1, 2, 3]) { const { w } = yard({ house: l, workshop: l, garage: l, carpentry: l }); expect([l, line(w, [door('hall', -1), door('garage', 1)]), line(w, [door('workshop', 1), door('workshop'), door('smeltery'), [-11.25, -5.25], door('carpentry', 1)])]).toEqual([l, [], []]) }
  })
})

describe('Sever inside: while something is being built', () => {
  // A room that grows has its doors from the first day. Only behind a part of which there is nothing yet but a frame of beams one
  // has to go around for a minute: the passage across its ground is gone.
  it.each([
    ['its walls around the old roof', { house: 1, workshop: 1, smeltery: 1 }, 'workshop', 2, []],
    ['a smeltery between two roofs', { house: 1, workshop: 1, smeltery: 1, carpentry: 1 }, 'smeltery', 2, []],
    ['a carpentry at the end of its passage', { house: 1, workshop: 2, carpentry: 1 }, 'carpentry', 2, []],
    ['a garage at the end of its passage', { house: 1, workshop: 1, garage: 1 }, 'garage', 2, []],
    ['a kitchen where the passage was', { house: 1, workshop: 1, garage: 1 }, 'kitchen', 1, []],
    ['two storeys over the hall', { house: 2, workshop: 2, kitchen: 1, garage: 2, store: 2 }, 'house', 3, []],
    ['a barn behind the hall', { house: 2, workshop: 2, store: 2 }, 'store', 3, []],
    ['the great furnace', { house: 2, workshop: 4, smeltery: 2, carpentry: 2 }, 'smeltery', 3, []],
    ['the first furnace, where the passage was', { house: 1, workshop: 1, carpentry: 1 }, 'smeltery', 1, ['carpentry']],
  ] as [string, Estate, string, number, string[]][])('%s', (_, e, id, to, behind) => {
    const q = check(e, { id, to })
    expect([q.name, q.body, q.ways, q.shut]).toEqual([q.name, behind, behind, []])
  })
})

describe('Sever inside: the passages', () => {
  const names = (w: any) => w.place.W.rooms.filter((r: any) => r.name === 'Переход').length
  it('stand where the part between two others is missing, and are gone as soon as it is begun', () => {
    const e = { ...E.START, house: 1, workshop: 1, garage: 1, carpentry: 1 }
    expect(passages(e)).toEqual(['smeltery', 'kitchen'])
    expect([passages(e, 'kitchen'), passages(e, 'smeltery'), passages({ ...e, kitchen: 1, smeltery: 1 }), passages(E.START)]).toEqual([['smeltery'], ['kitchen'], [], []])
    // A saw without a bench, out of a very old game.
    expect(passages({ ...E.START, house: 1, carpentry: 1 })).toEqual(['workshop', 'smeltery'])
    expect(check({ house: 1, carpentry: 1 })).toMatchObject({ body: [], ways: [], shut: [] })
    expect([names(yard(e).w), names(yard(e, { id: 'kitchen', to: 1 }).w), names(yard({ ...e, kitchen: 1, smeltery: 1 }).w)]).toEqual([2, 1, 0])
  })
  it('keep to the ground of what is missing, and nobody builds or grows anything in them', () => {
    for (const [id, [x0, z0, x1, z1]] of Object.entries(PASSAGES) as [string, Rect][]) { const r = WINGS[id === 'back' ? 'workshop' : id]; expect([id, x0 >= r[0] && z0 >= r[1] && x1 <= r[2] && z1 <= r[3]]).toEqual([id, true]) }
    const { w } = yard({ house: 2, workshop: 2, garage: 1, carpentry: 2 }, { id: 'garage', to: 2 })
    for (const o of w.objects) for (const id of ['smeltery', 'kitchen']) if (!o.rig) expect([o.t, id, inside(o.x, o.z, PASSAGES[id])]).toEqual([o.t, id, false])
  })
  it('let nobody through the fence', () => {
    const { w } = yard({ house: 1, workshop: 1, garage: 1, carpentry: 1, fence: 1 }), out = { x: -20.3, z: 3 }
    for (const q of [{ x: 1.25, z: -5.25 }, { x: 8.25, z: -4.75 }, { x: -11.25, z: -3.25 }]) expect([q, w.joined(out, q, 'foe'), w.joined({ x: 4.6, z: 4.4 }, q, 'foe')]).toEqual([q, false, true])
  })
  it('have walls all around: from the yard one only gets in through the doors of the house', () => {
    const { w } = yard({ house: 1, workshop: 2, garage: 2, carpentry: 2 })
    for (const id of ['smeltery', 'kitchen']) {
      const [x0, z0, x1, z1] = PASSAGES[id], open: string[] = []
      for (let x = x0 + 0.1; x < x1; x += 0.1) for (const z of [z0, z1]) if (!w.blocked(x, z, 0.02, 'hero')) open.push(z + '')
      for (let z = z0 + 0.1; z < z1; z += 0.1) for (const x of [x0, x1]) if (!w.blocked(x, z, 0.02, 'hero')) open.push(x + '')
      expect([id, [...new Set(open)].sort()]).toEqual([id, id === 'kitchen' ? ['11', '5'] : ['-10', '0']])
    }
  })
})

describe('Sever inside: games from before', () => {
  it('move the stations to their new places, and keep what lies in them', () => {
    const box = [{ k: 'iron', n: 3 }, null, { k: 'cloth', n: 2 }]
    const s0 = Object.assign(inv.fresh(), { zone: 0, x: -8.6, z: -7.4, folk: {}, estate: { ...E.START, house: 1, workshop: 2, garage: 1, smeltery: 1 } }) as any
    s0.built = [{ t: 'bench', x: -9.42, z: -6.3, rot: Math.PI / 2, mod: 'workshop' }, { t: 'gunbench', x: -5.5, z: -10.42, rot: 0, mod: 'workshop', grade: 0 }, { t: 'furnace', x: -13.7, z: -2.7, rot: Math.PI / 2, mod: 'smeltery', grade: 0 }, { t: 'garage', x: 13.6, z: -1.4, rot: 0, mod: 'garage', grade: 0 }, { t: 'bike', x: 12, z: -1.4, rot: 0, store: box }]
    // Something lies half done on the furnace and on the bench.
    s0.chest = [{ k: 'iron', n: 60 }, { k: 'coal', n: 40 }, { k: 'log', n: 20 }, { k: 'ingot', n: 20 }, { k: 'tape', n: 4 }, { k: 'bolts', n: 4 }]
    labor.start(s0, 'furnace', 'ingot', 4); labor.toil(s0, 'furnace', 2); labor.start(s0, 'bench', 'pedals', 1); labor.toil(s0, 'bench', 1)
    const half = (v: any) => ['bench', 'furnace'].map((t) => v.built.find((b: any) => b.t === t).mine), was = JSON.parse(JSON.stringify(half(s0)))
    expect(was.every(Boolean)).toBe(true)
    const s = inv.restore(JSON.stringify(s0), null) as any, at = (t: string) => { const b = s.built.find((v: any) => v.t === t); return [b.x, b.z] }
    expect([at('bench'), at('garage'), at('bike')]).toEqual([AT.bench[1], AT.garage[0], AT.bikes[0]].map((q: number[]) => q.slice(0, 2)))
    expect(half(s)).toEqual(was)
    expect(s.built.find((b: any) => b.t === 'bike').store.slice(0, 3)).toEqual(box)
    expect(s.built.filter((b: any) => b.t === 'bench').length).toBe(1)
  })
  it('bring home what he has left where a passage stands now', () => {
    const s = Object.assign(inv.fresh(), { zone: 0, folk: {}, estate: { ...E.START, house: 1, workshop: 1 }, built: [{ t: 'bike', x: 8, z: -4.6, rot: 1, loose: true, store: [{ k: 'iron', n: 2 }] }], spots: { truck: [8.2, -3.4, 0] } }) as any
    E.sync(s)
    expect([s.built.find((b: any) => b.t === 'bike').loose, s.spots.truck]).toEqual([true, [8.2, -3.4, 0]])
    s.estate.garage = 1
    E.sync(s)
    const b = s.built.find((v: any) => v.t === 'bike')
    expect([b.loose, b.x, b.z, b.store, s.spots.truck]).toEqual([undefined, AT.bikes[0][0], AT.bikes[0][1], [{ k: 'iron', n: 2 }], undefined])
  })
})
