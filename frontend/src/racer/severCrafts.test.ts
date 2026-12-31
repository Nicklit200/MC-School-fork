import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { START } from '../../sever/estate.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 90000, hookTimeout: 60000 })

// He builds his rooms with his own hands, in the real game: only the renderer is made of paper. A robot has one thumb, once a
// good one, and once a clumsy one that comes too early, slips off, lets go and forgets what it was doing.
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

type At = [number, number]
// @ts-ignore: plain JS game module
import * as labor from '../../sever/labor.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import { ITEMS, RECIPES } from '../../sever/data.js'
const SIZES: At[] = [[734, 373], [844, 390], [667, 375]]
describe('Sever crafts in the game', () => {
  let g: any, s: any, W = 734, H = 373
  const now = () => g.crafts.now
  const finger = (type: string, [x, y]: At, id = 3) => now()?.el.dispatchEvent(Object.assign(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true }), { pointerId: id, pointerType: 'touch' }))
  const at = (p: any): At => (Array.isArray(p) ? p : now().pixels(p)) as At
  const size = ([w, h]: At) => { [W, H] = [w, h]; Object.assign(window, { innerWidth: w, innerHeight: h }) }
  // What both of them see: places to touch must lie free on the glass, away from the cross.
  const free = (p: any, what: string) => { const [x, y] = at(p); for (const [v, max] of [[x, W], [y, H]]) { expect(v, what + ' at ' + [x, y].map(Math.round)).toBeGreaterThan(18); expect(v, what + ' at ' + [x, y].map(Math.round)).toBeLessThan(max - 14) } expect(x > W - 56 && y < 56, what + ' under the cross').toBe(false) }
  function seen(id: string) {
    const w = now()?.want
    if (!w) return
    const what = id + ' ' + w.how
    if (w.how === 'swipe') for (const p of w.path) free(p, what)
    else if (w.how === 'drag') { free(w.from, what + ' from'); free(w.to, what + ' to') }
    else free(w.at, what)
  }
  let q: any = {}
  function good(dt: number) {
    const w = now().want, put = (type: string, p: At) => { q.p = p; if (type === 'pointerdown') q.down = true; finger(type, p) }, up = () => { finger('pointerup', q.p); q.down = false; q.how = '' }
    if (q.up) { q.up = false; return up() }
    if (!w) { if (q.down) up(); return }
    if (q.how !== w.how && q.down) return up()
    q.how = w.how
    if (w.how === 'tap') { if (w.good && !q.down) { put('pointerdown', at(w.at)); q.up = true } }
    else if (w.how === 'hold') { if (!q.down) put('pointerdown', at(w.at)) }
    else if (w.how === 'drag') { const a = at(w.from), b = at(w.to); if (!q.down) { if (w.free) { q.a = a; q.u = 0; put('pointerdown', a) } } else { q.u = Math.min(1, q.u + dt / 0.5); put('pointermove', [q.a[0] + (b[0] - q.a[0]) * q.u, q.a[1] + (b[1] - q.a[1]) * q.u + 22 * q.u]) } }
    else if (w.how === 'pull') { if (!q.down) { if (w.free) { q.a = at(w.at); q.u = 0; put('pointerdown', q.a) } } else { q.u += dt / 0.4; if (q.u > 1.1) up(); else put('pointermove', [q.a[0] + w.dir[0] * w.long * q.u, q.a[1] + w.dir[1] * w.long * q.u]) } }
    else if (w.how === 'turn') { const c = at(w.at); q.an = (q.an || 0) + dt * 9; put(q.down ? 'pointermove' : 'pointerdown', [c[0] + Math.cos(q.an) * w.r, c[1] + Math.sin(q.an) * w.r]) }
    else if (w.how === 'swipe') { const p = at(w.next); if (!q.down) put('pointerdown', p); else { const k = Math.min(1, dt * 9); put('pointermove', [q.p[0] + (p[0] - q.p[0]) * k, q.p[1] + (p[1] - q.p[1]) * k]) } }
  }
  // A die of its own, so that every run is the same.
  let seed = 7
  const die = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 }, off = (n: number) => (die() - 0.5) * 2 * n
  function clumsy(dt: number) {
    const w = now().want, put = (type: string, p: At) => { q.p = p; if (type === 'pointerdown') q.down = true; finger(type, p) }, up = (kind = 'pointerup') => { finger(kind, q.p); q.down = false; q.wait = 0.1 + die() * 0.4 }
    if ((q.wait = (q.wait || 0) - dt) > 0) return
    // A second finger, a palm on the edge, a tap somewhere: all of that happens.
    if (die() < 0.02) { finger('pointerdown', [die() * W, H - 30], 9); finger('pointerup', [die() * W, H - 30], 9) }
    if (!w) { if (q.down) up(); else if (die() < 0.04) { put('pointerdown', [W * 0.2 + die() * W * 0.6, H * 0.4 + die() * H * 0.5]); q.t = 0.1 } return }
    if (q.how !== w.how && q.down) { q.how = w.how; return up() }
    q.how = w.how
    // Now and then somebody rings, and his thumb is gone.
    if (q.down && die() < 0.006) return up('pointercancel')
    if (w.how === 'tap') { if (q.down) up(); else { const [x, y] = at(w.at); put('pointerdown', [x + off(26), y + off(26)]); q.wait = 0.05 } }
    else if (w.how === 'hold') { if (!q.down) { const [x, y] = at(w.at); put('pointerdown', [x + off(22), y + off(22)]); q.t = 0.25 + die() * 0.7 } else if ((q.t -= dt) < 0) up() }
    else if (w.how === 'drag') {
      const b = at(w.to)
      if (!q.down) { const a = at(w.from); q.a = [a[0] + off(24), a[1] + off(24)]; q.u = 0; q.bad = die() < 0.35; put('pointerdown', q.a) }
      else { q.u = Math.min(1, q.u + dt / 0.7); const c: At = q.bad ? [b[0] + (q.a[0] > W / 2 ? -190 : 190), b[1] + 60] : [b[0] + 16, b[1] + 26]; put('pointermove', [q.a[0] + (c[0] - q.a[0]) * q.u + off(5), q.a[1] + (c[1] - q.a[1]) * q.u + off(5)]); if (q.u >= 1 && (q.bad || die() < 0.1)) up() }
    }
    else if (w.how === 'pull') { if (!q.down) { const [x, y] = at(w.at); q.a = [x + off(28), y + off(28)]; q.u = 0; q.far = 0.45 + die() * 0.8; put('pointerdown', q.a) } else { q.u += dt / 0.45; if (q.u > q.far) up(); else put('pointermove', [q.a[0] + w.dir[0] * w.long * q.u + off(9), q.a[1] + w.dir[1] * w.long * q.u + off(9)]) } }
    else if (w.how === 'turn') { const c = at(w.at); q.an = (q.an || 0) + dt * (die() < 0.12 ? -6 : 7); put(q.down ? 'pointermove' : 'pointerdown', [c[0] + Math.cos(q.an) * w.r * (0.7 + die() * 0.6), c[1] + Math.sin(q.an) * w.r * (0.7 + die() * 0.6)]) }
    else if (w.how === 'swipe') { const p = at(w.next); if (!q.down) put('pointerdown', [p[0] + off(14), p[1] + off(14)]); else { const k = Math.min(1, dt * 6); put('pointermove', [q.p[0] + (p[0] - q.p[0]) * k + off(4), q.p[1] + (p[1] - q.p[1]) * k + off(4)]); if (die() < 0.015) up() } }
  }

  const lay = (things: Record<string, number>) => { for (const [k, n] of Object.entries(things)) for (let r = n; r > 0;) { const m = Math.min(r, ITEMS[k].max || 1); s.chest.push(inv.make(k, m)); r -= m } stock.arrange(s) }
  const goods = () => { const m: Record<string, number> = {}, add = (o: any) => { for (const [k, n] of Object.entries(o || {})) m[k] = (m[k] || 0) + (n as number) }; add(stock.tally([...s.chest, ...s.closet, ...s.bag])); for (const b of [...s.built, s.stove]) add(b?.mine?.took); return m }
  const home = (level: number, things: Record<string, number>) => {
    s.chest.length = 0; s.bag.fill(null); s.built.length = 0; s.stove = { t: 'stove' }; s.orders = {}; s.keep = {}
    s.estate = { ...START, house: 1, workshop: 1, smeltery: level, carpentry: level }; s.folk = level > 1 ? { smelter: { x: -11, z: -3, rot: 0 }, carpenter: { x: -11, z: 2, rot: 0 } } : {}
    s.built.push({ t: 'furnace', x: -13.7, z: -2.7, rot: 1.57, grade: level - 1 }, { t: 'saw', x: -12.8, z: 3.2, rot: 1.57, grade: level - 1 }, ...Array.from({ length: 6 }, (_, i) => ({ t: 'wardrobe', x: i, z: -14, rot: 0 })))
    lay(things); g.load(); g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
  }
  const beside = (t: string) => { const o = g.world.objects.find((v: any) => v.t === t); Object.assign(s, { x: (o.desk || o).x + 1.1, z: (o.desk || o).z, l: 0 }); g.unstick(s); return o }
  function play(thumb: (dt: number) => void, most = 200, until?: () => boolean, what = '') {
    let t = 0, asked = '', still = 0
    q = {}
    const dt = 1 / 60
    for (; t < most && g.crafts.on; t += dt) {
      const n = now(), how = n.want?.how || ''
      if (how !== asked) { asked = how; still = how ? 0.3 : 0 }
      if (still > 0 && (still -= dt) <= 0) seen(what)
      if (still <= 0) thumb(dt)
      g.crafts.frame(dt)
      if (until?.()) break
    }
    return t
  }
  const go = () => { for (let i = 0; i < 400 && !g.crafts.on; i++) g.update(1 / 20) }
  let shouts: any[] = []
  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    await (await import('../../sever/game.js')).ready
    g = (window as any).sever; s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
    Object.assign(s.count, { 'open:chest': 1, 'equip:weapon': 1 })
  }, 60000)
  beforeEach(() => { size(SIZES[0]); if (g.panel.mode) g.panel.close(true); Object.assign(s, { zone: 0, step: 99, wave: 0, time: 5000, hp: 90, food: 90, water: 90 }); seed = 7; shouts = []; for (const k of ['error', 'warn'] as const) vi.spyOn(console, k).mockImplementation((...a) => { shouts.push(a.map(String).join(' ').slice(0, 400)) }) })
  afterEach(() => { vi.restoreAllMocks(); if (g.crafts.on) { g.crafts.close(); for (let i = 0; i < 30 && g.crafts.on; i++) g.crafts.frame(0.05) } })

  const ALL2: [string, string, number][] = [['furnace', 'ingot', 1], ['furnace', 'copperbar', 1], ['furnace', 'steel', 1], ['furnace', 'titanbar', 2], ['furnace', 'tube', 1], ['furnace', 'disc', 2], ['saw', 'plank', 1], ['saw', 'birchplank', 1], ['saw', 'oakplank', 2], ['saw', 'mapleplank', 1]]
  for (const [i, [t, k, level]] of ALL2.entries()) for (const n of [1, t === 'saw' ? 6 : 5, 13]) for (const [who, thumb] of [['good', good], ['clumsy', clumsy]] as const) {
    if (who === 'clumsy' && n === 13) continue
    it([t, k, n, who].join(' '), () => {
      size(SIZES[(i + n) % 3])
      const cost = RECIPES[k].cost, need = Object.fromEntries(Object.entries(cost).map(([q, c]) => [q, (c as number) * n + 1]))
      s.count = { ...Object.fromEntries(Object.entries(s.count).filter(([q]) => !/^(by|go):/.test(q))), 'craft:titanbar': 1 }
      home(level, need)
      const o = beside(t), before = goods(), made = s.count['craft:' + k] || 0
      g.panel.open('craft', { tab: t, recipe: k, times: n })
      const b = document.querySelector('[data-op="make"]') as HTMLButtonElement
      expect(b.textContent).toContain('своими руками')
      b.click(); go()
      expect(g.crafts.on, 'opens').toBe(true)
      void o
      const sec = play(thumb, 240, undefined, k)
      const after = goods(), got = (after[k] || 0) - (before[k] || 0), extra = got / labor.batch(k) - n
      console.info([t, k, n, who].join(' ').padEnd(28), sec.toFixed(1) + ' s', 'extra', extra)
      expect([g.crafts.on, shouts]).toEqual([false, []])
      for (const [q, c] of Object.entries(cost)) expect(before[q] - (after[q] || 0), q).toBe((c as number) * n)
      expect(extra).toBeGreaterThanOrEqual(0); expect(extra).toBeLessThanOrEqual(Math.floor(n / (t === 'saw' ? 6 : 5)))
      expect([labor.mineOf(s, t), (s.count['craft:' + k] || 0) - made]).toEqual([null, got])
    })
  }
  it('is left at any moment, and nothing is lost', () => {
    for (const [t, k] of [['furnace', 'steel'], ['saw', 'mapleplank']] as const) for (let i = 0; i < 14; i++) {
      const cost = RECIPES[k].cost, n = 12
      home(1, Object.fromEntries(Object.entries(cost).map(([q, c]) => [q, (c as number) * n])))
      beside(t); const before = goods()
      labor.start(s, t, k, n); g.crafts.open(t)
      play(good, 0.3 + i * 2.3)
      const mid = labor.mineOf(s, t), done = mid ? mid.done : n
      // The page goes away and comes back.
      const saved = inv.restore(JSON.stringify(s), null)
      expect(saved.built.find((b: any) => b.t === t).mine).toEqual(mid || undefined)
      if (g.crafts.on) { if (i % 3 === 0) now().el.querySelector('.shut').dispatchEvent(new MouseEvent('click', { bubbles: true })); else if (i % 3 === 1) dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true })); else s.wave = 1 }
      for (let j = 0; j < 20 && g.crafts.on; j++) g.crafts.frame(1 / 30)
      s.wave = 0
      expect(g.crafts.on).toBe(false)
      const after = goods(), own = labor.mineOf(s, t)
      for (const [q, c] of Object.entries(cost)) expect(before[q] - (after[q] || 0), k + ' ' + q + ' ' + i).toBe((c as number) * (own ? own.done : n))
      expect(own ? own.done : n).toBeGreaterThanOrEqual(done)
      if (own) { expect(g.goal ? labor.waits(s, t) : true).toBe(true); expect(labor.label(s, t)).toMatch(/^Продолжить: /) }
      expect(document.querySelector('#hands')).toBe(null)
    }
    expect(shouts).toEqual([])
  })
  it('lets an old fire burn down as it was, and what is put on after it is his own work', () => {
    home(1, { iron: 40, log: 40 })
    const b = s.built.find((v: any) => v.t === 'furnace'); beside('furnace')
    b.mine = { k: 'ingot', n: 3, done: 1, t: 2, took: { iron: 2, log: 1 } }
    expect([labor.fires(s), labor.waits(s, 'furnace')]).toEqual([['furnace'], false])
    for (let t = 0; t < 9; t += 1 / 20) g.update(1 / 20)
    expect([labor.mineOf(s, 'furnace'), goods().ingot]).toEqual([null, 2])
    b.mine = { k: 'ingot', n: 3, done: 1, t: 2, took: { iron: 2, log: 1 } }
    labor.start(s, 'furnace', 'ingot', 2)
    expect([labor.fires(s), labor.waits(s, 'furnace'), labor.label(s, 'furnace')]).toEqual([[], true, 'Продолжить: слиток железа, 1 из 5'])
  })
})
