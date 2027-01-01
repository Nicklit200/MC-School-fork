// The ride from outside: the camera behind him and above him, he himself on his bicycle or his motorcycle, how he leans, shoots, binds his arm, goes
// down with it and gets up again. What happens is said by the rules, see severChase, here it has to be seen.
import { afterEach, describe, expect, it, vi } from 'vitest'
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
import { U } from '../../sever/batch.js'
// @ts-ignore: plain JS game module
import { createBehind } from '../../sever/behind.js'
// @ts-ignore: plain JS game module
import { THINGS } from '../../sever/crowd.js'
// @ts-ignore: plain JS game module
import { createFollow } from '../../sever/follow.js'
// @ts-ignore: plain JS game module
import { dispose, survivor } from '../../sever/models.js'
// @ts-ignore: plain JS game module
import { mount, moves, weld } from '../../sever/mounts.js'
// @ts-ignore: plain JS game module
import { ROADS, startRun } from '../../sever/roads.js'

const { abs, min, max } = Math, WIDE = 852 / 393, KIT = { ram: 1, plates: 1, lamp: 1, spikes: 1, bags: 1, turbo: 1 }
const camera = () => new T.PerspectiveCamera(65, WIDE, 0.04, 260)
// Where a place is in the picture: from the left and from the top, each from 0 to 1.
const seen = (cam: any, x: number, y: number, z: number) => { cam.updateMatrixWorld(); const v = new T.Vector3(x, y, z).project(cam); return [(v.x + 1) / 2, (1 - v.y) / 2] }
const at = (o: any, x = 0, y = 0, z = 0) => { o.updateWorldMatrix(true, false); return new T.Vector3(x, y, z).applyMatrix4(o.matrixWorld) }
const up = (o: any) => new T.Vector3(0, 1, 0).applyQuaternion(o.getWorldQuaternion(new T.Quaternion()))
// A ride without anybody, and he on it. go: so many seconds go by, and he rides on.
function ride(by = 'bike', more: object = {}) {
  const scene = new T.Scene(), cam = camera(), road = (ROADS as any)[by === 'bike' ? 'bor' : 'farm'], run = startRun({}, road, false, 5, { by, kit: by === 'moto' ? {} : null })
  Object.assign(run, { foes: [], near: [], things: [], m: 50 })
  const out = createBehind({ scene, soft: new T.Texture(), by, figure: () => survivor({ gear: {} }), ...more })
  let clock = 0
  const go = (sec: number, each: () => void = () => {}) => { for (let i = 0; i < Math.round(sec * 60); i++) { if (run.state === 'run' && !run.off) run.m += (run.feel.speed * run.pace) / 60; clock += 1 / 60; each(); out.move(run, 1 / 60, cam, -run.m - out.glide, clock, 0) } }
  go(0.5)
  return { scene, cam, run, out, go, ...out }
}
afterEach(() => { U.focus.value.forEach((v: any) => v.set(0, -99, 0, 0)); U.slim.value = 1 })

describe('Sever ride from outside: the camera', () => {
  it.each(['bike', 'moto'])('stands behind the %s and above it, sees him large, and far ahead', (by) => {
    const cam = camera()
    createFollow(by).move(cam, { x: 1, z: -40 }, 1)
    const head = seen(cam, 1, 1.77, -40), wheel = seen(cam, 1, 0, -39.1), far = seen(cam, 1, cam.position.y, -5000)
    expect([cam.position.y > 3, cam.position.z > -36]).toEqual([true, true])
    // He takes more than a quarter of the height, in the middle and lower half, and the horizon lies high.
    expect([wheel[1] - head[1] > 0.26 && wheel[1] - head[1] < 0.31, head[1] > 0.5 && wheel[1] < 0.87, abs(head[0] - 0.5) < 0.02, far[1] > 0.17 && far[1] < 0.25]).toEqual([true, true, true, true])
  })
  it('leans and widens a little with him, but for whoever gets dizzy it keeps still', () => {
    for (const steady of [false, true]) {
      const cam = camera(), eye = createFollow('moto', steady), calm = { x: 0, z: 0 }
      eye.move(cam, calm, 1)
      const { fov } = cam
      for (let i = 0; i < 90; i++) eye.move(cam, { ...calm, sway: 1, lean: 0.5, rush: 1 }, 1 / 60)
      expect([abs(cam.rotation.z) > 0.02, cam.fov > fov + 3]).toEqual([!steady, !steady])
    }
  })
  it('makes a hole in whatever stands between it and him, and before the way ahead', () => {
    const cam = camera()
    createFollow('bike').move(cam, { x: 7, z: -60 }, 1)
    // A place is free when it lies in one of the cylinders that go from a point towards the camera, see HOLES in batch.js.
    const free = (p: any, k = 1) => U.focus.value.some((f: any) => { const to = cam.position.clone().sub(new T.Vector3(f.x, f.y, f.z)), long = to.length(), v = p.clone().sub(new T.Vector3(f.x, f.y, f.z)), on = v.dot(to.normalize()); return f.w > 0 && on > 0 && on < long && v.addScaledVector(to, -on).length() < f.w * k })
    for (const y of [0.4, 1, 1.6]) for (const u of [0.25, 0.5, 0.75]) expect(free(new T.Vector3(7, y, -60).lerp(cam.position, u), U.slim.value)).toBe(true)
    for (const away of [6, 12, 20]) expect(free(new T.Vector3(7, 1, -60 - away).lerp(cam.position, 0.5))).toBe(true)
    // But whatever stands right on his way he has to see, all of it.
    createFollow('bike').move(cam, { x: 7, z: -60, whole: 1 }, 1)
    for (const away of [3, 6, 12, 20]) for (const y of [0.5, 2, 4]) expect(free(new T.Vector3(7, y, -60 - away))).toBe(false)
  })
})

describe('Sever ride from outside: he himself', () => {
  it('what he rides becomes a handful of meshes that still turn, and looks as before', () => {
    for (const [by, kit] of [['bike', {}], ['moto', KIT]] as const) {
      const m = mount(by, by === 'bike' ? 1 : 0, kit), all = new T.Group(), count = () => { let n = 0; all.traverse((o: any) => { if (o.isMesh) n++ }); return n }
      all.add(m.g)
      moves(m, 0.7, 0.4, 1)
      all.updateMatrixWorld(true)
      const was = new T.Box3().setFromObject(all, true), many = count()
      weld([m.g], [m.body, m.bar, m.fore, m.rear, m.crank].filter(Boolean), all)
      all.updateMatrixWorld(true)
      const now = new T.Box3().setFromObject(all, true)
      expect([now.min.distanceTo(was.min) < 0.02, now.max.distanceTo(was.max) < 0.02, count() < many, count() < 8]).toEqual([true, true, true, true])
      dispose(all)
    }
  })
  it.each(['bike', 'moto'])('on the %s he sits with both hands on the handlebar, looks ahead and leans into the bend with all of it', (by) => {
    const q = ride(by), { m, r, run, go } = q, [w, y, z] = m.grips
    for (const i of [0, 1]) { const grip = at(m.bar, (i ? 1 : -1) * w, y - m.bar.position.y, z - m.bar.position.z); expect(grip.distanceTo(at(r.arms[i].hand, 0, -0.04, 0))).toBeLessThan(0.14) }
    expect(new T.Vector3(0, 0, 1).applyQuaternion(r.head.getWorldQuaternion(new T.Quaternion())).z).toBeLessThan(-0.8)
    for (const s of [1, -1]) {
      go(0.8, () => { run.vx = s * run.feel.strafe })
      expect([up(m.g).x * s > 0.25, (at(r.head).x - at(m.g).x) * s > 0.3]).toEqual([true, true])
    }
    go(0.8, () => { run.vx = 0 })
    expect(abs(up(m.g).x)).toBeLessThan(0.05)
    // Somebody hangs there: the farther he has pulled it over, the farther it leans.
    run.chase.hang[1] = { do: 'hang', side: 1, x: run.x + 1, z: run.m, state: 'grab' }
    const leans = [0.3, 0.9].map((v) => { let n = 0; go(1); go(0.5, () => { run.chase.tilt = v; n = max(n, up(m.g).x) }); return n })
    expect([leans[0] > 0.15, leans[1] > leans[0] + 0.2]).toEqual([true, true])
  })
  it('treads, and the wheels turn as fast as he rides', () => {
    const { m, run, go } = ride(), a = m.rear.rotation.x, b = m.crank.rotation.x, { m: from } = run
    go(0.5)
    expect(m.rear.rotation.x - a).toBeCloseTo((run.m - from) / m.wide, 1)
    expect(m.crank.rotation.x - b).toBeGreaterThan(2)
  })
  it('looks over his shoulder to the side somebody comes from', () => {
    for (const s of [1, -1]) {
      const { r, run, go } = ride()
      run.near = [{ do: 'reach', state: 'seen', side: s, x: run.x + s * 1.2, z: run.m, vx: 0, vz: 0 }]
      go(0.6, () => { run.near[0].z = run.m - 0.5 })
      expect(new T.Vector3(0, 0, 1).applyQuaternion(r.head.getWorldQuaternion(new T.Quaternion())).x * s).toBeGreaterThan(0.6)
    }
  })
  it('points the gun at whoever he aims at, and the shot begins at its muzzle', () => {
    for (const x of [-4, 3]) {
      const q = ride('bike', { gun: 'pistol' }), f = { x, z: q.run.m + 22 }, from = new T.Vector3()
      q.out.aim(f)
      q.go(0.4, () => { f.z = q.run.m + 22 })
      const arm = q.r.arms[0], a = at(arm.up), b = at(arm.hand), to = new T.Vector3(f.x, 1.25, -f.z).sub(a).normalize()
      expect(b.clone().sub(a).normalize().dot(to)).toBeGreaterThan(0.97)
      q.out.shot(f, from)
      expect([from.distanceTo(b) < 0.5, from.z < b.z - 0.05]).toEqual([true, true])
      // Nobody there any more: the hand is back on the bar.
      q.out.aim(null)
      q.go(0.8)
      expect(at(arm.hand).distanceTo(b)).toBeGreaterThan(0.2)
    }
  })
  it('binds his arm with one hand, the other one stays on the handlebar', () => {
    const { m, r, run, go } = ride(), [w, y, z] = m.grips
    run.cure = { t: 0, long: 2, hp: 40, was: 40 }
    for (let i = 0; i < 6; i++) {
      go(0.2, () => { run.cure.t += 1 / 60 })
      const left = at(r.arms[1].hand, 0, -0.04, 0), right = at(r.arms[0].hand, 0, -0.04, 0), grip = at(m.bar, w, y - m.bar.position.y, z - m.bar.position.z)
      if (i > 1) expect([grip.distanceTo(left) < 0.16, right.distanceTo(at(r.arms[1].up, 0, -0.13, 0)) < 0.3]).toEqual([true, true])
    }
  })
})

describe('Sever ride from outside: how he falls', () => {
  it.each([['bike', 1], ['bike', -1], ['moto', 1], ['moto', -1]])('the %s tips over to the side %i, he lies there, gets up with it and sits again', (by, side) => {
    const { m, r, cam, run, out, go } = ride(by as string)
    // Somebody is over him: he stays down.
    Object.assign(run, { off: { t: 0, tip: true, side }, held: { id: 'x', t: 0 }, knife: 1 })
    go(1.3)
    const chest = new T.Vector3()
    out.spot('chest', 0, chest)
    expect([chest.y < 0.5, abs(up(m.g).y) < 0.5, abs(chest.x - run.x) < 1.2, cam.position.y < 3.6]).toEqual([true, true, true, true])
    // One sees him above the button, below the line of words.
    const [x, y] = seen(cam, chest.x, chest.y, chest.z)
    expect([x > 0.35 && x < 0.65, y > 0.35 && y < 0.72]).toEqual([true, true])
    // He has got rid of him: on one knee beside it, until he is told to get up.
    run.held = null; out.stab()
    go(0.9)
    out.spot('chest', 0, chest)
    expect([chest.y > 0.5 && chest.y < 1.1, abs(up(m.g).y) < 0.5]).toEqual([true, true])
    run.off = null
    go(1.4)
    out.spot('chest', 0, chest)
    expect([chest.y > 1.2, up(m.g).y > 0.97, abs(at(r.hips).x - run.x) < 0.1, cam.position.y > 3.8]).toEqual([true, true, true, true])
  })
  it('thrown off he flies over the handlebar and lies before it, past whatever stood there', () => {
    for (const side of [1, -1]) {
      const { m, run, out, go } = ride('moto'), chest = new T.Vector3()
      out.thrown(side)
      run.off = { t: 0 }
      let high = 0
      go(0.9, () => { out.spot('chest', 0, chest); high = max(high, chest.y) })
      out.spot('chest', 0, chest)
      expect([high > 1.6, chest.y < 0.5, chest.z < at(m.g).z - 1, (chest.x - run.x) * side < 0]).toEqual([true, true, true, true])
    }
  })
  it('straight into something its front wheel stops dead, he is flung past it and lies there for good: only iron health gets him up, beside it', () => {
    for (const by of ['bike', 'moto']) for (const [k, side] of [['tree', 1], ['tree', -1], ['wreck', 1]] as const) for (const rise of [false, true]) {
      const { m, r, run, out, go } = ride(by), o = { k, ...THINGS[k], high: THINGS[k].high, x: run.x - side * 0.1, z: run.m + THINGS[k].d + 0.3 }, chest = new T.Vector3(), name = [by, k, side, rise].join()
      run.things = [o]
      Object.assign(run, { off: { t: 0, id: null, crash: true }, pace: 0 }, rise ? { x: o.x + side * (o.w + 0.5) } : { state: 'lost' })
      if (rise) run.off.free = true
      out.thrown(0)
      if (!rise) out.die(0)
      let high = 0
      go(0.9, () => { out.spot('chest', 0, chest); high = max(high, chest.y) })
      out.spot('chest', 0, chest)
      // Beside it and behind its front, and what he rode lies before it.
      expect([name, high > 1.5, chest.y < 0.5, (chest.x - o.x) * side > o.w + 0.2, chest.z < -run.m - 1, at(m.fore).z > -(o.z - o.d) - 0.3, abs(up(m.g).y) < 0.5]).toEqual([name, true, true, true, true, true, true])
      go(0.8)
      out.spot('chest', 0, chest)
      expect([name, chest.y > 0.5, out.glide]).toEqual([name, rise, 0])
      if (!rise) continue
      run.off = null; run.pace = 1
      go(1.4)
      out.spot('chest', 0, chest)
      expect([name, chest.y > 1.2, up(m.g).y > 0.97, abs(at(r.hips).x - run.x) < 0.1]).toEqual([name, true, true, true])
    }
  })
  it('when nothing of his health is left it tips over by itself, and at the end of the way it rolls out and he puts a foot down', () => {
    const a = ride(), chest = new T.Vector3()
    a.run.state = 'lost'; a.out.die(1)
    a.go(1.5)
    a.out.spot('chest', 0, chest)
    expect([chest.y < 0.5, a.out.glide > 0.5 && a.out.glide < 6]).toEqual([true, true])
    const b = ride()
    b.run.state = 'done'
    b.go(4)
    const { glide } = b.out
    b.go(0.5)
    expect([glide > 3 && glide < 9, b.out.glide - glide < 0.05, at(b.r.legs[1].low, 0, -0.46, 0).y < 0.25, up(b.m.g).y > 0.97]).toEqual([true, true, true, true])
  })
  it('leaves nothing behind', () => {
    const { scene, out } = ride('moto', { kit: KIT, gun: 'pistol' }), left = new Set<any>()
    scene.traverse((o: any) => { if (o.geometry && !o.isSprite && !o.userData.shared) { left.add(o.geometry); o.geometry.addEventListener('dispose', () => left.delete(o.geometry)) } })
    expect(left.size).toBeGreaterThan(8)
    out.clear(); dispose(scene)
    expect(left.size).toBe(0)
  })
})
