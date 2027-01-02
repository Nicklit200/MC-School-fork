import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { ROADS } from '../../sever/roads.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { LEVELS, BUILDS, FIXES, FROM, GRADES, ITEMS, NODES, madeAt, RECIPES, SKILLS, STEPS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { produce, room } from '../../sever/stock.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// Roads nobody waits on any more.
const freed = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, { dead: ROADS[id].groups.flatMap((g: any) => Array.from({ length: g.n }, (_, i) => g.id + (i + 1))) }]))

describe('Sever inventory', () => {
  it('keeps the pack closed until a backpack is worn', () => {
    const s = inv.fresh()
    expect(inv.slotCount(s)).toBe(inv.POCKETS)
    expect(inv.give(s, 'log', 20 * inv.POCKETS + 5)).toBe(5)
    s.gear.back = inv.make('pack')
    expect(inv.give(s, 'log', 5)).toBe(0)
    expect(inv.unequip(s, 'back')).toBe(false)
  })

  it('stacks, swaps and splits without losing items', () => {
    const s = inv.fresh()
    inv.give(s, 'stone', 18)
    s.bag[1] = inv.make('stone', 7)
    inv.shift(s.bag, 1, s.bag, 0)
    expect([s.bag[0].n, s.bag[1].n]).toEqual([20, 5])
    inv.split(s.bag, inv.slotCount(s), 0)
    expect(inv.sumOf(s.bag, 'stone')).toBe(25)
  })

  it('requires tools for trees, boulders and ore, and tools break', () => {
    expect([NODES.tree.tool, NODES.rock.tool, NODES.ore.tool]).toEqual(['axe', 'pick', 'pick'])
    const s = inv.fresh()
    expect(inv.findTool(s, 'axe')).toBeNull()
    inv.give(s, 'axe')
    const axe = inv.findTool(s, 'axe')
    axe.w = 1
    expect(inv.wearOut(s, axe)).toBe(true)
    expect(inv.findTool(s, 'axe')).toBeNull()
  })

  it('takes nothing when the cost is not covered', () => {
    const s = inv.fresh()
    inv.give(s, 'log', 2)
    expect(inv.take(s, 'log', 3)).toBe(false)
    expect(inv.count(s, 'log')).toBe(2)
  })

  it('only references items that exist', () => {
    for (const { cost } of [...Object.values(RECIPES), ...Object.values(BUILDS)] as { cost: object }[])
      for (const k of Object.keys(cost)) expect(ITEMS[k], k).toBeTruthy()
    for (const k of Object.keys(RECIPES)) expect(ITEMS[k], k).toBeTruthy()
  })

  it('can finish every campaign step', () => {
    const s = inv.fresh()
    for (const step of STEPS) {
      // Whoever comes home with somebody has him at home and free at once.
      if (inv.current(s) !== step) continue
      if (!step.tasks[0].key.startsWith('with:')) expect(inv.advance(s)).toBe(false)
      for (const task of step.tasks) {
        if (task.key === 'clear:bor') s.roads = freed('bor')
        if (task.key.startsWith('own:')) inv.give(s, task.key.slice(4), task.n)
        // Small parts of the motorcycle, whichever they are.
        if (task.key.startsWith('bits:')) (s as any).chest.push({ k: 'gasket', n: task.n })
        // The frame counts where it stands, on the stand at home, see rig.js.
        if (task.key.startsWith('rig:')) (s as any).rig = { bike: { [task.key.slice(4)]: task.n } }
        // The first human being is no number: he is there, or he is not.
        if (task.key.startsWith('with:')) s.folk = { carpenter: { x: 0, z: 0, t: 0 }, ...(task.key === 'with:mechanic' ? { mechanic: { x: 0, z: 0, t: 0 } } : {}) } as any
        if (task.key === 'with:order') s.count['once:order'] = 1
        inv.note(s, task.key, task.n)
      }
      expect(inv.advance(s), step.tasks[0].key).toBe(true)
    }
    expect(inv.current(s)).toBeNull()
  })

  it('loses the whole backpack when he dies out there, and nothing when it happens at home', () => {
    const s = inv.fresh()
    s.gear.weapon = inv.make('bat') as never
    s.gear.quick = inv.make('bandage', 3) as never
    const fill = () => { s.bag.fill(null); inv.give(s, 'chip', 2); inv.give(s, 'axe'); inv.give(s, 'log', 10) }, gear = JSON.stringify(s.gear)
    fill()
    s.zone = 1
    expect(inv.afterDeath(s).sort()).toEqual([['axe', 1], ['chip', 2], ['log', 10]])
    // What he has in his hands and on himself stays.
    expect([s.bag.filter(Boolean), JSON.stringify(s.gear)]).toEqual([[], gear])
    // In the fog between two places it is the same, also when he had set out from home.
    fill()
    s.zone = 0
    expect([inv.afterDeath(s, true).length, s.bag.filter(Boolean)]).toEqual([3, []])
    fill()
    expect([inv.afterDeath(s), inv.sumOf(s.bag, 'chip'), inv.sumOf(s.bag, 'log'), !!inv.findTool(s, 'axe')]).toEqual([[], 2, 10, true])
  })

  it('makes every item reachable from raw things found in the world', () => {
    const have = new Set(Object.keys(FROM).filter(k => !RECIPES[k]))
    for (const k of ['truck', 'rag', 'bat']) if (ITEMS[k]) have.add(k)
    for (let i = 0; i < 12; i++)
      for (const [k, r] of Object.entries(RECIPES) as [string, { cost: object }][])
        if (Object.keys(r.cost).every(c => have.has(c))) have.add(k)
    for (const k of Object.keys(RECIPES)) expect(have.has(k), k).toBe(true)
    for (const b of Object.values(BUILDS) as { cost: object }[]) for (const k of Object.keys(b.cost)) expect(have.has(k), k).toBe(true)
  })

  it('cuts the board that belongs to the log, and melts the ore at once', () => {
    const s = inv.fresh()
    s.count['open:chest'] = 1
    s.built.push({ t: 'saw' } as never, { t: 'furnace' } as never)
    for (const [log, n, board] of [['log', 1, 'plank'], ['birchlog', 1, 'birchplank'], ['oaklog', 2, 'oakplank'], ['maplelog', 2, 'mapleplank']] as const) {
      expect(RECIPES[board]).toEqual({ cost: { [log]: n }, at: 'saw' })
      s.bag[0] = { k: log, n: 3 * n } as never
      expect([produce(s, board, 3), inv.count(s, log), inv.sumOf(s.chest, board)], board).toEqual([{ n: 3, hand: false }, 0, 3])
    }
    // Nothing works on its own and nothing has to be waited for: a recipe is only a price and a place. Only the things of a
    // settlement say that somebody has to make them for him, see works.js.
    for (const [k, r] of Object.entries(RECIPES) as [string, any][]) expect(Object.keys(r).filter((v) => !['cost', 'at', 'also', 'n', 'lvl', 'who'].includes(v)), k).toEqual(r.order ? ['order'] : [])
    inv.give(s, 'iron', 4)
    inv.give(s, 'log', 2)
    expect([produce(s, 'ingot', 5), inv.count(s, 'iron'), inv.count(s, 'log')]).toEqual([{ n: 2, hand: false }, 0, 0])
    expect(JSON.stringify(s.built)).toBe('[{"t":"saw"},{"t":"furnace"}]')
  })

  it('opens station levels with a specialist and then a blueprint', () => {
    const s = Object.assign(inv.fresh(), { cast: { cell: 'gunsmith' } }), b: any = { t: 'gunbench' }
    expect(inv.errand(s)).toBeNull()
    s.built.push(b, { t: 'bench' } as never)
    s.roads = { bor: { v: 1, been: true, dead: ROADS.bor.groups.flatMap((g: any) => Array.from({ length: g.n }, (_, i) => g.id + (i + 1))) } } as any
    // He has given his first order already: nobody has to be told about that any more, see works.js.
    Object.assign(s.count, { 'zone:3': 1, 'once:order': 1 })
    expect([inv.levelOf(s, 'gunbench'), inv.errand(s)?.id]).toEqual([1, 'find'])
    expect([inv.staffed(s, RECIPES.pistol), inv.staffed(s, RECIPES.smg)]).toEqual([true, false])
    s.chest = Object.keys({ ...LEVELS.gunbench[0].cost, ...LEVELS.gunbench[1].cost }).map((k) => ({ k, n: 20 }))
    // Materials alone are not enough.
    expect(inv.raise(s, b)).toBe(false)
    s.follow = { k: 'gunsmith', hp: 100 } as any
    expect(inv.errand(s)?.id).toBe('lead')
    inv.afterDeath(s)
    expect(inv.errand(s)?.id).toBe('find')
    s.folk = { gunsmith: { x: 0, z: 0, t: 0 } } as any
    expect(inv.raise(s, b)).toBe(true)
    expect([inv.levelOf(s, 'gunbench'), inv.count(s, 'plastic'), inv.staffed(s, RECIPES.smg), inv.staffed(s, RECIPES.minigun)]).toEqual([2, 16, true, false])
    s.count['craft:smg'] = 1
    // Then the blueprints, one after the other, and whatever he can make now he wants to see made.
    const wish = () => [inv.errand(s)?.id, inv.errand(s)?.goal]
    expect(wish()).toEqual(['print', 'print:shotgun'])
    s.plans = { shotgun: 1, crossbow: 1, rifle: 1, smg: 1 } as any
    expect(wish()).toEqual(['arm', 'craft:shotgun'])
    Object.assign(s.count, { 'craft:shotgun': 1, 'craft:crossbow': 1, 'craft:rifle': 1 })
    expect(wish()).toEqual(['print', 'print:minigun'])
    s.plans = { ...s.plans, minigun: 1 } as any
    expect(wish()).toEqual(['up3', 'up:gunbench'])
    expect([inv.raise(s, b), inv.raise(s, b), inv.levelOf(s, 'gunbench')]).toEqual([true, false, 3])
    expect(wish()).toEqual(['mini', 'craft:minigun'])
    s.count['craft:minigun'] = 1
    expect(inv.errand(s)).toBeNull()
  })

  it('lets saves from before the survivors join', () => {
    const { folk, follow, plans, parts, track, cast, ...old } = inv.fresh()
    const s = inv.restore(JSON.stringify({ ...old, built: [{ t: 'gunbench', x: 1, z: 1, rot: 0 }] }), null)
    // What his bench could make until now he still can.
    expect([s.folk, s.follow, s.plans, inv.levelOf(s, 'gunbench')]).toEqual([{}, null, { shotgun: 1, rifle: 1 }, 1])
  })

  it('tells an old game once what has become of the pickup in the yard, and a new one nothing', () => {
    const { autos, ...old } = inv.fresh()
    expect(autos).toBe(1)
    const s = inv.restore(JSON.stringify({ ...old, trips: 3 }), null)
    expect([s.news?.car, s.autos]).toEqual([true, 1])
    expect(inv.restore(JSON.stringify({ ...inv.fresh(), trips: 3 }), null).news?.car).toBeUndefined()
    expect(inv.restore(JSON.stringify(old), null).news?.car, 'he has never been away').toBeUndefined()
  })

  it('keeps what an older furnace was melting', () => {
    const old = { ...inv.fresh(), built: [{ t: 'furnace', x: 0, z: 0, rot: 0, line: [{ k: 'ingot', n: 1, left: 0 }, { k: 'ingot', n: 1, left: 5 }, { k: 'steel', n: 1, left: 14 }] }] }
    const s = inv.restore(JSON.stringify(old), null)
    expect([inv.sumOf(s.chest, 'ingot'), inv.sumOf(s.chest, 'steel'), s.built[0], s.count['craft:ingot']]).toEqual([2, 1, { t: 'furnace', x: 0, z: 0, rot: 0 }, 2])
    expect(JSON.stringify(inv.restore(JSON.stringify(s), null))).toBe(JSON.stringify(s))
  })

  it('upgrades and repairs walls only for the full price', () => {
    const s = inv.fresh(), wall = { t: 'loop', grade: 0, hp: 10 }
    expect(inv.upgrade(s, wall)).toBe(false)
    expect(inv.repair(s, wall)).toBe(false)
    inv.give(s, 'log', 1)
    expect(inv.repair(s, wall)).toBe(true)
    expect(wall.hp).toBe(GRADES[0].hp)
    inv.give(s, 'stone', 4)
    expect(inv.upgrade(s, wall)).toBe(true)
    expect([wall.grade, wall.hp, inv.count(s, 'stone')]).toEqual([1, GRADES[1].hp, 0])
  })

  it('takes one shot at a time from the gun in his hand, after the last one it has jammed, and only a home made one is gone', () => {
    const s = inv.fresh()
    expect(inv.spend(s)).toBe(false)
    s.gear.gun = { ...inv.make('pistol'), w: 2 }
    expect([inv.spend(s), s.gear.gun?.w]).toEqual([false, 1])
    expect([inv.spend(s), s.gear.gun]).toEqual([true, { k: 'pistol', n: 1, w: 0 }])
    s.gear.gun = { ...inv.make('zipgun'), w: 1 }
    expect([inv.spend(s), s.gear.gun]).toEqual([true, null])
  })

  it('carries a save from before the furnace into the new story', () => {
    const old = { v: 2, look: {}, step: 8, xp: 420, count: {}, base: {}, bag: inv.fresh().bag, gear: { weapon: { k: 'bat', n: 1, w: 20 } }, built: [{ t: 'wall', x: 1, z: 1, rot: 0, hp: 5 }] }
    const s = inv.restore(JSON.stringify(old), null)
    expect([s.step, inv.level(s).l, s.gear.weapon.k, s.gear.gun, s.built.length, inv.sumOf(s.chest, 'log')]).toEqual([8, 4, 'bat', null, 0, 3])
    const late = inv.restore(JSON.stringify({ ...old, step: 23, won: true }), null)
    // The story has gone on since then: how it ends he has still to read.
    expect([STEPS[late.step].tasks[0].key, late.count['told:end']]).toEqual(['get:coal', undefined])
    expect(inv.restore(JSON.stringify(s), null).step).toBe(8)
  })

  it('puts every game from before the field aside, once', () => {
    expect(inv.outdated(JSON.stringify({ v: 2, story: 2, step: 20 }))).toBe(true)
    expect(inv.outdated(JSON.stringify({ v: 2, step: 3 }))).toBe(true)
    expect(inv.outdated(JSON.stringify(inv.fresh()))).toBe(false)
    // Once more, on his own word, when the game got its lonely beginning.
    const { begun, ...last } = inv.fresh() as any
    expect([begun, inv.outdated(JSON.stringify(last)), inv.outdated(JSON.stringify({ ...last, begun: 1 }))]).toEqual([2, true, true])
    for (const raw of [null, '', '{', 'null']) expect(inv.outdated(raw)).toBe(false)
    // The copy can still be read: the steps that came in between are counted.
    const at = (step: number) => STEPS[inv.restore(JSON.stringify({ ...inv.fresh(), story: 2, step }), null).step].tasks[0].key
    expect([11, 12, 13, 15].map(at)).toEqual(['cut:rock', 'zone:1', 'kill:deer', 'craft:spear'])
  })

  it('takes only what he holds on the road: the knife has a place of its own, gun and medicine lie in his hands', () => {
    const s = inv.fresh()
    s.bag[0] = inv.make('pistol'); s.bag[2] = inv.make('knife'); s.bag[3] = { k: 'med', n: 2 }
    for (const i of [0, 2, 3]) expect(inv.equip(s, s.bag, i)).toBe(true)
    expect([s.gear.gun.k, s.gear.gun.w, s.gear.knife.k, s.gear.weapon.k, s.gear.quick]).toEqual(['pistol', ITEMS.pistol.wear, 'knife', 'med', null])
    // One knife is enough, also when it hangs on the belt.
    expect(inv.hasOne(s, 'knife')).toBe(true)
    // A game from before the belt gets one.
    const { knife: _, ...gear } = s.gear
    expect(inv.restore(JSON.stringify({ ...s, gear }), null).gear.knife).toBeNull()
  })

  it('leads over the field with a knife and to the pistol behind it', () => {
    const keys = STEPS.map((step: any) => step.tasks.map((t: any) => t.key)).flat(), i = keys.indexOf('zone:1')
    expect(keys.slice(i - 1, i + 2)).toEqual(['craft:knife', 'zone:1', 'once:gate'])
    expect(inv.fresh().gift.filter(Boolean)).toEqual([{ k: 'pistol', n: 1, w: inv.GIFT }])
  })

  it('asks to clear the first road before the quarry, also in a game that has begun', () => {
    const key = (i: number) => STEPS[i].tasks[0].key, clear = STEPS.findIndex((v: any) => v.tasks[0].key === 'clear:bor')
    expect([key(clear - 1), key(clear), key(clear + 1)]).toEqual(['kill:1', 'clear:bor', 'get:iron'])
    const s = inv.fresh(), task = STEPS[clear].tasks[0]
    expect(inv.progress(s, task)).toBe(0)
    s.roads = { bor: { dead: ['fence1', 'hay2', 'logs3'] } }
    expect(inv.progress(s, task)).toBe(3)
    s.roads = freed('bor')
    expect(inv.progress(s, task)).toBe(task.n)
    // Nobody is thrown back, nobody has to begin again, and nobody jumps over a task.
    const at = (step: number) => { const r = inv.restore(JSON.stringify({ ...inv.fresh(), story: 3, cleared: undefined, parts: undefined, step }), null); expect([r.story, r.cleared]).toEqual([3, 1]); return key(r.step) ?? 'end' }
    expect([12, 18, 19, 24].map(at)).toEqual(['craft:knife', 'kill:1', 'get:iron', 'craft:crowbar'])
    expect(inv.outdated(JSON.stringify({ v: 2, story: 3, begun: 2, step: 20 }))).toBe(false)
    // Loaded once more it stays where it is.
    const now = inv.restore(JSON.stringify({ ...inv.fresh(), story: 3, cleared: undefined, parts: undefined, step: 24 }), null)
    expect(inv.restore(JSON.stringify(now), null).step).toBe(now.step)
  })

  it('counts what he gathered before the lesson came, so an empty yard is no dead end', () => {
    const s = inv.fresh(), step = (key: string) => STEPS.findIndex((v: any) => v.tasks.some((t: any) => t.key === key))
    for (const [k, n] of [['berry', 3], ['stone', 3], ['log', 3], ['fiber', 4]] as const) inv.note(s, 'get:' + k, n)
    for (const key of ['get:berry', 'get:stone']) {
      s.step = step(key)
      s.base = { ...s.count }
      expect(STEPS[s.step].tasks.every((t: any) => inv.progress(s, t) === t.n), key).toBe(true)
    }
    // Killing the first ones of the forest still counts from the moment the task is given.
    inv.note(s, 'kill:1', 6)
    s.step = step('kill:1')
    s.base = { ...s.count }
    expect(inv.progress(s, STEPS[s.step].tasks[0])).toBe(0)
  })

  it('asks for more experience with every level and takes no level away from a game that has begun', () => {
    const need = Array.from({ length: 100 }, (_, i) => inv.needOf(i + 1))
    expect([need[0], need[4], need[9], need[19]]).toEqual([80, 300, 800, 2550])
    // Not only more every time, the steps themselves grow.
    for (let i = 2; i < 100; i++) expect(need[i] - need[i - 1]).toBeGreaterThan(need[i - 1] - need[i - 2])
    const once = (xp: number) => { let l = 1, n = 80; while (xp >= n && l < 100) { xp -= n; l++; n += 35 } return { l, part: Math.min(1, xp / n) } }
    for (const xp of [0, 79, 80, 700, 1295, 5000, 50000, 1e9]) {
      const { pace: _, ...old } = { ...inv.fresh(), xp }, s = inv.restore(JSON.stringify(old), null), now = inv.level(s)
      expect(now.l, xp + ' experience').toBe(once(xp).l)
      expect(Math.abs(now.xp / now.need - once(xp).part)).toBeLessThan(0.02)
      // Only once: the next start leaves it alone.
      expect(inv.restore(JSON.stringify(s), null).xp).toBe(s.xp)
    }
  })

  it('gives one point per level: five cheap ranks, five dear ones, and nobody gets all ten skills', () => {
    const s = inv.fresh(), all = Object.keys(SKILLS)
    expect(all).toEqual(['gather', 'smith', 'legs', 'roll', 'hands', 'shoot', 'stamina', 'melee', 'health', 'lock'])
    expect([inv.level(s).l, inv.points(s), inv.maxHp(s)]).toEqual([1, 1, 100])
    // Nothing has to be learnt before something else.
    for (const k of all) expect(inv.canLearn(s, k), k).toBe(true)
    expect([inv.learn(s, 'wood'), inv.learn(s, 'shoot'), inv.learn(s, 'melee')]).toEqual([false, true, false])
    s.skills = {}
    let xp = 0
    for (let l = 1; l < 90; l++) xp += inv.needOf(l)
    s.xp = xp
    expect([inv.level(s).l, inv.points(s)]).toEqual([90, 90])
    const paid: number[] = []
    while (inv.canLearn(s, 'melee')) { const before = inv.points(s); inv.learn(s, 'melee'); paid.push(before - inv.points(s)) }
    expect(paid).toEqual([1, 1, 1, 1, 1, 2, 2, 2, 2, 2])
    for (const k of ['health', 'stamina', 'smith', 'legs', 'shoot']) while (inv.rank(s, k) < 10) expect(inv.learn(s, k), k).toBe(true)
    expect([inv.points(s), inv.spent(s), inv.maxHp(s)]).toEqual([0, 90, 137])
    expect(inv.learn(s, 'lock')).toBe(false)
    s.gear.back = inv.make('armypack')
    expect(inv.slotCount(s)).toBe(s.bag.length)
    // One point is not enough for a dear rank.
    s.skills = Object.fromEntries(all.map((k) => [k, 5]))
    s.xp = 0
    for (let l = 1; l < 51; l++) s.xp += inv.needOf(l)
    expect([inv.points(s), all.some((k) => inv.canLearn(s, k))]).toEqual([1, false])
  })

  it('gives one row for the first backpack, two for the next and four for the best', () => {
    const s = inv.fresh(), rows = (k: string) => { s.gear.back = inv.make(k); return (inv.slotCount(s) - inv.POCKETS) / inv.ROW }
    expect(['pack', 'bigpack', 'armypack'].map(rows)).toEqual([1, 2, 4])
  })

  it('takes nothing away when the backpacks get smaller: what does not fit lies at home', () => {
    // As a game was left in the wood before: a full backpack with fifteen places, and shelves that are nearly full.
    const s = inv.fresh(), names = Object.keys(ITEMS).filter((k) => (ITEMS[k].max || 1) > 1).slice(0, 25)
    Object.assign(s, { zone: 1, bag: Array(40).fill(null) })
    s.gear.back = inv.make('pack')
    names.forEach((k, i) => { s.bag[i] = { k, n: 1 } })
    const all = (v: any) => { const m: Record<string, number> = {}; for (const o of [...v.bag, ...v.chest]) if (o) m[o.k] = (m[o.k] || 0) + o.n; return m }, before = all(s)
    const again = inv.restore(JSON.stringify(s), null)
    expect(all(again)).toEqual(before)
    expect(again.bag.slice(inv.slotCount(again)).some(Boolean)).toBe(false)
    expect(again.news.pack).toBe(true)
    // Said once, and nothing more moves.
    delete again.news
    const third = inv.restore(JSON.stringify(again), null)
    expect([third.news?.pack, all(third)]).toEqual([undefined, before])
  })

  it('carries more in the best backpack and does not swallow the lower rows', () => {
    const s = inv.fresh()
    s.gear.back = inv.make('armypack')
    expect(inv.slotCount(s)).toBe(inv.POCKETS + inv.BIGPACK)
    s.bag[0] = inv.make('pack')
    s.bag[inv.POCKETS + inv.PACK] = { k: 'log', n: 3 }
    expect(inv.equip(s, s.bag, 0)).toBe(false)
    s.bag[inv.POCKETS + inv.PACK] = null
    expect(inv.equip(s, s.bag, 0)).toBe(true)
    expect(inv.slotCount(s)).toBe(inv.POCKETS + inv.PACK)
  })

  it('protects well in full armour, but never completely', () => {
    const s = inv.fresh()
    for (const [slot, k] of [['head', 'helmet'], ['body', 'armor'], ['legs', 'pads'], ['feet', 'berets']]) s.gear[slot] = inv.make(k)
    expect(inv.defence(s)).toBe(70)
  })

  it('leads to the crowbar, the saw and the training for heavy doors', () => {
    const s = inv.fresh(), task = () => inv.errands(s).find((e: { line: string }) => e.line === 'town'), line = () => task()?.id
    expect(line()).toBeUndefined()
    s.built.push({ t: 'furnace' })
    // No closed door can be reached yet.
    expect(line()).toBeUndefined()
    s.roads = freed('bor', 'quarry')
    expect(line()).toBeUndefined()
    s.built.push({ t: 'bike' })
    // Doors are found on the farm, and only an engine gets that far.
    s.roads = freed('bor', 'quarry', 'depot')
    expect(line()).toBeUndefined()
    s.built.push({ t: 'moto' })
    expect(line()).toBe('crowbar')
    inv.give(s, 'crowbar')
    // As long as the town is closed, a door of the farm will do.
    expect([line(), task().goal, task().text]).toEqual(['pry', 'door:4', 'Вскрыть ломом дверь на ферме'])
    s.roads = freed('bor', 'quarry', 'depot', 'farm')
    expect([line(), task().goal]).toEqual(['pry', 'door:5'])
    s.count.pry = 1
    expect(line()).toBe('cutter')
    inv.give(s, 'cutter')
    expect(line()).toBe('train')
    s.skills.lock = 3
    expect(line()).toBe('saw')
    s.count.saw = 1
    expect(line()).toBeUndefined()
  })

  it('mends tools and blades at rank three, clothes and armour at once, a gun never', () => {
    const s = inv.fresh(), axe = { k: 'axe', n: 1, w: 3 }, gun = { k: 'pistol', n: 1, w: 3 }
    for (const k of Object.keys(FIXES)) expect([ITEMS[k].wear > 0, ITEMS[k].def ? 'clothes' : ITEMS[k].slot], k).toEqual([true, ITEMS[k].def ? 'clothes' : k === 'armyknife' ? 'knife' : 'weapon'])
    for (const k of ['log', 'stone', 'steel']) inv.give(s, k, 1)
    s.skills.smith = 2
    expect(inv.mend(s, axe)).toBe(false)
    s.skills.smith = 3
    expect([inv.mend(s, axe), axe.w, inv.count(s, 'log')]).toEqual([true, ITEMS.axe.wear, 0])
    s.skills.smith = 10
    expect([inv.canMend(s, gun), inv.mend(s, gun)]).toEqual([false, false])
  })

  it('starts the base with a handmade bench that makes the other stations', () => {
    for (const k of ['bench', 'smallbox']) expect(madeAt(k)).toBe('items')
    for (const k of ['furnace', 'saw', 'gunbench', 'loom', 'bat']) expect(madeAt(k)).toBe('bench')
    // What he wears comes from the loom.
    for (const k of ['cap', 'jacket', 'jeans', 'boots', 'vest', 'armor', 'bigpack', 'med']) expect(madeAt(k)).toBe('loom')
    // What is of iron through and through is forged where the fire is.
    for (const k of ['machete', 'crowbar', 'sledge', 'wrench', 'helmet']) expect(madeAt(k)).toBe('furnace')
    for (const k of ['wall', 'loop', 'gate', 'floor', 'box']) expect(madeAt(k)).toBe('build')
    // Nothing the bench or the first furnace needs may come out of a furnace.
    for (const k of ['bench', 'saw', 'furnace']) for (const i of Object.keys(BUILDS[k].cost)) expect(RECIPES[i]?.at, i).toBeUndefined()
    for (const k of Object.keys(BUILDS)) expect(RECIPES[k], k).toBeUndefined()
  })

  it('lets the hero make a small shelf by hand: ten more places in the storehouse', () => {
    const s = inv.fresh(), b = BUILDS.smallbox
    expect([b.hand, b.at, b.cells, b.shelf]).toEqual([true, undefined, 10, true])
    expect(b.cells).toBeLessThan(BUILDS.box.cells)
    // A few logs, and at most what lies on the old shelf from the beginning.
    inv.give(s, 'log', b.cost.log)
    expect(inv.missing(s, b.cost)).toEqual([])
    const before = room(s)
    s.built.push({ t: 'smallbox', x: 0, z: 0, rot: 0 } as never)
    expect(room(s)).toBe(before + 10)
  })

  it('speaks of shelves at home, and nowhere of loading or waiting', () => {
    const words = [...Object.values(BUILDS).flatMap((b: any) => [b.name, b.note]), ...Object.values(ITEMS).map((i: any) => i.note), ...STEPS.flatMap((v: any) => [v.say || '', ...v.tasks.map((t: any) => t.text)])]
    for (const t of words) expect(t).not.toMatch(/загруз|положите|подожд|дождит|станки справятся|жарится сам|[–—]/i)
    // Boxes are what others have left behind. At home there are none.
    for (const b of Object.values(BUILDS) as any[]) expect(b.name + b.note).not.toMatch(/ящик|шкаф/i)
  })

  it('moves loot from a first edition save and survives damaged data', () => {
    const s = inv.restore(null, JSON.stringify({ xp: 300, inv: { tree: 30 }, built: [{ t: 'bench' }] }))
    expect(s.xp).toBe(300)
    expect(inv.sumOf(s.chest, 'log')).toBe(36)
    expect(inv.restore('{broken', null).step).toBe(0)
  })
})
