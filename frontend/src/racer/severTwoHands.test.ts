// His two hands and the third place that has to be learnt: each of them takes anything he can use, every thing in them has one button that does
// something, two guns change places, and everything he has with him is seen on him, wherever it is at the moment.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { ITEMS, SLOTS as NAMES } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as hand from '../../sever/inhand.js'
// @ts-ignore: plain JS game module
import { fits, giveBack, grab } from '../../sever/pack.js'
// @ts-ignore: plain JS game module
import { deftly, swap, tend } from '../../sever/skills.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import { handOver, toggle } from '../../sever/power.js'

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
const m = (k: string, n = 1, w?: number) => ({ ...inv.make(k, n), ...(w === undefined ? {} : { w }) }), three = (a: any = null, b: any = null, c: any = null) => ({ weapon: a && (a.k ? a : m(a)), gun: b && (b.k ? b : m(b)), quick: c && (c.k ? c : m(c)) })
// hands: how far he has learnt the skill.
const man = (gear: object = {}, bag: any[] = [], hands = 0) => { const s = inv.fresh(); s.gear = { ...SLOTS, ...gear }; s.bag = Array.from({ length: s.bag.length }, (_, i) => bag[i] || null); s.skills = { hands }; return s }
const keys = (s: any) => [s.gear.weapon?.k, s.gear.gun?.k, s.gear.quick?.k].map((k) => k || '')
const all = (s: any) => { const sum: Record<string, number> = {}; for (const o of [...Object.values(s.gear), ...s.bag, ...s.chest] as any[]) if (o) sum[o.k] = (sum[o.k] || 0) + o.n; return sum }

describe('Sever two hands: what lies in them', () => {
  it('each of them takes anything he can use, and nobody is refused but what one wears and what one builds with', () => {
    let took = 0
    for (const k of Object.keys(ITEMS)) for (const p of ['weapon', 'gun', 'quick']) {
      const s = man({}, [m(k)], 1), it = ITEMS[k], wanted = ['weapon', 'gun'].includes(it.slot) || (!it.slot && !!(it.quick || it.food || it.water || it.carry))
      expect([k, p, inv.equip(s, s.bag, 0, p), s.gear[p]?.k || '', hand.refuses(s, p, k) === '' || it.slot === 'knife'], k).toEqual([k, p, wanted, wanted ? k : '', wanted || it.slot === 'knife'])
      took += +wanted
    }
    expect(took).toBeGreaterThan(3 * 45)
    for (const [a, b] of [['smg', 'pistol'], ['axe', 'bat'], ['smg', 'med'], ['pistol', 'pistol'], ['can', 'water'], ['cutter', 'rifle']]) { const s = man({}, [m(a), m(b)]); expect([inv.equip(s, s.bag, 0, 'weapon'), inv.equip(s, s.bag, 1, 'gun'), keys(s)]).toEqual([true, true, [a, b, '']]) }
  })
  it('the third place is locked until he has learnt it, and every no is one short line', () => {
    const s = man({}, [m('bandage', 3)])
    expect([inv.equip(s, s.bag, 0, 'quick'), s.gear.quick, hand.refuses(s, 'quick', 'bandage')]).toEqual([false, null, hand.SHUT])
    s.skills.hands = 1
    expect([inv.equip(s, s.bag, 0, 'quick'), s.gear.quick.n, hand.refuses(s, 'quick', 'bandage')]).toEqual([true, 3, ''])
    const says = [hand.SHUT, hand.refuses(s, 'weapon', 'helmet'), hand.refuses(s, 'gun', 'log')]
    for (const t of says) expect(t.length > 10 && t.length <= 48 && !/[—–-]/.test(t), t).toBe(true)
    expect(new Set(says).size).toBe(3)
    expect(['weapon', 'gun', 'quick'].map((p) => NAMES[p])).toEqual(['Первая рука', 'Вторая рука', 'Под рукой'])
  })
  it('a thing changes places with what lies there, more of the same goes on top', () => {
    const s = man(three('bat', m('bandage', 2)), [m('nailbat'), m('bandage', 3)])
    expect([inv.equip(s, s.bag, 1, 'gun'), s.gear.gun.n, s.bag[1]]).toEqual([true, 5, null])
    expect([inv.equip(s, s.bag, 0, 'gun'), keys(s), s.bag[0]]).toEqual([true, ['bat', 'nailbat', ''], { k: 'bandage', n: 5 }])
    // Two bats are two bats.
    const t = man(three(m('bat', 1, 3)), [m('bat')])
    expect([inv.equip(t, t.bag, 0, 'weapon'), t.gear.weapon.w > 3, t.bag[0].w]).toEqual([true, true, 3])
  })
  it('from one hand into the other and back, whatever it is', () => {
    const s = man(three('bandage', 'smg', 'axe'), [], 1)
    expect([inv.pass(s, 'weapon', 'gun'), keys(s)]).toEqual([true, ['smg', 'bandage', 'axe']])
    expect([inv.pass(s, 'quick', 'weapon'), keys(s)]).toEqual([true, ['axe', 'bandage', 'smg']])
    s.gear.gun = null
    expect([inv.pass(s, 'quick', 'gun'), keys(s)]).toEqual([true, ['axe', 'smg', '']])
    s.skills.hands = 0
    expect([inv.pass(s, 'gun', 'quick'), inv.pass(s, 'gun', 'head'), keys(s)]).toEqual([false, false, ['axe', 'smg', '']])
    const t = man(three(m('bandage', 3), m('bandage', 4)))
    expect([inv.pass(t, 'weapon', 'gun'), t.gear.weapon, t.gear.gun.n]).toEqual([true, null, 7])
  })
  it('by itself a weapon goes into the first hand and a gun into the second one, as long as he has the choice', () => {
    const at = (gear: object, k: string, hands = 0) => hand.handFor(man(gear, [], hands), k)
    expect([at({}, 'bat'), at({}, 'pistol'), at({}, 'bandage'), at({}, 'bandage', 1)]).toEqual(['weapon', 'gun', 'gun', 'quick'])
    // One of them is free: there it goes, also a second gun and a second weapon.
    expect([at(three(null, 'smg'), 'pistol'), at(three('bat'), 'axe'), at(three('smg'), 'bat')]).toEqual(['weapon', 'gun', 'gun'])
    // More of the same goes on top, and one pile of bandages at hand is enough.
    expect([three(m('bandage', 4)), three(m('bandage', 10)), three(null, m('can', 2))].map((v, i) => hand.freeFor(man(v), i > 1 ? 'can' : 'bandage'))).toEqual(['weapon', '', 'gun'])
    // With both of them full in exchange for its own kind, then for what he does not fight with.
    expect([at(three('pistol', 'bat'), 'machete'), at(three('bat', 'pistol'), 'smg'), at(three('bat', 'can'), 'smg'), at(three('med', 'pistol'), 'bat')]).toEqual(['gun', 'gun', 'gun', 'weapon'])
  })
  it('a vest in his hand protects nobody, and a tool is found and wears out in every hand', () => {
    for (const p of ['weapon', 'gun', 'quick']) {
      const s = man({ [p]: m('vest') }, [], 1)
      expect(inv.defence(s)).toBe(0)
      s.gear[p] = m('axe', 1, 1)
      expect(inv.findTool(s, 'axe')).toBe(s.gear[p])
      vi.spyOn(Math, 'random').mockReturnValue(0.99)
      expect([inv.wearOut(s, s.gear[p]), s.gear[p]]).toEqual([true, null])
      vi.restoreAllMocks()
      s.gear[p] = m('pick')
      s.chest = [m('pick'), m('axe')]
      expect([stock.forgot(s, ['pick', 'axe']), stock.held(s).length]).toEqual([['axe'], 1])
    }
  })
  it('what heals him in the middle of everything is what he has at hand, with quick hands also what is in his backpack', () => {
    const s = man(three('axe', m('bandage', 2)), [m('med')])
    expect([inv.balmAt(s), inv.remedy(s)]).toEqual([[s.gear, 'gun'], [s.gear, 'gun']])
    s.gear.gun = m('pistol')
    expect([inv.balmAt(s), inv.remedy(s)]).toEqual([null, [s.bag, 0]])
    s.skills.hands = 5
    expect(inv.balmAt(s)).toEqual([s.bag, 0])
    s.bag[0] = null
    expect([inv.balmAt(s), inv.remedy(s)]).toEqual([null, null])
  })
})

describe('Sever two hands: what is in front', () => {
  it('two guns change places, and the one that no longer fires is never in front', () => {
    const s = man(three('smg', 'pistol'))
    expect([hand.gunOf(s).k, hand.front(s, 'gun'), keys(s), hand.gunOf(s).k]).toEqual(['smg', true, ['pistol', 'smg', ''], 'pistol'])
    expect([hand.front(s, 'weapon'), hand.front(s, 'quick'), keys(s)]).toEqual([false, false, ['pistol', 'smg', '']])
    s.gear.weapon.w = 0
    expect([hand.gunOf(s).k, hand.buttons(s)]).toEqual(['smg', { hit: '', fire: 'gun', off: '', quick: '', more: '' }])
    const t = man(three('machete', 'rifle', 'pistol'), [], 1)
    expect([hand.front(t, 'quick'), keys(t)]).toEqual([true, ['machete', 'pistol', 'rifle']])
    // Two blades and a saw the same.
    const u = man(three('machete', 'chainsaw'))
    expect([hand.front(u, 'gun'), keys(u), hand.bladeOf(u).k]).toEqual([true, ['chainsaw', 'machete', ''], 'chainsaw'])
  })
  it('the last shot of the first one leaves the second one in front at once', () => {
    const s = man(three(m('pistol', 1, 1), m('smg', 1, 30)))
    vi.spyOn(Math, 'random').mockReturnValue(0.99)
    // It has jammed and stays where it was. Only what he has nailed together himself is gone.
    expect([inv.spend(s), keys(s), s.gear.weapon.w, hand.gunOf(s).k]).toEqual([true, ['pistol', 'smg', ''], 0, 'smg'])
    expect([inv.spend(s), s.gear.gun.w]).toEqual([false, 29])
    const q = man(three(m('zipgun', 1, 1), m('smg', 1, 30)))
    expect([inv.spend(q), keys(q), hand.gunOf(q).k]).toEqual([true, ['', 'smg', ''], 'smg'])
    vi.restoreAllMocks()
  })
  it('one thing, one button, and no button without a thing that does something', () => {
    const KINDS = [null, 'bat', 'chainsaw', 'pistol', 'bandage', 'can', 'water', 'disc']
    for (const a of KINDS) for (const b of KINDS) for (const c of KINDS) {
      const s = man(three(a, b, c), [], 1), on = hand.buttons(s), used = Object.values(on).filter(Boolean) as string[], does = ['weapon', 'gun', 'quick'].filter((p) => s.gear[p] && s.gear[p].k !== 'disc')
      expect([[...used].sort(), new Set(used).size], [a, b, c].join()).toEqual([[...does].sort(), does.length])
      // The large one strikes, the one above it shoots, and the heart heals when there is something to heal with.
      const first = (fine: (k: string) => boolean) => ['weapon', 'gun', 'quick'].find((p) => s.gear[p] && fine(s.gear[p].k)) || ''
      expect([on.hit, on.fire]).toEqual([first((k) => ITEMS[k].slot === 'weapon'), first((k) => k === 'pistol')])
      if (first((k) => k === 'bandage')) expect(on.quick).toBe(first((k) => k === 'bandage'))
      if (!on.off) expect([on.quick === '' || ITEMS[s.gear[on.quick].k].quick, on.more]).toEqual([true, ''])
    }
  })
  it('his right hand holds the first thing he fights with, a long gun takes both', () => {
    const at = (a?: any, b?: any, c?: any) => Object.values(hand.grips(three(a, b, c)))
    expect([at('axe', 'bat'), at('pistol', 'machete'), at(null, 'bat'), at('smg', 'machete'), at('can', 'bat'), at('bandage', 'pistol'), at('chainsaw', 'bat'), at('can'), at()]).toEqual([['weapon', 'gun'], ['weapon', 'gun'], ['gun', ''], ['weapon', ''], ['gun', 'weapon'], ['gun', ''], ['weapon', ''], ['', 'weapon'], ['', '']])
  })
})

describe('Sever two hands: older games, packing, presents', () => {
  const again = (s: any) => inv.restore(JSON.stringify(s), null)
  it('whoever had something in all three places loses nothing of it, and is told once in one line', () => {
    const s = man(three('fork', 'pistol', m('bandage', 8)), [m('bandage', 3), m('axe')]), before = all(s), t = again(s)
    expect([keys(t), all(t), inv.sumOf(t.bag, 'bandage'), t.news.hands]).toEqual([['fork', 'pistol', ''], before, 11, ['bandage', 'bag']])
    delete t.news
    expect([again(t).news, keys(again(t))]).toEqual([undefined, ['fork', 'pistol', '']])
    // No room in the backpack: it lies at home, also when he is far away.
    const full = man(three('fork', 'pistol', m('smg', 1, 77)), Array(40).fill(0).map(() => m('stone', 20))); full.zone = 2
    full.bag = full.bag.map((o: any, i: number) => (i < inv.slotCount(full) ? o : null))
    const u = again(full)
    expect([keys(u), u.chest.find((o: any) => o?.k === 'smg')?.w, u.news.hands, all(u)]).toEqual([['fork', 'pistol', ''], 77, ['smg', 'home'], all(full)])
  })
  it('a gun he has made better keeps its parts when it has to leave his hands by itself', () => {
    const mods = ['silencer', 'laser'], full = man(three('fork', 'pistol', { ...m('smg', 1, 200), mods }), Array(40).fill(0).map(() => m('stone', 20)))
    full.bag = full.bag.map((o: any, i: number) => (i < inv.slotCount(full) ? o : null))
    expect(again(full).chest.find((o: any) => o?.k === 'smg')).toEqual({ k: 'smg', n: 1, w: 200, mods })
    // Somebody hands him a third one: the gun that makes room for it lies in his backpack as it was.
    const s = man(three('rifle', { ...m('pistol', 1, 50), mods: ['laser'] }))
    expect([handOver(s, 'smg', 45), keys(s), s.bag[0]]).toEqual(['Автомат в руках. Пистолет в рюкзаке', ['rifle', 'smg', ''], { k: 'pistol', n: 1, w: 50, mods: ['laser'] }])
  })
  it('into a hand that is free it just moves over, and with the skill it stays where it is', () => {
    const s = again(man(three(null, 'pistol', m('nailbat', 1, 31)), [m('axe')]))
    expect([keys(s), s.gear.weapon.w, s.news?.hands]).toEqual([['nailbat', 'pistol', ''], 31, undefined])
    const t = again(man(three('axe', null, m('smg', 1, 900))))
    expect([keys(t), t.gear.gun.w, t.news?.hands]).toEqual([['axe', 'smg', ''], 900, undefined])
    const u = again(man(three('axe', 'pistol', m('med', 2)), [], 3))
    expect([keys(u), u.gear.quick.n, u.news?.hands]).toEqual([['axe', 'pistol', 'med'], 2, undefined])
    // What nobody holds any more, like the helmet he had once put into his other hand.
    const v = again(man(three(null, null, 'helmet')))
    expect([keys(v), inv.sumOf(v.bag, 'helmet'), v.news.hands]).toEqual([['', '', ''], 1, ['helmet', 'bag']])
  })
  it('one tap fills a free hand, drives out what is worse, and a gun he has none of takes the place of the worse blade', () => {
    const s = man({}); s.chest = ['bat', 'machete', 'zipgun', 'pistol', 'axe'].map((k) => m(k)).concat([m('bandage', 9)])
    const take = (k: string) => { const got = grab(s, 'chest', s.chest.findIndex((o: any) => o?.k === k)); return [got.to?.[0]?.[1], got.old?.k, got.old?.home] }
    expect([take('bat'), take('machete'), keys(s)]).toEqual([['weapon', undefined, undefined], ['gun', undefined, undefined], ['bat', 'machete', '']])
    expect([take('zipgun'), keys(s)]).toEqual([['weapon', 'bat', true], ['zipgun', 'machete', '']])
    expect([take('pistol'), keys(s), inv.sumOf(s.bag, 'zipgun')]).toEqual([['weapon', 'zipgun', false], ['pistol', 'machete', ''], 1])
    // A tool is no reason to put the blade away, and what heals him waits for a free hand.
    expect([take('axe')[0], take('bandage')[0], keys(s)]).toEqual([1, 2, ['pistol', 'machete', '']])
    s.skills.hands = 1
    expect([take('bandage')[0], s.gear.quick.n]).toEqual(['quick', 4])
    // Two guns as he wanted them.
    const t = man({}); t.chest = [m('pistol'), m('smg')]
    grab(t, 'chest', 0); grab(t, 'chest', t.chest.findIndex((o: any) => o?.k === 'smg'))
    expect(keys(t).sort()).toEqual(['', 'pistol', 'smg'])
  })
  it('let go over a hand it lies there, and what lay there is where it came from', () => {
    const s = man(three('bat', 'pistol'), [m('rope'), m('smg')])
    expect([grab(s, 'bag', 1, ['gear', 'weapon']).to, keys(s), s.bag[1].k]).toEqual([[['gear', 'weapon']], ['smg', 'pistol', ''], 'bat'])
    s.chest = [m('med', 2)]
    expect([grab(s, 'chest', 0, ['gear', 'gun']).old, keys(s), s.chest.some((o: any) => o?.k === 'pistol')]).toEqual([{ k: 'pistol', n: 1, home: true }, ['smg', 'med', ''], true])
    // What does not go there says why, in its own words, and nothing has moved.
    const was = JSON.stringify(s)
    expect([grab(s, 'bag', 0, ['gear', 'weapon']), grab(s, 'chest', s.chest.findIndex((o: any) => o?.k === 'pistol'), ['gear', 'quick'])]).toEqual([hand.refuses(s, 'weapon', 'rope'), hand.SHUT])
    expect(JSON.stringify(s)).toBe(was)
    s.chest.push(m('minigun'), m('knife'))
    expect(grab(s, 'chest', s.chest.length - 2, ['gear', 'gun'])).toBe('heavy')
    expect([grab(s, 'chest', s.chest.length - 2, ['gear', 'gun'], true).to, grab(s, 'chest', s.chest.findIndex((o: any) => o?.k === 'knife'), ['gear', 'weapon']).to]).toEqual([[['gear', 'gun']], [['gear', 'knife']]])
    expect([fits(s, 'weapon', 'minigun'), fits(s, 'weapon', 'smg'), fits(s, 'gun', 'can'), fits(s, 'quick', 'can'), fits(s, 'gun', 'log')]).toEqual([false, true, true, false, false])
    expect([giveBack(s, 'gear', 'weapon').k, keys(s)]).toEqual(['smg', ['', 'minigun', '']])
  })
  it('what he makes or is given goes into a free hand, and a present never pushes a gun out for a hammer', () => {
    const s = man(three('bat')); Object.assign(s.count, { 'open:chest': 1 }); s.chest = [m('log', 20), m('nails', 20), m('bolts', 9), m('tape', 9)]
    expect([stock.produce(s, 'zipgun', 1, 12), s.gear.gun]).toEqual([{ n: 1, hand: true }, { k: 'zipgun', n: 1, w: 12 }])
    const t = man(three('smg', 'pistol'))
    expect([handOver(t, 'sledge', 60), keys(t), inv.sumOf(t.bag, 'sledge')]).toEqual(['Кувалда в рюкзаке', ['smg', 'pistol', ''], 1])
    const u = man(three('axe', m('bandage', 2)))
    expect([handOver(u, 'smg', 45), keys(u), inv.sumOf(u.bag, 'bandage')]).toEqual(['Автомат в руках. Бинт в рюкзаке', ['axe', 'smg', ''], 2])
  })
  it('the saw comes out of the backpack for the first blade, and goes back for it', () => {
    const s = man(three('pistol', 'machete'), [m('chainsaw')])
    expect([toggle(s), keys(s), s.bag[0].k, toggle(s), keys(s)]).toEqual(['chainsaw', ['pistol', 'chainsaw', ''], 'machete', 'machete', ['pistol', 'machete', '']])
  })
})

let g: any, s: any
const DT = 1 / 30, $ = (q: string) => document.querySelector(q) as HTMLElement
const run = (seconds: number, each?: () => unknown) => { for (let t = 0; t < seconds - 1e-9; t += DT) { g.update(DT); if (each?.()) return t + DT } return null }
const down = (q: string) => ($(q) as any).onpointerdown({ pointerId: 1, timeStamp: performance.now() }), up = (q: string) => ($(q) as any).onlostpointercapture({}), press = (q: string) => { down(q); up(q) }
const empty = () => { g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()) }
const foe = (kind = 'heavy', far = 1) => { const f = g.spawn(kind, s.x + far, s.z); Object.assign(f, { hp: 500, wait: 99, alert: true }); return f }
const has = (gear: object, bag: any[] = [], skills: object = {}) => { s.skills = skills; Object.assign(s.gear, SLOTS, gear); s.bag.fill(null); bag.forEach((o, i) => (s.bag[i] = o)); g.changed(true); g.hud() }
// Where each of his things is right now: in his left hand, on him, or nowhere: then the right one has it.
const seen = () => Object.fromEntries((g.hero().kit?.list || []).map((o: any) => [o.slot, o.hand?.visible ? 'left' : o.away?.visible ? 'on him' : 'right']))
// The buttons that are there, each with what stands on it.
const shown = () => Object.fromEntries(['hit', 'fire', 'off', 'quick', 'more'].filter((id) => !$('#' + id).hidden).map((id) => [id, $('#' + id).getAttribute('aria-label')]))
const cell = (q: string) => document.querySelector('#overlay [data-slot="' + q + '"]') as HTMLElement
const at = (type: string, el: Element, x = 5, y = 5) => { const e = new Event(type, { bubbles: true }) as any; Object.assign(e, { pointerId: 7, clientX: x, clientY: y, button: 0, pointerType: 'touch', isPrimary: true }); el.dispatchEvent(e) }
let clock = 0
const tap = (q: string) => { vi.spyOn(performance, 'now').mockReturnValue((clock += 1000) + 1e7); at('pointerdown', cell(q)); at('pointerup', cell(q)); vi.mocked(performance.now).mockRestore() }, twice = (q: string) => { tap(q); clock -= 900; tap(q) }
// A finger takes it from a to b. Returns the line above it just before he lets go.
const drag = (a: string, b: string) => { document.elementFromPoint = () => cell(b); at('pointerdown', cell(a)); at('pointermove', cell(a), 90, 5); at('pointermove', cell(a), 120, 9); const t = $('.drag u')?.textContent || ''; at('pointerup', cell(b), 120, 9); return t }
const said = () => $('#toast').textContent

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
    for (const q of ['#hit', '#off', '#fire', '#quick', '#more']) up(q)
    Object.assign(s, { zone: 0, x: -4, z: -1, hp: 100, food: 100, water: 100, step: 99, buff: null, riding: '' })
    has({})
    g.setAuto(false)
    g.face(Math.PI / 2)
    run(1.5)
  })

  it('what is in his hands is what the buttons do, and none of them is there for nothing', () => {
    expect(shown()).toEqual({ hit: 'Удар' })
    has(three('smg', 'pistol'))
    expect(shown()).toEqual({ hit: 'Удар', fire: 'Выстрел', off: 'Пистолет' })
    has(three('pistol', m('bandage', 2)), [m('med')])
    expect([shown(), $('#quick').textContent]).toEqual([{ hit: 'Удар', fire: 'Выстрел', quick: 'Лечиться' }, '2'])
    has(three('axe', 'nailbat'), [m('med')])
    expect(shown()).toEqual({ hit: 'Удар', off: 'Бита с гвоздями' })
    has(three('can', 'bandage', 'water'), [], { hands: 1 })
    expect(shown()).toEqual({ hit: 'Удар', off: 'Консервы', quick: 'Лечиться', more: 'Бутылка воды' })
    has(three('cutter', 'smg'))
    expect(shown()).toEqual({ hit: 'Удар', fire: 'Выстрел' })
  })
  it('one tap on the small button brings the other gun to the front, on the button and on him, and it takes him a moment', () => {
    has(three('smg', 'pistol')); run(0.3)
    expect(seen()).toEqual({ weapon: 'right', gun: 'on him' })
    press('#off')
    run(0.1)
    expect([keys(s), shown().off]).toEqual([['pistol', 'smg', ''], 'Автомат'])
    expect(seen()).toEqual({ weapon: 'right', gun: 'on him' })
    const f = foe('heavy', 5), fires = () => { press('#off'); run(DT); const w = hand.gunOf(s).w; down('#fire'); const t = run(3, () => hand.gunOf(s).w < w); up('#fire'); run(1.5); return t! }
    expect(Math.abs(fires() - swap(s))).toBeLessThan(0.13)
    f.hp = 500; s.skills = { hands: 10 }
    expect(fires()).toBeLessThan(0.25)
    f.hp = 500
  })
  it('when the first gun breaks he goes on with the second one at once, as long as his thumb stays down', () => {
    has(three(m('pistol', 1, 2), m('smg', 1, 200)))
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    foe('heavy', 5).hp = 1e5
    down('#fire')
    const broke = run(3, () => !s.gear.weapon.w)!
    // It lies in his hand, and has no button of its own.
    expect([keys(s), s.gear.weapon.w, $('#fire').hidden, shown().off]).toEqual([['pistol', 'smg', ''], 0, false, undefined])
    expect(run(2, () => s.gear.gun.w < 200)).toBeLessThan(swap(s) + 0.1)
    up('#fire')
    expect(broke).toBeGreaterThan(0)
    vi.restoreAllMocks()
  })
  it('each button strikes with its own weapon as long as it is held, with its own arm, and that one wears', () => {
    has(three('axe', 'nailbat'))
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    const f = foe(), lost = (q: string, long: number) => { const hp = f.hp; down(q); run(long); up(q); run(1); return hp - f.hp }
    const a = lost('#hit', 0.1), b = lost('#off', 0.1)
    expect(Math.round((b / a) * 100) / 100).toBeCloseTo(ITEMS.nailbat.dmg / ITEMS.axe.dmg, 1)
    expect([s.gear.weapon.w, s.gear.gun.w]).toEqual([ITEMS.axe.wear - 1, ITEMS.nailbat.wear - 1])
    f.hp = 500
    expect(lost('#off', 2.2)).toBeGreaterThan(b * 2.5)
    expect(s.gear.weapon.w).toBe(ITEMS.axe.wear - 1)
    vi.restoreAllMocks()
    const high = (q: string) => { const r = g.hero(), top = [0, 0]; down(q); run(0.7, () => { [0, 1].forEach((i) => (top[i] = Math.min(top[i], r.arms[i].up.rotation.x))); return false }); up(q); run(1); return top[0] < top[1] ? 0 : 1 }
    expect([high('#hit'), high('#off')]).toEqual([1, 0])
    // A pistol in the right hand: the machete in the left one strikes. With a long gun before him he takes it into the right one.
    has(three('pistol', 'machete')); run(0.3)
    expect([seen(), high('#hit')]).toEqual([{ weapon: 'right', gun: 'left' }, 0])
    has(three('smg', 'machete')); run(0.3)
    expect(seen()).toEqual({ weapon: 'right', gun: 'on him' })
    down('#hit'); run(0.15)
    expect(seen()).toEqual({ weapon: 'on him', gun: 'right' })
    up('#hit'); run(1.2)
    expect(seen()).toEqual({ weapon: 'right', gun: 'on him' })
  })
  it('when the weapon he strikes with breaks he strikes on with the other one as long as his thumb stays down, and one line says with what', () => {
    has(three(m('axe', 1, 1), m('bat', 1, 9)))
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    const line = () => $('#floats').textContent!
    foe().hp = 1e5
    down('#hit')
    expect(run(2, () => !s.gear.weapon)).toBeGreaterThan(0)
    expect([keys(s), line().includes('Оружие сломалось. В руках бита')]).toEqual([['', 'bat', ''], true])
    expect(run(2, () => s.gear.gun.w < 9)).toBeGreaterThan(0)
    run(12, () => !s.gear.gun)
    expect([keys(s), line().endsWith('Оружие сломалось')]).toEqual([['', '', ''], true])
    up('#hit')
    for (const k of Object.keys(ITEMS).filter((v) => hand.wields(v))) expect(('Оружие сломалось. В руках ' + ITEMS[k].name).length, k).toBeLessThanOrEqual(48)
    vi.restoreAllMocks()
  })
  it('the heart is there only with something to heal him at hand, and quick hands find it in the backpack as well', () => {
    has(three('axe', m('bandage', 2)), [m('med')])
    s.hp = 40
    press('#quick')
    expect([s.hp > 40, s.gear.gun.n, s.bag[0].n]).toEqual([true, 1, 1])
    run(1); press('#quick'); g.hud()
    expect([s.gear.gun, $('#quick').hidden]).toEqual([null, true])
    s.skills = { hands: 5 }; g.hud()
    expect([$('#quick').hidden, $('#quick').textContent]).toEqual([false, '1'])
    s.hp = 40; run(1); press('#quick')
    expect([s.hp > 40, s.bag[0]]).toEqual([true, null])
  })
  it('hurt, with a bandage in the backpack and both hands full: a heart beats there, and it opens with the bandage chosen', () => {
    has(three('axe', 'pistol'), [m('rope'), m('bandage', 3)])
    const pack = $('#dock [data-k=pack]'), beats = () => { g.hud(); return pack.classList.contains('heals') }
    expect(beats()).toBe(false)
    s.hp = 40; delete s.count['once:heals']
    expect([beats(), s.count['once:heals'], $('#speech').textContent!.replace(/\s/g, ' ')]).toEqual([true, 1, 'Надо перевязаться. Бинт в рюкзаке.'])
    pack.click()
    expect([g.panel.mode, $('#overlay .chosen')?.getAttribute('aria-label'), $('#overlay .gold')?.textContent]).toEqual(['bag', 'Бинт, 3', 'Лечиться'])
    ;($('#overlay .gold') as HTMLButtonElement).click()
    expect([s.hp > 40, s.bag[1].n]).toEqual([true, 2])
    g.panel.close(true)
    // With one of his hands for it there is a button instead.
    inv.equip(s, s.bag, 1, 'gun')
    expect([beats(), $('#quick').hidden]).toEqual([false, false])
  })
  it('food he eats, and the saw comes to the front', () => {
    has(three('bat', m('can', 2)))
    s.food = 20
    press('#off')
    expect([s.food > 20, s.gear.gun.n]).toEqual([true, 1])
    has(three('bat', 'chainsaw')); run(1)
    expect([shown().off, $('#saw').hidden]).toEqual(['Бензопила', true])
    press('#off'); run(0.2)
    expect([keys(s), seen()]).toEqual([['chainsaw', 'bat', ''], { weapon: 'right', gun: 'on him' }])
    run(2)
  })
  it('works he by himself with two guns in his hands he takes the blade out of his backpack for a fight', () => {
    has(three('smg', 'pistol'), [m('machete')])
    const f = foe('walker', 1.2); f.hp = 30
    g.setAuto(true)
    run(3, () => s.bag[0]?.w < ITEMS.machete.wear)
    expect([s.bag[0].w < ITEMS.machete.wear, keys(s)]).toEqual([true, ['smg', 'pistol', '']])
    g.setAuto(false)
  })

  it('everything he has is seen on him in every combination, and no two things in the same place', async () => {
    const KINDS = [null, 'pistol', 'smg', 'rifle', 'axe', 'machete', 'spear', 'bandage', 'can'], T = g.hero().g.position.constructor
    let n = 0
    for (const back of [null, 'pack']) for (const a of KINDS) for (const b of KINDS) for (const c of [null, 'rifle', 'bat', 'med']) {
      Object.assign(s.gear, SLOTS, three(a, b, c), { back: back && m(back) }); g.changed()
      if (!(n % 40)) await new Promise((go) => setTimeout(go))
      const list = g.hero().kit.list, want = ['weapon', 'gun', 'quick'].filter((p) => s.gear[p])
      expect(list.map((o: any) => o.slot).sort(), [a, b, c].join()).toEqual([...want].sort())
      // As soon as his hands are needed for something else all of it hangs on him, each in its own place.
      const places = list.map((o: any) => { expect(!!o.away, o.k).toBe(true); const v = o.away.getWorldPosition(new T()); return [o.away.parent.uuid, ...v.toArray().map((x: number) => x.toFixed(2)), o.away.rotation.z.toFixed(2)].join() })
      expect(new Set(places).size, [back, a, b, c].join()).toBe(list.length)
      n++
    }
    expect(n).toBe(648)
    has(three('axe', 'nailbat', 'pistol'), [], { hands: 1 }); s.gear.knife = m('knife'); g.changed(); run(0.2)
    expect(seen()).toEqual({ weapon: 'right', gun: 'left', quick: 'on him', knife: 'on him' })
    // He aims: the pistol leaves its holster, axe and bat hang on his belt.
    foe('heavy', 5).hp = 900
    down('#fire'); run(0.2); up('#fire')
    expect(seen()).toEqual({ weapon: 'on him', gun: 'on him', quick: 'right', knife: 'on him' })
    empty(); run(4)
    expect(seen()).toEqual({ weapon: 'right', gun: 'left', quick: 'on him', knife: 'on him' })
    has({}); run(0.2)
    expect([seen(), g.hero().other.children.length]).toEqual([{}, 0])
  })
  it('a sledge needs both of his hands: meanwhile the other weapon hangs on him', () => {
    has(three('sledge', 'bat'))
    foe()
    run(0.2)
    expect(seen().gun).toBe('left')
    down('#hit'); run(0.2); const while1 = seen().gun; up('#hit'); run(1.5)
    expect([while1, seen().gun]).toEqual(['on him', 'left'])
  })

  it('in the inventory both hands stand at the top, and below them the third place with its lock', () => {
    const column = () => [...document.querySelectorAll('#overlay .gears:first-child .cell')].map((e: any) => e.dataset.slot.slice(5) + (e.classList.contains('shut') ? ' shut' : ''))
    for (const zone of [0, 1]) {
      s.zone = zone
      has(three('axe')); g.panel.open('bag')
      expect(column()).toEqual(['weapon', 'gun', 'quick shut', 'knife', 'back'])
      s.count.third = 0; $('#toast').textContent = ''
      tap('gear:quick')
      expect([s.count.third, (zone ? said() : $('.own .no')?.textContent)]).toEqual([1, hand.SHUT])
      g.panel.close(true)
      // The page of the skills opens at the one he has just been told about, once.
      const at = () => { g.panel.open('skills'); const k = ($('#overlay .skill.on') as HTMLElement).dataset.op; g.panel.close(true); return k }
      s.count.struck = 999
      expect([at(), at()]).toEqual(['skill:hands', 'skill:roll'])
      has(three('axe'), [], { hands: 1 }); g.panel.open('bag')
      expect(column()).toEqual(['weapon', 'gun', 'quick', 'knife', 'back'])
      g.panel.close(true)
    }
  })
  it('he drags it over a hand, a line above it says which one that is, and it lies there', () => {
    for (const zone of [0, 1]) {
      s.zone = zone
      has(three('axe'), [m('pistol'), m('smg'), m('bandage', 3), m('log', 3), m('helmet')])
      g.panel.open('bag')
      expect([drag('bag:0', 'gear:gun'), keys(s)]).toEqual(['Вторая рука', ['axe', 'pistol', '']])
      expect([drag('bag:1', 'gear:weapon'), keys(s), s.bag[1].k]).toEqual(['Первая рука', ['smg', 'pistol', ''], 'axe'])
      expect([drag('gear:weapon', 'gear:gun'), keys(s)]).toEqual(['Вторая рука', ['pistol', 'smg', '']])
      expect([drag('bag:2', 'gear:gun'), keys(s), s.bag[2].k]).toEqual(['Вторая рука', ['pistol', 'bandage', ''], 'smg'])
      // What does not go there says so before he lets go of it and after that, and stays where it is.
      const line = () => (zone ? said() : $('.own .no')?.textContent)
      for (const [from, to] of [['bag:3', 'gear:weapon'], ['bag:4', 'gear:gun'], ['bag:2', 'gear:quick']]) { const was = JSON.stringify([s.gear, s.bag]), why = drag(from, to); expect([why.length > 9 && why.length <= 48, line(), JSON.stringify([s.gear, s.bag])]).toEqual([true, why, was]) }
      g.panel.close(true)
    }
  })
  it('before an outing the line over the minigun says that it stays at home, and in the house his hand takes it', () => {
    has(three('axe'))
    s.chest.fill(null)
    s.chest[0] = m('minigun')
    g.panel.open('bag')
    expect([drag('chest:0', 'gear:gun'), keys(s)]).toEqual(['Вторая рука', ['axe', 'minigun', '']])
    g.panel.close(true)
    g.panel.open('map', { place: 1 })
    ;($('#overlay [data-op="go"]') as HTMLElement).click()
    // Packing lays it onto the shelves by itself.
    const at0 = s.chest.findIndex((o: any) => o?.k === 'minigun')
    expect([g.panel.mode, keys(s), at0 >= 0]).toEqual(['packing', ['axe', '', ''], true])
    expect([drag('chest:' + at0, 'gear:gun'), $('.kit .no')?.textContent, keys(s)]).toEqual(['Слишком тяжёлый', 'Слишком тяжёлый', ['axe', '', '']])
    g.panel.close(true)
  })
  it('two taps put it into the hand that is free, and with both of them full in the place of its own kind', () => {
    s.zone = 1
    has(three('axe'), [m('nailbat'), m('machete'), m('smg')])
    g.panel.open('bag')
    twice('bag:0')
    expect(keys(s)).toEqual(['axe', 'nailbat', ''])
    twice('bag:1')
    expect([keys(s), s.bag[1].k]).toEqual([['machete', 'nailbat', ''], 'axe'])
    g.panel.close(true)
    s.zone = 0
    has(three('axe'), [m('smg')]); g.panel.open('bag')
    tap('bag:0'); tap('bag:0')
    expect(keys(s)).toEqual(['axe', 'smg', ''])
    g.panel.close(true)
  })

  // On his phone the lists are longer than they are high, and a finger rolls them: [left, top, right, bottom] of the list on the glass.
  const long = (q: string, [left, top, right, bottom]: number[]) => { const e = $(q); for (const [k, v] of [['scrollHeight', 900], ['clientHeight', bottom - top]] as const) Object.defineProperty(e, k, { configurable: true, value: v }); e.getBoundingClientRect = () => ({ left, top, right, bottom, x: left, y: top, width: right - left, height: bottom - top }) as DOMRect }
  // He rests on the thing at a, and then his finger goes straight to b. Returns whether he has it in hand at once, where on its way he has got it, and
  // the line above it at the end.
  const lead = (a: string, [x, y]: number[], b: string, [u, v]: number[]) => {
    vi.useFakeTimers(); at('pointerdown', cell(a), x, y); vi.advanceTimersByTime(420); vi.useRealTimers()
    const mine = () => !!$('.drag'), atOnce = mine()
    let from = -1
    document.elementFromPoint = () => cell(b)
    for (let i = 1; i <= 10; i++) { at('pointermove', cell(a), x + ((u - x) * i) / 10, y + ((v - y) * i) / 10); if (from < 0 && mine()) from = i }
    const line = $('.drag u')?.textContent
    at('pointerup', cell(b), u, v)
    return [atOnce, from, line]
  }
  it('before an outing his backpack and both hands lie in one list: what he has rested on there goes along with his finger up and down as well', () => {
    const real = window.getComputedStyle.bind(window), style = vi.spyOn(window, 'getComputedStyle').mockImplementation(((e: Element) => (e.matches?.('[data-slot]') ? { touchAction: 'pan-y' } : real(e))) as never), bags = [492, 42, 763, 328]
    has({ ...three('axe', 'pistol'), back: m('pack') }, [m('machete'), m('smg'), m('bandage', 3)])
    g.panel.open('map', { place: 1 })
    ;($('#overlay [data-op="go"]') as HTMLElement).click()
    expect(g.panel.mode).toBe('packing')
    long('.kit .bags', bags)
    expect([lead('bag:0', [533, 176], 'gear:weapon', [533, 66]), keys(s), s.bag[0].k]).toEqual([[true, 1, 'Первая рука'], ['machete', 'pistol', ''], 'axe'])
    long('.kit .bags', bags)
    expect([lead('bag:1', [585, 176], 'gear:gun', [585, 66]), keys(s), s.bag[1].k]).toEqual([[true, 1, 'Вторая рука'], ['machete', 'smg', ''], 'pistol'])
    // And back again, down into a free cell.
    long('.kit .bags', bags)
    expect([lead('gear:gun', [585, 66], 'bag:6', [585, 228]).slice(0, 2), keys(s), s.bag[6].k]).toEqual([[true, 1], ['machete', '', ''], 'smg'])
    // Without resting a finger still rolls it.
    long('.kit .bags', bags)
    at('pointerdown', cell('bag:1'), 585, 176); at('pointermove', cell('bag:1'), 586, 150); at('pointermove', cell('bag:1'), 587, 100)
    expect(!!$('.drag')).toBe(false)
    at('pointerup', cell('bag:1'), 587, 100)
    style.mockRestore()
    g.panel.close(true)
  })
  it('at home what he has rested on rolls with the shelves until his finger leaves them: on the side where his hands are as well', () => {
    const real = window.getComputedStyle.bind(window), style = vi.spyOn(window, 'getComputedStyle').mockImplementation(((e: Element) => (e.matches?.('[data-slot]') ? { touchAction: 'pan-y' } : real(e))) as never), shelves = [113, 124, 489, 379]
    has(three('axe'))
    s.chest.fill(null); s.chest[0] = m('smg'); s.chest[1] = m('med', 2)
    g.panel.open('bag')
    long('.goods .bin', shelves)
    // The second hand lies beside the list, no higher than its first row: steeply up to it, out of the list at its right edge.
    const [atOnce, from, line] = lead('chest:0', [418, 307], 'gear:gun', [530, 140])
    expect([atOnce, from, line, keys(s)]).toEqual([false, 7, 'Вторая рука', ['axe', 'smg', '']])
    long('.goods .bin', shelves)
    const med = s.chest.findIndex((o: any) => o?.k === 'med')
    expect([lead('chest:' + med, [418, 307], 'gear:gun', [460, 140]).slice(0, 2), keys(s)]).toEqual([[false, -1], ['axe', 'smg', '']])
    style.mockRestore()
    g.panel.close(true)
  })
  it('two taps take it off him, and with full shelves it lies in his backpack', () => {
    for (const pack of [false, true]) {
      has({ ...three('axe', { ...m('pistol', 1, 50), mods: ['laser'] }), back: m('pack') }, [m('log', 3)])
      s.chest.length = 0
      while (s.chest.length < stock.room(s)) s.chest.push(m('stone', 20))
      if (pack) { g.panel.open('map', { place: 1 }); ($('#overlay [data-op="go"]') as HTMLElement).click(); tap('gear:gun') } else { g.panel.open('bag'); tap('gear:gun'); tap('gear:gun') }
      expect([g.panel.mode, keys(s), s.bag[1]]).toEqual([pack ? 'packing' : 'bag', ['axe', '', ''], { k: 'pistol', n: 1, w: 50, mods: ['laser'] }])
      // No room there either: it stays where it is, and he is told so.
      s.bag.forEach((_: any, i: number) => (s.bag[i] = i < inv.slotCount(s) ? m('stone', 20) : null)); g.changed(); g.panel.refresh()
      tap('gear:weapon'); if (!pack) tap('gear:weapon')
      expect([keys(s), $('#overlay .no')?.textContent]).toEqual([['axe', '', ''], 'Места нет'])
      g.panel.close(true)
    }
    s.chest.fill(null)
  })

  // ---------- the road ----------
  const until = async (fine: () => boolean) => { for (let i = 0; i < 400 && !fine(); i++) await new Promise((go) => setTimeout(go, 20)); expect(fine()).toBe(true) }
  const setOut = async (by = '') => {
    Object.assign(s, { zone: 0, due: undefined, riding: by, roads: {} })
    if (by && !s.built.some((b: any) => b.t === by)) s.built.push({ t: by, x: 3, z: 3, rot: 0, store: Array(15).fill(null) })
    void g.runRoad(1, g.ROADS.bor)
    await until(() => !!g.runner && !$('#fade').className)
    const { run: r } = g.runner
    // Nobody comes, and nothing stands in his way: he rides straight on.
    r.near.length = r.foes.length = r.things.length = 0; r.next = 1e9
    if (r.chase) r.chase.groups?.splice?.(0)
    return r
  }
  const wait = (sec: number, each?: () => unknown) => { for (let t = 0; t < sec - 1e-9; t += DT) { g.runner.frame(DT); if (each?.()) return t + DT } return null }
  const home = async () => { g.runner.end(false, 'quit'); await until(() => !g.runner && !g.paused) }
  const prey = (r: any) => { const f = { id: 'x' + Math.random(), look: 'walker', x: r.x, z: r.m + 9, r: 0.7, state: 'seen', do: 'drift', t: 0, side: 1, least: 9 }; r.near.push(f); return f }
  it('on the road on foot he shoots with the one in front, changes them with one tap, and goes on with the second one when the first is used up', async () => {
    has(three(m('pistol', 1, 3), m('smg', 1, 50)))
    const r = await setOut()
    wait(0.5)
    const small = $('#run .swap'), name = () => small.getAttribute('aria-label')
    expect([small.hidden, name(), $('#run .fire').hidden, r.punch]).toEqual([false, 'Взять: автомат', false, ITEMS.pistol.dmg])
    g.runner.act('swap'); wait(0.05)
    expect([keys(s), name(), r.punch, r.wait > 0.5]).toEqual([['smg', 'pistol', ''], 'Взять: пистолет', ITEMS.smg.dmg, true])
    g.runner.act('swap'); wait(1)
    expect([keys(s), r.punch]).toEqual([['pistol', 'smg', ''], ITEMS.pistol.dmg])
    for (let i = 0; i < 3; i++) { r.near.length = 0; prey(r); g.runner.act('fire'); wait(0.7); r.near.length = 0 }
    expect([keys(s), small.hidden, $('#run .tip').textContent, r.punch, $('#run .fire').classList.contains('empty')]).toEqual([['pistol', 'smg', ''], true, 'Пистолет заклинило. В руках автомат', ITEMS.smg.dmg, false])
    wait(1); prey(r); g.runner.act('fire'); wait(0.3)
    expect(s.gear.gun.w).toBeLessThan(50)
    await home()
  })
  for (const by of ['bike', 'moto']) it('on his ' + by + ' both of them are on the handlebar: no gun, no bandage, no button for them, and everything he has with him stays as it is', async () => {
    s.hp = 40
    has(three(m('pistol', 1, 3), m('bandage', 2)), [m('med', 1)])
    const r = await setOut(by)
    wait(0.5)
    expect(['.fire', '.swap', '.balm'].map((q) => $('#run ' + q).hidden)).toEqual([true, true, true])
    prey(r)
    for (const k of ['fire', 'swap', 'heal']) { g.runner.act(k); wait(0.5) }
    expect([r.shots, r.cure ?? null, keys(s), s.gear.weapon.w ?? s.gear.gun.w, s.hp <= 40, /инт|трел/.test($('#run .tip').textContent!)]).toEqual([0, null, ['pistol', 'bandage', ''], 3, true, false])
    await home()
    s.hp = 100
  })
  it('in the car as well: whoever hangs on it he shoots with the one in front, and one tap brings the other one there', async () => {
    Object.assign(s.grom, { hp: 100, kit: {} })
    has(three(m('pistol', 1, 1), m('smg', 1, 50)))
    const r = await setOut('grom')
    wait(0.5)
    expect([r.by, !!r.board, $('#run .swap').hidden, $('#run .fire').hidden]).toEqual(['grom', true, false, false])
    g.runner.act('swap'); wait(0.1)
    expect([keys(s), r.punch]).toEqual([['smg', 'pistol', ''], ITEMS.smg.dmg])
    g.runner.act('swap'); wait(1)
    // Used up: the other one is in his hand at once, here too.
    const f = { ...prey(r), board: 'on', slot: 0, state: 'grab', do: 'hang', z: r.m }
    r.near.length = 0; r.near.push(f); r.board.on[1].push(f)
    g.runner.act('fire'); wait(0.4)
    expect([keys(s), r.punch, $('#run .swap').hidden]).toEqual([['pistol', 'smg', ''], ITEMS.smg.dmg, true])
    await home()
  })
  it('on the road he bandages with what is at hand: the backpack stays shut until his hands are quick, and then it does not slow him down', async () => {
    s.hp = 40
    has(three('pistol', 'smg'), [m('bandage', 3)])
    let r = await setOut(); wait(0.3)
    expect($('#run .balm').hidden).toBe(true)
    // Once he is told where it is, as soon as it would have helped him.
    delete s.count['met:run:packed']
    r.hp = 30; r.near.push({ id: 'h', look: 'walker', x: r.x, z: r.m + 0.4, r: 0.7, state: 'seen', do: 'drift', t: 0, side: 1, least: 9 })
    wait(3, () => s.count['met:run:packed'])
    if (s.count['met:run:packed']) expect($('#run .tip').textContent).toBe('Бинт в рюкзаке. Держите в руке')
    await home()
    s.hp = 40
    has(three('pistol', 'smg'), [m('bandage', 3)], { hands: 5 })
    r = await setOut(); wait(0.3)
    const long = () => { g.runner.act('heal'); let slow = 1; const t = wait(5, () => { slow = Math.min(slow, r.gait); return !r.cure && r.hp > 45 }); return [t!, slow] }
    const [t5, slow5] = long()
    expect([$('#run .balm').hidden, s.bag[0].n, slow5 < 0.8]).toEqual([false, 2, true])
    expect(t5).toBeCloseTo(tend(s, 2), 0)
    await home()
    s.hp = 40
    has(three('pistol', m('bandage', 3)), [], { hands: 10 })
    r = await setOut(); wait(0.3)
    const [t10, slow10] = long()
    expect([s.gear.gun.n, slow10 > 0.97, t10 < t5, deftly(s) > 0.4]).toEqual([2, true, true, true])
    await home()
  })
})
