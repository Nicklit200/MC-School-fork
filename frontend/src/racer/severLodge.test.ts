import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

// Getting somebody out of the lodge in the real game, only the renderer is made of paper: see severPlay.test.ts.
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
  Object.assign(window, { innerWidth: 844, innerHeight: 390 })
  // A page that is loaded again must not be overwritten by the one before it: nobody saves by the clock here.
  const every = globalThis.setInterval
  globalThis.setInterval = ((fn: () => void, ms: number, ...a: unknown[]) => (ms === 4000 ? 0 : every(fn, ms, ...a))) as never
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

// Somebody walks through half a wood here, a busy machine needs its time for that.
vi.setConfig({ testTimeout: 30000, hookTimeout: 30000 })
const KEY = 'mindcrafti.sever.v2', DT = 1 / 30, HALF = 5, ALL = 10
let g: any, s: any, pages = 0
const $ = (q: string) => document.querySelector(q) as HTMLElement
const press = (code: string, type = 'keydown') => window.dispatchEvent(new KeyboardEvent(type, { code }))
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const lodge = () => g.world.objects.find((o: any) => o.t === 'lodge')
const run = (seconds: number, each?: () => unknown) => { for (let t = 0; t < seconds - 1e-9; t += DT) { g.update(DT); if (each?.()) return t + DT } return null }
const alone = () => { g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()) }
const title = () => (g.panel.mode === 'dialog' ? $('.dialog h1').textContent : null)
// A tap on a button of the window, not the one that opened it.
const answer = (i = 0) => { const now = vi.spyOn(performance, 'now').mockReturnValue(performance.now() + 5000); ($('[data-op="choose:' + i + '"]') as HTMLButtonElement).click(); now.mockRestore() }
const before = (dz = 2.4, dx = -0.1) => { const o = lodge(); Object.assign(s, { x: o.x + dx, z: o.z + dz }) }
const weapon = () => s.gear.weapon?.k, inBag = (k: string) => s.bag.filter((o: any) => o?.k === k).length
// Everything before the last board, without anybody who disturbs him.
const work = (n = ALL) => { before(); g.use(lodge()); return run(20, () => { alone(); return (s.open.lodge || 0) >= n || g.mate }) }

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
  Object.assign(s, { hp: 100, food: 100, water: 100, step: 20, wave: 0, follow: null, folk: {}, cast: { lodge: 'carpenter', adit: 'smelter', cell: 'gunsmith' }, open: {}, dead: [], roads: Object.fromEntries(['bor', 'quarry', 'depot'].map((id) => [id, { v: 1, been: true, dead: ROADS[id].groups.flatMap((v: any) => Array.from({ length: v.n }, (_, i) => v.id + (i + 1))) }])) })
  delete s.count['out:carpenter']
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

describe('Sever lodge', () => {
  beforeEach(() => wood(), 20000)

  it('stands deep in the wood behind boards: its door can be reached, nothing big grows before it, two beat against it', () => {
    const o = lodge(), [a, b] = g.foes.filter((f: any) => f.post)
    expect(Math.hypot(o.x, o.z - 18)).toBeGreaterThan(30)
    expect([o.empty, !!o.open, o.node.tool]).toEqual([false, false, 'boards'])
    expect(g.world.blocked(o.sill.x, o.sill.z, 0.3, 'hero')).toBe(false)
    expect(g.world.path({ x: 0, z: 18 }, o.sill).at(-1)).toMatchObject({ x: expect.closeTo(o.sill.x, 0), z: expect.closeTo(o.sill.z, 0) })
    for (const v of g.world.objects) if (/tree|birch|rock/.test(v.t)) expect(Math.hypot(v.x - 11.4, v.z + 8.7), v.t).toBeGreaterThan(4)
    // They stand at the door and look at it, until they see him.
    Object.assign(s, { x: 0, z: 18 })
    let beats = 0
    run(6, () => { if (a.beat > 0.5 || b.beat > 0.5) beats++ })
    for (const f of [a, b]) expect([f.alert, Math.abs(f.x - o.x) < 1, f.z - o.z < 2, Math.cos(f.dir) < -0.9]).toEqual([false, true, true, true])
    expect(beats).toBeGreaterThan(5)
    before(5)
    run(3, () => a.alert && b.alert)
    expect([a.alert, b.alert]).toEqual([true, true])
  })

  it('is only looked at without a tool, and opens for a crowbar as well', async () => {
    for (const [tools, words, opens] of [[[], 'Заколочено: нужен топор или лом', false], [['pick'], 'Заколочено: нужен топор или лом', false], [['crowbar'], 'Сторожка: прорубить дверь', true]] as const) {
      await wood({ tools })
      alone()
      before()
      run(0.3)
      expect($('#tip').textContent, String(tools)).toBe(words)
      g.use(g.nearest())
      run(1.4)
      expect(!!s.open.lodge, String(tools)).toBe(opens)
    }
  }, 20000)

  it('every blow breaks something off, the button line shows how far it is, and what is done stays done after a fight', () => {
    alone()
    before()
    g.use(lodge())
    const parts = lodge().g.userData.nailed.parts, seen: string[] = []
    run(1.9, () => { alone(); seen.push($('#tip').style.getPropertyValue('--p')) })
    const n = s.open.lodge
    expect(n).toBeGreaterThan(1)
    expect([parts.filter((p: any) => p.down).length, $('#tip').textContent, seen.map(parseFloat).every((v, i, a) => !i || !(v < a[i - 1]))]).toEqual([n, 'Рублю доски', true])
    // Somebody comes close and hits him: his hands are free at once.
    const f = g.spawn('walker', s.x + 0.9, s.z + 0.3, { alert: true })
    f.wait = 0
    run(4, () => !g.job)
    expect([g.job, s.hp < 100]).toEqual([null, true])
    g.use(lodge())
    expect(g.job).toBeNull()
    f.hp = 1
    run(3, () => { if (g.foes.includes(f)) g.attack(); return !g.foes.includes(f) })
    expect(g.foes.includes(f)).toBe(false)
    const was = s.open.lodge
    expect(was).toBeGreaterThanOrEqual(n)
    alone()
    run(0.7)
    before()
    g.use(lodge())
    run(1)
    expect(s.open.lodge).toBeGreaterThan(was)
  })

  it('he walks right before the door by himself, and never works at a wall', () => {
    alone()
    const o = lodge()
    for (const [dx, dz] of [[0, -2.3], [-2.9, 0], [2.6, 1]]) {
      Object.assign(s, { x: o.x + dx, z: o.z + dz })
      g.world.blocked(s.x, s.z, 0.3, 'hero') && g.unstick(s)
      g.update(DT)
      if (dz < 1) expect(g.nearest() === o).toBe(false)
      g.walkTo(o, o)
      run(12, () => { alone(); return g.job?.o === o && !g.way })
      expect([Math.hypot(s.x - o.sill.x, s.z - o.sill.z) < 0.35, !!g.job]).toEqual([true, true])
      g.face(0)
      run(0.2)
      g.setSneak(false)
    }
  })

  it('half way two come out of the wood, when it is open five: from behind trees or out of the picture, never near him', async () => {
    // @ts-ignore: plain JS game module
    const { inView } = await import('../../sever/lodge.js')
    const fine = (list: any[], n: number) => {
      expect(list.length).toBe(n)
      for (const f of list) {
        const d = Math.hypot(f.x - s.x, f.z - s.z), tree = g.world.objects.some((o: any) => /tree|birch/.test(o.t) && Math.hypot(o.x - f.x, o.z - f.z) < 1.6)
        expect([d > 8, f.alert, g.world.blocked(f.x, f.z, 0.25), !inView(f.x - s.x, f.z - s.z, innerWidth / innerHeight) || tree, g.world.joined(f, s)]).toEqual([true, true, false, true, true])
      }
    }
    alone()
    before()
    g.use(lodge())
    run(9, () => { const more = g.foes.length > 0; if (!more) alone(); return more })
    expect(s.open.lodge).toBe(HALF)
    fine(g.foes, 2)
    // Through the door he tells him so, and tells him as well when it is quiet again.
    const voice = () => { g.animate(DT); return $('.voice').hidden ? '' : $('.voice').textContent }
    expect(voice()).toBe('Слышишь? Из леса идут. Отбейся, дверь подождёт.')
    press('KeyW')
    run(0.1)
    press('KeyW', 'keyup')
    run(0.8, () => { voice() })
    expect([g.job, voice()]).toEqual([null, 'Слышишь? Из леса идут. Отбейся, дверь подождёт.'])
    alone()
    run(1.4)
    expect(voice()).toBe('Тихо. Руби дальше, немного осталось.')
    alone()
    work()
    run(6, () => { alone(); return title() })
    expect(title()).toBe('Он свободен')
    answer()
    fine(g.foes, 5)
  })

  it('the last board falls, the door opens, he comes out of it with his saw, and only then he speaks', () => {
    alone()
    work()
    const o = lodge(), m = g.mate
    // Not beside the hero out of nothing: inside, behind the wall.
    expect([m.k, m.z < o.z + 1.2, Math.abs(m.x - o.x) < 1, g.panel.mode, o.g.userData.light.visible]).toEqual(['carpenter', true, true, null, true])
    expect(weapon()).toBe('machete')
    let far = 0, x = m.x, z = m.z
    const t = run(6, () => { alone(); far = Math.max(far, Math.hypot(m.x - x, m.z - z)); x = m.x; z = m.z; return title() })
    expect([t! > 1.2, t! < 3.5, far < 0.12]).toEqual([true, true, true])
    expect([m.z > o.z + 1.9, Math.hypot(m.x - s.x, m.z - s.z) < 1.8, Math.hypot(m.x - s.x, m.z - s.z) > 0.6]).toEqual([true, true, true])
    expect([title(), $('.dialog p').textContent!.includes('Держи мою пилу')]).toEqual(['Он свободен', true])
    // The saw is in his hand at once, what he had is in the backpack.
    expect([weapon(), s.gear.weapon.w, inBag('machete'), s.follow]).toEqual(['chainsaw', 40, 1, { k: 'carpenter', hp: 100, left: 12 }])
    answer()
    expect(g.panel.mode).toBeNull()
  })

  it('who has a saw already gets no second one', () => {
    s.bag[3] = g.make('chainsaw')
    s.bag[0] = null
    s.gear.weapon = g.make('axe')
    alone()
    work()
    run(6, () => { alone(); return title() })
    expect([$('.dialog p').textContent!.includes('Держи мою пилу'), weapon(), inBag('chainsaw')]).toEqual([false, 'axe', 1])
  })

  it('he goes to the path on his own, also while the hero fights, can fall and be picked up, and is not left behind', async () => {
    alone()
    work()
    run(6, () => { alone(); return title() })
    answer()
    const m = g.mate, way = () => Math.hypot(m.x, m.z - 18), far = way()
    // More than half a minute for the hero to keep them off him.
    expect(far).toBeGreaterThan(28)
    run(6, () => { alone() })
    expect([way() < far - 5, Math.hypot(m.x - s.x, m.z - s.z) > 4]).toEqual([true, true])
    s.follow.hp = 5
    const f = g.spawn('walker', m.x + 0.6, m.z, { alert: true })
    f.wait = 0
    run(5, () => m.down)
    expect([m.down, s.follow.hp]).toEqual([true, 0])
    alone()
    // Without him there is no way out.
    Object.assign(s, { x: 0, z: g.world.edge + 0.9 })
    g.update(DT)
    expect([g.panel.mode, $('#toast').textContent]).toEqual([null, 'Он ранен. Вернитесь и поднимите его'])
    Object.assign(s, { x: m.x + 0.6, z: m.z })
    run(0.2, () => { alone() })
    g.use(m)
    run(3, () => { alone() })
    expect([m.down, s.follow.hp > 50]).toEqual([false, true])
    run(60, () => { alone(); return way() < 1.4 })
    expect(way()).toBeLessThan(1.5)
    await travel(0)
    expect([s.follow, !!s.folk.carpenter, g.mate]).toEqual([null, true, null])
  }, 20000)

  it('small packs that come after them on the way start in the wood as well, never beside the two', () => {
    alone()
    work()
    run(6, () => { alone(); return title() })
    answer()
    alone()
    let seen = 0
    run(40, () => {
      for (const f of g.foes) { seen++; expect([Math.hypot(f.x - s.x, f.z - s.z) > 8, Math.hypot(f.x - g.mate.x, f.z - g.mate.z) > 7.5, g.world.blocked(f.x, f.z, 0.25)]).toEqual([true, true, false]) }
      alone()
      return s.follow.left <= 0
    })
    expect([seen, s.follow.left]).toEqual([12, 0])
  })

  it('if the hero falls on the way, the door stays open and he waits inside: next time a word is enough', async () => {
    alone()
    work()
    run(6, () => { alone(); return title() })
    answer()
    s.risen = true
    s.hp = 1
    const f = g.spawn('walker', s.x + 0.6, s.z, { alert: true })
    f.wait = 0
    run(5, () => { s.hp = Math.min(s.hp, 1); return title() })
    expect(title()).toBe('Вы потеряли сознание')
    answer()
    expect([s.zone, s.follow, g.mate, s.count['out:carpenter']]).toEqual([0, null, null, 1])
    s.hp = 100
    await travel(1)
    const o = lodge(), { door, light, nailed } = o.g.userData
    expect([o.empty, o.open, !!o.node, door.rotation.y < -1, light.visible, nailed.parts.every((p: any) => p.down), g.foes.some((v: any) => v.post)]).toEqual([false, true, false, true, true, true, false])
    alone()
    before()
    run(0.2)
    expect($('#tip').textContent).toBe('Позвать его')
    const saws = [weapon(), inBag('chainsaw')]
    g.use(g.nearest())
    expect([g.mate.z < o.z + 1.2, s.follow.k]).toEqual([true, 'carpenter'])
    run(6, title)
    expect([title(), [weapon(), inBag('chainsaw')]]).toEqual(['Он свободен', saws])
    answer()
    // It was quiet: nobody comes.
    expect(g.foes.length).toBe(0)
  }, 20000)

  it('if he falls before the door is open, it is boarded up again', async () => {
    alone()
    work(7)
    expect(s.open.lodge).toBe(7)
    s.risen = true
    s.hp = 1
    const f = g.spawn('walker', s.x + 0.6, s.z, { alert: true })
    f.wait = 0
    run(5, () => { s.hp = Math.min(s.hp, 1); return title() })
    answer()
    s.hp = 100
    await travel(1)
    expect([s.open.lodge, lodge().open, lodge().g.userData.nailed.parts.some((p: any) => p.down), g.foes.filter((v: any) => v.post).length]).toEqual([undefined, false, false, 2])
  }, 20000)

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
    expect([s.track, $('#speech').textContent]).toEqual(['lodge', 'Дымом тянет. Кто-то топит печь.'])
    // Once he is out, it is only a post.
    before()
    work()
    Object.assign(s, { x: post.x - 0.9, z: post.z })
    expect(g.nearest() === post).toBe(false)
  })
})

describe('Sever lodge after a new start', () => {
  it('the page goes away at every stage, and the game goes on where it was', async () => {
    await wood()
    for (const n of [0, 1, HALF, ALL - 1]) {
      alone()
      if (n) work(n)
      const save = JSON.parse(localStorage.getItem(KEY)!)
      expect(save.open.lodge || 0).toBe(n)
      await reload()
      expect([s.zone, s.open.lodge || 0, lodge().g.userData.nailed.parts.filter((p: any) => p.down).length, lodge().empty]).toEqual([1, n, n, false])
    }
    // The door is just open, and he has not said a word yet.
    alone()
    work()
    expect([g.panel.mode, weapon()]).toEqual([null, 'machete'])
    await reload()
    expect([s.follow, weapon(), s.gear.weapon.w, inBag('machete'), g.mate.k, lodge().empty, lodge().g.userData.light.visible]).toEqual([{ k: 'carpenter', hp: 100, left: 12 }, 'chainsaw', 40, 1, 'carpenter', true, true])
    // On the way home, and at home.
    await reload()
    expect([s.follow.k, weapon(), inBag('machete'), g.mate.k]).toEqual(['carpenter', 'chainsaw', 1, 'carpenter'])
    await travel(0)
    await reload()
    expect([s.follow, !!s.folk.carpenter]).toEqual([null, true])
    // The empty lodge stays, open and without smoke or guards.
    await travel(1)
    expect([lodge().empty, lodge().g.userData.light.visible, g.foes.some((f: any) => f.post), g.nearest() === lodge()]).toEqual([true, true, false, false])
  }, 60000)

  it('an old game that has the gunsmith already: he can be found as well, and nothing of the gunsmith is lost', async () => {
    await wood()
    const old = JSON.parse(JSON.stringify(s))
    for (const k of ['home', 'income']) delete old[k]
    for (const k of Object.keys(old.count)) if (/carpenter|lodge|chainsaw|smoke/.test(k)) delete old.count[k]
    Object.assign(old, { zone: 0, x: 4, z: 4, folk: { gunsmith: { x: -12, z: 8, t: 0 } }, prints: [1], step: 40 })
    await load(old)
    if (g.panel.mode) g.panel.close(true)
    expect([Object.keys(s.folk), s.prints]).toEqual([['gunsmith'], [1]])
    await travel(1)
    expect([lodge().empty, lodge().node.tool, g.foes.filter((f: any) => f.post).length]).toEqual([false, 'boards', 2])
    alone()
    work()
    run(6, () => { alone(); return title() })
    answer()
    alone()
    await travel(0)
    expect(Object.keys(s.folk).sort()).toEqual(['carpenter', 'gunsmith'])
  }, 60000)
})

describe('Sever smoke', () => {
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
    expect([s.count['once:smoke'], $('#speech').textContent]).toEqual([1, 'Дымом тянет. Кто-то топит печь.'])
  }, 20000)
})
