import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { FOLK, ITEMS, SPOT } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import * as people from '../../sever/people.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'

// Somebody is brought home, in the real game: he walks to the exit by himself, others come after him, only one path leads
// out, and at home the player says where his tent stands. Only the renderer is made of paper.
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


const DT = 1 / 25

describe('Sever rescue in the game', () => {
  let g: any, s: any
  const $ = (q: string) => document.querySelector(q) as HTMLElement, text = (q: string) => $(q)?.textContent?.replace(/\s+/g, ' ').trim() || ''
  const empty = () => g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
  const until2 = async (fine: () => boolean) => { for (let i = 0; i < 700 && !fine(); i++) await new Promise((go) => setTimeout(go, 10)); expect(fine()).toBe(true) }
  const go = async (zone: number) => { if (g.panel.mode) g.panel.close(true); g.travel(zone); await until2(() => s.zone === zone && !g.paused); empty() }
  // Plays on for a while. alone: nobody disturbs them, the hero is never hungry.
  const run = (sec: number, alone = true, each?: () => unknown) => { for (let t = 0; t < sec && g.panel.mode !== 'dialog'; t += DT) { if (alone) empty(); Object.assign(s, { food: 100, water: 100 }); if (!alone) s.hp = 100; g.update(DT); if (each?.()) return true } return false }
  const choose = () => { const b = $('[data-op="choose:0"]'); expect(b, 'a window with a button').toBeTruthy(); b.click() }
  const place = () => g.world.objects.find((o: any) => o.who), entrance = () => ({ x: g.world.start[0], z: g.world.start[1] })
  const far = (a: any, b: any) => Math.hypot(a.x - b.x, a.z - b.z)

  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const it2 = await import('../../sever/game.js')
    await it2.ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  }, 60000)
  beforeEach(async () => {
    if (g.panel.mode) g.panel.close(true)
    if (g.builder.on) g.builder.close()
    empty()
    // Whoever was on his way in the test before is brought home, so that nobody holds the hero up.
    if (s.zone) { if (g.mate) s.follow ??= { k: g.mate.k, hp: 100, left: 0 }; await go(0) }
    Object.assign(s, { hp: 100, food: 100, water: 100, step: 99, wave: 0, buff: null, skills: {}, folk: {}, follow: null, built: [{ t: 'bike', x: 15, z: 15, rot: 0, store: Array(15).fill(null) }], prints: [], track: 'main', open: {}, cast: { lodge: 'smelter', adit: 'gunsmith', cell: 'carpenter' } })
    for (const k of Object.keys(s.count)) if (/^(out|freed|craft|once):/.test(k)) delete s.count[k]
    Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'once:gate': 1, 'open:chest': 1, 'open:truck': 1, 'call:lodge': 1, 'call:adit': 1, call: 1, 'zone:3': 1 })
    s.gear = { weapon: inv.make('machete'), gun: null, knife: null, back: { k: 'pack', n: 1 }, quick: null, head: null, body: null, legs: null, feet: null }
    s.bag.fill(null)
    s.bag[0] = inv.make('axe'); s.bag[1] = inv.make('pick'); s.bag[2] = inv.make('crowbar')
    s.chest.fill(null)
    s.roads = Object.fromEntries(Object.keys(g.ROADS).map((id) => [id, { v: 1, been: true, dead: g.ROADS[id].groups.flatMap((v: any) => Array.from({ length: v.n }, (_, i) => v.id + (i + 1))) }]))
    g.setAuto(false)
  })

  // Opens the place and sends him on his way. Returns what stood in the window.
  async function free(zone: number) {
    await go(zone)
    const o = place(), at = o.sill || { x: o.x, z: o.z + (o.hd || 1) + 0.5 }
    Object.assign(s, { x: at.x, z: at.z })
    g.use(o)
    for (let i = 0; i < 12 && g.panel.mode !== 'dialog'; i++) { run(3); if (g.panel.mode !== 'dialog' && !g.job) g.use(o) }
    expect(g.panel.mode, 'he is free').toBe('dialog')
    const said = text('.dialog')
    choose()
    empty()
    return said
  }

  for (const [p, v] of Object.entries(SPOT) as [string, any][]) {
    it('out of the ' + p + ': he goes to the path by himself, others come after him, and only there they get out', async () => {
      const who = s.cast[p], said = await free(v.zone)
      expect([s.follow.k, people.nameOf(s, who)]).toEqual([who, 'Незнакомец'])
      for (const n of Object.values(FOLK) as any[]) expect(said.includes(n.name), n.name).toBe(false)
      // What he had with him is in the hero's hands now.
      expect(Object.values(s.gear).some((o: any) => o?.k === FOLK[who].own[0]), ITEMS[FOLK[who].own[0]].name).toBe(true)
      const m = () => g.mate, start = far(m(), entrance()), here = { x: s.x, z: s.z }
      expect(start, 'deep in the place').toBeGreaterThan(24)
      const waves = s.follow.left
      // He is far on in the story and well armed: more of them than for a beginner.
      expect(waves).toBeGreaterThan(16)
      // The hero does not move at all.
      run(5)
      expect([s.x, s.z]).toEqual([here.x, here.z])
      expect(start - far(m(), entrance())).toBeGreaterThan(3.5)
      // Slower than the hero, who walks four metres in a second.
      expect(start - far(m(), entrance())).toBeLessThan(5 * 2)
      run(6)
      expect(s.follow.left, 'packs come after them').toBeLessThan(waves)
      // Another border does not lead out with him.
      const [ex, ez] = [entrance().x, entrance().z], side = Math.abs(ex) > Math.abs(ez)
      Object.assign(s, side ? { x: -Math.sign(ex) * (g.world.edge + 1), z: 0 } : { x: 0, z: -Math.sign(ez) * (g.world.edge + 1) })
      run(0.2)
      expect(g.panel.mode).toBeFalsy()
      // The right one alone neither.
      Object.assign(s, { x: ex, z: ez })
      run(0.2)
      const out = side ? { x: Math.sign(ex) * (g.world.edge + 1), z: ez } : { x: ex, z: Math.sign(ez) * (g.world.edge + 1) }
      Object.assign(s, out)
      run(0.2)
      expect(g.panel.mode).toBeFalsy()
      Object.assign(s, { x: ex, z: ez })
      expect(run(60, true, () => m().there), 'he gets there without help').toBe(true)
      run(1)
      expect(far(m(), entrance())).toBeLessThan(2)
      Object.assign(s, out)
      run(0.2)
      expect(g.panel.mode).toBe('map')
      g.panel.close(true)
    }, 60000)
  }

  it('stops when he is hurt too badly, and goes on when the hero has helped him up', async () => {
    await free(1)
    run(2)
    // Over his head stands how he is.
    const long = g.mate.bar.scale.x
    s.follow.hp = 50
    run(0.1)
    expect([g.mate.bar.visible, g.mate.bar.scale.x < long * 0.7]).toEqual([true, true])
    s.follow.hp = 0
    run(0.5)
    const at = { x: g.mate.x, z: g.mate.z }
    run(3)
    expect([g.mate.down, far(g.mate, at) < 0.05]).toEqual([true, true])
    Object.assign(s, { x: at.x + 0.8, z: at.z })
    g.use(g.mate)
    run(3)
    expect(g.mate.down).toBe(false)
    run(3)
    expect(far(g.mate, at)).toBeGreaterThan(2)
  }, 60000)

  it('at home the player says where he lives, and then he tells who he is, also after a new start in between', async () => {
    await free(1)
    await go(0)
    const [k] = Object.keys(s.folk), again = () => inv.restore(JSON.stringify(s), null) as any
    expect([k, s.follow, s.folk[k].raw]).toEqual(['smelter', null, 1])
    expect(run(6)).toBe(false)
    expect([g.panel.mode, text('.dialog h1')]).toEqual(['dialog', people.ARRIVED[0]])
    // The page is gone before he has chosen: nothing is lost.
    expect(again().folk.smelter.raw).toBe(1)
    choose()
    // It is green where it comes up: he may leave it there with one press.
    expect([g.builder.on, g.builder.hand?.t, g.builder.hand?.folk, g.builder.hand?.no]).toEqual([true, 'camp', 'smelter', ''])
    const spot = [[-12, 10], [-14, 2], [-10, -8], [-15, 12], [8, 12], [-6, 14]].find(([x, z]) => { g.builder.aim(x, z); return !g.builder.hand.no })!
    expect(spot, 'a free place').toBeTruthy()
    const { x, z } = g.builder.hand
    for (let i = 0; i < 4 && g.builder.on; i++) { g.builder.put(); g.builder.look?.(1) }
    expect([g.builder.on, s.folk.smelter.x, s.folk.smelter.z, s.folk.smelter.raw]).toEqual([false, x, z, undefined])
    expect([g.panel.mode, text('.dialog h1')]).toEqual(['dialog', 'Тимур, плавильщик'])
    choose()
    expect(people.line(s, 'smelter')).toMatchObject({ id: 'bench', who: 'smelter' })
    expect(again().folk.smelter).toMatchObject({ x, z })
  }, 60000)

  it('when the hero faints on the way, the door stays open and one word is enough the next time', async () => {
    await free(1)
    run(2)
    const f = g.spawn('heavy', s.x + 0.9, s.z, { alert: true })
    for (let i = 0; i < 300 && g.panel.mode !== 'dialog'; i++) { s.hp = Math.min(s.hp, 1); f.x = s.x + 0.9; f.z = s.z; g.update(DT) }
    expect([text('.dialog h1'), text('.dialog p').includes('незнакомец') || text('.dialog p').includes('Незнакомец')]).toEqual(['Вы потеряли сознание', true])
    expect(text('.dialog p')).not.toMatch(/undefined|null|NaN/)
    choose()
    await until2(() => s.zone === 0 && !g.paused)
    expect([s.follow, people.waits(s, 'smelter'), people.open(s, 'smelter')]).toEqual([null, true, true])
    await go(1)
    const o = place(), blade = () => [...Object.values(s.gear), ...s.bag, ...s.chest].filter((v: any) => v?.k === 'blade').length, had = blade()
    Object.assign(s, { x: (o.sill || o).x, z: (o.sill || { z: o.z + (o.hd || 1) + 0.5 }).z })
    g.use(o)
    run(1)
    for (let i = 0; i < 4 && g.panel.mode !== 'dialog'; i++) run(1)
    expect(g.panel.mode).toBe('dialog')
    choose()
    // His own thing he gives away only once.
    expect([s.follow.k, blade()]).toEqual(['smelter', had])
  }, 60000)
})
