import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// The real game without a picture: a robot presses the keys and moves the clock. Only the renderer is made of paper.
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
const DT = 1 / 30, near = (t: string) => g.world.objects.find((o: any) => o.t === t), $ = (q: string) => document.querySelector(q) as HTMLElement
const run = (seconds: number, each?: () => unknown, dt = DT) => { for (let t = 0; t < seconds - 1e-9; t += dt) { g.update(dt); if (each?.()) return t + dt } return null }
let now = 1000
const press = (code: string, type = 'keydown') => { const e = new KeyboardEvent(type, { code }); Object.defineProperty(e, 'timeStamp', { value: now }); window.dispatchEvent(e) }
const crouch = (gap = 150) => { press('KeyX'); now += gap; press('KeyX'); now += 5000 }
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

describe('Sever roll in the game', () => {
  const sneaks = () => $('#sneak').getAttribute('aria-pressed') === 'true', moved = () => Math.hypot(s.x + 4, s.z + 1)

  it('one press crouches at once, a second one soon after takes that back and rolls', () => {
    press('KeyX')
    expect(sneaks()).toBe(true)
    run(0.15)
    now += 150
    press('KeyX')
    expect([sneaks(), Math.ceil(s.water), Math.ceil(s.food)]).toEqual([false, 96, 98])
    // He sees at once what it has cost.
    run(DT)
    expect($('#needs').textContent).toBe('9896')
    run(0.45)
    expect(moved()).toBeCloseTo(2.8, 1)
    // Looking to the right of the map, he rolls there.
    expect([s.x + 4, s.z + 1].map((v) => Math.round(v * 10) / 10)).toEqual([2.8, 0])
    now += 5000
    // Two slow presses are only two presses.
    const at = moved(), water = s.water
    crouch(480)
    run(0.6)
    expect([sneaks(), moved() - at, water - s.water < 0.2]).toEqual([false, 0, true])
  })

  it('leaves him on his feet for a second and a half after it, whatever is pressed too often or too late', () => {
    crouch()
    run(0.5)
    expect(s.count.roll).toBeGreaterThan(0)
    // A third press, and single ones that are too slow for another roll.
    for (const wait of [0.05, 0.4, 0.45]) {
      run(wait)
      now += 600
      press('KeyX')
      expect(sneaks(), 'after ' + wait).toBe(false)
    }
    // Two quick ones still make him roll.
    const water = s.water
    now += 5000
    crouch()
    run(0.5)
    expect([water - s.water > 3, sneaks()]).toEqual([true, false])
    // Then crouching is there again.
    run(1.2)
    now += 5000
    press('KeyX')
    expect(sneaks()).toBe(true)
  })

  it('does not bring him to his knees before it in a fight, and lifts him up if he was crouching', () => {
    const [f] = [g.spawn('walker', s.x + 6, s.z)]
    f.alert = true
    run(0.1)
    press('KeyX')
    expect(sneaks()).toBe(false)
    run(0.2)
    expect(sneaks()).toBe(false)
    now += 200
    press('KeyX')
    run(0.3)
    expect([sneaks(), moved() > 1]).toEqual([false, true])
    // One press alone: he waits a moment, then he crouches.
    run(1.7, () => { s.hp = 100; Object.assign(f, { x: s.x + 6, z: s.z }); return false })
    now += 5000
    press('KeyX')
    expect(sneaks()).toBe(false)
    run(0.5, () => { Object.assign(f, { x: s.x + 6, z: s.z }); return false })
    expect(sneaks()).toBe(true)
    // Out of the crouch he rolls onto his feet.
    now += 5000
    crouch()
    run(0.5)
    expect(sneaks()).toBe(false)
  })

  it('is one of the buttons, and buttons are all there is: a finger on the ground leads him nowhere', () => {
    const canvas = document.querySelector('canvas')!, at = [s.x, s.z]
    for (const [x, y, kind] of [[0.7, 0.3, 'touch'], [0.3, 0.6, 'touch'], [0.6, 0.5, 'mouse']] as const) {
      for (const type of ['pointerdown', 'pointerup', 'click']) canvas.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX: innerWidth * x, clientY: innerHeight * y }), { pointerId: 9, pointerType: kind }))
      run(0.6)
    }
    expect([s.x, s.z]).toEqual(at)
  })

  it('works with the button under the thumb, also while the other thumb holds the joystick', () => {
    const b = $('#sneak') as any, tap = (t: number) => { b.onpointerdown({ pointerId: 2, timeStamp: t }); b.onlostpointercapture() }
    press('KeyW')
    tap(now)
    tap((now += 180))
    now += 5000
    run(0.42)
    press('KeyW', 'keyup')
    // Up on the screen is up to the left on the map.
    expect(Math.abs(moved() - 2.8)).toBeLessThan(0.16)
    expect(Math.atan2(s.x + 4, s.z + 1)).toBeCloseTo(Math.atan2(-Math.sin(0.62), -Math.cos(0.62)), 1)
    expect(sneaks()).toBe(false)
  })

  it('costs forty water and twenty food for ten in a row, with a short breath in between', () => {
    let rolls = 0, last = -1, t = 0
    const gaps: number[] = [], before = s.count.roll || 0
    crouch()
    run(12, () => {
      t += DT
      s.x = -4; s.z = -1
      if ((s.count.roll || 0) - before > rolls) { rolls++; if (last >= 0) gaps.push(t - last); last = t }
      // He hammers on the button all the time, as somebody in need would.
      if (rolls < 10) crouch()
      return rolls >= 10
    })
    expect(rolls).toBe(10)
    // Seven seconds of ordinary hunger come on top.
    expect(100 - s.water).toBeGreaterThan(40)
    expect(100 - s.water).toBeLessThan(41)
    expect(100 - s.food).toBeGreaterThan(20)
    expect(100 - s.food).toBeLessThan(21)
    for (const gap of gaps) { expect(gap).toBeGreaterThan(0.66); expect(gap).toBeLessThan(0.8) }
  })

  it('does nothing without strength: both numbers blink and he says what he needs', () => {
    for (const [water, food, words] of [[2, 50, 'Сил нет. Надо попить.'], [50, 1, 'Сил нет. Надо поесть.'], [1, 1, 'Сил нет. Надо попить и поесть.']] as const) {
      stage({ water, food })
      crouch()
      expect([$('#needs').className, $('#speech').textContent!.replace(/\u00a0/g, ' '), $('#speech').hidden]).toEqual(['weak', words, false])
      run(0.5)
      expect(moved()).toBe(0)
      expect(s.water).toBeGreaterThan(water - 0.2)
    }
  })

  it('interrupts what he is doing, and he can neither hit nor work before he is up again', () => {
    const o = near('stick')
    Object.assign(s, { x: o.x + 0.5, z: o.z })
    g.use(o)
    expect(g.job?.o).toBe(o)
    crouch()
    expect(g.job).toBeNull()
    g.use(o)
    g.attack()
    run(0.2)
    expect(g.job).toBeNull()
    expect(g.world.objects.includes(o)).toBe(true)
    run(0.4)
    s.x = o.x + 0.5; s.z = o.z
    g.use(o)
    expect(g.job?.o).toBe(o)
  })

  it('is not there in windows and while something is placed', () => {
    g.panel.open('bag')
    crouch()
    g.panel.close()
    run(0.5)
    expect([moved(), Math.ceil(s.water)]).toEqual([0, 100])
    s.bag[0] = { k: 'log', n: 20 }
    g.panel.open('craft', { tab: 'build', recipe: 'floor' })
    expect([g.placing, g.base.on]).toEqual([true, true])
    crouch()
    run(0.5)
    expect([moved(), Math.ceil(s.water)]).toEqual([0, 100])
    press('Escape')
    s.bag[0] = null
  })

  it('stops at walls, slides along them and never gets through', () => {
    // From everywhere around the house and inside it, into every direction.
    let stopped = 0
    for (let i = 0; i < 260; i++) {
      const x = -7 + (i * 7.31) % 14, z = -11.5 + (i * 3.77) % 12.4
      if (g.world.blocked(x, z, 0.3, 'hero')) continue
      stage({ x, z })
      if (g.panel.mode) continue
      g.face(i * 2.4)
      crouch()
      let px = s.x, pz = s.z, way = 0
      const dt = [1 / 60, 1 / 30, 1 / 20][i % 3]
      run(0.45, () => {
        expect(g.world.blocked(s.x, s.z, 0.2, 'hero')).toBe(false)
        for (let q = 0.1; q < 1; q += 0.2) expect(g.world.blocked(px + (s.x - px) * q, pz + (s.z - pz) * q, 0.04, 'hero')).toBe(false)
        way += Math.hypot(s.x - px, s.z - pz)
        px = s.x; pz = s.z
      }, dt)
      expect(way).toBeLessThan(2.81)
      if (way < 2.5) stopped++
      expect(s.hp).toBe(100)
    }
    expect(stopped).toBeGreaterThan(20)
  }, 30000)
})

describe('Sever blows in the game', () => {
  const kinds = ['walker', 'runner', 'heavy', 'boss', 'wolf', 'farmer', 'citizen', 'sprinter', 'cop', 'brute', 'patient', 'medic', 'soldier', 'zero']
  // An enemy comes from the right, the hero stands still. Returns when the sign begins, then plays until the blow.
  const meet = (kind: string) => { const f = g.spawn(kind, s.x + 4, s.z, { alert: true }); run(8, () => f.aim > 0 || f.act > 0); return f }
  const blow = (f: any, each?: (t: number) => void) => { let t = 0; run(3, () => { each?.((t += DT)); return f.act > 0.5 }); return t }

  it.each(kinds)('%s: a roll at the sign gets him out of it, whichever way he goes', (kind) => {
    for (const keys of [['KeyA', 'KeyW'], ['KeyW'], []]) for (const react of [0.12, 0.3, 0.5]) {
      stage()
      const f = meet(kind), dodged = s.count.dodge || 0
      let done = false
      const t = blow(f, (t) => { if (!done && t >= react) { done = true; keys.forEach((k) => press(k)); crouch(); keys.forEach((k) => press(k, 'keyup')) } })
      expect([s.hp, t > 0.5], [kind, keys, react].join(' ')).toEqual([100, true])
      expect((s.count.dodge || 0) - dodged).toBe(1)
      expect([...document.querySelectorAll('#floats .dodge')].at(-1)?.textContent).toBe('Мимо')
    }
  })

  it.each(kinds)('%s: hits the one who stands still as often and as hard as ever', (kind) => {
    const f = g.spawn(kind, s.x + 2.5, s.z, { alert: true }), { hit, delay, size } = f.spec, times: number[] = [], signs: number[] = []
    let t = 0, sign: number | null = null
    run(12, () => {
      t += DT
      f.alert = true
      if (sign === null && (f.aim > 0 || f.act > 0)) sign = t
      if (s.hp < 99.5) { expect(Math.round(100 - s.hp)).toBe(hit); times.push(t); signs.push(t - sign!); sign = null }
      Object.assign(s, { hp: 100, food: 100, water: 100, x: -4, z: -1 })
      if (f.act > 0.5) sign = null
    })
    const gaps = times.slice(1).map((v, i) => v - times[i])
    expect(times.length).toBeGreaterThan(5)
    // The pause of data.js and not a frame more, and before each of them a sign that can be seen.
    for (const gap of gaps) expect(Math.abs(gap - delay)).toBeLessThan(DT * 1.6)
    for (const v of signs) expect(v).toBeGreaterThan(size > 1.2 ? 0.9 : 0.55)
  })

  it('a fed hero beats a brute with it, who would kill him otherwise', () => {
    const duel = (rolls: boolean) => {
      stage()
      s.gear.weapon = { k: 'bat', n: 1, w: 999 }
      const f = g.spawn('brute', s.x + 4, s.z, { alert: true })
      let lost = 0, seen = 0
      press('Space')
      const time = run(60, () => {
        lost += 100 - Math.min(100, s.hp)
        s.hp = 100
        if (rolls) {
          // A third of a second after the sign he rolls, then he strikes again.
          const sign = f.aim > 0 || (f.act > 0 && f.act < 0.5)
          if (sign && !seen) press('Space', 'keyup')
          if (!sign && seen) press('Space')
          seen = sign ? seen + DT : 0
          if (seen >= 0.33 && seen < 0.33 + DT) crouch()
        }
        return !g.foes.includes(f)
      })
      press('Space', 'keyup')
      return { lost, time, water: 100 - s.water, food: 100 - s.food }
    }
    const stands = duel(false), moves = duel(true)
    expect(stands.lost).toBeGreaterThan(100)
    expect(moves.lost).toBe(0)
    expect(moves.time).toBeLessThan(25)
    // It is no gift: he has to eat and to drink for it, more to drink.
    expect(moves.water).toBeGreaterThan(20)
    expect(moves.water).toBeLessThan(60)
    expect(moves.food).toBeGreaterThan(moves.water * 0.4)
    expect(moves.food).toBeLessThan(moves.water * 0.7)
  })

  it('answers every blow: whoever only strikes gets hurt, whoever rolls away does not', () => {
    // Axe in hand, the button held down from the first step on: that used to hold every small one up for good.
    const fight = (kind: string, weapon: string, rolls: boolean) => {
      stage()
      s.gear.weapon = { k: weapon, n: 1, w: 999 }
      const f = g.spawn(kind, s.x + 3, s.z, { alert: true })
      let lost = 0, seen = 0
      press('Space')
      run(25, () => {
        lost += 100 - Math.min(100, s.hp)
        Object.assign(s, { hp: 100, food: 100, water: 100 })
        if (rolls) {
          const sign = f.aim > 0 || (f.act > 0 && f.act < 0.5)
          if (sign && !seen) press('Space', 'keyup')
          if (!sign && seen) press('Space')
          seen = sign ? seen + DT : 0
          if (seen >= 0.33 && seen < 0.33 + DT) crouch()
        }
        return !g.foes.includes(f)
      })
      press('Space', 'keyup')
      return { lost, dead: !g.foes.includes(f) }
    }
    for (const [kind, weapon] of [['walker', 'axe'], ['runner', 'axe'], ['walker', 'machete'], ['citizen', 'machete']]) {
      let hurt = 0
      for (let i = 0; i < 6; i++) { const r = fight(kind, weapon, false); expect(r.dead).toBe(true); hurt += +(r.lost > 0) }
      expect([kind, weapon, hurt]).toEqual([kind, weapon, 6])
      const moves = [0, 1, 2, 3].map(() => fight(kind, weapon, true))
      expect([kind, weapon, moves.every((r) => r.dead && r.lost === 0)]).toEqual([kind, weapon, true])
    }
  })

  it('is neither thrown back nor held up by an ordinary blow, only by one out of the dark', () => {
    stage()
    s.gear.weapon = { k: 'axe', n: 1, w: 999 }
    const f = g.spawn('walker', s.x + 1.2, s.z, { alert: true })
    Object.assign(f, { hp: 999, act: 0.2, dir: -Math.PI / 2, wait: 9, done: false })
    const x = f.x
    g.attack()
    run(0.4)
    expect([f.hp < 999, f.act > 0.2, f.wait < 1.2, f.x - x < 0.2]).toEqual([true, true, true, true])
    // Bosses keep their own pace.
    stage()
    s.gear.weapon = { k: 'axe', n: 1, w: 999 }
    const b = g.spawn('boss', s.x + 1.6, s.z, { alert: true })
    b.wait = 9
    g.attack()
    run(0.4)
    expect([b.hp < b.spec.hp, b.wait > 8]).toEqual([true, true])
  })

  it('runners hear an axe, a fight and his steps from far away and come running, walkers do not', () => {
    const wood = g.world.objects.find((o: any) => o.node?.tool === 'axe' && !g.world.blocked(o.x + 1.1, o.z, 0.3, o))
    const come = (kind: string, away: number, what: () => void, o = {}) => {
      stage(o)
      s.gear.weapon = { k: 'axe', n: 1, w: 999 }
      const f = g.spawn(kind, s.x + away, s.z)
      Object.assign(f, { alert: false, dir: Math.PI / 2, home: { x: f.x, z: f.z }, think: 99 })
      what()
      run(0.1)
      return f
    }
    const tree = () => { wood.left = 9; g.use(wood); run(1.2); delete wood.left }, at = { x: wood.x + 1.1, z: wood.z }
    expect([come('runner', 15, tree, at).alert, come('walker', 15, tree, at).alert, come('runner', 17.5, tree, at).alert]).toEqual([true, false, false])
    // His steps, unless he crouches.
    const walk = (keys: boolean) => () => { g.setSneak(keys); press('KeyA'); run(1); press('KeyA', 'keyup'); g.setSneak(false) }
    expect([come('runner', 7.5, walk(false)).alert, come('runner', 7.5, walk(true)).alert, come('walker', 8.5, walk(false)).alert]).toEqual([true, false, false])
    // And they do not give up on the way.
    const f = come('runner', 14, () => {}, at), l = Math.hypot(at.x, at.z)
    Object.assign(f, { x: at.x - (at.x / l) * 13, z: at.z - (at.z / l) * 13 })
    tree()
    expect([f.alert, f.scent > 5]).toEqual([true, true])
    expect(run(9, () => Math.hypot(f.x - s.x, f.z - s.z) < 2.5)).not.toBeNull()
  })

  it('the automatic mode hands over when his life runs out and there is nothing to heal him with, and says it once', () => {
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
    s.gear.quick = { k: 'bandage', n: 2 }
    s.hp = 24
    g.setAuto(true)
    run(1)
    expect([g.auto, s.gear.quick?.n]).toEqual([true, 1])
    s.bag.splice(0, bag.length, ...bag); s.chest.splice(0, chest.length, ...chest)
    g.setAuto(false)
  })

  it('the automatic mode goes over the whole map as long as there is a tool for something and room for it', () => {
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

  it('the first heavy one brings a lesson, once, and only if he has the strength to follow it', () => {
    stage({ water: 2 })
    delete s.count['once:roll']
    const tired = meet('heavy')
    expect([g.panel.mode, tired.aim > 0]).toEqual([null, true])
    stage()
    delete s.count['once:roll']
    // A small one is no reason.
    meet('walker')
    expect([g.panel.mode, s.count['once:roll']]).toEqual([null, undefined])
    empty()
    const f = g.spawn('heavy', s.x + 4, s.z, { alert: true })
    run(8, () => s.count['once:roll'])
    // No window: everything slows down, a plate at the button says what to do, and the button glows.
    expect([g.panel.mode, g.slowed, f.aim > 0, s.hp]).toEqual([null, 2.5, true, 100])
    expect([$('#hint').hidden, $('#hint').textContent, $('#sneak').classList.contains('glow')]).toEqual([false, 'Дважды быстро: перекат', true])
    // At a sixth of its speed there are more than three seconds for him, a part of them is enough.
    let t = 0
    run(5, () => { t += DT; return s.hp < 100 })
    expect(t * 6 > 2.5 ? 2.5 + (t - 2.5 / 6) : t * 6).toBeGreaterThan(2.9)
    s.hp = 100
    crouch()
    run(0.2)
    expect([g.slowed, $('#hint').hidden, $('#sneak').classList.contains('glow')]).toEqual([0, true, false])
  })
})

describe('Sever campfire in the game', () => {
  beforeEach(() => {
    s.bag.fill(null)
    s.chest.fill(null)
    s.fire = { t: 'fire', heat: 0 }
    s.count['open:chest'] = 1
    // A step away from the stones of the fire in the court.
    const fire = g.world.objects.find((o: any) => o.t === 'fire')
    Object.assign(s, { x: fire.x + 1.25, z: fire.z })
    s.count.roast = 0
  })

  it('opens with empty hands and tells what it is good for', () => {
    // A step away from the stones he is already near enough.
    expect(g.nearest()?.t).toBe('fire')
    press('KeyE')
    press('KeyE', 'keyup')
    expect(g.panel.mode).toBe('fire')
    for (const words of [/Жареное мясо/, /36/, /олени и волки/]) expect($('#overlay').textContent).toMatch(words)
    expect(g.roast(1)).toBeFalsy()
    expect(s.count.roast).toBe(0)
  })

  it('roasts at once, counts every piece for the story, and burns high for a moment', () => {
    s.chest[0] = { k: 'meat', n: 4 }
    s.bag[1] = { k: 'log', n: 5 }
    const xp = s.xp
    expect(g.roast(3)).toBe(3)
    expect([s.count.roast, s.bag[0], s.chest[0], s.bag[1].n, s.fire.heat, s.xp - xp]).toEqual([3, { k: 'roast', n: 3 }, { k: 'meat', n: 1 }, 4, 0, 9])
    // More than he has is as much as he has.
    expect([g.roast(9), s.count.roast, s.fire.heat]).toEqual([1, 4, 2])
    g.animate(DT)
    run(3)
    g.animate(DT)
    expect(s.count.roast).toBe(4)
  })

  it('leads a beginner from the deer over the wood to the fire', () => {
    const tip = () => { run(0.2); return $('#quest .tip')?.textContent ?? null }
    s.step = g.STEPS.findIndex((v: any) => v.tasks.some((t: any) => t.key === 'roast'))
    s.base = {}
    expect([tip(), g.goal().zone]).toEqual(['Сырое мясо дают олени и волки', 1])
    s.bag[0] = { k: 'meat', n: 2 }
    expect(tip()).toBe('Для костра нужно бревно')
    expect(g.goal().at.t).toBe('stick')
    // Meat and wood on the shelves count as well.
    s.chest[0] = { k: 'log', n: 1 }
    expect(tip()).toBe('Пожарьте мясо на костре')
    expect(g.goal().at.t).toBe('fire')
    g.roast(2)
    // The mark leads to the other half of the task.
    expect(tip()).toBeNull()
    expect(g.goal().at?.t).not.toBe('fire')
    expect(s.count.roast).toBe(2)
  })
})

describe('Sever border in the game', () => {
  const edge = () => g.world.edge, key = 'KeyD'
  // On the screen "right" is east and a little north, so he runs over the eastern border.
  const at = (x: number) => { stage({ x, z: 0 }); g.world.objects.forEach((o: any) => { if (o.hw && Math.hypot(o.x - x, o.z) < 6) o.skip = 1 }) }

  it('opens the map at once when nobody is after him', () => {
    at(edge() - 0.2)
    s.x = edge() + 0.4
    press(key)
    expect(run(1, () => g.panel.mode)).not.toBeNull()
    expect(g.panel.mode).toBe('map')
    press(key, 'keyup')
    g.panel.close(true)
  })

  it('one step back too far in a fight does not open it, but whoever goes on running gets away', () => {
    at(edge() - 0.2)
    const f = g.spawn('walker', edge() - 3, 0, { alert: true })
    f.wait = 99
    s.x = edge() + 0.9
    // He stands beyond the line and fights.
    expect(run(2, () => { s.hp = 100; s.x = edge() + 0.9; Object.assign(f, { x: edge() - 3, z: 0, alert: true, wait: 99 }); return g.panel.mode })).toBeNull()
    // Now he runs.
    press(key)
    const t = run(2, () => { s.hp = 100; Object.assign(f, { x: edge() - 3, z: 0, alert: true, wait: 99 }); return g.panel.mode })
    press(key, 'keyup')
    expect([g.panel.mode, t! > 0.5, t! < 1]).toEqual(['map', true, true])
    g.panel.close(true)
  })

  it('a second finger counts in the window as well, but not on what has just come up under it', () => {
    stage()
    g.panel.open('map', { place: 1 })
    const b = [...document.querySelectorAll<HTMLElement>('#overlay [data-op]')].find((e) => /close/.test(e.dataset.op!))!
    expect(b).toBeTruthy()
    const tap = () => { const e = new Event('pointerdown', { bubbles: true, cancelable: true }); Object.assign(e, { isPrimary: false, pointerType: 'touch' }); b.dispatchEvent(e) }
    tap()
    expect(g.panel.mode).toBe('map')
    const later = vi.spyOn(performance, 'now').mockReturnValue(performance.now() + 1000)
    tap()
    later.mockRestore()
    expect(g.panel.mode).toBeFalsy()
  })
})

describe('Sever new level in the game', () => {
  it('is only a word over the hero as long as he fights, and a title when it is quiet', () => {
    stage()
    const title = () => ($('#banner').className === 'on' ? $('#banner').textContent : ''), said = () => $('#floats').textContent!.includes('+1 очко навыка')
    const almost = () => { const { l } = g.level(s); while (g.level(s).l === l) s.xp += 1; s.xp -= 1 }
    // The last blow in a fight brings the new level.
    $('#banner').className = ''
    $('#floats').innerHTML = ''
    s.gear.weapon = g.make('machete')
    almost()
    const f = g.spawn('walker', s.x + 1.2, s.z, { alert: true })
    Object.assign(f, { hp: 1, wait: 99 })
    expect(run(4, () => { g.attack(); return !g.foes.includes(f) })).not.toBeNull()
    expect([title(), said()]).toEqual(['', true])
    // Something he makes at home does too, and there it has room.
    empty()
    run(8)
    $('#banner').className = ''
    $('#floats').innerHTML = ''
    almost()
    for (const k of ['log', 'stone', 'fiber']) g.give(k, 10)
    g.craft('axe')
    g.animate(1 / 30)
    expect([title(), said()]).toEqual([expect.stringContaining('Новое очко навыка'), false])
    // As long as somebody says something the title waits, or both of them lie on each other.
    $('#banner').className = ''
    g.say(' ')
    g.bubble.say(s, 'Это надо дочитать.', 2)
    almost()
    for (const k of ['log', 'stone', 'fiber']) g.give(k, 10)
    g.craft('axe')
    g.animate(1 / 30)
    expect([g.bubble.busy, title()]).toEqual([true, ''])
    for (let i = 0; i < 90; i++) { g.update(1 / 30); g.animate(1 / 30) }
    expect([g.bubble.busy, title()]).toEqual([false, expect.stringContaining('Новое очко навыка')])
  })
  it('a press on the hand right after a blow is not lost', () => {
    stage()
    s.gear.weapon = g.make('machete')
    // At the shelf: the blow is still under way when he presses.
    const shelf = g.world.objects.find((v: any) => v.store === 'chest')
    Object.assign(s, { x: shelf.x, z: shelf.z + 1 }); g.face(Math.PI)
    run(0.2)
    expect(g.nearest()?.store).toBe('chest')
    g.attack(); g.use()
    expect(g.panel.mode, 'not in the middle of the blow').toBeFalsy()
    run(1.2)
    expect(g.panel.mode, 'but right after it').toBeTruthy()
    g.panel.close(true)
  })
})

describe('Sever marks', () => {
  const at = (key: string) => { s.step = g.STEPS.findIndex((v: any) => v.tasks.some((t: any) => t.key === key)); s.base = {}; s.track = 'main' }
  const clear = () => { for (const l of [s.bag, s.chest]) l.fill(null); s.gear.gun = null }
  const tip = () => { run(0.2); return $('#quest .tip')?.textContent ?? null }

  it('leads him to a home made gun before he runs against a road with empty hands', () => {
    at('clear:bor')
    clear()
    s.bag[0] = { k: 'nails', n: 3 }; s.bag[1] = { k: 'bolts', n: 1 }; s.bag[2] = { k: 'log', n: 1 }
    expect([g.goal().zone, tip()]).toEqual([1, 'Стрелять нечем. Для самопала нужно: изолента'])
    s.bag[2] = null
    expect([g.goal().at?.t, tip()]).toEqual(['stick', 'Стрелять нечем. Для самопала нужно: сосновое бревно'])
    s.bag[2] = { k: 'log', n: 1 }; s.bag[3] = { k: 'tape', n: 1 }
    expect([g.goal().button, g.goal().k, tip()]).toEqual(['craft', 'zipgun', 'Сначала соберите самопал'])
    // In the wood, while the parts lie on his shelves at home: that is where the mark leads, and the game goes on.
    Object.assign(s.chest, { 0: { k: 'nails', n: 3 }, 1: { k: 'bolts', n: 1 }, 2: { k: 'log', n: 1 }, 3: { k: 'tape', n: 1 } })
    s.bag.fill(null)
    s.zone = 1
    expect([g.goal().zone, g.goal().tip]).toEqual([0, 'Стрелять нечем. Детали для самопала лежат дома'])
    run(0.3)
    s.zone = 0
    s.chest.fill(null)
    // With a gun in the backpack it is the road again.
    s.bag[3] = { k: 'pistol', n: 1, w: 9 }
    expect([g.goal().clear?.id, g.goal().zone, tip()]).toEqual(['bor', 1, null])
  })
})

describe('Sever storehouse in the game', () => {
  const step = (key: string) => g.STEPS.findIndex((v: any) => v.tasks.some((t: any) => t.key === key)), of = (list: any[], k: string) => list.reduce((a, o) => a + (o?.k === k ? o.n : 0), 0)
  const mark = () => { const m = g.goal(); return [m.zone, m.button || m.at?.t, m.k, m.tip].filter((v) => v !== undefined) }
  const free = (...ids: string[]) => { s.roads = Object.fromEntries(ids.map((id) => [id, { been: true, dead: g.ROADS[id].groups.flatMap((v: any) => Array.from({ length: v.n }, (_, i) => v.id + (i + 1))) }])) }
  const until = async (fine: () => boolean) => { for (let i = 0; i < 400 && !fine(); i++) await new Promise((go) => setTimeout(go, 10)); expect(fine()).toBe(true) }
  const go = async (zone: number) => { g.travel(zone); await until(() => s.zone === zone && !g.paused); empty(); if (g.panel.mode) g.panel.close(true) }
  const station = (...ts: string[]) => { for (const t of ts) s.built.push({ t, x: -14, z: -14 + s.built.length * 3, rot: 0 }) }
  beforeEach(() => {
    s.bag.fill(null)
    s.chest.fill(null)
    s.chest.length = 15
    s.built.length = 0
    delete s.took
    Object.assign(s, { track: 'main', prints: [], folk: {} })
    s.count['open:chest'] = 1
    s.gear.back = { k: 'pack', n: 1 }
    s.gear.weapon = { k: 'bat', n: 1, w: 60 }
    g.changed()
  })

  it('becomes one with the first look at the shelf: what he carries lies there, and he is told so', () => {
    delete s.count['open:chest']
    Object.assign(s.bag, { 0: { k: 'log', n: 2 }, 1: { k: 'bandage', n: 3 }, 2: { k: 'nails', n: 4 } })
    g.use(near('chest'))
    expect([g.panel.mode, of(s.chest, 'log')]).toEqual(['stock', 0])
    g.panel.close()
    expect([s.count['open:chest'], of(s.chest, 'log'), of(s.chest, 'nails'), s.bag.filter(Boolean)]).toEqual([1, 2, 4, [{ k: 'bandage', n: 3 }]])
    expect($('.brought').textContent).toMatch(/склад.*само ложится на полки/is)
    // With an empty backpack he is told as well.
    $('.brought').remove()
    delete s.count['open:chest']
    g.use(near('chest'))
    g.panel.close()
    expect($('.brought').textContent).toMatch(/само ложится на полки/)
  })

  it('says after a faint where the rest of his things is, also when the shelves are full', () => {
    const faint = () => {
      Object.assign(s, { hp: 1, food: 0, water: 50 })
      for (let i = 0; i < 80 && !g.panel.mode; i++) run(0.1)
      const text = $('.dialog').textContent
      $('[data-op="choose:0"]').click()
      return text
    }
    s.bag[0] = { k: 'stone', n: 8 }
    expect(faint()).toMatch(/Что уцелело, уже на складе\./)
    expect([of(s.chest, 'stone'), of(s.bag, 'stone')]).toEqual([4, 0])
    s.chest.fill({ k: 'log', n: 20 })
    s.bag[0] = { k: 'stone', n: 8 }
    expect(faint()).toMatch(/Склад полон, остальное осталось в рюкзаке\. Улучшите склад\./)
    expect([of(s.chest, 'stone'), of(s.bag, 'stone')]).toEqual([0, 4])
  })

  it('takes what he picks up in the yard at once, says so, and shows it', () => {
    const o = near('stick'), fill = () => near('chest').fill
    expect(fill()).toBe(0)
    Object.assign(s, { x: o.x + 0.5, z: o.z })
    g.use(o)
    run(1)
    expect([of(s.chest, 'log'), of(s.bag, 'log'), fill()]).toEqual([1, 0, 1])
    expect([...document.querySelectorAll('#floats span')].at(-1)?.textContent).toBe('+1 Сосновое бревно на склад')
    // On full shelves it goes into the backpack.
    s.chest.fill({ k: 'stone', n: 20 })
    const next = near('stick')
    Object.assign(s, { x: next.x + 0.5, z: next.z })
    g.use(next)
    run(1)
    expect([of(s.chest, 'log'), of(s.bag, 'log')]).toEqual([0, 1])
    expect([...document.querySelectorAll('#floats span')].at(-1)?.textContent).toBe('+1 Сосновое бревно')
  })

  it('has everything he brings home, and what he had taken along stays with him', async () => {
    free('bor')
    s.gear.gun = { k: 'pistol', n: 1, w: 20 }
    s.gear.quick = { k: 'bandage', n: 5 }
    await go(1)
    expect(s.took).toEqual({ bat: 1, pistol: 1, bandage: 5 })
    for (const [k, n] of [['birchlog', 6], ['hide', 2], ['bandage', 1], ['spear', 1]] as const) g.give(k, n)
    s.gear.quick.n = 3
    await go(0)
    // Two bandages are used up, the one he found takes the place of one of them. The rest is loot.
    expect(s.bag.filter(Boolean)).toEqual([{ k: 'bandage', n: 1 }])
    expect(['birchlog', 'hide', 'bandage', 'spear'].map((k) => of(s.chest, k))).toEqual([6, 2, 0, 1])
    expect($('.brought').textContent).toMatch(/склад/i)
    expect(s.took).toBeUndefined()
  }, 30000)

  it('shows in the window before the outing the tool he will need and left on the shelf, and asks nothing after it', async () => {
    free('bor', 'quarry')
    Object.assign(s, { step: step('get:coal'), base: {} })
    s.count['get:coal'] = 0
    s.chest[0] = { k: 'pick', n: 1, w: 30 }
    const packs = (place: number) => { g.panel.open('map', { place }); $('[data-op=go]').click() }, off = async (zone: number) => { $('[data-op=depart]').click(); expect(g.panel.mode).toBeNull(); await until(() => s.zone === zone && !g.paused) }
    packs(2)
    expect($('.errand').textContent).toBe('Кирка' + 'для вашего задания' + 'Взять')
    // He may leave it there.
    await off(2)
    expect(of(s.bag, 'pick')).toBe(0)
    await go(0)
    // Another time, another tool: one tap, and it is in the backpack.
    s.step = step('cut:tree')
    s.count['cut:tree'] = 0
    s.chest[1] = { k: 'axe', n: 1, w: 12 }
    packs(1)
    $('.errand').click()
    expect([$('.errand'), s.bag.find((o: any) => o?.k === 'axe')]).toEqual([null, { k: 'axe', n: 1, w: 12 }])
    await off(1)
    await go(0)
    // It is his own and stays with him.
    expect(of(s.bag, 'axe')).toBe(1)
  }, 30000)

  it('counts for every mark, wherever he is: one trip for everything raw, then from station to station', async () => {
    free('bor', 'quarry')
    station('bench', 'saw', 'furnace', 'gunbench')
    Object.assign(s, { step: step('craft:pistol'), base: {} })
    Object.assign(s.count, { 'craft:pistol': 0, 'craft:powder': 3, call: 1 })
    s.bag[0] = { k: 'pick', n: 1, w: 45 }
    s.bag[1] = { k: 'axe', n: 1, w: 45 }
    s.bag[2] = { k: 'bandage', n: 1 }
    s.gear.gun = { k: 'zipgun', n: 1, w: 8 }
    const shelf = (goods: Record<string, number>) => { s.chest.fill(null); Object.entries(goods).forEach(([k, n], i) => (s.chest[i] = { k, n })) }
    // Wood grows here, so that comes first.
    expect(mark()).toEqual(['tree'])
    shelf({ log: 20, birchlog: 1 })
    expect(mark()).toEqual([2])
    // The dead end of the version before: bars at home, one piece of coal is missing, and he stands in the quarry with a little iron.
    shelf({ ingot: 4, log: 1, steel: 2, spring: 1, birchplank: 1, copperbar: 3, powder: 6, coal: 5 })
    await go(2)
    g.give('iron', 2)
    expect(mark()).toEqual(['coal'])
    g.give('coal', 1)
    expect(mark()).toEqual([0])
    await go(0)
    station('bench', 'saw', 'furnace', 'gunbench')
    // At home the raw things are on the shelves, and every station has its turn.
    expect(mark()).toEqual(['furnace', 'tube'])
    const order: string[] = []
    for (let i = 0; i < 9 && !s.count['craft:pistol']; i++) { const { k, n } = g.goal(); order.push(k + ' ' + n); g.craft(k, n) }
    expect(order).toEqual(['tube 1', 'steel 2', 'ingot 1', 'receiver 1', 'pistol 1'])
    expect(of(s.bag, 'pistol')).toBe(1)
  }, 30000)

  it('leads to as many as the task asks for, in one go', () => {
    station('bench', 'saw', 'furnace')
    free('bor', 'quarry')
    Object.assign(s, { step: step('craft:ingot'), base: {} })
    Object.assign(s.count, { 'craft:ingot': 1, 'craft:plank': 0 })
    s.bag[0] = { k: 'pick', n: 1, w: 45 }
    s.chest[0] = { k: 'iron', n: 3 }
    s.chest[1] = { k: 'log', n: 9 }
    // Two bars are missing, for the second one there is no ore.
    expect(mark()).toEqual([2])
    s.chest[0].n = 4
    expect([mark(), g.goal().n]).toEqual([['furnace', 'ingot'], 2])
    g.craft('ingot', 2)
    expect([s.count['craft:ingot'], mark(), g.goal().n]).toEqual([3, ['saw', 'plank'], 6])
    g.craft('plank', 6)
    expect([s.step, of(s.chest, 'ingot'), of(s.chest, 'plank'), of(s.chest, 'log')]).toEqual([step('craft:ingot') + 1, 2, 6, 1])
  })

  it('tells him which tool he needs, and where it is', () => {
    free('bor', 'quarry')
    Object.assign(s, { step: step('get:coal'), base: {} })
    Object.assign(s.count, { 'get:coal': 0 })
    s.chest[0] = { k: 'pick', n: 1, w: 45 }
    expect(mark()).toEqual(['chest', 'Кирка: возьмите со склада'])
    g.give('pick', 1)
    s.chest[0] = null
    expect(mark()).toEqual([2])
    s.bag.fill(null)
    // It is broken: a new one first, from what lies around here.
    expect(mark()).toEqual(['stick', 'Сначала сделайте: кирка'])
    s.chest[0] = { k: 'log', n: 3 }
    s.chest[1] = { k: 'stone', n: 3 }
    expect(mark()).toEqual(['craft', 'pick', 'Сначала сделайте: кирка'])
  })

  it('has everything on the shelves within reach at home: bandages in a fight, and the next gun when one breaks', () => {
    s.chest[0] = { k: 'bandage', n: 2 }
    s.chest[1] = { k: 'pistol', n: 1, w: 9 }
    s.hp = 40
    run(0.2)
    expect($('#quick').textContent).toBe('2')
    g.heal()
    expect([Math.round(s.hp) >= 65, s.chest[0]]).toEqual([true, { k: 'bandage', n: 1 }])
    // The last shot of the one in his hand.
    s.gear.gun = { k: 'zipgun', n: 1, w: 1 }
    const f = g.spawn('walker', s.x + 3, s.z, { alert: true })
    f.hp = 500
    run(3, () => { if (s.gear.gun?.k === 'zipgun') { g.fire(); s.hp = 100 } return s.gear.gun?.k !== 'zipgun' })
    expect([s.gear.gun, s.chest[1]]).toEqual([{ k: 'pistol', n: 1, w: 9 }, null])
    empty()
    // On the way only what he has with him counts.
    s.gear.gun = null
    s.zone = 1
    s.hp = 40
    s.chest[0] = { k: 'bandage', n: 1 }
    run(1)
    g.heal()
    expect([s.hp < 50, s.chest[0]]).toEqual([true, { k: 'bandage', n: 1 }])
    s.zone = 0
  })

  it('keeps him from the road without a gun as long as one lies at home, or can be made at once', () => {
    free()
    Object.assign(s, { step: step('clear:bor'), base: {}, roads: {} })
    s.count['once:zipgun'] = 1
    // With nothing at all he begins with what lies around him.
    expect(mark()).toEqual(['stick', 'Стрелять нечем. Для самопала нужно: сосновое бревно'])
    Object.assign(s.chest, { 0: { k: 'nails', n: 3 }, 1: { k: 'tape', n: 1 }, 2: { k: 'bolts', n: 1 } })
    // Only a piece of wood is missing, and branches lie everywhere.
    expect(mark()).toEqual(['stick', 'Стрелять нечем. Для самопала нужно: сосновое бревно'])
    s.chest[3] = { k: 'log', n: 1 }
    expect(mark()).toEqual(['craft', 'zipgun', 'Сначала соберите самопал'])
    s.chest[4] = { k: 'pistol', n: 1, w: 9 }
    expect(mark()).toEqual(['chest', 'Возьмите со склада оружие'])
    // In the wood he is sent home for it.
    s.zone = 1
    expect(mark()).toEqual([0, 'Стрелять нечем. Оружие лежит дома на складе'])
    s.zone = 0
    s.gear.gun = { k: 'zipgun', n: 1, w: 8 }
    expect(mark()).toEqual([1])
  })

  it('makes several at once with one tap, for the experience of so many', () => {
    station('saw')
    s.chest[0] = { k: 'log', n: 7 }
    s.count['craft:plank'] = 0
    const xp = s.xp
    expect([g.craft('plank', 5), of(s.chest, 'plank'), of(s.chest, 'log'), s.count['craft:plank'], s.xp - xp]).toEqual([5, 5, 2, 5, 15])

    // Full shelves and a full backpack: nothing happens, nothing is lost.
    s.chest.fill({ k: 'stone', n: 20 })
    s.chest[0] = { k: 'log', n: 7 }
    s.bag.fill({ k: 'stone', n: 20 })
    expect([g.craft('plank', 2), of(s.chest, 'log'), $('#toast').textContent]).toEqual([undefined, 7, 'Склад и рюкзак полны. Улучшите склад'])
  })
})
