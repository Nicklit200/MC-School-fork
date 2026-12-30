import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { RING, crowd, fallen, size } from '../../sever/siege.js'
// @ts-ignore: plain JS game module
import { WORDS, signal } from '../../sever/people.js'
// @ts-ignore: plain JS game module
import { FOLK } from '../../sever/data.js'

// Short words are tied to the next one on a plate, and a hyphen holds both parts together, see tie() in bubble.js.
const plain = (t: any) => String(t ?? '').replace(/\u00a0/g, ' ').replace(/\u2011/g, '-')

// The siege of the lodge in the real game, only the renderer is made of paper: see severPlay.test.ts. Who stands where, how
// they beat against it, how they are pulled away, how many are left, and that the man opens the door himself.
const heard = vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
  HTMLCanvasElement.prototype.toDataURL = () => 'data:,'
  Element.prototype.setPointerCapture = () => {}
  Object.assign(globalThis, { Path2D: class {} })
  window.requestAnimationFrame = () => 0
  Object.assign(window, { innerWidth: 844, innerHeight: 390 })
  // A page that is loaded again must not be overwritten by the one before it: nobody saves by the clock here.
  const every = globalThis.setInterval
  globalThis.setInterval = ((fn: () => void, ms: number, ...a: unknown[]) => (ms === 4000 ? 0 : every(fn, ms, ...a))) as never
  return [] as any[][]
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

vi.mock('../../sever/sound.js', async (load) => ({ ...(await load<Record<string, any>>()), play: (...a: any[]) => void heard.push(a) }))

// Somebody walks through half a wood here, a busy machine needs its time for that.
vi.setConfig({ testTimeout: 30000, hookTimeout: 30000 })
const KEY = 'mindcrafti.sever.v2', DT = 1 / 30
let g: any, s: any, pages = 0
const $ = (q: string) => document.querySelector(q) as HTMLElement
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const lodge = () => g.world.objects.find((o: any) => o.t === 'lodge')
const run = (seconds: number, each?: () => unknown) => { for (let t = 0; t < seconds - 1e-9; t += DT) { g.update(DT); if (each?.()) return t + DT } return null }
const alone = () => { g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()) }
const title = () => (g.panel.mode === 'dialog' ? $('.dialog h1').textContent : null)
const before = (dz = 2.4, dx = -0.1) => { const o = lodge(); Object.assign(s, { x: o.x + dx, z: o.z + dz }) }
const crew = () => g.foes.filter((f: any) => f.siege), far = (a: any, b: any = s) => Math.hypot(a.x - b.x, a.z - b.z)
// Everybody in the wood who has nothing to do with the siege goes home.
const others = () => { for (const f of [...g.foes]) if (!f.siege) { g.foes.splice(g.foes.indexOf(f), 1); f.g.removeFromParent() } }
// They see nothing and hear nothing, so that one can look at what they do. on: they are as they were.
const blind = (on = true) => { for (const f of g.foes) { f.own ??= f.spec; f.spec = on ? { ...f.own, sight: 0 } : f.own; if (on) f.alert = false } }
// n of them fall by the hand of the hero, so that everything is counted as usual, and nobody else meanwhile. Afterwards he
// stands where he stood, unless he shall stay beside the last one.
function fell(n: number, stay = false, pick = () => crew()[0]) {
  const { x, z } = s, weapon = s.gear.weapon
  for (let i = 0; i < n; i++) {
    const f = pick(), rest = g.foes.filter((v: any) => v !== f && !v.sleep)
    if (!f) break
    for (const v of rest) v.sleep = true
    for (let q = 0; q < 12 && g.foes.includes(f); q++) {
      f.hp = 1
      for (let a = 0; a < 6.3; a += 0.4) if (!g.world.blocked(f.x + Math.sin(a) * 1.2, f.z + Math.cos(a) * 1.2, 0.3, 'hero')) { Object.assign(s, { x: f.x + Math.sin(a) * 1.2, z: f.z + Math.cos(a) * 1.2 }); g.face(a + Math.PI); break }
      s.gear.weapon = g.make('machete')
      g.attack()
      run(0.4, () => { s.hp = 100; return !g.foes.includes(f) })
    }
    for (const v of rest) Object.assign(v, { sleep: false, rise: 0 })
    expect(g.foes.includes(f)).toBe(false)
  }
  s.gear.weapon = weapon
  if (!stay) Object.assign(s, { x, z })
}
const voice = () => { g.animate(DT); return $('.voice').hidden ? '' : plain($('.voice').textContent) }
const task = () => { run(0.2); return $('#quest').textContent!.replace(/\s+/g, ' ') }

// The page that is gone still has clocks running here. Only the one that is open now may write.
let tag = 0
const write = Storage.prototype.setItem
Storage.prototype.setItem = function (k: string, v: string) { if (k !== KEY || new RegExp('"tag":' + tag + '[,}]').test(v)) write.call(this, k, v) }
async function load(save?: object) {
  vi.resetModules()
  tag = -1
  if (save) write.call(localStorage, KEY, JSON.stringify(save))
  document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
  // @ts-ignore: plain JS game module
  const game = await import('../../sever/game.js')
  await game.ready
  g = (window as any).sever
  s = g.s
  delete s.tag
  s.tag = tag = ++pages
  g.changed()
}
const reload = () => load()
async function travel(i: number) {
  g.travel(i, true)
  for (let n = 0; n < 200 && (s.zone !== i || g.paused); n++) await sleep(10)
  expect(s.zone).toBe(i)
}
// He stands in the wood as somebody who has got as far as chapter six.
async function wood(o: any = {}) {
  if (g.panel.mode) g.panel.close(true)
  if (s.zone) { s.follow = null; g.travel(0, true); for (let n = 0; n < 200 && s.zone; n++) await sleep(10); if (g.panel.mode) g.panel.close(true) }
  // @ts-ignore: plain JS game module
  const { ROADS } = await import('../../sever/roads.js')
  Object.assign(s, { hp: 100, food: 100, water: 100, step: o.step ?? 20, skills: {}, track: 'main', wave: 0, follow: null, folk: {}, cast: { lodge: 'carpenter', adit: 'smelter', cell: 'gunsmith' }, open: {}, dead: [], roads: Object.fromEntries(['bor', 'quarry', 'depot'].map((id) => [id, { v: 1, been: true, dead: ROADS[id].groups.flatMap((v: any) => Array.from({ length: v.n }, (_, i) => v.id + (i + 1))) }])) })
  for (const k of ['out:carpenter', 'once:siege']) delete s.count[k]
  Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'open:chest': 1, 'once:gate': 1, 'once:smoke': 1, 'once:chainsaw': 1, call: 1, 'call:lodge': 1 })
  s.chest.fill(null)
  s.bag = s.bag.map(() => null)
  s.gear = { weapon: g.make('machete'), gun: null, knife: null, back: { k: 'pack', n: 1 }, quick: null, head: null, body: null, legs: null, feet: null }
  for (const [i, k] of (o.tools || ['axe']).entries()) s.bag[i] = g.make(k)
  await travel(1)
}

beforeAll(async () => {
  localStorage.clear()
  await load()
  s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
}, 60000)

describe('Sever siege', () => {
  beforeEach(() => wood(), 20000)

  it('stands deep in the wood, and in every layout there is room for everybody around it: at the walls, on the way around it, and on the way in and out', () => {
    for (let trips = 0; trips < 24; trips++) {
      s.trips = trips
      Object.assign(s, { zone: 1, dead: [] })
      g.load()
      const o = lodge(), w = g.world, start = { x: w.start[0], z: w.start[1] }, end = (list: any[], q: any) => far(list.at(-1), q), out = g.den.site.way.at(-1), step = { x: o.x + out[0], z: o.z + out[1] }, at = 'layout ' + trips
      expect(far(o, start), at).toBeGreaterThan(30)
      expect([o.empty, !!o.open, w.blocked(o.sill.x, o.sill.z, 0.3, 'hero'), w.blocked(step.x, step.z, 0.27, 'hero')], at).toEqual([false, false, false, false])
      expect([end(w.path(start, o.sill), o.sill) < 1, end(w.path(step, start), start) < 1.2], at).toEqual([true, true])
      const list = crowd(s)
      expect([new Set(list.map((q: any) => q.id)).size, crew().length], at).toEqual([list.length, list.length])
      for (const q of [...list, ...crowd({ ...s, step: 99 }), ...crowd({ ...s, step: 99 }, true)]) { const p = { x: o.x + q.x, z: o.z + q.z }; expect([w.blocked(p.x, p.z, 0.27, 'foe'), w.joined(p, o.sill)], at + ' ' + q.id).toEqual([false, true]) }
      for (const [x, z] of RING) expect([w.blocked(o.x + x, o.z + z, 0.27, 'foe'), w.joined({ x: o.x + x, z: o.z + z }, o.sill)], at + ' corner ' + x + ' ' + z).toEqual([false, true])
      for (const v of w.objects) if (/tree|birch|rock/.test(v.t)) expect(Math.hypot(v.x - 11.4, v.z + 8.7), at + ' ' + v.t).toBeGreaterThan(4)
      // Nobody but them walks about there, and no deer grazes beside them.
      for (const f of g.foes) if (!f.siege) expect(far(f, o.sill), at + ' ' + f.id).toBeGreaterThan(8)
    }
  }, 60000)

  it('costs no more draw calls than the nailed up one, and nothing of the boards is left', () => {
    let meshes = 0, corners = 0
    lodge().g.traverse((m: any) => { if (m.isMesh) { meshes++; corners += m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count } })
    expect(meshes).toBeLessThanOrEqual(8)
    expect(corners / 3).toBeLessThan(36000)
    expect(g.den.site.blows).toBeUndefined()
    // free and again are said when he is out, see talk.
    const { free, again, ...words } = WORDS.lodge
    expect(JSON.stringify(words)).not.toMatch(/доск|руби|заколоч|[–—]/i)
  })

  it('they beat against it with both fists, everybody in a rhythm of his own, and some stagger around it', () => {
    others()
    blind()
    before(9)
    const o = lodge(), list = crew(), walls = list.filter((f: any) => f.post.ring === undefined), round = list.filter((f: any) => f.post.ring !== undefined), beats = new Map<any, number>(walls.map((f: any) => [f, 0])), seen = new Map<any, Set<number>>(round.map((f: any) => [f, new Set<number>()]))
    expect([walls.length >= 6, round.length >= 2]).toEqual([true, true])
    heard.length = 0
    let together = 0, moved = 0
    run(30, () => {
      g.animate(DT)
      const up = walls.filter((f: any) => f.beat > 0.42)
      for (const f of up) beats.set(f, beats.get(f)! + 1)
      together = Math.max(together, up.length)
      moved = Math.max(moved, Math.abs(o.g.position.x - o.x) + Math.abs(o.g.position.z - o.z))
      for (const f of round) seen.get(f)!.add(Math.round(Math.atan2(f.x - o.x, f.z - o.z) / 0.8))
    })
    for (const f of walls) {
      expect([f.alert, f.busy, far(f, f.post) < 0.4, Math.cos(f.dir - f.post.look) > 0.9, beats.get(f)! > 20], f.id).toEqual([false, true, true, true, true])
      // He looks at the wall.
      expect(Math.hypot(f.x + Math.sin(f.post.look) * 0.8 - o.x, f.z + Math.cos(f.post.look) * 0.8 - o.z), f.id).toBeLessThan(far(f, o))
    }
    expect(together, 'not in step').toBeLessThan(walls.length)
    for (const f of round) expect(seen.get(f)!.size, f.id + ' goes around it').toBeGreaterThan(4)
    // The house trembles a little and stands where it stood.
    expect([moved > 0.005, moved < 0.12]).toEqual([true, true])
    for (const k of ['slam', 'thump']) expect(heard.filter(([q, v]) => q === k && v > 0 && v <= 1).length, k).toBeGreaterThan(10)
  }, 60000)

  it('can be heard from afar before it is seen: beating from the side where it lies, and a cry for help', () => {
    others()
    blind()
    Object.assign(s, { x: -12, z: 8 })
    heard.length = 0
    run(8, () => { g.animate(DT) })
    const [, v, away, pan] = heard.find(([k]) => k === 'siege')!
    expect([v > 0.1 && v < 0.7, away > 0.3, pan > 0.2, heard.every(([k, w]) => !/slam|thump/.test(k) || w < v)]).toEqual([true, true, true, true])
    expect(s.count['once:siege']).toBeUndefined()
    expect(voice()).toBe('')
    Object.assign(s, { x: 7, z: 5 })
    run(0.2)
    expect([voice(), $('.voice').className]).toEqual([WORDS.lodge.hail, 'voice distant'])
    before(9)
    run(0.2)
    expect([voice(), $('.voice').className, s.count['once:siege']]).toEqual([WORDS.lodge.door[0], 'voice', 1])
    // From now on that is what he is after, until he taps on the list himself.
    expect(s.track).toBe('lodge')
    s.track = 'main'
    run(1)
    expect(s.track).toBe('main')
  }, 60000)

  it('when he sees them for the first time the picture leans over to the lodge for a moment, and he stays in it and can move all the time', () => {
    others()
    blind()
    before(16)
    run(0.5, () => { g.animate(DT) })
    expect(g.den.wide).toBe(1)
    for (const [dx, dz] of [[-6, 6], [4, 8], [-9, 0], [7, -3]]) {
      g.load()
      others()
      blind()
      before(16)
      for (let i = 0; i < 60; i++) g.animate(DT)
      const o = lodge()
      Object.assign(s, { x: o.x + dx, z: o.z + 2.3 + dz })
      if (g.world.blocked(s.x, s.z, 0.3, 'hero')) g.unstick(s)
      let wide = 1
      // He has jumped here, the picture has not.
      run(0.7, () => { blind(); g.animate(DT) })
      run(2.4, () => { blind(); g.animate(DT); wide = Math.max(wide, g.den.wide); const [x, y] = g.project(s.x, 1, s.z); expect([x > 200 && x < 650, y > 60 && y < 320], dx + ' ' + dz + ': ' + Math.round(x) + ' ' + Math.round(y)).toEqual([true, true]) })
      const door = g.project(o.sill.x, 1, o.sill.z)
      expect([wide > 1.2, door[0] > 0 && door[0] < 844, door[1] > 0 && door[1] < 390], dx + ' ' + dz).toEqual([true, true, true])
      run(4, () => { blind(); g.animate(DT) })
      expect(g.den.wide).toBeLessThan(1.01)
    }
  }, 60000)

  it('whoever beats against the wall notices the hero late and can be pulled away alone, the others go on', () => {
    others()
    const o = lodge(), f = crew().find((v: any) => v.post.ring === undefined && Math.cos(v.post.look) > 0.9)!
    // Only those at the walls are there now.
    for (const v of crew()) if (v.post.ring !== undefined) { g.foes.splice(g.foes.indexOf(v), 1); v.g.removeFromParent() }
    run(1.5)
    Object.assign(s, { x: f.x, z: f.z - 4.4 })
    run(1)
    expect(crew().filter((v: any) => v.alert || !v.busy).map((v: any) => [v.id, v.alert, v.busy, +(v.x - o.x).toFixed(2), +(v.z - o.z).toFixed(2), v.post.x - o.x, v.post.z - o.z])).toEqual([])
    Object.assign(s, { x: f.x, z: f.z - 2.9 })
    run(0.5)
    expect(crew().filter((v: any) => v.alert)).toEqual([f])
    // He comes quicker than somebody who strolls through the wood.
    Object.assign(s, { x: f.x + 1, z: f.z - 5 })
    const from = far(f)
    run(1)
    expect(from - far(f)).toBeGreaterThan(1.7)
    // Out there he can be beaten without the others hearing it.
    const others2 = crew().filter((v: any) => v.busy).length
    f.hp = 200
    run(4, () => far(f) < 1.5)
    run(1.4, () => { s.hp = 100; g.attack() })
    expect([f.hp < 200, crew().filter((v: any) => v.busy).length, others2]).toEqual([true, others2, crew().length - 1])
    // If he loses him, he goes back to his place around the house, wherever that is, and beats on.
    Object.assign(s, { x: -18, z: 18 })
    expect(run(40, () => f.busy), 'back at the wall').not.toBeNull()
    expect([far(f, f.post) < 0.4, o.empty]).toEqual([true, false])
  }, 60000)

  it('a blow out of the dark fells one, and only the one beside him turns round', () => {
    others()
    for (const v of crew()) if (v.post.ring !== undefined) { g.foes.splice(g.foes.indexOf(v), 1); v.g.removeFromParent() }
    run(1.5)
    const f = crew().find((v: any) => Math.cos(v.post.look) > 0.9)!
    Object.assign(s, { x: f.x, z: f.z - 1.5 })
    g.setSneak(true)
    run(0.5)
    expect(f.alert).toBe(false)
    g.face(Math.atan2(f.x - s.x, f.z - s.z))
    g.attack()
    run(0.6)
    expect([g.foes.includes(f), crew().filter((v: any) => v.alert).length <= 1]).toEqual([false, true])
    g.setSneak(false)
  })

  it('a shot brings more of them than an arrow', () => {
    const woken = (gun: string) => {
      s.dead = []
      s.zone = 1
      g.load()
      others()
      run(1.5)
      const f = crew().find((v: any) => v.post.ring === undefined && Math.cos(v.post.look) < -0.9)!
      Object.assign(s, { x: f.x - 1, z: f.z + 7.4 })
      s.gear.gun = g.make(gun)
      for (const v of crew()) { v.hp = 500; if (v.post.ring !== undefined) { v.spec = { ...v.spec, sight: 0 }; v.alert = false } }
      g.face(Math.atan2(f.x - s.x, f.z - s.z))
      g.firing = true
      g.fire()
      g.firing = false
      return crew().filter((v: any) => v.alert).length
    }
    const bow = woken('crossbow'), pistol = woken('pistol')
    expect([bow >= 0 && bow <= 3, pistol > bow, pistol >= 3]).toEqual([true, true, true])
    s.gear.gun = null
  }, 60000)

  it('at the door the hand says how many are left, the list of tasks counts them, and nothing can be done with a tool', () => {
    others()
    blind()
    before(9)
    expect(task()).toContain(WORDS.lodge.win + '0/' + size(s))
    before()
    run(0.3)
    expect([g.nearest() === lodge(), $('#tip').textContent, $('#use').classList.contains('on')]).toEqual([true, WORDS.lodge.need + size(s), false])
    g.use(g.nearest())
    expect([g.job, g.den.left]).toEqual([null, size(s)])
    before(9)
    fell(2)
    blind()
    expect(task()).toContain(WORDS.lodge.win + '2/' + size(s))
    before()
    run(0.3)
    expect([$('#tip').textContent, g.den.left, fallen(s)]).toEqual([WORDS.lodge.need + (size(s) - 2), size(s) - 2, 2])
    // Whoever falls here counts for the story as well.
    expect(s.count['kill:1']).toBeGreaterThanOrEqual(2)
  })

  it('when half of them have fallen the others come out of the wood: from behind trees or out of the picture, never near him, a quick one first', async () => {
    // @ts-ignore: plain JS game module
    const { inView } = await import('../../sever/lodge.js')
    others()
    blind()
    before(6)
    const near = crowd(s).length, later = size(s) - near
    fell(Math.ceil(near / 2) - 1)
    blind()
    run(1)
    expect(crew().length).toBe(near - Math.ceil(near / 2) + 1)
    const old = new Set(crew())
    // He stays where he is, for that is the place they keep away from.
    fell(1, true)
    blind()
    run(1.2, () => { blind(); return crew().length >= near - Math.ceil(near / 2) + later })
    const fresh = crew().filter((f: any) => !old.has(f) && +f.id.slice(6) >= near)
    expect([fresh.length, fresh.some((f: any) => f.kind === 'runner'), new Set(fresh.map((f: any) => f.id)).size]).toEqual([later, true, later])
    for (const f of fresh) {
      const tree = g.world.objects.some((o: any) => /tree|birch/.test(o.t) && Math.hypot(o.x - f.x, o.z - f.z) < 2.4)
      expect([far(f) > 7, g.world.blocked(f.x, f.z, 0.25), !inView(f.x - s.x, f.z - s.z, innerWidth / innerHeight) || tree, g.world.joined(f, s), !!f.post], f.id).toEqual([true, false, true, true, true])
    }
    expect(voice()).toBe(WORDS.lodge.door[1])
    // Those who lose the hero find a place at the house: one that has become free, or they go around it.
    before(9)
    blind()
    expect(run(60, () => fresh.every((f: any) => f.busy || (f.post.ring !== undefined && far(f, lodge()) < 6))), 'at the house').not.toBeNull()
  }, 60000)

  it('when the last one has fallen: a breath, a word, the bar slides back, and he opens the door himself', () => {
    others()
    blind()
    before(5)
    while (crew().length) { fell(1); blind(); run(0.1) }
    expect([g.den.left, fallen(s), lodge().open]).toEqual([0, size(s), false])
    others()
    const o = lodge(), said: [number, string][] = []
    heard.length = 0
    let t = 0
    expect(run(6, () => { others(); t += DT; const w = voice(); if (w !== said.at(-1)?.[1]) said.push([t, w]); return g.mate })).not.toBeNull()
    expect(said.map(([, w]) => w)).toContain(WORDS.lodge.door[2])
    expect([t > 2.2, t < 4.2, heard.filter(([k]) => k === 'bar').length, heard.some(([k]) => k === 'break')]).toEqual([true, true, 1, false])
    // He comes out of the house and does not stand beside the hero out of nothing.
    expect([g.mate.k, g.mate.z < o.z + 1.2, Math.abs(g.mate.x - o.x) < 1, o.g.userData.light.visible]).toEqual(['carpenter', true, true, true])
    expect(run(8, () => { others(); g.animate(DT); return g.moment.on })).not.toBeNull()
    expect([g.mate.z > o.z + 1.4, s.follow.k, o.empty]).toEqual([true, 'carpenter', true])
  }, 60000)

  it('it is the same whoever sits in there', () => {
    const all = Object.keys(FOLK)
    for (const k of all) {
      const rest = all.filter((v) => v !== k)
      Object.assign(s, { zone: 1, dead: [], follow: null, cast: { lodge: k, adit: rest[0], cell: rest[1] } })
      delete s.count['out:' + k]
      g.load()
      expect([crew().length, g.den.left], k).toEqual([crowd(s).length, size(s)])
      before(5)
      expect(run(8, () => { alone(); g.animate(DT); return g.mate }), k).not.toBeNull()
      expect([g.mate.k, s.follow.k, s.count['out:' + k]], k).toEqual([k, k, 1])
      delete s.count['out:' + k]
    }
  }, 60000)

  it('is shut and dark with nobody in it or around it, as long as nobody lives with him yet', () => {
    const look = () => { const { door, light, halo } = lodge().g.userData; return [door.rotation.y, light.visible, halo.visible] }
    delete s.count['call:lodge']
    Object.assign(s, { zone: 1, dead: [] })
    g.load()
    const o = lodge()
    Object.assign(s, { x: o.sill.x, z: o.sill.z })
    run(3)
    expect([o.empty, o.still, look(), crew().length, !!o.node, g.nearest()?.t === 'lodge', s.count['once:siege'], s.count['call:lodge']]).toEqual([true, true, [0, false, false], 0, false, false, undefined, undefined])
    // The first one has his tent: on the next trip somebody makes a fire there.
    s.folk = { smelter: { x: 0, z: 0, t: 0 } }
    g.load()
    expect([lodge().empty, !!lodge().still, look(), crew().length > 5]).toEqual([false, false, [0, false, true], true])
  })

  it('waits with it until the hero is near and nobody is after him', () => {
    others()
    blind()
    before(5)
    while (crew().length) { fell(1); blind(); run(0.1) }
    Object.assign(s, { x: -6, z: 6 })
    expect(run(8, () => { others(); return g.mate })).toBeNull()
    expect(task()).toContain(WORDS.lodge.won)
    // Somebody else comes while he stands at the door.
    before(4)
    const f = g.spawn('heavy', s.x + 6, s.z, { alert: true })
    expect(run(5, () => { f.x = s.x + 6; f.z = s.z; f.alert = true; f.act = 0; s.hp = 100; return g.mate })).toBeNull()
    g.foes.splice(g.foes.indexOf(f), 1)
    f.g.removeFromParent()
    expect(run(5, () => { others(); return g.mate })).not.toBeNull()
  }, 60000)

  it('the mark stands at the door, and over the last ones as soon as he is there', () => {
    others()
    blind()
    s.track = 'lodge'
    Object.assign(s, { x: 0, z: 10 })
    expect(g.goal().at).toBe(lodge().sill)
    before(6)
    expect(g.goal().at).toBe(lodge().sill)
    while (g.den.left > 2) { fell(1); blind(); run(1) }
    before(6)
    expect(crew()).toContain(g.goal().at)
    Object.assign(s, { x: 0, z: 10 })
    expect(g.goal().at).toBe(lodge().sill)
  }, 60000)

  it('who is far on in the story finds more of them, with big ones among them, the others none', async () => {
    const kinds = () => crew().map((f: any) => f.kind)
    expect(kinds()).not.toContain('heavy')
    const few = size(s)
    await wood({ step: 99 })
    expect([size(s) > few + 2, kinds().includes('heavy'), size({ ...s, step: 0 })]).toEqual([true, true, few])
  }, 20000)

  it('who finds the lodge before anybody has told him of the smoke has his task from then on', async () => {
    others()
    blind()
    s.step = 10
    delete s.count['call:lodge']
    before(20)
    expect([signal(s, 'lodge'), task().includes(WORDS.lodge.win)]).toEqual([null, false])
    before(8)
    expect(task()).toContain(WORDS.lodge.win + '0/' + size(s))
    expect(s.count['call:lodge']).toBe(1)
  })

  it('automatic mode fights those who come and leaves the door alone', () => {
    others()
    before(4)
    s.gear.weapon = g.make('blade')
    g.setAuto(true)
    const n = g.den.left
    run(12, () => { s.hp = 100; others(); if (!g.auto) g.setAuto(true) })
    expect([g.den.left < n, g.job?.o === lodge()]).toEqual([true, false])
    g.setAuto(false)
  }, 60000)

  it('on the next trip whoever has fallen stays away, and if he has been out before, only a few stand around and a word is enough', async () => {
    others()
    blind()
    before(6)
    fell(3)
    await travel(0)
    if (g.panel.mode) g.panel.close(true)
    await travel(1)
    expect([crew().length, g.den.left, fallen(s)]).toEqual([crowd(s).length - 3, size(s) - 3, 3])
    s.count['out:carpenter'] = 1
    await travel(0)
    if (g.panel.mode) g.panel.close(true)
    await travel(1)
    // They stand so far from his door that he can wait there in peace.
    const o = lodge(), near = g.foes.filter((f: any) => far(f, o.sill) < 11)
    expect(Math.min(...near.map((f: any) => far(f, o.sill)))).toBeGreaterThan(5)
    expect([o.open, !!o.node, g.den.siege, near.length >= 3 && near.length <= 4, near.some((f: any) => f.post), o.g.userData.door.rotation.y < -1, o.g.userData.light.visible]).toEqual([true, false, false, true, false, true, true])
    alone()
    before()
    run(0.2)
    // He stands before his open door and asks, see severBubble.test.ts. One word is enough.
    run(6, () => g.bubble.seen)
    run(0.3)
    expect($('#tip').textContent).toBe('Позвать')
    expect((signal(s, 'lodge') as any).text).not.toBe(WORDS.lodge.win)
    g.invite.call()
    expect(s.follow.k).toBe('carpenter')
    run(6, () => s.follow.go)
    expect([s.follow.go, g.foes.length, title()]).toEqual([1, 0, null])
  }, 40000)

  it('the post at the path points to him, his words stand at the button, and it takes the hand from nothing else', () => {
    alone()
    const post = g.world.objects.find((o: any) => o.t === 'arrow'), o = lodge()
    Object.assign(s, { x: post.x - 0.9, z: post.z })
    run(0.2)
    expect([g.nearest() === post, $('#tip').textContent]).toEqual([true, 'Указатель: сторожка лесника'])
    // Along its own x lies the lodge.
    const a = Math.atan2(-(o.sill.z - post.z), o.sill.x - post.x)
    expect(Math.abs(a - post.rot)).toBeLessThan(0.05)
    s.track = 'main'
    g.use(post)
    expect([s.track, plain($('#speech').textContent)]).toEqual(['lodge', 'Дымом тянет. Кто-то топит печь.'])
    // Once he is out, it is only a post.
    before(5)
    run(8, () => { alone(); return g.mate })
    Object.assign(s, { x: post.x - 0.9, z: post.z })
    expect(g.nearest() === post).toBe(false)
  })
})

describe('Sever siege after a new start of the page', () => {
  it('goes on where it was at every stage', async () => {
    await wood()
    const near = crowd(s).length, all = size(s)
    others()
    blind()
    before(6)
    for (const [n, left] of [[0, near], [2, near - 2]]) {
      fell(n)
      g.changed()
      await reload()
      others()
      expect([s.zone, crew().length, g.den.left, fallen(s), lodge().open], n + ' have fallen').toEqual([1, left, all - n, n, false])
      expect(crew().filter((f: any) => f.post.ring === undefined).every((f: any) => far(f, f.post) < 0.3)).toBe(true)
      blind()
      before(6)
    }
    // The others are on their way.
    fell(Math.ceil(near / 2) - 2)
    blind()
    run(1.5, () => { blind() })
    fell(2)
    const left = g.den.left
    g.changed()
    await reload()
    others()
    expect(g.den.left).toBe(left)
    blind()
    before(6)
    run(2, () => { blind() })
    expect([crew().length, new Set(crew().map((f: any) => f.id)).size]).toEqual([left, left])
    // The last one is gone, and he has not opened yet.
    while (crew().length) { fell(1); blind(); run(0.1) }
    g.changed()
    await reload()
    others()
    before(5)
    expect([g.den.left, lodge().open]).toEqual([0, false])
    expect(run(6, () => { others(); return g.mate })).not.toBeNull()
    // The door is just open, and he has not said a word yet.
    g.changed()
    await reload()
    expect([s.follow.k, g.mate.k, lodge().empty, lodge().g.userData.light.visible]).toEqual(['carpenter', 'carpenter', true, true])
    // At home, and the empty lodge afterwards: open, without smoke and without a siege.
    await travel(0)
    await reload()
    expect([s.follow, !!s.folk.carpenter]).toEqual([null, true])
    await travel(1)
    expect([lodge().empty, lodge().g.userData.light.visible, crew().length, g.nearest() === lodge()]).toEqual([true, true, 0, false])
  }, 90000)

  it('of a game from the time of the boards begins anew: half of the door had been cut open', async () => {
    await wood()
    const old = JSON.parse(JSON.stringify(s))
    Object.assign(old, { open: { lodge: 7 }, dead: ['1:walker:10.4:-11'] })
    delete old.count['once:siege']
    await load(old)
    expect([s.zone, crew().length, g.den.left, lodge().open]).toEqual([1, crowd(s).length, size(s), false])
  }, 60000)
})

describe('Sever smoke', () => {
  it('nobody who saved his game before the boards wakes up among the besiegers: he comes along the path once more', async () => {
    await wood()
    const o = lodge()
    Object.assign(s, { x: o.sill.x, z: o.sill.z, hp: 100, open: { ...s.open, lodge: 2 } })
    delete s.count['once:siege']
    g.changed(true)
    const save = JSON.parse(JSON.stringify(s))
    delete save.allied
    await load(save)
    expect([s.zone, Math.hypot(s.x - lodge().sill.x, s.z - lodge().sill.z) > 12]).toEqual([1, true])
    run(8)
    expect(s.hp).toBe(100)
  }, 60000)

  it('stands over the wood on the map of the district as long as somebody waits there and has been heard of', async () => {
    await wood()
    const card = () => { g.panel.open('map', { place: 1 }); const r = [!!$('.plume'), $('.afar')?.textContent || '']; g.panel.close(true); return r }
    expect(card()).toEqual([true, 'Над лесом дым. Там кто-то живой.'])
    delete s.count['call:lodge']
    expect(card()).toEqual([false, ''])
    s.count['call:lodge'] = 1
    s.folk.carpenter = { x: 0, z: 0, t: 0 }
    expect(card()).toEqual([false, ''])
  }, 20000)

  it('he smells it once when he comes into the wood', async () => {
    await wood()
    delete s.count['once:smoke']
    await travel(0)
    if (g.panel.mode) g.panel.close(true)
    $('#speech').textContent = ''
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    g.travel(1, true)
    for (let i = 0; i < 40 && s.zone !== 1; i++) await vi.advanceTimersByTimeAsync(50)
    await vi.advanceTimersByTimeAsync(4000)
    for (let i = 0; i < 10 && !s.count['once:smoke']; i++) { alone(); run(1); await vi.advanceTimersByTimeAsync(1000) }
    vi.useRealTimers()
    expect([s.count['once:smoke'], plain($('#speech').textContent)]).toEqual([1, 'Дымом тянет. Кто-то топит печь.'])
  }, 20000)
})
