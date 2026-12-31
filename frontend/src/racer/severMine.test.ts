import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import * as T from 'three'
// @ts-ignore: plain JS game module
import { LANDED, RISE, drive, label, ready, rests, tale, until } from '../../sever/cart.js'
// @ts-ignore: plain JS game module
import { SOURCES, income } from '../../sever/income.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { boxAt, haul, mine } from '../../sever/mine.js'
// @ts-ignore: plain JS game module
import { item, scenery } from '../../sever/models.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import { soundNames } from '../../sever/sound.js'
// @ts-ignore: plain JS game module
import * as titan from '../../sever/titan.js'
// @ts-ignore: plain JS game module
import { createWorld, footprint } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import * as yard from '../../sever/yard.js'
// @ts-ignore: plain JS game module
import { BUILDS, FOLK, ITEMS, LEVELS, NODES, ORES, RECIPES } from '../../sever/data.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// The mine in the yard: where its cart is, what is said about it, how it stands and moves, and all of it in the real game.
// Only the renderer is made of paper.
// The woods and the mines need the pictures of the big places, and here nobody ever loads one.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
  HTMLCanvasElement.prototype.toDataURL = () => 'data:,'
  Element.prototype.setPointerCapture = () => {}
  Object.assign(globalThis, { Path2D: class {} })
  window.requestAnimationFrame = () => 0
})
vi.mock('three', async (load) => {
  const real = await load<Record<string, any>>()
  class WebGLRenderer {
    domElement = document.createElement('canvas'); shadowMap = {}; info = { render: {}, memory: {}, programs: [] }
    getPixelRatio() { return 1 }
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} render() {}
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})

// The smelter comes with the next release. For these tests he is there already.
const soon = FOLK.smelter.soon
beforeAll(() => { delete FOLK.smelter.soon })
afterAll(() => { if (soon) FOLK.smelter.soon = soon })

const { every, trip, most, what } = SOURCES.mine, Q = Math.PI / 2, DT = 0.05
const sum = (list: Record<string, number> = {}) => Object.values(list).reduce((a, n) => a + n, 0), kinds = (n: number, many: number) => Array.from({ length: many }, (_, i) => what(n + i))
const old = (more: object = {}) => { const s = Object.assign(inv.fresh(), more) as any; s.count['open:chest'] = 1; s.chest.fill(null); return s }
// It runs only with somebody who goes down into it.
const game = (more: object = {}) => old({ built: [{ t: 'mine', x: 0, z: 13, rot: 0 }], folk: { smelter: { x: -15, z: 14, t: 0 } }, ...more })
const again = (s: any) => inv.restore(JSON.stringify(s), null) as any
// Time goes on: the rule books a piece when it is due, the cart follows. Returns what was tipped out, and when.
function live(s: any, m: any, sec: number) {
  const out: [number, string[]][] = []
  for (let t = 0; t < sec; t += DT) {
    s.time += DT
    income(s)
    const load = m.load
    if (drive(s, m, DT)) out.push([s.time, [...load]])
    expect(m.run >= 0 && m.run <= 1, 'at ' + s.time).toBe(true)
  }
  return out
}

describe('Sever mine: the cart', () => {
  it('rolls out at once when the mine has been built, and then comes up in time for every piece', () => {
    const s = game(), m = ready()
    // The picture stands before the rule has counted for the first time.
    drive(s, m, DT)
    expect([m.run, m.load]).toEqual([0, []])
    const first = live(s, m, RISE + 2)
    expect(first.map(([, list]) => list)).toEqual([[what(0)]])
    expect(first[0][0]).toBeGreaterThan(RISE)
    const next = live(s, m, every * 3)
    expect(next.map(([, list]) => list)).toEqual([[what(1)], [what(2)], [what(3)]])
    // It is at the end of the rails exactly when the piece is due, and tips it then.
    for (const [i, [at]] of next.entries()) { const due = s.income.mine.t - every * (2 - i), late = at - due; expect(late, 'piece ' + i).toBeGreaterThan(LANDED - 0.1); expect(late, 'piece ' + i).toBeLessThan(LANDED + 0.3) }
    // In between it is down in the dark, and empty.
    live(s, m, 20)
    expect([m.run, m.load]).toEqual([0, []])
  })

  it('stands full at the end of the rails once it has given enough, until he has been out', () => {
    const s = game(), m = ready()
    expect(live(s, m, every * (trip + 3)).flatMap(([, list]) => list)).toEqual(kinds(0, trip))
    expect([rests(s), m.run, m.load.length > 3, label(s)]).toEqual([true, 1, true, 'Шахта: вагонетка ждёт вашей вылазки'])
    expect(sum(Object.fromEntries(ORES.map((k: string) => [k, inv.sumOf(s.chest, k)])))).toBe(trip)
    // He goes out and comes back: what was dug meanwhile lies on the shelves, and it goes on.
    s.zone = 1; s.trips++
    s.time = s.income.mine.t + every * 4.5
    income(s)
    s.zone = 0; s.trips++
    expect(sum(income(s).mine)).toBe(4)
    const n = ready()
    expect([rests(s), live(s, n, every).map(([, list]) => list)]).toEqual([false, [[what(trip + 4)]]])
  })

  it('stands full as long as the shelves are, and is emptied all at once when there is room again', () => {
    const s = game(), m = ready()
    live(s, m, RISE + 2)
    s.chest.fill({ k: 'cloth', n: 20 })
    expect(live(s, m, every * 3)).toEqual([])
    expect([s.income.mine.wait, m.run, m.load]).toEqual([3, 1, kinds(1, 3)])
    expect(label(s)).toBe('Шахта: склад полон, в вагонетке 3')
    expect(tale(s)).toMatch(/Склад полон.*3 из 8.*ещё полку/)
    s.chest.fill(null)
    expect(live(s, m, 3).map(([, list]) => list)).toEqual([kinds(1, 3)])
    expect(kinds(1, 3).every((k) => inv.sumOf(s.chest, k) > 0)).toBe(true)
  })

  it('knows after a new start where it was: nothing is shown twice, and a full cart stands where it stood', () => {
    const s = game(), m = ready()
    live(s, m, every * 2.5)
    const t = again(s), n = ready()
    expect(t.income).toEqual(s.income)
    drive(t, n, DT)
    expect([n.run, n.load]).toEqual([0, []])
    expect(live(t, n, every).map(([, list]) => list)).toEqual([[what(3)]])
    live(t, n, every * trip)
    const u = again(t), o = ready()
    drive(u, o, DT)
    expect([rests(u), o.run]).toEqual([true, 1])
    // It never waits for more than it can hold.
    u.chest.fill({ k: 'cloth', n: 20 }); u.trips += 2
    live(u, o, every * 20)
    expect(u.income.mine.wait).toBe(most)
  })

  it('does not trouble an older game without a mine, nor one that says strange things about it', () => {
    const s = old()
    delete s.income
    const t = again(s)
    expect([t.income, income(t), until(t), label(t), rests(t)]).toEqual([{}, {}, every, 'Шахта', false])
    // One that has a mine and nothing written down about it begins like a new one.
    const u = again({ ...game(), income: undefined }), m = ready()
    drive(u, m, DT)
    expect(live(u, m, RISE + 2).length).toBe(1)
    for (const v of [null, 5, [], { mine: null }, { mine: { t: 'x' } }, { mine: { t: 1e9, wait: 99, n: 3.7 } }, { mine: { t: 0, wait: 0, n: 0, go: 'a', of: null } }]) { const q = again({ ...game(), income: v }), c = ready(); live(q, c, 12); expect(label(q), JSON.stringify(v)).toMatch(/^Шахта: /) }
  })

  it('says it all in plain words: what comes, when, and how much waits', () => {
    const s = game({ time: 100 })
    income(s)
    expect(label(s)).toMatch(/^Шахта: .+ через полторы минуты$/)
    s.time += every - 12.4
    expect([label(s), Math.round(until(s))]).toEqual(['Шахта: ' + ITEMS[what(1)].name.toLowerCase() + ' через 13 с', 12])
    const text = [label(s), tale(s, (k: string) => '[' + k + ']')]
    // The pictures: the next one first.
    expect(text[1]).toContain('[' + what(1) + '][' + what(2) + ']')
    for (const k of new Set(ORES)) expect(text[1].toLowerCase(), k as string).toContain(ITEMS[k as string].name.toLowerCase())
    s.income.mine.of = trip
    text.push(label(s), tale(s))
    s.income.mine.wait = 2
    text.push(label(s), tale(s))
    // No long dashes, nothing that is not Russian, nobody shouts.
    for (const v of text) { expect(v.replace(/<[^>]*>|\[\w+\]/g, ''), v).not.toMatch(/[\u2013\u2014!A-Za-z]|undefined|NaN/); expect(v, v).not.toBe('') }
    for (const v of [text[0], text[2], text[4]]) expect(v.length, v).toBeLessThan(46)
  })
})

describe('Sever mine: a help, no replacement', () => {
  it('gives between two trips a small part of what one visit to the quarry gives', () => {
    const s = old({ zone: 2 }), world = createWorld(new T.Group(), s, true), dug = world.objects.filter((o: any) => o.node && ORES.includes(o.node.gives[0])).reduce((a: number, o: any) => a + o.node.gives[1], 0)
    expect(dug).toBeGreaterThan(60)
    expect(trip / dug).toBeGreaterThan(0.05)
    expect(trip / dug).toBeLessThan(0.15)
    // Hardly any of it is the iron he digs himself, and all of it is something from the quarry.
    expect(ORES.filter((k: string) => k === 'iron').length / ORES.length).toBeLessThan(0.3)
    expect(new Set(ORES)).toEqual(new Set(['iron', 'stone', 'coal', 'copper', 'lead', 'sulfur']))
    // What it costs comes back only after several trips.
    expect(sum(BUILDS.mine.cost)).toBeGreaterThan(trip * 3)
  })
})

describe('Sever mine: the picture', () => {
  const world = (s: any) => createWorld(new T.Group(), s, true), of = (w: any) => w.objects.find((o: any) => o.t === 'mine')
  const rich = (s: any) => { s.chest = Object.keys(BUILDS.mine.cost).map((k) => ({ k, n: 20 })); while (s.chest.length < 15) s.chest.push(null); return s }

  it('keeps to the room it takes, on all four sides, and everything that moves stays in it', () => {
    const { hw, hd } = footprint('mine'), root = mine(), p = new T.Vector3(), m = root.userData.mine, s = game()
    const reach = () => { root.updateMatrixWorld(true); let x = 0, z = 0; root.traverse((c: any) => { if (!c.isMesh || !c.visible) return; const at = c.geometry.attributes.position; for (let i = 0; i < at.count; i++) { p.fromBufferAttribute(at, i).applyMatrix4(c.matrixWorld); if (p.y > 0.03) { x = Math.max(x, Math.abs(p.x)); z = Math.max(z, Math.abs(p.z)) } } }); return [x, z] }
    const o = { t: 'mine', g: root, x: 0, z: 0, hw, hd }
    new T.Group().add(root)
    for (let t = 0; t < every + 9; t += 0.25) {
      s.time += 0.25
      income(s)
      haul(o, s, 0.25, 99, () => {})
      const [x, z] = reach()
      expect([x < hw + 0.02, z < hd + 0.02], 'at ' + t + ': ' + x + ' ' + z).toEqual([true, true])
      expect([m.cart.g.position.y, m.rope.scale.y, m.wheel.rotation.x].every(Number.isFinite), 'at ' + t).toBe(true)
    }
    // Where the ore falls is inside as well, however it is turned.
    for (const rot of [0, Q, 2 * Q, 3 * Q]) { const at = boxAt({ x: 5, z: -3, rot }), f = footprint('mine', rot); expect([Math.abs(at.x - 5) < f.hw, Math.abs(at.z + 3) < f.hd], String(rot)).toEqual([true, true]) }
  })

  it('has a hole that stays one in the green picture of the build mode', () => {
    const mats = new Set<any>()
    mine().traverse((m: any) => m.isMesh && mats.add(m.material))
    const deep = [...mats].filter((m) => m.onBeforeCompile !== T.Material.prototype.onBeforeCompile)
    expect(deep.length).toBeGreaterThan(1)
    for (const m of deep) {
      const c = m.clone(), sh = { uniforms: {} as any, vertexShader: '#include <common>\n#include <project_vertex>', fragmentShader: '#include <common>\nvoid main() {\n#include <lights_fragment_end>' }
      expect([c.type, c.onBeforeCompile === T.Material.prototype.onBeforeCompile, c.clone !== T.Material.prototype.clone]).toEqual([m.type, false, true])
      c.onBeforeCompile(sh)
      expect([sh.vertexShader.includes('gl_Position.z ='), sh.fragmentShader.includes('discard')]).toEqual([true, true])
      // Every mine tells its own place.
      const root = mine(), child = root.children[0]
      root.position.set(4, 0, -7)
      root.rotation.y = Q
      root.updateMatrixWorld(true)
      c.onBeforeRender(null, null, null, null, child)
      expect(sh.uniforms.frame.value.toArray().map((v: number) => +v.toFixed(3))).toEqual([4, -7, 0, 1])
    }
  })

  it('asks for sounds that are there, only close by and only now and then', () => {
    const heard = (far: number) => { const s = game(), w = world(s), all: [string, number][] = []; for (let t = 0; t < every + 8; t += DT) { s.time += DT; income(s); haul(of(w), s, DT, far, (k: string, v: number) => all.push([k, v])) } return all }
    const near = heard(1.5)
    expect([...new Set(near.map(([k]) => k))].sort()).toEqual(['knock', 'spill', 'wagon', 'winch'])
    for (const [k, v] of near) expect([soundNames.includes(k), v > 0 && v < 1], k).toEqual([true, true])
    expect(near.filter(([k]) => k === 'spill').length).toBe(2)
    expect(near.length / (every + 8)).toBeLessThan(1)
    expect(heard(12)).toEqual([])
  })

  it('is put up, moved, turned and taken apart like everything else', () => {
    const s = rich(old({ folk: { smelter: { x: -15, z: 14, t: 0 } } })), w = world(s)
    // Nobody has to live here for building it, only for working in it.
    expect(yard.lacks({ ...s, folk: {} }, 'mine')).toBe('')
    const at = yard.nearby(w, s, { t: 'mine', rot: 0 }, 0, 13)
    const b = yard.build(w, s, { t: 'mine', ...at })
    expect(b).toMatchObject({ t: 'mine' })
    for (const [k, n] of Object.entries(BUILDS.mine.cost)) expect(inv.count(s, k), k).toBe(20 - (n as number))
    // One is enough.
    expect([yard.stands(s, 'mine'), yard.build(w, s, { t: 'mine', x: -10, z: 12, rot: 0 })]).toEqual([true, null])
    const o = of(w)
    haul(o, s, DT, 5, () => {})
    income(s)
    const q = { ...s.income.mine }
    // No grass over the hole, and it is gone in the new place as well.
    const turf = w.root.children.find((m: any) => m.isInstancedMesh), blades = () => { let n = 0; for (let i = 0; i < turf.count; i++) { const e = turf.instanceMatrix.array, x = e[i * 16 + 12], z = e[i * 16 + 14]; if (Math.abs(x - o.x) < o.hw && Math.abs(z - o.z) < o.hd && (e[i * 16] || e[i * 16 + 5])) n++ } return n }
    expect([blades(), turf.count > 1000]).toEqual([0, true])
    const to = yard.nearby(w, s, { t: 'mine', rot: Q, o }, -9, 13)
    expect(yard.move(w, s, o, { ...to, rot: Q })).toBe(true)
    expect([o.hw, o.hd].map((v: number) => +v.toFixed(3))).toEqual([footprint('mine').hd, footprint('mine').hw])
    expect(blades()).toBeGreaterThan(0)
    haul(o, s, DT, 5, () => {})
    income(s)
    expect([blades(), s.income.mine]).toEqual([0, q])
    // A new start finds it there, turned as he left it.
    const t = again(s), old2 = of(world(t))
    expect([old2.x, old2.z, old2.rot, t.income.mine.n]).toEqual([to.x, to.z, Q, q.n])
    // Half of what it cost comes back, and what it was doing is forgotten.
    const before = Object.keys(BUILDS.mine.cost).map((k) => inv.count(s, k))
    expect(yard.scrap(w, s, o)).toBe('')
    expect(Object.keys(BUILDS.mine.cost).map((k, i) => inv.count(s, k) - before[i])).toEqual(Object.values(BUILDS.mine.cost).map((n) => Math.ceil((n as number) / 2)))
    income(s)
    expect([s.income, of(w), s.built]).toEqual([{}, undefined, []])
  })
})

describe('Sever mine: its place', () => {
  const home = (more: object = {}) => { const s = old({ folk: { smelter: { x: -15, z: 14, t: 0 } }, ...more }); return { s, w: createWorld(new T.Group(), s, true) as any } }

  it('is dug in the bare ground of the yard: not in the house, not through a floor, and nobody lays one over it', () => {
    const { s, w } = home({ built: [{ t: 'floor', x: -9, z: 13, rot: 0 }] }), why = (x: number, z: number, rot = 0) => yard.hindrance(w, s, { t: 'mine', x, z, rot })
    for (const o of w.objects.filter((v: any) => v.node)) w.remove(o)
    expect([why(7, -8), why(14, -5)]).toEqual(['Шахту роют под открытым небом', 'Шахту роют под открытым небом'])
    expect([why(-9, 13), why(-7.6, 13), why(-6, 13)]).toEqual(['Мешает: настил', 'Мешает: настил', ''])
    const b = { t: 'mine', x: 0, z: 13, rot: 0 }
    s.built.push(b)
    w.add('mine', 0, 13, 0, { built: b })
    expect([yard.hindrance(w, s, { t: 'floor', x: 1, z: 14, rot: 0 }), yard.hindrance(w, s, { t: 'rug', x: 0, z: 12, rot: 0 }), yard.hindrance(w, s, { t: 'floor', x: 4, z: 14, rot: 0 })]).toEqual(['Мешает: шахта', 'Мешает: шахта', ''])
  })

  it('makes room for itself: twigs and stones are gone from all of it, and nothing grows there again', () => {
    const { s, w } = home(), small = (v: any, o: any, far: number) => v.node && Math.hypot(v.x - o.x, v.z - o.z) < far
    const twig = w.objects.find((v: any) => v.t === 'stick' && !yard.hindrance(w, s, { t: 'mine', x: Math.round(v.x), z: Math.round(v.z) - 2, rot: 0 }))
    expect(twig).toBeTruthy()
    s.chest = Object.keys(BUILDS.mine.cost).map((k) => ({ k, n: 20 }))
    const b = yard.build(w, s, { t: 'mine', x: Math.round(twig.x), z: Math.round(twig.z) - 2, rot: 0 })
    expect(b).toBeTruthy()
    expect([w.objects.includes(twig), w.objects.some((v: any) => small(v, b, 1.9))]).toEqual([false, false])
    // Not after a new start either.
    const t = again(s), n = createWorld(new T.Group(), t) as any
    expect(n.objects.some((v: any) => small(v, b, 2.5))).toBe(false)
  })
})

describe('Sever titanium', () => {
  const used = (g: any) => { const all = new Set<string>(); g.traverse((m: any) => m.isMesh && all.add(m.material.emissiveIntensity === 0.6 ? 'titan' : 'other')); return all }
  it('has a picture of its own everywhere, and nothing else looks like it', () => {
    for (const k of ['titan', 'titanbar', 'titanpick']) { expect([!!ITEMS[k], titan.isTitan(k)], k).toEqual([true, true]); expect(used(item(k).mesh()).has('titan'), k).toBe(true) }
    for (const k of ['lead', 'steel', 'pick', 'machete', 'sledge']) expect(used(item(k).mesh()).has('titan'), k).toBe(false)
    expect([used(scenery('titan')).has('titan'), used(scenery('lead')).has('titan')]).toEqual([true, false])
    // Everything that is made of it is really in the game.
    for (const k of ['titanbar', 'titanarmor']) expect(Object.keys(RECIPES[k].cost).some(titan.isTitan), k).toBe(true)
  })

  it('lies in three veins of the deep mine once the smelter lives with him, and they sparkle when he is near', () => {
    const veins = (s: any) => createWorld(new T.Group(), s, true), list = (w: any) => w.objects.filter((o: any) => o.t === 'titan')
    for (const zone of [2, 10]) expect(list(veins(old({ zone })))).toEqual([])
    const w = veins(old({ zone: 10, folk: { smelter: { x: 0, z: 0, t: 0 } } }))
    expect(list(w).map((o: any) => o.node)).toEqual([NODES.titan, NODES.titan, NODES.titan])
    const scene = new T.Group(), glint = titan.createGlints(scene), lit = (clock: number, far: number) => { glint(w.objects, clock, () => far); return scene.children.filter((m: any) => m.visible) }
    let most2 = 0
    for (let t = 0; t < 12; t += 0.2) { const on = lit(t, 5); most2 = Math.max(most2, on.length); for (const m of on) expect(list(w).some((o: any) => Math.hypot(o.x - m.position.x, o.z - m.position.z) < 1.4), 'at ' + t).toBe(true) }
    expect(most2).toBeGreaterThan(1)
    expect(lit(3, 40)).toEqual([])
    expect(scene.children.length).toBeLessThan(9)
  })

  it('is melted in a furnace that looks better on the second level', () => {
    const plain = scenery('furnace'), good = scenery('furnace', 1), high = (g: any) => new T.Box3().setFromObject(g).max.y
    expect([high(good) > high(plain), !!plain.userData.air, !!good.userData.air]).toEqual([true, false, true])
    const o = { g: good, flame: new T.Sprite() }, seen = [true, false].map((hot) => { titan.blow(o, hot, 3); return [o.flame.visible, o.flame.scale.x] })
    // It never goes out, and burns higher while something melts.
    expect([seen[0][0], seen[1][0], (seen[0][1] as number) > (seen[1][1] as number)]).toEqual([true, true, true])
    // The plain one is left alone.
    expect(titan.blow({ g: plain }, true, 1)).toBeUndefined()
  })
})

describe('Sever mine in the game', () => {
  let g: any, s: any
  const $ = (q: string) => document.querySelector(q) as HTMLElement, text = (q: string) => $(q)?.textContent?.replace(/\s+/g, ' ').trim() || '', near = () => g.world.objects.find((o: any) => o.t === 'mine')
  const empty = () => g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
  const run = (sec: number) => { const said: string[] = []; for (let t = 0; t < sec; t += DT) { empty(); Object.assign(s, { food: 100, water: 100 }); g.update(DT); g.animate(DT); for (const e of document.querySelectorAll('#floats span:not([data-seen])')) { e.setAttribute('data-seen', '1'); said.push(e.textContent!) } } return said }
  const until2 = async (fine: () => boolean) => { for (let i = 0; i < 500 && !fine(); i++) await new Promise((go) => setTimeout(go, 10)); expect(fine()).toBe(true) }
  const go = async (zone: number) => { g.travel(zone); await until2(() => s.zone === zone && !g.paused); empty() }

  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const it2 = await import('../../sever/game.js')
    await it2.ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  }, 60000)
  beforeEach(() => {
    if (g.panel.mode) g.panel.close(true)
    s.bag.fill(null); s.chest = Array(15).fill(null); s.built.length = 0; s.income = {}; s.wave = 0; s.step = 99
    Object.assign(s.count, { 'open:chest': 1, 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'once:zipgun': 1, call: 1, 'call:lodge': 1, 'call:adit': 1 })
    s.folk = { smelter: { x: -15, z: 14, t: s.time, rot: 0 } }
    // He was given something a moment ago.
    s.count['part:smelter'] = s.time + 1e6
    s.roads = Object.fromEntries(Object.keys(g.ROADS).map((id) => [id, { been: true, dead: g.ROADS[id].groups.flatMap((v: any) => Array.from({ length: v.n }, (_, i) => v.id + (i + 1))) }]))
    for (const o of g.world.objects.filter((v: any) => v.t === 'mine' || (v.node && Math.hypot(v.x, v.z - 13) < 6))) { g.world.remove(o); o.g.removeFromParent() }
    const b = { t: 'mine', x: 0, z: 13, rot: 0 }
    s.built.push(b)
    g.world.add('mine', 0, 13, 0, { built: b })
    g.world.changed()
    Object.assign(s, { x: 1.9, z: 13.4, hp: 100 })
    g.changed()
    empty()
  })

  it('shows every piece where the cart tips it out, and only to somebody who is near', () => {
    expect(run(8)).toEqual(['+1 ' + ITEMS[what(0)].name + ' на склад'])
    expect(inv.sumOf(s.chest, what(0))).toBe(1)
    expect(run(every)).toEqual(['+1 ' + ITEMS[what(1)].name + ' на склад'])
    s.x = -16; s.z = -14
    expect(run(every)).toEqual([])
    expect(s.income.mine.n).toBe(3)
  }, 60000)

  it('tells beside the hand button what it is doing, and all of it when he presses it', () => {
    run(8)
    expect(text('#tip')).toBe(label(s))
    expect(text('#tip')).toMatch(/^Шахта: .+ через /)
    g.use(near())
    // On a card that goes by itself, and not in a window.
    expect([g.panel.mode, text('.brought h3')]).toEqual([null, 'Шахта'])
    expect(text('.brought')).toMatch(/На подъёме: .*будет через/)
    expect(document.querySelectorAll('.brought .belt.on .art').length).toBe(6)
    s.chest.fill({ k: 'cloth', n: 20 })
    run(every * 2)
    expect(text('#tip')).toBe('Шахта: склад полон, в вагонетке 2')
    g.use(near())
    expect([text('.brought').includes('Склад полон. В вагонетке ждёт: 2 из ' + most), document.querySelectorAll('.brought .belt .art').length, document.querySelectorAll('.brought').length]).toEqual([true, 2, 1])
  }, 60000)

  it('leaves the fire in the furnace when that is made better, and it burns hotter than before', () => {
    const f = { t: 'furnace', x: -6, z: 13, rot: 0 } as any, o = g.world.add('furnace', -6, 13, 0, { built: f })
    s.built.push(f)
    s.chest = Object.entries(LEVELS.furnace[0].cost).map(([k, n]) => ({ k, n }))
    g.animate(DT)
    const cold = o.flame
    expect([cold.parent === o.g, cold.visible, o.g.userData.air]).toEqual([true, false, undefined])
    expect([g.improve(f, inv.raise), f.grade]).toEqual([true, 1])
    g.animate(DT)
    // The flame of the old one is gone together with it.
    expect([o.flame !== cold, o.flame.parent === o.g, o.flame.visible, !!o.g.userData.air]).toEqual([true, true, true, true])
    const low = o.flame.scale.x
    o.hot = 1e9
    g.animate(DT)
    expect(o.flame.scale.x).toBeGreaterThan(low)
    g.world.remove(o)
    o.g.removeFromParent()
  })

  it('stands on the card when he comes home, in a line of its own', async () => {
    run(8)
    await go(1)
    run(every * 3)
    expect([s.income.mine.wait, s.income.mine.n]).toEqual([3, 1])
    s.bag[0] = { k: 'birchlog', n: 4 }
    await go(0)
    expect(text('.brought h3')).toBe('Принесли на склад')
    // In pictures with numbers, that have a name for whoever cannot see them.
    const line = [...document.querySelectorAll('.brought li')].filter((e) => e.textContent!.startsWith('Шахта')).flatMap((e) => [...e.querySelectorAll('[aria-label]')].map((v) => v.getAttribute('aria-label')!)).join()
    for (const k of kinds(1, 3)) expect(line, k).toContain(ITEMS[k].name.toLowerCase())
    expect([s.income.mine.wait, s.income.mine.n]).toEqual([0, 4])
    // Nothing of it is tipped out a second time before his eyes.
    Object.assign(s, { x: 1.9, z: 13.4 })
    expect(run(6).filter((v) => /на склад/.test(v))).toEqual([])
  }, 30000)
})
