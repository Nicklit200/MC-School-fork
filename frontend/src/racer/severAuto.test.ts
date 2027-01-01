import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// The automatic mode in the real game without a picture. Only the renderer is made of paper.
// The woods and the mines need the pictures of the big places, and here nobody ever loads one.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
  HTMLCanvasElement.prototype.toDataURL = () => 'data:,'
  Element.prototype.setPointerCapture = () => {}
  Object.assign(globalThis, { Path2D: class {} })
  // Time passes only when the robot says so. The loop of the game waits in "frame".
  window.requestAnimationFrame = (f) => { Object.assign(globalThis, { frame: f }); return 0 }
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
const DT = 1 / 30, $ = (q: string) => document.querySelector(q) as HTMLElement
const run = (seconds: number, each?: () => unknown, dt = DT) => { for (let t = 0; t < seconds - 1e-9; t += dt) { g.update(dt); if (each?.()) return t + dt } return null }
let now = 1000
const press = (code: string, type = 'keydown') => { const e = new KeyboardEvent(type, { code }); Object.defineProperty(e, 'timeStamp', { value: now }); window.dispatchEvent(e) }
const empty = () => { g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()) }
// A clean stage in the yard, away from everything that could be in the way.
function stage(o = {}) {
  if (g.panel.mode) g.panel.close(true)
  if (g.base.on) { g.base.close(); for (let i = 0; i < 30; i++) g.animate(1 / 30) }
  empty()
  for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space']) press(k, 'keyup')
  Object.assign(s, { x: -4, z: -1, hp: 100, food: 100, water: 100, step: 99, wave: 0, buff: null }, o)
  // Nobody calls for help in the middle of it.
  Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'call:lodge': 1, 'call:adit': 1, call: 1 })
  s.gear = { weapon: null, gun: null, knife: null, back: null, quick: null, head: null, body: null, legs: null, feet: null }
  g.setSneak(false)
  g.setAuto(false)
  g.face(Math.PI / 2)
  run(1)
  Object.assign(s, { hp: 100, food: 100, water: 100 }, o)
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
beforeEach(() => stage())

describe('Sever automatic mode', () => {
  it('hands over when his life runs out and there is nothing to heal him with, and says it once', () => {
    stage()
    s.gear.weapon = { k: 'axe', n: 1, w: 999 }
    const bag = [...s.bag], chest = [...s.chest]
    for (const l of [s.bag, s.chest]) l.forEach((o: any, i: number) => { if (o && ['bandage', 'balm', 'med', 'medkit'].includes(o.k)) l[i] = null })
    const f = g.spawn('walker', s.x + 1.6, s.z, { alert: true })
    f.hp = 9999
    document.querySelectorAll('#floats > *').forEach((e) => e.remove())
    g.setAuto(true)
    s.hp = 36
    run(0.5)
    expect([g.auto, s.hp > 30]).toEqual([true, true])
    s.hp = 24
    run(1.5)
    expect(g.auto).toBe(false)
    const said = [...document.querySelectorAll('#floats .warn')].map((e) => e.textContent)
    expect(said).toEqual(['Мало здоровья: бейте и уходите сами'])
    // With a bandage he goes on by himself.
    s.gear.quick = { k: 'bandage', n: 4 }
    s.hp = 24
    g.setAuto(true)
    run(1)
    expect([g.auto, s.gear.quick.n < 4, s.hp > 30]).toEqual([true, true, true])
    s.bag.splice(0, bag.length, ...bag); s.chest.splice(0, chest.length, ...chest)
    g.setAuto(false)
  })

  it('goes over the whole map as long as there is a tool for something and room for it', () => {
    const bag = [...s.bag], chest = [...s.chest], zone = s.zone, all = g.world.objects, off = (o: any) => { all.splice(all.indexOf(o), 1); o.g.removeFromParent() }
    // Only the two farthest stones and the farthest tree of the yard are left: far more than a few steps away.
    const far = (tool: string, i = 0) => all.filter((o: any) => o.node?.tool === tool && Math.max(Math.abs(o.x), Math.abs(o.z)) < g.world.edge - 1).sort((a: any, b: any) => Math.hypot(b.x + 4, b.z + 1) - Math.hypot(a.x + 4, a.z + 1))[i]
    const keep = [far('pick'), far('pick', 1), far('axe')], lying = () => all.filter((o: any) => o.node).map((o: any) => o.node.tool)
    expect(keep.every((o: any) => Math.hypot(o.x + 4, o.z + 1) > 12)).toBe(true)
    all.filter((o: any) => (o.node || o.loot || o.t === 'wreck') && !keep.includes(o)).forEach(off)
    stage()
    s.bag.fill(null)
    s.bag[0] = { k: 'pick', n: 1, w: 1 }
    s.bag[1] = { k: 'axe', n: 1, w: 90 }
    // The pick breaks on the first stone: he goes on with the axe, and stops only when nothing is left that he could take.
    g.setAuto(true)
    expect(run(60, () => !g.auto)).not.toBeNull()
    expect([lying(), s.bag.some((o: any) => o?.k === 'pick'), $('#toast').textContent]).toEqual([['pick'], false, 'На карте больше нечего собирать'])
    // With a new one he goes back for it, however far that is.
    s.bag[0] = { k: 'pick', n: 1, w: 90 }
    g.setAuto(true)
    expect(run(60, () => !g.auto)).not.toBeNull()
    expect(lying()).toEqual([])
    s.bag.splice(0, bag.length, ...bag); s.chest.splice(0, chest.length, ...chest)
    s.zone = zone
    g.load()
  })

  // The yard without anything that could be in the way, and somebody in it.
  const field = () => { stage(); s.gear.weapon = { k: 'axe', n: 1, w: 999 }; g.world.objects.filter((o: any) => o.node || o.loot || o.t === 'wreck').forEach((o: any) => { g.world.objects.splice(g.world.objects.indexOf(o), 1); o.g.removeFromParent() }) }
  const warned = () => [...document.querySelectorAll('#floats .warn')].map((e) => e.textContent)

  it('takes one who knows nothing of him from behind, without a scratch, and goes on upright', () => {
    field()
    const f = g.spawn('walker', s.x + 5, s.z, { guard: true })
    // He looks aside, so he has to go around him first.
    Object.assign(f, { dir: -2.4, look2: -2.4, think: 99 })
    g.setAuto(true)
    const t = run(20, () => !g.foes.includes(f))
    expect([t !== null, s.hp, g.corpses.at(-1)?.name]).toEqual([true, 100, 'Зомби'])
    expect(s.gear.weapon.w).toBe(999)
    run(0.5)
    expect($('#sneak').classList.contains('on')).toBe(false)
  })

  it('steps back from the blows of a single one, and hands over in time when there are too many for an axe', () => {
    field()
    const one = g.spawn('walker', s.x + 3, s.z, { alert: true })
    g.setAuto(true)
    expect(run(25, () => !g.foes.includes(one))).not.toBeNull()
    expect(s.hp).toBeGreaterThan(60)
    field()
    document.querySelectorAll('#floats > *').forEach((e) => e.remove())
    for (const z of [-1.5, 0, 1.5]) g.spawn('walker', s.x + 6, s.z + z, { alert: true })
    g.setAuto(true)
    run(1)
    // None of them has reached him yet.
    expect([g.auto, s.hp, warned()]).toEqual([false, 100, ['Слишком опасно: дальше сами']])
    // With a machete he takes them on.
    field()
    s.gear.weapon = { k: 'machete', n: 1, w: 999 }
    const all = [-1.5, 0, 1.5].map((z) => g.spawn('walker', s.x + 4, s.z + z, { alert: true }))
    g.setAuto(true)
    expect(run(25, () => !all.some((f) => g.foes.includes(f)))).not.toBeNull()
    expect([g.auto, s.hp > 50]).toEqual([true, true])
  })

  it('leaves alone what lies beside a strong one', () => {
    g.load()
    const far = g.world.objects.find((o: any) => o.node?.tool === 'axe')
    field()
    g.world.objects.push(far)
    g.scene.add(far.g)
    const o = { x: far.x, z: far.z }, f = g.spawn('heavy', o.x + 1.2, o.z + 1.2, { guard: true })
    Object.assign(f, { think: 99 })
    g.setAuto(true)
    run(3)
    expect([g.auto, f.alert]).toEqual([false, false])
  })
})
