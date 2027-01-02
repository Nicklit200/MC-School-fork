import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
// @ts-ignore: plain JS game module
import { BRIEF, createDoing, shareOf } from '../../sever/doing.js'

vi.setConfig({ testTimeout: 120000, hookTimeout: 120000 })
// The game itself runs without a screen and without pictures.
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
  HTMLCanvasElement.prototype.toDataURL = () => 'data:,'
  window.matchMedia = (() => ({ matches: false, addEventListener() {} })) as never
  Object.assign(globalThis, { Path2D: class {} })
  window.requestAnimationFrame = () => 0
})
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))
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
const left = (el: Element) => Math.round(100 + parseFloat((el.querySelector('i') as HTMLElement).style.transform.slice(11)))

describe('Sever: the white line', () => {
  it('knows how far he is, and has nothing to say about what is over at once or never ends', () => {
    expect([shareOf(null), shareOf({ o: {}, t: 1, long: 4 }), shareOf({ o: {}, t: 9, long: 4 }), shareOf({ o: {}, t: 0.1, long: BRIEF - 0.1 }), shareOf({ o: {}, t: 0.2 }), shareOf({ o: {}, t: 1, long: 1e9 })]).toEqual([null, 0.25, 1, null, null, null])
    // Blow by blow at a door, and piece by piece at a bench.
    expect([shareOf({ o: { sill: 1 }, t: 0, long: 1e9 }, { blows: () => 0.4 }), shareOf({ o: {}, t: 0, craft: true }, { piece: () => 0.7 })]).toEqual([0.4, 0.7])
  })

  it('fills from the left, shines when he is done, and goes without that when he breaks off', () => {
    const host = document.createElement('div'), d = createDoing(host), el = host.querySelector('.doing')!
    expect(el.className).toBe('doing')
    d.tick({ share: 0.1, word: 'Открываю' }, 0.016)
    expect([el.className, left(el)]).toEqual(['doing on', 10])
    for (let i = 0; i < 60; i++) d.tick({ share: 0.6 }, 0.016)
    expect(left(el)).toBe(60)
    // A blow: it glides there and does not jump.
    d.tick({ share: 0.9 }, 0.016)
    expect(left(el)).toBeGreaterThan(60)
    expect(left(el)).toBeLessThan(80)
    d.end()
    expect([el.className, left(el)]).toEqual(['doing full', 100])
    d.tick(null, 0.016)
    expect(el.className).toBe('doing full')
    // The next thing begins at the left end, and this time he walks away.
    d.tick({ share: 0.05 }, 0.016)
    expect([el.className, left(el)]).toEqual(['doing on', 5])
    d.tick(null, 0.016)
    expect([el.className, left(el)]).toEqual(['doing', 5])
  })

  it('says over his head what he does, also where there is no line', () => {
    const host = document.createElement('div'), d = createDoing(host), name = host.querySelector('.does') as HTMLElement
    d.tick({ word: 'Отрываю доски', head: [120, 80] }, 0.016)
    expect([name.className, name.textContent, name.style.transform, host.querySelector('.doing')!.className]).toEqual(['does on', 'Отрываю доски', 'translate(120.0px,80.0px) translate(-50%,-100%)', 'doing'])
    d.tick({ share: 0.2, word: 'Открываю', head: [121, 80], feet: [121, 130] }, 0.016)
    expect([name.textContent, host.querySelector('.doing')!.className]).toEqual(['Открываю', 'doing on'])
    d.end()
    expect([name.className, host.querySelector('.doing')!.className]).toEqual(['does', 'doing full'])
  })
})

describe('Sever: the white line in the running game', () => {
  let g: any, s: any
  const DT = 0.05, line = () => document.querySelector('#hud .doing')!, word = () => document.querySelector('#hud .does')!, tip = () => document.querySelector('#tip')!.textContent
  const run = (sec: number, until?: () => unknown) => { let t = 0; for (; t < sec && !until?.(); t += DT) { g.update(DT); if (!g.paused) g.animate(DT) } return t }
  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    window.history.replaceState({}, '', '/sever/index.html')
    // @ts-ignore: plain JS game module
    await (await import('../../sever/game.js')).ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
    if (g.panel.mode) g.panel.close(true)
  })
  const go = () => {
    Object.assign(s, { zone: 1, l: 0 })
    g.load(true)
    if (g.panel.mode) g.panel.close(true)
    g.foes.splice(0).forEach((f: any) => f.g?.removeFromParent())
  }
  // Somebody walks with him.
  const company = () => { s.follow = { k: 'gunsmith', hp: 100, left: 0, met: 1, go: 1, wave: 9, from: s.kills, his: 0 }; go(); return g.mate }
  beforeEach(() => { Object.assign(s, { begun: 9, step: 30, hp: 100, food: 90, water: 90, trips: 5, follow: null }); go() })

  it('fills while he searches, and is full when the things lie before him', () => {
    const o = g.world.objects.find((v: any) => v.loot && !v.seen)
    Object.assign(s, { x: o.x, z: o.z + 0.9, l: o.l || 0 })
    g.use(o)
    const seen: number[] = []
    run(3, () => { if (g.job) seen.push(left(line())); return !g.job })
    expect(seen.length).toBeGreaterThan(6)
    expect(seen).toEqual([...seen].sort((a, b) => a - b))
    expect([seen[1] < 40, seen.at(-1)! > 70, line().className, !!g.panel.mode]).toEqual([true, true, 'doing full', true])
    // What he has looked into already opens at once.
    g.panel.close(true)
    g.use(o)
    expect([g.job, !!g.panel.mode]).toEqual([null, true])
    g.panel.close(true)
  })

  it('fills while he helps his companion up, with a word over it, and goes when he walks away', () => {
    const m = company(), fall = () => { m.down = true; s.follow.hp = 0; Object.assign(m, { x: s.x + 0.8, z: s.z, l: s.l || 0 }); g.use(m) }
    fall()
    run(1)
    g.hud?.()
    expect([line().className, left(line()) > 35 && left(line()) < 60]).toEqual(['doing on', true])
    // It lies under his feet.
    const at = (line() as HTMLElement).style.transform.match(/-?[\d.]+/g)!.map(Number), [x, y] = g.project(s.x, 0, s.z)
    expect([Math.abs(at[0] - x) < 3, Math.abs(at[1] - y) < 3, at[0] > 0]).toEqual([true, true, true])
    g.changed()
    // What he does stands over his head, and nothing at the bottom.
    const high = word().getAttribute('style')!.match(/-?[\d.]+/g)!.map(Number)
    expect([word().className, word().textContent, tip(), Math.abs(high[0] - x) < 3, high[1] < y - 20]).toEqual(['does on', 'Помогаю встать', '', true, true])
    Object.assign(s, { x: s.x - 6 })
    run(0.2)
    expect([g.job, line().className, s.follow.hp]).toEqual([null, 'doing', 0])
    fall()
    run(3, () => s.follow.hp > 0)
    expect([Math.round(s.follow.hp), line().className]).toEqual([60, 'doing full'])
    s.follow = null
  })

  it('stands still for nothing: a window takes it away', () => {
    Object.assign(company(), { down: true, x: s.x + 0.8, z: s.z })
    s.follow.hp = 0
    g.use(g.mate)
    run(0.6)
    expect(line().className).toBe('doing on')
    g.panel.open('bag')
    expect(line().className).toBe('doing')
    g.panel.close(true)
    s.follow = null
  })
})
