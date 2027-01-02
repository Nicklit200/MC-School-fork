// @vitest-environment jsdom
// What weapons are made of and how they are drawn: gunmetal.js, gunforge.js, one file for each weapon (gunpistol.js, gunshotgun.js ...), gunextras.js. One material for all of them, dark steel instead of grey bricks, nothing that could
// not be cut, a second drawing with few corners for far away, and a pistol that has the measures of the one it is meant to be. Whoever draws another weapon puts its name into ALL.
import { describe, expect, it, vi } from 'vitest'
vi.hoisted(() => {
  const ctx: any = new Proxy({}, { get: (o: any, k) => k === 'measureText' ? (t: string) => ({ width: t.length * 9 }) : k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : k === 'createImageData' || k === 'getImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k in o ? o[k] : () => {}, set: (o: any, k, v) => { o[k] = v; return true } })
  HTMLCanvasElement.prototype.getContext = () => ctx
  HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,AA=='
})
// @ts-ignore: three comes without types
import * as T from 'three'
// @ts-ignore: plain JS game module
import { arm, pieces, partsOf } from '../../sever/gunparts.js'
// @ts-ignore: plain JS game module
import { MISFITS, band, fewer, flowing, forge, girdle, loft, ruler, shaft, skin, weld, within } from '../../sever/gunforge.js'
// @ts-ignore: plain JS game module
import { HOLD } from '../../sever/gunmoves.js'
// @ts-ignore: plain JS game module
import { small } from '../../sever/models.js'
// @ts-ignore: plain JS game module
import { PARTS } from '../../sever/table.js'
// @ts-ignore: plain JS game module
import { sizeOf } from '../../sever/inhand.js'
// @ts-ignore: plain JS game module
import { RELIEF, STUFF, TONE, aged, grains, gunmetal } from '../../sever/gunmetal.js'
// @ts-ignore: plain JS game module
import { SEATS, eyeOf } from '../../sever/gunextras.js'
// @ts-ignore: plain JS game module
import { MEASURES, Y, Z } from '../../sever/gunpistol.js'
// @ts-ignore: plain JS game module
import { FITS } from '../../sever/gunmods.js'
// @ts-ignore: plain JS game module
import { weld as onto } from '../../sever/mounts.js'

// All of them. The carbine is made by nobody, and what he has nailed together has no place for anything.
const ALL = ['zipgun', 'pistol', 'shotgun', 'rifle', 'crossbow', 'smg', 'carbine', 'minigun']
const many = (g: any) => { let n = 0; g.traverse((m: any) => { if (m.isMesh) n += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3 }); return n }
const boxOf = (kit: any) => { const b = new T.Box3(); for (const g of Object.values(kit.parts).flat() as any[]) { g.computeBoundingBox(); b.union(g.boundingBox) } return b }
const light = (hex: number) => { const c = new T.Color(hex); return Math.max(c.r, c.g, c.b) }

// The first drawing of a weapon is real work, and the machine for the checks is a slow one.
vi.setConfig({ testTimeout: 30000 })

describe('Sever: what weapons are made of', () => {
  it('is one material for all of them, so that a weapon is one thing to draw, two with a light on it', () => {
    for (const k of ALL) {
      const near = arm(k).mesh().levels[0].object, stuff = new Set<any>()
      near.traverse((m: any) => m.isMesh && stuff.add(m.material))
      expect([...stuff].filter((m) => m !== gunmetal() && m.type !== 'MeshBasicMaterial'), k).toEqual([])
      expect(stuff.size, k).toBeLessThanOrEqual(2)
    }
    expect(gunmetal()).toBe(gunmetal())
    // Who lets a part fade makes himself a copy, and it is of the same stuff.
    const copy = gunmetal().clone()
    expect([copy === gunmetal(), copy.onBeforeCompile === gunmetal().onBeforeCompile, copy.customProgramCacheKey()]).toEqual([false, true, 'arms'])
  })
  it('says at every corner what it is, how it is worked, how much it is rubbed and how dirty it is', () => {
    for (const k of ALL) for (const id of partsOf(k)) {
      const { main, more } = pieces(k, id)
      for (const kit of [main, ...more.map((m: any) => m.kit)]) for (const g of kit.parts.arms || []) {
        const { skin, color, uv, position } = g.attributes
        expect([skin.count, color.count, uv.count], k + ' ' + id).toEqual(Array(3).fill(position.count))
        for (let i = 0; i < skin.count; i += 3) { const a = skin.array[i * 4], b = skin.array[i * 4 + 1]; if (!(a < Object.keys(STUFF).length && b < Object.keys(RELIEF).length)) expect.fail(k + ' ' + id + ': ' + a + ' ' + b) }
        for (const v of position.array) if (!Number.isFinite(v)) expect.fail(k + ' ' + id + ' has a corner nowhere')
      }
    }
  })
  it('makes dark steel and oiled wood out of the old colours, never the light grey and the orange of a toy', () => {
    for (const hex of [0x434e55, 0x7e8d95, 0x5c6a72, 0x4e5b63, 0x6b767d]) { const [what, c] = aged('shiny', hex); expect(what, hex.toString(16)).toBe('steel'); expect(light(c), hex.toString(16)).toBeLessThan(0.07) }
    for (const hex of [0x7d5a3c, 0x8a6240, 0xa27850, 0xb58a5a]) { const [what, c] = aged('wood', hex); expect(what).toBe('oiled'); expect(light(c), hex.toString(16)).toBeLessThan(0.06) }
    expect(aged('shiny', 0xb9c5ca)[0]).toBe('bare')
    expect(aged('shiny', 0xcf9a45)[0]).toBe('brass')
    for (const k of ['black', 'graphite', 'slate', 'dark']) expect(light((TONE as any)[k]), k).toBeLessThan(0.07)
  })
  // The drawings measure while they are being loaded, and the brush, the drawings and the list of guns know each other: the workshop could not be opened when the brush came first.
  it.each(['gunforge', 'gunpistol', 'gunsmg', 'gunshotgun', 'gunrifle', 'guncrossbow', 'guncarbine', 'gunzip', 'gunmini', 'gunextras', 'gunparts', 'bladeforge', 'bladeaxe', 'bladeknife', 'blademachete', 'bladebat', 'blades', 'heldtools', 'gunrough', 'finds', 'bladecrowbar', 'bladesledge', 'bladespear', 'bladesaw'])('can be loaded whichever comes first: %s', async (first) => {
    vi.resetModules()
    await import(`../../sever/${first}.js`)
    const { arm: again } = await import('../../sever/gunparts.js' as string)
    for (const k of ['pistol', 'smg', 'crossbow']) expect(again(k).mesh()).toBeTruthy()
  })
  it('has a grain in which every shade is as frequent as every other one, the same every time', () => {
    const a = grains(64), b = grains(64)
    expect(a).toEqual(b)
    const mean = (c: number) => { let s = 0; for (let i = c; i < a.length; i += 4) s += a[i]; return s / (a.length / 4) / 255 }
    for (const c of [0, 1]) expect(mean(c)).toBeCloseTo(0.5, 1)
  })
})

describe('Sever: the brush for weapons', () => {
  const flat = (l: any[]) => { let a = 0; for (const [h] of l) for (let i = 0; i < h.pos.length; i += 9) { const [x1, y1, z1, , y2, z2, , y3, z3] = h.pos.slice(i, i + 9); if (h.nor[i] < -0.99 && h.nor[i + 3] < -0.99 && h.nor[i + 6] < -0.99) a += Math.abs((y2 - y1) * (z3 - z1) - (y3 - y1) * (z2 - z1)) / 2; void x1 } return a }
  const plate = [[0, 0], [0.3, 0], [0.3, 0.1], [0, 0.1]]
  it('cuts holes and pockets, and notes what does not fit', () => {
    MISFITS.length = 0
    const whole = flat(forge(plate, 0.04, {})), holed = flat(forge(plate, 0.04, { hole: [[[0.1, 0.03], [0.2, 0.03], [0.2, 0.07], [0.1, 0.07]]] }))
    expect(whole - holed).toBeGreaterThan(0.0039)
    expect(MISFITS.length).toBe(0)
    // The floor of a pocket is as large as its mouth, only deeper.
    const deep = forge(plate, 0.04, { pocket: [{ pts: [[0.1, 0.03], [0.2, 0.03], [0.2, 0.07], [0.1, 0.07]], deep: 0.01, side: -1 }] })[0][0]
    expect(Math.min(...deep.pos.filter((_: number, i: number) => i % 3 === 0))).toBeCloseTo(-0.02, 6)
    expect(deep.pos.some((v: number, i: number) => i % 3 === 0 && Math.abs(v + 0.01) < 1e-9)).toBe(true)
    forge(plate, 0.04, { pocket: [[[0.28, 0.03], [0.34, 0.03], [0.34, 0.07], [0.28, 0.07]]] })
    expect(MISFITS.length).toBeGreaterThan(0)
    MISFITS.length = 0
  })
  it('breaks every edge, however narrow the piece and however round its corners', () => {
    for (const r of [0, 0.01, 0.05]) for (const bevel of [0.002, 0.02, 0.06]) { MISFITS.length = 0; forge(plate.map(([a, b]) => [a, b, r]), 0.05, { bevel, steps: 3 }); expect(MISFITS.length, r + ' ' + bevel).toBe(0) }
  })
  it('lays a field into an outline so that it stays inside, and measures with a ruler', () => {
    const f = within([[0, 0, 0.01], [0.1, 0, 0.01], [0.06, 0.2, 0.01], [-0.04, 0.2, 0.01]], 0.015, 0.05, 0.15)
    for (const [, b] of f) { expect(b).toBeGreaterThan(0.0499); expect(b).toBeLessThan(0.1501) }
    const { Y: y, Z: z, mm } = ruler(0.002, 1, 2)
    expect([y(10), z(10), mm([[10, 10, 1, 2]])[0]]).toEqual([1.02, 2.02, [1.02, 2.02, 0.002, 0.004]])
  })
  it('has cut everything in the weapons that have been drawn anew, and in all that one puts on them', () => {
    MISFITS.length = 0
    for (const k of ALL) { arm(k); for (const id of partsOf(k)) pieces(k, id); for (const id of FITS[k] || []) arm(k + '+' + id); expect(MISFITS.map((m: any) => m.line?.[0] || m[0]), k).toEqual([]) }
  })
})

describe('Sever: what is carved, sewn and wound', () => {
  const near = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]))
  // Every corner looks away from the line that goes through the middle of the thing.
  const outwards = (g: any, mid: (p: number[]) => number[]) => { const { position: p, normal: n } = g.attributes; let bad = 0; for (let i = 0; i < p.count; i++) { const at = [p.getX(i), p.getY(i), p.getZ(i)], m = mid(at); if (Math.abs(n.getY(i)) < 0.7 && (at[0] - m[0]) * n.getX(i) + (at[2] - m[2]) * n.getZ(i) < -1e-6) bad++ } return bad }
  const STOCK = [[0, 0, 0.06, 0.02, 2.6], [0.1, 0.01, 0.07, 0.018, 2.4], [0.3, 0.02, 0.16, 0.022, 3]]
  it('lays a skin over rings that is closed and looks outwards, whichever way they have been told', () => {
    const rings = loft(STOCK, 16).rings(0, 0.3, 8)
    for (const list of [rings, [...rings].reverse(), rings.map((r: number[][]) => [...r].reverse())]) {
      const g = skin(list), at = loft(STOCK, 16)
      expect(outwards(g, ([, y]) => { const [a, b] = at.at(y); return [0, y, (a + b) / 2] })).toBe(0)
      // Both ends are closed: as much of it looks forward as back.
      const { position: p, normal: n } = g.attributes; let sum = 0
      for (let i = 0; i < p.count; i += 3) { const [a, b, c] = [0, 1, 2].map((j) => [p.getX(i + j), p.getY(i + j), p.getZ(i + j)]), u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]); sum += u[2] * w[0] - u[0] * w[2]; void n }
      expect(Math.abs(sum)).toBeLessThan(1e-6)
    }
  })
  it('lets a stock flow from cut to cut without ever swinging farther than they are', () => {
    const l = loft(STOCK, 16)
    for (let i = 0; i <= 60; i++) { const y = (0.3 * i) / 60, j = y < 0.1 ? 0 : 1, at = l.at(y); for (const c of [0, 1, 2]) { const [a, b] = [STOCK[j][c + 1], STOCK[j + 1][c + 1]]; expect(at[c]).toBeGreaterThan(Math.min(a, b) - 1e-9); expect(at[c]).toBeLessThan(Math.max(a, b) + 1e-9) } }
    // It begins below, and a thicker one lies around a thinner one.
    const [inner, outer] = [l.ring(0.2), l.ring(0.2, 0.01)]
    expect(inner[0][2]).toBeGreaterThan(Math.max(...inner.slice(3, 13).map((q: number[]) => q[2])))
    for (const [i, q] of inner.entries()) expect(Math.hypot(outer[i][0], outer[i][2] - 0.07)).toBeGreaterThan(Math.hypot(q[0], q[2] - 0.07))
  })
  it('pulls a band tight around whatever lies in it, and has fewer ribs for far away', () => {
    const shape = [[-0.03, 0, 0], [0.03, 0, 0.01], [0, 0, -0.05], [0.01, 0, -0.02]], ring = girdle([shape], 0.004, 40)
    for (const [x, , z] of shape) { let inside = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if (ring[i][2] > z !== ring[j][2] > z && x < ((ring[j][0] - ring[i][0]) * (z - ring[i][2])) / (ring[j][2] - ring[i][2]) + ring[i][0]) inside = !inside; expect(inside, x + ' ' + z).toBe(true) }
    for (const q of ring) expect(Math.min(...shape.map((v) => near(v, q)))).toBeLessThan(0.05)
    const rings = loft(STOCK, 24).rings(0, 0.3, 30), few = fewer(rings, 0.006, { most: 8 })
    expect([few[0].length > 4, few[0].length < 9, few.length < 14, near(few[0][0], rings[0][0]), near(few.at(-1)[0], rings.at(-1)[0])]).toEqual([true, true, true, 0, 0])
    // Nothing of it stands out by more than it may, and what lies over something else covers it.
    const fine = fewer(rings, 0.001), wide = fewer(rings, 0.001, { over: true }), full = fewer(rings.map((pts: number[][]) => ({ pts, rub: pts.map((_, i) => i), dirt: 0.5 })), 0.001, { full: true })
    expect([fine.length < 12, fine[0].length < 20, wide[0].every((q: number[], i: number) => Math.hypot(q[0], q[2] - 0.03) > Math.hypot(fine[0][i][0], fine[0][i][2] - 0.03)), full[0].pts.length === full[0].rub.length, full[0].dirt]).toEqual([true, true, true, true, 0.5])
  })
  it('leads something round along any line, and a strap along a soft one', () => {
    for (const to of [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0.3, -0.5, 0.8]]) for (const [i, { pts }] of shaft([0, 0, 0], to, [[0.01, 0], [0.02, 0.1]], 9).entries()) { const l = Math.hypot(...to); for (const q of pts) { const d = (q[0] * to[0] + q[1] * to[1] + q[2] * to[2]) / l; expect(d).toBeCloseTo(i * 0.1, 9); expect(Math.sqrt(Math.max(0, near(q, [0, 0, 0]) ** 2 - d * d))).toBeCloseTo(0.01 + i * 0.01, 9) } }
    const line = flowing([[0, 0, 0], [0, 0.1, 0.05], [0, 0.2, 0]], 5)
    expect([line.length, near(line[5], [0, 0.1, 0.05]) < 1e-9, near(line[10], [0, 0.2, 0]) < 1e-9]).toEqual([11, true, true])
    for (const [i, ring] of band(line, 0.02, 0.002).entries()) { expect(Math.max(...ring.map((q: number[]) => q[0])) - Math.min(...ring.map((q: number[]) => q[0]))).toBeCloseTo(0.02, 9); for (const q of ring) expect(near(q, line[i])).toBeLessThan(0.0102) }
  })
})

describe('Sever: near and far', () => {
  it('has few corners as soon as it is far away, and not too many near by', () => {
    for (const k of ALL) {
      const g = arm(k).mesh(), [near, far] = g.levels.map((l: any) => many(l.object))
      expect(g.isLOD, k).toBe(true)
      // His phone has to draw all of it again for every shadow: these numbers are a promise, whoever draws a weapon anew keeps to them.
      expect(near, k).toBeLessThanOrEqual(9000)
      expect(far, k).toBeLessThanOrEqual(['pistol', 'zipgun'].includes(k) ? 750 : 1500)
      // In the yard the camera is farther away than that, on the road and at the bench it is nearer.
      expect(g.levels[1].distance).toBe(11)
      // It is the same thing: as long, as high.
      const [a, b] = g.levels.map((l: any) => new T.Box3().setFromObject(l.object, true).getSize(new T.Vector3()))
      expect(Math.abs(a.y - b.y), k + ' long').toBeLessThan(a.y * 0.06)
      expect(Math.abs(a.z - b.z), k + ' high').toBeLessThan(a.z * 0.12)
    }
  })
  it('stays below that with everything on it as well, and hangs on him, lies in a boot and is in the hands of others with few corners only', () => {
    for (const k of ALL) for (const id of FITS[k] || []) {
      const [a, b] = [k, k + '+' + id].map((look) => [many(arm(look).mesh().levels[0].object), many(arm(look).small())]), gone = id === 'bigmag' ? 0 : 1
      expect(b[0], k + ' ' + id).toBeLessThan(a[0] + 2400); expect(b[1], k + ' ' + id).toBeLessThan(a[1] + 220); expect(gone ? b[0] > a[0] : true, k + ' ' + id).toBe(true)
    }
    for (const look of [...ALL, 'smg+silencer+laser+bigmag', 'rifle+silencer+laser+bigmag']) { const g = new T.Group(), m = small(look, g); expect([m.isLOD === true, g.children.length, many(g) <= 2500], look).toEqual([false, 1, true]) }
  })
  it('keeps every corner once, and nothing of it is lost', () => {
    for (const k of ALL) {
      const { geometry: g } = arm(k).mesh().levels[0].object.children[0], n = g.index.count
      expect(g.attributes.position.count, k).toBeLessThan(n * 0.62)
      for (const a of Object.values(g.attributes) as any[]) expect(a.count, k).toBe(g.attributes.position.count)
      expect(Math.max(...Array.from({ length: 400 }, (_, i) => g.index.getX(Math.floor((i / 400) * n)))), k).toBeLessThan(g.attributes.position.count)
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0], 3))
    const w = weld(g)
    expect([w.attributes.position.count, [...w.index.array]]).toEqual([4, [0, 1, 2, 0, 2, 3]])
  })
  it('is welded onto him for the road: once, with few corners, and it still knows what it is made of', () => {
    const hip = new T.Group(), gun = arm('smg+laser').mesh(hip), few = many(gun.levels[1].object), to = new T.Group()
    onto([hip], [hip], to)
    expect(to.children.reduce((n: number, m: any) => n + m.geometry.attributes.position.count / 3, 0)).toBe(few)
    const steel = to.children.find((m: any) => m.material === gunmetal()) as any, { skin, position } = steel.geometry.attributes
    expect([skin.count, skin.itemSize]).toEqual([position.count, 4])
    expect(new Set(Array.from({ length: skin.count }, (_, i) => skin.getX(i))).size, 'steel, wood, rubber and more').toBeGreaterThan(3)
    // Nothing of it hangs there a second time.
    expect(many(hip)).toBe(0)
  })
  it('is forged once and copied from then on: each has corners of its own', () => {
    const a = arm('pistol').mesh(), b = arm('pistol').mesh(), one = (g: any) => g.levels[0].object.children[0].geometry
    expect(one(a)).not.toBe(one(b))
    one(a).attributes.position.array[0] = 99
    expect(one(b).attributes.position.array[0]).not.toBe(99)
    expect(one(arm('pistol').mesh()).attributes.position.array[0]).not.toBe(99)
  })
})

describe('Sever: the pistol', () => {
  const { M, long, high, slide } = MEASURES, part = (id: string) => boxOf(pieces('pistol', id).main)
  it('has the measures of the real one: 186 long, 138 high with the magazine, the slide 22 above the seam, 30 wide', () => {
    const s = part('slide'), whole = new T.Box3()
    for (const id of partsOf('pistol')) whole.union(part(id))
    expect((s.max.y - s.min.y) / M).toBeGreaterThan(184)
    expect((s.max.y - s.min.y) / M).toBeLessThan(189)
    expect([long / M, Math.round(slide / M)]).toEqual([186, 24])
    expect((whole.max.z - whole.min.z) / M).toBeGreaterThan(136)
    expect((whole.max.z - whole.min.z) / M).toBeLessThan(143)
    expect(high / M).toBeCloseTo(139.2, 5)
    expect((whole.max.x - whole.min.x) / M).toBeLessThan(33)
  })
  it('has a slide that is cut off straight behind: nothing above the seam stands out behind it', () => {
    const back = part('slide').min.y
    for (const id of ['grip', 'barrel', 'latch', 'mag']) for (const g of pieces('pistol', id).main.parts.arms) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) < Z(23) && p.getY(i) < back - 0.001) expect.fail(id + ' stands out behind the slide') }
  })
  it('has a grip that leans by 22 degrees, and its heel stands farther back than the slide', () => {
    // Where its front edge is at so many millimetres below the barrel, wherever its corners are.
    const g = pieces('pistol', 'grip').main.parts.arms[0], p = g.attributes.position, front = (b: number) => { let y = -9; for (let t = 0; t < p.count; t += 3) for (let j = 0; j < 3; j++) { const u = t + j, v = t + ((j + 1) % 3), a = p.getZ(u) - Z(b), c = p.getZ(v) - Z(b); if (a * c <= 0 && a !== c) y = Math.max(y, p.getY(u) + ((p.getY(v) - p.getY(u)) * a) / (a - c)) } return y }
    expect((Math.atan2(front(66) - front(120), Z(120) - Z(66)) * 180) / Math.PI).toBeGreaterThan(18)
    expect((Math.atan2(front(66) - front(120), Z(120) - Z(66)) * 180) / Math.PI).toBeLessThan(26)
    expect(part('grip').min.y).toBeLessThan(part('slide').min.y)
  })
  it('carries nobody\'s name: only words of our own are stamped on it', () => {
    const words: string[] = []
    const spy: any = new Proxy({}, { get: (_, w) => (...a: any[]) => { if (w === 'stamp') words.push(a[0]); return spy } })
    for (const id of partsOf('pistol')) (pieces as any) && import('../../sever/gunparts.js' as any).then((m: any) => m.partOf('pistol', id).draw(spy))
    return Promise.resolve().then(() => new Promise((r) => setTimeout(r, 20))).then(() => { expect(words.length).toBeGreaterThan(0); for (const w of words) expect(['СЕВЕР', '9-12', 'ТИХО']).toContain(w) })
  })
})

describe('Sever: his other weapons', () => {
  it('carry nobody\'s name: only words of our own are stamped on them', async () => {
    const words = new Set<string>(), spy: any = new Proxy({}, { get: (_, w) => (w === 'then' ? undefined : (...a: any[]) => { if (w === 'stamp') words.add(a[0]); return spy }) }), { partOf } = await import('../../sever/gunparts.js' as string)
    for (const k of ALL) for (const id of partsOf(k)) partOf(k, id).draw(spy)
    expect([...words].sort()).toEqual(['30', '9-12', 'БЕРЛОГА 12', 'ДОМОЙ', 'ЛЕНТА 500', 'МОЛОТИЛКА', 'НЕ ТРЯСТИ', 'РУБЕЖ 2208', 'СЕВЕР', 'СТУЖА 7', 'ТЕТЕРЕВ', 'ШЕПОТ'])
  })
  it('have the length that fits him, and the quiet carbine, which nobody can make, has a bolt and a magazine as well', () => {
    // Metres, from one end to the other, at the size they have on him.
    for (const [k, a, b] of [['shotgun', 0.95, 1.08], ['rifle', 1.05, 1.2], ['crossbow', 0.8, 0.95], ['carbine', 0.95, 1.1], ['zipgun', 0.4, 0.5], ['minigun', 1.05, 1.2]] as [string, number, number][]) { const l = new T.Box3().setFromObject(arm(k).mesh().levels[0].object, true).getSize(new T.Vector3()).y * sizeOf(k); expect([l > a, l < b], k + ' ' + l).toEqual([true, true]) }
    expect([PARTS.carbine, ['bolt', 'mag'].every((id) => partsOf('carbine').includes(id))]).toEqual([undefined, true])
  })
  it('have their grips, magazines, bolts and mouths where his hands look for them', () => {
    for (const k of ALL) {
      const { geometry } = arm(k).mesh().levels[0].object.children[0], p = geometry.attributes.position, box = new T.Box3().setFromBufferAttribute(p), h = HOLD[k]
      // How near the steel comes to such a place: a palm is not thicker than that.
      for (const [name, far] of [['grip', 0.045], ['fore', 0.05], ['mag', 0.06], ['bolt', 0.05], ['mid', 0.05], ['breech', 0.07], ['rear', 0.05]] as [string, number][]) {
        if (!h[name]) continue
        const [y, z, x] = h[name]; let d = 9
        for (let i = 0; i < p.count; i++) d = Math.min(d, Math.hypot(p.getX(i) - x, p.getY(i) - y, p.getZ(i) - z))
        // Within a part one may be far from every corner of it: then it is enough to be inside of it.
        if (d >= far) { let lo = 9, hi = -9; for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - y) < 0.05) { lo = Math.min(lo, p.getZ(i)); hi = Math.max(hi, p.getZ(i)) } if (z > lo && z < hi && name === 'grip') d = 0 }
        expect(d, k + ' ' + name).toBeLessThan(far)
      }
      if (h.butt) expect(Math.abs(h.butt[0] - box.min.y), k + ' butt').toBeLessThan(0.02)
      if (k !== 'crossbow') expect(Math.abs(h.mouth[0] - box.max.y), k + ' mouth').toBeLessThan(0.008)
    }
  })
})

describe('Sever: what one puts on them sits where it belongs', () => {
  it('begins at the mouth of the barrel, hangs under the rail, and the red light comes out in front', () => {
    for (const k of Object.keys(SEATS)) {
      const seat = SEATS[k], plain = new T.Box3().setFromObject(arm(k).mesh().levels[0].object, true)
      // The crossbow has no mouth.
      if (seat.muzzle) expect(Math.abs(seat.muzzle[0][0] - boxOf(pieces(k, k === 'shotgun' ? 'barrels' : 'barrel').main).max.y), k + ' muzzle').toBeLessThan(0.004)
      for (const id of FITS[k]) {
        const g = new T.Box3().setFromObject(arm(k + '+' + id).mesh().levels[0].object, true)
        if (['silencer', 'longbarrel'].includes(id)) expect(g.max.y, k + ' ' + id).toBeGreaterThan(plain.max.y + 0.1)
        if (id === 'bigmag') expect(g.max.z, k).toBeGreaterThan(plain.max.z + 0.04)
      }
      const [along, down] = eyeOf(k)
      expect(along, k).toBeGreaterThan(seat.rail[0] + 0.1)
      expect(down, k).toBeGreaterThan(seat.rail[1])
    }
    // The square light of the pistol fills the place before the guard and ends with the slide.
    expect(eyeOf('pistol')[0]).toBeCloseTo(Y(184), 6)
  })
  it('shows a part as it is on this very gun', () => {
    const size = (look: string) => boxOf(arm(look)).getSize(new T.Vector3())
    expect(size('silencer').y).not.toBeCloseTo(size('silencer@pistol').y, 3)
    expect(size('bigmag@pistol').z).toBeGreaterThan(0.3)
  })
})
