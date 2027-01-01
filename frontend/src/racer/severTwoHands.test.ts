// His two hands: what goes into the second one and what its button does, that both of them strike, and that everything he has with him is
// seen on him, wherever it is at the moment.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { ITEMS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { grab, lacks, offer } from '../../sever/pack.js'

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

const SLOTS = { weapon: null, gun: null, knife: null, back: null, quick: null, head: null, body: null, legs: null, feet: null }
const man = (gear = {}, bag: any[] = []) => { const s = inv.fresh(); s.gear = { ...SLOTS, ...gear }; s.bag = Array.from({ length: s.bag.length }, (_, i) => bag[i] || null); return s }
const m = (k: string, n = 1) => inv.make(k, n), keys = (s: any) => [s.gear.weapon?.k, s.gear.quick?.k]

describe('Sever two hands: the rules', () => {
  it('the second hand takes anything, the first one only what one can strike with', () => {
    for (const k of ['axe', 'nailbat', 'pistol', 'bandage', 'can', 'log', 'helmet', 'knife']) { const s = man({}, [m(k)]); expect([inv.equip(s, s.bag, 0, 'quick'), s.gear.quick.k, s.bag[0]], k).toEqual([true, k, null]) }
    const s = man({}, [m('can')])
    expect([inv.equip(s, s.bag, 0, 'weapon'), inv.equip(s, s.bag, 0), s.gear.weapon]).toEqual([false, false, null])
  })
  it('a thing changes places with what lies there, more of the same goes on top', () => {
    const s = man({ quick: m('bandage', 2) }, [m('nailbat'), m('bandage', 3)])
    expect([inv.equip(s, s.bag, 1, 'quick'), s.gear.quick.n, s.bag[1]]).toEqual([true, 5, null])
    expect([inv.equip(s, s.bag, 0, 'quick'), s.gear.quick.k, s.bag[0]]).toEqual([true, 'nailbat', { k: 'bandage', n: 5 }])
    // Two bats are two bats.
    const t = man({ quick: { ...m('bat'), w: 3 } }, [m('bat')])
    expect([inv.equip(t, t.bag, 0, 'quick'), t.gear.quick.w > 3, t.bag[0].w]).toEqual([true, true, 3])
  })
  it('from one hand into the other and back', () => {
    const s = man({ weapon: m('axe'), quick: m('nailbat') })
    expect([inv.pass(s, 'quick', 'weapon'), keys(s)]).toEqual([true, ['nailbat', 'axe']])
    expect([inv.pass(s, 'weapon', 'quick'), keys(s)]).toEqual([true, ['axe', 'nailbat']])
    // Bandages are no weapon: they go into his pockets, or everything stays where it is.
    const t = man({ weapon: m('axe'), quick: m('bandage', 2) })
    expect([inv.pass(t, 'quick', 'weapon'), inv.pass(t, 'weapon', 'quick'), keys(t), t.bag[0]]).toEqual([false, true, [undefined, 'axe'], { k: 'bandage', n: 2 }])
    const full = man({ weapon: m('axe'), quick: m('bandage', 2) })
    full.bag.fill({ k: 'log', n: 1 })
    expect([inv.pass(full, 'weapon', 'quick'), keys(full)]).toEqual([false, ['axe', 'bandage']])
  })
  it('a vest in his hand protects nobody, an axe in it is a tool all the same and wears out there', () => {
    const s = man({ quick: m('vest') })
    expect(inv.defence(s)).toBe(0)
    s.gear.quick = { ...m('axe'), w: 1 }
    expect(inv.findTool(s, 'axe')).toBe(s.gear.quick)
    vi.spyOn(Math, 'random').mockReturnValue(0.99)
    expect([inv.wearOut(s, s.gear.quick), s.gear.quick]).toEqual([true, null])
    vi.restoreAllMocks()
  })
  it('what heals him is found in his hand first, then in the backpack', () => {
    const s = man({ quick: m('bandage', 2) }, [m('axe'), m('med')])
    expect(inv.remedy(s)).toEqual([s.gear, 'quick'])
    s.gear.quick = m('nailbat')
    expect(inv.remedy(s)).toEqual([s.bag, 1])
    expect(lacks(s, true, '', 1)).not.toMatch(/Лечиться/)
    s.bag[1] = null
    Object.assign(s.gear, { knife: m('knife'), gun: m('pistol') })
    expect([inv.remedy(s), lacks(s, true, '', 1)]).toEqual([null, 'Лечиться в пути будет нечем'])
  })
  it('before an outing he can take a second weapon from the shelves, and is offered only what heals', () => {
    const s = man({ weapon: m('axe') })
    s.chest = [m('nailbat'), m('bandage', 5), ...Array(8).fill(null)]
    expect(offer(s, 'quick')?.k).toBe('bandage')
    expect(grab(s, 'chest', s.chest.findIndex((o: any) => o?.k === 'nailbat'), ['gear', 'quick'])).toMatchObject({ k: 'nailbat', to: [['gear', 'quick']] })
    expect(keys(s)).toEqual(['axe', 'nailbat'])
  })
})

let g: any, s: any
const DT = 1 / 30, $ = (q: string) => document.querySelector(q) as HTMLElement
const run = (seconds: number, each?: () => unknown) => { for (let t = 0; t < seconds - 1e-9; t += DT) { g.update(DT); if (each?.()) return t + DT } return null }
const down = (q: string) => ($(q) as any).onpointerdown({ pointerId: 1, timeStamp: performance.now() }), up = (q: string) => ($(q) as any).onlostpointercapture({})
const empty = () => { g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()) }
const foe = (kind = 'heavy') => { const f = g.spawn(kind, s.x + 1, s.z); Object.assign(f, { hp: 500, wait: 99, alert: true }); return f }
const has = (gear: object, bag: any[] = []) => { Object.assign(s.gear, SLOTS, gear); s.bag.fill(null); bag.forEach((o, i) => (s.bag[i] = o)); g.changed(true); g.hud() }
// Where each of his things is right now: in his hand, on him, or nowhere.
const seen = () => Object.fromEntries((g.hero().kit?.list || []).map((o: any) => [o.slot, o.hand?.visible ? 'hand' : o.away?.visible ? 'on him' : 'gone']))

describe('Sever two hands in the game', () => {
  beforeAll(async () => {
    localStorage.clear()
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const game = await import('../../sever/game.js')
    await game.ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  })
  beforeEach(() => {
    if (g.panel.mode) g.panel.close(true)
    empty()
    for (const q of ['#hit', '#off', '#fire']) up(q)
    Object.assign(s, { zone: 0, x: -4, z: -1, hp: 100, food: 100, water: 100, step: 99, wave: 0, buff: null, skills: {} })
    has({})
    g.setAuto(false)
    g.face(Math.PI / 2)
    run(1.5)
  })

  it('bandages are where they always were. With anything else in it the hand has a button of its own beside them', () => {
    has({ quick: m('bandage', 2) })
    expect([$('#off').hidden, $('#quick').textContent]).toEqual([true, '2'])
    has({ quick: m('nailbat') }, [m('bandage', 3)])
    expect([$('#off').hidden, $('#off').getAttribute('aria-label'), $('#quick').textContent]).toEqual([false, 'Вторая рука: бита с гвоздями', '3'])
    s.hp = 40
    down('#quick'); up('#quick')
    expect([s.hp > 40, s.bag[0].n, s.gear.quick.k]).toEqual([true, 2, 'nailbat'])
    has({})
    expect($('#off').hidden).toBe(true)
  })
  it('each button strikes with its own weapon, as long as it is held, and that one wears', () => {
    has({ weapon: m('axe'), quick: m('nailbat') })
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    const f = foe(), lost = (q: string, long: number) => { const hp = f.hp; down(q); run(long); up(q); run(1); return hp - f.hp }
    const a = lost('#hit', 0.1), b = lost('#off', 0.1)
    expect(Math.round((b / a) * 100) / 100).toBeCloseTo(ITEMS.nailbat.dmg / ITEMS.axe.dmg, 1)
    expect([s.gear.weapon.w, s.gear.quick.w]).toEqual([ITEMS.axe.wear - 1, ITEMS.nailbat.wear - 1])
    f.hp = 500
    expect(lost('#off', 2.2)).toBeGreaterThan(b * 2.5)
    expect(s.gear.weapon.w).toBe(ITEMS.axe.wear - 1)
    vi.restoreAllMocks()
  })
  it('the arm of that hand goes up, the other one stays', () => {
    has({ weapon: m('axe'), quick: m('nailbat') })
    foe()
    const high = (q: string) => { const r = g.hero(), top = [0, 0]; down(q); run(0.7, () => { [0, 1].forEach((i) => (top[i] = Math.min(top[i], r.arms[i].up.rotation.x))); return false }); up(q); run(1); return top[0] < top[1] ? 0 : 1 }
    expect([high('#hit'), high('#off')]).toEqual([1, 0])
  })
  it('with nothing in the first hand he strikes with the second one', () => {
    has({ quick: m('nailbat') })
    const f = foe()
    down('#hit'); run(0.1); up('#hit'); run(1)
    expect([f.hp < 500 - ITEMS.nailbat.dmg * 0.7, s.gear.quick.w < ITEMS.nailbat.wear]).toEqual([true, true])
  })
  it('a second gun changes places with the first one', () => {
    has({ gun: m('pistol'), quick: m('shotgun') })
    down('#off'); up('#off')
    expect([s.gear.gun.k, s.gear.quick.k]).toEqual(['shotgun', 'pistol'])
  })
  it('food is eaten, a helmet put on, a log is only carried', () => {
    has({ quick: m('can', 2) })
    s.food = 20
    down('#off'); up('#off')
    expect([s.food > 20, s.gear.quick.n]).toEqual([true, 1])
    has({ quick: m('helmet') }); run(1)
    down('#off'); up('#off')
    expect([s.gear.head?.k, s.gear.quick]).toEqual(['helmet', null])
    has({ quick: m('log') }); run(1)
    down('#off'); up('#off')
    expect(s.gear.quick.k).toBe('log')
  })
  it('everything he has is seen on him: in his hands, and on him as soon as they need something else', () => {
    has({ weapon: m('axe'), quick: m('nailbat'), gun: m('pistol'), knife: m('knife') })
    run(0.2)
    expect(seen()).toEqual({ weapon: 'gone', quick: 'hand', gun: 'on him', knife: 'on him' })
    // He aims: the pistol leaves its holster, axe and bat hang on his belt.
    const f = g.spawn('heavy', s.x + 5, s.z)
    Object.assign(f, { hp: 900, wait: 99 })
    down('#fire'); run(0.2); up('#fire')
    expect(seen()).toEqual({ weapon: 'on him', quick: 'on him', gun: 'gone', knife: 'on him' })
    empty(); run(4)
    expect(seen()).toEqual({ weapon: 'gone', quick: 'hand', gun: 'on him', knife: 'on him' })
    // A new thing in the hand, a new thing on him, and nothing of the old one is left.
    has({ weapon: m('axe'), quick: m('bandage', 2), gun: m('smg') }); run(0.2)
    expect(seen()).toEqual({ weapon: 'gone', quick: 'on him', gun: 'on him' })
    has({}); run(0.2)
    expect([seen(), g.hero().other.children.length]).toEqual([{}, 0])
  })
  it('a sledge needs both of his hands: meanwhile the other weapon hangs on him', () => {
    has({ weapon: m('sledge'), quick: m('bat') })
    foe()
    run(0.2)
    expect(seen().quick).toBe('hand')
    down('#hit'); run(0.2); const while1 = seen().quick; up('#hit'); run(1.5)
    expect([while1, seen().quick]).toEqual(['on him', 'hand'])
  })
  it('in the bag a second weapon goes into the free hand by two taps, and by dragging wherever he wants', () => {
    has({ weapon: m('axe') }, [m('nailbat')])
    g.panel.open('bag')
    const root = $('#overlay'), cell = (q: string) => root.querySelector('[data-slot="' + q + '"]') as HTMLElement
    const at = (type: string, el: Element, x = 5, y = 5) => { const e = new Event(type, { bubbles: true }) as any; Object.assign(e, { pointerId: 7, clientX: x, clientY: y, button: 0, pointerType: 'touch' }); el.dispatchEvent(e) }
    const tap = (q: string) => { at('pointerdown', cell(q)); at('pointerup', cell(q)) }
    tap('bag:0'); tap('bag:0')
    expect(keys(s)).toEqual(['axe', 'nailbat'])
    // Drag from the one hand to the other.
    const from = cell('gear:quick'), to = cell('gear:weapon')
    document.elementFromPoint = () => cell('gear:weapon')
    at('pointerdown', from); at('pointermove', from, 60, 60); at('pointerup', to, 60, 60)
    expect(keys(s)).toEqual(['nailbat', 'axe'])
    g.panel.close(true)
  })
})
