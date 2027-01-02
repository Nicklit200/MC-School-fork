// The hero as a real model: what is read from the file, what he wears, how he bends, stands and takes hold of things, and that nothing is
// left behind when he changes his clothes. Without his pictures the old one of balls and tubes has to stand there.
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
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
import { ITEMS, LOOKS, RAGS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { dispose, item, pose, sidle, survivor } from '../../sever/models.js'
// @ts-ignore: plain JS game module
import { mount, moves, sit } from '../../sever/mounts.js'
// @ts-ignore: plain JS game module
import * as people from '../../sever/people3d.js'
// @ts-ignore: plain JS game module
import { HOLD } from '../../sever/gunmoves.js'
// @ts-ignore: plain JS game module
import { sizeOf } from '../../sever/inhand.js'
// @ts-ignore: plain JS game module
import { somersault } from '../../sever/roll.js'
// @ts-ignore: plain JS game module
import { brace } from '../../sever/saw.js'
// @ts-ignore: plain JS tool
import { BONES as NAMES, SHEET, UNIT, facets, write } from '../../sever/tools/people/cage.js'
// @ts-ignore: plain JS tool
import { PIECES } from '../../sever/tools/people/man.js'

const GAME = resolve(process.cwd(), 'sever'), SLOTS = ['body', 'legs', 'feet', 'head', 'back'], WEAR: Record<string, string[]> = Object.fromEntries(SLOTS.map((slot) => [slot, Object.keys(ITEMS).filter((k) => ITEMS[k].slot === slot)]))
// Fourteen joints and one between every two of them. The place after them is for his colours.
const BONES = 27

// A sheet of the test: written by the tool itself, see write() in cage.js, only that every piece is a plain tube.
// [id, for, both sides?, tint, x, z, half wide, from y, to y, who moves it].
type Tube = [string, string[], number, string, number, number, number, number, number, (y: number) => [string, number][]]
const mixed = (a: string, b: string, y: number, at: number, far: number): [string, number][] => { const u = Math.max(0, Math.min(1, (at + far - y) / far / 2)); return [[a, 1 - u], [b, u]] }
const arm = (y: number) => (y > 0.95 ? mixed('up', 'low', y, 1.085, 0.05) : mixed('low', 'hand', y, 0.815, 0.02)), leg = (y: number) => mixed('thigh', 'shin', y, 0.46, 0.06)
const head = (): [string, number][] => [['head', 1]], hand = (): [string, number][] => [['hand', 1]], shin = (): [string, number][] => [['shin', 1]], torso = (): [string, number][] => [['torso', 1]]
const TUBES: Tube[] = [
  ['trunk', ['body:none'], 0, 'skin', 0, 0, 0.16, 0.86, 1.46, torso], ['bare-arm', ['body:none'], 1, 'skin', 0.212, 0, 0.045, 0.83, 1.42, arm], ['neck', WEAR.body.map((k) => 'body:' + k), 0, 'skin', 0, 0, 0.05, 1.46, 1.56, torso],
  ...WEAR.body.flatMap((k): Tube[] => [[k, ['body:' + k], 0, '', 0, 0, 0.18, 0.84, 1.48, torso], [k + '-sleeve', ['body:' + k], 1, '', 0.212, 0, 0.055, 0.83, 1.42, arm]]),
  ['bare-leg', ['legs:none'], 1, 'skin', 0.095, 0, 0.06, 0.05, 0.9, leg], ...WEAR.legs.map((k): Tube => [k, ['legs:' + k], 1, '', 0.095, 0, 0.07, 0.05, 0.9, leg]),
  ['bare-foot', ['feet:none'], 1, 'skin', 0.095, 0.05, 0.05, 0, 0.08, shin], ...WEAR.feet.map((k): Tube => [k, ['feet:' + k], 1, '', 0.095, 0.05, 0.06, 0, 0.14, shin]),
  ['face-man', ['sex:man'], 0, 'skin', 0, 0.01, 0.08, 1.53, 1.78, head], ['face-lady', ['sex:lady'], 0, 'skin', 0, 0.01, 0.075, 1.53, 1.77, head],
  ...[0, 1, 2, 3, 4].map((i): Tube => ['hair-' + i, ['hair:' + i + '&head:none'], 0, i === 1 ? 'stubble' : 'hair', 0, 0, 0.09, 1.7, 1.8, head]), ...[1, 2, 3].map((i): Tube => ['beard-' + i, ['beard:' + i], 0, i === 1 ? 'stubble' : 'hair', 0, 0.02, 0.07, 1.53, 1.58, head]),
  ...WEAR.head.map((k): Tube => [k, ['head:' + k], 0, '', 0, 0, 0.1, 1.68, 1.82, head]), ...WEAR.back.map((k): Tube => [k, ['back:' + k], 0, '', 0, -0.22, 0.12, 1, 1.4, torso]),
  ['hand-open', ['hands:bare&hold:no'], 0, 'skin', 0.212, 0.01, 0.03, 0.72, 0.84, hand], ['hand-fist', ['hands:bare&hold:yes'], 0, 'skin', 0.212, 0.036, 0.04, 0.73, 0.83, hand],
  ['hand-right', ['hands:bare&grip:no'], 0, 'skin', -0.212, 0.01, 0.03, 0.72, 0.84, hand], ['hand-right-fist', ['hands:bare&grip:yes'], 0, 'skin', -0.212, 0.036, 0.04, 0.73, 0.83, hand],
  ['glove', ['body:suit&hands:gloves'], 1, '', 0.212, 0.01, 0.035, 0.72, 0.84, hand],
]
function sheet(): [any, ArrayBuffer, any] {
  const list = TUBES.map(([id, on, sides, tint, x, z, r, low, high, who]) => ({
    id, for: on, sides: !!sides, tint, size: [8, 8], soft: 0.3, bones: ([, y]: number[]) => who(y),
    rows: (lady: number) => Array.from({ length: 25 }, (_, j) => Array.from({ length: 8 }, (_, i) => { const a = -Math.PI + (i / 8) * 2 * Math.PI, k = lady ? 0.94 : 1; return [(x + Math.sin(a) * r) * k, low + ((high - low) * j) / 24, (z + Math.cos(a) * r) * k] })),
  })), { bin, json } = write(list, list.map((_, i) => ({ x: (i % 40) * 16, y: Math.floor(i / 40) * 16, w: 8, h: 8 })))
  return [json, bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length), {}]
}
const real = (): [any, ArrayBuffer, any] => { const b = readFileSync(GAME + '/people.bin'); return [JSON.parse(readFileSync(GAME + '/people.json', 'utf8')), b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer, {}] }
const wearing = (v: Record<string, string | null> = {}, w?: number) => ({ weapon: null, ...Object.fromEntries(SLOTS.map((k) => [k, v[k] ? { k: v[k], w: w ?? ITEMS[v[k]!].wear } : null])) }) as any
const LOOK = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 1 }, FULL = { body: 'jacket', legs: 'jeans', feet: 'boots', head: 'cap', back: 'pack' }
// Every corner of him as he stands there, moved by his bones.
const cast = (r: any) => {
  const m = r.fine, p = m.geometry.attributes.position, v = new T.Vector3(), out: number[][] = [], used = [...new Set<number>(m.geometry.index.array)]
  r.g.updateMatrixWorld(true)
  m.skeleton.update()
  for (const i of used) { v.fromBufferAttribute(p, i); m.applyBoneTransform(i, v); out[i] = v.toArray() }
  return { out, used }
}
// Where the middle of a fist is, and which way what it holds goes through it.
const fist = (r: any, i: number) => { r.g.updateMatrixWorld(true); const h = r.arms[i].hand; return new T.Vector3(0, -0.045, 0.026).applyMatrix4(h.matrixWorld) as any }

describe('Sever hero without his pictures', () => {
  afterEach(() => people.drop())
  it('is the old one, with the same joints at the same places as the new one', () => {
    expect(people.there()).toBe(false)
    const s = { look: LOOK, gear: wearing(FULL) }, old = survivor(s)
    expect(old.fine).toBeUndefined()
    people.take(...sheet())
    const real = survivor(s)
    expect(real.fine.isSkinnedMesh).toBe(true)
    const places = (r: any) => { r.g.updateMatrixWorld(true); return [r.hips, r.torso, r.head, ...r.arms.flatMap((a: any) => [a.up, a.low, a.hand]), ...r.legs.flatMap((l: any) => [l.up, l.low]), r.hold].map((o) => new T.Vector3().setFromMatrixPosition(o.matrixWorld).toArray().map((v: number) => +v.toFixed(3) + 0)) }
    expect(places(real)).toEqual(places(old))
    // And they go on doing so whatever he does.
    for (const what of [{ phase: 1.2, move: 1 }, { crouch: 1 }, { act: 0.5, chop: true }, { aim: 1 }]) { for (const r of [old, real]) pose(r, { idle: 1, ...what }); expect(places(real)).toEqual(places(old)) }
    for (const r of [old, real]) { r.g.position.set(0, 0, 0); somersault(r, 0.2, 0.7) }
    expect(places(real)).toEqual(places(old))
  })
  it('is the old one as well when one of his things has not been made yet, though his neck and his hair know its name', () => {
    const [list, bin] = sheet()
    people.take({ ...list, pieces: list.pieces.filter((p: any) => !p.id.startsWith('jacket')) }, bin, {})
    expect([survivor({ look: LOOK, gear: wearing({ ...FULL, body: 'vest' }) }), survivor({ look: LOOK, gear: wearing(FULL) })].map((r) => !!r.fine)).toEqual([true, false])
    people.take({ ...list, pieces: list.pieces.filter((p: any) => p.id !== 'visor') }, bin, {})
    expect([survivor({ look: LOOK, gear: wearing(FULL) }), survivor({ look: LOOK, gear: wearing({ ...FULL, head: 'visor' }) })].map((r) => !!r.fine)).toEqual([true, false])
  })
})

// The way his files take into the game, with loaders of the test: each of them comes when the test says so, or not at all.
describe('Sever hero on his way into the game', () => {
  async function start() {
    vi.resetModules()
    // @ts-ignore: three comes without types
    const three: any = await import('three'), open: Record<string, { come: (v?: any) => void; lost: () => void }> = {}, name = (url: string) => url.replace(/[?#].*$/, '').split('/').pop()!
    vi.spyOn(three.FileLoader.prototype, 'load').mockImplementation(function (this: any, url: any, on: any, _: any, off: any) {
      this.manager.itemStart(url)
      // The file of everybody else is no matter of this test, see severCrowd.test.ts: it is lost at once.
      if (!name(url).startsWith('people')) { queueMicrotask(() => { off?.(new Error('not here')); this.manager.itemEnd(url) }); return }
      open[name(url)] = { come: (v) => { on(v); this.manager.itemEnd(url) }, lost: () => { off?.(new Error('lost')); this.manager.itemError(url); this.manager.itemEnd(url) } }
    } as any)
    vi.spyOn(three.TextureLoader.prototype, 'load').mockImplementation(function (this: any, url: any, on: any, _: any, off: any) {
      const t = new three.Texture(), came = () => { t.image = { width: 8, height: 8 }; on?.(t); this.manager.itemEnd(url) }
      this.manager.itemStart(url)
      if (name(url).startsWith('people')) open[name(url)] = { come: came, lost: () => { off?.(new Error('lost')); this.manager.itemError(url); this.manager.itemEnd(url) } }
      else queueMicrotask(came)
      return t
    } as any)
    // @ts-ignore: plain JS game module
    const models: any = await import('../../sever/models.js')
    let ready = false
    models.textures.then(() => (ready = true))
    const wait = async () => { for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 0)) }
    await wait()
    return { open, models, wait, get ready() { return ready }, him: () => models.survivor({ look: LOOK, gear: wearing() }) }
  }
  it('the game does not begin before all of him has arrived, and then he stands there', async () => {
    const g = await start()
    expect(Object.keys(g.open).sort()).toEqual(['people.bin', 'people.webp'])
    expect([g.ready, !!g.him().fine]).toEqual([false, false])
    g.open['people.webp'].come(); await g.wait()
    expect([g.ready, !!g.him().fine]).toEqual([false, false])
    g.open['people.bin'].come(real()[1]); await g.wait()
    expect([g.ready, !!g.him().fine]).toEqual([true, true])
  })
  it.each([['the bones', 'people.bin', 'people.webp'], ['the colours', 'people.webp', 'people.bin']])('when %s are lost on the way the game begins all the same, with the old one', async (_, lost, other) => {
    const g = await start()
    g.open[lost].lost(); await g.wait()
    expect(g.ready).toBe(false)
    g.open[other].come(real()[1]); await g.wait()
    expect(g.ready).toBe(true)
    const r = g.him()
    expect([r.fine, r.arms.length, r.legs.length]).toEqual([undefined, 2, 2])
  })
  it('a broken file is no reason to stand still either', async () => {
    const g = await start(), told = vi.spyOn(console, 'error').mockImplementation(() => {})
    g.open['people.webp'].come(); g.open['people.bin'].come(new ArrayBuffer(64)); await g.wait()
    expect([g.ready, g.him().fine]).toEqual([true, undefined])
    expect(told).toHaveBeenCalled()
  })
  it('the game folds every cage into the same facets as the tool that has painted their colours', () => {
    const where = PIECES.map((_: any, i: number) => ({ x: (i % 20) * 50, y: Math.floor(i / 20) * 50, w: 40, h: 40 })), { bin, json } = write(PIECES, where), file = bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length)
    expect(json.bones).toEqual(NAMES)
    PIECES.forEach((p: any, k: number) => {
      const q = json.pieces[k], n = q.w * q.h, points = (o: number) => Float64Array.from(new Int16Array(file, o, n * 3), (v) => v / UNIT), soft = typeof p.soft === 'function' ? p.soft : () => p.soft ?? 0.3, forms = [0, 1].map((lady) => facets(p, lady))
      let like: any
      for (const lady of q.lady ? [0, 1] : [0]) {
        const P = points(q.at + lady * n * 6), mine = people.unfold(q, SHEET, P, (i: number) => soft([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]), like), { fields } = forms[lady]
        like ??= mine
        expect([p.id, mine.pos.length]).toEqual([p.id, fields.length * 12])
        let far = 0, off = 0
        fields.forEach((f: any, i: number) => f.q.forEach((v: number[], c: number) => {
          const o = (i * 4 + c) * 3, s = soft(v), m = [0, 1, 2].map((x) => f.n[x] + (f.s[c][x] - f.n[x]) * s), l = Math.hypot(...m) || 1
          far = Math.max(far, ...[0, 1, 2].map((x) => Math.abs(mine.pos[o + x] - v[x])))
          off += [0, 1, 2].filter((x) => Math.abs(mine.nor[o + x] / 127 - m[x] / l) > 0.06).length
        }))
        expect([p.id, far < 1e-4, off / fields.length < 0.05]).toEqual([p.id, true, true])
        // Its colours lie in its own place of the sheet, from edge to edge.
        if (!lady) for (const x of [0, 1]) { const l = mine.uv.filter((_: number, i: number) => i % 2 === x).map((v: number) => (x ? 1 - v / 65535 : v / 65535) * SHEET), [a, b] = [q.place[x], q.place[x] + q.place[2 + x]]; expect([Math.abs(Math.min(...l) - a) < 0.05, Math.abs(Math.max(...l) - b) < 0.05]).toEqual([true, true]) }
        expect(mine.tris.length <= q.m).toBe(true)
      }
    })
    // All of them together are small.
    expect(bin.length).toBeLessThan(60000)
  })
  it('the game loads nothing of the tools, and the build can read the names of both files', () => {
    const seen = new Set<string>(), walk = (file: string) => {
      if (seen.has(file) || !/\.m?js$/.test(file)) return
      seen.add(file)
      const text = readFileSync(file, 'utf8')
      for (const m of text.matchAll(/(?:from|import)\s*\(?\s*["'](\.{1,2}\/[^"']+)["']/g)) { const at = resolve(dirname(file), m[1]); if (existsSync(at)) walk(at) }
    }
    walk(GAME + '/start.js'); walk(GAME + '/game.js')
    expect(seen.size).toBeGreaterThan(100)
    expect([...seen].filter((f) => f.includes('/tools/'))).toEqual([])
    const text = readFileSync(GAME + '/people3d.js', 'utf8')
    for (const f of ['people.bin', 'people.webp']) expect(text).toContain('new URL("./' + f + '", import.meta.url)')
  })
})

// The same for what the test has made itself and for what is in the game.
describe.each([['a sheet of the test', true], ['the sheet of the game', false]])('Sever hero from %s', (_, own) => {
  // The things that have been made already, by slot.
  const HAS: Record<string, string[]> = {}
  // As much of an outfit as there is.
  const only = (v: Record<string, string | null>) => Object.fromEntries(Object.entries(v).filter(([slot, k]) => !k || HAS[slot].includes(k)))
  beforeAll(() => {
    const files = own ? sheet() : real(), words = new Set(files[0].pieces.filter((p: any) => !p.tint).flatMap((p: any) => p.for.flatMap((v: string) => v.split('&'))))
    people.take(...files)
    for (const slot of SLOTS) HAS[slot] = WEAR[slot].filter((k) => words.has(slot + ':' + k))
  })

  it('is complete with everything he can wear and with every look: one mesh, all joints', () => {
    const sizes: number[] = [], seen = new Set(), check = (look: any, gear: any) => {
      const r = survivor({ look, gear }), meshes: any[] = []
      r.g.traverse((m: any) => { if (m.isMesh) meshes.push(m) })
      expect([meshes.length, meshes[0] === r.fine, r.arms.length, r.legs.length, [r.hips, r.torso, r.head, r.hold, ...r.arms.flatMap((a: any) => [a.up, a.low, a.hand]), ...r.legs.flatMap((l: any) => [l.up, l.low])].every((o) => o?.isObject3D && !!o.parent)]).toEqual([1, true, 2, 2, true])
      sizes.push(r.fine.geometry.index.count / 3)
      seen.add(r.fine.geometry)
      dispose(r.g)
    }
    let n = 0, all = 1
    for (const body of [null, ...HAS.body]) for (const legs of [null, ...HAS.legs]) for (const feet of [null, ...HAS.feet]) for (const cap of [null, ...HAS.head]) for (const back of [null, ...HAS.back]) {
      check({ sex: n % 2, skin: n % LOOKS.skin.length, tone: n % LOOKS.tone.length, hair: n % LOOKS.hair.length, beard: n % LOOKS.beard.length }, wearing({ body, legs, feet, head: cap, back }))
      n++
    }
    for (const slot of SLOTS) all *= HAS[slot].length + 1
    expect(n).toBe(all)
    if (own) expect(n).toBeGreaterThan(900)
    // And every way he can look, with something on his head and without.
    for (const cap of [null, ...HAS.head]) for (const sex of [0, 1]) for (let hair = 0; hair < LOOKS.hair.length; hair++) for (let beard = 0; beard < LOOKS.beard.length; beard++) check({ sex, skin: hair % LOOKS.skin.length, tone: beard, hair, beard }, wearing({ head: cap }))
    expect(seen.size).toBeGreaterThan(own ? 400 : 20)
    expect(Math.min(...sizes)).toBeGreaterThan(500)
    // Plates, spikes and a chain from head to foot: the iron set is the heaviest of all.
    if (!own) expect(Math.max(...sizes)).toBeLessThan(7800)
  })
  it('every look has its hair, its beard and its colour', () => {
    const at = (look: any, gear = {}) => { const r = survivor({ look: { ...LOOK, ...look }, gear: wearing(gear) }), v = [r.fine.geometry, [...r.fine.skeleton.look].map((x) => +x.toFixed(4))] as const; dispose(r.g); return v }
    const bare = LOOKS.hair.indexOf('Без волос'), styles = LOOKS.hair.map((_: string, hair: number) => at({ hair })[0]), beards = LOOKS.beard.map((_: string, beard: number) => at({ beard })[0])
    expect([new Set(styles).size, new Set(beards).size]).toEqual([LOOKS.hair.length, LOOKS.beard.length])
    expect(styles[bare].index.count).toBeLessThan(Math.min(...styles.filter((_: any, i: number) => i !== bare).map((g: any) => g.index.count)))
    expect(new Set(LOOKS.skin.map((_: number, skin: number) => at({ skin })[1].slice(0, 3).join())).size).toBe(LOOKS.skin.length)
    expect(new Set(LOOKS.tone.map((_: number, tone: number) => at({ tone })[1].slice(4, 7).join())).size).toBe(LOOKS.tone.length)
    // Stubble lies between his skin and his hair: a colour of its own. Without hair and beard nothing of it is there.
    const dyes = (g: any) => new Set([...new Set<number>(g.index.array)].map((i) => g.attributes.mark.array[i * 2]))
    expect([dyes(at({ hair: 1, beard: 0 })[0]).has(4), dyes(at({ hair: bare, beard: 1 })[0]).has(4), dyes(at({ hair: bare, beard: 0 })[0]).has(4)]).toEqual([true, true, false])
    // A woman has no beard, whatever was chosen before, and a body of her own.
    expect(at({ sex: 1, beard: 3 })[0]).toBe(at({ sex: 1, beard: 0 })[0])
    expect(at({ sex: 1 })[0].attributes.position).not.toBe(at({ sex: 0 })[0].attributes.position)
    // An old game without a look, and one with a look that is not in the list any more.
    for (const look of [undefined, { sex: 0, skin: 99, tone: 99, hair: 0, beard: 1 }]) { const r = survivor({ look, gear: wearing() }); expect([...r.fine.skeleton.look].every(Number.isFinite) && r.fine.geometry.index.count > 0).toBe(true); dispose(r.g) }
  })
  it('every corner follows bones that are there, with all of its weight, and the faces look outwards on both sides', () => {
    for (const sex of [0, 1]) for (const gear of [{}, FULL, { body: 'suit', legs: 'pads', feet: 'berets', head: 'visor', back: 'armypack' }]) {
      const r = survivor({ look: { ...LOOK, sex }, gear: wearing(only(gear as any)) }), g = r.fine.geometry, { position: p, normal: q, skinIndex: b, skinWeight: w } = g.attributes, idx = g.index.array, a = new T.Vector3(), c = new T.Vector3(), d = new T.Vector3(), n = new T.Vector3()
      const sides = [0, 0, 0, 0]
      expect(r.fine.skeleton.bones.length).toBe(BONES + 1)
      for (const i of new Set<number>(idx)) {
        expect([0, 1, 2, 3].reduce((v, k) => v + w.array[i * 4 + k], 0)).toBe(255)
        for (let k = 0; k < 4; k++) if (w.array[i * 4 + k]) expect(b.array[i * 4 + k]).toBeLessThan(BONES)
      }
      for (let i = 0; i < idx.length; i += 3) {
        a.fromBufferAttribute(p, idx[i]); c.fromBufferAttribute(p, idx[i + 1]); d.fromBufferAttribute(p, idx[i + 2]); n.fromBufferAttribute(q, idx[i])
        const x = a.x + c.x + d.x, face = c.sub(a).cross(d.sub(a)), side = x > 0.45 ? 0 : x < -0.45 ? 2 : -1
        if (side >= 0 && face.length() > 1e-7) sides[side + (face.dot(n) > 0 ? 0 : 1)]++
      }
      // His left arm and his right one are mirrored: both have their outside outside.
      expect([sides[0] > 20, sides[2] > 20, sides[1] / sides[0] < 0.12, sides[3] / sides[2] < 0.12]).toEqual([true, true, true, true])
      dispose(r.g)
    }
  })
  it('elbows and knees keep their volume, however far they are bent', () => {
    const r = survivor({ look: LOOK, gear: wearing(only(FULL)) }), { out: rest, used } = cast(r), low = [1.085, 0.46]
    // The corners at the height of a joint, before and after: how far apart the front and the back of it are.
    const deep = (now: number[][], at: number, x: number) => { const l = used.filter((i) => Math.abs(rest[i][1] - at) < 0.02 && Math.abs(rest[i][0] - x) < 0.09), z = l.map((i) => rest[i][2]), a = l[z.indexOf(Math.min(...z))], b = l[z.indexOf(Math.max(...z))]; return Math.hypot(...[0, 1, 2].map((k) => now[a][k] - now[b][k])) }
    r.arms.forEach((v: any) => v.low.rotation.set(-2.1, 0, 0))
    r.legs.forEach((v: any) => v.low.rotation.set(2.25, 0, 0))
    const { out: bent } = cast(r)
    for (const [i, x] of [0.212, 0.095].entries()) for (const s of [-1, 1]) expect(deep(bent, low[i], s * x) / deep(rest, low[i], s * x)).toBeGreaterThan(0.72)
    dispose(r.g)
  })
  it.runIf(!own)('a raised arm leaves no stump behind him, and its end stays inside of his trunk', () => {
    const r = survivor({ look: LOOK, gear: wearing() }), { out: rest, used } = cast(r), top = used.filter((i) => rest[i][1] > 1.46 && Math.abs(rest[i][0]) > 0.11 && Math.abs(rest[i][0]) < 0.166 && Math.abs(rest[i][2]) < 0.03)
    expect(top.length).toBeGreaterThan(8)
    for (const [x, z] of [[-2.2, 0], [-1.4, 0.3], [0.6, 0], [0, 1.1]]) {
      r.arms.forEach((v: any, i: number) => v.up.rotation.set(x, 0, (i ? 1 : -1) * z))
      const { out } = cast(r)
      for (const i of top) expect(Math.hypot(...[0, 1, 2].map((k) => out[i][k] - rest[i][k]))).toBeLessThan(0.03)
      // Nothing of his arm comes out behind his back.
      for (const i of used) if (x < 0 && Math.abs(rest[i][0]) > 0.17 && rest[i][1] > 1.36) expect(out[i][2]).toBeGreaterThan(-0.12)
    }
    dispose(r.g)
  })
  it('every thing he wears has a picture of its own: where it is worn, with nobody in it', () => {
    const LOW: Record<string, [number, number]> = { body: [0.6, 1.75], legs: [0, 1.1], feet: [-0.01, 0.42], head: [1.37, 2], back: [0.8, 1.75] }
    // A hood lies on his shoulders, a scarf around his neck.
    for (const slot of SLOTS) for (const k of WEAR[slot].filter((k) => HAS[slot].includes(k))) {
      const g = people.garment(k), m = g.children[0], p = m.geometry.attributes.position, ys = Array.from({ length: p.count }, (_, i) => p.getY(i)), all = [...p.array, ...m.geometry.attributes.normal.array, ...m.geometry.attributes.uv.array]
      expect(all.every(Number.isFinite), k).toBe(true)
      expect(p.count % 3, k).toBe(0)
      expect(p.count, k).toBeGreaterThan(20)
      expect([Math.min(...ys) >= LOW[slot][0], Math.max(...ys) <= LOW[slot][1]], k + ' ' + Math.min(...ys) + ' ' + Math.max(...ys)).toEqual([true, true])
      dispose(g)
    }
    expect(people.garment('machete')).toBeNull()
    expect(people.garment('nothing')).toBeNull()
  })

  it('when he changes his clothes fifty times nothing is left behind', () => {
    const born = new Set<any>(), gone = new Set<any>(), skeletons: any[] = [], sets = [{}, FULL, { ...FULL, head: null }, { ...FULL, body: 'vest' }, { body: 'armor', legs: 'pads' }, { body: 'suit', head: 'visor' }, { feet: 'berets' }].map((v) => only(v as any))
    let shared = null as any, longest = 0, watching = true
    const count = (g: any) => { if (!born.has(g)) { born.add(g); g.addEventListener('dispose', () => { if (watching) { gone.add(g); expect(Object.keys(g.attributes)).toEqual([]) } }) } }
    for (let i = 0; i < 50; i++) {
      const at = performance.now(), r = survivor({ look: { ...LOOK, hair: i % 6 }, gear: wearing(sets[i % sets.length] as any) })
      longest = Math.max(longest, i ? performance.now() - at : 0)
      count(r.fine.geometry)
      // His hands close and open: another list of corners as well.
      for (const [a, b] of [[1, 0], [1, 1], [0, 0]]) { r.fists(a, b); count(r.fine.geometry) }
      // The corners are the same ones all the time, only the list of them is new.
      shared ??= r.fine.geometry.attributes.position
      expect(r.fine.geometry.attributes.position).toBe(shared)
      r.fine.skeleton.computeBoneTexture()
      const t = r.fine.skeleton.boneTexture
      t.addEventListener('dispose', () => skeletons.push(t))
      dispose(r.g)
    }
    expect([born.size > 16, born.size - gone.size <= 16, people.sets() <= 16, skeletons.length]).toEqual([true, true, true, 50])
    // What he puts on again soon afterwards is still there, and what has gone can still be seen by whoever wears it.
    const a = survivor({ look: LOOK, gear: wearing(only(FULL)) }), b = survivor({ look: LOOK, gear: wearing(only(FULL)) })
    expect(a.fine.geometry).toBe(b.fine.geometry)
    for (const g of gone) expect(g.attributes.position).toBe(shared)
    expect(longest).toBeLessThan(60)
    watching = false
  })
  it.runIf(own)('what is through hangs on him in rags, each thing for itself: cuts in cloth, cracks in what is hard', () => {
    const at = (gear: any, w?: number) => { const r = survivor({ look: LOOK, gear: wearing(gear, w) }), l = r.fine.skeleton.look; dispose(r.g); return [l[3], l[7], l[11], l[15]] }
    expect(at(FULL)).toEqual([0, 0, 0, 0])
    expect(at(FULL, 1)).toEqual([1, 1, 1, 1])
    expect(at({ body: 'armor', legs: 'pads', feet: 'berets', head: 'helmet' }, 1)).toEqual([2, 1, 1, 2])
    const edge = ITEMS.jacket.wear * RAGS
    expect([people.tornBy({ body: { k: 'jacket', w: edge - 0.01 } }).body, people.tornBy({ body: { k: 'jacket', w: edge + 0.01 } }).body, people.tornBy({ body: { k: 'jacket' } }).body, people.tornBy({}).body]).toEqual([1, 0, 0, 0])
    // Only what he wears can be torn, never his skin.
    const r = survivor({ look: LOOK, gear: wearing(FULL, 1) }), m = r.fine.geometry.attributes.mark.array, parts = new Set<number>()
    for (const i of new Set<number>(r.fine.geometry.index.array)) { if (m[i * 2 + 1]) expect([0, 3]).toContain(m[i * 2]); parts.add(m[i * 2 + 1]) }
    expect([...parts].sort()).toEqual([0, 1, 2, 3, 4, 5])
    dispose(r.g)
  })
  it('at ease his feet stay where they are while his weight goes from one leg to the other, and all of it is undone', () => {
    const r = survivor({ look: LOOK, gear: wearing(only(FULL)) }), feet = () => { r.g.updateMatrixWorld(true); return r.legs.map((l: any) => new T.Vector3(0, -0.46, 0).applyMatrix4(l.low.matrixWorld)) }
    const far = [0, 0], hips: number[] = []
    pose(r, { idle: 0 }); people.stand(r, 0, 1)
    const first = feet()
    for (let t = 0; t < 40; t += 0.25) {
      pose(r, { idle: t }); people.stand(r, t, 1, { tool: 'machete', gaze: 0.4 })
      feet().forEach((p: any, i: number) => { far[i] = Math.max(far[i], p.distanceTo(first[i])); expect(Math.abs(p.y)).toBeLessThan(0.012) })
      hips.push(r.hips.position.x)
      expect(r.legs.every((l: any) => l.low.rotation.x >= 0 && l.low.rotation.x < 0.8)).toBe(true)
    }
    expect([far[0] < 0.012, far[1] < 0.012, Math.min(...hips) < -0.03, Math.max(...hips) > 0.03]).toEqual([true, true, true, true])
    // On the way there his legs take the shortest way: none of them goes once around.
    for (let k = 0; k <= 1.001; k += 0.1) { pose(r, { idle: 5 }); people.stand(r, 5, k); for (const l of r.legs) expect(Math.abs(l.up.rotation.x), 'k ' + k).toBeLessThan(1) }
    pose(r, { idle: 3 }); people.stand(r, 3, 0)
    const now = [r.hips.position.x, r.hips.rotation.z, r.torso.rotation.z, r.head.rotation.y, r.head.rotation.z, ...r.legs.map((l: any) => l.up.rotation.y), ...r.arms.flatMap((a: any) => [a.up.rotation.y, a.hand.rotation.x, a.hand.rotation.y])]
    expect(now.map((v) => v + 0)).toEqual(now.map(() => 0))
    dispose(r.g)
  })

  // ---------- his hands ----------
  const holding = (k: string, turn: number) => { const r = survivor({ look: LOOK, gear: wearing() }), m = item(k).mesh(r.hold); m.rotation.x = turn; return { r, m } }
  it('what is put into his hand hangs there, and goes with him', () => {
    const { r, m } = holding('machete', 0), at = () => { r.g.updateMatrixWorld(true); return new T.Vector3().setFromMatrixPosition(m.matrixWorld) }, a = at()
    pose(r, { aim: 1 })
    expect([Math.abs(a.x - 0.212) < 0.001, Math.abs(a.y - 0.785) < 0.001, at().y - a.y > 0.4]).toEqual([true, true, true])
    dispose(r.g)
  })
  it('a hand closes around what it holds, and opens again', () => {
    const r = survivor({ look: LOOK, gear: wearing() }), open = r.fine.geometry, does = (o: object) => { pose(r, { idle: 1 }); people.stand(r, 1, 0); people.hands(r, o); return r.fine.geometry }
    expect(does({})).toBe(open)
    const one = does({ tool: 'machete' }), all = does({ rides: true })
    expect(new Set([open, one, all]).size).toBe(3)
    // A punch with both fists up, both hands on a gun, on the wheel, on the shaft of an axe, on a saw with a motor, flat on a car.
    expect([does({ act: 0.4 }) === all, does({ tool: 'pistol', gun: 1 }) === all, does({ drives: true }) === all, does({ tool: 'axe', act: 0.4 }) === all, does({ tool: 'axe' }) === one, does({ tool: 'machete', act: 0.4 }) === one, does({ tool: 'chainsaw', power: true }) === all, does({ pushes: true }) === open]).toEqual([true, true, true, true, true, true, true, true])
    dispose(r.g)
  })
  it.each(['axe', 'pick', 'sledge', 'bat', 'crowbar', 'spear', 'fork'])('%s: both hands are on the shaft while he strikes, and it goes from behind him to the front', (k) => {
    const { r, m } = holding(k, Math.PI / 2 - 0.25), tip: number[] = []
    for (let act = 0.16; act <= 0.78; act += 0.02) {
      pose(r, { idle: 1, act, chop: people.both(k) }); people.stand(r, 1, 0); people.hands(r, { tool: k, act })
      r.g.updateMatrixWorld(true)
      const a = new T.Vector3().applyMatrix4(m.matrixWorld), b = new T.Vector3(0, 1, 0).applyMatrix4(m.matrixWorld), line = new T.Line3(a, b), near = new T.Vector3()
      for (const i of [0, 1]) { const at = fist(r, i); line.closestPointToPoint(at, false, near); expect(near.distanceTo(at)).toBeLessThan(0.03) }
      tip.push(b.z)
    }
    expect([Math.max(...tip) - Math.min(...tip) > 0.35, tip[0] < Math.max(...tip)]).toEqual([true, true])
    // Afterwards it hangs in his hand as before.
    pose(r, { idle: 1 }); people.stand(r, 1, 0); people.hands(r, { tool: k })
    expect(r.hold.quaternion.angleTo(new T.Quaternion())).toBeLessThan(1e-6)
    dispose(r.g)
  })
  it.each(['pistol', 'rifle', 'chainsaw'])('%s: he looks at somebody with his head and with what he holds while his legs go aside', (k) => {
    const { r, m } = holding(k, Math.PI), yaw = (o: any, v = new T.Vector3(0, 0, 1)) => { const d = v.applyQuaternion(o.getWorldQuaternion(new T.Quaternion())); return Math.atan2(d.x, d.z) }
    const look = (veer: number) => {
      // As the game does it: how far aside they go belongs to him, whoever holds a gun asks for it.
      r.veer = veer
      pose(r, { idle: 1, aim: k === 'chainsaw' ? 0 : 1, move: 1 }); sidle(r, veer); people.stand(r, 1, 0)
      if (k === 'chainsaw') brace(r, m, { run: 1, move: 1 })
      people.hands(r, { tool: k, gun: k === 'chainsaw' ? 0 : 1, power: k === 'chainsaw' })
      r.g.updateMatrixWorld(true)
      return [yaw(r.head), yaw(m, new T.Vector3(0, 1, 0)), yaw(r.torso)]
    }
    const straight = look(0), hips = r.hips.rotation.y
    for (const veer of [1.2, -1.2, 0.6]) {
      const now = look(veer)
      expect(r.hips.rotation.y - hips, k + ' ' + veer).toBeCloseTo(veer, 2)
      now.forEach((v, i) => expect(Math.abs(v - straight[i]), k + ' ' + veer + ' ' + i).toBeLessThan(0.15))
    }
    dispose(r.g)
  })
  it.each(['pistol', 'zipgun', 'shotgun', 'crossbow', 'rifle', 'smg', 'carbine', 'minigun'])('%s: it points where he looks, and both hands are where they belong on it', (k) => {
    const { r, m } = holding(k, Math.PI), h = HOLD[k], on = ([a, d, c = 0]: number[]) => new T.Vector3(c, a, d).applyMatrix4(m.matrixWorld)
    m.scale.setScalar(sizeOf(k))
    pose(r, { idle: 1, aim: 1 }); people.stand(r, 1, 0); people.hands(r, { tool: k, gun: 1 })
    r.g.updateMatrixWorld(true)
    const a = on([0, 0]), along = on([1, 0]).sub(a).normalize(), up = on([0, -1]).sub(a).normalize()
    // What he has nailed together he holds a little askew, and he does not want to look.
    expect([along.z > 0.998, up.y > (k === 'zipgun' ? 0.97 : 0.998), a.y > (k === 'minigun' ? 0.7 : 1.2) && a.y < 1.56, Math.abs(a.x) < 0.24]).toEqual([true, true, true, true])
    expect(fist(r, 1).distanceTo(on(h.grip)), 'the first one at the grip').toBeLessThan(0.035)
    // The other one in front of it, where it belongs or as far along the barrel as his arm goes.
    const other = fist(r, 0), line = new T.Line3(on(h.fore), on([h.grip[0], h.fore[1], h.fore[2]])), near = new T.Vector3()
    line.closestPointToPoint(other as any, true, near)
    expect(near.distanceTo(other), 'the other one').toBeLessThan(0.04)
    expect(other.distanceTo(fist(r, 1)), 'no fist in the other').toBeGreaterThan(0.045)
    // His eyes go along with it.
    expect(new T.Vector3(0, 0, 1).applyQuaternion(r.head.getWorldQuaternion(new T.Quaternion())).z).toBeGreaterThan(k === 'zipgun' ? 0.8 : 0.95)
    dispose(r.g)
  })
  it.each(['bike', 'moto'])('on the %s both fists are around the grips, however the handlebar is turned', (k) => {
    const r = survivor({ look: LOOK, gear: wearing() }), m = mount(k, {})
    for (const turn of [0, 0.45, -0.45]) {
      moves(m, 0.6, turn, 1)
      m.g.updateMatrixWorld(true)
      pose(r, { idle: 1 }); people.stand(r, 1, 0); sit(r, m, 1, 1); people.hands(r, { rides: true })
      r.g.position.set(0, 0, m.seat[2])
      const [w, y, z] = m.grips, bar = m.bar.position, across = new T.Vector3(Math.cos(turn), 0, -Math.sin(turn))
      for (const i of [0, 1]) {
        const s = i ? 1 : -1, grip = new T.Vector3(s * w * Math.cos(turn) + (z - bar.z) * Math.sin(turn), y, bar.z + (z - bar.z) * Math.cos(turn) - s * w * Math.sin(turn))
        expect(fist(r, i).distanceTo(grip)).toBeLessThan(0.06)
        expect(Math.abs(new T.Vector3(0, 0, 1).applyQuaternion(r.arms[i].hand.getWorldQuaternion(new T.Quaternion())).dot(across))).toBeGreaterThan(0.8)
      }
    }
    dispose(r.g)
  })
  it('asleep on the sofa he leans back, his feet are on the ground and his hands on his thighs', () => {
    const r = survivor({ look: LOOK, gear: wearing() })
    for (let t = 0; t < 8; t += 1) {
      pose(r, { idle: t, crouch: 1 }); people.stand(r, t, 0); people.doze(r, t)
      r.g.updateMatrixWorld(true)
      const at = (o: any, y = 0) => new T.Vector3(0, y, 0).applyMatrix4(o.matrixWorld)
      expect(at(r.head).z).toBeLessThan(at(r.hips).z)
      for (const [i, l] of r.legs.entries()) { const knee = at(l.low), sole = at(l.low, -0.46); expect([+Math.max(0.09, Math.abs(sole.y)).toFixed(3), +Math.min(0.3, knee.z).toFixed(3), +Math.max(0.25, fist(r, i).distanceTo(at(l.up, -0.24))).toFixed(3)]).toEqual([0.09, 0.3, 0.25]) }
    }
    dispose(r.g)
  })
})

describe('Sever torn cloth', () => {
  it('is drawn once, has something to show on every part of him, few and large, and nothing runs over its border', () => {
    const p = people.tears(), { data, width, height } = p.image, rows = height / 7
    expect(people.tears()).toBe(p)
    for (let part = 0; part < 7; part++) for (const c of [0, 1]) {
      const inside = (x: number, y: number) => data[((part * rows + y) * width + ((x + width) % width)) * 4 + c] < 128, seen = new Set<number>()
      let n = 0, pieces = 0
      for (let y = 0; y < rows; y++) for (let x = 0; x < width; x++) if (inside(x, y)) { n++; expect(y).toBeGreaterThan(1); expect(y).toBeLessThan(rows - 2) }
      // How many of them there are: from one place to all that hang together with it.
      for (let y = 0; y < rows; y++) for (let x = 0; x < width; x++) {
        if (!inside(x, y) || seen.has(y * width + x)) continue
        pieces++
        for (const todo = [[x, y]]; todo.length; ) { const [a, b] = todo.pop()!, k = b * width + ((a + width) % width); if (b < 0 || b >= rows || seen.has(k) || !inside(a, b)) continue; seen.add(k); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) todo.push([a + i, b + j]) }
      }
      if (c && part === 6) { expect(n).toBe(0); continue }
      expect(n / (rows * width)).toBeGreaterThan(c ? 0.0005 : 0.004)
      expect(n / (rows * width)).toBeLessThan(0.2)
      expect(pieces).toBeLessThan(c ? 14 : 7)
    }
  })
})
