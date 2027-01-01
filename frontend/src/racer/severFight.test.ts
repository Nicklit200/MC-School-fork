import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { measure } from '../../sever/tools/fighter.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { FOES, ITEMS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import * as quiet from '../../sever/stealth.js'
// @ts-ignore: plain JS game module
import { LANDS } from '../../sever/wild.js'

// How hard a fight is: a robot with the eyes and the thumbs of a player fights in the real game without a picture. Only the renderer is
// made of paper, and nobody loads the pictures of the big places.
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

let g: any, s: any
// Dice that are the same every time.
let dice = 7
const luck = () => { dice = (dice * 1103515245 + 12345) & 0x7fffffff; return dice / 0x7fffffff }
const dressed = () => { Object.assign(s.gear, { knife: null, back: null, quick: null, head: null, body: inv.make('jacket'), legs: inv.make('jeans'), feet: inv.make('boots') }); s.skills = {} }

beforeAll(async () => {
  document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
  // @ts-ignore: plain JS game module
  const game = await import('../../sever/game.js')
  await game.ready
  g = (window as any).sever
  s = g.s
  g.items = ITEMS
  s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
}, 180000)

// Out of the yard into the wood, and there an open field: neither trees nor walls.
let out = false
function field(open = true) {
  if (!out) {
    out = true
    Object.assign(s, { step: 99, trips: 5 })
    Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, kill: 1, house: 1, 'once:roll': 1, 'once:sly': 1, 'once:zipgun': 1, 'once:two': 1, 'open:chest': 1 })
    g.arrive(1)
    if (g.panel.mode) g.panel.close(true)
  }
  if (!open) return
  Object.assign(g.world, { blocked: () => false, between: () => null, inHouse: () => false, path: () => [], edge: 90 })
  g.world.objects.length = 0
}
const DT = 1 / 30, $ = (q: string) => document.querySelector(q) as HTMLElement
const run = (sec: number, each?: () => unknown) => { for (let t = 0; t < sec - 1e-9; t += DT) { g.update(DT); if (each?.()) return t + DT } return null }
const empty = () => { for (const f of g.foes.splice(0)) f.g.removeFromParent() }

describe('Sever quiet work: the rules', () => {
  const foe = (k: string, o = {}) => ({ x: 0, z: 0, dir: 0, hp: FOES[k].hp, spec: FOES[k], alert: false, act: 0, ...o })

  it('takes one of the many at once, and the stronger he is the less', () => {
    expect(['walker', 'runner', 'farmer', 'citizen'].map((k) => quiet.takes(foe(k)))).toEqual(['walker', 'runner', 'farmer', 'citizen'].map((k) => FOES[k].hp))
    expect(['heavy', 'cop', 'riot'].map((k) => quiet.takes(foe(k)))).toEqual([144, 126, 108])
    expect(['soldier', 'brute'].map((k) => quiet.takes(foe(k)))).toEqual([87, 160])
    expect([quiet.takes(foe('boss'), false, true), quiet.takes(foe('zero'))]).toEqual([62, 130])
    // With nothing but his hands half of it.
    expect([quiet.takes(foe('walker'), true), quiet.takes(foe('heavy'), true)]).toEqual([20, 72])
  })

  it('works from behind and from the side, not from before him, and not when he has noticed', () => {
    const at = (x: number, z: number, o = {}) => quiet.ready(foe('walker', o), { x, z })
    expect([at(0, -1.5), at(1.5, 0), at(-1.5, 0), at(0, 1.5), at(0.5, 1.4)]).toEqual([true, true, true, false, false])
    expect([at(0, -1.5, { alert: true }), at(0, -1.5, { act: 0.2 }), at(0, -1.5, { sleep: true }), at(0, -1.5, { hp: 0 })]).toEqual([false, false, false, false])
  })

  it('lets him come as near as his blow reaches, from behind and from the side, whatever he holds and whoever it is', () => {
    for (const [k, spec] of Object.entries(FOES) as [string, any][]) {
      if (spec.timid) continue
      for (const [x, z] of [[0, -1], [1, 0], [-1, -0.2]]) expect(quiet.eyes(foe(k), { x, z }, true), k).toBeLessThan(1.45 + spec.size * 0.45 - 0.3)
      // Before his eyes he has to keep clear of him, and upright he is seen from far away.
      expect(quiet.eyes(foe(k), { x: 0, z: 1 }, true), k).toBeGreaterThan(2)
      expect(quiet.eyes(foe(k), { x: 0, z: 1 }, false), k).toBe(spec.sight)
    }
  })

  it('finds no ring in which everybody looks at everybody: those who stand together look about the same way', () => {
    const turned = (a: number) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))
    for (let n = 0; n < 40; n++) {
      const list = Array.from({ length: 3 }, (_, i) => foe('walker', { x: 6 + Math.sin(i * 2.1) * 1.5, z: 4 + Math.cos(i * 2.1) * 1.5, home: {} })) as any[]
      quiet.muster(list, [0, 0])
      for (const a of list) for (const b of list) expect(turned(a.dir - b.dir)).toBeLessThan(0.95)
      // So at least one of them can be reached from behind without one of the others looking on.
      expect(list.some((f) => list.every((o) => { const x = f.x - Math.sin(f.dir) * 1.5, z = f.z - Math.cos(f.dir) * 1.5; return o === f || Math.hypot(x - o.x, z - o.z) > quiet.eyes(o, { x, z }, true) }))).toBe(true)
    }
  })

  it('turns round now and then, and slowly enough to wait for it', () => {
    const f = foe('walker', { home: { x: 0, z: 0 }, guard: true, think: 1 }) as any
    let was = f.dir, most = 0, all = 0, still = 0
    for (let t = 0; t < 240; t += DT) { const go = quiet.stroll(f, DT); if (go) { f.x += go[0] * 0.57 * DT; f.z += go[1] * 0.57 * DT } const d = Math.abs(Math.atan2(Math.sin(f.dir - was), Math.cos(f.dir - was))); most = Math.max(most, d / DT); all += d; if (!d && !go) still += DT; was = f.dir }
    expect(most).toBeLessThan(1.3)
    // He does turn, and most of the time he stands.
    expect(all).toBeGreaterThan(6)
    expect(still).toBeGreaterThan(100)
  })
})

describe('Sever beginning of the game', () => {
  it('goes well with the bat out of the car: one stands up before him, the other one at the house he takes from behind', () => {
    vi.spyOn(Math, 'random').mockImplementation(luck)
    expect([s.zone, s.trips, s.gear.weapon]).toEqual([0, 0, null])
    while (g.panel.mode) g.panel.close(true)
    s.gear.weapon = s.truck[0]
    s.truck[0] = null
    s.count['equip:weapon'] = 1
    g.changed()
    g.setAuto(true)
    const first = run(40, () => s.kills > 0)
    expect(first).not.toBeNull()
    expect(s.hp).toBeGreaterThan(55)
    // Then he comes to the house.
    const [other] = g.foes
    g.setAuto(false)
    Object.assign(s, { x: other.x + 5, z: other.z + 6, hp: 100 })
    g.unstick(s)
    expect(other.alert).toBe(false)
    let n = 0
    g.setAuto(true)
    run(60, () => { if (process.env.DEBUG && !(n++ % 20)) console.log(s.x.toFixed(1), s.z.toFixed(1), g.auto, $('#sneak').className, s.hp, g.job?.o?.t, g.way && g.way.list.length, other.alert, other.x.toFixed(1), other.z.toFixed(1), other.dir.toFixed(1), other.hp); if (!g.auto) g.setAuto(true); return s.kills > 1 })
    expect([s.kills, s.hp > 50]).toEqual([2, true])
    expect(s.count.quiet || 0).toBeGreaterThanOrEqual(1)
    g.setAuto(false)
    vi.restoreAllMocks()
  }, 120000)
})

describe('Sever quiet work in the game', () => {
  const stage = (o: any = {}) => { field(); empty(); dressed(); Object.assign(s, { x: 0, z: 0, l: 0, hp: 100, food: 90, water: 90, xp: 0 }); s.gear.weapon = o.hand === null ? null : { k: o.hand || 'axe', n: 1, w: 40 }; s.gear.gun = null; if (o.knife) s.gear.knife = { k: 'knife', n: 1 }; g.setSneak(false); g.setAuto(false); g.changed(); run(7) ; s.hp = 100; $('#floats').querySelectorAll('span').forEach((e) => e.remove()) }
  // Somebody before the hero who looks away from him.
  const foe = (k: string, x = 0, z = 1.7, dir = 0) => { const f = g.spawn(k, x, z, { guard: true }); Object.assign(f, { dir, look2: dir, watch: dir, think: 99 }); return f }
  const said = () => [...document.querySelectorAll('#floats span')].map((e) => e.textContent)
  const stab = () => { g.setSneak(true); run(0.2); g.attack(); run(0.5) }

  it('one blow, whatever he holds: nobody hears it, the blade does not suffer, and it brings half as much again', () => {
    for (const hand of ['axe', 'pick', 'bat', 'spear', 'sledge']) {
      stage({ hand })
      const f = foe('walker'), near = foe('walker', 1.2, 2.2), far = foe('walker', -1.8, 2.2)
      stab()
      expect([g.foes.includes(f), near.alert, far.alert], hand).toEqual([false, true, false])
      expect([s.gear.weapon.w, s.xp, s.hp], hand).toEqual([40, Math.round(FOES.walker.xp * 1.5), 100])
      expect(said()).toContain('Тихо')
    }
  })

  it('shows that it can be done: a blade over his head and the same one on the button, and only then', () => {
    stage()
    g.setSneak(true)
    const f = foe('walker', 0, 4), sign = () => { run(0.1); g.animate(0.01); return [$('#hit').classList.contains('sly'), !$('#blade').hidden] }
    expect(sign()).toEqual([false, false])
    f.z = 1.7
    expect(sign()).toEqual([true, true])
    // He turns round to him.
    f.dir = f.look2 = Math.PI
    expect(sign()).toEqual([false, false])
    f.alert = false
    f.dir = f.look2 = 0
    expect(sign()).toEqual([true, true])
    // Whoever stands up behind him is heard at once.
    g.setSneak(false)
    run(0.5)
    g.setSneak(true)
    expect([f.alert, ...sign()]).toEqual([true, false, false])
  })

  it('only hurts whoever is strong, who reels then, and without a blade half of it', () => {
    const left = (k: string, o = {}) => { stage(o); const f = foe(k); stab(); return [f.spec.hp - f.hp, f.stun > 0, f.alert] }
    expect(left('heavy')).toEqual([144, true, true])
    expect(left('boss')).toEqual([62, false, true])
    expect(left('walker', { hand: null })).toEqual([20, true, true])
    // The knife at his belt does as well, and it does not break by this.
    stage({ hand: null, knife: true })
    const f = foe('walker')
    stab()
    expect([g.foes.includes(f), s.gear.knife?.k]).toEqual([false, 'knife'])
  })

  it('one bullet that hits fells one of the many, out of a home made gun as well, whatever the dice say', () => {
    for (const k of ['zipgun', 'pistol']) for (const v of [0, 0.5]) {
      stage({ hand: null })
      s.gear.gun = { k, n: 1, w: 9 }
      const f = g.spawn('walker', 0, 4, { alert: true })
      vi.spyOn(Math, 'random').mockReturnValue(v)
      g.fire()
      vi.restoreAllMocks()
      expect(g.foes.includes(f), k + ' ' + v).toBe(false)
    }
  })

  it('tells him once how it is done, at the button for it', () => {
    stage()
    delete s.count['once:sly']
    const f = foe('walker', 0, 6)
    run(0.5)
    g.animate(0.01)
    expect([s.count['once:sly'] === 1 || !f.g.visible, quiet.HINT.length <= 48]).toEqual([true, true])
  })
})

describe('Sever fights', () => {
  // FIGHTS=20 OUT=file: the whole table, as it stands in the report. What stands in the file already is not measured again.
  const N = +(process.env.FIGHTS || 0)
  it('one with an axe is work, two are death for whoever only stands there, and a good weapon changes everything', () => {
    field()
    vi.spyOn(Math, 'random').mockImplementation(luck)
    const go = (kinds: string[], k: string, manner: string, n = 4) => { dressed(); dice = 7; const gun = ITEMS[k].slot === 'gun'; return measure(g, n, { kinds, hand: gun ? null : k, gun: gun ? k : null, manner }) }, W = 'walker'
    const one = go([W], 'axe', 'stands')
    expect([one.blows, one.won]).toEqual([7, 100])
    expect([one.lost > 22, one.lost < 50], 'about a third of his health: ' + one.lost).toEqual([true, true])
    // Whoever steps back in time is hardly touched.
    expect(go([W], 'axe', 'back').lost).toBeLessThan(13)
    expect(go([W, W], 'axe', 'stands', 2).won).toBe(0)
    expect(go([W, W], 'machete', 'stands').lost).toBeLessThan(35)
    expect(go([W], 'machete', 'stands').blows).toBe(2)
    expect(go([W, W, W], 'smg', 'stands').lost).toBeLessThan(10)
    // From behind hardly anybody gets to strike at all.
    const sly = go([W, W], 'axe', 'sly', 3)
    expect([sly.won, sly.lost < 12, sly.blows < 4], JSON.stringify(sly)).toEqual([100, true, true])
    vi.restoreAllMocks()
  }, 180000)
  it.runIf(N > 0)('measures the whole table', () => {
    const rows: string[] = existsSync(process.env.OUT || '') ? readFileSync(process.env.OUT!).toString().trim().split('\n').slice(1) : [], T0 = Date.now()
    field()
    vi.spyOn(Math, 'random').mockImplementation(luck)
    const teams: Record<string, string[]> = JSON.parse(process.env.TEAMS || 'null') || { one: ['walker'], two: ['walker', 'walker'], three: ['walker', 'walker', 'walker'], runner: ['runner'], heavy: ['heavy'], soldier: ['soldier'] }
    const arms = (process.env.ARMS || 'fist,axe,bat,nailbat,machete,zipgun,pistol,smg').split(','), manners = (process.env.HOW || 'stands,back,clumsy,sly').split(',')
    for (const [name, kinds] of Object.entries(teams)) for (const k of arms) for (const manner of manners) {
      const gun = ITEMS[k]?.slot === 'gun'
      if ((gun && manner === 'sly') || rows.some((r) => r.startsWith([name, k, manner, ''].join('\t')))) continue
      dressed()
      dice = 7
      const v = measure(g, N, { kinds, hand: gun || k === 'fist' ? null : k, gun: gun ? k : null, manner })
      rows.push([name, k, manner, v.won, v.lost, v.blows, v.sec, v.kills].join('\t'))
      if (process.env.OUT) writeFileSync(process.env.OUT, ['who\twith\thow\twon%\tlost\tblows\tsec\tkills', ...rows].join('\n') + '\n')
    }
    vi.restoreAllMocks()
    console.log(rows.join('\n'), '\n', (Date.now() - T0) / 1000, 's')
    expect(rows.length).toBeGreaterThan(0)
  }, 6e6)

  // WOOD=6: so many different woods, with an axe and nothing else, by himself. What he finds he puts away at once, so that there is always
  // something to do. When he hands over, the player walks away from them until nobody follows any more, and binds himself up.
  const W = +(process.env.WOOD || 0)
  it.runIf(W > 0)('measures how he gets on by himself in the wood', async () => {
    vi.spyOn(Math, 'random').mockImplementation(luck)
    const rows: string[] = []
    field(false)
    for (let n = 0; n < W; n++) {
      await new Promise((r) => setTimeout(r, 20))
      dice = 100 + n * 977
      for (const k of Object.keys(s.wild || {})) delete s.wild[k]
      dressed()
      Object.assign(s, { hp: 100, food: 95, water: 95, xp: 0, dead: [], bag: s.bag.map(() => null), zone: 0 })
      s.gear.weapon = { k: process.env.ARM || 'axe', n: 1, w: 999 }
      s.gear.gun = null
      g.arrive(+(process.env.ZONE || 1))
      const all = g.foes.filter((f: any) => !f.spec.timid).length, kills = s.kills, was = s.count.quiet || 0, stops: string[] = []
      let t = 0, low = 100, end = '', calm = 0, blood = 0, had = s.hp, cures = 0
      for (; t < 300 && !end; t += 1 / 30) {
        if (Math.round(t * 30) % 150 === 0) { s.bag.fill(null); inv.give(s, 'pick') }
        if (!g.auto && (calm -= 1 / 30) < 0) { g.stick(0, 0); g.setAuto(true); g.update(1 / 30); if (!g.auto && !g.foes.some((f: any) => f.alert && !f.spec.timid)) end = 'done' }
        g.update(1 / 30)
        if (g.panel.mode === 'map') { g.panel.close(true); s.x *= 0.9; s.z *= 0.9 } else if (g.paused) end = 'DIED'
        if (s.hp < had) blood += had - s.hp
        had = s.hp
        low = Math.min(low, s.hp)
        if (!g.auto && !end) {
          const near = g.foes.filter((f: any) => f.alert && !f.spec.timid && Math.hypot(f.x - s.x, f.z - s.z) < 10)
          if (calm <= 0) { if (near.length) stops.push(t.toFixed(0) + 's/' + Math.round(s.hp) + '/' + near.map((f: any) => f.kind[0]).join('')); calm = 8 }
          if (near.length) { const x = near.reduce((a: number, f: any) => a + s.x - f.x, 0) - s.x * 0.3, z = near.reduce((a: number, f: any) => a + s.z - f.z, 0) - s.z * 0.3, l = Math.hypot(x, z) || 1, C = Math.cos(0.62), N = Math.sin(0.62); g.stick((x * C - z * N) / l, (x * N + z * C) / l) } else { g.stick(0, 0); calm = Math.min(calm, 0.5); if (s.hp < 70) { s.hp += 25; had = s.hp; cures++; calm = 1 } }
        }
      }
      g.stick(0, 0)
      if (g.panel.mode) g.panel.close(true)
      rows.push([n, s.wild?.ground, 'there ' + all, 'killed ' + (s.kills - kills), 'quiet ' + ((s.count.quiet || 0) - was), 'blood ' + Math.round(blood), 'bandages ' + cures, 'low ' + Math.round(low), end || 'alive', t.toFixed(0) + 's', stops.slice(0, 9).join(' ')].join('\t'))
    }
    vi.restoreAllMocks()
    console.log(rows.join('\n'))
  }, 6e6)

  // HORDE=2: so many first hordes at his own fence, each with other weapons, a pocket full of bandages and nobody at his side.
  const H = +(process.env.HORDE || 0)
  it.runIf(H > 0)('measures how he holds his yard against the first horde', async () => {
    const E = await import('../../sever/estate.js' as string), rows: string[] = [], { quick } = await import('../../sever/blows.js' as string)
    while (g.panel.mode) g.panel.close(true)
    vi.spyOn(Math, 'random').mockImplementation(luck)
    for (const [hand, gun, fence] of [['axe', null, 2], ['axe', 'pistol', 2], ['machete', 'pistol', 2], ['machete', 'smg', 2], ['machete', 'smg', 3]] as [string, string | null, number][]) for (let n = 0; n < H; n++) {
      await new Promise((r) => setTimeout(r, 20))
      dice = 31 + n * 977
      empty()
      dressed()
      Object.assign(s, { zone: 0, l: 0, step: 99, wave: 0, raid: null, hordes: 0, riding: '', follow: null, siege: false, ruins: [], estate: { ...E.START, house: 2, fence }, folk: {}, x: 2, z: 6, food: 90, water: 90, xp: 0, dead: [] })
      s.built.length = 0
      E.sync(s)
      g.load()
      Object.assign(s, { x: 1, z: 4, hp: inv.maxHp(s) })
      s.gear.body = inv.make('vest')
      s.gear.weapon = { k: hand, n: 1, w: 999 }
      s.gear.gun = gun ? { k: gun, n: 1, w: 999 } : null
      g.changed(true)
      g.startRaid('horde')
      let t = 0, end = '', blood = 0, had = s.hp, cures = 0, busy = 0, most = 0
      const C = Math.cos(0.62), N = Math.sin(0.62), walk = (x: number, z: number) => { const l = Math.hypot(x, z) || 1; g.stick((x * C - z * N) / l, (x * N + z * C) / l) }
      for (; t < 400 && !end; t += DT) {
        const near = g.foes.filter((f: any) => f.alert && Math.hypot(f.x - s.x, f.z - s.z) < 3.4), d = (f: any) => Math.hypot(f.x - s.x, f.z - s.z), one = near.sort((a: any, b: any) => d(a) - d(b))[0]
        busy -= DT
        most = Math.max(most, near.length)
        g.firing = !!gun
        if (one && near.some((f: any) => !quick(f) && f.act > 0 && f.act < 0.5 && d(f) < 2.6)) walk(near.reduce((a: number, f: any) => a + (s.x - f.x) / (d(f) ** 2 + 0.1), 0) - s.x * 0.05, near.reduce((a: number, f: any) => a + (s.z - f.z) / (d(f) ** 2 + 0.1), 0) - (s.z - 2) * 0.05)
        else { g.stick(0, 0); if (one && d(one) < 2.1 && !(gun && d(one) > 1.4)) g.attack() }
        if (s.hp < 55 && cures < 8 && busy < 0) { s.hp += 25; had = s.hp; cures++; busy = 1.5 }
        g.update(DT)
        if (s.hp < had) blood += had - s.hp
        had = s.hp
        s.xp = 0
        if (g.paused) end = 'FELL in wave ' + s.wave
        else if (!s.wave) end = 'held'
      }
      g.firing = false
      g.stick(0, 0)
      rows.push([hand, gun || 'no gun', 'fence ' + fence, end || 'still on, wave ' + s.wave, t.toFixed(0) + 's', 'blood ' + Math.round(blood), 'bandages ' + cures, 'broken ' + s.ruins.length, 'at once ' + most].join('\t'))
      if (g.panel.mode) g.panel.close(true)
      Object.assign(s, { wave: 0, raid: null })
      g.reserve.length = 0
    }
    vi.restoreAllMocks()
    console.log(rows.join('\n'))
  }, 6e6)
})
