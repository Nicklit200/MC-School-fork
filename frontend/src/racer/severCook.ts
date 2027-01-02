import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: it has no types here
import { Matrix4, Raycaster } from 'three'
import { thumbs, type At } from './severThumbs'

// Every dish once in the real game and through its real door, crafts.js: only the renderer is made of paper. What holds for all of them is asked here, so a test of a dish needs one line for
// it: inTheGame('omelet', { ... }). What is its own, its rules, belongs into the file of the dish. more: what else is asked of this one dish in the game: it gets what is used here.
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
  Object.assign(window, { innerWidth: 852, innerHeight: 393 })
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
import * as table from '../../sever/table.js'
// @ts-ignore: plain JS game module
import { ITEMS, RECIPES } from '../../sever/data.js'
const SIZES: At[] = [[852, 393], [734, 373], [667, 375], [932, 430]]
// Where his stove stands: in the hall of a ruin, in that of a house, in a kitchen of his own and in the big one.
const HOUSES = [[0, 0], [0, 2], [1, 1], [2, 1]]

// k: the dish, sec: so long it takes a good hand the first time, at least and at most, lines: so many different ones he reads at most before the last one, calls: so many drawings at most.
// The robots do what stands in k.want of the scene, see severThumbs.ts. MANY=40 and -t "many times over" says how often a good hand and a clumsy one do it right.
export function inTheGame(k: string, o: { sec: [number, number]; lines?: number; calls?: number; more?: (game: any) => void }) {
  describe('Sever: he cooks it himself, in the game: ' + k, () => {
    let g: any, s: any, W = 852, H = 393
    const cost = RECIPES[k].cost as Record<string, number>, now = () => g.crafts.now, pan = () => now()?.k.cook
    const size = ([w, h]: At) => { [W, H] = [w, h]; Object.assign(window, { innerWidth: w, innerHeight: h }) }
    const { at, good, clumsy, stays, fresh } = thumbs(() => now(), () => [W, H])
    // Places to touch lie free on the glass, away from the cross.
    const free = (p: any, what: string) => { const [x, y] = at(p), said = what + ' at ' + [x, y].map(Math.round) + ' of ' + W + ' ' + H; for (const [v, max] of [[x, W], [y, H]]) { expect(v, said).toBeGreaterThan(18); expect(v, said).toBeLessThan(max - 12) } expect(x > W - 56 && y < 56, said + ' under the cross').toBe(false) }
    const seen = () => { const w = now()?.want; if (w) for (const p of w.how === 'swipe' ? w.path : w.how === 'drag' ? [w.from, w.to] : [w.at]) free(p, w.how + ' ' + (w.kind || '')) }
    const lay = (things: Record<string, number>) => { for (const [i, n] of Object.entries(things)) for (let r = n; r > 0;) { const m = Math.min(r, ITEMS[i].max || 1); s.chest.push(inv.make(i, m)); r -= m } stock.arrange(s) }
    const goods = () => { const m = stock.tally([...s.chest, ...s.bag]) as Record<string, number>; for (const [i, n] of Object.entries(s.stove?.mine?.took || {})) m[i] = (m[i] || 0) + (n as number); return m }, has = (list = [...Object.keys(cost), k]) => list.map((i) => goods()[i] || 0), for2 = (n: number, more = 0) => Object.fromEntries(Object.entries(cost).map(([i, v]) => [i, v * n + more]))
    // So often he has cooked it already. None of it was without a mistake, or his hands would know it. house: where his stove stands.
    const home = (things: Record<string, number>, times = 0, [kitchen, house] = HOUSES[3]) => {
      s.chest.length = 0; s.bag.fill(null); s.stove = { t: 'stove' }; s.zone = 0; Object.assign(s.estate, { kitchen, house })
      for (const q of Object.keys(s.count)) if (/^(clean|table|before|go|by|hint):/.test(q)) delete s.count[q]
      if (times) Object.assign(s.count, { ['go:' + k]: times, ['by:' + k]: times * 3, ['table:' + k]: times })
      lay(things)
    }
    const starts = (n: number) => { expect(labor.start(s, 'stove', k, n)).toBe(true); return g.crafts.open('stove') }
    const op = (q: string) => document.querySelector('#overlay [data-op="' + q + '"]') as HTMLButtonElement
    // What one picture costs the phone: every visible thing once, and once more for its shadow.
    const price = { calls: 0, faces: 0 }, weigh = () => {
      let calls = 0, faces = 0
      now()?.scene.traverseVisible((m: any) => {
        if (!(m.isMesh || m.isPoints || m.isSprite) || !m.geometry || m.count === 0) return
        const q = m.geometry, all = q.index ? q.index.count : q.attributes.position?.count || 0, drawn = Math.min(all, q.drawRange.count), times = m.castShadow ? 2 : 1
        if (!drawn) return
        calls += times; if (m.isMesh) faces += (drawn / 3) * (m.isInstancedMesh ? m.count : 1) * times
      })
      price.calls = Math.max(price.calls, calls); price.faces = Math.max(price.faces, Math.round(faces))
    }
    const read = new Set<string>()
    function play(thumb: (dt: number) => void, most = 150, until?: () => boolean) {
      let t = 0, asked = '', still = 0, n = 0
      fresh(); Object.assign(price, { calls: 0, faces: 0 }); read.clear()
      const dt = 1 / 60
      for (; t < most && g.crafts.on; t += dt) {
        if (n++ % 20 === 0) weigh()
        const w = now().want, how = w ? w.how + (w.kind || '') : ''
        if (how !== asked) { asked = how; still = how ? 0.15 : 0 }
        if (still > 0 && (still -= dt) <= 0) seen()
        if (still <= 0) thumb(dt)
        g.crafts.frame(dt)
        if (now()?.line) read.add(now().line)
        if (until?.()) break
      }
      return t
    }
    // A minute without a breath, and the runner takes this file for dead.
    const breath = () => new Promise((r) => setTimeout(r, 0))
    const idle = () => {}, quit = () => { for (let i = 0; i < 40 && g.crafts.on; i++) g.crafts.frame(1 / 30) }
    let shouts: string[] = []
    beforeAll(async () => {
      document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
      // @ts-ignore: plain JS game module
      await (await import('../../sever/game.js')).ready
      g = (window as any).sever; s = g.s
      s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
      Object.assign(s.count, { 'open:chest': 1, 'equip:weapon': 1 })
      s.built.push(...Array.from({ length: 6 }, (_, i) => ({ t: 'wardrobe', x: i, z: -14, rot: 0 })))
    }, 180000)
    beforeEach(() => { size(SIZES[0]); if (g.panel.mode) g.panel.close(true); g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()); Object.assign(s, { zone: 0, step: 99, time: 5000, hp: 90, food: 90, water: 90, skills: {} }); fresh(7); let dice = 4711; vi.spyOn(Math, 'random').mockImplementation(() => (dice = (dice * 16807) % 2147483647) / 2147483647); shouts = []; for (const q of ['error', 'warn'] as const) vi.spyOn(console, q).mockImplementation((...a) => { shouts.push(a.map(String).join(' ').slice(0, 400)) }) })
    // The dice fall the same way in every run.
    afterEach(async () => { vi.restoreAllMocks(); s.zone = 0; if (g.crafts.on) { g.crafts.close(); quit() } await breath() })

    for (const [i, n] of [1, 4, 7, 12, 99].entries()) for (const [who, thumb] of [['good', good], ['clumsy', clumsy]] as const) for (const times of [0, 2]) {
      if (who === 'clumsy' && (n === 1 || n === 99) && !times) continue
      it([n, who, times ? 'the third time' : 'the first time'].join(' '), () => {
        size(SIZES[i % 4]); home(for2(n, 2), times, HOUSES[i % 4]); fresh(n + times)
        const made = s.count['craft:' + k] || 0, xp = s.xp; let told: any, line = '', used: any
        expect(starts(n)).toBe(true)
        const sec = play(thumb, 150, () => { const q = now()?.k.log?.[0]; if (q && !used) used = has(); if (q?.skill !== undefined) { told = q; line = now().line || line } return false })
        const want = labor.yieldOf(n, told.skill), left = Object.keys(cost).map(() => 2)
        console.info([k, n, who, times].join(' ').padEnd(22), sec.toFixed(1) + ' s', JSON.stringify(told), '|', price.calls, 'calls', price.faces, 'faces')
        // All of it was his as soon as it was off the fire, and not a thing more or less was taken for it.
        expect([g.crafts.on, used, has(), s.stove.mine, shouts]).toEqual([false, [...left, want], [...left, want], undefined, []])
        expect([line, (s.count['craft:' + k] || 0) - made, s.count['by:' + k], s.count['go:' + k], s.count['table:' + k]]).toEqual([labor.verdict(k, n, want, told.skill), want, times * 3 + want, times + 1, times + 1])
        expect(s.xp).toBeGreaterThan(xp)
        // The first one ever costs nothing, whatever he does.
        if (!times) expect(told.skill).toBeGreaterThanOrEqual(0)
        if (who === 'good') { expect([told.skill, want]).toEqual([1, labor.yieldOf(n, 1)]); expect(sec).toBeGreaterThan(o.sec[0] * (times ? 0.6 : 1)); expect(sec).toBeLessThan(o.sec[1]) }
        // Not more than his phone draws without effort. What lies beside the picture is counted here as well, on the glass it is less.
        expect(price.calls, 'calls').toBeLessThanOrEqual(o.calls || 250); expect(price.faces, 'faces').toBeLessThanOrEqual(300000)
        expect([document.querySelector('#hands'), document.body.classList.contains('handmade')]).toEqual([null, false])
      })
    }
    // How sure is it? MANY=40 cooks it so often, every time with other dice, and says what has come of it: a good hand should never fail, a clumsy one now and then.
    const MANY = Number((globalThis as any).process?.env?.MANY || 0)
    it.runIf(MANY)('many times over', async () => {
      for (const [who, thumb] of [['good', good], ['clumsy', clumsy]] as const) for (const times of [0, 2, 7]) {
        const list: string[] = [], why: string[] = []
        for (let i = 0; i < MANY; i++) {
          let dice = 1000 + i * 77 + times; vi.spyOn(Math, 'random').mockImplementation(() => (dice = (dice * 16807) % 2147483647) / 2147483647)
          home(for2(4), times); fresh(i * 31 + times); starts(3); let told: any; const sec = play(thumb, 150, () => { const q = now()?.k.log?.[0]; if (q?.skill !== undefined) told = q; return false }); list.push(told.skill + ''); if (told.skill < 1) why.push(JSON.stringify({ i, ...told, in: +sec.toFixed(1) })); if (g.panel.mode) g.panel.close(true); await breath()
        }
        console.info(['MANY', k, who, times].join(' '), JSON.stringify(list.reduce((m: any, v) => ((m[v] = (m[v] || 0) + 1), m), {})), why.slice(0, 6).join(' '))
      }
    })
    it('costs nothing when he leaves before it is off the fire, and afterwards all of it is his, whenever he goes', async () => {
      let before = 0, after = 0
      for (let i = 0; i < 16; i++) {
        await breath()
        home(for2(7, 2), i % 3 ? 2 : 0); const had = has()
        expect(starts(7)).toBe(true)
        play(good, 0.2 + i * 1.35)
        let off = !!now()?.k.log || !g.crafts.on, mid = has()
        // The page goes away and comes back: then it is as he sees it.
        const kept = JSON.parse(localStorage.getItem('mindcrafti.sever.v3') || 'null'); if (off) expect([(stock.tally(kept.chest) as any)[k], kept.stove.mine]).toEqual([mid.at(-1), undefined])
        if (g.crafts.on) { if (i % 3 === 0) now().el.querySelector('.shut').dispatchEvent(new MouseEvent('click', { bubbles: true })); else if (i % 3 === 1) dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true })); else g.crafts.close() }
        quit()
        // The picture in which he goes may be the very one in which it comes off the fire.
        if (!off && !s.stove.mine && has().at(-1)) { off = true; mid = has() }
        expect([i, g.crafts.on, document.querySelector('#hands'), s.stove.mine]).toEqual([i, false, null, undefined])
        if (off) { after++; expect([i, has()]).toEqual([i, mid]); expect(mid.at(-1)).toBeGreaterThanOrEqual(6) } else { before++; expect([i, has(), s.count['table:' + k] || 0]).toEqual([i, had, i % 3 ? 2 : 0]) }
        if (g.panel.mode) g.panel.close(true)
      }
      expect([before > 5, after > 1, shouts]).toEqual([true, true, []])
    })
    it('opens from the window of his stove with as many as he has chosen there, and after a while he stands in it again, one tap from the next', async () => {
      const o2 = g.world.objects.find((v: any) => v.t === 'stove')
      for (const times of [0, 6]) {
        home(for2(10), times); Object.assign(s, { x: o2.x, z: o2.z + 0.9, l: 0 })
        g.panel.open('craft', { tab: 'stove', recipe: k, times: 5 })
        expect([g.panel.mode, op('make').textContent?.replace(/\s/g, ' '), document.querySelector('.knack')?.textContent]).toEqual(['craft', 'Приготовить, 5своими руками', 'Ещё ' + table.leftTo(s, k) + ', и делаете сразу'])
        op('make').click(); for (let i = 0; i < 90 && !g.crafts.on; i++) g.update(1 / 30)
        expect([g.panel.mode, g.crafts.on, has()]).toEqual([null, true, [...Object.values(cost).map((v) => v * 10), 0]])
        play(good)
        expect([g.crafts.on, has()]).toEqual([false, [...Object.values(cost).map((v) => v * 5), 6]])
        if (!times) expect(g.panel.mode).toBe(null); else expect([g.panel.mode, document.querySelector('#overlay')?.textContent?.includes(labor.verdict(k, 5, 6, 1)), op('make').disabled]).toEqual(['craft', true, false])
        if (g.panel.mode) g.panel.close(true)
        await breath()
      }
    })
    it('is there at once as soon as his hands know it, and not one more than he has asked for', async () => {
      home(for2(9), 2); s.count['clean:' + k] = table.CLEANS
      expect([starts(5), g.crafts.on, has()]).toEqual([true, false, [...Object.values(cost).map((v) => v * 4), 5]])
      // Three clean ones are enough, and the tenth time in any case. What cooked on his stove by itself before there was this game has taught him nothing.
      home({ ...for2(12) }); for (let i = 0; i < 3; i++) { expect(starts(2)).toBe(true); expect(g.crafts.on).toBe(true); play(good); await breath() } expect([table.mastered(s, k), s.count['go:' + k], has().at(-1)]).toEqual([true, 3, 6])
      home(for2(2), 9); expect(table.mastered(s, k)).toBe(true); home(for2(2)); s.count['before:' + k] = 40; expect([table.mastered(s, k), table.leftTo(s, k)]).toEqual([false, 9])
      expect(shouts).toEqual([])
    })
    it('gets shorter with every time he has cooked it', async () => {
      const sec = async (times: number) => { let all = 0; for (let i = 0; i < 2; i++) { home(for2(9), times); starts(3); all += play(good) / 2; if (g.panel.mode) g.panel.close(true); await breath() } return all }, list: number[] = []; for (const n of [0, 3, 7]) list.push(await sec(n))
      console.info(k, list.map((t) => t.toFixed(1)).join(', '))
      for (let i = 1; i < list.length; i++) expect(list[i]).toBeLessThan(list[i - 1]); expect(list[2]).toBeLessThan(list[0] * 0.72)
    })
    it('says one short line at a time, in Russian, and nothing any more after the second time but what has come of it', async () => {
      const all = new Set<string>()
      for (const [times, thumb] of [[0, good], [1, clumsy], [1, good]] as const) { home(for2(9), times); fresh(3); starts(7); play(thumb); expect(read.size).toBeGreaterThan(2); expect(read.size).toBeLessThanOrEqual((o.lines || 6) + 1); read.forEach((t) => all.add(t)); await breath() }
      for (const t of all) { expect(t.length, t).toBeLessThanOrEqual(48); expect(t).not.toMatch(/[–—]|[a-z]|ты\b|%/i) }
      for (const times of [2, 5]) { home(for2(9), times); starts(7); play(good); expect([...read]).toEqual([labor.verdict(k, 7, 8, 1)]); if (g.panel.mode) g.panel.close(true); await breath() }
    })
    it('takes what there is, and asks for a free place before he begins', () => {
      home(for2(3)); expect(starts(9)).toBe(true); play(good); expect(has()).toEqual([...Object.keys(cost).map(() => 0), 3])
      // Everything is full, and nothing gets free: he does not cook for nothing.
      const fill = () => { while (stock.room(s) - stock.used(s) > 0) s.chest.push(inv.make('stone', ITEMS.stone.max)); for (let i = 0; i < inv.slotCount(s); i++) s.bag[i] = inv.make('stone', ITEMS.stone.max) }
      home(for2(5, 9)); expect(labor.start(s, 'stove', k, 2)).toBe(true); fill(); const had = has(); expect([labor.fits(s, k), g.crafts.open('stove'), g.crafts.on, has()]).toEqual([false, false, false, had])
      // Somebody has been at the shelves meanwhile.
      const [first, each] = Object.entries(cost)[0]!; home(for2(7), 2); starts(7); play(good, 3); s.chest = s.chest.filter((q: any) => q?.k !== first); lay({ [first]: each * 3 }); play(good); expect([g.crafts.on, has().at(-1), s.stove.mine, shouts]).toEqual([false, 4, undefined, []])
    })
    it('cooks by itself as before where the picture cannot be shown', () => {
      home(for2(4)); expect(labor.start(s, 'stove', k, 2)).toBe(true); const spy = vi.spyOn(document, 'createElement').mockImplementationOnce(() => { throw new Error('no picture') })
      expect([g.crafts.open('stove'), g.crafts.on, labor.fires(s)]).toEqual([false, false, ['stove']]); spy.mockRestore(); shouts = []
      for (let t = 0; t < 40 && s.stove.mine; t += 0.5) g.update(0.5); expect(has()).toEqual([...Object.values(cost).map((v) => v * 2), 2])
    })
    it('goes on with whatever happens to his fingers and to his phone', () => {
      home(for2(9), 2); starts(7)
      const el = now().el, put = (type: string, [x, y]: At, id: number, first?: boolean) => el.dispatchEvent(Object.assign(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true }), { pointerId: id, pointerType: 'touch', isPrimary: first })), run = (sec: number) => { for (let t = 0; t < sec; t += 1 / 60) g.crafts.frame(1 / 60) }
      for (let i = 0; i < 9 && g.crafts.on && pan()?.phase === 'own'; i++) {
        play(good, 1.1)
        // Somebody rings; both thumbs are there; the glass has lost a finger and never says so; he turns the phone, and looks at something else for a minute.
        put('pointerdown', [500, 250], 11, true); run(0.05); put('pointerdown', [200, 250], 12, false); run(0.05); put('pointermove', [240, 220], 12, false); put('pointermove', [560, 250], 11, true); run(0.1); put('pointercancel', [560, 250], 11, true); run(0.05); put('pointercancel', [240, 220], 12, false); run(0.05); if (!g.crafts.on) break; expect(now().k.thumb.down).toBe(false)
        put('pointerdown', [400, 250], 21 + i, true); run(0.05); put('pointerdown', [300, 250], 41 + i, true); run(0.05); put('pointerup', [300, 250], 41 + i, true); run(0.05)
        size([393, 852]); run(0.1); if (!g.crafts.on) break; expect(now().cam.aspect).toBeCloseTo(393 / 852, 3); size([852, 393]); run(0.05); dispatchEvent(new Event('blur')); g.crafts.frame(60)
      }
      play(good); expect([g.crafts.on, (has().at(-1) ?? 0) >= 6, shouts]).toEqual([false, true, []])
    })
    it('shows him again what to do when he has not cooked it for long and does nothing', async () => {
      const shown = () => !!now() && !now().el.querySelector('.finger').hidden
      // The first times the small hand is there as soon as there is something to do. Later he sees for himself, and it only comes when he has forgotten it.
      for (const [times, least, most] of [[0, 0, 3.6], [2, 1.2, 5.6]] as const) { home(for2(9), times); starts(5); play(idle, 12, () => !!now()?.want); const t = play(idle, 12, shown); expect([times, shown()]).toEqual([times, true]); expect(t, times + ' goes').toBeGreaterThan(least); expect(t, times + ' goes').toBeLessThan(most); g.crafts.close(); quit(); await breath() }
      // Whoever goes on by himself never sees it.
      home(for2(9), 2); starts(5); let was = false; play(good, 60, () => { was ||= pan()?.phase === 'own' && shown(); return false }); expect([was, shouts]).toEqual([false, []])
    })
    it('comes out as well for somebody who never lifts his thumb', async () => {
      for (const times of [0, 2]) {
        home(for2(9), times); starts(5); let told: any; const sec = play(stays, 90, () => { const q = now()?.k.log?.[0]; if (q?.skill !== undefined) told = q; return false }); console.info(k, 'without lifting the thumb', sec.toFixed(1) + ' s', JSON.stringify(told))
        expect([g.crafts.on, told?.skill, has().at(-1), shouts]).toEqual([false, 1, labor.yieldOf(5, 1), []]); expect(sec).toBeLessThan(o.sec[1] * 1.3); if (g.panel.mode) g.panel.close(true); await breath()
      }
    })
    it('lets him cook while his palm or his other thumb lies on the glass, whichever of them was there first', async () => {
      for (const late of [0, 3]) {
        home(for2(9), 2); starts(5); const el = now().el; let there = false, told: any, t = 0
        const palm = () => { there = true; el.dispatchEvent(Object.assign(new MouseEvent('pointerdown', { clientX: 48, clientY: H - 44, bubbles: true, cancelable: true }), { pointerId: 77, pointerType: 'touch', isPrimary: !late })) }; if (!late) palm()
        const sec = play(good, 90, () => { t += 1 / 60; if (!there && t > late) palm(); const q = now()?.k.log?.[0]; if (q?.skill !== undefined) told = q; return false }); console.info(k, 'with a palm on the glass', sec.toFixed(1) + ' s', JSON.stringify(told))
        expect([late, g.crafts.on, told?.skill, shouts]).toEqual([late, false, 1, []]); expect(sec).toBeLessThan(o.sec[1] * 1.3); if (g.panel.mode) g.panel.close(true); await breath()
      }
    })
    it('leaves nothing behind: no drawing, no class, no finger', () => {
      home(for2(9), 2); starts(7)
      const own = new Set<any>(), gone = new Set<any>(), lent = new Set<any>(); g.scene.traverse((m: any) => m.geometry && lent.add(m.geometry))
      const look = () => now()?.scene.traverse((m: any) => { if (m.geometry && !lent.has(m.geometry) && !m.geometry.userData.shared && !own.has(m.geometry)) { own.add(m.geometry); m.geometry.addEventListener('dispose', () => gone.add(m.geometry)) } }), lost = vi.fn(); lent.forEach((q: any) => q.addEventListener('dispose', lost))
      look(); play(good, 60, () => { look(); return false }); look()
      expect([g.crafts.on, document.querySelector('#hands'), document.body.classList.contains('handmade')]).toEqual([false, null, false])
      expect(own.size).toBeGreaterThan(15); expect(own.size - gone.size, 'drawings that are still there').toBeLessThanOrEqual(2)
      // What the yard has lent is still whole.
      expect(lost).not.toHaveBeenCalled()
    })
    it('has nothing hanging in the air when it stands on his table', () => {
      home(for2(9), 2); starts(7); play(good, 90, () => pan()?.phase === 'table'); play(idle, 1.9); const { dish } = pan(), ray = new Raycaster(), M = new Matrix4(), all: any[] = []; dish.g.updateWorldMatrix(true, true); dish.g.traverseVisible((m: any) => { if (m.isMesh) all.push(m) })
      // Whatever is small and lies on the food, a berry, a grain, a leaf: close under it there is something, straight down or a little aside: it may lie in a hollow. What swims has the soup around its middle, so it is looked for from a little above.
      const down = Array.from({ length: 9 }, (_, j) => (j ? [Math.cos(j * 0.785) * 0.75, -0.66, Math.sin(j * 0.785) * 0.75] : [0, -1, 0])) as [number, number, number][]
      const far: string[] = []; let small = 0
      for (const m of all) { if (!m.isInstancedMesh) continue; if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); m.boundingSphere = null
        for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, M); const r = m.geometry.boundingSphere.radius * M.getMaxScaleOnAxis(); if (r < 1e-5 || r > 0.014) continue; small++; const p = m.geometry.boundingSphere.center.clone().applyMatrix4(M).applyMatrix4(m.matrixWorld); const under = Math.min(...down.map((v, j) => { const up = j ? 0 : 0.012; ray.set(p.clone().setY(p.y + up), p.clone().set(...v).normalize()); const hit = ray.intersectObjects(all, false).find((h: any) => h.object !== m || h.instanceId !== i); return hit ? Math.abs(hit.distance - up) : 9 })); if (under > r + 0.012) far.push([m.geometry.type, i, 'of', m.count, 'hangs', Math.round(under * 1000)].join(' ')) } }
      expect(far.join('; ')).toBe(''); expect(shouts).toEqual([]); if (k !== 'pie') expect(small).toBeGreaterThan(3)
    })
    it('can go in the middle of the last picture, by one tap', () => {
      home(for2(9), 2); starts(7); play(good, 90, () => pan()?.phase === 'table'); const all = has(); play(idle, 1.3); expect(g.crafts.on).toBe(true)
      const t = play(() => { const { el } = now(); el.dispatchEvent(Object.assign(new MouseEvent('pointerdown', { clientX: 400, clientY: 200, bubbles: true }), { pointerId: 5, pointerType: 'touch', isPrimary: true })) }, 3); expect([g.crafts.on, has()]).toEqual([false, all]); expect(t).toBeLessThan(0.7)
    })
    // opens(n, times): he stands before his fire and n are ordered, times: so often he has cooked it. put(type, place): what his thumb does, run(sec): time goes by, and nobody does anything.
    const put = (type: string, [x, y]: At) => now()?.el.dispatchEvent(Object.assign(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true }), { pointerId: 3, pointerType: 'touch', isPrimary: true }))
    o.more?.({ opens: (n: number, times = 0) => { home(for2(n + 4), times); return starts(n) }, play, good, stays, idle, now, pan, put, run: (sec: number, until?: () => boolean) => play(idle, sec, until), read, quit, breath })
  })
}
