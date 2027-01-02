import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { ITEMS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { PARTS, START, levelOf, sync } from '../../sever/estate.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// The building site in the real game: he presses the button, it takes its time, he takes a hand in it, and then it stands.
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
  // The clock on the wall goes as fast as the game.
  let wall = Date.now() - 1e8
  const run = (sec: number, each?: () => unknown) => { for (let t = 0; t < sec; t += 1 / 30) { wall += 1000 / 30; g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()); Object.assign(s, { food: 90, hp: 100 }); g.update(1 / 30); g.animate(1 / 30); if (each?.()) return t } return sec }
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
    g.site.clock.now = () => wall
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  }, 60000)
  beforeEach(() => {
    Object.assign(s, { zone: 0, hp: 100, food: 90, water: 60, step: 99, wave: 0, raid: null, buff: null, skills: {}, follow: null, town: undefined, track: 'main' })
    Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'once:gate': 1, 'open:chest': 1, 'call:lodge': 1, 'call:adit': 1, call: 1 })
    rich()
  })

  // He opens the window at a part and presses the button.
  const build = (id: string) => { g.base.open(id); run(0.5); op('build').click(); return run(9, () => !g.growth.on && !g.paused) }

  it('begins when he presses the button: paid at once, a short look at it, and then the game goes on', () => {
    house({ house: 1, workshop: 1 })
    const had = inv.sumOf(s.chest, 'log')
    g.base.open('carpentry')
    expect(text('#base [data-op="build"]')).toBe('Построить2 мин')
    run(0.5)
    op('build').click()
    op('build')?.click()
    expect([s.site?.id, s.site?.to, levelOf(s, 'carpentry'), had - inv.sumOf(s.chest, 'log')]).toEqual(['carpentry', 1, 0, PARTS.carpentry.levels[0].cost.log])
    expect([g.growth.on, g.paused]).toEqual([true, true])
    expect(run(9, () => !g.growth.on && !g.paused)).toBeLessThan(5)
    // No saw yet, but a trestle where he can take a hand in it.
    expect([g.world.objects.some((o: any) => o.t === 'saw'), g.scaffold.on, g.scaffold.work.t, levelOf(s, 'carpentry')]).toEqual([false, true, 'site', 0])
    // It is written down.
    expect(inv.restore(JSON.stringify(s), null)).toMatchObject({ site: { id: 'carpentry', to: 1 }, estate: { carpentry: 0 } })
    // Nothing else can be begun, and the window says why. The part itself shows how far it is.
    g.base.open()
    expect(g.base.id).toBe('carpentry')
    run(1)
    expect([text('#base .going .left'), !!op('help'), op('build')]).toEqual(['ещё 1 мин', true, null])
    op('part:store').click()
    expect([op('build').disabled, text('#base .stop')]).toEqual([true, 'Сначала достроим: пила под навесом'])
    op('shut').click()
    run(1)
  })

  it('goes on while he plays and opens windows, rests while they are attacked, and stands before his eyes', () => {
    house({ house: 1, workshop: 1 })
    build('carpentry')
    const t = s.site.t
    run(4)
    expect(s.site.t - t).toBeCloseTo(4, 0)
    s.wave = 1
    const rest = s.site.t
    wall += 5000
    g.update(1 / 30)
    expect(s.site.t).toBeCloseTo(rest, 3)
    s.wave = 0
    s.site.t = s.site.all - 1
    expect(run(3, () => g.growth.on)).toBeLessThan(1.5)
    expect([s.site, levelOf(s, 'carpentry'), s.count['build:saw'], g.growth.id]).toEqual([undefined, 1, 1, 'carpentry'])
    expect(run(12, () => !g.growth.on && !g.paused)).toBeLessThan(9)
    expect([g.world.objects.some((o: any) => o.t === 'saw'), g.scaffold.on]).toEqual([true, false])
  })

  it('waits with the last beam until he can look', () => {
    house({ house: 1, workshop: 1 })
    build('store')
    s.site.t = s.site.all
    g.panel.open('journal')
    for (let i = 0; i < 40; i++) if (!g.paused) g.update(1 / 30)
    expect([!!s.site, levelOf(s, 'store')]).toEqual([true, 0])
    g.panel.close(true)
    expect(run(2, () => g.growth.on)).toBeLessThan(1)
    run(12, () => !g.growth.on && !g.paused)
    expect(levelOf(s, 'store')).toBe(1)
  })

  it('stands as soon as he has built it himself, at the trestle or from the window, and what he has done stays done', () => {
    house({ house: 1, workshop: 1 })
    build('kitchen')
    const seen: any[] = [], open = vi.spyOn(g.handiwork, 'open').mockImplementation(((id: string, to: number, o: any) => { seen.push([id, to, o.from, Math.round(o.left)]); o.done(seen.length > 1 ? 1 : 0.5) }) as never)
    const was = g.site.left(s)
    g.use(g.scaffold.work)
    const half = (g.site.left(s) / was) * 100
    expect([seen[0].slice(0, 3), half > 47 && half <= 50]).toEqual([['kitchen', 1, 0], true])
    // The rest another time, and then there is nothing to wait for.
    g.base.open()
    run(1)
    expect(document.querySelector('#base .halves')!.textContent).toContain('сразу готово')
    op('help').click()
    expect([seen[1].slice(0, 3), g.site.due(s), g.site.mayHelp(s)]).toEqual([['kitchen', 1, 0.5], true, false])
    expect(run(3, () => g.growth.on)).toBeLessThan(2.5)
    expect(run(14, () => !g.growth.on && !g.paused)).toBeLessThan(12)
    expect([s.site, levelOf(s, 'kitchen')]).toEqual([undefined, 1])
    open.mockRestore()
  })

  it('gets ready while he is out there, and stands before his eyes when he comes home', () => {
    house({ house: 1, workshop: 1 })
    build('smeltery')
    s.site.t = s.site.all - 0.5
    g.arrive(1)
    run(2)
    // Out there he only reads that it waits for him.
    expect([s.zone, g.site.due(s), levelOf(s, 'smeltery'), g.site.waits(s)]).toEqual([1, true, 0, 'Построено: печь, ждёт вас дома'])
    g.arrive(0)
    document.querySelectorAll('.brought').forEach((e) => e.remove())
    expect(run(4, () => g.growth.on)).toBeLessThan(3)
    run(14, () => !g.growth.on && !g.paused)
    expect([s.zone, s.site, levelOf(s, 'smeltery'), g.world.objects.some((o: any) => o.t === 'furnace')]).toEqual([0, undefined, 1, true])
  })

  it('gives a new storehouse its places before he puts away what he brings', () => {
    house({ house: 1, workshop: 1 })
    s.count['open:chest'] = 1
    build('store')
    s.chest = Array.from({ length: 15 }, () => ({ k: 'log', n: 20 }))
    s.site.t = s.site.all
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
    const was = g.site.left(s), on = vi.spyOn(g.handiwork, 'on', 'get').mockReturnValue(true), now = vi.spyOn(g.handiwork, 'now', 'get').mockReturnValue({ share: 0.8 } as never)
    window.dispatchEvent(new Event('pagehide'))
    on.mockRestore()
    now.mockRestore()
    expect([s.site.hand, Math.round((g.site.left(s) / was) * 100) > 17, Math.round((g.site.left(s) / was) * 100) <= 20]).toEqual([0.8, true, true])
    expect(JSON.parse(localStorage['mindcrafti.sever.v3']).site.hand).toBe(0.8)
  })

  it('does not stop the hero who works by himself', () => {
    const push = (q: string) => ($(q) as any).onpointerdown({ pointerId: 1 })
    house({ house: 1, workshop: 1 })
    build('smeltery')
    s.site.t = s.site.all
    push('#auto')
    expect($('#auto').getAttribute('aria-pressed')).toBe('true')
    run(4, () => g.growth.on)
    run(14, () => !g.growth.on && !g.paused)
    expect([levelOf(s, 'smeltery'), $('#auto').getAttribute('aria-pressed')]).toEqual([1, 'true'])
    push('#auto')
  })

  it('shows the way to it while the story waits for it', () => {
    house({ house: 1, workshop: 1 })
    build('carpentry')
    Object.assign(s.count, { 'build:bench': 1, 'build:home': 1 })
    const w = g.goal && (g as any).site.waits(s)
    expect(w).toMatch(/^Стройка: пила под навесом, ещё \d+ (мин|с)$/)
    s.zone = 0
    g.hud()
    expect(document.body.textContent).not.toMatch(/undefined|NaN/)
  })

  it('leaves nothing behind when it is broken off by a new start of the page', () => {
    house({ house: 1, workshop: 2, carpentry: 1 }, ['carpenter'])
    build('house')
    expect(s.site.id).toBe('house')
    const again = inv.restore(JSON.stringify(s), null) as any
    Object.assign(s, { site: again.site, estate: again.estate, built: again.built })
    g.load()
    run(1)
    expect([g.scaffold.on, g.scaffold.state.lines.length > 2, g.world.blocked(s.x, s.z, 0.2, 'hero')]).toEqual([true, true, false])
  })
})
