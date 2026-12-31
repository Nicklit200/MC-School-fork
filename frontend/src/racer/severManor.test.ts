import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import { Box3, Group } from 'three'
// @ts-ignore: plain JS game module
import { createWorld } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as yard from '../../sever/yard.js'
// @ts-ignore: plain JS game module
import { PLAN, model } from '../../sever/manor.js'
// @ts-ignore: plain JS game module
import { FALL, GLIDE, LAY, LEAD, STAY } from '../../sever/raising.js'
// @ts-ignore: plain JS game module
import { hindered, said, water } from '../../sever/plans.js'
// @ts-ignore: plain JS game module
import { SOURCES } from '../../sever/income.js'
// @ts-ignore: plain JS game module
import { FOLK, HEARTY, ITEMS, LEVELS, STURDY } from '../../sever/data.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// The strong house: another picture and the same walls, how it is built, and the window of the board with the plans.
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

const Q = Math.PI / 2, COST = LEVELS.house[0].cost as Record<string, number>, WHO = LEVELS.house[0].who as string
const home = (grade: number, more: object = {}) => { const s = Object.assign(inv.fresh(), { home: { t: 'house', grade } }, more) as any; return { s, world: createWorld(new Group(), s, true) as any } }
const round = (v: number) => +v.toFixed(3)
// Everything that stops somebody or that can be seen through, without a single picture.
const solid = (w: any) => ({
  walls: w.walls.map((q: any) => [q.x, q.z, q.hw, q.hd, q.see].map((v) => (typeof v === 'number' ? round(v) : v))),
  openings: w.openings.map((q: any) => [q.x, q.z, q.along]),
  holes: w.objects.filter((o: any) => o.hole).map((o: any) => [o.hole, o.x, o.z, o.along, !!o.brick]),
  things: w.objects.map((o: any) => [o.t, round(o.x), round(o.z), round(o.rot), o.r, o.hw, o.hd, o.id].join()),
})
const free = (w: any) => { let map = ''; for (let z = -14; z <= 0; z += 0.25) for (let x = 1; x <= 19; x += 0.25) map += +w.blocked(x, z, 0.27, 'hero'); return map }
const breach = (w: any, key = '8:-4') => w.objects.find((o: any) => o.hole === key)
const rich = (s: any) => { s.chest = Object.keys(ITEMS).map((k) => ({ k, n: 60 })); return s }

describe('Sever strong house', () => {
  it('stands where the old one stood: the same walls, gaps, windows and things, and not a tree elsewhere', () => {
    const forts = [{ t: 'gate', x: 6, z: -4, rot: 0, grade: 0, hp: 50 }, { t: 'loop', x: 11, z: -7, rot: Q, grade: 1, hp: 90 }]
    for (const more of [{}, { mended: ['8:-4'] }, { mended: ['8:-4', '17:-3'], built: forts, ruins: [{ t: 'wall', x: 17, z: -3, rot: Q, g: 0 }] }]) {
      const a = home(0, structuredClone(more)), b = home(1, structuredClone(more))
      expect(solid(b.world)).toEqual(solid(a.world))
      expect(free(b.world)).toBe(free(a.world))
      expect([!!a.world.house.own, !!b.world.house.own]).toEqual([false, true])
      // Shots go through the windows and through nothing else.
      for (const [from, to] of [[{ x: 10, z: -6 }, { x: 10, z: -1 }], [{ x: 4, z: -6 }, { x: 4, z: -1 }], [{ x: 14, z: -6 }, { x: 14, z: -11 }], [{ x: 8.5, z: -6 }, { x: 8.5, z: -1 }]]) expect(!!b.world.between(from, to, true), JSON.stringify([more, from])).toBe(!!a.world.between(from, to, true))
    }
  })

  it('is drawn in the window as it is laid out in the yard', () => {
    const { world } = home(0), whole = PLAN.filter((w: any) => ['wood', 'window'].includes(w.type)), key = (x: number, z: number, along: boolean, see: boolean) => [x, z, along, see].join()
    expect(whole.map((w: any) => key(w.x, w.z, w.along, w.type === 'window')).sort()).toEqual(world.walls.filter((w: any) => w.hw === 1 || w.hd === 1).map((w: any) => key(w.x, w.z, w.hw === 1, w.see)).sort())
    expect(PLAN.filter((w: any) => w.type === 'broken').map((w: any) => [w.x + ':' + w.z, w.along, w.brick]).sort()).toEqual(world.objects.filter((o: any) => o.hole).map((o: any) => [o.hole, o.along, !!o.brick]).sort())
    expect(PLAN.filter((w: any) => w.type === 'door').map((w: any) => [w.x, w.z, w.along])).toEqual(world.openings.slice(1).filter((o: any) => !breach(world, o.x + ':' + o.z)).map((o: any) => [o.x, o.z, o.along]))
    for (const [grade, mended] of [[0, []], [1, []], [0, ['8:-4']], [1, ['8:-4', '17:-3']]] as [number, string[]][]) expect(model(grade, mended).children.length, grade + mended.join()).toBeGreaterThan(0)
  })

  it('hides nobody and stands in nobody\'s way: no higher than before, and nothing he could walk through', () => {
    const { world } = home(1), odd: string[] = []
    world.house.own.traverse((m: any) => {
      // The light is no thing.
      if (!m.isMesh || m.renderOrder) return
      expect(new Box3().setFromObject(m).max.y).toBeLessThan(2.12)
      const p = m.geometry.attributes.position
      for (let i = 0; i < p.count; i++) {
        const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], door = x > 4.9 && x < 5.8 && z > -4 && z < -2.6
        if (y > 0.4 && y < 1.8 && !door && !world.blocked(x, z, 0.28, 'hero')) odd.push([x, y, z].map((v) => v.toFixed(2)).join())
      }
    })
    expect(odd).toEqual([])
  })

  it('takes a mended wall in its own look, before and after the building', () => {
    const { s, world } = home(1)
    rich(s)
    const o = breach(world), old = o.g
    expect(world.blocked(8.4, -4, 0.2)).toBe(false)
    expect(yard.mend(world, s, o)).toBe(true)
    expect([o.g !== old, old.parent, o.g.parent === world.root, world.blocked(8.4, -4, 0.2), breach(world)]).toEqual([true, null, true, true, undefined])
    // The old house: a wall that was mended there is a whole one afterwards as well.
    const b = home(0)
    rich(b.s)
    const p = breach(b.world)
    yard.mend(b.world, b.s, p)
    const was = p.g, before = solid(b.world)
    b.world.house.wear()
    expect([was.parent, p.g.parent === b.world.root, b.world.blocked(8.4, -4, 0.2)]).toEqual([null, true, true])
    expect(solid(b.world)).toEqual(before)
  })

  it('comes piece by piece: every old piece goes, every new one comes, and the walls stay', () => {
    const { world } = home(0), before = solid(world), map = free(world), old = world.root.children.filter((g: any) => !world.objects.some((o: any) => o.g === g)), walls = world.walls
    const steps = world.house.steps()
    expect(steps.length).toBeGreaterThan(PLAN.length)
    for (const step of steps) { expect([Number.isFinite(step.x), Number.isFinite(step.z)]).toEqual([true, true]); expect(step.put().parent).toBe(world.root) }
    expect([free(world), world.walls === walls]).toEqual([map, true])
    const loose = world.root.children.length
    world.house.wear()
    // In one piece at the end, which is far quicker to draw.
    expect(world.root.children.length).toBeLessThan(loose - 20)
    expect(old.filter((g: any) => g.parent).length).toBeLessThan(old.length - PLAN.length + 3)
    expect([solid(world), free(world)]).toEqual([before, map])
    // Once more changes nothing.
    const own = world.house.own
    world.house.wear()
    expect(world.house.own).toBe(own)
  })

  it('knows how much water there is and what stands in the way of building', () => {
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

describe('Sever strong house in the game', () => {
  let g: any, s: any
  const $ = (q: string) => document.querySelector(q) as HTMLElement, text = (q: string) => $(q)?.textContent?.replace(/\s+/g, ' ').trim() || '', op = (k: string) => $('[data-op="' + k + '"]') as HTMLButtonElement
  const open = (t: string) => { if (g.panel.mode) g.panel.close(true); g.use(g.world.objects.find((o: any) => o.t === t)) }, near = (t: string) => { const o = g.world.objects.find((v: any) => v.t === t); Object.assign(s, { x: o.x - 1.2, z: o.z + 1 }) }
  const frames = (sec: number) => { for (let t = 0; t < sec; t += 0.04) g.animate(0.04) }, LONG = LEAD + LAY + FALL + STAY + GLIDE + 0.6
  const paid = () => { s.chest = Array(60).fill(null); Object.entries(COST).forEach(([k, n], i) => { s.chest[i] = { k, n } }) }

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
    Object.assign(s, { cast: { lodge: WHO, adit: 'smelter', cell: 'gunsmith' }, zone: 0, x: 14.6, z: -6, hp: 80, food: 60, water: 60, step: 99, wave: 0, buff: null, skills: {}, built: [{ t: 'saw', x: -6, z: 4, rot: 0 }, { t: 'wardrobe', x: 0, z: 14, rot: 0 }], folk: { [WHO]: { x: -8, z: 8, rot: 0, t: -999 } }, follow: null, income: {} })
    Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'once:gate': 1, 'open:chest': 1, 'call:lodge': 1, 'call:adit': 1, call: 1 })
    paid()
  })

  it('tells who is missing and shows the way to him', () => {
    s.folk = {}
    open('board')
    expect([g.panel.mode, text('.who b')]).toEqual(['home', 'Нужен ' + FOLK[WHO].job])
    // Somebody calls for help, and only at home it will be known who he is: no name, no trade of him.
    const seek = $('[data-op^="seek:"]') as HTMLButtonElement
    expect([text('.who p').includes('зовёт на помощь'), text('.who').includes(FOLK[WHO].name), op('strengthen'), seek.textContent]).toEqual([true, false, null, 'Показать дорогу'])
    seek.click()
    expect([g.panel.mode, s.track]).toEqual([null, seek.dataset.op!.slice(5)])
    // Somebody walks beside him already.
    s.follow = { k: WHO, hp: 100 }
    open('board')
    expect([op('strengthen').disabled, $('[data-op^="seek:"]')]).toEqual([true, null])
    expect(text('.who p')).toMatch(/С вами идёт/)
    // At home, but he has not told yet who he is.
    Object.assign(s, { follow: null, folk: { [WHO]: { x: -8, z: 8, rot: 0, t: 0, raw: 1 } } })
    g.panel.refresh()
    expect([op('strengthen').disabled, text('.who b'), text('.who').includes(FOLK[WHO].name)]).toEqual([true, 'Нужен ' + FOLK[WHO].job, false])
  })

  it('shows both houses, three gifts and the price, and one button that says why it waits', () => {
    open('board')
    expect([document.querySelectorAll('.sheet figure').length, document.querySelectorAll('.boons li').length, document.querySelectorAll('.house .mats > div:not(.head)').length, document.querySelectorAll('.house footer button').length]).toEqual([2, 3, Object.keys(COST).length, 1])
    expect([text('.who b'), op('strengthen').disabled]).toEqual([FOLK[WHO].name + ', ' + FOLK[WHO].job, false])
    expect(text('.draft')).toContain('+' + HEARTY)
    expect(text('.draft')).toContain(Math.round((STURDY - 1) * 100) + '%')
    s.wave = 1
    g.panel.refresh()
    expect([op('strengthen').disabled, text('.why')]).toEqual([true, 'Сначала отбейте атаку'])
    s.wave = 0
    s.zone = 1
    g.panel.refresh()
    expect([op('strengthen').disabled, text('.why')]).toEqual([true, 'Вернитесь домой: строить можно только там'])
    s.zone = 0
    s.chest[0].n--
    g.panel.refresh()
    expect([op('strengthen').disabled, text('.why')]).toEqual([true, 'Не хватает материалов'])
    expect(text('.house')).not.toMatch(/[\u2013\u2014]/)
  })

  it('is paid, written down and built before his eyes, while the world holds its breath', () => {
    const foe = g.spawn('walker', 10, 4, { id: 'w' }), was = [s.x, s.z, foe.x, foe.z]
    foe.alert = true
    s.built.push({ t: 'wall', x: 11, z: -7, rot: Q, grade: 0, hp: 50 })
    s.track = 'wood'
    open('board')
    op('strengthen').click()
    const kept = JSON.parse(localStorage.getItem('mindcrafti.sever.v3')!)
    expect([g.panel.mode, s.home.grade, kept.home.grade, g.raising.on, g.paused, g.placing]).toEqual([null, 1, 1, true, true, true])
    expect([Object.keys(COST).map((k) => inv.count(s, k)), s.hp, s.built.at(-1).hp]).toEqual([Object.keys(COST).map(() => 0), 80 + HEARTY, 50 * STURDY])
    // In the middle of it: the old house is half gone, nobody moves.
    frames(LEAD + LAY / 2)
    g.update(0.04)
    expect([g.raising.on, !!g.world.house.own, s.x, s.z, foe.x, foe.z]).toEqual([true, false, ...was])
    frames(LONG)
    expect([g.raising.on, !!g.world.house.own, g.paused, g.placing, s.x, s.z, g.foes.includes(foe), s.track]).toEqual([false, true, false, false, was[0], was[1], true, 'wood'])
    expect(text('#banner')).toContain(FOLK[WHO].name)
    expect(document.body.classList.contains('building')).toBe(false)
    // Afterwards the board tells what the house gives.
    open('board')
    expect([op('strengthen'), text('.gives em')]).toEqual([null, String(inv.maxHp(s))])
    expect([said(s, { t: 'board' }), said(s, { t: 'well' })]).toEqual(['Доска с планами дома', 'Напиться у насоса'])
  })

  it('brings water to the shelves, and a drink at the pump costs nothing', () => {
    s.chest.fill(null)
    s.home.grade = 1
    g.update(0.04)
    for (let i = 0; i < 60; i++) g.update(0.05)
    expect(inv.sumOf(s.chest, 'water')).toBe(0)
    s.time += SOURCES.pump.every
    near('well')
    for (let i = 0; i < 60; i++) g.update(0.05)
    expect(inv.sumOf(s.chest, 'water')).toBe(1)
    expect(text('#floats')).toContain(ITEMS.water.name)
    s.water = 40
    // Somebody may have called for help meanwhile.
    if (g.panel.mode) g.panel.close(true)
    g.use(g.world.objects.find((o: any) => o.t === 'well'))
    expect([Math.round(s.water), inv.sumOf(s.chest, 'water')]).toEqual([70, 1])
  })

  it('can be skipped with a tap, also when he is in a hurry', () => {
    s.home.grade = 0
    // The yard is laid out anew with the old house, as after a new start.
    g.travel(0)
    return vi.waitFor(() => { if (g.paused) throw new Error('on the way') }, { timeout: 5000 }).then(() => {
      expect(g.world.house.own).toBeNull()
      Object.assign(s, { x: 14.6, z: -6 })
      open('board')
      op('strengthen').click()
      frames(LEAD + 0.3)
      const canvas = document.querySelector('canvas')!, tap = () => canvas.dispatchEvent(Object.assign(new MouseEvent('pointerdown', { bubbles: true }), { pointerId: 3 }))
      tap()
      expect([!!g.world.house.own, g.raising.on]).toEqual([true, true])
      tap()
      frames(GLIDE + 0.1)
      expect([g.raising.on, g.paused, g.placing]).toEqual([false, false, false])
    })
  })
})
