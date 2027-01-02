import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'

// The first hour of the story, from the first bench to the bicycle: a robot does at home whatever the mark tells him, with the real
// windows and at the real pace, and counts how long he has to stand still for it. What lies elsewhere he has at once: the ways
// out there are not what is measured here.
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
import { thumbs } from './severThumbs'
import { finger } from './severFinger'
// @ts-ignore: plain JS game module
import { aimOf, next as nextOf } from '../../sever/estate.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import * as rig from '../../sever/rig.js'
// @ts-ignore: plain JS game module
import { BUILDS, ITEMS, RECIPES, STEPS } from '../../sever/data.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

describe('Sever first hour', () => {
  let g: any, s: any
  const DT = 1 / 20, $ = (q: string) => document.querySelector(q) as HTMLElement
  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    await (await import('../../sever/game.js')).ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
    if (g.panel.mode) g.panel.close(true)
  }, 60000)

  it('has three to five minutes of standing at the most between the first bench and the bicycle, never long in a row', () => {
    const at = (key: string) => STEPS.findIndex((v: any) => v.tasks.some((t: any) => t.key === key)), from = at('build:bench'), to = at('build:bike') + 1
    expect(from > 0 && to > from).toBe(true)
    // What a player has when he comes home with his first ore.
    const lay = (things: Record<string, number>) => { for (const [k, n] of Object.entries(things)) for (let r = n; r > 0;) { const m = Math.min(r, ITEMS[k].max || 1); s.chest.push(inv.make(k, m)); r -= m } stock.arrange(s) }
    Object.assign(s, { zone: 0, step: from, base: {}, folk: {}, built: [], chest: [], trips: 4, time: 1500, track: 'main', hp: 100, orders: {}, keep: {}, roads: Object.fromEntries(Object.keys(g.ROADS).map((id) => [id, { v: 1, been: true, dead: g.ROADS[id].groups.flatMap((v: any) => Array.from({ length: v.n }, (_, i) => v.id + (i + 1))) }])) })
    Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, kill: 9, house: 1, 'once:roll': 1, 'once:gate': 1, 'open:chest': 1, 'open:truck': 1, 'craft:axe': 1, 'craft:pick': 1, 'zone:1': 2, 'zone:2': 1, 'get:iron': 12 })
    s.bag.fill(null)
    Object.assign(s.gear, { weapon: inv.make('spear'), gun: inv.make('pistol'), back: inv.make('pack') })
    s.bag[0] = inv.make('axe')
    s.bag[1] = inv.make('pick')
    lay({ iron: 12, log: 8, stone: 8, nails: 10, bolts: 3, tape: 2, cloth: 2 })
    g.load()
    Object.assign(s, { x: 1, z: 3 })
    g.changed(true)
    // clock: all seconds, by what they were for. A pause is a row of seconds in which he can do nothing but stand.
    const spent: Record<string, number> = { walk: 0, gather: 0, build: 0, window: 0, hands: 0, bench: 0, wait: 0 }, pauses: [string, number][] = [], log: string[] = []
    let row = 0, why = '', trips = 0, other = 0
    // Two seconds of something else end a pause.
    const still = (what: string, sec: number, name: string) => { spent[what] += sec; if (['hands', 'bench', 'wait'].includes(what)) { row += sec; other = 0; why = why || name } else if ((other += sec) > 2) { if (row) pauses.push([why, row]); row = 0; why = '' } }
    // The clock on the wall goes as fast as the game: by it goes what is being built.
    let wall = Date.now()
    g.site.clock.now = () => wall
    const tick = (what: string, name = '') => { wall += DT * 1000; g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()); Object.assign(s, { food: 90, water: 90, hp: 100 }); if (g.panel.mode) g.panel.tick(DT); else { g.update(DT); g.animate(DT) } still(what, DT, name) }
    const op = (name: string) => { const b = $('[data-op="' + name + '"]') as HTMLButtonElement; expect(b, name).toBeTruthy(); expect(b.disabled, name + ' ' + $('#overlay').textContent).toBe(false); b.click() }
    // A look at a window takes a person two seconds.
    const look = () => { for (let t = 0; t < 2; t += DT) tick('window') }
    const go = (o: any) => { if (Math.hypot(o.x - s.x, o.z - s.z) > 1.3) g.walkTo(o, o); for (let i = 0; i < 900 && g.way && !g.panel.mode && !g.job; i++) tick('walk') }
    const grows = () => { for (let j = 0; j < 600 && (g.growth.on || (g.paused && !g.panel.mode)); j++) { wall += DT * 1000; g.animate(DT); still('build', DT, '') } }
    // A part of the house: one look at the window of the base, one button, and a site begins.
    const raise = (id: string) => {
      g.base.open(id)
      for (let t = 0; t < 2; t += DT) { g.animate(DT); still('window', DT, '') }
      const b = document.querySelector('#base [data-op="build"]') as HTMLButtonElement
      expect(b?.disabled, id + ' ' + document.querySelector('#base aside')?.textContent).toBe(false)
      b.click()
      grows()
      expect(g.growth.on).toBe(false)
      // It takes its time, so he takes a hand in it at once: half a minute, and then what is left takes half as long.
      expect(g.site.mayHelp(s)).toBe(true)
      for (let t = 0; t < 32; t += DT) { wall += DT * 1000; g.site.work(s); still('build', DT, '') }
      g.site.lend(s, 1)
    }
    // What he puts together at a table he plays with his own thumb, so nobody stands about there either.
    const played = (k: string) => {
      if (!g.table.on) return false
      const thumb = thumbs(() => g.table.now, () => [innerWidth, innerHeight])
      let t = 0
      for (; t < 240 && g.table.on && g.table.now.phase !== 'won'; t += 1 / 60) { wall += 1000 / 60; thumb.good(1 / 60); g.table.frame(1 / 60) }
      still('window', t, '')
      log.push('by his own hands ' + k + ' ' + Math.round(t) + ' s')
      expect(g.table.now?.phase, k).toBe('won')
      g.table.close()
      return true
    }
    // One thing after the other, as the mark says it.
    for (let i = 0; i < 400 && s.step < to; i++) {
      if (g.panel.mode) g.panel.close(true)
      document.querySelectorAll('.brought').forEach((e) => e.remove())
      grows()
      const aim = g.goal(), step = STEPS[s.step]
      if (s.site && (!aim.at || aim.at.t === 'site')) { for (let j = 0; j < 10; j++) tick('wait', 'site ' + s.site?.id); continue }
      const raw = aim.zone !== undefined || (aim.tip && /^Попадаются редко/.test(aim.tip))
      if (raw) {
        // He goes out and brings everything that is still missing for this step.
        trips++
        for (const t of step.tasks) {
          const [a, k] = t.key.split(':'), left = t.n - inv.progress(s, t)
          if (left <= 0) continue
          if (a === 'own') { lay({ [k]: left }); continue }
          if (a === 'get') { lay({ [k]: left }); g.event(t.key, left); continue }
          // For the bicycle he brings everything raw that is not on its stand yet, and for what he makes himself what that takes.
          if (t.key === 'build:bike') { lay(stock.lacking(s, rig.rest(s, k))); continue }
          const own = a === 'build' && aimOf(s, t.goal)
          if (own) { lay(stock.lacking(s, nextOf(s, own.id).cost)); continue }
          const r = RECIPES[k] || BUILDS[k]
          if (r) lay(stock.lacking(s, stock.times(r.cost, RECIPES[k] ? Math.ceil(left / (r.n || 1)) : 1)))
        }
        g.changed()
        g.quests?.()
        g.event('robot')
        log.push('trip ' + trips + ' for ' + step.tasks.map((t: any) => t.key).join())
        still('walk', 5, '')
        continue
      }
      if (aim.button === 'build') { raise(aim.k); log.push('built ' + aim.k); continue }
      if (aim.button) {
        // By hand, in the open window.
        g.panel.open('craft', { tab: 'items', recipe: aim.k })
        look()
        op('make')
        if (played(aim.k)) continue
        for (let j = 0; j < 200 && g.panel.mode; j++) { tick('hands', aim.k); if (!$('.busy')) break }
        log.push('by hand ' + aim.k)
        continue
      }
      const o = aim.at
      if (!o) { for (let j = 0; j < 10; j++) tick('wait', (aim.tip || 'nothing').replace(/, ещё.*/, '')); continue }
      if (o.node) {
        go(o)
        if (!g.job) g.use(o)
        for (let j = 0; j < 600 && (g.job || g.way); j++) tick('gather')
        continue
      }
      // A station: what the task asks for is chosen already.
      go(o)
      if (!g.panel.mode) g.use(o)
      if (g.rigs.on) {
        // The picture of the bicycle: he puts on whatever he has, one after the other. His thumb is busy there, so nobody stands about.
        const view = (seconds: number) => { for (let t = 0; t < seconds && g.rigs.on; t += DT) { wall += DT * 1000; g.rigs.now.step(DT); still('window', DT, '') } }, had = rig.progress(s, 'bike')
        // He pulls every part out of his inventory and brings it to its place, see severFinger.ts.
        const thumb = finger(() => g.rigs.now, view)
        view(1)
        for (let j = 0; j < 40 && g.rigs.on && g.rigs.now.phase === 'work' && rig.ready(s, 'bike')[0]; j++) thumb.put(rig.ready(s, 'bike')[0])
        if (inv.built(s, 'bike')) view(9)
        log.push('rig: from ' + had + ' to ' + (inv.built(s, 'bike') ? 'the end' : rig.progress(s, 'bike')))
        if (g.rigs.on) g.rigs.close()
        continue
      }
      if (g.panel.mode) {
        look()
        if (aim.k && $('[data-op="recipe:' + aim.k + '"]')) { op('recipe:' + aim.k); while (aim.n > 1 && +$('.dial b').textContent! < aim.n && !($('[data-op="times:' + (+$('.dial b').textContent! + 1) + '"]') as HTMLButtonElement)?.disabled) op('times:' + (+$('.dial b').textContent! + 1)) }
        op('make')
        log.push(o.t + ': ' + aim.k + ' x' + (aim.n || 1))
        // Iron is forged at the table beside the fire.
        played(aim.k)
        if (g.panel.mode) g.panel.close(true)
      }
      // Metal and boards he makes through his own eyes: his thumb is busy there, nobody stands about.
      for (let j = 0; j < 60 && !g.crafts.on && g.way; j++) tick('walk')
      if (g.crafts.on) {
        const thumb = thumbs(() => g.crafts.now, () => [innerWidth, innerHeight])
        let t = 0
        for (; t < 240 && g.crafts.on; t += 1 / 60) { wall += 1000 / 60; thumb.good(1 / 60); g.crafts.frame(1 / 60) }
        still('window', t, '')
        expect(g.crafts.on, aim.k).toBe(false)
        log.push('by his own hands ' + aim.k + ' ' + Math.round(t) + ' s')
        continue
      }
      for (let j = 0; j < 4000 && g.job?.craft; j++) tick('bench', aim.k)
    }
    if (row) pauses.push([why, row])
    const all = spent.hands + spent.bench + spent.wait, most = [...pauses].sort((a, b) => b[1] - a[1]), round = (v: number) => Math.round(v * 10) / 10
    console.log('FIRST HOUR', JSON.stringify({ steps: [from, to], trips, standing: round(all), ...Object.fromEntries(Object.entries(spent).map(([k, v]) => [k, round(v)])), longest: most.slice(0, 5).map(([k, v]) => k + ' ' + round(v)) }), '\n' + log.join('\n'))
    expect(s.step).toBeGreaterThanOrEqual(to)
    // Everything up to the bicycle he makes with his own hands now: nobody stands about beside a machine, but it is not there at once either.
    expect(all + spent.window).toBeGreaterThan(60)
    expect(all).toBeLessThan(300)
    expect(most[0][1]).toBeLessThanOrEqual(45)
  }, 120000)
})
