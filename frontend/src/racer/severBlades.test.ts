// @vitest-environment jsdom
// What he strikes with, drawn anew: bladeforge.js, blades.js and a file for each of them. One thing to draw, no grey bricks, as long as his blows have been written down for, thin enough for his fist, the same drawing in
// his hand, at the table and in the small cells, and a second one with few corners for far away.
import { describe, expect, it, vi } from 'vitest'
vi.hoisted(() => {
  const ctx: any = new Proxy({}, { get: (o: any, k) => k === 'measureText' ? (t: string) => ({ width: t.length * 9 }) : k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : k === 'createImageData' || k === 'getImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k in o ? o[k] : () => {}, set: (o: any, k, v) => { o[k] = v; return true } })
  HTMLCanvasElement.prototype.getContext = () => ctx
  HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,AA=='
})
// @ts-ignore: three comes without types
import * as T from 'three'
// @ts-ignore: plain JS game module
import { item } from '../../sever/models.js'
// @ts-ignore: plain JS game module
import { BLADES, isBlade, piece, shapeOf } from '../../sever/blades.js'
// @ts-ignore: plain JS game module
import { around, hewer, slice, woven } from '../../sever/bladeforge.js'
// @ts-ignore: plain JS game module
import { RELIEF, STUFF, gunmetal } from '../../sever/gunmetal.js'
// @ts-ignore: plain JS game module
import { MISFITS } from '../../sever/gunforge.js'
// @ts-ignore: plain JS game module
import { LINE, SHAPE } from '../../sever/strokes.js'
// @ts-ignore: plain JS game module
import { KITS } from '../../sever/kits.js'
// @ts-ignore: plain JS game module
import { pieces } from '../../sever/gunparts.js'
// @ts-ignore: plain JS game module
import { ITEMS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { loose } from '../../sever/finds.js'
// @ts-ignore: plain JS game module
import { sizeOf } from '../../sever/inhand.js'
// @ts-ignore: plain JS game module
import { baked, draw } from '../../sever/storegoods.js'
// @ts-ignore: plain JS game module
import { createPlaces } from '../../sever/storeplan.js'

const FIRST = ['axe', 'knife', 'armyknife', 'machete', 'bat', 'nailbat', 'sabre'], MOTORS = ['chainsaw', 'cutter'], ALL = Object.keys(BLADES) as string[], many = (g: any) => g.index.count / 3, boxOf = (g: any) => { g.computeBoundingBox(); return g.boundingBox as any }, STRIKE = ALL.filter((k) => SHAPE[k])
// Around the bar of the chainsaw its chain runs, a thing of its own.
const drawing = (k: string, picture = false) => { const m = item(k, picture).mesh(); return m.isLOD || m.isMesh ? m : m.children[0] }

describe('Sever: the brush for what he strikes with', () => {
  const tube = (r: number, n = 24, rows = 9) => Array.from({ length: rows }, (_, i) => Array.from({ length: n }, (_, j) => [Math.sin((j / n) * 2 * Math.PI) * r, i * 0.05, Math.cos((j / n) * 2 * Math.PI) * r]))
  it('turns every field outwards, whichever way its rows go', () => {
    for (const rows of [tube(0.03), tube(0.03).reverse(), tube(0.03).map((r) => [...r].reverse())]) {
      const g = woven(rows, { round: true }), p = g.attributes.position, n = g.attributes.normal
      for (let i = 0; i < p.count; i++) expect(p.getX(i) * n.getX(i) + p.getZ(i) * n.getZ(i)).toBeGreaterThan(0)
      // And each triangle is seen from outside.
      const [a, b, c] = [0, 1, 2].map((i) => new T.Vector3().fromBufferAttribute(p, i)), m = a.clone().add(b).add(c)
      expect(b.clone().sub(a).cross(c.clone().sub(a)).dot(new T.Vector3(m.x, 0, m.z))).toBeGreaterThan(0)
    }
  })
  it('leaves out what lies on a straight line, and never what stands out', () => {
    const plain = woven(tube(0.03), { round: true }).attributes.position.count, bent = tube(0.03).map((r, i) => (i === 4 ? r.map(([x, y, z]) => [x * 1.2, y, z * 1.2]) : r))
    // Nine rings of a straight tube are two.
    expect(plain).toBe(24 * 6)
    expect(woven(bent, { round: true }).attributes.position.count).toBe(24 * 6 * 4)
    expect(woven(tube(0.03), { round: true, eps: 0.004 }).attributes.position.count).toBeLessThan(plain / 2)
  })
  it('rubs an edge that stands out and leaves dirt where it goes in, and nothing on what is round', () => {
    const box = (h: number) => [0, 0.1].map((y) => [[h, y, 0], [h, y, 0.02], [0, y, 0.02], [0, y, 0]])
    expect(Math.max(...woven(box(0.02), { round: true }).userData.edge)).toBeGreaterThan(0.8)
    expect(Math.max(...woven(tube(0.03), { round: true }).userData.edge)).toBe(0)
    const corner = [0, 0.1].map((y) => [[0.02, y, 0], [0, y, 0], [0, y, 0.02]]), g = woven(corner, { out: [1, 0, 1] })
    expect([Math.max(...g.userData.edge), Math.max(...g.userData.dirt) > 0.3]).toEqual([0, true])
  })
  it('knows where the skin of a handle is, and a cut through iron is closed and alike on both sides', () => {
    const line = [[0, 0.01, 0.02, 0.03], [1, 0.01, 0.02, 0.03]]
    expect(around(line, 0.5, 0)[2]).toBeCloseTo(0.04, 6)
    expect(around(line, 0.5, Math.PI / 2, 0.005)[0]).toBeCloseTo(0.025, 6)
    const r = slice(0.1, 0, 0.1, 0.01, { bow: 0.02 })
    for (let i = 0; i < r.length; i++) { expect(r[i][0]).toBeCloseTo(-r[r.length - 1 - i][0], 9); expect(r[i][1]).toBeCloseTo(r[r.length - 1 - i][1], 9) }
    expect(Math.max(...r.map((p: number[]) => p[2])) - Math.min(...r.map((p: number[]) => p[2]))).toBeGreaterThan(0.015)
  })
  it('leaves a flat side alone that lies between two bright edges', () => {
    // At so many heights of the flat side nobody rubs it: beside both of its edges, or only where a corner is left by chance.
    const calm = (calm: boolean) => { const g = woven([0, 0.1, 0.2].map((z) => slice(z, 0, 0.1, 0.05, { b: 0.01, n: 1, calm })), { round: true }), p = g.attributes.position; return new Set(Array.from({ length: p.count }, (_, i) => i).filter((i) => p.getX(i) > 0.0499 && !g.userData.edge[i]).map((i) => p.getY(i).toFixed(3))).size }
    expect([calm(true), calm(false) < 2]).toEqual([2, true])
  })
  it('lays letters onto a slope instead of letting them float', () => {
    const kit: any = { parts: {} }, own = () => hewer({ parts: {} }, own)
    hewer(kit, own).onto((y: number) => 0.01 + y * 0.1, (q: any) => q.stamp('ПЧ', 0.1, 0, 0.02, 0), 0.0005)
    const p = kit.parts.arms[0].attributes.position
    for (let i = 0; i < p.count; i++) expect(-p.getX(i)).toBeCloseTo(0.0105 + p.getY(i) * 0.1, 6)
  })
})

describe('Sever: what he strikes with', () => {
  it.each(ALL)('%s: is one thing to draw near and far, every corner knows what it is, and nothing of it could not be cut', (k) => {
    MISFITS.length = 0
    const [near, far] = [shapeOf(k), shapeOf(k, true)]
    expect(MISFITS.map((m: any) => m.line?.[0] || m[0])).toEqual([])
    const g = drawing(k), meshes: any[] = []
    // In the yard nobody is so near that he sees the fine one: it is not even made.
    expect(many(g.levels[0].object.geometry)).toBe(1)
    const eye = new T.PerspectiveCamera(), stands = (z: number) => { eye.position.set(0, 0, z); eye.updateMatrixWorld(true); g.update(eye); return g.levels.map((l: any) => l.object.visible) }
    expect([stands(20), many(g.levels[0].object.geometry)]).toEqual([[false, true], 1])
    expect([stands(2), many(g.levels[0].object.geometry)]).toEqual([[true, false], many(near)])
    g.traverse((m: any) => m.isMesh && meshes.push(m))
    expect([g.isLOD, meshes.length, new Set(meshes.map((m) => m.material)).size, meshes[0].material === gunmetal(), g.levels[1].distance]).toEqual([true, 2, 1, true, 9.5])
    for (const q of [near, far]) {
      const { position, normal, skin, color, uv } = q.attributes
      expect([normal, skin, color, uv].map((a: any) => a.count)).toEqual(Array(4).fill(position.count))
      for (const a of [position, normal, color, uv]) for (const v of a.array) if (!Number.isFinite(v)) expect.fail('a corner that is no number')
      for (let i = 0; i < skin.count; i++) if (skin.array[i * 4] >= Object.keys(STUFF).length || skin.array[i * 4 + 1] >= Object.keys(RELIEF).length) expect.fail('made of nothing')
    }
    // His phone has to draw all of it: so many triangles and no more at the table, and in the yard, where a blade is thirty points long, a tenth of that.
    expect(many(near), 'near').toBeLessThanOrEqual(FIRST.includes(k) ? 4500 : 3500)
    expect(many(far), 'far').toBeLessThanOrEqual(k === 'nailbat' ? 600 : FIRST.includes(k) ? 400 : 330)
    // It is the same thing, only that no cord and no wire hangs from it any more.
    const [a, b] = [near, far].map((q) => boxOf(q).getSize(new T.Vector3()))
    for (const c of ['y', 'z']) expect(Math.abs(a[c] - b[c]), c).toBeLessThan(0.03)
  })
  it.each(STRIKE)('%s: is as long as his blows think it is, and the light behind it runs along what cuts', (k) => {
    const b = boxOf(shapeOf(k)), [low, top, ...out] = SHAPE[k], line = LINE[k]
    expect(Math.abs(b.min.y - low), 'below his hand').toBeLessThan(0.016)
    expect(Math.abs(b.max.y - top), 'above his hand').toBeLessThan(0.05)
    for (const [y, z] of out) { expect(y).toBeGreaterThan(0.3); expect(Math.abs((z > 0 ? b.max.z : b.min.z) - z), 'so far it stands out').toBeLessThan(0.03) }
    expect(line[0]).toBeGreaterThan(b.min.y)
    expect(line[1]).toBeLessThan(b.max.y + 0.03)
  })
  it.each(STRIKE)('%s: lies in his fist: its handle goes through it, neither too thick nor too thin', (k) => {
    const { index: I, attributes: { position: p } } = shapeOf(k), lo = [9, 9], hi = [-9, -9]
    // Cut across at three places of his fist: wherever an edge of a triangle goes through there.
    for (const at of [-0.03, 0.001, 0.03]) for (let i = 0; i < I.count; i++) { const a = I.getX(i), b = I.getX(i % 3 === 2 ? i - 2 : i + 1), u = (at - p.getY(a)) / (p.getY(b) - p.getY(a) || 1e-9); if (u >= 0 && u <= 1) for (const [c, v] of [[0, p.getX(a) + (p.getX(b) - p.getX(a)) * u], [1, p.getZ(a) + (p.getZ(b) - p.getZ(a)) * u]] as const) { lo[c] = Math.min(lo[c], v); hi[c] = Math.max(hi[c], v) } }
    for (const c of [0, 1]) { expect(Math.abs(lo[c] + hi[c]) / 2, 'its middle').toBeLessThan(0.011); expect((hi[c] - lo[c]) / 2, 'half of it').toBeGreaterThan(0.012); expect((hi[c] - lo[c]) / 2, 'half of it').toBeLessThan(0.042) }
  })
  it.each(ALL)('%s: is the same in its picture, and at the table it falls into the parts he makes it from', (k) => {
    expect(isBlade(k)).toBe(true)
    expect(ITEMS[k]).toBeTruthy()
    const small: any = drawing(k, true)
    expect(many(small.geometry)).toBe(many(shapeOf(k, k !== 'nailbat')))
    const all = Object.keys(BLADES[k]).map((id) => boxOf(piece(k, id).mesh().geometry)).reduce((a, b) => a.union(b), new T.Box3()), whole = boxOf(shapeOf(k))
    expect(all.min.distanceTo(whole.min) + all.max.distanceTo(whole.max)).toBeLessThan(1e-4)
    // What he makes there has the steel, the wood and the cord of what he carries afterwards. The two with a motor are put together from parts of their own.
    if (!MOTORS.includes(k)) for (const p of KITS[k]?.parts || []) { const { main, more } = pieces(k, p.id); expect([main, ...more.map((m: any) => m.kit)].some((kit: any) => kit.parts.arms?.length), k + ' ' + p.id).toBe(true) }
  })
  it.each(ALL)('%s: lies in a strange house as it is, as large as in his hand, on its side on the board', (k) => {
    const { pos, idx } = baked((b: any) => loose(k)(b, 1), true), r = [0, 1, 2].map((c) => { let a = 1e9, z = -1e9; for (let i = c; i < pos.length; i += 3) { a = Math.min(a, pos[i]); z = Math.max(z, pos[i]) } return [a, z] }), b = boxOf(shapeOf(k, true))
    expect(idx.length / 3).toBeGreaterThan(50); expect(idx.length / 3).toBeLessThanOrEqual(many(shapeOf(k, true)))
    expect(Math.abs(r[0][1] - r[0][0] - (b.max.y - b.min.y) * sizeOf(k)), 'so long').toBeLessThan(0.01)
    expect(r[1][0], 'nothing of it is below the board').toBeGreaterThan(-0.002)
  })
  it('hangs in the storehouse with nothing turned inside out, or it would not be drawn there: the chain of the saw as well', () => {
    const places = createPlaces(4), [a, b, c, n] = [0, 1, 2, 3].map(() => new T.Vector3())
    for (const k of ALL) {
      const { pos, nor, idx } = baked((q: any) => draw(q, k, 0, places.of(k, 0)), true), all = idx.length / 3
      let wrong = 0
      for (let i = 0; i < idx.length; i += 3) { [a, b, c].forEach((v, j) => v.fromArray(pos, idx[i + j] * 3)); n.fromArray(nor, idx[i] * 4); if (b.sub(a).cross(c.sub(a)).dot(n) < 0) wrong++ }
      expect(all, k).toBeGreaterThan(40)
      // A few slivers at the rim of something beaten are smaller than a pin.
      expect(wrong / all, k).toBeLessThan(0.02)
    }
  })
  it('is forged once and copied from then on: nobody else has its corners', () => {
    const [a, b] = [item('axe').mesh(), item('axe').mesh()].map((g: any) => g.fine().geometry)
    expect(a).not.toBe(b)
    a.attributes.position.array[0] = 99
    expect(b.attributes.position.array[0]).not.toBe(99)
    expect(shapeOf('axe').attributes.position.array[0]).not.toBe(99)
  })
})
