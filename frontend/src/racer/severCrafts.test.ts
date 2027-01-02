import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { thumbs, type At } from './severThumbs'
// @ts-ignore: plain JS game module
import { START } from '../../sever/estate.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 90000, hookTimeout: 60000 })

// He builds his rooms with his own hands, in the real game: only the renderer is made of paper. A robot has one thumb, once a
// good one, and once a clumsy one that comes too early, slips off, lets go and forgets what it was doing.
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
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} render() {} compile() {}
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})
// The house is drawn with pictures from a file, and nobody loads them here.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))

// @ts-ignore: plain JS game module
import * as labor from '../../sever/labor.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import * as works from '../../sever/works.js'
// @ts-ignore: plain JS game module
import { ITEMS, RECIPES } from '../../sever/data.js'
const SIZES: At[] = [[734, 373], [844, 390], [667, 375]]
describe('Sever crafts in the game', () => {
  let g: any, s: any, W = 734, H = 373
  const now = () => g.crafts.now
  const size = ([w, h]: At) => { [W, H] = [w, h]; Object.assign(window, { innerWidth: w, innerHeight: h }) }
  // What both of them see: places to touch must lie free on the glass, away from the cross.
  const free = (p: any, what: string) => { const [x, y] = at(p); for (const [v, max] of [[x, W], [y, H]]) { expect(v, what + ' at ' + [x, y].map(Math.round)).toBeGreaterThan(18); expect(v, what + ' at ' + [x, y].map(Math.round)).toBeLessThan(max - 14) } expect(x > W - 56 && y < 56, what + ' under the cross').toBe(false) }
  function seen(id: string) {
    const w = now()?.want
    if (!w) return
    const what = id + ' ' + w.how
    if (w.how === 'swipe') for (const p of w.path) free(p, what)
    else if (w.how === 'drag') { free(w.from, what + ' from'); free(w.to, what + ' to') }
    else free(w.at, what)
  }
  const { at, finger, good, clumsy, fresh } = thumbs(() => now(), () => [W, H])

  const lay = (things: Record<string, number>) => { for (const [k, n] of Object.entries(things)) for (let r = n; r > 0;) { const m = Math.min(r, ITEMS[k].max || 1); s.chest.push(inv.make(k, m)); r -= m } stock.arrange(s) }
  const goods = () => { const m: Record<string, number> = {}, add = (o: any) => { for (const [k, n] of Object.entries(o || {})) m[k] = (m[k] || 0) + (n as number) }; add(stock.tally([...s.chest, ...s.bag])); for (const b of [...s.built, s.stove]) add(b?.mine?.took); return m }
  const home = (level: number, things: Record<string, number>) => {
    s.chest.length = 0; s.bag.fill(null); s.built.length = 0; s.stove = { t: 'stove' }; s.orders = {}; s.keep = {}
    // Nobody has learned anything yet: after three clean ones, or the tenth time, he would not come to the fire any more.
    for (const k of Object.keys(s.count)) if (/^(clean|table|before|go):/.test(k)) delete s.count[k]
    s.estate = { ...START, house: 1, workshop: 1, smeltery: level, carpentry: level }; s.folk = level > 1 ? { smelter: { x: -11, z: -3, rot: 0 }, carpenter: { x: -11, z: 2, rot: 0 } } : {}
    s.built.push({ t: 'furnace', x: -13.7, z: -2.7, rot: 1.57, grade: level - 1 }, { t: 'saw', x: -12.8, z: 3.2, rot: 1.57, grade: level - 1 }, ...Array.from({ length: 6 }, (_, i) => ({ t: 'wardrobe', x: i, z: -14, rot: 0 })))
    lay(things); g.load(); g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
  }
  const beside = (t: string) => { const o = g.world.objects.find((v: any) => v.t === t); Object.assign(s, { x: (o.desk || o).x + 1.1, z: (o.desk || o).z, l: 0 }); g.unstick(s); return o }
  // What one picture costs the phone: every visible thing once, and once more for its shadow.
  const price = { calls: 0, faces: 0 }
  const weigh = () => {
    let calls = 0, faces = 0
    now()?.scene.traverseVisible((m: any) => {
      if (!(m.isMesh || m.isPoints || m.isSprite) || !m.geometry || m.count === 0) return
      const q = m.geometry, all = q.index ? q.index.count : q.attributes.position?.count || 0, drawn = Math.min(all, q.drawRange.count), times = m.castShadow ? 2 : 1
      if (!drawn) return
      calls += times; if (m.isMesh) faces += (drawn / 3) * (m.isInstancedMesh ? m.count : 1) * times
    })
    price.calls = Math.max(price.calls, calls); price.faces = Math.max(price.faces, Math.round(faces))
  }
  function play(thumb: (dt: number) => void, most = 200, until?: () => boolean, what = '') {
    let t = 0, asked = '', still = 0, seenAt = 0
    fresh(); Object.assign(price, { calls: 0, faces: 0 })
    const dt = 1 / 60
    for (; t < most && g.crafts.on; t += dt) {
      if (seenAt++ % 20 === 0) weigh()
      const n = now(), how = n.want?.how || ''
      if (how !== asked) { asked = how; still = how ? 0.3 : 0 }
      if (still > 0 && (still -= dt) <= 0) seen(what)
      if (still <= 0) thumb(dt)
      g.crafts.frame(dt)
      if (until?.()) break
    }
    return t
  }
  const go = () => { for (let i = 0; i < 400 && !g.crafts.on; i++) g.update(1 / 20) }
  let shouts: any[] = []
  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    await (await import('../../sever/game.js')).ready
    g = (window as any).sever; s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
    Object.assign(s.count, { 'open:chest': 1, 'equip:weapon': 1 })
  }, 180000)
  beforeEach(() => { size(SIZES[0]); if (g.panel.mode) g.panel.close(true); Object.assign(s, { zone: 0, step: 99, time: 5000, hp: 90, food: 90, water: 90 }); fresh(7); shouts = []; for (const k of ['error', 'warn'] as const) vi.spyOn(console, k).mockImplementation((...a) => { shouts.push(a.map(String).join(' ').slice(0, 400)) }) })
  // A breath after every go: a minute without one, and the runner takes this file for dead.
  afterEach(async () => { vi.restoreAllMocks(); if (g.crafts.on) { g.crafts.close(); for (let i = 0; i < 30 && g.crafts.on; i++) g.crafts.frame(0.05) } await new Promise((r) => setTimeout(r, 0)) })

  const ALL2: [string, string, number][] = [['furnace', 'ingot', 1], ['furnace', 'copperbar', 1], ['furnace', 'steel', 1], ['furnace', 'titanbar', 2], ['furnace', 'tube', 1], ['furnace', 'disc', 2], ['saw', 'plank', 1], ['saw', 'birchplank', 1], ['saw', 'oakplank', 2], ['saw', 'mapleplank', 1]]
  for (const [i, [t, k, level]] of ALL2.entries()) for (const n of [1, t === 'saw' ? 6 : 5, 13]) for (const [who, thumb] of [['good', good], ['clumsy', clumsy]] as const) {
    if (who === 'clumsy' && n === 13) continue
    it([t, k, n, who].join(' '), () => {
      size(SIZES[(i + n) % 3])
      const cost = RECIPES[k].cost, need = Object.fromEntries(Object.entries(cost).map(([q, c]) => [q, (c as number) * n + 1]))
      s.count = { ...Object.fromEntries(Object.entries(s.count).filter(([q]) => !/^(by|go):/.test(q))), 'craft:titanbar': 1 }
      home(level, need)
      const o = beside(t), before = goods(), made = s.count['craft:' + k] || 0
      g.panel.open('craft', { tab: t, recipe: k, times: n })
      const b = document.querySelector('[data-op="make"]') as HTMLButtonElement
      expect(b.textContent).toContain('своими руками')
      b.click(); go()
      expect(g.crafts.on, 'opens').toBe(true)
      void o
      const sec = play(thumb, 240, undefined, k)
      const after = goods(), got = (after[k] || 0) - (before[k] || 0), extra = got / labor.batch(k) - n
      console.info([t, k, n, who].join(' ').padEnd(28), sec.toFixed(1) + ' s', 'extra', extra, '|', price.calls, 'calls', price.faces, 'faces')
      expect([g.crafts.on, shouts]).toEqual([false, []])
      for (const [q, c] of Object.entries(cost)) expect(before[q] - (after[q] || 0), q).toBe((c as number) * n)
      // A good thumb gets what he has ordered and more, a clumsy one may spoil some of it.
      expect(extra).toBeGreaterThanOrEqual(who === 'good' ? 0 : labor.yieldOf(n, -1) - n); expect(extra).toBeLessThanOrEqual(labor.yieldOf(n, 1) - n)
      expect([labor.mineOf(s, t), (s.count['craft:' + k] || 0) - made]).toEqual([null, got])
      // Not more than his phone draws without effort. What lies beside the picture is counted here as well, on the glass it is less.
      expect(price.calls, 'calls').toBeLessThanOrEqual(80); expect(price.faces, 'faces').toBeLessThanOrEqual(75000)
    })
  }
  it('is left at any moment, and nothing is lost', () => {
    // The first times, and with a trained hand, which has less to do itself.
    for (const [t, k] of [['furnace', 'steel'], ['saw', 'mapleplank']] as const) for (let i = 0; i < 20; i++) {
      const cost = RECIPES[k].cost, n = 12, deft = i >= 14
      home(1, Object.fromEntries(Object.entries(cost).map(([q, c]) => [q, (c as number) * n])))
      beside(t); const before = goods()
      if (deft) s.count['go:' + (t === 'furnace' ? 'smeltery' : 'carpentry')] = 7
      labor.start(s, t, k, n); g.crafts.open(t)
      play(good, 0.3 + (deft ? i - 14 : i) * 2.3)
      const mid = labor.mineOf(s, t), done = mid ? mid.done : n
      // The page goes away and comes back.
      const saved = inv.restore(JSON.stringify(s), null)
      expect(saved.built.find((b: any) => b.t === t).mine).toEqual(mid || undefined)
      if (g.crafts.on) { if (i % 3 === 0) now().el.querySelector('.shut').dispatchEvent(new MouseEvent('click', { bubbles: true })); else if (i % 3 === 1) dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true })); else g.crafts.close() }
      for (let j = 0; j < 20 && g.crafts.on; j++) g.crafts.frame(1 / 30)
      expect(g.crafts.on).toBe(false)
      const after = goods(), own = labor.mineOf(s, t)
      for (const [q, c] of Object.entries(cost)) expect(before[q] - (after[q] || 0), k + ' ' + q + ' ' + i).toBe((c as number) * (own ? own.done : n))
      expect(own ? own.done : n).toBeGreaterThanOrEqual(done)
      // What is through is his, or it is spoilt: of twelve no more than two. The golden one may be his already while the others still wait.
      const lost = (own ? own.done : n) - ((after[k] || 0) - (before[k] || 0)); expect(lost).toBeGreaterThanOrEqual(-1); expect(lost).toBeLessThanOrEqual(2)
      if (own) { expect(g.goal ? labor.waits(s, t) : true).toBe(true); expect(labor.label(s, t)).toMatch(/, \d+ из 12$/) }
      expect(document.querySelector('#hands')).toBe(null)
    }
    expect(shouts).toEqual([])
  })
  it('takes titanium over only after he has melted some himself, and says so', () => {
    home(2, { titan: 9, coal: 9 })
    for (const k of ['craft:titanbar', 'by:titanbar', 'hint:titan', 'hint:his:smelter']) delete s.count[k]
    const o = beside('furnace'), man = g.life.list.find((p: any) => p.k === 'smelter')
    expect(works.refuses(s, 'titanbar')).toBe('Сначала выплавьте сами: 0 из 1')
    g.panel.open('craft', { tab: 'furnace', recipe: 'titanbar' })
    expect([document.querySelector('[data-op="order:keep"]'), (document.querySelector('[data-op="order:put"]') as HTMLButtonElement)?.disabled]).toEqual([null, true])
    ;(document.querySelector('[data-op="make"]') as HTMLButtonElement).click(); go()
    if (man) Object.assign(man.o, { x: o.x + 2, z: o.z + 1 })
    play(good)
    expect([goods().titanbar, works.refuses(s, 'titanbar')]).toEqual([1, ''])
    let heard = ''
    for (let i = 0; i < 60 && !heard; i++) { g.update(1 / 30); g.animate(1 / 30); heard = [...document.querySelectorAll('.plate p > span')].map((e) => e.textContent!.replace(/\u00a0/g, ' ')).find((v) => /титан/.test(v)) || '' }
    expect([!!man, heard, s.count['hint:titan']]).toEqual([true, 'Понял. Дальше титан за мной.', 1])
  })
  it('makes him wish for somebody who can do it, once, and not before the third go', () => {
    home(1, { iron: 40, log: 40 })
    for (const k of Object.keys(s.count)) if (/^(hint:|go:|by:)/.test(k)) delete s.count[k]
    const said: (string | undefined)[] = []
    for (let i = 0; i < 4; i++) { beside('furnace'); delete s.count['clean:ingot']; labor.start(s, 'furnace', 'ingot', 1); g.crafts.open('furnace'); play(good); said.push(s.count['hint:no:smelter'] ? 'said' : undefined) }
    expect(said).toEqual([undefined, undefined, 'said', 'said'])
    expect(s.count['go:smeltery']).toBe(4)
  })
  it('goes faster with every go, and from the fifth one on he stands in the window again from which he came, one tap from the next', () => {
    for (const [t, k, things] of [['furnace', 'ingot', { iron: 40, log: 40 }], ['saw', 'plank', { log: 60 }]] as const) {
      const once = (times: number) => {
        home(1, things)
        for (const q of Object.keys(s.count)) if (/^(go:|by:)/.test(q)) delete s.count[q]
        // So often he has done it already, and not one of them was clean: three of those would do it as well.
        Object.assign(s.count, { ['table:' + k]: times, ['by:' + k]: times * 5, 'go:smeltery': times, 'go:carpentry': times })
        beside(t)
        g.panel.open('craft', { tab: t, recipe: k, times: 5 })
        ;(document.querySelector('[data-op="make"]') as HTMLButtonElement).click(); go()
        const sec = play(good)
        expect([s.count['table:' + k], g.crafts.on, g.job], k).toEqual([times + 1, false, null])
        return { sec, mode: g.panel.mode, won: document.querySelector('.plan .won')?.textContent, more: (document.querySelector('[data-op="make"]') as HTMLButtonElement)?.disabled }
      }
      const [third, seventh, ninth] = [once(2), once(6), once(8)]
      expect(seventh.sec, k + ' the third time ' + third.sec.toFixed(1)).toBeLessThan(third.sec * 0.86)
      expect([third.mode, third.won]).toEqual([null, undefined])
      expect([seventh.mode, seventh.more, seventh.won]).toEqual(['craft', false, expect.stringMatching(/^(Чисто! 6|Ровно 5) (слитков|досок)( вместо 5)?$/)])
      // From now on without him.
      expect([ninth.won, document.querySelector('.knack')?.textContent]).toEqual([ITEMS[k].name + ': дальше сразу', 'Освоено'])
      const had = s.chest.reduce((a: number, o: any) => a + (o?.k === k ? o.n : 0), 0)
      ;(document.querySelector('[data-op="make"]') as HTMLButtonElement).click()
      expect([g.crafts.on, g.panel.mode, s.chest.reduce((a: number, o: any) => a + (o?.k === k ? o.n : 0), 0)]).toEqual([false, 'craft', had + 5])
      g.panel.close(true)
    }
  })
  it('is through with a long row after one go, and his hands know it then', () => {
    home(1, { iron: 60, log: 60 })
    Object.assign(s.count, { 'table:ingot': 8, 'by:ingot': 40, 'go:smeltery': 8 })
    beside('furnace')
    labor.start(s, 'furnace', 'ingot', 23)
    expect(g.crafts.open('furnace')).toBe(true)
    play(good)
    const of = (k: string) => s.chest.reduce((a: number, o: any) => a + (o?.k === k ? o.n : 0), 0)
    expect([labor.mineOf(s, 'furnace'), s.count['table:ingot'], of('iron'), of('ingot')]).toEqual([null, 9, 60 - 46, labor.yieldOf(23, 1)])
    // And what his hands know is there without the fire, but not one more than he has asked for.
    labor.start(s, 'furnace', 'ingot', 7); expect(g.crafts.open('furnace')).toBe(true); expect([g.crafts.on, of('ingot')]).toEqual([false, labor.yieldOf(23, 1) + 7])
  })
  it('stands at the great smeltery and the sawmill of the settlement as well', () => {
    for (const [t, k, id, things] of [['smeltery', 'steel', 'smeltery', { ingot: 30, coal: 30 }], ['sawmill', 'oakplank', 'carpentry', { oaklog: 30 }]] as const) {
      home(2, things)
      s.estate[id] = 3
      s.built.splice(0, 2, { t, x: -13.5, z: t === 'sawmill' ? 5.9 : -2.2, rot: t === 'sawmill' ? Math.PI : Math.PI / 2 })
      g.load(); g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
      labor.start(s, t, k, 3)
      expect(g.crafts.open(t), t).toBe(true)
      play(good)
      expect([t, labor.mineOf(s, t), goods()[k], shouts]).toEqual([t, null, 3, []])
    }
  })
  it('does not send him to the fire while one of the dead is after him: it lies ready there until he has peace', () => {
    home(1, { iron: 40, log: 40 }); beside('furnace')
    const f = g.spawn('walker', s.x + 3, s.z, { alert: true })
    g.panel.open('craft', { tab: 'furnace', recipe: 'ingot', times: 3 })
    ;(document.querySelector('[data-op="make"]') as HTMLButtonElement)?.click()
    for (let i = 0; i < 20; i++) g.crafts.frame(0.02)
    expect([g.crafts.on, g.panel.mode, labor.mineOf(s, 'furnace'), goods().iron]).toEqual([false, null, expect.objectContaining({ k: 'ingot', n: 3, done: 0 }), 40])
    g.foes.splice(0); f.g.removeFromParent()
    expect([g.crafts.open('furnace'), g.crafts.on]).toEqual([true, true])
    g.crafts.close()
    for (let i = 0; i < 20 && g.crafts.on; i++) g.crafts.frame(1 / 30)
  })
  it('says so when the material has run out in the middle', () => {
    home(1, { iron: 40, log: 40 }); beside('furnace')
    labor.start(s, 'furnace', 'ingot', 10)
    s.chest = s.chest.filter((o: any) => o?.k !== 'iron')
    document.querySelector('#toast')?.replaceChildren()
    g.crafts.open('furnace')
    expect(g.crafts.on).toBe(true)
    play(good, 60)
    expect([g.crafts.on, labor.mineOf(s, 'furnace'), goods().ingot]).toEqual([false, null, 1])
    expect(document.body.textContent).toContain('Материал кончился')
  })
  it('leads the ladle with his finger: aside nothing runs out, down it pours, and up it stands still, in any order', () => {
    for (const [k, level] of [['ingot', 1], ['titanbar', 2]] as const) {
      home(level, { iron: 40, log: 40, titan: 20, coal: 20 }); beside('furnace')
      labor.start(s, 'furnace', k, 5)
      g.crafts.open('furnace')
      play(good, 60, () => now()?.want?.how === 'swipe')
      finger('pointerup', [0, 0])
      const L = now().k.ladle, [[x0, y0], , , [x1]] = now().want.path as At[], step = x1 - x0, run = (sec: number, each?: () => void) => { for (let t = 0; t < sec; t += 1 / 60) { each?.(); g.crafts.frame(1 / 60) } }
      // The whole way there and back, and not very straight.
      let p: At = [x0, y0]; finger('pointerdown', p); run(0.05)
      for (const dir of [1, -1]) run(1.2, () => { p = [p[0] + (dir * step * 4) / 72, p[1] + (dir * 40) / 72]; finger('pointermove', p) })
      expect([k, L.bad, L.lv]).toEqual([k, 0, [0, 0, 0, 0, 0]]); finger('pointerup', p); run(0.2)
      let at = 0
      for (const [j, i] of [3, 0, 4, 1, 2].entries()) {
        // He takes hold of it anywhere, also near the lower edge, and lets go in between.
        p = [W * 0.4, H * 0.3 + 30 * j]; finger('pointerdown', p); run(0.04)
        run(0.3, () => { p = [p[0] + ((i - at) * step) / 18, p[1] + 0.4]; finger('pointermove', p) }); at = i; run(0.25)
        expect([k, i, Math.round(L.x), L.bad]).toEqual([k, i, i, 0])
        run(0.12, () => { p = [p[0] + 0.5, p[1] + 50 / 7]; finger('pointermove', p) })
        for (let t = 0; t < 4 && L.lv[i] < 0.86; t += 1 / 60) g.crafts.frame(1 / 60)
        run(0.1, () => { p = [p[0], p[1] - 8]; finger('pointermove', p) }); finger('pointerup', p); run(0.15)
        if (j < 4) expect([k, i, goods()[k], L.bad]).toEqual([k, i, j + 1, 0])
      }
      // Not a drop beside, and the golden one waits.
      expect([k, goods()[k], L.bad, L.n, L.gift]).toEqual([k, 5, 0, 6, true])
      play(good, 60); expect([k, goods()[k]]).toEqual([k, 6])
    }
  })
  for (const [t, k, stuff] of [['furnace', 'ingot', { iron: 200, log: 110 }], ['saw', 'plank', { log: 110 }]] as const) for (const [who, thumb, orders] of [['good', good, [1, 4, 5, 12, 35, 99]], ['clumsy', clumsy, [4, 12, 35]]] as const) it('does all of it in one go, whether one piece or ninety nine, and what comes out is what his hands were worth: ' + k + ', ' + who, () => {
    for (const n of orders) {
      home(1, stuff)
      for (const q of Object.keys(s.count)) if (/^(go|by):/.test(q)) delete s.count[q]
      Object.assign(s.count, { 'go:smeltery': 2, 'go:carpentry': 2, ['by:' + k]: 9 })
      beside(t); labor.start(s, t, k, n); expect(g.crafts.open(t)).toBe(true)
      let told: any, line = ''
      const sec = play(thumb, 240, () => { const q = now()?.k.log?.[0]; if (q?.skill !== undefined && labor.mineOf(s, t) === null) { told = q; line = now().line || line } return false }, k)
      const got = goods()[k] || 0, want = labor.yieldOf(n, told.skill)
      expect([k, n, who, g.crafts.on, labor.mineOf(s, t), got, line, shouts]).toEqual([k, n, who, false, null, want, labor.verdict(k, n, want, told.skill), []])
      if (who === 'good') { expect(told.skill, k + n).toBeGreaterThanOrEqual(0); expect(sec, k + n).toBeLessThan(32) }
      expect(s.count['go:' + (t === 'saw' ? 'carpentry' : 'smeltery')]).toBe(3)
    }
  })
  it('loses nothing when the shelves are full, and sends nobody to work for nothing', () => {
    for (const [t, k, stuff] of [['furnace', 'ingot', { iron: 24, log: 12 }], ['saw', 'plank', { log: 12 }]] as const) {
      home(1, stuff)
      // Everything is full but one place, and that fills up with the first twenty.
      const free = () => stock.room(s) - stock.used(s)
      while (free() > 0) s.chest.push(inv.make('stone', ITEMS.stone.max)); s.bag.fill(null); for (let i = 0; i < inv.slotCount(s); i++) s.bag[i] = inv.make('stone', ITEMS.stone.max)
      beside(t); labor.start(s, t, k, 12)
      const room = labor.fits(s, k)
      if (room) { expect(g.crafts.open(t)).toBe(true); play(good); expect([k, goods()[k] >= 12, labor.mineOf(s, t)]).toEqual([k, true, null]) } else { const before = goods(); expect([g.crafts.open(t), g.crafts.on]).toEqual([false, false]); expect([goods(), labor.mineOf(s, t).done]).toEqual([before, 0]) }
      // With one place less than it takes the rest lies on top of the shelves.
      home(1, stuff); while (free() > 1) s.chest.push(inv.make('stone', ITEMS.stone.max)); s.chest.push(inv.make(k, ITEMS[k].max - 3)); s.bag.fill(null); for (let i = 0; i < inv.slotCount(s); i++) s.bag[i] = inv.make('stone', ITEMS.stone.max)
      const had = goods()[k]; beside(t); labor.start(s, t, k, 12); expect(g.crafts.open(t)).toBe(true); play(good)
      expect([k, goods()[k] - had >= 12, labor.mineOf(s, t), g.crafts.on]).toEqual([k, true, null, false])
    }
  })
  it('makes up the order in as many goes as he likes: what is done stays done, good or spoilt', () => {
    for (const [t, k, stuff] of [['furnace', 'ingot', { iron: 60, log: 40 }], ['saw', 'oakplank', { oaklog: 60 }]] as const) {
      home(1, stuff); const before = goods(); let goes = 0
      labor.start(s, t, k, 20)
      for (; labor.mineOf(s, t) && goes < 12; goes++) { beside(t); expect(g.crafts.open(t)).toBe(true); const had = labor.mineOf(s, t).done; play(goes % 2 ? clumsy : good, 200, () => goes < 4 && (labor.mineOf(s, t)?.done ?? 99) > had + 1); if (g.crafts.on) { g.crafts.close(); for (let j = 0; j < 20 && g.crafts.on; j++) g.crafts.frame(1 / 30) } Object.assign(s, inv.restore(JSON.stringify(s), null)) }
      const after = goods(), got = (after[k] || 0) - (before[k] || 0)
      for (const [q, c] of Object.entries(RECIPES[k].cost)) expect(before[q] - (after[q] || 0), k + ' ' + q).toBe((c as number) * 20)
      expect(got).toBeGreaterThanOrEqual(labor.yieldOf(20, -1) - 2); expect(got).toBeLessThanOrEqual(labor.yieldOf(20, 1)); expect(goes).toBeGreaterThan(3)
    }
  })
  it('goes on with the next finger when the glass has lost the first one', () => {
    home(1, { iron: 40, log: 40 }); beside('saw')
    labor.start(s, 'saw', 'plank', 3)
    g.crafts.open('saw')
    play(good, 30, () => !!now()?.want && now().want.how === 'swipe')
    const el = now().el, put = (type: string, [x, y]: At, id: number, first?: boolean) => el.dispatchEvent(Object.assign(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true }), { pointerId: id, pointerType: 'touch', isPrimary: first }))
    // The first finger goes down, somebody rings, and nobody ever says that it is up again.
    put('pointerdown', at(now().want.next), 11, true)
    for (let i = 0; i < 20; i++) g.crafts.frame(1 / 60)
    // A second finger beside it counts for nothing, the next first one does.
    const made = () => goods().plank || 0
    let id = 12
    for (let t = 0; t < 40 && made() < 2 && g.crafts.on; t += 1 / 60) {
      const w = now().want
      if (!w && id > 12) { put('pointerup', [300, 300], id, true); id = 12 }
      else if (w && id === 12) { put('pointerdown', at(w.next), 90, false); put('pointerup', at(w.next), 90, false); id = 13; put('pointerdown', at(w.next), id, true) }
      else if (w) put('pointermove', at(w.next), id, true)
      g.crafts.frame(1 / 60)
    }
    expect(made()).toBeGreaterThanOrEqual(2)
  })
  it('writes down every piece as soon as it is ready', () => {
    home(1, { iron: 40, log: 40 }); beside('furnace')
    labor.start(s, 'furnace', 'ingot', 5)
    g.crafts.open('furnace')
    const kept = () => stock.tally(JSON.parse(localStorage.getItem('mindcrafti.sever.v3') || '{"chest":[]}').chest).ingot || 0
    let most = 0
    play(good, 60, () => { const n = goods().ingot || 0; if (n) { expect(kept()).toBe(n); most = Math.max(most, n) } return n > 2 })
    expect([most, g.crafts.on]).toEqual([3, true])
  })
  it('counts what went on meanwhile: what an older game had put on the stove boils on, and the day passes', () => {
    home(1, { iron: 9, log: 9, meat: 9 })
    beside('furnace')
    labor.start(s, 'stove', 'broth', 1); delete labor.mineOf(s, 'stove').own
    labor.start(s, 'furnace', 'ingot', 2)
    const time = s.time
    g.crafts.open('furnace')
    const sec = play(good)
    expect(Math.abs(s.time - time - sec)).toBeLessThan(0.5)
    expect([goods().broth, labor.mineOf(s, 'stove'), goods().ingot]).toEqual([1, null, 2])
  })
  it('leaves nothing behind: no drawing, no class, no finger', () => {
    for (const [t, k, things] of [['furnace', 'copperbar', { copper: 20, log: 20 }], ['saw', 'plank', { log: 20 }]] as const) {
      home(1, things); beside(t)
      labor.start(s, t, k, 6)
      g.crafts.open(t)
      const own = new Set<any>(), gone = new Set<any>()
      const look = () => now()?.scene.traverse((m: any) => { if (m.geometry && !m.geometry.userData.shared && !own.has(m.geometry)) { own.add(m.geometry); m.geometry.addEventListener('dispose', () => gone.add(m.geometry)) } })
      look(); play(good, 9, () => { look(); return false }); look()
      now()?.el.querySelector('.shut').dispatchEvent(new MouseEvent('click', { bubbles: true }))
      for (let i = 0; i < 20 && g.crafts.on; i++) g.crafts.frame(1 / 30)
      expect([t, g.crafts.on, document.querySelector('#hands'), document.body.classList.contains('handmade')]).toEqual([t, false, null, false])
      expect(own.size - gone.size, t + ': drawings that are still there').toBeLessThanOrEqual(2)
    }
  })
  it('makes it the old way where the picture cannot be shown', () => {
    home(1, { iron: 9, log: 9 }); beside('furnace')
    labor.start(s, 'furnace', 'ingot', 1)
    const id = s.estate.smeltery
    const spy = vi.spyOn(document, 'createElement').mockImplementationOnce(() => { throw new Error('no picture') })
    expect(g.crafts.open('furnace')).toBe(false)
    spy.mockRestore(); shouts = []
    expect([labor.fires(s), id]).toEqual([['furnace'], 1])
    for (let t = 0; t < 6; t += 1 / 20) g.update(1 / 20)
    expect(goods().ingot).toBe(1)
  })
  it('tells an older game once that he does it with his own hands now', () => {
    const old = JSON.parse(JSON.stringify(inv.fresh())); delete old.crafts
    expect(inv.restore(JSON.stringify(old), null).news?.crafts).toBe(undefined)
    old.count = { 'craft:ingot': 3 }
    const told = inv.restore(JSON.stringify(old), null)
    expect([told.news?.crafts, told.crafts]).toEqual([true, 1])
    delete told.news
    expect(inv.restore(JSON.stringify(told), null).news?.crafts).toBe(undefined)
    // Whoever has somebody for it goes on giving orders, and hears nothing of it.
    const says = (folk: string[]) => { s.folk = Object.fromEntries(folk.map((k) => [k, { x: -11, z: 0, rot: 0 }])); s.news = { crafts: true }; g.news(); const t = document.querySelector('.tell')?.textContent || ''; if (g.panel.mode) g.panel.close(true); document.querySelector('.tell')?.remove(); return t }
    expect([says([]), says(['smelter']), says(['carpenter']), says(['smelter', 'carpenter'])]).toEqual(['Плавить и пилить теперь нужно своими руками.', 'Пилить доски теперь нужно своими руками.', 'Плавить металл теперь нужно своими руками.', ''])
  })
  it('keeps the window of the station open to him while something is begun there: go on, take it back, choose something else', () => {
    home(1, { iron: 40, log: 40, copper: 9 })
    const o = beside('furnace')
    labor.start(s, 'furnace', 'ingot', 10)
    g.changed(true); g.update(0.05)
    expect(g.panel.station('furnace')).toBe('Плавильная печь: слиток железа, 0 из 10')
    g.use(o)
    const op = (k: string) => document.querySelector('[data-op="' + k + '"]') as HTMLButtonElement
    expect([g.panel.mode, g.crafts.on, document.querySelector('.plan h2')!.textContent, op('order:go').textContent]).toEqual(['craft', false, 'Слиток железа', 'Продолжить0 из 10'])
    op('recipe:copperbar').click()
    expect(op('make').textContent).toContain('вместо: слиток железа')
    op('recipe:ingot').click()
    // From some steps away as well: he walks there and begins at once, without a second tap.
    Object.assign(s, { x: s.x + 3.4 }); g.unstick(s)
    op('order:go').click(); go()
    expect([g.panel.mode, g.crafts.on]).toEqual([null, true])
  })
  it('lets an old fire burn down as it was, and what is put on after it is his own work', () => {
    home(1, { iron: 40, log: 40 })
    const b = s.built.find((v: any) => v.t === 'furnace'); beside('furnace')
    b.mine = { k: 'ingot', n: 3, done: 1, t: 2, took: { iron: 2, log: 1 } }
    expect([labor.fires(s), labor.waits(s, 'furnace')]).toEqual([['furnace'], false])
    for (let t = 0; t < 9; t += 1 / 20) g.update(1 / 20)
    expect([labor.mineOf(s, 'furnace'), goods().ingot]).toEqual([null, 2])
    b.mine = { k: 'ingot', n: 3, done: 1, t: 2, took: { iron: 2, log: 1 } }
    labor.start(s, 'furnace', 'ingot', 2)
    expect([labor.fires(s), labor.waits(s, 'furnace'), labor.label(s, 'furnace')]).toEqual([[], true, 'слиток железа, 1 из 5'])
  })
  it('runs no clock for what his hands know by heart, also where a fire of an older game still burns: one tap, and all of it is there', () => {
    for (const old of [false, true]) {
      home(1, { iron: 40, log: 40 })
      s.count['clean:ingot'] = 3
      const b = s.built.find((v: any) => v.t === 'furnace'); beside('furnace')
      if (old) { b.mine = { k: 'ingot', n: 6, done: 1, t: 2, took: { iron: 2, log: 1 } }; labor.sane(s) } else labor.start(s, 'furnace', 'ingot', 5)
      expect([labor.fires(s), labor.waits(s, 'furnace')]).toEqual([[], true])
      for (let t = 0; t < 8; t += 1 / 20) g.update(1 / 20)
      expect([labor.mineOf(s, 'furnace')?.k, goods().ingot || 0]).toEqual(['ingot', 0])
      g.update(1 / 20)
      expect(g.nearest().t).toBe('furnace'); g.use()
      ;(document.querySelector('[data-op="order:go"]') as HTMLButtonElement).click()
      // Five were left, and five it is: one more only comes out of work he does himself. No picture of its own opens for it.
      expect([labor.mineOf(s, 'furnace'), goods().ingot, g.crafts.on]).toEqual([null, 5, false])
    }
  })
})
