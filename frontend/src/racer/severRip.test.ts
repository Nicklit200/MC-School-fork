import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { BLADE, LONG, LOT, WOOD, cut, feed, hardAt, knotsOf } from '../../sever/rip.js'
// @ts-ignore: plain JS game module
import { START } from '../../sever/estate.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as labor from '../../sever/labor.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import { ITEMS } from '../../sever/data.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 90000, hookTimeout: 60000 })

// The saw: first its rules with thumbs of all kinds, then the real thing in the real game, where only the renderer is made of paper.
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
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))

type At = [number, number]
type Knot = { x: number; w: number }
const { max, min, round, abs, hypot } = Math, mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length, KINDS = Object.keys(WOOD)
const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

// v: his pace in clear wood, in logs a second. ease: how much he slows down for a knot he sees, ahead: how early, blind: how many of them he does not see. listen: how
// much he gives way when the blade sinks, late: seconds until he does. err: how unsteady his thumb is, wood: how much he respects hard wood, learn: what the second board teaches.
const THUMB: Record<string, any> = {
  good: { v: 0.66, ease: 0.75, ahead: 0.07, late: 0.15, listen: 0.9, err: 0.1, wood: 0.95, learn: 0.04, blind: 0.04 },
  careful: { v: 0.6, ease: 0.7, ahead: 0.06, late: 0.18, listen: 0.85, err: 0.15, wood: 0.92, learn: 0.06, blind: 0.03 },
  ordinary: { v: 0.6, ease: 0.5, ahead: 0.045, late: 0.24, listen: 0.7, err: 0.22, wood: 0.85, learn: 0.08, blind: 0.16 },
  clumsy: { v: 0.5, ease: 0.25, ahead: 0.03, late: 0.36, listen: 0.45, err: 0.3, wood: 0.6, learn: 0.12, blind: 0.5 },
  hasty: { v: 1.05, ease: 0, ahead: 0, late: 0.3, listen: 0.25, err: 0.3, wood: 0.3, learn: 0, blind: 1 },
}
function saws(r: () => number, th: any, k: string, knots: Knot[], known: boolean, soft: boolean, fps = 60) {
  const q = cut(k, knots, soft), w = q.w, dt = 1 / fps, seen: number[] = [], eyes = knots.filter(() => r() > th.blind * (known ? 0.6 : 1))
  let t = 0, wob = 0, goal = 0, next = 0, stuck = 0, wedge = !w.pinch
  q.turn = 0.8
  while (t < 40) {
    t += dt; seen.push(q.turn)
    if ((next -= dt) < 0) { next = 0.2 + r() * 0.2; goal = (r() + r() + r() - 1.5) * 1.6 }
    wob += (goal - wob) * min(1, dt * 9)
    const heard = seen[max(0, seen.length - 1 - round(th.late / dt))], hard = max(...[0, 0.33, 0.66, 1].map((a) => hardAt(w, eyes, min(LONG, q.x + th.ahead * a)))) / w.hard, care = th.ease * (known ? 1 + th.learn * 3 : 1)
    let v = (th.v * (known ? 1 + th.learn : 1) * (1 + th.err * wob)) / w.hard ** th.wood / (1 + care * (hard - 1))
    if (heard < 0.62) v *= 1 - th.listen * (0.62 - heard) * 2.4
    if (!wedge && q.x > w.pinch[0]) { wedge = true; t += 0.6 + th.late * 0.3 }
    if (feed(q, dt, max(0.05, v) * dt, true)) break
    if (q.stuck) stuck++
  }
  return { t, stuck, scar: q.scar as string, x: q.x as number }
}
// One log: the slab first, then as many boards as this wood asks for, and the golden one as long as he has made no mistake.
function log(seed: number, th: any, k: string, soft = false, fps = 60) {
  const r = dice(seed), { own } = WOOD[k], knots = knotsOf(k, r) as Knot[]
  let t = 1.2 + saws(r, th, k, knots, false, soft, fps).t, bad = 0, done = true, all = own
  for (let i = 0; i < all; i++) { const a = saws(r, th, k, knots, true, soft, fps); t += a.t + 0.36; if (a.scar) bad++; done &&= a.x >= LONG; if (i === own - 1 && own === LOT && !bad) all++ }
  return { t, bad: bad / own, done, clean: !bad }
}
const many = (who: string, k: string, fps = 60, n = 100) => { const l = Array.from({ length: n }, (_, i) => log(i * 13 + 6, THUMB[who], k, who === 'clumsy', fps)); return { won: mean(l.map((q) => +q.clean)), lost: mean(l.map((q) => q.bad)), sec: mean(l.map((q) => q.t)), done: l.every((q) => q.done) } }

describe('Sever saw: the rules', () => {
  for (const k of KINDS) it('can be done without a mistake by whoever takes care, and spoils it for whoever does not: ' + k, () => {
    const all = Object.fromEntries(Object.keys(THUMB).map((who) => [who, many(who, k)]))
    console.info(k.padEnd(11), Object.entries(all).map(([who, q]) => who + ' clean ' + round(q.won * 100) + ' %, spoilt ' + round(q.lost * 100) + ' %, ' + q.sec.toFixed(0) + ' s').join(' | '))
    for (const q of Object.values(all)) expect(q.done).toBe(true)
    expect(all.good.won).toBeGreaterThanOrEqual(0.8)
    expect(all.careful.won).toBeGreaterThanOrEqual(0.8)
    expect(all.ordinary.won).toBeGreaterThanOrEqual(0.4)
    expect(all.ordinary.won).toBeGreaterThan(all.hasty.won)
    // Where there are knots in every log haste wins nothing. Birch and maple may be clear for once.
    expect(all.hasty.won).toBeLessThanOrEqual(WOOD[k].knots[0] ? 0 : 0.55)
    expect(all.hasty.lost).toBeGreaterThan(WOOD[k].knots[0] ? 0.9 : 0.33)
    // And it is hardly any faster.
    expect(all.hasty.sec).toBeGreaterThan(all.good.sec * 0.85)
    expect(all.good.sec).toBeLessThan(26)
    expect(all.hasty.sec).toBeLessThan(55)
  })
  it('is the same game with sixty, thirty and twenty pictures a second', () => {
    for (const k of KINDS) for (const who of ['ordinary', 'hasty']) { const l = [60, 30, 20].map((fps) => many(who, k, fps, 60)); for (const q of l) { expect(abs(q.won - l[0].won), k + ' ' + who).toBeLessThan(0.16); expect(abs(q.sec / l[0].sec - 1), k + ' ' + who).toBeLessThan(0.25) } }
  })
  // A thumb that pushes as told: how fast, at which place of the log.
  const push = (k: string, knots: Knot[], v: (q: any) => number, soft = false, most = 60) => { const q = cut(k, knots, soft); q.turn = 0.8; let stuck = 0, low = 1; const at: number[] = []; for (let t = 0; t < most; t += 1 / 60) { const m = v(q), x = q.x; if (feed(q, 1 / 60, max(0, m) / 60, m >= 0)) return { q, stuck, low, at, t }; if (q.stuck) { stuck++; at.push(x) } low = min(low, q.turn) } return { q, stuck, low, at, t: most } }
  it('lets him push through clear wood, but wants patience at a knot', () => {
    const knot = [{ x: 0.5, w: 0.05 }]
    expect([push('plank', [], () => 0.85).q.scar, push('plank', knot, (q) => (abs(q.x - 0.5) < 0.12 ? 0.4 : 0.85)).q.scar]).toEqual(['', ''])
    const hard = push('plank', knot, () => 0.75)
    expect(hard.q.scar).toBe('stuck')
    // It sticks at the knot and nowhere else.
    for (const x of hard.at) expect(abs(x - 0.5)).toBeLessThan(0.1)
  })
  it('gives him time to answer: from the first sinking to the jam it is never shorter than a thumb needs', () => {
    for (const k of KINDS) for (const v of [0.8, 1.2, 1.8, 3]) {
      const q = cut(k, [{ x: 0.5, w: 0.054 }]); q.turn = 0.85; let sunk = -1
      for (let t = 0; t < 20; t += 1 / 60) { if (feed(q, 1 / 60, v / 60, true)) break; if (sunk < 0 && q.x > 0.36 && q.turn < 0.7) sunk = t; if (q.stuck) { expect(t - sunk, k + ' ' + v).toBeGreaterThan(0.24); break } }
    }
  })
  it('lets the quickest thumb through clear pine without a scar', () => {
    for (const v of [0.8, 1.3, 1.9, 2.6, 5]) expect([v, push('plank', [], () => v).q.scar]).toEqual([v, ''])
  })
  it('helps him at once when he slows down', () => {
    for (const k of KINDS) for (const w of [0.042, 0.054, 0.066]) { let warned = false; const r = push(k, [{ x: 0.5, w }], (q) => { if (q.x > 0.35 && q.turn < 0.56) warned = true; return warned ? 0.16 : 0.62 / q.w.hard }); expect(r.stuck, k + ' ' + w).toBe(0) }
  })
  it('burns birch when he creeps, but not when he takes his finger away, and never the first time', () => {
    expect([push('birchplank', [], () => 0.3).q.scar, push('birchplank', [], () => 0.6).q.scar, push('birchplank', [], () => 0.3, true).q.scar, push('plank', [], () => 0.2).q.scar]).toEqual(['burnt', '', '', ''])
    let t = 0; expect(push('birchplank', [], () => ((t += 1 / 60) % 1 < 0.45 ? 0.62 : -1)).q.scar).toBe('')
  })
  it('is slower in oak, and closes on the blade only in maple', () => {
    expect(push('oakplank', [], () => 0.85).q.scar).not.toBe('')
    expect(push('oakplank', [], () => 0.5).q.scar).toBe('')
    expect(KINDS.filter((k) => WOOD[k].pinch)).toEqual(['mapleplank'])
    expect([WOOD.mapleplank.pinch[0] > 0.2, WOOD.mapleplank.pinch[1] < 0.8]).toEqual([true, true])
  })
  it('always comes through, whatever a thumb does', () => {
    for (const k of KINDS) for (let i = 0; i < 25; i++) {
      const r = dice(i + 90), q = cut(k, knotsOf(k, r)); let t = 0, v = 0, back = 0
      while (t < 120) { t += 1 / 60; if (r() < 0.06) v = r() < 0.3 ? -1 : r() * 7; const x = q.x; if (feed(q, 1 / 60, max(0, v) / 60, v >= 0)) break; back = max(back, x - q.x); for (const n of [q.x, q.turn, q.v, q.u]) expect(Number.isFinite(n)).toBe(true) }
      expect(q.x, k + ' ' + i).toBe(LONG); expect(back).toBeLessThanOrEqual(BLADE.back + 1e-9)
    }
  })
  it('puts the knots where he can see them early enough', () => {
    for (const k of KINDS) { const seen = new Set<number>(); for (let i = 0; i < 300; i++) { const l = knotsOf(k, dice(i)) as Knot[]; seen.add(l.length); l.forEach((q, j) => { expect(q.x).toBeGreaterThan(0.2); expect(q.x).toBeLessThan(0.9); if (j) expect(q.x - l[j - 1].x).toBeGreaterThan(0.08) }) } expect([min(...seen), max(...seen)]).toEqual(WOOD[k].knots) }
  })
})

describe('Sever saw in the game', () => {
  let g: any, s: any, W = 734, H = 373, q: any = {}, shouts: string[] = []
  const now = () => g.crafts.now, saw = () => now().k.saw
  const finger = (type: string, [x, y]: At) => now()?.el.dispatchEvent(Object.assign(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true }), { pointerId: 3, pointerType: 'touch' }))
  const put = (type: string, p: At) => { q.p = p; q.down = type !== 'pointerup'; finger(type, p) }, spot = (p: any): At => (Array.isArray(p) ? p : now().pixels(p)).slice(0, 2) as At
  const taps = (w: any) => { if (q.down) put('pointerup', q.p); else if (w.good) put('pointerdown', spot(w.at)) }
  function good(dt: number) {
    const w = now().want
    if (!w || (q.how && q.how !== w.how)) { if (q.down) put('pointerup', q.p); q.how = w?.how; return }
    q.how = w.how
    if (w.how === 'tap') return taps(w)
    const p = spot(w.next), k = min(1, dt * 9)
    put(q.down ? 'pointermove' : 'pointerdown', q.down ? [q.p[0] + (p[0] - q.p[0]) * k, q.p[1] + (p[1] - q.p[1]) * k] : p)
  }
  // So many points of the glass in a second, whatever comes.
  const wild = (fast: number) => (dt: number) => {
    const w = now().want
    if (!w) { if (q.down) put('pointerup', q.p); return }
    if (w.how === 'tap') return taps(w)
    if (!q.down || q.p[0] < 80) { if (q.down) put('pointerup', q.p); return put('pointerdown', [...(w.path[0] as At)] as At) }
    put('pointermove', [q.p[0] - fast * dt, q.p[1]])
  }
  const goods = () => { const m: Record<string, number> = {}, add = (o: any) => { for (const [k, n] of Object.entries(o || {})) m[k] = (m[k] || 0) + (n as number) }; add(stock.tally([...s.chest, ...s.closet, ...s.bag])); for (const b of s.built) add(b?.mine?.took); return m }
  // luck: a die of its own, so that every run saws the same logs.
  function open(k: string, n: number, { level = 1, went = 0, size = [734, 373] as At, luck = 11 } = {}) {
    ;[W, H] = size; Object.assign(window, { innerWidth: W, innerHeight: H })
    s.count = Object.fromEntries(Object.entries(s.count).filter(([c]) => !/^(by|go|clean|table|before):/.test(c)))
    if (went) Object.assign(s.count, { 'go:carpentry': went, ['by:' + k]: 9 })
    s.chest.length = 0; s.bag.fill(null); s.built.length = 0; s.orders = {}; s.keep = {}; s.estate = { ...START, house: 1, workshop: 1, carpentry: level }; s.folk = level > 1 ? { carpenter: { x: -11, z: 2, rot: 0 } } : {}
    s.built.push({ t: 'saw', x: -12.8, z: 3.2, rot: 1.57, grade: level - 1 }, ...Array.from({ length: 6 }, (_, i) => ({ t: 'wardrobe', x: i, z: -14, rot: 0 })))
    for (const w of ['log', 'birchlog', 'oaklog', 'maplelog']) for (let r = 60; r > 0; r -= ITEMS[w].max || 1) s.chest.push(inv.make(w, min(r, ITEMS[w].max || 1)))
    stock.arrange(s); g.load(); g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
    const o = g.world.objects.find((v: any) => v.t === 'saw'); Object.assign(s, { x: (o.desk || o).x + 1.1, z: (o.desk || o).z, l: 0 }); g.unstick(s)
    g.panel.open('craft', { tab: 'saw', recipe: k, times: n }); vi.spyOn(Math, 'random').mockImplementation(dice(luck)); (document.querySelector('[data-op="make"]') as HTMLButtonElement).click()
    for (let i = 0; i < 400 && !g.crafts.on; i++) g.update(1 / 20)
    expect(g.crafts.on).toBe(true); q = {}
  }
  function play(thumb: (dt: number) => void, look?: (t: number) => unknown, most = 200) { let t = 0; for (; t < most && g.crafts.on; t += 1 / 60) { thumb(1 / 60); g.crafts.frame(1 / 60); if (g.crafts.on && look?.(t)) break } return t }
  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    await (await import('../../sever/game.js')).ready
    g = (window as any).sever; s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
    Object.assign(s.count, { 'open:chest': 1, 'equip:weapon': 1 })
  }, 180000)
  beforeEach(() => { if (g.panel.mode) g.panel.close(true); Object.assign(s, { zone: 0, step: 99, wave: 0, time: 5000, hp: 90, food: 90, water: 90 }); shouts = []; for (const k of ['error', 'warn'] as const) vi.spyOn(console, k).mockImplementation((...a) => { shouts.push(a.map(String).join(' ').slice(0, 400)) }) })
  afterEach(() => { vi.restoreAllMocks(); if (g.crafts.on) { g.crafts.close(); for (let i = 0; i < 30 && g.crafts.on; i++) g.crafts.frame(0.05) } })

  // All boards that lie somewhere just now: of the log, and those that came by themselves. low: how high, z: how near to him.
  const lying = () => { const S = saw(), list: { low: number; z: number; flat: boolean }[] = []; for (const [L, a, b] of [[S.log, 1, S.log?.boards], [S.more, 0, S.more?.n - 1]] as any[]) if (L) for (let i = a; i <= b; i++) if (!L.off[i] && !(L === S.log && i >= S.piece && !S.over)) { const p = L.mesh.geometry.attributes.position.array, l: number[] = [], z: number[] = []; for (let v = L.from[i]; v < L.from[i + 1]; v++) { l.push(p[v * 3 + 1]); z.push(p[v * 3 + 2]) } list.push({ low: min(...l), z: mean(z), flat: max(...l) - min(...l) < 0.032 }) } return list }
  for (const [i, k] of KINDS.entries()) it('saws ' + k + ' at every size, and nothing is in the way', () => {
    const size = ([[734, 373], [667, 375], [844, 390], [734, 373]] as At[])[i], before = goods()
    open(k, LOT, { size, level: i > 1 ? 2 : 1, luck: 20 + i })
    let calls = 0, faces = 0, cuts = 0, was = false, arms = 0, tick = 0
    const sec = play(good, () => {
      const n = now(), S = saw(), L = S.log, at = (x: number, y: number, z: number) => n.pixels(S.at({ x, y, z }))
      if (!L) return
      // The line of text stays above the blade.
      if (n.want) expect(at(0, 0.87 + 0.4, 0)[1], 'the blade and the line of text').toBeGreaterThan(44)
      const cutting = n.want?.how === 'swipe'
      if (cutting && !was) cuts++
      was = cutting
      if (cutting && S.x > 0.02) {
        // The knots that are still to come: on the glass, and no arm over them.
        const X = 0.405 + 0.45 - S.x * 0.9, z = L.edges[S.piece] - L.edges[S.piece + 1]
        for (const u of L.uni.knots.value) if (u.z > 0) {
          const kx = X + u.x; if (kx < 0.34 || kx > 0.95) continue
          const [x, y] = at(kx, 0.885 + L.R + L.edges[S.piece] * Math.tan(u.y), z)
          expect(x).toBeLessThan(W - 8); expect(y).toBeLessThan(H * 0.72); expect(y).toBeGreaterThan(44)
          for (const h of n.k.hands) { const a = n.pixels(h.p), b = n.pixels(h.elbow), dx = b[0] - a[0], dy = b[1] - a[1], f = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); if (hypot(a[0] + dx * f - x, a[1] + dy * f - y) < 24) arms++ }
        }
      }
      if (tick++ % 30 === 0) { const count = (root: any) => { let c = 0, f = 0; root.traverseVisible((m: any) => { if (!(m.isMesh || m.isPoints) || !m.material) return; const l = min(m.geometry.drawRange.count, m.geometry.index?.count ?? m.geometry.attributes.position?.count ?? 0) / 3 * (m.isInstancedMesh ? m.count : 1), d = m.castShadow ? 2 : 1; c += d; f += m.isPoints ? 0 : l * d }); return [c, f] }; calls = max(calls, count(n.scene)[0]); faces = max(faces, count(S.blade.parent)[1]) }
    })
    const got = (goods()[k] || 0) - (before[k] || 0)
    console.info(k.padEnd(11), size.join('x'), sec.toFixed(1) + ' s', got, 'boards,', cuts, 'cuts, at most', calls, 'calls,', round(faces), 'triangles of its own')
    expect([g.crafts.on, shouts, arms]).toEqual([false, [], 0])
    expect(got).toBe(LOT + 1); expect(sec).toBeGreaterThan(14); expect(sec).toBeLessThan(33)
    expect(calls).toBeLessThanOrEqual(45); expect(faces).toBeLessThan(15000)
  })
  it('lays every board on the pile, and none of them hangs in the air, also when they come by themselves', () => {
    for (const [k, n] of [['oakplank', 12], ['plank', 35]] as const) {
      open(k, n)
      let last: any[] = [], heaps: number[] = []
      play(good, () => { const S = saw(); if (S.over) { last = lying(); heaps = [...S.heaps] } })
      const got = labor.yieldOf(n, 1)
      expect([k, last.length, heaps.reduce((a, b) => a + b, 0), last.every((q) => q.flat), shouts]).toEqual([k, got, got, true, []])
      // One pile, or two beside each other when it would be too high for him.
      for (const [m, near] of [[0, (z: number) => z > 0.24], [1, (z: number) => z < 0.24]] as const) { const l = last.filter((q) => near(q.z)).map((q) => q.low).sort((a, b) => a - b); expect(l.length, k + ' pile ' + m).toBe(heaps[m]); l.forEach((h, i) => expect(abs(h - (0.885 + i * 0.026)), k + ' board ' + i + ' of pile ' + m).toBeLessThan(0.012)) }
      expect(max(...heaps)).toBeLessThanOrEqual(20); expect(heaps[1] > 0).toBe(got > 17)
    }
  })
  it('is over after one log, whatever he has ordered, and takes hardly longer for ninety nine than for six', () => {
    const go = (n: number, went = 0) => { open('plank', n, { went }); const logs = new Set<any>(); let cuts = 0, was = false, told: any; const sec = play(good, () => { const S = saw(), on = now().want?.how === 'swipe'; if (S.log) logs.add(S.log); if (on && !was) cuts++; was = on; told = now().k.log?.[0] || told }); return { sec, logs: logs.size, cuts, told } }
    const [six, twelve, most] = [6, 12, 99].map((n) => go(n)), often = go(99, 6)
    console.info('six', six.sec.toFixed(1), 'twelve', twelve.sec.toFixed(1), 'ninety nine', most.sec.toFixed(1), 'after many times', often.sec.toFixed(1))
    // The slab, six boards and the golden one. Later the slab and three boards, and he sees the rest of the log go by itself.
    expect([six, twelve, most, often].map((q) => [q.logs, q.cuts])).toEqual([[1, 8], [1, 8], [1, 8], [1, 4]])
    expect(most.sec).toBeLessThan(six.sec + 2.2); expect(most.sec).toBeLessThan(30); expect(six.sec).toBeGreaterThan(16)
    expect(often.sec).toBeLessThan(six.sec * 0.65)
    // What comes by itself comes quickly.
    for (const q of [six, twelve, most]) expect(q.told.whole - q.told.sec).toBeLessThan(3)
    expect(shouts).toEqual([])
  })
  it('breaks what he has forced, and he gets as much less as it says', () => {
    for (const k of KINDS) for (const n of k === 'plank' ? [1, 3, 6, 35] : [12]) {
      open(k, n, { went: 2 }); const from = goods(); let told: any, line = '', split = 0
      const sec = play(wild(330), () => { told = now().k.log?.[0] || told; split = max(split, saw().split.length); if (told && !line) line = now().line })
      const got = (goods()[k] || 0) - (from[k] || 0), want = labor.yieldOf(n, labor.skillOf(told.bad, told.own))
      expect([k, n, g.crafts.on, got, line, sec < 60]).toEqual([k, n, false, want, labor.verdict(k, n, want, told.skill), true])
      // What he has spoilt has broken before his eyes, as many of them as he has lost and the one for which the golden one stood in.
      expect(split, k + n).toBe(min(n - want + +(n > 4), told.bad)); if (WOOD[k].knots[0] && n > 1) expect(want).toBeLessThan(n)
    }
    expect(shouts).toEqual([])
  })
  it('gives back what it has taken, however often he comes', () => {
    const materials = new Set<any>()
    for (let i = 0; i < 6; i++) {
      open(KINDS[i % 4], i > 3 ? LOT * 2 + 1 : LOT + 1, { went: i, luck: 40 + i }); const gone = new Set<any>(), own: any[] = []
      // He also goes in the middle of a board, and while the pile grows.
      play(i % 2 && i < 4 ? wild(260) : good, (t) => { const S = saw(); for (const m of [S.log, S.more, ...S.split].filter(Boolean).map((l: any) => l.mesh).concat(S.blade)) if (!own.includes(m)) { own.push(m); m.geometry.addEventListener('dispose', () => gone.add(m)); materials.add(m.material) } return (i === 1 && t > 9) || (i > 3 && !!S.more) })
      if (g.crafts.on) { g.crafts.close(); for (let j = 0; j < 30 && g.crafts.on; j++) g.crafts.frame(0.05) }
      expect([own.length > 1, own.length - gone.size, document.querySelector('#hands')]).toEqual([true, 0, null])
    }
    // The paints are kept and used again: one for the blade, no more than four for the wood.
    expect(materials.size).toBeLessThanOrEqual(5)
    expect(shouts).toEqual([])
  })
  it('says little, and in words he can read in a moment', () => {
    const code = ['sawing', 'timber', 'sawblade'].map((f) => readFileSync(resolve(process.cwd(), 'sever/' + f + '.js')).toString()), lines = [...code[0].matchAll(/"([^"]*[а-яё][^"]*)"/gi)].map((m) => m[1])
    expect(lines.length).toBeGreaterThan(4)
    for (const l of lines) { expect(l.length).toBeLessThanOrEqual(48); expect(l).not.toMatch(/[—–\d]/) }
    // The paper renderer mixes no paint: a word that shaders keep for themselves would only be seen in black boards.
    const kept = /\b(?:float|int|vec[234]|bool)\s+(?:[\w.\s+\-*/(),]*,\s*)?(long|short|half|fixed|input|output|sample|filter|common|partition|active|goto|this|union|enum|template|packed|cast|using|double|flat|smooth|patch|switch|default|inline|volatile|public|static|extern|external|interface|unsigned|superp|resource|noperspective|texture|discard)\s*[=,;)]/
    for (const c of code) for (const m of c.matchAll(/`[^`]*`/g)) expect(kept.exec(m[0])?.[1] || '').toBe('')
  })
})
