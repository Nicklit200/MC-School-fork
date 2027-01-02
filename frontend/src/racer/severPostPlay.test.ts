import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { FOES, ITEMS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { POST } from '../../sever/sentry.js'
// @ts-ignore: plain JS game module
import { field, many, shootout } from '../../sever/tools/postfighter.js'

// Shoot-outs with the sentries in the real game, without a picture: what his thumbs do, and what a robot with such thumbs pays for it. The rules alone are in severPost.test.ts.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })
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
  // The picture of his iPhone.
  Object.assign(window, { innerWidth: 852, innerHeight: 393 })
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

let g: any, s: any, dice = 7, now = 1e5
const luck = () => { dice = (dice * 1103515245 + 12345) & 0x7fffffff; return dice / 0x7fffffff }
const DT = 1 / 30, $ = (q: string) => document.querySelector(q) as HTMLElement
const run = (sec: number, each?: () => unknown) => { for (let t = 0; t < sec - 1e-9; t += DT) { g.update(DT); g.animate(DT); if (each?.()) return t + DT } return null }
const words = () => [...document.querySelectorAll('#floats span')].map((e) => e.textContent)
const C = Math.cos(0.62), N = Math.sin(0.62), walk = (x: number, z: number) => g.stick(x * C - z * N, x * N + z * C)
// Somebody like him: his pistol, his legs, his clothes. And somebody who has just begun.
function dressed(who = 'his') {
  const his = who === 'his'
  s.skills = his ? { gather: 4, smith: 2, legs: 4, roll: 2, shoot: 3, melee: 1, health: 1, lock: 2 } : {}
  Object.assign(s.gear, { weapon: null, knife: null, back: null, quick: null, gun: his ? { k: 'pistol', n: 1, w: 900, mods: ['silencer', 'laser', 'bigmag'] } : { k: 'pistol', n: 1, w: 900 }, head: null, body: inv.make('jacket'), legs: inv.make('jeans'), feet: inv.make('boots') })
  if (his) for (const k of ['bikehelm', 'bikejacket', 'bikepants', 'bikeboots']) { const slot = ITEMS[k]?.slot; if (slot) s.gear[slot] = inv.make(k) }
  s.hp = inv.maxHp(s)
  g.changed()
}
const post = (x: number, z: number, o = {}) => g.spawn('sentry', x, z, { guard: true, id: 'p' + Math.random(), keeps: { dir: Math.atan2(-x, -z), first: false }, ...o })

beforeAll(async () => {
  document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
  // @ts-ignore: plain JS game module
  const game = await import('../../sever/game.js')
  await game.ready
  g = (window as any).sever
  s = g.s
  s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  Object.assign(s, { step: 99, trips: 5 })
  Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, kill: 1, house: 1, 'once:roll': 1, 'once:sly': 1, 'once:zipgun': 1, 'once:two': 1, 'open:chest': 1, 'kill:sentry': 1, 'once:fire': 1, 'told:loads': 9, 'met:sentry': 1, 'once:heals': 1, 'once:noroll': 1 })
  g.arrive(1)
  if (g.panel.mode) g.panel.close(true)
}, 180000)
function stage(blocks: any[] = [], who = 'his') {
  vi.restoreAllMocks()
  dice = 7
  vi.spyOn(Math, 'random').mockImplementation(luck)
  for (const f of g.foes.splice(0)) f.g.removeFromParent()
  g.firing = false; g.stick(0, 0); g.setSneak(false); g.setAuto(false)
  field(g, blocks)
  g.kinds.clear()
  Object.assign(s, { x: 0, z: 0, l: 0, food: 90, water: 90, xp: 0, dead: [], follow: null, buff: null })
  dressed(who)
  run(0.3)
  s.hp = inv.maxHp(s)
}
beforeEach(() => stage())
const wall = [0, 0.75, 1, 0.28, 0, 0.86] as any, bags = [0, 6.7, 1.2, 0.24, 0, 0.8, { stuff: 'sand' }] as any

describe('Sever sentries in the real game: what his thumbs do', () => {
  it('behind something he goes down by himself, without the button, and is as fast as ever', () => {
    stage([wall, bags])
    const f = post(0, 7.5, { alert: true }), posts = g.kinds.posts
    expect(run(2, () => posts.kneels)).toBeTruthy()
    run(0.3)
    expect([$('#sneak').classList.contains('on'), s.hp === inv.maxHp(s)]).toEqual([false, true])
    // Along the block he walks at his full pace, and where it ends he stands up.
    const pace = () => { const x = s.x, z = s.z; g.update(DT); return Math.hypot(s.x - x, s.z - z) / DT }
    walk(1, 0); run(0.1)
    expect([posts.kneels, pace() > 4.5]).toEqual([true, true])
    run(0.35)
    expect(posts.kneels).toBe(false)
    g.stick(0, 0)
    // Without anybody who fires nothing of it happens.
    f.hp = 0; g.foes.splice(0).forEach((q: any) => q.g.removeFromParent()); g.kinds.clear()
    Object.assign(s, { x: 0, z: 0 }); run(1)
    expect([posts.kneels, posts.some]).toEqual([false, false])
  })
  it('holds the button: up, and it goes off as soon as somebody shows himself. Lets go: hidden at once', () => {
    stage([wall, bags])
    const f = post(0, 7.5, { alert: true }), posts = g.kinds.posts
    run(0.2)
    g.firing = true
    // He is down behind his bags: nobody to shoot at, and no word of it. The button stays pressed, he stands ready.
    expect(run(0.25, () => f.hp < f.spec.hp || !f.sits)).toBeNull()
    expect([posts.kneels, $('#toast').className]).toEqual([false, ''])
    expect(run(3, () => f.do === 'lift')).toBeTruthy()
    expect(run(1.3, () => f.hp < f.spec.hp), 'his shots reach him over the bags').toBeTruthy()
    // It bangs, he lets go: nothing reaches him.
    expect(run(2, () => f.do === 'burst')).toBeTruthy()
    run(0.3); g.firing = false; g.update(DT)
    expect([posts.kneels, posts.hidden]).toEqual([true, true])
    run(1.6)
    expect(s.hp).toBe(inv.maxHp(s))
  })
  it('one of them has fallen and the next one is still far away: the button stays pressed, and no word of it', () => {
    stage([wall])
    const a = post(0, 7.5, { alert: true })
    post(0, 19)
    run(1)
    g.kill(a)
    g.firing = true
    run(2)
    expect($('#toast').className).toBe('')
    // Somebody comes up before him: it goes off, and his thumb has never left the glass.
    const c = post(0, 7.5, { alert: true })
    expect(run(4, () => c.hp < c.spec.hp)).toBeTruthy()
  })
  it('without a sentry the button says as ever that there is nobody, and lets go', () => {
    g.firing = true
    run(0.2)
    expect($('#toast').textContent).toContain('Цели не видно')
  })
  it('one press with the stick pushed is a roll, a second one right after it is not another one', () => {
    post(0, 7.5, { alert: true }); run(0.3)
    const water = s.water
    walk(1, 0); g.duck(now)
    run(0.2); g.duck(now + 200)
    run(0.5)
    expect([s.x > 2.8, water - s.water > 3, water - s.water < 5, $('#sneak').classList.contains('on')]).toEqual([true, true, true, false])
    now += 5000
    // The stick at rest: everything is as it was.
    g.stick(0, 0); run(1.6); g.duck(now); run(0.6)
    expect($('#sneak').classList.contains('on')).toBe(true)
    now += 5000; g.duck(now); run(0.1)
    expect($('#sneak').classList.contains('on')).toBe(false)
    now += 5000
  })
  it('whoever has not learnt to roll is not brought to his knees, and hears once how to', () => {
    stage([], 'green')
    delete s.count['once:noroll']
    post(0, 7.5, { alert: true }); run(0.3)
    walk(1, 0); g.duck(now); now += 5000
    run(0.1)
    expect([$('#sneak').classList.contains('on'), s.count['once:noroll']]).toEqual([false, 1])
  })
  it('he counts as four metres nearer than he is, and whoever is right before him comes first all the same', () => {
    const f = post(0, 8, { alert: true }); run(0.2)
    f.do = ''; const near = g.spawn('walker', 1.2, 2.7, { alert: true, id: 'w' + Math.random() })
    const pick = () => { g.firing = true; for (let i = 0; i < 40 && f.hp === f.spec.hp && near.hp === near.spec.hp; i++) { near.x = near.home.x; near.z = near.home.z; g.update(DT) } g.firing = false; return near.hp < near.spec.hp ? 'walker' : f.hp < f.spec.hp ? 'sentry' : 'nobody' }
    expect(pick()).toBe('walker')
    Object.assign(near, { hp: near.spec.hp, home: { x: 2.6, z: 5.4 }, x: 2.6, z: 5.4 }); f.hp = f.spec.hp; s.hp = inv.maxHp(s)
    run(0.6)
    expect(pick()).toBe('sentry')
  })
  it('looks at whoever has the turn from afar, and the triangle lies under him', () => {
    stage([bags])
    const f = post(0, 7.5, { alert: true })
    g.face(Math.PI)
    run(2.2, () => f.do === 'lift')
    run(0.5)
    const turn = g.hero().g.rotation.y
    expect(Math.cos(turn - Math.atan2(f.x - s.x, f.z - s.z))).toBeGreaterThan(0.9)
  })
  it('by himself he works no longer as soon as somebody fires at him', () => {
    post(0, 7.8, { alert: true })
    g.setAuto(true)
    // He is on his way to something.
    g.walkTo({ x: 9, z: 1, l: 0 })
    run(4, () => !g.auto)
    expect([g.auto, words().join()]).toEqual([false, expect.stringContaining('Стреляют! Дальше сами')])
  })
  it('the picture leans over to them and is a little wider, and comes back', () => {
    const wide = () => g.kinds.posts.wide
    expect(wide()).toBeCloseTo(1, 3)
    const f = post(0, 8, { alert: true }); run(3)
    expect([wide() > 1.14, Math.hypot(g.kinds.posts.lean.x, g.kinds.posts.lean.z) > 2.8, Math.hypot(g.kinds.posts.lean.x, g.kinds.posts.lean.z) < 4.6]).toEqual([true, true, true])
    f.g.removeFromParent(); g.foes.length = 0; run(3)
    expect([wide() < 1.01, Math.hypot(g.kinds.posts.lean.x, g.kinds.posts.lean.z) < 0.1]).toEqual([true, true])
  })
})

describe('Sever sentries in the real game: what they do', () => {
  it('a roll goes through a burst, and that is said once', () => {
    const f = post(0, 7, { alert: true })
    run(3, () => f.do === 'burst' && f.fired > 5)
    walk(1, 0); g.duck(now); now += 5000
    const had = s.hp
    run(0.3)
    expect(s.hp).toBe(had)
    expect(words().filter((t) => t === 'Мимо').length).toBeLessThan(2)
  })
  it('a bullet does not move him from his bags, and after a blow he goes back to them', () => {
    stage([bags])
    const f = post(0, 7.5, { alert: true }), off = () => Math.hypot(f.x - f.home.x, f.z - f.home.z)
    let most = 0
    g.firing = true
    run(6, () => { most = Math.max(most, off()); return f.hp < 60 })
    expect([f.hp < 90, most < 0.05], f.hp + ' ' + most).toEqual([true, true])
    g.firing = false
    // He takes the step as soon as he is not firing.
    f.x += 0.6
    expect(run(7, () => off() < 0.15)).toBeTruthy()
  })
  it('he bears what he should, falls to one stab from behind, and nobody else does', () => {
    expect([FOES.sentry.hp, POST.hp]).toEqual([120, 120])
    const f = post(0, 1.2, {})
    f.keeps.dir = f.dir = f.watch7 = 0
    s.gear.knife = { k: 'knife', n: 1, w: 99 }; g.changed()
    g.setSneak(true); run(0.1)
    g.face(0); g.attack(); run(0.6)
    expect([f.hp <= 0, g.foes.length]).toEqual([true, 0])
  })
  it('his automatic is found on the first one of his life, nearly used up and never to be mended', () => {
    delete s.count['kill:sentry']
    const f = post(0, 5, {}), had = g.corpses.length
    g.kill(f)
    const c = g.corpses.at(-1)
    expect(g.corpses.length).toBe(Math.min(14, had + 1))
    expect(c.store.list.find((o: any) => o?.k === 'smg')).toMatchObject({ w: 45, fix: 3 })
  })
  it('nearer than two metres he strikes with the butt and does not fire', () => {
    const f = post(0, 1.6, { alert: true })
    let fires = false
    run(3, () => { fires ||= f.do === 'lift' || f.do === 'burst'; return s.hp < inv.maxHp(s) })
    expect([fires, s.hp < inv.maxHp(s)]).toEqual([false, true])
  })
  it('nobody fires from outside the picture', () => {
    stage([])
    const f = post(0, 9, { alert: true })
    let bad = 0
    for (const a of [0, 1, 2, 3, 4, 5, 6]) {
      Object.assign(f, { x: Math.sin(a) * 9, z: Math.cos(a) * 9, do: '', alert: true, woke: false, glass: 0 }); g.kinds.posts.clear()
      run(4, () => { if (f.do === 'lift' && f.n < 0.05) for (const h of [0.1, 1.75]) { const [x, y] = g.project(f.x, h, f.z); if (x < 10 || x > 842 || y < 10 || y > 383) bad++ } s.hp = inv.maxHp(s); return false })
    }
    expect(bad).toBe(0)
  })
  it('in the dark his lamp finds whoever stands in it, whatever he wears, and nobody who is down behind something', () => {
    const was = g.world.mood.dark
    g.world.mood.dark = true
    stage([wall])
    const f = post(0, 8.6)
    g.setSneak(true)
    expect(run(16, () => f.alert), 'crouched behind the block').toBeNull()
    g.setSneak(false)
    expect(run(16, () => f.alert), 'upright behind it').toBeTruthy()
    g.world.mood.dark = was
  })
  it('the first one of his life finds him early, and has less in him', () => {
    delete s.count['kill:sentry']
    const f = post(0, 13, { keeps: { dir: Math.PI + 0.8, first: true } })
    expect(run(2.5, () => f.alert)).toBeTruthy()
    run(0.2)
    expect([f.spec.hp, f.hp, f.sits]).toEqual([90, 90, false])
    s.count['kill:sentry'] = 1
  })
  it('he keeps looking where he looks, whoever else is put up around him', () => {
    const f = post(4, 9, { keeps: { dir: 1, first: false } })
    run(1)
    expect(Math.abs(f.dir - 1)).toBeLessThan(0.9)
  })
  it('whoever hides too long is looked for, slowly and around what stands in the way', () => {
    stage([[0, 0.75, 1.6, 0.28, 0, 0.86], bags])
    const f = post(0, 7.5, { alert: true })
    // Two bursts into the block at the most, and then he comes.
    run(12, () => f.do === 'seek')
    expect(f.do).toBe('seek')
    const from = Math.hypot(f.x - s.x, f.z - s.z)
    run(2)
    expect(from - Math.hypot(f.x - s.x, f.z - s.z)).toBeGreaterThan(1.5)
  })
})

describe('Sever shoot-outs, played by a robot', () => {
  const go = (who: string, n: number, o: any) => many(g, n, o, () => dressed(who))
  it('behind something, with a thumb that lets go when it bangs, it costs next to nothing; in the open and with the button held a good part of his health', () => {
    const good = go('his', 3, { cover: true, manner: 'pre' }), open = go('his', 3, { manner: 'stand' })
    expect([good.won, good.lost < 12], JSON.stringify(good)).toEqual([100, true])
    expect(open.lost, JSON.stringify(open)).toBeGreaterThan(20)
  }, 120000)
  it('whoever runs for cover when the first bullet falls beside him gets there', () => {
    const runs = [1.5, 3].map((away) => go('his', 5, { cover: true, manner: 'flees', away, shoots: true }).clean)
    expect(Math.min(...runs), JSON.stringify(runs)).toBeGreaterThanOrEqual(80)
  }, 120000)
  // FIGHTS=20 OUT=file: the whole table, as it stands in the report.
  const F = +(process.env.FIGHTS || 0)
  it.runIf(F > 0)('measures the whole table', () => {
    const rows: string[] = existsSync(process.env.OUT || '') ? readFileSync(process.env.OUT!).toString().trim().split('\n').slice(1) : [], only = process.env.ONLY || ''
    const all: [string, string, any][] = [
      ['HE: behind something, lets go when it bangs', 'his', { cover: true, manner: 'pre' }], ['HE: behind something, slow thumb', 'his', { cover: true, manner: 'pre', react: [0.6, 0.9] }],
      ['HE: behind something, never lets go', 'his', { cover: true, manner: 'stand' }], ['HE: in the open, stands and never lets go', 'his', { manner: 'stand' }], ['HE: in the open, walks sideways, never lets go', 'his', { manner: 'strafe', long: 30 }],
      ['HE: in the open, runs while they fire', 'his', { manner: 'rhythm', long: 30 }], ['HE: in the open, runs while they fire, rolls', 'his', { manner: 'rhythm', long: 30, roll: true }], ['HE: runs around the bags while he loads', 'his', { cover: true, manner: 'charge' }], ['HE: runs around the bags while he loads, rolls', 'his', { cover: true, manner: 'charge', roll: true }],
      ['BEGINNER: behind something, lets go when it bangs', 'green', { cover: true, manner: 'pre' }], ['BEGINNER: runs around the bags while he loads', 'green', { cover: true, manner: 'charge' }], ['BEGINNER: in the open, runs while they fire', 'green', { manner: 'rhythm', long: 30 }],
      ...[1, 2, 3, 4].map((away) => ['HE: fires, runs for cover at the first bullet, ' + away + ' m', 'his', { cover: true, manner: 'flees', shoots: true, away }] as [string, string, any]),
      ...[1, 2, 3, 4].map((away) => ['BEGINNER: fires, runs for cover at the first bullet, ' + away + ' m', 'green', { cover: true, manner: 'flees', shoots: true, away }] as [string, string, any]),
    ]
    for (const [name, who, o] of all) for (const [tag, more] of [['first', { n: 1, first: true }], ['1', { n: 1 }], ['2', { n: 2 }], ['3', { n: 3 }]] as [string, any][]) {
      const key = name + '\t' + tag
      if (o.manner === 'flees' && +tag > 1) continue
      if ((only && !key.includes(only)) || rows.some((r) => r.startsWith(key + '\t'))) continue
      dice = 7
      const v = go(who, F, { ...o, ...more })
      rows.push([key, v.won, v.lost, v.sec, v.hits, v.worst, v.clean].join('\t'))
      if (process.env.OUT) writeFileSync(process.env.OUT, ['how\tposts\twon%\tlost\tsec\thits\tworst\tunhurt%', ...rows].join('\n') + '\n')
    }
    console.log(rows.join('\n'))
    expect(rows.length).toBeGreaterThan(0)
  }, 6e6)
})
