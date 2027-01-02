// @vitest-environment jsdom
// What weapons are made of and how they are drawn: gunmetal.js, gunforge.js, gunpistol.js, gunsmg.js, gunextras.js. One material for all of them, dark steel instead of grey bricks, nothing that could
// not be cut, a second drawing with few corners for far away, and a pistol that has the measures of the one it is meant to be. Whoever draws another weapon puts its name into DRAWN.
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
import { MISFITS, forge, ruler, weld, within } from '../../sever/gunforge.js'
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
  it.each(['gunforge', 'gunpistol', 'gunsmg', 'gunshotgun', 'gunrifle', 'guncrossbow', 'guncarbine', 'gunzip', 'gunmini', 'gunextras', 'gunparts'])('can be loaded whichever comes first: %s', async (first) => {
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

describe('Sever: near and far', () => {
  it('has few corners as soon as it is far away, and not too many near by', () => {
    for (const k of ALL) {
      const g = arm(k).mesh(), [near, far] = g.levels.map((l: any) => many(l.object))
      expect(g.isLOD, k).toBe(true)
      expect(near, k).toBeLessThan(30000)
      expect(far, k).toBeLessThan(near * 0.42)
      // In the yard the camera is farther away than that, on the road and at the bench it is nearer.
      expect(g.levels[1].distance).toBe(11)
      // It is the same thing: as long, as high.
      const [a, b] = g.levels.map((l: any) => new T.Box3().setFromObject(l.object, true).getSize(new T.Vector3()))
      expect(Math.abs(a.y - b.y), k + ' long').toBeLessThan(a.y * 0.06)
      expect(Math.abs(a.z - b.z), k + ' high').toBeLessThan(a.z * 0.12)
    }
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
    const g = pieces('pistol', 'grip').main.parts.arms[0], p = g.attributes.position, front = (b: number) => { let y = -9; for (let i = 0; i < p.count; i++) if (Math.abs(p.getZ(i) - Z(b)) < 3 * M) y = Math.max(y, p.getY(i)); return y }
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
