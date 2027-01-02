import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { thumbs } from './severThumbs'
// @ts-ignore: plain JS game module
import { levelOf as partOf, next, settleIn } from '../../sever/estate.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import * as works from '../../sever/works.js'
// @ts-ignore: plain JS game module
import { USUAL } from '../../sever/forage.js'
// @ts-ignore: plain JS game module
import * as village from '../../sever/village.js'
// @ts-ignore: plain JS game module
import { BUILDS, FOLK, ITEMS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { EDGE } from '../../sever/world.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// The settlement of five in the real game: the moment at the fire, the big buildings instead of the old things, orders at
// home and while he is out, the page about the work. Only the renderer is made of paper.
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
// The wood is drawn with pictures from a file, and nobody loads them here.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))

const DT = 1 / 20, ALL = Object.keys(FOLK), HOMES: Record<string, [number, number]> = { carpenter: [-12, 8], smelter: [-13, 2], gunsmith: [-15, 14], mechanic: [-9, -14], farmer: [-15, -8] }
const OLD = [{ t: 'bench', x: -3, z: 5 }, { t: 'saw', x: -6, z: 5 }, { t: 'furnace', x: -8.5, z: 1.5, grade: 1 }, { t: 'gunbench', x: -3, z: 8.5, grade: 1 }, { t: 'box', x: -4, z: -4 }, { t: 'wardrobe', x: -6, z: -4 }]
const plain = (t: any) => String(t ?? '').replace(/\u00a0/g, ' ').replace(/\u2011/g, '-')

describe('Sever settlement of five in the game', () => {
  let g: any, s: any
  const $ = (q: string) => document.querySelector(q) as HTMLElement, text = (q: string) => plain($(q)?.textContent).replace(/\s+/g, ' ').trim()
  const empty = () => g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
  // Titles and cards go by themselves, by the clock on the wall. Here they are gone at once.
  const quiet = () => { $('#banner').className = ''; $('#toast').className = ''; document.querySelectorAll('.brought').forEach((e) => e.remove()) }
  const run = (sec: number, each?: () => unknown) => { for (let t = 0; t < sec; t += DT) { empty(); Object.assign(s, { food: 90, water: 90, hp: 100 }); g.update(DT); g.animate(DT); if (each?.()) return t } return sec }
  const op = (name: string) => { const b = $('[data-op="' + name + '"]') as HTMLButtonElement; expect(b, name).toBeTruthy(); expect(b.disabled, name).toBe(false); b.click() }
  const finger = (kind: string, at: any) => at.dispatchEvent(Object.assign(new Event(kind, { bubbles: true, cancelable: true }), { pointerId: 1, isPrimary: true, pointerType: 'touch', button: 0, clientX: 5, clientY: 5 }))
  const heard: string[] = [], listen = () => document.querySelectorAll('.plate').forEach((e) => { const t = plain(e.textContent); if (!(e as HTMLElement).hidden && t && !heard.includes(t)) heard.push(t) })
  const until = async (fine: () => boolean) => { for (let i = 0; i < 700 && !fine(); i++) await new Promise((r) => setTimeout(r, 10)); expect(fine()).toBe(true) }
  const go = async (zone: number) => { if (g.panel.mode) g.panel.close(true); g.travel(zone); await until(() => s.zone === zone && !g.paused); empty() }
  const of = (k: string) => inv.sumOf(s.chest, k)
  const lay = (things: Record<string, number>) => { for (const [k, n] of Object.entries(things)) for (let r = n; r > 0;) { const m = Math.min(r, ITEMS[k].max || 1); s.chest.push({ k, n: m }); r -= m } stock.arrange(s) }
  // The yard with these people and things.
  const yard = (who: string[], things: Record<string, number> = {}, built: object[] = OLD, more: object = {}) => {
    if (g.panel.mode) g.panel.close(true)
    g.founding.stop()
    heard.length = 0
    delete s.town
    // Nobody bangs at his doors in these tests, see severSiege.test.ts.
    Object.assign(s, { zone: 0, siege: false, folk: Object.fromEntries(who.map((k) => [k, { x: HOMES[k][0], z: HOMES[k][1], t: -9999, rot: 0 }])), built: built.map((b) => ({ rot: 0, ...b })), follow: null, chest: [], buff: null, prints: [], ...more })
    delete s.village
    // And nobody does anything here that he has not been told: what they do by themselves is another test, severFolk.test.ts.
    Object.assign(s, { orders: Object.fromEntries(who.map((k) => [k, { at: s.time, jobs: [], next: 1e12 }])), keep: Object.fromEntries(Object.values(USUAL).flatMap((o: any) => Object.keys(o)).map((k) => [k, 0])), stove: { t: 'stove' } })
    // What stood in a yard belongs to the great house now.
    delete s.estate
    settleIn(s)
    delete s.news
    delete s.count['once:order']
    lay({ can: 60, ...things })
    g.load()
    Object.assign(s, { x: 4.6, z: 9 })
    g.unstick(s)
    g.changed(true)
    quiet()
    run(0.2)
    village.live(s)
    if (s.village) s.village.t = s.time
  }

  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    await (await import('../../sever/game.js')).ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
    if (g.panel.mode) g.panel.close(true)
  }, 60000)
  beforeEach(() => {
    s.roads = Object.fromEntries(Object.keys(g.ROADS).map((id) => [id, { v: 1, been: true, dead: g.ROADS[id].groups.flatMap((v: any) => Array.from({ length: v.n }, (_, i) => v.id + (i + 1))) }]))
    Object.assign(s, { step: 99, skills: {}, track: 'main', trips: 9, cast: { lodge: 'carpenter', adit: 'smelter', cell: 'gunsmith' } })
    Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, kill: 1, house: 1, 'once:roll': 1, 'once:gate': 1, 'open:chest': 1, 'open:truck': 1, 'call:lodge': 1, 'call:adit': 1, call: 1, called: 1e9, 'once:mine': 1, 'once:eats': 1, 'zone:1': 1 })
  })

  it('changes nothing for four of them: no word, no fence, no new building', () => {
    yard(ALL.slice(0, 4), { plank: 90, stone: 90 })
    const flags = () => (g.world.place.W.groups.get('town') || []).filter((m: any) => m.visible).length
    run(25, listen)
    expect([s.town, g.founding.phase, g.world.edge, flags()]).toEqual([undefined, '', EDGE, 0])
    expect(heard.filter((t) => /посёлок/i.test(t))).toEqual([])
    // The last levels of the wings wait for five people.
    expect(g.world.place && next(s, 'store').town).toBeFalsy()
    // Not even the words about what a thing is good for tell anything of it.
    const bag = s.bag.map((o: any) => o && { ...o })
    for (const k of ['steel', 'plank', 'stone', 'bolts', 'titanbar', 'kevlar']) {
      s.bag[0] = { k, n: 5 }
      g.panel.open('bag')
      // His finger rests on it: what it is stands on the plate over it.
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      finger('pointerdown', $('[data-slot="bag:0"]')); vi.advanceTimersByTime(300)
      const plate = text('.about')
      finger('pointerup', window)
      vi.useRealTimers()
      expect(plate, k).toContain(ITEMS[k].name)
      expect(plate + text('#overlay'), k).not.toMatch(/бронеплит|кузниц|лесопил|большой склад|титановая броня|усиленная балка/i)
      g.panel.close(true)
    }
    s.bag.splice(0, s.bag.length, ...bag)
    $('#settle').click()
    // Who has what to do can be seen from the first man on, but nobody is reminded of somebody who has nothing.
    expect([!!$('.tabs'), !!$('#settle u')]).toEqual([true, false])
    g.panel.close()
    // Once he has given an order for the first time nothing more is said about it.
    s.count['once:order'] = 1
    expect(inv.errands(s).some((e: any) => e.line === 'works')).toBe(false)
  }, 60000)

  it('comes together at the fire when the fifth has a tent, says it, and flags go up by themselves', () => {
    yard(ALL)
    expect(g.founding.phase).toBe('')
    const phases: string[] = [], close: number[] = []
    let title = '', saved: any = null, cam = 0
    const sec = run(45, () => {
      const p = g.founding.phase
      if (p !== phases.at(-1)) phases.push(p)
      if (p === 'say' && !close.length) { const f = g.world.objects.find((o: any) => o.t === 'fire'); close.push(...g.life.list.map((q: any) => Math.hypot(q.o.x - f.x, q.o.z - f.z))) }
      if (p === 'grow') { saved ||= JSON.parse(JSON.stringify(s)); if ($('#banner').className === 'on') title = text('#banner'); cam = Math.max(cam, (g.world.place.W.groups.get('town') || []).filter((m: any) => m.visible).length) }
      listen()
      return phases.includes('grow') && !p && !g.paused
    })
    expect(phases).toEqual(['', 'call', 'say', 'grow', ''])
    expect(sec).toBeLessThan(34)
    // All five stood around it, and what was said was heard.
    expect(close.filter((d) => d < 3.4).length).toBeGreaterThanOrEqual(4)
    expect(heard.some((t) => t.includes('Это уже не двор. Это посёлок.'))).toBe(true)
    expect(title).toMatch(/Посёлок/)
    // It is written down before the picture moves, whatever happens then.
    expect(saved.town.at).toBeGreaterThan(0)
    const flags = () => g.world.place.W.groups.get('town').every((m: any) => m.visible && !m.position.y)
    expect([cam > 0, flags(), g.panel.mode, g.placing, g.paused]).toEqual([true, true, null, false, false])
    // Once: nobody says it again, and what comes next is in the list.
    heard.length = 0
    quiet()
    run(20, listen)
    expect(heard.some((t) => t.includes('не двор'))).toBe(false)
    expect([s.track, inv.errand(s).text]).toEqual(['works', 'Построить амбар'])
    // The page is loaded again: the flags are up.
    const next = inv.restore(JSON.stringify(s), null)
    expect(next.town).toEqual(s.town)
    g.load()
    expect([flags(), g.founding.phase]).toEqual([true, ''])
  }, 90000)

  it('waits while there is something else to do, and a tap makes it shorter', () => {
    yard(ALL)
    const near = vi.spyOn(g.siege, 'near').mockReturnValue(true)
    run(6)
    expect(g.founding.phase).toBe('')
    near.mockRestore()
    run(40, () => g.founding.phase === 'grow')
    expect(g.founding.phase).toBe('grow')
    run(0.6)
    g.founding.look(0)
    const el = g.canvas || document.querySelector('canvas') || null, tap = () => (el || document).dispatchEvent(new Event('pointerdown', { bubbles: true }))
    tap()
    const rest = run(8, () => !g.founding.on && !g.paused)
    expect([s.town !== undefined, rest < 7.9]).toEqual([true, true])
  }, 90000)

  it('lets the great barn grow behind the house: one button, and it is the store, full of what he has', () => {
    yard(ALL, { plank: 60, oakplank: 20, stone: 60, nails: 40, ingot: 60, steel: 20, bolts: 30, titan: 7 }, OLD, { town: { at: 1 } })
    s.town = { at: 1 }
    g.load()
    s.chest[s.chest.indexOf(null)] = inv.make('machete')
    const sum = () => { const m: Record<string, number> = {}; for (const l of [s.chest, s.bag]) for (const o of l) if (o) m[o.k] = (m[o.k] || 0) + o.n; return m }, before = sum(), { cost } = next(s, 'store')
    g.panel.open('craft', { tab: 'build', recipe: 'barn' })
    run(0.8)
    expect([g.base.on, g.base.id, text('#base aside h2'), g.panel.mode]).toEqual([true, 'store', 'Амбар', null])
    ;($('#base [data-op="build"]') as HTMLButtonElement).click()
    // Paid and written down before he begins. He builds it himself, see severSitePlay.test.ts: here he is through at once.
    expect([s.site.id, inv.restore(JSON.stringify(s), null).site.to, g.handiwork.on]).toEqual(['store', 3, true])
    g.handiwork.close(); for (let i = 0; i < 12 && g.handiwork.on; i++) g.handiwork.frame(1 / 30); g.site.lend(s, 1)
    run(2, () => !g.base.on && !g.paused)
    g.update(1 / 30)
    expect([partOf(s, 'store'), g.growth.on]).toEqual([3, true])
    const after = sum()
    for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) expect(after[k] || 0, k).toBe((before[k] || 0) - (cost[k] || 0))
    run(12, () => !g.growth.on && !g.paused)
    expect([g.growth.on, g.base.on, g.paused, g.placing]).toEqual([false, false, false, false])
    expect([stock.room(s), s.chest.length]).toEqual([240, 240])
    // He walks in: it is the store, and it is full of what he has. What he stands before there is told by storeplan.js.
    const o = g.world.objects.find((v: any) => v.t === 'chest')
    quiet()
    Object.assign(s, { x: o.x, z: o.z + o.hd + 0.6 })
    run(1)
    expect(['plank#0', 'stone#3', 'machete#0', 'titan#0'].filter((id) => !g.world.store.shown.includes(id))).toEqual([])
    expect(g.nearest()).toBe(o)
    expect(text('#tip')).toMatch(/Склад: занято \d+ из 240/)
    g.use(o)
    run(0.6)
    expect([g.panel.mode, text('#overlay')].join()).toMatch(/^stock,.*\d+ \/ 240/)
    op('more')
    expect([g.panel.mode, g.base.on, g.base.id]).toEqual([null, true, 'store'])
    g.base.close()
    run(1)
  }, 90000)

  it('takes an order in the window of the building, and what he makes with his own hands takes his time', () => {
    const at = [...OLD.filter((b) => !['furnace', 'bench', 'gunbench'].includes(b.t)), { t: 'smeltery', x: -5, z: 15 }, { t: 'smithy', x: 8, z: 10 }]
    yard(ALL, { ingot: 40, coal: 40, steel: 8, bolts: 20, titanbar: 8, kevlar: 8, hide: 8 }, at)
    s.town = { at: 1 }
    g.load()
    const o = g.world.objects.find((v: any) => v.t === 'smeltery')
    expect(o).toBeTruthy()
    g.use(o)
    expect([g.panel.mode, text('.recipes h2'), text('.queue p')]).toEqual(['craft', 'Плавильня', 'ТимурСобирается за рудой'])
    op('recipe:steel')
    // With his own hands, for the full price: he stands at the fire himself.
    const had = [of('steel'), of('ingot'), of('coal')], thumb = thumbs(() => g.crafts.now, () => [innerWidth, innerHeight])
    op('make')
    for (let i = 0; i < 200 && !g.crafts.on; i++) g.update(0.05)
    expect([g.panel.mode, g.crafts.on, of('steel'), of('ingot'), of('coal')]).toEqual([null, true, had[0], had[1] - 2, had[2] - 2])
    for (let t = 0; t < 90 && g.crafts.on; t += 1 / 60) { thumb.good(1 / 60); g.crafts.frame(1 / 60) }
    expect([g.crafts.on, of('steel')]).toEqual([false, had[0] + 1])
    g.panel.open('craft', { tab: 'smeltery', recipe: 'steel' })
    expect($('.queue.own')).toBe(null)
    // The new one: ten of them, and a fifth of it stays on the shelves.
    op('times:10')
    expect([...document.querySelectorAll('.mats.duo > div:not(.head)')].map((e) => [...e.querySelectorAll('b')].map((b) => b.textContent))).toEqual([[String(had[1] - 2), '20', '16'], [String(had[2] - 2), '20', '16']])
    expect(text('[data-op="order:put"]')).toMatch(/^Заказать, 10/)
    op('order:put')
    const b = works.dutyOf(s, 'smelter')
    expect([b.jobs.map((q: any) => [q.k, q.n]), s.count['once:order'], text('.recipes header span')]).toEqual([[['steel', 10]], 1, 'Заказов: 1 из 3'])
    // He is not free any more.
    expect(text('.queue p')).toBe('ТимурЕщё 2 мин')
    // Two taps take it back.
    op('order:drop:0')
    expect(text('.job.sure')).toMatch(/Отменить/)
    op('order:drop:0')
    expect([b.jobs, of('ingot'), of('coal')]).toEqual([[], had[1] - 2, had[2] - 2])
    op('order:put')
    g.panel.close()
    // He works at it while the hero does something else.
    run(2.5 * works.secOf('steel'))
    expect([works.jobsOf(s, 'smelter')[0].done, of('steel')]).toEqual([2, had[0] + 3])
    expect(works.label(s, 'smeltery')).toMatch(/слиток стали, готово 2 из 10/)
    // Experience is counted in whole points.
    expect(Number.isInteger(s.xp)).toBe(true)
    // What can only be ordered has no other button.
    g.use(g.world.objects.find((v: any) => v.t === 'smithy'))
    op('recipe:titanarmor')
    // What is made next door he need not bring: one tap leads there.
    expect([!!$('[data-op="make"]'), text('.plan .wait span'), text('.plan .wait button')]).toEqual([false, 'Не хватает: 2', 'В плавильню'])
    expect($('#overlay').textContent).not.toMatch(/[–—]|undefined|NaN/)
    // Everything that can be opened there can be read.
    for (const c of [...document.querySelectorAll('.recipes .card')].map((e) => (e as HTMLElement).dataset.op!)) { op(c); expect($('#overlay').textContent, c).not.toMatch(/[–—]|undefined|NaN/); expect(text('.plan h1') + text('.plan h2'), c).not.toBe('') }
    g.panel.close()
  }, 90000)

  it('works on while he is on an outing, and tells it on the card when he is back', async () => {
    yard(ALL, { ingot: 40, coal: 40 }, [{ t: 'barn', x: -6, z: 15 }, { t: 'smeltery', x: 8, z: 9 }])
    s.town = { at: 1 }
    g.load()
    expect(works.order(s, 'steel', 10)).toBe(true)
    await go(1)
    const t = s.time
    for (let i = 0; i < 9; i++) run(30)
    expect(s.time - t).toBeGreaterThan(260)
    expect([of('steel'), works.jobsOf(s, 'smelter')]).toEqual([10, []])
    await go(0)
    // What he has made by order and the little thing he had for him stand in one line, in pictures.
    const his = [...document.querySelectorAll('.brought .deeds li')].filter((e) => e.textContent!.startsWith('Тимур'))
    expect([his.length, !!his[0].querySelector('.art'), his[0].querySelector('[aria-label]')!.getAttribute('aria-label')]).toEqual([1, true, 'слиток стали, 10'])
    quiet()
    run(1)
    // Told once.
    await go(1)
    await go(0)
    expect(text('.brought')).not.toMatch(/Тимур/)
  }, 120000)

  it('has a page about the work: who does what, what is missing, and one tap to the building', () => {
    yard(ALL, { ingot: 40, coal: 40 }, [{ t: 'bench', x: -3, z: 5 }, { t: 'barn', x: -6, z: 15 }, { t: 'smeltery', x: 8, z: 9 }, { t: 'sawmill', x: -13, z: -13 }])
    s.town = { at: 1 }
    g.load()
    run(2.4)
    // Somebody has nothing to do: nobody is reminded of that, they find something to do by themselves.
    expect([$('#settle u'), $('#settle').getAttribute('aria-label')]).toEqual([null, expect.not.stringContaining('Мастер')])
    works.order(s, 'steel', 10)
    s.count['craft:titanbar'] = 1
    works.order(s, 'titanbar', 1)
    works.order(s, 'beam', 2)
    run(2.4)
    expect($('#settle u').className).toBe('short')
    $('#settle').click()
    expect([...document.querySelectorAll('.tabs button')].map((b) => b.textContent)).toEqual(['Жители', 'Работа'])
    op('town:page:work')
    const rows = [...document.querySelectorAll('.works li')].map((e) => plain(e.textContent).replace(/\s+/g, ' '))
    expect(rows).toHaveLength(5)
    expect(rows[0]).toMatch(/^Тимур, шахтёрПлавит: слиток стали, ещё .*0 \/ 10.*0 \/ 1/)
    expect(rows[1]).toMatch(/^Семён, оружейник.*Заказов нет/)
    expect(rows[2]).toMatch(/^Егор, плотник.*0 \/ 2.*Не хватает/)
    expect(document.querySelectorAll('.works button.short, .works button.busy, .works button.free')).toHaveLength(3)
    expect($('#overlay').textContent).not.toMatch(/[–—]|undefined|NaN/)
    op('town:hall:sawmill')
    expect([g.panel.mode, text('.recipes h2')]).toEqual(['craft', 'Лесопилка'])
    g.panel.close()
    $('#settle').click()
    expect(!!$('.works')).toBe(true)
    // Whoever has only his old bench takes orders there.
    op('town:hall:bench')
    expect([g.panel.mode, text('.recipes h2'), text('.queue p')]).toEqual(['craft', 'Верстак', 'СемёнСвободен'])
    g.panel.close()
    // Everything they have is what it takes: no sign.
    lay({ titan: 4, oakplank: 9, bolts: 9 })
    run(3)
    expect($('#settle u')).toBeNull()
    $('#settle').click()
    op('town:page:folk')
    expect(document.querySelectorAll('.folks li')).toHaveLength(5)
    g.panel.close()
  }, 90000)

  it('lets the masters work in their houses, and the wishes lead into the big ones', () => {
    yard(ALL, { ingot: 40, coal: 40, log: 40 }, [{ t: 'smeltery', x: -5, z: 15 }, { t: 'smithy', x: 8, z: 10 }, { t: 'sawmill', x: -13, z: -12 }])
    s.town = { at: 1 }
    g.load()
    lay({ ingot: 60, coal: 60, log: 60 })
    for (const [k, n] of [['steel', 20], ['plank', 60], ['powder', 1]] as const) works.order(s, k, n)
    const there: Record<string, number> = {}
    run(150, () => { for (const p of g.life.list) if (p.at?.id === 'work' && !p.way) there[p.k] = (there[p.k] || 0) + DT })
    for (const k of ['smelter', 'carpenter']) expect(there[k] || 0, k).toBeGreaterThan(15)
    // The bench is gone, and what was built with it can still be built.
    $('#settle').click()
    if ($('[data-op="town:page:folk"]')) op('town:page:folk')
    op('town:go:base:kitchen')
    expect([g.panel.mode, g.base.on, g.base.id]).toEqual([null, true, 'kitchen'])
    g.base.close()
    run(1)
  }, 120000)
})
