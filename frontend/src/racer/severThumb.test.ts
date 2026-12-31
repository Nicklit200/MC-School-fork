import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: comes without types
import * as T from 'three'
// @ts-ignore: plain JS game module
import { ROADS } from '../../sever/roads.js'
// @ts-ignore: plain JS game module
import { createRunner } from '../../sever/runner.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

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

  // Somebody stands right in front of him, so every shot would find a target.
  const meet = () => { for (let i = 0; i < 1500 && !document.querySelector('.fire')!.classList.contains('on'); i++) r.frame(0.02); expect(document.querySelector('.fire')!.className).toContain('on') }
  const button = (type: string, id = 9) => document.querySelector('.fire')!.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true }), { pointerId: id, pointerType: 'touch' }))

  it('never fire, wherever they land and however many there are', () => {
    start({ gun: 'pistol' })
    meet()
    for (let k = 0; k < 40 && !r.run.held; k++) {
      const x = W() * (0.04 + ((k * 7) % 12) / 13), y = H() * (0.15 + (k % 5) * 0.18)
      thumb('pointerdown', W() - x, H() - 30, 2)
      thumb('pointerdown', x, y, 3)
      r.frame(0.02)
      thumb('pointerup', x, y, 3)
      thumb('pointerup', W() - x, H() - 30, 2)
      r.frame(0.02)
    }
    expect(shots).toBe(0)
  })

  it('fire with the button, as long as it is held, and steer at the same time', () => {
    start({ gun: 'pistol' })
    meet()
    const from = r.run.x
    thumb('pointerdown', 20, H() - 40)
    button('pointerdown')
    frames(0.5)
    expect([shots > 0, r.run.x < from - 0.5]).toEqual([true, true])
    button('pointerup')
    frames(0.4)
    const so = shots
    frames(0.6)
    expect(shots).toBe(so)
    thumb('pointerup', 20, H() - 40)
  })

  it('take turns: the last one down decides, and the first goes on when it is lifted', () => {
    start({ gun: 'pistol' })
    const down = () => [...document.querySelectorAll('.pad.down')].map((e) => e.className.includes(' l') ? 'left' : 'right')
    thumb('pointerdown', 20, H() - 40)
    frames(0.06)
    expect(down()).toEqual(['left'])
    thumb('pointerdown', W() - 20, H() - 40, 2)
    frames(0.06)
    expect(down()).toEqual(['right'])
    thumb('pointerup', W() - 20, H() - 40, 2)
    frames(0.06)
    expect(down()).toEqual(['left'])
    thumb('pointerup', 20, H() - 40)
    frames(0.06)
    expect(down()).toEqual([])
  })
})
