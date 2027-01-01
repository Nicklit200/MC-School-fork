import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game modules
import * as inv from '../../sever/inventory.js'
// @ts-ignore
import { ROADS, RUNS, cleared, clearedAt, finishRun, foesOf, isClear, percent, progressOf, startRun, total, drop } from '../../sever/roads.js'
// @ts-ignore
import { bar, how, saying, shade } from '../../sever/clearing.js'

vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })
// The real game with a renderer of paper, as in severPlay.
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
  // The loop of the game waits in "frame": only the tests let it go on.
  window.requestAnimationFrame = (f) => { Object.assign(globalThis, { frame: f }); return 0 }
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

const everybody = (road: any): string[] => road.groups.flatMap(foesOf)
// A game in which so many of this road are gone already.
const gone = (id: string, n: number, o: object = {}) => ({ roads: { [id]: { v: 2, of: total(ROADS[id]), dead: everybody(ROADS[id]).slice(0, n), been: n > 0 } }, ...o }) as any

describe('Sever: how far a road is cleared', () => {
  it('is nothing only as long as nobody has been killed there, and all of it only when it is free', () => {
    for (const road of RUNS as any[]) {
      const all = total(road), list = Array.from({ length: all + 1 }, (_, n) => cleared(gone(road.id, n), road))
      expect([list[0], list[1] >= 1, list[all - 1] <= 99, list[all]], road.id).toEqual([0, true, true, 100])
      // It never goes back, and every number is a whole one.
      for (let n = 1; n <= all; n++) { expect(list[n], road.id + n).toBeGreaterThanOrEqual(list[n - 1]); expect(Number.isInteger(list[n])).toBe(true); expect(list[n] === 100).toBe(isClear(gone(road.id, n), road)) }
      // With those he has got on the way it is what he will have when he arrives.
      expect([cleared(gone(road.id, 3), road, 4), cleared(gone(road.id, 3), road, 999)], road.id).toEqual([list[7], 100])
    }
    expect([percent(1, 1000), percent(999, 1000), percent(0, 5), percent(5, 5), percent(6, 16)]).toEqual([1, 99, 0, 100, 38])
  })

  it('and the same around each of its landmarks', () => {
    expect([clearedAt(gone('bor', 0), ROADS.bor), clearedAt(gone('bor', 6), ROADS.bor), clearedAt(gone('bor', 16), ROADS.bor)]).toEqual([[0, 0, 0, 0], [100, 50, 0, 0], [100, 100, 100, 100]])
  })

  it('goes with him when he arrives, once, and not at all when he does not', () => {
    const s = gone('bor', 6), run = startRun(s, ROADS.bor, false, 5)
    run.killed.push('a', 'b', 'c')
    expect(finishRun(s, run)).toBeNull()
    expect(cleared(s, ROADS.bor)).toBe(38)
    run.state = 'lost'
    expect([finishRun(s, run), cleared(s, ROADS.bor)]).toEqual([null, 38])
    run.state = 'done'
    const end = finishRun(s, run)
    expect([end.was, end.now, end.killed, end.freed, cleared(s, ROADS.bor)]).toEqual([38, 56, 3, false, 56])
    expect(finishRun(s, run)).toBe(end)
    const last = startRun(s, ROADS.bor, true, 6)
    last.killed.push(...Array.from({ length: 30 }, (_, i) => 'x' + i))
    last.state = 'done'
    expect(finishRun(s, last)).toMatchObject({ was: 56, now: 100, killed: 7, freed: true })
  })

  it('stays the same share in a game from before the crowds were as large as now, and damaged ones do no harm', () => {
    const old = { roads: { depot: { v: 1, of: 26, dead: everybody(ROADS.depot).slice(0, 13) } } } as any
    expect(cleared(old, ROADS.depot)).toBe(50)
    expect(total(ROADS.depot)).toBe(44)
    for (const roads of [undefined, null, [], 'x', { bor: null }, { bor: { dead: 'x' } }, { bor: { dead: [1, null, 'fence1', 'fence1', 'nobody'] } }]) expect(cleared({ roads } as any, ROADS.bor)).toBe(JSON.stringify(roads)?.includes('fence1') ? 6 : 0)
    // The same through the whole of an old game.
    const s = inv.restore(JSON.stringify({ ...inv.fresh(), roads: { bor: { of: 24, dead: ['fence1', 'fence2', 'fence3', 'fence4', 'fence5', 'fence6'] } } }), null) as any
    expect([cleared(s, ROADS.bor), progressOf(s, ROADS.bor).of]).toEqual([25, 16])
  })

  it('is what a task about a road tells as well, all others count as before', () => {
    const s = Object.assign(inv.fresh(), gone('bor', 3)) as any, road = { key: 'clear:bor', n: 16 }
    s.count['get:log'] = 2
    expect([inv.howFar(s, road), inv.howFar(s, road, ' / '), inv.howFar(s, { key: 'get:log', n: 3 }), inv.howFar(s, { key: 'get:log', n: 3 }, ' / '), inv.howFar(s, { key: 'house', n: 1 })]).toEqual(['19%', '19%', '2/3', '2 / 3', ''])
    // Long done, and since then the fog has brought them all back.
    expect(inv.howFar(s, road, ' / ', 16)).toBe('100%')
    // What counts for the story is still the number of those who are gone.
    expect([inv.progress(s, road), inv.progress(Object.assign(s, gone('bor', 16)), road)]).toEqual([3, 16])
  })
})

describe('Sever: the words for it', () => {
  it('one bar and one line, with a colour that says the same', () => {
    expect([saying(0), saying(38), saying(100), shade(5), shade(50), shade(90)]).toEqual(['Трасса зачищена на 0%', 'Трасса зачищена на 38%', 'Трасса свободна', 'low', 'mid', ''])
    const box = document.createElement('div')
    box.innerHTML = bar(38)
    expect([box.textContent, box.querySelector('i')!.style.width, box.querySelector('p')!.className]).toEqual(['Трасса зачищена на 38%', '38%', 'cleared'])
    box.innerHTML = bar(100)
    expect([box.textContent, box.querySelector('p')!.className, !!box.querySelector('svg')]).toEqual(['Трасса свободна', 'cleared free', true])
  })

  it('and what helps, by what he goes on and by what he has in his hands', () => {
    const all = ['', 'bike', 'moto', 'grom'].flatMap((on) => [true, false].flatMap((gun) => [true, false].flatMap((spare) => [true, false].flatMap((ram) => [true, false].map((first) => how({ on, gun, spare, ram, first }))))))
    expect(how({ gun: true })).toBe('Стреляйте и добегите: убитые не вернутся')
    expect(how({ on: 'bike', gun: true })).toMatch(/доезжайте/)
    // On foot and on the bicycle nothing kills but shots: without a gun he is told so, and where one is to be had.
    expect([how({ spare: true }), how({ on: 'bike', spare: true }), how({})]).toEqual(['Возьмите огнестрел: зачищают выстрелами', 'Возьмите огнестрел: зачищают выстрелами', 'Зачищают выстрелами. Соберите самопал'])
    // The very first way is meant for empty hands: he has nothing to make a gun of yet.
    expect([how({ first: true }), how({ first: true, spare: true }), how({ first: true, gun: true })]).toEqual(['Зачищают выстрелами. Пока просто бегите', 'Возьмите огнестрел: зачищают выстрелами', 'Стреляйте и добегите: убитые не вернутся'])
    // Whoever sits in the car does not shoot, and on the motorcycle he need not.
    expect([how({ on: 'grom', gun: true }), how({ on: 'grom', ram: true }), how({ on: 'moto' })]).toEqual(['Давите мелких и доезжайте: не вернутся', 'Давите всех и доезжайте: не вернутся', 'Сбивайте мелких и доезжайте: не вернутся'])
    // One short line each, on the narrowest phone as well, and nothing that depends on who the hero is.
    for (const t of all) { expect(t.length, t).toBeLessThanOrEqual(42); expect(t).not.toMatch(/живым|живой|—|осталось/) }
  })
})

describe('Sever: a road in percent, in the game', () => {
  let g: any, s: any
  const DT = 1 / 30, $ = (q: string) => document.querySelector(q) as HTMLElement, text = (q: string) => $(q)?.textContent ?? null
  const until = async (fine: () => boolean) => { for (let i = 0; i < 900 && !fine(); i++) await new Promise((go) => setTimeout(go, 10)); expect(fine()).toBe(true) }
  const setOut = async (to: number) => { g.leave(to); await until(() => !!g.runner && !document.querySelector('#fade')!.className) }
  const pack = (place: number) => { if (g.panel.mode) g.panel.close(true); g.panel.open('map', { place }); $('[data-op="go"]').click() }
  const kill = (n: number) => { const { run } = g.runner; for (let i = 0; i < n; i++) drop(run, { id: 't' + i, z: 0 }) }

  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const play = await import('../../sever/game.js')
    await play.ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  }, 60000)
  beforeEach(async () => {
    if (g.runner) g.runner.end(false, 'quit')
    if (g.panel.mode) g.panel.close(true)
    delete s.due
    Object.assign(s, { zone: 0, x: -4, z: -1, l: 0, hp: 100, food: 100, water: 100, step: 99, base: {}, wave: 0, buff: null, track: 'main', folk: {}, riding: '', chest: Array(15).fill(null), ...gone('bor', 6) })
    s.bag.fill(null); s.built.length = 0
    s.cycle.out = false
    Object.assign(s.count, { 'open:chest': 1, 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:gate': 1 })
    s.gear = { weapon: inv.make('bat'), gun: inv.make('pistol'), knife: inv.make('knife'), back: null, quick: inv.make('bandage', 2), head: null, body: null, legs: null, feet: null }
    g.load()
    g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
    await until(() => !g.paused)
  })

  it('stands on the page where he gets ready, with what helps, until it is free', () => {
    const says = () => [text('.leave .cleared'), text('.leave .how'), text('.leave .lack')]
    pack(1)
    expect(says()).toEqual(['Трасса зачищена на 38%', 'Стреляйте и добегите: убитые не вернутся', 'Всё нужное с вами'])
    expect([$('.leave .cleared i').style.width, $('.leave .cleared').dataset.k]).toEqual(['38%', 'mid'])
    // Nothing on it tells how many there are.
    expect($('.leave').textContent).not.toMatch(/осталось|из 16|\b10\b/)
    s.gear.gun = null
    pack(1)
    expect(says()).toEqual(['Трасса зачищена на 38%', 'Зачищают выстрелами. Соберите самопал', 'Огнестрела нет: в тумане только уклоняться'])
    delete s.count['once:gate']
    pack(1)
    expect(says()[1]).toBe('Зачищают выстрелами. Пока просто бегите')
    s.count['once:gate'] = 1
    s.chest[0] = inv.make('pistol')
    pack(1)
    expect(says()[1]).toBe('Возьмите огнестрел: зачищают выстрелами')
    Object.assign(s, gone('bor', 0))
    pack(1)
    expect(says()[0]).toBe('Трасса зачищена на 0%')
    Object.assign(s, gone('bor', 16))
    pack(1)
    expect([...says(), text('.leave h1 + p')]).toEqual(['Трасса свободна', null, says()[2], 'Пешком'])
  })

  it('and on the page before the way back, out there', async () => {
    s.zone = 1
    g.load(true)
    pack(0)
    expect([text('.leave .cleared'), text('.leave .how')]).toEqual(['Трасса зачищена на 38%', 'Стреляйте и добегите: убитые не вернутся'])
  })

  it('is no number on the way: he sees it when he has arrived, and it grows from where it stood', async () => {
    await setOut(1)
    g.runner.frame(DT)
    const told = () => { g.runner.frame(DT); return document.querySelector('#run')!.textContent!.match(/%|[Зз]ачищен/) }
    expect(told()).toBe(null)
    kill(1)
    expect(told()).toBe(null)
    kill(4)
    expect(told()).toBe(null)
    Object.assign(g.runner.run, { m: ROADS.bor.length - 1, mercy: 99 })
    for (let i = 0; i < 60 && !g.runner.over; i++) g.runner.frame(DT)
    // The card begins where it stood before, and the bar grows from there.
    const card = () => [text('#run .slip .cleared'), $('#run .slip .cleared i').style.width]
    expect(card()).toEqual(['Трасса зачищена на 38%', '38%'])
    const seen = new Set<string>()
    for (let i = 0; i < 60; i++) { g.runner.frame(DT); seen.add(card()[1]!) }
    expect([card(), seen.size > 8]).toEqual([['Трасса зачищена на 69%', '69%'], true])
    // Nothing else stands there: where he is, how far the road is, and the way on.
    expect([text('#run .slip'), cleared(s, ROADS.bor)]).toEqual([text('#run .slip h1') + 'Трасса зачищена на 69%Дальше', 69])
    g.runner.act('next')
    await until(() => s.zone === 1 && !g.paused)
  })

  it('he hears at once that it is done, the run goes on to its end, and the card says what is open now', async () => {
    await setOut(1)
    kill(12)
    g.runner.frame(DT)
    expect([g.runner.run.free, g.runner.over, /Дорога зачищена/.test(text('#run')!)]).toEqual([true, false, true])
    Object.assign(g.runner.run, { m: ROADS.bor.length - 1, mercy: 99 })
    for (let i = 0; i < 120; i++) g.runner.frame(DT)
    expect([text('#run .slip .cleared'), /^Открылось: Ржавый карьер/.test([...document.querySelectorAll('#run .slip p')].at(-1)!.textContent!), !!$('#run .slip .cleared svg')]).toEqual(['Трасса свободна', true, true])
    g.runner.act('next')
    await until(() => s.zone === 1 && !g.paused)
  })

  it('is what the list of tasks, the journal and the line under the task say', () => {
    const at = g.STEPS.findIndex((v: any) => v.tasks[0].key === 'clear:bor')
    Object.assign(s, { step: at, base: {} })
    g.update(DT); g.hud()
    expect([text('#quest em'), /16/.test(text('#quest')!)]).toEqual(['38%', false])
    g.panel.open('journal')
    expect([...document.querySelectorAll('.story li')].map((e) => e.textContent).find((t) => t!.startsWith('Очистить дорогу'))).toBe('Очистить дорогу до Соснового бора38%')
    g.panel.close(true)
    // He is after something in the quarry, and the road to the wood is not free yet.
    Object.assign(s, { step: at + 1 })
    s.bag[0] = inv.make('pick')
    g.update(DT); g.hud()
    expect([...document.querySelectorAll('#quest .hint')].map((e) => e.textContent)).toContain('Сначала очистить дорогу до бора: 38%')
  })
})
