import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { FOES, ITEMS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { OWN, TOLD } from '../../sever/kinds.js'
// @ts-ignore: plain JS game module
import { HUES } from '../../sever/brood.js'
// @ts-ignore: plain JS game module
import { infected } from '../../sever/models.js'
// @ts-ignore: plain JS game module
import { inView } from '../../sever/lurk.js'
// @ts-ignore: plain JS game module
import { recruits } from '../../sever/kinds.js'
// @ts-ignore: plain JS game module
import { WILD } from '../../sever/crowd.js'
// @ts-ignore: plain JS game module
import { LEAP } from '../../sever/chase.js'
// @ts-ignore: plain JS game module
import { BITE, ROADS, RUNS, RUN, feelOf, startRun, stepRun } from '../../sever/roads.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// The real game without a picture, as in severPlay.test.ts: a robot presses the keys and moves the clock.
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
  HTMLCanvasElement.prototype.toDataURL = () => 'data:,'
  Element.prototype.setPointerCapture = () => {}
  Object.assign(globalThis, { Path2D: class {} })
  // The picture of an iPhone.
  Object.assign(window, { innerWidth: 844, innerHeight: 390 })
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
// The house is drawn with pictures from a file, and nobody loads them here.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))

// @ts-ignore: plain JS game module
import { START, sync } from '../../sever/estate.js'

let g: any, s: any
const DT = 1 / 60, D = Math.hypot, near = (o: any, q: any = s) => D(o.x - q.x, o.z - q.z)
const run = (seconds: number, each?: () => unknown, dt = DT) => { for (let t = 0; t < seconds - 1e-9; t += dt) { g.update(dt); if (each?.()) return t + dt } return null }
let now = 1000
const press = (code: string, type = 'keydown') => { const e = new KeyboardEvent(type, { code }); Object.defineProperty(e, 'timeStamp', { value: now }); window.dispatchEvent(e) }
const roll = (...keys: string[]) => { keys.forEach((k) => press(k)); press('KeyX'); now += 150; press('KeyX'); now += 5000; keys.forEach((k) => press(k, 'keyup')) }
const empty = () => { g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()) }
const words = () => [...document.querySelectorAll('#floats span')].map((e) => e.textContent)
// A clean stage in the yard, with nothing on it for eight metres around.
function stage(o = {}) {
  if (g.panel.mode) g.panel.close(true)
  empty()
  for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyQ']) press(k, 'keyup')
  Object.assign(s, { x: -9, z: -2, hp: 100, food: 100, water: 100, step: 99, wave: 0, raid: null, buff: null, skills: { roll: 1 }, follow: null, built: [], hordes: 0 }, o)
  Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'call:lodge': 1, 'call:adit': 1, call: 1, 'once:smoke': 1, 'open:chest': 1 })
  for (const k of Object.keys(TOLD)) s.count['met:' + k] = 1
  s.gear = { weapon: null, gun: null, knife: null, back: null, quick: null, head: null, body: null, legs: null, feet: null }
  for (const v of [...g.world.objects]) if (D(v.x - s.x, v.z - s.z) < 9 || v.built) { g.world.objects.splice(g.world.objects.indexOf(v), 1); v.g.removeFromParent() }
  g.world.changed()
  g.setSneak(false)
  g.setAuto(false)
  g.face(Math.PI / 2)
  g.kinds.clear()
  run(1)
  Object.assign(s, { hp: 100, food: 100, water: 100 }, o)
}
// The house at these levels. Nobody but who is told to be there.
function home(levels: object = {}) {
  s.estate = { ...START, ...levels }
  s.built = []
  sync(s)
  g.load()
  empty()
  Object.assign(s, { hp: 100 })
}
const armed = (k: string) => { s.gear.weapon = { k, n: 1, w: 999 } }
// Somebody at so many metres to the right of him, or anywhere else.
const meet = (kind: string, x = 5, z = 0, o = {}) => g.spawn(kind, s.x + x, s.z + z, { alert: true, id: kind + Math.random(), ...o })
const does = (f: any, what: string, most = 9) => { const t = run(most, () => f.do === what); expect(f.do, f.kind).toBe(what); return t }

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

describe('Sever kinds of zombies', () => {
  const kinds = Object.keys(OWN)

  it('each has numbers, a colour, a word about it and a body of one mesh', () => {
    for (const k of kinds) {
      expect(FOES[k], k).toBeTruthy()
      expect(TOLD[k]?.length, k).toBe(2)
      expect(FOES[k].hue, k).toBe('#' + HUES[k].toString(16).padStart(6, '0'))
      expect(TOLD[k].join(' ')).not.toMatch(/[—–]/)
      let meshes = 0, corners = 0
      infected(k).g.traverse((o: any) => { if (o.isMesh) { meshes++; corners += o.geometry.attributes.position.count } })
      let plain = 0
      infected('walker').g.traverse((o: any) => { if (o.isMesh) plain += o.geometry.attributes.position.count })
      expect(meshes, k).toBe(1)
      expect(corners, k).toBeLessThan(plain * 2)
    }
    expect(new Set(kinds.map((k) => HUES[k])).size).toBe(kinds.length)
  })

  it('tells his name and one tip when he is seen for the first time, and never again', () => {
    delete s.count['met:leaper']
    meet('leaper', 6)
    run(0.2)
    g.animate(DT)
    const line = document.getElementById('kin')!, plate = document.querySelector<HTMLElement>('#floats .kin')!
    expect([line.hidden, plate.hidden, plate.textContent, s.count['met:leaper'], g.panel.mode]).toEqual([false, false, 'Прыгун', 1, null])
    expect(line.textContent).toMatch(/^Прыгун.*Шаг вбок/)
    s.hp = 1e4
    run(8)
    expect([line.hidden, plate.hidden]).toEqual([true, true])
    stage()
    meet('leaper', 6)
    run(1)
    expect(line.hidden).toBe(true)
  })
})

describe('Прыгун', () => {
  const K = OWN.leaper

  it('circles, shows his line for 0.6 seconds and leaps five metres along it', () => {
    const f = meet('leaper', 5.5)
    let least = 99, most = 0
    f.rest = 2.5
    run(2, () => { expect([f.act, f.aim || 0]).toEqual([0, 0]); least = Math.min(least, near(f)); most = Math.max(most, near(f)) })
    expect(least).toBeGreaterThan(3)
    expect(most).toBeLessThan(7)
    expect(s.hp).toBe(100)
    does(f, 'coil')
    const at = { x: f.x, z: f.z }
    let sign = 0
    run(2, () => { sign += DT; return f.do === 'leap' })
    expect(sign).toBeCloseTo(K.coil, 1)
    expect(D(f.x - at.x, f.z - at.z)).toBeLessThan(0.05)
    // The hero has stepped aside: nothing stops him.
    s.x = -9; s.z = 9
    run(1, () => f.do === 'lie')
    expect(D(f.x - at.x, f.z - at.z)).toBeGreaterThan(K.way - 0.4)
    expect(D(f.x - at.x, f.z - at.z)).toBeLessThan(K.way + 0.1)
  })

  it('takes 22 from the one who stands there and makes him stagger', () => {
    const f = meet('leaper', 4.5)
    Object.assign(f, { rest: 0, dir: -Math.PI / 2 })
    does(f, 'coil')
    run(2, () => s.hp < 100)
    expect(s.hp).toBe(78)
    const at = { x: s.x, z: s.z }
    press('KeyD')
    run(0.4)
    expect(near(s, at)).toBeLessThan(4.5 * 0.4 * 0.5)
    run(1)
    press('KeyD', 'keyup')
    expect(near(s, at)).toBeGreaterThan(3)
  })

  it('misses the one who rolls across the line, lies there and takes double', () => {
    armed('bat')
    for (const key of ['KeyW', 'KeyS']) for (const late of [0.3, 0.42]) {
      stage()
      armed('bat')
      const f = meet('leaper', 3.2, -3.2)
      f.rest = 0
      does(f, 'coil')
      run(late)
      roll(key)
      does(f, 'lie', 2)
      expect(s.hp, key + late).toBe(100)
      const hp = f.hp, lies = run(3, () => f.do !== 'lie')
      expect(lies).toBeCloseTo(K.lie, 1)
      expect(f.hp).toBe(hp)
    }
    // Struck while he lies there, and struck while he stands.
    const blow = (what: string) => {
      stage()
      armed('bat')
      const f = meet('leaper', 1.2)
      Object.assign(f, { rest: 9, hp: 500 })
      if (what) Object.assign(f, { do: what, n: 0, u: 0, long: 1.4 })
      g.face(Math.PI / 2)
      // With the same dice for both.
      const dice = vi.spyOn(Math, 'random').mockReturnValue(0.5)
      g.attack()
      run(0.5)
      dice.mockRestore()
      return 500 - f.hp
    }
    const stands = blow(''), lies = blow('lie')
    expect(stands).toBeGreaterThan(ITEMS.bat.dmg * 0.75)
    expect(lies).toBeGreaterThan(stands * 1.65)
  })

  it('has to begin again when he is hit, and a wall stops him', () => {
    armed('spear')
    const f = meet('leaper', 2.3)
    // He looks at the hero already, so he does not go round him first.
    Object.assign(f, { hp: 500, rest: 0, dir: -Math.PI / 2 })
    expect(does(f, 'coil')).toBeLessThan(0.1)
    g.face(Math.PI / 2)
    g.attack()
    run(0.45)
    expect(f.hp).toBeLessThan(500)
    expect(f.do).not.toBe('leap')
    expect(s.hp).toBe(100)
    // A wall between them.
    stage()
    const w = meet('leaper', 4.6)
    Object.assign(w, { rest: 0, dir: -Math.PI / 2 })
    does(w, 'coil')
    const b = { t: 'wall', x: s.x + 2.4, z: s.z, rot: Math.PI / 2, grade: 0, hp: 60 }
    s.built.push(b)
    g.world.add('wall', b.x, b.z, b.rot, { built: b })
    g.world.changed()
    does(w, 'lie', 2)
    expect([s.hp, w.x > b.x, w.long > K.lie]).toEqual([100, true, true])
  })
})

describe('Бурдюк', () => {
  const K = OWN.bloater

  it('bursts a moment after the last blow, takes 32 from the hero and 60 from everybody around', () => {
    const f = meet('bloater', 1.8), beside = meet('walker', 3.4, 0.6), big = meet('brute', 3.2, -0.8), away = meet('walker', 5.5)
    for (const o of [beside, big, away]) o.stun = 9
    f.stun = 9
    const hp = big.hp
    f.hp = 0
    g.hit(f)
    expect([g.foes.includes(f), f.do, s.hp]).toEqual([true, 'swell', 100])
    const t = run(2, () => !g.foes.includes(f))
    expect(t).toBeCloseTo(K.fuse, 1)
    expect(s.hp).toBe(100 - K.hurt)
    expect(g.foes.includes(beside)).toBe(false)
    expect(hp - big.hp).toBeGreaterThan(50)
    expect(hp - big.hp).toBeLessThan(70)
    expect(away.hp).toBe(FOES.walker.hp)
    // He is a dead one like all others now, with pockets that can be looked through. What is in them, if anything: severPockets.
    expect(g.corpses.some((c: any) => c.name === 'Бурдюк' && Array.isArray(c.store.list))).toBe(true)
  })

  it('does nothing to the one who rolls away after the last blow', () => {
    for (const late of [0.15, 0.35, 0.5]) {
      stage()
      const f = meet('bloater', 1.8)
      f.hp = 0
      g.hit(f)
      run(late)
      roll('KeyA')
      run(1.2)
      expect([s.hp, g.foes.includes(f)], String(late)).toEqual([100, false])
    }
  })

  it('swells and bursts when he has reached the hero', () => {
    const f = meet('bloater', 2.6)
    const t = does(f, 'swell')
    expect(t).toBeGreaterThan(0.6)
    expect(near(f)).toBeLessThan(K.reach + 0.05)
    expect(run(2, () => !g.foes.includes(f))).toBeCloseTo(K.swell, 1)
    expect(s.hp).toBe(68)
  })

  it('sets off the next one, and that the next', () => {
    const all = [0, 1, 2].map((i) => meet('bloater', 4 + i * 2, 0)), when: number[] = []
    for (const f of all) f.stun = 9
    all[0].hp = 0
    g.hit(all[0])
    let t = 0
    run(3, () => { t += DT; all.forEach((f, i) => { if (!g.foes.includes(f) && when[i] === undefined) when[i] = t }); return when.length === 3 && when.every(Boolean) })
    expect(when.length).toBe(3)
    expect(when[1] - when[0]).toBeCloseTo(K.chain, 1)
    expect(when[2] - when[1]).toBeCloseTo(K.chain, 1)
    expect(s.hp).toBe(100)
  })

  it('takes forty from the walls beside him and half as much from whoever is with the hero', () => {
    const b = { t: 'wall', x: s.x + 5, z: s.z + 0.8, rot: 0, grade: 1, hp: 100 }, far = { t: 'wall', x: s.x + 5, z: s.z + 4, rot: 0, grade: 1, hp: 100 }
    for (const w of [b, far]) { s.built.push(w); g.world.add('wall', w.x, w.z, 0, { built: w }) }
    g.world.changed()
    const lost: number[] = []
    g.kinds.hurtAround(s.x + 5, s.z, K.wide, K.hurt, { foes: K.crowd, walls: K.wall })
    expect([Math.round(b.hp), far.hp, s.hp]).toEqual([60, 100, 100])
    s.follow = { k: 'gunsmith', hp: 100, left: 0, met: 1, go: 1, x: s.x + 6, z: s.z }
    g.load()
    stage({ follow: s.follow })
    Object.assign(g.mate, { x: s.x + 5.5, z: s.z })
    g.kinds.hurtAround(s.x + 5, s.z, K.wide, K.hurt)
    lost.push(100 - s.follow.hp)
    // He covers himself, so a little less than half of what the hero gets.
    expect(lost[0]).toBeGreaterThan(10)
    expect(lost[0]).toBeLessThanOrEqual(K.hurt / 2)
    s.follow = null
    g.load()
  })
})

describe('Плевун', () => {
  const K = OWN.spitter

  it('spits to where the hero stands: twelve at once, and a puddle that burns five a second for four seconds', () => {
    const f = meet('spitter', 7)
    does(f, 'spit')
    expect(near(f)).toBeGreaterThan(K.near - 0.5)
    expect(near(f)).toBeLessThan(K.far)
    // The ring follows him at first, then it stays.
    run(K.bend - 0.1)
    const ring = { ...f.aimed }
    expect(near(ring)).toBeLessThan(0.1)
    f.rest = 99
    run(2, () => s.hp < 100)
    expect(s.hp).toBe(100 - K.hurt)
    expect(g.kinds.puddles.length).toBe(1)
    f.stun = 99
    let burns = 0, was = s.hp
    const t = run(6, () => { if (s.hp < was) { burns++; expect(was - s.hp).toBe(K.burn) } was = s.hp; return !g.kinds.puddles.length })
    expect(t).toBeCloseTo(K.lasts, 1)
    expect(burns).toBeGreaterThanOrEqual(5)
    expect((burns * K.burn) / K.lasts).toBeLessThan(5.6)
    run(1)
    expect(s.hp).toBe(was)
  })

  it('misses the one who steps out of the ring or rolls, and is harmless close up', () => {
    for (const how of ['step', 'roll']) {
      stage()
      const f = meet('spitter', 6.5)
      does(f, 'spit')
      run(0.5)
      if (how === 'step') { press('KeyW'); run(0.4); press('KeyW', 'keyup') } else roll('KeyW')
      f.rest = 99
      run(1.2)
      expect([s.hp, g.kinds.puddles.length], how).toEqual([100, 1])
      expect(near(g.kinds.puddles[0])).toBeGreaterThan(K.wide)
    }
    // Somebody who runs straight at him runs into it.
    stage()
    const f = meet('spitter', 6.8)
    does(f, 'spit')
    press('Space')
    run(1.6, () => s.hp < 100)
    press('Space', 'keyup')
    expect(s.hp).toBe(100 - K.hurt)
    stage()
    const q = meet('spitter', 1)
    q.rest = 99
    run(3, () => s.hp < 100)
    expect(s.hp).toBe(95)
  })

  it('goes backwards before him, slower than he runs, and over a wall he spits at both', () => {
    const f = meet('spitter', 4)
    f.rest = 99
    run(1)
    expect(near(f)).toBeGreaterThan(5)
    expect(near(f)).toBeLessThan(4 + 4.5)
    // He stands close behind his fence, the other one comes from outside.
    stage()
    home({ house: 1, fence: 1 })
    const b = s.built.find((v: any) => v.mod === 'fence' && v.x < -18), full = b.hp
    Object.assign(s, { x: b.x + 0.7, z: b.z, hp: 100 })
    const q = meet('spitter', -3.2)
    does(q, 'spit')
    q.rest = 99
    run(1.4)
    q.stun = 99
    expect([Math.round(full - b.hp), s.hp <= 100 - K.hurt]).toEqual([6, true])
    home()
  })

  it('does not get at a hero behind the wall of his old house, and neither does a burst or a puddle outside', () => {
    stage()
    // The hall, with its south wall between the two of them.
    home({ house: 1 })
    const X = -0.85
    Object.assign(s, { x: X, z: -7, l: 0, hp: 100 })
    expect([g.world.inHouse(X, -7), g.world.inHouse(X, -1)]).toEqual([true, false])
    const f = g.spawn('spitter', X, -1, { alert: true })
    run(8, () => { Object.assign(f, { x: X, z: -1, alert: true, wait: 0 }); Object.assign(s, { x: X, z: -7 }) })
    expect(s.hp).toBe(100)
    // Right behind the wall, nearer than the burst reaches.
    const inside = { x: X, z: -4.6 }, out = { x: X, z: -3.4 }
    expect([g.world.inHouse(inside.x, inside.z), g.world.inHouse(out.x, out.z), !!g.world.between({ ...inside, l: 0 }, { ...out, l: 0 })]).toEqual([true, false, true])
    empty()
    Object.assign(s, inside)
    expect(g.kinds.hurtAround(out.x, out.z, OWN.bloater.wide, OWN.bloater.hurt)).toBe(false)
    expect(s.hp).toBe(100)
    // Without a wall between them it does.
    Object.assign(s, { x: out.x + 1, z: out.z + 1 })
    g.kinds.hurtAround(out.x, out.z, OWN.bloater.wide, OWN.bloater.hurt)
    expect(s.hp).toBeLessThan(100)
    home()
  })

  it('never spits from where the hero cannot see him', () => {
    // Below him the picture of a phone ends after four metres.
    for (const [x, z] of [[4.1, 5.6], [-4, -5.6], [2.6, 4.6]]) {
      stage()
      const f = meet('spitter', x, z)
      does(f, 'spit')
      expect(inView(f.x - s.x, f.z - s.z, innerWidth / innerHeight), [x, z].join()).toBe(true)
    }
  })
})

describe('Крикун', () => {
  const K = OWN.screamer
  const far = (n: number) => { const o = meet('walker', -n, 0, { alert: false }); Object.assign(o, { think: 99, goal: null }); return o }

  it('takes breath for 1.5 seconds, then everybody around comes and is a third faster', () => {
    const f = meet('screamer', 6), a = far(9.5), b = far(8)
    b.z += 3
    does(f, 'breath')
    expect([a.alert, b.alert]).toEqual([false, false])
    const t = run(3, () => f.do === 'scream')
    expect(t).toBeCloseTo(K.breath, 1)
    expect([a.alert, b.alert]).toEqual([true, true])
    const x = a.x, z = a.z
    run(1.5)
    expect(D(a.x - x, a.z - z) / 1.5).toBeGreaterThan(FOES.walker.speed * 1.2)
    empty()
    // After a while it is over.
    const c = meet('walker', 9)
    c.haste = 0.5
    run(0.6)
    const at = c.x
    run(1)
    expect(Math.abs(c.x - at)).toBeLessThan(FOES.walker.speed * 1.05)
  })

  it('hits nobody, and screams again only after twelve seconds', () => {
    const f = meet('screamer', 5), when: number[] = []
    let t = 0, was = ''
    run(20, () => { t += DT; if (f.do === 'scream' && was !== 'scream') when.push(t); was = f.do })
    expect(s.hp).toBe(100)
    expect(when.length).toBe(2)
    expect(when[1] - when[0]).toBeGreaterThan(K.again)
    expect(when[1] - when[0]).toBeLessThan(K.again + K.cry + K.breath + 0.6)
  })

  it('loses his breath with every hit', () => {
    armed('spear')
    const f = meet('screamer', 2.4), a = far(9)
    f.hp = 500
    does(f, 'breath')
    run(0.6)
    g.face(Math.PI / 2)
    g.attack()
    run(0.5)
    expect([f.hp < 500, f.do, a.alert]).toEqual([true, '', false])
    expect(words().join()).toContain('Не крикнет')
    let t = 0
    run(9, () => { t += DT; return f.do === 'breath' })
    expect(t).toBeGreaterThan(K.choke - 0.6)
  })
})

describe('Щитоносец', () => {
  const K = OWN.riot
  // He stands there and looks at the hero, or away from him.
  const face = (away = false) => { const f = meet('riot', 1.5); f.dir = f.face = away ? Math.PI / 2 : -Math.PI / 2; f.wait = 9; g.face(Math.PI / 2); return f }
  const blow = (f: any) => { const hp = f.hp; f.wait = 9; g.attack(); run(0.8); return hp - f.hp }

  it('feels nothing from the front and twice as much in the back', () => {
    armed('machete')
    const f = face()
    expect(blow(f)).toBe(0)
    expect(words()).toContain('Щит')
    stage()
    armed('machete')
    const b = face(true)
    b.stun = 9
    const hp = b.hp
    g.attack()
    run(0.4)
    expect(hp - b.hp).toBeGreaterThan(ITEMS.machete.dmg * 2 * 0.9)
    expect(words()).toContain('×2')
    // A bullet as well.
    stage()
    s.gear.gun = { k: 'pistol', n: 1, w: 50 }
    s.skills = { shoot: 10 }
    const p = meet('riot', 4)
    p.dir = p.face = -Math.PI / 2
    for (let i = 0; i < 4; i++) { g.fire(); run(0.45) }
    expect(p.hp).toBe(FOES.riot.hp)
  })

  it('is always hurt in whole points, whatever the special ones make of a blow', () => {
    stage()
    for (const kind of ['burner', 'tug', 'commandant']) {
      const f = g.spawn(kind, s.x + 2.5, s.z, { alert: true })
      for (const dir of [0, 1.6, 3.1, 4.7]) for (const n of [1, 13, 17, 34]) { f.dir = f.face = dir; const v = g.kinds.takes(f, n, 'axe', false, s); expect(Number.isInteger(v ?? 0) && (v ?? 1) !== 0, kind + ' ' + n + ' ' + v).toBe(true) }
      empty()
    }
  })

  it('the one with the tug: in the mud a blade counts more than a shot, on the concrete neither does', () => {
    stage()
    const f = g.spawn('tug', s.x + 2.5, s.z, { alert: true })
    Object.assign(f, { do: 'stuck', dir: 0 })
    const [blade, shot] = [g.kinds.takes(f, 20, 'machete', false, s), g.kinds.takes(f, 20, 'pistol', false, s)]
    expect([blade, shot]).toEqual([40, 30])
    // From the front, on firm ground.
    Object.assign(f, { do: '', dir: Math.atan2(s.x - f.x, s.z - f.z) })
    expect([g.kinds.takes(f, 20, 'machete', false, s), g.kinds.takes(f, 20, 'pistol', false, s)]).toEqual([4, 4])
    empty()
  })

  it('is covered against whoever strikes, not only against the hero', () => {
    const f = face(), mate = { x: f.x + 1.4, z: f.z, l: 0 }
    expect([g.kinds.takes(f, 20, 'axe', false, mate), g.kinds.takes(f, 20, 'axe', false, s), f.shield]).toEqual([40, undefined, 2])
  })

  it('comes round slowly: who gets past him has a second for his back', () => {
    const f = face()
    s.x += 3
    const behind = () => Math.cos(Math.atan2(s.x - f.x, s.z - f.z) - f.dir)
    run(0.5)
    expect(behind()).toBeLessThan(K.back)
    run(1.6)
    expect(behind()).toBeGreaterThan(0.7)
    expect(s.hp).toBe(100)
  })

  it('pushes the hero one and a half metres back for ten', () => {
    const f = face()
    f.wait = 0
    const from = near(f), x = s.x
    run(4, () => s.hp < 100)
    expect(s.hp).toBe(90)
    run(0.3)
    expect(x - s.x).toBeGreaterThan(1.2)
    expect(x - s.x).toBeLessThan(1.7)
    expect(near(f)).toBeGreaterThan(from)
  })

  it('loses the shield to three heavy blows, to the shotgun at once and to the chainsaw', () => {
    armed('crowbar')
    const f = face()
    for (let i = 0; i < 3; i++) { expect(f.bare, 'blow ' + i).toBeFalsy(); f.dir = f.face = -Math.PI / 2; s.x = f.x - 1.5; s.z = f.z; expect(blow(f)).toBe(0) }
    expect([f.bare, words().includes('Щит сломан')]).toEqual([true, true])
    s.x = f.x - 1.5; s.z = f.z
    expect(blow(f)).toBeGreaterThan(ITEMS.crowbar.dmg * 0.8)
    stage()
    s.gear.gun = { k: 'shotgun', n: 1, w: 20 }
    s.skills = { shoot: 10 }
    const b = face()
    b.x = s.x + 3
    g.fire()
    run(0.1)
    expect(b.bare).toBe(true)
    stage()
    armed('chainsaw')
    const c = face()
    press('Space')
    run(5, () => { c.dir = c.face = -Math.PI / 2; c.x = s.x + 1.4; c.z = s.z; c.wait = 9; return c.bare })
    press('Space', 'keyup')
    expect(c.bare).toBe(true)
  })

  it('stands in the way of whoever walks, but not of whoever rolls', () => {
    const f = face()
    f.stun = 99
    // To the right of the screen is not quite to the right in the world.
    Object.assign(f, { x: s.x + 1.4 * Math.cos(0.62), z: s.z - 1.4 * Math.sin(0.62) })
    f.dir = Math.atan2(s.x - f.x, s.z - f.z)
    const from = { x: s.x, z: s.z }
    press('KeyD')
    run(0.5, () => { expect(near(f)).toBeGreaterThan(K.room - 0.12) })
    press('KeyD', 'keyup')
    Object.assign(s, from)
    roll('KeyD')
    run(0.5)
    expect(near(s, from)).toBeGreaterThan(2.5)
    expect(Math.cos(Math.atan2(s.x - f.x, s.z - f.z) - f.dir)).toBeLessThan(0)
  })
})

describe('Слухач', () => {
  const quiet = (kind: string, x: number, z = 0) => { const f = meet(kind, x, z, { alert: false }); Object.assign(f, { think: 99, goal: null, dir: -Math.PI / 2 }); return f }

  it('does not see: who stands or crouches before his nose is not there for him', () => {
    const f = quiet('listener', 2)
    run(3)
    expect([f.alert, s.hp]).toEqual([false, 100])
    g.setSneak(true)
    press('KeyA'); run(1); press('KeyA', 'keyup')
    expect(f.alert).toBe(false)
    // Anybody with eyes would have him by now.
    stage()
    const w = quiet('walker', 2)
    run(1)
    expect(w.alert).toBe(true)
  })

  it('hears running from eleven metres and goes to where he has heard it last', () => {
    const f = quiet('listener', 12.6)
    press('KeyW'); run(0.25); press('KeyW', 'keyup')
    expect(f.alert).toBe(false)
    stage()
    const q = quiet('listener', 9)
    press('KeyW'); run(0.4); press('KeyW', 'keyup')
    expect(q.alert).toBe(true)
    // From here on he is quiet, and somewhere else.
    run(0.3)
    const heard = { ...q.ear }
    g.setSneak(true)
    s.x -= 5; s.z += 3
    run(2.6)
    expect(near(q, heard)).toBeLessThan(1.3)
    expect(s.hp).toBe(100)
    const t = run(4, () => !q.alert)
    expect(t).not.toBeNull()
  })

  it('hears a shot from everywhere, and strikes hard', () => {
    s.gear.gun = { k: 'pistol', n: 1, w: 50 }
    const f = quiet('listener', 13, 7)
    meet('walker', 5)
    g.fire()
    run(0.1)
    expect(f.alert).toBe(true)
    stage()
    const q = meet('listener', 3)
    // As long as he hears him he does what all of them do.
    run(5, () => { q.since = 0; return s.hp < 100 })
    expect(100 - s.hp).toBe(FOES.listener.hit)
    expect(q.alert).toBe(true)
  })

  it('loses a third to a stab in the back, and as long as he reels there is time for more', () => {
    armed('machete')
    const f = quiet('listener', 1.6)
    f.dir = Math.PI / 2
    g.setSneak(true)
    g.face(Math.PI / 2)
    g.attack()
    run(0.45)
    expect(FOES.listener.hp - f.hp).toBe(Math.ceil(FOES.listener.hp / 3))
    expect(f.stun).toBeGreaterThan(0.5)
    const hp = f.hp
    press('Space')
    run(0.95)
    press('Space', 'keyup')
    expect([hp - f.hp > ITEMS.machete.dmg * 0.9, s.hp]).toEqual([true, 100])
  })
})

describe('Where the new kinds live', () => {
  const wild = Object.keys(OWN), of = (list: any[]) => list.filter((f) => wild.includes(f.kind)).map((f) => f.kind).sort()

  it('one after the other, and in the place of an ordinary one each time', () => {
    const live: Record<number, string[]> = {}, all: number[] = []
    for (const zone of [0, 1, 2, 3]) {
      Object.assign(s, { zone, x: 0, z: 0, follow: null, folk: {}, dead: [] })
      g.load()
      live[zone] = of(g.world.spawns)
      all.push(g.world.spawns.filter((f: any) => !f.guard && !FOES[f.kind].animal).length)
      // Nobody of them near those who wait to be got out.
      for (const o of g.world.objects.filter((v: any) => v.who)) for (const f of g.world.spawns) if (wild.includes(f.kind)) expect(D(f.x - o.x, f.z - o.z), f.kind).toBeGreaterThan(9)
    }
    expect(live).toEqual({ 0: [], 1: [], 2: ['spitter'], 3: ['bloater', 'bloater'] })
    // In the mine the three who stood around the wheels and the three before the gallery are gone, one more walks about instead.
    expect(all.slice(2)).toEqual([9, 9])
    s.zone = 0
    g.load()
  })

  it('come with the horde from the second one on, and the horde stays as large as it was', () => {
    const slots = (lv: number, wave: number) => Array.from({ length: Math.min(34, 6 + lv * 3 + wave * 3) }, (_, i) => (i % 5 === 4 && (lv || wave > 1) ? 'heavy' : i % 3 === 2 ? 'runner' : 'walker'))
    const who = (lv: number) => [1, 2, 3].map((w) => { const team = slots(lv, w); for (const [, k] of recruits(lv, w)) expect(FOES[k]).toBeTruthy(); return recruits(lv, w).filter(([i]: any) => team[i] === 'walker').map(([, k]: any) => k).sort() })
    expect(who(0)).toEqual([[], [], []])
    expect(who(1)).toEqual([['bloater'], ['bloater'], ['bloater', 'bloater']])
    expect(new Set(who(2).flat())).toEqual(new Set(['bloater', 'leaper', 'spitter']))
    expect(new Set(who(3).flat())).toEqual(new Set(['bloater', 'leaper', 'spitter', 'screamer']))
    // Most of them are still the ones he knows.
    for (const lv of [1, 2, 3, 6]) for (const w of [1, 2, 3]) expect(who(lv)[w - 1].length / slots(lv, w).length).toBeLessThan(0.42)
    stage({ hordes: 1 })
    g.startRaid('horde')
    const reserve = g.reserve.map((v: any) => v.k)
    expect([reserve.length, reserve.filter((k: string) => k === 'bloater').length]).toEqual([12, 1])
    Object.assign(s, { wave: 0, raid: null })
    g.reserve.length = 0
  })
})

describe('The new kinds in the run through the fog', () => {
  // The hero alone on a road, with somebody so many metres ahead.
  const alone = (road: any, hero = {}) => { const r = startRun({}, road, false, 3, hero); Object.assign(r, { next: Infinity, foes: [], near: [], things: [] }); return r }
  const add = (r: any, how: string, away: number, x = 0, o = {}): any => { const n = r.foes.length, f = { id: 'f' + n, n, look: 'walker', do: how, x, z: r.m + away, side: 1, vx: 0, state: 'seen', hit: false, aim: null, t: 0, r: RUN.touch, v: 1.5, wake: 1, deaf: true, turn: 0, closes: false, loud: false, close: false, gone: false, least: 9, fell: 0, from: 0, wide: 0, start: 0, ...o }; r.foes.push(f); r.near.push(f); return f }

  it('are met only on roads that come later, and never the one before the other', () => {
    expect(Object.fromEntries(RUNS.map((r: any) => [r.id, r.wild || []]))).toEqual({ bor: [], quarry: ['bloater'], depot: ['bloater'], farm: ['leaper'], hospital: ['leaper', 'bloater'], town: ['leaper', 'bloater'], oak: ['leaper'], deep: ['bloater'], black: [], bunker: [], city: [], air: [] })
    for (const road of RUNS) {
      const seen = new Set<string>()
      // Two of these roads are for an engine now, and there they do not jump: whoever has only his bicycle would still meet them.
      if (['moto', 'car'].includes(road.by)) continue
      for (let seed = 1; seed < 7; seed++) { const r = startRun({}, road, false, seed, { hp: 1e7, max: 1e7, knife: 1e6 }); while (r.state === 'run') stepRun(r, r.held ? { stab: true } : undefined); for (const f of r.foes) if (OWN[f.look]) seen.add(f.look) }
      expect([...seen].sort(), road.id).toEqual([...(road.wild || [])].sort())
      for (const k of road.wild || []) expect(BITE[k]).toBeGreaterThan(30)
    }
  })

  it('somebody leaps from the side to where he will be, and the line shows it before', () => {
    for (const road of [ROADS.oak]) for (const dir of [0, 1, -1]) {
      const r = alone(road), feel = feelOf(road), f = add(r, 'perch', 20, 6, { look: 'leaper' })
      let sign = 0, coil = false
      while (f.state !== 'past' && r.state === 'run' && r.t < 6) {
        const heard = stepRun(r, { dir: coil ? dir : 0 }).map((e: any) => e.t)
        if (heard.includes('coil')) { coil = true; expect(f.line[1]).toBeLessThan(0) }
        if (f.do === 'aim') sign += RUN.step
      }
      expect(sign, road.id).toBeCloseTo(LEAP.sign, 1)
      expect(WILD.sign).toBeGreaterThanOrEqual(0.7)
      expect(r.hp < 100, [road.id, dir, feel.speed].join()).toBe(dir === 0)
    }
  })

  it('one shot from afar takes the bloater and everybody beside him, and too near it costs the hero something', () => {
    const r = alone(ROADS.quarry), f = add(r, 'stand', 12, 0.3, { look: 'bloater' })
    for (const x of [-1.6, 2.2]) add(r, 'stand', 13, x)
    const far = add(r, 'stand', 12.5, 6)
    expect(stepRun(r, { shoot: f.id, armed: 5 }).map((e: any) => e.t)).toEqual(expect.arrayContaining(['shot', 'blast', 'torn']))
    expect([r.killed.length, far.state, r.hp, r.shots]).toEqual([3, 'seen', 100, 1])
    const q = alone(ROADS.quarry), b = add(q, 'stand', 3.5, 0, { look: 'bloater' })
    stepRun(q, { shoot: b.id, armed: 5 })
    expect(q.hp).toBe(100 - Math.round(BITE.bloater * WILD.share))
  })
})

describe('The new kinds and the walls of the house', () => {
  it('whoever only calls or spits comes in like the others when he is the last one of a wave', () => {
    stage({ wave: 1, raid: 'horde', hordes: 4 })
    g.reserve.length = 0
    const f = meet('screamer', 7, 0, { id: 'wave11' }), q = meet('spitter', 7, 2, { id: 'wave12' }), w = meet('walker', 9, 0, { id: 'wave13' })
    w.stun = 99
    run(3)
    expect([near(f) > 5, near(q) > 4]).toEqual([true, true])
    w.hp = 0
    g.hit(w)
    s.hp = 1e5
    for (const o of [f, q]) { const t = run(12, () => near(o) < 1.6); expect(t, o.kind).not.toBeNull() }
    const hp = s.hp
    run(4)
    expect(s.hp).toBeLessThan(hp)
    Object.assign(s, { wave: 0, raid: null })
  })
})
