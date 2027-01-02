// How he holds, fires and loads his guns. Every one of them has a mind of its own: where his hands lie, how it kicks, what they do between two shots. A gun comes from his
// back into his hands without ever jumping. And loading is a rule: so many shots, so many seconds, and everything that breaks it off.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import * as T from 'three'
// @ts-ignore: plain JS game module
import { ITEMS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { specOf } from '../../sever/gunmods.js'
// @ts-ignore: plain JS game module
import { bears, wield } from '../../sever/gunhold.js'
// @ts-ignore: plain JS game module
import { createGunman } from '../../sever/gunman.js'
// @ts-ignore: plain JS game module
import { live } from '../../sever/gunlive.js'
// @ts-ignore: plain JS game module
import * as MOVES from '../../sever/gunmoves.js'
// @ts-ignore: plain JS game module
import * as MAG from '../../sever/magazine.js'
// @ts-ignore: plain JS game module
import { fitted, sizeOf } from '../../sever/inhand.js'
// @ts-ignore: plain JS game module
import { rateOf } from '../../sever/guns.js'
// @ts-ignore: plain JS game module
import { kitOut } from '../../sever/gearup.js'
// @ts-ignore: plain JS game module
import { createGunplay } from '../../sever/gunplay.js'
// @ts-ignore: plain JS game module
import { dispose, pose, survivor } from '../../sever/models.js'
// @ts-ignore: plain JS game module
import * as people from '../../sever/people3d.js'
// @ts-ignore: plain JS game module
import { createSling } from '../../sever/sling.js'
// @ts-ignore: plain JS game module
import { hasty, swap } from '../../sever/skills.js'

vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))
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
})
vi.mock('three', async (load) => {
  const real = await load<Record<string, any>>()
  class WebGLRenderer {
    domElement = document.createElement('canvas'); shadowMap = {}; info = { render: {}, memory: {}, programs: [] }
    getPixelRatio() { return 1 }
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} compile() {} render() {}
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})

const GUNS = Object.keys(ITEMS).filter((k) => ITEMS[k].slot === 'gun'), { HOLD, KICK, CYCLE, LOAD, C, createMoves, stances } = MOVES
// His own body, as the game has it.
const body = () => { const at = (f: string) => readFileSync(resolve(process.cwd(), 'sever', f)), b = at('people.bin'); people.take(JSON.parse(at('people.json').toString()), b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), new T.Texture()) }
const LOOK = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2 }, DT = 1 / 60
const on = (m: any, [a, d, c = 0]: number[]) => new T.Vector3(c, a, d).applyMatrix4(m.matrixWorld) as any
const fist = (r: any, i: number) => new T.Vector3(0, i ? -0.03 : -0.045, i ? 0.03 : 0.026).applyMatrix4(r.arms[i].hand.matrixWorld) as any
// A hero with a gun whose clock is turned by hand. on: what is asked of him, as in step().
function armed(k: string, gear: object = {}) {
  const r = survivor({ look: LOOK, gear: { body: { k: 'jacket', w: 1e9 }, back: { k: 'pack' }, ...gear } }), mesh = fitted(live(k), k), m = createMoves()
  mesh.rotation.x = Math.PI; r.hold.add(mesh); m.take(k, mesh.scale.x)
  const o = { r, mesh, m, t: 0, phase: 0, run(sec: number, what: any = {}, each?: () => void) { for (let t = 0; t < sec - 1e-9; t += DT) { o.t += DT; o.phase += DT * (what.move || 0) * 10; m.step(DT, { ...what, phase: o.phase }); if (each) { o.show(what); each() } } return o.show(what) }, show(what: any = {}) { const { move = 0, crouch = 0, calm = 0 } = what; pose(r, { phase: o.phase, move, crouch, idle: o.t }); people.stand(r, o.t, calm); wield(r, m, mesh, { standing: Math.max(0, 1 - move * 5), crouch, calm, kneel: 1 }); r.g.updateMatrixWorld(true); return o } }
  return o
}

describe('Sever guns: every one of them has a mind of its own', () => {
  beforeAll(body)
  it('has numbers for everything: where his hands lie, how he stands, how it kicks, how it is loaded', () => {
    expect(Object.keys(HOLD).sort()).toEqual([...GUNS].sort())
    for (const k of GUNS) {
      const s = stances(k, sizeOf(k))
      for (const n of ['peace', 'ready', 'run', 'aim']) { expect(s[n].length, k + ' ' + n).toBe(Object.keys(C).length); for (const v of s[n]) expect(Number.isFinite(v), k + ' ' + n).toBe(true) }
      expect(KICK[k].quick > 5 && KICK[k].slow > 5, k).toBe(true)
      // Whatever has a magazine is loaded, and what he does there fits into it.
      expect(!!LOAD[k], k).toBe(!!ITEMS[k].mag)
      for (const q of [LOAD[k], CYCLE[k]].filter(Boolean)) for (const [name, l] of Object.entries(q) as [string, any][]) if (Array.isArray(l) && name !== 'says' && name !== 'has') { const when = l.filter((_: any, i: number) => !(i % 2)); expect([k, name, when[0] >= 0, when.at(-1) <= 1, when.every((v: number, i: number) => !i || v >= when[i - 1])]).toEqual([k, name, true, true, true]) }
    }
    expect(ITEMS.minigun.mag).toBeUndefined()
  })
  it('no two of them stand alike, kick alike or are loaded alike', () => {
    const far = (a: ArrayLike<number>, b: ArrayLike<number>) => Math.sqrt(Array.from(a).reduce((v, x, i) => v + (x - b[i]) ** 2, 0))
    const kick = (k: string) => [KICK[k].back * 10, KICK[k].up * 2, KICK[k].twist * 3, KICK[k].lean * 3, KICK[k].quick / 20, KICK[k].slow / 20]
    for (const a of GUNS) for (const b of GUNS) if (a < b) {
      for (const n of ['peace', 'ready', 'run', 'aim']) expect(far(stances(a, sizeOf(a))[n], stances(b, sizeOf(b))[n]), a + ' ' + b + ' ' + n).toBeGreaterThan(0.1)
      expect(far(kick(a), kick(b)), a + ' ' + b).toBeGreaterThan(0.1)
      if (LOAD[a] && LOAD[b]) expect(JSON.stringify(LOAD[a].other)).not.toBe(JSON.stringify(LOAD[b].other))
    }
  })
  it('goes up with the shot and is back in its place before the next one, and a burst climbs', () => {
    for (const k of GUNS) {
      const m = createMoves(); m.take(k, sizeOf(k)); for (let t = 0; t < 2; t += DT) m.step(DT, { aim: true, near: true })
      const still = m.q[C.pitch], top: number[] = []
      m.shot(3, false, 0.2)
      for (let t = 0; t < 1.6; t += DT) { m.step(DT, { aim: true, near: true }); top.push(m.q[C.pitch] - still) }
      // Before his hands begin to work on it.
      const first = top.slice(0, 8), most = Math.max(...first.map(Math.abs)), when = first.findIndex((v) => Math.abs(v) === most) * DT
      expect([k, most > (k === 'minigun' ? 0.005 : 0.03), when < 0.12, Math.abs(top.at(-1)!) < 0.03]).toEqual([k, true, true, true])
    }
    const m = createMoves(); m.take('smg', 1); for (let t = 0; t < 2; t += DT) m.step(DT, { aim: true })
    const from = m.q[C.pitch], high: number[] = []
    for (let i = 0; i < 12; i++) { m.shot(0.12, false, 0); for (let t = 0; t < 0.12; t += DT) m.step(DT, { aim: true, still: true }); high.push(m.q[C.pitch] - from) }
    expect([high[6] > high[1] + 0.05, high[11] >= high[6] - 0.02]).toEqual([true, true])
  })
  it('what his hands do between two shots is over before the next one', () => {
    for (const k of GUNS) if (CYCLE[k]) {
      const m = createMoves(); m.take(k, 1); m.step(DT, { aim: true }); m.shot(ITEMS[k].rate, false, 0)
      const moved: number[] = []
      for (let t = 0; t < ITEMS[k].rate - 1e-9; t += DT / 2) { m.step(DT / 2, { aim: true }); moved.push(m.parts.slide + m.parts.bolt + m.parts.lift) }
      if (!['minigun', 'shotgun'].includes(k)) expect(Math.max(...moved), k).toBeGreaterThan(0.6)
      expect([k, m.does, moved.at(-1)! < 0.05]).toEqual([k, '', true])
    }
  })
  it('the old magazine leaves it, the new one comes in his hand, and it is in before he is ready', () => {
    for (const k of GUNS) if (LOAD[k]) {
      const m = createMoves(), heard: string[] = [], has: number[] = [], inside: number[] = []
      m.take(k, 1); m.step(DT, { aim: true }); m.shot(1, true, 0)
      for (let u = 0; u < 1; u += 0.01) { m.load(u); m.step(DT, { aim: true, empty: true }); heard.push(...m.heard.splice(0)); has.push(m.carries); inside.push(m.parts.mag * m.parts.round) }
      m.load(null); m.step(DT, { aim: true, empty: false })
      expect([k, has.some(Boolean), has.at(-1), inside.at(-1), m.parts.slide, m.parts.draw, m.does]).toEqual([k, true, 0, 1, 0, 1, ''])
      expect(heard.filter((e) => e.startsWith('gun-')).length, k).toBeGreaterThan(1)
      if (LOAD[k].out !== undefined) { expect(heard.filter((e) => e === 'out').length, k).toBe(1); expect(inside.some((v) => !v), k).toBe(true) }
    }
  })
  it('both fists are on it in every stance, and no arm bends the wrong way', () => {
    for (const k of GUNS) for (const gear of [{}, { body: { k: 'platevest', w: 1e9 }, back: { k: 'bigpack' } }]) {
      const o = armed(k, gear)
      for (const [name, what] of [['ready', { near: true }], ['aim', { near: true, aim: true }], ['crouched', { near: true, aim: true, crouch: 1 }], ['running', { near: true, move: 1 }], ['walks and aims', { near: true, aim: true, move: 0.6 }]] as [string, any][]) {
        let worst = 0
        o.run(1.4, what)
        o.run(0.5, what, () => {
          const q = o.m.q, free = q[C.free] > 0.01 || q[C.loose] > 0.01, h = HOLD[k]
          worst = Math.max(worst, fist(o.r, 1).distanceTo(on(o.mesh, q[C.mid] > 0.5 ? h.mid : h.grip)))
          if (!free) { const near = new T.Vector3(), line = new T.Line3(on(o.mesh, h.fore), on(o.mesh, [h.grip[0], h.fore[1], h.fore[2]])); line.closestPointToPoint(fist(o.r, 0), true, near); worst = Math.max(worst, near.distanceTo(fist(o.r, 0)) - 0.01) }
          for (const a of o.r.arms) expect(a.low.rotation.x, k + ' ' + name).toBeLessThan(0.02)
          for (const l of o.r.legs) expect(l.low.rotation.x, k + ' ' + name).toBeGreaterThan(-0.02)
        })
        expect(worst, k + ' ' + name + ' ' + JSON.stringify(gear).length).toBeLessThan(0.06)
      }
      dispose(o.r.g)
    }
  })
  it('the end of the stock stays at his shoulder, and never goes through him, however large the gun is', () => {
    for (const k of GUNS) if (HOLD[k].butt) for (const size of [0.7, sizeOf(k), 0.9]) {
      const o = armed(k); o.mesh.scale.setScalar(size); o.m.take(''); o.m.take(k, size)
      o.run(1.4, { near: true, aim: true })
      const butt = on(o.mesh, HOLD[k].butt), chest = o.r.torso.worldToLocal(butt.clone())
      // Not out at his back, and not before him in the air.
      expect([k, size, chest.z > -0.1, chest.z < 0.24, chest.y > 0.2 && chest.y < 0.6]).toEqual([k, size, true, true, true])
      dispose(o.r.g)
    }
  })
  it('somebody else can do the same: he shoots, loads when it is empty or when he is told to, and kneels with it', () => {
    for (const look of ['smg', 'rifle', 'pistol+silencer']) {
      const k = look.split('+')[0], { mag, fill } = ITEMS[k], r = survivor({ look: LOOK, gear: { body: { k: 'vest', w: 1e9 } } }), man = createGunman(r, look), fx = { flash: vi.fn(), brass: vi.fn(), drop: vi.fn(), shells: vi.fn(), breath: vi.fn() }, play = vi.fn()
      const run = (sec: number, what: object = {}) => { for (let t = 0; t < sec - 1e-9; t += DT) { pose(r, { idle: t, crouch: (what as any).crouch || 0 }); people.stand(r, t, 0); man.step(DT, { fx, play, ...what }) } r.g.updateMatrixWorld(true) }
      run(1); expect([man.left, man.loads, man.share, man.able]).toEqual([mag, false, null, true])
      for (let i = 0; i < mag; i++) { expect(man.shot(0.12)).toBe(true); run(0.12) }
      expect([man.left, man.able, man.shot(), fx.flash.mock.calls.length, fx.flash.mock.calls[0][2]]).toEqual([0, false, false, mag, look.includes('silencer')])
      run(0.35); expect([man.loads, man.share! >= 0]).toEqual([true, true]); run(fill * 0.5); expect(man.share).toBeGreaterThan(0.4)
      // Something disturbs him, and he begins anew. Then it is in.
      man.breaks(); expect([man.loads, man.left]).toEqual([false, 0]); run(0.35 + fill + 0.1); expect([man.loads, man.left, man.able]).toEqual([false, mag, true])
      expect([fx.drop.mock.calls.length > 0, play.mock.calls.length > 2]).toEqual([true, true])
      // Behind something he goes down on one knee, and loads when he is told to, also when something is left in it.
      man.shot(); man.reload(); expect(man.loads).toBe(true); run(fill + 0.1, { crouch: 1, kneel: 1 }); expect(man.left).toBe(mag); run(0.6, { crouch: 1, kneel: 1, aim: true })
      const head = new T.Vector3().setFromMatrixPosition(r.head.matrixWorld) as any, end = man.mouth(new T.Vector3())
      expect([head.y < 1.25, fist(r, 1).distanceTo(on(man.mesh, HOLD[k].grip)) < 0.05, end.z > head.z + 0.3]).toEqual([true, true, true])
      dispose(r.g)
    }
  })
  it('his feet stand on the ground while he stands with it, one before the other', () => {
    for (const k of GUNS) {
      const o = armed(k); o.run(1.5, { near: true, aim: true })
      const feet = o.r.legs.map((l: any) => new T.Vector3(0, -0.46, 0).applyMatrix4(l.low.matrixWorld))
      for (const f of feet) expect(Math.abs(f.y), k).toBeLessThan(0.02)
      expect(feet[0].z - feet[1].z, k).toBeGreaterThan(0.2)
      dispose(o.r.g)
    }
  })
  it('builds the guns he carries one after the other while nobody is near, and none of them in the middle of a fight', () => {
    const r = survivor({ look: LOOK, gear: {} }), g = createGunplay({ scene: new T.Scene(), s: {}, hero: () => r, play() {}, puff() {}, floor: () => 0, fits: fitted }) as any, go = (sec: number, near: boolean) => { for (let i = 0; i < sec / DT; i++) g.step(DT, { near }) }
    // The thing itself counts: two of a kind are two.
    const rifle = { k: 'rifle', n: 1 }
    g.tidy({ gun: rifle, quick: { k: 'shotgun', n: 1, mods: ['laser'] }, weapon: { k: 'bat', n: 1 } }); expect(g.stock).toEqual([0, 2])
    go(3, true); expect(g.stock).toEqual([0, 2])
    // One at a time, so that no picture has to wait for all of them.
    go(0.5, false); expect(g.stock).toEqual([1, 1]); go(0.5, false); expect(g.stock).toEqual([2, 0])
    // What he has put away is not kept, and what is already there is not built again.
    g.tidy({ gun: rifle }); expect(g.stock).toEqual([1, 0])
  })
  it('carries what hangs on him with few corners: from above nobody sees more of it, and his phone draws it twice', () => {
    const many = (g: any) => { let n = 0; g?.traverse((m: any) => { if (m.isMesh) n += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3; expect(m.isLOD).not.toBe(true) }); return n }
    for (const k of GUNS) { const gear: any = { body: { k: 'jacket', w: 1e9 }, back: { k: 'pack' }, gun: { k, n: 1, w: 1e9 } }, r = survivor({ look: LOOK, gear }); kitOut(r, { gear }); const q = r.kit.list.find((o: any) => o.k === k); expect(!!q, k).toBe(true); expect(many(q.away), k).toBeGreaterThan(300); expect(many(q.away), k).toBeLessThan(2900) }
  })
  it('somebody without a clock of his own gets the same hold', () => {
    const r = survivor({ look: LOOK, gear: {} }), mesh = fitted(live('rifle'), 'rifle'); mesh.rotation.x = Math.PI; r.hold.add(mesh)
    pose(r, { idle: 1 }); people.stand(r, 1, 0); bears(r, 'rifle', mesh, 1); r.g.updateMatrixWorld(true)
    expect([fist(r, 1).distanceTo(on(mesh, HOLD.rifle.grip)) < 0.03, on(mesh, [1, 0]).z > on(mesh, [0, 0]).z + 0.5]).toEqual([true, true])
    dispose(r.g)
  })
})

describe('Sever guns: from his back into his hands', () => {
  beforeAll(body)
  // gun, with or without a backpack, and in front of it something that lies there already.
  it.each([['rifle', 'pack', null], ['rifle', null, null], ['shotgun', 'bigpack', null], ['pistol', 'pack', null], ['smg', 'pack', null], ['pistol', null, 'rifle'], ['crossbow', 'pack', 'smg']])('%s, %s, with %s: it never jumps, and is always there once', (k, back, more) => {
    const gear: any = { body: { k: 'jacket', w: 1e9 }, back: back && { k: back }, gun: { k, n: 1, w: 9 }, quick: more && { k: more, n: 1, w: 9 } }, r = survivor({ look: LOOK, gear }), m = createMoves(), sling = createSling()
    kitOut(r, { gear })
    const hangs = r.kit.list.find((o: any) => o.k === k), mesh = fitted(live(k), k); mesh.rotation.x = Math.PI
    const sec = 0.6, seen: { p: any; q: any }[] = []; let t = 0, his = true
    const frame = () => {
      t += DT; m.step(DT, { near: true, aim: true }); sling.step(DT)
      pose(r, { idle: t }); people.stand(r, t, 0)
      hangs.away.visible = sling.hangs(hangs.away) ?? !his
      if (!his) sling.show(r); else { wield(r, m, mesh, { draw: sling.draw }); sling.show(r, true) }
      r.g.updateMatrixWorld(true)
      const inHand = mesh.visible && !!mesh.parent, one = inHand ? mesh : hangs.away.userData.thing
      expect([inHand, hangs.away.visible]).toEqual([inHand, !inHand])
      seen.push({ p: on(one, [0.1, 0]), q: one.getWorldQuaternion(new T.Quaternion()) })
    }
    r.hold.add(mesh); m.take(k, mesh.scale.x)
    sling.change(r, null, { k, mesh, away: hangs.away }, { sec })
    for (let u = 0; u < sec + 0.5; u += DT) frame()
    expect([sling.busy, mesh.visible, hangs.away.visible]).toEqual([false, true, false])
    // And back again.
    his = false
    sling.change(r, { k, mesh, away: hangs.away }, null, { sec: 0.5 })
    for (let u = 0; u < 0.9; u += DT) frame()
    expect([sling.busy, mesh.visible && !!mesh.parent]).toEqual([false, false])
    for (let i = 1; i < seen.length; i++) { expect(seen[i].p.distanceTo(seen[i - 1].p), 'picture ' + i).toBeLessThan(0.17); expect(seen[i].q.angleTo(seen[i - 1].q), 'turn ' + i).toBeLessThan(0.75) }
    dispose(r.g)
  })
  it('in a fight his hand has the new one at once, and the old one falls back by itself', () => {
    const gear: any = { body: { k: 'jacket', w: 1e9 }, back: { k: 'pack' }, gun: { k: 'rifle', n: 1, w: 9 } }, r = survivor({ look: LOOK, gear }), sling = createSling(), done = vi.fn()
    kitOut(r, { gear })
    const mesh = fitted(live('rifle'), 'rifle'); mesh.rotation.x = Math.PI; r.hold.add(mesh); pose(r, {}); people.stand(r, 0, 0)
    sling.change(r, { k: 'rifle', mesh, away: r.kit.list[0].away }, null, { sec: 0, hands: false, done })
    expect([sling.busy, done.mock.calls.length]).toEqual([true, 0])
    for (let t = 0; t < 0.25; t += DT) { sling.step(DT); sling.show(r) }
    expect([sling.busy, done.mock.calls.length, mesh.parent]).toEqual([false, 1, null])
    dispose(r.g)
  })
})

describe('Sever guns: loading is a rule', () => {
  const man = (skills: object = {}) => ({ skills }), gun = (k: string, ...mods: string[]) => ({ k, n: 1, w: 999, ...(mods.length ? { mods } : {}) })
  const go = (l: any, sec: number, free = true, here = true) => { const out: string[] = []; for (let t = 0; t < sec - 1e-9; t += DT) { const e = l.step(DT, free, here); if (e) out.push(e) } return out }
  it('so many shots are in it, and so long it takes', () => {
    expect(Object.fromEntries(GUNS.map((k) => [k, [ITEMS[k].mag || 0, ITEMS[k].fill || 0]]))).toEqual({ pistol: [12, 0.9], smg: [30, 1.3], shotgun: [2, 1], rifle: [5, 1.5], carbine: [8, 1.2], crossbow: [1, 0.9], zipgun: [1, 0.9], minigun: [0, 0] })
    // The larger magazine holds twice as many, and what else is on it changes nothing.
    for (const k of ['pistol', 'smg', 'rifle']) expect([MAG.magOf(gun(k, 'bigmag')), MAG.magOf(gun(k, 'silencer'))]).toEqual([ITEMS[k].mag * 2, ITEMS[k].mag])
    // Between two shots of these two it is the same time as ever: the moment after the shot, and the loading.
    for (const k of ['crossbow', 'zipgun']) expect(MAG.SETTLE + ITEMS[k].fill, k).toBeCloseTo(ITEMS[k].rate, 5)
  })
  it('quick hands save as much at it as at changing the weapon', () => {
    for (const hands of [0, 1, 3, 5, 10]) for (const k of ['pistol', 'rifle', 'shotgun']) expect(MAG.fillOf(man({ hands }), gun(k)) / ITEMS[k].fill).toBeCloseTo(swap(man({ hands })) / swap(man()), 6)
    expect(MAG.fillOf(man({ hands: 5 }), gun('pistol'))).toBeCloseTo(0.9 * (1 - hasty(man({ hands: 5 }))), 6)
    // A trained shooter is not slower with a crossbow than he was.
    expect(MAG.SETTLE + MAG.fillOf(man({ shoot: 5 }), gun('crossbow'))).toBeLessThan(rateOf(man({ shoot: 5 }), 'crossbow') + 0.05)
  })
  it('empty: he begins at once, and it is full again after that', () => {
    const l = MAG.createLoader(), g = gun('pistol'); l.take(g, 0.9)
    for (let i = 1; i <= 12; i++) { expect([i, l.able, l.fired()]).toEqual([i, true, i === 12]); if (i < 12) go(l, 0.3) }
    expect([l.able, l.empty, l.share]).toEqual([false, true, null])
    expect(go(l, MAG.SETTLE + 0.05)).toEqual(['begins'])
    expect(go(l, 0.45)).toEqual([]); expect(l.share).toBeGreaterThan(0.4); expect(l.share).toBeLessThan(0.65)
    expect(go(l, 0.5)).toEqual(['done']); expect([l.left, l.able, l.share]).toEqual([12, true, null])
  })
  it('in a quiet moment he fills up what is missing, and a shot is worth more than that', () => {
    const l = MAG.createLoader(), g = gun('smg'); l.take(g, 1.3); l.fired(); l.fired()
    expect(go(l, MAG.QUIET - 0.1)).toEqual([]); expect(go(l, 0.2)).toEqual(['begins'])
    // It can still go off: then he leaves the magazine, and begins anew later.
    expect([l.able, l.left]).toEqual([true, 28]); l.fired(); expect([l.share, l.left]).toEqual([null, 27])
    expect(go(l, MAG.QUIET + 1.5)).toEqual(['begins', 'done']); expect(l.left).toBe(30)
    expect(go(l, 9)).toEqual([])
  })
  it('broken off it begins anew afterwards, and nothing gets lost by it', () => {
    const l = MAG.createLoader(), g = gun('shotgun'); l.take(g, 1); l.fired(); l.fired(); go(l, 0.9); expect(l.share).toBeGreaterThan(0.5)
    expect(go(l, 0.5, false)).toEqual(['off']); expect([l.share, l.left]).toEqual([null, 0])
    expect(go(l, MAG.AGAIN + 0.1)).toEqual(['begins']); expect(go(l, 1)).toEqual(['done']); expect(l.left).toBe(2)
    // Without the gun in his hands he wants it there first.
    l.fired(); l.fired(); go(l, 0.15, true, false); expect(new Set(go(l, 1, true, false))).toEqual(new Set(['wants'])); expect(go(l, 1.1)).toEqual(['begins', 'done'])
  })
  it('what is in it belongs to this very gun: with two of them the other one is still full', () => {
    const l = MAG.createLoader(), a = gun('pistol'), b = gun('pistol')
    l.take(a, 0.9); for (let i = 0; i < 12; i++) l.fired()
    l.take(b, 0.9); expect([l.able, l.left, MAG.shotsIn(a)]).toEqual([true, 12, 0])
    l.fired(); l.take(a, 0.9); expect([l.able, MAG.shotsIn(b)]).toEqual([false, 11])
    // Nobody writes it down: a game that is opened again has them full.
    expect(JSON.stringify([a, b])).toBe(JSON.stringify([gun('pistol'), gun('pistol')])); expect(MAG.shotsIn(JSON.parse(JSON.stringify(a)))).toBe(12)
    // And the minigun never has to be loaded.
    const q = gun('minigun'); l.take(q, 0); for (let i = 0; i < 99; i++) expect(l.fired()).toBe(false); expect([l.able, go(l, 5)]).toEqual([true, []])
  })
  it('costs about what it gives back: a group falls in the same time as before, within a tenth', () => {
    const OLD: Record<string, any> = { pistol: [40, 0.4], shotgun: [62, 1.1], rifle: [58, 0.75], crossbow: [55, 1.1], zipgun: [40, 1.1], smg: [27, 0.13, 30, 0.75], carbine: [66, 0.8], minigun: [25, 0.07] }, GROUPS = [[40, 40], [40, 30, 40, 40, 30], [75], [75, 55, 75, 210], [240], [170, 65, 65, 260, 65, 170, 65], [620]]
    let a = 7; const die = () => (a = (a * 16807) % 2147483647) / 2147483647
    const fight = (k: string, old: boolean, foes: number[]) => { const it = ITEMS[k], [dmg, rate] = old ? OLD[k] : [it.dmg, it.rate], size = old ? OLD[k][2] : it.mag, gap = old ? OLD[k][3] : Math.max(rate, MAG.SETTLE + (it.fill || 0)); let t = 0, n = size || Infinity, end = 0; for (const all of foes) { let hp = all; while (hp > 0) { end = t; if (die() * 100 < it.aim) hp -= Math.round(dmg * (0.92 + die() * 0.16)); if (hp < all * 0.08) hp = 0; if (--n <= 0) { n = size; t += gap } else t += rate } } return end }
    for (const k of GUNS) { let sum = 0; for (const g of GROUPS) { let was = 0, now = 0; for (let i = 0; i < 900; i++) { was += fight(k, true, g); now += fight(k, false, g) } sum += now / was - 1 } expect(Math.abs(sum / GROUPS.length), k).toBeLessThan(0.06) }
    expect(specOf('pistol').dmg).toBe(40)
  })
})

describe('Sever guns: in the yard', () => {
  let g: any, s: any
  const $ = (q: string) => document.querySelector(q) as HTMLElement, STEP = 1 / 30
  const run = (sec: number, each?: () => unknown) => { for (let t = 0; t < sec - 1e-9; t += STEP) { g.update(STEP); g.animate(STEP); if (each?.()) return t + STEP } return null }
  const down = (q: string) => ($(q) as any).onpointerdown({ pointerId: 1, timeStamp: performance.now() }), up = (q: string) => ($(q) as any).onlostpointercapture({}), press = (q: string) => { down(q); up(q) }
  const make = (k: string, w = 900, ...mods: string[]) => ({ k, n: 1, w, ...(mods.length ? { mods } : {}) }), axe = () => ({ k: 'axe', n: 1, w: 40 })
  const has = (gear: object, skills: object = {}) => { s.skills = skills; Object.assign(s.gear, { weapon: null, gun: null, knife: null, back: { k: 'pack', n: 1 }, quick: null, head: null, body: { k: 'jacket', n: 1, w: 200 }, legs: null, feet: null }, gear); s.bag.fill(null); g.changed(true); g.hud() }
  const foe = (far = 3) => { const f = g.spawn('heavy', s.x + far, s.z); Object.assign(f, { hp: 1e6, wait: 1e6, alert: true }); f.spec = { ...f.spec, speed: 0 }; return f }
  // What is to be read and seen of it.
  const loads = () => $('.does').classList.contains('on') && $('.does').textContent === 'Перезаряжаюсь', line = () => $('.doing').classList.contains('on'), ring = () => ($('#fire').classList.contains('fills') ? +$('#fire').style.getPropertyValue('--fill') : null)
  const held = () => g.hero().hold.children.find((o: any) => o.visible)?.userData.live?.k || ''
  // Keeps his thumb down until so many shots are gone.
  const shoots = (n: number, of = s.gear.gun) => { const from = of.w; down('#fire'); const t = run(60, () => from - of.w >= n); up('#fire'); return t }
  beforeAll(async () => {
    body()
    localStorage.clear()
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const game = await import('../../sever/game.js')
    await game.ready
    g = (window as any).sever; s = g.s
    s.look = { ...LOOK, name: 'Робот' }
  })
  beforeEach(() => {
    if (g.panel.mode) g.panel.close(true)
    g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
    for (const q of ['#hit', '#off', '#fire']) up(q)
    g.stick(0, 0); g.setAuto(false)
    Object.assign(s, { zone: 0, x: 14, z: 14, hp: 100, food: 100, water: 100, step: 99, buff: null, riding: '', built: [] })
    has({ gun: make('pistol') }); g.face(Math.PI / 2); run(4)
  })

  it('twelve shots, then it is empty: the line fills, the word stands over his head, the ring closes, and he goes on by himself', () => {
    expect(g.hero().fine).toBeTruthy()
    foe()
    const o = s.gear.gun, at: number[] = [], shares: number[] = [], rings: number[] = []; let t = 0, w = o.w
    down('#fire')
    run(7.2, () => { t += STEP; if (o.w < w) { w = o.w; at.push(t) } if (loads()) { expect(line()).toBe(true); rings.push(ring()!); shares.push(+/-?[\d.]+/.exec(($('.doing i') as any).style.transform)![0]) } return false })
    up('#fire')
    expect(at.length).toBeGreaterThan(13)
    const gaps = at.slice(1).map((v, i) => v - at[i])
    for (let i = 0; i < 11; i++) expect(gaps[i], 'shot ' + i).toBeLessThan(ITEMS.pistol.rate + 2 * STEP)
    expect(Math.abs(gaps[11] - (MAG.SETTLE + ITEMS.pistol.fill))).toBeLessThan(3 * STEP)
    expect([rings.length > 20, rings[0] < 0.1, rings.at(-1)! > 0.9, rings.every((v, i) => !i || v >= rings[i - 1])]).toEqual([true, true, true, true])
    expect(shares.at(-1)! > shares[0] + 60).toBe(true)
    expect([loads(), ring()]).toEqual([false, null])
    // No digit anywhere on the button.
    expect($('#fire').textContent).toBe('')
  })
  it('a blow breaks it off, and afterwards he begins anew; nothing is lost by it', () => {
    has({ weapon: axe(), gun: make('pistol') }); run(1); const f = foe(1.2)
    shoots(12); expect(run(2, loads)).not.toBe(null); run(0.3); const was = ring()!
    press('#hit'); run(0.1); expect([was > 0.2, loads(), ring()]).toEqual([true, false, null])
    expect(MAG.shotsIn(s.gear.gun)).toBe(0)
    g.foes.splice(g.foes.indexOf(f), 1)
    // The gun comes into his hands again for it.
    expect(run(3, loads)).not.toBe(null); expect(held()).toBe('pistol'); expect(ring()!).toBeLessThan(0.15)
    // Whoever wants to know how he is doing asks his hands.
    expect([MAG.his.share !== null, MAG.his.left, MAG.his.empty, MAG.his.rest > 0.5]).toEqual([true, 0, true, true])
    expect(run(2, () => !loads())).not.toBe(null); expect([MAG.shotsIn(s.gear.gun), MAG.his.left, MAG.his.share, MAG.his.rest]).toEqual([12, 12, null, 0])
  })
  it('an open window breaks it off as well, and while he walks he goes on with it', () => {
    foe(); shoots(12); expect(run(2, loads)).not.toBe(null); run(0.3)
    g.panel.open('bag'); g.panel.close(true); run(STEP); expect([loads(), MAG.shotsIn(s.gear.gun)]).toEqual([false, 0])
    expect(run(2, loads)).not.toBe(null)
    const x = s.x; g.stick(0.7, 0.7); run(0.5); expect([loads(), Math.hypot(s.x - x) > 0.3]).toEqual([true, true]); g.stick(0, 0)
  })
  it('in a quiet moment he fills it up by himself', () => {
    const f = foe(); shoots(3); g.foes.splice(g.foes.indexOf(f), 1)
    expect(MAG.shotsIn(s.gear.gun)).toBe(9)
    expect(run(MAG.QUIET - 0.3, loads)).toBe(null); expect(run(1, loads)).not.toBe(null)
    run(1.2); expect([loads(), MAG.shotsIn(s.gear.gun)]).toEqual([false, 12])
  })
  it('with the first one empty a tap on the small button brings the other one, and it is loaded', () => {
    const a = make('pistol'), b = make('smg'); has({ weapon: a, gun: b }); run(1); foe()
    shoots(12, a); expect(MAG.shotsIn(a)).toBe(0)
    press('#off'); expect([s.gear.weapon.k, s.gear.gun.k]).toEqual(['smg', 'pistol'])
    const w = b.w; down('#fire'); const t = run(3, () => b.w < w); up('#fire')
    expect([t! < swap(s) + 0.15, t! > 0.5, loads()]).toEqual([true, true, false])
    // The empty one is loaded as soon as it is in front again.
    press('#off'); expect(s.gear.weapon).toBe(a); expect(run(3, loads)).not.toBe(null)
  })
  it('the larger magazine holds twice as many, and quick hands are done sooner', () => {
    has({ gun: make('pistol', 900, 'bigmag') }); run(1); foe()
    shoots(13); expect(MAG.shotsIn(s.gear.gun)).toBe(11)
    has({ gun: make('rifle') }, { hands: 5 }); run(1.5); shoots(5); const from = run(2, () => MAG.shotsIn(s.gear.gun) === 5)
    expect(Math.abs(from! - (MAG.SETTLE + ITEMS.rifle.fill * (1 - hasty(s))))).toBeLessThan(4 * STEP)
  })
  it('a gun on his back takes a moment until it goes off, one in his hands does not', () => {
    const o = make('rifle'); has({ weapon: axe(), gun: o }); run(1.5); foe()
    expect(held()).toBe('')
    let w = o.w; down('#fire'); const first = run(2, () => o.w < w)!; up('#fire')
    expect([first > 0.3, first < 0.6, held()]).toEqual([true, true, 'rifle'])
    run(1); w = o.w; down('#fire'); const next = run(2, () => o.w < w)!; up('#fire'); expect(next).toBeLessThan(2.5 * STEP)
    // As long as somebody is near it stays in his hands, and afterwards it goes back to its place.
    run(4); expect(held()).toBe('rifle'); g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()); run(7.5); expect(held()).toBe('')
    expect(g.hero().kit.list.find((v: any) => v.k === 'rifle').away.visible).toBe(true)
  })
  it('without a gun nothing of all this is there', () => {
    has({ weapon: axe() }); foe(); run(3); press('#fire'); run(1); expect([loads(), ring(), held(), $('#fire').hidden]).toEqual([false, null, '', true])
  })
  it('one that jams is hit with the flat hand and hangs down, once', () => {
    has({ gun: make('pistol', 1) }); run(1); foe(); down('#fire'); run(0.2); up('#fire')
    expect(s.gear.gun.w).toBe(0)
    const open: boolean[] = [], shut = g.hero().fine.geometry; run(1.3, () => { open.push(g.hero().fine.geometry !== shut); return false })
    expect(new Set(open).size).toBe(2)
    run(1.5); g.hero().g.updateMatrixWorld(true); const m = g.hero().hold.children[0], a = on(m, [0, 0]), b = on(m, [1, 0])
    expect(b.y).toBeLessThan(a.y - 0.3)
  })
})
