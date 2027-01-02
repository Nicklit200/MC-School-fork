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
import { finishRun, isClear, left, ROADS, RUN, startRun, stepRun } from '../../sever/roads.js'
// @ts-ignore: plain JS game module
import { go, KINDS, robot } from '../../sever/tools/robot.js'
// @ts-ignore: plain JS game module
import { createWorld, lootFor } from '../../sever/world.js'
// @ts-ignore: three comes without types
import { Group } from 'three'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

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
    for (const k of GUNS) { expect(ITEMS[k].ammo ?? ITEMS[k].load, k).toBeUndefined(); expect(FIXES[k], k).toBeUndefined() }
  })

  it('fire so often and jam, and what he has nailed together falls apart', () => {
    expect(Object.fromEntries(GUNS.map((k) => [k, ITEMS[k].wear]))).toEqual({ zipgun: 8, pistol: 200, shotgun: 90, rifle: 150, crossbow: 130, smg: 900, minigun: 1600, carbine: 180 })
    // What he has made at the bench is his for many fights, and an automatic longer than a pistol. Not for ever: see BEST in gunmods.js.
    // So many seconds he can go on shooting with it, with the time in which he loads it.
    for (const k of GUNS) if (k !== 'zipgun') expect(ITEMS[k].wear * ITEMS[k].rate + (ITEMS[k].mag > 1 ? (ITEMS[k].wear / ITEMS[k].mag) * ITEMS[k].fill : 0), k).toBeGreaterThan(75)
    expect(ITEMS.smg.wear).toBeGreaterThan(ITEMS.pistol.wear * 3)
    const at = { ...inv.fresh(), built: [{ t: 'gunbench', x: 0, z: 0, rot: 0, grade: 0 }] }
    expect([guns.wanted(at, 'pistol'), guns.wanted(at, 'rifle'), guns.wanted(at, 'zipgun')]).toEqual(['Заклинило. Почините на верстаке', 'Заклинило. Почините на верстаке', 'Самопал сломался. Нужен новый'])
    expect([1, 2, 5, 11, 21, 34].map(guns.shots)).toEqual(['1 выстрел', '2 выстрела', '5 выстрелов', '11 выстрелов', '21 выстрел', '34 выстрела'])
    // Red below a fifth.
    expect([40, 39].map((w) => guns.low({ k: 'pistol', w }))).toEqual([false, true])
  })

  it('last in a sensible order: the home made one is soon gone, a pistol lasts long, and every bigger one does more than that before it breaks', () => {
    // All the harm in one gun: how often it fires and hits, and how many it reaches. A quiet one strikes twice as hard whoever has not seen him.
    const harm = (k: string) => ITEMS[k].wear * (ITEMS[k].aim / 100) * ITEMS[k].dmg * (ITEMS[k].spread ? 1.6 : 1) * (ITEMS[k].pierce ? 1.3 : 1) * (ITEMS[k].quiet ? 1.4 : 1)
    expect(harm('zipgun') * 15).toBeLessThan(harm('pistol'))
    for (const k of GUNS) if (!['zipgun', 'pistol'].includes(k)) expect(harm(k), k).toBeGreaterThan(harm('pistol'))
    for (const k of GUNS) expect(harm('minigun'), k).toBeGreaterThanOrEqual(harm(k))
  })

  it('ask for little as long as it is a pistol: four different things, no powder and no copper', () => {
    expect(RECIPES.pistol).toEqual({ cost: { tube: 1, receiver: 1, spring: 1, birchplank: 1 }, at: 'gunbench' })
    for (const k of GUNS) if (RECIPES[k] && !['zipgun', 'pistol'].includes(k)) expect(Object.keys(RECIPES[k].cost).length, k).toBeGreaterThan(4)
  })

  it('cost what a gun and its rounds used to cost, and a home made one next to nothing', () => {
    expect(RECIPES.zipgun).toEqual({ cost: { log: 1, nails: 3, tape: 1, bolts: 1 } })
    expect(DATA.madeAt('zipgun')).toBe('items')
    // Before: tube, receiver and spring.
    const pistol = raw('pistol')
    expect([pistol.iron, pistol.coal, pistol.copper, pistol.sulfur]).toEqual([22, 12, undefined, undefined])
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
    expect(sure('pistol')).toBe(92)
    expect(sure('rifle', 0, false, true)).toBe(97)
    expect([guns.within(-20), guns.within(400)]).toEqual([35, 97])
  })

  it('grow with him: a faster hand, a calm first shot, more shots and a whole part out of a wreck', () => {
    const s = inv.fresh()
    expect([guns.rateOf(s, 'rifle'), guns.calm(s, 99), guns.shotsOf(s, 'pistol'), guns.salvage(s, 'pistol')]).toEqual([ITEMS.rifle.rate, false, 200, null])
    s.skills = { shoot: 5, smith: 4 }
    expect([guns.rateOf(s, 'rifle'), guns.shotsOf(s, 'pistol')]).toEqual([ITEMS.rifle.rate * 0.8, 200])
    s.skills = { shoot: 10, smith: 10 }
    expect([guns.calm(s, 3), guns.calm(s, 4), guns.shotsOf(s, 'pistol'), guns.shotsOf(s, 'zipgun')]).toEqual([false, true, 300, 12])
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
  // Fires at the nearest one as soon as the gun is ready, and nobody can stop him.
  const shoot = (s: object, seed: number, o: object = {}, shots = 99) => {
    const run = startRun(s, ROADS.bor, false, seed, o), log: string[] = [], bot = robot({ ...KINDS.good, seed, shoots: true })
    while (run.state === 'run') {
      for (const e of stepRun(run, bot(run, shots))) if (e.t === 'shot' || e.t === 'miss') { shots--; log.push(e.t + '@' + (run.foes.find((v: any) => v.id === e.id).z - run.m).toFixed(1)) }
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
    expect(new Set(Array.from({ length: 6 }, (_, i) => at(i + 1).log.join())).size).toBe(6)
  })

  it('come one after the other as fast as the gun can, and whoever was missed keeps coming', () => {
    const { run, log } = shoot({}, 3, { aim: () => 0, rate: 1.1 })
    expect(run.killed).toEqual([])
    // Even the slowest gun fires often in a whole run, and there is always somebody to fire at.
    expect(log.length).toBeGreaterThan(20)
    expect(log.length).toBeLessThanOrEqual(run.t / 1.1 + 1)
    // Without a number every shot hits.
    const sure = shoot({}, 3, { rate: 1.1 })
    expect(sure.run.killed.length).toBe(sure.run.shots)
  })

  it('are surer near by and never miss after a pause for a master', () => {
    const run: any = startRun({}, ROADS.bor, false, 4, { aim: (part: number) => { asked.push(part); return 0 }, rate: 0.5, hp: 1e5, max: 1e5 }), asked: number[] = []
    while (run.state === 'run') { const f = run.near.filter((v: any) => (v.state === 'seen' || v.state === 'grab') && v.z > run.m && v.z - run.m <= RUN.range).sort((a: any, b: any) => (run.shots % 2 ? a.z - b.z : b.z - a.z))[0]; stepRun(run, { shoot: f?.id, armed: 99 }) }
    expect(Math.max(...asked)).toBeLessThanOrEqual(1)
    expect(Math.min(...asked)).toBeLessThan(Math.max(...asked) / 2)
    const { log } = shoot({}, 4, { aim: () => 0, rate: 5, calm: guns.PAUSE })
    expect(log.length).toBeGreaterThan(4)
    expect(log.every((l) => l.startsWith('shot'))).toBe(true)
  })

  // A player who has the old pistol, builds a home made gun when he has nothing better and takes what the boxes of the forest hold.
  it('clear the first road in two or three runs, with the old pistol and what the boxes of the forest hold', async () => {
    let dice = 7
    const luck = () => { dice = (dice * 1103515245 + 12345) & 0x7fffffff; return dice / 0x7fffffff }
    vi.spyOn(Math, 'random').mockImplementation(luck)
    const hero = inv.fresh(), runs: number[] = []
    for (let game = 0; game < 10; game++) {
      const s = {}, arms: { k: string; w: number }[] = [], parts: Record<string, number> = { nails: 6, tape: 0, bolts: 3 }
      let n = 0, there = false, blade = true
      for (; !isClear(s, ROADS.bor) && n < 40; n++) {
        await new Promise((done) => setTimeout(done))
        const cost = RECIPES.zipgun.cost
        let gun = arms.filter((g) => g.w > 0).sort((a, b) => b.w - a.w)[0]
        if (!gun && n && Object.keys(parts).every((k) => parts[k] >= cost[k])) { for (const k of Object.keys(parts)) parts[k] -= cost[k]; arms.push((gun = { k: 'zipgun', w: ITEMS.zipgun.wear })) }
        // A knife is made by hand again after every trip.
        const { run, shots }: any = go(ROADS.bor, { s, back: there, seed: game * 100 + n + 1, armor: 17, knife: blade ? 1 : 0, shots: gun?.w || 0, ...(gun ? { aim: (p: number) => guns.sureOf(hero, gun.k, p), rate: ITEMS[gun.k].rate } : {}) })
        if (gun) gun.w = shots
        blade = run.knife > 0 || !there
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
    expect(mean).toBeGreaterThan(1.8)
    expect(mean).toBeLessThan(5)
    expect(Math.max(...runs)).toBeLessThan(10)
  }, 120000)

  it('never leave a dead end: a knife alone takes somebody along, whenever one of them gets hold of him', () => {
    const s = {}, before = 16
    let n = 0, home = 0
    // Who sees them all in time uses no knife. This one does not.
    for (; n < 16; n++) {
      const { run } = go(ROADS.bor, { s, kind: 'sleepy', back: n % 2 === 1, seed: n + 1, knife: 1, armor: 17 })
      if (finishRun(s, run)) home += run.killed.length
    }
    expect(home).toBeGreaterThan(3)
    expect(left(s, ROADS.bor).reduce((a: number, b: number) => a + b, 0)).toBe(before - home)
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
    expect(s.gear.gun).toEqual({ k: 'pistol', n: 1, w: 108 })
    expect(s.bag.slice(0, 3)).toEqual([{ k: 'rifle', n: 1, w: 150 }, { k: 'smg', n: 1, w: 9 }, { k: 'shotgun', n: 1, w: 45 }])
    // The ten rounds of the rifle found no room: a new one is full.
    expect([has(s.bag, 'powder'), has(s.bag, 'lead')]).toEqual([2, 2])
  })

  it('from the time when a pistol was soon broken keep their share as well, once, wherever they lie', () => {
    const before = (more: object) => JSON.stringify({ ...(inv.fresh() as any), arms: 2, ...more }), lies = (k: string, w: number) => ({ k, n: 1, w })
    const s = inv.restore(before({
      gear: { ...inv.fresh().gear, gun: lies('pistol', 50) }, bag: bag(lies('pistol', 25), lies('zipgun', 5), lies('rifle', 9)), chest: [lies('pistol', 57), lies('crossbow', 35), lies('minigun', 400), null],
      built: [{ t: 'bike', x: 1, z: 1, rot: 0, store: [lies('shotgun', 12), null] }], places: { 5: { loot: { a: { t: 0, g: 1, k: 1, s: [['pistol', 1, 4, 20]] } } } },
    }), null)
    expect([s.gear.gun.w, ...s.bag.slice(0, 3).map((o: any) => o.w)]).toEqual([200, 100, 5, 30])
    expect(s.chest.filter(Boolean).map((o: any) => [o.k, o.w]).sort()).toEqual([['crossbow', 130], ['minigun', 1280], ['pistol', 228]])
    expect([s.built[0].store[0].w, s.places[5].loot.a.s, s.arms]).toEqual([45, [['pistol', 1, 4, 80]], 5])
    // The one in the box at the path he has never opened is as old as it has always been.
    expect(s.gift.find(Boolean)).toEqual({ k: 'pistol', n: 1, w: inv.GIFT })
    expect(JSON.stringify(inv.restore(JSON.stringify(s), null))).toBe(JSON.stringify(s))
  })

  it('from the time when they still broke too soon: whatever he has is as good as new, once, and a home made one stays what it is', () => {
    const lies = (k: string, w: number) => ({ k, n: 1, w }), was = { ...(inv.fresh() as any), arms: 3, gear: { ...inv.fresh().gear, gun: lies('pistol', 28), quick: lies('smg', 3) }, bag: bag(lies('zipgun', 5), lies('pistol', 431)), chest: [lies('rifle', 1), lies('axe', 7), null] }
    const s = inv.restore(JSON.stringify(was), null)
    // The second gun has come into the hand that was free: the third place has to be learnt now.
    expect([s.gear.gun.w, s.gear.weapon.w, s.bag[0].w, s.bag[1].w, s.chest.filter(Boolean).map((o: any) => [o.k, o.w]).sort()]).toEqual([200, 900, 5, 431, [['axe', 7], ['rifle', 150]]])
    // The one in the box he has not opened yet is as worn as ever.
    expect([s.gift.find(Boolean), s.arms]).toEqual([{ k: 'pistol', n: 1, w: inv.GIFT }, 5])
    s.gear.gun.w = 17
    expect(inv.restore(JSON.stringify(s), null).gear.gun.w).toBe(17)
  })

  it('from the hours when they hardly broke at all keep their share, once, with everything on them', () => {
    const lies = (k: string, w: number, more = {}) => ({ k, n: 1, w, ...more }), was = { ...(inv.fresh() as any), arms: 4, gear: { ...inv.fresh().gear, gun: lies('pistol', 300), weapon: lies('smg', 1500, { mods: ['laser'] }) }, bag: bag(lies('pistol', 600, { mods: ['bigmag'] }), lies('zipgun', 5), lies('rifle', 0), lies('shotgun', 1)), places: { 5: { loot: { a: { t: 0, g: 1, k: 1, s: [['smg', 1, 4, 750, 0, ['silencer']]] } } } }, fallen: { at: { zone: 4, x: 1, z: 1, l: 0 }, back: null, list: [lies('pistol', 100, { mods: ['laser'] }), { k: 'log', n: 3 }] } }
    const s = inv.restore(JSON.stringify(was), null)
    expect([s.gear.gun, s.gear.weapon, ...s.bag.slice(0, 4)]).toEqual([lies('pistol', 150), lies('smg', 900, { mods: ['laser'] }), lies('pistol', 300, { mods: ['bigmag'] }), lies('zipgun', 5), lies('rifle', 0), lies('shotgun', 1)])
    expect([s.places[5].loot.a.s, s.gift.find(Boolean), s.arms]).toEqual([[['smg', 1, 4, 450, 0, ['silencer']]], lies('pistol', inv.GIFT), 5])
    // In the backpack he has lost as well.
    expect(s.fallen.list).toEqual([lies('pistol', 50, { mods: ['laser'] }), { k: 'log', n: 3 }])
    expect(JSON.stringify(inv.restore(JSON.stringify(s), null))).toBe(JSON.stringify(s))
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
    // What lay in the box and in the furnace is in the storehouse now: three bars out of the cases, one finished, four that waited.
    expect(['copperbar', 'plank', 'nails'].map((k) => has(s.chest, k))).toEqual([3 + 1 + 4, 2, 2])
    expect(s.built).toEqual([{ t: 'box', x: 1, z: 1, rot: 0 }, { t: 'furnace', x: 4, z: 1, rot: 0 }])
    expect(['powder', 'lead', 'nails'].map((k) => has(s.rests['1:3'], k))).toEqual([1, 1, 2])
    // On a shelf only the place of the rounds is free: the powder lies there now, the lead went home.
    expect(s.places[5].loot.a.s).toEqual([['can', 2, 3], ['pistol', 1, 4, 200], ['powder', 6, 0]])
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
    const s = open({ xp: 5000, learns: undefined, skills: { live: 10, wood: 3, lock: 2 }, gear: { ...inv.fresh().gear, back: { k: 'pack', n: 1 } }, bag: Array.from({ length: 40 }, (_, i) => (i < 30 ? { k: i === 29 ? 'steel' : 'log', n: 20 } : null)) })
    expect([s.skills, inv.points(s), s.news]).toEqual([{}, inv.level(s).l, { skills: true, pack: true }])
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

  it('stay at their step of the story: the old ones are there in the same order', () => {
    const keys = STEPS.map((v: any) => v.tasks[0].key)
    expect(keys.length).toBe(43)
    expect(['once:gate', 'clear:bor', 'get:coal', 'craft:steel', 'craft:pistol', 'build:fort', 'up'].map((k) => keys.indexOf(k))).toEqual([14, 19, 34, 35, 37, 41, 42])
    // For a pistol nobody has to dig copper or to mix powder any more: the story asks only for what it takes.
    expect([34, 37].map((i) => STEPS[i].tasks.map((t: any) => t.key))).toEqual([['get:coal'], ['craft:pistol']])
    for (const i of [34, 35, 36, 37]) expect(STEPS[i].say || '').not.toMatch(/медь|порох/i)
    const s = open({ step: 37, parts: 1, count: { 'craft:ammo': 6 } })
    expect(inv.advance(s)).toBe(false)
    inv.note(s, 'craft:pistol', 1)
    expect([inv.advance(s), s.step]).toEqual([true, 38])
  })
})

describe('Sever skills', () => {
  // What each of the eight is good for, and that its page says the same as the game does: severSkills.test.ts.
  it('do what they promise', () => {
    const s = inv.fresh(), at = (k: string, n: number) => { s.skills = { [k]: n }; return s }
    // Hunger and thirst cost less with every rank. So does a roll for who has learnt it, and from the fifth on half of what it did.
    expect([0, 5, 10].map((n) => inv.effort(at('stamina', n)).toFixed(2))).toEqual(['1.00', '0.65', '0.40'])
    expect([0, 4, 10].map((n) => inv.rollPrice(at('roll', n)).toFixed(2))).toEqual(['1.00', '0.78', '0.25'])
    expect(inv.rollPrice(at('roll', 5))).toBeLessThan(0.5)
    expect([inv.maxHp(at('health', 1)), inv.cureOf(at('health', 0), 'bandage'), inv.cureOf(at('health', 1), 'bandage'), inv.cureOf(at('health', 10), 'bandage')]).toEqual([110, 25, 28, 38])
    s.gear.back = inv.make('pack')
    expect([inv.slotCount(at('stamina', 9)), inv.slotCount(at('stamina', 10))]).toEqual([15, 20])
    // In the hands of a master an axe is good for half as many blows again.
    const wear = (n: number) => { at('smith', n); const axe = { k: 'axe', n: 1, w: 1e6 }; for (let i = 0; i < 6000; i++) inv.wearOut(s, axe); return 1e6 - axe.w }
    expect(wear(4)).toBe(6000)
    expect(Math.abs(wear(5) - 4000)).toBeLessThan(250)
  })

  it('fires a quarter faster also in the fog, where nobody aims quicker than so', () => {
    const s = inv.fresh(), gap = (n: number, k: string) => { s.skills = { shoot: n }; return guns.rateOf(s, k, RUN.rate) }
    for (const k of GUNS) expect(gap(4, k) / gap(5, k), k).toBeCloseTo(1.25)
    expect(gap(0, 'smg')).toBe(RUN.rate)
  })
})

describe('Sever stones and boxes', () => {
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
