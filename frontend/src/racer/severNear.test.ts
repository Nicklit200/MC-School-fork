import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as HAND from '../../sever/inhand.js'
// @ts-ignore: plain JS game module
import { ITEMS } from '../../sever/data.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// Whom he looks at while one of them is near, where his legs go meanwhile, and how large everything is on him. In the real game, only the renderer is made of paper.
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
  // Every picture is another one, so that a test can tell them apart.
  let drawn = 0
  HTMLCanvasElement.prototype.toDataURL = () => 'data:,' + ++drawn
  Element.prototype.setPointerCapture = () => {}
  Object.assign(globalThis, { Path2D: class {} })
  // The next picture is drawn when a test asks for it: loop().
  window.requestAnimationFrame = (loop) => { Object.assign(window, { loop }); return 0 }
  Object.assign(window, { innerWidth: 734, innerHeight: 373 })
})
vi.mock('three', async (load) => {
  const real = await load<Record<string, any>>()
  class WebGLRenderer {
    domElement = document.createElement('canvas'); shadowMap = {}; info = { render: {}, memory: {}, programs: [] }
    getPixelRatio() { return 1 }
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} render() {} compile() {}
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})
// The house is drawn with pictures from a file, and nobody loads them here.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))

const gun = (k: string, w: number, ...list: string[]) => ({ k, n: 1, w, ...(list.length ? { mods: list } : {}) })

describe('Sever: whoever is near he looks in the face', () => {
  let g: any, s: any
  const C = Math.cos(0.62), I = Math.sin(0.62), wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
  // Where the stick has to be for him to go this way.
  const go = (x: number, z: number) => g.stick(x * C - z * I, x * I + z * C)
  const run = (sec: number, each: () => void = () => {}) => { for (let i = 0; i < Math.round(sec * 30); i++) { g.update(1 / 30); g.animate(1 / 30); each() } }
  const key = (type: string, code: string) => dispatchEvent(Object.assign(new KeyboardEvent(type, { code })))
  // One of the dead who stays where he is and does nothing.
  const dead = (x: number, z: number, more: object = {}) => { const f = g.spawn('walker', s.x + x, s.z + z); Object.assign(f, { alert: true, sleep: false, hp: 9999, spec: { ...f.spec, speed: 0, reach: -9, dmg: 0 }, ...more }); return f }
  const turned = () => g.hero().g.rotation.y, off = (f: any) => Math.abs(wrap(Math.atan2(f.x - s.x, f.z - s.z) - turned()))

  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const game = await import('../../sever/game.js')
    await game.ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  }, 60000)
  beforeEach(() => {
    if (g.panel.mode) g.panel.close(true)
    g.stick(0, 0)
    for (const k of ['KeyQ', 'Space']) key('keyup', k)
    g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
    Object.assign(s, { hands: {}, folk: {}, skills: {}, zone: 0, step: 99, built: [], x: 14, z: 14, hp: 100, food: 90, water: 90 })
    Object.assign(s.gear, { gun: gun('pistol', 200), quick: null, weapon: { k: 'machete', n: 1, w: 50 }, back: { k: 'pack', n: 1 } })
    g.changed(true)
    run(3)
  })

  it('turns round to somebody who comes from behind, and does not care about those who are far away or have not noticed him', () => {
    go(1, 0); run(0.5); go(0, 0); run(0.5)
    const way = turned()
    expect(Math.abs(wrap(way - Math.PI / 2))).toBeLessThan(0.1)
    const far = dead(-9, 0), blind = dead(-4, 1, { alert: false })
    run(0.6, () => { blind.alert = false })
    expect(Math.abs(wrap(turned() - way))).toBeLessThan(0.05)
    far.hp = blind.hp = 0
    g.foes.splice(0)
    const f = dead(-3, 0.5)
    run(0.6)
    expect(off(f)).toBeLessThan(0.1)
  })

  it('walks past him with his eyes on him: his legs go to the side', () => {
    const f = dead(1, 2.6)
    let side = 0
    go(1, 0)
    run(0.45, () => { if (g.hero().faces) side = Math.max(side, Math.abs(g.hero().veer)) })
    expect(side).toBeGreaterThan(0.6)
    // From the hips up he is turned back again: his chest looks at him.
    const { hips, torso, veer } = g.hero()
    expect(Math.abs(hips.rotation.y - veer)).toBeLessThan(1e-9)
    expect(Math.abs(wrap(hips.rotation.y + torso.rotation.y))).toBeLessThan(0.5)
    expect(f.hp).toBe(9999)
  })

  it('shows him his back when he runs from him, and walks backwards as long as he shoots', () => {
    const f = dead(-2.5, 0)
    run(0.4)
    expect(off(f)).toBeLessThan(0.1)
    go(1, 0); run(0.5)
    expect([g.hero().faces, g.hero().back]).toEqual([false, false])
    expect(off(f)).toBeGreaterThan(2.9)
    // The same way with his thumb on the trigger.
    s.x = f.x + 2.5; s.z = f.z
    key('keydown', 'KeyQ')
    run(0.7)
    expect([g.hero().faces, g.hero().back]).toEqual([true, true])
    expect(off(f)).toBeLessThan(0.15)
    expect(Math.hypot(f.x - s.x, f.z - s.z)).toBeGreaterThan(4)
    key('keyup', 'KeyQ')
    // A moment later he turns round and runs.
    run(1.4)
    expect(g.hero().back).toBe(false)
    go(0, 0); run(0.3)
    for (const v of [g.hero().veer, g.hero().hips.rotation.y]) expect(Math.abs(v)).toBeLessThan(1e-3)
  })

  it('carries weapons that fit him: a pistol is not as long as half his leg', async () => {
    // @ts-ignore: three comes without types
    const { Box3, Vector3 } = await import('three') as any
    const long = (o: any) => { o.updateWorldMatrix(true, true); const v = new Box3().setFromObject(o, true).getSize(new Vector3()); return Math.max(v.x, v.y, v.z) }
    // @ts-ignore: plain JS game module
    const { item } = await import('../../sever/models.js')
    const size = (k: string) => long(HAND.fitted(item(k).mesh(), k))
    // He is 1.75 metres tall.
    for (const [k, a, b] of [['pistol', 0.2, 0.32], ['zipgun', 0.3, 0.5], ['smg', 0.8, 1], ['rifle', 1, 1.2], ['shotgun', 0.9, 1.1], ['carbine', 1, 1.2], ['knife', 0.25, 0.42], ['machete', 0.6, 0.78], ['axe', 0.7, 0.9], ['bat', 0.75, 0.95]] as [string, number, number][]) { const n = size(k); expect(n, k).toBeGreaterThan(a); expect(n, k).toBeLessThan(b) }
    // In his holster it is as large as in his hand.
    expect(HAND.sizeOf('pistol+silencer+laser')).toBe(HAND.sizeOf('pistol'))
    for (const k of Object.keys(HAND.SIZE)) { expect(ITEMS[k], k).toBeTruthy(); expect(HAND.SIZE[k], k).toBeLessThanOrEqual(1) }
  })
})
