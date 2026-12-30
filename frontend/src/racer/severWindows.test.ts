import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { kindOf } from '../../sever/panel.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import { known } from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { ITEMS, RECIPES, WEARS } from '../../sever/data.js'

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

let g: any, s: any
const $ = (q: string) => document.querySelector(q) as HTMLElement, $$ = (q: string) => [...document.querySelectorAll(q)] as HTMLElement[]
const op = (k: string) => $('[data-op="' + k + '"]') as HTMLButtonElement, near = (t: string) => g.world.objects.find((o: any) => o.t === t)
const text = (q: string) => $(q)?.textContent?.replace(/\s+/g, ' ').trim()
const sum = (list: any[], k: string) => list.reduce((a, o) => a + (o?.k === k ? o.n : 0), 0), names = (list: any[]) => list.filter(Boolean).map((o) => o.k + o.n)
// Fingers.
const finger = (type: string, on: Element | Window, x = 0, y = 0) => on.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y }), { pointerId: 7, pointerType: 'touch' }))
const cell = (ref: string) => $('[data-slot="' + ref + '"]'), tap = (ref: string) => { finger('pointerdown', cell(ref)); finger('pointerup', window) }, twice = (ref: string) => { tap(ref); tap(ref) }
const drag = (from: string, to: Element | null) => { document.elementFromPoint = () => to; finger('pointerdown', cell(from), 10, 10); finger('pointermove', window, 60, 60); finger('pointermove', window, 90, 90); finger('pointerup', window, 90, 90) }
const at = (list: any[], k: string) => list.findIndex((o) => o?.k === k)
const fill = (list: any[], things: Record<string, number>) => { list.fill(null); let i = 0; for (const [k, n] of Object.entries(things)) list[i++] = g.make(k, n) }
const open = (t: string) => { if (g.panel.mode) g.panel.close(true); g.use(near(t)) }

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
  Object.assign(s, { zone: 0, x: -4, z: -1, hp: 100, food: 60, water: 60, step: 99, wave: 0, buff: null, built: [], chest: Array(15).fill(null), closet: Array(12).fill(null), fire: { t: 'fire', heat: 0 }, roads: {} })
  Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'once:gate': 1, 'open:chest': 1 })
  s.bag.fill(null)
  s.gear = { weapon: null, gun: null, knife: null, back: null, quick: null, head: null, body: null, legs: null, feet: null }
  g.setAuto(false)
  g.update(0.1)
})
afterEach(() => { vi.useRealTimers(); document.querySelectorAll('.brought').forEach((e) => e.remove()) })

describe('Sever storehouse window', () => {
  it('has a round button for every kind of thing that is there, and for no other', () => {
    for (const k of Object.keys(ITEMS)) expect(['raw', 'arms', 'food', 'wear'], k).toContain(kindOf(k))
    expect(['log', 'chip', 'bandage', 'water', 'meat', 'knife', 'axe', 'cutter', 'disc', 'vest', 'pack'].map(kindOf)).toEqual(['raw', 'raw', 'food', 'food', 'food', 'arms', 'arms', 'arms', 'arms', 'wear', 'wear'])
    const round = () => $$('.sift button').map((b) => b.dataset.op!.slice(5))
    // One kind alone needs no buttons.
    fill(s.chest, { log: 5, stone: 3 })
    open('chest')
    expect(round()).toEqual([])
    fill(s.chest, { log: 5, stone: 3, bandage: 2, axe: 1 })
    g.panel.refresh()
    expect(round()).toEqual(['all', 'raw', 'arms', 'food'])
    expect($$('.sift button').every((b) => b.getAttribute('aria-label'))).toBe(true)
    op('sift:food').click()
    expect([$$('.bin .cell').length, text('.stock header small'), op('sift:food').getAttribute('aria-pressed')]).toEqual([1, 'Еда и лекарства', 'true'])
    // The last bandage is gone: then he sees everything again, all places of the shelves.
    s.chest[at(s.chest, 'bandage')] = null
    g.panel.refresh()
    expect([round(), $$('.bin .cell').length]).toEqual([['all', 'raw', 'arms'], 15])
    // Whoever looks for clothes sees the wardrobe too.
    s.closet[3] = g.make('vest')
    g.panel.refresh()
    op('sift:wear').click()
    expect([$$('.bin .cell').map((c) => c.dataset.slot), text('.bin h3')]).toEqual([['closet:3'], 'В шкафу для одежды'])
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
    // Armour hangs in the wardrobe, and he is told so.
    twice('bag:2')
    expect([names(s.closet), text('.stock .note')]).toEqual([['vest1'], 'Бронежилет теперь в шкафу для одежды.'])
    op('sift:wear').click()
    twice('closet:0')
    expect([names(s.closet), names(s.bag)]).toEqual([[], ['log5', 'vest1']])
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
    tap('store:' + at(s.chest, 'vest'))
    // Armour stands beside what he wears now.
    expect(text('.stock .note')).toMatch(/^Бронежилет защита 26%, на вас 8%/)
    use()
    // What he wore hangs in the wardrobe now, not between the logs.
    expect([s.gear.body.k, names(s.closet), text('.stock .note')]).toEqual(['vest', ['jacket1'], 'Бронежилет: уже на вас.'])
    tap('store:' + at(s.chest, 'machete'))
    expect($('.stock [data-op=use]').textContent).toBe('В руки')
    use()
    expect([s.gear.weapon.k, s.chest.some(Boolean)]).toEqual(['machete', false])
  })

  it('throws nothing away when he changes his weapon beside shelves that are more than full', () => {
    // An old game: fifteen places, and what lay in the furnace on top of them.
    s.chest = [...Array.from({ length: 14 }, () => ({ k: 'stone', n: 20 })), { k: 'spear', n: 1, w: 20 }, { k: 'log', n: 20 }]
    s.gear.weapon = { k: 'machete', n: 1, w: 80 }
    s.gear.gun = { k: 'rifle', n: 1, w: 45 }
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

  it('lets a finger scroll a long list, and carries a thing away only sideways', () => {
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
    expect([names(s.bag), names(s.chest), !!op('unload')]).toEqual([['axe1'], ['log5', 'hide2', 'can1'], false])
    s.chest = Array.from({ length: 30 }, (_, i) => (i < 27 ? g.make('stone', 20) : null))
    open('chest')
    expect(state()).toEqual(['27 / 30', 'tight', '90%', 'Осталось 3 места.'])
    s.chest = Array.from({ length: 30 }, () => g.make('stone', 20))
    s.bag[1] = g.make('nails', 2)
    g.panel.refresh()
    expect([state(), op('more').className]).toEqual([['30 / 30', 'full', '100%', 'Склад полон.'], 'gold wide'])
    twice('bag:1')
    expect([s.bag[1], text('.stock .note')]).toEqual([{ k: 'nails', n: 2 }, 'Склад полон. Поставьте ещё полку, и места станет больше.'])
    // The button leads to a shelf he could build.
    op('more').click()
    expect([g.panel.mode, text('.blue h2')]).toEqual(['craft', 'Малая полка'])
    expect(text('.blue .have')).toBe('Склад полон, 30 / 30')
    // The backpack says it in one line, at home only.
    g.panel.open('bag')
    expect([text('.mine .shelves'), $('.mine .shelves').className]).toEqual(['Склад полон, 30 / 30', 'shelves full'])
    s.zone = 1
    g.panel.refresh()
    expect($('.mine .shelves')).toBeNull()
  })
})

describe('Sever station windows', () => {
  const card = (k: string) => op('recipe:' + k), number = (k: string) => card(k).querySelector('em')?.textContent ?? null, rows = () => $$('.mats > div:not(.head) b').map((b) => b.textContent)
  beforeEach(() => { s.built = [{ t: 'furnace', x: -8, z: 12, rot: 0 }, { t: 'saw', x: -6, z: 12, rot: 0 }, { t: 'bench', x: -10, z: 12, rot: 0 }] })

  it('shows at a glance what can be made now, and how many of it', () => {
    fill(s.chest, { iron: 9, log: 3, ingot: 5, steel: 1, stone: 4 })
    g.panel.open('craft', { tab: 'furnace', recipe: 'ingot' })
    expect(['ingot', 'copperbar', 'steel', 'spring', 'plate', 'disc'].map(number)).toEqual(['3', null, null, '1', '2', '2'])
    for (const k of Object.keys(RECIPES).filter((v) => RECIPES[v].at === 'furnace' && known(RECIPES[v]))) expect(card(k).classList.contains('ready'), k).toBe(stock.most(s, k) > 0)
    expect(text('.recipes header span')).toBe('Можно сделать: 4')
    expect(g.panel.station('furnace')).toBe('Плавильная печь: можно сделать 4 вещи')
    expect([g.panel.station('saw'), g.panel.station('well')]).toEqual(['Столярный стол: можно сделать 1 вещь', ''])
    // Things he needs only one of carry a tick.
    g.panel.open('craft', { tab: 'items', recipe: 'axe' })
    expect([number('axe'), card('axe').querySelector('em svg')]).toEqual(['', expect.anything()])
  })

  it('counts have and need for the chosen number, says so on the button and answers in the window', () => {
    fill(s.chest, { iron: 9, log: 3 })
    g.panel.open('craft', { tab: 'furnace', recipe: 'ingot' })
    expect([rows(), op('make').textContent, text('.blue .have')]).toEqual([['9 / 2', '3 / 1'], 'Выплавить', undefined])
    op('times:2').click()
    op('times:3').click()
    expect([rows(), op('make').textContent, $$('.dial button').map((b) => (b as HTMLButtonElement).disabled)]).toEqual([['9 / 6', '3 / 3'], 'Выплавить, 3', [false, true, true]])
    const toast = $('#toast').textContent
    op('make').click()
    expect([sum(s.chest, 'ingot'), text('.blue small'), text('.blue .have'), $('.have .new').getAttribute('aria-label')]).toEqual([3, 'Готово, 3: на складе', 'У вас3', 'на складе: 3'])
    // It is said once, not on top of the window as well.
    expect($('#toast').textContent).toBe(toast)
    expect([op('make').disabled, card('ingot').classList.contains('ready')]).toEqual([true, false])
    // Two at a time from one piece of work.
    fill(s.chest, { steel: 3, stone: 9 })
    card('disc').click()
    op('times:2').click()
    expect([rows(), op('make').textContent]).toEqual([['3 / 2', '9 / 4'], 'Выплавить, 4'])
  })

  it('is not pressed by the finger that opened it: the button appears right under it', () => {
    fill(s.chest, { iron: 9, log: 3 })
    const click = () => op('make').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    g.panel.open('craft', { tab: 'furnace', recipe: 'ingot' })
    click()
    expect([sum(s.chest, 'ingot'), sum(s.chest, 'iron')]).toEqual([0, 9])
    // The second of two quick taps on the hand is not meant for it either.
    finger('pointerdown', op('make'))
    click()
    expect([sum(s.chest, 'ingot'), sum(s.chest, 'iron')]).toEqual([0, 9])
    const now = performance.now(), clock = vi.spyOn(performance, 'now').mockReturnValue(now + 400)
    finger('pointerdown', op('make'))
    click()
    clock.mockRestore()
    expect([sum(s.chest, 'ingot'), sum(s.chest, 'iron')]).toEqual([1, 7])
  })

  it('takes two quick taps on the gold button for one', () => {
    fill(s.chest, { log: 9 })
    g.panel.open('craft', { tab: 'saw', recipe: 'plank', times: 4 })
    expect(op('make').textContent).toBe('Распилить, 4')
    op('make').click()
    op('make').click()
    expect([sum(s.chest, 'plank'), sum(s.chest, 'log')]).toEqual([4, 5])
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
  })

  it('tells where a thing went: into the hand, onto the belt, into the backpack', () => {
    fill(s.chest, { log: 9, stone: 9, cloth: 3, berry: 3, nails: 6, tape: 1, bolts: 1 })
    const made = (k: string) => { g.panel.open('craft', { tab: 'items', recipe: k }); op('make').click(); return text('.blue small') }
    expect([made('knife'), made('zipgun'), made('bandage')]).toEqual(['Готово: уже на поясе', 'Готово: уже в руках', 'Готово: в рюкзаке'])
  })

  it('works the same way at the campfire, with a look of its own', () => {
    fill(s.chest, { meat: 7, birchlog: 1, log: 2 })
    open('fire')
    expect([g.panel.mode, $$('.spit > i').length, rows(), op('roast').textContent]).toEqual(['fire', 1, ['7 / 1', '3 / 1'], 'Пожарить'])
    op('times:7').click()
    // Five pieces fit on the picture.
    expect([$$('.spit > i').length, rows(), op('roast').textContent]).toEqual([5, ['7 / 7', '3 / 3'], 'Пожарить, 7'])
    op('roast').click()
    expect([sum(s.bag, 'roast'), text('.hearth .won'), $('.pit').className, s.count.roast]).toEqual([7, 'Готово, 7: в рюкзаке', 'pit lit done', expect.any(Number)])
    expect([op('roast').disabled, rows()[1]]).toEqual([true, 'хватает'])
    s.food = 30
    op('eat:roast').click()
    expect([sum(s.bag, 'roast'), s.food]).toEqual([6, 66])
    fill(s.bag, {})
    g.panel.refresh()
    expect(op('eat:roast')).toBeNull()
    expect(text('.pit .worth')).toMatch(/Жареное мясо: \+36 еды, \+12 здоровья.*От сырого плохо: −6 здоровья/)
  })
})

describe('Sever packing before an outing', () => {
  const pack = (place = 1) => { g.panel.open('map', { place }); op('go').click() }, words = () => Object.fromEntries($$('.hands [data-slot]').map((e) => [e.dataset.slot!.slice(5), e.querySelector('p')!.textContent])), note = () => text('.hoard .note')
  const kinds = () => $$('.classes button:not([disabled])').map((b) => b.dataset.op!.slice(10)), cls = (k: string) => op('kit:class:' + k), tiles = () => $$('.tile').map((e) => e.querySelector('span')!.textContent + '|' + (e.querySelector('b')?.textContent ?? '')), tile = (n: number) => { const e = $$('.tile')[n - 1]; tap(e.dataset.slot!) }
  // Two quick taps on the same spot are meant for one thing. Here every tap is an unhurried one.
  let now = 0
  beforeEach(() => { now = performance.now(); vi.spyOn(performance, 'now').mockImplementation(() => (now += 500)) })

  it('has all he owns at home on the left, by class and the best first, and himself on the right', () => {
    fill(s.chest, { pistol: 1, bandage: 7, machete: 1, axe: 1, can: 4, log: 12, spear: 1 })
    s.chest[1 + at(s.chest, 'spear')] = { k: 'pistol', n: 1, w: 4 }
    fill(s.closet, { vest: 1, cap: 1 })
    s.gear.back = g.make('pack')
    pack()
    expect([g.panel.mode, kinds(), text('.goods h2')]).toEqual(['packing', ['arms', 'cure', 'tools', 'wear', 'food', 'raw'], 'Оружие'])
    // How many shots are left, how much of a blade.
    expect(tiles()).toEqual(['Пистолет|50', 'Пистолет|4', 'Мачете|100%', 'Копьё|100%'])
    cls('wear').click()
    expect([tiles(), text('.goods h2')]).toEqual([['Бронежилет|26', 'Шапка|4'], 'Броня и рюкзаки'])
    cls('raw').click()
    expect(tiles()).toEqual(['Сосновое бревно|12'])
    // On the right the four big places, the knife first, then clothes and the backpack with its free cells.
    expect($$('.self [data-slot]').slice(0, 9).map((e) => e.dataset.slot)).toEqual(['gear:knife', 'gear:gun', 'gear:quick', 'gear:weapon', 'gear:head', 'gear:body', 'gear:legs', 'gear:feet', 'gear:back'])
    expect([text('.load .sum'), $$('.load .cell').length]).toEqual(['25свободно', 25])
  })

  it('takes a thing with one tap, more of a pile with the next one, and puts it back with a tap on the right', () => {
    fill(s.chest, { bandage: 12, pistol: 1, crossbow: 1, can: 5 })
    pack()
    tile(1)
    expect([s.gear.gun.k, note()]).toEqual(['crossbow', 'Арбалет в руках. 55 урона, 35 выстрелов, точность 84%.'])
    // Worse than what he holds: into the backpack.
    tile(1)
    expect([names(s.bag), note()]).toEqual([['pistol1'], 'Пистолет в карманах. 40 урона, 50 выстрелов, точность 70%.'])
    cls('cure').click()
    tile(1)
    expect([s.gear.quick, sum(s.chest, 'bandage')]).toEqual([{ k: 'bandage', n: 5 }, 7])
    tile(1)
    expect([s.gear.quick.n, sum(s.chest, 'bandage')]).toEqual([10, 2])
    tile(1)
    expect([s.gear.quick.n, names(s.bag), sum(s.chest, 'bandage'), cls('cure').disabled]).toEqual([10, ['pistol1', 'bandage2'], 0, true])
    cls('food').click()
    tile(1)
    expect([names(s.bag), sum(s.chest, 'can')]).toEqual([['pistol1', 'bandage2', 'can3'], 2])
    // Back home, from his hand and out of the backpack.
    tap('gear:gun')
    expect([s.gear.gun, sum(s.chest, 'crossbow'), note()]).toEqual([null, 1, 'Арбалет снова на складе.'])
    tap('bag:' + at(s.bag, 'can'))
    expect([sum(s.chest, 'can'), names(s.bag)]).toEqual([5, ['pistol1', 'bandage2']])
  })

  it('shows for an empty place what fits, also what he carries, and takes the only thing at once', () => {
    fill(s.chest, { pistol: 1, crossbow: 1, knife: 1, bandage: 3 })
    fill(s.bag, { zipgun: 1 })
    pack()
    // It glows and shows what it could be.
    expect([cell('gear:gun').classList.contains('can'), words()]).toEqual([true, { knife: 'Нож' + 'взять со склада', gun: 'Без оружия' + 'взять со склада', quick: 'Без аптечки' + 'взять со склада', weapon: 'Рука пуста' + 'драться нечем' }])
    tap('gear:gun')
    expect([text('.goods h2'), tiles(), s.gear.gun]).toEqual(['Огнестрел', ['Арбалет|35', 'Пистолет|50', 'Самопал|8'], null])
    tile(3)
    expect([s.gear.gun.k, names(s.bag)]).toEqual(['zipgun', []])
    // One knife, one kind of medicine: there is nothing to choose.
    tap('gear:knife')
    tap('gear:quick')
    expect([s.gear.knife, s.gear.quick]).toEqual([{ k: 'knife', n: 1 }, { k: 'bandage', n: 3 }])
    expect(words().knife).toBe('Нож' + 'спасёт, если зомби схватит')
    // Nothing at all: he is told where such things come from.
    tap('gear:head')
    expect([text('.goods h2'), tiles(), text('.bare')]).toEqual(['На голову', [], 'Дома ничего такого нет.Шапку шьют руками, каску куют на верстаке.'])
  })

  it('makes the knife right in its place, or says what is missing for it', () => {
    fill(s.chest, { stone: 1, log: 3 })
    pack()
    expect([words().knife, op('kit:make:knife')]).toEqual(['Нож' + 'нужно: известняк 1, ткань 1', null])
    expect(text('.lack')).toBe('Без ножа захват отнимет здоровье')
    fill(s.chest, { stone: 2, log: 1, cloth: 1 })
    g.panel.refresh()
    expect(op('kit:make:knife').textContent).toMatch(/^Сделать нож/)
    op('kit:make:knife').click()
    expect([s.gear.knife, names(s.chest), op('kit:make:knife')]).toEqual([{ k: 'knife', n: 1 }, [], null])
    expect(text('.lack')).toBe('Без оружия в тумане можно только уклоняться')
  })

  it('fills every empty place with one button and puts on the better armour', () => {
    fill(s.chest, { machete: 1, axe: 1, zipgun: 1, knife: 1, bandage: 4 })
    fill(s.closet, { vest: 1, helmet: 1, cap: 1, jeans: 1, bigpack: 1 })
    s.gear.body = g.make('jacket')
    s.gear.legs = g.make('pads')
    s.bag[0] = g.make('boots')
    pack()
    op('kit:best').click()
    expect(Object.fromEntries(Object.entries(s.gear).map(([k, v]: any) => [k, v?.k ?? null]))).toEqual({ weapon: 'machete', gun: 'zipgun', knife: 'knife', back: 'bigpack', quick: 'bandage', head: 'helmet', body: 'vest', legs: 'pads', feet: 'boots' })
    // Nothing is lost: the jacket took the place of the vest, and there is nothing left to be offered.
    expect([names(s.closet).sort(), op('kit:best'), names(s.chest)]).toEqual([['cap1', 'jacket1', 'jeans1'], null, ['axe1']])
    expect([$('.self .can'), text('.lack')]).toEqual([null, 'Всё нужное с вами'])
  })

  it('has only the backpack on the left when he is far from home', () => {
    fill(s.chest, { pistol: 1, knife: 1 })
    fill(s.closet, { vest: 1 })
    fill(s.bag, { bandage: 1, can: 2 })
    s.zone = 1
    pack(0)
    expect([$('.classes'), $('.load'), text('.goods h2'), $$('.hoard .cell').length]).toEqual([null, null, 'Карманы', 10])
    expect(words()).toEqual({ knife: 'Нож' + 'нужно: известняк 2, бревно 1, ткань 1'.replace('бревно', 'сосновое бревно'), gun: 'Без оружия' + 'только уклоняться', quick: 'Без аптечки' + 'взять из карманов', weapon: 'Рука пуста' + 'драться нечем' })
    tap('gear:gun')
    expect(s.gear.gun).toBeNull()
    // A tap takes it into his hand, another one puts it back.
    tap('bag:0')
    expect([s.gear.quick, names(s.bag)]).toEqual([{ k: 'bandage', n: 1 }, ['can2']])
    tap('gear:quick')
    expect([s.gear.quick, names(s.bag)]).toEqual([null, ['bandage1', 'can2']])
    // Food stays where it is.
    tap('bag:1')
    expect([names(s.bag), note()]).toEqual([['bandage1', 'can2'], 'Консервы. Бобы. Вкус из прошлой жизни.'])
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
    g.panel.brought([['log', 1]], false, 2)
    expect(text('.brought p')).toBe('Склад полон, часть вещей осталась в рюкзаке. Поставьте ещё полку.')
    g.panel.brought([], false, 2)
    expect([text('.brought h3'), text('.brought p')]).toEqual(['Склад полон', 'Всё осталось в рюкзаке. Поставьте ещё полку.'])
  })

  it('has a label at the shelves that says how full they are', () => {
    const at = (list: any[]) => { const o = near('chest'); s.chest = list; Object.assign(s, { x: o.x, z: o.z + 1 }); g.face(Math.PI); g.update(0.3); return g.nearest()?.t === 'chest' ? $('#tip').textContent : 'not near' }
    const full = (n: number) => Array.from({ length: 15 }, (_, i) => (i < n ? g.make('stone', 20) : null))
    expect([at(full(4)), at(full(13)), at(full(15))]).toEqual(['Склад: занято 4 из 15', 'Склад: осталось 2 места', 'Склад полон: поставьте ещё полку'])
  })

  it('speaks of no boxes at home, no waiting and nothing to be fetched in the help', () => {
    g.panel.open('help')
    const help = $('.help').textContent!
    expect(help).toMatch(/СкладВсё, что вы приносите домой, само ложится на полки/)
    for (const old of [/маленьк\S+ ящик/i, /ждёт внутри/, /займитесь делами/, /забрать готов/i, /жарится сам/, /Положите сырьё/, /Станки/]) expect(help).not.toMatch(old)
    // No long dashes in anything he reads here.
    expect(help).not.toMatch(/[\u2013\u2014]/)
    expect(WEARS.every((slot: string) => Object.values(ITEMS).some((it: any) => it.slot === slot))).toBe(true)
  })
})
