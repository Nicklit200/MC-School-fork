import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

// The same people in the real game: how somebody goes out through the gate, how long his bench is empty, how he comes home with what he has
// found and puts it down in the storehouse, and what the hero reads of it. Only the renderer is missing. The rules: severFolk.test.ts.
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
  class TextureLoader { constructor(private manager: any) {} load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() } }
  return { ...real, WebGLRenderer, TextureLoader }
})
// The house is drawn with pictures from a file, and nobody loads them here.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import * as works from '../../sever/works.js'
// @ts-ignore: plain JS game module
import * as forage from '../../sever/forage.js'
// @ts-ignore: plain JS game module
import { START, sync } from '../../sever/estate.js'
// @ts-ignore: plain JS game module
import { GATES } from '../../sever/plot.js'
// @ts-ignore: plain JS game module
import { FOLK, ITEMS } from '../../sever/data.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

type Goods = Record<string, number>
const ALL = Object.keys(FOLK), FULL = { house: 2, workshop: 3, tailor: 1, carpentry: 3, smeltery: 3, store: 3, garage: 3, kitchen: 2, farm: 3, fence: 1, mast: 0, mine: 0 }

describe('Sever people who go out and come home, in the game', () => {
  let g: any, s: any
  const DT = 1 / 20, $ = (q: string) => document.querySelector(q) as HTMLElement, text = (e: Element | null) => String(e?.textContent ?? '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim()
  const of = (k: string) => inv.sumOf(s.chest, k), him = (k = 'carpenter') => g.life.list.find((p: any) => p.k === k)
  const empty = () => g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
  const quiet = () => { $('#banner').className = ''; $('#toast').className = ''; document.querySelectorAll('.brought').forEach((e) => e.remove()) }
  // While all of them are away there is nothing to see: the clock runs faster.
  const run = (sec: number, each?: () => unknown, foes = false) => {
    const from = s.time
    for (let n = 0; n < sec / DT && s.time - from < sec; n++) {
      if (!foes) empty()
      quiet()
      Object.assign(s, { food: 90, water: 90, hp: 100 })
      if (s.village) s.village.hungry = 0
      if (g.life.list.length && g.life.list.every((p: any) => p.gone)) s.time += 0.9
      g.update(DT)
      g.animate(DT)
      if (each?.()) return s.time - from
    }
    return sec
  }
  const lay = (things: Goods) => { for (const [k, n] of Object.entries(things)) for (let r = n; r > 0;) { const m = Math.min(r, ITEMS[k].max || 1); s.chest.push(inv.make(k, m)); r -= m } stock.arrange(s) }
  const home = (who: string[], levels: Goods = {}, things: Goods = {}) => {
    if (g.panel.mode) g.panel.close(true)
    g.stick(0, 0)
    Object.assign(s, { zone: 0, wave: 0, raid: null, siege: false, follow: null, estate: { ...START, ...FULL, ...levels }, folk: Object.fromEntries(who.map((k) => [k, { x: 0, z: 0, rot: 0, t: -9999 }])), built: [], ruins: [], chest: [], orders: {}, keep: {}, town: { at: 1 }, trips: s.trips + 2 })
    delete s.village
    s.bag.fill(null)
    sync(s)
    lay({ can: 60, ...things })
    for (const w of who) s.count['part:' + w] = 1e9
    g.load()
    Object.assign(s, { x: 3.2, z: 13.5 })
    g.changed(true)
    quiet()
    empty()
  }
  const go = async (zone: number) => { g.travel(zone); for (let i = 0; i < 900 && (s.zone !== zone || g.paused); i++) await new Promise((r) => setTimeout(r, 10)); expect(s.zone).toBe(zone) }
  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    await (await import('../../sever/game.js')).ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
    if (g.panel.mode) g.panel.close(true)
    Object.assign(s, { step: 99, time: 9000 })
    Object.assign(s.count, { 'open:chest': 1, 'open:truck': 1, kill: 9, 'kill:home': 1, house: 1, 'once:gate': 1, 'once:roll': 1, 'once:food': 1, 'once:order': 1, 'equip:weapon': 1 })
  }, 60000)
  beforeEach(() => { s.roads = Object.fromEntries(Object.keys(g.ROADS).map((id) => [id, { v: 1, been: true, dead: g.ROADS[id].groups.flatMap((v: any) => Array.from({ length: v.n }, (_, i) => v.id + (i + 1))) }])) })

  // Between two of them the worker gets a moment to answer, or it is given up on a slow machine.
  afterEach(() => new Promise<void>((done) => { setTimeout(done) }))

  it('goes out through the gate with his axe, is away for a while, and comes home with logs that lie in the storehouse then', () => {
    home(['carpenter'], {}, { log: 12 })
    const p = him(), seen: string[] = [], way: [number, number][] = [], inside = (v: number) => Math.abs(v) < 17.6
    let crossed = 0, was = '', left = 0, shown = 0
    const had = () => of('log') + of('plank') + (works.dutyOf(s, 'carpenter').extra?.now?.took?.log || 0)
    expect(had()).toBe(12)
    const t = run(260, () => {
      const now = p.gone ? 'gone' : p.trip ? p.trip + ' ' + (p.carry || '') : ''
      if (now !== was) { seen.push(now); was = now }
      // His bench is empty from the first step to the last one.
      if (now) { expect([works.busyAt(s, 'carpenter'), p.at?.id === 'work']).toEqual([null, false]); left ||= s.time }
      if (!p.gone) { way.push([p.o.x, p.o.z]); shown = Math.max(shown, Object.entries(p.tools).filter(([k, m]: any) => /^(shoulder|logs)/.test(k) && m.visible).length) }
      // Over the line of the fence he goes only where a gate is.
      if (!p.gone && inside(p.o.x) && p.o.z > 17.7 && p.o.z < 18.3) { crossed++; expect(Math.min(...Object.values(GATES as Record<string, any>).map((q) => Math.abs(q.x - p.o.x) - q.w / 2))).toBeLessThan(0) }
      // As long as he is on his way nothing of it lies there.
      if (was && !/^$/.test(was)) expect(had()).toBe(12)
      return seen.includes('back logs_log_log_log') && !p.trip && !p.gone
    })
    expect(t).toBeLessThan(200)
    expect(seen.filter(Boolean)).toEqual(['out shoulder_axe', 'gone', 'back logs_log_log_log'])
    const out = s.time - left
    expect([crossed > 2, out > forage.AWAY - 8, out < forage.AWAY + 45, shown]).toEqual([true, true, true, 1])
    // He stands before the wood in the storehouse, and there it lies.
    expect([had(), works.outOf(s, 'carpenter')]).toEqual([17, null])
    const wood = g.world.store.spot('log')
    expect([Math.hypot(p.o.x - wood.x, p.o.z - wood.z) < 2.2, p.o.z < -11]).toEqual([true, true])
    // Nobody saw him jump.
    for (let i = 1; i < way.length; i++) if (Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]) > 0.4) expect(Math.max(way[i][1], way[i - 1][1])).toBeGreaterThan(19)
  }, 60000)

  it('stays at home while the dead stand at the fence, and whoever is out comes when they are gone', () => {
    home(['carpenter'])
    const p = him(), dead = { list: [{ n: 1, k: 'walker', v: 0 }], spots: [], doors: {} }
    s.siege = JSON.parse(JSON.stringify(dead))
    run(40)
    expect([p.trip || '', !!p.gone, works.outOf(s, 'carpenter')]).toEqual(['', false, null])
    s.siege = { list: [], spots: [], doors: {} }
    expect(run(60, () => p.trip === 'out')).toBeLessThan(59)
    // They come while he is still on his way to the gate: he turns around and goes on with his work.
    s.siege = JSON.parse(JSON.stringify(dead))
    run(1)
    expect([p.trip, !!p.gone, works.outOf(s, 'carpenter'), works.dutyOf(s, 'carpenter').walk]).toEqual(['', false, null, 0])
    s.siege = { list: [], spots: [], doors: {} }
    expect(run(90, () => p.gone)).toBeLessThan(89)
    s.siege = JSON.parse(JSON.stringify(dead))
    run(200)
    expect([p.gone, of('log')]).toEqual([true, 0])
    s.siege = { list: [], spots: [], doors: {} }
    expect(run(90, () => of('log') === 5)).toBeLessThan(60)
    expect(p.gone).toBe(false)
  }, 60000)

  it('runs home with it when the horde comes, and brings it to the storehouse afterwards', () => {
    home(['carpenter'])
    const p = him()
    run(220, () => p.trip === 'back' && p.at?.id === 'store' && p.o.z < 12)
    expect([p.trip, of('log')]).toEqual(['back', 0])
    s.wave = 1
    run(20, () => p.inside, true)
    expect([p.inside, of('log')]).toEqual([true, 0])
    run(30, undefined, true)
    expect(of('log')).toBe(0)
    s.wave = 0
    g.reserve.length = 0
    expect(run(60, () => of('log') === 5)).toBeLessThan(59)
  }, 60000)

  it('goes on from where he is when the yard is laid out anew around him', () => {
    home(['carpenter'], {}, { log: 12 })
    const on = (trip: string) => { const p = him(); return p.trip === trip && !p.off && !p.come && p.o.z > 6 && p.o.z < 12 }
    for (const trip of ['out', 'back']) {
      expect(run(200, () => on(trip))).toBeLessThan(199)
      const { x, z } = him().o, { load } = works.outOf(s, 'carpenter')
      g.relay()
      run(0.3)
      const p = him()
      expect([p.trip, p.gone, p.o.g.visible, Math.hypot(p.o.x - x, p.o.z - z) < 1, works.outOf(s, 'carpenter')?.load]).toEqual([trip, false, true, true, load])
      expect(Object.entries(p.tools).filter(([k, m]: any) => /^(shoulder|logs)/.test(k) && m.visible).map(([k]) => k.split('_')[0])).toEqual([trip === 'out' ? 'shoulder' : 'logs'])
    }
    const p = him()
    expect(run(60, () => !p.trip)).toBeLessThan(59)
    expect([of('log') + of('plank') + (works.dutyOf(s, 'carpenter').extra?.now?.took?.log || 0), works.dutyOf(s, 'carpenter').walk]).toEqual([17, 1])
  }, 60000)

  it('tells on the card what each of them has brought, one line for everybody', async () => {
    home(ALL, { mine: 1 }, { log: 60, iron: 20, coal: 20 })
    s.count['get:titan'] = 1
    run(3)
    await go(1)
    for (let t = 0; t < 420; t += 2) { s.time += 2; if (s.village) s.village.hungry = 0; works.work(s) }
    await go(0)
    const lines = [...document.querySelectorAll('.brought .deeds li')]
    expect(lines.map((e) => text(e.querySelector('b'))).sort()).toEqual(['Галина', 'Егор', 'Михалыч', 'Семён', 'Тимур'])
    const names = (who: string) => [...lines.find((e) => text(e).startsWith(who))!.querySelectorAll('[aria-label]')].map((v) => v.getAttribute('aria-label')!).join('; ')
    expect([names('Егор'), names('Тимур')]).toEqual([expect.stringMatching(/сосновое бревно, \d/), expect.stringMatching(/железная руда, \d/)])
    expect(document.querySelectorAll('.brought .deeds li .art').length).toBeGreaterThan(8)
    quiet()
  }, 60000)

  it('says it himself once when it begins, as soon as the hero sees him', () => {
    home(['carpenter'], { carpentry: 2 }, { log: 60 })
    delete s.count['self:carpenter']
    const p = him(), said = vi.spyOn(g.bubble, 'say'), heard = () => said.mock.calls.map((c: any[]) => c[1]).filter((v: any) => forage.BEGINS.carpenter.includes(v))
    Object.assign(s, { x: 15, z: 15 })
    run(12)
    expect(heard()).toEqual([])
    run(30, () => { Object.assign(s, { x: p.o.x + 2.5, z: p.o.z + 1 }); return heard().length })
    run(20)
    expect([heard(), s.count['self:carpenter']]).toEqual([[forage.BEGINS.carpenter[0]], 1])
    s.estate.carpentry = 3
    run(40, () => { if (!p.gone) Object.assign(s, { x: p.o.x + 2.5, z: p.o.z + 1 }); return heard().length > 1 })
    expect(heard()).toEqual(forage.BEGINS.carpenter)
    said.mockRestore()
  }, 60000)

  it('says as well what he needs when there is nothing to begin with, and the windows say it in pictures', () => {
    home(['carpenter'], { carpentry: 2 }, { log: 9 })
    delete s.count['self:carpenter']
    s.count['get:log'] = 9
    const p = him(), said = vi.spyOn(g.bubble, 'say'), heard = () => said.mock.calls.map((c: any[]) => c[1]).filter((v: any) => forage.BEGINS.carpenter.includes(v) || /Мне бы|Нужно:/.test(v))
    run(60, () => { Object.assign(s, { x: p.o.x + 1.5, z: p.o.z + 1 }) })
    expect(heard()).toEqual([forage.BEGINS.carpenter[0], 'Стою. Мне бы: сосновое бревно'])
    said.mockRestore()
    g.panel.open('craft', { tab: 'saw', recipe: 'plank' })
    expect([text($('.queue p')), !!$('.queue p .miss .art')]).toEqual(['ЕгорЖдёт:', true])
    g.panel.open('village')
    ;($('[data-op="town:page:work"]') as HTMLButtonElement).click()
    expect([text($('.works li .has')), !!$('.works li .has .art'), $('.works li button').className]).toEqual(['Ждёт материалСосновое бревно', true, 'free'])
    g.panel.close()
    lay({ log: 40 })
    expect(run(40, () => of('plank') > 1)).toBeLessThan(39)
  }, 60000)

  it('leaves room for him in the windows: who is out, what he keeps ready, and that an order calls him home', () => {
    home(['carpenter'], {}, { log: 40, birchlog: 20 })
    const p = him()
    run(60, () => p.gone)
    const page = () => { g.panel.open('village'); ($('[data-op="town:page:work"]') as HTMLButtonElement).click(); return text($('.works li')) }
    expect(page()).toMatch(/^Егор, плотник ?Ушёл за брёвнами ?Скоро вернётся ?Находки отнесёт на склад$/)
    g.panel.open('craft', { tab: 'sawmill', recipe: 'plank' })
    expect([text($('.queue p')), text($('.card.on .keeps')), text($('.keep'))]).toEqual(['ЕгорУшёл за брёвнами', '60', '60держит'])
    expect(works.label(s, 'sawmill')).toBe('Лесопилка: Егор ушёл за брёвнами')
    ;($('[data-op="order:keep"]') as HTMLButtonElement).click()
    expect([s.keep, $('.card.on .keeps')]).toEqual([{ plank: 0 }, null])
    ;($('[data-op="order:keep"]') as HTMLButtonElement).click()
    expect([s.keep.plank, text($('.keep'))]).toEqual([60, '60держит'])
    ;($('[data-op="order:put"]') as HTMLButtonElement).click()
    expect(works.outOf(s, 'carpenter').till - s.time).toBeLessThanOrEqual(forage.HOME)
    expect($('#overlay').textContent).not.toMatch(/[–—]|undefined|NaN/)
    // With an order it says how far he is with that.
    expect(page()).toMatch(/^Егор, плотник ?Ушёл за брёвнами.*0 \/ 1/)
    g.panel.close()
    run(60, () => !works.outOf(s, 'carpenter'))
    expect(works.outOf(s, 'carpenter')).toBeNull()
  }, 60000)
})
