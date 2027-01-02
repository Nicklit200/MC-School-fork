import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

// This file plays for a minute and more without a pause. Between two tests the worker has to hear the answers of vitest, otherwise that
// one gives up on it although every test has passed.
const pause = globalThis.setImmediate
afterEach(() => new Promise<void>((done) => { pause(() => done()) }))
import { intoHouse } from './severHouse'
// @ts-ignore: plain JS game module
import { sync } from '../../sever/estate.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as village from '../../sever/village.js'
// @ts-ignore: plain JS game module
import { FOLK } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { SEATS, beside } from '../../sever/pot.js'
// @ts-ignore: plain JS game module
import { SETTLE } from '../../sever/world.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// Short words are tied to the next one on a plate, and a hyphen holds both parts together, see tie() in bubble.js.
const plain = (t: any) => String(t ?? '').replace(/\u00a0/g, ' ').replace(/\u2011/g, '-')

// The settlement in the real game: the plate in the corner, its window, the common pot and everybody at the table. Only the
// renderer is made of paper.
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
// The woods are drawn with pictures from a file, and nobody loads them here.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))

const DT = 1 / 20, HOMES: Record<string, [number, number]> = { carpenter: [-12, 8], smelter: [-13, 2], gunsmith: [-6, 14], mechanic: [4, 15], farmer: [-8, -8] }, ALL = Object.keys(FOLK)
const POT = { t: 'pot', x: 0.5, z: 7, rot: 0 }

describe('Sever settlement in the game', () => {
  let g: any, s: any
  const $ = (q: string) => document.querySelector(q) as HTMLElement, text = (q: string) => $(q)?.textContent?.replace(/\s+/g, ' ').trim() || ''
  const run = (sec: number, each?: () => void) => { for (let t = 0; t < sec; t += DT) { g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()); Object.assign(s, { food: 90, water: 90, hp: 100 }); g.update(DT); g.animate(DT); each?.() } }
  const op = (name: string) => { const b = $('[data-op="' + name + '"]') as HTMLButtonElement; expect(b, name).toBeTruthy(); b.click() }
  // People at home, with this on the shelves.
  const yard = (who: string[], food: Record<string, number> = {}, built: object[] = [], at = [3.2, 9.6]) => {
    if (g.panel.mode) g.panel.close(true)
    // siege: none of the dead waits at his house when he comes home, see severSiege.test.ts.
    Object.assign(s, { zone: 0, siege: false, folk: Object.fromEntries(who.map((k) => [k, { x: HOMES[k][0], z: HOMES[k][1], t: -9999, rot: 0 }])), built: [{ t: 'bench', x: -3, z: 5, rot: 0 }, { t: 'furnace', x: -8.5, z: 1.5, rot: 0 }, ...built.map((b) => ({ ...b }))], follow: null, chest: Array(30).fill(null), buff: null })
    for (const [k, n] of Object.entries(food)) for (let r = n; r > 0; r -= 10) s.chest[s.chest.findIndex((o: any) => !o)] = { k, n: Math.min(10, r) }
    delete s.village
    // Everybody has a room of his own in the great house.
    intoHouse(s)
    Object.assign(s.estate, { workshop: 2, carpentry: 2, smeltery: 2, garage: 2, kitchen: Math.max(1, s.estate.kitchen) })
    sync(s)
    g.load()
    Object.assign(s, { x: at[0], z: at[1] })
    g.unstick(s)
    g.changed(true)
    run(0.2)
    // The first day is over.
    village.live(s)
    s.village && (s.village.t = s.time)
    run(0.3)
  }

  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    await (await import('../../sever/game.js')).ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
    if (g.panel.mode) g.panel.close(true)
  }, 60000)
  beforeEach(() => {
    // All roads are free: nobody has to run through the fog.
    s.roads = Object.fromEntries(Object.keys(g.ROADS).map((id) => [id, { v: 1, been: true, dead: g.ROADS[id].groups.flatMap((v: any) => Array.from({ length: v.n }, (_, i) => v.id + (i + 1))) }]))
    Object.assign(s, { step: 99, skills: {}, prints: [], track: 'main', cast: { lodge: 'carpenter', adit: 'smelter', cell: 'gunsmith' } })
    Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, kill: 1, house: 1, 'once:roll': 1, 'once:gate': 1, 'open:chest': 1, 'open:truck': 1, 'call:lodge': 1, 'call:adit': 1, call: 1, called: 1e9, 'once:mine': 1, 'once:food': 1 })
  })

  it('has a plate in the corner at home, from the first person who lives there', () => {
    yard([], { can: 20 })
    expect($('#settle').hidden).toBe(true)
    yard(['carpenter'], { can: 20 })
    expect([$('#settle').hidden, text('#settle')]).toEqual([false, '160на 3 дня−20'])
    yard(['carpenter', 'smelter', 'gunsmith'], { can: 20 })
    expect([text('#settle .n'), text('#settle .food'), text('#settle small'), text('#settle .day')]).toEqual(['3', '60', 'на 1 день', '−60'])
    expect([$('#settle').className, !!$('#settle .less'), !!$('#settle .face.calm')]).toEqual(['low', true, true])
    yard(['carpenter'], {})
    expect([$('#settle').className, text('#settle small')]).toEqual(['none', 'пусто'])
    // Out there it is of no use.
    s.zone = 1
    run(0.2)
    expect($('#settle').hidden).toBe(true)
    s.zone = 0
  })

  it('opens the window with a tap: who lives there and how he feels, what there is to eat, and what would help', () => {
    yard(['carpenter', 'smelter'], { can: 30, stew: 10, honey: 2, pie: 1 })
    $('#settle').click()
    expect(g.panel.mode).toBe('village')
    expect([...document.querySelectorAll('.folks li b')].map((b) => b.textContent)).toEqual(['Егор', 'Тимур'])
    expect(text('.folks li .now em')).toBe('Хочет варенья')
    expect(document.querySelectorAll('.folks li .face')).toHaveLength(2)
    expect([...document.querySelectorAll('.tiles3 b')].map((b) => b.textContent)).toEqual(['140', '40', '0'])
    expect(document.querySelectorAll('.wants li')).toHaveLength(3)
    // A tap on the tins, and nobody takes them any more. The dish and the honey are his anyway.
    op('town:lock:can')
    expect([s.village.lock, text('.tiles3 b')]).toEqual([{ berry: 1, can: 1 }, '50'])
    expect([...document.querySelectorAll('.strip .cell')].map((c) => (c as HTMLButtonElement).disabled)).toEqual([true, false, false, true])
    op('town:lock:can')
    expect([s.village.lock, text('.tiles3 b')]).toEqual([{ berry: 1 }, '140'])
    // The first thing that would help leads straight to it.
    op('town:go:base:kitchen')
    expect([g.panel.mode, g.base.on, g.base.id]).toEqual([null, true, 'kitchen'])
    g.base.close()
    run(1)
    // No long dash anywhere.
    $('#settle').click()
    expect($('#overlay').textContent).not.toMatch(/[–—]|undefined|NaN/)
    g.panel.close()
  })

  it('has words for everything they may be doing', () => {
    yard(['carpenter', 'smelter', 'gunsmith'], { can: 90 })
    const seen = new Set<string>()
    for (let i = 0; i < 60; i++) { run(5); $('#settle').click(); for (const e of document.querySelectorAll('.folks .now')) { const t = e.firstChild!.textContent!; expect(t).not.toMatch(/undefined|NaN/); seen.add(t.split(':')[0]) } g.panel.close() }
    expect(seen.size).toBeGreaterThan(3)
  }, 60000)

  it('brings the pot into the yard, and everybody to the table as soon as something is ready', () => {
    yard(['carpenter', 'smelter', 'gunsmith'], { can: 60, stew: 30 }, [POT])
    const o = g.world.objects.find((v: any) => v.t === 'pot')
    Object.assign(s, { x: o.x, z: o.z + 1.6 })
    g.unstick(s)
    g.face(Math.PI)
    run(0.3)
    expect(g.nearest()).toBe(o)
    g.use(o)
    expect([g.panel.mode, document.querySelectorAll('.dishes article').length]).toEqual(['pot', 3])
    const before = village.stock(s)
    op('town:auto:dinner')
    op('town:cook:dinner')
    expect([before - village.stock(s), s.village.pot.length, s.village.auto, text('.kettle .fill')]).toEqual([49, 2, 'dinner', 'Сытный обед, ещё на 2 раза'])
    expect(($('[data-op="town:cook:feast"]') as HTMLButtonElement).disabled).toBe(true)
    g.panel.close()
    Object.assign(s, { x: 4.5, z: 10 })
    const sat = new Set<string>()
    // From the far wings it is a longer way to the terrace.
    // Whoever is just inside his house or has no way there misses a supper, that is a matter of chance. At the next one he comes.
    const look = () => { for (const p of g.life.list) if (p.sit > 0.95) { sat.add(p.k); expect(Math.min(...SEATS.map((q: any) => Math.hypot(o.x + q.x - p.o.x, o.z + q.z - p.o.z))), p.k).toBeLessThan(0.1) } }
    run(40, look)
    for (let i = 0; i < 5 && sat.size < 3; i++) { for (const p of g.life.list) p.fed = false; g.life.table(true); run(40, look) }
    expect([...sat].sort()).toEqual(['carpenter', 'gunsmith', 'smelter'])
    // Afterwards everybody gets up again and is not stuck in it.
    run(25)
    for (const p of g.life.list) if (!p.seat) expect(g.world.blocked(p.o.x, p.o.z, 0.15, 'hero'), p.k).toBe(false)
    expect(o.fill).toBe(1)
  }, 60000)

  it('lets them get up at once when somebody attacks', () => {
    yard(['carpenter', 'smelter', 'gunsmith'], { can: 60, stew: 30 }, [POT])
    village.cook(s, 'dinner')
    village.dine(s)
    g.life.table('dinner')
    // From their stations to the terrace it is a little way.
    run(26)
    expect(g.life.list.some((p: any) => p.seat)).toBe(true)
    g.spawn('walker', s.x + 9, s.z, { alert: true })
    for (let t = 0; t < 26; t += DT) { g.life.update(DT); s.time += DT }
    expect(g.life.list.map((p: any) => [p.inside, p.seat])).toEqual(Array(3).fill([true, null]))
  }, 60000)

  it('has room for a seat for everybody that can be reached from outside', () => {
    expect(SEATS.length).toBeGreaterThanOrEqual(ALL.length)
    yard([], {}, [POT])
    const o = g.world.objects.find((v: any) => v.t === 'pot')
    for (const q of SEATS) { const a = beside(q); expect(g.world.blocked(o.x + a.x, o.z + a.z, 0.26, 'hero') && Math.abs(a.z) < o.hd + 0.26).toBe(false) }
    expect(SETTLE).toBe(village.BUILDING)
  })

  it('sits down at the fire when there has been nothing to eat for a day, says so, and goes back to work after the first meal', () => {
    yard(['carpenter', 'smelter'], {}, [], [-1.2, 5.6])
    s.village.hungry = 2
    const said = new Set<string>()
    run(village.MEAL + 60, () => { const c = $('#chatter'); if (c && !c.hidden) said.add(plain(c.querySelector('p > span')!.textContent)!) })
    expect(village.idle(s)).toBe(true)
    // One of them may just be sitting down.
    const settled = (p: any) => p.at?.id === 'fire' && (p.sit > 0.9 || !!p.way)
    run(20, () => g.life.list.every(settled))
    for (const p of g.life.list) expect([p.at?.id, settled(p)], p.k).toEqual(['fire', true])
    expect([...said].some((t) => t.startsWith('Есть охота'))).toBe(true)
    // He puts some tins on the shelf.
    s.chest[0] = { k: 'can', n: 10 }
    run(4)
    expect([village.idle(s), s.village.log.at(-1)[1]]).toEqual([false, 'can'])
    run(60)
    expect(g.life.list.every((p: any) => p.at?.low)).toBe(false)
  }, 60000)

  it('says once that the first one eats too now, over his head and not in a window', () => {
    delete s.count['once:food']
    yard(['carpenter'], { can: 20 }, [], [-2.2, 3.2])
    let said = false
    // Whenever he comes by.
    for (let i = 0; i < 60 && !said; i++) run(6, () => { const c = $('#chatter'); if (c && !c.hidden && plain(c.querySelector('p > span')!.textContent) === village.WORDS.eats.carpenter) said = true; expect(g.panel.mode).toBeNull() })
    expect([s.count['once:food'], said]).toEqual([1, true])
    // With little on the shelves he says that first, too, and only then that there is little.
    delete s.count['once:food']
    yard(['carpenter'], { can: 2 }, [], [-2.2, 3.2])
    const heard: string[] = []
    // As long as it takes: what they eat meanwhile comes back, so that there is always a little.
    for (let i = 0; i < 160 && heard.length < 2; i++) run(6, () => { if (!s.chest.some((o: any) => o?.k === 'can')) s.chest[0] = { k: 'can', n: 2 }; const c = $('#chatter'), t = c && !c.hidden ? plain(c.querySelector('p > span')!.textContent) : ''; if ([village.WORDS.eats.carpenter, village.WORDS.low.carpenter].includes(t) && !heard.includes(t)) heard.push(t) })
    expect(heard).toEqual([village.WORDS.eats.carpenter, village.WORDS.low.carpenter])
    // As long as he is far away from everybody nothing of it is lost: they wait for him, however long it takes.
    delete s.count['once:food']
    yard(['carpenter'], { can: 2 }, [], [-2.2, 3.2])
    const near = { x: s.x, z: s.z }
    // Wherever they stroll to, nobody gets near him.
    const apart = () => { Object.assign(s, { x: 17, z: 17 }); for (const p of g.life.list) if (Math.hypot(p.o.x - 17, p.o.z - 17) < 15) Object.assign(p.o, { x: -12, z: -10 }) }
    apart()
    for (const p of g.life.list) Object.assign(p.o, { x: -12, z: -10 })
    run(100, apart)
    expect(s.count['once:food'], 'nobody has said it').toBeUndefined()
    Object.assign(s, near)
    const late: string[] = []
    for (let i = 0; i < 160 && !late.length; i++) run(6, () => { if (!s.chest.some((o: any) => o?.k === 'can')) s.chest[0] = { k: 'can', n: 2 }; const c = $('#chatter'), t = c && !c.hidden ? plain(c.querySelector('p > span')!.textContent) : ''; if ([village.WORDS.eats.carpenter, village.WORDS.low.carpenter].includes(t)) late.push(t) })
    expect(late[0]).toBe(village.WORDS.eats.carpenter)
  }, 60000)

  it('tells on the card at home what they ate while he was out', async () => {
    yard(['carpenter', 'smelter', 'gunsmith'], { can: 60 })
    run(2.5)
    const go = async (zone: number) => { g.travel(zone); for (let i = 0; i < 900 && (s.zone !== zone || g.paused); i++) await new Promise((r) => setTimeout(r, 10)); expect(s.zone).toBe(zone) }
    await go(1)
    for (let t = 0; t < village.MEAL * 5; t += 1) s.time += 1
    s.bag[0] = { k: 'iron', n: 3 }
    await go(0)
    expect(text('.brought ul')).toMatch(/^Посёлоксъели 4[0-4] еды, осталось 1[34]\d|Посёлоксъели 4[0-4] еды, осталось 1[34]\d$/)
    document.querySelector('.brought')?.remove()
    // With nothing in his bags the card does not say that anything was added.
    s.bag.fill(null)
    s.count['part:carpenter'] = s.count['part:smelter'] = s.count['part:gunsmith'] = 1e9
    await go(1)
    for (let t = 0; t < village.MEAL * 2; t += 1) s.time += 1
    await go(0)
    expect([text('.brought h3'), text('.brought ul')]).toEqual(['Пока вас не было', expect.stringMatching(/^Посёлоксъели \d+ еды, осталось \d+$/)])
    document.querySelector('.brought')?.remove()
    for (const k of ALL) delete s.count['part:' + k]
  }, 60000)
})
