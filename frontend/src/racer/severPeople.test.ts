// The hero as a real model: what is read from the file, what he wears, how he bends and stands, and that nothing is left behind when he
// changes his clothes. Without his pictures the old one of balls and tubes has to stand there.
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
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
import { dispose, item, pose, survivor } from '../../sever/models.js'
// @ts-ignore: plain JS game module
import * as people from '../../sever/people3d.js'
// @ts-ignore: plain JS game module
import { somersault } from '../../sever/roll.js'

const SLOTS = ['body', 'legs', 'feet', 'head', 'back'], WEAR: Record<string, string[]> = Object.fromEntries(SLOTS.map((slot) => [slot, Object.keys(ITEMS).filter((k) => ITEMS[k].slot === slot)]))
const FILE = resolve(process.cwd(), 'sever/people.json'), REAL = existsSync(FILE)
const NAMES = ['hips', 'torso', 'head', 'up', 'low', 'hand', 'thigh', 'shin', 'up-', 'low-', 'hand-', 'thigh-', 'shin-']

// A sheet as tools/people writes it, only that every piece is a plain tube: [id, for, both sides?, tint, x, z, half wide, from y, to y, who moves it].
type Tube = [string, string[], number, string, number, number, number, number, number, (y: number) => [string, number][]]
const mixed = (a: string, b: string, y: number, at: number, far: number): [string, number][] => { const u = Math.max(0, Math.min(1, (at + far - y) / far / 2)); return [[a, 1 - u], [b, u]] }
const arm = (y: number) => (y > 0.95 ? mixed('up', 'low', y, 1.085, 0.05) : mixed('low', 'hand', y, 0.815, 0.02)), leg = (y: number) => mixed('thigh', 'shin', y, 0.46, 0.06)
const TUBES: Tube[] = [
  ['trunk', ['body:none'], 0, '', 0, 0, 0.16, 0.86, 1.46, () => [['torso', 1]]], ['bare-arm', ['body:none'], 1, 'skin', 0.212, 0, 0.045, 0.83, 1.42, arm],
  ...WEAR.body.flatMap((k): Tube[] => [[k, ['body:' + k], 0, '', 0, 0, 0.18, 0.84, 1.48, () => [['torso', 1]]], [k + '-sleeve', ['body:' + k], 1, '', 0.212, 0, 0.055, 0.83, 1.42, arm]]),
  ['bare-leg', ['legs:none'], 1, 'skin', 0.095, 0, 0.06, 0.05, 0.9, leg], ...WEAR.legs.map((k): Tube => [k, ['legs:' + k], 1, '', 0.095, 0, 0.07, 0.05, 0.9, leg]),
  ['bare-foot', ['feet:none'], 1, 'skin', 0.095, 0.05, 0.05, 0, 0.08, () => [['shin', 1]]], ...WEAR.feet.map((k): Tube => [k, ['feet:' + k], 1, '', 0.095, 0.05, 0.06, 0, 0.14, () => [['shin', 1]]]),
  ['face-man', ['sex:man'], 0, 'skin', 0, 0.01, 0.08, 1.53, 1.78, () => [['head', 1]]], ['face-lady', ['sex:lady'], 0, 'skin', 0, 0.01, 0.075, 1.53, 1.77, () => [['head', 1]]],
  ...[0, 1, 2, 3, 4].map((i): Tube => ['hair-' + i, ['hair:' + i + '&head:none'], 0, 'hair', 0, 0, 0.09, 1.7, 1.8, () => [['head', 1]]]), ...[1, 2, 3].map((i): Tube => ['beard-' + i, ['beard:' + i], 0, 'hair', 0, 0.02, 0.07, 1.53, 1.58, () => [['head', 1]]]),
  ...WEAR.head.map((k): Tube => [k, ['head:' + k], 0, '', 0, 0, 0.1, 1.68, 1.82, () => [['head', 1]]]), ...WEAR.back.map((k): Tube => [k, ['back:' + k], 0, '', 0, -0.22, 0.12, 1, 1.4, () => [['torso', 1]]]),
  ['hand', ['hands:bare'], 1, 'skin', 0.212, 0.01, 0.03, 0.72, 0.84, () => [['hand', 1]]], ['glove', ['body:suit&hands:gloves'], 1, '', 0.212, 0.01, 0.035, 0.72, 0.84, () => [['hand', 1]]],
]
function sheet() {
  const parts: Buffer[] = [], pieces: any[] = [], AROUND = 8, ROWS = 24
  let at = 0
  for (const [id, on, sides, tint, x, z, r, low, high, who] of TUBES) {
    const pos: number[] = [], nor: number[] = [], uv: number[] = [], tri: number[] = [], own: number[] = [], share: number[] = []
    for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= AROUND; i++) {
      // As in the tools: around from the back over the side of -x to the front, and up.
      const a = -Math.PI + (i / AROUND) * 2 * Math.PI, y = low + ((high - low) * j) / ROWS, w = who(y).filter((v) => v[1] > 0), sum = w.map(([, v]) => Math.round(v * 255))
      sum[0] += 255 - sum.reduce((p, q) => p + q, 0)
      pos.push(...[x + Math.sin(a) * r, y, z + Math.cos(a) * r].map((v) => Math.round(v * 16384))); nor.push(Math.round(Math.sin(a) * 127), 0, Math.round(Math.cos(a) * 127)); uv.push(Math.round((i / AROUND) * 65535), Math.round((j / ROWS) * 65535))
      own.push(...[0, 1, 2].map((k) => (w[k] ? NAMES.indexOf(w[k][0]) : 0))); share.push(...[0, 1, 2].map((k) => sum[k] || 0))
      if (i < AROUND && j < ROWS) { const c = j * (AROUND + 1) + i; tri.push(c, c + 1, c + AROUND + 1, c + 1, c + AROUND + 2, c + AROUND + 1) }
    }
    const n = pos.length / 3, b = Buffer.concat([new Int16Array(pos), new Int16Array(pos.map((v, i) => (i % 3 === 1 ? v : Math.round(v * 0.94)))), new Uint16Array(uv), new Uint16Array(tri), new Int8Array(nor), new Int8Array(nor), new Uint8Array(own), new Uint8Array(share)].map((v) => Buffer.from(v.buffer)))
    pieces.push({ id, for: on, at, n, m: tri.length, sides, lady: 1, tint })
    parts.push(b, Buffer.alloc((4 - (b.length % 4)) % 4))
    at += b.length + ((4 - (b.length % 4)) % 4)
  }
  const all = Buffer.concat(parts)
  return [{ v: 1, sheet: 2048, unit: 16384, bones: NAMES, pieces }, all.buffer.slice(all.byteOffset, all.byteOffset + all.length)] as const
}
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

describe('Sever hero without his pictures', () => {
  afterEach(() => people.drop())
  it('is the old one, with the same joints at the same places as the new one', () => {
    expect(people.there()).toBe(false)
    const s = { look: LOOK, gear: wearing(FULL) }, old = survivor(s)
    expect(old.fine).toBeUndefined()
    people.take(...sheet(), {}, {})
    const real = survivor(s)
    expect(real.fine.isSkinnedMesh).toBe(true)
    const places = (r: any) => { r.g.updateMatrixWorld(true); return [r.hips, r.torso, r.head, ...r.arms.flatMap((a: any) => [a.up, a.low, a.hand]), ...r.legs.flatMap((l: any) => [l.up, l.low]), r.hold].map((o) => new T.Vector3().setFromMatrixPosition(o.matrixWorld).toArray().map((v) => +v.toFixed(3) + 0)) }
    expect(places(real)).toEqual(places(old))
    // And they go on doing so whatever he does.
    for (const what of [{ phase: 1.2, move: 1 }, { crouch: 1 }, { act: 0.5, chop: true }, { aim: 1 }]) { for (const r of [old, real]) pose(r, { idle: 1, ...what }); expect(places(real)).toEqual(places(old)) }
    for (const r of [old, real]) { r.g.position.set(0, 0, 0); somersault(r, 0.2, 0.7) }
    expect(places(real)).toEqual(places(old))
  })
  it('is the old one as well when one of his things has not been painted yet', () => {
    const [list, bin] = sheet()
    people.take({ ...list, pieces: list.pieces.filter((p) => p.id !== 'visor') }, bin, {}, {})
    expect([survivor({ look: LOOK, gear: wearing(FULL) }), survivor({ look: LOOK, gear: wearing({ ...FULL, head: 'visor' }) })].map((r) => !!r.fine)).toEqual([true, false])
  })
})

// The same for what the test has made itself and for what is in the game.
describe.each([['a sheet of the test', true], ['the sheet of the game', false]])('Sever hero from %s', (_, own) => {
  beforeAll(() => {
    if (own) return people.take(...sheet(), {}, {})
    if (!REAL) return
    const b = readFileSync(FILE.replace('.json', '.bin'))
    people.take(JSON.parse(readFileSync(FILE, 'utf8')), b.buffer.slice(b.byteOffset, b.byteOffset + b.length), {}, {})
  })
  const go = it.runIf(own || REAL)

  go('is complete with everything he can wear and with every look: one mesh, all joints, nothing that points nowhere', () => {
    const sizes: number[] = [], seen = new Set()
    let n = 0
    for (const body of [null, ...WEAR.body]) for (const legs of [null, ...WEAR.legs]) for (const feet of [null, ...WEAR.feet]) for (const head of [null, ...WEAR.head]) for (const back of [null, ...WEAR.back]) {
      const look = { sex: n % 2, skin: n % LOOKS.skin.length, tone: n % LOOKS.tone.length, hair: n % LOOKS.hair.length, beard: n % LOOKS.beard.length }, r = survivor({ look, gear: wearing({ body, legs, feet, head, back }) })
      const meshes: any[] = []
      r.g.traverse((m: any) => { if (m.isMesh) meshes.push(m) })
      expect([meshes.length, meshes[0] === r.fine, r.arms.length, r.legs.length, [r.hips, r.torso, r.head, r.hold, ...r.arms.flatMap((a: any) => [a.up, a.low, a.hand]), ...r.legs.flatMap((l: any) => [l.up, l.low])].every((o) => o?.isObject3D && !!o.parent)]).toEqual([1, true, 2, 2, true])
      sizes.push(r.fine.geometry.index.count / 3)
      seen.add(r.fine.geometry)
      dispose(r.g)
      n++
    }
    expect(n).toBeGreaterThan(900)
    expect(seen.size).toBeGreaterThan(400)
    expect(Math.min(...sizes)).toBeGreaterThan(500)
    if (!own) expect(Math.max(...sizes)).toBeLessThan(16000)
  })
  go('every look has its hair, its beard and its colour', () => {
    const at = (look: any, gear = {}) => { const r = survivor({ look: { ...LOOK, ...look }, gear: wearing(gear) }), v = [r.fine.geometry, [...r.fine.skeleton.look].map((x) => +x.toFixed(4))] as const; dispose(r.g); return v }
    const bare = LOOKS.hair.indexOf('Без волос'), styles = LOOKS.hair.map((_: string, hair: number) => at({ hair })[0]), beards = LOOKS.beard.map((_: string, beard: number) => at({ beard })[0])
    expect([new Set(styles).size, new Set(beards).size]).toEqual([LOOKS.hair.length, LOOKS.beard.length])
    expect(styles[bare].index.count).toBeLessThan(Math.min(...styles.filter((_: any, i: number) => i !== bare).map((g: any) => g.index.count)))
    expect(new Set(LOOKS.skin.map((_: number, skin: number) => at({ skin })[1].slice(0, 3).join())).size).toBe(LOOKS.skin.length)
    expect(new Set(LOOKS.tone.map((_: number, tone: number) => at({ tone })[1].slice(4, 7).join())).size).toBe(LOOKS.tone.length)
    // A woman has no beard, whatever was chosen before, and a body of her own.
    expect(at({ sex: 1, beard: 3 })[0]).toBe(at({ sex: 1, beard: 0 })[0])
    expect(at({ sex: 1 })[0].attributes.position).not.toBe(at({ sex: 0 })[0].attributes.position)
    // An old game without a look, and one with a look that is not in the list any more.
    for (const look of [undefined, { sex: 0, skin: 99, tone: 99, hair: 0, beard: 1 }]) { const r = survivor({ look, gear: wearing(FULL) }); expect([...r.fine.skeleton.look].every(Number.isFinite) && r.fine.geometry.index.count > 0).toBe(true); dispose(r.g) }
  })
  go('every corner follows bones that are there, with all of its weight, and the faces look outwards on both sides', () => {
    for (const sex of [0, 1]) for (const gear of [{}, FULL, { body: 'suit', legs: 'pads', feet: 'berets', head: 'visor', back: 'armypack' }]) {
      const r = survivor({ look: { ...LOOK, sex }, gear: wearing(gear) }), g = r.fine.geometry, { position: p, normal: q, skinIndex: b, skinWeight: w } = g.attributes, idx = g.index.array, a = new T.Vector3(), c = new T.Vector3(), d = new T.Vector3(), n = new T.Vector3()
      const sides = [0, 0, 0, 0]
      for (const i of new Set<number>(idx)) {
        expect([0, 1, 2, 3].reduce((v, k) => v + w.array[i * 4 + k], 0)).toBe(255)
        for (let k = 0; k < 4; k++) if (w.array[i * 4 + k]) expect(b.array[i * 4 + k]).toBeLessThan(25)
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
  go('elbows and knees keep their volume, however far they are bent', () => {
    const r = survivor({ look: LOOK, gear: wearing(FULL) }), { out: rest, used } = cast(r), low = [1.085, 0.46]
    // The corners at the height of a joint, before and after: how far apart the front and the back of it are.
    const deep = (now: number[][], at: number, x: number) => { const l = used.filter((i) => Math.abs(rest[i][1] - at) < 0.02 && Math.abs(rest[i][0] - x) < 0.09), z = l.map((i) => rest[i][2]), a = l[z.indexOf(Math.min(...z))], b = l[z.indexOf(Math.max(...z))]; return Math.hypot(...[0, 1, 2].map((k) => now[a][k] - now[b][k])) }
    r.arms.forEach((v: any) => v.low.rotation.set(-2.1, 0, 0))
    r.legs.forEach((v: any) => v.low.rotation.set(2.25, 0, 0))
    const { out: bent } = cast(r)
    for (const [i, x] of [0.212, 0.095].entries()) for (const s of [-1, 1]) expect(deep(bent, low[i], s * x) / deep(rest, low[i], s * x)).toBeGreaterThan(0.72)
    dispose(r.g)
  })
  go('when he changes his clothes fifty times nothing is left behind', () => {
    const born = new Set<any>(), gone = new Set<any>(), skeletons: any[] = [], sets = [{}, FULL, { ...FULL, head: null }, { ...FULL, body: 'vest' }, { body: 'armor', legs: 'pads' }, { body: 'suit', head: 'visor' }, { feet: 'berets' }]
    let shared = null as any, longest = 0
    for (let i = 0; i < 50; i++) {
      const at = performance.now(), r = survivor({ look: { ...LOOK, hair: i % 6 }, gear: wearing(sets[i % sets.length] as any) })
      longest = Math.max(longest, i ? performance.now() - at : 0)
      const g = r.fine.geometry
      if (!born.has(g)) { born.add(g); g.addEventListener('dispose', () => { gone.add(g); expect(Object.keys(g.attributes)).toEqual([]) }) }
      // The corners are the same ones all the time, only the list of them is new.
      shared ??= g.attributes.position
      expect(g.attributes.position).toBe(shared)
      r.fine.skeleton.computeBoneTexture()
      const t = r.fine.skeleton.boneTexture
      t.addEventListener('dispose', () => skeletons.push(t))
      dispose(r.g)
    }
    expect([born.size > 20, born.size - gone.size <= 12, people.sets() <= 12, skeletons.length]).toEqual([true, true, true, 50])
    // What he puts on again soon afterwards is still there, and what has gone can still be seen by whoever wears it.
    const a = survivor({ look: LOOK, gear: wearing(FULL) }), b = survivor({ look: LOOK, gear: wearing(FULL) })
    expect(a.fine.geometry).toBe(b.fine.geometry)
    for (const g of gone) expect(g.attributes.position).toBe(shared)
    expect(longest).toBeLessThan(60)
  })
  go('what is through hangs on him in rags, each thing for itself: claws in cloth, cracks in what is hard', () => {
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
  go('at ease his feet stay where they are while his weight goes from one leg to the other, and all of it is undone', () => {
    const r = survivor({ look: LOOK, gear: wearing(FULL) }), feet = () => { r.g.updateMatrixWorld(true); return r.legs.map((l: any) => new T.Vector3(0, -0.46, 0).applyMatrix4(l.low.matrixWorld)) }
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
    pose(r, { idle: 3 }); people.stand(r, 3, 0)
    const now = [r.hips.position.x, r.hips.rotation.z, r.torso.rotation.z, r.head.rotation.y, r.head.rotation.z, ...r.legs.map((l: any) => l.up.rotation.y), ...r.arms.flatMap((a: any) => [a.up.rotation.y, a.hand.rotation.x, a.hand.rotation.y])]
    expect(now.map((v) => v + 0)).toEqual(now.map(() => 0))
    dispose(r.g)
  })
  go('what is put into his hand hangs there, and goes with him', () => {
    const r = survivor({ look: LOOK, gear: wearing(FULL) }), m = item('machete').mesh(r.hold), at = () => { r.g.updateMatrixWorld(true); return new T.Vector3().setFromMatrixPosition(m.matrixWorld) }, a = at()
    pose(r, { aim: 1 })
    expect([Math.abs(a.x - 0.212) < 0.001, Math.abs(a.y - 0.785) < 0.001, at().y - a.y > 0.4]).toEqual([true, true, true])
    dispose(r.g)
  })
})

describe('Sever torn cloth', () => {
  it('is drawn once, has something to show on every part of him, and nothing runs over its border', () => {
    const p = people.tears(), { data, width, height } = p.image, rows = height / 7
    expect(people.tears()).toBe(p)
    for (let part = 0; part < 7; part++) {
      const inside = [0, 1].map((c) => { let n = 0; for (let y = 0; y < rows; y++) for (let x = 0; x < width; x++) if (data[((part * rows + y) * width + x) * 4 + c] < 128) { n++; expect(y).toBeGreaterThan(1); expect(y).toBeLessThan(rows - 2) } return n / (rows * width) })
      expect(inside[0]).toBeGreaterThan(0.004)
      expect(inside[0]).toBeLessThan(0.2)
      if (part < 6) expect(inside[1]).toBeGreaterThan(0.0005)
    }
  })
})
