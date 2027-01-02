import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as village from '../../sever/village.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import { SOURCES, everyOf, income, presents } from '../../sever/income.js'
// @ts-ignore: plain JS game module
import { label } from '../../sever/cart.js'
// @ts-ignore: plain JS game module
import { BUILDS, FOES, FOLK, ITEMS, LOOT } from '../../sever/data.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// The food of the settlement: who eats what, how long it lasts, how they feel about it, and what that does. Only the rules.
const { DAY, MEAL, EATS, TIMES, SPARE, live, status, moodOf, spirit, cook, dine } = village
const ALL = Object.keys(FOLK)
type Food = Record<string, number>
const lie = (s: any, food: Food) => { s.chest = Array(15).fill(null); for (const [k, n] of Object.entries(food)) { let rest = n; while ((rest = stock.stow(s, k, rest)) > 0) s.built.push({ t: 'wardrobe', x: 0, z: 0, rot: 0 }) } }
const yard = (who: string[], food: Food = {}, more: object = {}) => {
  const s = Object.assign(inv.fresh(), { time: 5000, folk: Object.fromEntries(who.map((k) => [k, { x: 0, z: 0, t: 0 }])), ...more }) as any
  s.count['open:chest'] = 1
  // Everybody has a room in his own wing.
  Object.assign(s.estate, { workshop: 2, carpentry: 2, smeltery: 2, garage: 2, kitchen: 1 })
  lie(s, food)
  return s
}
// Time at home, two seconds at a time as the game does it. Returns the sum of what has happened.
const pass = (s: any, seconds: number, step = 2, list?: unknown[]) => { const sum = { ate: 0, meals: 0 }; for (let t = 0; t < seconds; t += step) { s.time += step; const e = live(s, list); if (e) { sum.ate += e.ate; sum.meals += e.meals } } return sum }
// Behind the first day, on which nobody asks for anything.
const later = (s: any) => { live(s); s.village.t = s.time; return s }
const has = (s: any, k: string) => inv.sumOf(s.chest, k)
const POT = { t: 'pot', x: 0, z: 0, rot: 0 }

describe('Sever settlement: what they eat', () => {
  it('counts food in units of ten of its points, and raw meat almost like the roast they make of it', () => {
    expect(Object.fromEntries(['berry', 'apple', 'corn', 'crackers', 'choco', 'jam', 'honey', 'can', 'gourd', 'meat', 'roast', 'stew'].map((k) => [k, village.unitOf(k)]))).toEqual({ berry: 1, apple: 1, corn: 1, crackers: 1, choco: 2, jam: 2, honey: 2, can: 3, gourd: 3, meat: 3, roast: 4, stew: 5 })
  })

  it('begins with a full day for everybody, also in an older game, and is not there as long as nobody lives here', () => {
    const s = yard([], { can: 10 })
    expect([live(s), s.village, status(s)]).toEqual([null, undefined, null])
    pass(s, DAY * 3)
    expect(has(s, 'can')).toBe(10)
    // Somebody who has no tent yet is a guest and eats nothing.
    s.folk = { carpenter: { x: 0, z: 0, t: s.time, raw: 1 } }
    expect(live(s)).toBeNull()
    delete s.folk.carpenter.raw
    expect(live(s)).toMatchObject({ first: true, ate: 0 })
    expect(live(s).first).toBe(false)
    expect(pass(s, DAY - 10)).toEqual({ ate: 0, meals: 0 })
    expect(pass(s, 20).meals).toBe(1)
  })

  it('gives every one of them the same, day after day, and never more or less in the long run', () => {
    for (const n of [1, 2, 3, 4]) {
      const s = later(yard(ALL.slice(0, n), { can: 200, stew: 60, jam: 60, crackers: 80 })), sum = pass(s, DAY * 10)
      expect(sum.meals, n + ' people').toBe(TIMES * 10)
      expect(Math.abs(sum.ate - EATS * 10 * n), n + ' people').toBeLessThanOrEqual(5)
    }
  })

  it('takes first what the hero gets the least from, and leaves alone what is his', () => {
    const s = later(yard(['smelter'], { apple: 7, can: 20, berry: 9, corn: 5, honey: 5, stew: 6, pie: 2, soup: 3 }))
    pass(s, MEAL + 2)
    expect([has(s, 'apple'), has(s, 'can'), has(s, 'stew')]).toEqual([0, 20, 6])
    // Corn makes petrol, so it comes after everything else. Berries make bandages: they are locked from the first day on.
    pass(s, DAY * 4)
    expect([has(s, 'can') + has(s, 'stew') < 26, has(s, 'corn'), has(s, 'berry'), s.village.lock]).toEqual([true, 5, 9, { berry: 1 }])
    pass(s, DAY * 9)
    expect([has(s, 'can'), has(s, 'stew'), has(s, 'corn'), has(s, 'berry')]).toEqual([0, 0, 0, 9])
    expect([has(s, 'honey'), has(s, 'pie'), has(s, 'soup')]).toEqual([5, 2, 3])
    // Nor do they touch what he has locked, not even hungry ones.
    lie(s, { stew: 6, can: 2 })
    s.village.lock = { stew: 1 }
    pass(s, DAY * 2)
    expect([has(s, 'can'), has(s, 'stew')]).toEqual([0, 6])
    s.village.lock = {}
    pass(s, 4)
    expect(has(s, 'stew')).toBeLessThan(6)
  })

  it('takes something else after the same thing twice, if there is anything', () => {
    const s = later(yard(['gunsmith'], { can: 60, stew: 60 })), main: string[] = []
    for (let i = 0; i < 9; i++) { pass(s, MEAL); main.push(s.village.log.at(-1)[1]) }
    expect(main).toEqual(['can', 'can', 'stew', 'can', 'can', 'stew', 'can', 'can', 'stew'])
  })

  it('goes on while he is out, but costs him no more than two meals more than he brings', () => {
    const s = later(yard(ALL.slice(0, 3), { can: 100 })), before = village.stock(s)
    const trip = (sec: number, food: Food = {}) => { s.zone = 1; s.trips++; for (let t = 0; t < sec; t += 2) { s.time += 2; expect(live(s)).toBeNull() } s.zone = 0; s.trips++; for (const [k, n] of Object.entries(food)) stock.stow(s, k, n); return live(s) }
    const e = trip(MEAL * 9)
    expect([e.meals, before - village.stock(s)]).toEqual([SPARE, e.ate])
    // With enough in his bags they have all their meals of that time.
    s.village.t = s.time
    expect(trip(MEAL * 9, { stew: 60 }).meals).toBe(9)
    // A short one costs what it costs, and the clock goes on from there.
    s.village.t = s.time
    expect([trip(MEAL * 1.5).meals, trip(MEAL * 0.6).meals]).toEqual([1, 1])
    expect(village.report(s, { meals: 2, ate: 24 })).toEqual(['Посёлок', 'съели 24 еды, осталось ' + village.stock(s)])
    expect(village.report(s, { meals: 0, ate: 0 })).toBeNull()
  })

  it('does not count the time while the page is closed: only the clock of the game counts', () => {
    const s = later(yard(['carpenter'], { can: 9 })), again = inv.restore(JSON.stringify(s), null) as any
    expect([again.village, live(again).meals]).toEqual([s.village, 0])
  })
})

describe('Sever settlement: the balance', () => {
  // How much food somebody carries on the average, see lootFor() in world.js.
  const mean = (table: object) => Object.entries(table).reduce((sum, [k, v]) => { const [a, b, chance] = Array.isArray(v) ? v : [1, 2, v]; return sum + (ITEMS[k].food ? chance * ((a + b) / 2) * village.unitOf(k) : 0) }, 0)

  it('lets one hunting trip feed one person for more than a day and two for about one, and no trip feed anybody for ever', () => {
    // Four of the five deer in the wood, a wolf, five zombies and three boxes.
    const trip = 4 * mean(FOES.deer.loot) + mean(FOES.wolf.loot) + 5 * mean(FOES.walker.loot) + 3 * mean(LOOT.crate)
    expect(trip / EATS).toBeGreaterThan(1.7)
    expect(trip / EATS / 2).toBeGreaterThan(0.85)
    expect(trip / EATS).toBeLessThan(4)
    // A cooked day takes a fifth less, a feast half as much more.
    expect([village.DISHES.soup.need / EATS, village.DISHES.feast.need / EATS]).toEqual([0.8, 1.5])
  })
})

describe('Sever settlement: hunger', () => {
  it('stops the work after a whole day without food, and with the first meal everything goes on: nobody leaves, nothing is lost', () => {
    const s = later(yard(['smelter', 'carpenter'], {}, { built: [{ t: 'mine', x: 0, z: 0, rot: 0 }, { t: 'furnace', x: 5, z: 0, rot: 0 }] })), was = moodOf(s, 'smelter')
    income(s)
    pass(s, MEAL * 2 + 4)
    expect([village.idle(s), status(s).tone]).toEqual([false, 'none'])
    pass(s, MEAL)
    expect([village.idle(s), village.giving(s, 'smelter'), everyOf(s, 'mine')]).toEqual([true, 0, Infinity])
    income(s)
    expect(label(s)).toMatch(/голодные/)
    const ore = s.income.mine.n
    for (let i = 0; i < 400; i++) { s.time += 2; live(s); income(s); expect(presents(s)).toEqual([]) }
    expect([s.income.mine.n - ore, Object.keys(s.folk)]).toEqual([0, ['smelter', 'carpenter']])
    expect(moodOf(s, 'smelter')).toBeLessThan(was - 25)
    expect(village.wish(s, 'smelter')).toBe('Хочет есть')
    // He comes home with five tins.
    stock.stow(s, 'can', 5)
    s.time += 2
    const e = live(s)
    expect([e.full, e.meals, village.idle(s), everyOf(s, 'mine')]).toEqual([true, 1, false, SOURCES.mine.every])
    s.time += SOURCES.mine.every + 1
    expect(income(s).mine).toBeTruthy()
  })

  it('is no hunger when they have to share a little less, but a bite for three is no meal', () => {
    const s = later(yard(ALL.slice(0, 3), { can: 5 }))
    pass(s, MEAL)
    expect([s.village.hungry, has(s, 'can')]).toEqual([0, 0])
    lie(s, { apple: 3 })
    pass(s, MEAL)
    expect([s.village.hungry, has(s, 'apple')]).toEqual([1, 0])
  })
})

describe('Sever settlement: mood', () => {
  const after = (food: Food, more: object = {}, days = 6) => { const s = later(yard(['gunsmith', 'smelter'], food, more)); pass(s, DAY * days); return s }

  it('is as good as the food: cold tins every day, a change now and then, hot meals', () => {
    const tins = after({ can: 200 }), mixed = after({ can: 80, stew: 80, jam: 80 }), hot = later(yard(['gunsmith', 'smelter'], { can: 200, stew: 90, corn: 90 }, { built: [{ ...POT }] }))
    hot.village.auto = 'dinner'
    pass(hot, DAY * 6)
    expect(spirit(tins)).toBeLessThan(village.SAD)
    expect(spirit(mixed)).toBeGreaterThan(spirit(tins) + 20)
    expect(spirit(mixed)).toBeLessThan(village.GLAD)
    expect(spirit(hot)).toBeGreaterThan(village.GLAD)
    expect([tins, mixed, hot].map((s) => village.faceOf(spirit(s)))).toEqual(['sad', 'calm', 'glad'])
  })

  it('moves slowly, and never beyond its ends', () => {
    const s = later(yard(['gunsmith'], { can: 300 })), steps: number[] = []
    for (let i = 0; i < 60; i++) { pass(s, 60); steps.push(s.village.mood.gunsmith) }
    for (let i = 1; i < steps.length; i++) expect(Math.abs(steps[i] - steps[i - 1])).toBeLessThan(12)
    expect(Math.min(...steps)).toBeGreaterThanOrEqual(0)
  })

  it('knows a house of his own, the strong house, a victory at the fence for a day, and what everybody likes', () => {
    const s = later(yard(['gunsmith', 'carpenter'], { can: 90 })), of = (k: string) => village.deserves(s, k), was = of('gunsmith')
    // As long as his wing is not built he sleeps by the fire.
    s.estate.workshop = 0
    expect(of('gunsmith')).toBe(was - 8)
    s.estate.workshop = 2
    s.home.grade = 1
    expect(of('gunsmith')).toBe(was + 6)
    s.siege = { won: 1 }
    live(s)
    expect(of('gunsmith')).toBe(was + 16)
    s.time += DAY + 5
    expect(of('gunsmith')).toBe(was + 6)
    s.village.log = [[1, 'stew']]
    expect(of('gunsmith') - of('carpenter')).toBe(6)
    // One that was beaten long before anybody lived here is no news.
    expect(village.deserves(later(yard(['gunsmith'], { can: 90 }, { siege: { won: 3 } })), 'gunsmith')).toBe(was)
  })

  it('does something: gifts twice as often and everything a quarter faster, or no gifts at all', () => {
    const s = later(yard(['carpenter'], { can: 90 }, { home: { t: 'house', grade: 1 } })), { pause } = FOLK.carpenter, given = (m: number, sec: number) => { s.village.mood.carpenter = m; s.count['part:carpenter'] = s.time - sec; return presents(s).length }
    expect([given(60, pause - 5), given(60, pause)]).toEqual([0, 1])
    expect([given(75, pause / 2 - 5), given(75, pause / 2)]).toEqual([0, 1])
    expect(given(20, pause * 5)).toBe(0)
    s.village.mood.carpenter = 60
    expect(everyOf(s, 'pump')).toBe(SOURCES.pump.every)
    s.village.mood.carpenter = 80
    // Nobody works in the mine as long as there is no miner.
    expect([everyOf(s, 'pump'), everyOf(s, 'mine')]).toEqual([SOURCES.pump.every / 1.25, Infinity])
    s.folk.smelter = { x: 0, z: 0, t: 0 }
    expect(everyOf(s, 'mine')).toBe(SOURCES.mine.every / 1.25)
  })
})

describe('Sever settlement: the common pot', () => {
  const with3 = (food: Food) => later(yard(ALL.slice(0, 3), food, { built: [{ ...POT }] }))

  it('is built at the bench, once', () => expect(BUILDS.pot).toMatchObject({ cost: { ingot: 3, log: 6, stone: 6 }, at: 'bench', once: true }))

  it('takes so much for a day of everybody, less than they eat cold, and says what is missing', () => {
    const s = with3({ can: 40, stew: 20 })
    expect(village.recipe(s, 'soup').list).toEqual([['can', 16]])
    expect(village.recipe(s, 'dinner').list).toEqual([['stew', 5], ['can', 8]])
    expect(village.recipe(s, 'feast')).toEqual({ list: [], lack: 'сладкого: есть 0 из 18' })
    expect(cook(s, 'feast')).toBe(0)
    const all = village.stock(s)
    expect([cook(s, 'dinner'), all - village.stock(s), s.village.pot.length]).toEqual([49, 49, TIMES])
    expect(49).toBeLessThan(EATS * 3)
    expect(village.recipe(yard(['smelter'], { berry: 40 }), 'soup').lack).toMatch(/еды/)
    expect([village.recipe(with3({ can: 90 }), 'dinner').lack, village.recipe(with3({ meat: 90 }), 'dinner').lack]).toEqual(['мяса, тушёнки или яиц: есть 0 из 24', 'ещё другой еды: есть 0 из 24'])
    // What he has locked does not go in.
    s.village.lock = { stew: 1, can: 1 }
    expect(village.recipe(s, 'soup').list).toEqual([])
  })

  it('takes a little of everything when no kind of food is enough alone, and never the same one for two parts', () => {
    // Shelves full of eight kinds, but little of each.
    const s = later(yard(ALL.slice(0, 4), { apple: 10, corn: 12, crackers: 8, choco: 8, jam: 6, can: 17, roast: 8, stew: 12 }, { built: [{ ...POT }] })), sum = (l: any[]) => l.reduce((a, [k, n]) => a + n * village.unitOf(k), 0)
    for (const id of ['soup', 'dinner', 'feast'] as const) {
      const { list, lack } = village.recipe(s, id), need = village.DISHES[id].need * 4
      expect([lack, new Set(list.map(([k]: any) => k)).size, sum(list) >= need - 4, sum(list) <= need + 14], id).toEqual(['', list.length, true, true])
      for (const [k, n] of list as any) expect([Number.isInteger(n), n > 0, n <= has(s, k)], id + ' ' + k).toEqual([true, true, true])
    }
    expect(village.recipe(s, 'feast').list.filter(([k]: any) => village.SWEET.includes(k)).length).toBe(2)
    // After a dinner there is still something to cook.
    expect(cook(s, 'dinner')).toBeGreaterThan(0)
    expect(village.recipe(s, 'soup').lack).toBe('')
  })

  it('holds two days, feeds them before the shelves do, and they come at once when something is ready', () => {
    const s = with3({ can: 90, stew: 40 })
    expect([cook(s, 'soup') > 0, cook(s, 'dinner') > 0, cook(s, 'soup'), s.village.pot.length]).toEqual([true, true, 0, 6])
    const left = village.stock(s), due = s.village.t
    expect(dine(s)).toMatchObject({ meals: 1, hot: 'soup' })
    expect([s.village.t, s.village.pot.length, village.stock(s)]).toEqual([due + MEAL, 5, left])
    // The meal they had early is not given a second time: so many days, so many meals.
    expect(pass(s, MEAL).meals).toBe(0)
    expect(pass(s, MEAL * 5).meals).toBe(5)
    expect([s.village.pot.length, village.stock(s)]).toEqual([0, left])
    pass(s, MEAL)
    expect(village.stock(s)).toBeLessThan(left)
  })

  it('cooks by itself every day, something else each time, and something simpler when there is not enough', () => {
    const s = with3({ can: 90, stew: 60, corn: 90, gourd: 20 })
    s.village.auto = 'soup'
    const ids = new Set<string>()
    for (let i = 0; i < 9; i++) { pass(s, MEAL); ids.add(s.village.log.at(-1).slice(1).join()) }
    expect(ids.size).toBeGreaterThan(1)
    lie(s, { can: 60 })
    Object.assign(s.village, { auto: 'feast', pot: [] })
    pass(s, MEAL)
    expect(s.village.pot[0]).toEqual(['soup', 'can'])
    // And with nothing that will do it stays cold, and the shelves have to do.
    lie(s, { crackers: 14 })
    s.village.pot = []
    pass(s, MEAL)
    expect([s.village.pot, has(s, 'crackers')]).toEqual([[], 0])
  })

  it('makes them happier the more goes in: a feast more than a dinner, a dinner longer than a soup', () => {
    const after = (id: string, days: number) => { const s = with3({ can: 500, stew: 300, jam: 200, corn: 300, meat: 300, apple: 300 }); for (let i = 0; i < days * TIMES; i++) { if (!s.village.pot.length) { s.village.late = []; cook(s, id) } pass(s, MEAL) } return village.deserves(s, 'mechanic') }
    expect(after('feast', 3)).toBeGreaterThan(after('dinner', 2) + 10)
    // The same soup every day bores them on the first day, the same dinner of two kinds on the second.
    expect(after('dinner', 1)).toBeGreaterThan(after('soup', 2))
  })
})

describe('Sever settlement: what they make themselves', () => {
  it('comes from a list, and every number follows from it', () => {
    const hens = { id: 'hens', name: 'Куры', what: 'gourd', day: 6, runs: (s: any) => !!s.hens }, s = later(yard(['carpenter'], { can: 50 }))
    // The beds and the hens are such a list as well, see severField.test.ts.
    expect(village.PRODUCE.map((p: any) => p.id)).toEqual(['farm'])
    expect([status(s, [hens]).made, status(s, [hens]).balance]).toEqual([0, -EATS])
    s.hens = true
    expect(status(s, [hens])).toMatchObject({ made: 18, balance: 18 - EATS })
    const before = village.stock(s), sum = pass(s, DAY * 2, 2, [hens])
    // Twelve pumpkins in two days, and what they ate of all that.
    expect(village.stock(s)).toBe(before + 36 - sum.ate)
    expect(village.status(s, [{ ...hens, day: 10 }]).days).toBe(Infinity)
    expect(village.lasting(status(s, [{ ...hens, day: 10 }]))).toBe('всегда хватит')
  })
})

describe('Sever settlement: words', () => {
  const texts = [...Object.values(village.WORDS).flatMap((v: any) => Object.values(v)), ...Object.values(village.DISHES).flatMap((d: any) => [d.name, d.note])] as string[]
  it('are short, without a long dash, and everybody has his own', () => {
    for (const [id, who] of Object.entries(village.WORDS) as [string, any][]) { expect(Object.keys(who).sort(), id).toEqual([...ALL].sort()); expect(new Set(Object.values(who)).size, id).toBe(ALL.length) }
    for (const t of texts) { expect(t.length, t).toBeLessThanOrEqual(48); expect(t).not.toMatch(/[–—]/) }
    for (const k of ALL) for (const q of village.TASTE[k].kinds) expect(ITEMS[q].food > 0 && !village.spared(q), k).toBe(true)
  })

  it('say how long it lasts, in days, and turn orange before it is too late', () => {
    const at = (n: number) => { const s = later(yard(['smelter'], n ? { corn: n } : {})), st = status(s); return [village.lasting(st), st.tone] }
    expect([0, 10, 20, 39, 40, 100, 220].map(at)).toEqual([['пусто', 'none'], ['меньше дня', 'low'], ['на 1 день', 'low'], ['на 1 день', 'low'], ['на 2 дня', ''], ['на 5 дней', ''], ['на 11 дней', '']])
  })

  it('always name something that would help now, the most urgent one first', () => {
    const ids = (s: any) => village.advice(s).map((a: string[]) => a[0]), s = later(yard(['carpenter', 'gunsmith'], { can: 60 }))
    expect(ids(s)).toEqual(['pot', 'mix', 'taste:carpenter'])
    expect(ids(later(yard(['carpenter'], {})))[0]).toBe('food')
    s.village.lock = { can: 1 }
    expect(ids(s)[0]).toBe('unlock')
    s.village.lock = {}
    s.built.push({ ...POT })
    expect(ids(s)[0]).toBe('cook')
    s.estate.carpentry = 0
    expect(village.advice(s).find((a: string[]) => a[0] === 'house')[1]).toBe('Дать Егору комнату')
    // Even with everything there are three, and nothing is said twice.
    const rich = later(yard(ALL, { can: 90, stew: 90, jam: 90, choco: 90, meat: 90, apple: 90 }, { home: { t: 'house', grade: 1 }, built: [{ ...POT }] }))
    rich.village.auto = 'feast'
    pass(rich, DAY * 3)
    for (const q of [s, rich, later(yard(['carpenter'], {}))]) {
      const list = village.advice(q)
      expect([list.length, new Set(list.map((a: string[]) => a[1])).size], ids(q).join()).toEqual([3, 3])
      for (const a of list) expect(a.slice(0, 3).every((t: string) => t.length > 2 && !/[–—]|undefined/.test(t)), a.join()).toBe(true)
    }
  })
})

describe('Sever settlement: damaged games', () => {
  it('lose the settlement or a part of it, never the game', () => {
    const s = later(yard(['carpenter'], { can: 20 })), base = JSON.parse(JSON.stringify(s))
    for (const v of [null, 5, 'x', [], {}, { t: 'a', at: 1 }, { t: 1e12, at: 1e12 }, { ...base.village, log: [[1, 'nothing'], 'x', [2, 'can']], pot: [['poison', 'can'], ['soup', 'can']], mood: { nobody: 4, carpenter: 1e9 }, lock: { can: 1, moon: 1 }, auto: 'gold', hungry: 'z', won: 3, same: 1, grown: { a: -4 } }]) {
      const q = inv.restore(JSON.stringify({ ...base, village: v }), null) as any
      expect(() => pass(q, DAY * 2)).not.toThrow()
      const st = status(q)
      expect([st.heads, Number.isFinite(st.mood), Number.isFinite(st.days), q.village.mood.carpenter <= 100], JSON.stringify(v)).toEqual([1, true, true, true])
      expect(q.village.lock.moon).toBeUndefined()
    }
  })
})
