// How a game begins: the one of the version before is put away once, the new one has a name of its own, and nothing writes over it.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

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
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} render() {}
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})
// The house is drawn with pictures from a file, and nobody loads them here.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))

const NEW = 'mindcrafti.sever.v3', LAST = 'mindcrafti.sever.v2', BEFORE = 'mindcrafti.sever.before', read = (k: string) => JSON.parse(localStorage.getItem(k) || 'null')
// The page is opened, and what it has in its hands after that.
const open = async () => {
  vi.resetModules()
  document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
  // @ts-ignore: plain JS game module
  await (await import('../../sever/game.js')).ready
  const g = (window as any).sever
  if (g.panel.mode) g.panel.close(true)
  return g
}

describe('Sever start', () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear() })

  it('puts the game of the version before away once, and an old page that is still open does not write over the new one', async () => {
    const old = JSON.stringify({ ...(inv.fresh() as any), begun: 1, step: 31, xp: 900 })
    localStorage.setItem(LAST, old)
    sessionStorage.setItem('sever.go', '[1,null,null]')
    let g = await open()
    expect([g.s.step, g.s.xp, read(BEFORE).step, localStorage.getItem(LAST), sessionStorage.getItem('sever.go')]).toEqual([0, 0, 31, null, null])
    // He plays on, and the page he has forgotten somewhere writes its own game down.
    g.s.xp = 77
    g.event('eat')
    window.dispatchEvent(new Event('pagehide'))
    expect(read(NEW).xp).toBe(77)
    localStorage.setItem(LAST, old)
    g = await open()
    expect([g.s.step, g.s.xp, read(BEFORE).step]).toEqual([0, 77, 31])
  })

  it('goes on with a game of this version, whatever its name was', async () => {
    localStorage.setItem(LAST, JSON.stringify({ ...(inv.fresh() as any), step: 12, xp: 40 }))
    const g = await open()
    expect([g.s.step, g.s.xp, read(NEW).step, read(BEFORE)]).toEqual([12, 40, 12, null])
  })

  it('keeps the old game also when there is room for only one of them', async () => {
    const old = JSON.stringify({ ...(inv.fresh() as any), begun: 1, step: 20 }), { setItem } = Storage.prototype
    localStorage.setItem(LAST, old)
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) { if (k === BEFORE && this.getItem(LAST)) throw new Error('full'); return setItem.call(this, k, v) })
    const g = await open()
    full.mockRestore()
    expect([g.s.step, read(BEFORE).step]).toEqual([0, 20])
  })
})
