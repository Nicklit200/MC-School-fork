import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: comes without types
import * as T from 'three'
// @ts-ignore: plain JS game module
import { ROADS } from '../../sever/roads.js'
// @ts-ignore: plain JS game module
import { createRunner } from '../../sever/runner.js'

// The thumbs of somebody who runs through the fog, with the real clock of the run and a renderer made of paper.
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
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} render() {} compile() {} initTexture() {} getRenderTarget() { return null } setRenderTarget() {}
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})

type Way = { gun?: string | null, knife?: boolean, seed?: number }
let r: any, shots = 0
const thumb = (type: string, x: number, y: number, id = 1) => document.getElementById('run')!.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y }), { pointerId: id, pointerType: 'touch' }))
const frames = (sec: number) => { for (let i = 0; i < sec * 50 && !r.over; i++) r.frame(0.02) }
const start = ({ gun = null, knife = true, seed = 11 }: Way = {}) => {
  document.getElementById('run')?.remove()
  shots = 0
  r = createRunner({
    R: new T.WebGLRenderer(), s: {}, road: ROADS.bor, gun, shots: () => 30 - shots, rate: 0.3, knife, seed,
    names: { to: '', here: '', link: '', opens: '', advice: '', broke: '' }, onShot: () => shots++, onStab() {}, onHeal() {}, onHurt() {}, onLost() {}, onEnd() {},
  })
  frames(0.1)
}
const W = () => innerWidth, H = () => innerHeight

beforeAll(() => {
  // No mouse: a phone.
  window.matchMedia = ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {} })) as never
})
beforeEach(() => { document.body.innerHTML = '' })

describe('Sever thumbs in the fog', () => {
  it('steer as long as they are down, and not a moment longer', () => {
    start()
    thumb('pointerdown', 20, H() - 40)
    frames(0.6)
    const left = r.run.x
    expect(left).toBeLessThan(-0.8)
    thumb('pointerup', 20, H() - 40)
    frames(0.8)
    const rest = r.run.x
    frames(0.6)
    expect(Math.abs(r.run.x - rest)).toBeLessThan(0.15)
  })

  it('steer on after the stab with the knife, without being lifted', () => {
    start()
    thumb('pointerdown', 20, H() - 40)
    frames(0.3)
    // Somebody gets hold of him while the thumb is down.
    const [f] = r.run.near.length ? r.run.near : (() => { for (let i = 0; i < 400 && !r.run.near.length; i++) r.frame(0.02); return r.run.near })()
    Object.assign(f, { x: r.run.x, z: r.run.m + 0.4, state: 'seen' })
    for (let i = 0; i < 200 && !r.run.held; i++) { Object.assign(f, { x: r.run.x, z: r.run.m + 0.4 }); r.frame(0.02) }
    expect(r.run.held).toBeTruthy()
    const at = r.run.x
    // The other thumb stabs.
    thumb('pointerdown', W() - 30, H() / 2, 2)
    thumb('pointerup', W() - 30, H() / 2, 2)
    frames(0.1)
    expect(r.run.held).toBeFalsy()
    frames(0.7)
    expect(r.run.x).toBeLessThan(at - 0.4)
  })

  it('steer when they land on somebody, and only a short tap on him is a shot', () => {
    start({ gun: 'pistol' })
    for (let i = 0; i < 900 && !r.run.near.some((f: any) => f.z - r.run.m < 16 && f.z - r.run.m > 6); i++) r.frame(0.02)
    const hit = () => { for (let y = 0.2; y < 0.6; y += 0.02) for (let x = 0.03; x < 0.48; x += 0.01) if (r.view.pick(W() * x, H() * y, r.run, W(), H())) return [W() * x, H() * y]; return null }
    let at = hit()
    for (let i = 0; i < 900 && !at; i++) { r.frame(0.02); at = hit() }
    expect(at).toBeTruthy()
    const from = r.run.x
    thumb('pointerdown', at![0], at![1])
    frames(0.5)
    expect([shots, r.run.x < from - 0.5]).toEqual([0, true])
    thumb('pointerup', at![0], at![1])
  })
})
