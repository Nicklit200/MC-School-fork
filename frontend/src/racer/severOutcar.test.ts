// «Гром» on the road as one sees it from behind: how large it is, how it leans, turns over and is worn down, where he shoots, and that all of it is given back.
// @ts-ignore: three comes without types here
import { PerspectiveCamera, Vector3 } from 'three'
import { beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { U } from '../../sever/batch.js'
// @ts-ignore: plain JS game module
import { MID, SLOTS } from '../../sever/boarders.js'
// @ts-ignore: plain JS game module
import { VIEW, createFollow } from '../../sever/follow.js'
// @ts-ignore: plain JS game module
import { SCARS, shape } from '../../sever/grom.js'
// @ts-ignore: plain JS game module
import { poolAt } from '../../sever/highway.js'
// @ts-ignore: plain JS game module
import { dispose, survivor } from '../../sever/models.js'
// @ts-ignore: plain JS game module
import { FRONT, createOutcar } from '../../sever/outcar.js'
// @ts-ignore: plain JS game module
import { break8 } from '../../sever/ramming.js'
// @ts-ignore: plain JS game module
import { ROADS, startRun } from '../../sever/roads.js'

vi.setConfig({ testTimeout: 60000 })
// There is no picture in these tests: a canvas that accepts everything is enough.
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
})

const DT = 1 / 60, WIDE = 852 / 393, camera = () => new PerspectiveCamera(58, WIDE, 0.06, 150)
const grom = { on: { v8: 1, bigwheel: 1, radiator: 1, gearbox: 1, pump: 1, battery: 1 }, hp: 100, kit: {}, paint: 0, plans: [], tank: 2, left: 0, had: {} }
// The car on an empty road. Each step of the clock only moves it on, the rules are tested elsewhere.
const ride = ({ hp = 100, kit = {}, ...more }: any = {}) => {
  const run = Object.assign(startRun({}, ROADS.hospital, false, 7, { by: 'grom', car: { hp, kit } }) as any, { foes: [], near: [], things: [], m: 200, pace: 1 }), cam = camera(), play = vi.fn(), look = shape({ grom: { ...grom, kit } })
  const car = createOutcar({ figure: null, look, kit, play, tar: true, edge: 6, ...more })
  const go = (sec: number) => { for (let t = 0; t < sec; t += DT) { if (run.wreck) run.wreck.t += DT; else run.m += run.feel.speed * run.pace * DT; car.move(run, DT, cam) } car.all.updateMatrixWorld(true) }
  go(0.1)
  const root = car.body.parent, at = (x: number, y: number, z: number) => root.localToWorld(new Vector3(x, y, z))
  return { run, cam, car, play, go, root, at, sounds: () => play.mock.calls.map((c) => c[0]) }
}
beforeEach(() => vi.spyOn(Math, 'random').mockImplementation((() => { let a = 5; return () => ((a = (a * 16807) % 2147483647) % 10000) / 10000 })()))

describe('the camera behind the car', () => {
  it('sees it as large as in his picture, with the edge of the world above it', () => {
    const cam = camera(), eye = createFollow('grom')
    for (let i = 0; i < 90; i++) eye.move(cam, { x: 0, z: 0 }, DT)
    cam.updateMatrixWorld(true)
    const y = (...p: [number, number, number]) => (1 - new Vector3(...p).project(cam).y) / 2, top = y(0, 0.9, -2.45), low = y(0.9, 0.42, 2.5)
    expect(low - top).toBeGreaterThan(0.27)
    expect(low - top).toBeLessThan(0.33)
    expect((low + top) / 2).toBeCloseTo(0.67, 1)
    expect(y(0, VIEW.grom.up, -1e5)).toBeCloseTo(0.22, 1)
    // What comes is seen from far away, above the car.
    for (const m of [12, 25, 50]) expect(y(0, 0, -m)).toBeLessThan(top)
  })

  it('keeps still for those whom it makes dizzy: it does not roll, not widen, and hardly shakes', () => {
    const most = (steady: boolean) => { const cam = camera(), eye = createFollow('grom', steady); let roll = 0, wide = 0, shake = 0; for (let i = 0; i < 120; i++) { eye.move(cam, { x: 0, z: 0, sway: 1, rush: 1, lean: 1, shake: 1 }, DT, i * DT); roll = Math.max(roll, Math.abs(cam.rotation.z)); wide = Math.max(wide, cam.fov - VIEW.grom.fov); shake = Math.max(shake, Math.abs(cam.position.y - VIEW.grom.up)) } return [roll, wide, shake] }
    const [still, free] = [most(true), most(false)]
    expect(still.slice(0, 2)).toEqual([0, 0])
    expect([free[0] > 0.05, free[1] > 5, still[2] < free[2] * 0.35]).toEqual([true, true, true])
  })

  it('has a hole wherever something would stand between it and the car', () => {
    const { run, cam } = ride()
    const [he, , , before] = U.focus.value
    expect([he.x, he.w > 2, Math.abs(he.z + run.m) < 3]).toEqual([run.x, true, true])
    expect([before.w > VIEW.grom.back * 0.5, before.z < cam.position.z]).toEqual([true, true])
  })

  it('leaves a tree whole that stands right on its way, and not one beside it', () => {
    const wide = (x: number, away = 20) => { const { run, go } = ride(); run.things = [{ k: 'tree', x: run.x + x, z: run.m + 15 + away, w: 0.3, d: 0.3, high: 6, hit: false }]; go(0.6); return U.focus.value[1].w }
    expect([wide(0) < 0.1, wide(1.2) < 0.1, wide(1.6) > 1.8, wide(0, 60) > 1.8]).toEqual([true, true, true, true])
  })
})

describe('the car on the road', () => {
  it('is drawn with few orders, its face only when one can see it, and nothing of it stays behind', () => {
    const { car, run, go, root } = ride({ kit: { ram: 1, plates: 1, rack: 1, spikes: 1, turbo: 1 } }), seen = () => { let n = 0; car.all.traverseVisible((o: any) => { if (o.isMesh && !(o.isInstancedMesh && !o.count)) n++ }); return n }
    const behind = seen()
    expect(behind).toBeLessThan(26)
    run.board = { on: { '-1': [], 1: [] }, tilt: 0.8 }
    go(1)
    expect(seen()).toBeGreaterThan(behind)
    const kept = new Set<any>()
    car.all.traverse((o: any) => { if (!o.isMesh) return; for (const q of [o.geometry, ...[o.material].flat()]) { kept.add(q); q.addEventListener('dispose', () => kept.delete(q)) } })
    car.clear(); dispose(car.all)
    // The paint and the iron belong to the car at home as well, and stay there for the next ride.
    expect([...kept].filter((q) => q.isBufferGeometry)).toEqual([])
    expect(root.parent).toBe(car.all)
  })

  it('leans to where they pull, lifts the wheels of the other side, and turns over on to its side', () => {
    for (const s of [-1, 1]) {
      const { run, go, at, root } = ride(), low = (x: number) => at(x, 0, 1.5).y
      // The driver sits on its left, and that is where its x grows to.
      run.board = { on: { '-1': [], 1: [] }, tilt: 0.3 * s }; go(1)
      expect(Math.abs(low(-s) - low(s))).toBeLessThan(0.03)
      run.board.tilt = 0.9 * s; go(1)
      expect(low(s) - low(-s)).toBeGreaterThan(0.25)
      expect(low(-s)).toBeGreaterThan(-0.06)
      run.wreck = { t: 0, tip: s }; run.pace = 0.4; go(break8.OUT)
      expect(root.rotation.z * s).toBeCloseTo(Math.PI / 2, 1)
      expect(at(-s, 0.6, 0).y).toBeLessThan(0.2)
      expect(at(s, 0.6, 0).y).toBeGreaterThan(1.7)
    }
  })

  it('shows one scar after the other while it happens, and the old ones without a word', () => {
    const { run, go, car, sounds } = ride(), paint = car.body.children.find((m: any) => m.name === 'paint').geometry.attributes.position, was = paint.array.slice(), told: any = {}
    for (const [least, k] of SCARS as [number, string][]) { run.car.hp = least + 1; go(0.2); const n = sounds().length; run.car.hp = least; go(0.2); told[k] = sounds().slice(n) }
    expect([told.crack, told.dent, told.drop, told.flat]).toEqual([['shatter'], ['dent'], ['shatter'], ['bang']])
    expect(paint.array.some((v: number, i: number) => Math.abs(v - was[i]) > 0.03)).toBe(true)
    // It sets out like this already: nothing breaks again.
    const old = ride({ hp: 18 })
    old.go(1)
    expect(old.sounds()).toEqual([])
  })

  it('boils over, stands there without its lamps, and is given back later', () => {
    const { run, go, car } = ride()
    run.car.hp = 0; run.wreck = { t: 0 }; run.pace = 0
    car.boil(); go(break8.OUT * 0.4)
    const thin = car.fog
    go(break8.OUT * 0.55)
    expect([thin < 0.2, car.fog > 0.9]).toEqual([true, true])
    car.leave()
    const where = car.body.parent.position.clone()
    for (let t = 0; t < 2; t += DT) car.stands(DT)
    expect(car.body.parent.position.equals(where)).toBe(true)
    car.clear()
  })

  it('brakes and rolls out when he is there, whatever the clock of the rules says', () => {
    const { run, go, root } = ride(), z = root.position.z
    run.state = 'done'
    const { m } = run
    for (let t = 0; t < 1.5; t += DT) { run.m = m; go(DT / 2) }
    const gone = z - root.position.z
    expect([gone > 2, gone < 14]).toEqual([true, true])
    for (let t = 0; t < 1; t += DT) { run.m = m; go(DT / 2) }
    expect(Math.abs(z - root.position.z - gone)).toBeLessThan(0.01)
  })

  it('has him at the wheel, and his shot leaves it through the window on the side of whoever hangs there', () => {
    const { run, car } = ride({ figure: () => survivor({ gear: {} }), gun: 'pistol' })
    for (const s of [-1, 1]) for (const slot of [0, 1, 2]) {
      const f: any = { board: 'on', side: s, slot, x: run.x + s * 1.02, z: run.m - MID + SLOTS[slot] }, from = new Vector3(), to = new Vector3()
      car.aim(f); car.move(run, DT, camera()); car.shot(f, from, true); car.muzzle(from, to)
      expect((from.x - run.x) * s).toBeGreaterThan(0.75)
      expect((from.x - run.x) * s).toBeLessThan(1.6)
      // To his chest, where he hangs.
      expect(Math.hypot(to.x - f.x, to.z + f.z)).toBeLessThan(0.35)
      expect(to.y).toBeGreaterThan(0.9)
    }
    expect(-run.m + FRONT).toBeCloseTo(car.body.parent.position.z, 1)
  })
})

describe('the water on the road', () => {
  it('stands where the shader draws it: some of it on every hundred metres, and most of the way is dry', () => {
    let wet = 0, n = 0
    for (let y = -300; y < 300; y += 1) for (let x = -6; x <= 6; x += 0.5) { const p = poolAt(x, y); expect(p).toBeGreaterThanOrEqual(0); expect(p).toBeLessThanOrEqual(1); wet += p > 0.5 ? 1 : 0; n++ }
    expect(wet / n).toBeGreaterThan(0.05)
    expect(wet / n).toBeLessThan(0.35)
    for (let from = -300; from < 300; from += 100) { let here = 0; for (let y = from; y < from + 100; y++) for (let x = -5; x <= 5; x++) here += poolAt(x, y) > 0.5 ? 1 : 0; expect(here, String(from)).toBeGreaterThan(0) }
    // Two places on the road to the hospital that have been looked at: the large puddle on the right 60 m after the start, and the dry lane beside it.
    expect([poolAt(4, 60 - 340) > 0.9, poolAt(-3, 60 - 340)]).toEqual([true, 0])
  })
})
