import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { FOLK, ITEMS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { IDS, PARTS, START, hindered, levelOf, sync, topOf } from '../../sever/estate.js'
// @ts-ignore: plain JS game module
import { water } from '../../sever/plans.js'
// @ts-ignore: plain JS game module
import { SOURCES } from '../../sever/income.js'
// @ts-ignore: plain JS game module
import { EDGE } from '../../sever/world.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// The window of the base in the real game: every part of the great house, what it takes, and how it grows before his eyes.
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

describe('Sever water of the great house', () => {
  it('knows how much there is and what stands in the way of building', () => {
    const s = Object.assign(inv.fresh(), { home: { t: 'house', grade: 1 }, time: 5000 }) as any, { every, most } = SOURCES.pump
    s.chest.fill(null)
    expect(water(s)).toMatchObject({ home: 0, wait: 0, part: 0, next: every })
    s.income = { pump: { t: s.time - every / 4, wait: 0, n: 2 } }
    s.chest[0] = { k: 'water', n: 3 }
    expect(water(s)).toMatchObject({ home: 3, wait: 0, part: 0.25, next: every * 0.75 })
    s.income.pump = { t: s.time - every * 40, wait: 1, n: 2 }
    expect(water(s).wait).toBe(most)
    expect([hindered(s), hindered({ ...s, wave: 2 }), hindered({ ...s, zone: 3 })].map(Boolean)).toEqual([false, true, true])
  })
})

describe('Sever base in the game', () => {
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
  beforeEach(() => {
    Object.assign(s, { cast: { lodge: 'carpenter', adit: 'smelter', cell: 'gunsmith' }, zone: 0, hp: 100, food: 90, water: 60, step: 99, wave: 0, raid: null, buff: null, skills: {}, follow: null, town: undefined, track: 'main' })
    Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'once:gate': 1, 'open:chest': 1, 'call:lodge': 1, 'call:adit': 1, call: 1 })
    rich()
  })

  it('opens with one button of the picture, holds the world, and shows every part with its level', () => {
    house({ workshop: 1 })
    ;(document.getElementById('build') as HTMLButtonElement)?.click()
    if (!g.base.on) g.base.open()
    run(1)
    expect([g.base.on, g.paused, $('#base').hidden, g.world.edge]).toEqual([true, true, false, EDGE])
    expect(document.querySelectorAll('#base nav button')).toHaveLength(IDS.length)
    for (const id of IDS) {
      op('part:' + id).click()
      const l = levelOf(s, id), next = PARTS[id].levels[l]
      expect([g.base.id, text('#base aside h2')], id).toEqual([id, next.name])
      expect(document.querySelectorAll('#base aside .gives li').length, id).toBeGreaterThan(0)
      // Nothing for the player has a long dash, and nothing is empty.
      expect(text('#base aside'), id).not.toMatch(/[–—]|undefined|NaN|null/)
    }
    op('shut').click()
    run(1)
    expect([g.base.on, g.paused, $('#base').hidden]).toEqual([false, false, true])
  })

  it('opens at the part somebody asks for, and says who is missing for it', () => {
    house({ workshop: 1, carpentry: 1 })
    g.base.open('carpentry')
    // Somebody calls for help. Who it is nobody knows, so the button leads there.
    expect([g.base.id, op('build')]).toEqual(['carpentry', null])
    expect(text('#base .who')).toBe('Нужен плотникКто-то зовёт на помощь')
    const seek = $('#base [data-op^="seek:"]') as HTMLButtonElement, line = seek.dataset.op!.slice(5)
    seek.click()
    run(1)
    expect([g.base.on, s.track]).toEqual([false, line])
    // Somebody walks beside him already: first he brings him home.
    s.follow = { k: 'carpenter', hp: 100, left: 0 }
    g.base.open('carpentry')
    expect([op('build').disabled, text('#base .who small')]).toEqual([true, 'С вами идёт человек'])
    s.follow = null
    // What a thing is called, and where it is found.
    op('thing:birchplank').click()
    expect(text('#base .thing')).toMatch(/^Берёзовая доска ?столярный стол/)
    g.base.close()
    run(1)
    house({ workshop: 1, carpentry: 1 }, ['carpenter'])
    g.base.open('carpentry')
    expect(op('build').disabled).toBe(false)
    g.base.close()
    run(1)
  })

  // He builds it himself, see severSitePlay.test.ts. Here he is through at once.
  const finish = () => { g.handiwork.close(); for (let i = 0; i < 12 && g.handiwork.on; i++) g.handiwork.frame(1 / 30); g.site.lend(s, 1); run(2, () => !g.base.on && !g.paused); g.update(1 / 30) }

  it('is paid once, written down before the picture moves, and stands when the picture comes back', () => {
    house()
    const had = inv.sumOf(s.chest, 'log'), { cost } = PARTS.workshop.levels[0]
    g.base.open('workshop')
    run(0.5)
    op('build').click()
    op('build')?.click()
    finish()
    expect([levelOf(s, 'workshop'), inv.restore(JSON.stringify(s), null).estate.workshop, had - inv.sumOf(s.chest, 'log')]).toEqual([1, 1, cost.log])
    expect([g.growth.on, g.growth.id, g.paused, s.count['build:bench']]).toEqual([true, 'workshop', true, 1])
    const sec = run(12, () => !g.growth.on && !g.paused)
    expect(sec).toBeLessThan(9)
    expect([!!g.world.objects.find((o: any) => o.t === 'bench'), g.placing, g.base.on]).toEqual([true, false, false])
    // Whoever stood where the walls are now stands beside them.
    expect(g.world.blocked(s.x, s.z, 0.2, 'hero')).toBe(false)
  })

  it('lets him make things by hand while the story waits for a part of the house, at home and out there', () => {
    house({})
    const step = g.STEPS.findIndex((v: any) => v.tasks.some((t: any) => t.goal === 'build:bench'))
    expect(step).toBeGreaterThan(0)
    s.step = step
    Object.keys(s.count).filter((k) => k.startsWith('build:')).forEach((k) => delete s.count[k])
    for (const zone of [0, 2]) {
      s.zone = zone
      g.hud()
      ;(document.querySelector('#dock [data-k="craft"]') as HTMLElement).click()
      expect([zone, g.panel.mode, g.base.on]).toEqual([zone, 'craft', false])
      g.panel.close(true)
    }
    s.zone = 0
    s.step = 99
  })

  it('hurries with a tap', () => {
    house({ workshop: 1 })
    g.base.open('store')
    run(0.5)
    op('build').click()
    finish()
    run(0.8)
    const canvas = document.querySelector('canvas')!, tap = () => canvas.dispatchEvent(Object.assign(new MouseEvent('pointerdown', { bubbles: true }), { pointerId: 3 }))
    tap()
    run(0.2)
    tap()
    expect(run(9, () => !g.growth.on && !g.paused)).toBeLessThan(2.5)
    expect(levelOf(s, 'store')).toBe(1)
  })

  it('goes from the ruin to the manor, and nothing is left to do in it then', () => {
    house(Object.fromEntries(IDS.map((id: string) => [id, topOf(id)])), Object.keys(FOLK))
    g.base.open()
    for (const id of IDS) { op('part:' + id).click(); expect([op('build'), text('#base .done')], id).toEqual([null, 'Лучше уже не сделать']) }
    g.base.close()
    run(1)
  })

  it('lets him mend the fence with one tap after a night', () => {
    house({ house: 1, workshop: 1, fence: 1 })
    const b = s.built.filter((q: any) => q.mod === 'fence')
    b[2].hp = 10
    b[3].hp = 40
    g.base.open('fence')
    // Mending comes first: one price and one button, both in the picture.
    expect([text('#base .hurt p'), text('#base footer button'), document.querySelectorAll('#base .cost').length]).toEqual(['Повреждено секций: 2', 'Починить', 1])
    // With nothing to mend with it is only said, and the window shows what comes next.
    const full = s.chest
    s.chest = []
    op('part:house').click()
    op('part:fence').click()
    expect([$('#base .hurt'), text('#base .say'), text('#base footer .gold')]).toEqual([null, 'Повреждено секций: 2', expect.stringMatching(/^Улучшить/)])
    s.chest = full
    op('part:house').click()
    op('part:fence').click()
    op('fix').click()
    expect([b[2].hp > 80, b[3].hp > 80, $('#base .hurt')]).toEqual([true, true, null])
    g.base.close()
    run(1)
  })

  it('brings water of its own to the shelves, and a drink at the pump costs nothing', () => {
    house({ house: 2, workshop: 1 })
    s.chest = Array(60).fill(null)
    s.income = {}
    run(3)
    expect(inv.sumOf(s.chest, 'water')).toBe(0)
    s.time += SOURCES.pump.every
    run(3)
    expect(inv.sumOf(s.chest, 'water')).toBe(1)
    s.water = 40
    if (g.panel.mode) g.panel.close(true)
    g.use(g.world.objects.find((o: any) => o.t === 'well'))
    expect([Math.round(s.water), inv.sumOf(s.chest, 'water')]).toEqual([70, 1])
  })
})
