// His phone has to draw all of it sixty times a second. «Надо оптимизировать, меньше полигонов на моделях»: so many triangles a thing may have in the world, and so many a place, and no
// more. What he turns before his eyes in a window keeps all of its corners.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import * as T from 'three'

vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
})
// @ts-ignore: plain JS game module
import { Batch } from '../../sever/batch.js'
// @ts-ignore: plain JS game module
import { car } from '../../sever/car.js'
// @ts-ignore: plain JS game module
import * as crowd from '../../sever/crowd3d.js'
// @ts-ignore: plain JS game module
import { KINDS } from '../../sever/crowdkinds.js'
// @ts-ignore: plain JS game module
import { living } from '../../sever/folk3d.js'
// @ts-ignore: plain JS game module
import { createHerd } from '../../sever/herd.js'
// @ts-ignore: plain JS game module
import { fresh } from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { blade, lend, nearby, whole } from '../../sever/lawn.js'
// @ts-ignore: plain JS game module
import { FACES, Kit, ball, infected, item, reseed, scenery, survivor, tree } from '../../sever/models.js'
// @ts-ignore: plain JS game module
import { YARD } from '../../sever/outdoor.js'
// @ts-ignore: plain JS game module
import * as people from '../../sever/people3d.js'
// @ts-ignore: plain JS game module
import { PROPS } from '../../sever/props.js'
// @ts-ignore: plain JS game module
import { around, plainer, slim, spare, sparely } from '../../sever/spare.js'
// @ts-ignore: plain JS game module
import { createWorld } from '../../sever/world.js'

const GAME = resolve(process.cwd(), 'sever') + '/', many = (g: any) => Math.round(Math.min(g.index ? g.index.count : g.attributes.position.count, g.drawRange.count) / 3), box = (g: any) => { g.computeBoundingBox(); return g.boundingBox }
const all = (o: any) => { let n = 0; o.traverse((m: any) => { if (m.isMesh) n += many(m.geometry) * (m.isInstancedMesh ? m.count : 1) }); return n }

describe('Sever: as few corners as the camera needs', () => {
  it('a round thing gets as many corners as it is large, and keeps its outline', () => {
    expect([0.03, 0.1, 0.25, 0.5, 1].map(around)).toEqual([4, 6, 8, 12, 16])
    // No side of it cuts off more than two centimetres and a half.
    for (let r = 0.03; r < 2.4; r += 0.07) expect(r * (1 - Math.cos(Math.PI / around(r))), 'radius ' + r).toBeLessThan(0.025)
    for (const [name, g, size] of [['ball', new T.SphereGeometry(0.5, 24, 16), 0.4], ['barrel', new T.CylinderGeometry(0.36, 0.36, 1, 24), 1], ['hoop', new T.TorusGeometry(0.36, 0.05, 10, 30), 1], ['leg', new T.CapsuleGeometry(0.08, 0.4, 6, 16), 1], ['jug', new T.LatheGeometry([[0.01, 0], [0.2, 0], [0.25, 0.3], [0.249, 0.35], [0.1, 0.5]].map(([x, y]) => new T.Vector2(x, y)), 28), 1]] as [string, any, number][]) {
      const s = [size, size, size], few = slim(g, s), a = box(g), b = box(few)
      expect(many(few), name).toBeLessThan(many(g) * 0.5)
      for (const k of ['x', 'y', 'z']) for (const e of ['min', 'max']) expect(Math.abs(a[e][k] - b[e][k]) * size, name + k).toBeLessThan(0.022)
      for (const n of few.attributes.normal.array) expect(Number.isFinite(n)).toBe(true)
    }
  })
  it('finds a body again after it was turned and pushed, and leaves alone what was bent', () => {
    const g = new T.CylinderGeometry(0.1, 0.1, 2, 20).rotateZ(Math.PI / 2).translate(3, 1, 0), few = slim(g), { min, max } = box(few)
    expect(many(few)).toBeLessThan(30)
    expect([min.x, max.x].map((v) => +v.toFixed(2))).toEqual([2, 4])
    expect(Math.abs(max.y - 1.1)).toBeLessThan(0.02)
    const bent = new T.SphereGeometry(0.5, 16, 12)
    for (let i = 0; i < 30; i++) bent.attributes.position.setY(i * 3, 0.9)
    expect(slim(bent)).toBe(bent)
    expect(plainer([[0, 0], [0.5, 0.001], [1, 0], [1, 1]], 0.01)).toEqual([[0, 0], [1, 0], [1, 1]])
  })
  it('only what stands in the world is drawn like that: before his eyes everything keeps its corners', () => {
    const draw = () => new Kit().add('plain', ball, 0xffffff, [0, 0, 0], [0.1, 0.1, 0.1]).mesh(), tube = () => { const b = new Batch(); b.at(0, 0).cyl('plain', 0xffffff, 0, 0, 0, 0.1, 1, 12); return b.mesh() }
    expect([all(draw()), all(tube())]).toEqual([252, 36])
    const [a, b] = sparely(() => [all(draw()), all(tube())])
    expect([a <= 12, b <= 18, spare()]).toEqual([true, true, false])
    // His picture in the window is taken from the drawing with all of them.
    expect(all(item('barrel', true).mesh())).toBeGreaterThan(all(scenery('barrel')) * 2)
  })
  it('what is smaller than a hand or lies on the ground throws no shadow, and a car still leaves the drawing whole', () => {
    const b = new Batch(); b.shy = true; b.at(0, 0)
    b.box('plain', 1, 0, 0, 0, 1, 1, 1); const from = b.squares.get('0,0').solid.i
    b.box('plain', 1, 0, 0, 0, 0.1, 0.1, 0.1).box('plain', 1, 2, 0, 0, 1, 1, 1).box('plain', 1, 0, 0, 2, 2, 0.02, 2); const to = b.squares.get('0,0').solid.i, root = new T.Group()
    b.build(root)
    const m: any = root.children[0], g = m.geometry, { cast, where } = g.userData
    expect([cast, g.index.count]).toEqual([60, to])
    m.onBeforeShadow(null, m, null, null, g); expect(g.drawRange.count).toBe(60)
    m.onAfterShadow(null, m, null, null, g); expect(g.drawRange.count).toBe(Infinity)
    // The three things drawn last lie in two places now: together they are as much as before.
    const places = where(from, to)
    expect(places.reduce((n: number, [p, q]: [number, number]) => n + q - p, 0)).toBe(to - from)
    expect(places.every(([p, q]: [number, number]) => q > p && p >= from && q <= to)).toBe(true)
  })
  it('of the grass only what is near the picture is drawn, and nobody who borrows it misses a blade', () => {
    expect(blade().attributes.position.count).toBe(3)
    const n = 4000, turf = new T.InstancedMesh(blade(), new T.MeshBasicMaterial(), n), m = new T.Matrix4(), c = new T.Color()
    for (let i = 0; i < n; i++) { turf.setMatrixAt(i, m.makeTranslation((i % 80) - 40, 0, Math.floor(i / 50) - 40)); turf.setColorAt(i, c.setRGB(i / n, 0, 0)) }
    nearby(turf)
    const cam = new T.PerspectiveCamera(30, 2.17, 1, 90), look = (x: number, z: number) => { cam.position.set(x + 5.9, 13.6, z + 8.3); cam.lookAt(x, 0.7, z); cam.updateMatrixWorld(); turf.onBeforeRender(null, null, cam); turf.onAfterRender(); return turf.count }
    const few = look(0, 0), sight = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), p = new T.Vector3()
    expect([few > 200, few < n / 4]).toEqual([true, true])
    const here = new Set<string>(); for (let i = 0; i < few; i++) { turf.getMatrixAt(i, m); here.add(p.setFromMatrixPosition(m).toArray().join()) }
    for (let i = 0; i < n; i++) { p.set((i % 80) - 40, 0, Math.floor(i / 50) - 40); if (sight.containsPoint(p)) expect(here.has(p.toArray().join()), p.toArray().join()).toBe(true) }
    // One step further nothing is sorted anew, far away it is.
    const was = turf.instanceMatrix.version; look(0.3, 0); expect(turf.instanceMatrix.version).toBe(was); look(12, 9); expect(turf.instanceMatrix.version).toBeGreaterThan(was)
    expect(whole(turf).count).toBe(n)
    const other = lend(turf, new T.InstancedMesh(turf.geometry, turf.material, 1), 1600), gone = vi.fn(); other.addEventListener('dispose', gone)
    expect([other.count, other.instanceMatrix === whole(turf).instanceMatrix]).toEqual([1600, true])
    turf.dispose(); expect(gone).toHaveBeenCalledTimes(1)
  })
})

describe('Sever: what stands still is drawn together', () => {
  const stand = () => {
    const scene = new T.Scene(), root = new T.Group(), things: any[] = [], cam = new T.PerspectiveCamera(30, 2.17, 1, 90); scene.add(root)
    for (let i = 0; i < 12; i++) { const g = scenery(i % 3 ? 'bush' : 'rock'); g.position.set(i * 3 - 16, 0, (i % 4) * 2 - 3); g.rotation.y = i; g.scale.setScalar(0.9 + i * 0.02); root.add(g); things.push({ t: 'x', g }) }
    const far = scenery('bush'); far.position.set(60, 0, 60); root.add(far); things.push({ t: 'x', g: far })
    const look = (x = 0, z = 0) => { cam.position.set(x + 5.9, 13.6, z + 8.3); cam.lookAt(x, 0.7, z); cam.updateMatrixWorld(); scene.updateMatrixWorld(); herd.step(cam) }, herd = createHerd(scene, things)
    const meshes = (q: any) => { const l: any[] = []; q.traverse((m: any) => m.isMesh && l.push(m)); return l }, drawn = () => meshes(scene).filter((m) => m.visible && m.layers.mask), corners = (m: any) => Math.min(m.geometry.index.count, m.geometry.drawRange.count)
    return { scene, root, things, far, look, herd, meshes, drawn, corners }
  }
  it('few calls instead of many, with every corner where it was', () => {
    const { scene, things, far, look, herd, meshes, drawn, corners } = stand(), before = drawn().length
    look()
    const now = drawn()
    expect([before > 20, now.length <= 4, now.every((m) => m.name === 'herd')]).toEqual([true, true, true])
    // All that is near, and not what is far away.
    const near = things.filter((q) => q.g !== far).flatMap((q) => meshes(q.g)).reduce((n, m) => n + m.geometry.index.count, 0)
    expect(now.reduce((n, m) => n + corners(m), 0)).toBeGreaterThanOrEqual(near * 0.9); expect(now.reduce((n, m) => n + corners(m), 0)).toBeLessThan(near + 1)
    look(58, 58); expect(drawn().reduce((n, m) => n + corners(m), 0)).toBe(meshes(far).reduce((n, m) => n + m.geometry.index.count, 0)); look()
    // The corners of one of them, as it would be drawn by itself.
    const q = herd.groups.values().next().value.list[2], g = herd.groups.values().next().value, p = new T.Vector3(), o = new T.Vector3(), { position } = g.mesh.geometry.attributes
    for (let i = 0; i < 30; i += 7) { p.fromBufferAttribute(position, g.idx[q.from + i]); o.fromBufferAttribute(q.geo.attributes.position, q.geo.index.getX(i)).applyMatrix4(q.m.matrixWorld); expect(p.distanceTo(o)).toBeLessThan(1e-4) }
    herd.clear(); expect([meshes(scene).some((m) => m.name === 'herd'), drawn().length]).toEqual([false, before])
  })
  it('what is struck, fades or is taken away draws itself, and goes back when it is as it was', () => {
    const { things, look, meshes, drawn, root } = stand(); look(); const few = drawn().length, all = () => drawn().filter((m) => m.name === 'herd').reduce((n, m) => n + Math.min(m.geometry.index.count, m.geometry.drawRange.count), 0), was = all(), o = things[4].g, own = meshes(o).reduce((n, m) => n + m.geometry.index.count, 0)
    o.rotation.z = 0.1; look(); expect([drawn().length, all()]).toEqual([few + meshes(o).length, was - own])
    o.rotation.z = 0; look(); expect([drawn().length, all()]).toEqual([few, was])
    const m = meshes(o)[0], solid = m.material; m.material = solid.clone(); look(); expect(drawn()).toContain(m); m.material = solid; look(); expect(drawn()).not.toContain(m)
    o.visible = false; look(); expect(all()).toBe(was - own); o.visible = true; look(); expect(all()).toBe(was)
    root.remove(o); things.splice(4, 1); look(); expect(all()).toBe(was - own)
    // Something new has grown: it is drawn with the others as well.
    const g = scenery('bush'); g.position.set(2, 0, 2); root.add(g); things.push({ t: 'x', g }); look(); expect(drawn().every((m) => m.name === 'herd')).toBe(true); expect(all()).toBeGreaterThan(was - own)
  })
})

describe('Sever: so heavy a thing may be', () => {
  beforeAll(() => {
    const file = (f: string) => { const b = readFileSync(GAME + f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }, list = (f: string) => JSON.parse(readFileSync(GAME + f, 'utf8'))
    crowd.take(list('crowd.json'), file('crowd.bin'), {}); people.take(list('people.json'), file('people.bin'), {})
  })
  // A tree, a bush, a box or a barrel, a machine in the yard, what he rides, the car.
  it.each([['tree', 1200], ['birch', 1200], ['oak', 1200], ['bush', 400], ['rock', 400], ['ore', 400], ['coal', 400], ['copper', 400], ['crate', 150], ['barrel', 200], ['box', 700], ['chest', 750], ['gate', 800], ['fire', 800], ['stove', 500], ['well', 1200], ['saw', 500], ['bike', 2600], ['moto', 3000], ['wreck', 3000], ['pot', 1700], ['coop', 3000], ['booth', 2500], ['camp', 900], ['mine', 5000], ['garage', 4800], ['carbay', 6200], ['furnace', 2500], ['truck', 8000]] as [string, number][])('%s: no more than %i', (t, most) => {
    reseed(7)
    const g = ['tree', 'birch', 'oak'].includes(t) ? tree(1, t) : scenery(t, 1)
    expect(all(g)).toBeLessThanOrEqual(most)
    expect(all(g)).toBeGreaterThan(20)
  })
  it('«Гром» with everything that can be hung on it stays below eight thousand, and keeps all of it in the window', () => {
    const o = { rust: 0, kit: { ram: true, plates: true, spikes: true, rack: true, lamps: true, pipes: true }, bay: { v8: true, radiator: true, battery: true } }, far = sparely(() => car(o)), near = car(o), size = (q: any) => new T.Box3().setFromObject(q).getSize(new T.Vector3())
    expect([all(far) < 8000, all(near) > 20000]).toEqual([true, true])
    const a = size(far), b = size(near); for (const k of ['x', 'y', 'z']) expect(Math.abs(a[k] - b[k]), k).toBeLessThan(0.04)
    // Everything the rules take hold of is there as well.
    expect(Object.keys(far.userData)).toEqual(Object.keys(near.userData)); expect(far.userData.rims.length).toBe(4)
  })
  it('the dead: one of them 1,900 at most, a great one 2,500, and their faces as they were', () => {
    const big = ['tug', 'commandant', 'bloater', 'zero', 'storekeeper', 'spitter', 'riot', 'screamer']
    for (const k of Object.keys(KINDS)) for (let v = 0; v < 5; v++) { const n = all(sparely(() => infected(k, v)).g); expect(n, k + v).toBeLessThanOrEqual(big.includes(k) ? 2500 : 1900); expect(n, k + v).toBeLessThan(all(infected(k, v).g)) }
  })
  it('a figure throws the shadow of a plainer one, and is drawn whole again right after it', () => {
    const r = sparely(() => infected('walker', 0)), m = r.crowd, g = m.geometry, [own, dim] = g.userData.dim
    expect([g.drawRange.count, own + dim, dim < own * 0.55, dim > 300 * 3]).toEqual([own, g.index.count, true, true])
    m.onBeforeShadow(null, m, null, null, g); expect([g.drawRange.start, g.drawRange.count]).toEqual([own, dim])
    m.onAfterShadow(null, m, null, null, g); expect([g.drawRange.start, g.drawRange.count]).toEqual([0, own])
    // Before his eyes there is only the one with everything, and it throws its own.
    expect(infected('walker', 0).crowd.geometry.userData.dim).toBeUndefined()
  })
  it('those who live with him 2,100, he himself 3,200', () => {
    for (const k of Object.keys(FACES)) expect(all(sparely(() => living(FACES[k])).g), k).toBeLessThanOrEqual(2100)
    const s = { look: { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2 }, gear: { body: { k: 'armor' }, legs: { k: 'pads' }, feet: { k: 'berets' }, head: { k: 'helmet' }, back: { k: 'armypack' } } }
    expect(all(sparely(() => survivor(s)).g)).toBeLessThanOrEqual(3200)
    expect(all(survivor(s).g)).toBeGreaterThan(3500)
  })
  it('no thing of the big places is heavier than a car', () => {
    const W = { world: (x: number, z: number) => [x, z], post() {}, lamp() {}, lit() {}, part: () => 0, solids: [], seat() {}, put() {}, movers: [], stirs: [], floorAt: () => 0, roomAt: () => null, fire() {}, own: (o: any) => o, cover() {}, pool() {} }, heavy: string[] = []
    sparely(() => { for (const [k, l] of Object.entries({ ...PROPS, ...YARD }) as [string, any][]) { const b = new Batch(); b.at(0, 0); reseed(11); try { l[3](b, { n: 3 }, W) } catch { continue } let n = 0; for (const s of b.squares.values()) for (const q of Object.values(s) as any[]) if (q?.i) n += q.i / 3; if (n > 2000) heavy.push(k + ' ' + n) } })
    expect(heavy).toEqual([])
  })
})

describe('Sever: so heavy a place may be', () => {
  // As it is built, without who walks there: his yard at the beginning, the woods and mines, the towns and halls.
  it.each([[0, 120000], [1, 60000], [2, 50000], [3, 45000], [4, 190000], [5, 240000], [6, 180000], [7, 130000], [8, 200000], [9, 70000], [10, 55000], [11, 70000], [12, 140000]])('place %i: no more than %i', (zone, most) => {
    const root = new T.Group(); createWorld(root, Object.assign(fresh(), { zone }), true)
    expect(all(root)).toBeLessThan(most)
  })
})
