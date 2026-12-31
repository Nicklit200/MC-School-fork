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
import { BUILDS, FOLK, HEARTY, ITEMS, LEVELS, ORES, RECIPES, SPOT, STEPS, STURDY } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { handOver } from '../../sever/power.js'
// @ts-ignore: plain JS game module
import { ROADS } from '../../sever/roads.js'
// @ts-ignore: plain JS game module
import * as siege from '../../sever/siege.js'

// The rules of the village: who can be found, what he opens, what the strong house and the mine bring by themselves.
const freed = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, { v: 1, been: true, dead: ROADS[id].groups.flatMap((g: any) => Array.from({ length: g.n }, (_, i) => g.id + (i + 1))) }]))
const home = (k: string) => ({ [k]: { x: 0, z: 0, t: 0 } })
const rich = (s: any, cost: Record<string, number>) => { s.count['open:chest'] = 1; for (const [k, n] of Object.entries(cost)) { let rest = n; while ((rest = stock.stow(s, k, rest)) > 0) s.built.push({ t: 'wardrobe', x: 0, z: 0, rot: 0 }) } }
const game = (more: object = {}) => Object.assign(inv.fresh(), more) as any
const again = (s: any) => inv.restore(JSON.stringify(s), null) as any
// Everybody in his old place: the carpenter in the lodge, the smelter in the adit, the gunsmith in the cage.
const FIRST = Object.fromEntries(Object.entries(SPOT).map(([p, v]: any) => [p, v.first])) as Record<string, string>

describe('Sever people', () => {
  it('have everything that is asked of them: a name, words for every step, a station, and things to give', () => {
    for (const [k, p] of Object.entries(FOLK) as [string, any][]) {
      const t = people.TALK[k]
      expect([p.name, p.job, p.title, p.line, p.home.length].every(Boolean), k).toBe(true)
      // The beds of the farmer have no levels: everybody else makes his station better.
      expect(BUILDS[p.at] && (LEVELS[p.at] ? LEVELS[p.at][0].who : 'farmer'), k).toBe(k)
      expect([t.tent, t.who, t.gives, t.bench, k === 'farmer' ? t.sow : t.up2, t.last, t.gifts['']].every((v) => typeof v === 'string' && v.length > 3), k).toBe(true)
      for (const [i, n] of [...p.gifts, ...(p.brings || [])]) expect([!!ITEMS[i], n > 0], k + i).toEqual([true, true])
      // What he gives away is a used one of what he can make later.
      expect([ITEMS[p.own[0]].wear > p.own[1], ['weapon', 'gun'].includes(ITEMS[p.own[0]].slot)], k).toEqual([true, true])
      // Nobody speaks with a long dash.
      expect(JSON.stringify([p, t]), k).not.toMatch(/[\u2013\u2014]/)
    }
    expect(new Set([...Object.values(FOLK).map((p: any) => p.line), ...Object.keys(SPOT)]).size).toBe(Object.keys(FOLK).length + Object.keys(SPOT).length)
  })

  it('are nobody as long as they are out there: no name and no trade in anything that is said about the places', () => {
    const names = Object.values(FOLK).flatMap((p: any) => [p.name.toLowerCase().slice(0, 4), p.job === 'фермер' ? p.job : p.job.slice(0, -1)])
    for (const [p, v] of Object.entries(SPOT) as [string, any][]) {
      const t = people.WORDS[p]
      expect(t.call.map((q: string) => typeof q), p).toEqual(['string', 'string'])
      // The lodge is won and not worked open, and in the combine somebody works at the engine: they have other words.
      const own = p === 'shop' ? [t.hail, ...t.see, t.gone, t.yard, t.push, t.back, t.dead, t.silent, t.early, t.bare, t.open, t.busy, ...t.amid, ...Object.values(t.task)] : p === 'lodge' ? [t.win, t.won, t.need, t.wait, t.hail, t.last, ...t.amid] : p === 'cab' ? [t.win, t.won, t.again, t.need, t.wait, t.hail, t.last, t.wheat, t.go, t.end, t.busy, t.held, t.news, ...t.stuck, ...t.amid] : [t.open, t.busy]
      expect([...own, t.enter, t.smell, t.afar, ...t.door].every((q) => typeof q === 'string' && q.length > 3), p).toBe(true)
      expect(t.door, p).toHaveLength(3)
      if (v.tool.length) expect(t.need, p).toMatch(/нуж/)
      const all = JSON.stringify([v.title, v.text, t]).toLowerCase()
      for (const n of names) expect(all.includes(n), p + ' ' + n).toBe(false)
      expect(all, p).not.toMatch(/[\u2013\u2014]/)
    }
    const s = game({ cast: FIRST, step: 99, follow: { k: 'carpenter', hp: 100 } })
    expect([people.nameOf(s, 'carpenter'), people.line(s, 'carpenter').title]).toEqual(['Незнакомец', 'Незнакомец'])
    s.folk = { carpenter: { x: 0, z: 0, t: 0, raw: 1 } }
    s.follow = null
    // He has a tent already, but has not told who he is.
    expect([people.nameOf(s, 'carpenter'), people.jobOf(s, 'carpenter'), people.guest(s, 'carpenter'), people.line(s, 'carpenter').id]).toEqual(['Незнакомец', '', true, 'tent'])
    // He has said his name on the way.
    s.count['met:carpenter'] = 1
    expect([people.nameOf(s, 'carpenter'), people.line(s, 'carpenter').title]).toEqual(['Егор', 'Егор'])
    delete s.count['met:carpenter']
    delete s.folk.carpenter.raw
    expect([people.nameOf(s, 'carpenter'), people.jobOf(s, 'carpenter')]).toEqual(['Егор', 'плотник'])
  })

  it('sit somewhere else in every game, and stay there once it is drawn', () => {
    const seen: Record<string, Set<string>> = Object.fromEntries(Object.keys(SPOT).map((p) => [p, new Set<string>()]))
    // The mechanic is drawn with the others as soon as there is a fourth place, the farmer with the fifth.
    const all = Object.keys(FOLK).slice(0, Object.keys(SPOT).length)
    for (let i = 0; i < 200; i++) {
      const s = game(), cast = people.draw(s)
      expect(new Set(Object.values(cast)).size).toBe(Object.keys(SPOT).length)
      for (const p of Object.keys(SPOT)) seen[p].add(cast[p])
      s.cast = cast
      expect(people.draw(s)).toEqual(cast)
      expect(again(s).cast).toEqual(cast)
    }
    // The first one he finds, in the depot, is somebody whose work he has had to do himself until then.
    for (const p of Object.keys(SPOT)) expect([...seen[p]].sort(), p).toEqual(p === 'cell' ? ['carpenter', 'smelter'] : all.sort())
    // A game whose draw is older, but who has not heard of anybody yet, begins like a new one. Whoever has been heard of stays.
    const drawn = { lodge: 'carpenter', adit: 'smelter', cell: 'gunsmith', cab: 'mechanic', shop: 'farmer' }
    for (let i = 0; i < 20; i++) {
      const cast = people.draw(game({ cast: drawn }))
      expect([['carpenter', 'smelter'].includes(cast.cell), cast.cab, cast.shop, new Set(Object.values(cast)).size]).toEqual([true, 'mechanic', 'farmer', 5])
      for (const more of [{ count: { call: 1 } }, { count: { 'call:lodge': 1 } }, { count: { 'out:gunsmith': 1 } }, { folk: home('smelter') }, { follow: { k: 'carpenter', hp: 100 } }]) expect(people.draw(game({ cast: drawn, ...more }))).toEqual(drawn)
    }
    // Damaged ones do not matter.
    for (const cast of [{ lodge: 'nobody', moon: 'carpenter' }, { lodge: 'carpenter', adit: 'carpenter' }, null]) expect(new Set(Object.values(people.draw(game({ cast })))).size).toBe(Object.keys(SPOT).length)
  })

  it('of games from before the draw: whoever is known already is where he was said to be', () => {
    for (let i = 0; i < 40; i++) {
      // Saved, on his way, or only heard on the radio: he told his name then.
      for (const more of [{ folk: home('gunsmith') }, { follow: { k: 'gunsmith', hp: 100 } }, { count: { call: 1 } }]) {
        const cast = people.draw(game(more))
        expect(cast.cell).toBe('gunsmith')
        expect([cast.lodge, cast.adit, cast.cab, cast.shop].sort()).toEqual(['carpenter', 'farmer', 'mechanic', 'smelter'])
      }
    }
  })

  it('leave him alone in the beginning: the first one is found where only a bicycle gets him', () => {
    const s = game({ cast: { ...FIRST, lodge: 'gunsmith', cell: 'carpenter' }, step: 99 }), on = () => Object.keys(SPOT).filter((p) => people.calling(s, p)), near = () => ['lodge', 'adit'].map((p) => people.there(s, p))
    s.built.push({ t: 'saw' }, { t: 'furnace' }, { t: 'bench' })
    s.roads = freed('bor', 'quarry')
    // He may have every station: as long as he has no bicycle nobody is heard, and in the wood and in the quarry there is nobody.
    expect([on(), near()]).toEqual([[], [false, false]])
    s.built.push({ t: 'bike' })
    // Both can be reached now. The voice from the depot is told first, and the farm waits until he is out.
    expect([on(), near()]).toEqual([['cell', 'cab'], [false, false]])
    s.count.call = 1
    expect(on()).toEqual(['cell'])
    // He is on his way, he has put up his tent, he has told who he is: only then somebody makes a fire in the wood.
    s.follow = { k: 'carpenter', hp: 100 }
    expect(on()).toEqual(['cab'])
    s.follow = null
    s.folk = home('carpenter')
    s.folk.carpenter.raw = 1
    expect(near()).toEqual([false, false])
    delete s.folk.carpenter.raw
    expect([on(), near()]).toEqual([['lodge', 'cab'], [true, true]])
    // An older game has told him of the smoke: there it stays as it was.
    const old = game({ cast: FIRST, count: { 'call:lodge': 1 } })
    expect([people.calling(old, 'lodge'), people.there(old, 'lodge'), people.there(old, 'adit')]).toEqual([true, true, false])
  })

  it('make themselves heard one after the other: smoke, knocking, a voice on the radio', () => {
    const s = game({ cast: FIRST, count: { 'call:lodge': 1 } }), on = () => Object.keys(SPOT).filter((p) => people.calling(s, p))
    expect(on()).toEqual(['lodge'])
    expect(people.lines(s)).toMatchObject([{ id: 'find', line: 'lodge', spot: 'lodge', goal: 'lodge:1' }])
    s.built.push({ t: 'furnace' }, { t: 'bench' }, { t: 'bike' })
    s.roads = freed('bor')
    expect(on()).toEqual(['lodge'])
    s.follow = { k: 'carpenter', hp: 100 }
    expect(people.line(s, 'carpenter')).toMatchObject({ id: 'lead', goal: 'zone:0' })
    // Whoever is on his way comes first, whatever he follows otherwise.
    s.track = 'cell'
    expect(inv.errand(s).who).toBe('carpenter')
    inv.afterDeath(s)
    expect(on()).toEqual(['lodge'])
    s.folk = home('carpenter')
    expect(on()).toEqual(['adit', 'cell'])
    s.built = s.built.filter((b: any) => b.t !== 'bike')
    expect(on()).toEqual(['adit'])
    s.count['zone:3'] = 1
    expect(on()).toEqual(['adit', 'cell'])
  })

  it('are besieged in the lodge: how many are left is read from those who have fallen on this trip, and it stands in the list of tasks', () => {
    const early = STEPS.findIndex((v: any) => v.tasks.some((t: any) => t.key === 'craft:spear')), s = game({ cast: FIRST, step: early, zone: 1, count: { 'call:lodge': 1 } }), task = () => people.signal(s, 'lodge') as any
    const near = siege.crowd(s), later = siege.reserve(s), names = [...near, ...later].map((q: any) => q.id)
    expect([near.length >= 8, later.length >= 4, new Set(names).size, siege.size(s), siege.fallen(s)]).toEqual([true, true, names.length, names.length, 0])
    expect([near, later].map((l: any[]) => l.some((q) => q.kind === 'heavy'))).toEqual([false, false])
    expect(later[0].kind).toBe('runner')
    // Before he has seen them nobody tells him about them.
    expect([task().text, task().n]).toEqual([SPOT.lodge.text, undefined])
    s.count['once:siege'] = 1
    expect(task()).toMatchObject({ id: 'find', goal: 'lodge:1', text: people.WORDS.lodge.win, p: 0, n: names.length })
    s.dead.push('1:deer:-6:9', undefined, null, near[0].id, near[3].id, later[1].id)
    expect([siege.fallen(s), task().p, siege.reserve(s).map((q: any) => q.id), siege.vacant(s).length]).toEqual([3, 3, later.filter((_: any, i: number) => i !== 1).map((q: any) => q.id), 2])
    // At home he reads what he has to do, but no number of a trip that is over.
    s.zone = 0
    expect([task().text, task().n]).toEqual([people.WORDS.lodge.win, undefined])
    s.zone = 1
    s.dead = [...names]
    expect([task().text, task().n, siege.reserve(s)]).toEqual([people.WORDS.lodge.won, undefined, []])
    // Who has been let out once and got lost is not besieged any more: a few stand around, with names of their own.
    s.count['out:carpenter'] = 1
    const rest = siege.crowd(s, true)
    expect([task().text, rest.length >= 3 && rest.length <= 4, rest.some((q: any) => names.includes(q.id))]).toEqual(['Позвать его в поселение', true, false])
    // Past the chapter of the bicycle there are more of them, and big ones.
    const late = game({ cast: FIRST, step: STEPS.findIndex((v: any) => v.tasks[0].key === 'build:bike') + 1, zone: 1, count: { 'call:lodge': 1 } })
    expect([siege.size(late) > names.length + 2, siege.crowd(late).some((q: any) => q.kind === 'heavy'), siege.reserve(late).some((q: any) => q.kind === 'heavy')]).toEqual([true, true, true])
  })

  it('each have a way of their own, wherever they come from', () => {
    const s = game({ cast: FIRST, folk: home('carpenter') }), id = (k: string) => people.line(s, k)?.id
    expect(people.line(s, 'carpenter')).toMatchObject({ id: 'bench', goal: 'build:saw', line: 'wood', title: 'Егор', who: 'carpenter' })
    s.built.push({ t: 'saw' })
    expect(id('carpenter')).toBe('up2')
    s.built[0].grade = 1
    expect(id('carpenter')).toBe('saw')
    s.count['craft:chainsaw'] = 1
    expect(people.line(s, 'carpenter')).toMatchObject({ id: 'house', goal: 'up:house' })
    s.home.grade = 1
    expect(people.line(s, 'carpenter')).toBeNull()
    // Without his table he asks for it again.
    s.built = []
    expect(id('carpenter')).toBe('bench')
    Object.assign(s.folk, home('smelter'))
    // A miner without a mine wants a mine before anything else.
    expect(people.line(s, 'smelter')).toMatchObject({ id: 'mine', goal: 'build:mine' })
    s.built.push({ t: 'mine' })
    expect(id('smelter')).toBe('bench')
    s.built.push({ t: 'furnace' })
    expect(id('smelter')).toBe('up2')
    s.built[1].grade = 1
    expect(id('smelter')).toBe('titan')
    s.count['craft:titanbar'] = 1
    expect(id('smelter')).toBeUndefined()
  })

  it('hand over what is typical for them, whatever he holds, and nothing is lost', () => {
    for (const [k, p] of Object.entries(FOLK) as [string, any][]) {
      const [t, w] = p.own, slot = ITEMS[t].slot, s = game(), other = slot === 'gun' ? 'pistol' : 'machete'
      expect(handOver(s, t, w), k).toContain(ITEMS[t].name)
      expect(s.gear[slot], k).toMatchObject({ k: t, w })
      const q = game(), before = (q.gear[slot] = inv.make(other))
      handOver(q, t, w)
      expect([q.gear[slot].k, q.bag.filter((o: any) => o?.k === other).length, before.k], k).toEqual([t, 1, other])
    }
  })
})

describe('Sever levels', () => {
  it('make a station better for the full price, only with the one who can do it', () => {
    for (const [t, list] of Object.entries(LEVELS) as [string, any][]) {
      const s = game({ built: t === 'house' ? [] : [{ t, x: 0, z: 0, rot: 0 }] }), b = inv.built(s, t)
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
  })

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
  it('take each other\'s place, the one in his hand before all, and the saw only when nothing else is there', () => {
    const s = game()
    expect(inv.findTool(s, 'axe')).toBeNull()
    s.bag[3] = inv.make('axe')
    expect(inv.findTool(s, 'axe').k).toBe('axe')
    s.bag[2] = inv.make('chainsaw')
    expect([inv.findTool(s, 'axe').k, inv.findTool(s, 'pick')]).toEqual(['axe', null])
    s.bag[3] = null
    expect(inv.findTool(s, 'axe').k).toBe('chainsaw')
    s.bag[3] = inv.make('axe')
    s.gear.weapon = inv.make('chainsaw')
    expect(inv.findTool(s, 'axe')).toBe(s.gear.weapon)
    s.bag[1] = inv.make('pick')
    s.bag[4] = inv.make('titanpick')
    expect(inv.findTool(s, 'pick').k).toBe('titanpick')
    for (const kin of Object.values(inv.KIN) as string[][]) for (const k of kin) expect([ITEMS[k].slot, ITEMS[k].wear > 0], k).toEqual(['weapon', true])
  })
})

describe('Sever income', () => {
  const s0 = (more: object = {}) => { const s = game(more); s.count['open:chest'] = 1; s.chest.fill(null); return s }

  it('the mine brings a piece now and then right onto the shelves, and only so many wait while he is away', () => {
    const s = s0({ built: [{ t: 'mine', x: 0, z: 0, rot: 0 }], folk: { smelter: { x: 0, z: 0, t: 0 } } }), { every, most, away } = SOURCES.mine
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
    // Some of them come up before his eyes.
    expect(all()).toBe(away)
    for (n = 0; s.time < 1e6 && n < most - away; ) { s.time += every; n += all() }
    s.time += every * 9
    expect([n, all()]).toEqual([most - away, 0])
  })

  it('waits when the shelves are full, and goes on where it stopped after a new start', () => {
    const s = s0({ built: [{ t: 'mine', x: 0, z: 0, rot: 0 }], folk: { smelter: { x: 0, z: 0, t: 0 } } }), { every, most } = SOURCES.mine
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
