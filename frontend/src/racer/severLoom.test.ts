import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as W from '../../sever/weave.js'
// @ts-ignore: plain JS game module
import * as labor from '../../sever/labor.js'
// @ts-ignore: plain JS game module
import * as sets from '../../sever/sets.js'
// @ts-ignore: plain JS game module
import * as table from '../../sever/table.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import { ITEMS, LEVELS, RECIPES, STEPS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { rareOf } from '../../sever/rarity.js'
// @ts-ignore: plain JS game module
import { PARTS, START } from '../../sever/estate.js'
// @ts-ignore: plain JS game module
import { best } from '../../sever/mannequin.js'
// @ts-ignore: plain JS game module
import { AT } from '../../sever/plot.js'
import { type At, thumbs } from './severThumbs'

// The weaving room: the rules of the loom, what comes off it, what the five sets give and cost, and all of it in the real game, where only the renderer
// is made of paper.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })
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

const DT = 1 / 60
// One piece of work by somebody who throws after so many seconds and pulls after so many more. hasty: he pulls in these rows while the shuttle still flies.
function weaves(q: any, { throws = 0.15, pulls = 0.12, hasty = [] as number[] } = {}) {
  let t = 0, wait = 0, pull = 0, was = ''
  const seen: string[] = []
  while (q.phase !== 'done' && t < 90) {
    if (q.phase !== was) { was = q.phase; wait = 0; if (q.phase === 'throw') pull = 0 }
    wait += DT
    const early = hasty.includes(q.row) && q.phase === 'fly' && !q.bad.includes(q.row)
    pull = early || (q.phase === 'beat' && wait > pulls) ? Math.min(1, pull + DT / 0.12) : q.phase === 'beat' ? pull : 0
    seen.push(...W.step(q, DT, { flick: q.phase === 'throw' && wait > throws && q.beam < W.AWAY ? -q.side : 0, pull }))
    t += DT
  }
  return { t, seen }
}

describe('Sever loom: the rules', () => {
  it('weaves a dozen rows in ten to fifteen seconds at first, and fewer of them later', () => {
    for (let i = 0; i < 20; i++) { const q = W.begin(W.rowsOf(0)), { t, seen } = weaves(q); expect(q.rows).toBe(12); expect(t).toBeGreaterThan(9.5); expect(t).toBeLessThan(15.5); expect([q.bad, seen.filter((e) => e === 'row').length]).toEqual([[], 12]) }
    const rows = [0, 1, 2, 3, 5, 9, 99].map(W.rowsOf)
    expect(rows[0]).toBe(12); expect(rows.at(-1)).toBe(6)
    expect([...rows].sort((a: any, b: any) => b - a)).toEqual(rows)
    // A practised hand is faster with every time.
    const late = W.begin(W.rowsOf(7), { brief: 1 / table.paceOf({ count: { 'table:weave': 7 } }, 'weave') })
    expect(weaves(late, { throws: 0.1, pulls: 0.08 }).t).toBeLessThan(6)
  })
  it('has some rows with tight threads, never at the start and never two in a row', () => {
    for (let i = 0; i < 300; i++) { const l = W.tights(12); expect(l.length).toBeGreaterThan(0); expect(l.every((r: number, j: number) => r >= 2 && r < 12 && (!j || r - l[j - 1] > 1)), l.join()).toBe(true) }
    const q = W.begin(6, { tight: [3] }), long: number[] = []
    let fly = 0
    while (q.phase !== 'done') { if (q.phase === 'fly') fly += DT; else if (fly) { long.push(fly); fly = 0 } W.step(q, DT, { flick: q.phase === 'throw' && q.beam < W.AWAY ? -q.side : 0, pull: q.phase === 'beat' ? 1 : 0 }) }
    expect(long[3]).toBeGreaterThan(long[2] * 1.8)
  })
  it('tangles the thread of whoever pulls too early, and only that row is spoilt', () => {
    const q = W.begin(12, { tight: [5] }), { seen, t } = weaves(q, { hasty: [2, 5] })
    expect(q.bad).toEqual([2, 5])
    expect([seen.filter((e) => e === 'crash').length, seen.filter((e) => e === 'loose').length, seen.filter((e) => e === 'row').length]).toEqual([2, 2, 10])
    expect(t).toBeLessThan(18)
    // The beam that is still far from its place is in the way of the shuttle as well.
    const p = W.begin(4, { tight: [] })
    W.step(p, DT, { flick: 1, pull: 0 }); while (p.phase === 'fly') W.step(p, DT); while (p.phase === 'beat') W.step(p, DT, { flick: 0, pull: 1 })
    expect(p.beam).toBeGreaterThan(W.AWAY)
    expect(W.step(p, DT, { flick: -p.side, pull: 0 })).toEqual(['bump'])
    expect(p.bad).toEqual([1])
  })
  it('never gets stuck, whatever a thumb does', () => {
    let seed = 5
    const die = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
    for (let n = 0; n < 40; n++) {
      const q = W.begin(12), h = W.thumb(); let down = false, x = 0, y = 0, t = 0
      while (q.phase !== 'done' && t < 200) { if (die() < 0.12) down = !down; x += (die() - 0.5) * 60; y += (die() - 0.5) * 60; W.step(q, DT, W.read(h, { down, x, y })); t += DT; expect(q.beam >= 0 && q.beam <= 1.01 && q.row <= 12).toBe(true) }
      expect(q.phase, 'goes on for ever').toBe('done')
    }
  })
  it('one and the same touch throws and pulls', () => {
    const h = W.thumb(), go = (x: number, y: number) => W.read(h, { down: true, x, y })
    go(100, 200)
    expect(go(112, 201)).toEqual({ flick: 0, pull: 0 })
    expect(go(141, 203).flick).toBe(1)
    expect(go(150, 204).flick).toBe(0)
    // It slides on a little to the side before it goes down.
    expect(go(163, 206).pull).toBe(0)
    expect(go(162, 262).pull).toBeGreaterThan(0.1)
    expect(go(160, 345).pull).toBe(1)
    expect(W.read(h, { down: false, x: 160, y: 345 })).toEqual({ flick: 0, pull: 0 })
  })
})

describe('Sever loom: what comes off it', () => {
  const home = (fiber: number, count: Record<string, number> = {}) => { const s = Object.assign(inv.fresh(), { zone: 0, folk: {}, count, built: [{ t: 'loom', x: 0, z: 0, rot: 0, grade: 0 }] }) as any; for (let n = fiber; n > 0; n -= 20) s.chest.push({ k: 'fiber', n: Math.min(20, n) }); for (let i = 0; i < 12; i++) s.chest.push(null); return s }
  const has = (s: any, k: string) => inv.sumOf(s.chest, k) + inv.sumOf(s.bag, k)
  it('cloth has a game of its own at the loom, and one skill of its own', () => {
    expect([labor.played('loom', 'cloth'), labor.played('loom', 'rope'), labor.played('loom', 'jacket'), labor.played('bench', 'cloth'), labor.played('', 'cloth')]).toEqual([true, false, false, false, false])
    expect([labor.knack('loom', 'cloth'), labor.knack('', 'cloth'), labor.knack('loom', 'jacket'), labor.knack('saw', 'plank')]).toEqual(['weave', 'cloth', 'jacket', 'plank'])
    // Ten cloths knotted by hand teach nobody to weave.
    const s = home(40, { 'table:cloth': 12 })
    expect([table.mastered(s, 'cloth'), table.mastered(s, labor.knack('loom', 'cloth'))]).toEqual([true, false])
  })
  it('gives a third more out of the same grass, and takes no more of it', () => {
    for (const n of [1, 2, 3, 5, 9, 14]) {
      const s = home(n * 4), due = sets.more(s, 'cloth', n, true), had = has(s, 'cloth')
      expect(labor.start(s, 'loom', 'cloth', n)).toBe(true)
      let end = '', top = 0
      while (labor.mineOf(s, 'loom')) { const r = labor.piece(s, 'loom'); end = r.end; top += r.got.filter((v: any) => v.third).length }
      expect([n, has(s, 'cloth') - had, has(s, 'fiber'), end, top]).toEqual([n, n + Math.floor(n / 3), 0, 'done', due])
    }
    // Three times one are as good as one time three.
    const s = home(12), had = has(s, 'cloth')
    for (let i = 0; i < 3; i++) { labor.start(s, 'loom', 'cloth', 1); labor.piece(s, 'loom') }
    expect(has(s, 'cloth') - had).toBe(4)
  })
  it('keeps nothing half woven: what was taken for it comes back', () => {
    const s = home(36)
    labor.start(s, 'loom', 'cloth', 4)
    expect(has(s, 'fiber')).toBe(32)
    labor.start(s, 'loom', 'cloth', 2)
    expect([has(s, 'fiber'), labor.mineOf(s, 'loom').n]).toEqual([32, 2])
    labor.drop(s, 'loom')
    expect([has(s, 'fiber'), labor.mineOf(s, 'loom')]).toEqual([36, null])
  })
  it('says what has come of it in words that fit the number', () => {
    expect([labor.verdict('cloth', 12, 13, 1), labor.verdict('cloth', 12, 10, -0.2), labor.verdict('cloth', 1, 1, 1), labor.verdict('cloth', 4, 4, 0), labor.verdict('cloth', 22, 21, -0.1)]).toEqual(['Чисто! 13 отрезов вместо 12', 'Испорчено 2: вышло 10 отрезов', 'Чисто! 1 отрез', 'Ровно 4 отреза', 'Испорчено 1: вышел 21 отрез'])
  })
})

describe('Sever sets: five ways to dress, each of them the best for something', () => {
  const on = (id: string) => Object.fromEntries(sets.WORN.map((slot: string, i: number) => [slot, { k: sets.SETS[id].of[i], n: 1, w: 50 }])), IDS = Object.keys(sets.SETS), of = (id: string) => { const s = { gear: on(id) } as any; return { def: inv.armor ? Math.round(inv.armor(s)) : 0, pace: sets.paceOf(s), loud: sets.loudOf(s), seen: sets.seenOf(s), thrift: sets.thrift(s), creep: sets.creep(s), cushion: sets.cushion(s), thorns: sets.thorns(s), steady: sets.steady(s) } }
  const sum = (id: string) => sets.SETS[id].of.reduce((n: number, k: string) => n + ITEMS[k].def, 0)
  it('has the numbers that were ordered', () => {
    const near = (a: number, b: number, d: number, what: string) => expect(Math.abs(a - b), what + ': ' + a + ' and not ' + b).toBeLessThanOrEqual(d)
    for (const [id, def, pace, loud, seen] of [['plain', 21, 1, 1, 1], ['scout', 28, 1.02, 0.5, 0.7], ['biker', 42, 1.05, 1.1, 1], ['iron', 68, 0.86, 1.7, 1], ['army', 66, 0.97, 1.05, 1]] as [string, number, number, number, number][]) {
      const q = of(id)
      near(sum(id), def, 1, id + ' def'); near(q.pace, pace, 0.011, id + ' pace'); near(q.loud, loud, 0.03, id + ' loud'); near(q.seen, seen, 0.02, id + ' seen')
    }
  })
  it('each of them is the best one for something, and none of them for everything', () => {
    const all = Object.fromEntries(IDS.map((id) => [id, of(id)])) as Record<string, any>, first = (what: string, low = false) => IDS.slice().sort((a, b) => (low ? 1 : -1) * (all[a][what] - all[b][what]))[0]
    expect([first('thrift', true), first('loud', true), first('seen', true), first('creep'), first('pace'), first('cushion', true), first('thorns'), first('steady')]).toEqual(['plain', 'scout', 'scout', 'scout', 'biker', 'biker', 'iron', 'army'])
    expect(IDS.slice().sort((a, b) => sum(b) - sum(a))[0]).toBe('iron')
    // Whoever is hard to hurt is slow or loud.
    expect(all.iron.pace).toBeLessThan(0.9); expect(all.iron.loud).toBeGreaterThan(1.5)
  })
  it('a whole set counts only from head to foot', () => {
    for (const id of IDS) {
      const g = on(id)
      expect(sets.wholeOf(g)).toBe(id)
      for (const slot of sets.WORN) expect(sets.wholeOf({ ...g, [slot]: null }), id + ' without ' + slot).toBe('')
      expect(sets.wholeOf({ ...g, feet: on(IDS[(IDS.indexOf(id) + 1) % 5]).feet })).toBe('')
      expect(sets.SETS[id].gives).toMatch(/^[А-ЯЁ][а-яё ,]{8,47}$/)
      expect(sets.SETS[id].of.map(rareOf)).toEqual(Array(4).fill(sets.SETS[id].rare))
    }
  })
  it('every piece can be made in the weaving room, at the level that was ordered', () => {
    for (const [id, lvl] of [['plain', 1], ['scout', 1], ['biker', 2], ['iron', 3], ['army', 3]] as [string, number][]) for (const k of sets.SETS[id].of) expect([k, RECIPES[k]?.at, RECIPES[k]?.lvl || 1]).toEqual([k, 'loom', lvl])
    // Serious protection is made in the last of the three rooms: both bulletproof vests as well.
    expect([RECIPES.vest.lvl, RECIPES.armor.lvl, RECIPES.pads.lvl, RECIPES.berets.lvl]).toEqual([3, 3, 2, 2])
    for (const [i, v] of LEVELS.loom.entries()) expect([...v.gives].sort()).toEqual(Object.keys(RECIPES).filter((k) => RECIPES[k].at === 'loom' && RECIPES[k].lvl === i + 2).sort())
    expect([RECIPES.pack.also, RECIPES.bigpack.lvl, RECIPES.armypack.lvl, RECIPES.med.at, RECIPES.rope.also, RECIPES.cloth.also, RECIPES.bandage.also]).toEqual(['loom', 2, 3, 'loom', 'loom', 'loom', 'loom'])
    // Nothing of cloth or leather is left at the workbench, and the bat is made only there.
    expect(Object.keys(RECIPES).filter((k) => RECIPES[k].at === 'bench' && sets.WORN.concat('back').includes(ITEMS[k].slot))).toEqual([])
    expect([RECIPES.bat.at, RECIPES.nailbat?.at]).toEqual(['bench', undefined])
    // The army set needs what lies far away.
    const needs = sets.SETS.army.of.flatMap((k: string) => Object.keys(RECIPES[k].cost))
    for (const k of ['titanbar', 'kevlar', 'nightglass']) expect(needs).toContain(k)
    const shown = sets.SHELF.flatMap(([, list]: [string, string[]]) => list)
    expect(Object.keys(RECIPES).filter((k) => (RECIPES[k].at === 'loom' || RECIPES[k].also === 'loom') && !shown.includes(k))).toEqual([])
  })
  it('two small signs say it without words', () => {
    const say = (gear: any) => sets.signs(gear).map(({ id, way, good }: any) => id + ':' + way + (way ? (good ? '+' : '-') : '')).join(' ')
    expect([{}, on('plain'), on('scout'), on('biker'), on('iron'), on('army')].map(say)).toEqual(['pace:0 loud:0', 'pace:0 loud:0', 'pace:1+ loud:-1+', 'pace:1+ loud:1-', 'pace:-1- loud:1-', 'pace:-1- loud:0'])
    // Held over him they are as they would be.
    expect(say(sets.wearing(on('scout'), { k: 'platevest', n: 1 }))).not.toBe(say(on('scout')))
    expect(sets.wearing(on('scout'), { k: 'axe', n: 1 })).toEqual(on('scout'))
  })
  it('the dummy has on the best he has made, place by place', () => {
    expect(best({ count: {} })).toEqual({})
    expect(best({ count: { 'craft:cap': 2, 'craft:hood': 1, 'craft:jacket': 1 } })).toEqual({ head: 'hood', body: 'jacket' })
    expect(best({ count: Object.fromEntries(['mask', 'platevest', 'greaves', 'ironboots', 'cloak', 'boots', 'armypack'].map((k) => ['craft:' + k, 1])) })).toEqual({ head: 'mask', body: 'platevest', legs: 'greaves', feet: 'ironboots' })
  })
  it('the story leads him there after the first workbench, and never asks for a bat before he has one', () => {
    const at = (key: string) => STEPS.findIndex((q: any) => q.tasks.some((t: any) => t.key === key)), all = STEPS.flatMap((q: any) => q.tasks.map((t: any) => t.key))
    expect(at('build:loom')).toBeGreaterThan(at('build:bench')); expect(at('build:loom')).toBeLessThan(at('build:bike'))
    // What he has to make before there is a loom he can make with his bare hands.
    for (const q of STEPS.slice(0, at('build:bench'))) for (const t of q.tasks) { const k = t.key.split(':')[1]; if (/^craft:/.test(t.key)) expect([k, RECIPES[k].at || '']).toEqual([k, '']) }
    expect(all.filter((k: string) => /^craft:(bat|nailbat)$/.test(k))).toEqual([])
    // The bat of the very first task lies in his car.
    expect(all[1]).toBe('equip:weapon')
    expect(JSON.stringify(inv.fresh().truck || inv.fresh())).toContain('"bat"')
  })
  it('the house has a room for it, right after the first workbench', () => {
    const l = PARTS.tailor.levels
    expect(l.map((v: any) => v.name)).toEqual(['Ткацкая', 'Швейная', 'Мастерская защиты'])
    expect(LEVELS.loom.length).toBe(2)
    // What its first level costs lies in the first wood already.
    expect(Object.keys(l[0].cost).every((k) => ['log', 'plank', 'stone', 'rope', 'nails', 'fiber', 'stick', 'iron', 'scrap'].includes(k)), Object.keys(l[0].cost).join()).toBe(true)
  })
})

describe('Sever loom in the game', () => {
  let g: any, s: any, w = 734, h = 373
  const now = () => g.crafts.now, size = ([a, b]: At) => { [w, h] = [a, b]; Object.assign(window, { innerWidth: a, innerHeight: b }) }, robot = thumbs(now, () => [w, h])
  const sum = (k: string) => inv.sumOf(s.chest, k) + inv.sumOf(s.bag, k)
  const home = (level: number, things: Record<string, number>) => {
    s.chest.length = 0; s.bag.fill(null); s.built.length = 0; s.orders = {}; s.folk = {}; s.keep = {}
    for (const k of Object.keys(s.count)) if (/^(clean|table|before|go|by|loom|craft):/.test(k)) delete s.count[k]
    s.estate = { ...START, house: 2, workshop: 2, tailor: level, store: 3 }
    s.built.push({ t: 'loom', x: 0, z: 0, rot: 0, grade: level - 1 })
    for (const [k, n] of Object.entries(things)) for (let r = n; r > 0;) { const m = Math.min(r, ITEMS[k].max || 1); s.chest.push(inv.make(k, m)); r -= m }
    for (let i = 0; i < 20; i++) s.chest.push(null)
    stock.arrange(s); g.load(); g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
  }
  const play = (thumb: (dt: number) => void, most = 60, until?: () => boolean) => { let t = 0; robot.fresh(); for (; t < most && g.crafts.on; t += DT) { thumb(DT); g.crafts.frame(DT); if (until?.()) break } return t }
  const thumb = (x: number, y: number, type: string) => robot.finger(type, [x, y])
  let shouts: string[] = []
  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    await (await import('../../sever/game.js')).ready
    g = (window as any).sever; s = g.s
    // @ts-ignore: plain JS game module
    const people: any = await import('../../sever/people3d.js'), file = (n: string) => readFileSync(resolve(process.cwd(), 'sever/people.' + n)), bin = file('bin')
    // @ts-ignore: no types for three in this project
    people.take(JSON.parse(file('json').toString()), bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length), new (await import('three')).Texture())
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  }, 180000)
  beforeEach(() => { size([734, 373]); if (g.panel.mode) g.panel.close(true); Object.assign(s, { zone: 0, step: 99, wave: 0, time: 5000, hp: 90, food: 90, water: 90, skills: {} }); robot.fresh(7); shouts = []; for (const k of ['error', 'warn'] as const) vi.spyOn(console, k).mockImplementation((...a) => { shouts.push(a.map(String).join(' ').slice(0, 300)) }) })
  afterEach(async () => { vi.restoreAllMocks(); if (g.crafts.on) { g.crafts.close(); for (let i = 0; i < 30 && g.crafts.on; i++) g.crafts.frame(0.05) } if (g.panel.mode) g.panel.close(true); await new Promise((r) => setTimeout(r, 0)) })

  it.each([1, 2, 3].map((l) => [l]))('a good thumb weaves nine pieces at level %i, and thirteen come off it', (level) => {
    home(level, { fiber: 36 })
    expect(labor.start(s, 'loom', 'cloth', 9)).toBe(true)
    expect(g.crafts.open('loom')).toBe(true)
    let log: any = null, over = 0, calls = 0
    const t = play(robot.good, 60, () => { const k = now()?.k; if (k?.log) log = k.log[0]; if (k?.loom.over) over ||= 1; if (k?.loom.q.row === 4 && !calls) now().scene.traverseVisible((m: any) => { if ((m.isMesh || m.isPoints || m.isSprite) && m.count !== 0) calls += m.castShadow ? 2 : 1 }); return false })
    expect(shouts).toEqual([])
    expect(g.crafts.on).toBe(false)
    expect([log.rows, log.bad, log.skill, over]).toEqual([12, [], 1, 1])
    expect(log.sec).toBeGreaterThan(8); expect(log.sec).toBeLessThan(20); expect(t).toBeLessThan(28)
    expect([sum('cloth'), sum('fiber'), s.count['clean:weave'], s.count['table:weave'], s.count['craft:cloth']]).toEqual([13, 0, 1, 1, 10])
    expect(labor.mineOf(s, 'loom')).toBeNull()
    // What one picture costs his phone.
    expect(calls).toBeGreaterThan(40); expect(calls).toBeLessThan(330)
  })
  it('a hasty one tangles the thread, and some of his order is lost', () => {
    home(1, { fiber: 72 })
    labor.start(s, 'loom', 'cloth', 18); g.crafts.open('loom')
    let log: any = null, down = false
    // He throws and pulls without looking.
    play(() => { const q = now().k.loom.q; if (q.phase === 'throw' && !down && q.beam < 0.2) { thumb(367 + q.side * 60, 240, 'pointerdown'); down = true } else if (down && q.phase === 'throw') thumb(367 - q.side * 40, 240, 'pointermove'); else if (down && ['fly', 'beat', 'knot'].includes(q.phase)) thumb(367, 350, 'pointermove'); if (down && q.phase === 'throw' && q.beam > 0.5) { thumb(367, 350, 'pointerup'); down = false } }, 60, () => { const k = now()?.k; if (k?.log) log = k.log[0]; return false })
    expect(shouts).toEqual([])
    expect(log.bad.length).toBeGreaterThan(4)
    expect(log.skill).toBeLessThan(0)
    const made = sum('cloth')
    expect(made).toBeLessThan(24); expect(made).toBeGreaterThanOrEqual(18)
    expect([sum('fiber'), s.count['clean:weave'] || 0, s.count['table:weave']]).toEqual([0, 0, 1])
  })
  it('whoever goes before the picture is whole has all his grass again', () => {
    for (const row of [0, 3, 11]) {
      home(1, { fiber: 36 }); labor.start(s, 'loom', 'cloth', 9); g.crafts.open('loom')
      play(robot.good, 30, () => now()?.k.loom.q.row >= row)
      g.crafts.close(); for (let i = 0; i < 40 && g.crafts.on; i++) g.crafts.frame(0.05)
      expect([row, g.crafts.on, sum('fiber'), sum('cloth'), labor.mineOf(s, 'loom'), s.count['table:weave'] || 0]).toEqual([row, false, 36, 0, null, 0])
    }
  })
  it('after three clean ones it is there at once, from the window and without a game', () => {
    home(1, { fiber: 36 }); s.count['clean:weave'] = 3
    g.panel.open('craft', { tab: 'loom', recipe: 'cloth', times: 9 })
    const root = document.querySelector('#overlay')!
    expect(root.querySelector('.knack')?.textContent).toContain('Освоено')
    ;(root.querySelector('[data-op="make"]') as HTMLElement).click()
    // What his hands know is exactly what the button says, the loom's third with it. More only comes out of work he does himself.
    expect([g.crafts.on, sum('cloth'), sum('fiber')]).toEqual([false, 12, 0])
  })
  it('opens from its window, and the hints lie free on every screen', () => {
    for (const q of [[734, 373], [844, 390], [667, 375]] as At[]) {
      size(q); home(1, { fiber: 12 })
      const o = g.world.objects.find((v: any) => v.t === 'loom'); Object.assign(s, { x: (o.desk || o).x, z: (o.desk || o).z + 1.5, l: 0 }); g.unstick(s)
      g.panel.open('craft', { tab: 'loom', recipe: 'cloth', times: 3 })
      ;(document.querySelector('#overlay [data-op="make"]') as HTMLElement).click()
      for (let i = 0; i < 300 && !g.crafts.on; i++) g.update(1 / 20)
      expect(g.crafts.on).toBe(true)
      const free = ([x, y]: At, what: string) => { expect([x > 18 && x < w - 14, y > 18 && y < h - 14, !(x > w - 56 && y < 56)], what + ' ' + w + ' at ' + [x, y].map(Math.round)).toEqual([true, true, true]) }
      const seen = new Set<string>()
      play(robot.good, 40, () => { const v = now()?.want; if (v?.how === 'swipe') { v.path.forEach((p: At) => free(p, 'swipe')); seen.add('swipe') } else if (v?.how === 'pull') { free(v.at, 'pull'); free([v.at[0], v.at[1] + v.long], 'pull to'); seen.add('pull') } const line = now()?.line || ''; expect(line.length).toBeLessThanOrEqual(48); return now()?.k.loom.q.row >= 6 })
      expect([...seen].sort()).toEqual(['pull', 'swipe'])
      g.crafts.close(); for (let i = 0; i < 40 && g.crafts.on; i++) g.crafts.frame(0.05)
    }
    expect(shouts).toEqual([])
  })
  it('leaves nothing behind when he comes ten times', () => {
    const alive = new Set<any>()
    const three: any[] = []
    for (let i = 0; i < 10; i++) {
      home(1 + (i % 3), { fiber: 12 }); labor.start(s, 'loom', 'cloth', 3); g.crafts.open('loom')
      now().scene.traverse((m: any) => { if (m.isMesh && m.material?.map && !m.geometry.userData.watched) { m.geometry.userData.watched = 1; alive.add(m.geometry); m.geometry.addEventListener('dispose', () => alive.delete(m.geometry)); for (const x of [m.material.map]) if (x.isCanvasTexture) { three.push(x); alive.add(x); x.addEventListener('dispose', () => alive.delete(x)) } } })
      play(robot.good, 6)
      g.crafts.close(); for (let j = 0; j < 40 && g.crafts.on; j++) g.crafts.frame(0.05)
    }
    expect(three.length).toBeGreaterThan(10)
    expect([...alive].filter((v) => v.isCanvasTexture).length).toBe(0)
  })
  it('the window shows every piece of the five sets, with what is missing for it', () => {
    home(1, { cloth: 4 })
    g.panel.open('craft', { tab: 'loom', recipe: 'mask' })
    const root = document.querySelector('#overlay')!, text = root.textContent || ''
    for (const id of Object.keys(sets.SETS)) { expect(text).toContain(sets.SETS[id].name); for (const k of sets.SETS[id].of) expect(root.querySelector('[data-op="recipe:' + k + '"]'), k).toBeTruthy() }
    expect(text).toMatch(/Сначала улучшите/)
    expect((root.querySelector('[data-op="make"]') as HTMLButtonElement).disabled).toBe(true)
  })
  it('boot and ear stand beside his protection, and move while he holds something over himself', () => {
    home(1, {}); for (const slot of sets.WORN) s.gear[slot] = null
    s.bag[0] = { k: 'platevest', n: 1, w: 50 }; s.bag[1] = { k: 'axe', n: 1, w: 50 }
    g.panel.open('bag')
    const signs = () => [...document.querySelectorAll('#overlay .price .cost')].map((e) => e.className.replace('cost', '').trim()), guard = () => document.querySelector('#overlay .guard')!.textContent
    expect([signs(), guard()]).toEqual([['', ''], '0%'])
    const cell = document.querySelector('#overlay [data-slot="bag:0"]')!, fire = (el: Element, type: string, x: number, y: number) => el.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y }), { pointerId: 4, pointerType: 'touch' }))
    fire(cell, 'pointerdown', 50, 50); fire(cell, 'pointermove', 80, 70); fire(cell, 'pointermove', 120, 90)
    expect(signs()).toEqual(['down bad try', 'up bad try'])
    expect(parseInt(guard()!)).toBeGreaterThan(20)
    fire(cell, 'pointercancel', 120, 90)
    expect([signs(), guard()]).toEqual([['', ''], '0%'])
    g.panel.close(true)
    // A whole set says what it gives.
    Object.assign(s.gear, Object.fromEntries(sets.WORN.map((slot: string, i: number) => [slot, { k: sets.SETS.scout.of[i], n: 1, w: 50 }])))
    g.panel.open('bag')
    expect(signs()).toEqual(['up good', 'down good'])
    const suite = () => document.querySelector('#overlay .suite')!
    expect(suite().textContent).toContain(sets.SETS.scout.gives)
    // Another jacket over it: the set would be broken, and its line fades as long as he holds it.
    const other = document.querySelector('#overlay [data-slot="bag:0"]')!
    fire(other, 'pointerdown', 50, 50); fire(other, 'pointermove', 80, 70); fire(other, 'pointermove', 120, 90)
    expect(suite().classList.contains('off')).toBe(true)
    fire(other, 'pointercancel', 120, 90)
    expect(suite().classList.contains('off')).toBe(false)
  })
  it('the dummy stands there from level two on, and changes its clothes', () => {
    home(1, {}); expect(g.world.dummy).toBeNull()
    home(2, {}); s.count['craft:hood'] = 1
    const go = (sec: number) => { for (let t = 0; t < sec; t += 0.05) g.world.settle(0.05) }, faces = () => g.world.dummy.g.children.map((m: any) => m.geometry.attributes.position.count / 3)
    go(1.5); expect(g.world.dummy.on).toEqual({ head: 'hood' })
    const few = faces()
    expect(few.length).toBe(2)
    for (const k of sets.SETS.army.of) s.count['craft:' + k] = 1
    go(1.5); expect(g.world.dummy.on).toEqual({ head: 'nvhelmet', body: 'platecarrier', legs: 'tacpants', feet: 'assault' })
    expect(faces()[1]).toBeGreaterThan(few[1] * 3)
    const [x, z] = AT.mannequin[1]
    expect(g.world.blocked(x, z, 0.1, 'hero')).toBeTruthy()
  })
})
