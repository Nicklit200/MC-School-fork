import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import { Group } from 'three'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as field from '../../sever/field.js'
// @ts-ignore: plain JS game module
import * as yard from '../../sever/yard.js'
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
  const run = (sec: number, each?: () => void, calm = true) => { for (let t = 0; t < sec; t += DT) { if (calm) g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()); Object.assign(s, { food: 90, water: 90, hp: 100 }); g.update(DT); if (!g.panel.mode) g.animate(DT); each?.() } }
  const op = (name: string) => { const b = $('[data-op="' + name + '"]') as HTMLButtonElement; expect(b, name).toBeTruthy(); b.click() }
  const has = (k: string) => inv.sumOf(s.chest, k), things = (t: string) => g.world.objects.filter((v: any) => v.t === t)
  const home = (built: any[], food: Record<string, number> = {}, folk: object = {}, at = [1.5, 12.5]) => {
    if (g.panel.mode) g.panel.close(true)
    Object.assign(s, { zone: 0, wave: 0, raid: null, folk, built: built.map((b) => ({ at: s.time, ...b })), follow: null, chest: Array(60).fill(null), buff: null, bag: s.bag.map(() => null) })
    for (const [k, n] of Object.entries(food)) for (let r = n; r > 0; r -= ITEMS[k].max) s.chest[s.chest.findIndex((o: any) => !o)] = { k, n: Math.min(ITEMS[k].max, r) }
    s.built.push(...[[-15, 15], [-13, 15], [-11, 15]].map(([x, z]) => ({ t: 'wardrobe', x, z, rot: 0 })))
    delete s.village
    g.load()
    Object.assign(s, { x: at[0], z: at[1] })
    g.unstick(s)
    g.changed(true)
    run(0.3)
  }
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
    expect(g.placing).toBe(true)
    g.builder.put()
    run(0.6)
    expect([s.built.at(-1).t, g.panel.mode, document.querySelectorAll('.crops article').length]).toEqual(['field', 'field', 4])
    expect(text('.plots header span')).toBe('Пустая. Что посеять?')
    // There is no cabbage: then it says where it grows.
    expect([($('[data-op="plot:sow:cabbage"]') as HTMLButtonElement).disabled, text('.crops .short p')]).toEqual([true, '+8 еды4 шт.Огород на Тихой ферме'])
    op('plot:sow:potato')
    // It was the only one, so the window goes.
    expect([g.panel.mode, s.built.at(-1).crop, has('potato'), has('plank'), has('stone')]).toEqual([null, 'potato', 2, 16, 16])
    const o = things('field')[0]
    expect(o.fill).toEqual({ crop: 'potato', step: 0, flat: '' })
    // Nobody is stopped by it, and everybody walks over it.
    expect(g.world.blocked(o.x, o.z, 0.3)).toBe(false)
    expect(yard.hindrance(g.world, s, { t: 'smallbox', x: o.x, z: o.z, rot: 0 })).toBe('Мешает: грядка')
  })

  it('show every step, and in the end he takes half of it with his hand', () => {
    const b = bed(4.5, 12.5, { crop: 'cabbage' })
    home([b], { cabbage: 1 }, {}, [4.5, 14.1])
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
    home([bed(4.5, 12.5, { crop: 'corn', grown: 0.985 }), { t: 'smallbox', x: 7.5, z: 15, rot: 0 }], { corn: 1 }, HER, [-2, 16])
    const o = things('field')[0], p = g.life.list[0], did = new Set<string>()
    let taken = 0
    run(75, () => { if (p.lit) did.add(p.at.hands); if (p.carry) did.add(p.carry); if (!taken && has('corn') > 6) taken = s.time })
    expect([...did]).toEqual(expect.arrayContaining(['pull', 'basket_corn']))
    // Sixteen, all of it, and a new crop is in the ground already.
    expect([has('corn'), o.built.crop, field.stepOf(o.built)]).toEqual([17, 'corn', 0])
    expect(taken).toBeGreaterThan(0)
    expect(o.built.grown * RIPE).toBeLessThan(80)
  }, 60000)

  it('with her there is more to see: she hoes, weeds, fetches water with a yoke, sows and feeds the hens', () => {
    home([bed(4.5, 12.5, { crop: 'cabbage', grown: 0.2 }), bed(1, 12.5, { crop: 'potato', grown: 0.02 }), { t: 'coop', x: -4, z: 15, rot: 0, feed: 2, egg: 0, eggs: 0 }], { corn: 9 }, HER, [12, 6])
    const p = g.life.list[0], did = new Set<string>(), said = new Set<string>()
    const all = ['hoe', 'weed', 'draw', 'yoke', 'water', 'sow', 'feed']
    for (let i = 0; i < 24 && !all.every((k) => did.has(k)); i++) { s.built[0].grown = 0.2; s.built[1].grown = 0.02; run(30, () => { if (p.lit) did.add(p.at.hands); if (p.carry) did.add(p.carry); if (p.at?.tells) said.add(p.at.tells) }) }
    expect([...did]).toEqual(expect.arrayContaining(all))
    expect([...said]).toEqual(expect.arrayContaining(['Рыхлит грядку', 'Поливает грядку', 'Кормит кур']))
    for (const t of said) expect(t).not.toMatch(/[–—]|undefined/)
  }, 90000)

  it('with her nothing that grows is lost: another crop is sown when this one is in', () => {
    home([bed(4.5, 12.5, { crop: 'corn', grown: 0.5 }), bed(1, 12.5)], { potato: 1 }, HER, [12, 6])
    const b = s.built[0]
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
    expect([g.panel.mode, text('.plan h2')]).toEqual(['craft', 'Грядка'])
    g.panel.close()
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
    expect([has('potato'), has('corn') > 0, ...s.built.slice(0, 2).map((b: any) => b.crop)]).toEqual([8, true, 'potato', 'corn'])
    home(beds(), {}, {}, [12, 6])
    expect(await out()).not.toContain('Урожай')
    expect([has('potato'), has('corn'), ...s.built.slice(0, 2).map((b: any) => field.ripe(b))]).toEqual([0, 0, true, true])
    delete s.count['part:farmer']
  }, 60000)

  it('are trampled by the infected that come over them, and the hens run for their lives', () => {
    home([bed(4.5, 12.5, { crop: 'corn', grown: 0.7 }), { t: 'coop', x: 9, z: 12.5, rot: 0, feed: 2, egg: 0, eggs: 2 }], { corn: 3 }, {}, [4.5, 9.8])
    const o = things('field')[0], c = things('coop')[0]
    run(1)
    expect(c.hens).toHaveLength(5)
    const calm = c.hens.map((h: any) => h.fast)
    for (let i = 0; i < 3; i++) g.spawn('walker', 4 + i * 0.5, 14.2, { alert: true })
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
    home([{ t: 'coop', x: 4.5, z: 12.5, rot: 0, feed: 2, egg: 0, eggs: 3 }], {}, {}, [4.5, 14.4])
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

  it('find room in full yards, all four of them and the hens', () => {
    const luck = (n: number) => { let a = n; return () => { a = (a * 16807) % 2147483647; return a / 2147483647 } }
    let slow = 0
    for (let n = 1; n <= 2; n++) {
      const dice = luck(n * 7919), Q = Math.PI / 2
      home([], { log: 0 })
      for (const k of ['gunsmith', 'carpenter', 'smelter', 'mechanic', 'farmer']) { const at = yard.nearby(g.world, s, { t: 'camp', rot: 0, folk: k }, dice() * 30 - 15, dice() * 30 - 15, 16); s.folk[k] = { x: at.x, z: at.z, rot: at.rot || 0, t: -9999 }; g.load() }
      for (const t of ['mine', 'garage']) { s.built.push({ t, ...yard.nearby(g.world, s, { t, rot: 0 }, dice() * 30 - 15, dice() * 30 - 15, 20) }); g.load() }
      s.chest = Array.from({ length: 200 }, (_, i) => ({ k: ['log', 'stone', 'plank', 'nails', 'iron', 'ingot', 'bolts', 'oakplank', 'cloth', 'corn', 'copperbar', 'tape', 'chip', 'steel', 'wheel', 'chain', 'mapleplank'][i % 17], n: 20 }))
      const put = ['bench', 'saw', 'furnace', 'gunbench', 'siren', 'pot', 'radio', ...Array.from({ length: 16 }, () => ['wall', 'wall', 'loop', 'gate', 'smallbox', 'box', 'wardrobe'][Math.floor(dice() * 7)])]
      for (const t of put) for (let i = 0; i < 9; i++) if (yard.build(g.world, s, { t, rot: 0, ...yard.snap(g.world, s, { t, rot: Math.floor(dice() * 4) * Q }, dice() * 34 - 17, dice() * 34 - 17) })) break
      for (const t of ['field', 'field', 'field', 'field', 'coop']) {
        const t0 = performance.now(), at = yard.nearby(g.world, s, { t, rot: 0 }, 0, 6)
        slow = Math.max(slow, performance.now() - t0)
        expect(yard.hindrance(g.world, s, { t, ...at }), 'yard ' + n + ' ' + t).toBe('')
        expect(yard.build(g.world, s, { t, ...at }), t).toBeTruthy()
      }
      // Four beds are enough.
      expect(yard.build(g.world, s, { t: 'field', ...yard.nearby(g.world, s, { t: 'field', rot: 0 }, 0, 6) })).toBeNull()
    }
    expect(slow).toBeLessThan(1500)
  }, 90000)

  it('get their seeds from the kitchen garden of the farm, and everything else there keeps its number', () => {
    const w = createWorld(new Group(), Object.assign(inv.fresh(), { zone: 4 }), true), num = (o: any) => +o.id.split(':')[1], nodes = w.objects.filter((o: any) => o.node)
    const mine = nodes.filter((o: any) => ['kale', 'tuber'].includes(o.t)), old = nodes.filter((o: any) => !mine.includes(o))
    expect([mine.length, Math.min(...mine.map(num)) > Math.max(...old.map(num))]).toEqual([12, true])
    // Everything that can be sown can be found there, and he can walk up to all of it.
    expect(new Set(nodes.map((o: any) => o.node.gives[0]))).toEqual(new Set([...nodes.map((o: any) => o.node.gives[0]), ...Object.keys(field.CROPS)]))
    for (const o of mine) expect(w.joined({ x: w.start[0], z: w.start[1], l: 0 }, { x: o.x, z: o.z, l: 0 }, 'hero') !== false && !w.blocked(o.x, o.z, 0.2, 'hero'), o.t + ' ' + o.x).toBe(true)
  })

  it('leave his hand to her as long as there is nothing to do for it, and lead him from one step of hers to the next', () => {
    home([bed(4.5, 12.5, { crop: 'corn', grown: 0.3 })], { corn: 1, potato: 1 }, HER, [4.5, 14.2])
    const p = g.life.list[0], o = things('field')[0]
    Object.assign(p.o, { x: 5.3, z: 14.4 })
    Object.assign(p, { way: null, aside: null, at: { id: 'wait', x: 5.3, z: 14.4 }, left: 9 })
    expect(g.nearest()).toBe(p.o)
    o.built.grown = 1
    expect(g.nearest()).toBe(o)
    s.track = 'land'
    // Everything for the hens is missing, and corn grows on the farm only.
    expect([g.errand().id, g.goal().zone !== undefined || !!g.goal().at || !!g.goal().button]).toEqual(['coop', true])
    s.built = s.built.filter((b: any) => b.t !== 'field')
    s.chest.splice(0, 2, { k: 'plank', n: 8 }, { k: 'stone', n: 8 })
    expect([g.errand().id, g.goal().button, g.goal().k]).toEqual(['bench', 'build', 'field'])
    home([bed(4.5, 12.5)], { potato: 1 }, HER, [-2, 16])
    s.track = 'land'
    expect([g.errand().id, g.goal().at]).toEqual(['sow', things('field')[0]])
    s.track = 'main'
  })

  it('leave a dish that heals, and a farmer whose words are short', () => {
    home([], { egg: 3, potato: 1, log: 2 })
    expect(g.craft('omelet')).toBe(1)
    expect([BUILDS.field.note, BUILDS.coop.note, ...Object.keys(FOLK)].every((t) => !/[–—]/.test(t))).toBe(true)
    inv.feast(s, 'omelet')
    s.hp = 50
    Object.assign(s, { food: 90, water: 90 })
    const was = s.hp
    for (let t = 0; t < 10; t += DT) g.update(DT)
    // Three times as fast as usual: about one in three quarters of a second.
    expect(s.hp - was).toBeGreaterThanOrEqual(11)
    expect(WAIT).toBeLessThan(RIPE / 10)
  })
})
