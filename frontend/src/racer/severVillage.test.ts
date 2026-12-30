import { describe, expect, it } from 'vitest'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as people from '../../sever/people.js'
// @ts-ignore: plain JS game module
import { SOURCES, income, presents } from '../../sever/income.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import { BUILDS, FOLK, HEARTY, ITEMS, LEVELS, ORES, RECIPES, STEPS, STURDY } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { ROADS } from '../../sever/roads.js'

// The rules of the village: who can be found, what he opens, what the strong house and the mine bring by themselves.
const freed = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, { v: 1, been: true, dead: ROADS[id].groups.flatMap((g: any) => Array.from({ length: g.n }, (_, i) => g.id + (i + 1))) }]))
const home = (k: string) => ({ [k]: { x: 0, z: 0, t: 0 } })
const rich = (s: any, cost: Record<string, number>) => { s.count['open:chest'] = 1; for (const [k, n] of Object.entries(cost)) { let rest = n; while ((rest = stock.stow(s, k, rest)) > 0) s.built.push({ t: 'wardrobe', x: 0, z: 0, rot: 0 }) } }
const game = (more: object = {}) => Object.assign(inv.fresh(), more) as any
const again = (s: any) => inv.restore(JSON.stringify(s), null) as any
// Everybody is in the game for these rules, also who comes with the next release.
const all = <T,>(fn: () => T) => { const soon = Object.entries(FOLK).filter(([, p]: any) => p.soon) as [string, any][]; for (const [, p] of soon) delete p.soon; try { return fn() } finally { for (const [, p] of soon) p.soon = true } }

describe('Sever people', () => {
  it('have everything that is asked of them: a name, words for every step, a station, and things to give', () => {
    for (const [k, p] of Object.entries(FOLK) as [string, any][]) {
      const t = people.TALK[k]
      expect([p.name, p.of, p.job, p.title, p.line, p.seek, p.hid, p.home.length].every(Boolean), k).toBe(true)
      expect(BUILDS[p.at] && LEVELS[p.at][0].who, k).toBe(k)
      expect(t.call.map((v: string) => typeof v), k).toEqual(['string', 'string', 'string'])
      expect([t.open, t.busy, t.free, t.again, t.enter, t.meet, t.last, t.horde, t.ask, t.gift].every((v) => typeof v === 'string' && v.length > 3), k).toBe(true)
      if (p.tool) expect(t.need, k).toMatch(/нужн?а?е?н? /)
      for (const [i, n] of [...p.gifts, ...(p.brings || [])]) expect([!!ITEMS[i], n > 0], k + i).toEqual([true, true])
      // Nobody speaks with a long dash.
      expect(JSON.stringify([p, t]), k).not.toMatch(/[\u2013\u2014]/)
    }
    expect(new Set(Object.values(FOLK).map((p: any) => p.line)).size).toBe(Object.keys(FOLK).length)
  })

  it('the carpenter: smoke over the wood from the sixth chapter on, then step by step to the strong house', () => all(() => {
    const s = game(), id = () => people.line(s, 'carpenter')?.id, chapter = STEPS.findIndex((v: any) => v.tasks.some((t: any) => t.key === 'craft:spear'))
    s.step = chapter - 1
    // The lodge stands there from the beginning, only nobody has told him of it.
    expect([id(), people.waits(s, 'carpenter')]).toEqual([undefined, true])
    s.built.push({ t: 'saw' })
    expect(id()).toBe('find')
    s.built = []
    s.step = chapter
    expect(id()).toBe('find')
    s.folk = home('carpenter')
    expect(people.line(s, 'carpenter')).toMatchObject({ id: 'bench', goal: 'build:saw' })
    s.folk = {}
    s.built.push({ t: 'saw' })
    expect(people.line(s, 'carpenter')).toMatchObject({ id: 'find', goal: 'lodge:1', line: 'wood', title: 'Плотник', who: 'carpenter' })
    s.follow = { k: 'carpenter', hp: 100 }
    expect(people.line(s, 'carpenter')).toMatchObject({ id: 'lead', text: 'Довести Егора домой', goal: 'zone:0' })
    // Whoever walks at his side comes first, whatever he follows otherwise.
    s.track = 'side'
    expect(inv.errand(s).who).toBe('carpenter')
    inv.afterDeath(s)
    expect(id()).toBe('find')
    s.folk = home('carpenter')
    expect(id()).toBe('up2')
    s.built[0].grade = 1
    expect(id()).toBe('saw')
    s.count['craft:chainsaw'] = 1
    expect(people.line(s, 'carpenter')).toMatchObject({ id: 'house', goal: 'up:house' })
    s.home.grade = 1
    expect(people.line(s, 'carpenter')).toBeNull()
    // Without his table he asks for it again.
    s.built = []
    expect(id()).toBe('bench')
  }))

  it('the smelter: knocks once the carpenter is at home and the quarry can be reached', () => all(() => {
    const s = game({ built: [{ t: 'furnace' }] }), id = () => people.line(s, 'smelter')?.id
    expect(id()).toBeUndefined()
    s.folk = home('carpenter')
    expect(id()).toBeUndefined()
    s.roads = freed('bor')
    expect(id()).toBeUndefined()
    // First things first: the carpenter's table and the first pistol want the same coal.
    s.built.push({ t: 'saw', grade: 1 })
    s.count['craft:pistol'] = 1
    expect(id()).toBe('find')
    Object.assign(s.folk, home('smelter'))
    expect(id()).toBe('up2')
    s.built[0].grade = 1
    expect(id()).toBe('titan')
    s.count['craft:titanbar'] = 1
    expect(id()).toBe('tool')
    s.count['craft:blade'] = 1
    expect(id()).toBe('mine')
    s.built.push({ t: 'mine' })
    expect(id()).toBeUndefined()
  }))

  it('are not spoken of before they are in the game', () => {
    const s = game({ built: [{ t: 'furnace' }], folk: home('carpenter'), roads: freed('bor'), count: { 'craft:pistol': 1 } }), soon = Object.keys(FOLK).filter((k) => FOLK[k].soon)
    for (const k of soon) {
      expect([people.line(s, k), people.waits(s, k)], k).toEqual([null, false])
      expect([...Object.values(RECIPES), ...Object.values(BUILDS)].filter((r: any) => r.who === k).some((r) => inv.known(r)), k).toBe(false)
      for (const [t, l] of Object.entries(LEVELS) as [string, any][]) if (l[0].who === k) expect(inv.nextLevel({ t }), t).toBeNull()
    }
  })
})

describe('Sever levels', () => {
  it('make a station better for the full price, only with the one who can do it', () => all(() => {
    for (const [t, list] of Object.entries(LEVELS) as [string, any][]) {
      const s = game({ prints: [1, 2, 3], built: t === 'house' ? [] : [{ t, x: 0, z: 0, rot: 0 }] }), b = inv.built(s, t)
      s.chest.fill(null)
      for (const [i, { who, cost, gives }] of list.entries()) {
        rich(s, cost)
        s.folk = {}
        expect([inv.canRaise(s, b), inv.raise(s, b), inv.levelOf(s, t)], t).toEqual([false, false, i + 1])
        s.folk = home(who)
        for (const k of gives) expect(inv.staffed(s, RECIPES[k]), k).toBe(false)
        expect([inv.canRaise(s, b), inv.raise(s, b), inv.levelOf(s, t)], t).toEqual([true, true, i + 2])
        for (const k of gives) expect(inv.staffed(s, RECIPES[k]), k).toBe(true)
        for (const k of Object.keys(cost)) expect(inv.count(s, k), t + k).toBe(0)
      }
      expect([inv.nextLevel(b), again(s).home]).toEqual([null, s.home])
    }
  }))

  it('a strong house: more health at once, and stronger walls, old ones and new ones', () => {
    const s = game({ folk: home('carpenter'), built: [{ t: 'wall', x: 0, z: 0, rot: 0, grade: 1, hp: 110 }], hp: 60 })
    expect([inv.maxHp(s), inv.fortHp(s.built[0], s)]).toEqual([100, 220])
    rich(s, LEVELS.house[0].cost)
    expect(inv.raise(s, s.home)).toBe(true)
    expect([inv.maxHp(s), s.hp, inv.fortHp(s.built[0], s), Math.round(s.built[0].hp)]).toEqual([100 + HEARTY, 60 + HEARTY, Math.round(220 * STURDY), Math.round(110 * STURDY)])
    rich(s, { stone: 2 })
    expect([inv.repair(s, s.built[0]), s.built[0].hp]).toEqual([true, Math.round(220 * STURDY)])
    // A damaged game does not make a palace of it.
    for (const v of [null, 'x', { grade: 99 }, { grade: -3 }, { grade: 'a' }]) expect([0, 1], JSON.stringify(v)).toContain(again({ ...s, home: v }).home.grade)
    expect(again({ ...s, home: undefined }).home).toEqual({ t: 'house', grade: 0 })
  })
})

describe('Sever tools of one kind', () => {
  it('take each other\'s place, the better one first, and the one in his hand before all', () => {
    const s = game()
    expect(inv.findTool(s, 'axe')).toBeNull()
    s.bag[3] = inv.make('axe')
    expect(inv.findTool(s, 'axe').k).toBe('axe')
    s.bag[2] = inv.make('chainsaw')
    expect([inv.findTool(s, 'axe').k, inv.findTool(s, 'pick')]).toEqual(['chainsaw', null])
    s.gear.weapon = inv.make('axe')
    expect(inv.findTool(s, 'axe')).toBe(s.gear.weapon)
    for (const kin of Object.values(inv.KIN) as string[][]) for (const k of kin) expect([ITEMS[k].slot, ITEMS[k].wear > 0], k).toEqual(['weapon', true])
  })
})

describe('Sever income', () => {
  const s0 = (more: object = {}) => { const s = game(more); s.count['open:chest'] = 1; s.chest.fill(null); return s }

  it('the mine brings a piece now and then right onto the shelves, and only so many wait while he is away', () => {
    const s = s0({ built: [{ t: 'mine', x: 0, z: 0, rot: 0 }] }), { every, most } = SOURCES.mine
    const all = () => Object.values((income(s).mine || {}) as Record<string, number>).reduce((a, n) => a + n, 0)
    // The first one comes out at once, so that he sees what he has built.
    expect(income(s)).toEqual({ mine: { [ORES[0]]: 1 } })
    s.time += every * 1.5
    expect([income(s), inv.sumOf(s.chest, ORES[1]), income(s)]).toEqual([{ mine: { [ORES[1]]: 1 } }, ORES[1] === ORES[0] ? 2 : 1, {}])
    // Nothing of the half piece is lost.
    s.time += every * 0.5
    expect(Object.keys(income(s))).toEqual(['mine'])
    // Standing at home is no way to get rich: after so many it waits until he has been out.
    let n = 3
    for (let i = 0; i < 60; i++) { s.time += every; n += all() }
    expect(n).toBe(SOURCES.mine.trip)
    s.trips++
    s.zone = 2
    s.time += every * 50
    expect(income(s)).toEqual({})
    s.zone = 0
    expect(all()).toBe(most)
  })

  it('waits when the shelves are full, and goes on where it stopped after a new start', () => {
    const s = s0({ built: [{ t: 'mine', x: 0, z: 0, rot: 0 }] }), { every, most } = SOURCES.mine
    income(s)
    s.chest.fill({ k: 'cloth', n: 20 })
    s.time += every * 3
    expect([income(s), s.income.mine.wait]).toEqual([{}, 3])
    const t = again(s)
    expect(t.income).toEqual(s.income)
    t.chest.fill(null)
    expect(Object.values(income(t).mine as Record<string, number>).reduce((a, n) => a + n, 0)).toBe(3)
    for (const v of [null, 5, { mine: { t: 'x', wait: 1, n: 0 } }, { mine: { t: 0, wait: 1e9, n: 2.5 } }, { gold: { t: 0, wait: 3, n: 0 } }]) { const q = again({ ...s, income: v }); expect(Object.keys(q.income).every((k) => SOURCES[k] && q.income[k].wait <= most), JSON.stringify(v)).toBe(true); income(q) }
  })

  it('the pump gives water, but only in a strong house', () => {
    const s = s0()
    s.time = 9999
    expect([income(s), s.income]).toEqual([{}, {}])
    s.home.grade = 1
    income(s)
    s.time += SOURCES.pump.every
    expect([income(s), inv.sumOf(s.chest, 'water')]).toEqual([{ pump: { water: 1 } }, 1])
    // A few bottles are enough, then it rests until he has drunk some.
    for (let i = 0; i < 20; i++) { s.time += SOURCES.pump.every; income(s) }
    expect([inv.sumOf(s.chest, 'water'), s.income.pump.wait]).toEqual([4, SOURCES.pump.most])
    inv.take(s, 'water', 2)
    expect(income(s)).toEqual({ pump: { water: 1 } })
  })

  it('everybody at home makes one small thing now and then, right onto the shelves', () => {
    const s = s0({ folk: { ...home('gunsmith'), ...home('carpenter') } }), [a, b] = [FOLK.gunsmith.gifts, FOLK.carpenter.gifts]
    expect(presents(s)).toEqual([['gunsmith', ...a[0]], ['carpenter', ...b[0]]])
    expect([inv.sumOf(s.chest, a[0][0]), inv.sumOf(s.chest, b[0][0]), presents(s)]).toEqual([a[0][1], b[0][1], []])
    s.time += FOLK.carpenter.pause
    expect(presents(s)).toEqual([['carpenter', ...b[1]]])
    s.time += FOLK.gunsmith.pause
    expect(presents(s)).toEqual([['gunsmith', ...a[1]], ['carpenter', ...b[2]]])
    s.zone = 1
    s.time += FOLK.gunsmith.pause
    expect(presents(s)).toEqual([])
    s.zone = 0
    // Nothing is lost where there is no room for it.
    s.chest = Array(15).fill(null).map(() => ({ k: 'cloth', n: 20 }))
    expect(presents(s)).toEqual([])
    s.chest.fill(null)
    expect(presents(s)).toHaveLength(2)
  })
})

describe('Sever games from before the village', () => {
  it('are told once that somebody can be found', () => {
    const s = game({ count: { 'open:chest': 1 } }) as any
    delete s.home
    delete s.income
    const now = again(s)
    expect([now.news, now.home, now.income]).toEqual([{ folk: true }, { t: 'house', grade: 0 }, {}])
    delete now.news
    expect(again(now).news).toBeUndefined()
    // Who has not even seen his house learns of it in the course of the story.
    expect(again({ ...s, count: {} }).news).toBeUndefined()
  })
})

describe('Sever titanium', () => {
  it('takes its whole time to grow again, while of other veins some are back by luck', () => {
    const s = game({ zone: 2 }) as any
    for (let i = 0; i < 60; i++) { s.time += 1.37; inv.gone(s, '2:' + i, true, i < 30) }
    inv.regrow(s, 2)
    const left = Object.keys(s.taken).map((k) => +k.slice(2))
    expect(left.filter((i) => i < 30)).toHaveLength(30)
    expect(left.filter((i) => i >= 30).length).toBeLessThan(27)
    s.time += 800
    inv.regrow(s, 2)
    expect(s.taken).toEqual({})
  })
})
