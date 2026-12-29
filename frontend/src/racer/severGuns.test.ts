import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as guns from '../../sever/guns.js'
// @ts-ignore: plain JS game module
import * as DATA from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { POOLS } from '../../sever/loot.js'
// @ts-ignore: plain JS game module
import { finishRun, isClear, ROADS, RUN, startRun, stepRun } from '../../sever/roads.js'
// @ts-ignore: plain JS game module
import { createWorld, lootFor } from '../../sever/world.js'
// @ts-ignore: three comes without types
import { Group } from 'three'

// The game paints some of its textures while it loads: a canvas that accepts everything is enough.
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
})

const { BUILDS, CHAPTERS, FIXES, FOES, FROM, ITEMS, LEVELS, LOOT, RECIPES, SKILLS, STEPS } = DATA
const GUNS = Object.keys(ITEMS).filter((k) => ITEMS[k].slot === 'gun'), GONE = ['ammo', 'shell', 'rounds', 'arrow', 'casing']
// Costs of a thing in raw stuff.
const raw = (k: string, n = 1, out: Record<string, number> = {}) => { const r = RECIPES[k]; if (!r) out[k] = (out[k] || 0) + n; else for (const [c, q] of Object.entries(r.cost) as [string, number][]) raw(c, (q * n) / (r.n || 1), out); return out }

describe('Sever guns without rounds', () => {
  it('know no rounds any more: nowhere made, found, asked for or spoken of', () => {
    const keys = [ITEMS, RECIPES, FROM].flatMap((o) => Object.keys(o)).concat(
      Object.values({ ...RECIPES, ...BUILDS }).flatMap((r: any) => Object.keys(r.cost || {})), Object.values(POOLS).flatMap((p: any) => p.items.map((v: any[]) => v[0])),
      Object.values(FOES).flatMap((f: any) => Object.keys(f.loot)), Object.values(LOOT).flatMap((l: any) => Object.keys(l)), Object.values(LEVELS).flatMap((l: any) => l.flatMap((v: any) => v.gives)),
      STEPS.flatMap((s: any) => s.tasks.flatMap((t: any) => [...t.key.split(':'), ...t.goal.split(':')])), inv.fresh().gift.concat(inv.fresh().truck, inv.fresh().chest).filter(Boolean).map((o: any) => o.k))
    for (const k of GONE) expect(keys, k).not.toContain(k)
    const words = JSON.stringify([ITEMS, BUILDS, CHAPTERS, FROM, SKILLS])
    expect(words).not.toMatch(/патрон|гильз|обойм|дроб[ьи]\b|зарядит|заряжа|перезаряд|стрелы/i)
    for (const k of GUNS) { expect(ITEMS[k].ammo ?? ITEMS[k].mag ?? ITEMS[k].load, k).toBeUndefined(); expect(FIXES[k], k).toBeUndefined() }
  })

  it('fire so often and break', () => {
    expect(Object.fromEntries(GUNS.map((k) => [k, ITEMS[k].wear]))).toEqual({ zipgun: 8, pistol: 50, shotgun: 24, rifle: 45, crossbow: 35, smg: 180, minigun: 500 })
    expect([guns.wanted('pistol'), guns.wanted('rifle')]).toEqual(['Пистолет сломался. Нужен новый', 'Винтовка сломалась. Нужна новая'])
    expect([1, 2, 5, 11, 21, 34].map(guns.shots)).toEqual(['1 выстрел', '2 выстрела', '5 выстрелов', '11 выстрелов', '21 выстрел', '34 выстрела'])
    // Red below a fifth.
    expect([10, 9].map((w) => guns.low({ k: 'pistol', w }))).toEqual([false, true])
  })

  it('cost what a gun and its rounds used to cost, and a home made one next to nothing', () => {
    expect(RECIPES.zipgun).toEqual({ cost: { log: 1, nails: 3, tape: 1, bolts: 1 } })
    expect(DATA.madeAt('zipgun')).toBe('items')
    // Before: tube, receiver, spring, and forty rounds of copper and powder.
    const pistol = raw('pistol')
    expect([pistol.iron, pistol.copper >= 6, pistol.sulfur >= 2, pistol.coal >= 14]).toEqual([22, true, true, true])
    // The dearer the more it can do, and everything can be made from what lies in the world.
    const effort = (k: string) => Object.values(raw(k)).reduce((a, b) => a + b, 0)
    for (const [a, b] of [['zipgun', 'pistol'], ['pistol', 'shotgun'], ['shotgun', 'rifle'], ['rifle', 'smg'], ['smg', 'minigun']]) expect(effort(b), a + ' and ' + b).toBeGreaterThan(effort(a))
    // Powder and lead, sulfur, coal and copper are still good for something.
    for (const k of ['powder', 'lead', 'copperbar']) expect(GUNS.some((g) => RECIPES[g].cost[k]), k).toBe(true)
  })

  it('hit more surely near by, crouched and with a trained eye, but never always and never not at all', () => {
    const s = inv.fresh(), sure = (k: string, ...a: any[]) => guns.sureOf(s, k, ...a)
    expect([sure('zipgun'), sure('pistol')]).toEqual([60, 70])
    for (const k of ['rifle', 'crossbow']) expect(sure(k), k).toBeGreaterThan(sure('pistol'))
    for (const k of GUNS) {
      expect(sure(k, 0.1), k).toBeGreaterThan(sure(k, 0.6))
      expect(sure(k, 0.6), k).toBeGreaterThan(sure(k, 1))
      expect(sure(k, 0.6, true), k).toBeLessThan(sure(k, 0.6))
      expect(sure(k, 0.6, false, true), k).toBeGreaterThan(sure(k, 0.6))
    }
    // The number in the windows is that of half the range. A shotgun does not miss what stands before him.
    expect(Math.abs(sure('pistol', 0.5) - 70)).toBeLessThanOrEqual(1)
    expect(sure('shotgun', 0.2)).toBe(97)
    expect(sure('shotgun', 1)).toBeLessThan(60)
    s.skills.shoot = 10
    expect(sure('pistol')).toBe(95)
    expect(sure('rifle', 0, false, true)).toBe(97)
    expect([guns.within(-20), guns.within(400)]).toEqual([35, 97])
  })

  it('grow with him: a faster hand, a calm first shot, more shots and a whole part out of a wreck', () => {
    const s = inv.fresh()
    expect([guns.rateOf(s, 'rifle'), guns.calm(s, 99), guns.shotsOf(s, 'pistol'), guns.salvage(s, 'pistol')]).toEqual([ITEMS.rifle.rate, false, 50, null])
    s.skills = { shoot: 5, smith: 4 }
    expect([guns.rateOf(s, 'rifle'), guns.shotsOf(s, 'pistol')]).toEqual([ITEMS.rifle.rate * 0.8, 60])
    s.skills = { shoot: 10, smith: 10 }
    expect([guns.calm(s, 3), guns.calm(s, 4), guns.shotsOf(s, 'pistol'), guns.shotsOf(s, 'zipgun')]).toEqual([false, true, 75, 12])
    expect(['pistol', 'crossbow', 'zipgun'].map((k) => guns.salvage(s, k))).toEqual(['receiver', 'spring', 'bolts'])
    expect(['receiver', 'spring', 'bolts'].map((k) => inv.sumOf(s.bag, k))).toEqual([1, 1, 1])
    // No room for it: it waits at home.
    s.bag.fill({ k: 'log', n: 20 })
    expect([guns.salvage(s, 'rifle'), inv.sumOf(s.chest, 'receiver')]).toEqual(['receiver', 1])
  })

  it('take the next gun out of the backpack: the one that is good for the most hits', () => {
    const s = inv.fresh()
    expect(guns.spareGun(s)).toBe(-1)
    s.bag[1] = { ...inv.make('pistol'), w: 2 }
    s.bag[3] = inv.make('zipgun')
    expect(guns.spareGun(s)).toBe(3)
    s.bag[5] = { ...inv.make('pistol'), w: 30 }
    expect(guns.spareGun(s)).toBe(5)
    // What lies beyond the cells he has does not count.
    s.bag[5] = null
    s.bag[20] = inv.make('minigun')
    expect(guns.spareGun(s)).toBe(3)
  })

  it('keep what is left of them when they change hands', () => {
    const s = inv.fresh(), box = [{ ...inv.make('pistol'), w: 13 }, null]
    expect(inv.pour(box, 2, s.bag, 10)).toBe(true)
    expect(inv.equip(s, s.bag, 0)).toBe(true)
    expect(s.gear.gun).toEqual({ k: 'pistol', n: 1, w: 13 })
    inv.unequip(s, 'gun')
    inv.tidy(s.bag, 10)
    expect(s.bag[0]).toEqual({ k: 'pistol', n: 1, w: 13 })
  })
})

describe('Sever shots in the fog', () => {
  // Fires at everybody as soon as the gun is ready, and stands in nobody's way.
  const shoot = (s: object, seed: number, o: object = {}, shots = 99) => {
    const run = startRun(s, ROADS.bor, false, seed, o), log: string[] = []
    while (run.state === 'run') {
      const f = run.foes.find((v: any) => (v.state === 'seen' || v.state === 'grab') && v.z - run.m <= RUN.range)
      for (const e of stepRun(run, { shoot: f?.id, armed: shots })) { if (e.t === 'shot' || e.t === 'miss') { shots--; log.push(e.t + '@' + (run.foes.find((v: any) => v.id === e.id).z - run.m).toFixed(1)) } }
      run.hp = 100
    }
    return { run, log, shots, result: finishRun(s, run) }
  }

  it('decide by the seed of the run, a miss costs a shot as well', () => {
    const at = (seed: number) => shoot({}, seed, { aim: () => 50, rate: 0.6 })
    const a = at(5), b = at(5)
    expect(a.log).toEqual(b.log)
    expect(a.log.some((l) => l.startsWith('miss'))).toBe(true)
    expect([a.run.shots, 99 - a.shots]).toEqual([a.log.length, a.log.length])
    expect(a.run.killed.length).toBe(a.log.filter((l) => l.startsWith('shot')).length)
    expect(new Set(Array.from({ length: 12 }, (_, i) => at(i + 1).log.join())).size).toBeGreaterThan(6)
  })

  it('leave time for a second one, and whoever was missed keeps coming', () => {
    const { run, log } = shoot({}, 3, { aim: () => 0, rate: 1.1 })
    expect(run.killed).toEqual([])
    // Even with the slowest gun there are two shots at everybody.
    expect(log.length).toBeGreaterThanOrEqual(8)
    expect(run.foes.every((f: any) => f.state === 'past')).toBe(true)
    // Without a number every shot hits, as it always was.
    expect(shoot({}, 3).run.killed.length).toBe(4)
  })

  it('are surer near by and never miss after a pause for a master', () => {
    const asked: number[] = []
    shoot({}, 4, { aim: (part: number) => { asked.push(part); return 0 }, rate: 0.5 })
    expect(Math.max(...asked)).toBeLessThanOrEqual(1)
    expect(asked[1]).toBeLessThan(asked[0])
    const { log } = shoot({}, 4, { aim: () => 0, rate: 3, calm: guns.PAUSE })
    expect(log.map((l) => l.split('@')[0])).toEqual(['shot', 'shot', 'shot', 'shot'])
  })

  // A player who shoots at four out of five and steps aside from the others. He builds a home made gun when he has nothing better.
  it('clear the first road in about six runs, with the old pistol and what the boxes of the forest hold', () => {
    let dice = 7
    const luck = () => { dice = (dice * 1103515245 + 12345) & 0x7fffffff; return dice / 0x7fffffff }
    vi.spyOn(Math, 'random').mockImplementation(luck)
    const hero = inv.fresh(), runs: number[] = []
    for (let game = 0; game < 40; game++) {
      const s = {}, arms: { k: string; w: number }[] = [], parts: Record<string, number> = { nails: 6, tape: 0, bolts: 3 }
      let n = 0, there = false
      for (; !isClear(s, ROADS.bor) && n < 60; n++) {
        const cost = RECIPES.zipgun.cost
        let gun = arms.filter((g) => g.w > 0).sort((a, b) => b.w - a.w)[0]
        if (!gun && n && Object.keys(parts).every((k) => parts[k] >= cost[k])) { for (const k of Object.keys(parts)) parts[k] -= cost[k]; arms.push((gun = { k: 'zipgun', w: ITEMS.zipgun.wear })) }
        const run = startRun(s, ROADS.bor, there, game * 100 + n, gun ? { armor: 17, aim: (p: number) => guns.sureOf(hero, gun.k, p), rate: ITEMS[gun.k].rate } : { armor: 17 }), mind = new Map<string, any>()
        while (run.state === 'run') {
          const f = run.foes.find((v: any) => v.state === 'seen' || v.state === 'grab')
          let input = {}
          if (f) {
            const q = mind.get(f.id) ?? { shoots: luck() < 0.8, at: run.t + 0.45 }
            mind.set(f.id, q)
            if (run.t > q.at) input = { shoot: q.shoots && gun?.w ? f.id : null, armed: gun?.w || 0, dir: f.z - run.m < 7 && Math.abs(f.x - run.x) < 1.4 ? (run.x > 2.4 ? -1 : run.x < -2.4 ? 1 : f.x > run.x ? -1 : 1) : 0 }
          }
          for (const e of stepRun(run, input)) if (e.t === 'shot' || e.t === 'miss') gun!.w--
        }
        finishRun(s, run)
        if (run.state !== 'done') continue
        there = !there
        if (!there) continue
        if (!arms.some((g) => g.k === 'pistol')) arms.push({ k: 'pistol', w: inv.GIFT })
        for (let i = 0; i < 3; i++) for (const o of lootFor(LOOT.field)) if (o) { if (o.k === 'zipgun') arms.push(o); else if (o.k in parts) parts[o.k] += o.n }
      }
      runs.push(n)
    }
    vi.restoreAllMocks()
    const mean = runs.reduce((a, b) => a + b, 0) / runs.length
    expect(mean).toBeGreaterThan(4.5)
    expect(mean).toBeLessThan(8)
    expect(Math.max(...runs)).toBeLessThan(20)
  })

  it('never leave a dead end: a knife alone takes one with every run', () => {
    const s = {}
    let n = 0
    for (; !isClear(s, ROADS.bor) && n < 40; n++) {
      const run = startRun(s, ROADS.bor, n % 2 === 1, n + 1, { knife: true, armor: 17 })
      while (run.state === 'run') {
        const f = run.foes.find((v: any) => (v.state === 'seen' || v.state === 'grab') && !v.hit), into = run.knife && f
        stepRun(run, { stab: true, dir: !f ? 0 : into ? (Math.abs(f.x - run.x) > 0.15 ? Math.sign(f.x - run.x) : 0) : Math.abs(f.x - run.x) < 1.4 ? (run.x > 2.4 ? -1 : run.x < -2.4 ? 1 : f.x > run.x ? -1 : 1) : 0 })
      }
      finishRun(s, run)
    }
    expect(isClear(s, ROADS.bor)).toBe(true)
    expect(n).toBeLessThan(20)
  })
})

describe('Sever boxes and pockets', () => {
  it('hold parts for a home made gun while the first road is closed, and an old gun has only a few shots', () => {
    const got: Record<string, number> = {}, old: any[] = []
    for (let i = 0; i < 400; i++) for (const o of lootFor(LOOT.field)) if (o) { got[o.k] = (got[o.k] || 0) + o.n / 400; if (guns.isGun(o.k)) old.push(o) }
    // Four boxes on every trip: enough for one gun and more.
    for (const [k, n] of Object.entries(RECIPES.zipgun.cost) as [string, number][]) if (k !== 'log') expect(got[k] * 4, k).toBeGreaterThan(n)
    expect(old.length).toBeGreaterThan(10)
    for (const o of [...old, ...Array.from({ length: 300 }, () => lootFor(FOES.cop.loot)).flat().filter((v: any) => v?.k === 'pistol')]) { expect(o.w, o.k).toBeGreaterThan(0); expect(o.w, o.k).toBeLessThan(ITEMS[o.k].wear) }
  })
})

describe('Sever games from before', () => {
  const old = (more: object) => { const { arms: _, ...s } = inv.fresh() as any; return JSON.stringify({ ...s, ...more }) }, open = (more: object) => inv.restore(old(more), null)
  const bag = (...list: any[]) => [...list, ...Array(40 - list.length).fill(null)]
  const has = (list: any[], k: string) => inv.sumOf(list.filter(Boolean), k)

  it('keep every gun with its share of the shots, and the rounds in it are shots as well', () => {
    const s = open({ gear: { ...inv.fresh().gear, gun: { k: 'pistol', n: 1, w: 110, m: 8 } }, bag: bag({ k: 'rifle', n: 1, w: 260, m: 10 }, { k: 'smg', n: 1, w: 9, m: 0 }, { k: 'shotgun', n: 1, w: 80 }) })
    expect(s.gear.gun).toEqual({ k: 'pistol', n: 1, w: 33 })
    expect(s.bag.slice(0, 3)).toEqual([{ k: 'rifle', n: 1, w: 45 }, { k: 'smg', n: 1, w: 2 }, { k: 'shotgun', n: 1, w: 12 }])
    // The ten rounds of the rifle found no room: a new one is full.
    expect([has(s.bag, 'powder'), has(s.bag, 'lead')]).toEqual([2, 2])
  })

  it('turn loose rounds into powder and lead, wherever they lie', () => {
    const box = (...l: any[]) => [...l, null, null, null]
    const s = open({
      bag: bag({ k: 'ammo', n: 13 }), chest: box({ k: 'rounds', n: 60 }), truck: box({ k: 'shell', n: 1 }), gift: box({ k: 'ammo', n: 6 }), count: { 'once:gate': 1 },
      built: [{ t: 'box', x: 1, z: 1, rot: 0, store: box({ k: 'casing', n: 30 }, { k: 'arrow', n: 7 }) }, { t: 'furnace', x: 4, z: 1, rot: 0, k: 'casing', left: 2, in: [{ k: 'copperbar', n: 4 }], out: [{ k: 'casing', n: 12 }, null, null] }],
      rests: { '1:3': box({ k: 'ammo', n: 3 }, { k: 'nails', n: 2 }) },
      places: { 5: { loot: { a: { t: 0, g: 1, k: 1, s: [['ammo', 24, 0], ['can', 2, 3], ['pistol', 1, 4, 220, 8]] }, b: { t: 0, g: 0 } } } },
    })
    expect([s.bag, s.chest, s.truck, s.gift].map((l) => [has(l, 'powder'), has(l, 'lead')])).toEqual([[3, 3], [10, 10 + 4 + 2], [1, 1], [1, 1]])
    expect(['copperbar', 'plank', 'nails'].map((k) => has(s.built[0].store, k))).toEqual([3, 2, 2])
    // The furnace gives back what was in it and can be used for something else.
    expect([s.built[1].k, has(s.built[1].out, 'copperbar'), inv.running(s.built[1]), inv.choose(s, s.built[1], 'steel')]).toEqual([null, 5, false, true])
    expect(['powder', 'lead', 'nails'].map((k) => has(s.rests['1:3'], k))).toEqual([1, 1, 2])
    // On a shelf only the place of the rounds is free: the powder lies there now, the lead went home.
    expect(s.places[5].loot.a.s).toEqual([['can', 2, 3], ['pistol', 1, 4, 50], ['powder', 6, 0]])
    expect(JSON.stringify(s)).not.toMatch(/"(ammo|shell|rounds|arrow|casing)"/)
    // The next start changes nothing more.
    expect(JSON.stringify(inv.restore(JSON.stringify(s), null))).toBe(JSON.stringify(s))
  })

  it('make a full backpack no problem: what does not fit waits at home', () => {
    const logs = Array.from({ length: 10 }, () => ({ k: 'log', n: 20 }))
    const s = open({ bag: bag(...logs.slice(1), { k: 'ammo', n: 60 }) })
    expect([has(s.bag, 'log'), has(s.bag, 'powder') + has(s.chest, 'powder'), has(s.bag, 'lead') + has(s.chest, 'lead')]).toEqual([180, 10, 10])
    const full = open({ bag: bag(...logs), chest: Array.from({ length: 15 }, () => ({ k: 'ammo', n: 60 })) })
    expect([has(full.chest, 'powder'), has(full.chest, 'lead')]).toEqual([150, 150])
  })

  it('leave the first pistol in its box, with enough shots for the first road', () => {
    const s = open({ gift: [{ k: 'pistol', n: 1, w: 86 }, { k: 'ammo', n: 6 }, ...Array(13).fill(null)] })
    expect(s.gift.filter(Boolean)).toEqual([{ k: 'pistol', n: 1, w: 26 }])
    // Of a gun he has never seen nobody tells him.
    expect(s.news).toBeUndefined()
  })

  it('give all points back once, with a word about it, and lose nothing from the row that is gone', () => {
    const s = open({ xp: 5000, skills: { live: 10, wood: 3, lock: 2 }, gear: { ...inv.fresh().gear, back: { k: 'pack', n: 1 } }, bag: Array.from({ length: 40 }, (_, i) => (i < 30 ? { k: i === 29 ? 'steel' : 'log', n: 20 } : null)) })
    expect([s.skills, inv.points(s), s.news]).toEqual([{}, inv.level(s).l, { guns: false, points: inv.level(s).l }])
    expect(s.bag.slice(inv.slotCount(s)).some(Boolean)).toBe(false)
    expect([has(s.bag, 'log') + has(s.chest, 'log'), has(s.chest, 'steel')]).toEqual([580, 20])
    s.skills.shoot = 2
    delete s.news
    const next = inv.restore(JSON.stringify(s), null)
    expect([next.skills, next.news]).toEqual([{ shoot: 2 }, undefined])
  })

  it('never stop at a thing nobody knows', () => {
    for (const junk of [{ k: 'laser', n: 2 }, { k: 'constructor', n: 1 }, {}, 7, 'x', { k: 'ammo' }, { k: 'pistol' }]) {
      const s = open({ time: 77, bag: bag(junk, { k: 'log', n: 2 }), gear: { ...inv.fresh().gear, gun: junk, weapon: junk }, rests: { a: [junk], b: 3 }, skills: { magic: 4, lock: 'x' }, places: { 5: { loot: { a: { s: [junk, ['laser', 2, 1], null] }, b: 4 } }, 6: null }, built: [{ t: 'spaceship', store: [{ k: 'steel', n: 3 }] }, { t: 'box', x: 0, z: 0, rot: 0, store: [junk] }], buff: { k: 'magic', until: 1e9 } })
      expect([s.time, has(s.bag, 'log'), s.buff, s.built.length, has(s.chest, 'steel')], JSON.stringify(junk)).toEqual([77, 2, null, 1, 3])
      for (const o of [...s.bag, ...Object.values(s.gear)] as any[]) if (o) expect(ITEMS[o.k]).toBeTruthy()
    }
  })

  it('stay at their step of the story: there are as many as before, in the same order', () => {
    const keys = STEPS.map((v: any) => v.tasks[0].key)
    expect(keys.length).toBe(37)
    expect(['once:gate', 'clear:bor', 'get:coal', 'craft:steel', 'craft:pistol', 'horde', 'signal'].map((k) => keys.indexOf(k))).toEqual([14, 19, 26, 27, 29, 33, 35])
    // The task that asked for rounds asks for powder now, and that is at hand where the pistol is made.
    expect(STEPS[29].tasks.map((t: any) => t.key)).toEqual(['craft:pistol', 'craft:powder'])
    expect([RECIPES.powder.at, RECIPES.pistol.at]).toEqual(['gunbench', 'gunbench'])
    const s = open({ step: 29, count: { 'craft:ammo': 6, 'craft:pistol': 1 } })
    expect(inv.advance(s)).toBe(false)
    inv.note(s, 'craft:powder', 3)
    expect([inv.advance(s), s.step]).toEqual([true, 30])
  })
})

describe('Sever skills', () => {
  it('say in numbers what a rank is good for', () => {
    for (const [k, v] of Object.entries(SKILLS) as [string, any][]) {
      expect(v.gives.length, k).toBeGreaterThan(0)
      for (const [name, tell] of v.gives) for (let n = 0; n < 10; n++) { expect(String(tell(n * v.step)), name).not.toBe(String(tell((n + 1) * v.step))); expect(name + tell(n * v.step)).not.toMatch(/NaN|undefined|[–—]/) }
      expect([v.five, v.ten].every(Boolean), k).toBe(true)
    }
  })

  it('do what they promise', () => {
    const s = inv.fresh(), at = (k: string, n: number) => { s.skills = { [k]: n }; return s }
    expect([inv.effort(at('stamina', 0)), inv.rollPrice(s), inv.effort(at('stamina', 5)), inv.rollPrice(s), inv.effort(at('stamina', 10))]).toEqual([1, 1, 0.8, 0.5, 0.6])
    expect([inv.maxHp(at('health', 1)), inv.cureOf(at('health', 4), 'bandage'), inv.cureOf(at('health', 5), 'bandage')]).toEqual([103, 25, 31])
    s.gear.back = inv.make('pack')
    expect([inv.slotCount(at('stamina', 9)), inv.slotCount(at('stamina', 10))]).toEqual([25, 30])
    // A smith's axe takes no wear at half of the blows.
    const wear = (n: number) => { at('smith', n); const axe = { k: 'axe', n: 1, w: 1e6 }; for (let i = 0; i < 4000; i++) inv.wearOut(s, axe); return 1e6 - axe.w }
    expect(wear(0)).toBe(4000)
    expect(Math.abs(wear(10) - 2000)).toBeLessThan(200)
  })

  it('fires a quarter faster also in the fog, where nobody aims quicker than so', () => {
    const s = inv.fresh(), gap = (n: number, k: string) => { s.skills = { shoot: n }; return guns.rateOf(s, k, RUN.rate) }
    for (const k of GUNS) expect(gap(4, k) / gap(5, k), k).toBeCloseTo(1.25)
    expect(gap(0, 'smg')).toBe(RUN.rate)
  })
})

describe('Sever horde and boxes', () => {
  it('lets nobody stand at a stone for ever: a way leads out of every corner he is squeezed into', () => {
    const s = inv.fresh(), world = createWorld(new Group(), s, true)
    let tight = 0
    // All around the stones and trees of the yard, as close as a thin body gets.
    for (const o of world.objects.filter((v: any) => v.node && v.r > 0.3 && Math.max(Math.abs(v.x), Math.abs(v.z)) < 19)) for (let a = 0; a < 6.28; a += 0.2) {
      const r = o.r * o.size + 0.09, p = { x: o.x + Math.cos(a) * r, z: o.z + Math.sin(a) * r }
      if (Math.max(Math.abs(p.x), Math.abs(p.z)) > 19 || world.blocked(p.x, p.z, 0.08) || Math.hypot(p.x - 4, p.z - 5) < 3) continue
      // A nook without any free place beside it is another matter: there he has to turn round himself.
      const c = world.centre(p)
      if (![-0.5, 0, 0.5].some((i) => [-0.5, 0, 0.5].some((j) => (i || j) && !world.blocked(c.x + i, c.z + j, 0.3, 'foe')))) continue
      tight++
      expect(world.path(p, { x: 4, z: 5 }, 30000, 'foe').length, o.t + ' ' + p.x.toFixed(2) + ':' + p.z.toFixed(2)).toBeGreaterThan(0)
    }
    expect(tight).toBeGreaterThan(200)
  })

  it('keeps what he puts into the box at the path, pistols too', () => {
    const s = inv.fresh()
    s.zone = 1
    s.count['once:gate'] = 1
    // Somebody who got his pistol elsewhere finds no second one in a box he has never opened.
    createWorld(new Group(), s, true)
    expect(s.gift.some((o: any) => o?.k === 'pistol')).toBe(false)
    s.count['open:gift'] = 1
    s.gift[0] = { k: 'pistol', n: 1, w: 31 }
    createWorld(new Group(), s, true)
    expect(s.gift[0]).toEqual({ k: 'pistol', n: 1, w: 31 })
  })
})
