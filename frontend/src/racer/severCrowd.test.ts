// Everybody but the hero as real models: the dead of every kind and all who live. What they are put together from comes straight from the tools
// that draw them, so these tests know of a new piece as soon as it has been drawn. Without files the old figures have to stand there.
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import * as T from 'three'

vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })
// Before the modules of the game are read: they paint their materials on a canvas, and nobody loads a picture here.
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
})
// @ts-ignore: plain JS game module
import { HOLD } from '../../sever/gunmoves.js'
// @ts-ignore: plain JS game module
import { oneHanded } from '../../sever/strokes.js'
// @ts-ignore: plain JS game module
import { ARMS, bear } from '../../sever/arms.js'
// @ts-ignore: plain JS game module
import { sleeper } from '../../sever/bunk.js'
// @ts-ignore: plain JS game module
import * as crowd from '../../sever/crowd3d.js'
// @ts-ignore: plain JS game module
import { KINDS } from '../../sever/crowdkinds.js'
// @ts-ignore: plain JS game module
import { living, of, rest } from '../../sever/folk3d.js'
// @ts-ignore: plain JS game module
import { villager } from '../../sever/homes.js'
// @ts-ignore: plain JS game module
import { GUESTS } from '../../sever/knock.js'
// @ts-ignore: plain JS game module
import { gesture, toolOf } from '../../sever/life.js'
// @ts-ignore: plain JS game module
import { createViews } from '../../sever/manor.js'
// @ts-ignore: plain JS game module
import { FACES, dispose, human, infected, pose } from '../../sever/models.js'
// @ts-ignore: plain JS game module
import { JOINTS, MORE, fits } from '../../sever/people3d.js'
// @ts-ignore: plain JS game module: it makes the traders known
import '../../sever/stalls.js'
// @ts-ignore: plain JS tool
import { places, write } from '../../sever/tools/people/cage.js'

const GAME = resolve(process.cwd(), 'sever'), TOOLS = GAME + '/tools/people/', { max, min, abs } = Math
// The files the mill takes the crowd from, as many of them as there are.
const SET = readFileSync(TOOLS + 'low.js', 'utf8').match(/crowd: "([^"]+)"/)![1].split(',').filter((f) => existsSync(TOOLS + f))
let PIECES: any[] = [], list: any[] = [], scale = 1
const bring = () => { const { out, s } = places(PIECES), { bin, json } = write(PIECES, out); scale = s; list = json.pieces; crowd.take(json, bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length), {}) }

// Who there is. What sleeper() makes of the one in the bunker.
const HOME = ['gunsmith', 'carpenter', 'smelter', 'mechanic', 'farmer'], LAID = { who: 'sleeper', skin: 0x9a8f80, hairColor: 0x3a2c22, hair: 4, beard: 2, top: 0x5a5f58, pants: 0x3c3a38, boots: 0x2a2421 }
const LIVING: Record<string, any> = { ...FACES, ...Object.fromEntries(Object.entries(GUESTS).map(([k, v]: any) => [k, v.face])), sleeper: LAID }
const DEAD: [string, number][] = Object.keys(KINDS).flatMap((k) => [0, 1, 2, 3, 4].map((v): [string, number] => [k, v]))
// name, himself, and what was asked of crowd3d.js for him.
const all = () => [...Object.entries(LIVING).map(([k, o]) => ({ name: k, lives: true, r: living(o), who: of(o) })), ...DEAD.map(([k, v]) => ({ name: k + v, lives: false, r: infected(k, v), who: KINDS[k](v) }))]
// The words that are true of somebody, as in crowd3d.js, and the pieces he wears.
const words = (who: any) => { const w = new Set<string>([who.lady ? 'sex:lady' : 'sex:man', ...Object.entries(who.wear).flatMap(([slot, k]: any) => [k].flat().map((v: string) => slot + ':' + v))]); for (const slot of ['body', 'legs', 'feet', 'head', 'hair', 'hands']) if (!who.wear[slot]) w.add(slot + ':none'); return w }
const worn = (who: any) => { const w = words(who); return list.filter((p) => fits(p.for.map((v: string) => v.split(/[&+]/)), w)) }
const spot = (o: any) => new T.Vector3().setFromMatrixPosition(o.matrixWorld)
const joints = (r: any) => [r.hips, r.torso, r.head, r.hold, ...r.arms.flatMap((a: any) => [a.up, a.low, a.hand]), ...r.legs.flatMap((l: any) => [l.up, l.low])]
// Every corner of him where his bones have taken it.
const cast = (r: any) => {
  const m = r.crowd, p = m.geometry.attributes.position, v = new T.Vector3()
  r.g.updateMatrixWorld(true); m.skeleton.update()
  return Array.from({ length: p.count }, (_, i) => { v.fromBufferAttribute(p, i); m.applyBoneTransform(i, v); return m.localToWorld(v).toArray() as number[] })
}
// The middle of a fist.
const fist = (r: any, i: number) => new T.Vector3(0, -0.045, 0.026).applyMatrix4(r.arms[i].hand.matrixWorld)
const near = (p: any, a: any, b: any) => { const e = b.clone().sub(a), t = max(0, min(1, p.clone().sub(a).dot(e) / (e.lengthSq() || 1))); return p.distanceTo(a.clone().addScaledVector(e, t)) }

beforeAll(async () => { PIECES = (await Promise.all(SET.map((f) => import(/* @vite-ignore */ TOOLS + f)))).flatMap((m: any) => m.PIECES) })
afterAll(() => crowd.drop())

describe('Sever crowd without its files', () => {
  it('is the old one of balls and tubes, wherever somebody stands', () => {
    crowd.drop()
    expect(crowd.there()).toBe(false)
    for (const [k, o] of Object.entries(LIVING)) expect(living(o), k).toBeNull()
    for (const [k] of DEAD) expect(infected(k, 1).crowd, k).toBeUndefined()
    for (const k of HOME) { const r = villager(k); expect([r.crowd, r.arms.length, r.legs.length, !!r.hold], k).toEqual([undefined, 2, 2, true]) }
    let real = 0
    sleeper([0, 0, 0], 0, 1).traverse((m: any) => { if (m.isSkinnedMesh) real++ })
    expect(real).toBe(0)
    // Nobody stands at ease who has never learned it: the old ones are left as they are.
    const old = human(FACES.gunsmith), was = (pose(old, { idle: 1 }), old.legs.map((l: any) => l.up.rotation.toArray()))
    rest(old, 3, 1, { taken: true })
    expect(old.legs.map((l: any) => l.up.rotation.toArray())).toEqual(was)
  })
  it('the game loads nothing of the tools, and the build can read the names of both files', () => {
    const seen = new Set<string>(), walk = (file: string) => {
      if (seen.has(file) || !/\.m?js$/.test(file)) return
      seen.add(file)
      for (const m of readFileSync(file, 'utf8').matchAll(/(?:from|import)\s*\(?\s*["'](\.{1,2}\/[^"']+)["']/g)) { const at = resolve(dirname(file), m[1]); if (existsSync(at)) walk(at) }
    }
    walk(GAME + '/start.js'); walk(GAME + '/game.js')
    for (const f of ['folk3d.js', 'crowd3d.js', 'crowdkinds.js']) expect(seen.has(GAME + '/' + f), f).toBe(true)
    expect([...seen].filter((f) => f.includes('/tools/'))).toEqual([])
    const text = readFileSync(GAME + '/crowd3d.js', 'utf8')
    for (const f of ['crowd.bin', 'crowd.webp']) expect(text).toContain('new URL("./' + f + '", import.meta.url)')
  })
})

// The way its two files take into the game, with loaders of the test: each of them comes when the test says so, or not at all. The hero's are not there.
describe('Sever crowd on its way into the game', () => {
  const file = (f: string) => { const b = readFileSync(GAME + '/' + f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer }
  async function start() {
    vi.resetModules()
    // @ts-ignore: three comes without types
    const three: any = await import('three'), open: Record<string, { come: (v?: any) => void; lost: () => void }> = {}, name = (url: string) => url.replace(/[?#].*$/, '').split('/').pop()!
    const way = (m: any, url: string, come: (v: any) => void, off: any) => ({ come: (v?: any) => { come(v); m.itemEnd(url) }, lost: () => { off?.(new Error('lost')); m.itemError(url); m.itemEnd(url) } })
    vi.spyOn(three.FileLoader.prototype, 'load').mockImplementation(function (this: any, url: any, on: any, _: any, off: any) { this.manager.itemStart(url); const w = way(this.manager, url, on, off); if (name(url).startsWith('crowd')) open[name(url)] = w; else queueMicrotask(w.lost) } as any)
    vi.spyOn(three.TextureLoader.prototype, 'load').mockImplementation(function (this: any, url: any, on: any, _: any, off: any) {
      const t = new three.Texture()
      this.manager.itemStart(url)
      const w = way(this.manager, url, () => { t.image = { width: 8, height: 8 }; on?.(t) }, off)
      if (name(url).startsWith('crowd')) open[name(url)] = w; else queueMicrotask(() => w.come())
      return t
    } as any)
    // @ts-ignore: plain JS game module
    const models: any = await import('../../sever/models.js')
    let ready = false
    models.textures.then(() => (ready = true))
    const wait = async () => { for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 0)) }
    await wait()
    return { open, wait, get ready() { return ready }, real: () => !!models.infected(Object.keys(KINDS)[0], 0).crowd }
  }
  it('the game does not begin before both of them have arrived, and then the new ones stand there', async () => {
    const g = await start()
    expect(Object.keys(g.open).sort()).toEqual(['crowd.bin', 'crowd.webp'])
    expect([g.ready, g.real()]).toEqual([false, false])
    g.open['crowd.webp'].come(); await g.wait()
    expect([g.ready, g.real()]).toEqual([false, false])
    g.open['crowd.bin'].come(file('crowd.bin')); await g.wait()
    expect([g.ready, g.real()]).toEqual([true, true])
  })
  it.each([['the bones', 'crowd.bin', 'crowd.webp'], ['the colours', 'crowd.webp', 'crowd.bin']])('when %s are lost on the way the game begins all the same, with the old ones', async (_, lost, other) => {
    const g = await start()
    g.open[lost].lost(); g.open[other].come(other === 'crowd.bin' ? file(other) : undefined); await g.wait()
    expect([g.ready, g.real()]).toEqual([true, false])
  })
  it('a broken file is no reason to stand still either', async () => {
    const g = await start(), told = vi.spyOn(console, 'error').mockImplementation(() => {})
    g.open['crowd.webp'].come(); g.open['crowd.bin'].come(new ArrayBuffer(64)); await g.wait()
    expect([g.ready, g.real()]).toEqual([true, false])
    expect(told).toHaveBeenCalled()
  })
})

describe('Sever crowd', () => {
  beforeAll(bring)

  it('everybody is one mesh with all its joints, and not too heavy', () => {
    for (const { name, lives, r } of all()) {
      const meshes: any[] = [], names: string[] = []
      r.g.traverse((m: any) => { if (m.isMesh) meshes.push(m); if (m.isBone) names.push(m.name) })
      expect([meshes.length, meshes[0] === r.crowd, r.crowd.isSkinnedMesh, r.crowd.userData.shared], name).toEqual([1, true, true, true])
      expect(JOINTS.every(([n]: [string]) => names.filter((v) => v === n).length === 1), name).toBe(true)
      expect(joints(r).every((o) => o?.isObject3D && !!o.parent), name).toBe(true)
      expect(r.crowd.skeleton.bones.length, name).toBe(MORE + Object.keys(r.more).length)
      const n = r.crowd.geometry.index.count / 3
      expect([n > 700, n < (lives ? 3000 : 4600)], name + ' ' + n).toEqual([true, true])
      dispose(r.g)
    }
  })
  it('the joints of the living are where those of the old ones have been, so every movement and every tool fits', () => {
    for (const [k, o] of Object.entries(LIVING)) {
      const r = living(o), old = human(o), tall = r.g.scale.y, at = (q: any) => { q.g.updateMatrixWorld(true); return joints(q).map((j) => spot(j).divideScalar(q === r ? tall : 1)) }, a = at(r), b = at(old)
      expect(abs(tall - 1), k).toBeLessThan(0.06)
      a.forEach((p, i) => { expect(abs(p.y - b[i].y), k + i).toBeLessThan(0.002); expect(abs(p.z - b[i].z), k + i).toBeLessThan(0.01); expect(abs(p.x - b[i].x), k + i).toBeLessThan(0.045) })
      // Both sides of him are alike.
      for (const i of [0, 1, 2]) expect(a[4 + i].x, k).toBeCloseTo(-a[7 + i].x, 5)
      dispose(r.g)
    }
  })
  it('every corner follows joints that are there with all of its weight, none is far away from them, and everybody stands on the ground', () => {
    for (const { name, lives, r } of all()) {
      const g = r.crowd.geometry, { position, normal, skinIndex: b, skinWeight: w, dye } = g.attributes, bones = r.crowd.skeleton.bones, n = JOINTS.length, out = cast(r), at = bones.map((_: any, i: number) => (i < n || i >= MORE ? spot(bones[i]) : null))
      // From every joint to the next one, or as far as his body goes there.
      const s = r.g.scale.y, END: Record<string, number[]> = { head: [0, 0.3, 0], hand0: [0, -0.16, 0.03], hand1: [0, -0.16, 0.03], shin0: [0, -0.46, 0.08], shin1: [0, -0.46, 0.08], hips: [0, -0.12, 0], load: [0, 0, 0] }
      const end = JOINTS.map(([k]: any, i: number) => { const next = k === 'torso' ? 2 : JOINTS.findIndex((j: any) => j[1] === i); return END[k] ? at[i].clone().add(new T.Vector3(...END[k]).multiplyScalar(s)) : at[next] })
      let far = 0, low = 9
      expect([...position.array, ...normal.array, ...dye.array].every(Number.isFinite), name).toBe(true)
      out.forEach((p, i) => {
        low = min(low, p[1])
        let sum = 0
        for (let j = 0; j < 4; j++) {
          const share = w.array[i * 4 + j], q = b.array[i * 4 + j]
          sum += share
          if (!share) continue
          expect(q < n * 2 - 1 || (q >= MORE && q < bones.length), name + ' bone ' + q).toBe(true)
          // What hangs on a joint of his own, a sack or a shield, may be as large as it wants.
          if (share > 90 && q < n * 2 - 1) { const k = q < n ? q : q - n + 1; far = max(far, near(new T.Vector3(...p), at[k], end[k])) }
        }
        expect(sum, name).toBe(255)
      })
      // The longest way: from a shoulder to the hem of a cape.
      expect(far, name + ' far').toBeLessThan(lives ? 0.42 : 0.85)
      expect([low > -0.03, low < 0.03], name + ' on the ground ' + low).toEqual([true, true])
      dispose(r.g)
    }
  })
  it('there is a piece for everything they wear and a colour for every piece, and nobody puts on what belongs to the others', () => {
    for (const { name, lives, who } of all()) {
      const l = worn(who), has = new Set(l.flatMap((p) => p.for.flatMap((v: string) => v.split(/[&+]/))))
      expect(l.length, name).toBeGreaterThan(8)
      if (lives) {
        // Without a colour it would come out white, as the bandages of some of the dead do.
        expect(l.filter((p) => p.tint && who.dye[p.tint] === undefined).map((p) => p.id + ' ' + p.tint), name + ' has no colour for').toEqual([])
        expect(l.filter((p) => !p.for.some((v: string) => v.includes('skin:living'))).map((p) => p.id), name + ' wears what the dead wear').toEqual([])
        for (const [slot, k] of Object.entries(who.wear).flatMap(([slot, v]: any) => [v].flat().map((q: string) => [slot, q]))) if (!['none', 'no', 'living'].includes(k)) expect(has.has(slot + ':' + k), name + ': nothing is drawn for ' + slot + ':' + k).toBe(true)
      } else expect(l.filter((p) => p.for.every((v: string) => v.includes('skin:living'))).map((p) => p.id), name + ' wears what the living wear').toEqual([])
    }
    // One sheet is enough for all of them: smaller than this the faces would become spots.
    expect(scale).toBeGreaterThan(0.6)
  })
  it('each of the living is known by what he has on his head and by two colours', () => {
    const looks = Object.entries(LIVING).filter(([k]) => k !== 'sleeper').map(([, o]) => { const { wear, dye } = of(o); return [wear.head === 'none' ? wear.hair + dye.hair : wear.head + dye.head, dye.body].join() })
    expect(new Set(looks).size).toBe(looks.length)
    const five = HOME.map((k) => of(FACES[k]))
    expect(new Set(five.map((v) => v.wear.head + (v.wear.head === 'none' ? v.wear.hair : ''))).size).toBe(5)
    expect(new Set(five.map((v) => [v.wear.over].flat()[0])).size).toBe(5)
    // The colours each of them has always had.
    for (const k of ['gunsmith', 'carpenter']) expect(of(FACES[k]).dye.body).toBe(FACES[k].top)
    expect([of(FACES.mechanic).dye.head, of(FACES.mechanic).dye.bib]).toEqual([FACES.mechanic.cap, FACES.mechanic.pants])
  })

  it('with other measures the joints move along, the limbs keep together and he still stands on the ground', () => {
    const look = of(FACES.gunsmith), make = (k: string, size?: any) => crowd.figure('test ' + k, () => ({ ...look, size })), a = make('plain'), b = make('long', { up: [1, 1.3, 1], low: [1, 1.2, 1], shin: [1, 1.25, 1], torso: [1.2, 1.1, 1.1] }), high = (r: any, f: (r: any) => any) => { r.g.updateMatrixWorld(true); return spot(f(r)) }
    const lift = 0.46 * 0.25
    expect(high(b, (r) => r.hips).y - high(a, (r) => r.hips).y).toBeCloseTo(lift, 3)
    expect(high(b, (r) => r.arms[1].up).x).toBeCloseTo(high(a, (r) => r.arms[1].up).x * 1.2, 3)
    expect(high(b, (r) => r.head).y - high(a, (r) => r.head).y).toBeCloseTo(lift + 0.06, 3)
    const arm = (r: any) => high(r, (q) => q.arms[0].up).distanceTo(high(r, (q) => q.arms[0].hand))
    expect(arm(b) - arm(a)).toBeCloseTo(0.27 * 0.3 + 0.27 * 0.2, 2)
    for (const r of [a, b]) expect(abs(min(...cast(r).map((p) => p[1])))).toBeLessThan(0.02)
    // The ends of his fingers went down with his hand, and his cuffs with his wrist.
    const low = (r: any) => { const m = r.crowd.geometry.attributes, p = cast(r), hand = JOINTS.findIndex((j: any) => j[0] === 'hand1'); return min(...p.filter((_, i) => m.skinIndex.array[i * 4] === hand).map((v) => v[1])) }
    expect(high(b, (r) => r.arms[1].hand).y - low(b)).toBeCloseTo(high(a, (r) => r.arms[1].hand).y - low(a), 2)
  })
  it('who looks alike shares one body, and when one of them goes the others keep it', () => {
    const [kind] = DEAD[0], pairs = [[infected(kind, 2), infected(kind, 2)], [living(FACES.carpenter), living(FACES.carpenter)], [villager('farmer'), living(FACES.farmer)]], gone: any[] = []
    const many = crowd.count()
    for (const [a, b] of pairs) {
      expect(a.crowd.geometry).toBe(b.crowd.geometry)
      expect(a.crowd.material).toBe(pairs[0][0].crowd.material)
      expect(a.crowd.skeleton).not.toBe(b.crowd.skeleton)
      a.crowd.geometry.addEventListener('dispose', () => gone.push(a))
      dispose(a.g)
    }
    for (let i = 0; i < 20; i++) dispose(infected(kind, 2).g)
    expect([gone.length, crowd.count()]).toEqual([0, many])
  })

  it('their hands close around what they hold and open again, on the same bones', () => {
    const r = living(FACES.smelter), open = r.crowd.geometry, other = living(FACES.smelter)
    r.fists(true, false)
    const one = r.crowd.geometry
    r.fists(true, true)
    expect(new Set([open, one, r.crowd.geometry]).size).toBe(3)
    expect(other.crowd.geometry).toBe(open)
    other.fists(true, false)
    expect(other.crowd.geometry).toBe(one)
    for (const g of [open, one]) expect(max(...g.attributes.skinIndex.array)).toBeLessThan(r.crowd.skeleton.bones.length)
    r.fists(false, false)
    expect(r.crowd.geometry).toBe(open)
  })
  it('at ease and at work they stand on their feet, whatever their hands do', () => {
    const HANDS = ['nail', 'saw', 'file', 'poke', 'warm', 'drink', 'tell', 'stone', 'log', 'stir', 'turn', 'hoe', 'water', ...HOME]
    for (const k of HOME) {
      const r = villager(k)
      for (let i = 0; i < 24; i++) {
        const t = i * 1.37, name = HANDS[i % HANDS.length]
        pose(r, { idle: t }); rest(r, t, 1, { taken: true }); gesture(r, name, t, 1)
        const out = cast(r), low = min(...out.map((p) => p[1]))
        expect(out.every((p) => p.every(Number.isFinite)), k + name).toBe(true)
        expect([low > -0.045, low < 0.03], k + ' ' + name + ' ' + low).toEqual([true, true])
        // Both feet, not only one of them.
        for (const s of [-1, 1]) expect(min(...out.filter((p) => p[1] < 0.5 && p[0] * s > 0.02).map((p) => p[1])), k + name + s).toBeLessThan(0.09)
      }
      // As soon as he walks nothing is left of it.
      pose(r, { phase: 1, move: 1 }); rest(r, 3, 0, { taken: true })
      const free = human(FACES[k]); pose(free, { phase: 1, move: 1 })
      r.legs.forEach((l: any, i: number) => { expect(l.up.rotation.x).toBeCloseTo(free.legs[i].up.rotation.x, 6); expect([l.up.rotation.y, r.hips.rotation.z, r.hips.position.x].map(abs)).toEqual([0, 0, 0]) })
      expect(toolOf('nail').make(r.hold).parent).toBe(r.hold)
    }
  })
  it('from walking to standing both legs take the shortest way', () => {
    const r = villager('gunsmith')
    for (let t = 0; t < 40; t += 1.7) {
      let was = null as any
      for (let k = 0; k <= 1.001; k += 0.05) {
        pose(r, { idle: t }); rest(r, t, k, { taken: true })
        const now = r.legs.flatMap((l: any) => [l.up.rotation.x, l.low.rotation.x])
        for (const v of now) expect(abs(v), 't ' + t + ' k ' + k).toBeLessThan(1)
        if (was) now.forEach((v: number, i: number) => expect(abs(v - was[i])).toBeLessThan(0.12))
        was = now
      }
    }
  })
  it('companions have both hands on their weapon while somebody is near if it asks for two, and one of them when it is quiet', () => {
    for (const k of HOME) {
      const r = living(FACES[k]), m: any = { ...r, rig: r, k, phase: 0.4, move: 0, idle: 2 }, w = ARMS[k], held = (ready: boolean, act = 0) => {
        for (let i = 0; i < 60; i++) bear(m, 1 / 30, { ready, act })
        r.g.updateMatrixWorld(true)
        // How far each fist is from the line through what he holds. A gun he has by its grip and under its barrel, see gunmoves.js.
        const a = spot(m.tool.mesh), b = new T.Vector3(0, 1, 0).applyMatrix4(m.tool.mesh.matrixWorld), from = a.clone().addScaledVector(b.clone().sub(a), -0.3), on = ([y, z]: number[]) => new T.Vector3(0, y, z).applyMatrix4(m.tool.mesh.matrixWorld)
        if (w.way === 'gun') return [fist(r, 0).distanceTo(on(HOLD[w.k].fore)), fist(r, 1).distanceTo(on(HOLD[w.k].grip))].map((d) => d / r.g.scale.y)
        return [0, 1].map((i) => near(fist(r, i), from, b) / r.g.scale.y)
      }
      // The saw is held by a hoop of its own, see severSaw.test.ts.
      if (w.way === 'saw') { held(true); continue }
      // What is swung with one hand leaves the other one free: then it is up before him, as a guard. Which weapon that is says strokes.js, for him as for the hero.
      const one = w.way === 'cleave' && oneHanded(w.k, ''), guard = () => fist(r, 0).y / r.g.scale.y > 0.95
      for (const [ready, act] of [[true, 0], [true, 0.5]] as [boolean, number][]) { const [other, own] = held(ready, act); expect([own < 0.05, one ? guard() : other < 0.075], k + ' ' + act + ': ' + other + ' ' + own).toEqual([true, true]) }
      const [other, own] = held(false)
      expect(own, k).toBeLessThan(0.05)
      if (w.way !== 'gun') expect(other, k).toBeGreaterThan(0.15)
    }
  })

  it('whoever has a lamp beside him shines a little, and the one in the bunker has his eyes closed', () => {
    const a = villager('gunsmith'), b = villager('gunsmith', 0.14), glow = (r: any) => { const d = r.crowd.geometry.attributes.dye.array; return max(...Array.from({ length: d.length / 4 }, (_, i) => d[i * 4 + 3])) }
    expect([glow(a), glow(b) > 20, a.crowd.geometry === b.crowd.geometry]).toEqual([0, true, false])
    const lids = (o: any) => worn(of(o)).filter((p) => p.id.endsWith('lid')).length
    expect([lids(LAID), lids(FACES.gunsmith)]).toEqual([1, 0])
    const bed = sleeper([1, 2, 0.5], 0.1, 4), found: any[] = []
    bed.traverse((m: any) => { if (m.isSkinnedMesh) found.push(m) })
    expect(found.length).toBe(1)
  })
  it('the windows show the faces of the real ones, each of them drawn once', () => {
    const seen: any[] = [], views = createViews((g: any) => seen.push(g), new T.PerspectiveCamera(24, 1, 0.1, 30))
    HTMLCanvasElement.prototype.toDataURL = () => 'data:,'
    for (const k of [...HOME, 'food8', 'maps8', ...HOME]) views.face(k)
    expect(seen.length).toBe(7)
    for (const g of seen) { let n = 0; g.traverse((m: any) => { if (m.isSkinnedMesh) n++ }); expect(n).toBe(1) }
  })
  // As soon as the parts have been joined and the files built once more.
  const now = JSON.parse(readFileSync(GAME + '/crowd.json', 'utf8')).pieces
  it.runIf(now.some((p: any) => p.id.startsWith('l-')))('the files of the game are what the tools make of these pieces', () => {
    expect(now.map((p: any) => p.id)).toEqual(list.map((p) => p.id))
    expect(now).toEqual(JSON.parse(JSON.stringify(list)))
  })
})
