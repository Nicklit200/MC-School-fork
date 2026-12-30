import { describe, expect, it } from 'vitest'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as grom from '../../sever/grom.js'
// @ts-ignore: plain JS game module
import * as cycle from '../../sever/cycle.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import { line } from '../../sever/people.js'
// @ts-ignore: plain JS game module
import { ITEMS } from '../../sever/data.js'

// «Гром» runs again: what it takes, what can be hung on it, its petrol, its boot, and that nothing of it is ever lost.
const room = { t: 'carbay', x: -10, z: -5, rot: 0, car: 1 }, garage = { t: 'garage', x: 0, z: 14, rot: 0, grade: 2 }, moto = () => ({ t: 'moto', x: 3, z: 6, rot: 0, store: Array(30).fill(null) })
const all = { bigwheel: 4, v8: 1, radiator: 1, gearbox: 1, pump: 1, battery: 1, plan: 1 }
const game = (more: object = {}) => Object.assign(inv.fresh(), { folk: { mechanic: { x: 1, z: 1, t: 0 } }, built: [{ ...room }, { ...garage }] }, more) as any
const again = (s: any) => inv.restore(JSON.stringify(s), null) as any
const put = (s: any, list: Record<string, number>) => { for (const [k, n] of Object.entries(list)) inv.put(s.chest, s.chest.length, k, n); return s }
const whole = (more: object = {}) => { const s = put(game(more), all); for (const k of grom.PARTS) grom.fit(s, k); return s }

describe('the repair of the car', () => {
  it('takes six things in any order, and the drawing only for the engine', () => {
    for (const order of [grom.PARTS, [...grom.PARTS].reverse()]) {
      const s = put(game(), all)
      for (const [i, k] of order.entries()) {
        expect([k, grom.fitNo(s, k), grom.fit(s, k), grom.done(s)]).toEqual([k, '', true, i + 1])
        expect(grom.fit(s, k)).toBe(false)
      }
      expect([grom.runs(s), s.grom.hp, s.truck.length, cycle.own(s, 'bigwheel'), cycle.own(s, 'plan'), s.grom.plans]).toEqual([true, 100, 60, 0, 0, [1]])
    }
    const bare = put(game(), { ...all, plan: 0 })
    expect(grom.PARTS.filter((k: string) => !grom.fitNo(bare, k))).toEqual(grom.PARTS.filter((k: string) => k !== 'v8'))
    expect(grom.fitNo(bare, 'v8')).toMatch(/часть 1 из 3.*бункер/)
    for (const k of [...grom.PARTS, 'plan', 'plan2', 'plan3']) expect(ITEMS[k].keep, k).toBe(true)
  })

  it('asks for its room, for the car in it, for the mechanic and for the third level, one after the other', () => {
    const s = put(game({ built: [], folk: {} }), all), why = () => grom.fitNo(s, 'pump')
    expect(why()).toBe('Сначала постройте автобокс')
    s.built.push({ ...room, car: 0 })
    expect(why()).toBe('Сначала закатите «Гром» в автобокс')
    s.built[0].car = 1
    expect(why()).toMatch(/^Нужен механик/)
    s.folk.mechanic = { x: 1, z: 1, t: 0 }
    expect(why()).toBe('Сначала улучшите гараж до 3 уровня')
    s.built.push({ ...garage })
    expect([why(), grom.fitNo(s, 'battery')]).toEqual(['', ''])
    // What is not there yet is told with the place where it lies.
    expect(grom.fitNo(game(), 'radiator')).toBe('Радиатор: Тихая ферма, у сломанного пикапа')
  })

  it('stands in the list of the mechanic, step by step', () => {
    const s = game({ built: [{ ...garage, grade: 1 }, moto()] }), at = () => { const e = line(s, 'mechanic'); return [e?.id, e?.goal] }
    expect(at()).toEqual(['up3', 'up:garage'])
    s.built[0].grade = 2
    expect(at()).toEqual(['carbay', 'build:carbay'])
    s.built.push({ ...room, car: 0 })
    expect(at()).toEqual(['roll', 'grom:roll'])
    s.built.at(-1).car = 1
    expect(at()).toEqual(['hunt', 'part:bigwheel'])
    put(s, { ...all, plan: 0 })
    expect(at()[0]).toBe('mount')
    for (const k of grom.PARTS) grom.fit(s, k)
    expect([grom.done(s), ...at()]).toEqual([5, 'plan', 'grom:plan'])
    put(s, { plan: 1 })
    grom.fit(s, 'v8')
    expect(line(s, 'mechanic')).toBe(null)
  })
})

describe('the car on its way', () => {
  it('takes two canisters, and neither a lost run nor a new start costs them twice', () => {
    const s = whole({ built: [{ ...room }, { ...garage }, moto()] })
    put(s, { fuel: 1 })
    expect(cycle.steed(s, 4)).toBe('moto')
    put(s, { fuel: 1 })
    expect(cycle.steed(s, 4)).toBe('grom')
    cycle.mount(s, 4)
    cycle.mount(s, 4)
    expect([s.cycle.out, s.grom.tank, cycle.petrol(s)]).toEqual(['grom', 1, 0])
    const r = again(s)
    expect([r.grom.tank, r.cycle.out, cycle.steed(r, 4), grom.runs(r)]).toEqual([1, 'grom', 'grom', true])
    cycle.depart(r, 4)
    r.zone = 4
    expect([r.grom.tank, cycle.rides(r), cycle.waiting(r)]).toEqual([2, 'grom', { t: 'truck' }])
    cycle.depart(r, 0)
    r.zone = 0
    expect([r.grom.tank, cycle.steed(r, 4)]).toEqual([0, ''])
  })

  it('breaks down far from home: he can only go home, and there it stands with all that lies in it', () => {
    const s = put(whole(), { fuel: 2 })
    s.count['open:chest'] = 1
    cycle.mount(s, 4)
    cycle.depart(s, 4)
    s.zone = 4
    s.truck[40] = { k: 'steel', n: 7 }
    grom.dents(s, 0)
    expect([grom.towed(s), cycle.rides(s), cycle.waiting(s), cycle.grounded(s, 6), cycle.grounded(s, 1), cycle.grounded(s, 0)]).toEqual([true, '', null, 'tow', 'tow', ''])
    const r = again(s)
    expect([r.zone, r.grom.left, r.truck[40]]).toEqual([4, 1, { k: 'steel', n: 7 }])
    cycle.depart(r, 0)
    r.zone = 0
    const { moved } = stock.unload(r)
    expect([Object.fromEntries(moved).steel, r.truck.some(Boolean), r.grom.left, r.grom.hp, cycle.steed(r, 4)]).toEqual([7, false, 0, 0, ''])
    expect([grom.bars(r), grom.mend(r), r.grom.hp, inv.count(r, 'steel')]).toEqual([5, 5, 100, 2])
  })
})

describe('what hangs on it', () => {
  it('waits for its drawing where it needs one, and the rack makes the boot bigger', () => {
    const s = whole()
    expect(grom.KITS.map((k: string) => grom.kitNo(s, k) === '')).toEqual([false, false, true, true, false])
    expect([grom.kitNo(s, 'ram'), grom.kitNo(s, 'turbo')]).toEqual([expect.stringMatching(/часть 2 из 3.*Торговый город/), expect.stringMatching(/часть 3 из 3.*аэродром/)])
    put(s, { ingot: 8, bolts: 6, battery: 1, plastic: 3 })
    expect([grom.hang(s, 'rack'), grom.cells(s), s.truck.length, grom.hang(s, 'rack')]).toEqual([true, 75, 75, false])
    put(s, { plan2: 1 })
    expect(grom.kitNo(s, 'ram')).toBe('')
  })

  it('opens older and damaged games as they make sense', () => {
    const old = inv.fresh() as any
    delete old.grom
    const s = again(old)
    expect([s.grom.on, s.grom.hp, grom.done(s), s.truck.length]).toEqual([{}, 100, 0, 15])
    const odd = again({ ...inv.fresh(), grom: { on: { v8: 1, nonsense: 1 }, hp: 900, kit: { ram: 1 }, paint: 44, plans: 'x', tank: 7, left: 1 } })
    expect(odd.grom).toMatchObject({ on: { v8: 1 }, hp: 100, kit: {}, paint: 0, plans: [], tank: 0, left: 0 })
  })
})
