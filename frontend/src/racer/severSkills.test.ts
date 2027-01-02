import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as skill from '../../sever/skills.js'
// @ts-ignore: plain JS game module
import * as labor from '../../sever/labor.js'
// @ts-ignore: plain JS game module
import * as site from '../../sever/site.js'
// @ts-ignore: plain JS game module
import * as guns from '../../sever/guns.js'
// @ts-ignore: plain JS game module
import { bounty } from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import { ROLL } from '../../sever/roll.js'
// @ts-ignore: plain JS game module
import { FOES, HEAVY, ITEMS, NODES, RECIPES, SAFES, SKILLS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { cooked } from '../../sever/dishes.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// What he learns, in the real game without a picture: the numbers are read off the page of the skills, and then the game is asked whether
// that is what happens. See severPlay.test.ts for how it runs.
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
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} render() {} compile() {}
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))

const ALL = ['gather', 'smith', 'legs', 'roll', 'shoot', 'stamina', 'melee', 'health', 'lock'], DT = 1 / 60
let g: any, s: any
const $ = (q: string) => document.querySelector(q) as any, op = (k: string) => $('[data-op="' + k + '"]')
const press = (code: string, type = 'keydown') => window.dispatchEvent(new KeyboardEvent(type, { code })), free = (...codes: string[]) => codes.forEach((k) => press(k, 'keyup'))
const run = (seconds: number, each?: () => unknown) => { for (let t = 0; t < seconds - 1e-9; t += DT) { g.update(DT); if (each?.()) return t + DT } return null }
const empty = () => { g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()) }
const floats = () => [...document.querySelectorAll('#floats > span')].map((e) => e.textContent!.trim())
// What stands on the page for him as he is now: the big numbers of both lines, without their signs.
const num = (t: string) => Math.abs(parseFloat(t.replace(',', '.').replace('−', '')))
function page(k: string) {
  if (g.panel.mode) g.panel.close(true)
  g.panel.open('skills')
  op('skill:' + k).click()
  const line = (q: string) => [...document.querySelectorAll('.about .' + q + ' td')].map((e) => num(e.textContent!)), out = { now: line('now'), then: line('then'), mark: $('.about .mark')?.textContent, text: $('.about').textContent as string, off: op('learn:' + k)?.disabled }
  g.panel.close(true)
  return out
}
// So many ranks of one skill, and nothing else.
const know = (k: string, n: number) => { s.skills = n ? { [k]: n } : {}; return s }
const luck = (v: number, fn: () => unknown) => { const m = vi.spyOn(Math, 'random').mockReturnValue(v); try { return fn() } finally { m.mockRestore() } }
function stage(o = {}) {
  if (g.panel.mode) g.panel.close(true)
  empty()
  free('KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyE', 'KeyQ')
  Object.assign(s, { zone: 0, x: -4, z: -1, hp: 100, food: 100, water: 100, step: 99, wave: 0, buff: null, skills: {}, risen: false, built: [], xp: 0 }, o)
  Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'once:chainsaw': 1, 'open:chest': 1, 'once:zipgun': 1 })
  s.gear = { weapon: null, gun: null, knife: null, back: null, quick: null, head: null, body: null, legs: null, feet: null }
  s.bag.fill(null)
  s.chest = Array(15).fill(null)
  g.setSneak(false)
  g.setAuto(false)
  g.changed()
  g.face(Math.PI / 2)
  run(1.6)
  Object.assign(s, { hp: 100, food: 100, water: 100, x: -4, z: -1 }, o)
  $('#floats').innerHTML = ''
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

// What stands on the plate over his finger when that rests on the first thing in his backpack.
const plate = () => {
  g.panel.open('bag')
  const cell = document.querySelector('[data-slot="bag:0"]')!, finger = (type: string, on: Element | Window) => on.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX: 5, clientY: 5 }), { pointerId: 3, pointerType: 'touch' }))
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  finger('pointerdown', cell)
  vi.advanceTimersByTime(260)
  const text = document.querySelector('.about')!.textContent as string
  finger('pointerup', window)
  vi.useRealTimers()
  g.panel.close(true)
  return text
}

describe('Sever skills: the game does what their page says', () => {
  // Before a tree, a stone or a bush: what falls out of it, and how long he takes.
  function fell(t: string, luckOf = 0.999) {
    const o = g.world.objects.find((v: any) => v.t === t && !v.empty && v.node && !g.world.blocked(v.x, v.z + 1.1, 0.3, 'hero')), k = o.node.gives[0]
    Object.assign(s, { x: o.x, z: o.z + 1.1 })
    s.bag.fill(null)
    s.chest.fill(null)
    for (const v of ['axe', 'pick']) inv.give(s, v)
    // His arms are down again after the last one.
    run(0.8)
    const long = luck(luckOf, () => { g.use(o); return run(9, () => inv.count(s, k) > 0) }) as number
    return { n: inv.count(s, k), long, left: s.bag.map((v: any) => v?.w).filter(Boolean) as number[] }
  }

  it('gatherer: so often one piece more, and so much quicker', () => {
    const plain = fell('tree')
    expect(plain.n).toBe(NODES.tree.gives[1])
    for (const n of [1, 4, 10]) {
      $('#floats').innerHTML = ''
      const { now } = page((know('gather', n), 'gather'))
      expect(now[0], 'rank ' + n).toBe(Math.round(100 * skill.second(s)))
      // Dice just below the number on the page: one more, just above it: none. The tree itself has a chance of three in ten for a third log.
      const more = (v: number) => fell('tree', v).n - NODES.tree.gives[1] - (v < 0.3 ? 1 : 0)
      expect([more(now[0] / 100 - 0.006), more(now[0] / 100 + 0.006)], 'rank ' + n).toEqual([1, 0])
      // Both lines together are what he has got.
      expect(floats().slice(0, 2), 'he sees that it is his skill').toEqual(['+' + (2 + (now[0] < 30.5 ? 1 : 0)) + ' Сосновое бревно на склад', '+1 сверху'])
      $('#floats').innerHTML = ''
    }
    // Four blows, and with the fifth rank one less.
    const beat = 0.58, half = 0.05
    know('gather', 4)
    expect(Math.abs(fell('tree').long - (plain.long * (1 - page('gather').now[1] / 100)))).toBeLessThan(half)
    know('gather', 5)
    expect(Math.abs(fell('tree').long - 3 * beat * (1 - page('gather').now[1] / 100))).toBeLessThan(0.3)
    // The axe does not get blunt any more in the hands of a master.
    know('gather', 9)
    expect(fell('tree').left).toEqual([ITEMS.axe.wear - 1, ITEMS.pick.wear])
    know('gather', 10)
    expect(fell('tree').left).toEqual([ITEMS.axe.wear, ITEMS.pick.wear])
  })

  it('gatherer: a carcass gives more as well, a zombie does not', () => {
    know('gather', 10)
    const loot = (kind: string, v: number) => luck(v, () => { const f = g.spawn(kind, s.x + 3, s.z); g.kill(f); return g.corpses.at(-1).store.list.filter(Boolean).reduce((a: number, o: any) => a + o.n, 0) })
    know('gather', 0)
    const deer = loot('deer', 0.5), dead = loot('walker', 0.1)
    know('gather', 10)
    expect(loot('deer', 0.5)).toBe((deer as number) + Object.keys(FOES.deer.loot).length)
    expect(loot('walker', 0.1)).toBe(dead)
  })

  it('craftsman: so much quicker by hand, at the station and on the building site, and so often there are two', () => {
    const takes = () => { s.built = [{ t: 'bench', x: 5, z: 5, rot: 0 }]; s.chest.fill(null); s.bag.fill(null); inv.put(s.chest, 15, 'log', 9); inv.put(s.chest, 15, 'nails', 3); expect(labor.start(s, 'bench', 'bat')).toBe(true); let t = 0; while (inv.count(s, 'bat') < 1) { labor.toil(s, 'bench', 0.05); t += 0.05 } delete s.built[0].mine; return t }
    const plain = takes(), pace = site.pace(s, 'house')
    expect(plain).toBeCloseTo(labor.ownOf('bat'), 0)
    for (const n of [1, 5, 10]) {
      know('smith', n)
      const { now } = page('smith'), part = 1 - now[0] / 100
      expect(Math.abs(luck(0.999, takes) as number - plain * part), 'rank ' + n).toBeLessThan(0.11)
      expect(pace / site.pace(s, 'house')).toBeCloseTo(part)
      // By hand, in the open window.
      s.built = []
      s.chest.fill(null)
      for (const k of ['log', 'rope', 'cloth', 'iron', 'copper']) inv.put(s.chest, 15, k, 20)
      // The one thing more, or for a big thing a piece of what it is made of.
      const lucky = (k: string, v: number) => (luck(v, () => bounty(s, k)) as any[]).map((o) => [o.k, o.n])
      expect([lucky('plank', now[1] / 100 - 0.001), lucky('plank', now[1] / 100 + 0.001)]).toEqual([[['plank', 1]], []])
      expect(lucky('machete', now[1] / 100 - 0.001)).toEqual([['ingot', 1]])
    }
    // What came on top is told in its own colour, and it is no work of his: the story does not count it.
    know('smith', 10)
    s.chest.fill(null)
    inv.put(s.chest, 15, 'log', 1)
    s.built = [{ t: 'saw', x: 5, z: 5, rot: 0 }]
    labor.start(s, 'saw', 'plank')
    expect((luck(0.01, () => labor.piece(s, 'saw')) as any).got.map((o: any) => [o.k, o.n, !!o.top])).toEqual([['plank', 1, false], ['plank', 1, true]])
    // Tools at the third rank, at the fifth everything is good for half as much again, and a master takes a wreck apart.
    const mends = (n: number) => { know('smith', n); return inv.canMend(s, { k: 'axe', n: 1, w: 1 }) }
    expect([mends(2), mends(3)]).toEqual([false, true])
    expect([4, 5].map((n) => guns.shotsOf(know('smith', n), 'pistol'))).toEqual([ITEMS.pistol.wear, ITEMS.pistol.wear * 1.5])
    expect([9, 10].map((n) => guns.salvage(know('smith', n), 'pistol'))).toEqual([null, 'receiver'])
  })

  it('craftsman: the time on the button of a station is the time it takes him', () => {
    s.built = [{ t: 'bench', x: 5, z: 5, rot: 0 }]
    const told = (tab: string, recipe: string) => { g.panel.open('craft', { tab, recipe }); const t = op('make').querySelector('small').textContent; g.panel.close(true); return t }
    // A dish that still cooks by itself, as long as there is one: what he cooks with his own hands has no time, see dishes.js.
    const dish = ['soup', 'pie', 'porridge', 'ragout', 'skewer'].find((k) => !cooked(k))
    if (dish) for (const [n, part] of [[0, 1], [1, 0.86], [10, 0.4]]) {
      const sec = Math.ceil(labor.ownOf(dish) * part - 1e-6)
      for (const k of Object.keys(RECIPES[dish].cost)) { s.chest.forEach((o: any, c: number) => { if (o?.k === k) s.chest[c] = null }); inv.put(s.chest, 15, k, 9) }
      know('smith', n)
      expect(told('stove', dish), 'rank ' + n).toBe(sec + '\u00a0с')
      expect(Math.ceil(labor.takes(s, dish) - 1e-6), 'rank ' + n).toBe(sec)
      labor.start(s, 'stove', dish)
      expect(labor.rest(labor.mineOf(s, 'stove'), s)).toBeCloseTo(labor.takes(s, dish))
      labor.toil(s, 'stove', labor.takes(s, dish) - 0.1)
      expect(labor.mineOf(s, 'stove'), 'rank ' + n).toBeTruthy()
      luck(0.999, () => labor.toil(s, 'stove', 0.2))
      expect(labor.mineOf(s, 'stove'), 'rank ' + n).toBeNull()
    }
    // What he makes at the table has no time, and what his hands know from there is ready at once.
    for (const [k, v] of [['log', 9], ['nails', 9]] as [string, number][]) inv.put(s.chest, 15, k, v)
    know('smith', 0)
    expect(told('bench', 'bat')).toBe('своими руками')
    s.count['clean:bat'] = 3
    expect(told('bench', 'bat')).toBe('сразу')
    delete s.count['clean:bat']
  })

  // Along the free yard, with a finger on the stick.
  const lane = () => { Object.assign(s, { x: -9, z: -2 }); g.stick(0, 0); run(0.2) }
  const pace = (low = false) => { run(2); g.setSneak(low); lane(); const x = s.x, z = s.z; g.stick(0.8, -0.58); run(0.6); const d = Math.hypot(s.x - x, s.z - z); g.stick(0, 0); g.setSneak(false); return d }
  // Every pair of taps long after the one before.
  let tapped = 1e6
  const twice = (gap = 100) => { const at = (tapped += 9000); for (const k of [0, gap]) window.dispatchEvent(Object.defineProperty(new KeyboardEvent('keydown', { code: 'KeyX' }), 'timeStamp', { value: at + k })) }

  it('legs: so much faster on the map, and so much faster crouched', () => {
    const plain = pace(), low = pace(true)
    expect([plain > 2, low < plain * 0.6]).toEqual([true, true])
    for (const n of [1, 5, 10]) {
      know('legs', n)
      const { now } = page('legs')
      expect(Math.abs(pace() / plain - 1 - now[0] / 100), 'rank ' + n).toBeLessThan(0.012)
      expect(Math.abs(pace(true) / low - 1 - now[1] / 100), 'rank ' + n).toBeLessThan(0.012)
    }
    // From the fifth rank on a blow does not stop him.
    const swinging = (n: number) => { know('legs', n); run(2); lane(); s.gear.weapon = inv.make('sledge'); g.changed(); press('Space'); run(DT * 2); free('Space'); const x = s.x, z = s.z; g.stick(0.8, -0.58); run(0.4); g.stick(0, 0); s.gear.weapon = null; return Math.hypot(s.x - x, s.z - z) }
    expect(swinging(5) / swinging(4)).toBeGreaterThan(1.6)
    // A runner has good ears, and not even he hears the steps of a master.
    const heard = (n: number) => { stage(); know('legs', n); lane(); const f = g.spawn('runner', s.x + 8.9, s.z - 2, { guard: true }); Object.assign(f, { dir: 0, look2: 0, think: 99 }); g.stick(-0.3, 0.3); run(0.5); g.stick(0, 0); return f.alert }
    expect([heard(9), heard(10)]).toEqual([true, false])
  })

  it('roll: nobody can do it before he has learnt it, then it goes so far and costs so much', () => {
    const rolls = (gap = 100) => { lane(); run(2); g.face(Math.PI / 2); const x = s.x, z = s.z; s.water = s.food = 100; twice(gap); let far = 0; run(0.6, () => { far = Math.hypot(s.x - x, s.z - z) }); const low = $('#sneak').classList.contains('on'); g.setSneak(false); return [far, 100 - s.water, low] as [number, number, boolean] }
    know('roll', 0)
    expect(page('roll').text).toContain('нет')
    // Two taps: down and up again. He stands where he stood, and it has cost him nothing.
    const [far, cost, low] = rolls()
    expect([far < 0.01, cost < 0.1, low]).toEqual([true, true, false])
    for (const n of [1, 5, 10]) {
      know('roll', n)
      const { now } = page('roll'), [way, water] = rolls()
      expect(Math.abs(way - now[0]), 'rank ' + n).toBeLessThan(0.06)
      expect(Math.abs(water - now[1]), 'rank ' + n).toBeLessThan(0.16)
    }
    expect([skill.rollOf(know('roll', 1), ROLL), inv.rollCost(s)]).toEqual([{ way: ROLL.way, time: ROLL.time, rest: ROLL.rest }, { water: 4, food: 2 }])
    expect(inv.rollPrice(know('roll', 5))).toBeCloseTo(0.5, 2)
    // Sooner on his feet again, and sooner ready for the next one. Nothing reaches him for as long as before.
    const r = skill.rollOf(know('roll', 10), ROLL)
    expect([r.time < ROLL.time, r.time > ROLL.safe, r.rest < 0.05]).toEqual([true, true, true])
    // A master shoots off out of his roll.
    const after = (n: number) => { know('roll', n); lane(); run(2); g.face(Math.PI / 2); s.water = s.food = 100; twice(); run(0.4); const x = s.x, z = s.z; g.stick(0.8, -0.58); run(0.25); g.stick(0, 0); return Math.hypot(s.x - x, s.z - z) }
    expect(after(10) / after(9)).toBeGreaterThan(1.2)
  })

  it('roll: in the middle of a fight a tap crouches at once, and the next one stands up again', () => {
    know('roll', 0)
    const f = g.spawn('boss', s.x + 2.4, s.z, { alert: true })
    Object.assign(f, { hp: 1e5, wait: 99 })
    run(0.3)
    const on = () => $('#sneak').classList.contains('on'), tap = () => { press('KeyX'); free('KeyX') }
    tap()
    expect(on()).toBe(true)
    tap()
    expect(on()).toBe(false)
  })

  it('shooter: so many shots for nothing, and so much surer', () => {
    const shot = (v: number) => { stage({ skills: s.skills }); s.gear.gun = { k: 'pistol', n: 1, w: 30 }; g.changed(); const f = g.spawn('boss', s.x + 4, s.z, { alert: true }); luck(v, () => { g.fire(); g.update(DT) }); f.hp = 1e4; return 30 - s.gear.gun.w }
    expect(shot(0.01)).toBe(1)
    for (const n of [1, 5, 10]) {
      know('shoot', n)
      const { now } = page('shoot'), had = s.skills
      expect([shot(now[0] / 100 - 0.006), shot(now[0] / 100 + 0.006)], 'rank ' + n).toEqual([0, 1])
      expect(s.skills).toBe(had)
      expect(guns.sureOf(s, 'pistol') - guns.sureOf({ ...s, skills: {} }, 'pistol')).toBe(now[1])
    }
    // Over a long time the gun lasts as much longer as the page promises.
    s.gear.gun = { k: 'pistol', n: 1, w: 1e5 }
    for (let i = 0; i < 20000; i++) inv.spend(s)
    expect(Math.abs((1e5 - s.gear.gun.w) / 20000 - (1 - page('shoot').now[0] / 100))).toBeLessThan(0.02)
  })

  it('stamina: so much less hunger and thirst, and so long his water lasts', () => {
    const drains = () => { Object.assign(s, { food: 80, water: 80 }); run(6); return [80 - s.food, 80 - s.water] }, plain = drains()
    for (const n of [1, 5, 10]) {
      know('stamina', n)
      const { now } = page('stamina'), got = drains()
      for (const i of [0, 1]) expect(got[i] / plain[i], 'rank ' + n).toBeCloseTo(1 - now[0] / 100, 2)
      // Six seconds have taken so much: a hundred last so many minutes.
      expect(Math.abs(600 / got[1] / 60 - now[1]), 'rank ' + n).toBeLessThan(0.6)
    }
    expect([9, 10].map((n) => inv.packSize(know('stamina', n)))).toEqual([inv.PACK, inv.PACK + inv.ROW])
    // From the fifth rank on his wounds close on an empty stomach as well, as long as there is anything in it.
    const closes = (n: number, food: number) => { know('stamina', n); Object.assign(s, { hp: 30, food, water: 30 }); run(12); return s.hp > 32 }
    expect([closes(4, 30), closes(5, 30), closes(5, 0)]).toEqual([false, true, false])
  })

  it('strength: so much harder and so much more often', () => {
    // One and the same enemy that does not fall, with dice that change nothing.
    const fight = () => { stage({ skills: s.skills }); s.gear.weapon = inv.make('machete'); g.changed(); const f = g.spawn('boss', s.x + 1.3, s.z, { alert: true }); f.hp = 1e5; const at: number[] = []; let hp = f.hp, one = 0; luck(0.5, () => { press('Space'); let t = 0; run(3, () => { t += DT; s.hp = 100; if (f.hp < hp) { one ||= hp - f.hp; at.push(t) } hp = f.hp }); free('Space') }); return { one, gap: (at.at(-1)! - at[0]) / (at.length - 1) } }
    const plain = fight()
    expect(plain.one).toBe(ITEMS.machete.dmg)
    for (const n of [1, 5, 9]) {
      know('melee', n)
      const { now } = page('melee'), got = fight()
      expect(got.one, 'rank ' + n).toBe(Math.round(ITEMS.machete.dmg * (1 + now[0] / 100)))
      expect(Math.abs(plain.gap / got.gap - (1 + now[1] / 100)), 'rank ' + n).toBeLessThan(0.06)
    }
  })

  it('health: so much life, so much from a bandage, and it is on so much sooner in the fog', () => {
    for (const n of [0, 1, 5, 10]) {
      know('health', n)
      const { now } = page('health')
      expect(inv.maxHp(s), 'rank ' + n).toBe(now[0])
      s.hp = 20
      s.gear.quick = { k: 'bandage', n: 1 }
      g.heal()
      expect(Math.round(s.hp - 20), 'rank ' + n).toBe(now[1])
      run(0.8)
    }
    expect(skill.tend(know('health', 0), 2)).toBe(2)
    expect(skill.tend(know('health', 10), 2)).toBeCloseTo(0.96)
    // The bandage in his backpack says the same about itself.
    const says = (n: number) => { know('health', n); s.bag[0] = { k: 'bandage', n: 1 }; return plate() }
    expect([says(0).includes('+25 здоровья'), says(10).includes('+38 здоровья')]).toEqual([true, true])
    // What a strong house gives him is in that number as well: it is the one he has before his eyes.
    const { house } = s.estate
    s.estate.house = 2
    expect([page('health').now[0], inv.maxHp(s)]).toEqual([152, 152])
    s.estate.house = house
    // More life is there at once.
    Object.assign(s, { skills: {}, xp: 1000, hp: 70 })
    expect([inv.learn(s, 'health'), s.hp, inv.maxHp(s)]).toEqual([true, 80, 110])
    // Wounds close twice as fast from the fifth rank on.
    const heals = (n: number) => { know('health', n); s.hp = 30; run(20); return s.hp - 30 }
    expect(heals(5) / heals(4)).toBeGreaterThan(1.7)
  })

  it('burglar: so much quicker and quieter at a lock', () => {
    const locked = (lock: string) => ({ t: 'find', lock, x: s.x + 0.6, z: s.z, r: 0.3, size: 1, name: 'Шкаф' }), tries = (lock: string) => { g.use(locked(lock)); const { job } = g; run(DT * 2); press('KeyD'); run(DT * 2); free('KeyD'); return job }
    inv.give(s, 'crowbar')
    for (const n of [0, 1, 4]) {
      know('lock', n)
      const { now } = page('lock'), job = tries('bar')
      expect([job.long, job.loud].map((v) => v.toFixed(2)), 'rank ' + n).toEqual([3 * (1 - now[0] / 100), 9 * (1 - now[1] / 100)].map((v) => v.toFixed(2)))
    }
    // The grille at the third rank, the safe at the fifth.
    inv.give(s, 'cutter')
    inv.give(s, 'disc', 2)
    for (const [lock, need] of [['saw', HEAVY], ['safe', SAFES]] as const) expect([need - 1, need].map((n) => !!tries((know('lock', n), lock))), lock).toEqual([false, true])
    // And a master hardly makes a sound.
    know('lock', 10)
    expect(tries('bar').loud).toBeLessThan(9 * 0.36)
    expect(page('lock').now[1]).toBe(65)
  })
})

describe('Sever skills: their page', () => {
  it('shows all nine at once, each with its place among them, and two lines for the chosen one', () => {
    s.xp = 5000
    g.panel.open('skills')
    expect([...document.querySelectorAll('.nine .skill')].map((e: any) => e.dataset.op.slice(6))).toEqual(ALL)
    for (const k of ALL) {
      op('skill:' + k).click()
      const { name, marks } = SKILLS[k], text = $('.about').textContent
      expect([$('.about h2').textContent, $('.skill.on').dataset.op, document.querySelectorAll('.about .now, .about .then').length]).toEqual([name, 'skill:' + k, 2])
      expect($('.about .mark').textContent).toBe('Ступень ' + Object.keys(marks)[0] + Object.values(marks)[0])
      expect(op('learn:' + k).textContent).toBe('Изучить1 очко')
      expect(text, k).not.toMatch(/NaN|undefined|[–—]/)
      // One short line on the glass is no longer than that.
      for (const t of [SKILLS[k].note, ...Object.values(marks)] as string[]) expect(t.length, t).toBeLessThanOrEqual(48)
    }
  })

  it('every rank changes both numbers, and what it says he will have he has after the next point', () => {
    s.xp = 5e6
    for (const k of ALL) for (let n = 0; n < 10; n++) {
      const old = page((know(k, n), k))
      expect(old.now.every((v, i) => v !== old.then[i]), k + ' ' + n).toBe(true)
      g.panel.open('skills')
      op('skill:' + k).click()
      op('learn:' + k).click()
      expect([inv.rank(s, k), $('.about').classList.contains('learnt')]).toEqual([n + 1, true])
      expect(page(k).now, k + ' ' + n).toEqual(old.then)
    }
    // At the end there is nothing to buy any more, and no second line.
    know('lock', 10)
    const { then, mark } = page('lock')
    expect([then, mark, op('learn:lock')]).toEqual([[], undefined, null])
  })

  it('the very first point can be felt: it brings more than twice as much as any later one', () => {
    const least: Record<string, number> = { gather: 20, smith: 15, legs: 8, roll: 2.8, shoot: 12, stamina: 15, melee: 10, health: 10, lock: 20 }
    for (const k of ALL) {
      const first = page((know(k, 0), k)), second = page((know(k, 1), k)), base = k === 'health' ? 100 : 0
      expect(second.now[0] - base, k).toBe(least[k])
      expect(SKILLS[k].first / SKILLS[k].step, k).toBeGreaterThan(2)
      expect(first.then).toEqual(second.now)
    }
    // And it is there from the beginning.
    const fresh = inv.fresh()
    expect([inv.points(fresh), ALL.every((k) => inv.canLearn(fresh, k))]).toEqual([1, true])
  })

  it('gives advice from what he does most, and moves on when he has learnt it', () => {
    const tip = () => { g.panel.open('skills'); const k = $('.skill u').closest('.skill').dataset.op.slice(6), n = document.querySelectorAll('.skill u').length, text = $('.about .tip')?.textContent; g.panel.close(true); return [k, n, text] }
    const count = s.count, only = (c: object, more = {}) => { s.count = { 'open:chest': 1, ...c }; Object.assign(s, { kills: 0, trips: 0, ...more }) }
    try {
      only({})
      expect(tip()).toEqual(['gather', 1, 'Совет: с него легко начать'])
      const does: [string, object, object?][] = [['gather', { 'cut:tree': 90, 'get:stone': 80 }], ['smith', { 'craft:plank': 60, 'craft:ingot': 40 }], ['legs', {}, { trips: 30 }], ['roll', { struck: 40 }], ['shoot', { shot: 80 }], ['stamina', { dry: 9 }], ['melee', {}, { kills: 90 }], ['health', { heal: 25 }], ['lock', { pry: 6, barred: 3 }]]
      for (const [k, c, more] of does) {
        only({ 'cut:tree': 10, shot: 5, 'craft:plank': 8, ...c }, more)
        // The page opens at it, and says why.
        const [who, n, why] = tip()
        expect([who, n], k).toEqual([k, 1])
        expect(why).toMatch(/^Совет: \S.{8,40}$/)
        s.skills = { [k]: 10 }
        expect(tip()[0], k).not.toBe(k)
        s.skills = {}
      }
      // Two points for the sixth rank he has not got: then the next best thing he can have at once.
      only({ 'cut:tree': 900, shot: 40 })
      Object.assign(s, { skills: { gather: 5 }, xp: [1, 2, 3, 4, 5].reduce((a, l) => a + inv.needOf(l), 0) })
      expect([inv.points(s), tip()[0]]).toEqual([1, 'shoot'])
      s.xp = 0
      expect([inv.points(s), tip()[0]]).toEqual([0, 'gather'])
    } finally { s.count = count }
  })

  it('costs one point, later two, and says when the next one comes', () => {
    Object.assign(s, { xp: 0, skills: { gather: 1 } })
    expect([page('legs').off, page('legs').text]).toEqual([true, expect.stringContaining('новое очко через 80 опыта')])
    s.skills = { gather: 5 }
    s.xp = [1, 2, 3, 4, 5].reduce((a, l) => a + inv.needOf(l), 0)
    expect([inv.points(s), page('gather').text]).toEqual([1, expect.stringContaining('нужно 2 очка')])
    expect(page('legs').off).toBe(false)
  })
})

describe('Sever sledge', () => {
  // A great one that does not fall. each: what is looked at after every blow.
  function strikes(sec: number, o = {}, weapon = 'sledge') {
    stage(o)
    s.gear.weapon = inv.make(weapon)
    g.changed()
    const f = g.spawn('boss', s.x + 1.3, s.z, { alert: true }), hits: { t: number, n: number, water: number, food: number }[] = []
    f.hp = 1e5
    let hp = f.hp, t = 0
    luck(0.5, () => { press('Space'); run(sec, () => { t += DT; s.hp = 100; if (f.hp < hp) hits.push({ t, n: hp - f.hp, water: s.water, food: s.food }); hp = f.hp }); free('Space') })
    return hits
  }
  const step = (h: { water: number, food: number }[]) => [(h[0].water - h.at(-1)!.water) / (h.length - 1), (h[0].food - h.at(-1)!.food) / (h.length - 1)]

  it('takes food and water with every blow, less with stamina, and the two bars show it', () => {
    const h = strikes(5), [water, food] = step(h)
    expect(h.length).toBeGreaterThan(4)
    expect(h[0].n).toBe(ITEMS.sledge.dmg)
    // Three of a hundred and two of a hundred, and a little for the time that passes meanwhile.
    expect([Math.abs(water - 3 - 0.09) < 0.02, Math.abs(food - 2 - 0.07) < 0.02]).toEqual([true, true])
    expect($('#needs').className).toBe('spent')
    expect($('#needs').textContent).toBe(Math.ceil(s.food) + '' + Math.ceil(s.water))
    const trained = step(strikes(5, { skills: { stamina: 10 } }))
    expect([Math.abs(trained[0] - 0.4 * 3.09) < 0.02, Math.abs(trained[1] - 0.4 * 2.07) < 0.02]).toEqual([true, true])
    // Everything else strikes for nothing, also the saw.
    for (const k of ['machete', 'bat', 'sabre', 'wrench']) expect(step(strikes(3, {}, k))[0], k).toBeLessThan(0.1)
    expect(Object.keys(ITEMS).filter((k) => ITEMS[k].toll)).toEqual(['sledge'])
  })

  it('without water he can hardly lift it: slow, weak, nobody is stunned, and it does not kill him with thirst', () => {
    const well = strikes(5), dry = strikes(5, { water: 11 })
    expect([dry[0].n, Math.round((dry[2].t - dry[1].t) / (well[2].t - well[1].t) * 10) / 10]).toEqual([Math.round(ITEMS.sledge.dmg * skill.LIMP.weak), skill.LIMP.slow])
    expect(step(dry)[0]).toBeLessThan(0.3)
    expect(floats()).toContain('Нет сил: попейте')
    expect($('#needs').className).toBe('weak')
    expect(strikes(3, { food: 8 })[0].n).toBe(Math.round(ITEMS.sledge.dmg * skill.LIMP.weak))
    expect(floats()).toContain('Нет сил: поешьте')
    // However long he strikes: the last sips are his own.
    strikes(24, { water: 40 })
    expect(s.water).toBeGreaterThan(5)
    // The third blow stuns a big one, but not out of weak arms.
    const stunned = (water: number) => { stage({ water }); s.gear.weapon = inv.make('sledge'); g.changed(); const f = g.spawn('heavy', s.x + 1.3, s.z, { alert: true }); f.hp = 1e4; let seen = false; luck(0.5, () => { press('Space'); run(6, () => { s.hp = 100; seen ||= f.stun > 0 }); free('Space') }); return seen }
    expect([stunned(100), stunned(5)]).toEqual([true, false])
  })

  it('says so on its page in one line, with the numbers he really pays', () => {
    const line = (skills: object) => { stage({ skills }); s.bag[0] = inv.make('sledge'); return plate() }
    expect(line({})).toContain('удар стоит 3 воды и 2 еды.')
    expect(line({ stamina: 2 })).toContain(', удар стоит 2,4 воды и 1,6 еды.')
    expect(ITEMS.sledge.note).toBe('Каждый третий удар оглушает, и громилу тоже. Без воды и еды бьёт слабо и медленно.')
  })

  it('leaves room for the others: a blade kills as fast for nothing, the sledge fells whoever is small with one blow', () => {
    const blows = (k: string, kind: string) => Math.ceil(FOES[kind].hp / Math.round(ITEMS[k].dmg * (1 - (FOES[kind].armor || 0)))), secs = (k: string, kind: string) => blows(k, kind) * ITEMS[k].rate
    expect([blows('sledge', 'walker'), blows('machete', 'walker'), blows('sabre', 'walker'), blows('bat', 'walker')]).toEqual([1, 2, 2, 5])
    for (const kind of ['citizen', 'heavy', 'cop', 'soldier']) { expect(secs('machete', kind), kind).toBeLessThan(secs('sledge', kind)); expect(secs('sabre', kind), kind).toBeLessThan(secs('sledge', kind)) }
    // The first club is the weakest of them and costs nothing but wood.
    expect(Object.keys(RECIPES.bat.cost)).toEqual(['log', 'nails'])
  })
})

describe('Sever skills in older games', () => {
  it('keep every rank and every point now that the roll is a skill, and whoever has rolled before is told so once', () => {
    const old = Object.assign(inv.fresh(), { xp: 5000, skills: { legs: 7, stamina: 5 } }) as any
    old.count = { 'open:chest': 1, roll: 12 }
    delete old.rolls
    const left = inv.points(old), next = inv.restore(JSON.stringify(old), null)
    expect([next.skills, inv.points(next), inv.rank(next, 'roll'), next.news]).toEqual([{ legs: 7, stamina: 5 }, left, 0, { roll: true }])
    delete next.news
    expect(inv.restore(JSON.stringify(next), null).news).toBeUndefined()
    // Who has never done it is not told of something he never had.
    delete old.count.roll
    expect(inv.restore(JSON.stringify(old), null).news).toBeUndefined()
  })

  const again = (o: object) => inv.restore(JSON.stringify(o), null)
  const old = (o: object) => { const { learns, ...rest } = inv.fresh() as any; expect(learns).toBe(2); return again({ ...rest, ...o }) }

  it('gives every point back once, says so once, and nobody has fewer than before', () => {
    for (const skills of [{ melee: 3, shoot: 5, lock: 3 }, { smith: 10, health: 10, stamina: 10 }, { lock: 1 }]) {
      const xp = 40000, before = inv.level({ xp }).l, r = old({ xp, skills, count: { 'once:book8': 1 } })
      expect([r.skills, inv.points(r), r.news, r.learns]).toEqual([{}, before + 1, { skills: true }, 2])
      // Told, spent anew, loaded once more: now it stays.
      delete r.news
      expect(inv.learn(r, 'gather')).toBe(true)
      const next = again(r)
      expect([next.skills, next.news, inv.points(next)]).toEqual([{ gather: 1 }, undefined, before])
    }
    // Whoever had not learnt anything hears nothing.
    expect(old({ xp: 900 }).news).toBeUndefined()
    expect(old({ xp: 900, skills: 'x' }).skills).toEqual({})
  })

  it('loses nothing when the row of the old master is gone', () => {
    const bag = Array(35).fill(null).map((_, i) => (i < 20 ? { k: 'log', n: 20 } : null)), r = old({ xp: 9000, skills: { stamina: 10 }, gear: { ...inv.fresh().gear, back: inv.make('pack') }, bag })
    expect(inv.slotCount(r)).toBe(15)
    expect([r.bag.slice(15).some(Boolean), inv.sumOf(r.bag, 'log') + inv.sumOf(r.chest, 'log')]).toEqual([false, 400])
    expect([r.news.skills, r.news.pack]).toEqual([true, true])
  })

  it('tells it in one short line', () => {
    s.news = { skills: true }
    g.news()
    expect([...document.querySelectorAll('.tell li')].map((e) => e.textContent)).toEqual(['Навыки стали понятнее. Очки вернулись.'])
    document.querySelectorAll('.brought').forEach((e) => e.remove())
  })
})

describe('Sever skills in the fog', () => {
  const until = async (fine: () => boolean) => { for (let i = 0; i < 900 && !fine(); i++) await new Promise((go) => setTimeout(go, 10)); expect(fine()).toBe(true) }
  const wait = (sec: number, dt = 1 / 30) => { for (let i = 0; i < Math.round(sec / dt); i++) g.runner.frame(dt) }

  it('runs, shoots and bandages there as the page says', async () => {
    s.skills = { legs: 6, shoot: 6, health: 6 }
    const legs = page('legs').now, shoot = page('shoot').now, health = page('health').now
    Object.assign(s, { hp: 40, folk: {}, follow: null, riding: '', roads: {} })
    s.gear.gun = { k: 'pistol', n: 1, w: 30 }
    s.gear.quick = { k: 'bandage', n: 2 }
    g.leave(1)
    await until(() => !!g.runner && !$('#fade').className)
    const { run: r } = g.runner
    // Nobody there who would disturb him.
    const alone = () => { r.near.length = 0; r.things.length = 0; r.next = Infinity }
    alone()
    wait(0.5)
    const m = r.m
    wait(1)
    expect(Math.abs((r.m - m) / 6 - (1 + legs[0] / 100))).toBeLessThan(0.02)
    // One more shot that costs nothing, and one that does. The button shines at the first.
    const shot = (v: number) => { const f = { id: 'x' + v, look: 'walker', x: r.x, z: r.m + 9, r: 0.7, state: 'seen', do: 'drift', t: 0, side: 1, least: 9 }; r.near.push(f); const had = s.gear.gun.w; luck(v, () => { g.runner.act('fire'); wait(0.2) }); alone(); wait(0.6); return had - s.gear.gun.w }
    expect([shot(shoot[0] / 100 - 0.01), $('#run .fire').classList.contains('free'), shot(shoot[0] / 100 + 0.01)]).toEqual([0, true, 1])
    // The bandage: how much it heals, and how long he is busy with it.
    const hp = r.hp
    g.runner.act('heal')
    let t = 0
    while (r.hp === hp && t < 5) { wait(1 / 60, 1 / 60); t += 1 / 60 }
    expect([Math.round(r.hp - hp), Math.abs(t - 2 * (1 - (health[1] / 25 - 1))) < 0.12]).toEqual([health[1], true])
    g.runner.end(false, 'quit')
    await until(() => !g.runner && !g.paused)
  })
})
