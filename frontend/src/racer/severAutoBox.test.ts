import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import { ITEMS, NODES } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { ROADS, foesOf, isRun } from '../../sever/roads.js'
// @ts-ignore: plain JS game module
import { createFerry, keeps, lighter } from '../../sever/ferry.js'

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

  it('takes by hand all but what he strikes and shoots with, and by himself what he has found, but never his tools and what he needs', () => {
    const bag = () => [one('axe'), one('pick'), one('bat'), one('pistol'), one('iron', 5), one('bandage', 2), one('can', 1), one('water', 1), one('knife'), one('cutter'), one('disc', 2), one('vest'), one('rifle')], box = () => Array(15).fill(null) as Thing[]
    const a = game(bag()), hand = box()
    expect(stock.putAll(a, hand)).toBe(true)
    expect([names(a.bag), names(hand)]).toEqual([['axe1', 'bat1', 'pick1', 'pistol1', 'rifle1'], ['bandage2', 'can1', 'cutter1', 'disc2', 'iron5', 'knife1', 'vest1', 'water1']])
    // Nothing in his hands: the bat is better than his axe, of the guns the better one stays, and the only knife.
    const b = game(bag()), own = box()
    expect(stock.putAll(b, own, keeps(b))).toBe(true)
    expect([names(b.bag), names(own)]).toEqual([['axe1', 'bandage2', 'bat1', 'can1', 'cutter1', 'disc2', 'knife1', 'pick1', 'rifle1', 'water1'], ['iron5', 'pistol1', 'vest1']])
    // With a machete and a gun in his hands what he has found goes, but for a better knife and a rarer gun. What he had taken along stays, and every pick.
    const c = game([one('pick', 1, 30), one('pick', 1, 9), one('crowbar', 1, 20), one('bat'), one('bat'), one('pistol'), one('smg'), one('armyknife')], { took: { bat: 1, machete: 1, pistol: 1 } }), to = box()
    Object.assign(c.gear, { weapon: one('machete'), gun: one('pistol'), knife: one('knife') })
    expect(stock.putAll(c, to, keeps(c))).toBe(true)
    expect([names(c.bag), names(to)]).toEqual([['armyknife1', 'bat1', 'crowbar1', 'pick1', 'pick1', 'smg1'], ['bat1', 'pistol1']])
  })

  it('measures weapons as his own windows do: what is nearly through is no better than a new one, and of what he has found one of a kind is enough', () => {
    const left = (gun: Thing, ...bag: Thing[]) => { const s = game(bag); Object.assign(s.gear, { weapon: one('machete', 1, 60), gun }); stock.putAll(s, Array(15).fill(null), keeps(s)); return s.bag.filter(Boolean).map((o: any) => o.k + ' ' + Math.round((o.w / ITEMS[o.k].wear) * 100)) }
    // part: so much of a new one.
    const gun = (k: string, part: number) => one(k, 1, Math.max(1, Math.round(ITEMS[k].wear * part)))
    // The same gun as the one in his hand, which is nearly through. A new one goes when his own is as good.
    expect([left(gun('pistol', 0.01), gun('pistol', 0.8)), left(gun('pistol', 0.7), gun('pistol', 0.8))]).toEqual([['pistol 80'], []])
    // A rare one with hardly a shot left in his hand: then there is a plain one for when it jams. Of two rare ones he has found one goes.
    expect(left(gun('rifle', 0.03), gun('pistol', 0.8), gun('zipgun', 1))).toEqual(['pistol 80'])
    expect([left(gun('pistol', 0.7), gun('smg', 0.15), gun('smg', 0.8)), left(gun('pistol', 0.7), gun('smg', 0.8), gun('rifle', 0.7))]).toEqual([['smg 80'], ['rifle 70']])
    // One that has jammed is no gun: it waits in the box until he is at his bench.
    expect(left(gun('pistol', 0.7), { k: 'smg', n: 1, w: 0, mods: ['laser'] } as any)).toEqual([])
    // What the Commandant takes, see armed() in vault.js, is still with him when he comes back from there.
    expect(left(gun('rifle', 0.3), gun('smg', 0.8))).toEqual(['smg 80'])
    // A sabre with one blow in it is no better than his machete, a whole one is.
    expect([left(null, one('sabre', 1, 1)), left(null, gun('sabre', 1), gun('sledge', 1))]).toEqual([[], ['sledge 100']])
  })

  it('leaves him his petrol as long as a generator waits for it, and only there', () => {
    const at = (zone: number, count = {}) => { const s = game([one('fuel', 2), one('iron', 3)], { zone }); Object.assign(s.count, count); stock.putAll(s, Array(15).fill(null), keeps(s)); return names(s.bag) }
    for (const zone of [7, 8, 12]) expect([zone, at(zone), at(zone, { ['once:power' + zone]: 1 })]).toEqual([zone, ['fuel2'], []])
    expect([at(3), at(5)]).toEqual([[], []])
  })

  it('takes what he has gathered to eat and to heal with, and leaves him what he had taken along', () => {
    const s = game([one('axe'), one('corn', 20), one('apple', 20), one('roast', 3), one('meat', 4), one('med', 1), one('bandage', 10), one('bandage', 4)], { took: { axe: 1, roast: 4, bandage: 5 } }), box = Array(15).fill(null) as Thing[]
    // Two of his bandages are in his other hand.
    s.gear.quick = one('bandage', 2)
    expect(stock.putAll(s, box, keeps(s))).toBe(true)
    // The first pile of them covers what he had taken along. Apples and corn are his harvest, the roast is his meal, and of his harvest one pile
    // stays with him: there is nothing else to drink.
    expect([names(s.bag), names(box)]).toEqual([['apple20', 'axe1', 'bandage10', 'roast3'].sort(), ['bandage4', 'corn20', 'med1', 'meat4'].sort()])
  })

  it('loses nothing and doubles nothing when the box gets full in the middle of it', () => {
    const s = game([one('axe'), one('iron', 15), one('cloth', 4), one('nails', 9), one('vest', 1, 12), one('tape', 3)]), box = [one('iron', 9), one('coal', 2), null, null] as Thing[], had = tally(s.bag, box)
    expect(stock.putAll(s, box, keeps(s))).toBe(false)
    expect([names(box), names(s.bag), tally(s.bag, box)]).toEqual([['cloth4', 'coal2', 'iron20', 'iron4'].sort(), ['axe1', 'nails9', 'tape3', 'vest1'].sort(), had])
    // Nothing more goes in: to him that is as good as no box at all.
    expect([lighter(s, box), s.bag.find((o: Thing) => o?.k === 'vest').w]).toEqual([null, 12])
  })

  it('tells beforehand what his backpack would be like, and moves nothing for that', () => {
    const s = game([one('axe'), one('iron', 5), one('log', 20), one('stone', 3)]), box = [one('iron', 18), one('stone', 1)] as Thing[], was = JSON.stringify([s.bag, box])
    expect([names(lighter(s, box)!), JSON.stringify([s.bag, box]) === was]).toEqual([['axe1', 'iron3', 'log20'], true])
    // No room for anything, and nothing that may go.
    expect([lighter(s, [one('cloth', 1)]), lighter(game([one('axe'), one('can', 2)], { took: { can: 2 } }), Array(15).fill(null))]).toEqual([null, null])
  })
})

// The way there on paper: he stands wherever he is sent, unless somebody says that he does not get there.
describe('Sever the way to the box of what he rides', () => {
  type At = { x: number; z: number; l?: number }
  // stairs: the lower storey, where their foot is and where their top. leads: does a way go from one to the other on their storey? held: where he
  // never gets to. full: what stands on them. lift: its two ends.
  function paper(at: At, { stairs = [], leads = () => true, held = () => false, full = () => false, cut = () => false, shuns = () => false, lift = [] }: { stairs?: [number, number, number, number, number][]; leads?: (a: At, b: At) => boolean; held?: (p: At) => boolean; full?: (x: number, z: number, l: number) => boolean; cut?: (p: At) => boolean; shuns?: () => boolean; lift?: (At & { deed: object })[] }) {
    const s = Object.assign(inv.fresh(), { zone: 5, took: {} }, at) as any, box = Array(3).fill(null) as Thing[], told: string[] = [], walks: number[][] = []
    s.cycle.out = 'moto'
    s.bag[0] = one('iron', 5)
    let way: any = null, job: any = null
    const ferry = createFerry({
      s, cars: {}, saddle: { trunk: () => ({ x: 0, z: 19, list: box, stand: [{ x: 0, z: 20 }, { x: 1, z: 19 }] }) }, changed() {}, play: (k: string) => told.push(k), say: (k: string) => told.push(k), shuns, stop(k: string) { told.push(k); ferry.end() },
      lift: () => { const i = lift.findIndex((o) => o.l === (s.l || 0)); return i < 0 ? null : [lift[i], lift[1 - i]] }, use(o: At) { told.push('lift'); const { x, z, l } = lift.find((q) => q !== o)!; job = { done: () => Object.assign(s, { x, z, l }) } },
      wayTo: (p: At) => (leads(s, p) ? [p] : []), walkTo: (_: At, o: any) => { way = { o } }, get way() { return way }, set job(j: any) { job = j }, set facing(_: number) {},
      world: { edge: 30, between: (p: At) => (cut(p) ? { t: 'wall' } : null), blocked: (x: number, z: number, _r: number, _w: string, l: number) => full(x, z, l), ends: (f: any, l: number) => { const low = { x: f.x0, z: f.z0, l: f.a }, top = { x: f.x1, z: f.z1, l: f.b }; return l === f.a ? [low, top] : [top, low] }, place: { parted: () => false, stairs: stairs.map(([a, x0, z0, x1, z1]) => ({ a, b: a + 1, x0, z0, x1, z1 })) } },
    })
    // As long as he is under way with it. Where he does not get to he is left half way, and it counts, see passBy() in game.js.
    const run = () => {
      ferry.go()
      for (let i = 0; i < 40; i++) {
        if (way) {
          const { o, then } = way, far = held(o)
          way = null
          walks.push([o.x, o.z, o.l])
          Object.assign(s, far ? { x: (s.x + o.x) / 2, z: (s.z + o.z) / 2 } : { x: o.x, z: o.z, l: o.l })
          if (far) o.vain++; else then(o)
        } else if (job) { const { done } = job; job = null; done() } else if (!ferry.step()) return
      }
      throw new Error('for ever: ' + JSON.stringify(walks.slice(-6)))
    }
    return { s, box, told, walks, run }
  }
  const GONE = ['Рюкзак полон, иду к мотоциклу', 'crate', 'drop', 'Вещи в сумках, собираю дальше']

  it('leads over the stairs he can get to and not over the nearest ones, and the same way back to where he was', () => {
    // Two houses side by side. He is in the right one, on the second floor, and the stairs of the left one are nearer, here and below.
    const q = paper({ x: 6, z: 0, l: 2 }, { stairs: [[1, 4, 4, 4, 0], [1, 12, 4, 12, 0], [0, 4, 12, 4, 8], [0, 12, 12, 12, 8]], leads: (a, b) => !a.l || (a.x > 5) === (b.x > 5) })
    q.run()
    expect(q.walks).toEqual([[12, 0, 2], [12, 4, 1], [12, 8, 1], [12, 12, 0], [0, 20, 0], [12, 12, 0], [12, 8, 1], [12, 4, 1], [12, 0, 2]])
    expect([q.told, names(q.box), q.s.bag.some(Boolean)]).toEqual([GONE, ['iron5'], false])
  })

  it('takes the lift where one runs to the ground, and comes back with it', () => {
    // From the third floor down there, and the door before the stairs is shut.
    const lift = [{ x: 5, z: 5, l: -3, deed: {} }, { x: 9, z: 9, l: 0, deed: {} }], stairs: [number, number, number, number, number][] = [[-3, 1, 8, 1, 3]], q = paper({ x: 1, z: 1, l: -3 }, { stairs, lift })
    q.run()
    expect([q.walks, q.told, q.s.l, names(q.box)]).toEqual([[[5, 5, -3], [0, 20, 0], [9, 9, 0]], [GONE[0], 'lift', ...GONE.slice(1), 'lift'], -3, ['iron5']])
    // On the floor above it does not stop, and where it is out of his reach he takes the stairs.
    const other = paper({ x: 1, z: 2, l: -3 }, { stairs: [...stairs, [-2, 1, 3, 1, 8], [-1, 1, 8, 1, 3]], lift, leads: (_, b) => b.x !== 5 })
    other.run()
    expect([other.told.includes('lift'), other.walks]).toEqual([false, [[1, 8, -3], [1, 3, -2], [1, 8, -1], [1, 3, 0], [0, 20, 0], [1, 3, 0], [1, 8, -1], [1, 3, -2], [1, 8, -3]]])
  })

  it('takes other stairs when something stands on the nearest ones, and those if there are no others', () => {
    // A chair in the middle of the first ones, on the storey below: down he would get past it, but never up again.
    const chair = (x: number, z: number, l: number) => !l && Math.hypot(x - 2, z - 6) < 0.5, two: [number, number, number, number, number][] = [[0, 2, 8, 2, 3], [0, 9, 8, 9, 3]]
    const q = paper({ x: 1, z: 2, l: 1 }, { stairs: two, full: chair })
    q.run()
    expect(q.walks).toEqual([[9, 3, 1], [9, 8, 0], [0, 20, 0], [9, 8, 0], [9, 3, 1]])
    const lone = paper({ x: 1, z: 2, l: 1 }, { stairs: two.slice(0, 1), full: chair })
    lone.run()
    expect(lone.walks).toEqual([[2, 3, 1], [2, 8, 0], [0, 20, 0], [2, 8, 0], [2, 3, 1]])
  })

  it('gives up after the second try, on his way there and on his way back, and never walks to and fro', () => {
    const stairs: [number, number, number, number, number][] = [[0, 2, 8, 2, 3]], there = paper({ x: 1, z: 2, l: 1 }, { stairs, held: (p) => !p.l })
    there.run()
    expect([there.walks, there.told]).toEqual([[[2, 3, 1], [2, 8, 0], [2, 3, 1], [2, 8, 0]], ['Рюкзак полон, иду к мотоциклу', 'Рюкзак полон, к мотоциклу не пройти']])
    // Back he gets as far as the stairs, but not over them. What he wanted up there stays there, and he goes on down here.
    const back = paper({ x: 1, z: 2, l: 1 }, { stairs, held: (p) => p.l === 1 && back.box.some(Boolean) })
    back.run()
    expect([back.walks.slice(2), back.told, back.s.l]).toEqual([[[0, 20, 0], [2, 8, 0], [2, 3, 1], [2, 8, 0], [2, 3, 1]], GONE, 0])
  })

  it('never reaches through a wall: then he stands at its side, and without any place at it he says so', () => {
    const q = paper({ x: 5, z: 5 }, { cut: (p) => p.z === 20 })
    q.run()
    expect([q.walks, q.told]).toEqual([[[1, 19, 0]], GONE])
    const shut = paper({ x: 5, z: 5 }, { cut: () => true })
    shut.run()
    expect([shut.walks, shut.told]).toEqual([[], ['Рюкзак полон, к мотоциклу не пройти']])
  })

  it('ends on the way when somebody stands there by now who is too much for him', () => {
    const q = paper({ x: 1, z: 2, l: 1 }, { stairs: [[0, 2, 8, 2, 3]], shuns: () => !q.s.l })
    q.run()
    expect([q.walks, q.told, names(q.box)]).toEqual([[[2, 3, 1], [2, 8, 0]], ['Рюкзак полон, иду к мотоциклу', 'Рюкзак полон, у мотоцикла опасно'], []])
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
    Object.assign(s, { x: -4, z: -1, hp: 100, food: 100, water: 100, step: 99, buff: null, roads: Object.fromEntries((Object.values(ROADS) as any[]).filter(isRun).map((r) => [r.id, { v: 2, dead: r.groups.flatMap(foesOf) }])), rests: {}, taken: {}, built: [{ t: 'bike', x: 0, z: 0, rot: 0, grade: 1, store: Array(15).fill(null) }, { t: 'moto', x: 3, z: 6, rot: 0, store: Array(45).fill(null) }] })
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

  it('does not go there because of something he cannot get to', async () => {
    await stage('bike')
    const [tree] = trees, was = [s.x, s.z]
    clear([tree])
    for (let i = 0; i < 20; i++) g.world.add('rock', tree.x + Math.sin((i * Math.PI) / 10) * 2.9, tree.z + Math.cos((i * Math.PI) / 10) * 2.9)
    g.world.changed()
    g.setAuto(true)
    run(1)
    expect([g.auto, said(), [s.x, s.z], box('bike').some(Boolean), g.world.objects.includes(tree)]).toEqual([false, 'На карте больше нечего собирать', was, false, true])
  })

  it('carries off what he has before he fells a tree for which there is room only in part', async () => {
    await stage('bike', [...TEN.slice(0, 9).map((k) => one(k, 2)), one('log', ITEMS.log.max - 1)])
    clear(trees)
    const got = s.count['get:log'] || 0
    g.setAuto(true)
    run(0.2)
    expect(said()).toBe('Рюкзак полон, иду к велосипеду')
    expect(run(90, () => !g.auto)).not.toBeNull()
    // Two from each of them at the least, and all of it is his.
    expect([s.count['get:log'] - got >= 4, all('bike').log]).toEqual([true, ITEMS.log.max - 1 + s.count['get:log'] - got])
  })

  it('counts on his luck and his skill when he looks whether there is room for all of it', async () => {
    await stage('bike', [...TEN.slice(0, 9).map((k) => one(k, 2)), one('log', ITEMS.log.max - 3)])
    clear(trees)
    const got = s.count['get:log'] || 0, dice = vi.spyOn(Math, 'random').mockReturnValue(0.1)
    s.skills.gather = 4
    g.setAuto(true)
    const long = run(90, () => !g.auto)
    dice.mockRestore()
    s.skills.gather = 0
    // Two logs, one by luck and one for his skill, from each of them, and none of it finds no place.
    expect([long !== null, s.count['get:log'] - got, all('bike').log]).toEqual([true, 8, ITEMS.log.max - 3 + 8])
  })

  it('fells it all the same when the box does not help him: then there is at least what still fits', async () => {
    // Nobody gains a place by the two nails that still go into the box.
    await stage('bike', [...TEN.slice(0, 8).map((k) => one(k, 2)), one('nails', 5), one('log', ITEMS.log.max - 1)])
    box('bike').splice(0, 15, ...LOOT.map((k) => one(k, ITEMS[k].max - (k === 'nails' ? 2 : 0))), one('bulb', 10), one('fuse', 10))
    clear(trees)
    const was = names(box('bike'))
    g.setAuto(true)
    expect(run(60, () => !g.auto)).not.toBeNull()
    expect([said(), s.bag.find((o: Thing) => o?.k === 'log').n, trees.filter((o) => g.world.objects.includes(o)).length, names(box('bike'))]).toEqual(['Рюкзак и багажник полны', ITEMS.log.max, 1, was])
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
    // The same with a single free place in it: what he carries could go there, so nobody says that he needs all of it.
    box('bike')[0] = null
    $('#toast').className = ''
    g.setAuto(true)
    run(1)
    expect([g.auto, said(), box('bike')[0]]).toEqual([false, 'Рюкзак и багажник полны', null])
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

  it('walks with whoever he leads home and carries nothing off meanwhile', async () => {
    await stage('bike')
    Object.assign(s, { follow: { k: 'gunsmith', hp: 100, left: 0, met: 1, go: 1, wave: 9, from: s.kills, his: 0 } })
    g.load()
    empty()
    const far2 = () => Math.hypot(g.mate.x - s.x, g.mate.z - s.z)
    let went = false
    g.setAuto(true)
    run(6, () => { if (g.foes.length) empty(); went ||= g.way?.o?.t === 'spot' || !!g.job; return false })
    expect([went, g.auto, far2() < 3.5, box('bike').some(Boolean), names(s.bag).length]).toEqual([false, true, true, false, 15])
    s.follow = null
    g.setAuto(false)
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

  it('lays no map over him when its box stands beyond the border and he comes along there from far away', async () => {
    await stage('bike')
    const o = g.world.objects.find((v: any) => v.t === 'bike' && v.built), { edge } = g.world
    // A strip at the border with nothing in it, as long as it takes.
    clear([trees[0]])
    g.world.objects.filter((v: any) => v.z > edge - 4 && v !== o).forEach((v: any) => { g.world.remove(v); v.g.removeFromParent() })
    g.world.set(o, -6, edge - 0.4, Math.PI)
    g.world.changed()
    Object.assign(s, { x: 7, z: edge + 0.5 })
    let out = 0
    g.setAuto(true)
    expect(run(20, () => { const d = far(ride('bike')); if (s.z > edge + 0.6) out = Math.max(out, d); return g.panel.mode || g.job?.word })).not.toBeNull()
    // More than an arm's length away from it he was over the border already.
    expect([g.panel.mode || '', g.job?.word, s.z > edge + 0.6, out > 2.4]).toEqual(['', 'Складываю в багажник', true, true])
    run(3)
    expect([g.panel.mode || '', g.auto, names(box('bike'))]).toEqual(['', true, TEN.map((k) => k + 2).sort()])
  })

  it('goes around its nose when its tail hangs over the border: behind it he would have to go further out than he may', async () => {
    await stage('grom')
    const c = g.cars.grom, { edge } = g.world, from = { x: c.x, z: c.z }
    clear([trees[0]])
    g.world.objects.filter((v: any) => v.z > edge - 8 && v.t !== 'truck').forEach((v: any) => { g.world.remove(v); v.g.removeFromParent() })
    g.cars.place(c, -7.6, edge - 1.5, -2.44)
    g.world.parked(from, c)
    g.world.changed()
    // He stands on the left of it, and the place at its boot is on the right.
    const [first] = g.cars.trunk().stand, { stand } = g.cars.trunk()
    expect([Math.max(...stand.slice(1).filter((q: any) => q.x < first.x - 0.5).map((q: any) => edge + 1.1 - q.z)) < 0, first.z < edge + 1.1]).toEqual([true, true])
    Object.assign(s, { x: -13, z: edge - 1 })
    g.setAuto(true)
    expect(run(30, () => g.job?.word || !g.auto)).not.toBeNull()
    expect([g.auto, warned(), g.job?.word, Math.hypot(s.x - first.x, s.z - first.z) < 0.5]).toEqual([true, [], 'Складываю в багажник', true])
  })

  it('first fetches what still fits when the box has room for little, and goes there at once when it has room for much', async () => {
    for (const little of [true, false]) {
      await stage('bike', [...TEN.slice(0, 9).map((k) => one(k, 2)), one('log', 4)])
      if (little) box('bike').splice(0, 15, one(TEN[0], 1), ...LOOT.slice(1, 13).map((k) => one(k, ITEMS[k].max)), one('bulb', 10), one('fuse', 10))
      clear()
      // A stone right beside him, for which he has no room, and further away a tree: of its wood he has some already.
      const at = Array.from({ length: 24 }, (_, i) => ({ x: s.x + Math.sin(i / 3.8) * 9, z: s.z + Math.cos(i / 3.8) * 9 })).find((q) => Math.max(Math.abs(q.x), Math.abs(q.z)) < g.world.edge - 1 && !g.world.blocked(q.x, q.z, 1, 'hero', 0))!
      const stone = g.world.add('pebble', s.x + 2, s.z, 0, { id: '3:test', node: NODES.pebble, seed: 1 }), tree = g.world.add('tree', at.x, at.z, 0, { id: '3:test2', node: NODES.tree, seed: 2 })
      g.world.changed()
      expect(far(ride('bike'))).toBeGreaterThan(14)
      g.setAuto(true)
      expect(run(40, () => said() || !g.world.objects.includes(tree))).not.toBeNull()
      expect([said() || '', g.world.objects.includes(tree)]).toEqual(little ? ['', false] : ['Рюкзак полон, иду к велосипеду', true])
      // In the end he has both.
      expect(run(90, () => !g.auto)).not.toBeNull()
      expect([g.world.objects.includes(tree), g.world.objects.includes(stone)]).toEqual([false, false])
    }
  })

  it('lets go at once when the thumb takes the stick, and waits while a window is open', async () => {
    await stage('moto')
    const had = all('moto'), key = (type: string) => window.dispatchEvent(new KeyboardEvent(type, { code: 'KeyW' }))
    g.setAuto(true)
    run(1)
    key('keydown')
    run(0.1)
    key('keyup')
    const at = [s.x, s.z]
    run(1)
    expect([g.auto, g.way, [s.x, s.z], box('moto').some(Boolean), names(s.bag).length]).toEqual([false, null, at, false, 15])
    // Right at the box he looks into his backpack: nothing goes in meanwhile, and then all of it does, once.
    g.setAuto(true)
    expect(run(30, () => g.job)).not.toBeNull()
    g.panel.open('bag')
    run(2)
    expect([g.auto, box('moto').some(Boolean)]).toEqual([true, false])
    g.panel.close(true)
    expect(run(2, () => !g.job)).not.toBeNull()
    expect([names(s.bag), names(box('moto')), all('moto')]).toEqual([TOOLS, TEN.map((k) => k + 2).sort(), had])
  })

  // Two storeys under the clearing with the motorcycle: what he cannot take down there does not keep him up here.
  it('goes around the mines of the clearing, and from a cellar up all the stairs and down again to where he was', async () => {
    await stage('moto', [])
    await go(0)
    await go(7, 'moto')
    const { place, path, ends, blocked } = g.world, load = () => { s.bag.fill(null); [...HOME(), ...TEN.map((k) => one(k, 2))].forEach((o, i) => { s.bag[i] = o }) }, doors = () => { empty(); g.animate(DT) }
    // On the other side of the field of mines, a tree behind him. Straight across it he would be dead.
    const [tree] = g.world.objects.filter((o: any) => o.node?.tool === 'axe').sort((a: any, b: any) => Math.hypot(a.x - 19, a.z + 11) - Math.hypot(b.x - 19, b.z + 11)), left = g.circuit.mines.length, q = ride('moto')
    clear([tree])
    place.finds.forEach((f: any) => { if (!f.l) f.skip = Infinity })
    load()
    Object.assign(s, { x: 20, z: -7, hp: 100 })
    expect([g.circuit.crosses(s, [q]), blocked(s.x, s.z, 0.27, 'hero', 0)]).toEqual([true, false])
    g.setAuto(true)
    expect(run(60, () => { doors(); return !g.auto })).not.toBeNull()
    expect([said(), names(box('moto')), g.circuit.mines.length, g.world.objects.includes(tree), s.hp]).toEqual(['На карте больше нечего собирать', TEN.map((k) => k + 2).sort(), left, false, 100])
    // Wherever the hero fits he fits by himself as well, as far as the border: no door is a wall for him because he walks alone.
    const [alone, free] = ['wary', 'hero'].map((who) => g.world.grid(who)), inside = (i: number) => Math.max(Math.abs(free.at(i % free.N)), Math.abs(free.at(Math.floor(i / free.N)))) < g.world.edge + 1
    expect([...free.cells].filter((c, i) => inside(i) && c !== alone.cells[i]).length).toBe(0)
    // Every door on his way down he has opened.
    for (const d of place.doors) { d.lock = null; place.openDoor(d, 1) }
    g.world.changed()
    const [flight] = place.stairs.filter((v: any) => v.a === -2), [near] = ends(flight, -2)
    const shelf = place.finds.find((f: any) => { const e = f.l === -2 && !f.lock && !f.empty && path({ ...near, l: -2 }, { x: f.x, z: f.z, l: -2 }).at(-1); return e && Math.hypot(e.x - f.x, e.z - f.z) < 1.3 })
    Object.assign(s, [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([x, z]) => ({ x: shelf.x + x * (shelf.hw + 0.5), z: shelf.z + z * (shelf.hd + 0.5), l: -2 })).find((v) => !blocked(v.x, v.z, 0.27, 'hero', -2) && !place.parted(shelf, v, -2)))
    load()
    const log: number[] = []
    for (let i = 0; i < 40; i++) { g.update(DT); doors() }
    const rest = () => place.finds.filter((f: any) => f.l === -2 && !f.empty && !f.lock && (!f.R || f.R.open)).length, had = rest()
    expect(had).toBeGreaterThan(0)
    g.setAuto(true)
    expect(run(120, () => { doors(); if (log.at(-1) !== (s.l || 0)) log.push(s.l || 0); return rest() < had })).not.toBeNull()
    expect([g.auto, log, names(box('moto'))]).toEqual([true, [-2, -1, 0, -1, -2], TEN.map((k) => k + 4).sort()])
    g.setAuto(false)
  })

  it('takes the lift of the bunker when he has come down with it: on a later trip the doors with the readers are shut again', async () => {
    await stage('moto', [])
    await go(0)
    const flags = ['once:power7', 'once:deep7', 'once:bluecard', 'once:redcard']
    for (const k of flags) s.count[k] = 1
    await go(7, 'moto')
    s.bag.fill(null)
    ;[...HOME(), ...TEN.map((k) => one(k, 2))].forEach((o, i) => { s.bag[i] = o })
    const [hoist] = g.circuit.deeds.filter((o: any) => o.k === 'hoist'), had = all('moto'), { place } = g.world, log: string[] = []
    Object.assign(s, { x: hoist.x, z: hoist.z, l: hoist.l, hp: 100 })
    const rest = () => place.finds.filter((f: any) => f.l === -3 && !f.empty).length
    for (let i = 0; i < 20; i++) { g.update(DT); g.animate(DT); empty() }
    const before = rest()
    g.setAuto(true)
    // While he rides the picture is dark for a moment, and the clock of the game stands still.
    for (let i = 0; i < 3600 && g.auto && !(box('moto').some(Boolean) && rest() < before); i++) {
      g.update(DT); g.animate(DT); empty()
      if (log.at(-1) !== String(s.l)) log.push(String(s.l))
      if (g.paused) await new Promise((r) => setTimeout(r, 30))
    }
    expect([g.auto, warned(), log, names(box('moto')), rest() < before]).toEqual([true, [], ['-3', '0', '-3'], TEN.map((k) => k + 2).sort(), true])
    expect(place.doors.filter((d: any) => d.lock).every((d: any) => !d.free)).toBe(true)
    for (const k of Object.keys(had)) expect([k, all('moto')[k] >= had[k]]).toEqual([k, true])
    g.setAuto(false)
    for (const k of flags) delete s.count[k]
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

  it('has a button that glows as long as it is on: nothing else in the game moves by that name', () => {
    const css = readdirSync(resolve(process.cwd(), 'sever')).filter((f) => f.endsWith('.css')).map((f) => readFileSync(resolve(process.cwd(), 'sever', f)).toString()).join('')
    expect([css.match(/@keyframes glow\b/g)?.length, /#auto\.on \{[^}]*animation: glow /.test(css)]).toEqual([1, true])
  })

  it('has short lines without long dashes', () => {
    const src = readFileSync(resolve(process.cwd(), 'sever/ferry.js')).toString().replace(/\/\/.*$/gm, ''), lines = [...src.matchAll(/"([^"]*[а-яё][^"]*)"/gi)].map((m) => m[1])
    expect(lines.length).toBeGreaterThan(8)
    for (const t of [...lines, ...WAYS.flatMap((w) => w.slice(1, 4)), 'Рюкзак полон, к велосипеду не пройти', 'Рюкзак полон, у велосипеда опасно']) { expect(t).not.toMatch(/[\u2013\u2014]/); expect(t.length, t).toBeLessThanOrEqual(48) }
  })
})
