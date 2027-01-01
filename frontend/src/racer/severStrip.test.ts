import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as strip from '../../sever/strip.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { total } from '../../sever/nodes.js'
// @ts-ignore: plain JS game module
import { ITEMS } from '../../sever/data.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// With a wrench he takes the cars apart that stand out there, see strip.js and stripview.js: what is in them, what stays his, and then the
// real game with a robot's finger on the glass. Only the renderer is made of paper.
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
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} render() {}
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))

const car = (kind = 'sedan', o: object = {}, id = '0:1:1') => ({ id, kind, o }) as any, game = (more: object = {}) => Object.assign(inv.fresh(), { zone: 5 }, more) as any
const OWN = Object.keys(total('grom')), add = (a: Record<string, number>, list: [string, number][]) => { for (const [k, n] of list) a[k] = (a[k] || 0) + n; return a }
const own = (sum: Record<string, number>) => Object.entries(sum).filter(([k]) => OWN.includes(k) && !['ingot', 'steel', 'copperbar', 'spring', 'plastic', 'battery', 'motor'].includes(k)).reduce((a, [, n]) => a + n, 0)
// By the book alone: everything that can be undone, in an order that works. Returns what he has got, how much it has cost the wrench.
function all(c: any, st: any, got: Record<string, number> = {}) {
  let worn = 0
  for (let id; (id = strip.open(c, st).find((v: string) => !strip.fast(c, st, v))); ) {
    if (strip.rusty(c, st, id)) { strip.strike(st, id); worn += strip.COST.blow }
    for (let list; (list = strip.nut(c, st, id)); worn += strip.COST.nut) add(got, list)
    add(got, strip.take(c, st, id) || (() => { throw new Error('stuck: ' + id) })())
    if (id !== 'lid') worn += strip.COST.part
  }
  return { got, worn }
}
const KINDS = ['sedan', 'hatch', 'pickup', 'van']

describe('Sever strip, what is in a car', () => {
  it('has ten to fourteen parts for his own one in it, and only what belongs to the spot it comes out of', () => {
    const where: Record<string, string[]> = { wheel: ['rubber', 'bearing', 'bolts'], engine: ['piston', 'valve', 'gasket', 'plug', 'cog', 'jet', 'float', 'motor'], battery: ['wire', 'fuse', 'battery'], radiator: ['hose', 'gasket', 'filter', 'belt', 'copperbar'], lamp: ['bulb', 'wire', 'fuse'], door: ['plastic', 'steel', 'lever', 'bolts', 'cog'], seat: ['cloth', 'spring', 'bolts'], hood: ['bolts', 'ingot', 'steel'], tank: ['ingot', 'fuel', 'hose', 'gasket'], pipe: ['ingot', 'steel', 'gasket', 'bolts'], lid: [] }
    for (let seed = 1; seed < 500; seed++) {
      const c = car(KINDS[seed % 4]), { state, gives } = strip.planOf(c, seed), n = own(strip.sum(c, seed))
      expect([seed, n >= 10 && n <= 15]).toEqual([seed, true])
      for (const [id, list] of Object.entries(gives) as [string, [string, number][]][]) for (const [k, m] of list) { expect(where[strip.SPOTS[id].kind], id).toContain(k); expect([!!ITEMS[k], m > 0 && m < 4, Number.isInteger(m)]).toEqual([true, true, true]) }
      // Everything that comes off gives something, what has rusted fast gives nothing, and there is never much of that.
      const fast = Object.keys(state).filter((id) => state[id] === 2), rusty = Object.keys(state).filter((id) => state[id] === 1)
      for (const id of Object.keys(state)) if (id !== 'lid') expect([id, gives[id].length > 0]).toEqual([id, state[id] !== 2])
      expect([fast.length >= 1 && fast.length <= 3, rusty.length >= 3 && rusty.length <= 5, fast.some((id) => ['d0', 'd1', 'engine', 'lid'].includes(id))]).toEqual([true, true, false])
    }
  })
  it('leaves of a burnt one only what does not burn', () => {
    for (let seed = 1; seed < 200; seed++) {
      const sum = strip.sum(car('sedan', { burnt: true }), seed)
      for (const k of ['rubber', 'cloth', 'plastic', 'wire', 'bulb', 'fuse', 'hose', 'belt', 'filter', 'fuel', 'battery', 'motor', 'gasket']) expect([seed, k, sum[k] || 0]).toEqual([seed, k, 0])
      expect(own(sum)).toBeLessThanOrEqual(14)
      expect(own(sum)).toBeGreaterThanOrEqual(7)
    }
  })
  it('is worth ten of them for «Гром», together with what he finds otherwise', () => {
    const need = total('grom'), sum: Record<string, number> = {}, N = 600
    for (let seed = 1; seed <= N; seed++) add(sum, Object.entries(strip.sum(car(KINDS[seed % 4]), seed * 7919)) as [string, number][])
    const ten = (k: string) => (sum[k] * 10) / N
    // Of everything that is in a car he gets a good half of what he needs out of ten, of the greatest need not more than about all of it.
    for (const k of ['rubber', 'bearing', 'bolts', 'valve', 'gasket', 'plug', 'cog', 'jet', 'hose', 'wire', 'bulb', 'fuse', 'piston', 'filter']) expect([k, need[k] > 0, ten(k) / need[k] > 0.45, ten(k) / need[k] < 1.7]).toEqual([k, true, true, true])
    // A whole battery and a whole motor are luck.
    expect([ten('battery') > 0.2 && ten('battery') < 1.5, ten('motor') > 0.2 && ten('motor') < 1.5]).toEqual([true, true])
  })
})

describe('Sever strip, the book', () => {
  it('throws once, when he first lays his hand on it, and never again', () => {
    const s = game(), c = car(), a = strip.begin(s, c), b = strip.begin(s, c)
    expect(a).toBe(b)
    expect(strip.begin(game(), car())).toEqual(a)
    // Another car, another place, another game: something else is in it.
    const other = [strip.begin(game(), car('sedan', {}, '0:2:2')).s, strip.begin(game({ zone: 8 }), car()).s, strip.begin(game({ luck: { seed: 77 } }), car()).s]
    expect(new Set([a.s, ...other]).size).toBe(4)
    expect(strip.planOf(c, a.s)).toEqual(strip.planOf(car(), a.s))
  })
  it('gives everything once, whatever order he takes, and nothing twice', () => {
    for (const [i, kind] of KINDS.entries()) for (const o of [{}, { burnt: true }, { hood: true, flat: true }, { bare: true }]) {
      const s = game(), c = car(kind, o, '0:' + i + ':3'), st = strip.begin(s, c), { got } = all(c, st)
      expect(got).toEqual(strip.sum(c, st.s))
      expect([strip.rest(c, st), strip.stripped(s, c), strip.share(c, st)]).toEqual([[], true, 1])
      // Nothing more comes out of it, neither by the nut nor by the part, and not after he has read his game again either.
      const later = Object.assign(inv.restore(JSON.stringify(s), null), { zone: 5 }) as any, st2 = strip.begin(later, c)
      expect(st2).toEqual(st)
      for (const id of Object.keys(strip.SPOTS)) expect([strip.nut(c, st2, id), strip.take(c, st2, id)]).toEqual([null, null])
      expect(all(c, st2)).toEqual({ got: {}, worn: 0 })
    }
  })
  it('wants a seat behind its door, an engine under its bonnet, and a blow where the rust sits', () => {
    const s = game(), c = car(), st = strip.begin(s, c)
    for (const [id, first] of [['s0', 'd0'], ['s1', 'd1'], ['engine', 'lid'], ['battery', 'lid'], ['radiator', 'lid'], ['hood', 'lid']]) { expect([strip.free(c, st, id), strip.open(c, st).includes(id)]).toEqual([false, false]); st.n[first] = strip.OFF; expect(strip.free(c, st, id)).toBe(true); delete st.n[first] }
    const id = Object.keys(strip.SPOTS).find((v) => strip.rusty(c, st, v) && !strip.SPOTS[v].after)!
    expect([strip.nut(c, st, id), strip.take(c, st, id)]).toEqual([null, null])
    strip.strike(st, id)
    expect([strip.rusty(c, st, id), strip.undone(st, id)]).toEqual([false, 0])
    // It holds until the last nut is off.
    for (let i = 1; i < strip.SPOTS[id].nuts; i++) { expect(strip.nut(c, st, id)).not.toBeNull(); expect(strip.take(c, st, id)).toBeNull() }
    strip.nut(c, st, id)
    expect([strip.take(c, st, id) !== null, strip.gone(st, id)]).toEqual([true, true])
  })
  it('costs a wrench about a tenth of its life, and a broken one is followed by the next', () => {
    let sum = 0
    for (let seed = 1; seed < 200; seed++) { const st = { s: seed, n: {} }, { worn } = all(car(KINDS[seed % 4]), st); sum += worn; expect(worn / ITEMS.wrench.wear).toBeGreaterThan(0.07); expect(worn / ITEMS.wrench.wear).toBeLessThan(0.14) }
    expect(sum / 199 / ITEMS.wrench.wear).toBeGreaterThan(0.085)
    expect(sum / 199 / ITEMS.wrench.wear).toBeLessThan(0.125)
    const s = game()
    expect(strip.wrench(s)).toBeFalsy()
    s.bag[0] = { k: 'wrench', n: 1, w: 0.2 }; s.bag[1] = { k: 'wrench', n: 1, w: 50 }
    expect([strip.wear(s, 0.12), strip.wear(s, 0.12), s.bag.filter((o: any) => o?.k === 'wrench').length, !!strip.wrench(s)]).toEqual([false, true, 1, true])
    // At his belt and in his other hand it counts as well.
    for (const k of ['weapon', 'quick']) { const q = game(); q.gear[k] = { k: 'wrench', n: 1, w: 9 }; expect([k, !!strip.wrench(q)]).toEqual([k, true]) }
  })
  it('is for the cars out there and not for his own, not for a tractor and not at home', () => {
    expect([strip.can(game(), car()), strip.can(game({ zone: 0 }), car()), strip.can(game(), car('grom')), strip.can(game(), car('tractor'))]).toEqual([true, false, false, false])
  })
  it('lives with a book that somebody has torn', () => {
    for (const bad of [null, 5, 'x', {}, { s: 0, n: {} }, { s: 3, n: null }, { s: 'a', n: {} }]) { const s = game({ places: { 5: { strip: { '0:1:1': bad } } } }), c = car(); expect([strip.stateOf(s, c), strip.touched(s, c), strip.rolls(s, c), strip.seat(s, c), strip.stripped(s, c)]).toEqual([null, false, true, true, false]); expect(strip.begin(s, c).s).toBeGreaterThan(0) }
    const c = car(), st = { s: 9, n: { w0: 'x', w1: -4, w2: 77, d0: null } } as any
    expect([strip.undone(st, 'w0'), strip.undone(st, 'w1'), strip.gone(st, 'w2'), strip.gone(st, 'd0')]).toEqual([0, 0, true, false])
    expect(() => all(c, st)).not.toThrow()
  })
  it('speaks in one short line, and has sounds of its own', () => {
    for (const text of [...Object.values(strip.SAYS), ...Object.values(strip.NAMES)] as string[]) { expect(text.length, text).toBeLessThanOrEqual(48); expect(text, text).not.toMatch(/[\u2013\u2014]/) }
    const read = (f: string) => readFileSync(resolve(process.cwd(), 'sever/' + f)).toString(), made = [...read('stripsound.js').matchAll(/"(strip-[a-z]+)"/g)].map((m) => m[1]), played = new Set([...read('stripview.js').matchAll(/play\("(strip-[a-z]+)"/g)].map((m) => m[1]))
    expect(made.length).toBeGreaterThan(12)
    for (const k of played) expect(made, k).toContain(k)
    for (const f of ['rigsound.js', 'craftsound.js', 'sound.js', 'sounds.js']) { let text = ''; try { text = read(f) } catch { continue } expect(text).not.toContain('"strip-') }
  })
})

// ---------- the real game ----------
let g: any, s: any
const DT = 1 / 30
// So many seconds of the game go by, in the scene or outside of it, as in its own loop.
const run = (seconds: number, each?: () => unknown) => { for (let t = 0; t < seconds - 1e-9; t += DT) { if (g.strips.on) g.strips.frame(DT); else { g.update(DT); if (g.paused) return t; g.animate(DT) } if (each?.()) return t + DT } return null }
const now = () => g.strips.now, empty = () => g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()), tip = () => document.getElementById('tip')!, text = () => [tip().textContent, tip().dataset.sub || '']
const beside = (q: any, u: number, v: number) => { const k = Math.cos(q.rot), n = Math.sin(q.rot); Object.assign(s, { x: q.x + u * k + v * n, z: q.z + v * k - u * n, l: q.l || 0 }); g.face(Math.atan2(q.x - s.x, q.z - s.z)) }
const screen = (w: number, h: number) => Object.assign(window, { innerWidth: w, innerHeight: h })
// Everything that is his now: what he carries, and what lies on the ground around him.
const his = () => { const sum: Record<string, number> = {}; for (const o of [...s.bag, ...Object.values(s.rests || {}).flat()] as any[]) if (o?.k) sum[o.k] = (sum[o.k] || 0) + (o.n || 1); return sum }
const less = (a: Record<string, number>, b: Record<string, number>) => Object.fromEntries(Object.entries(a).map(([k, n]) => [k, n - (b[k] || 0)]).filter(([, n]) => n))
const town = (zone = 5) => { s.zone = zone; g.load(true); empty() }
// One that nobody has parked beside another.
const alone = (c: any) => Math.min(...g.cars.list.filter((q: any) => q !== c).map((q: any) => Math.hypot(q.x - c.x, q.z - c.z))), pick = (kind: string, n = 0) => g.cars.list.filter((c: any) => c.kind === kind && !c.is.burnt && !c.is.locked && !c.o.hood).sort((a: any, b: any) => alone(b) - alone(a))[n]

// A finger that takes a car apart. turns: so many circles in a second, clumsy: how badly, 0 to 1.
function robot({ turns = 1.6, clumsy = 0, seed = 5 } = {}) {
  let n = seed
  const dice = () => { n = (n * 16807) % 2147483647; return n / 2147483647 }, off = (d: number) => (dice() - 0.5) * 2 * d, el = () => document.querySelector('#strip') as HTMLElement
  const f = { on: false, x: 0, y: 0, a: 0.6, wait: 0.2, t: 0, hit: '', log: [] as [string, number][], id: '', from: 0,
    ev(type: string, e: Element = el()) { e?.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: f.x, clientY: f.y, detail: 1 }), { pointerId: 31, pointerType: 'touch' })) },
    down(x: number, y: number) { f.x = x; f.y = y; f.on = true; f.ev('pointerdown') },
    to(x: number, y: number) { f.x = x; f.y = y; f.ev('pointermove') },
    up() { if (f.on) { f.on = false; f.ev('pointerup') } },
    lost() { f.on = false; f.ev('pointercancel') },
    // What a finger does in a thirtieth of a second. Returns true when nothing is left for it.
    step() {
      const q = now()
      f.t += DT
      if (f.id && q?.phase === 'won') { f.log.push([f.id, f.t - f.from]); f.id = '' }
      if (!q || q.over || q.phase === 'won') { f.up(); return true }
      if (!q.came || (f.wait -= DT) > 0) return false
      const c = q.free
      if (q.phase === 'round') {
        if (f.id) { f.log.push([f.id, f.t - f.from]); f.id = ''; f.up(); f.wait = 0.25; return false }
        const left = strip.open(q.c, q.st).filter((id: string) => !strip.fast(q.c, q.st, id) && (id !== 'lid' || strip.rest(q.c, q.st).some((v: string) => strip.SPOTS[v].after === 'lid')))
        if (!left.length) { f.up(); return false }
        const id = left.find((v: string) => q.ring(v)) || left[0], r = q.ring(id)
        if (r) { f.up(); f.down(r[0] + off(6 + clumsy * 16), r[1] + off(6 + clumsy * 16)); f.up(); if (q.focus) { f.id = q.focus; f.from = f.t; f.wait = 0.25 } else f.wait = 0.1; return false }
        if (!f.on) f.down(c.x, c.y)
        const d = Math.atan2(Math.sin(q.car.strip.spots[id].see[0] - q.eye.yaw), Math.cos(q.car.strip.spots[id].see[0] - q.eye.yaw)), px = Math.max(-16, Math.min(16, (-d / 7) * innerWidth))
        if (f.x + px < 200 || f.x + px > innerWidth - 20) { f.up(); f.down(c.x, c.y) }
        f.to(f.x + px, f.y)
        return false
      }
      if (q.phase === 'hit') { if (!f.on || f.hit !== f.id) { f.up(); f.down(c.x + 30, c.y + 20); f.hit = f.id } return false }
      if (q.phase === 'nuts') {
        const r = 84 + clumsy * 40 * Math.sin(f.t * 5), x = c.x + clumsy * 46 * Math.sin(f.t * 1.7), y = c.y + clumsy * 30 * Math.cos(f.t * 2.3), w = turns * 2 * Math.PI * DT
        if (!f.on) f.down(x + r * Math.cos(f.a), y - r * Math.sin(f.a))
        if (dice() < 0.02 * clumsy) { f.up(); f.wait = 0.2; return false }
        for (let i = 1; i <= 2; i++) { const a = f.a + (w * i) / 2; f.to(x + r * Math.cos(a) + off(5 * clumsy), y - r * Math.sin(a) + off(5 * clumsy)) }
        f.a += w
        return false
      }
      if (q.phase === 'pull') { if (!f.on) f.down(c.x, c.y); f.to(f.x + 2 + off(3 * clumsy), f.y + (f.id === 'lid' ? -9 : 9)); if (dice() < 0.03 * clumsy) { f.up(); f.wait = 0.2 } }
      return false
    },
  }
  return f
}
// All of it, until he has got up again. Returns how long the work itself took.
function whole(c: any, f: ReturnType<typeof robot>, each?: () => unknown) {
  expect([g.nearest()?.what, g.strips.means(c)]).toEqual(['strip', 'strip'])
  const t0 = f.t
  expect(g.strips.open(c)).toBe(true)
  run(200, () => { f.step(); each?.(); return now()?.phase === 'won' || !now() })
  return f.t - t0
}

beforeAll(async () => {
  document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
  // @ts-ignore: plain JS game module
  const play = await import('../../sever/game.js')
  await play.ready
  g = (window as any).sever
  s = g.s
  s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  Object.assign(s, { step: 99, wave: 0, spots: {}, built: [] })
  Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'call:lodge': 1, 'call:adit': 1, call: 1, 'open:truck': 1 })
  town()
}, 60000)
beforeEach(() => {
  if (now()) g.strips.close()
  if (g.panel.mode) g.panel.close(true)
  screen(734, 373)
  Object.assign(s, { hp: 100, food: 100, water: 100, rests: {} })
  s.gear = { weapon: null, gun: null, knife: null, back: null, quick: null, head: null, body: null, legs: null, feet: null }
  s.bag = s.bag.map(() => null)
  s.bag[0] = { k: 'wrench', n: 1, w: 110 }
  g.press(false); g.stick(0, 0)
  empty()
})

describe('Sever strip, what his hand says', () => {
  it('offers it at the nose and at every wheel, and leaves boot and door what they are', () => {
    const c = pick('sedan'), { hw, hd, axle, door } = c.m
    for (const [u, v, what] of [[0, hd + 0.45, 'strip'], [hw + 0.4, axle, 'strip'], [-hw - 0.4, axle, 'strip'], [hw + 0.4, -axle, 'strip'], [-hw - 0.4, -axle, 'strip'], [hw + 0.4, door, 'seat'], [0, -hd - 0.45, 'boot']] as const) {
      beside(c, u, v); run(0.25)
      expect([u, v, g.nearest()?.car === c, g.nearest()?.what]).toEqual([u, v, true, what])
      if (what === 'strip') expect(text()).toEqual(['Разобрать машину', 'держать: толкать'])
    }
  })
  it('tells him what he lacks when he has no wrench, and still lets him push', () => {
    const c = pick('sedan')
    s.bag[0] = null
    beside(c, c.m.hw + 0.4, c.m.axle); run(0.25)
    expect([g.nearest()?.what, ...text()]).toEqual(['push', 'Нужен гаечный ключ', 'держать: толкать'])
    expect([g.strips.open(c), now()]).toEqual([false, null])
    // At his belt or in his other hand it is as good as in his backpack.
    for (const k of ['weapon', 'quick']) { s.gear[k] = { k: 'wrench', n: 1, w: 60 }; run(0.2); expect([k, g.nearest()?.what]).toEqual([k, 'strip']); s.gear[k] = null }
  })
  it('keeps quiet with somebody at his throat, and does nothing by itself', () => {
    const c = pick('sedan')
    beside(c, c.m.hw + 0.4, c.m.axle); run(0.2)
    const f = g.spawn('walker', s.x + 3, s.z, {}); f.alert = true
    expect(g.strips.means(c)).toBe('')
    empty()
    expect(g.strips.means(c)).toBe('strip')
    // «Авто» leaves the cars alone, and so does everybody who only walks past.
    const before = JSON.stringify(s.places[5]?.strip || {})
    g.setAuto(true)
    run(6, () => now())
    expect([now(), JSON.stringify(s.places[5]?.strip || {})]).toEqual([null, before])
    // And it is over as soon as he bends down himself: nobody walks away from under his own hands.
    beside(c, c.m.hw + 0.4, c.m.axle); g.setAuto(true)
    g.strips.open(c)
    expect([!!now(), g.auto]).toEqual([true, false])
    g.strips.close()
  })
})

describe('Sever strip, a whole car under his finger', () => {
  const worn = () => 110 - (s.bag.find((o: any) => o?.k === 'wrench')?.w ?? 0)
  // It is over: nothing of the scene is left, the game is as it was, and the car on the map looks as he has left it.
  function after(c: any, things: number) {
    run(8, () => !g.strips.on)
    expect([g.strips.on, !!document.querySelector('#strip'), document.body.classList.contains('stripping'), !!c.torn, c.model?.name]).toEqual([false, false, false, true, 'strip'])
    expect(g.scene.children.length).toBeLessThanOrEqual(things)
    expect(g.hero().g.visible).toBe(true)
  }
  it('comes off part by part in about a minute, and everything in it is his: 734 by 373', () => {
    const c = pick('sedan'), before = his(), f = robot()
    beside(c, c.m.hw + 0.4, c.m.axle); run(0.3)
    const things = g.scene.children.length, took = whole(c, f), st = strip.stateOf(s, c)
    expect([now().phase, strip.stripped(s, c)]).toEqual(['won', true])
    expect([took > 45, took < 100]).toEqual([true, true])
    expect(f.log.length).toBe(Object.keys(st.n).length)
    for (const [id, sec] of f.log) expect([id, sec > (id === 'lid' ? 0.6 : 2), sec < 7.5]).toEqual([id, true, true])
    after(c, things)
    expect(less(his(), before)).toEqual(strip.sum(c, st.s))
    expect([worn() > 7.5, worn() < 15]).toEqual([true, true])
    // There is nothing more to be done here. Nobody pushes it without its wheels, and nobody sits in it without a seat.
    run(0.4)
    expect([g.strips.means(c), g.strips.open(c), g.strips.rolls(c), g.strips.seat(c), ['strip', 'push', 'seat'].includes(g.nearest()?.what)]).toEqual(['', false, false, strip.fast(c, st, 's0'), false])
    console.log('whole car:', took.toFixed(1) + ' s', JSON.stringify(less(his(), before)), 'wrench', worn().toFixed(1), f.log.map(([id, t]) => id + ' ' + t.toFixed(1)).join(', '))
  })
  it('does not mind a clumsy thumb: 844 by 390', () => {
    screen(844, 390)
    const c = pick('van'), before = his(), f = robot({ clumsy: 1, turns: 1.1, seed: 11 })
    // The door of a van is so near to its front wheel that it means the seat there.
    beside(c, 0, c.m.hd + 0.75); run(0.3)
    const things = g.scene.children.length, took = whole(c, f)
    expect([now().phase, took < 150]).toEqual(['won', true])
    after(c, things)
    expect(less(his(), before)).toEqual(strip.sum(c, strip.stateOf(s, c).s))
  })
  it('loses nothing when he is torn away from it again and again: 667 by 375', () => {
    screen(667, 375)
    const c = pick('pickup'), before = his(), f = robot({ seed: 3 })
    beside(c, c.m.hw + 0.4, c.m.axle); run(0.3)
    g.strips.open(c)
    const st = strip.stateOf(s, c), until = (fn: () => unknown, each?: () => unknown) => run(60, () => { f.step(); each?.(); return fn() })
    const half = () => now()?.phase === 'nuts' && now().now?.u > 0.4 && now().now.u < 0.9, there = () => ({ ...st.n })
    // In the middle of a turn his finger is taken from the glass: the nut stays as it is, and he goes on with it.
    until(half)
    const was = there(), u = now().now.u
    f.lost(); run(0.6)
    expect([there(), now().phase, now().now.u]).toEqual([was, 'nuts', u])
    until(() => Object.values(st.n).includes(2))
    // The phone is turned over and back, and the window loses him.
    screen(375, 667); run(0.3); expect(now().free.x).toBeLessThan(375); screen(667, 375); run(0.2)
    window.dispatchEvent(new Event('blur')); f.on = false; run(0.2)
    until(half)
    // The cross, in the middle of a turn: what was off is off, and the rest still holds.
    const then = there()
    document.querySelector<HTMLElement>('#strip .shut')!.click(); f.up()
    run(2, () => !g.strips.on)
    expect([g.strips.on, strip.stateOf(s, c).n]).toEqual([false, then])
    beside(c, c.m.hw + 0.4, c.m.axle); run(0.3)
    f.id = ''; g.strips.open(c)
    expect(strip.stateOf(s, c)).toBe(st)
    until(half)
    // Somebody hits him in the middle of a turn: he is up at once.
    const last = there()
    g.hurtHero(8); s.hp = Math.min(s.hp, 92)
    f.up()
    expect(run(1, () => !g.strips.on)).toBeLessThan(0.4)
    expect(strip.stateOf(s, c).n).toEqual(last)
    s.hp = 100
    // And the page goes away while he holds a part in his hand. What is in the book is what he has.
    beside(c, c.m.hw + 0.4, c.m.axle); run(0.3)
    f.id = ''; g.strips.open(c)
    until(() => now()?.phase === 'free' && now().focus !== 'lid' && now().busy)
    g.strips.close(); f.up()
    const given: Record<string, number> = {}
    for (const [id, n] of Object.entries(st.n) as [string, number][]) { const plan = strip.planOf(c, st.s).gives[id]; for (const [k, m] of plan) { const got = n >= strip.OFF ? m : k === 'bolts' ? Math.floor((n * m) / strip.SPOTS[id].nuts) : 0; if (got) given[k] = (given[k] || 0) + got } }
    expect(less(his(), before)).toEqual(given)
    // In the end he has all of it, once.
    beside(c, c.m.hw + 0.4, c.m.axle); run(0.3)
    f.id = ''
    const things = g.scene.children.length
    whole(c, f); after(c, things)
    expect(less(his(), before)).toEqual(strip.sum(c, st.s))
  })
})

describe('Sever strip, what goes on around him', () => {
  it('lays down beside the car what finds no room, and keeps it there', () => {
    const c = pick('sedan', 1), f = robot({ seed: 7 })
    s.bag = s.bag.map((_: unknown, i: number) => (i ? { k: 'can', n: ITEMS.can.max || 1 } : s.bag[0]))
    const before = his()
    beside(c, c.m.hw + 0.4, c.m.axle); run(0.3)
    whole(c, f)
    run(8, () => !g.strips.on)
    expect(less(his(), before)).toEqual(strip.sum(c, strip.stateOf(s, c).s))
    const lying = Object.entries(s.rests).filter(([, l]: any) => l.some((o: any) => o && o.k !== 'can'))
    // Not one heap for every part: what comes off one side lies together.
    expect([lying.length > 1, lying.length < 6]).toEqual([true, true])
    // Each heap can be reached: it lies on free ground beside the car, and none of them lies on another.
    const heaps = g.world.objects.filter((o: any) => o.t === 'pouch' && s.rests[o.id])
    expect(heaps.length).toBe(lying.length)
    for (const o of heaps) expect([Math.hypot(o.x - c.x, o.z - c.z) < 4.5, g.world.blocked(o.x, o.z, 0.1, o, 0), heaps.every((q: any) => q === o || Math.hypot(q.x - o.x, q.z - o.z) > 0.3)]).toEqual([true, false, true])
  })
  it('goes on with the second wrench when the first one breaks, and stops without one', () => {
    const c = pick('sedan', 2), f = robot({ seed: 9 })
    s.bag[0] = { k: 'wrench', n: 1, w: 1.4 }; s.bag[1] = { k: 'wrench', n: 1, w: 1.4 }
    beside(c, c.m.hw + 0.4, c.m.axle); run(0.3)
    g.strips.open(c)
    const left = () => s.bag.filter((o: any) => o?.k === 'wrench').length
    run(60, () => { f.step(); return left() < 2 })
    run(0.5, () => { f.step(); return false })
    expect([left(), g.strips.on, now().over]).toEqual([1, true, false])
    run(60, () => { f.step(); return !g.strips.on })
    expect([left(), g.strips.on]).toEqual([0, false])
    const st = strip.stateOf(s, c), n = { ...st.n }
    expect(Object.keys(n).length).toBeGreaterThan(1)
    run(0.3)
    expect([g.strips.open(c), strip.stateOf(s, c).n]).toEqual([false, n])
  })
  it('is heard: who stands near comes, a red edge warns him, and a tap on the cross takes him back at once', () => {
    const c = pick('sedan', 3), f = robot({ seed: 4 })
    beside(c, c.m.hw + 0.4, c.m.axle); run(0.3)
    g.strips.open(c); run(1)
    // Out in the open, so far away: nobody hears anything through the wall of a house.
    // And he can walk straight to him: who has to go around a hedge first may lose him on the way.
    const straight = (p: any) => [0.15, 0.3, 0.45, 0.6, 0.75, 0.88].every((t) => !g.world.blocked(p.x + (s.x - p.x) * t, p.z + (s.z - p.z) * t, 0.4, null, 0))
    const open = (d: number) => { for (let i = 0; i < 32; i++) { const a = Math.atan2(s.x - c.x, s.z - c.z) + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 16, p = { x: s.x + Math.sin(a) * d, z: s.z + Math.cos(a) * d, l: 0 }; if (!g.world.blocked(p.x, p.z, 0.5, null, 0) && !g.world.between(p, { x: s.x, z: s.z, l: 0 }) && !g.world.inHouse(p.x, p.z, 0) && straight(p)) return p } throw new Error('no room') }
    const from = open(7), foe = g.spawn('walker', from.x, from.z, {})
    foe.alert = false; foe.face = Math.atan2(foe.x - s.x, foe.z - s.z)
    const red = () => Math.max(...[...document.querySelectorAll<HTMLElement>('#strip .edge')].map((e) => +e.style.getPropertyValue('--a') || 0)), far = Math.hypot(foe.x - s.x, foe.z - s.z)
    expect(red()).toBe(0)
    run(40, () => { f.step(); return foe.alert })
    expect(foe.alert).toBe(true)
    run(2, () => { f.step(); return red() > 0.15 })
    expect([red() > 0.15, far > 3]).toEqual([true, true])
    const close = () => document.querySelector('#strip')!.classList.contains('near')
    // Whoever loses him on the way would turn back: this one does not.
    run(14, () => { f.step(); foe.alert = true; return close() })
    expect([close(), s.hp]).toEqual([true, 100])
    document.querySelector<HTMLElement>('#strip .shut')!.click()
    expect(run(1, () => !g.strips.on)).toBeLessThan(0.25)
    expect(s.hp).toBe(100)
    // Who does not look is hit, and then he is up as well.
    empty()
    beside(c, c.m.hw + 0.4, c.m.axle); run(0.3)
    g.strips.open(c); run(1)
    const then = open(4.5), second = g.spawn('walker', then.x, then.z, {}); second.alert = true
    run(14, () => !g.strips.on)
    expect([g.strips.on, s.hp < 100]).toEqual([false, true])
  })
  it('stands there stripped when he comes back, in the same game and after the page has been away', () => {
    const c = pick('hatch'), f = robot({ seed: 6 })
    beside(c, c.m.hw + 0.4, c.m.axle); run(0.3)
    g.strips.open(c)
    run(60, () => { f.step(); return strip.gone(now().st, 'w0') })
    run(1); g.strips.close()
    const id = c.id, was = JSON.parse(JSON.stringify(strip.stateOf(s, c)))
    expect([!!c.torn, g.strips.rolls(c)]).toEqual([true, false])
    for (const again of [() => {}, () => { const read = Object.assign(inv.restore(JSON.stringify(s), null), { zone: 5 }); for (const k of Object.keys(s)) delete s[k]; Object.assign(s, read) }]) {
      s.zone = 0; s.l = 0; g.load(); empty()
      again()
      town()
      const same = g.cars.list.find((q: any) => q.id === id)
      expect([!!same.torn, strip.stateOf(s, same)]).toEqual([true, was])
      // It gets its own body as soon as he is near enough to see it.
      beside(same, same.m.hw + 0.4, same.m.axle); run(0.5)
      expect([same.model?.name, same.model?.userData.rims.length, g.nearest()?.what, text()]).toEqual(['strip', 0, 'strip', ['Разобрать машину', '']])
    }
  })
  it('does not open at home, for his own car or for nobody', () => {
    s.zone = 0; g.load(); empty()
    const own = g.cars.list.find((q: any) => q.kind === 'grom')
    beside(own, 0, own.m.hd + 0.45); run(0.3)
    expect([g.strips.means(own), g.strips.open(own), g.strips.on, g.nearest()?.what === 'strip']).toEqual(['', false, false, false])
    town()
  })
})
