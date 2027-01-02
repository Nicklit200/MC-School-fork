import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as fire from '../../sever/campfire.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { ITEMS, STEPS } from '../../sever/data.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

const camp = (bag: [string, number][] = []) => {
  const s = inv.fresh()
  s.chest.fill(null)
  s.truck.fill(null)
  s.count['open:chest'] = 1
  for (const [k, n] of bag) inv.give(s, k, n)
  return s
}
const counts = (s: any) => [inv.count(s, 'meat'), fire.fuel(s), s.fire.heat, inv.count(s, 'roast')]
// The first one of a list that is there.
const first = (s: any, k: string) => [...s.bag, ...s.chest].find((o: any) => o?.k === k)

describe('Sever campfire', () => {
  it('roasts three pieces on one log, at once, and nothing burns', () => {
    const s = camp([['meat', 5], ['log', 4]])
    expect([fire.most(s), fire.logsFor(s, 5)]).toEqual([5, 2])
    // As much wood as the meat needs and no more. The second log is good for one more piece.
    expect([fire.roast(s, 5), counts(s)]).toEqual([5, [0, 2, 1, 5]])
    expect([fire.most(s), fire.roast(s, 1)]).toEqual([0, 0])
    // He comes back after a long day: the glow is still there, and so is the roast.
    s.time += 1e5
    inv.give(s, 'meat', 2)
    expect([fire.logsFor(s, 1), fire.roast(s, 1), counts(s)]).toEqual([0, 1, [1, 2, 0, 6]])
    // One by one costs as much wood as all of it together.
    const one = camp([['meat', 7], ['log', 9]]), all = camp([['meat', 7], ['log', 9]])
    for (let i = 0; i < 7; i++) expect(fire.roast(one)).toBe(1)
    expect([fire.roast(all, 7), counts(all)]).toEqual([7, counts(one)])
  })

  it('needs meat and wood, takes any wood, but nothing else', () => {
    for (const k of fire.WOOD) {
      const s = camp([['meat', 3], [k, 1]])
      expect([ITEMS[k].max, fire.roast(s, 3), inv.count(s, k), counts(s)], k).toEqual([20, 3, 0, [0, 0, 0, 3]])
    }
    // Pines grow at home, so they go first, and what is missing is taken from the next kind.
    const both = camp([['oaklog', 5], ['log', 1], ['meat', 7]])
    expect([fire.roast(both, 7), inv.count(both, 'log'), inv.count(both, 'oaklog')]).toEqual([7, 0, 3])
    const s = camp([['meat', 2], ['stone', 9], ['plank', 3], ['berry', 3]])
    expect([fire.most(s), fire.roast(s, 2), counts(s)]).toEqual([0, 0, [2, 0, 0, 0]])
    // With wood for three of them he roasts three.
    const few = camp([['meat', 9], ['log', 1]])
    expect([fire.most(few), fire.roast(few, 99), counts(few)]).toEqual([3, 3, [6, 0, 0, 3]])
    // Wood alone does nothing either, and none of it is lost.
    const wood = camp([['log', 3]])
    expect([fire.most(wood), fire.roast(wood, 1), counts(wood)]).toEqual([0, 0, [0, 3, 0, 0]])
    for (const n of [0, -1, NaN]) expect([fire.roast(camp([['meat', 2], ['log', 2]]), n)], String(n)).toEqual([0])
  })

  it('takes meat and wood from the shelves as well, and lays the roast there', () => {
    const s = camp()
    s.chest[3] = { k: 'meat', n: 4 } as never
    s.chest[5] = { k: 'birchlog', n: 2 } as never
    expect([fire.roast(s, 4), inv.sumOf(s.chest, 'roast'), inv.sumOf(s.bag, 'roast')]).toEqual([4, 4, 0])
    // Everything is full: then nothing happens at all.
    s.bag.fill({ k: 'stone', n: 20 } as never)
    s.chest[3] = { k: 'meat', n: 4 } as never
    s.chest[5] = { k: 'birchlog', n: 2 } as never
    expect([fire.roast(s, 2), inv.sumOf(s.chest, 'roast')]).toEqual([2, 6])
    s.chest = s.chest.map((o: any) => o || { k: 'stone', n: 20 }) as never
    first(s, 'roast').n = ITEMS.roast.max
    const before = JSON.stringify(s)
    expect([fire.roast(s, 1), JSON.stringify(s) === before]).toEqual(['full', true])
  })

  it('gives him what has come out of his own work: meat and wood for all of it, and as many pieces as it was worth', () => {
    for (const [n, got] of [[7, 8], [7, 7], [7, 6], [1, 1]]) { const s = camp([['meat', 9], ['log', 4]]); s.fire.heat = 1; expect([fire.fits(s, n), fire.serve(s, n, got), counts(s)], n + ' ' + got).toEqual([true, got, [9 - n, 4 - Math.ceil((n - 1) / 3), (1 + 3 * Math.ceil((n - 1) / 3)) - n, got]]) }
    // As much wood as without him, and none of it twice.
    const one = camp([['meat', 7], ['oaklog', 5]]), two = camp([['meat', 7], ['oaklog', 5]]); fire.roast(one, 7); fire.serve(two, 7, 7); expect(counts(two)).toEqual(counts(one))
    // Somebody was at the shelves meanwhile: what is missing now is missing in the end, and one of them is his in any case. Without any meat there is nothing.
    const few = camp([['meat', 3], ['log', 1]]); expect([fire.serve(few, 7, 8), counts(few)]).toEqual([4, [0, 0, 0, 4]])
    const wood = camp([['meat', 9], ['log', 1]]); expect([fire.serve(wood, 7, 6), counts(wood)]).toEqual([2, [6, 0, 0, 2]])
    for (const s of [camp(), camp([['meat', 3]]), camp([['log', 3]])]) { const was = JSON.stringify(s); expect([fire.serve(s, 3, 3), JSON.stringify(s) === was]).toEqual([0, true]) }
  })
  it('asks for room before he begins, tries it without touching anything, and loses nothing when it gets tight', () => {
    const s = camp(), full = () => { s.bag.fill({ k: 'stone', n: 20 } as never); s.chest = s.chest.map((o: any) => o || { k: 'stone', n: 20 }) as never }
    s.chest[3] = { k: 'meat', n: 10 } as never; s.chest[5] = { k: 'log', n: 9 } as never; full()
    const before = JSON.stringify(s)
    expect([fire.fits(s, 2), fire.fits(s, 10), JSON.stringify(s) === before]).toEqual([false, true, true])
    // All of the meat goes, its place is taken by ten of them, and the eleventh lies on top.
    expect([fire.serve(s, 10, 11), inv.sumOf(s.chest, 'roast'), inv.sumOf(s.chest, 'meat'), s.chest.length]).toEqual([11, 11, 0, JSON.parse(before).chest.length + 1])
  })

  it('says in every state what is missing', () => {
    const words = (...bag: [string, number][]) => fire.advice(camp(bag))
    expect(words()).toMatch(/олени и волки/)
    expect(words(['log', 3])).toMatch(/олени и волки/)
    expect(words(['meat', 2])).toMatch(/Не хватает дров/)
    expect(words(['meat', 2], ['oaklog', 1])).toMatch(/Одного бревна хватает на три куска/)
    // Nobody has to wait or to load anything.
    for (const t of [words(), words(['meat', 2]), words(['meat', 2], ['log', 1])]) expect(t).not.toMatch(/[–—]|жарится|полож|заберите/i)
  })

  it('makes meat worth more than it was raw, as the window says', () => {
    expect([ITEMS.meat.hp, ITEMS.roast.food, ITEMS.roast.hp]).toEqual([-6, 36, 12])
    expect(ITEMS.meat.note).toContain('отнимает 6 здоровья')
    expect(ITEMS.roast.note).toContain('36 еды и 12 здоровья')
  })

  it('leads a beginner: the hero says what to do, and two deer and one log are enough', () => {
    const step = STEPS.findIndex((v: any) => v.tasks.some((t: any) => t.key === 'roast')), s = Object.assign(camp(), { step }), task = STEPS[step].tasks.find((t: any) => t.key === 'roast')
    expect([task.goal, task.text]).toEqual(['fire', 'Пожарить мясо на костре'])
    expect(STEPS[step].say).toMatch(/пожарю мясо на костре/)
    inv.give(s, 'meat', 2)
    inv.give(s, 'log', 1)
    const n = fire.roast(s, fire.most(s))
    inv.note(s, 'roast', n)
    expect([n, inv.progress(s, task)]).toEqual([2, 2])
  })

  it('is there in a game that has begun, goes on after a new start and survives nonsense', () => {
    const { fire: _, ...old } = inv.fresh()
    const s = inv.restore(JSON.stringify({ ...old, step: 16, xp: 700 }), null)
    expect([s.fire, s.step]).toEqual([{ t: 'fire', heat: 0 }, 16])
    inv.give(s, 'meat', 4)
    inv.give(s, 'log', 2)
    fire.roast(s, 4)
    expect([s.fire, inv.restore(JSON.stringify(s), null).fire]).toEqual([{ t: 'fire', heat: 2 }, { t: 'fire', heat: 2 }])
    const open = (v: any) => { const now = inv.restore(JSON.stringify({ ...camp(), fire: v }), null); return [now.fire.heat, inv.count(now, 'meat'), fire.fuel(now), inv.count(now, 'roast')] }
    for (const v of [null, undefined, 7, 'x', [], {}, { in: null, out: 3 }, { in: [{ k: 'unicorn', n: 3 }, 4], out: ['pie', { k: 'pie', n: 1 }], burnt: 'a', left: 'b' }, { in: [{ k: 'meat', n: -1 }, { k: 'log' }], burnt: -4, left: 99 }, { heat: -7 }, { heat: 'much' }]) expect(open(v), JSON.stringify(v)).toEqual([0, 0, 0, 0])
    expect(open({ heat: 99 })[0]).toBe(fire.LASTS - 1)
  })

  it('gives back what lay in the fire of an older game, and a log that had begun to burn goes on', () => {
    const open = (v: any) => { const s = inv.restore(JSON.stringify({ ...camp(), fire: { t: 'fire', burnt: 0, ...v } }), null); return [counts(s), s] as const }
    // Four pieces hang there, two are done, and the first of three logs has roasted one of them already.
    const [now, s] = open({ in: [{ k: 'meat', n: 4 }, { k: 'oaklog', n: 3 }], out: [{ k: 'roast', n: 2 }, null, null], burnt: 1, left: 5 })
    expect(now).toEqual([4, 2, 2, 2])
    // It is enough for as many pieces as before: eight.
    expect(fire.LASTS * 3 - 1).toBe(now[1] * fire.LASTS + now[2])
    expect(inv.sumOf(s.chest, 'oaklog')).toBe(2)
    expect(s.news).toEqual({ store: true })
    // The whole spit and the whole stone beside it.
    expect(open({ in: [{ k: 'meat', n: 10 }, { k: 'log', n: 4 }], out: Array(3).fill({ k: 'roast', n: 10 }), burnt: 2 })[0]).toEqual([10, 3, 1, 30])
    // Opened twice it stays the same.
    expect(JSON.stringify(inv.restore(JSON.stringify(s), null))).toBe(JSON.stringify(s))
  })
})
