import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { thumbs, type At } from './severThumbs'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { ITEMS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { PARTS, START, levelOf, sync } from '../../sever/estate.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// The building site in the real game: he presses the button, stands in the scene at once, goes through it with his own hands, and it stands.
// Nothing of it ever waits for a clock.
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
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} render() {} compile() {}
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})

// The wood is drawn with pictures from a file, and nobody loads them here.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))

describe('Sever building site in the game', () => {
  let g: any, s: any
  const $ = (q: string) => document.querySelector(q) as HTMLElement, text = (q: string) => $(q)?.textContent?.replace(/[\s\u00a0]+/g, ' ').trim() || '', op = (k: string) => $('#base [data-op="' + k + '"]') as HTMLButtonElement
  const run = (sec: number, each?: () => unknown) => { for (let t = 0; t < sec; t += 1 / 30) { g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()); Object.assign(s, { food: 90, hp: 100 }); g.update(1 / 30); g.animate(1 / 30); if (each?.()) return t } return sec }
  const rich = (n = 40) => { s.chest = Object.keys(ITEMS).flatMap((k) => Array.from({ length: Math.ceil(n / (ITEMS[k].max || 1)) }, () => ({ k, n: Math.min(n, ITEMS[k].max || 1) }))) }
  // The house at these levels, and who lives there.
  const house = (levels: object = {}, who: string[] = []) => {
    if (g.panel.mode) g.panel.close(true)
    if (g.base.on) { g.base.close(); run(1) }
    s.estate = { ...START, ...levels }
    s.folk = Object.fromEntries(who.map((k) => [k, { x: 0, z: 0, t: 0, rot: 0 }]))
    s.built = []
    delete s.site
    delete s.ready
    sync(s)
    g.load()
    Object.assign(s, { x: 4.6, z: 4.4 })
    run(0.2)
  }

  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const game = await import('../../sever/game.js')
    await game.ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  }, 60000)
  // The scene itself is tried in severHands.test.ts. Here it is only written down what it was asked for, and through() says how far he has come.
  let seen: { id: string; to: number; from: number }[] = [], last: any = null, scene: any = null
  const through = (share = 1) => { const o = last; last = null; o.done(share) }
  beforeEach(() => {
    Object.assign(s, { zone: 0, hp: 100, food: 90, water: 60, step: 99, buff: null, skills: {}, follow: null, town: undefined, track: 'main', siege: false })
    Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'once:gate': 1, 'open:chest': 1, 'call:lodge': 1, 'call:adit': 1, call: 1 })
    rich()
    seen = []
    last = null
    scene = vi.spyOn(g.handiwork, 'open').mockImplementation(((id: string, to: number, o: any) => { seen.push({ id, to, from: o.from }); last = o; return true }) as never)
  })
  afterEach(() => scene.mockRestore())

  // He opens the window at a part and presses the button.
  const build = (id: string) => { g.base.open(id); run(0.5); op('build').click() }
  const stands = () => { expect(run(4, () => g.growth.on)).toBeLessThan(3.5); return run(14, () => !g.growth.on && !g.paused) }

  it('one button: it is paid, he stands in the scene at once, and with its last stroke the part stands', () => {
    house({ house: 1, workshop: 1 })
    const had = inv.sumOf(s.chest, 'log'), xp = s.xp
    g.base.open('carpentry')
    expect(text('#base [data-op="build"]')).toBe('Построитьсвоими руками')
    run(0.5)
    op('build').click()
    op('build')?.click()
    // No flight of the camera, no second button: the very same moment.
    expect([seen, s.site, had - inv.sumOf(s.chest, 'log'), g.growth.on, g.base.focus && $('#base').hidden]).toEqual([[{ id: 'carpentry', to: 1, from: 0 }], { id: 'carpentry', to: 1, hand: 0 }, PARTS.carpentry.levels[0].cost.log, false, true])
    // It is written down.
    expect(inv.restore(JSON.stringify(s), null)).toMatchObject({ site: { id: 'carpentry', to: 1, hand: 0 }, estate: { carpentry: 0 } })
    through()
    expect([g.site.due(s), levelOf(s, 'carpentry')]).toEqual([true, 0])
    expect(stands()).toBeLessThan(9)
    expect([s.site, levelOf(s, 'carpentry'), s.count['build:saw'], s.xp > xp, g.world.objects.some((o: any) => o.t === 'saw'), g.scaffold.on]).toEqual([undefined, 1, 1, true, true, false])
    // The next level is the same again.
    rich(90)
    s.folk = { carpenter: { x: 0, z: 0, t: 0, rot: 0 } }
    g.base.open('carpentry')
    expect(text('#base [data-op="build"]')).toBe('Улучшитьсвоими руками')
    run(0.5)
    op('build').click()
    expect(seen[1]).toEqual({ id: 'carpentry', to: 2, from: 0 })
    through()
    stands()
    expect(levelOf(s, 'carpentry')).toBe(2)
  })

  it('nothing happens by itself, however long it lies there, and nowhere stands a word about time', () => {
    house({ house: 1, workshop: 1 }, ['carpenter', 'smelter'])
    build('store')
    through(0.4)
    const day = Date.now() + 864e5, clock = vi.spyOn(Date, 'now').mockReturnValue(day)
    run(20)
    clock.mockRestore()
    expect([s.site, levelOf(s, 'store'), g.growth.on]).toEqual([{ id: 'store', to: 1, hand: 0.4 }, 0, false])
    // The window opens at it, shows how far it is, and has one button for it. Everything else waits, and it says why.
    g.base.open()
    run(1)
    expect([g.base.id, text('#base .going'), $('#base .going .line i').style.width, text('#base [data-op="help"]'), op('build')]).toEqual(['store', 'Уже начато', '40%', 'Достроитьсвоими руками', null])
    op('part:smeltery').click()
    expect([op('build'), text('#base [data-op="help"]'), text('#base .stop')]).toEqual([null, 'Достроитьполки в доме', 'Сначала достройте: полки в доме'])
    for (const id of Object.keys(PARTS)) { op('part:' + id).click(); expect(text('#base aside'), id).not.toMatch(/\d+ ?(с|сек|мин|ч)(?![а-яё])|ждать|само\b/) }
    // From any other part it is one tap as well.
    op('part:kitchen').click()
    op('help').click()
    expect([seen.length, seen[1]]).toEqual([2, { id: 'store', to: 1, from: 0.4 }])
    through(0.4)
    run(1)
    expect([text('#plates'), g.site.label(s)].join(' ')).not.toMatch(/\d+ ?(с|мин)(?![а-яё])/)
  })

  it('goes on where he has left it, at the trestle or from the window, and what he has done stays done', () => {
    house({ house: 1, workshop: 1 })
    build('kitchen')
    through(0.5)
    run(1)
    expect([g.scaffold.on, g.scaffold.work.t, s.site.hand]).toEqual([true, 'site', 0.5])
    g.use(g.scaffold.work)
    expect(seen[1]).toEqual({ id: 'kitchen', to: 1, from: 0.5 })
    // This time he has gone at once.
    through(0.5)
    g.base.open()
    run(1)
    op('help').click()
    expect(seen[2]).toEqual({ id: 'kitchen', to: 1, from: 0.5 })
    through()
    expect([g.site.due(s), g.site.mayHelp(s)]).toEqual([true, false])
    stands()
    expect([s.site, levelOf(s, 'kitchen')]).toEqual([undefined, 1])
  })

  it('a robot goes through the real scene, from the button to the finished room', () => {
    scene.mockRestore()
    Object.assign(window, { innerWidth: 734, innerHeight: 373 })
    house({ house: 1, workshop: 1 })
    build('store')
    const now = () => g.handiwork.now, { good, fresh } = thumbs(now, () => [innerWidth, innerHeight] as At)
    expect([g.handiwork.on, now()?.id, now()?.level]).toEqual([true, 'store', 1])
    fresh()
    let t = 0
    for (let still = 0, asked = ''; t < 120 && g.handiwork.on; t += 1 / 30) { const n = now(), how = n.want?.how || ''; if (how !== asked) { asked = how; still = how ? 0.45 : 0 } if ((still -= 1 / 30) <= 0) good(1 / 30); n.step(1 / 30) }
    expect([g.handiwork.on, g.site.due(s)]).toEqual([false, true])
    expect(t).toBeLessThan(60)
    stands()
    expect([s.site, levelOf(s, 'store'), g.paused]).toEqual([undefined, 1, false])
  })

  it('stands as well when there is no scene for it, and when one breaks in the middle', () => {
    house({ house: 1, workshop: 1 })
    scene.mockReturnValue(false)
    build('store')
    expect(g.site.due(s)).toBe(true)
    stands()
    expect(levelOf(s, 'store')).toBe(1)
    scene.mockRestore()
    rich()
    const loud = vi.spyOn(console, 'error').mockImplementation(() => {})
    build('carpentry')
    expect(g.handiwork.on).toBe(true)
    vi.spyOn(g.handiwork.now.cam, 'lookAt').mockImplementation(() => { throw new Error('broken') })
    g.handiwork.frame(1 / 30)
    expect([g.handiwork.on, loud.mock.calls.length > 0, g.site.due(s)]).toEqual([false, true, true])
    loud.mockRestore()
    stands()
    expect(levelOf(s, 'carpentry')).toBe(1)
  })

  it('nobody begins while the dead are after him: nothing is paid', () => {
    house({ house: 1, workshop: 1 })
    g.base.open('store')
    run(0.5)
    const had = JSON.stringify(s.chest), near = vi.spyOn(g.siege, 'near').mockReturnValue(true)
    op('build').click()
    near.mockRestore()
    expect([s.site, seen, JSON.stringify(s.chest) === had, document.body.textContent?.includes('Сначала отбейтесь от зомби')]).toEqual([undefined, [], true, true])
    run(1)
    // What is begun waits as well.
    build('store')
    through(0.3)
    const again = vi.spyOn(g.siege, 'near').mockReturnValue(true)
    g.use(g.scaffold.work)
    again.mockRestore()
    expect([seen.length, g.handiwork.on]).toEqual([1, false])
  })

  it('waits with the last beam until he can look', () => {
    house({ house: 1, workshop: 1 })
    build('store')
    through()
    g.panel.open('journal')
    for (let i = 0; i < 40; i++) if (!g.paused) g.update(1 / 30)
    expect([!!s.site, levelOf(s, 'store')]).toEqual([true, 0])
    g.panel.close(true)
    stands()
    expect(levelOf(s, 'store')).toBe(1)
  })

  it('an older game whose time has run out while he was away: it stands before his eyes when he is at home', () => {
    house({ house: 1, workshop: 1 })
    const old = { ...JSON.parse(JSON.stringify(s)), site: { id: 'smeltery', to: 1, t: 10, all: 90, hand: 0, at: Date.now() - 3600000 } }, again = inv.restore(JSON.stringify(old), null) as any
    expect(again.site).toEqual({ id: 'smeltery', to: 1, hand: 1 })
    s.site = again.site
    g.arrive(1)
    run(2)
    expect([s.zone, levelOf(s, 'smeltery'), g.site.waits(s)]).toEqual([1, 0, 'Построено: печь, ждёт вас дома'])
    g.arrive(0)
    document.querySelectorAll('.brought').forEach((e) => e.remove())
    stands()
    expect([s.zone, s.site, levelOf(s, 'smeltery'), g.world.objects.some((o: any) => o.t === 'furnace')]).toEqual([0, undefined, 1, true])
  })

  it('gives a new storehouse its places before he puts away what he brings', () => {
    house({ house: 1, workshop: 1 })
    s.count['open:chest'] = 1
    build('store')
    through()
    s.chest = Array.from({ length: 15 }, () => ({ k: 'log', n: 20 }))
    // With the dead at his door the card would wait until they are gone: severSiege.
    s.siege = false
    g.arrive(1)
    s.bag[0] = { k: 'iron', n: 5 }
    g.arrive(0)
    // It stays in his backpack until he puts it away himself, and then there is room for it.
    expect([levelOf(s, 'store'), s.bag[0]]).toEqual([1, { k: 'iron', n: 5 }])
    for (let i = 0; i < 40 && g.panel.mode !== 'stock'; i++) run(0.5)
    ;(document.querySelector('[data-op=unload]') as HTMLElement).click()
    expect([s.bag[0], s.chest.some((o: any) => o?.k === 'iron' && o.n === 5)]).toEqual([null, true])
    g.panel.close(true)
    // It is told first of all, however many have made something meanwhile.
    expect(text('.brought .deeds li')).toBe('Построенополки в доме')
    document.querySelectorAll('.brought').forEach((e) => e.remove())
  })

  it('keeps what he has done with his own hands when the page goes away in the middle of it', () => {
    house({ house: 1, workshop: 1 })
    build('kitchen')
    const on = vi.spyOn(g.handiwork, 'on', 'get').mockReturnValue(true), now = vi.spyOn(g.handiwork, 'now', 'get').mockReturnValue({ share: 0.8 } as never)
    window.dispatchEvent(new Event('pagehide'))
    on.mockRestore()
    now.mockRestore()
    expect([s.site.hand, JSON.parse(localStorage['mindcrafti.sever.v3']).site]).toEqual([0.8, { id: 'kitchen', to: 1, hand: 0.8 }])
  })

  it('does not stop the hero who works by himself', () => {
    const push = (q: string) => ($(q) as any).onpointerdown({ pointerId: 1 })
    house({ house: 1, workshop: 1 })
    build('smeltery')
    through()
    run(0.6, () => !g.base.on && !g.paused)
    push('#auto')
    expect($('#auto').getAttribute('aria-pressed')).toBe('true')
    run(4, () => g.growth.on)
    run(14, () => !g.growth.on && !g.paused)
    expect([levelOf(s, 'smeltery'), $('#auto').getAttribute('aria-pressed')]).toEqual([1, 'true'])
    push('#auto')
  })

  it('shows the way to what he has begun while the story waits for it', () => {
    house({ house: 1, workshop: 1 })
    build('carpentry')
    through(0.2)
    Object.assign(s.count, { 'build:bench': 1, 'build:home': 1 })
    expect(g.site.waits(s)).toBe('Достройте: пила под навесом')
    g.hud()
    expect(document.body.textContent).not.toMatch(/undefined|NaN/)
  })

  it('leaves nothing behind when it is broken off by a new start of the page', () => {
    house({ house: 1, workshop: 2, carpentry: 1 }, ['carpenter'])
    build('house')
    through(0.6)
    expect(s.site).toEqual({ id: 'house', to: 2, hand: 0.6 })
    const again = inv.restore(JSON.stringify(s), null) as any
    expect(again.site).toEqual(s.site)
    Object.assign(s, { site: again.site, estate: again.estate, built: again.built })
    g.load()
    run(1)
    expect([g.scaffold.on, g.scaffold.state.lines.length > 2, g.world.blocked(s.x, s.z, 0.2, 'hero')]).toEqual([true, true, false])
  })
})
