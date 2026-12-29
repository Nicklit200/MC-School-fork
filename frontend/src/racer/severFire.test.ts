import { describe, expect, it } from 'vitest'
// @ts-ignore: plain JS game module
import * as fire from '../../sever/campfire.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { ITEMS, STEPS } from '../../sever/data.js'

const camp = (bag: [string, number][] = []) => {
  const s = inv.fresh()
  s.chest.fill(null)
  s.truck.fill(null)
  for (const [k, n] of bag) inv.give(s, k, n)
  return { s, b: s.fire }
}
// Seconds that pass in the small steps of the game. Returns how many pieces were finished.
const wait = (b: unknown, seconds: number, dt = 1 / 30) => { let n = 0; for (let t = 0; t < seconds - 1e-6; t += dt) n += fire.tend(b, dt); return n }

describe('Sever campfire', () => {
  it('roasts three pieces on one log, twelve seconds each, and nothing burns', () => {
    const { s, b } = camp([['meat', 5], ['log', 4]])
    expect([fire.hungry(s, b), fire.feed(s, b)]).toEqual([true, 7])
    // As much wood as the meat needs and no more.
    expect([b.in, inv.count(s, 'log'), fire.burns(b), fire.hungry(s, b)]).toEqual([[{ k: 'meat', n: 5 }, { k: 'log', n: 2 }], 2, 6, false])
    expect([wait(b, 11.9), fire.seconds(b), fire.ready(b)]).toEqual([0, 1, 0])
    expect([wait(b, 0.2), fire.ready(b), b.in[0].n]).toEqual([1, 1, 4])
    // The log lies there until its third piece is done.
    expect([wait(b, 12), b.in[1].n, wait(b, 12), b.in[1].n]).toEqual([1, 2, 1, 1])
    expect([wait(b, 60), b.in, fire.roasting(b)]).toEqual([2, [null, { k: 'log', n: 1 }], false])
    // He comes back after a long day: all five are still there.
    expect([wait(b, 3600, 1), b.out[0]]).toEqual([0, { k: 'roast', n: 5 }])
    expect([inv.pour(b.out, 3, s.bag, inv.slotCount(s)), inv.count(s, 'roast'), fire.ready(b)]).toEqual([true, 5, 0])
  })

  it('needs meat and wood, takes any wood, but nothing else', () => {
    for (const k of fire.WOOD) {
      const { s, b } = camp([['meat', 1], [k, 1]])
      expect([ITEMS[k].max, fire.feed(s, b), b.in[1].k, wait(b, 12.1)], k).toEqual([20, 2, k, 1])
    }
    // Pines grow at home, so they go first.
    const both = camp([['oaklog', 5], ['log', 1], ['meat', 2]])
    fire.feed(both.s, both.b)
    expect([both.b.in[1].k, inv.count(both.s, 'oaklog')]).toEqual(['log', 5])
    const { s, b } = camp([['meat', 2], ['stone', 1], ['roast', 1], ['berry', 3]])
    expect([fire.feed(s, b), wait(b, 60), fire.roasting(b), b.in[0].n]).toEqual([2, 0, false, 2])
    for (const k of ['stone', 'roast', 'berry']) expect([fire.lay(s, b, s.bag, s.bag.findIndex((o: any) => o?.k === k)), fire.cellOf(k)], k).toEqual([false, -1])
    // Wood alone does nothing either, and the button does not take it.
    const wood = camp([['log', 3]])
    expect([fire.hungry(wood.s, wood.b), fire.feed(wood.s, wood.b), fire.lay(wood.s, wood.b, wood.s.bag, 0), wait(wood.b, 60), wood.b.in[1].n]).toEqual([false, 0, true, 0, 3])
  })

  it('takes a stack by hand as far as there is room, and changes one wood for another', () => {
    const { s, b } = camp([['meat', 10], ['log', 20], ['birchlog', 2]])
    for (const i of [0, 1]) expect(fire.lay(s, b, s.bag, i)).toBe(true)
    expect([b.in.map((o: any) => o.n), s.bag[0], s.bag[1].n]).toEqual([[10, 4], null, 16])
    expect([fire.lay(s, b, s.bag, 1), fire.refusal('log')]).toEqual([false, 'Дров уже хватает'])
    // The birch goes in, the pine comes back.
    expect([fire.lay(s, b, s.bag, 2), b.in[1], inv.count(s, 'log'), inv.count(s, 'birchlog')]).toEqual([true, { k: 'birchlog', n: 2 }, 20, 0])
    // Without room for the old wood nothing is lost and nothing moves.
    s.bag.fill(null)
    for (let i = 0; i < inv.POCKETS; i++) s.bag[i] = { k: i ? 'stone' : 'log', n: 20 }
    expect([fire.lay(s, b, s.bag, 0), b.in[1], s.bag[0]]).toEqual([false, { k: 'birchlog', n: 2 }, { k: 'log', n: 20 }])
    // A log that has roasted two pieces is no new one after he took it out.
    const one = camp([['meat', 6], ['log', 1]])
    fire.feed(one.s, one.b)
    wait(one.b, 24.1)
    inv.pour(one.b.in, 2, one.s.bag, 10)
    for (let i = 0; i < 10; i++) fire.lay(one.s, one.b, one.s.bag, i)
    expect([fire.burns(one.b), wait(one.b, 60), one.b.in[0].n, one.b.in[1]]).toEqual([1, 1, 3, null])
  })

  it('stops when he takes the meat out and when the stone is full', () => {
    const { s, b } = camp([['meat', 1], ['log', 1]])
    fire.feed(s, b)
    wait(b, 8)
    expect(fire.done(b)).toBeCloseTo(8 / 12, 1)
    inv.pour(b.in, 1, s.bag, 10)
    expect([wait(b, 20), fire.done(b)]).toEqual([0, 0])
    fire.feed(s, b)
    expect([wait(b, 11.5), wait(b, 0.6)]).toEqual([0, 1])
    b.out = b.out.map(() => ({ k: 'roast', n: 10 }))
    b.in = [{ k: 'meat', n: 2 }, { k: 'log', n: 1 }]
    expect([wait(b, 60), fire.advice(s, b)]).toEqual([0, 'Готового накопилось много. Сначала заберите его.'])
    // What is finished comes into the first cell again as soon as that is free.
    b.out[0] = b.out[1] = null
    b.out[2].n = 4
    wait(b, 12.1)
    expect(b.out).toEqual([{ k: 'roast', n: 5 }, null, null])
  })

  it('says in every state what to do next', () => {
    const words = (bag: [string, number][], put = false, then = 0) => { const { s, b } = camp(bag); if (put) fire.feed(s, b); wait(b, then); return fire.advice(s, b) }
    expect(words([])).toMatch(/олени и волки/)
    expect(words([['meat', 2]])).toMatch(/Положите сырое мясо и бревно/)
    expect(words([['meat', 2]], true)).toMatch(/Не хватает дров/)
    expect(words([['meat', 2], ['oaklog', 1]], true)).toMatch(/Жарится само/)
    expect(words([['meat', 5], ['oaklog', 1]], true)).toMatch(/дров хватит не на всё мясо/)
    expect(words([['meat', 2], ['oaklog', 1]], true, 30)).toMatch(/Заберите мясо/)
    const all = [words([]), words([['meat', 2]]), words([['meat', 2]], true), words([['meat', 2], ['log', 1]], true), words([['meat', 1], ['log', 1]], true, 30), fire.refusal('log'), fire.refusal('meat'), fire.refusal('stone')]
    for (const t of all) expect(t).not.toMatch(/[–—]/)
  })

  it('makes meat worth more than it was raw, as the window says', () => {
    expect([ITEMS.meat.hp, ITEMS.roast.food, ITEMS.roast.hp]).toEqual([-6, 36, 12])
    expect(ITEMS.meat.note).toContain('отнимает 6 здоровья')
    expect(ITEMS.roast.note).toContain('36 еды и 12 здоровья')
  })

  it('leads a beginner: the hero says what to do, the task counts finished pieces', () => {
    const step = STEPS.findIndex((v: any) => v.tasks.some((t: any) => t.key === 'roast')), s = Object.assign(inv.fresh(), { step }), task = STEPS[step].tasks.find((t: any) => t.key === 'roast')
    expect([task.goal, task.text]).toEqual(['fire', 'Пожарить мясо на костре'])
    expect(STEPS[step].say).toMatch(/мясо и бревно в костёр/)
    inv.give(s, 'meat', 2)
    inv.give(s, 'log', 1)
    fire.feed(s, s.fire)
    for (let i = 0; i < 26; i++) for (let k = 0; k < fire.tend(s.fire, 1); k++) inv.note(s, 'roast')
    expect([inv.progress(s, task), fire.ready(s.fire)]).toEqual([2, 2])
  })

  it('is there in a game that has begun, goes on after a new start and survives nonsense', () => {
    const { fire: _, ...old } = inv.fresh()
    const s = inv.restore(JSON.stringify({ ...old, step: 16, xp: 700 }), null)
    expect([s.fire, s.step]).toEqual([{ t: 'fire', in: [null, null], out: [null, null, null], burnt: 0 }, 16])
    inv.give(s, 'meat', 4)
    inv.give(s, 'log', 2)
    fire.feed(s, s.fire)
    wait(s.fire, 41.5)
    // The page was closed in the middle of the fourth piece.
    const now = fire.rekindle(inv.restore(JSON.stringify(s), null).fire)
    expect(now).toEqual(s.fire)
    expect([now.in, now.burnt, fire.ready(now), fire.seconds(now)]).toEqual([[{ k: 'meat', n: 1 }, { k: 'log', n: 1 }], 0, 3, 7])
    const empty = { t: 'fire', in: [null, null], out: [null, null, null], burnt: 0 }
    for (const v of [null, undefined, 7, 'x', [], {}, { in: null, out: 3 }, { in: [{ k: 'unicorn', n: 3 }, { k: 'meat', n: 2 }], out: [{ k: 'pie', n: 1 }], burnt: 'a', left: 'b' }, { in: [{ k: 'meat', n: -1 }, { k: 'log' }], burnt: -4, left: 99 }]) expect(fire.rekindle(v), JSON.stringify(v)).toEqual(empty)
    expect(fire.rekindle({ in: [{ k: 'meat', n: 99 }, { k: 'oaklog', n: 99 }], out: [{ k: 'roast', n: 99 }], burnt: 9, left: 3 })).toEqual({ t: 'fire', in: [{ k: 'meat', n: 10 }, { k: 'oaklog', n: 4 }], out: [{ k: 'roast', n: 10 }, null, null], burnt: 2, left: 3 })
  })
})
