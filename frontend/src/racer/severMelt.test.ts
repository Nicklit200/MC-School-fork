import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { AIR, BRIM, FULL, LOT, METAL, blow, fire, moulds, pour } from '../../sever/melt.js'

vi.setConfig({ testTimeout: 90000, hookTimeout: 60000 })

// The furnace. First its rules alone, played by four thumbs of flesh and blood: each of them sees late, aims badly and is never the same twice.
// Then the furnace itself in the real game, with a renderer of paper: is everything in its place, is it light enough for his phone.
const { max, min, round } = Math, DT = 1 / 60
const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
// late: seconds until he answers what he sees, see: how well he reads the needle, dare: how far into the gold he aims, dose: how often he measures his
// breath, err: how badly, pull: seconds of a full pull, gap: the pause after it, slide: how far beside the middle he pours, go: moulds in a second.
type Thumb = { late: number; see: number; dare: number; dose: number; err: number; pull: number; gap: number; slide: number; tip: number; miss: number; go: number; rush?: boolean; soft?: boolean }
const THUMB: Record<string, Thumb> = {
  good: { late: 0.14, see: 0.006, dare: 0.8, dose: 1, err: 0.08, pull: 0.26, gap: 0.02, slide: 0.05, tip: 1.35, miss: 0.05, go: 5 },
  ordinary: { late: 0.24, see: 0.02, dare: 0.68, dose: 1, err: 0.2, pull: 0.32, gap: 0.12, slide: 0.1, tip: 1.1, miss: 0.12, go: 3.8 },
  // His first time, with the wider gold.
  clumsy: { late: 0.38, see: 0.04, dare: 0.55, dose: 0.45, err: 0.35, pull: 0.4, gap: 0.3, slide: 0.17, tip: 1, miss: 0.24, go: 3, soft: true },
  // Pumps whatever the needle says and pours wherever it falls.
  wild: { late: 0.3, see: 0.04, dare: 2, dose: 0, err: 0.3, pull: 0.2, gap: 0, slide: 0.25, tip: 1.2, miss: 0.35, go: 4.5, rush: true },
}
type Die = () => number
function melt(r: Die, th: Thumb, k: string, lot: number, o: object) {
  const q = fire(k, lot, o), [lo, hi] = q.gold, w = hi - lo, seen: number[] = [], p = [0, 0]
  let t = 0, down = false, rest = 0.3 + th.late, goal = 1, side = 0, pulls = 0, highest = 0
  for (; t < 90; t += DT) {
    seen.push(q.T + (r() - 0.5) * 2 * th.see)
    const T = seen[max(0, seen.length - 1 - round(th.late / DT))]
    if (!down) {
      p[0] = max(0, p[0] - DT / 0.3); p[1] = max(0, p[1] - DT / 0.3)
      const next = q.m.pair ? 1 - side : 0
      if ((rest -= DT) <= 0 && q.p[next] < 0.08) {
        // A good one also counts the breath that is still in the air.
        const ahead = T + (th.dose > 0.9 ? q.air : 0), miss = lo + w * th.dare - ahead
        if (th.rush || ahead < lo + w * (th.dare - 0.42)) { side = next; goal = th.rush || r() >= th.dose ? 1 : max(0.3, min(1, miss / q.m.gain + (r() + r() - 1) * th.err)); down = true; pulls++ }
      }
    } else if ((p[side] += DT / th.pull) >= goal) { down = false; rest = th.gap * (1 + r()) }
    highest = max(highest, q.T)
    if (blow(q, DT, p.map((v) => min(1, v)))) break
  }
  return { t, pulls, bad: q.bad as number, highest }
}
function cast(r: Die, th: Thumb, k: string, lot: number, bad: number, soft: boolean) {
  const q = moulds(k, lot, bad, soft), off = Array.from({ length: lot + 1 }, () => (r() - 0.5) * 2 * th.slide)
  let t = 0.15 + th.late, x = 0, enough = 0, more = 0, i = 0
  for (; !pour(q, DT, x, true, th.tip) && t < 60; t += DT) {
    if (!enough) enough = 1 + (r() + r() - 1) * th.miss * 1.6
    if (q.lv[i] >= BRIM - 0.01) more += DT / q.flow
    if (q.lv[i] + more >= enough) { enough = more = 0; const n = q.lv.findIndex((v: number) => v < FULL); if (n >= 0) i = n }
    x += max(-th.go * DT, min(th.go * DT, i + off[i] - x))
  }
  return { t, bad: q.bad as number, gift: q.n > q.lot, lv: q.lv as number[] }
}
// All of it from the first picture to the last bar: opening, fire, slag, coal, lifting, pouring, the blow or the water, the rest that flies.
function batch(r: Die, th: Thumb, k: string, n: number) {
  const m = METAL[k], soft = !!th.soft
  let left = n, t = 0.5, gifts = 0, full = 0, hot = false, one: any
  while (left > 0) {
    const go = min(2 * LOT, left), lot = min(LOT, go), a = melt(r, th, k, lot, { hot, soft }), b = cast(r, th, k, lot, a.bad, soft)
    one ??= { ...a, fire: a.t, pour: b.t, bad: b.bad, lv: b.lv }
    t += a.t + 0.3 + (m.slag ? 0.9 + th.late : 0) + (m.coal || 0) * (0.8 + th.late) + 0.66 + b.t + (m.dip ? 2.1 + th.late : 1.4 + th.late * 0.3) + 0.7 + (go > lot ? 1.9 : 0)
    if (lot === LOT) { full++; if (b.gift) gifts++ }
    left -= go; hot = true
  }
  return { ...one, t, gifts, full }
}
const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length
const many = (who: string, k: string, n: number, times = 160) => Array.from({ length: times }, (_, i) => batch(dice(i * 31 + n * 7 + 5), THUMB[who], k, n))
const MAIN = ['ingot', 'copperbar', 'steel', 'titanbar'], share = (l: any[]) => l.reduce((a, q) => a + q.gifts, 0) / l.reduce((a, q) => a + q.full, 0)

describe('Sever furnace, its rules', () => {
  it('gives a good thumb the extra bar in nine of ten, and a wild one never', () => {
    const table: Record<string, string> = {}
    for (const k of MAIN) {
      const rate = Object.fromEntries(Object.keys(THUMB).map((who) => [who, share(many(who, k, LOT))]))
      table[k] = Object.entries(rate).map(([w, v]) => w + ' ' + Math.round(v * 100) + '%').join(', ')
      expect(rate.good, k + ' good').toBeGreaterThanOrEqual(0.9)
      expect(rate.ordinary, k + ' ordinary').toBeGreaterThan(0.5)
      expect(rate.wild, k + ' wild').toBe(0)
    }
    console.info('extra bar with five:', JSON.stringify(table))
  })
  it('is finished by everybody, and nobody plays long', () => {
    for (const k of Object.keys(METAL)) for (const who of Object.keys(THUMB)) for (const n of [1, 3, 5]) for (const q of many(who, k, n, 24)) {
      expect(q.t, [k, who, n].join(' ')).toBeLessThan(45)
      expect(Math.min(...q.lv), [k, who, n].join(' ')).toBeGreaterThanOrEqual(FULL)
    }
  })
  it('asks for more the better the metal is, and ten bars are little more than five', () => {
    const sec = (who: string, k: string, n: number) => mean(many(who, k, n, 60).map((q) => q.t)), lines: string[] = []
    for (const k of MAIN) lines.push(k.padEnd(10) + ['good', 'ordinary', 'clumsy'].map((who) => who + ' ' + [1, 3, 5, 10].map((n) => sec(who, k, n).toFixed(1)).join(' ')).join(' | '))
    console.info('seconds for 1, 3, 5, 10:\n' + lines.join('\n'))
    for (const who of ['good', 'ordinary', 'clumsy']) {
      const iron = sec(who, 'ingot', 5), steel = sec(who, 'steel', 5)
      expect(steel, who).toBeGreaterThan(iron + 2)
      expect(sec(who, 'titanbar', 5), who).toBeGreaterThan(steel)
      expect(iron, who).toBeGreaterThan(14); expect(sec(who, 'titanbar', 5), who).toBeLessThan(30)
      for (const k of MAIN) { expect(sec(who, k, 10) / sec(who, k, 5), k).toBeLessThan(1.3); expect(sec(who, k, 1), k).toBeLessThan(sec(who, k, 5) * 0.75) }
    }
    // Whoever pumps like mad is not even faster.
    for (const k of MAIN) expect(sec('wild', k, 5), k).toBeGreaterThan(sec('good', k, 5))
  })
  it('melts nothing while it is cold, answers every breath, and tells when it is too hot', () => {
    const q = fire('steel', 5)
    for (let t = 0; t < 5; t += DT) blow(q, DT, [0, 0])
    expect(q.melt).toBe(0); expect(q.T).toBeLessThan(AIR.cold)
    const before = q.T
    for (let t = 0; t < 0.3; t += DT) blow(q, DT, [min(1, t / 0.2), 0])
    expect(q.T).toBeGreaterThan(before + 0.08)
    // A jab gives little, a whole pull gives all of it.
    const breath = (sec: number) => { const f = fire('ingot', 5); for (let t = 0; t < sec; t += DT) blow(f, DT, [1, 0]); for (let t = 0; t < 0.6; t += DT) blow(f, DT, [0, 0]); return f.T - AIR.cold }
    expect(breath(0.05)).toBeLessThan(breath(0.26) * 0.45)
    // For a moment it may be too hot, then it counts.
    const f = fire('ingot', 5); f.T = 0.95
    for (let t = 0; t < AIR.grace - 0.05; t += DT) { f.T = 0.95; blow(f, DT, [0, 0]) }
    expect(f.bad).toBe(0)
    for (let t = 0; t < 0.5; t += DT) { f.T = 0.95; blow(f, DT, [0, 0]) }
    expect(f.bad).toBeGreaterThan(0.3)
  })
  it('is softer the first time, and hot coals save him two breaths', () => {
    const strict = fire('titanbar', 5), soft = fire('titanbar', 5, { soft: true })
    expect(soft.gold[1] - soft.gold[0]).toBeCloseTo(strict.gold[1] - strict.gold[0] + 0.08)
    expect(moulds('titanbar', 5, 0, true).spare).toBeCloseTo(2 * moulds('titanbar', 5).spare)
    const pulls = (hot: boolean) => mean(Array.from({ length: 60 }, (_, i) => melt(dice(i), THUMB.good, 'ingot', 5, { hot }).pulls))
    expect(pulls(false) - pulls(true)).toBeGreaterThan(0.6)
  })
  it('shows at once when the extra bar is lost, and gives it only with five', () => {
    const q = moulds('ingot', 5)
    expect(q.gift).toBe(true)
    // He lets it run onto the sand between two moulds.
    for (let t = 0; t < 1.2 && q.gift; t += DT) pour(q, DT, 0.5, true)
    expect(q.gift).toBe(false); expect(q.bad).toBeLessThan(METAL.ingot.spare + 0.05)
    for (const n of [1, 2, 3, 4]) expect(moulds('ingot', n).gift).toBe(false)
    // From one mould to the next it costs nothing.
    const c = moulds('ingot', 5); let x = 0
    for (let t = 0; t < 8 && c.n === 5; t += DT) { const i = c.lv.findIndex((v: number) => v < 0.98); x += max(-5 * DT, min(5 * DT, (i < 0 ? x : i) - x)); pour(c, DT, x, true) }
    expect([c.n, c.bad]).toEqual([6, 0])
  })
})

// ---------- the furnace itself ----------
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
describe('Sever furnace in the game', () => {
  let g: any, s: any, labor: any
  const now = () => g.crafts.now, at = (p: any): At => (Array.isArray(p) ? p : now().pixels(p)) as At
  const finger = (type: string, [x, y]: At, id = 3) => now()?.el.dispatchEvent(Object.assign(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true }), { pointerId: id, pointerType: 'touch' }))
  const size = (w: number, h: number) => { Object.assign(window, { innerWidth: w, innerHeight: h }) }
  let q: any = {}
  // The thumb that does what the small hand shows.
  function good(dt: number) {
    const w = now().want, put = (type: string, p: At) => { q.p = p; if (type === 'pointerdown') q.down = true; finger(type, p) }, up = () => { finger('pointerup', q.p); q.down = false; q.how = '' }
    if (q.up) { q.up = false; return up() }
    if (!w) { if (q.down) up(); return }
    if (q.how !== w.how && q.down) return up()
    q.how = w.how
    if (w.how === 'tap') { if (w.good && !q.down) { put('pointerdown', at(w.at)); q.up = true } }
    else if (w.how === 'drag') { const a = at(w.from), b = at(w.to); if (!q.down) { if (w.free) { q.a = a; q.u = 0; put('pointerdown', a) } } else { q.u = min(1, q.u + dt / 0.5); put('pointermove', [q.a[0] + (b[0] - q.a[0]) * q.u, q.a[1] + (b[1] - q.a[1]) * q.u + 22 * q.u]) } }
    else if (w.how === 'pull') { if (!q.down) { if (w.free) { q.a = at(w.at); q.u = 0; put('pointerdown', q.a) } } else { q.u += dt / 0.4; if (q.u > 1.1) up(); else put('pointermove', [q.a[0] + w.dir[0] * w.long * q.u, q.a[1] + w.dir[1] * w.long * q.u]) } }
    else if (w.how === 'swipe') { const p = at(w.next); if (!q.down) put('pointerdown', p); else { const k = min(1, dt * 9); put('pointermove', [q.p[0] + (p[0] - q.p[0]) * k, q.p[1] + (p[1] - q.p[1]) * k]) } }
  }
  function open(k: string, n: number, level = 1) {
    s.estate = { ...s.estate, smeltery: level }; s.built.forEach((b: any) => delete b.mine); s.chest.length = 0; s.bag.fill(null)
    for (const [i, m] of Object.entries({ iron: 40, coal: 40, log: 20, copper: 40, ingot: 20, titan: 40, steel: 20, stone: 20 })) s.chest.push({ k: i, n: m })
    q = {}
    // Titanium needs its master.
    s.folk = level > 1 ? { smelter: { x: -11, z: -3, rot: 0 } } : {}; s.built.find((b: any) => b.t === 'furnace').grade = level - 1
    expect(labor.start(s, 'furnace', k, n)).toBe(true)
    expect(g.crafts.open('furnace')).toBe(true)
  }
  const step = (sec: number, each?: () => void) => { for (let t = 0; t < sec && g.crafts.on; t += DT) { good(DT); g.crafts.frame(DT); each?.() } }
  // What is drawn just now, shadows with it: how many drawings, how many triangles.
  function load() {
    let calls = 0, faces = 0
    const seen = (m: any) => { for (let p = m; p; p = p.parent) if (!p.visible) return false; return true }
    now().scene.traverse((m: any) => {
      if (!(m.isMesh || m.isPoints) || !seen(m) || !m.geometry.attributes.position) return
      const v = m.geometry, n = m.isPoints ? 0 : (min(v.index ? v.index.count : v.attributes.position.count, v.drawRange.count) / 3) * (m.isInstancedMesh ? m.count : 1), twice = m.castShadow && now().k.light.sun.castShadow ? 2 : 1
      calls += twice; faces += n * twice
    })
    return { calls, faces }
  }
  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    await (await import('../../sever/game.js')).ready
    // @ts-ignore: plain JS game module
    labor = await import('../../sever/labor.js')
    // @ts-ignore: plain JS game module
    const { START } = await import('../../sever/estate.js')
    g = (window as any).sever; s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
    Object.assign(s.count, { 'open:chest': 1, 'equip:weapon': 1, 'craft:titanbar': 1 }); Object.assign(s, { zone: 0, step: 99, time: 5000, hp: 90, food: 90, water: 90 })
    s.estate = { ...START, house: 1, workshop: 1, smeltery: 1, carpentry: 1 }; s.folk = {}
    s.built.push({ t: 'furnace', x: -13.7, z: -2.7, rot: 1.57, grade: 0 }, ...Array.from({ length: 9 }, (_, i) => ({ t: 'wardrobe', x: i, z: -14, rot: 0 })))
    g.load(); g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
    if (g.panel.mode) g.panel.close(true)
  }, 60000)
  // Whatever goes wrong in there closes the picture without a word: here it is heard.
  let shouts: string[] = []
  beforeEach(() => { shouts = []; for (const k of ['error', 'warn'] as const) vi.spyOn(console, k).mockImplementation((...a) => { shouts.push(a.map(String).join(' ').slice(0, 300)) }) })
  afterEach(() => { vi.restoreAllMocks(); expect(shouts).toEqual([]); if (g.crafts.on) { g.crafts.close(); for (let i = 0; i < 40 && g.crafts.on; i++) g.crafts.frame(0.05) } size(734, 373) })

  it('stays light enough for a phone in every phase', () => {
    let most = { calls: 0, faces: 0 }
    const note: string[] = []
    for (const [k, level, n] of [['ingot', 1, 10], ['copperbar', 1, 5], ['spring', 1, 10], ['titanbar', 2, 10]] as const) {
      const top = { calls: 0, faces: 0 }
      open(k, n, level)
      let i = 0
      step(60, () => { if (i++ % 12 || !g.crafts.on) return; const v = load(); top.calls = max(top.calls, v.calls); top.faces = max(top.faces, v.faces) })
      note.push(k + ' ' + top.calls + ' calls, ' + round(top.faces) + ' triangles')
      most = { calls: max(most.calls, top.calls), faces: max(most.faces, top.faces) }
      expect(g.crafts.on, k).toBe(false)
    }
    console.info(note.join(' | '))
    expect(most.calls).toBeLessThanOrEqual(60); expect(most.faces).toBeLessThanOrEqual(40000)
  })
  it('shows what he has to see on every phone: the eye, the crucible, all moulds, the pile', () => {
    for (const [w, h] of [[734, 373], [844, 390], [667, 375]]) for (const level of [1, 2]) {
      size(w, h)
      open('ingot', 5, level)
      step(1.4)
      const what = w + 'x' + h + ' level ' + level, { k } = now(), O = k.site.items.find((v: any) => v.name === 'furnace'), front = (level > 1 ? 1.35 : 1.15) / 2 - 0.1
      const F = (a: number, b: number, c: number) => { const e = O.turn; return k.V(O.home.x + Math.cos(e) * a + Math.sin(e) * c, O.home.y + b, O.home.z - Math.sin(e) * a + Math.cos(e) * c) }
      const inside = (p: any, name: string, low = 0) => { const [x, y] = now().pixels(p); expect(x, name + ' x ' + what).toBeGreaterThan(6); expect(x, name + ' x ' + what).toBeLessThan(w - 6); expect(y, name + ' y ' + what).toBeGreaterThan(low); expect(y, name + ' y ' + what).toBeLessThan(h - 4) }
      // The line of text ends at 33 points from the top: the eye begins below it.
      const top = level > 1 ? 1.145 : 1.125
      inside(F(0, top + 0.128, front + 0.062), 'eye', 31); inside(F(0, 0.5, front - 0.08), 'crucible', 60)
      for (let i = 0; i < 900 && now().want?.how !== 'swipe'; i++) step(DT)
      step(0.8)
      const z = front + 0.8
      for (let i = 0; i < 6; i++) { const x = (i < 5 ? i - 2 : 3) * 0.2; for (const c of [-0.16, 0.16]) inside(F(x, 0.57, z + c), 'mould ' + i, 60) }
      inside(F(1.09, 0.27, z), 'pile', 60)
      g.crafts.close(); for (let i = 0; i < 40 && g.crafts.on; i++) g.crafts.frame(0.05)
    }
  })
  it('answers a breath in the same picture: the lamp, the flames, the sound', () => {
    const heard: string[] = []
    open('ingot', 5)
    const { k } = now(), lamp = k.glows[0], real = k.play
    k.play = (n: string, ...a: any[]) => { heard.push(n); return real(n, ...a) }
    for (let i = 0; i < 40; i++) g.crafts.frame(DT)
    const before = lamp.power
    finger('pointerdown', [220, 150]); g.crafts.frame(DT)
    finger('pointermove', [220, 190]); g.crafts.frame(DT)
    expect(heard).toContain('craft-breath')
    expect(lamp.power).toBeGreaterThan(before * 1.15)
    finger('pointerup', [220, 190])
  })
  it('leaves nothing behind when he goes', () => {
    const shared = () => { let n = 0; g.scene.traverse(() => n++); return n }, was = shared()
    for (const [k, level] of [['copperbar', 1], ['titanbar', 2]] as const) for (const sec of [0.4, 6, 12]) {
      open(k, 5, level); step(sec)
      const { scene } = now(), gone = new Set<any>(), all: any[] = []
      scene.traverse((m: any) => { if (m.geometry?.addEventListener && m.geometry.attributes.position && !String(m.material.customProgramCacheKey?.()).startsWith('land')) { all.push(m); m.geometry.addEventListener('dispose', () => gone.add(m.geometry)) } })
      if (g.crafts.on) g.crafts.close()
      for (let i = 0; i < 40 && g.crafts.on; i++) g.crafts.frame(0.05)
      expect(g.crafts.on).toBe(false)
      expect(all.filter((m) => !gone.has(m.geometry)).map((m) => m.material.type + ' ' + (m.userData.type || '') + ' ' + m.geometry.type), k + ' ' + sec).toEqual([])
      expect(document.querySelector('#hands')).toBe(null)
    }
    expect(shared()).toBe(was)
  })
  it('says little: one short line for a gesture, never a long dash, no figures', () => {
    const text = readFileSync(resolve(process.cwd(), 'sever/foundry.js')).toString(), words = [...text.matchAll(/"([^"\n]*[а-яё][^"\n]*)"/gi)].map((m) => m[1])
    expect(words.length).toBeGreaterThan(8)
    for (const w of words) { expect(w.length, w).toBeLessThanOrEqual(48); expect(w).not.toMatch(/[—–!0-9]/); expect(w).toMatch(/^[А-ЯЁ]/) }
  })
})
