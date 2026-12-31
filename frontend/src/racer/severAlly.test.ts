import { describe, expect, it, vi } from 'vitest'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// The rules of the companion without the game: what he fights with, whom they go for, from where they come, how much of the
// work he does, and every word he may shout. How it plays is in severRescue.test.ts.
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
})
vi.mock('three', async (load) => {
  const real = await load<Record<string, any>>()
  class TextureLoader { load() { return new real.Texture() } }
  return { ...real, TextureLoader }
})
// @ts-ignore: plain JS game module
const { FOLK, ITEMS, STEPS } = await import('../../sever/data.js')
// @ts-ignore: plain JS game module
const ally = await import('../../sever/ally.js')
// @ts-ignore: plain JS game module
const { ARMS, arm, armsOf, bear } = await import('../../sever/arms.js')
// @ts-ignore: plain JS game module
const { CRIES, createCry, howMany, words } = await import('../../sever/cries.js')
// @ts-ignore: plain JS game module
const { along, lane, long } = await import('../../sever/moment.js')
// @ts-ignore: plain JS game module
const { inView } = await import('../../sever/lurk.js')
// @ts-ignore: plain JS game module
const { human, FACES } = await import('../../sever/models.js')

const kinds = ['back', 'two', 'hurt', 'pack', 'kill', 'clear', 'near', 'free', 'wait', 'come', 'down', 'up', 'thanks', 'there'], far = (a: any, b: any) => Math.hypot(a.x - b.x, a.z - b.z)
// A field with some trunks on it. walls: [x, z, radius].
const field = (walls: number[][] = []) => ({ edge: 21.5, objects: [] as any[], blocked: (x: number, z: number, r: number) => walls.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r), joined: () => true, path: (a: any, b: any) => [{ x: a.x, z: b.z }] })

describe('Sever companion', () => {
  it('everybody who can be freed has a weapon of his own, holds it and strikes with it', () => {
    for (const k of Object.keys(FOLK)) {
      const a = armsOf(k)
      expect(ARMS[k], k).toBeTruthy()
      // What he fights with is what he gives away at home.
      expect(a.k, k).toBe(FOLK[k].own[0])
      expect(ITEMS[a.k], k).toBeTruthy()
      const rig = human(FACES[k]), m: any = { ...rig, rig, k, phase: 0, move: 0, idle: 0 }
      expect(arm(m).mesh.parent, k).toBe(rig.hold)
      expect(arm(m), 'only once').toBe(m.tool)
      for (const [ready, act] of [[false, 0], [true, 0], [true, 0.2], [true, 0.54], [true, 0.9]] as [boolean, number][]) {
        bear(m, 1 / 30, { ready, act })
        for (const o of [...rig.arms.flatMap((v: any) => [v.up, v.low]), rig.torso, rig.hips]) expect([o.rotation.x, o.rotation.y, o.position.y].every(Number.isFinite), k).toBe(true)
      }
    }
    // Somebody without a line of his own does not stop the game.
    expect(armsOf('nobody').reach).toBeGreaterThan(1)
  })

  it('a zombie goes for the nearer of both, and does not change its mind at every step', () => {
    const f: any = {}
    expect(ally.choose(f, 3, 3)).toBe(false)
    expect(ally.choose(f, 3, 1.5)).toBe(true)
    // The hero comes a little closer: it stays with the other one.
    expect(ally.choose(f, 2, 2.5)).toBe(true)
    expect(ally.choose(f, 0.7, 2.6)).toBe(false)
    expect(ally.choose(f, 2, 1.6)).toBe(false)
    // Of those who stand in their way everybody has somebody he is after.
    expect(ally.choose({ fond: 1 }, 4, 2.5)).toBe(false)
    expect(ally.choose({ fond: -1 }, 4, 5)).toBe(true)
  })

  it('he does his share of the work and no more than that', () => {
    expect(ally.mightOf(0, 0)).toBeCloseTo(1, 1)
    expect(ally.mightOf(1, 8)).toBeGreaterThan(1.2)
    expect(ally.mightOf(7, 9)).toBeLessThan(0.5)
    for (let all = 0; all < 30; all++) for (let his = 0; his <= all; his++) expect(ally.mightOf(his, all)).toBeGreaterThan(0.3)
  })

  it('three stands, two for somebody who has been out before, more and heavier ones further away', () => {
    const wheels = STEPS.findIndex((v: any) => v.tasks[0].key === 'build:bike'), size = (l: any) => l.map((v: any) => v.flat().length), sum = (l: number[]) => l.reduce((a, b) => a + b, 0)
    const first = size(ally.packsOf({ zone: 1, step: 10 })), later = size(ally.packsOf({ zone: 1, step: wheels + 1 })), away = size(ally.packsOf({ zone: 2, step: 10 })), again = size(ally.packsOf({ zone: 3, step: 99 }, true))
    expect([first.length, later.length, again.length]).toEqual([3, 3, 2])
    // The last one is the biggest.
    for (const l of [first, away, later, again]) expect(l.at(-1)).toBe(Math.max(...l))
    // More of them further away, and most for a hero who has all he needs.
    expect(sum(first)).toBeLessThan(sum(away))
    expect(sum(away)).toBeLessThan(sum(later))
    // They have to fit into the picture and into a phone.
    expect(Math.max(...later)).toBeLessThan(13)
    expect(sum(again)).toBeLessThan(9)
    for (const l of Object.values(ally.PACKS) as any[]) expect(ally.MARKS[l.length].length).toBe(l.length)
    // Somebody who was on his way before there were stands does not meet those that lie behind him.
    expect([0, 0.3, 0.6].map((v) => ally.passed(ally.MARKS[3], v))).toEqual([0, 1, 2])
  })

  it('they come from ahead or from the side, never out of nothing and never on top of somebody', () => {
    vi.stubGlobal('innerWidth', 844); vi.stubGlobal('innerHeight', 390)
    for (let i = 0; i < 60; i++) {
      const hero = { x: Math.random() * 20 - 10, z: Math.random() * 10 - 10 }, man = { x: hero.x + 2, z: hero.z + 1 }, to = { x: 0, z: 18 }, trees = Array.from({ length: 25 }, () => [Math.random() * 40 - 20, Math.random() * 40 - 20, 0.4]), world = field(trees)
      for (const more of [{}, { side: true }, { gate: true }]) {
        const list = ally.front(world, hero, man, to, 5, more)
        expect(list.length).toBe(5)
        list.forEach((p: any, a: number) => {
          expect(Math.max(Math.abs(p.x), Math.abs(p.z))).toBeLessThan(world.edge)
          expect(world.blocked(p.x, p.z, 0.3)).toBe(false)
          expect(far(p, hero)).toBeGreaterThan(7.9)
          expect(inView(p.x - hero.x, p.z - hero.z, 844 / 390)).toBe(false)
          for (const q of list.slice(a + 1)) expect(far(p, q)).toBeGreaterThan(1)
        })
      }
    }
    vi.unstubAllGlobals()
  })

  it('the one who runs at the hero has a free way to him, and it does not lead past the man', () => {
    for (let i = 0; i < 80; i++) {
      const trees = Array.from({ length: 30 }, () => [Math.random() * 40 - 20, Math.random() * 40 - 20, 0.45]).filter(([x, z]) => Math.hypot(x, z) > 1.6), world = field(trees), hero = { x: 0, z: 0 }, a = Math.random() * 6.28, man = { x: Math.sin(a) * 1.2, z: Math.cos(a) * 1.2 }
      const { way } = lane(world, hero, man, [], 844 / 390), d = far(way[0], hero), last = Math.atan2(way.at(-2).x, way.at(-2).z), off = Math.abs(Math.atan2(Math.sin(last - a), Math.cos(last - a)))
      expect(d, 'room to run').toBeGreaterThan(3)
      expect(off, 'not from where the man stands').toBeGreaterThan(0.75)
      expect(way.at(-1)).toEqual({ x: 0, z: 0 })
      expect(far(along(way, 0), way[0])).toBeLessThan(1e-6)
      expect(far(along(way, long(way)), hero)).toBeLessThan(1e-6)
      for (let q = 0; q < long(way); q += 0.3) { const p = along(way, q); expect(world.blocked(p.x, p.z, 0.2), 'through no tree').toBe(false) }
    }
  })

  it('every word fits: short, alive, and true for every hero', () => {
    for (const [k, all] of Object.entries(CRIES) as [string, Record<string, string[]>][]) {
      expect(Object.keys(all).sort(), k).toEqual([...kinds].sort())
      for (const [what, list] of Object.entries(all)) {
        expect(list.length, k + ' ' + what).toBeGreaterThanOrEqual(2)
        expect(new Set(list).size).toBe(list.length)
        for (let i = 0; i < list.length; i++) {
          const t = words(k, what, i, 5)
          expect(t.length, t).toBeLessThan(38)
          expect(t, t).not.toMatch(/[—–{}]|undefined/)
          expect(t[0], t).toBe(t[0].toUpperCase())
          // People say "ты", and nothing here depends on whether the hero is a man or a woman.
          expect(t, t).not.toMatch(/(^|[^а-яё])(вы|вас|вам|ваш\S*|ты (там |тут )?(сама?|один|одна|готова?|жива?)|успела?|пришла?|молодец|брат|парень|дружище|сестра)([^а-яё]|$)/i)
        }
      }
    }
    for (const k of Object.keys(FOLK)) expect(CRIES[k], k).toBeTruthy()
    expect([howMany(3), howMany(8), howMany(40)]).toEqual(['трое', 'восьмеро', '40'])
    expect(words('gunsmith', 'pack', 3, 4)).toBe('Встречают. Четверо.')
  })

  it('he does not talk all the time, never into a question, and what comes too late is not said at all', () => {
    let t = 0, asks = false, busy = false
    const said: [number, string][] = [], bubble = { say: (_: unknown, text: string) => said.push([t, text]), asks: () => asks, get busy() { return busy } }, cry = createCry({ bubble }), m = { k: 'smelter', x: 0, z: 0 }
    const run = (sec: number, each?: () => void) => { for (let q = 0; q < sec; q += 0.1) { each?.(); cry.tick(0.1); t += 0.1 } }
    run(60, () => cry.say(m, ['kill', 'two', 'back'][Math.floor(t * 10) % 3]))
    const gaps = said.slice(1).map((v, i) => v[0] - said[i][0])
    expect(said.length).toBeGreaterThan(5)
    expect(Math.min(...gaps)).toBeGreaterThan(7)
    // Asked for in the middle of the pause: it is dropped.
    cry.hush(); said.length = 0
    cry.say(m, 'kill'); run(1); cry.say(m, 'two'); run(8)
    expect(said.length).toBe(1)
    // What changes everything comes sooner, but not at once.
    cry.hush(); said.length = 0
    cry.say(m, 'kill'); run(2); cry.say(m, 'pack', { n: 6, now: true }); run(3)
    expect(said.map((v) => /естеро/.test(v[1]))).toEqual([false, true])
    expect(said[1][0] - said[0][0]).toBeGreaterThan(3)
    // He is asking something, or somebody else is speaking.
    cry.hush(); said.length = 0
    asks = true; cry.say(m, 'pack', { n: 3, now: true })
    asks = false; busy = true; cry.say(m, 'kill')
    expect(said).toEqual([])
    cry.say(m, 'down', { now: true })
    expect(said.length).toBe(1)
  })
})
