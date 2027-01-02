import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import { Group } from 'three'
import { intoHouse } from './severHouse'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as field from '../../sever/field.js'
// @ts-ignore: plain JS game module
import { createWorld } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import { BUILDS, FOLK, ITEMS } from '../../sever/data.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// The beds, the hens and Галина in the real game: his hand, the window, her work, the infected. Only the renderer is made of paper.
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
// The woods are drawn with pictures from a file, and nobody loads them here.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))

const DT = 1 / 20, { RIPE, WAIT, NEST } = field
const bed = (x: number, z: number, more: object = {}): any => ({ t: 'field', x, z, rot: 0, crop: '', grown: 0, ...more })

describe('Sever beds in the game', () => {
  let g: any, s: any
  const $ = (q: string) => document.querySelector(q) as HTMLElement, text = (q: string) => $(q)?.textContent?.replace(/\s+/g, ' ').trim() || ''
  const run = (sec: number, each?: () => unknown, calm = true) => { for (let t = 0; t < sec; t += DT) { if (calm) g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()); Object.assign(s, { food: 90, water: 90, hp: 100 }); g.update(DT); if (!g.panel.mode) g.animate(DT); if (each?.()) return } }
  const op = (name: string) => { const b = $('[data-op="' + name + '"]') as HTMLButtonElement; expect(b, name).toBeTruthy(); b.click() }
  const has = (k: string) => inv.sumOf(s.chest, k), things = (t: string) => g.world.objects.filter((v: any) => v.t === t)
  const home = (built: any[], food: Record<string, number> = {}, folk: object = {}, at: [number, number] | [number, number, string] = [1.5, 9.5]) => {
    if (g.panel.mode) g.panel.close(true)
    // Nobody stands at his door, or the card with the harvest waits until they are gone: severSiege.
    Object.assign(s, { zone: 0, siege: false, folk, built: built.map((b) => ({ at: s.time, ...b })), follow: null, chest: Array(60).fill(null), buff: null, bag: s.bag.map(() => null) })
    for (const [k, n] of Object.entries(food)) for (let r = n; r > 0; r -= ITEMS[k].max) s.chest[s.chest.findIndex((o: any) => !o)] = { k, n: Math.min(ITEMS[k].max, r) }
    s.built.push(...[[-15, 15], [-13, 15], [-11, 15]].map(([x, z]) => ({ t: 'wardrobe', x, z, rot: 0 })))
    delete s.village
    // Beds and hens belong to the back yard of the great house, everybody has a room there.
    intoHouse(s)
    g.load()
    // Where he stands: in the court, or so far from the first thing of a kind.
    const from = at[2] ? things(at[2])[0] : { x: 0, z: 0 }
    Object.assign(s, { x: from.x + at[0], z: from.z + at[1] })
    g.unstick(s)
    g.changed(true)
    run(0.3)
  }
  const lots = () => s.built.filter((b: any) => b.t === 'field')
  const HER = { farmer: { x: -9, z: 12, t: -9999, rot: 0 } }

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
    Object.assign(s, { step: 99, skills: {}, prints: [], track: 'main', cast: { lodge: 'carpenter', adit: 'smelter', cell: 'gunsmith' }, taken: {} })
    Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, kill: 1, house: 1, 'once:roll': 1, 'once:gate': 1, 'open:chest': 1, 'open:truck': 1, 'call:lodge': 1, 'call:adit': 1, call: 1, called: 1e9, 'once:mine': 1, 'once:eats': 1 })
  })

  it('ask what shall grow there as soon as they are built, and are sown with one tap', () => {
    home([], { plank: 20, stone: 20, potato: 3, corn: 5 })
    g.place('field')
    expect([g.placing, g.base.on, g.base.id]).toEqual([true, true, 'farm'])
    ;(document.querySelector('#base [data-op="build"]') as HTMLButtonElement).click()
    // He builds it himself, see severSitePlay.test.ts: here he is through at once.
    g.handiwork.close(); for (let i = 0; i < 12 && g.handiwork.on; i++) g.handiwork.frame(1 / 30); g.site.lend(s, 1)
    run(12, () => {}, true)
    expect([g.growth.on, g.base.on, lots().length]).toEqual([false, false, 2])
    if (!g.panel.mode) g.plots.open(lots()[0])
    expect([g.panel.mode, document.querySelectorAll('.crops article').length]).toEqual(['field', 4])
    expect(text('.plots header span')).toBe('Пустая. Что посеять?')
    // There is no cabbage: then it says where seeds lie, and where it grows as soon as something gets him there.
    expect([($('[data-op="plot:sow:cabbage"]') as HTMLButtonElement).disabled, text('.crops .short p')]).toEqual([true, '+8 еды4 шт.Семена из ящиков в бору'])
    s.built.push({ t: 'moto', x: 40, z: 40, rot: 0, store: [] }); g.panel.refresh()
    expect(text('.crops .short p')).toBe('+8 еды4 шт.Огород на Тихой ферме')
    s.built.pop(); g.panel.refresh()
    op('plot:sow:potato')
    // The other one is still bare, so the window stays for it.
    if (g.panel.mode) g.panel.close(true)
    expect([lots()[0].crop, has('potato'), has('plank'), has('stone')]).toEqual(['potato', 2, 12, 12])
    const o = things('field')[0]
    expect(o.fill).toEqual({ crop: 'potato', step: 0, flat: '' })
    // Nobody is stopped by it, and everybody walks over it.
    expect(g.world.blocked(o.x, o.z, 0.3)).toBe(false)
  })

  it('show every step, and in the end he takes half of it with his hand', () => {
    const b = bed(4.5, 12.5, { crop: 'cabbage' })
    home([b], { cabbage: 1 }, {}, [0, 1.6, 'field'])
    const o = things('field')[0], seen: number[] = []
    for (let i = 0; i < 26; i++) { s.time += RIPE / 25 - 2.1; run(2.1); if (seen.at(-1) !== o.fill.step) seen.push(o.fill.step) }
    expect(seen).toEqual([0, 1, 2, 3])
    run(0.3)
    expect([g.nearest(), text('#tip')]).toEqual([o, 'Собрать урожай: капуста'])
    g.use(o)
    expect(g.job.word).toBe('Собираю урожай')
    run(1.6)
    expect([has('cabbage'), o.built.crop, o.built.was, o.fill.step, text('#tip')]).toEqual([1 + 4, '', 'cabbage', 0, 'Грядка: что посеять?'])
    g.use(o)
    expect(g.panel.mode).toBe('field')
    // Digging over what grows takes a second tap.
    op('plot:sow:cabbage')
    expect(o.built.crop).toBe('cabbage')
    s.chest[s.chest.findIndex((q: any) => !q)] = { k: 'corn', n: 2 }
    g.plots.open(o.built)
    op('plot:sow:corn')
    expect([o.built.crop, text('[data-op="plot:sow:corn"]')]).toEqual(['cabbage', 'Точно?'])
    op('plot:sow:corn')
    expect(o.built.crop).toBe('corn')
    if (g.panel.mode) g.panel.close()
  })

  it('with her: she comes, brings it in before his eyes, and carries it to the shelves in a basket', () => {
    home([bed(4.5, 12.5, { crop: 'corn', grown: 0.985 }), { t: 'smallbox', x: 7.5, z: 15, rot: 0 }], { corn: 1 }, HER, [2, 9])
    const o = things('field')[0], p = g.life.list[0], did = new Set<string>()
    let taken = 0
    // From the court to the back yard it is a way of its own.
    run(100, () => { if (p.lit) did.add(p.at.hands); if (p.carry) did.add(p.carry); if (!taken && has('corn') > 6) taken = s.time; return !!taken && s.time > taken + 8 })
    expect([...did]).toEqual(expect.arrayContaining(['pull', 'basket_corn']))
    // Sixteen, all of it, and a new crop is in the ground already.
    expect([has('corn'), o.built.crop, field.stepOf(o.built)]).toEqual([17, 'corn', 0])
    expect(taken).toBeGreaterThan(0)
    expect(o.built.grown * RIPE).toBeLessThan(105)
  }, 60000)

  it('with her there is more to see: she hoes, weeds, fetches water with a yoke, sows and feeds the hens', () => {
    home([bed(4.5, 12.5, { crop: 'cabbage', grown: 0.2 }), bed(1, 12.5, { crop: 'potato', grown: 0.02 }), { t: 'coop', x: -4, z: 15, rot: 0, feed: 2, egg: 0, eggs: 0 }], { corn: 9 }, HER, [12, 6])
    const p = g.life.list[0], did = new Set<string>(), said = new Set<string>()
    const all = ['hoe', 'weed', 'draw', 'yoke', 'water', 'sow', 'feed']
    for (let i = 0; i < 24 && !all.every((k) => did.has(k)); i++) { lots()[0].grown = 0.2; lots()[1].grown = 0.02; run(30, () => { if (p.lit) did.add(p.at.hands); if (p.carry) did.add(p.carry); if (p.at?.tells) said.add(p.at.tells) }) }
    expect(all.filter((k) => !did.has(k)), [...did].join()).toEqual([])
    expect([...said]).toEqual(expect.arrayContaining(['Рыхлит грядку', 'Поливает грядку', 'Кормит кур']))
    for (const t of said) expect(t).not.toMatch(/[–—]|undefined/)
  }, 90000)

  it('with her nothing that grows is lost: another crop is sown when this one is in', () => {
    home([bed(4.5, 12.5, { crop: 'corn', grown: 0.5 }), bed(1, 12.5)], { potato: 1 }, HER, [12, 6])
    const b = lots()[0]
    g.plots.open(b)
    expect(text('[data-op="plot:sow:potato"]')).toBe('Следующей')
    op('plot:sow:potato')
    expect([b.crop, b.next, text('[data-op="plot:sow:potato"]'), g.panel.mode]).toEqual(['corn', 'potato', 'Будет следующей', 'field'])
    op('plot:sow:potato')
    expect(b.next).toBeUndefined()
    // Through the tabs at the left to the other bed.
    op('plot:bed:1')
    expect(text('.plots header span')).toBe('Пустая. Что посеять?')
    expect($('#overlay').textContent).not.toMatch(/[–—]|undefined|NaN/)
    op('plot:more')
    expect([g.panel.mode, g.base.on, g.base.id]).toEqual([null, true, 'farm'])
    g.base.close()
    run(1)
  })

  it('grow while he is out, and the card at home says what came in; without her it waits for his hand', async () => {
    const go = async (zone: number) => { g.travel(zone); for (let i = 0; i < 900 && (s.zone !== zone || g.paused); i++) await new Promise((r) => setTimeout(r, 10)); expect(s.zone).toBe(zone) }
    const out = async () => { await go(1); s.time += RIPE * 0.7; s.bag[0] = { k: 'iron', n: 3 }; await go(0); const said = [...document.querySelectorAll('.brought li')].map((e) => text2(e) + [...e.querySelectorAll('[aria-label]')].map((v) => ' ' + v.getAttribute('aria-label')).join()).join(' | '); document.querySelector('.brought')?.remove(); return said }
    const text2 = (e: Element) => e.textContent!.replace(/\s+/g, ' ').trim()
    const beds = () => [bed(4.5, 12.5, { crop: 'potato', grown: 0.5 }), bed(1, 12.5, { crop: 'corn', grown: 0.5 })]
    home(beds(), { gourd: 20 }, HER, [12, 6])
    s.count['part:farmer'] = 1e9
    run(2.5)
    // The first meal of a new settlement comes only after a day. This one has been here for a while.
    s.village.t = s.time
    expect(await out()).toMatch(/^Урожай816 картошка, 8, кукуруза, 16 \| Посёлоксъели \d+ еды, осталось \d+/)
    // The seed for the next one she had kept back before. Of the corn they have eaten already.
    expect([has('potato'), has('corn') > 0, ...lots().map((b: any) => b.crop)]).toEqual([8, true, 'potato', 'corn'])
    home(beds(), {}, {}, [12, 6])
    expect(await out()).not.toContain('Урожай')
    expect([has('potato'), has('corn'), ...lots().map((b: any) => field.ripe(b))]).toEqual([0, 0, true, true])
    delete s.count['part:farmer']
  }, 60000)

  it('are trampled by the infected that come over them, and the hens run for their lives', () => {
    home([bed(4.5, 12.5, { crop: 'corn', grown: 0.7 }), { t: 'coop', x: 9, z: 12.5, rot: 0, feed: 2, egg: 0, eggs: 2 }], { corn: 3 }, {}, [0, -2.7, 'field'])
    const o = things('field')[0], c = things('coop')[0]
    run(1)
    expect(c.hens).toHaveLength(5)
    const calm = c.hens.map((h: any) => h.fast)
    for (let i = 0; i < 3; i++) g.spawn('walker', o.x - 0.5 + i * 0.5, o.z + 1.7, { alert: true })
    // And one of them comes to the hens.
    g.spawn('walker', c.x, c.z + 2.6, { alert: true })
    run(4.5, undefined, false)
    expect([o.built.crop, o.built.was, o.fill.flat]).toEqual(['', 'corn', 'corn'])
    expect([calm.some(Boolean), c.fear > 0]).toEqual([false, true])
    // They stay behind their fence, whatever happens.
    for (const h of c.hens) expect([Math.abs(h.x) < 1.6, Math.abs(h.z) < 1.3], h.x + ':' + h.z).toEqual([true, true])
    g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
    run(3)
    expect(c.fear).toBe(0)
  })

  it('lay eggs for him to collect, and the shelves get them', () => {
    home([{ t: 'coop', x: 4.5, z: 12.5, rot: 0, feed: 2, egg: 0, eggs: 3 }], {}, {}, [0, 1.9, 'coop'])
    const c = things('coop')[0]
    run(0.4)
    expect([g.nearest(), text('#tip'), c.eggs.filter((m: any) => m.visible).length]).toEqual([c, 'Курятник: собрать яйца, 3', 3])
    g.use(c)
    run(0.2)
    expect([has('egg'), c.built.eggs, c.eggs.some((m: any) => m.visible), text('#tip')]).toEqual([3, 0, false, 'Курятник: яиц пока нет'])
    // Nobody comes for days: the nest is full, and no more.
    s.time += RIPE * 9
    run(2.2)
    expect(c.built.eggs).toBeLessThanOrEqual(NEST)
  })

  it('stand in the window of the settlement: who makes how much', () => {
    home([bed(4.5, 12.5, { crop: 'corn' }), bed(1, 12.5, { crop: 'corn' }), bed(4.5, 15.5, { crop: 'potato' }), { t: 'coop', x: 0, z: 16, rot: 0, feed: 2, egg: 0, eggs: 0 }], { can: 20 }, HER, [12, 6])
    run(2.5)
    expect(text('#settle .day')).toBe('+36')
    $('#settle').click()
    expect([...document.querySelectorAll('.tiles3 b')].map((b) => b.textContent)).toEqual([String(20 * 3), '20', '56'])
    expect([...document.querySelectorAll('.makes i[aria-label]')].map((e) => e.getAttribute('aria-label'))).toEqual(['Картошка: 16', 'Кукуруза, грядок: 2: 32', 'Куры: 8'])
    g.panel.close()
  })

  it('get their seeds from the kitchen garden of the farm, and everything else there keeps its number', () => {
    const w = createWorld(new Group(), Object.assign(inv.fresh(), { zone: 4 }), true), num = (o: any) => +o.id.split(':')[1], nodes = w.objects.filter((o: any) => o.node)
    const mine = nodes.filter((o: any) => ['kale', 'tuber'].includes(o.t)), old = nodes.filter((o: any) => !mine.includes(o))
    expect([mine.length, Math.min(...mine.map(num)) > Math.max(...old.map(num))]).toEqual([12, true])
    // Everything that can be sown can be found there, and he can walk up to all of it.
    expect(new Set(nodes.map((o: any) => o.node.gives[0]))).toEqual(new Set([...nodes.map((o: any) => o.node.gives[0]), ...Object.keys(field.CROPS)]))
    for (const o of mine) expect(w.joined({ x: w.start[0], z: w.start[1], l: 0 }, { x: o.x, z: o.z, l: 0 }, 'hero') !== false && !w.blocked(o.x, o.z, 0.2, 'hero'), o.t + ' ' + o.x).toBe(true)
  })

  it('leave his hand to her as long as there is nothing to do for it, and lead him from one step of hers to the next', () => {
    home([bed(4.5, 12.5, { crop: 'corn', grown: 0.3 })], { corn: 1, potato: 1 }, HER, [0, 1.7, 'field'])
    const p = g.life.list[0], o = things('field')[0]
    const by = { x: o.x + 0.8, z: o.z + 1.9 }
    Object.assign(p.o, by)
    Object.assign(p, { way: null, aside: null, at: { id: 'wait', ...by }, left: 9 })
    expect(g.nearest()).toBe(p.o)
    o.built.grown = 1
    expect(g.nearest()).toBe(o)
    s.track = 'land'
    // Everything for the hens is missing, and corn grows on the farm only.
    expect([g.errand().id, g.goal().zone !== undefined || !!g.goal().at || !!g.goal().button]).toEqual(['coop', true])
    s.built = s.built.filter((b: any) => b.t !== 'field')
    s.estate.farm = 0
    s.chest.splice(0, 2, { k: 'plank', n: 8 }, { k: 'stone', n: 8 })
    expect([g.errand().id, g.goal().button, g.goal().k]).toEqual(['bench', 'build', 'farm'])
    home([bed(4.5, 12.5)], { potato: 1 }, HER, [-2, 16])
    s.track = 'land'
    expect([g.errand().id, g.goal().at]).toEqual(['sow', things('field')[0]])
    // For the hens nothing but the corn is missing, and nothing of his gets him to the farm: then he sows it himself, and is not sent off to build a motorcycle.
    home([bed(4.5, 12.5, { was: 'potato' })], { plank: 18, stone: 8, nails: 8, cloth: 2 }, HER, [-2, 16])
    s.track = 'land'
    expect([g.errand().id, g.goal().at]).toEqual(['coop', things('field')[0]])
    s.track = 'main'
  })

  it('leave a dish that heals, and a farmer whose words are short', () => {
    home([], { egg: 3, potato: 1, log: 2 })
    expect(g.craft('omelet')).toBe(1)
    expect([BUILDS.field.note, BUILDS.coop.note, ...Object.keys(FOLK)].every((t) => !/[–—]/.test(t))).toBe(true)
    // A fight a moment ago would hold it up.
    run(6)
    inv.feast(s, 'omelet')
    s.hp = 50
    Object.assign(s, { food: 90, water: 90 })
    const was = s.hp
    for (let t = 0; t < 10; t += DT) { g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()); g.update(DT) }
    // Three times as fast as usual: about one in three quarters of a second.
    expect(s.hp - was).toBeGreaterThanOrEqual(11)
    expect(WAIT).toBeLessThan(RIPE / 10)
  })
})
