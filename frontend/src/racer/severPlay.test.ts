import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

// The real game without a picture: a robot presses the keys and moves the clock. Only the renderer is made of paper.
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
  empty()
  for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space']) press(k, 'keyup')
  Object.assign(s, { x: -4, z: -1, hp: 100, food: 100, water: 100, step: 99, wave: 0, buff: null }, o)
  Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1 })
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
      expect([$('#needs').className, $('#speech').textContent, $('#speech').hidden]).toEqual(['weak', words, false])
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
    $('[data-op=make]').click()
    expect(g.placing).toBeTruthy()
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
      const x = 2 + (i * 7.31) % 16.4, z = -13 + (i * 3.77) % 12.4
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
    run(8, () => g.panel.mode)
    expect([g.panel.mode, s.count['once:roll'], f.aim || 0, s.hp]).toEqual(['dialog', 1, 0, 100])
    expect($('.dialog').textContent).toMatch(/красный круг.*два раза.*4 воды и 2 еды/)
    $('[data-op="choose:0"]').click()
    // Now he has time to try it, and the button glows as long as he has not.
    run(0.2)
    expect($('#sneak')).toHaveClass('glow')
    let t = 0.2
    run(5, () => { t += DT; return s.hp < 100 })
    expect(t).toBeGreaterThan(1.4)
    expect(g.panel.mode).toBeNull()
    crouch()
    run(0.2)
    expect($('#sneak')).not.toHaveClass('glow')
  })
})

describe('Sever campfire in the game', () => {
  const window2 = () => $('.hearth'), op = (k: string) => $('[data-op="' + k + '"]') as HTMLButtonElement
  beforeEach(() => {
    s.bag.fill(null)
    s.chest.fill(null)
    Object.assign(s.fire, { in: [null, null], out: [null, null, null], burnt: 0 })
    delete s.fire.left
    Object.assign(s, { x: 0.2, z: 2 })
    s.count.roast = 0
  })

  it('opens with empty hands and tells what it is good for', () => {
    // A step away from the stones he is already near enough.
    expect(g.nearest()?.t).toBe('fire')
    press('KeyE')
    press('KeyE', 'keyup')
    expect(g.panel.mode).toBe('station')
    for (const words of [/Жареное мясо: \+36 еды, \+12 здоровья/, /От сырого плохо: −6 здоровья/, /На плите в доме из мяса готовят блюда/, /олени и волки/]) expect(window2().textContent).toMatch(words)
    expect([op('feed').disabled, op('empty').disabled]).toEqual([true, true])
  })

  it('takes meat and wood with one press, roasts with the window open and closed, and gives it back with another', () => {
    s.bag[0] = { k: 'meat', n: 4 }
    s.bag[1] = { k: 'log', n: 5 }
    g.use(near('fire'))
    op('feed').click()
    expect([s.fire.in, s.bag[0], s.bag[1].n]).toEqual([[{ k: 'meat', n: 4 }, { k: 'log', n: 2 }], null, 3])
    // The window is open: the clock in it runs.
    const clock = () => $('.roaster .time').textContent
    const shown = [clock()]
    let time = performance.now() + 1000
    for (let i = 0; i < 95; i++) (globalThis as any).frame((time += DT * 1000))
    shown.push(clock())
    expect(shown).toEqual(['12 с', '9 с'])
    expect(parseFloat($('.roaster .bar i').style.width)).toBeCloseTo(26.4, 0)
    g.panel.close()
    // He goes away, the fire goes on, and every piece counts for the story at once.
    run(9.2)
    expect([s.count.roast, s.fire.out[0], s.count['craft:roast']]).toEqual([1, { k: 'roast', n: 1 }, undefined])
    run(36)
    expect([s.count.roast, s.fire.in[0]]).toEqual([4, null])
    expect($('#toast').textContent).toBe('Костёр: мясо готово, можно забирать')
    g.use(near('fire'))
    op('empty').click()
    expect([s.bag.find((o: any) => o?.k === 'roast'), s.fire.out[0], op('empty').disabled]).toEqual([{ k: 'roast', n: 4 }, null, true])
  })

  it('puts the chosen meat into the fire and does not let a beginner eat it raw there', () => {
    s.bag[0] = { k: 'meat', n: 1 }
    g.use(near('fire'))
    const tap = () => { const c = $('[data-slot="bag:0"]'); for (const type of ['pointerdown', 'pointerup']) { const e = new MouseEvent(type, { bubbles: true }); Object.assign(e, { pointerId: 1 }); c.dispatchEvent(e) } }
    tap()
    expect(op('lay').textContent).toBe('В костёр')
    op('lay').click()
    expect([s.fire.in[0], s.bag[0], s.hp]).toEqual([{ k: 'meat', n: 1 }, null, 100])
    // Two taps do the same.
    s.bag[0] = { k: 'oaklog', n: 2 }
    g.panel.refresh()
    tap()
    tap()
    expect([s.fire.in[1], s.bag[0]]).toEqual([{ k: 'oaklog', n: 2 }, null])
  })

  it('leads a beginner from the deer over the wood to the fire', () => {
    const tip = () => { run(0.2); return $('#quest .tip')?.textContent ?? null }
    s.step = g.STEPS.findIndex((v: any) => v.tasks.some((t: any) => t.key === 'roast'))
    s.base = {}
    expect([tip(), g.goal().zone]).toEqual(['Сырое мясо дают олени и волки', 1])
    s.bag[0] = { k: 'meat', n: 2 }
    expect(tip()).toBe('Для костра нужно бревно')
    expect(g.goal().at.t).toBe('stick')
    // Meat and wood in the box of the house count as well.
    s.chest[0] = { k: 'log', n: 1 }
    expect(tip()).toBe('Положите мясо и бревно в костёр')
    expect(g.goal().at.t).toBe('fire')
    g.use(near('fire'))
    op('feed').click()
    g.panel.close()
    // While it roasts the mark leads to the other half of the task.
    expect(tip()).toBeNull()
    expect(g.goal().at?.t).not.toBe('fire')
    run(25)
    expect(s.count.roast).toBe(2)
  })
})

describe('Sever marks', () => {
  const at = (key: string) => { s.step = g.STEPS.findIndex((v: any) => v.tasks.some((t: any) => t.key === key)); s.base = {}; s.track = 'main' }
  const clear = () => { for (const l of [s.bag, s.chest]) l.fill(null); s.gear.gun = null }
  const tip = () => { run(0.2); return $('#quest .tip')?.textContent ?? null }

  it('counts what lies at home and asks for all that is needed, so nobody walks to and fro for one piece', () => {
    at('craft:pistol')
    clear()
    s.built.push({ t: 'furnace', x: -12, z: 12, rot: 0, k: null, in: [], out: [null, null, null] }, { t: 'saw', x: -14, z: 12, rot: 0, k: null, in: [], out: [null, null, null] }, { t: 'gunbench', x: -16, z: 12, rot: 0 })
    // Nearly enough for the first steel lies at home, the ore for the next bar is in the backpack. Only coal is missing.
    s.chest[0] = { k: 'ingot', n: 2 }; s.chest[1] = { k: 'coal', n: 1 }
    s.bag[0] = { k: 'iron', n: 2 }; s.bag[1] = { k: 'log', n: 1 }
    const lumps = [g.world.add('coal', 6, 15), g.world.add('ore', 9, 15)], drop = (o: any) => { o.g.removeFromParent(); g.world.remove(o) }
    s.zone = 2
    s.bag[2] = { k: 'pick', n: 1, w: 9 }
    // The nearest of all that is still missing, one after the other. Home only when there is nothing left to take along.
    const first = g.goal().at
    expect(lumps).toContain(first)
    drop(first)
    const second = g.goal().at
    expect([lumps.includes(second), second !== first]).toEqual([true, true])
    drop(second)
    expect(g.goal().zone).toBe(0)
    s.zone = 0
    s.built.splice(-3)
  })

  it('leads him to a home made gun before he runs against a road with empty hands', () => {
    at('clear:bor')
    clear()
    s.bag[0] = { k: 'nails', n: 3 }; s.bag[1] = { k: 'bolts', n: 1 }; s.bag[2] = { k: 'log', n: 1 }
    expect([g.goal().zone, tip()]).toEqual([1, 'Стрелять нечем. Для самопала нужно: изолента'])
    s.bag[2] = null
    expect([g.goal().at?.t, tip()]).toEqual(['stick', 'Стрелять нечем. Для самопала нужно: сосновое бревно'])
    s.bag[2] = { k: 'log', n: 1 }; s.bag[3] = { k: 'tape', n: 1 }
    expect([g.goal().button, g.goal().k, tip()]).toEqual(['craft', 'zipgun', 'Сначала соберите самопал'])
    // With a gun in the backpack it is the road again.
    s.bag[3] = { k: 'pistol', n: 1, w: 9 }
    expect([g.goal().clear?.id, g.goal().zone, tip()]).toEqual(['bor', 1, null])
  })
})
