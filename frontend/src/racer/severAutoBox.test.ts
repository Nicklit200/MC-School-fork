import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import { ITEMS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { ROADS, foesOf, isRun } from '../../sever/roads.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// With a full backpack he carries what he has gathered to the box of what he has come on and goes on, see ferry.js. First what goes into it, then
// the real game without a picture: only the renderer is made of paper.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))
const heard = vi.hoisted(() => [] as string[])
vi.mock('../../sever/sound.js', async (load) => ({ ...(await load<Record<string, any>>()), play: (k: string) => void heard.push(k) }))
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
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} render() {} compile() {}
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})

type Thing = { k: string; n: number; w?: number } | null
const one = (k: string, n = 1, w?: number) => ({ ...inv.make(k, n), ...(w ? { w } : {}) }) as Thing, names = (l: Thing[]) => l.filter(Boolean).map((o) => o!.k + o!.n).sort()
const tally = (...lists: Thing[][]) => lists.flat().reduce((m, o) => { if (o) m[o.k] = (m[o.k] || 0) + o.n; return m }, {} as Record<string, number>)
// Twelve kinds of things that belong on the shelves, and nothing of it is used up by himself.
const LOOT = ['iron', 'copper', 'coal', 'lead', 'sulfur', 'plastic', 'rope', 'cloth', 'nails', 'tape', 'bolts', 'wire', 'plug']

describe('Sever what goes into the box of what he rides', () => {
  const game = (bag: Thing[], more: object = {}) => { const s = Object.assign(inv.fresh(), { zone: 3, took: {} }, more) as any; s.gear.back = one('pack'); bag.forEach((o, i) => { s.bag[i] = o }); return s }

  it('is the same by hand and by himself: never what he strikes and shoots with, and by himself he keeps what he needs as well', () => {
    const bag = () => [one('axe'), one('pick'), one('bat'), one('pistol'), one('iron', 5), one('bandage', 2), one('can', 1), one('water', 1), one('knife'), one('cutter'), one('disc', 2), one('vest')], box = () => Array(15).fill(null) as Thing[]
    const a = game(bag()), hand = box()
    expect(stock.putAll(a, hand)).toBe(true)
    expect([names(a.bag), names(hand)]).toEqual([['axe1', 'bat1', 'pick1', 'pistol1'], ['bandage2', 'can1', 'cutter1', 'disc2', 'iron5', 'knife1', 'vest1', 'water1']])
    const b = game(bag()), own = box()
    expect(stock.putAll(b, own, stock.keeps(b))).toBe(true)
    expect([names(b.bag), names(own)]).toEqual([['axe1', 'bandage2', 'bat1', 'can1', 'cutter1', 'disc2', 'knife1', 'pick1', 'pistol1', 'water1'], ['iron5', 'vest1']])
  })

  it('takes what he has gathered to eat and to heal with, and leaves him what he had taken along', () => {
    const s = game([one('axe'), one('corn', 20), one('apple', 20), one('roast', 3), one('meat', 4), one('med', 1), one('bandage', 10), one('bandage', 4)], { took: { axe: 1, roast: 4, bandage: 5 } }), box = Array(15).fill(null) as Thing[]
    // Two of his bandages are in his other hand.
    s.gear.quick = one('bandage', 2)
    expect(stock.putAll(s, box, stock.keeps(s))).toBe(true)
    // The first pile of them covers what he had taken along. Apples and corn are his harvest, the roast is his meal, and of his harvest one pile
    // stays with him: there is nothing else to drink.
    expect([names(s.bag), names(box)]).toEqual([['apple20', 'axe1', 'bandage10', 'roast3'].sort(), ['bandage4', 'corn20', 'med1', 'meat4'].sort()])
  })

  it('tells beforehand what his backpack would be like, and moves nothing for that', () => {
    const s = game([one('axe'), one('iron', 5), one('log', 20), one('stone', 3)]), box = [one('iron', 18), one('stone', 1)] as Thing[], was = JSON.stringify([s.bag, box])
    expect([names(stock.lighter(s, box)!), JSON.stringify([s.bag, box]) === was]).toEqual([['axe1', 'iron3', 'log20'], true])
    // No room for anything, and nothing that may go.
    expect([stock.lighter(s, [one('cloth', 1)]), stock.lighter(game([one('axe'), one('can', 2)], { took: { can: 2 } }), Array(15).fill(null))]).toEqual([null, null])
  })
})

describe('Sever automatic mode with what he has come on near by', () => {
  let g: any, s: any
  const DT = 1 / 30, $ = (q: string) => document.querySelector(q) as HTMLElement, said = () => ($('#toast').className ? $('#toast').textContent : ''), warned = () => [...document.querySelectorAll('#floats .warn')].map((e) => e.textContent)
  const run = (seconds: number, each?: () => unknown) => { for (let t = 0; t < seconds - 1e-9; t += DT) { g.update(DT); if (each?.()) return t + DT } return null }
  const empty = () => { g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()) }, built = (t: string) => s.built.find((b: any) => b.t === t), box = (by: string): Thing[] => (by === 'grom' ? s.truck : built(by).store), all = (by: string) => tally(s.bag, box(by), Object.values(s.gear) as Thing[])
  const ride = (by: string) => (by === 'grom' ? g.cars.grom : g.saddle.where(by)), far = (o: any) => Math.hypot(o.x - s.x, o.z - s.z)
  const go = async (zone: number, by = '') => { if (g.panel.mode) g.panel.close(true); s.riding = by; g.travel(zone); for (let i = 0; i < 900 && (s.zone !== zone || g.paused); i++) { g.runner?.act('skip'); await new Promise((r) => setTimeout(r, 10)) } expect([s.zone, s.riding]).toEqual([zone, '']); empty() }
  const clear = (keep: any[] = []) => { for (const o of [...g.world.objects]) if ((o.node || o.loot || o.t === 'wreck') && !keep.includes(o)) { g.world.remove(o); o.g.removeFromParent() } }
  // He sets out for the depot on it, with his tools, something to heal with and something to eat and to drink. There lie a box and two trees, far from
  // it, and nobody is there. more: what he has gathered by then.
  const HOME = () => [one('axe', 1, 90), one('pick', 1, 90), one('bandage', 3), one('can', 2), one('water', 1)], TEN = LOOT.slice(0, 10), TOOLS = ['axe1', 'bandage3', 'can2', 'pick1', 'water1']
  let crate: any, trees: any[]
  async function stage(by: string, more: Thing[] = TEN.map((k) => one(k, 2)), hold: Thing[] = HOME()) {
    if (s.zone) await go(0)
    Object.assign(s, { x: -4, z: -1, hp: 100, food: 100, water: 100, step: 99, wave: 0, buff: null, roads: Object.fromEntries((Object.values(ROADS) as any[]).filter(isRun).map((r) => [r.id, { v: 2, dead: r.groups.flatMap(foesOf) }])), rests: {}, taken: {}, built: [{ t: 'bike', x: 0, z: 0, rot: 0, grade: 1, store: Array(15).fill(null) }, { t: 'moto', x: 3, z: 6, rot: 0, store: Array(45).fill(null) }] })
    Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'once:gate': 1, call: 1, 'open:chest': 1, 'open:truck': 1, 'kill:boss': 1 })
    Object.assign(s.grom, { on: { bigwheel: 1, v8: 1, carb: 1, radiator: 1, gearbox: 1, pump: 1, battery: 1 }, hp: 100, left: 0, tank: 0 })
    s.truck = Array(60).fill(null)
    s.chest = Array(15).fill(null)
    s.gear = { weapon: one('machete'), gun: null, knife: null, back: one('pack'), quick: null, head: null, body: null, legs: null, feet: null }
    s.bag.fill(null)
    hold.forEach((o, i) => { s.bag[i] = o })
    await go(3, by)
    ;[crate] = g.world.objects.filter((o: any) => o.t === 'crate').sort((a: any, b: any) => a.x - b.x)
    trees = g.world.objects.filter((o: any) => o.t === 'tree').sort((a: any, b: any) => far(b) - far(a)).slice(0, 2)
    crate.loot.splice(0, 10, one('gold', 2), one('chip', 1), one('hide', 1), ...Array(7).fill(null))
    clear([crate, ...trees])
    more.forEach((o, i) => { s.bag[hold.length + i] = o })
    Object.assign(s, { x: crate.x + 1.6, z: crate.z, hp: 100 })
    g.setAuto(false)
    document.querySelectorAll('#floats > *').forEach((e) => e.remove())
    $('#toast').className = ''
    heard.length = 0
  }

  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const play = await import('../../sever/game.js')
    await play.ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  }, 60000)
  beforeEach(() => { if (g.panel.mode) g.panel.close(true) })

  const WAYS = [
    ['bike', 'Рюкзак полон, иду к велосипеду', 'Складываю в багажник', 'Вещи в багажнике, собираю дальше', 'crate'],
    ['moto', 'Рюкзак полон, иду к мотоциклу', 'Складываю в сумки', 'Вещи в сумках, собираю дальше', 'crate'],
    ['grom', 'Рюкзак полон, иду к «Грому»', 'Складываю в багажник', 'Вещи в багажнике, собираю дальше', 'hinge'],
  ]
  for (const [by, off, busy, done, lid] of WAYS) it('carries it to the box, puts it in and goes on gathering: ' + by, async () => {
    await stage(by)
    const had = all(by), got = { ...s.count }
    expect(far(ride(by))).toBeGreaterThan(14)
    g.setAuto(true)
    run(0.2)
    expect([g.auto, said()]).toEqual([true, off])
    expect(run(30, () => g.job)).not.toBeNull()
    // He stands behind it, an arm's length away, and looks at it. On the way nothing has changed.
    const o = ride(by), at = by === 'grom' ? 3.1 : 1.5
    expect([g.job.word, Math.abs(far(o) - at) < 0.4, heard.includes(lid), all(by)]).toEqual([busy, true, true, had])
    heard.length = 0
    expect(run(2, () => !g.job)).not.toBeNull()
    expect([g.auto, said(), heard.includes('drop')]).toEqual([true, done, true])
    expect([names(s.bag), names(box(by)), all(by)]).toEqual([TOOLS, TEN.map((k) => k + 2).sort(), had])
    // It is written down at once, where it always was.
    const saved = inv.restore(localStorage['mindcrafti.sever.v3'], null) as any
    expect([names(by === 'grom' ? saved.truck : saved.built.find((b: any) => b.t === by).store), names(saved.bag)]).toEqual([names(box(by)), TOOLS])
    // And on he goes, until nothing is left here.
    expect(run(90, () => !g.auto)).not.toBeNull()
    expect([said(), g.world.objects.filter((v: any) => v === crate || trees.includes(v))]).toEqual(['На карте больше нечего собирать', []])
    for (const k of ['gold', 'chip', 'hide', 'log']) had[k] = (had[k] || 0) + s.count['get:' + k] - (got['get:' + k] || 0)
    expect([all(by), s.count['get:gold'] - (got['get:gold'] || 0)]).toEqual([had, 2])
  })

  it('stops when the box is full as well, and when he carries nothing that may go into it, and does not walk there for nothing', async () => {
    await stage('bike')
    const at = () => [s.x.toFixed(1), s.z.toFixed(1)], was = at()
    box('bike').splice(0, 15, ...LOOT.slice(0, 13).map((k) => one(k, ITEMS[k].max)), one('bulb', 10), one('fuse', 10))
    g.setAuto(true)
    run(1)
    expect([g.auto, said(), at()]).toEqual([false, 'Рюкзак и багажник полны', was])
    // There is room, but all he has he needs.
    await stage('moto', Array.from({ length: 10 }, () => one('pick', 1, 90)))
    const here = at()
    g.setAuto(true)
    run(1)
    expect([g.auto, said(), at(), box('moto').some(Boolean)]).toEqual([false, 'В рюкзаке только нужное, места нет', here, false])
  })

  it('does not go there when nothing is left that he could take', async () => {
    await stage('bike')
    clear()
    const was = [s.x, s.z]
    g.setAuto(true)
    run(1)
    expect([g.auto, said(), [s.x, s.z], box('bike').some(Boolean)]).toEqual([false, 'На карте больше нечего собирать', was, false])
    // What cannot be reached with his tools counts as little: without an axe no tree calls him back.
    await stage('bike', TEN.map((k) => one(k, 2)), [one('pick', 1, 90), one('can', 2), one('water', 1), one('bandage', 3), one('crowbar', 1, 9)])
    clear(trees)
    g.setAuto(true)
    run(1)
    expect([g.auto, said(), box('bike').some(Boolean)]).toEqual([false, 'На карте больше нечего собирать', false])
  })

  it('takes as much out of a box as he can carry, goes away with it and comes back for the rest', async () => {
    // Two free places, and six things lie in it.
    await stage('bike', TEN.slice(0, 8).map((k) => one(k, 2)))
    crate.loot.splice(0, 10, ...['gold', 'chip', 'hide', 'bulb', 'fuse', 'gem'].map((k) => one(k)), ...Array(4).fill(null))
    clear([crate])
    let trips = 0, before = ''
    g.setAuto(true)
    expect(run(90, () => { const now = said() || ''; if (now !== before && /^Вещи/.test(now)) trips++; before = now; return !g.auto })).not.toBeNull()
    expect([trips, said(), g.world.objects.includes(crate), warned()]).toEqual([1, 'На карте больше нечего собирать', false, []])
    expect(names([...s.bag, ...box('bike')])).toEqual([...TOOLS, ...TEN.slice(0, 8).map((k) => k + 2), 'bulb1', 'chip1', 'fuse1', 'gem1', 'gold1', 'hide1'].sort())
  })

  it('does not run to and fro for a single free place as long as only boxes with all sorts of things are left, for trees he does', async () => {
    await stage('bike')
    // All places of it are taken. Only for one of his things it has room.
    const full = () => box('bike').splice(0, 15, one(TEN[0], 1), ...LOOT.slice(1, 13).map((k) => one(k, ITEMS[k].max)), one('bulb', 10), one('fuse', 10))
    full()
    clear([crate])
    g.setAuto(true)
    run(1)
    expect([g.auto, said(), box('bike')[0]!.n]).toEqual([false, 'Рюкзак и багажник полны', 1])
    await stage('bike')
    full()
    clear(trees)
    g.setAuto(true)
    expect(run(90, () => !g.auto)).not.toBeNull()
    expect([said(), box('bike')[0]!.n, trees.some((o) => g.world.objects.includes(o)), s.bag.some((o: Thing) => o?.k === 'log')]).toEqual(['На карте больше нечего собирать', 3, false, true])
  })

  it('sees to the dead first, and only then carries on', async () => {
    await stage('bike')
    g.setAuto(true)
    run(2)
    expect(g.way.o.t).toBe('spot')
    const f = g.spawn('walker', s.x + 3, s.z, { alert: true }), hit = f.hp
    let went = false
    expect(run(25, () => { if (g.foes.includes(f) && f.hp === hit && far(f) < 4) went ||= g.way?.o?.t === 'spot' || !!g.job; return !g.foes.includes(f) })).not.toBeNull()
    expect([went, g.auto, box('bike').some(Boolean)]).toEqual([false, true, false])
    // Whatever that one had in his pockets he takes as well, or he comes back for it.
    expect(run(30, () => box('bike').some(Boolean))).not.toBeNull()
    expect([g.auto, said(), s.hp > 50]).toEqual([true, 'Вещи в багажнике, собираю дальше', true])
  })

  it('keeps away from it while somebody stands there who is too much for him, and says so', async () => {
    await stage('bike')
    s.gear.weapon = one('axe')
    const q = ride('bike'), was = [s.x, s.z]
    Object.assign(g.spawn('heavy', q.x - 2, q.z, { guard: true }), { think: 99 })
    g.setAuto(true)
    run(1)
    expect([g.auto, said(), [s.x, s.z]]).toEqual([false, 'Рюкзак полон, у велосипеда опасно', was])
  })

  it('says so when there is no way to it, and when he does not get there he tries it once more and then gives up', async () => {
    await stage('bike')
    const q = ride('bike'), was = [s.x, s.z], ring = (r: number) => { for (let i = 0; i < 24; i++) g.world.add('rock', q.x + Math.sin((i * Math.PI) / 12) * r, q.z + Math.cos((i * Math.PI) / 12) * r); g.world.changed() }
    ring(3.4)
    g.setAuto(true)
    run(1)
    expect([g.auto, warned(), [s.x, s.z], box('bike').some(Boolean)]).toEqual([false, ['Рюкзак полон, к велосипеду не пройти'], was, false])
    // The way is there, but he is held up twice.
    await stage('bike')
    let tries = 0, last: any = null
    g.setAuto(true)
    expect(run(60, () => { if (g.way?.o?.t === 'spot' && g.way.o.vain !== last) { tries++; last = g.way.o.vain; g.way.age = 61 } return !g.auto })).not.toBeNull()
    expect([tries, warned(), box('bike').some(Boolean)]).toEqual([2, ['Рюкзак полон, к велосипеду не пройти'], false])
  })

  // Two storeys under the clearing with the motorcycle: what he cannot take down there does not keep him up here.
  it('goes up all the stairs from a cellar, and down again to where he was', async () => {
    await stage('moto', [])
    await go(0)
    await go(7, 'moto')
    clear()
    const { place, path, ends, blocked } = g.world, [flight] = place.stairs.filter((q: any) => q.a === -2 && q.b === -1 || q.a === -1 && q.b === -2), [near] = ends(flight, -2)
    const shelf = place.finds.find((f: any) => { const e = f.l === -2 && !f.lock && !f.empty && path({ ...near, l: -2 }, { x: f.x, z: f.z, l: -2 }).at(-1); return e && Math.hypot(e.x - f.x, e.z - f.z) < 1.3 })
    Object.assign(s, [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([x, z]) => ({ x: shelf.x + x * (shelf.hw + 0.5), z: shelf.z + z * (shelf.hd + 0.5), l: -2 })).find((q) => !blocked(q.x, q.z, 0.27, 'hero', -2) && !place.parted(shelf, q, -2)))
    TEN.forEach((k, i) => { s.bag[5 + i] = one(k, 2) })
    const DOWN = -2, doors = () => { empty(); g.animate(DT) }, log: number[] = []
    for (let i = 0; i < 40; i++) { g.update(DT); doors() }
    const left = () => place.finds.filter((f: any) => f.l === DOWN && !f.empty && !f.lock && (!f.R || f.R.open)).length, had = left(), got = tally(box('moto'))
    expect([had > 0, got]).toEqual([true, {}])
    g.setAuto(true)
    expect(run(120, () => { doors(); if (log.at(-1) !== (s.l || 0)) log.push(s.l || 0); return left() < had })).not.toBeNull()
    expect([g.auto, log, names(box('moto'))]).toEqual([true, [-2, -1, 0, -1, -2], TEN.map((k) => k + 2).sort()])
    g.setAuto(false)
  })

  it('stops as ever when what he has come on has no box', async () => {
    await stage('bike')
    delete built('bike').store
    g.setAuto(true)
    expect(run(20, () => !g.auto)).not.toBeNull()
    expect([warned(), said(), names(s.bag).length]).toEqual([['Ваш инвентарь полон'], '', 15])
  })

  it('at home nothing changes: with shelves and backpack full he stops, whatever stands in the yard', async () => {
    await stage('bike')
    await go(0)
    s.chest = LOOT.map((k) => one(k, ITEMS[k].max)).concat(one('bulb', 10), one('fuse', 10))
    s.bag.fill(null)
    ;[...HOME(), ...TEN.map((k) => one(k, ITEMS[k].max))].forEach((o, i) => { s.bag[i] = o })
    g.changed()
    clear(g.world.objects.filter((o: any) => o.t === 'tree'))
    const was = [s.x, s.z]
    g.setAuto(true)
    run(1)
    expect([g.auto, said(), [s.x, s.z], box('bike').some(Boolean), s.truck.some(Boolean)]).toEqual([false, 'Склад и рюкзак полны. Улучшите склад', was, false, false])
  })

  it('has short lines without long dashes', () => {
    const src = readFileSync(resolve(process.cwd(), 'sever/ferry.js')).toString().replace(/\/\/.*$/gm, ''), lines = [...src.matchAll(/"([^"]*[а-яё][^"]*)"/gi)].map((m) => m[1])
    expect(lines.length).toBeGreaterThan(8)
    for (const t of [...lines, ...WAYS.flatMap((w) => w.slice(1, 4)), 'Рюкзак полон, к велосипеду не пройти', 'Рюкзак полон, у велосипеда опасно']) { expect(t).not.toMatch(/[\u2013\u2014]/); expect(t.length, t).toBeLessThanOrEqual(48) }
  })
})
