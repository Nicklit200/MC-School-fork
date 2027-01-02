import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { FOLK, SPOT } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as knock from '../../sever/knock.js'
// @ts-ignore: plain JS game module
import * as people from '../../sever/people.js'
// @ts-ignore: plain JS game module
import { ROOMS, roomsIn } from '../../sever/rooms.js'
// @ts-ignore: plain JS game module
import { setOut } from '../../sever/wild.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// Somebody knocks at a locked door, in the real game: how it sounds from afar, how it opens, who is behind it, and that a new start
// of the page in the middle changes nothing. Only the renderer is made of paper.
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
  Object.assign(window, { innerWidth: 734, innerHeight: 373 })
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
// The pictures of the farm never come here.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))
const { sounds } = vi.hoisted(() => ({ sounds: [] as { name: string, v: number, pan: number }[] }))
vi.mock('../../sever/sound.js', async (load) => ({ ...(await load<Record<string, any>>()), play: (name: string, v = 1, _: unknown, pan = 0) => { sounds.push({ name, v, pan }) } }))

type Save = Record<string, any>
const DT = 1 / 25, SIDE = Math.cos(0.62)
describe('Sever knocking in the game', () => {
  let g: any, s: any
  const $ = (q: string) => document.querySelector(q) as HTMLElement, text = (q: string) => ($(q)?.textContent || '').replace(/ /g, ' ').replace(/‑/g, '-').replace(/\s+/g, ' ').trim()
  const empty = () => g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
  const run = (sec: number, each?: () => unknown, alone = true) => { let t = 0; for (; t < sec && !g.panel.mode; t += DT) { if (alone) empty(); Object.assign(s, { food: 100, water: 100 }); g.update(DT); g.animate(DT); if (each?.()) return t + DT } return null }
  const far = (a: any, b: any = s) => Math.hypot(a.x - b.x, a.z - b.z), tap = (id?: string) => g.world.taps.find((t: any) => !id || t.K.id === id)
  // Behind these doors sits what is wanted, and the place is built once more as if the hero had just come.
  const behind = (list: Save[], more: Save = {}) => {
    s.knock = { trip: s.trips, zone: s.zone, bag: [], was: '', met: [], list: list.map((q) => ({ lock: (ROOMS as Save)[q.id]?.lock || 'bar', seed: 3, ...q })) }
    for (const q of list) if (q.what === 'one') s.cast = { ...s.cast, [q.id]: q.who }
    Object.assign(s, more)
    g.load(true)
    empty()
  }
  const before = (t: any, out = 1, aside = 0) => { const q = t.at(aside, out); Object.assign(s, { x: q.x, z: q.z, l: t.l || 0 }) }
  const agree = () => { const now = vi.spyOn(performance, 'now').mockReturnValue(performance.now() + 5000), ok = g.bubble.yes(); now.mockRestore(); return ok }
  // The runner of the tests has to hear from us now and then, or it takes us for dead.
  const breathe = () => new Promise((go) => setTimeout(go))
  const there = async (zone: number) => { await breathe(); if (g.panel.mode) g.panel.close(true); s.zone = zone; s.l = 0; g.load(true); empty() }

  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const it2 = await import('../../sever/game.js')
    await it2.ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
    while (g.panel.mode) g.panel.close(true)
  }, 60000)
  beforeEach(async () => {
    await breathe()
    while (g.panel.mode) g.panel.close(true)
    s.follow = null
    Object.assign(s, { hp: 100, food: 100, water: 100, step: 99, xp: 4000, wave: 0, buff: null, skills: {}, folk: { gunsmith: { x: -14, z: 14, t: 0 } }, built: [{ t: 'bike', x: 15, z: 15, rot: 0, store: Array(15).fill(null) }], track: 'main', open: {}, places: {}, taken: {}, rests: {}, dead: [], signs: [], cast: { cell: 'gunsmith' }, knock: null, trips: s.trips + 1 })
    for (const k of Object.keys(s.count)) if (/^(out|met|way|own|call|once|print)/.test(k)) delete s.count[k]
    Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'once:gate': 1, 'once:zipgun': 1, 'open:chest': 1, 'open:truck': 1, 'once:knock': 1, call: 1, ...Object.fromEntries([1, 2, 3, 4, 5, 6, 9, 10].map((z) => ['zone:' + z, 2])) })
    s.gear = { weapon: inv.make('machete'), gun: null, knife: null, back: { k: 'pack', n: 1 }, quick: null, head: null, body: null, legs: null, feet: null }
    s.bag.fill(null)
    s.bag[0] = inv.make('crowbar')
    g.setAuto(false)
    sounds.length = 0
  })

  it('three knocks, a breath, three knocks: from fourteen metres on, louder the nearer he is, and from the right side', async () => {
    await there(4)
    behind([{ id: 'pantry', what: 'left' }])
    const t = tap(), taps = () => sounds.filter((q) => q.name === 'tapwood')
    // Out in the yard behind the house wall: too far.
    Object.assign(s, { x: t.x + 18, z: t.z + 4 })
    run(8)
    expect(taps()).toEqual([])
    let read = 0, shook = 0
    const heard = [12, 7, 2].map((d) => {
      sounds.length = 0
      // In the picture the door lies to his left when he stands to its right.
      Object.assign(s, { x: t.x + d * SIDE, z: t.z - d * Math.sin(0.62) })
      run(12, () => { read = Math.max(read, document.querySelectorAll('#floats .tuk').length); shook = Math.max(shook, t.jolt) })
      const list = taps()
      expect(list.length % 3 === 0 || list.length > 5, 'in threes').toBe(true)
      expect(list.length).toBeGreaterThanOrEqual(6)
      expect(list.length).toBeLessThanOrEqual(12)
      return [Math.max(...list.map((q) => q.v)), Math.max(...list.map((q) => q.pan))]
    })
    expect(heard[0][0]).toBeGreaterThan(0.08)
    expect(heard[1][0]).toBeGreaterThan(heard[0][0] * 1.6)
    expect(heard[2][0]).toBeGreaterThan(heard[1][0] * 1.3)
    for (const [, pan] of heard.slice(0, 2)) expect(pan, 'from the left').toBeLessThan(-0.3)
    // The door trembles, dust falls, and whoever plays without sound reads it.
    expect([shook > 0.1, t.door.rattle !== undefined, read > 0]).toEqual([true, true, true])
    // The first time in his life he wonders who that is.
    delete s.count['once:knock']
    g.bubble.hush()
    run(9, () => text('#speech').includes('Стучат изнутри'))
    expect([text('#speech'), s.count['once:knock']]).toEqual([knock.FIRST, 1])
  }, 60000)

  it('whoever knocks is quiet as long as one of them is at his door', async () => {
    await there(4)
    behind([{ id: 'pantry', what: 'guest', face: 'nurse' }])
    const t = tap(), f = { spec: { timid: false }, x: t.at(0, 2).x, z: t.at(0, 2).z, l: 0, sleep: false }
    before(t, 3, 0.6)
    g.foes.push(f)
    for (let i = 0; i < 250; i++) g.knocks.step(DT)
    expect(sounds.filter((q) => q.name === 'tapwood')).toEqual([])
    g.foes.length = 0
    for (let i = 0; i < 250; i++) g.knocks.step(DT)
    expect(sounds.filter((q) => q.name === 'tapwood').length).toBeGreaterThan(2)
  })

  it('boards take the crowbar, a bolt only a bare hand, and before them nobody knows who it is', async () => {
    await there(4)
    behind([{ id: 'study', what: 'dead', team: ['farmer'] }, { id: 'nursery', what: 'guest', face: 'old' }])
    const [bar, latch] = [tap('study'), tap('nursery')], says = (t: any) => { before(t); run(0.2); g.hud(); return text('#tip') }
    expect([says(bar), says(latch)]).toEqual(['Кто-то стучит: отрывайте доски ломом', 'Кто-то стучит: снимите засов'])
    s.bag[0] = null
    expect(says(bar)).toBe('Кто-то стучит: нужен лом')
    g.use()
    expect([g.job, bar.K.open]).toEqual([null, undefined])
    says(latch)
    g.use()
    expect([g.job?.long, g.job?.o.door === latch.door]).toEqual([knock.HAND, true])
    const t = run(4, () => latch.K.open)!
    expect(t).toBeGreaterThan(1.8)
    expect(t).toBeLessThan(2.4)
    // Everything behind the door stays in the dark until then.
    expect([latch.things.visible, bar.things.visible, latch.R.open, bar.R.open]).toEqual([true, false, true, false])
  }, 60000)

  it('between the shelves of the shop the hand means the door, and without a crowbar what lies on the shelf', async () => {
    await there(5)
    behind([{ id: 'store', what: 'left' }])
    const t = tap()
    for (const facing of [0, 1.6, 3.1, -1.6]) {
      before(t)
      g.face(facing)
      run(0.12)
      expect(g.nearest()?.door, 'looking to ' + facing).toBe(t.door)
    }
    // Without a crowbar he can do nothing at the door: then he gets what lies on the shelf he looks at.
    s.bag[0] = null
    const shelf = g.world.place.finds.find((f: any) => f.name === 'Полка магазина' && far(f, t) < 4)
    shelf.empty = false
    before(t)
    g.face(Math.atan2(shelf.x - s.x, shelf.z - s.z))
    run(0.12)
    expect(g.nearest()?.t).toBe('find')
  }, 60000)

  // Rooms in houses on every storey, and a box that stands by itself.
  for (const [zone, id] of [[4, 'study'], [5, 'flat5'], [5, 'cells'], [6, 'ward4'], [3, 'office']] as [number, string][]) {
    it(id + ', the dead: the door flies open before the last blow, and he has time to roll', async () => {
      await there(zone)
      const team = ['walker', 'runner', 'walker']
      behind([{ id, what: 'dead', team }])
      const t = tap()
      before(t)
      run(0.2)
      const { x, z } = s
      g.use()
      const { long } = g.job
      let burst = 0, first = 0, near = 9
      s.hp = 100
      run(6, () => {
        if (!burst && t.K.open) { burst = 1; expect(g.foes.length, 'all of them at once').toBe(3); expect(g.job).toBe(null); for (const f of g.foes) { expect(f.alert).toBe(true); expect((f.l || 0) === (t.l || 0)).toBe(true) } }
        else if (burst && !first) { burst += DT; near = Math.min(near, ...g.foes.map((f: any) => far(f))); if (s.hp < 100) first = burst - 1 }
        return first
      }, false)
      expect(burst).toBeGreaterThan(0)
      expect(long, 'they do not wait for the last blow').toBeGreaterThan(1.9)
      // Thrown back a good step, away from the door.
      expect(far({ x, z })).toBeGreaterThan(0.5)
      expect(first === 0 || first >= 0.5, 'half a second is his: ' + first).toBe(true)
      expect(near).toBeLessThan(2.6)
      expect(sounds.some((q) => q.name === 'outburst')).toBe(true)
      // The page is loaded again in the middle of it: whoever has not fallen is still there, and the door is open.
      const [gone] = g.foes
      if (gone) g.kill(gone)
      expect(s.dead).toContain('knock:' + id + ':0')
      g.load()
      expect([g.foes.filter((f: any) => String(f.id).startsWith('knock:')).length, tap().K.open !== undefined, g.knocks.hands.length]).toEqual([2, true, 0])
    }, 60000)

    it(id + ', what he has left: his bag lies there, once, also after a new start', async () => {
      await there(zone)
      behind([{ id, what: 'left' }])
      const t = tap(), pouch = () => g.world.objects.find((o: any) => o.t === 'pouch')
      expect([!!pouch(), pouch().hid, pouch().l || 0]).toEqual([true, true, t.l || 0])
      before(t)
      run(0.2)
      expect(g.nearest()?.t, 'through a closed door he reaches nothing').toBe('door')
      g.use()
      run(5, () => t.K.open)
      run(1.6)
      expect([pouch().hid, t.things.visible, g.foes.length]).toEqual([false, true, 0])
      expect(knock.EMPTY).toContain(text('#speech'))
      const p = pouch(), things = p.loot.filter(Boolean).length
      expect(things).toBeGreaterThan(2)
      if (!t.box) Object.assign(s, { x: p.x + 0.5, z: p.z })
      g.use(p)
      run(1)
      expect([g.panel.mode, text('.store h2, #overlay h2')]).toEqual(['store', expect.stringMatching(/Инвентарь|Рюкзак/i)])
      p.loot.splice(1, 9, ...Array(9).fill(null))
      g.panel.close(true)
      g.load()
      expect(pouch().loot.filter(Boolean)).toHaveLength(1)
      g.use(pouch())
      pouch().loot.fill(null)
      g.panel.close(true)
      expect(pouch()).toBeUndefined()
      g.load()
      expect([pouch(), tap().K.open !== undefined], 'taken is taken').toEqual([undefined, true])
    }, 60000)

    it(id + ', a stranger: he thanks, gives something, says one sentence and goes his own way', async () => {
      await there(zone)
      behind([{ id, what: 'guest', face: 'nurse' }])
      const t = tap(), has = (k: string) => inv.sumOf(s.bag, k)
      before(t)
      run(0.2)
      g.use()
      run(5, () => g.knocks.guest)
      const m = g.knocks.guest
      expect([m.name, has('med'), t.K.due.length]).toEqual(['Незнакомка', 0, 2])
      let said = '', most = 0, below = 0
      expect(run(30, () => { const p = [...document.querySelectorAll('.plate:not([hidden])')].map((e) => e.querySelector('p > span')?.textContent || '').find(Boolean); if (p) said ||= p.replace(/ /g, ' '); most = Math.max(most, far(m)); below = Math.max(below, (t.l || 0) - (m.l || 0)); return !g.knocks.guest }), 'he is gone in the end').toBeTruthy()
      expect([said, has('med'), has('bandage'), t.K.due, s.follow]).toEqual([knock.GUESTS.nurse.says, 1, 2, undefined, null])
      // Out of sight: far away, or two storeys further down the stairs that begin beside his door.
      expect(most > 8 || below > 1, 'he has walked ' + most.toFixed(1) + ' m and ' + below + ' storeys').toBe(true)
      expect(m.g.parent).toBe(null)
      expect(Object.keys(s.folk)).toEqual(['gunsmith'])
    }, 60000)
  }

  it('a stranger shows a place on the map, and what there is no room for he puts down', async () => {
    await there(5)
    s.roads = { bor: { v: 2, open: true }, oak: { v: 2, open: true } }
    behind([{ id: 'store', what: 'guest', face: 'student' }, { id: 'cells', what: 'guest', face: 'welder' }])
    before(tap('store'))
    run(0.2)
    g.use()
    run(9, () => text('#toast').includes('карте'))
    expect(s.signs).toMatchObject([{ kind: 'plane', left: 3, told: 1 }])
    expect(text('#toast')).toContain(knock.told(s.signs[0].spot, 'plane'))
    run(25, () => !g.knocks.guest)
    for (let i = 0; i < s.bag.length; i++) s.bag[i] ??= inv.make('axe')
    before(tap('cells'))
    run(0.2)
    g.use()
    run(9, () => !tap('cells').K.due && tap('cells').K.open)
    const bag = g.world.objects.find((o: any) => o.t === 'pouch')
    expect(bag.loot.filter(Boolean).map((o: any) => o.k)).toEqual(knock.GUESTS.welder.gives.map(([k]: [string]) => k))
    // The page was gone just when he wanted to give it: the hero has it all the same.
    s.bag.fill(null)
    s.bag[0] = inv.make('crowbar')
    behind([{ id: 'flat1', what: 'guest', face: 'old', open: 1, due: [['stew', 2]] }])
    expect([inv.sumOf(s.bag, 'stew'), tap().K.due, g.knocks.guest]).toEqual([2, undefined, null])
  }, 60000)

  it('one of the five: on the first floor, he steps out, the stairs lead both of them down, and he is brought home', async () => {
    await there(5)
    s.count['call:flat'] = 1
    behind([{ id: 'flat', what: 'one', who: 'mechanic' }, { id: 'store', what: 'dead', team: ['citizen'] }])
    // The mark leads to the nearest door that is still shut: nobody can know which one it is. On another storey it leads to the stairs.
    s.track = 'flat'
    const t = tap('flat')
    before(tap('store'), 2)
    expect(far(g.goal().at, tap('store'))).toBeLessThan(1.2)
    tap('store').K.open = 1
    Object.assign(s, { x: -13.2, z: -20.5, l: 0 })
    const at = g.goal().at
    expect([at.l, g.world.place.stairs.some((f: any) => f.a === 0 && far({ x: f.x0, z: f.z0 }, at) < 0.6)]).toEqual([0, true])
    before(t)
    run(0.2)
    expect(far(g.goal().at, t)).toBeLessThan(1)
    expect(text('#tip')).toContain('Кто-то стучит')
    g.use()
    run(6, () => s.follow)
    expect([s.follow.k, s.count['out:mechanic'], g.mate.l, t.things.visible]).toEqual(['mechanic', 1, 1, true])
    run(20, () => g.bubble.seen, false)
    expect(g.bubble.text).toMatch(/Возьмёшь к себе/)
    expect(agree()).toBe(true)
    run(5, () => s.follow.go)
    // Down the stairs and out of the house, the hero stands still upstairs until he is called.
    s.follow.wave = 3
    let low = 1
    run(14, () => { low = Math.min(low, g.mate.l || 0); return low === 0 && far(g.mate, { x: -13, z: -21 }) < 4 })
    expect(low, 'he has taken the stairs').toBe(0)
    expect(g.mate.g.position.y).toBeLessThan(0.6)
    // A new start of the page in the middle of it: both of them are where they were.
    const him = { x: g.mate.x, z: g.mate.z, l: g.mate.l || 0 }
    g.load()
    empty()
    expect([far(g.mate, him) < 0.6, g.mate.l || 0, s.follow.go]).toEqual([true, him.l, 1])
  }, 90000)

  it('no: he stays at his door, on every storey, and is there on the next trip as well, with the door open', async () => {
    await there(6)
    behind([{ id: 'ward', what: 'one', who: 'farmer' }])
    before(tap('ward'))
    run(0.2)
    g.use()
    run(25, () => g.bubble.seen, false)
    const now = vi.spyOn(performance, 'now').mockReturnValue(performance.now() + 5000)
    g.bubble.no()
    now.mockRestore()
    run(4)
    const host = () => g.invite.host
    expect([s.follow, host()?.k, host()?.l, people.open(s, 'farmer')]).toEqual([null, 'farmer', 1, true])
    expect(far(host(), g.den.step1)).toBeLessThan(0.5)
    s.trips++
    g.load(true)
    empty()
    expect([tap('ward').K.open, tap('ward').door.free, host()?.k, host()?.l]).toEqual([1, true, 'farmer', 1])
    // He does not knock any more. Somebody else in the same house may.
    before(tap('ward'), 3)
    sounds.length = 0
    let his = 0
    run(9, () => { his = Math.max(his, tap('ward').jolt) })
    expect([his, tap('ward').beat, sounds.length > 0 ? g.knocks.list.length > 1 : true]).toEqual([0, 9, true])
    expect(g.bubble.text).toMatch(/возьмёшь к себе/i)
  }, 60000)

  it('nobody walks about where somebody has lived, and every door that can be knocked at exists', async () => {
    for (const zone of [4, 5, 6]) for (const id of roomsIn(zone)) {
      await breathe()
      s.zone = zone
      s.l = 0
      s.trips++
      s.knock = { trip: s.trips, zone, bag: [], was: '', met: [], list: [{ id, what: 'left', lock: (ROOMS as Save)[id].lock, seed: 1 }] }
      g.load(true)
      const t = tap(id)
      expect(t, id).toBeTruthy()
      expect([t.R.name, t.door.lock], id).toEqual([(ROOMS as Save)[id].room, (ROOMS as Save)[id].lock])
      expect(g.foes.filter((f: any) => f.den === t.R).length, id).toBe(0)
      const out = t.at(0, 0.95), inside = t.at(0, -0.8)
      expect(g.world.place.roomAt(inside.x, inside.z, t.l)?.name, id + ' inside').toBe((ROOMS as Save)[id].room)
      expect(g.world.blocked(out.x, out.z, 0.24, 'hero', t.l), id + ': he can stand before it').toBe(false)
      const [bx, bz] = t.lay.bag
      expect(g.world.place.roomAt(bx, bz, t.l)?.name, id + ' bag').toBe((ROOMS as Save)[id].room)
    }
  }, 90000)

  // In a wood where this has happened. list: who is behind the door, or whoever the dice say.
  const wood = async (zone: number, event: string | null, list: Save[] | null, more: Save = {}) => {
    await breathe()
    while (g.panel.mode) g.panel.close(true)
    Object.assign(s, { zone, l: 0, wild: null }, more)
    setOut(s, zone, () => 0.37, event)
    s.wild.event = event
    s.knock = null
    if (list) behind(list); else { g.load(true); empty() }
  }
  const marks = (t: string) => g.world.objects.filter((o: any) => o.t === t), loot = (R: any) => g.world.place.finds.filter((o: any) => g.world.place.roomAt(o.x, o.z, 0) === R)
  for (const [zone, event, id, box, name, lock] of [[10, 'train', 'wagon10', 'wagon', 'Закрытый вагон', 'bar'], [9, 'trailer', 'trailer9', 'trailer', 'Трейлер', 'latch']] as [number, string, string, string, string, string][]) {
    it('in the wood ' + id + ' is the little house that stands there: its own door, its own room, and nothing of it twice', async () => {
      await wood(zone, event, [{ id, what: 'one', who: 'farmer', lock }])
      const t = tap(), mark = marks(box).find((o: any) => !o.first)
      expect(g.world.taps).toHaveLength(1)
      // A box that somebody has put there has no door that is marked. There is none.
      expect(marks(box).filter((o: any) => !o.door)).toEqual([])
      expect([t.box, t.hut === mark, t.R.name, t.door.lock, g.world.place.doors.includes(t.door)]).toEqual([undefined, true, name, lock, true])
      expect(far(t.door, mark.door)).toBeLessThan(0.05)
      expect(t.things.children, 'his mattress, his lamp and his boxes are there already').toEqual([])
      expect(!!t.door.guard, 'boards or a bolt').toBe(true)
      expect(loot(t.R).length).toBeGreaterThanOrEqual(2)
      const out = t.at(0, 0.95), inside = t.at(0, -0.8)
      expect([g.world.blocked(out.x, out.z, 0.24, 'hero', 0), g.world.blocked(inside.x, inside.z, 0.24, 'hero', 0)], 'nothing invisible stands in it').toEqual([false, false])
      // Another door of this train is shut as well, but nobody knocks there.
      if (box === 'wagon') { const first = marks(box).find((o: any) => o.first); expect(first).toBeTruthy(); expect(g.world.taps.some((q: any) => far(q.door, first.door) < 0.5)).toBe(false) }
      before(t)
      run(0.2)
      expect(text('#tip')).toBe('Кто-то стучит: ' + (lock === 'bar' ? 'отрывайте доски ломом' : 'снимите засов'))
      g.use()
      let high = 0
      run(6, () => s.follow)
      expect([s.follow?.k, s.count['out:farmer'], t.R.open]).toEqual(['farmer', 1, true])
      run(20, () => { high = Math.max(high, g.mate.g.position.y); return g.bubble.seen }, false)
      expect(high, 'he does not float').toBeLessThan(0.45)
      expect(g.bubble.text).toMatch(/Возьмёшь к себе/)
      // The hero can go in now, and what lies there is his.
      expect(g.world.path(s, { ...inside, l: 0 }).length).toBeGreaterThan(0)
      Object.assign(s, { x: inside.x, z: inside.z })
      run(0.3)
      expect(g.world.place.roomAt(s.x, s.z, 0)).toBe(t.R)
    }, 60000)

    it('in the near wood somebody knocks in a ' + box + ' on every trip but the first, and what he has left lies on the floor of it', async () => {
      const near = zone === 9 ? 1 : 2, seen = new Set<string>()
      for (let i = 0; i < 14; i++) {
        s.trips++
        await wood(near, event, null)
        const [t] = g.world.taps
        expect(g.world.taps.map((q: any) => q.K.id), 'trip ' + i).toEqual(['box:' + box])
        expect([!!t.hut, t.K.open]).toEqual([true, undefined])
        seen.add(t.K.what)
      }
      expect([...seen].filter((v) => !['dead', 'left', 'guest'].includes(v))).toEqual([])
      expect(seen.size).toBeGreaterThan(1)
      delete s.count['zone:' + near]
      s.trips++
      await wood(near, event, null)
      expect(g.world.taps, 'the first trip is quiet').toEqual([])
      s.count['zone:' + near] = 2
      await wood(near, event, [{ id: 'box:' + box, what: 'left' }])
      const t = tap(), bag = marks('pouch')[0]
      expect(g.world.place.roomAt(bag.x, bag.z, 0), 'his bag').toBe(t.R)
      const [bx, bz] = t.lay.bed
      expect(g.world.place.roomAt(bx, bz, 0), 'he lies on his own mattress').toBe(t.R)
      expect(g.world.place.W.beds.some(([x, z]: number[]) => Math.hypot(x - bx, z - bz) < 0.01)).toBe(true)
      expect(t.things.children).toHaveLength(1)
      before(t)
      run(0.2)
      g.use()
      expect(run(5, () => t.K.open)).toBeTruthy()
      expect([bag.hid, loot(t.R).length >= 2]).toEqual([false, true])
      // And the dead: all of them come out of it, nobody is left in the wall.
      await wood(near, event, [{ id: 'box:' + box, what: 'dead', team: ['walker', 'runner'] }])
      before(tap())
      run(0.2)
      g.use()
      expect(run(5, () => tap().K.open, false)).toBeTruthy()
      const crowd = g.foes.filter((f: any) => String(f.id).startsWith('knock:'))
      expect(crowd).toHaveLength(2)
      for (const f of crowd) expect(g.world.place.roomAt(f.x, f.z, 0)).toBe(tap().R)
      s.hp = 100
      run(3, () => { s.hp = 100; return false }, false)
      for (const f of crowd) if (g.foes.includes(f)) expect(far(f), 'they get to him').toBeLessThan(4)
    }, 90000)
  }

  it('a sign on the map has brought him to something else: then the box stands there all the same, and whoever steps out of it stands on the ground', async () => {
    for (const [id, box] of [['trailer9', 'trailer'], ['wagon9', 'wagon']]) {
      await wood(9, 'plane', [{ id, what: 'one', who: 'smelter' }], { cast: { cell: 'gunsmith' } })
      const t = tap()
      expect([t.K.id, t.box?.t, t.hut, t.things.children.length > 0]).toEqual([id, box, undefined, true])
      before(t)
      run(0.2)
      g.use()
      run(6, () => s.follow)
      let top = 0
      run(9, () => { top = Math.max(top, g.mate.g.position.y); return !g.mate.out })
      expect(top, 'over the threshold').toBeLessThan(0.75)
      expect(g.mate.g.position.y, 'and down').toBeLessThan(0.12)
      s.follow = null
      delete s.count['out:smelter']
    }
  }, 60000)

  it('all of them who can be found have a face, and so has everybody else', () => {
    for (const k of Object.keys(knock.GUESTS)) expect(knock.GUESTS[k].face.skin).toBeGreaterThan(0)
    expect(Object.keys(SPOT).length).toBeGreaterThan(Object.keys(FOLK).length * 2)
  })
})
