import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { thumbs, type At } from './severThumbs'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 90000, hookTimeout: 90000 })

// The fire in the camp of the survivors: in a wood or a mine he comes upon it, and can roast his meat there as at home. The rules, the place and the real game, only the renderer is made of paper.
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
  Object.assign(window, { innerWidth: 852, innerHeight: 393 })
})
vi.mock('three', async (load) => {
  const real = await load<Record<string, any>>()
  class WebGLRenderer {
    domElement = document.createElement('canvas'); shadowMap = {}; info = { render: {}, memory: {}, programs: [] }
    getPixelRatio() { return 1 }
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} render() {} compile() {}
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})
// The places are drawn with pictures from a file, and nobody loads them here.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))

// @ts-ignore: three comes without types
import { Group, Matrix4, Raycaster, Vector3 } from 'three'
// @ts-ignore: plain JS game module
import { Batch } from '../../sever/batch.js'
// @ts-ignore: plain JS game module
import { dice, reseed } from '../../sever/dice.js'
// @ts-ignore: plain JS game module
import * as pit from '../../sever/campfire.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as labor from '../../sever/labor.js'
// @ts-ignore: plain JS game module
import * as table from '../../sever/table.js'
// @ts-ignore: plain JS game module
import { ITEMS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { createWorld } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import { LANDS, SKIES, settleWild } from '../../sever/wild.js'
// @ts-ignore: plain JS game module
import { KINDS } from '../../sever/events.js'
// @ts-ignore: plain JS game module
import { spotsOf } from '../../sever/atlas.js'

const camp = (zone: number, seed: number, ground = Object.keys(LANDS[zone].grounds)[0], sky = 'day', event: string | null = 'camp') => ({ zone, spot: spotsOf(zone)[0].id, seed, ground, sky, event, trips: 4, dry: 0, past: [], last: [] })
const ZONES = KINDS.camp.zones as number[], far = (a: any, b: any) => Math.hypot(a.x - b.x, a.z - b.z)
const bag = (s: any, things: Record<string, number>, slots?: number) => { s.bag.fill(null); let i = 0; for (const [k, n] of Object.entries(things)) for (let r = n; r > 0; i++) { const m = Math.min(r, ITEMS[k].max || 1); s.bag[i] = inv.make(k, m); r -= m } if (slots !== undefined) for (; i < inv.slotCount(s) - slots; i++) s.bag[i] = inv.make('stone', ITEMS.stone.max) }

describe('Sever: the fire in a camp, by the rules', () => {
  const out = (things: Record<string, number>, more = {}) => { const s = Object.assign(inv.fresh(), { zone: 1, time: 1000, wild: camp(1, 5), gear: { ...inv.fresh().gear, back: inv.make('pack', 1) } }, more) as any; while (s.bag.length < inv.slotCount(s)) s.bag.push(null); bag(s, things); s.fire.heat = 2; s.chest.push(inv.make('meat', 9), inv.make('log', 9)); return s }
  const has = (s: any) => ['meat', 'log', 'birchlog', 'roast'].map((k) => inv.sumOf(s.bag, k))
  it('he uses what he carries, and neither the shelves nor the log that burns at home', () => {
    const s = out({ meat: 7, log: 1, birchlog: 1 }), chest = JSON.stringify(s.chest)
    expect([pit.most(s), pit.logsFor(s, 4), pit.heat(s), pit.blaze(s)]).toEqual([6, 2, 0, 0])
    expect([pit.roast(s, 4), has(s), s.fire.heat, JSON.stringify(s.chest) === chest]).toEqual([4, [3, 0, 0, 4], 2, true])
    // What the log still has left is for the next pieces, as long as it burns.
    expect([pit.heat(s), pit.most(s), pit.blaze(s), pit.logsFor(s, 2)]).toEqual([2, 2, 1, 0])
    s.time += pit.BURNS - 10; expect([pit.heat(s), pit.blaze(s) > 0.2 && pit.blaze(s) < 0.8]).toEqual([2, true])
    s.time += 11; expect([pit.heat(s), pit.most(s), pit.blaze(s)]).toEqual([0, 0, 0])
    // At home nothing has changed: there it burns all the time, and the log goes on.
    expect([pit.heat({ ...s, zone: 0 }), pit.blaze({ ...s, zone: 0 })]).toEqual([2, 1])
  })
  it('a full backpack is no place for a roast, and what has come out of it on top lies beside him', () => {
    const s = out({ meat: 10, log: 4 }); bag(s, { meat: 10, log: 4 }, 0)
    expect([pit.fits(s, 3), pit.fits(s, 10)]).toEqual([false, true])
    const had = JSON.stringify(s.bag); expect([pit.roast(s, 3), JSON.stringify(s.bag) === had, pit.blaze(s)]).toEqual(['full', true, 0])
    let rest = 0; const chest = JSON.stringify(s.chest)
    // All of the meat goes: its place and that of the wood are free.
    expect([pit.serve(s, 10, 22, (n: number) => (rest += n)), has(s), rest, JSON.stringify(s.chest) === chest]).toEqual([22, [0, 0, 0, 20], 2, true])
  })
  it('it is gone with the wood, and a save says nothing about it that cannot be', () => {
    for (const [fire, good] of [[{ heat: 2, till: 1100 }, { heat: 2, till: 1100 }], [{ heat: 9, till: 9e9 }, { heat: 2, till: 1000 + pit.BURNS }], [{ heat: 'x', till: 1100 }, { heat: 0, till: 1100 }], [{ heat: 1, till: 900 }, undefined], ['warm', undefined], [{}, undefined], [7, undefined]] as const) {
      const s = inv.restore(JSON.stringify(out({}, { wild: { ...camp(1, 5), fire } })), null)
      expect([fire, s.wild.fire, s.wild.seed]).toEqual([fire, good, 5])
    }
    expect(settleWild({ wild: camp(1, 5) }).wild.event).toBe('camp')
  })
  it('says in one short line what to do next and where wood is, and what he thinks when he stands before it', () => {
    const lines = ([{}, { meat: 3 }, { meat: 3, log: 1 }] as Record<string, number>[]).flatMap((v) => { const s = out(v); return [pit.advice(s), pit.thought(s)] })
    expect(lines).toEqual(['Сырое мясо дают олени и волки.', 'Костёр ещё тёплый. Мяса бы сюда.', 'Не хватает дров: подойдёт любое бревно, ветки лежат вокруг.', 'Костёр ещё тёплый. Найти бы бревно.', 'Одного бревна хватает на три куска. Подойдёт любое.', 'Костёр ещё тёплый. Можно пожарить мясо.'])
    for (const t of lines) expect(t).not.toMatch(/[–—]|[a-z]|двор|склад|дом/i)
    for (const t of lines.filter((_, i) => i % 2)) expect(t.length, t).toBeLessThanOrEqual(48)
  })
})

describe('Sever: the fire in a camp, on the map', () => {
  const build = (wild: any) => { const s = Object.assign(inv.fresh(), { zone: wild.zone, trips: 3, wild }) as any; return { s, w: createWorld(new Group(), s, true) as any } }
  // A breath between two of them: a minute without one, and the runner takes this file for dead.
  const breath = () => new Promise((r) => setTimeout(r, 0))
  it('is there in every kind of wood and mine, on flat ground, with the tents before him and nothing in between', async () => {
    for (const zone of ZONES) for (const [i, ground] of Object.keys(LANDS[zone].grounds).entries()) for (const seed of [i * 977 + zone, i * 104729 + 7]) {
      await breath()
      const { w } = build(camp(zone, seed, ground)), id = [zone, ground, seed].join(' '), all = w.objects.filter((o: any) => o.t === 'fire'), [o] = all, { W } = w.place
      expect([id, all.length, o.camp, far(o, W.stage) < 0.01]).toEqual([id, 1, true, true])
      // It is drawn by itself, and stands where it stops somebody.
      expect([o.g.children.length > 0, w.blocked(o.x, o.z, 0.2, 'hero', 0), w.blocked(o.x + 0.9, o.z, 0.2, 'hero', 0)], id).toEqual([true, true, false])
      // Level ground all around it: boards lie lower than its bed, see eventprops.js.
      const y = o.g.position.y; for (let a = 0; a < 6.3; a += 0.4) for (const d of [0, 0.3, 0.6]) expect(w.place.floor(o.x + Math.sin(a) * d, o.z + Math.cos(a) * d, 0), id).toBeLessThanOrEqual(y + 0.001)
      if (ground !== 'bog') expect(y, id).toBe(0)
      // Where he sits two logs lie beside him and nothing else, and before him stand the tents: all three of them on the other side of the fire.
      const at = (v: any) => { const x = v.x - o.x, z = v.z - o.z, c = Math.cos(o.sits), n = Math.sin(o.sits); return [x * c - z * n, x * n + z * c] }, tents = W.solids.filter((v: any) => v.h === 1.1 && v.hw === 0.95 && far(v, o) < 4.2), near = W.solids.filter((v: any) => !v.l && far(v, o) < 2.4 && v.round !== 0.5)
      expect(tents.length, id).toBe(3); for (const v of tents) expect(at(v)[1], id).toBeLessThan(-1.2); expect(Math.min(...tents.map((v: any) => Math.abs(at(v)[0]))), id).toBeLessThan(0.1)
      expect(near.map((v: any) => v.h), id).toEqual([0.35, 0.35]); for (const v of near) expect(at(v)[1], id).toBeGreaterThan(0.6)
      expect(w.objects.filter((v: any) => v !== o && far(v, o) < 2.4).map((v: any) => v.t), id).toEqual([])
    }
  })
  it('nothing grows in it and nothing lies about there, and no blade of grass is right before his eyes', async () => {
    const a = new Vector3(), b = new Vector3(), v = new Vector3(), m4 = new Matrix4()
    for (const zone of ZONES) for (const [i, ground] of Object.keys(LANDS[zone].grounds).entries()) {
      await breath()
      const seed = i * 7919 + zone * 31, { w } = build(camp(zone, seed, ground)), id = [zone, ground, seed].join(' '), o = w.objects.find((q: any) => q.t === 'fire'), c = Math.cos(o.sits), n = Math.sin(o.sits), bed = o.g.position.y + 0.06, bad = new Set<string>()
      // Where he sits he looks along z, and the fire is the middle: its large ring of stones is 0.8 m wide. Behind him nobody sees anything.
      const look = (p: any, what: string) => { const X = p.x - o.x, Z = p.z - o.z, x = X * c - Z * n, z = X * n + Z * c; if (p.y > bed && Math.hypot(x, z) < 0.8) bad.add(what + ' in the fire'); if (p.y > 0.3 && Math.abs(x) < 0.4 && z > 0.3 && z < 1.5) bad.add(what + ' before his eyes') }
      w.root.updateWorldMatrix(true, true)
      w.root.traverse((m: any) => {
        if (!m.isMesh || m.userData.falls || (!m.material.isMeshStandardMaterial && m.material.transparent)) return
        for (let q = m; q; q = q.parent) if (q === o.g) return
        const p = m.geometry.attributes.position, k = m.geometry.index
        if (m.isInstancedMesh) { for (let j = 0; j < m.count; j++) { m.getMatrixAt(j, m4); if (m4.elements[5]) look(v.setFromMatrixPosition(m4).setY(1), 'a blade') } return }
        for (let j = 0, all = k ? k.count : p.count; j < all; j += 3) for (const [q, r] of [[0, 1], [1, 2], [2, 0]]) { a.fromBufferAttribute(p, k ? k.getX(j + q) : j + q).applyMatrix4(m.matrixWorld); if (Math.hypot(a.x - o.x, a.z - o.z) > 4) break; b.fromBufferAttribute(p, k ? k.getX(j + r) : j + r).applyMatrix4(m.matrixWorld); for (let u = 0; u <= 1; u += 0.125) look(v.copy(a).lerp(b, u), 'something') }
      })
      expect([id, ...bad]).toEqual([id])
    }
  })
  it('the tent before him is no tunnel: over its bed he looks against its back', () => {
    for (const zone of ZONES) {
      const { w } = build(camp(zone, 77 + zone)), o = w.objects.find((q: any) => q.t === 'fire'); w.root.updateWorldMatrix(true, true)
      const all: any[] = []; w.root.traverse((m: any) => { for (let q = m; q; q = q.parent) if (q === o.g) return; if (m.isMesh && !m.isInstancedMesh && m.material.isMeshStandardMaterial) all.push(m) })
      const [hit] = new Raycaster(new Vector3(o.x, 0.6, o.z), new Vector3(-Math.sin(o.sits), 0, -Math.cos(o.sits)), 0.8, 9).intersectObjects(all, false); expect(hit?.distance, String(zone)).toBeCloseTo(3.7 + 1.2, 1)
    }
  })
  it('what is left out there is drawn all the same, only nobody sees it: so every saved wood stays as it was', () => {
    const b = new Batch() as any, tuft = () => b.at(3, 4).on({ vary: 0.2 }, () => b.plant('grass', 0xffffff, 0, 0, 0.6, 0.5, 1, 2, 0.4))
    reseed(11); tuft(); const fell = dice(), all = JSON.stringify([...b.squares.values()].map((q: any) => Object.values(q).map((u: any) => u.v)))
    reseed(11); b.unseen(tuft); expect([dice(), JSON.stringify([...b.squares.values()].map((q: any) => Object.values(q).map((u: any) => u.v)))]).toEqual([fell, all]); expect(fell).not.toBe(11)
  })
  it('has two logs to sit on that look at it, and he gets to all of it on his own feet', () => {
    for (const zone of ZONES) {
      const { w } = build(camp(zone, 4711 + zone)), o = w.objects.find((v: any) => v.t === 'fire'), logs = w.place.W.seats.filter((q: any) => q.kind === 'log' && far(q, o) < 2.4)
      expect(logs.length).toBe(4); for (const q of logs) expect(Math.cos(Math.atan2(o.x - q.x, o.z - q.z) - q.dir)).toBeGreaterThan(0.8)
      const [x, z] = w.start, job = w.chase({ x, z, l: 0 }, 900); job.work(60000); const m = job.maps[0]
      for (const q of [...logs, o]) { let ok = false; for (let a = 0; a < 6.3; a += 0.3) ok ||= m.cost({ x: q.x + Math.sin(a) * 1, z: q.z + Math.cos(a) * 1 }) < 1e8; expect(ok).toBe(true) }
    }
  })
  it('costs no other place anything: no fire, no lamp and no drawing more', () => {
    for (const [zone, event] of [[1, null], [1, 'trailer'], [2, 'train'], [9, 'den'], [11, 'plane']] as const) { const { w } = build(camp(zone, 321, event ? KINDS[event].ground?.(zone) : undefined, 'day', event)); expect([event, w.objects.filter((o: any) => o.t === 'fire').length, w.place.W.hearth]).toEqual([event, 0, undefined]) }
  })
})

describe('Sever: the fire in a camp, in the game', () => {
  let g: any, s: any, game: any, W = 852, H = 393
  const now = () => g.crafts.now, roast = () => now()?.k.roast, fire = () => g.world.objects.find((v: any) => v.t === 'fire'), $ = (q: string) => document.querySelector(q) as HTMLElement
  const { good, fresh } = thumbs(() => now(), () => [W, H] as At)
  const op = (k: string) => document.querySelector('#overlay [data-op="' + k + '"]') as HTMLButtonElement
  const has = (...k: string[]) => (k.length ? k : ['meat', 'log', 'roast']).map((i) => inv.sumOf(s.bag, i))
  const empty = () => g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
  // Whatever lies over the picture goes away by the clock on the wall, and that stands still here. By the same clock he has begun to speak in the test before.
  const quiet = () => { g.bubble.hush(); for (const q of ['#toast', '#banner']) { $(q).className = ''; $(q).textContent = '' } document.querySelectorAll('.brought').forEach((e) => e.remove()) }
  // The loop of the game: either the picture through his own eyes, or the world.
  const step = (dt: number) => { if (g.crafts.on) g.crafts.frame(dt); else if (!g.panel.mode) { g.update(dt); g.animate(dt) } }
  const read = new Set<string>()
  function play(sec: number, thumb: ((dt: number) => void) | null = good, until?: () => unknown) { const dt = 1 / 60; for (let t = 0; t < sec; t += dt) { if (!g.crafts.on && thumb) return t; if (g.crafts.on) thumb?.(dt); step(dt); if (now()?.line) read.add(now().line); if (until?.()) return t } return sec }
  // He stands at the fire of a camp, with this in his backpack. times: so often he has done it. slots: so many free places are left, d: how far from it he stands.
  function go(things: Record<string, number>, { times = 0, wild = camp(1, 4711, 'glade'), slots, d = 1.5 }: any = {}) {
    if (g.panel.mode) g.panel.close(true)
    // What he has lost or laid down in another test would lie before his hand.
    if (s.fallen || g.world.objects.some((o: any) => o.fell)) { delete s.fallen; s.zone = -1 }
    if (JSON.stringify(s.wild && [s.wild.seed, s.wild.zone, s.wild.sky, s.zone]) !== JSON.stringify([wild.seed, wild.zone, wild.sky, wild.zone])) { Object.assign(s, { zone: wild.zone, l: 0, wild: { ...wild, seen: 1, warm: 1 }, dead: [], taken: {}, rests: {}, places: {}, open: {}, follow: null }); g.load(true) }
    Object.assign(s.wild, { seen: 1, warm: 1 }); delete s.wild.fire
    empty(); quiet(); read.clear(); fresh(7)
    for (const k of Object.keys(s.count)) if (/^(clean|table|before|go|by|hint):/.test(k)) delete s.count[k]
    if (times) Object.assign(s.count, { 'go:campfire': times, 'by:roast': times * 3, 'table:roast': times })
    Object.assign(s, { hp: 90, food: 80, water: 80, wave: 0 }); s.gear.back = inv.make('pack', 1); while (s.bag.length < inv.slotCount(s)) s.bag.push(null); bag(s, things, slots)
    const o = fire(); Object.assign(s, { x: o.x + Math.sin(o.sits) * d, z: o.z + Math.cos(o.sits) * d, l: 0 }); g.face(o.sits + Math.PI); g.sitting.drop(); step(1 / 30); g.hud()
    return o
  }
  const sit = (n = 5) => { g.panel.open('fire', { times: n }); op('roast').click() }
  let shouts: string[] = []
  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // A game that was written down in a camp before there was a fire one could use: he wakes up beside it, and there it is.
    const old = Object.assign(inv.fresh(), { zone: 1, x: 3, z: 3, step: 99, wild: camp(1, 4711, 'glade') }) as any
    old.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }; Object.assign(old.count, { 'open:chest': 1, 'equip:weapon': 1, house: 1 }); delete old.fire
    localStorage.setItem('mindcrafti.sever.v3', JSON.stringify(old))
    // @ts-ignore: plain JS game module
    game = await import('../../sever/game.js'); await game.ready
    g = (window as any).sever; s = g.s
  }, 180000)
  beforeEach(() => { let dice = 4711; vi.spyOn(Math, 'random').mockImplementation(() => (dice = (dice * 16807) % 2147483647) / 2147483647); shouts = []; for (const k of ['error', 'warn'] as const) vi.spyOn(console, k).mockImplementation((...a) => { shouts.push(a.map(String).join(' ').slice(0, 400)) }) })
  afterEach(async () => { const said = [...shouts]; vi.restoreAllMocks(); if (g.crafts.on) g.crafts.now.drop(); s.wave = 0; await new Promise((r) => setTimeout(r, 0)); expect(said).toEqual([]) })

  it('is there in a game that was written down before anybody could use it', () => {
    expect([s.zone, s.wild.event, s.wild.seed, fire()?.camp, s.fire]).toEqual([1, 'camp', 4711, true, { t: 'fire', heat: 0 }])
  })
  it('the round button offers it, the same window opens, and all of it speaks of his backpack', () => {
    for (const [things, tip, note, off] of [[{}, 'Костёр', 'Сырое мясо дают олени и волки.', true], [{ meat: 4 }, 'Костёр: нужны дрова', 'Не хватает дров: подойдёт любое бревно, ветки лежат вокруг.', true], [{ meat: 4, oaklog: 1 }, 'Костёр: пожарить мясо', 'Одного бревна хватает на три куска. Подойдёт любое.', false]] as const) {
      go(things as any); expect([g.nearest()?.t, $('#tip').textContent, $('#use').className.includes('on')]).toEqual(['fire', tip, true])
      g.use(); expect([g.panel.mode, $('.hearth .mats .head span').textContent, $('.hearth .note').textContent, op('roast').disabled]).toEqual(['fire', 'Из рюкзака', note, off])
      expect($('#overlay').textContent).not.toMatch(/склад|двор|дома/i); g.panel.close(true)
    }
  })
  for (const [zone, sky] of [[1, 'day'], [2, 'dust'], [9, 'rain'], [11, 'snow'], [10, 'night'], [1, 'mist'], [11, 'storm']] as const)
  it(['he roasts there with his own hands what he carries: it is in his backpack, and at home nothing has moved:', zone, sky].join(' '), () => {
    const o = go({ meat: 7, log: 2, birchlog: 1 }, { wild: camp(zone, 4711 + zone, undefined, sky), times: 2 }), home = JSON.stringify([s.chest, s.fire]), made = s.count.roast || 0
    // He sits down in the very moment of a flash: in the picture it is as dark as between two of them.
    if (sky === 'storm') g.world.mood.power += 2.4
    sit(5); expect([sky, g.crafts.on, g.panel.mode, has()]).toEqual([sky, true, null, [7, 2, 0]])
    play(0.3, null)
    // Through his own eyes: the light, the fog and the weather of that place, the ground where it lies, and no second ring of stones through the large one.
    const { scene, k } = now(), lent = new Set<any>(), small = new Set<any>(), mood = SKIES[sky]; scene.traverse((m: any) => m.isMesh && lent.add(m.geometry)); o.g.traverse((m: any) => m.isMesh && small.add(m.geometry))
    expect([scene.fog.color.getHex(), k.light.sun.color.getHex(), k.light.sun.intensity, scene.fog.far < g.scene.fog.far]).toEqual([mood.fog, mood.sun, mood.power, true])
    expect([small.size > 0, [...small].some((q) => lent.has(q)), g.world.place.root.children.some((m: any) => m.userData.square && lent.has(m.geometry)), k.roast.F.at(0, 0, 0).y]).toEqual([true, false, true, o.g.position.y])
    // He looks at the tents: the way he looks is the one from his side of the fire to the other.
    expect([k.roast.F.h.x, k.roast.F.h.z].map((v: number) => +v.toFixed(3))).toEqual([Math.sin(o.sits), Math.cos(o.sits)].map((v) => +v.toFixed(3)))
    const time = s.time, food = s.food; play(60)
    const got = has('roast')[0]
    expect([sky, g.crafts.on, has('meat', 'log', 'birchlog'), got]).toEqual([sky, false, [2, 0, 1], labor.yieldOf(5, 1)]); expect((s.count.roast || 0) - made).toBe(got)
    expect([JSON.stringify([s.chest, s.fire]) === home, s.wild.fire.heat, s.time - time > 10, s.food < food]).toEqual([true, 1, true, true])
  })
  it('the fire burns on when he gets up, and after a while it only glows again', () => {
    const o = go({ meat: 3, log: 1 }, { times: 2 }), flames = () => g.scene.children.filter((m: any) => m.isSprite && m.visible && far(m.position, o) < 0.5).length
    step(0.1); expect([flames(), o.flame.visible, o.lamp.power, o.lamp.far]).toEqual([0, false, 9, 6])
    sit(3); play(60); expect([has(), s.wild.fire.heat]).toEqual([[0, 0, labor.yieldOf(3, 1)], 0])
    for (let i = 0; i < 90; i++) step(1 / 30)
    expect([flames(), o.flame.visible, o.lamp.power > 22, o.lamp.far > 8.5]).toEqual([12, true, true, true]); const tall = o.flame.scale.y
    s.time += pit.BURNS - 12; step(1 / 30); const low = g.scene.children.filter((m: any) => m.isSprite && m.visible && far(m.position, o) < 0.5).reduce((a: number, m: any) => Math.max(a, m.position.y), 0); expect(low).toBeGreaterThan(0); expect(low).toBeLessThan(0.75)
    for (let i = 0; i < 90; i++) step(1 / 30); expect(o.flame.scale.y).toBeLessThan(tall * 0.8)
    for (let i = 0; i < 600; i++) step(1 / 30); expect([flames(), o.flame.visible, o.lamp.power < 9.2, pit.blaze(s)]).toEqual([0, false, true, 0])
    // It does not warm him as his own does, and it takes nobody's torch away.
    Object.assign(s, { hp: 50, food: 10, water: 10 }); for (let i = 0; i < 60; i++) step(1 / 30); expect(s.hp).toBeLessThan(52)
  })
  it('costs him nothing to leave before it is ready', () => {
    for (const way of ['cross', 'key', 'danger']) {
      go({ meat: 6, log: 2 }, { times: way === 'key' ? 0 : 2 }); const had = has(); sit(6); play(4); expect(g.crafts.on).toBe(true)
      if (way === 'cross') now().el.querySelector('.shut').dispatchEvent(new MouseEvent('click', { bubbles: true })); else if (way === 'key') dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true })); else g.spawn('walker', s.x + 4.8, s.z, { alert: true })
      const t = play(2, null, () => !g.crafts.on); expect([way, g.crafts.on, has(), t < 0.5, g.paused, document.body.classList.contains('handmade')]).toEqual([way, false, had, true, false, false])
      // What he had heaped up burns on, but not one piece more can be had of it.
      expect([pit.blaze(s), pit.heat(s)]).toEqual([1, 0])
    }
  })
  it('nobody sits down with one of them beside him, whatever his hands know', () => {
    for (const [kind, x, alert] of [['walker', 5.5, true], ['walker', 3, false], ['wolf', 4, false]] as const) for (const times of [0, 9]) {
      go({ meat: 6, log: 2 }, { times }); const had = has(), f = g.spawn(kind, s.x + x, s.z, { alert })
      sit(6); expect([kind, x, g.crafts.on, g.panel.mode, has(), $('#toast').textContent]).toEqual([kind, x, false, 'fire', had, 'Здесь пока опасно. Сначала отбейтесь'])
      // A deer is no danger, and neither is somebody far away who has not seen him.
      g.panel.close(true); f.g.removeFromParent(); empty(); if (times) continue
      g.spawn('deer', s.x + 3, s.z); g.spawn('walker', s.x + 9, s.z + 3); sit(6); expect(g.crafts.on).toBe(true); now().drop()
    }
  })
  it('the world goes on while he sits there: whoever comes is heard, and before he is there he is on his feet again', () => {
    go({ meat: 6, log: 2 }, { times: 2 }); const had = has(); sit(6); play(3); expect([...read]).toEqual([])
    // Nothing stands still, and yet nobody may load the page anew now: not for a newer version, and not for a newer game from his other phone.
    expect([g.paused, game.midway()]).toEqual([false, true])
    const f = g.spawn('runner', s.x + 13.5, s.z, { alert: true }), at = { x: s.x, z: s.z }
    play(0.2, null); expect([g.crafts.on, [...read]]).toEqual([true, ['Сюда кто-то идёт']])
    const t = play(12, null, () => !g.crafts.on); expect(t).toBeGreaterThan(0.5); expect(t).toBeLessThan(8)
    // He stands where he stood, nothing is lost, and there is still some air between them.
    expect([g.crafts.on, has(), s.x, s.z, s.hp > 89, g.paused]).toEqual([false, had, at.x, at.z, true, false]); expect(far(f, s)).toBeGreaterThan(3.5)
    for (let i = 0; i < 90; i++) step(1 / 30); expect(far(f, s)).toBeLessThan(3.5)
    // A slow one leaves him the time to take it off the fire first.
    go({ meat: 6, log: 2 }, { times: 2 }); sit(6); play(40, good, () => roast()?.q?.turns >= 1); const slow = g.spawn('walker', s.x + 13.5, s.z, { alert: true }); play(40, good, () => now()?.k.log); expect([g.crafts.on, read.has('Сюда кто-то идёт'), has()]).toEqual([true, true, [0, 0, labor.yieldOf(6, 1)]]); expect(far(slow, s)).toBeGreaterThan(5)
    play(20, null, () => !g.crafts.on); expect(far(slow, s)).toBeGreaterThan(4)
  })
  it('who strikes from afar has not struck yet when he stands again, and nobody sits down before such a one', () => {
    go({ meat: 6, log: 2 }, { times: 2 }); const had = has(); sit(6); play(2); const f = g.spawn('spitter', s.x + 12, s.z, { alert: true }), hp = s.hp
    play(20, null, () => !g.crafts.on); expect([g.crafts.on, s.hp >= hp, has()]).toEqual([false, true, had]); expect(far(f, s)).toBeGreaterThan(7.5)
    // He spits from there, and it takes a moment until it comes down: so long he has to step out of the ring.
    let t = 0; for (; t < 9 && s.hp > hp - 2; t += 1 / 30) step(1 / 30); expect(t).toBeGreaterThan(1.2); expect(t).toBeLessThan(9)
    go({ meat: 6, log: 2 }, { times: 2 }); g.spawn('spitter', s.x + 7.8, s.z, { alert: true }); sit(6); expect([g.crafts.on, $('#toast').textContent]).toEqual([false, 'Здесь пока опасно. Сначала отбейтесь'])
    // One who only walks is no danger at that distance.
    go({ meat: 6, log: 2 }, { times: 2 }); g.spawn('walker', s.x + 7.8, s.z, { alert: true }); sit(6); expect(g.crafts.on).toBe(true)
  })
  it('what he came on may stand where he has got off it: it is not before his eyes', () => {
    const wood = camp(1, 4711, 'glade'); s.built.push({ t: 'bike', x: 0, z: 0, rot: 0, store: Array(15).fill(null) }); s.cycle = { ...s.cycle, out: 'bike' }; s.zone = -1
    for (const [u, v, seen] of [[0, 1, false], [0.3, 1.5, false], [-0.5, 0.6, false], [-1.9, -2.4, true], [2.6, -3, true]] as const) {
      const o = go({ meat: 6, log: 2 }, { times: 2, wild: wood }), b = g.world.objects.find((q: any) => q.t === 'bike' && q.built), c = Math.cos(o.sits), n = Math.sin(o.sits), own = new Set<any>(); b.g.traverse((m: any) => m.isMesh && own.add(m.geometry)); expect(own.size).toBeGreaterThan(0)
      Object.assign(b, { x: o.x + u * c + v * n, z: o.z - u * n + v * c }); b.g.position.set(b.x, b.g.position.y, b.z); b.g.rotation.y = o.sits + Math.PI / 2
      sit(6); let there = false; now().scene.traverse((m: any) => { there ||= own.has(m.geometry) }); expect([u, v, there]).toEqual([u, v, seen]); now().drop()
    }
    s.built.pop(); s.cycle.out = ''; s.zone = -1; go({})
  })
  it('what flies over his head out there is gone when he gets up, and what he has earned is not', () => {
    go({ meat: 6, log: 2 }, { times: 2 }); document.querySelectorAll('#floats > *').forEach((e) => e.remove()); Object.assign(s, { food: 0, hp: 80 }); sit(6); play(60)
    const said = [...document.querySelectorAll('#floats > span')].map((e) => e.textContent); expect(s.hp).toBeLessThan(75); expect(said.filter((t) => t === '−2').length).toBeLessThan(2); expect(said).toContain('+' + labor.yieldOf(6, 1) + ' Жареное мясо')
    // The blow that has brought him to his feet he still reads.
    go({ meat: 6, log: 2 }, { times: 2 }); sit(6); play(3); g.hurtHero(8); const now2 = [...document.querySelectorAll('#floats > span')].map((e) => e.textContent); play(0.1, null); expect(g.crafts.on).toBe(false); expect([...document.querySelectorAll('#floats > span')].map((e) => e.textContent)).toContain(now2.at(-1))
  })
  it('a blow brings him to his feet in the same moment, hunger does not, and who dies there dies as anywhere', async () => {
    go({ meat: 6, log: 2 }, { times: 2 }); const had = has(); sit(6); play(3); g.hurtHero(8); play(0.05, null); expect([g.crafts.on, has(), document.querySelector('#hands')]).toEqual([false, had, null])
    // He is starving, and that is why he sits there.
    go({ meat: 6, log: 2 }, { times: 2 }); Object.assign(s, { food: 0, hp: 60 }); sit(6); play(60); expect([g.crafts.on, has('meat', 'roast')]).toEqual([false, [0, labor.yieldOf(6, 1)]]); expect(s.hp).toBeLessThan(58)
    go({ meat: 6, log: 2 }, { times: 2 }); Object.assign(s, { food: 0, hp: 1 }); s.risen = true; sit(6); play(9, good, () => !g.crafts.on)
    expect([g.crafts.on, g.panel.mode, $('#overlay').textContent!.includes('Домой'), document.querySelector('#hands'), document.body.classList.contains('handmade'), has('roast')]).toEqual([false, 'dialog', true, null, false, [0]])
    // And comes to at home, where he can go on.
    vi.mocked(Math.random).mockRestore(); [...document.querySelectorAll<HTMLButtonElement>('#overlay button')].find((b) => b.textContent === 'Домой')!.click(); for (let i = 0; i < 600 && (s.zone || g.paused); i++) await new Promise((r) => setTimeout(r, 10))
    expect([s.zone, g.paused, s.hp > 0]).toEqual([0, false, true])
  })
  it('what has no room lies beside him, and he is told', () => {
    go({ meat: 10, log: 4 }, { times: 2, slots: 0 }); sit(10); play(60)
    // The place of the meat and that of the wood are free: ten and one.
    const got = labor.yieldOf(10, 1), lie = g.world.objects.filter((o: any) => o.fell); expect([got, has('meat', 'roast'), lie.length]).toEqual([11, [0, got - lie.reduce((a: number, o: any) => a + o.loot[0].n, 0)], +(has('roast')[0] < got)])
    go({ meat: 10, log: 5 }, { times: 2, slots: 0 }); s.bag[1] = inv.make('log', 5); sit(10); play(60)
    const down = g.world.objects.filter((o: any) => o.fell).flatMap((o: any) => o.loot.map((v: any) => [v.k, v.n])); expect([has('meat', 'log', 'roast'), down, $('#toast').textContent]).toEqual([[0, 1, 10], [['roast', 1]], 'Рюкзак полон, остальное лежит рядом'])
    // It lies between him and the fire, and when he sits down once more it is not before his eyes.
    const own = new Set<any>(); g.world.objects.find((o: any) => o.fell).g.traverse((m: any) => m.isMesh && own.add(m.geometry)); expect(own.size).toBeGreaterThan(0); bag(s, { meat: 3, log: 1 }); sit(3); let there = false; now().scene.traverse((m: any) => { there ||= own.has(m.geometry) }); expect(there).toBe(false); now().drop()
    // Three of ten: the meat stays where it is, and there is no place for the roast.
    go({ meat: 10, log: 5 }, { times: 2, slots: 0 }); const had = has(); sit(3); expect([g.crafts.on, g.panel.mode, has(), $('#toast').textContent]).toEqual([false, 'fire', had, 'Ваш инвентарь полон'])
  })
  it('what his hands know is there at once, in his backpack, and the spit turns over that fire', () => {
    const o = go({ meat: 9, log: 3 }, { times: 2 }); s.count['clean:roast'] = table.CLEANS; sit(5)
    expect([g.crafts.on, g.panel.mode, has(), $('.hearth .won').textContent, [...document.querySelectorAll('.hearth .have .new')].map((e) => e.getAttribute('aria-label'))]).toEqual([false, 'fire', [4, 1, 5], 'Готово, 5: в рюкзаке', ['в рюкзаке: 5']])
    g.panel.close(true); step(1 / 30); expect([o.g.children.some((m: any) => m.visible && m.children?.some((v: any) => v.visible)), pit.blaze(s)]).toEqual([true, 1])
  })
  it('the log beside it is a seat: the hand means the one he looks at', () => {
    const o = go({ meat: 3, log: 1 }), logs = g.world.place.W.seats.filter((q: any) => q.kind === 'log' && far(q, o) < 2.4), q = logs[0]
    Object.assign(s, { x: q.x + Math.sin(q.dir) * 0.62, z: q.z + Math.cos(q.dir) * 0.62 }); g.face(q.dir + Math.PI); for (let i = 0; i < 8; i++) step(1 / 30); expect(g.nearest()).toMatchObject({ t: 'seat', kind: 'log' })
    g.use(); for (let i = 0; i < 90 && !g.sitting.sits; i++) step(1 / 30); expect([g.sitting.sits, g.nearest().up]).toEqual([true, true])
    g.use(); for (let i = 0; i < 60; i++) step(1 / 30); g.face(Math.atan2(o.x - s.x, o.z - s.z)); step(1 / 30); expect([g.sitting.on, g.nearest().t]).toEqual([false, 'fire'])
    // Out of the picture he comes as he went into it: on his feet, and nobody has moved him.
    const at = [s.x, s.z]; sit(3); play(60); expect([[s.x, s.z], g.sitting.on, has('roast')]).toEqual([at, false, [labor.yieldOf(3, 1)]])
  })
  it('he thinks of his meat as soon as he is near, once, and not while they are after him', () => {
    const say = vi.spyOn(g.bubble, 'say'), said = () => say.mock.calls.filter(([who]: any) => who === s).map(([, text]: any) => text), wait = (sec: number) => { for (let i = 0; i < sec * 10; i++) step(1 / 10) }
    for (const [things, line] of [[{}, 'Костёр ещё тёплый. Мяса бы сюда.'], [{ meat: 2 }, 'Костёр ещё тёплый. Найти бы бревно.'], [{ meat: 2, log: 1 }, 'Костёр ещё тёплый. Можно пожарить мясо.']] as const) {
      const o = go(things as any, { d: 9 }); for (const k of ['seen', 'warm']) delete s.wild[k]; g.happening.enter(); say.mockClear(); wait(2)
      // First he sees the tents, and from afar not more than that.
      expect(said()).toEqual([KINDS.camp.spy[s.wild.seed % 2]]); wait(4); say.mockClear(); Object.assign(s, { x: o.x + 2.4, z: o.z }); g.hurtHero(1); wait(3); expect(said()).toEqual([])
      wait(5); expect(said()).toEqual([line]); wait(9); expect(said()).toEqual([line])
      // Not once more when the page is loaded again, but on the next trip.
      g.happening.enter(); wait(3); expect(said()).toEqual([line])
    }
  })
  it('the wish of the story leads to it when he has on him what it takes, and counts there', () => {
    const o = go({ meat: 4, log: 2 }, { times: 2 }); s.step = g.STEPS.findIndex((v: any) => v.tasks.some((t: any) => t.key === 'roast')); s.base = {}; s.count.roast = 0; g.hud()
    expect([g.goal().at === o, g.goal().tip]).toEqual([true, 'Пожарьте мясо на костре'])
    sit(2); play(60); expect([s.count.roast, inv.progress(s, g.STEPS[s.step].tasks.find((t: any) => t.key === 'roast'))]).toEqual([2, 2])
    // With nothing to roast on him it leads to the deer, or home where the meat lies.
    go({}); s.count.roast = 0; expect(g.goal().at === fire()).toBe(false); s.step = 99
  })
  it('told to work by himself he leaves it alone', () => {
    go({ meat: 4, log: 2 }); const open = vi.spyOn(g.panel, 'open'); g.setAuto(true); for (let i = 0; i < 240; i++) step(1 / 30); g.setAuto(false)
    expect([open.mock.calls.filter(([k]: any) => k === 'fire').length, g.crafts.on, has('roast')]).toEqual([0, false, [0]])
  })
  it('whoever goes home with him waits beside him, and when that one is in danger he is up as well', () => {
    go({ meat: 6, log: 2 }, { times: 2 }); s.follow = { k: 'carpenter', hp: 100, left: 0, wave: 3 }; g.load(false); empty(); const o = fire(); Object.assign(s, { x: o.x + Math.sin(o.sits) * 1.5, z: o.z + Math.cos(o.sits) * 1.5 }); Object.assign(g.mate, { x: s.x + 1.2, z: s.z + 1.2 }); step(1 / 30)
    sit(6); play(60); expect([g.crafts.on, has(), g.mate?.k, s.follow.hp, far(g.mate, s) < 4]).toEqual([false, [0, 0, labor.yieldOf(6, 1)], 'carpenter', 100, true])
    bag(s, { meat: 6, log: 2 }); sit(6); play(2); expect(g.crafts.on).toBe(true); g.spawn('walker', g.mate.x + 2, g.mate.z + 1, { alert: true }); play(1, null, () => !g.crafts.on); expect([g.crafts.on, has()]).toEqual([false, [6, 2, 0]])
    // Or when he goes down somewhere else: nobody roasts his meat while that one calls for him. Whoever lies there already has waited so long.
    empty(); bag(s, { meat: 6, log: 2 }); sit(6); play(2); Object.assign(g.mate, { x: s.x + 9, z: s.z + 3 }); s.follow.hp = 0; play(0.2, null); expect([g.crafts.on, g.mate.down, has()]).toEqual([false, true, [6, 2, 0]])
    sit(6); play(1); expect(g.crafts.on).toBe(true); now().drop()
    s.follow = null; g.load(false); empty(); expect(g.mate).toBe(null)
  })
  it('leaves nothing behind: no drawing, no drop of rain, and what the wood has lent is whole', () => {
    for (const sky of ['storm', 'snow']) {
      go({ meat: 6, log: 2 }, { wild: camp(11, 4711 + 11, undefined, sky), times: 2 }); const lent = new Set<any>(); g.scene.traverse((m: any) => m.geometry && lent.add(m.geometry)); const lost = vi.fn(); lent.forEach((q: any) => q.addEventListener('dispose', lost)); const all = g.scene.children.length
      sit(6); const own = new Set<any>(), gone = new Set<any>(), look = () => now()?.scene.traverse((m: any) => { if (m.geometry && !lent.has(m.geometry) && !m.geometry.userData.shared && !own.has(m.geometry)) { own.add(m.geometry); m.geometry.addEventListener('dispose', () => gone.add(m.geometry)) } })
      look(); play(60, good, () => { look(); return false }); expect([g.crafts.on, document.querySelector('#hands'), g.scene.children.length]).toEqual([false, null, all]); expect(own.size).toBeGreaterThan(20); expect(own.size - gone.size).toBeLessThanOrEqual(2); expect(lost).not.toHaveBeenCalled()
    }
  })
  it('the help says where there is one', () => {
    go({}); g.panel.open('help'); const list = [...document.querySelectorAll('.help dt')], at = list.find((e) => e.textContent === 'Костёр')!; expect(at.nextElementSibling!.textContent).toMatch(/Костёр есть у дома и в каждом лагере выживших/); g.panel.close(true)
  })
})
