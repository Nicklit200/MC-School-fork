import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { thumbs, type At } from './severThumbs'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 90000, hookTimeout: 60000 })

// He roasts his meat himself, in the real game and through its real door: only the renderer is made of paper. As in severCrafts.test.ts a robot has one thumb, once a good one, and
// once a clumsy one.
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
import * as pit from '../../sever/campfire.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import * as table from '../../sever/table.js'
// @ts-ignore: plain JS game module
import { ITEMS } from '../../sever/data.js'
const SIZES: At[] = [[852, 393], [734, 343], [667, 375], [932, 430]]
describe('Sever: he roasts it himself, in the game', () => {
  let g: any, s: any, W = 852, H = 393
  const now = () => g.crafts.now, fire = () => now()?.k.roast
  const size = ([w, h]: At) => { [W, H] = [w, h]; Object.assign(window, { innerWidth: w, innerHeight: h }) }
  const { at, good, clumsy, fresh } = thumbs(() => now(), () => [W, H])
  // Places to touch lie free on the glass, away from the cross.
  const free = (p: any, what: string) => { const [x, y] = at(p), said = what + ' at ' + [x, y].map(Math.round); for (const [v, max] of [[x, W], [y, H]]) { expect(v, said).toBeGreaterThan(18); expect(v, said).toBeLessThan(max - 14) } expect(x > W - 56 && y < 56, said + ' under the cross').toBe(false) }
  const seen = () => { const w = now()?.want; if (w) for (const p of w.how === 'swipe' ? w.path : w.how === 'drag' ? [w.from, w.to] : [w.at]) free(p, w.how + ' ' + (w.kind || '')) }

  const lay = (things: Record<string, number>) => { for (const [k, n] of Object.entries(things)) for (let r = n; r > 0;) { const m = Math.min(r, ITEMS[k].max || 1); s.chest.push(inv.make(k, m)); r -= m } stock.arrange(s) }
  const goods = () => stock.tally([...s.chest, ...s.bag]) as Record<string, number>, has = () => [goods().meat || 0, pit.fuel(s), s.fire.heat, goods().roast || 0]
  // So often he has done it already. None of it was without a mistake, or his hands would know it.
  const camp = (things: Record<string, number>, times = 0) => {
    s.chest.length = 0; s.bag.fill(null); s.fire = { t: 'fire', heat: 0 }; s.zone = 0
    for (const k of Object.keys(s.count)) if (/^(clean|table|before|go|by|hint):/.test(k)) delete s.count[k]
    if (times) Object.assign(s.count, { 'go:campfire': times, 'by:roast': times * 3, 'table:roast': times })
    lay(things); const o = g.world.objects.find((v: any) => v.t === 'fire'); Object.assign(s, { x: o.x + 1.25, z: o.z, l: 0 })
  }
  const op = (k: string) => document.querySelector('#overlay [data-op="' + k + '"]') as HTMLButtonElement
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
  const read = new Set<string>()
  function play(thumb: (dt: number) => void, most = 120, until?: () => boolean) {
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
  beforeEach(() => { size(SIZES[0]); if (g.panel.mode) g.panel.close(true); g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()); Object.assign(s, { zone: 0, step: 99, wave: 0, time: 5000, hp: 90, food: 90, water: 90 }); fresh(7); let dice = 4711; vi.spyOn(Math, 'random').mockImplementation(() => (dice = (dice * 16807) % 2147483647) / 2147483647); shouts = []; for (const k of ['error', 'warn'] as const) vi.spyOn(console, k).mockImplementation((...a) => { shouts.push(a.map(String).join(' ').slice(0, 400)) }) })
  // Where the fat drips is the same in every run. A breath after every go: a minute without one, and the runner takes this file for dead.
  afterEach(async () => { vi.restoreAllMocks(); s.zone = 0; s.wave = 0; if (g.crafts.on) { g.crafts.close(); quit() } await new Promise((r) => setTimeout(r, 0)) })

  for (const [i, n] of [1, 4, 7, 12, 99].entries()) for (const [who, thumb] of [['good', good], ['clumsy', clumsy]] as const) for (const times of [0, 2]) {
    if (who === 'clumsy' && (n === 1 || n === 99) && !times) continue
    it([n, who, times ? 'the third time' : 'the first time'].join(' '), () => {
      size(SIZES[i % 4]); camp({ meat: n + 3, log: 40 }, times); fresh(n + times)
      const made = s.count.roast || 0, xp = s.xp; let told: any, line = '', used: any
      expect(g.crafts.open('fire', n)).toBe(true)
      const sec = play(thumb, 120, () => { const q = now()?.k.log?.[0]; if (q && !used) used = has(); if (q?.skill !== undefined) { told = q; line = now().line || line } return false })
      const want = labor.yieldOf(n, told.skill), logs = Math.ceil(n / pit.LASTS)
      console.info([n, who, times].join(' ').padEnd(14), sec.toFixed(1) + ' s', 'skill', told.skill, told.inside, told.a.map((v: number) => v.toFixed(2)).join('/'), 'soot', told.soot.map((v: number) => v.toFixed(2)).join('/'), '|', price.calls, 'calls', price.faces, 'faces')
      // All of it was his as soon as he had taken it off: meat and wood as the fire wants it, and as many as it is worth.
      expect([g.crafts.on, used, has(), shouts]).toEqual([false, [3, 40 - logs, logs * pit.LASTS - n, want], [3, 40 - logs, logs * pit.LASTS - n, want], []])
      expect([line, (s.count.roast || 0) - made, s.count['by:roast'], s.count['go:campfire'], s.count['table:roast']]).toEqual([labor.verdict('roast', n, want, told.skill), want, times * 3 + want, times + 1, times + 1])
      expect(s.xp).toBeGreaterThan(xp)
      // The first one ever costs nothing, whatever he does.
      if (!times) expect(told.skill).toBeGreaterThanOrEqual(0)
      if (who === 'good') { expect([told.skill, told.inside, want]).toEqual([1, 'juicy', labor.yieldOf(n, 1)]); expect(sec).toBeGreaterThan(14); expect(sec).toBeLessThan(30) }
      // Not more than his phone draws without effort. What lies beside the picture is counted here as well, on the glass it is less.
      expect(price.calls, 'calls').toBeLessThanOrEqual(250)
      expect([document.querySelector('#hands'), document.body.classList.contains('handmade')]).toEqual([null, false])
    })
  }
  it('costs nothing when he leaves before it is off the fire, and afterwards all of it is his, whenever he goes', () => {
    let before = 0, after = 0
    for (let i = 0; i < 26; i++) {
      camp({ meat: 9, log: 9 }, i % 3 ? 2 : 0); s.fire.heat = i % 3
      const had = has()
      expect(g.crafts.open('fire', 7)).toBe(true)
      play(good, 0.2 + i * 0.95)
      const off = !!now()?.k.log || !g.crafts.on, mid = has()
      // The page goes away and comes back: then it is as he sees it.
      const kept = JSON.parse(localStorage.getItem('mindcrafti.sever.v3') || 'null'); if (off) expect([stock.tally(kept.chest).roast, kept.fire.heat]).toEqual([mid[3], mid[2]])
      if (g.crafts.on) { if (i % 3 === 0) now().el.querySelector('.shut').dispatchEvent(new MouseEvent('click', { bubbles: true })); else if (i % 3 === 1) dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true })); else s.wave = 1 }
      quit(); s.wave = 0
      expect([i, g.crafts.on, document.querySelector('#hands')]).toEqual([i, false, null])
      if (off) { after++; expect([i, has()]).toEqual([i, mid]); expect(mid[3]).toBeGreaterThanOrEqual(6); expect(mid[0]).toBe(2) } else { before++; expect([i, has(), s.count['table:roast'] || 0]).toEqual([i, had, i % 3 ? 2 : 0]) }
      if (g.panel.mode) g.panel.close(true)
    }
    expect([before > 8, after > 2, shouts]).toEqual([true, true, []])
  })
  it('opens from the window of the campfire with as many as he has chosen there, and after a while he stands in it again, one tap from the next', () => {
    for (const times of [0, 6]) {
      camp({ meat: 20, log: 20 }, times)
      g.panel.open('fire', { times: 5 })
      expect([g.panel.mode, op('roast').textContent, document.querySelector('.hearth .knack')?.textContent]).toEqual(['fire', 'Пожарить, 5', 'Ещё ' + table.leftTo(s, 'roast') + ', и делаете сразу'])
      op('roast').click()
      expect([g.panel.mode, g.crafts.on, has()]).toEqual([null, true, [20, 20, 0, 0]])
      play(good)
      expect([g.crafts.on, has()]).toEqual([false, [15, 18, 1, 6]])
      if (!times) expect(g.panel.mode).toBe(null); else expect([g.panel.mode, document.querySelector('.hearth .won')?.textContent, op('roast').disabled, $('.spit > i').length]).toEqual(['fire', 'Чисто! 6 кусков вместо 5', false, 5])
      if (g.panel.mode) g.panel.close(true)
    }
  })
  const $ = (q: string) => [...document.querySelectorAll(q)]
  it('is there at once as soon as his hands know it, and not one more than he has asked for', () => {
    camp({ meat: 20, log: 20 }, 2); s.count['clean:roast'] = table.CLEANS
    g.panel.open('fire', { times: 5 }); op('roast').click()
    expect([g.crafts.on, g.panel.mode, has(), document.querySelector('.hearth .knack')?.textContent]).toEqual([false, 'fire', [15, 18, 1, 5], 'Освоено'])
    // And through the door as well.
    g.panel.close(true); expect([g.crafts.open('fire', 4), g.crafts.on, has(), s.count['table:roast']]).toEqual([true, false, [11, 17, 0, 9], expect.any(Number)])
    // Three clean ones are enough, and the tenth time in any case.
    camp({ meat: 30, log: 30 }); for (let i = 0; i < 3; i++) { expect(g.crafts.open('fire', 2)).toBe(true); play(good) } expect([table.mastered(s, 'roast'), s.count['go:campfire'], has()[3]]).toEqual([true, 3, 6])
    camp({ meat: 9, log: 9 }, 9); expect(table.mastered(s, 'roast')).toBe(true)
    expect(shouts).toEqual([])
  })
  it('gets shorter with every time he has done it', () => {
    const sec = (times: number) => { let all = 0; for (let i = 0; i < 4; i++) { camp({ meat: 9, log: 9 }, times); g.crafts.open('fire', 3); all += play(good) / 4; if (g.panel.mode) g.panel.close(true) } return all }, list = [0, 2, 5, 8].map(sec)
    console.info(list.map((t) => t.toFixed(1)).join(', '))
    for (let i = 1; i < list.length; i++) expect(list[i]).toBeLessThan(list[i - 1]); expect(list[3]).toBeLessThan(list[0] * 0.66)
  })
  it('says one short line at a time, in Russian, and nothing any more after the second time but what has come of it', () => {
    const all = new Set<string>()
    for (const [times, thumb] of [[0, good], [1, clumsy], [1, good]] as const) { camp({ meat: 9, log: 9 }, times); fresh(3); g.crafts.open('fire', 7); play(thumb); expect(read.size).toBeGreaterThan(4); read.forEach((t) => all.add(t)) }
    for (const t of all) { expect(t.length, t).toBeLessThanOrEqual(48); expect(t).not.toMatch(/[–—]|[a-z]|ты\b|%/i) }
    for (const times of [2, 5]) { camp({ meat: 9, log: 9 }, times); g.crafts.open('fire', 7); play(good); expect([...read]).toEqual(['Чисто! 8 кусков вместо 7']); if (g.panel.mode) g.panel.close(true) }
  })
  it('asks for meat, wood and a free place before he sits down, and takes as many as there is wood for', () => {
    camp({ log: 5 }); expect([g.crafts.open('fire', 1), g.crafts.on]).toEqual([false, false])
    camp({ meat: 5 }); expect([g.crafts.open('fire', 1), g.crafts.on]).toEqual([false, false])
    camp({ meat: 9, log: 1 }); expect(g.crafts.open('fire', 9)).toBe(true); play(good); expect(has()).toEqual([6, 0, 0, 3])
    // Everything is full, and nothing gets free: he does not work for nothing.
    const fill = (left = 0) => { while (stock.room(s) - stock.used(s) > left) s.chest.push(inv.make('stone', ITEMS.stone.max)); for (let i = 0; i < inv.slotCount(s); i++) s.bag[i] = inv.make('stone', ITEMS.stone.max) }
    camp({ meat: 10, log: 5 }); s.chest = s.chest.map((o: any) => (o?.k === 'meat' ? inv.make('meat', 10) : o)); fill(); const had = JSON.stringify([s.chest, s.bag])
    expect([pit.fits(s, 2), g.crafts.open('fire', 2), g.crafts.on, JSON.stringify([s.chest, s.bag]) === had]).toEqual([false, false, false, true])
    g.panel.open('fire', { times: 2 }); op('roast').click(); expect([g.crafts.on, has()]).toEqual([false, [10, 5, 0, 0]]); g.panel.close(true)
    // All of the meat goes, and its place is free: what he has won on top lies on the shelves that are full.
    expect(g.crafts.open('fire', 10)).toBe(true); play(good); expect([has(), shouts]).toEqual([[0, 1, 2, 11], []])
  })
  it('gives him what is left when somebody has been at the shelves meanwhile', () => {
    camp({ meat: 9, log: 9 }, 2); g.crafts.open('fire', 7); play(good, 6)
    s.chest = s.chest.filter((o: any) => o?.k !== 'meat'); lay({ meat: 4 })
    play(good); expect(has()).toEqual([0, 7, 2, 5])
    camp({ meat: 9, log: 9 }, 2); g.crafts.open('fire', 7); play(good, 6); s.chest = s.chest.filter((o: any) => o?.k !== 'meat'); play(good)
    expect([g.crafts.on, has(), [...read].filter((t) => /кус/.test(t)), shouts]).toEqual([false, [0, 9, 0, 0], [], []])
  })
  // Up to the moment when it lies before him on the board and wants to be cut.
  const board = (things: Record<string, number> = { meat: 9, log: 9 }, times = 2) => { camp(things, times); g.crafts.open('fire', 7); play(good, 60, () => now()?.k.log && now().want?.how === 'pull'); return now().el as HTMLElement }
  const touch = (el: HTMLElement, type: string, [x, y]: At, id = 31) => el.dispatchEvent(Object.assign(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true }), { pointerId: id, pointerType: 'touch', isPrimary: true })), steps = (sec: number) => { for (let t = 0; t < sec && g.crafts.on; t += 1 / 60) g.crafts.frame(1 / 60) }
  it('is cut with one stroke, whichever way he likes, but not by a thumb that only lies there', () => {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7]]) {
      const el = board(), x = W / 2 - 80 * dx, y = H / 2 - 80 * dy
      touch(el, 'pointerdown', [x, y]); for (let i = 1; i <= 12; i++) { steps(1 / 60); touch(el, 'pointermove', [x + (160 * dx * i) / 12, y + (160 * dy * i) / 12]) } steps(0.4); touch(el, 'pointerup', [x + 160 * dx, y + 160 * dy]); steps(0.1)
      expect([[dx, dy], fire()?.phase]).toEqual([[dx, dy], 'end']); g.crafts.close(); quit()
    }
    // He pulls it off the fire in one long pull, and his thumb stays where it is: the cut waits for him.
    camp({ meat: 9, log: 9 }, 2); g.crafts.open('fire', 7); play(good, 60, () => now()?.want?.kind === 'off'); const { el } = now()
    fresh(); touch(el, 'pointercancel', [0, 0], 3); steps(0.1); touch(el, 'pointerdown', [430, 120]); for (let i = 1; i <= 20; i++) { steps(1 / 60); touch(el, 'pointermove', [430, 120 + i * 11]) } steps(2.5)
    expect([fire().phase, now().want?.how]).toEqual(['cut', 'pull'])
    // From there he goes on as he likes.
    for (let i = 1; i <= 12; i++) { steps(1 / 60); touch(el, 'pointermove', [430 - i * 14, 340]) } steps(0.4); expect(fire().phase).toBe('end')
  })
  it('teaches him only what he has done well: his first piece costs nothing, but one that has gone to coal is no clean work', () => {
    const burnt = (times: number) => { camp({ meat: 9, log: 9 }, times); g.crafts.open('fire', 7); play(good, 20, () => fire()?.lies); steps(0.4); const { q } = fire(); q.a = [2.4, 2.2]; q.turns = 1; play(good); return [s.count['clean:roast'] || 0, has()[3], s.count['table:roast']] }
    expect([burnt(0), burnt(2)]).toEqual([[0, 7, 1], [0, 6, 3]])
    camp({ meat: 9, log: 9 }); g.crafts.open('fire', 7); play(good); expect(s.count['clean:roast']).toBe(1)
    // And nobody calls that ready.
    camp({ meat: 9, log: 9 }); g.crafts.open('fire', 7); play(good, 20, () => fire()?.lies); steps(0.4); Object.assign(fire().q, { a: [2.1, 0.9], turns: 1, down: 1 }); play(good); expect([read.has('Хватит, тяните к себе'), read.has('Готово, тяните к себе')]).toEqual([true, false])
  })
  it('shows him his piece from tip to tip at both ends of the iron, on a small phone and on a squarer glass as well', () => {
    for (const glass of [...SIZES, [1024, 768]] as At[]) {
      size(glass); camp({ meat: 9, log: 9 }, 2); g.crafts.open('fire', 3); play(good, 20, () => fire()?.lies); const { q, L, F } = fire(); q.left = 0; fresh(); touch(now().el, 'pointercancel', [0, 0], 3); steps(0.6)
      for (const x of [-1, 0, 1]) { q.x = x; q.a = [0.5, 0]; steps(0.7); for (const tip of [-1, 1]) { const [px, py] = now().k.pixels(L.p.clone().addScaledVector(F.u, tip * 0.188)), said = [glass, x, tip].join(' '); expect(px, said).toBeGreaterThan(4); expect(px, said).toBeLessThan(W - 4); expect(py, said).toBeGreaterThan(60); expect(py, said).toBeLessThan(H - 60) } }
      g.crafts.close(); quit()
    }
  })
  it('shows one arm of his, before whatever it would touch: no iron goes through his sleeve, and the other one never flies through the picture', () => {
    camp({ meat: 9, log: 9 }, 2); g.crafts.open('fire', 7); const { right, left } = now().k; let both = left.mesh.visible, one = 0
    const seen: number[][] = [], R = { getContext: () => ({ depthRange: (...a: number[]) => seen.push(a) }) }; right.mesh.onBeforeRender(R); right.mesh.onAfterRender(R); expect(seen).toEqual([[0, expect.any(Number)], [0, 1]]); expect(seen[0][1]).toBeLessThan(0.5)
    play(good, 60, () => { both ||= left.mesh.visible; if (right.mesh.visible) one++; return false }); expect([both, one > 200, g.crafts.on]).toEqual([false, true, false])
  })
  // The fire in a camp, which he comes upon out there, has a file of its own: severCamp.test.ts.
  it('works at any other fire as well, with what he carries, and he sits where he stood', () => {
    camp({ meat: 9, log: 9 }, 2)
    s.zone = 2; Object.assign(s, { x: s.x - 2.4, z: s.z + 1 }); inv.give(s, 'meat', 4); inv.give(s, 'birchlog', 2)
    const bag = () => Object.fromEntries(['meat', 'birchlog', 'roast'].map((k) => [k, inv.sumOf(s.bag, k)])), chest = JSON.stringify(s.chest), o = g.world.objects.find((v: any) => v.t === 'fire')
    expect(g.crafts.open('fire', 9)).toBe(true); play(idle, 0.3)
    const h = fire().F.h, x = s.x - o.x, z = s.z - o.z, l = Math.hypot(x, z); expect([h.x, h.z].map((v: number) => +v.toFixed(3))).toEqual([x / l, z / l].map((v) => +v.toFixed(3)))
    play(good); expect([bag(), s.fire.heat, JSON.stringify(s.chest) === chest, shouts]).toEqual([{ meat: 0, birchlog: 0, roast: 4 }, 0, true, []])
  })
  it('is no place to sit down while they come over the fence or are after him: then the spit turns by itself', () => {
    camp({ meat: 9, log: 9 }, 2); s.wave = 1
    g.panel.open('fire', { times: 7 }); op('roast').click()
    expect([g.crafts.on, g.panel.mode, has()]).toEqual([false, 'fire', [9, 9, 0, 0]])
    // Five pieces fit on it, as before there was a game for it.
    const wait = (sec: number) => { for (let t = 0; t < sec; t += 1 / 30) g.panel.tick(1 / 30) }
    wait(2.7); expect(has()[3]).toBe(5); wait(2.6); expect([has(), g.crafts.on]).toEqual([[2, 6, 2, 7], false])
  })
  it('roasts it the old way where the picture cannot be shown', () => {
    camp({ meat: 9, log: 9 }, 2)
    const spy = vi.spyOn(document, 'createElement').mockImplementationOnce(() => { throw new Error('no picture') })
    expect([g.crafts.open('fire', 3), g.crafts.on]).toEqual([false, false]); spy.mockRestore(); shouts = []
    expect([g.roast(3), has()]).toEqual([3, [6, 8, 0, 3]])
    // From the window as well: he is back in it, and there the spit turns.
    camp({ meat: 9, log: 9 }, 2); const real = document.createElement.bind(document); vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => { if (/handiwork/.test(new Error().stack || '')) throw new Error('no picture'); return real(tag) }) as never)
    g.panel.open('fire', { times: 7 }); op('roast').click()
    expect([g.crafts.on, g.panel.mode, has()]).toEqual([false, 'fire', [9, 9, 0, 0]])
    for (let t = 0; t < 5.3; t += 1 / 30) g.panel.tick(1 / 30)
    expect(has()).toEqual([2, 6, 2, 7])
  })
  it('goes on with whatever happens to his fingers and to his phone', () => {
    camp({ meat: 9, log: 9 }, 2); g.crafts.open('fire', 7); play(good, 20, () => fire()?.lies)
    const el = now().el, put = (type: string, [x, y]: At, id: number, first?: boolean) => el.dispatchEvent(Object.assign(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true }), { pointerId: id, pointerType: 'touch', isPrimary: first })), run = (sec: number) => { for (let t = 0; t < sec; t += 1 / 60) g.crafts.frame(1 / 60) }, q = fire().q
    q.left = 0; q.flare = null; run(0.3)
    // His other thumb takes over where it is, and nothing jumps. When he lifts it the first one goes on.
    put('pointerdown', [500, 250], 11, true); run(0.05); put('pointerdown', [200, 250], 12, false); run(0.05); expect(q.x).toBe(0); put('pointermove', [240, 250], 12, false); put('pointermove', [560, 250], 11, true); run(0.1); const first = q.x; expect(first).toBeGreaterThan(0.2); expect(first).toBeLessThan(0.45)
    put('pointerup', [240, 250], 12, false); run(0.05); expect(q.x).toBe(first); put('pointermove', [600, 250], 11, true); run(0.1); expect(q.x).toBeGreaterThan(first + 0.2); const x = q.x
    // Somebody rings: he has let go, and the meat stays where it is.
    put('pointercancel', [600, 250], 11, true); run(0.2); expect([now().k.thumb.down, q.x]).toEqual([false, x])
    // The glass has lost a finger and never says so: the next first one takes over.
    put('pointerdown', [400, 250], 21, true); run(0.05); put('pointerdown', [300, 250], 22, true); run(0.1); put('pointermove', [260, 250], 22, true); run(0.1); expect(q.x).toBeLessThan(x); put('pointerup', [260, 250], 22, true)
    // He turns the phone in the middle, looks at something else for a minute, and goes on.
    size([393, 852]); run(0.2); expect(now().cam.aspect).toBeCloseTo(393 / 852, 3); size([852, 393]); run(0.1); dispatchEvent(new Event('blur')); g.crafts.frame(60); expect(g.crafts.on).toBe(true); expect(q.a[0]).toBeLessThan(1)
    play(good); expect([g.crafts.on, has()[3] >= 7, shouts]).toEqual([false, true, []])
  })
  it('counts for the story, and the next wish is there when he stands up', () => {
    camp({ meat: 5, log: 5 }); s.step = g.STEPS.findIndex((v: any) => v.tasks.some((t: any) => t.key === 'roast')); s.base = {}; s.count.roast = 0
    const id = s.step + 'roast'; delete s.count['done:' + id]; g.event('roast', 0)
    g.crafts.open('fire', 2); play(good); g.update(0.05)
    expect([s.count.roast, inv.progress(s, g.STEPS[s.step].tasks.find((t: any) => t.key === 'roast')), s.count['done:' + id]]).toEqual([2, 2, 1])
  })
  it('leaves nothing behind: no drawing, no class, no finger', () => {
    camp({ meat: 9, log: 9 }, 2); g.crafts.open('fire', 7)
    const own = new Set<any>(), gone = new Set<any>(), lent = new Set<any>(); g.scene.traverse((m: any) => m.geometry && lent.add(m.geometry))
    const look = () => now()?.scene.traverse((m: any) => { if (m.geometry && !lent.has(m.geometry) && !m.geometry.userData.shared && !own.has(m.geometry)) { own.add(m.geometry); m.geometry.addEventListener('dispose', () => gone.add(m.geometry)) } }), lost = vi.fn(); lent.forEach((q: any) => q.addEventListener('dispose', lost))
    look(); play(good, 60, () => { look(); return false }); look()
    expect([g.crafts.on, document.querySelector('#hands'), document.body.classList.contains('handmade')]).toEqual([false, null, false])
    expect(own.size).toBeGreaterThan(20); expect(own.size - gone.size, 'drawings that are still there').toBeLessThanOrEqual(2)
    // What the yard has lent is still whole.
    expect(lost).not.toHaveBeenCalled()
  })
})
