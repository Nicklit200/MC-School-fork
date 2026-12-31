import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as field from '../../sever/field.js'
// @ts-ignore: plain JS game module
import * as village from '../../sever/village.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import * as people from '../../sever/people.js'
// @ts-ignore: plain JS game module
import { BUFFS, BUILDS, FOLK, ITEMS, RECIPES } from '../../sever/data.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// The beds, the hens and the one who looks after them. Only the rules.
const { CROPS, EGGS, FEED, NEST, RIPE, TREAD, WAIT, beds, choose, collect, coopOf, fit, label, made, reap, ripe, sow, stepOf, tend, tread, unit, yieldOf } = field
const { DAY, EATS, live, status, stock: food } = village
const KINDS = Object.keys(CROPS), HER = { farmer: { x: 0, z: 0, t: 0 } }
type Food = Record<string, number>
const bed = (more: object = {}): any => ({ t: 'field', x: 0, z: 0, rot: 0, crop: '', grown: 0, at: 5000, ...more })
const coop = (more: object = {}): any => ({ t: 'coop', x: 5, z: 0, rot: 0, feed: 2, egg: 0, eggs: 0, at: 5000, ...more })
const yard = (built: object[], on: Food = {}, folk: object = {}, more: object = {}) => {
  const s = Object.assign(inv.fresh(), { time: 5000, built, folk, chest: Array(60).fill(null), ...more }) as any
  s.count['open:chest'] = 1
  s.built.push(...Array.from({ length: 4 }, () => ({ t: 'wardrobe', x: 0, z: 0, rot: 0 })))
  for (const [k, n] of Object.entries(on)) expect(stock.stow(s, k, n), k).toBe(0)
  return s
}
const has = (s: any, k: string) => inv.sumOf(s.chest, k)
// Time at home, two seconds at a time as the game does it. Returns what has come to the shelves by itself.
const pass = (s: any, seconds: number, speed = 1) => { const sum: Food = {}; for (let t = 0; t < seconds; t += 2) { s.time += 2; for (const [k, n] of Object.entries(tend(s, speed)) as [string, number][]) sum[k] = (sum[k] || 0) + n } return sum }

describe('Sever beds', () => {
  it('cost four planks and four stones, there are four at most, and everything they need is in the game', () => {
    expect([BUILDS.field.cost, BUILDS.field.most, BUILDS.coop.cost, BUILDS.coop.once]).toEqual([{ plank: 4, stone: 4 }, 4, { plank: 10, nails: 8, cloth: 2, corn: 4 }, true])
    const s = yard([bed(), bed(), bed()])
    expect(inv.enough(s, 'field')).toBe(false)
    s.built.push(bed())
    expect([inv.enough(s, 'field'), inv.enough(s, 'coop'), inv.enough(s, 'wall')]).toEqual([true, false, false])
    // The day of a crop is the day of the settlement.
    expect(RIPE).toBe(DAY)
    for (const k of KINDS) expect(unit(k), k).toBe(village.unitOf(k))
    expect([unit('potato'), unit('cabbage'), unit('egg')]).toEqual([2, 2, 2])
  })

  it('are sown with one of the thing itself, and nothing happens without one', () => {
    for (const k of KINDS) {
      const b = bed(), s = yard([b])
      expect([sow(s, b, k), b.crop], k).toEqual([false, ''])
      stock.stow(s, k, 2)
      expect([sow(s, b, k), b.crop, b.grown, has(s, k)], k).toEqual([true, k, 0, 1])
    }
    expect(sow(yard([bed()], { can: 3 }), bed(), 'can')).toBe(false)
  })

  it('grow in steps, one crop in a day, a quarter faster when the people are happy', () => {
    const b = bed(), s = yard([b], { potato: 1 }), seen: number[] = []
    sow(s, b, 'potato')
    for (let t = 0; t < RIPE + 60; t += 2) { pass(s, 2); if (seen.at(-1) !== stepOf(b)) seen.push(stepOf(b)) ; if (t === RIPE - 10) expect(ripe(b)).toBe(false) }
    expect([seen, ripe(b), b.grown]).toEqual([[0, 1, 2, 3], true, 1])
    const q = bed(), t = yard([q], { corn: 1 })
    sow(t, q, 'corn')
    pass(t, RIPE / 1.25 + 2, 1.25)
    expect(ripe(q)).toBe(true)
  })

  it('wait for the hero without a farmer: he gets half, and has to sow again', () => {
    for (const k of KINDS) {
      const b = bed(), s = yard([b], { [k]: 1 })
      sow(s, b, k)
      expect(pass(s, RIPE * 3), k).toEqual({})
      expect(label(s, b), k).toBe('Собрать урожай: ' + ITEMS[k].name.toLowerCase())
      expect([reap(s, b), has(s, k), b.crop, b.was, b.grown], k).toEqual([yieldOf(k, true), yieldOf(k, true), '', k, 0])
      expect(yieldOf(k, true) / yieldOf(k)).toBeGreaterThanOrEqual(0.5)
      expect(yieldOf(k, true) / yieldOf(k)).toBeLessThanOrEqual(0.6)
      // Of an empty bed nothing can be taken, and it stays empty.
      expect([reap(s, b), (pass(s, RIPE), b.crop)], k).toEqual([0, ''])
    }
  })

  it('with her about sixteen units a day each, whatever it is, and nobody has to do anything', () => {
    for (const k of KINDS) {
      const b = bed(), s = yard([b], { [k]: 1 }, HER)
      sow(s, b, k)
      const sum = pass(s, RIPE * 11)[k] / 10
      expect(sum, k).toBeCloseTo(CROPS[k].day)
      expect(sum * unit(k), k).toBeGreaterThanOrEqual(15)
      expect(sum * unit(k), k).toBeLessThanOrEqual(16)
      expect([b.crop, has(s, k)], k).toEqual([k, CROPS[k].day * 10])
    }
  })

  it('four of them feed three people, and without her about one', () => {
    const all = () => KINDS.map((k) => bed({ crop: k })), sum = (s: any) => made(s).reduce((a: number, p: any) => a + p.units, 0)
    const [her, alone] = [sum(yard(all(), {}, HER)), sum(yard(all()))]
    expect([her / EATS > 3, her / EATS < 3.4]).toEqual([true, true])
    expect(alone / her).toBeGreaterThan(0.3)
    expect(alone / her).toBeLessThan(0.45)
    // What waits for his hand brings nothing more until he has been there.
    expect(made(yard([bed({ crop: 'corn', grown: 1 })]))).toEqual([])
  })

  it('show her at work: something ripe waits a while for her, and the time it waited is not lost', () => {
    const b = bed(), s = yard([b], { corn: 1 }, HER)
    sow(s, b, 'corn')
    expect(pass(s, RIPE + WAIT - 4)).toEqual({})
    expect([ripe(b), label(s, b)]).toEqual([true, 'Кукуруза созрела, Галина соберёт'])
    // She is there in time.
    expect([reap(s, b), b.crop, b.grown > 0.05, b.grown < 0.08]).toEqual([16, 'corn', true, true])
    pass(s, RIPE)
    // Or she is not, and it is brought in anyway.
    expect(pass(s, WAIT)).toEqual({ corn: 16 })
  })

  it('go on while he is out, also for more than one crop', () => {
    const b = bed(), s = yard([b], { cabbage: 1 }, HER)
    sow(s, b, 'cabbage')
    s.time += RIPE * 2.6
    expect(tend(s)).toEqual({ cabbage: 16 })
    expect(b.grown).toBeCloseTo(0.6)
    // Without her one crop waits for him, and not more.
    const q = bed(), t = yard([q], { cabbage: 1 })
    sow(t, q, 'cabbage')
    t.time += RIPE * 5
    expect([tend(t), q.grown, has(t, 'cabbage')]).toEqual([{}, 1, 0])
  })

  it('take another crop: with her when the old one is in, without her at once', () => {
    const b = bed(), s = yard([b], { corn: 1, potato: 1 }, HER)
    expect(choose(s, b, 'corn')).toBe('sown')
    pass(s, RIPE / 2)
    expect([choose(s, b, 'potato'), b.crop, b.next, has(s, 'potato')]).toEqual(['next', 'corn', 'potato', 1])
    // A second thought.
    expect([choose(s, b, 'corn'), b.next, choose(s, b, 'corn')]).toEqual(['kept', undefined, ''])
    choose(s, b, 'potato')
    expect(pass(s, RIPE / 2 + WAIT + 4)).toEqual({ corn: 16 })
    expect([b.crop, b.next, has(s, 'potato')]).toEqual(['potato', undefined, 0])
    // Somebody has eaten the seed meanwhile: then it is the old one again.
    choose(s, b, 'gourd')
    pass(s, RIPE + 4)
    expect(b.crop).toBe('potato')
    const q = bed(), t = yard([q], { corn: 1, potato: 1 })
    choose(t, q, 'corn')
    pass(t, RIPE / 2)
    expect([choose(t, q, 'corn'), choose(t, q, 'potato'), q.crop, q.grown]).toEqual(['', 'sown', 'potato', 0])
  })

  it('are trampled by whoever stamps about on them, and have to be sown again', () => {
    const b = bed(), s = yard([b], { potato: 2 })
    expect(tread(b, 9)).toBe(false)
    sow(s, b, 'potato')
    pass(s, 300)
    let t = 0
    while (!tread(b, 0.05)) t += 0.05
    expect(t).toBeCloseTo(TREAD, 1)
    expect([b.crop, b.was, b.grown, label(s, b), field.seen(b).flat]).toEqual(['', 'potato', 0, 'Грядку затоптали: посеять заново', 'potato'])
    pass(s, RIPE)
    expect(b.crop).toBe('')
    // One who only runs across does no harm that would last.
    sow(s, b, 'potato')
    tread(b, TREAD * 0.8)
    pass(s, 60)
    expect([tread(b, TREAD * 0.8), b.crop]).toEqual([false, 'potato'])
    // She sows it again by herself, for one of what was there.
    s.folk = HER
    while (!tread(b, 0.1)) { /* Until nothing stands. */ }
    stock.stow(s, 'potato', 1)
    pass(s, WAIT + 4)
    expect([b.crop, has(s, 'potato'), b.flat]).toEqual(['potato', 0, undefined])
  })

  it('keep on the bed what finds no room, and lose nothing', () => {
    const b = bed(), s = yard([b], { gourd: 1 }, HER)
    s.built = [b]
    sow(s, b, 'gourd')
    s.chest = Array.from({ length: 14 }, () => ({ k: 'stone', n: 20 })).concat([{ k: 'gourd', n: 3 } as any])
    pass(s, RIPE + WAIT + 4)
    expect([has(s, 'gourd'), b.left, b.crop, label(s, b)]).toEqual([5, 3, 'gourd', 'Склад полон, на грядке ждёт тыква, 3'])
    pass(s, RIPE * 2)
    expect([has(s, 'gourd'), b.left]).toEqual([5, 3])
    // It makes nothing now, and what is missing is a shelf and not food.
    expect(field.made(s).filter((p: any) => p.id === 'gourd')).toEqual([])
    village.live(s)
    expect(village.advice(s)[0].slice(0, 2)).toEqual(['shelf', 'Поставить ещё полку'])
    s.chest[0] = null
    pass(s, 4)
    expect([has(s, 'gourd'), b.left, b.crop, stepOf(b)]).toEqual([8, undefined, 'gourd', 0])
  })
})

describe('Sever hens', () => {
  it('lay five eggs a day for two cobs, and she brings them to the shelves', () => {
    const c = coop(), s = yard([c], { corn: 40 }, HER), sum = pass(s, DAY * 10)
    expect(Math.abs(sum.egg + c.eggs - EGGS * 10)).toBeLessThanOrEqual(1)
    // The trough was full for two days.
    expect(40 - has(s, 'corn')).toBe(FEED * 8)
    expect(made(s)).toEqual([{ id: 'coop', name: 'Куры', what: 'egg', n: 1, units: EGGS * 2 - FEED }])
  })

  it('lay nothing without corn, and say so', () => {
    const c = coop(), s = yard([c], {}, HER), sum = pass(s, DAY * 6)
    expect((sum.egg || 0) + c.eggs).toBe(EGGS * 2)
    expect([field.starving(s), label(s, c), made(s)]).toEqual([true, 'Курятник: курам нужна кукуруза', []])
    live(s)
    expect(village.advice(s).map((a: string[]) => a[0])).toContain('feed')
    stock.stow(s, 'corn', 2)
    expect([field.starving(s), pass(s, DAY).egg > 2]).toEqual([false, true])
  })

  it('fill the nest without her, half as fast, and then they wait for him', () => {
    const c = coop(), s = yard([c], { corn: 20 })
    pass(s, DAY * 9)
    expect([c.eggs, has(s, 'egg'), label(s, c)]).toEqual([NEST, 0, 'Курятник: собрать яйца, 5'])
    // A full nest costs no corn.
    const corn = has(s, 'corn')
    pass(s, DAY * 3)
    expect(has(s, 'corn')).toBe(corn)
    expect([collect(s, c), has(s, 'egg'), c.eggs]).toEqual([NEST, NEST, 0])
    pass(s, DAY)
    expect(c.eggs).toBeGreaterThanOrEqual(2)
    expect(c.eggs).toBeLessThanOrEqual(3)
  })

  it('are worth a dish that heals: more filling than what goes in', () => {
    expect([RECIPES.omelet, ITEMS.omelet.buff, !!BUFFS.mend]).toEqual([{ cost: { egg: 3, potato: 1, log: 1 }, at: 'stove' }, 'mend', true])
    // Nobody at the table takes it.
    expect(village.spared('omelet')).toBe(true)
  })
})

describe('Sever beds and the settlement', () => {
  const folk = (n: number) => Object.fromEntries([...Object.keys(FOLK)].reverse().slice(0, n).map((k) => [k, { x: 0, z: 0, t: 0 }]))
  it('stand in the status: so much more a day, and how long it lasts then', () => {
    const s = yard(KINDS.map((k) => bed({ crop: k })), { can: 40 }, folk(5))
    live(s)
    expect(status(s)).toMatchObject({ heads: 5, day: 100, made: 63, balance: -37 })
    expect(village.madeOf(s).map((p: any) => [p.name, p.units])).toEqual([['Картошка', 16], ['Капуста', 16], ['Кукуруза', 16], ['Тыква', 15]])
    s.built.push(coop())
    expect(status(s).made).toBe(71)
    const three = yard(KINDS.map((k) => bed({ crop: k })), { can: 40 }, folk(3))
    live(three)
    expect(status(three).days).toBe(Infinity)
  })

  it('are eaten at the table, but a seed of everything and the corn of the hens stay where they are', () => {
    const s = yard([bed({ crop: 'potato' }), bed({ was: 'cabbage' }), coop()], { potato: 3, cabbage: 3, corn: 9, gourd: 2 }, folk(1))
    live(s)
    // Corn makes petrol: they take it last as long as none grows in the yard, and like all the rest once it does.
    const order = (v: any) => village.larder(v).map(({ k, kept, units }: any) => [k, kept, units])
    expect(order(s)).toEqual([['cabbage', 1, 4], ['potato', 1, 4], ['gourd', 1, 3], ['corn', 5, 4]])
    expect(order({ ...s, built: [...s.built, bed({ crop: 'corn' })] })[0][0]).toBe('corn')
    // Nothing grows for three days, and they are hungry in the end.
    for (const b of beds(s)) b.crop = b.was = ''
    s.folk = { gunsmith: { x: 0, z: 0, t: 0 } }
    s.village.t = s.time
    for (let t = 0; t < DAY * 3; t += 2) { s.time += 2; live(s) }
    expect(['potato', 'cabbage', 'gourd', 'corn'].map((k) => has(s, k))).toEqual([1, 1, 1, 5])
    expect(food(s)).toBe(0)
    // Without a bed there is nothing to keep them for.
    s.built = s.built.filter((b: any) => b.t !== 'field' && b.t !== 'coop')
    expect(food(s)).toBe(12)
  })

  it('make good things for the pot: vegetables are soup, eggs are as good as meat', () => {
    const s = yard([{ t: 'pot', x: 0, z: 0, rot: 0 }], { potato: 40, egg: 12 }, folk(3))
    live(s)
    expect(village.recipe(s, 'soup').list).toEqual([['potato', 24]])
    expect(village.recipe(s, 'dinner').list).toEqual([['egg', 12], ['potato', 12]])
    expect(village.unitOf('egg') * 12).toBe(24)
  })

  it('go on when everybody is hungry: then they are needed most', () => {
    const b = bed(), s = yard([b], { potato: 1 }, folk(5))
    sow(s, b, 'potato')
    live(s)
    s.village.hungry = 3
    s.village.t = s.time
    const got: Food = {}
    for (let t = 0; t < RIPE + WAIT + 4; t += 2) { s.time += 2; for (const [k, n] of Object.entries(live(s).grown) as [string, number][]) got[k] = (got[k] || 0) + n }
    expect(got).toEqual({ potato: 8 })
  })

  it('are told about on the card when he comes home', () => {
    const b = bed(), s = yard([b, coop()], { corn: 9 }, HER)
    sow(s, b, 'corn')
    live(s)
    s.zone = 4
    s.trips++
    s.time += RIPE * 1.2
    expect(live(s)).toBeNull()
    s.zone = 0
    s.trips++
    const e = live(s)
    expect([village.harvest(e), village.harvest(live(s))]).toEqual([['Урожай', 'кукуруза, 16; яйцо, 6'], null])
  })

  it('show her the way: a bed, a crop, the hens, three beds', () => {
    const s = yard([], { potato: 9 }, HER), id = () => people.line(s, 'farmer')?.id
    expect([id(), people.line(s, 'farmer').goal]).toEqual(['bench', 'build:field'])
    s.built.push(bed())
    expect(id()).toBe('sow')
    sow(s, beds(s)[0], 'potato')
    expect(id()).toBe('coop')
    s.built.push(coop())
    expect(people.line(s, 'farmer')).toMatchObject({ id: 'fields', p: 1, n: 3 })
    s.built.push(bed(), bed())
    expect([id(), people.TALK.farmer.last.length > 5]).toEqual([undefined, true])
  })

  it('have short words for everything, and hers are as short', () => {
    const { gifts, ...rest } = people.TALK.farmer, all = [...Object.values(rest), ...Object.values(gifts)] as string[]
    for (const t of all) { expect(t.length, t).toBeLessThanOrEqual(48); expect(t, t).toMatch(/^[А-ЯЁ].*[.!?]$/); expect(t, t).not.toMatch(/[–—]/) }
    const s = yard([bed({ crop: 'gourd', grown: 0.4 }), bed({ was: 'corn', flat: 1 }), bed(), coop({ feed: 0 })], {}, HER)
    expect([...beds(s), coopOf(s)].map((b: any) => label(s, b))).toEqual(['Тыква: созреет через 6 мин', 'Грядку затоптали: посеять заново', 'Грядка: что посеять?', 'Курятник: курам нужна кукуруза'])
    for (const v of [ITEMS.potato, ITEMS.cabbage, ITEMS.egg, ITEMS.omelet, BUILDS.field, BUILDS.coop, BUFFS.mend]) expect(v.name + v.note).not.toMatch(/[–—]/)
  })

  it('open damaged and older games', () => {
    const base = JSON.parse(JSON.stringify(yard([bed({ crop: 'corn', grown: 0.4 }), coop()], { corn: 4 }, HER)))
    for (const v of [{ crop: 'gold' }, { crop: 5, grown: 'x' }, { grown: 1e9, crop: 'corn' }, { grown: -4, crop: 'corn' }, { at: null, crop: 'corn' }, { at: 1e12, crop: 'corn' }, { crop: 'corn', grown: 1, left: 'z' }, { crop: 'corn', next: 'moon', was: 3, hurt: 'q', bare: NaN, flat: {} }]) {
      const s = inv.restore(JSON.stringify({ ...base, built: [{ ...base.built[0], ...v }, { t: 'coop', x: 5, z: 0, rot: 0, feed: v.crop, egg: 'a', eggs: -3, at: v.at }] }), null) as any
      expect(() => { for (let i = 0; i < 40; i++) { s.time += 60; live(s) } }, JSON.stringify(v)).not.toThrow()
      const [b] = beds(s), c = coopOf(s)
      expect([Number.isFinite(b.grown), b.grown <= 1.1, !b.crop || !!CROPS[b.crop], Number.isFinite(c.egg), c.eggs >= 0, Number.isFinite(status(s).days) || status(s).days === Infinity], JSON.stringify(v)).toEqual(Array(6).fill(true))
    }
    // Before there were beds.
    expect(fit(inv.fresh()).built).toEqual([])
  })
})
