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
import { doing } from '../../sever/settle.js'
// @ts-ignore: plain JS game module
import { FOLK, ITEMS } from '../../sever/data.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

type Goods = Record<string, number>
const ALL = Object.keys(FOLK), FULL = { house: 2, workshop: 3, tailor: 1, carpentry: 3, smeltery: 3, store: 3, garage: 3, kitchen: 2, farm: 3, fence: 1, mine: 0 }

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
    Object.assign(s, { zone: 0, siege: false, follow: null, estate: { ...START, ...FULL, ...levels }, folk: Object.fromEntries(who.map((k) => [k, { x: 0, z: 0, rot: 0, t: -9999 }])), built: [], ruins: [], chest: [], orders: {}, keep: {}, town: { at: 1 }, trips: s.trips + 2 })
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
  const wood = () => of('log') + of('plank') + (works.dutyOf(s, 'carpenter').extra?.now?.took?.log || 0) + works.jobsOf(s, 'carpenter').reduce((a: number, q: any) => a + (q.now?.took?.log || 0), 0)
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

  it('turns around for an order as long as he has not been away yet, in the yard and on the grass outside, and goes when he is through with it', () => {
    for (const where of ['bench', 'yard', 'grass']) {
      home(['carpenter'], {}, { log: 40 })
      const p = him()
      // By the rules he is out already, and he has not taken a step yet. What the people do is counted every two seconds, so he may have to wait for his first work.
      if (where === 'bench') { expect(run(5, () => s.orders.carpenter)).toBeLessThan(5); s.orders.carpenter.next = s.time; works.work(s); expect([p.trip || '', !!works.outOf(s, 'carpenter')]).toEqual(['', true]) }
      else expect(run(60, () => (where === 'yard' ? p.trip === 'out' && !p.off && p.o.z > 4 : p.off && p.o.z > 20.5)), where).toBeLessThan(59)
      const had = wood()
      let last = [p.o.x, p.o.z], most = 0
      g.panel.open('craft', { tab: 'sawmill', recipe: 'plank' })
      ;($('[data-op="order:put"]') as HTMLButtonElement).click()
      g.panel.close()
      expect([p.trip, works.outOf(s, 'carpenter'), works.dutyOf(s, 'carpenter').walk], where).toEqual(['', null, 0])
      // He walks back on his own feet, and nothing has come of it.
      const t = run(60, () => { most = Math.max(most, Math.hypot(p.o.x - last[0], p.o.z - last[1])); last = [p.o.x, p.o.z]; return !works.jobsOf(s, 'carpenter').length && p.o.z < 17 })
      expect([t < 59, most < 0.3, wood() - had, p.trip, p.gone], where).toEqual([true, true, 0, '', undefined])
      expect(run(60, () => p.trip === 'out'), where).toBeLessThan(59)
    }
  }, 60000)

  it('does not run away as long as the hero stands in his window, and begins with an order at once when he is in the yard with what he has found', () => {
    home(['carpenter'], {}, { log: 40 })
    const look = (sec: number, until?: () => unknown) => { const from = s.time; for (let t = 0; t < sec && !until?.(); t += DT) g.panel.tick(DT); return s.time - from }
    run(4)
    const had = wood()
    g.panel.open('craft', { tab: 'sawmill', recipe: 'plank' })
    expect([look(60) > 55, of('plank') > 15, works.outOf(s, 'carpenter'), him().trip || '', wood()]).toEqual([true, true, null, '', had])
    g.panel.close()
    expect(run(40, () => him().trip === 'out')).toBeLessThan(39)
    expect(run(200, () => him().trip === 'back' && him().at?.id === 'store' && him().o.z < 14)).toBeLessThan(199)
    g.panel.open('craft', { tab: 'sawmill', recipe: 'plank' })
    expect(text($('.queue p'))).toBe('ЕгорУже во дворе')
    ;($('[data-op="order:put"]') as HTMLButtonElement).click()
    expect([wood(), works.outOf(s, 'carpenter')]).toEqual([had + 5, null])
    expect(look(20, () => !works.jobsOf(s, 'carpenter').length)).toBeLessThan(6)
    g.panel.close()
    // He still carries them in, and they do not lie there twice.
    const p = him()
    run(1)
    expect([p.trip, p.at?.id, p.carry]).toEqual(['back', 'store', 'logs_log_log_log'])
    expect(run(60, () => !p.trip)).toBeLessThan(59)
    expect([wood(), p.o.z < -11]).toEqual([had + 5, true])
    // When he is away he comes home for it, also as long as the hero stays in the window and waits.
    expect(run(300, () => him().gone)).toBeLessThan(299)
    const sum = wood()
    g.panel.open('craft', { tab: 'sawmill', recipe: 'plank' })
    expect([text($('.queue p')), look(5)]).toEqual(['ЕгорУшёл за брёвнами', 0])
    ;($('[data-op="order:put"]') as HTMLButtonElement).click()
    expect(text($('.queue p'))).toBe('ЕгорИдёт домой')
    expect(look(60, () => !works.jobsOf(s, 'carpenter').length)).toBeLessThan(forage.HOME + 6)
    g.panel.close()
    expect(run(60, () => !him().gone && !him().come && him().at?.id === 'work')).toBeLessThan(59)
    expect(wood() + of('birchlog') + of('birchplank') - sum).toBe(6)
  }, 60000)

  it('is not told as if it lay there when the storehouse is full by the time he puts it down', () => {
    const read = () => [...document.querySelectorAll('#floats > span')].map(text).filter((t) => /бревно|Склад/.test(t))
    for (const [full, line] of [[false, '+5 Сосновое бревно'], [true, 'Склад полон']] as [boolean, string][]) {
      home(['carpenter'], {}, { log: 10 })
      expect(run(220, () => him().trip === 'back' && him().at?.id === 'store' && him().o.z < 12)).toBeLessThan(219)
      if (full) lay({ stone: 20 * (stock.room(s) - stock.used(s)) })
      for (const [i, o] of s.chest.entries()) if (full && o?.k === 'log') s.chest[i] = inv.make('stone', 20)
      Object.assign(s, { x: 1.5, z: -12.6 })
      const seen = new Set<string>()
      run(60, () => { read().forEach((t) => seen.add(t)); return !him().trip && seen.size })
      expect([full, [...seen]]).toEqual([full, [line]])
    }
  }, 60000)

  it('comes home with it before the eyes of the hero, also when something else was before them at the time', () => {
    home(['carpenter'], {}, { log: 10 })
    const p = him()
    expect(run(120, () => p.gone)).toBeLessThan(119)
    // Two minutes at the saw himself, or in the window of somebody else: the clock goes on, and nobody walks.
    for (let t = 0; t < 130; t += 1) { s.time += 1; works.work(s) }
    expect([wood(), p.gone]).toEqual([10, true])
    const seen: string[] = []
    expect(run(60, () => { if (p.carry && seen.at(-1) !== p.carry) seen.push(p.carry); return !p.gone && !p.trip && !p.come })).toBeLessThan(40)
    expect([seen, wood(), works.outOf(s, 'carpenter')]).toEqual([['logs_log_log_log'], 15, null])
  }, 60000)

  it('stays at home as long as one of them is loose in the yard, and what he would have found does not come by itself', () => {
    home(['carpenter'], {}, { log: 12 })
    const p = him(), had = wood()
    Object.assign(s, { x: -3, z: -8 })
    g.spawn('walker', 4, 9, { alert: true })
    let most = 0, away = 0
    run(260, () => { for (const f of g.foes) Object.assign(f, { x: 4, z: 9, alert: true, hp: 99 }); most = Math.max(most, wood()); away += +!!p.gone; return false }, true)
    expect([p.inside, most - had, away, works.outOf(s, 'carpenter'), works.dutyOf(s, 'carpenter').walk]).toEqual([true, 0, 0, null, 0])
    empty()
    expect(run(90, () => p.gone)).toBeLessThan(89)
  }, 60000)

  it('gets up from beside the hero when it is time to go, and nobody who is on his way sits down with him', () => {
    for (const from of ['home', 'back']) {
      home(['carpenter'], {}, { log: 11 })
      const p = him(), seat = g.world.place.W.seats.find((q: any) => !q.l && q.kind === 'sofa')
      // He is on his way home with the logs when the hero sits down.
      if (from === 'back') expect(run(220, () => p.trip === 'back' && p.at?.id === 'store')).toBeLessThan(219)
      Object.assign(s, { x: seat.x + Math.sin(seat.dir) * 0.7, z: seat.z + Math.cos(seat.dir) * 0.7 })
      g.sitting.sit(seat)
      let sat = 0, late = 0, lost = 0, told = ''
      const t = run(420, () => {
        const out = works.outOf(s, 'carpenter')
        if (p.seat) { sat += DT; if (!out) told = doing(s, 'carpenter', p) }
        if (p.seat && out) late += DT
        if (p.trip && (p.seat || p.at?.id === 'company')) lost++
        // From home he goes twice. With the logs on his shoulder he comes and sits down when they lie in the storehouse.
        return from === 'home' ? works.dutyOf(s, 'carpenter').walk > 1 && p.gone : sat > 10
      })
      expect([t < 419, sat > 10, late < 6, lost, g.sitting.sits, told], from + ' ' + [t, sat, late, lost].join()).toEqual([true, true, true, 0, true, 'Сидит рядом с вами'])
      // Everything he has brought he has carried home himself.
      expect(wood() - 11, from).toBe(5)
      g.sitting.drop()
    }
  }, 60000)

  it('loses nothing of it when the hero drives off, dies out there, or begins the game anew while somebody is on his way', async () => {
    home(['carpenter'], {}, { log: 10 })
    const back = () => { const p = him(); return p.trip === 'back' && p.at?.id === 'store' && p.o.z < 12 }, pass = (sec: number) => { for (let t = 0; t < sec; t += 2) { s.time += 2; works.work(s) } }
    expect(run(220, back)).toBeLessThan(219)
    expect(wood()).toBe(10)
    await go(1)
    pass(30)
    expect([wood(), works.dutyOf(s, 'carpenter').found]).toEqual([15, { log: 5 }])
    await go(0)
    expect([...document.querySelectorAll('.brought .deeds li')].map(text).join()).toMatch(/Егор/)
    quiet()
    // He is out again, and the hero falls out there.
    await go(1)
    pass(forage.STAY)
    expect(works.outOf(s, 'carpenter').load).toEqual([['log', 4], ['birchlog', 2]])
    g.hurtHero(900)
    expect(s.zone).toBe(0)
    ;([...document.querySelectorAll('#overlay button')].find((e) => /Домой/.test(text(e))) as HTMLButtonElement).click()
    for (let i = 0; i < 200 && g.paused; i++) await new Promise((r) => setTimeout(r, 10))
    expect([him().gone, works.outOf(s, 'carpenter').load.length, wood()]).toEqual([true, 2, 15])
    expect(run(200, back)).toBeLessThan(199)
    // The page is loaded anew in this moment: it lies there, and he comes home.
    const next = inv.restore(JSON.stringify(s), null) as any
    expect(next.orders.carpenter.out.load).toEqual([['log', 4], ['birchlog', 2]])
    s.orders = next.orders
    g.load()
    expect(run(120, () => !him().gone && !him().come && !him().trip && !works.outOf(s, 'carpenter'))).toBeLessThan(119)
    expect([wood(), of('birchlog') + of('birchplank')]).toEqual([19, 2])
  }, 60000)

  it('takes the way through the gate again after a fight that has called him from the grass outside, and brings what he has', () => {
    for (const on of ['off', 'come']) {
      home(['gunsmith'], { fence: 0 }, { log: 40 })
      const p = him('gunsmith')
      expect(run(260, () => (on === 'off' ? p.off && p.o.z > 20.3 : p.come && p.o.z < 21.5)), on).toBeLessThan(259)
      const { load } = works.outOf(s, 'gunsmith')
      s.siege = { list: [1, 2, 3].map((n) => ({ n, k: 'walker', v: 0 })), spots: [], doors: {}, no: 3, heat: 0, more: 0 }
      Object.assign(s, { x: 0, z: 8 })
      g.siege.enter()
      expect(run(5, () => p.guard, true), on).toBeLessThan(5)
      expect([p.off, p.come, p.carry], on).toEqual([null, null, null])
      for (const f of [...g.foes]) { f.hp = 0; g.kill(f) }
      run(4, undefined, true)
      s.siege = { list: [], spots: [], doors: {} }
      // Off the paths he walks outside only. Who had not been away yet sets out anew, and who was home already brings it.
      expect(run(200, () => { if (p.off || p.come) expect(p.o.z, on).toBeGreaterThan(18); return on === 'off' ? p.gone : !works.outOf(s, 'gunsmith') && !p.trip && !p.come }), on).toBeLessThan(199)
      for (const [k, n] of load) expect([on, k, of(k)]).toEqual([on, k, on === 'off' ? 0 : n])
    }
  }, 60000)

  it('runs home with it when one of the dead is in the yard, and brings it to the storehouse afterwards', () => {
    home(['carpenter'])
    const p = him()
    run(220, () => p.trip === 'back' && p.at?.id === 'store' && p.o.z < 12)
    expect([p.trip, of('log')]).toEqual(['back', 0])
    g.spawn('walker', -9, 15, { alert: true, stun: 99 })
    run(20, () => p.inside, true)
    expect([p.inside, of('log')]).toEqual([true, 0])
    run(30, undefined, true)
    expect(of('log')).toBe(0)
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
    // Somebody who waits for something says so in the same line: then there are fewer pictures before it, and it stays within the card.
    for (const k of ['iron', 'log']) for (const [i, o] of s.chest.entries()) if (o?.k === k) s.chest[i] = null
    works.order(s, 'ingot', 40)
    // He waits at home for it this time.
    Object.assign(s.orders.smelter, { out: undefined, next: 1e12 })
    await go(1)
    for (let t = 0; t < 420; t += 2) { s.time += 2; if (s.village) s.village.hungry = 0; for (const [i, o] of s.chest.entries()) if (o?.k === 'log') s.chest[i] = null; works.work(s) }
    await go(0)
    const his = [...document.querySelectorAll('.brought .deeds.full li')].find((e) => text(e).startsWith('Тимур'))!
    expect([his.querySelector('.lack')?.textContent, his.querySelectorAll('.art').length <= 4, his.lastElementChild!.lastElementChild!.getAttribute('aria-label')]).toEqual(['нет', true, expect.stringMatching(/^сосновое бревно, /)])
    quiet()
  }, 60000)

  it('says it himself once when it begins, as soon as the hero sees him', () => {
    home(['carpenter'], { carpentry: 2 }, { log: 60 })
    for (const k of ['self:', 'goes:']) delete s.count[k + 'carpenter']
    const p = him(), said = vi.spyOn(g.bubble, 'say'), heard = () => said.mock.calls.map((c: any[]) => c[1]).filter((v: any) => forage.BEGINS.carpenter.includes(v))
    Object.assign(s, { x: 15, z: 15 })
    run(12)
    expect(heard()).toEqual([])
    run(30, () => { Object.assign(s, { x: p.o.x + 2.5, z: p.o.z + 1 }); return heard().length })
    run(20)
    expect([heard(), s.count['self:carpenter']]).toEqual([[forage.BEGINS.carpenter[0]], 1])
    s.estate.carpentry = 3
    run(40, () => { if (!p.gone) Object.assign(s, { x: p.o.x + 2.5, z: p.o.z + 1 }); return heard().length > 1 })
    expect([heard(), s.count['goes:carpenter']]).toEqual([forage.BEGINS.carpenter, 1])
    said.mockRestore()
  }, 60000)

  it('says as well what he needs when there is nothing to begin with, and the windows say it in pictures', () => {
    // With nine logs on the shelf he says why he does not take them: otherwise nobody would understand what he is waiting for.
    for (const [log, line, about] of [[0, 'Стою. Мне бы: сосновое бревно', 'Сосновое бревно'], [9, 'Последнее не беру. Нужно ещё: сосновое бревно', 'Последнее оставляет вам']] as [number, string, string][]) {
      home(['carpenter'], { carpentry: 2 }, { log })
      for (const k of ['self:', 'goes:']) delete s.count[k + 'carpenter']
      s.count['get:log'] = 9
      const p = him(), said = vi.spyOn(g.bubble, 'say'), heard = () => said.mock.calls.map((c: any[]) => c[1]).filter((v: any) => forage.BEGINS.carpenter.includes(v) || /Мне бы|Нужно/.test(v))
      run(60, () => { Object.assign(s, { x: p.o.x + 1.5, z: p.o.z + 1 }) })
      expect(heard()).toEqual([forage.BEGINS.carpenter[0], line])
      expect(line.length).toBeLessThanOrEqual(48)
      said.mockRestore()
      g.panel.open('village')
      ;($('[data-op="town:page:work"]') as HTMLButtonElement).click()
      expect(text($('.works li .has'))).toBe('Ждёт материал' + about)
      g.panel.close()
    }
    g.panel.open('craft', { tab: 'saw', recipe: 'plank' })
    expect([text($('.queue p')), !!$('.queue p .miss .art')]).toEqual(['ЕгорЖдёт:', true])
    g.panel.open('village')
    ;($('[data-op="town:page:work"]') as HTMLButtonElement).click()
    expect([!!$('.works li .has .art'), $('.works li button').className]).toEqual([true, 'free'])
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
    expect([s.keep, text($('.keep'))]).toEqual([{}, '60держит'])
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
