import { thumbs } from './severThumbs'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { START } from '../../sever/estate.js'
// @ts-ignore: plain JS game module
import { CLASSES, classOf } from '../../sever/pack.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import { ITEMS, LOOKS, RECIPES, WEARS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { cooked } from '../../sever/dishes.js'
// @ts-ignore: plain JS game module
import * as labor from '../../sever/labor.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// The windows of the storehouse, the stations and the way out, in the real game without a picture: only the renderer is
// made of paper.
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
// The house is drawn with pictures from a file, and nobody loads them here.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))

let g: any, s: any
const $ = (q: string) => document.querySelector(q) as HTMLElement, $$ = (q: string) => [...document.querySelectorAll(q)] as HTMLElement[]
const op = (k: string) => $('[data-op="' + k + '"]') as HTMLButtonElement, near = (t: string) => g.world.objects.find((o: any) => o.t === t)
const text = (q: string) => $(q)?.textContent?.replace(/\s+/g, ' ').trim()
const sum = (list: any[], k: string) => list.reduce((a, o) => a + (o?.k === k ? o.n : 0), 0), names = (list: any[]) => list.filter(Boolean).map((o) => o.k + o.n)
// Fingers.
const finger = (type: string, on: Element | Window, x = 0, y = 0) => on.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y }), { pointerId: 7, pointerType: 'touch' }))
const cell = (ref: string) => $('[data-slot="' + ref + '"]'), tap = (ref: string) => { finger('pointerdown', cell(ref)); finger('pointerup', window) }, twice = (ref: string) => { tap(ref); tap(ref) }
const drag = (from: string, to: Element | null) => { document.elementFromPoint = () => to; finger('pointerdown', cell(from), 10, 10); finger('pointermove', window, 60, 60); finger('pointermove', window, 90, 90); finger('pointerup', window, 90, 90) }
// The finger rests on it for so long: what stands on the plate above it then.
const rest = (ref: string, ms = 300) => {
  const own = vi.isFakeTimers()
  if (!own) vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  finger('pointerdown', cell(ref), 10, 10)
  vi.advanceTimersByTime(ms)
  const t = text('.about')
  finger('pointerup', window, 11, 10)
  if (!own) vi.useRealTimers()
  return t
}
const at = (list: any[], k: string) => list.findIndex((o) => o?.k === k)
const fill = (list: any[], things: Record<string, number>) => { list.fill(null); let i = 0; for (const [k, n] of Object.entries(things)) list[i++] = g.make(k, n) }
const open = (t: string) => { if (g.panel.mode) g.panel.close(true); g.use(near(t)) }
// Time passes in the open window: his hands and the fire go on in it, everything else stands still.
// He stands before the fire, and goes away at once. There is no furnace in this yard, only what the save says: he is led there.
const visit = () => { expect(g.crafts.open('furnace')).toBe(true); g.crafts.close(); for (let i = 0; i < 20 && g.crafts.on; i++) g.crafts.frame(0.05); expect(g.crafts.on).toBe(false) }
const pass = (sec: number, dt = 1 / 30) => { for (let t = 0; t < sec - 1e-9; t += dt) g.panel.tick(dt) }

beforeAll(async () => {
  document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
  // @ts-ignore: plain JS game module
  const game = await import('../../sever/game.js')
  await game.ready
  g = (window as any).sever
  s = g.s
  s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
}, 60000)
beforeEach(() => {
  if (g.panel.mode) g.panel.close(true)
  g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
  Object.assign(s, { zone: 0, x: -4, z: -1, hp: 100, food: 60, water: 60, step: 99, buff: null, built: [], chest: Array(15).fill(null), fire: { t: 'fire', heat: 0 }, roads: {} })
  Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'once:gate': 1, 'open:chest': 1 })
  s.bag.fill(null)
  s.gear = { weapon: null, gun: null, knife: null, back: null, quick: null, head: null, body: null, legs: null, feet: null }
  s.skills = {}
  g.setAuto(false)
  g.update(0.1)
})
afterEach(() => { vi.useRealTimers(); document.querySelectorAll('.brought').forEach((e) => e.remove()) })

describe('Sever storehouse window', () => {
  it('has the tabs of the packing window, and what is not there is pale', () => {
    for (const k of Object.keys(ITEMS)) expect(Object.keys(CLASSES), k).toContain(classOf(k))
    const tabs = () => $$('.stock .classes button').map((b) => b.dataset.op!.slice(5)), lit = () => $$('.stock .classes button:not([disabled])').map((b) => b.dataset.op!.slice(5))
    fill(s.chest, { log: 5, stone: 3 })
    open('chest')
    expect([tabs(), lit()]).toEqual([['all', 'arms', 'cure', 'tools', 'wear', 'food', 'raw'], ['all', 'raw']])
    fill(s.chest, { log: 5, stone: 3, bandage: 2, axe: 1 })
    g.panel.refresh()
    expect(lit()).toEqual(['all', 'cure', 'tools', 'raw'])
    expect($$('.stock .classes button').every((b) => b.getAttribute('aria-label'))).toBe(true)
    op('sift:cure').click()
    expect([$$('.bin .cell').length, text('.stock header small'), op('sift:cure').getAttribute('aria-pressed')]).toEqual([1, 'Лечение', 'true'])
    // The last bandage is gone: the tab he is in stays where it is, and nothing is in it.
    s.chest[at(s.chest, 'bandage')] = null
    g.panel.refresh()
    expect([lit(), $$('.bin .cell').length, text('.bin .bare')]).toEqual([['all', 'cure', 'tools', 'raw'], 0, 'Пусто'])
    // Clothes lie there like everything else, and with one tap he wears the best of them.
    s.chest[9] = g.make('vest')
    g.panel.refresh()
    op('sift:wear').click()
    expect($$('.bin .cell').map((c) => c.dataset.slot)).toEqual(['store:9'])
    op('dress').click()
    expect(s.gear.body.k).toBe('vest')
  })

  it('opens with the tab of what he stands before', () => {
    fill(s.chest, { log: 5, pistol: 1, can: 2, axe: 1, vest: 1 })
    for (const [tab, name, n] of [['arms', 'Оружие', 1], ['food', 'Еда и вода', 1], ['tools', 'Инструменты', 1], ['wear', 'Одежда и рюкзаки', 1], ['all', '', 15]] as [string, string, number][]) {
      g.panel.open('stock', { tab })
      expect([$('.stock .classes .on').dataset.op, text('.stock header small') || '', $$('.bin .cell').length]).toEqual(['sift:' + tab, name, n])
      g.panel.close(true)
    }
  })

  it('shows how rare a thing is wherever it lies, in one colour for each of the five steps', () => {
    fill(s.chest, { log: 5, ingot: 3, steel: 2, titanbar: 1, v8: 1 })
    open('chest')
    const step = (q: string) => [...cell(q).querySelector('.art')!.classList].find((c) => /^r[1-5]$/.test(c))
    expect([0, 1, 2, 3, 4].map((i) => step('store:' + i))).toEqual(['r1', 'r2', 'r3', 'r4', 'r5'])
    expect(rest('store:3')).toMatch(/^Слиток титанаЭпическое/)
    g.panel.close(true)
    g.panel.open('craft', { tab: 'items', recipe: 'pack' })
    expect([text('.plan .blue small em.rare'), $('.plan .blue small em.rare')?.className]).toEqual(['Необычное', 'rare r2'])
    // What is no thing has no step: a house, a skill.
    expect($$('.art').filter((e) => /\brundefined|\br0/.test(e.className))).toEqual([])
  })

  it('tells by a line how much of a thing is left, by its length and its colour, and never by a number', () => {
    s.chest.fill(null)
    const W = { pistol: ITEMS.pistol.wear, axe: 45, minigun: ITEMS.minigun.wear } as Record<string, number>
    Object.entries({ pistol: 1, axe: 0.5, minigun: 0.2 }).forEach(([k, u], i) => { s.chest[i] = { k, n: 1, w: Math.round(W[k] * u) } })
    open('chest')
    const line = (i: number) => { const e = cell('store:' + i).querySelector('em')!; return [e.className, (e.firstElementChild as HTMLElement).style.width, cell('store:' + i).textContent] }
    // The shelves put guns before tools.
    expect([0, 1, 2].map(line)).toEqual([['good', '100%', ''], ['bad', '20%', ''], ['worn', '52%', '']])
    expect(rest('store:1')).toMatch(/^Миниган/)
    expect(rest('store:1')).not.toMatch(/выстрел|100|500|2500|ресурс/)
    // Nor anywhere else: not on the page of a gun, not on the page before an outing.
    for (const k of ['pistol', 'rifle', 'minigun']) { g.panel.close(true); g.panel.open('craft', { tab: 'gunbench', recipe: k }); expect(text('.plan .blue'), k).not.toMatch(/\d+ выстрел/) }
  })

  it('moves things with two taps, both ways, and everything finds its place', () => {
    fill(s.chest, { log: 5, nails: 3, can: 2 })
    fill(s.bag, { hide: 2, nails: 4, vest: 1 })
    open('chest')
    twice('bag:1')
    expect([names(s.chest), s.bag[1]]).toEqual([['log5', 'hide0', 'nails7', 'can2'].filter((v) => v !== 'hide0'), null])
    twice('bag:0')
    expect(names(s.chest)).toEqual(['log5', 'hide2', 'nails7', 'can2'])
    twice('store:0')
    expect([names(s.chest), names(s.bag)]).toEqual([['hide2', 'nails7', 'can2'], ['log5', 'vest1']])
    // Armour hangs there like everything else.
    twice('bag:2')
    expect([names(s.chest), names(s.bag)]).toEqual([['hide2', 'nails7', 'can2', 'vest1'], ['log5']])
    op('sift:wear').click()
    twice('store:3')
    expect([names(s.chest), names(s.bag)]).toEqual([['hide2', 'nails7', 'can2'], ['log5', 'vest1']])
    // One tap only chooses.
    op('sift:all').click()
    tap('store:1')
    expect([names(s.chest), cell('store:1').className]).toEqual([['hide2', 'nails7', 'can2'], 'cell chosen'])
    op('fetch').click()
    expect(sum(s.bag, 'nails')).toBe(7)
  })

  it('takes what is dragged anywhere to the other side, and into the very cell he lets go of it over', () => {
    fill(s.chest, { log: 5, stone: 4, can: 2 })
    fill(s.bag, { nails: 4 })
    open('chest')
    drag('bag:0', $('.stock .note'))
    expect([names(s.chest), names(s.bag)]).toEqual([['log5', 'stone4', 'nails4', 'can2'], []])
    drag('store:0', cell('bag:7'))
    expect([s.bag[7], sum(s.chest, 'log')]).toEqual([{ k: 'log', n: 5 }, 0])
    // Onto something else: it takes the first free place, nothing comes back in exchange.
    drag('store:0', cell('bag:7'))
    expect([s.bag[0], s.bag[7], names(s.chest)]).toEqual([{ k: 'stone', n: 4 }, { k: 'log', n: 5 }, ['nails4', 'can2']])
    drag('store:0', $('.mine header'))
    drag('store:0', null)
    drag('store:0', cell('store:5'))
    expect([names(s.chest), names(s.bag)]).toEqual([['can2'], ['stone4', 'nails4', 'log5']])
    expect(document.querySelectorAll('.drag').length).toBe(0)
    // A quick finger that taps the cell where something else lies by now does not take that along.
    fill(s.chest, { roast: 1, bandage: 2 })
    s.hp = 50
    g.panel.refresh()
    tap('store:0')
    const use = $('.stock [data-op=use]') as HTMLButtonElement
    use.click()
    tap('store:0')
    expect([names(s.chest), cell('store:0').className]).toEqual([['bandage2'], 'cell chosen'])
  })

  it('lets him eat, heal and arm himself straight from the shelves', () => {
    fill(s.chest, { roast: 2, bandage: 1, vest: 1, machete: 1 })
    s.gear.body = g.make('jacket')
    Object.assign(s, { food: 40, hp: 50 })
    open('chest')
    tap('store:' + at(s.chest, 'roast'))
    expect($$('.stock footer button').map((b) => b.textContent).slice(0, 2)).toEqual(['Взять', 'Съесть'])
    const use = () => ($('.stock [data-op=use]') as HTMLButtonElement).click()
    use()
    expect([s.food, s.hp, sum(s.chest, 'roast'), text('.stock .note')]).toEqual([76, 62, 1, 'Еда 76, вода 60, здоровье 62 из 100.'])
    // The next one is chosen already.
    use()
    expect([s.food, at(s.chest, 'roast'), !!$('.stock [data-op=use]')]).toEqual([100, -1, false])
    tap('store:' + at(s.chest, 'bandage'))
    use()
    expect([s.hp, at(s.chest, 'bandage')]).toEqual([99, -1])
    // Armour stands beside what he wears now. What he has read about is what the buttons are for.
    expect(rest('store:' + at(s.chest, 'vest'))).toMatch(/^БронежилетРедкоеЗащита 26%, тяжелее бежать, громче, на вас 8%\. /)
    use()
    // What he wore hangs there now in its place.
    expect([s.gear.body.k, sum(s.chest, 'jacket'), text('.stock .note')]).toEqual(['vest', 1, 'Бронежилет: уже на вас.'])
    tap('store:' + at(s.chest, 'machete'))
    expect($('.stock [data-op=use]').textContent).toBe('В руки')
    use()
    expect([s.gear.weapon.k, names(s.chest)]).toEqual(['machete', ['jacket1']])
  })

  it('throws nothing away when he changes his weapon beside shelves that are more than full', () => {
    // An old game: fifteen places, and what lay in the furnace on top of them.
    s.chest = [...Array.from({ length: 14 }, () => ({ k: 'stone', n: 20 })), { k: 'spear', n: 1, w: 20 }, { k: 'log', n: 20 }]
    s.gear.weapon = { k: 'machete', n: 1, w: 80 }
    s.gear.gun = { k: 'rifle', n: 1, w: 45 }
    // Both hands are full: the new one changes places with the first.
    s.gear.quick = { k: 'bandage', n: 2 }
    open('chest')
    tap('store:' + at(s.chest, 'spear'))
    ;($('.stock [data-op=use]') as HTMLButtonElement).click()
    expect([s.gear.weapon, s.chest.find((o: any) => o?.k === 'machete'), sum(s.chest, 'stone'), sum(s.chest, 'log')]).toEqual([{ k: 'spear', n: 1, w: 20 }, { k: 'machete', n: 1, w: 80 }, 280, 20])
    s.chest.push({ k: 'pistol', n: 1, w: 9 })
    g.changed()
    g.panel.refresh()
    tap('store:' + at(s.chest, 'pistol'))
    ;($('.stock [data-op=use]') as HTMLButtonElement).click()
    expect([s.gear.gun, s.chest.find((o: any) => o?.k === 'rifle')]).toEqual([{ k: 'pistol', n: 1, w: 9 }, { k: 'rifle', n: 1, w: 45 }])
  })

  it('lets a finger scroll a long list, always, and carries a thing away only sideways or out of the list', () => {
    fill(s.chest, { log: 20, stone: 9 })
    open('chest')
    const real = window.getComputedStyle.bind(window)
    const style = vi.spyOn(window, 'getComputedStyle').mockImplementation(((e: Element) => (e.matches?.('[data-slot]') ? { touchAction: 'pan-y' } : real(e))) as never)
    const bin = $('.bin'), c = cell('store:0'), now = () => [$$('.drag').length, c.classList.contains('away'), $('.bin') === bin, names(s.chest).length]
    // Up: no picture under the finger, and the list is still the same one when the browser takes over.
    finger('pointerdown', c, 10, 90)
    finger('pointermove', window, 12, 60)
    expect(now()).toEqual([0, false, true, 2])
    finger('pointercancel', window, 12, 60)
    expect(now()).toEqual([0, false, true, 2])
    // Sideways it goes with the finger. Even if it is taken away from him then, the list stays.
    finger('pointerdown', c, 90, 90)
    finger('pointermove', window, 50, 88)
    expect(now()).toEqual([1, true, true, 2])
    finger('pointercancel', window, 50, 88)
    expect(now()).toEqual([0, false, true, 2])
    // A thumb goes up in an arc: it sets out slantwise, and the list still rolls under it, also where the browser does nothing by itself.
    let top = 40
    Object.defineProperty(bin, 'scrollTop', { configurable: true, get: () => top, set: (v) => { top = v } })
    finger('pointerdown', c, 90, 200)
    finger('pointermove', window, 82, 194)
    finger('pointermove', window, 70, 150)
    finger('pointermove', window, 30, 120)
    expect([...now(), top]).toEqual([0, false, true, 2, 40 + 194 - 120])
    finger('pointerup', window, 30, 120)
    expect(now()).toEqual([0, false, true, 2])
    // A little to the side is nothing yet: neither the list nor the thing moves.
    finger('pointerdown', c, 90, 90)
    finger('pointermove', window, 78, 88)
    expect(now()).toEqual([0, false, true, 2])
    finger('pointercancel', window, 78, 88)
    // A finger that has rested on a thing before it sets out rolls the list as well, up and down, as long as it stays over it. The list lies between
    // 100 and 300 and can be rolled by 500.
    Object.defineProperty(bin, 'scrollTop', { configurable: true, get: () => top, set: (v) => { top = Math.max(0, Math.min(500, v)) } })
    for (const [k, v] of [['scrollHeight', 700], ['clientHeight', 200]] as const) Object.defineProperty(bin, k, { configurable: true, value: v })
    bin.getBoundingClientRect = () => ({ top: 100, bottom: 300, left: 0, right: 400, width: 400, height: 200, x: 0, y: 100 }) as DOMRect
    const rest = (x: number, y: number) => { vi.useFakeTimers(); finger('pointerdown', c, x, y); vi.advanceTimersByTime(420); vi.useRealTimers() }
    top = 40
    rest(90, 260)
    expect([...now(), $$('.about').length]).toEqual([0, false, true, 2, 1])
    for (const [y, want] of [[256, 40], [250, 50], [220, 80], [130, 170], [180, 120]]) { finger('pointermove', window, 92, y); expect([y, ...now(), top]).toEqual([y, 0, false, true, 2, want]) }
    finger('pointerup', window, 92, 180)
    expect([...now(), top, $$('.about').length]).toEqual([0, false, true, 2, 120, 0])
    // Out of the list at its upper edge it is a thing he carries, and the list lies as it did before.
    top = 40
    rest(90, 260)
    finger('pointermove', window, 92, 200)
    finger('pointermove', window, 92, 110)
    expect([...now(), top]).toEqual([0, false, true, 2, 190])
    finger('pointermove', window, 92, 90)
    expect([...now(), top]).toEqual([1, true, true, 2, 40])
    finger('pointermove', window, 92, 150)
    expect([...now(), top]).toEqual([1, true, true, 2, 40])
    finger('pointercancel', window, 92, 150)
    // To the side at once. That the list has come to its end is no reason to take anything.
    rest(90, 260)
    finger('pointermove', window, 124, 256)
    expect(now()).toEqual([1, true, true, 2])
    finger('pointercancel', window, 124, 256)
    top = 500
    rest(90, 260)
    finger('pointermove', window, 92, 240)
    expect(now()).toEqual([0, false, true, 2])
    finger('pointermove', window, 92, 130)
    expect([...now(), top]).toEqual([0, false, true, 2, 500])
    finger('pointerup', window, 92, 130)
    expect(now()).toEqual([0, false, true, 2])
    // A short list has nothing to roll: there a thing he has rested on is his at once.
    Object.defineProperty(bin, 'scrollHeight', { configurable: true, value: 200 })
    rest(90, 260)
    expect(now()).toEqual([1, true, true, 2])
    finger('pointercancel', window, 90, 260)
    style.mockRestore()
  })

  it('says how full it is and what helps, and offers to put things away only when there are some', () => {
    s.built = [{ t: 'box', x: -8, z: 12, rot: 0 }]
    s.chest = Array(30).fill(null)
    fill(s.chest, { log: 5 })
    open('chest')
    const state = () => [text('.stock header span'), $('.stock header span').className, $('.fill i').style.width, text('.stock .note b') || '']
    expect([state(), !!op('unload')]).toEqual([['1 / 30', '', 100 / 30 + '%', ''], false])
    s.bag[0] = g.make('axe')
    g.panel.refresh()
    expect(!!op('unload')).toBe(false)
    s.bag[1] = g.make('hide', 2)
    s.bag[2] = g.make('can', 1)
    g.panel.refresh()
    op('unload').click()
    // First what he has found, then what he would eat on the way.
    expect([names(s.bag), names(s.chest), op('unload').textContent]).toEqual([['axe1', 'can1'], ['log5', 'hide2'], 'Сложить всё'])
    op('unload').click()
    expect([names(s.bag), names(s.chest), !!op('unload')]).toEqual([['axe1'], ['log5', 'hide2', 'can1'], false])
    s.chest = Array.from({ length: 30 }, (_, i) => (i < 27 ? g.make('stone', 20) : null))
    open('chest')
    expect(state()).toEqual(['27 / 30', 'tight', '90%', 'Осталось 3 места.'])
    s.chest = Array.from({ length: 30 }, () => g.make('stone', 20))
    s.bag[1] = g.make('nails', 2)
    g.panel.refresh()
    expect([state(), op('more').className]).toEqual([['30 / 30', 'full', '100%', 'Склад полон.'], 'gold wide'])
    twice('bag:1')
    expect([s.bag[1], text('.stock .note')]).toEqual([{ k: 'nails', n: 2 }, 'Склад полон. Улучшите склад, и места станет больше.'])
    // The button leads to the store in the window of the base.
    op('more').click()
    expect([g.panel.mode, g.base.on, g.base.id]).toEqual([null, true, 'store'])
    g.base.close()
    // His inventory says it over the shelves, at home only.
    g.panel.open('bag')
    expect([text('.goods .bin h3 span'), $('.goods .bin h3 span').className, text('.hero footer')]).toEqual(['30 / 30', 'full', 'Улучшить склад'])
    s.zone = 1
    g.panel.refresh()
    expect([$('.goods'), $$('.mine .cell:not(.locked)').length]).toEqual([null, 10])
  })
})

// At home his inventory has the shelves under his backpack, and he himself stands beside it.
describe('Sever inventory at home', () => {
  const cls = (k: string) => op('kit:class:' + k), bag = () => $$('.own [data-slot]').map((e) => e.getAttribute('aria-label')!), ware = () => $$('.goods .bin button.cell').map((e) => e.getAttribute('aria-label')!)
  const wareOf = (k: string) => $$('.goods .bin [data-slot^="chest:"]').find((e) => s.chest[+e.dataset.slot!.split(':')[1]]?.k === k)!.dataset.slot!, shown = () => $('.chosen')?.dataset.slot || null
  beforeEach(() => {
    Object.assign(s, { zone: 0, bag: Array(30).fill(null), gear: { weapon: null, gun: null, knife: null, back: null, quick: null, head: null, body: null, legs: null, feet: null }, food: 50, water: 50, hp: 60, count: {}, built: [{ t: 'box', x: -8, z: 12, rot: 0 }], chest: Array(30).fill(null) })
  })

  it('keeps his backpack on top whatever tab he opens: only the shelves under it change, and he stands on the right', () => {
    fill(s.chest, { pistol: 1, can: 5, log: 12 })
    fill(s.bag, { axe: 1, rope: 4 })
    g.panel.open('bag')
    const mine = bag()
    expect([mine.length, mine.slice(0, 2), $$('.own .locked').length, ware().length, !!$('.hero .figure'), $$('.hero [data-slot^="gear:"]').length]).toEqual([10, [expect.stringMatching(/^Топор/), 'Верёвка, 4'], 6, 3, true, 9])
    for (const [k, want] of [['raw', ['Сосновое бревно, 12']], ['food', ['Консервы, 5']], ['arms', 1]] as const) {
      cls(k).click()
      expect(bag(), k).toEqual(mine)
      if (typeof want === 'number') expect(ware().length).toBe(want); else expect(ware()).toEqual(want)
      expect(text('.goods .bin h3')).toMatch(new RegExp('^Склад ' + CLASSES[k][0] + '3 / '))
    }
    // The box of his bicycle stands beside them in the same way.
    s.built.push({ t: 'bike', x: 9, z: 3, rot: 0, store: Array(15).fill(null) })
    g.panel.open('boot', { box: 'bike' })
    cls('food').click()
    expect([bag(), ware(), text('.store h2')]).toEqual([mine, ['Консервы, 5'], 'Багажник'])
  })

  it('shows at the first touch what it is, and carries it over at the second one, of a pile one portion after the other', () => {
    fill(s.chest, { log: 12, vest: 1 })
    fill(s.bag, { rope: 4 })
    g.panel.open('bag')
    expect(text('.hero .note')).toBe('Коснитесь дважды, чтобы переложить')
    tap('chest:' + at(s.chest, 'log'))
    expect([shown(), sum(s.bag, 'log'), $$('.hero footer button').map((b) => b.textContent)[0], $('.about')]).toEqual([wareOf('log'), 0, 'Взять', null])
    for (const n of [5, 10, 12]) { tap(wareOf('log')); expect([sum(s.bag, 'log'), sum(s.chest, 'log')]).toEqual([n, 12 - n]) }
    expect(shown()).toBe(null)
    // From him onto the shelves, all of it. Once he has done it nobody tells him how.
    twice('bag:' + at(s.bag, 'rope'))
    expect([sum(s.bag, 'rope'), sum(s.chest, 'rope'), text('.hero .note')]).toEqual([0, 4, 'Подержите палец на вещи: узнаете, что это'])
    // What he can wear goes onto him when the place is free, and home from there.
    twice(wareOf('vest'))
    expect([s.gear.body?.k, sum(s.chest, 'vest')]).toEqual(['vest', 0])
    tap('gear:body')
    expect(op('kit:carry').textContent).toBe('Снять')
    op('kit:carry').click()
    expect([s.gear.body, sum(s.chest, 'vest')]).toEqual([null, 1])
    // The button does the same as the second touch, and a weapon goes into his hand with the other one.
    fill(s.bag, { bat: 1 })
    g.panel.refresh()
    tap('bag:0')
    expect($$('.hero footer button').map((b) => b.textContent).slice(0, 2)).toEqual(['В руки', 'На склад'])
    op('kit:carry').click()
    expect([s.gear.weapon?.k, sum(s.chest, 'bat')]).toEqual(['bat', 0])
  })

  it('takes a dragged thing wherever he lets go of it, and over himself he wears it or eats it', () => {
    fill(s.chest, { vest: 1, can: 5, minigun: 1, rope: 9 })
    g.panel.open('bag')
    drag(wareOf('vest'), $('.hero .figure'))
    expect(s.gear.body?.k).toBe('vest')
    const food = s.food
    drag(wareOf('can'), $('.hero .figure'))
    expect([s.food > food, sum(s.chest, 'can')]).toEqual([true, 4])
    drag(wareOf('rope'), cell('bag:7'))
    drag('bag:7', cell('bag:2'))
    expect([s.bag[2], s.bag[7]]).toEqual([{ k: 'rope', n: 5 }, null])
    // What nobody can wear or eat stays where it is.
    drag('bag:2', $('.hero .figure'))
    expect([s.bag[2], shown()]).toEqual([{ k: 'rope', n: 5 }, null])
    drag('bag:2', $('.goods .bin'))
    drag('gear:body', $('.classes'))
    expect([names(s.bag), s.gear.body, sum(s.chest, 'rope'), sum(s.chest, 'vest')]).toEqual([[], null, 9, 1])
    // He goes nowhere: the heaviest gun is his at home.
    drag(wareOf('minigun'), cell('gear:gun'))
    expect([s.gear.gun?.k, $('.heavy')]).toEqual(['minigun', null])
  })

  it('tells over his finger what a thing is while that rests on it, in every window, and moves nothing by that', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    fill(s.chest, { rope: 9, spear: 1 })
    fill(s.bag, { can: 2 })
    g.panel.open('bag')
    expect(rest(wareOf('rope'), 120)).toBe(undefined)
    expect(rest(wareOf('rope'), 900)).toMatch(/^ВерёвкаОбычное.+Для чего: /)
    // What he has read about is what the buttons are for. Nothing has moved, and the plate is gone.
    expect([shown(), $('.about'), $('.drag'), sum(s.bag, 'rope'), op('kit:carry').textContent]).toEqual([wareOf('rope'), null, null, 0, 'Взять'])
    expect(rest(wareOf('rope'), 900)).toMatch(/^Верёвка/)
    expect(sum(s.bag, 'rope')).toBe(0)
    expect(rest('bag:0', 300)).toMatch(/^КонсервыОбычное\+\d+ еды/)
    // Where one touch moves it a long look moves nothing either.
    s.built.push({ t: 'bike', x: 9, z: 3, rot: 0, store: Array(15).fill(null) })
    g.panel.open('boot', { box: 'bike' })
    expect([rest('bag:0', 900), names(s.bag)]).toEqual([expect.stringMatching(/^Консервы/), ['can2']])
    g.panel.open('stock')
    expect(rest('store:' + at(s.chest, 'spear'), 300)).toMatch(/^Копьё.*урона/)
    g.panel.open('store', { name: 'Ящик', list: [g.make('cloth', 3), null] })
    expect([rest('store:0', 300), !!$('.store .cell.chosen')]).toEqual([expect.stringMatching(/^Ткань/), true])
    vi.useRealTimers()
  })

  it('looks for something for the empty place he has touched, in his backpack as well, and the next touch puts it there', () => {
    fill(s.chest, { pistol: 1, spear: 1, log: 2 })
    fill(s.bag, { bat: 1, rope: 1 })
    g.panel.open('bag')
    const glows = () => $$('.fits').map((e) => e.getAttribute('aria-label')!.split(',')[0]).sort()
    tap('gear:weapon')
    expect([glows(), $('.waits')?.dataset.slot, cls('arms').classList.contains('on')]).toEqual([['Бита', 'Копьё', 'Пистолет'], 'gear:weapon', true])
    tap('bag:0')
    expect([s.gear.weapon?.k, glows(), $('.waits')]).toEqual(['bat', [], null])
    tap('gear:head')
    expect([glows(), $('.waits')]).toEqual([[], null])
  })

  it('puts away with one button what he has brought, and the rest with the next', () => {
    fill(s.bag, { log: 5, can: 1, axe: 1 })
    g.panel.open('bag')
    op('unload').click()
    expect([names(s.bag), sum(s.chest, 'log'), text('.goods .bin h3 span')]).toEqual([['can1', 'axe1'], 5, '1 / 30'])
    op('unload').click()
    expect([names(s.bag), op('unload')]).toEqual([['axe1'], null])
  })
})

describe('Sever station windows', () => {
  const card = (k: string) => op('recipe:' + k), number = (k: string) => card(k).querySelector('em')?.textContent ?? null, rows = () => $$('.mats > div:not(.head) b').map((b) => b.textContent)
  beforeEach(() => { s.built = [{ t: 'furnace', x: -8, z: 12, rot: 0 }, { t: 'saw', x: -6, z: 12, rot: 0 }, { t: 'bench', x: -10, z: 12, rot: 0 }]; s.estate = { ...START, workshop: 1, smeltery: 1, carpentry: 1 } })

  it('shows at a glance what can be made now, and how many of it', () => {
    fill(s.chest, { iron: 9, log: 3, ingot: 5, steel: 1, stone: 4 })
    g.panel.open('craft', { tab: 'furnace', recipe: 'ingot' })
    expect(['ingot', 'copperbar', 'steel', 'spring', 'plate', 'disc'].map(number)).toEqual(['3', null, null, '1', '2', '2'])
    for (const k of Object.keys(RECIPES).filter((v) => RECIPES[v].at === 'furnace')) expect(card(k).classList.contains('ready'), k).toBe(stock.most(s, k) > 0)
    expect(text('.recipes header span')).toBe('Ур. 1, можно: 4')
    expect(g.panel.station('furnace')).toBe('Плавильная печь: можно сделать 4 вещи')
    expect([g.panel.station('saw'), g.panel.station('well')]).toEqual(['Столярный стол: можно сделать 1 вещь', ''])
    // Things he needs only one of carry a tick.
    g.panel.open('craft', { tab: 'items', recipe: 'axe' })
    expect([number('axe'), card('axe').querySelector('em svg')]).toEqual(['', expect.anything()])
  })

  it('counts have and need for the chosen number, says so on the button and answers in the window', () => {
    fill(s.chest, { iron: 9, log: 3 })
    g.panel.open('craft', { tab: 'furnace', recipe: 'ingot' })
    expect([rows(), text('[data-op="make"]'), text('.blue .have')]).toEqual([['9 / 2', '3 / 1'], 'Выплавитьсвоими руками', undefined])
    op('times:2').click()
    op('times:3').click()
    expect([rows(), text('[data-op="make"]'), $$('.dial button').map((b) => (b as HTMLButtonElement).disabled)]).toEqual([['9 / 6', '3 / 3'], 'Выплавить, 3своими руками', [false, true, true]])
    // The button leads straight to the fire, seen through his own eyes: severCrafts.test.ts. Here he goes away at once.
    op('make').click()
    visit()
    expect([g.panel.mode, sum(s.chest, 'ingot'), sum(s.chest, 'iron')]).toEqual([null, 0, 7])
    g.panel.open('craft', { tab: 'furnace', recipe: 'ingot' })
    expect([text('.queue.own .job'), text('[data-op="order:go"]')]).toEqual(['0 / 3ждёт вас', 'Продолжить0 из 3'])
    // What an older game has put on the fire burns before his eyes, and the first piece is not ready before its time.
    delete s.built[0].mine.own
    g.panel.refresh()
    const toast = $('#toast').textContent
    expect([sum(s.chest, 'ingot'), sum(s.chest, 'iron'), text('.queue.own .job')]).toEqual([0, 7, '0 / 315 с'])
    pass(4.8)
    expect([sum(s.chest, 'ingot'), text('.queue.own .job')]).toEqual([0, '0 / 311 с'])
    pass(0.5)
    expect([sum(s.chest, 'ingot'), text('.blue small'), text('.blue .have'), $('.have .new').getAttribute('aria-label'), text('.queue.own .job')]).toEqual([1, 'Готово: на складе', 'У вас1', 'на складе: 1', '1 / 310 с'])
    pass(10)
    // It is said once, not on top of the window as well.
    expect([sum(s.chest, 'ingot'), sum(s.chest, 'iron'), sum(s.chest, 'log'), $('.queue.own'), $('#toast').textContent]).toEqual([3, 3, 0, null, toast])
    expect([op('make').disabled, card('ingot').classList.contains('ready')]).toEqual([true, false])
    // Two at a time from one piece of work.
    fill(s.chest, { steel: 3, stone: 9 })
    card('disc').click()
    op('times:2').click()
    expect([rows(), text('[data-op="make"]')]).toEqual([['3 / 2', '9 / 4'], 'Выплавить, 4своими руками'])
  })

  it('is not pressed by the finger that opened it: the button appears right under it', () => {
    fill(s.chest, { iron: 9, log: 3 })
    const click = () => op('make').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    g.panel.open('craft', { tab: 'furnace', recipe: 'ingot' })
    click()
    expect([sum(s.chest, 'ingot'), sum(s.chest, 'iron')]).toEqual([0, 9])
    // The second of two quick taps on the hand is not meant for it either.
    finger('pointerdown', op('make'))
    finger('pointerup', window)
    click()
    expect([sum(s.chest, 'ingot'), sum(s.chest, 'iron')]).toEqual([0, 9])
    const now = performance.now(), clock = vi.spyOn(performance, 'now').mockReturnValue(now + 400)
    finger('pointerdown', op('make'))
    // The finger that goes up presses it.
    finger('pointerup', window)
    clock.mockRestore()
    visit()
    expect([sum(s.chest, 'iron'), g.panel.mode]).toEqual([7, null])
  })

  it('takes two quick taps on the gold button for one', () => {
    // A dish that still cooks by itself, as long as there is one, see dishes.js.
    const dish = ['skewer', 'ragout', 'porridge', 'soup', 'pie'].find((k) => !cooked(k))
    if (dish) {
      fill(s.chest, Object.fromEntries(Object.entries(RECIPES[dish].cost as Record<string, number>).map(([k, n]) => [k, n * 3])))
      g.panel.open('craft', { tab: 'stove', recipe: dish, times: 3 })
      expect(text('[data-op="make"]')).toMatch(new RegExp(', 3' + labor.ownOf(dish) * 3 + ' с$'))
      op('make').click()
      op('make').click()
      expect(s.stove.mine).toMatchObject({ k: dish, n: 3 })
      delete s.stove.mine
    }
    // What he makes with his own hands opens the table: the second tap neither opens another one nor closes it, and takes nothing.
    fill(s.chest, { cloth: 9, berry: 9 })
    g.panel.open('craft', { tab: 'items', recipe: 'bandage', times: 2 })
    const button = op('make')
    button.click()
    button.click()
    expect([g.table.on, sum(s.chest, 'cloth'), sum(s.bag, 'bandage')]).toEqual([true, 9, 0])
    g.table.close()
  })

  it('counts on while plus or minus is held, faster and faster, and stops at the end', () => {
    fill(s.chest, { log: 20 })
    s.chest[1] = g.make('log', 20)
    g.panel.open('craft', { tab: 'saw', recipe: 'plank' })
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const now = () => +$('.dial b').textContent!, plus = () => $$('.dial .step')[1], minus = () => $$('.dial .step')[0], list = $('.recipes')
    const hold = (b: Element, ms: number) => { const before = now(); finger('pointerdown', b); vi.advanceTimersByTime(ms); finger('pointerup', window); return now() - before }
    // A short touch counts by its click alone.
    expect(hold(plus(), 200)).toBe(0)
    plus().click()
    expect(now()).toBe(2)
    const first = hold(plus(), 1000), after = now()
    expect(first).toBeGreaterThan(4)
    // The click that ends it does not count once more, the next one does.
    plus().click()
    expect(now()).toBe(after)
    finger('pointerdown', plus()); finger('pointerup', window); plus().click()
    expect(now()).toBe(after + 1)
    hold(plus(), 9000)
    expect([now(), (plus() as HTMLButtonElement).disabled]).toEqual([40, true])
    hold(minus(), 9000)
    expect(now()).toBe(1)
    // The list beside it was never drawn anew.
    expect($('.recipes')).toBe(list)
    // A closed window ends it.
    finger('pointerdown', plus())
    g.panel.close()
    vi.advanceTimersByTime(3000)
    expect(g.panel.mode).toBeNull()
    finger('pointerup', window)
  })

  it('tells that a thing is ready, and where it lies now: onto the belt, into the backpack. A gun is put together on the table instead, see severTable', () => {
    fill(s.chest, { log: 9, stone: 9, cloth: 3, berry: 3, nails: 6, tape: 1, bolts: 1 })
    // Both are made at the table, with a good thumb.
    const made = (k: string) => {
      g.panel.open('craft', { tab: 'items', recipe: k })
      op('make').click()
      const { good } = thumbs(() => g.table.now, () => [innerWidth, innerHeight])
      for (let i = 0; i < 2400 && g.table.on; i++) { good(1 / 60); g.table.now?.step(1 / 60) }
      expect([g.table.on, g.panel.mode], k).toEqual([false, 'craft'])
      return [text('.blue small'), $('.have .new').getAttribute('aria-label')]
    }
    expect([made('knife'), made('bandage')]).toEqual([['Нож готов', 'уже в руках: 1'], ['Бинт готов', expect.stringMatching(/^(на складе|в рюкзаке): 1$/)]])
    // A gun is no matter of a button: he puts it together himself.
    g.panel.open('craft', { tab: 'items', recipe: 'zipgun' }); op('make').click()
    expect([g.table.on, s.gear.gun, sum(s.chest, 'nails')]).toEqual([true, null, 6])
    g.table.close()
    expect([g.table.on, g.panel.mode, text('.plan h2')]).toEqual([false, 'craft', 'Самопал'])
  })

  it('works the same way at the campfire, with a look of its own', () => {
    fill(s.chest, { meat: 7, birchlog: 1, log: 2 })
    open('fire')
    expect([g.panel.mode, $$('.spit > i').length, rows(), op('roast').textContent]).toEqual(['fire', 1, ['7 / 1', '3 / 1'], 'Пожарить'])
    op('times:7').click()
    // Five pieces fit on the picture.
    expect([$$('.spit > i').length, rows(), op('roast').textContent]).toEqual([5, ['7 / 7', '3 / 3'], 'Пожарить, 7'])
    // He roasts it himself, see severRoast.test.ts. Leaving costs nothing.
    op('roast').click()
    expect([g.panel.mode, g.crafts.on, sum(s.chest, 'meat'), sum(s.chest, 'roast')]).toEqual([null, true, 7, 0])
    g.crafts.close(); for (let i = 0; i < 20 && g.crafts.on; i++) g.crafts.frame(1 / 30)
    expect([g.crafts.on, sum(s.chest, 'meat')]).toEqual([false, 7])
    // While somebody is after him he does not sit down there, and the spit turns by itself: five at a time.
    const f = g.spawn('walker', s.x + 3, s.z, { alert: true })
    g.panel.open('fire', { times: 7 })
    op('roast').click()
    expect(sum(s.chest, 'roast')).toBe(0)
    pass(2.6)
    expect([sum(s.chest, 'roast'), text('.hearth .won')]).toEqual([5, 'Готово, 5: на складе'])
    pass(2.4)
    g.foes.splice(g.foes.indexOf(f), 1); f.g.removeFromParent()
    expect([sum(s.chest, 'roast'), text('.hearth .won'), $('.pit').className, s.count.roast]).toEqual([7, 'Готово, 2: на складе', 'pit lit done', expect.any(Number)])
    expect([op('roast').disabled, rows()[1]]).toEqual([true, 'хватает'])
    s.food = 30
    op('eat:roast').click()
    expect([sum(s.chest, 'roast'), s.food]).toEqual([6, 66])
    fill(s.chest, {})
    g.panel.refresh()
    expect(op('eat:roast')).toBeNull()
    expect(text('.pit .worth')).toMatch(/Жареное мясо: \+36 еды, \+12 здоровья.*От сырого плохо: −6 здоровья/)
  })
})

describe('Sever packing before an outing', () => {
  const pack = (place = 1) => { if (g.panel.mode) g.panel.close(true); g.panel.open('map', { place }); op('go').click() }, said = () => text('.kit header > span'), cls = (k: string) => op('kit:class:' + k)
  // What the open tab shows: the name of a thing, and how many of it. A place from which something has gone is empty.
  const shown = () => $$('.goods .ware').map((e) => (e.getAttribute('aria-label') || '').replace(/, цело.*|, \d+ выстр.*/, '')), list = (c: string) => { cls(c).click(); return shown() }
  const wares = () => [...document.querySelectorAll<HTMLElement>('.goods button.ware')], take = (c: string, n = 1) => { if (!cls(c).classList.contains('on')) cls(c).click(); tap(wares()[n - 1].dataset.slot!) }
  const bike = (...box: any[]) => { const b = { t: 'bike', x: 2, z: 9, rot: 3.7, store: [...box, ...Array(15 - box.length).fill(null)] }; s.built.push(b); return b.store }
  // Two quick taps on the same spot are meant for one thing. Here every tap is an unhurried one.
  let now = 0
  beforeEach(() => { now = performance.now(); vi.spyOn(performance, 'now').mockImplementation(() => (now += 500)); s.trips = 3; s.truck.fill(null); delete s.count['open:truck'] })
  afterEach(() => { s.built = s.built.filter((b: any) => b.t !== 'bike'); delete s.stays })

  it('has all he owns at home on the left, everything at once or one kind by its tab, and his plain inventory on the right', () => {
    fill(s.chest, { pistol: 1, bandage: 7, machete: 1, axe: 1, can: 4, log: 12, spear: 1 })
    s.chest[1 + at(s.chest, 'spear')] = { k: 'pistol', n: 1, w: 4 }
    s.chest[12] = g.make('vest'); s.chest[13] = g.make('cap')
    s.gear.back = g.make('pack')
    s.gear.weapon = null
    pack()
    // The first tab shows everything in one grid, kind after kind.
    expect([g.panel.mode, $$('.goods h3').map((e) => e.textContent), shown()]).toEqual(['packing', ['Все'], ['Пистолет', 'Пистолет', 'Мачете', 'Копьё', 'Бинт, 7', 'Топор', 'Бронежилет', 'Кепка', 'Консервы, 4', 'Сосновое бревно, 12']])
    expect([list('arms'), $('.goods h3').textContent, list('cure'), list('wear'), list('raw')]).toEqual([['Пистолет', 'Пистолет', 'Мачете', 'Копьё'], 'Оружие', ['Бинт, 7'], ['Бронежилет', 'Кепка'], ['Сосновое бревно, 12']])
    // Both hands, the place beside them with its lock, belt, clothes, backpack: cells with pictures and the same pale signs as in the inventory, no words and no figures.
    expect($$('.kit [data-slot]').slice(0, 9).map((e) => e.dataset.slot)).toEqual(['gear:weapon', 'gear:gun', 'gear:quick', 'gear:knife', 'gear:head', 'gear:body', 'gear:legs', 'gear:feet', 'gear:back'])
    expect([$$('.kit .ghost').length, $$('.kit [data-slot^="bag:"]').length, text('.kit'), $$('.hoard button').some((e) => /урон|точность|защит|%/.test(e.textContent!))]).toEqual([8, 15, 'ИнвентарьРюкзакБежать', false])
    // Nothing about the way, no advice, and only one button below.
    expect([$$('#overlay footer button').map((e) => e.textContent), $('.goods .note'), $('.leave'), op('kit:best'), op('kit:heal'), op('kit:make:knife'), op('tomap')]).toEqual([['Бежать'], null, null, null, null, null, null])
  })

  it('has the three guns he has made among the weapons, and wherever else something of his lies', () => {
    fill(s.chest, { nails: 30, log: 30, tape: 9, bolts: 9 })
    for (let i = 0; i < 3; i++) g.craft('zipgun')
    s.truck[4] = g.make('zipgun'); s.count['open:truck'] = 1
    pack()
    expect([s.gear.gun.k, names(s.bag), list('arms')]).toEqual(['zipgun', [], ['Самопал', 'Самопал', 'Самопал']])
    // The one in the boot has the sign of the car, and comes along as well.
    expect(wares().map((e) => !!e.querySelector('u'))).toEqual([false, false, true])
    tap('grom:4')
    // One of his hands is still free.
    expect([s.truck[4], s.gear.weapon?.k, names(s.bag)]).toEqual([null, 'zipgun', []])
  })

  it('takes a thing with one tap, more of a pile with the next one, and puts it back with a tap on the right', () => {
    fill(s.chest, { bandage: 12, pistol: 1, crossbow: 1, can: 5 })
    s.gear.weapon = g.make('bat'); s.skills = { hands: 1 }
    pack()
    take('cure')
    expect([s.gear.quick, sum(s.chest, 'bandage'), said()]).toEqual([{ k: 'bandage', n: 5 }, 7, 'Бинт, 5'])
    take('cure')
    expect([s.gear.quick.n, sum(s.chest, 'bandage')]).toEqual([10, 2])
    take('cure')
    expect([s.gear.quick.n, s.gear.gun, names(s.bag), sum(s.chest, 'bandage')]).toEqual([10, null, ['bandage2'], 0])
    take('arms')
    expect([s.gear.gun.k, said()]).toEqual(['crossbow', 'Арбалет'])
    // Worse than what he holds: into the backpack.
    take('arms')
    expect([names(s.bag), said()]).toEqual([['bandage2', 'pistol1'], 'Пистолет'])
    take('food')
    expect([names(s.bag), sum(s.chest, 'can')]).toEqual([['bandage2', 'pistol1', 'can3'], 2])
    // Back home, from his hand and out of the backpack.
    tap('gear:gun')
    expect([s.gear.gun, sum(s.chest, 'crossbow'), said()]).toEqual([null, 1, 'Арбалет'])
    tap('bag:' + at(s.bag, 'can'))
    expect([sum(s.chest, 'can'), names(s.bag)]).toEqual([5, ['bandage2', 'pistol1']])
  })

  it('has the box of what he rides below his backpack: he puts something there, and a full backpack overflows into it', () => {
    fill(s.chest, { zipgun: 1, pistol: 1, rope: 9, log: 20 })
    const box = bike(g.make('med'))
    pack()
    expect([text('.kit .box label'), $$('.kit .box .cell').length, op('depart').textContent]).toEqual(['Багажник', 15, 'Ехать'])
    drag('chest:' + at(s.chest, 'zipgun'), cell('bike:6'))
    drag('chest:' + at(s.chest, 'rope'), $('.kit .box'))
    expect(box.map((o: any, i: number) => o && i + o.k + o.n).filter(Boolean)).toEqual(['0med1', '1rope5', '6zipgun1'])
    // Inside of it, out of it into the backpack or into his hand, and home with a tap.
    drag('bike:0', cell('bike:9')); drag('bike:1', cell('bag:3')); drag('bike:6', cell('gear:gun'))
    expect([box.map((o: any, i: number) => o && i + o.k).filter(Boolean), s.bag[3], s.gear.gun.k]).toEqual([['9med'], { k: 'rope', n: 5 }, 'zipgun'])
    tap('bike:9')
    expect([box.some(Boolean), sum(s.chest, 'med')]).toEqual([false, 1])
    // From him into it.
    drag('gear:gun', cell('bike:2'))
    expect([s.gear.gun, box[2].k, s.stays]).toEqual([null, 'zipgun', { bike: { zipgun: 1 } }])
    for (let i = 0; i < 10; i++) s.bag[i] = g.make('stone', 20)
    g.panel.refresh()
    take('raw', 1)
    expect(names(box)).toEqual(['log5', 'zipgun1'])
  })

  it('has a tab for everything and one for each kind, and only those open in which something lies', () => {
    fill(s.chest, { pistol: 1, bandage: 7, axe: 1, log: 12 })
    pack()
    const lit = () => $$('.classes .on').map((e) => e.dataset.op!.slice(10))
    expect([lit(), $$('.classes button').map((e) => [e.getAttribute('aria-label'), (e as HTMLButtonElement).disabled])]).toEqual([['all'], [['Все', false], ['Оружие', false], ['Лечение', false], ['Инструменты', false], ['Одежда и рюкзаки', true], ['Еда и вода', true], ['Материалы', false]]])
    expect([list('raw'), lit(), list('all').length]).toEqual([['Сосновое бревно, 12'], ['raw'], 4])
    // Another tab begins at its top, and where he has rolled to he stays while he takes something.
    const bin = () => $('.goods .bin')
    cls('cure').click(); bin().scrollTop = 40; take('cure')
    expect(bin().scrollTop).toBe(40)
    cls('all').click()
    expect(bin().scrollTop).toBe(0)
  })

  it('opens for an empty place the tab in which such things lie, what fits there glows, and the next touch puts it there', () => {
    fill(s.chest, { pistol: 1, crossbow: 1, bandage: 3, spear: 1, log: 2 })
    s.gear.weapon = g.make('bat')
    pack()
    // The third place is locked as long as he has not learnt it.
    tap('gear:quick')
    expect([said(), $('.chosen'), $$('.ware.fits').length]).toEqual(['Третье место откроет навык «Ловкие руки»', null, 0])
    s.skills = { hands: 1 }
    pack()
    const glows = () => $$('.ware.fits').map((e) => e.getAttribute('aria-label')!.split(',')[0])
    tap('gear:quick')
    expect([cell('gear:quick').classList.contains('chosen'), glows(), cls('cure').classList.contains('on')]).toEqual([true, ['Бинт'], true])
    // His other hand takes a weapon as well: the place waits while he looks there.
    cls('arms').click()
    expect(glows()).toEqual(['Арбалет', 'Пистолет', 'Копьё'])
    take('arms', 3)
    expect([s.gear.quick?.k, glows()]).toEqual(['spear', []])
    // Nothing of that kind is there: nothing happens, and nobody explains it.
    tap('gear:head')
    expect([glows(), $('.chosen'), said()]).toEqual([[], null, ''])
  })

  it('takes a dragged thing to the other side, into the very place or cell, and back home', () => {
    fill(s.chest, { pistol: 1, zipgun: 1, bandage: 9, can: 5, vest: 1 })
    s.gear.back = g.make('pack')
    pack()
    // The better gun first. Then the worse one straight into his hand: what he chose himself counts.
    drag('chest:' + at(s.chest, 'pistol'), $('.kit header'))
    drag('chest:' + at(s.chest, 'zipgun'), cell('gear:gun'))
    expect([s.gear.gun.k, names(s.bag), sum(s.chest, 'pistol')]).toEqual(['zipgun', [], 1])
    drag('chest:' + at(s.chest, 'pistol'), cell('bag:0'))
    // Into the seventh cell, and from there onto the pistol: they change places.
    drag('chest:' + at(s.chest, 'can'), cell('bag:7'))
    drag('bag:7', cell('bag:0'))
    expect([s.bag[0], s.bag[7].k]).toEqual([{ k: 'can', n: 3 }, 'pistol'])
    // On a place that is not meant for it nothing happens.
    drag('chest:' + at(s.chest, 'bandage'), cell('gear:head'))
    expect([s.gear.weapon, s.gear.head, sum(s.chest, 'bandage')]).toEqual([null, null, 9])
    drag('chest:' + at(s.chest, 'bandage'), cell('gear:weapon'))
    expect(s.gear.weapon).toEqual({ k: 'bandage', n: 5 })
    // Out of the backpack into his hand, from his hand into the backpack.
    drag('bag:7', cell('gear:gun'))
    drag('gear:gun', cell('bag:4'))
    expect([s.gear.gun, s.bag[4]?.k, names(s.bag).sort()]).toEqual([null, 'pistol', ['can3', 'pistol1', 'zipgun1']])
    // Home, wherever he lets go of it on the left. Beside everything nothing happens.
    drag('bag:4', $('.classes'))
    drag('gear:weapon', $('.goods h3'))
    drag('bag:0', null)
    expect([s.gear.weapon, names(s.bag), sum(s.chest, 'pistol'), sum(s.chest, 'bandage')]).toEqual([null, ['can3', 'zipgun1'], 1, 9])
    expect(document.querySelectorAll('.drag').length).toBe(0)
  })

  it('lifts a thing when his finger rests on it, a touch that was only a little longer is still a touch, and who reads what it is moves nothing', () => {
    fill(s.chest, { rope: 9 })
    const box = bike()
    s.bag[0] = g.make('rope', 4)
    pack()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    document.elementFromPoint = () => cell('bike:3')
    finger('pointerdown', cell('bag:0'), 10, 10)
    expect($('.drag')).toBeNull()
    vi.advanceTimersByTime(320)
    // He reads what it is, and it is in his fingers already. Where it can go lights up when it moves.
    expect([!!$('.drag'), $('#overlay').dataset.drag, text('.about h4')]).toEqual([true, undefined, 'ВерёвкаОбычное'])
    // From here on it goes with his finger, also straight down to the box.
    finger('pointermove', window, 10, 120)
    expect([$('#overlay').dataset.drag, $('.about')]).toEqual(['bag', null])
    finger('pointerup', window, 10, 120)
    expect([box[3], s.bag[0], $('.drag'), $('#overlay').dataset.drag]).toEqual([{ k: 'rope', n: 4 }, null, null, undefined])
    for (const [ms, left] of [[400, 4], [270, 4], [200, 0]]) { finger('pointerdown', cell('bike:3'), 10, 10); vi.advanceTimersByTime(ms); finger('pointerup', window, 11, 10); expect([ms, sum(box, 'rope'), $('.drag'), $('.about')]).toEqual([ms, left, null, null]) }
    expect(sum(s.chest, 'rope')).toBe(13)
    vi.useRealTimers()
  })

  it('moves nothing under a quick finger: what has gone leaves a hole, and two quick taps are meant for one thing', () => {
    vi.spyOn(performance, 'now').mockImplementation(() => (now += 100))
    fill(s.chest, { crossbow: 1, pistol: 1, machete: 1, bandage: 12 })
    s.skills = { hands: 1 }
    pack()
    take('arms')
    expect(shown()).toEqual(['', 'Пистолет', 'Мачете'])
    take('arms', 2)
    expect([shown(), s.gear.gun.k, s.gear.weapon.k]).toEqual([['', 'Пистолет', ''], 'crossbow', 'machete'])
    // The first tap puts it home, where it takes its old place. The second one is no wish for another gun.
    tap('gear:gun')
    tap('gear:gun')
    expect([s.gear.gun, $('.chosen'), shown()]).toEqual([null, null, ['Арбалет', 'Пистолет', '']])
    // Another tab and back again: the list is in order.
    take('arms')
    expect([shown(), list('arms')]).toEqual([['', 'Пистолет', ''], ['Пистолет']])
    // Of a pile he gets twice as much.
    take('cure'); take('cure')
    expect(s.gear.quick.n).toBe(10)
    // Of several that are quite the same the one he has touched is gone.
    fill(s.chest, { zipgun: 1, can: 1 }); s.chest[2] = g.make('zipgun'); s.chest[3] = g.make('zipgun')
    s.gear.gun = g.make('pistol')
    pack()
    now += 1000
    take('arms', 2)
    expect([shown(), names(s.bag)]).toEqual([['Самопал', '', 'Самопал'], ['zipgun1']])
    // In the backpack everything stays in its cell as well.
    fill(s.bag, { can: 1, water: 1, pistol: 1 })
    g.panel.refresh()
    now += 1000
    tap('bag:0')
    expect($$('.kit [data-slot^="bag:"]').slice(0, 3).map((c) => c.classList.contains('none'))).toEqual([true, false, false])
  })

  it('refuses in two words what does not fit, and nothing has moved then', () => {
    fill(s.chest, { can: 5, log: 20, minigun: 1 })
    for (let i = 0; i < 10; i++) s.bag[i] = g.make('stone', 20)
    pack()
    const before = JSON.stringify([s.chest, s.bag, s.gear])
    take('food')
    expect([said(), JSON.stringify([s.chest, s.bag, s.gear])]).toEqual(['Места нет', before])
    take('arms')
    expect([said(), $('.ware.heavy') !== null, s.gear.gun]).toEqual(['Слишком тяжёлый', true, null])
    // The backpack stays on his back as long as more is in it than his pockets can take.
    s.gear.back = g.make('pack')
    s.bag[12] = g.make('stone', 20)
    g.panel.refresh()
    tap('gear:back')
    expect([s.gear.back?.k, said()]).toEqual(['pack', 'Сначала освободите рюкзак'])
    // Full shelves take nothing more.
    for (let i = 0; i < 15; i++) s.chest[i] = g.make('log', 20)
    g.panel.refresh()
    tap('bag:12')
    expect([s.bag[12].n, said()]).toEqual([20, 'Склад полон'])
  })

  it('tells him how it is done only the very first time', () => {
    fill(s.chest, { rope: 9 })
    s.trips = 0; delete s.count['hint:pack']
    pack()
    expect(text('.goods .note')).toBe('Коснитесь вещи, чтобы взять её с собой')
    take('raw')
    expect($('.goods .note')).toBeNull()
    pack()
    expect($('.goods .note')).toBeNull()
    delete s.count['hint:pack']; s.trips = 4
    pack()
    expect($('.goods .note')).toBeNull()
  })

  it('goes back to the map with the cross, out of it with the next one, and off with the golden button', () => {
    pack()
    expect([op('depart').textContent, $('#close').textContent]).toEqual(['Бежать', 'Назад'])
    $('#close').click()
    expect([g.panel.mode, text('.plan h1')]).toEqual(['map', 'Северный бор'])
    $('#close').click()
    expect([g.panel.mode, s.zone, g.paused]).toEqual([null, 0, false])
    // What was too heavy to come along is in his hands again when he stays.
    s.gear.gun = g.make('minigun')
    pack()
    expect([s.gear.gun, sum(s.chest, 'minigun'), said()]).toEqual([null, 1, 'Миниган остаётся дома'])
    g.panel.out()
    expect([g.panel.mode, s.gear.gun?.k, sum(s.chest, 'minigun')]).toEqual(['map', 'minigun', 0])
    g.panel.close(true)
    s.gear.gun = null
    s.roads = { bor: { been: true, dead: g.ROADS.bor.groups.flatMap((v: any) => Array.from({ length: v.n }, (_, i) => v.id + (i + 1))) } }
    pack()
    expect(op('depart').textContent).toBe('В путь')
    bike()
    pack()
    expect(op('depart').textContent).toBe('Ехать')
  })

  it.each([1, 2, 3, 4])('loses nothing and doubles nothing, whatever he touches, game %i', (seed) => {
    let r = seed * 7919
    const random = () => (r = (r * 16807) % 2147483647) / 2147483647, any = <T,>(l: T[]) => l[Math.floor(random() * l.length)]
    const pile = (k: string) => ({ ...g.make(k, 1 + Math.floor(random() * (ITEMS[k].max || 1))), ...(ITEMS[k].wear ? { w: 1 + Math.floor(random() * ITEMS[k].wear) } : {}) }), KINDS = Object.keys(ITEMS)
    s.built = [{ t: 'box', x: -8, z: 12, rot: 0 }]
    s.chest = Array.from({ length: 30 }, () => (random() < 0.7 ? pile(any(KINDS)) : null))
    for (let i = 0; i < 6; i++) s.chest[i] = random() < 0.5 ? pile(any(KINDS.filter((k) => WEARS.includes(ITEMS[k].slot)))) : null
    if (random() < 0.7) s.gear.back = g.make('pack')
    // On every other one he rides, and looks into the box behind his bicycle as well.
    const box = seed % 2 ? [] : bike(pile('rope'), pile('pistol')), lists = () => [...s.bag, ...s.chest, ...box, ...s.truck, ...Object.values(s.gear)] as any[]
    if (seed > 2) { s.count['open:truck'] = 1; for (const i of [0, 3, 4]) s.truck[i] = pile(any(KINDS)) }
    const all = () => { const m: Record<string, number> = {}; for (const o of lists()) if (o) m[o.k] = (m[o.k] || 0) + o.n; m.marks = lists().filter((o) => o?.w).map((o) => o.k + ' ' + o.w).sort().join() as never; return m }
    const log: string[] = [], look = () => { const v = random(); if (box.length && v < 0.3) g.panel.open('boot', { box: 'bike' }); else if (v < 0.6) g.panel.open('bag'); else pack() }
    look()
    const have = all()
    for (let i = 0; i < 110; i++) {
      if (!['packing', 'boot', 'bag'].includes(g.panel.mode) || random() < 0.04) look()
      const slots = $$('#overlay [data-slot]').map((e) => e.dataset.slot!), places = [...$$('#overlay [data-slot]'), $('.kit header') || $('.store header') || $('.own h3'), $('.goods .bin h3'), $('.classes'), $('.kit .box'), null], what = random()
      if (what < 0.55) { const ref = any(slots); log.push('tap ' + ref); tap(ref) }
      else if (what < 0.9) { const ref = any(slots), to = any(places); log.push('drag ' + ref + ' to ' + (to?.dataset.slot || to?.className)); drag(ref, to) }
      else { const b = any($$('#overlay [data-op^=kit]').filter((e) => !(e as HTMLButtonElement).disabled)); log.push(b.dataset.op!); b.click() }
      const now = all()
      if (JSON.stringify(Object.entries(now).sort()) !== JSON.stringify(Object.entries(have).sort())) expect({ after: log.slice(-4), now }).toEqual({ after: log.slice(-4), now: have })
      for (const o of lists()) if (o && !(o.n > 0 && o.n <= (ITEMS[o.k].max || 1))) throw new Error(log.slice(-3).join(', ') + ': ' + JSON.stringify(o))
      if (s.bag.slice(10 + (s.gear.back ? ITEMS[s.gear.back.k].cells : 0)).some(Boolean)) throw new Error('beyond the backpack after ' + log.slice(-3).join(', '))
      for (const [p, o] of Object.entries(s.gear) as any[]) if (o && (['weapon', 'gun'].includes(p) ? !(['weapon', 'gun'].includes(ITEMS[o.k].slot) || ITEMS[o.k].quick || ITEMS[o.k].food || ITEMS[o.k].water || ITEMS[o.k].carry) : p === 'quick' || ITEMS[o.k].slot !== p)) throw new Error(o.k + ' is no ' + p + ' after ' + log.slice(-3).join(', '))
      if (box.some((o: any) => o && ITEMS[o.k].heavy)) throw new Error('too heavy for the box after ' + log.slice(-3).join(', '))
    }
  }, 30000)

  it('shows him and his inventory when he is far from home, and the box of what he has come on', () => {
    fill(s.chest, { pistol: 1, knife: 1, vest: 1 })
    fill(s.bag, { bandage: 1, can: 2 })
    s.zone = 1
    pack(0)
    expect([$('.classes'), $('.goods'), !!$('.figure'), $$('.kit [data-slot^="bag:"]').length, $('.kit .box')]).toEqual([null, null, true, 10, null])
    tap('gear:gun')
    expect(s.gear.gun).toBeNull()
    // A tap takes it into his hand, another one puts it back.
    tap('bag:0')
    expect([s.gear.gun, names(s.bag)]).toEqual([{ k: 'bandage', n: 1 }, ['can2']])
    tap('gear:gun')
    expect([s.gear.gun, names(s.bag)]).toEqual([null, ['bandage1', 'can2']])
    // Food stays where it is, he only hears what it is.
    tap('bag:1')
    expect([names(s.bag), said()]).toEqual([['bandage1', 'can2'], 'Консервы'])
    const box = bike(g.make('knife'))
    s.cycle.out = true
    pack(0)
    tap('bike:0')
    expect([names(s.bag), box.some(Boolean)]).toEqual([['bandage1', 'can2', 'knife1'], false])
    drag('bag:1', cell('bike:4'))
    expect([names(s.bag), box[4]]).toEqual([['bandage1', 'knife1'], { k: 'can', n: 2 }])
    s.cycle.out = false
  })
})

describe('Sever words about the storehouse', () => {
  it('shows what came home on a card that goes by itself, the rare things first', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    g.panel.brought([['log', 12], ['chip', 1], ['nails', 4]])
    const card = () => $$('.brought i b').map((b) => b.textContent)
    expect([text('.brought h3'), card()]).toEqual(['Принесли на склад', ['+1', '+12', '+4']])
    // A long list: two rows, and how many more there are. A new card takes the place of the old one.
    g.panel.brought(Object.keys(ITEMS).slice(0, 30).map((k) => [k, 2]))
    expect([$$('.brought').length, card().length, text('.brought .rest')]).toEqual([1, 10, 'ещё21'])
    vi.advanceTimersByTime(8000)
    expect($('.brought')).toBeNull()
    g.panel.brought([['log', 1]], false, ['bag'])
    expect(text('.brought p')).toBe('Склад полон, часть вещей осталась в рюкзаке. Улучшите склад.')
    g.panel.brought([], false, ['trunk'])
    expect([text('.brought h3'), text('.brought p')]).toEqual(['Склад полон', 'Всё осталось в багажнике велосипеда. Улучшите склад.'])
  })

  it('has a label at the shelves that says how full they are', () => {
    const at = (list: any[]) => { const o = near('chest'); s.chest = list; Object.assign(s, { x: o.x, z: o.z + 1 }); g.face(Math.PI); g.update(0.3); return g.nearest()?.t === 'chest' ? $('#tip').textContent : 'not near' }
    const full = (n: number) => Array.from({ length: 15 }, (_, i) => (i < n ? g.make('stone', 20) : null))
    expect([at(full(4)), at(full(13)), at(full(15))]).toEqual(['Склад: занято 4 из 15', 'Склад: осталось 2 места', 'Склад полон: улучшите склад'])
  })

  it('speaks of no boxes at home, no waiting and nothing to be fetched in the help', () => {
    g.panel.open('help')
    const help = $('.help').textContent!
    expect(help).toMatch(/СкладВсё, что вы приносите домой, лежит у вас в рюкзаке, пока вы его не разгрузите/)
    // One page about the campfire, and it tells what he has to look at.
    expect(help.match(/Костёр(?=[А-Я])/g)).toHaveLength(1); expect(help).toMatch(/КостёрНужно сырое мясо и любое бревно.*Жарите вы сами.*Смотрите на край/)
    for (const old of [/маленьк\S+ ящик/i, /ждёт внутри/, /займитесь делами/, /забрать готов/i, /жарится сам/, /Положите сырьё/, /Станки/]) expect(help).not.toMatch(old)
    // No long dashes in anything he reads here.
    expect(help).not.toMatch(/[\u2013\u2014]/)
    expect(WEARS.every((slot: string) => Object.values(ITEMS).some((it: any) => it.slot === slot))).toBe(true)
  })
})

describe('Sever window in which he is chosen', () => {
  const rows = () => $$('.pickrow > span').map((e) => e.textContent), lit = () => $$('.pickrow.on > span').map((e) => e.textContent), click = (q: string) => ($(q) as HTMLElement).click()
  beforeEach(() => { s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }; g.panel.open('look') })
  afterEach(() => { if (g.panel.mode) g.panel.close(true); s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' } })

  it('has round signs without words, only whoever cannot see them is told what they are', () => {
    expect($$('.sex button').map((e) => [e.textContent, e.getAttribute('aria-label'), e.classList.contains('on')])).toEqual([['', 'Мужчина', true], ['', 'Женщина', false]])
    expect(rows()).toEqual(['Цвет кожи', 'Цвет волос', 'Причёска', 'Борода'])
    expect($$('.pickrow').map((e) => [...e.querySelectorAll('button')].map((b) => b.getAttribute('aria-label')))[2]).toEqual(['Причёска, назад', 'Причёска, дальше'])
    click('[data-op="sex:1"]')
    expect([$$('.sex button').map((e) => e.classList.contains('on')), rows()]).toEqual([[false, true], ['Цвет кожи', 'Цвет волос', 'Причёска']])
  })
  it('goes on with every arrow, around the end as well, and lights up what was turned at last', () => {
    expect(lit()).toEqual([])
    click('[data-op^="look:hair:1:"]'); click('[data-op^="look:hair:1:"]')
    expect(lit()).toEqual(['Причёска'])
    click('[data-op^="look:skin:-1:"]')
    expect(lit()).toEqual(['Цвет кожи'])
    click('[data-op="accept"]')
    expect([s.look.hair, s.look.skin, s.look.tone, g.panel.mode]).toEqual([2, LOOKS.skin.length - 1, 0, null])
  })
  it('one finger turns him, an arrow does not', () => {
    // The page of the tests knows no onpointerdown of its own: he is touched directly.
    const from = g.turned(), touch = (how: string, x: number) => ($('.creator .figure') as any)['on' + how]({ clientX: x, pointerId: 7 })
    click('[data-op^="look:tone:1:"]')
    expect(g.turned()).toBe(from)
    touch('pointerdown', 100); touch('pointermove', 150); touch('pointerup', 150)
    expect(g.turned() - from).toBeCloseTo(0.65)
    touch('pointermove', 300)
    expect(g.turned() - from).toBeCloseTo(0.65)
  })
  it('keeps the pencil right behind his name, however long it is, and what he has written when he turns to something else', () => {
    const name = $('#nick') as HTMLInputElement
    expect([$('.nick').dataset.name, name.maxLength, $('.creator .sign').contains(name), !!$('.creator .sign svg')]).toEqual(['Робот', 14, true, true])
    name.value = 'Щёткоголовый'
    name.dispatchEvent(new Event('input', { bubbles: true }))
    expect($('.nick').dataset.name).toBe('Щёткоголовый')
    click('[data-op^="look:beard:1:"]')
    expect([($('#nick') as HTMLInputElement).value, $('.nick').dataset.name]).toEqual(['Щёткоголовый', 'Щёткоголовый'])
    click('[data-op="accept"]')
    expect(s.look.name).toBe('Щёткоголовый')
  })
})
