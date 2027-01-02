import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

// The chainsaw: its rules, and the real game without a picture, where a robot holds the button. See severPlay.test.ts.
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
// The house is drawn with pictures from a file, and nobody loads them here.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))
// Nobody hears anything here, but everything that would be heard is written down.
const heard: any[] = []
vi.mock('../../sever/sound.js', async (load) => ({
  ...(await load<Record<string, any>>()),
  play: (k: string) => heard.push(k), throttle: (run: number, load: number) => heard.push(run ? 'run' + (load > 0.5 ? ' hard' : '') : 'idle'), hush: () => heard.push('hush'),
}))
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as rules from '../../sever/power.js'
// @ts-ignore: plain JS game module
import { FOES, ITEMS, NODES } from '../../sever/data.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

const SAW = ITEMS.chainsaw, DT = 1 / 30
const at = (x: number, z: number, kind = 'walker') => ({ x, z, kind, spec: FOES[kind] })

describe('Sever saw, the rules', () => {
  it('catches up to three in the arc before him, the nearest first, and nobody behind him', () => {
    const s = { x: 0, z: 0 }, got = (list: any[], fine?: any) => rules.caught(s, list, 0, SAW.reach, fine)
    const a = at(0, 1), b = at(0.8, 1), c = at(-0.9, 1.2), d = at(0.2, 1.9), back = at(0, -1.2), side = at(1.4, -0.2), far = at(0, 3)
    expect(got([far, d, c, back, b, a, side])).toEqual([a, b, c])
    expect(got([d, back, side, far])).toEqual([d])
    // Who stands on his toes is caught a little further round, a big one from further away.
    expect([got([at(0.6, 0.05)]).length, got([at(1, 0.08)]).length]).toEqual([1, 0])
    expect([got([at(0, 2.5)]).length, got([at(0, 2.5, 'heavy')]).length]).toEqual([0, 1])
    // Nobody behind a wall, and not the one who still lies there.
    expect(got([a, b], (f: any) => f !== a)).toEqual([b])
    expect(got([{ ...a, sleep: true }])).toEqual([])
  })

  it('is the strongest thing in a crowd at arm\'s length, and a single cut is small', () => {
    // What a gun does in the long run: until its magazine is empty, and the time he needs for a new one. It fires a little faster than it did before it had to be loaded.
    const s = inv.fresh(), perSecond = (k: string, n = 1) => { const { dmg, rate, mag = 1, fill = 0 } = ITEMS[k]; return (n * mag * dmg) / (mag * rate + fill) }
    expect(SAW.dmg).toBeLessThan(ITEMS.machete.dmg * 0.6)
    expect(rules.might('chainsaw')).toBe(70)
    expect(rules.might('machete')).toBe(ITEMS.machete.dmg)
    // On one alone it is somewhat better than a machete, on three it leaves blades and the automatic gun behind.
    expect(perSecond('chainsaw')).toBeLessThan(perSecond('machete') * 1.5)
    for (const k of ['machete', 'sledge', 'smg']) expect(perSecond('chainsaw', 3), k).toBeGreaterThan(perSecond(k) * ((ITEMS[k].aim || 100) / 100) * 1.4)
    for (let i = 0; i < 50; i++) { const n = rules.harm(s, 'chainsaw', at(0, 1)); expect(n).toBeGreaterThanOrEqual(13); expect(n).toBeLessThanOrEqual(15) }
    // Steel plates help against it as well, a trained arm makes it stronger and faster.
    expect(rules.harm(s, 'chainsaw', at(0, 1, 'soldier'))).toBeLessThan(12)
    s.skills.melee = 10
    expect(rules.harm(s, 'chainsaw', at(0, 1), 1)).toBeGreaterThan(16)
    expect(rules.harm(s, 'chainsaw', at(0, 1), 4)).toBeGreaterThan(29)
    expect(rules.paceOf(s, 'chainsaw')).toBeLessThan(SAW.rate)
    expect([1, 2, 5, 40, 74.2].map(rules.cuts)).toEqual(['1 рез', '2 реза', '5 резов', '40 резов', '75 резов'])
  })

  it('the motor: a pull, then one cut after the other at its own pace whatever the frame rate, then it turns over and is quiet', () => {
    for (const dt of [1 / 60, 1 / 30, 1 / 20]) {
      const m = rules.createMotor()
      let n = 0, first = 0, t = 0
      for (; t < 10; t += dt) { m.press(); const c = m.step(dt, SAW.rate); if (c && !first) first = t; n += c }
      expect(first).toBeGreaterThan(0.2)
      expect(first).toBeLessThan(0.4)
      expect(Math.abs(n - (10 - first) / SAW.rate)).toBeLessThan(2.5)
      const seen = new Set<string>()
      let after = 0
      for (t = 0; t < 3; t += dt) { after += m.step(dt, SAW.rate); seen.add(m.on) }
      expect([after <= 1, [...seen]]).toEqual([true, seen.has('run') ? ['run', 'idle', 'off'] : ['idle', 'off']])
    }
    // A tap is a burst, also right after the last one, and hammering on the button is not faster than holding it.
    const m = rules.createMotor(), tap = (dt = 1 / 60) => { m.press(); let n = 0; for (let t = 0; t < 1; t += dt) n += m.step(dt, SAW.rate); return n }
    for (let i = 0; i < 3; i++) { const n = tap(); expect(n).toBeGreaterThanOrEqual(3); expect(n).toBeLessThanOrEqual(4) }
    let fast = 0
    for (let i = 0; i < 600; i++) { if (i % 6 === 0) m.press(); fast += m.step(1 / 60, SAW.rate) }
    expect(fast).toBeLessThanOrEqual(10 / SAW.rate + 2)
    m.stop()
    expect([m.on, m.step(0.05, SAW.rate)]).toEqual(['off', 0])
  })

  it('one tap takes it into the hand, the next one gives back what he had before', () => {
    const s = inv.fresh(), keys = () => [s.gear.weapon?.k ?? null, ...s.bag.slice(0, 4).map((o: any) => o?.k ?? null)]
    expect(rules.toggle(s)).toBeNull()
    s.gear.weapon = inv.make('spear')
    s.bag[0] = inv.make('machete'); s.bag[1] = inv.make('chainsaw'); s.bag[2] = { ...inv.make('chainsaw'), w: 9 }
    // The used one first. Not the machete comes back, although it is harder, but the spear.
    expect([rules.toggle(s), s.gear.weapon.w, keys()]).toEqual(['chainsaw', 9, ['chainsaw', 'machete', 'chainsaw', 'spear', null]])
    expect([rules.toggle(s), keys()]).toEqual(['spear', ['spear', 'machete', 'chainsaw', 'chainsaw', null]])
    // With bare hands before and after.
    Object.assign(s, { sheath: null }); s.gear.weapon = null; s.bag.fill(null); s.bag[0] = inv.make('chainsaw')
    expect([rules.toggle(s), rules.toggle(s), keys()]).toEqual(['chainsaw', '', [null, 'chainsaw', null, null, null]])
    rules.toggle(s)
    s.bag.fill({ k: 'log', n: 20 })
    expect([rules.toggle(s), s.gear.weapon.k]).toEqual([null, 'chainsaw'])
  })

  it('an old saw is handed over right into the hand, once, and nothing gets lost for it', () => {
    const s = inv.fresh()
    s.zone = 1
    s.took = { machete: 1 }
    s.gear.weapon = { ...inv.make('machete'), w: 33 }
    // One hand is free: the saw comes to the front, and what was there lies in the other one.
    const two = JSON.parse(JSON.stringify(s))
    expect([rules.handOver(two), two.gear.weapon.k, two.gear.gun.k, two.sheath]).toEqual(['Бензопила в руках', 'chainsaw', 'machete', 'machete'])
    s.gear.gun = inv.make('pistol')
    expect(rules.handOver(s)).toBe('Бензопила в руках. Мачете в рюкзаке')
    expect([s.gear.weapon, s.bag[0], s.sheath, s.took]).toEqual([{ k: 'chainsaw', n: 1, w: 40 }, { k: 'machete', n: 1, w: 33 }, 'machete', { machete: 1, chainsaw: 1 }])
    // He has one already.
    expect([rules.handOver(s), s.gear.weapon.w]).toEqual(['', 40])
    const full = inv.fresh()
    full.zone = 1
    full.gear.weapon = { ...inv.make('bat'), w: 7 }
    full.gear.gun = inv.make('pistol')
    full.bag.fill({ k: 'log', n: 20 })
    expect(rules.handOver(full)).toBe('Бензопила в руках. Бита ждёт дома на складе')
    expect(full.chest.find((o: any) => o?.k === 'bat')).toEqual({ k: 'bat', n: 1, w: 7 })
    expect(rules.handOver(inv.fresh())).toBe('Бензопила в руках')
  })

  it('hands over other things as well, each where it belongs', () => {
    const s = inv.fresh()
    s.zone = 1
    s.gear.weapon = inv.make('machete')
    s.gear.gun = { ...inv.make('pistol'), w: 12 }
    expect(rules.handOver(s, 'smg')).toBe('Автомат в руках. Пистолет в рюкзаке')
    expect([s.gear.gun, s.gear.weapon.k, s.bag[0]]).toEqual([{ k: 'smg', n: 1, w: 40 }, 'machete', { k: 'pistol', n: 1, w: 12 }])
    expect(rules.handOver(s, 'sledge', 60)).toBe('Кувалда в руках. Мачете в рюкзаке')
    expect(s.gear.weapon).toEqual({ k: 'sledge', n: 1, w: 60 })
    // The same gun again goes into the backpack, a jacket on his back, and a thing for no place at all as well.
    expect(rules.handOver(s, 'smg')).toBe('Автомат в рюкзаке')
    expect(rules.handOver(s, 'armor')).toBe('Тяжёлый бронежилет на вас. Куртка в рюкзаке')
    expect(s.gear.body).toEqual({ k: 'armor', n: 1, w: Math.round(ITEMS.armor.wear * 0.6) })
    expect(rules.handOver(s, 'motor')).toBe(ITEMS.motor.name + ' в рюкзаке')
    expect(s.bag.filter(Boolean).map((o: any) => o.k)).toEqual(['pistol', 'machete', 'smg', 'jacket', 'motor'])
    // The saw takes the place of the blade and knows whom to give it back to.
    rules.handOver(s)
    expect([s.gear.weapon.k, rules.toggle(s)]).toEqual(['chainsaw', 'sledge'])
  })

  it('old games go on, and nonsense about the hand before it is not believed', () => {
    const s = inv.fresh(), again = (o: object) => inv.restore(JSON.stringify(o), null)
    expect(s.sheath).toBeNull()
    const { sheath, ...old } = s
    expect([sheath, again(old).sheath]).toEqual([null, null])
    for (const v of ['machete', 'axe']) expect(again({ ...s, sheath: v }).sheath).toBe(v)
    for (const v of ['pistol', 'log', 'constructor', 'gold', 7, {}, true]) expect(again({ ...s, sheath: v }).sheath, String(v)).toBeNull()
    s.gear.weapon = { ...inv.make('chainsaw'), w: 12.4 }
    expect(again(s).gear.weapon).toEqual({ k: 'chainsaw', n: 1, w: 12.4 })
  })
})

describe('Sever saw in the game', () => {
  let g: any, s: any, hands: any
  const $ = (q: string) => document.querySelector(q) as any
  const run = (seconds: number, each?: () => unknown) => { for (let t = 0; t < seconds - 1e-9; t += DT) { g.update(DT); if (each?.()) return t + DT } return null }
  const press = (code: string, type = 'keydown') => window.dispatchEvent(new KeyboardEvent(type, { code })), free = (...codes: string[]) => codes.forEach((k) => press(k, 'keyup'))
  const empty = () => { g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()) }
  const since = (n: number) => heard.slice(n)
  const tree = () => g.world.objects.find((o: any) => o.t === 'tree' && !g.world.blocked(o.x, o.z + 1.3, 0.3, 'hero'))
  function stage(weapon: string | null = 'chainsaw', o = {}) {
    if (g.panel.mode) g.panel.close(true)
    empty()
    free('KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyE', 'KeyQ')
    Object.assign(s, { zone: 0, x: -4, z: -1, hp: 100, food: 100, water: 100, step: 99, buff: null, skills: {}, sheath: null }, o)
    Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'once:chainsaw': 1, 'open:chest': 1, 'call:lodge': 1, 'call:adit': 1, call: 1 })
    s.gear = { weapon: weapon && inv.make(weapon), gun: null, knife: null, back: null, quick: null, head: null, body: null, legs: null, feet: null }
    s.bag.fill(null)
    s.chest.fill(null)
    g.setSneak(false)
    g.setAuto(false)
    g.changed()
    g.face(Math.PI / 2)
    run(2.2)
    Object.assign(s, { hp: 100, food: 100, water: 100 }, o)
    heard.length = 0
  }
  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const game = await import('../../sever/game.js')
    await game.ready
    hands = game.hands
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  }, 60000)
  beforeEach(() => stage())

  it('runs as long as the button is held and cuts everybody before him again and again', () => {
    const f = ['heavy', 'heavy'].map((k, i) => g.spawn(k, s.x + 1.3, s.z + i * 0.9 - 0.4, { alert: true })), old = f.map((v) => v.hp)
    press('Space')
    const hits: number[] = []
    let hp = f[0].hp, t = 0
    run(1.6, () => { t += DT; if (f[0].hp < hp) { hits.push(t); hp = f[0].hp } })
    free('Space')
    expect(hits.length).toBeGreaterThan(5)
    for (const [i, v] of hits.slice(1).entries()) expect(Math.abs(v - hits[i] - SAW.rate)).toBeLessThan(DT * 1.1)
    // Both of them, and one cut through two counts once.
    expect(f[1].hp).toBeLessThan(old[1] - 60)
    expect(SAW.wear - s.gear.weapon.w).toBe(hits.length)
    expect(heard).toContain('cord')
    expect(heard).toContain('run hard')
  })

  it('a tap is a short burst, also on the glass', () => {
    const f = g.spawn('boss', s.x + 1.4, s.z, { alert: true }), hp = f.hp
    const b = $('#hit')
    b.onpointerdown({ pointerId: 1 })
    b.onlostpointercapture()
    run(1.2)
    const n = SAW.wear - s.gear.weapon.w
    expect(n).toBeGreaterThanOrEqual(3)
    expect(n).toBeLessThanOrEqual(4)
    expect(hp - f.hp).toBeGreaterThan(n * 12)
  })

  it('works while he walks, turned to them and not to where he goes, and he is slower', () => {
    const way = (hold: boolean) => { stage(); const x = s.x, z = s.z; press('KeyA'); if (hold) press('Space'); run(1); free('KeyA', 'Space'); return Math.hypot(s.x - x, s.z - z) }
    const slow = way(true), fast = way(false)
    expect(slow / fast).toBeGreaterThan(SAW.slow - 0.03)
    expect(slow / fast).toBeLessThan(0.85)
    stage()
    const f = g.spawn('boss', s.x + 1.2, s.z, { alert: true }), hp = f.hp
    f.spec = { ...f.spec, speed: 3, hit: 0 }
    // He goes away from it, it comes after him, and he saws on: cuts fall while he is on his way.
    press('KeyA'); press('KeyW'); press('Space')
    let cuts = 0, was = hp, x = s.x, z = s.z
    run(1.5, () => { if (f.hp < was && Math.hypot(s.x - x, s.z - z) > 0.05) cuts++; was = f.hp; x = s.x; z = s.z })
    free('KeyA', 'KeyW', 'Space')
    expect(cuts).toBeGreaterThanOrEqual(2)
    expect(Math.hypot(s.x + 4, s.z + 1)).toBeGreaterThan(1.5)
  })

  it('small ones now and then cannot finish their blow in front of it, but most of them land, and big ones always do', () => {
    const blows = (kind: string, hold: boolean) => {
      stage()
      const f = g.spawn(kind, s.x + 1.2, s.z, { alert: true })
      let n = 0
      if (hold) press('Space')
      run(40, () => { f.hp = 1e6; f.alert = true; s.gear.weapon.w = 99; if (s.hp < 100) { n++; s.hp = 100 } })
      free('Space')
      return n
    }
    const sawn = blows('walker', true), free0 = blows('walker', false)
    expect(sawn).toBeLessThan(free0 * 0.9)
    expect(sawn).toBeGreaterThan(free0 * 0.45)
    expect(blows('heavy', true)).toBeGreaterThan(blows('heavy', false) * 0.75)
  })

  it('everybody around hears it, and nobody hears it when it hangs on his back', () => {
    const f = g.spawn('walker', s.x - 11, s.z)
    f.spec = { ...f.spec, sight: 0, speed: 0 }
    run(1.5)
    expect(f.alert).toBe(false)
    press('Space')
    run(0.6)
    free('Space')
    expect(f.alert).toBe(true)
  })

  it('wears only when it cuts something', () => {
    press('Space')
    run(4)
    free('Space')
    expect(s.gear.weapon.w).toBe(SAW.wear)
    expect(heard.filter((k) => k === 'run').length).toBeGreaterThan(60)
  })

  it('used up it breaks with its own sound, and what he had before is in his hand again', () => {
    s.gear.weapon = inv.make('spear')
    s.bag[0] = inv.make('machete')
    s.bag[1] = { ...inv.make('chainsaw'), w: 4 }
    g.changed()
    run(0.2)
    expect([$('#saw').hidden, $('#saw b'), $('#saw').getAttribute('aria-label')]).toEqual([false, null, 'Взять пилу'])
    $('#saw').onpointerdown({ pointerId: 3 })
    run(0.2)
    expect([s.gear.weapon.k, $('#hit b'), $('#saw b'), $('#saw').getAttribute('aria-label')]).toEqual(['chainsaw', null, null, 'Убрать пилу'])
    const f = g.spawn('boss', s.x + 1.4, s.z, { alert: true }), sum = () => [s.gear.weapon, ...s.bag].filter((o: any) => o?.k === 'chainsaw').length
    press('Space')
    run(2.5, () => sum() === 0)
    expect([s.gear.weapon.k, s.bag[0].k, sum()]).toEqual(['spear', 'machete', 0])
    expect(heard).toContain('stall')
    // The thumb is still down: he goes on with the spear.
    const hp = f.hp
    run(1.5)
    free('Space')
    expect(f.hp).toBeLessThan(hp)
    expect([...document.querySelectorAll('#floats .warn')].some((e) => /[Пп]ила.*В руках копьё/.test(e.textContent!))).toBe(true)
    run(0.2)
    expect($('#saw').hidden).toBe(true)
  })

  it('its motor outlives it and goes back to him, once there is such a part', () => {
    const real = ITEMS.engine
    ITEMS.engine ??= { name: 'Бензомотор', max: 5, keep: true }
    try {
      s.gear.weapon.w = 1
      g.spawn('boss', s.x + 1.4, s.z, { alert: true })
      press('Space')
      run(1.5, () => !s.gear.weapon)
      free('Space')
      expect(inv.count(s, 'engine')).toBe(1)
      expect([...document.querySelectorAll('#floats .warn')].at(-1)?.textContent).toBe('Пила сломалась, мотор цел')
    } finally { if (!real) delete ITEMS.engine }
  })

  it('a pack falls much faster than to a machete and hurts him less', () => {
    const fight = (weapon: string) => {
      let time = 0, lost = 0
      for (let i = 0; i < 3; i++) {
        stage(weapon)
        ;['walker', 'walker', 'runner', 'walker', 'heavy', 'walker', 'runner'].forEach((k, j) => g.spawn(k, s.x + 2.4 + (j % 3) * 0.8, s.z + (j % 4) * 0.9 - 1.3, { alert: true }))
        press('Space')
        time += run(40, () => { lost += 100 - Math.min(100, s.hp); s.hp = 100; for (const f of g.foes) f.alert = true; return !g.foes.length }) ?? 40
        free('Space')
      }
      return { time, lost }
    }
    const saw = fight('chainsaw'), machete = fight('machete')
    expect(saw.time).toBeLessThan(machete.time * 0.65)
    expect(saw.lost).toBeLessThan(machete.lost)
  }, 30000)

  it('a tree falls in about a second with it, with either button, and costs it two cuts', () => {
    const fell = (key: string, weapon: string, bag: string | null) => {
      stage(weapon)
      if (bag) s.bag[0] = inv.make(bag)
      const o = tree(), logs = () => inv.sumOf(s.chest, 'log')
      Object.assign(s, { x: o.x, z: o.z + 1.2 })
      g.face(Math.PI)
      delete o.left
      run(0.2)
      const had = logs(), n = s.count['cut:tree'] || 0
      press(key)
      const t = run(6, () => !g.world.objects.includes(o))
      free(key)
      expect([logs() - had >= 2, s.count['cut:tree'] - n]).toEqual([true, 1])
      return t!
    }
    for (const [key, w, b] of [['KeyE', 'chainsaw', null], ['Space', 'chainsaw', null], ['KeyE', 'machete', 'chainsaw']] as const) {
      const t = fell(key, w, b)
      expect(t, key + w).toBeGreaterThan(1)
      expect(t, key + w).toBeLessThan(1.7)
      expect(SAW.wear - [s.gear.weapon, ...s.bag].find((v: any) => v?.k === 'chainsaw').w).toBe(rules.WOOD.wear)
      expect(heard).toContain('run hard')
      expect(heard).not.toContain('chop')
    }
    // With the axe it takes twice as long. Without the start of the motor a pine takes a second, an oak a second and a half.
    expect(fell('KeyE', 'axe', null)).toBeGreaterThan(2)
    expect(heard).toContain('chop')
    expect([NODES.tree.hits, NODES.oak.hits].map((n) => n * rules.WOOD.beat)).toEqual([1, 1.5])
  })

  it('out of the backpack it is quiet as soon as the tree is down, and one tap on a zombie sends him there with it', () => {
    s.gear.weapon = inv.make('machete')
    s.bag[0] = inv.make('chainsaw')
    run(0.2)
    const o = tree()
    Object.assign(s, { x: o.x, z: o.z + 1.2 })
    delete o.left
    g.use(o)
    run(4, () => !g.world.objects.includes(o))
    run(0.6)
    const n = heard.length
    run(1.5)
    expect(since(n).filter((k) => /run|idle/.test(k))).toEqual([])
    expect(s.gear.weapon.k).toBe('machete')
    stage()
    const f = g.spawn('walker', s.x + 3.5, s.z, { alert: true })
    g.walkTo(f, f)
    run(4, () => !g.foes.includes(f))
    // He pays for it with one blow at most.
    expect([g.foes.includes(f), s.hp >= 100 - f.spec.hit]).toEqual([false, true])
  })

  it('says it once and waits when there is no room for the logs', () => {
    const o = tree()
    s.count['open:chest'] = 0
    s.bag.fill({ k: 'stone', n: 20 })
    Object.assign(s, { x: o.x, z: o.z + 1.2 })
    g.face(Math.PI)
    const before = document.querySelectorAll('#floats .warn').length
    press('KeyE')
    run(4)
    free('KeyE')
    expect(g.world.objects.includes(o)).toBe(true)
    expect(document.querySelectorAll('#floats .warn').length - before).toBeLessThan(4)
  })

  it('automatic mode cuts trees with it, but never uses it on zombies by itself', () => {
    s.bag[0] = inv.make('machete')
    for (const o of [...g.world.objects]) if (o.node && o.t !== 'tree') { g.world.remove(o); o.g.removeFromParent() }
    g.world.changed()
    // The trees of the yard stand at its edge: he begins not far from one of them.
    const tree = g.world.objects.find((o: any) => o.t === 'tree' && o.z > 14)
    Object.assign(s, { x: tree.x + 3, z: tree.z - 2 })
    const n = s.count['cut:tree'] || 0
    g.setAuto(true)
    run(25, () => (s.count['cut:tree'] || 0) > n)
    expect(s.count['cut:tree']).toBe(n + 1)
    expect(s.gear.weapon.k).toBe('chainsaw')
    // A zombie comes: he takes the machete.
    const left = s.gear.weapon.w, f = g.spawn('walker', s.x + 1.5, s.z, { alert: true })
    run(6, () => !g.foes.includes(f))
    expect([g.foes.includes(f), s.gear.weapon.k, s.bag.find((o: any) => o?.k === 'chainsaw')?.w <= left]).toEqual([false, 'machete', true])
    // With nothing else he is asked to do it himself.
    stage()
    g.setAuto(true)
    const q = g.spawn('walker', s.x + 1.5, s.z, { alert: true })
    run(0.5)
    expect([g.auto, q.hp, s.gear.weapon.w]).toEqual([false, q.spec.hp, SAW.wear])
  })

  it('idles for a moment after letting go and then is quiet, and at once when a window opens or the place changes', async () => {
    press('Space')
    run(1)
    free('Space')
    let n = heard.length
    run(0.4)
    expect(since(n)).toContain('idle')
    run(2)
    expect(heard.at(-1)).toBe('hush')
    n = heard.length
    run(3)
    expect(since(n).filter((k) => /run|idle/.test(k))).toEqual([])
    // A window, a faint, another place: the last thing that is heard of it is that it stops.
    const last = () => heard.filter((k) => /run|idle|hush|cord/.test(k)).at(-1)
    for (const stop of [() => g.panel.open('bag'), () => { Object.assign(s, { hp: 1, food: 0, water: 0 }); run(6, () => g.panel.mode) }]) {
      stage()
      press('Space')
      run(0.8)
      expect(last()).toBe('run')
      stop()
      expect([g.paused, last()], String(stop)).toEqual([true, 'hush'])
      n = heard.length
      run(1)
      expect(since(n)).toEqual([])
      free('Space')
    }
    stage()
    press('Space')
    run(0.8)
    n = heard.length
    g.travel(0)
    run(1)
    expect(since(n).filter((k) => /run|idle/.test(k))).toEqual([])
    for (let i = 0; i < 300 && g.paused; i++) await new Promise((go) => setTimeout(go, 10))
    expect([g.paused, last()]).toEqual([false, 'hush'])
    free('Space')
  })

  it('is started with one pull when it comes into his hand, and then it is ready at once', () => {
    s.gear.weapon = inv.make('machete')
    s.bag[0] = inv.make('chainsaw')
    run(0.2)
    heard.length = 0
    press('KeyR')
    run(0.5)
    expect(heard).toContain('cord')
    expect(heard).toContain('idle')
    // Ready at once: no second pull.
    const f = g.spawn('boss', s.x + 1.4, s.z, { alert: true }), hp = f.hp
    heard.length = 0
    press('Space')
    run(0.1)
    free('Space')
    expect(heard).not.toContain('cord')
    expect(f.hp).toBeLessThan(hp)
  })

  it('does not run in the hand that holds a gun, and is nothing for the road through the fog', () => {
    s.gear.gun = inv.make('pistol')
    const f = g.spawn('boss', s.x + 5, s.z, { alert: true })
    f.spec = { ...f.spec, speed: 0 }
    press('Space')
    g.firing = true
    run(1)
    g.firing = false
    free('Space')
    expect(s.gear.gun.w).toBeLessThan(ITEMS.pistol.wear)
    s.gear.gun = null
    expect(hands()).toMatchObject({ gun: null, shots: 0, knife: 0 })
  })
})

describe('Sever saw, the sound', () => {
  it('dies away by itself when nobody asks for it any more, and at once when it has to', async () => {
    // Paper instruments: they only write down what they are told, and when.
    const made: any[] = []
    let now = 1
    const param = () => { const p: any = { value: 0, list: [] as [number, number][] }; for (const k of ['setTargetAtTime', 'setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime']) p[k] = (v: number, t: number) => p.list.push([v, t]); p.cancelScheduledValues = (t: number) => { p.list = p.list.filter((e: any) => e[1] < t) }; return p }
    const node = (kind: string) => { const n: any = { kind, ends: null, connect: (to: any) => to, start() {}, stop(t: number) { n.ends = t } }; for (const k of ['gain', 'frequency', 'Q', 'threshold', 'detune']) n[k] = param(); made.push(n); return n }
    class Paper {
      state = 'running'; sampleRate = 100; destination = {}
      get currentTime() { return now }
      createBuffer() { return { getChannelData: () => new Float32Array(300) } }
      resume() {} suspend() {}
    }
    for (const k of ['Gain', 'BiquadFilter', 'Oscillator', 'BufferSource', 'WaveShaper', 'Convolver', 'DynamicsCompressor']) (Paper.prototype as any)['create' + k] = () => node(k)
    const old = (window as any).AudioContext, every = vi.spyOn(window, 'setInterval').mockReturnValue(0 as any)
    ;(window as any).AudioContext = Paper
    try {
      const real: any = await vi.importActual('../../sever/sound.js')
      real.wake()
      const before = made.length
      real.throttle(1, 1, true)
      const parts = made.slice(before), out = parts.find((n) => n.kind === 'Gain').gain, waves = parts.filter((n) => n.kind === 'Oscillator')
      expect([out.list.at(-1)[0], +(out.list.at(-1)[1] - now).toFixed(2), out.list.at(-2)[0] > 0.1]).toEqual([0, 0.35, true])
      // Every new call pushes the end further, and makes no new instruments.
      const all = made.length
      for (let i = 0; i < 60; i++) { now += 1 / 60; real.throttle(1, 1, true) }
      expect(made.length).toBe(all)
      expect(out.list.filter(([v, t]: any) => !v && t > now)).toHaveLength(1)
      expect(out.list.at(-1)[1] - now).toBeGreaterThan(0.25)
      expect(waves.every((n) => n.ends === null)).toBe(true)
      real.hush()
      expect([out.list.at(-1), waves.every((n) => n.ends < now + 0.5)]).toEqual([[0, now], true])
      // Hidden pages are silent as well.
      real.throttle(0, 0)
      const again = made.slice(all).filter((n) => n.kind === 'Oscillator'), hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
      document.dispatchEvent(new Event('visibilitychange'))
      expect(again.length > 0 && again.every((n) => n.ends !== null)).toBe(true)
      hidden.mockRestore()
      for (const k of ['cord', 'stall']) expect(real.soundNames).toContain(k)
    } finally { (window as any).AudioContext = old; every.mockRestore() }
  })
})
