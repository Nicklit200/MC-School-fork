import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { FOLK, ITEMS, SPOT } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import * as people from '../../sever/people.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as lure from '../../sever/lure.js'
// @ts-ignore: plain JS game module
import { CRIES } from '../../sever/cries.js'
// @ts-ignore: plain JS game module
import { PLEA, need } from '../../sever/invite.js'
// @ts-ignore: plain JS game module
import { MOST } from '../../sever/bubble.js'

// The barricaded shop in the town: a crowd nobody can beat, a police car whose siren leads it away, and the back door. The
// rules first, then all of it in the real game. Only the renderer is made of paper.
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
  HTMLCanvasElement.prototype.toDataURL = () => 'data:,'
  Element.prototype.setPointerCapture = () => {}
  Object.assign(globalThis, { Path2D: class {} })
  window.requestAnimationFrame = () => 0
  Object.assign(window, { innerWidth: 734, innerHeight: 373 })
})
vi.mock('three', async (load) => {
  const real = await load<Record<string, any>>()
  class WebGLRenderer {
    domElement = document.createElement('canvas'); shadowMap = {}; info = { render: {}, memory: {}, programs: [] }
    getPixelRatio() { return 1 }
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} render() {}
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})
// The pictures of the town never come here.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))

const far = (a: any, b: any) => Math.hypot(a.x - b.x, a.z - b.z)

describe('The rules of the shop', () => {
  it('eighteen to twenty-two of the strong ones stand close together, and everybody has a place there and one at the car', () => {
    const mob = lure.mob()
    expect(mob.length).toBeGreaterThanOrEqual(18)
    expect(mob.length).toBeLessThanOrEqual(22)
    expect(new Set(mob.map((q: any) => q.id)).size).toBe(mob.length)
    expect(mob.every((q: any) => ['citizen', 'sprinter', 'cop', 'brute'].includes(q.kind))).toBe(true)
    for (const what of ['home', 'car']) {
      const all = mob.map((q: any) => lure.duty(q.id)[what])
      for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) expect(far(a, b), what + ' ' + i).toBeGreaterThan(0.6)
      // Close together: nobody stands alone.
      for (const a of all) expect(Math.min(...all.filter((b: any) => b !== a).map((b: any) => far(a, b)))).toBeLessThan(1.5)
    }
    expect([lure.duty('mob:99'), lure.duty('5:citizen:1'), lure.duty(undefined)]).toEqual([null, null, null])
  })
  it('her lamp: three long, three short, a breath, and all over again', () => {
    const runs: number[] = []
    let on = false, since = 0
    for (let t = 0; t < 18; t += 0.01) { const now = lure.lamp(t) > 0.5; if (now !== on) { if (on) runs.push(t - since); on = now; since = t } }
    const kinds = runs.slice(0, 12).map((v) => (v > 0.6 ? 'long' : v > 0.1 && v < 0.4 ? 'short' : 'none')).join(' ')
    expect(kinds).toBe('long long long short short short long long long short short short')
  })
  it('the siren howls 45 seconds, rests for 28, three times on one trip', () => {
    expect([lure.HOWL, lure.REST, lure.TIMES, lure.START]).toEqual([45, 28, 3, 2])
    const s = (open: any) => ({ open })
    expect([lure.ready(s({})), lure.ready(s({ howl: 3, times: 1 })), lure.ready(s({ rest: 3, times: 1 })), lure.ready(s({ times: 2 })), lure.ready(s({ times: 3 }))]).toEqual([true, false, false, true, false])
    expect([lure.spent(s({ times: 3, howl: 9 })), lure.spent(s({ times: 3 })), lure.howling(s({ howl: 1 })), lure.howling({})]).toEqual([false, true, true, false])
  })
  it('five seconds of work with the crowbar, eight without', () => {
    // A heave every 0.55 seconds, the first one at once.
    const sec = (k: number) => (Math.ceil(lure.HEAVES / k - 1e-9) - 1) * 0.55
    expect(sec(1)).toBeGreaterThan(4.4); expect(sec(1)).toBeLessThan(5.6)
    expect(sec(lure.BARE)).toBeGreaterThan(7.4); expect(sec(lure.BARE)).toBeLessThan(8.8)
  })
})

describe('Who sits in the shop', () => {
  const game = (more: any = {}) => ({ ...(inv.fresh() as any), ...more })
  it('in a new game anybody may sit anywhere, and nobody sits in two places', () => {
    const seen: Record<string, Set<string>> = Object.fromEntries(Object.keys(SPOT).map((p) => [p, new Set()]))
    for (let i = 0; i < 400; i++) {
      const cast = people.draw(game())
      expect(Object.keys(cast).sort()).toEqual(Object.keys(SPOT).sort())
      expect(new Set(Object.values(cast)).size).toBe(Object.keys(SPOT).length)
      for (const [p, k] of Object.entries(cast)) seen[p].add(k as string)
    }
    // Only the first one he finds, in the depot, is always one of two.
    for (const p of Object.keys(SPOT)) expect(seen[p].size, p).toBe(p === 'cell' ? 2 : Object.keys(SPOT).length)
  })
  it('in a game that has its draw already she gets the shop, and everybody else stays where he was', () => {
    const old = [['carpenter', 'smelter', 'gunsmith'], ['smelter', 'gunsmith', 'carpenter'], ['gunsmith', 'carpenter', 'smelter']]
    for (const [lodge, adit, cell] of old) for (let i = 0; i < 20; i++) {
      expect(people.draw(game({ cast: { lodge, adit, cell }, count: { 'call:lodge': 1 } }))).toMatchObject({ lodge, adit, cell, shop: 'farmer' })
      // Whoever lives at home or is on his way is not lost either.
      const s = game({ cast: { lodge, adit, cell }, folk: { [lodge]: { x: 1, z: 1, t: 0 } }, follow: { k: adit, hp: 50, left: 1 } })
      expect(people.draw(s)).toMatchObject({ lodge, adit, cell, shop: 'farmer' })
    }
    // The draw is written down: the next time nothing changes.
    const s = game({ cast: { lodge: 'carpenter', adit: 'smelter', cell: 'gunsmith' } })
    s.cast = people.draw(s)
    expect(people.draw(s)).toEqual(s.cast)
  })
  it('her light is seen when the road to the town is free and somebody lives at home', () => {
    const roads = Object.fromEntries(['bor', 'quarry', 'depot', 'farm', 'town', 'hospital'].map((id) => [id, { v: 2, been: true, open: true, dead: Array.from({ length: 60 }, (_, i) => i).flatMap((i) => 'abcdefgh'.split('').map((c) => c + i)) }]))
    const s = game({ cast: { lodge: 'carpenter', adit: 'smelter', cell: 'gunsmith', shop: 'farmer' }, folk: {} })
    expect(people.calling(s, 'shop')).toBe(false)
    s.count['call:shop'] = 1
    expect(people.calling(s, 'shop'), 'who has been seen once stays').toBe(true)
    delete s.count['call:shop']
    s.folk = { carpenter: { x: 0, z: 0, t: 0 } }
    expect(people.calling(s, 'shop'), 'the road is not free').toBe(false)
    expect(roads.town).toBeTruthy()
  })
})

describe('Words at the shop', () => {
  it('fit into a plate, without long dashes, and nothing depends on who the hero is', () => {
    const w = people.WORDS.shop, plates = [w.hail, ...w.see, w.gone, w.yard, w.push, w.back, w.dead, ...w.amid, w.silent, w.smell, w.call[1], ...w.door.filter(Boolean)]
    for (const t of plates) { expect(t.length, t).toBeLessThanOrEqual(MOST); expect(t).not.toMatch(/undefined|[—–]/) }
    const hers = [...Object.values(CRIES.farmer as Record<string, string[]>).flat(), ...Object.values(PLEA.farmer as Record<string, string>)]
    for (const t of hers) { expect(t.length, t).toBeLessThanOrEqual(MOST); expect(t).not.toMatch(/[—–]|\bуспел\b|\bсам\b|\bжив\b|\bцел\b/i) }
    expect(Object.keys(CRIES.farmer).sort()).toEqual(Object.keys(CRIES.carpenter).sort())
    expect(Object.keys(PLEA.farmer).sort()).toEqual(Object.keys(PLEA.carpenter).sort())
    expect(need({ folk: { carpenter: {} }, count: {} }, 'farmer')).toBe('У нас поселение. Фермер нам нужен.')
  })
  it('know that she is a woman', () => {
    const s = { ...(inv.fresh() as any), cast: { shop: 'farmer', lodge: 'carpenter' }, folk: {}, follow: { k: 'farmer', hp: 100, left: 0, go: 0, met: 0 } }
    expect([people.nameOf(s, 'farmer'), people.nameOf(s, 'carpenter')]).toEqual(['Незнакомка', 'Незнакомец'])
    expect(people.line(s, 'farmer').text).toBe('Позвать её в поселение')
    s.count['met:farmer'] = 1
    expect(people.line(s, 'farmer')).toMatchObject({ title: 'Галина', text: 'Позвать фермера в поселение' })
  })
  it('the pitchfork is what the plan says', () => {
    expect(ITEMS.fork).toMatchObject({ name: 'Вилы', dmg: 26, rate: 0.7, reach: 2.6, wear: 90, through: 2 })
    expect(FOLK.farmer).toMatchObject({ name: 'Галина', job: 'фермер', at: 'field', own: ['fork', 60], pause: 600 })
  })
})

const DT = 1 / 25
describe('The shop in the game', () => {
  let g: any, s: any
  const $ = (q: string) => document.querySelector(q) as HTMLElement, text = (q: string) => $(q)?.textContent?.replace(/\s+/g, ' ').trim() || ''
  const until2 = async (fine: () => boolean) => { for (let i = 0; i < 1500 && !fine(); i++) await new Promise((go) => setTimeout(go, 10)); expect(fine()).toBe(true) }
  const crowd = () => g.foes.filter((f: any) => f.lured), place = () => g.world.objects.find((o: any) => o.t === 'shop'), car = () => g.world.objects.find((o: any) => o.t === 'patrol')
  // stand, pack: those who stand in their way, by their old name and by the new one.
  const others = () => { for (const f of [...g.foes]) if (!f.lured && !f.stand && !f.pack) { g.foes.splice(g.foes.indexOf(f), 1); f.g.removeFromParent() } }
  const run = (sec: number, each?: () => unknown, dt = DT) => { for (let t = 0; t < sec && g.panel.mode !== 'dialog'; t += dt) { Object.assign(s, { food: 100, water: 100, hp: 100 }); g.update(dt); if (each?.()) return t + dt } return null }
  const go = async (zone: number) => { if (g.panel.mode) g.panel.close(true); g.travel(zone); await until2(() => s.zone === zone && !g.paused) }
  const at = (x: number, z: number, sneak = false) => { Object.assign(s, { x, z, l: 0 }); g.setSneak(sneak) }
  const beside = () => at(-20.6, 7.95)
  const howl = () => { beside(); g.use(g.nearest()); expect(g.job?.o).toBe(car()); expect(run(3, () => s.open.howl > 0)).toBeTruthy() }
  const agree = () => { const now = vi.spyOn(performance, 'now').mockReturnValue(performance.now() + 5000), ok = g.bubble.yes(); now.mockRestore(); return ok }

  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const it2 = await import('../../sever/game.js')
    await it2.ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  }, 60000)
  const ready = async (who = 'farmer', more: any = {}) => {
    if (g.panel.mode) g.panel.close(true)
    if (s.zone) { if (g.mate) s.follow ??= { k: g.mate.k, hp: 100, left: 0 }; await go(0) }
    const rest = Object.keys(FOLK).filter((k) => k !== who)
    Object.assign(s, { hp: 100, food: 100, water: 100, step: 99, wave: 0, buff: null, skills: {}, folk: { [rest[0]]: { x: -10, z: 8, rot: 0, t: 0 } }, follow: null, built: [{ t: 'bike', x: 15, z: 15, rot: 0, store: Array(15).fill(null) }], prints: [], track: 'main', open: {}, places: {}, dead: [] })
    s.cast = Object.fromEntries(['shop', ...Object.keys(SPOT).filter((p) => p !== 'shop')].map((p, i) => [p, [who, ...rest][i]]))
    for (const k of Object.keys(s.count)) if (/^(out|freed|craft|once|own|met|way|call):/.test(k)) delete s.count[k]
    Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'once:gate': 1, 'open:chest': 1, 'open:truck': 1, 'call:shop': 1, 'met:riot': 1, 'met:screamer': 1, 'met:bloater': 1 }, more)
    s.gear = { weapon: inv.make('machete'), gun: null, knife: null, back: { k: 'pack', n: 1 }, quick: null, head: null, body: null, legs: null, feet: null }
    s.bag.fill(null)
    s.bag[0] = inv.make('axe'); s.bag[2] = inv.make('crowbar')
    s.chest.fill(null)
    s.roads = Object.fromEntries(Object.keys(g.ROADS).map((id) => [id, { v: 2, been: true, dead: g.ROADS[id].groups.flatMap((v: any) => Array.from({ length: v.n }, (_, i) => v.id + (i + 1))) }]))
    g.setAuto(false)
    await go(5)
    others()
  }
  beforeEach(() => { if (g.panel.mode) g.panel.close(true) })

  it('they stand before the window and beat against it, every one of them on free ground, and the doors are shut', async () => {
    await ready()
    expect(crowd().length).toBe(lure.size)
    for (const f of crowd()) { const { home, car: q } = f.lured; for (const p of [home, q]) expect(g.world.blocked(p.x, p.z, 0.24, 'foe', 0), f.id).toBe(false); expect(far(f, home)).toBeLessThan(0.4) }
    at(-3, 20)
    let beats = 0
    run(5, () => { beats += crowd().filter((f: any) => f.beat > 0.3).length; return false })
    expect(beats).toBeGreaterThan(60)
    expect(crowd().every((f: any) => far(f, f.lured.home) < 0.8 && !f.alert)).toBe(true)
    // Nobody gets in from the street or from the side as long as she is in there, and the shelves can wait.
    const { doors } = g.world.place
    for (const id of lure.SHUT) expect(doors.find((d: any) => d.id === id)).toMatchObject({ lock: 'held', free: false })
    expect(doors.find((d: any) => d.id === lure.YARD)).toMatchObject({ lock: 'yard', free: false })
  }, 60000)

  it('whoever comes on foot sees them from afar and hears what to do, and what he has to do stands in the list', async () => {
    await ready()
    const said: string[] = [], speak = vi.spyOn(g.den, 'say').mockImplementation(((t: string) => { said.push(t) }) as never)
    at(-2.4, 22)
    run(2)
    expect([s.count['once:shop'], said.length]).toEqual([undefined, 0])
    expect(people.signal(s, 'shop').text).toBe((SPOT as any).shop.text)
    at(-3.6, 8.6)
    run(6)
    speak.mockRestore()
    expect(said).toEqual(expect.arrayContaining(people.WORDS.shop.see))
    expect([s.count['once:shop'], s.track]).toEqual([1, 'shop'])
    expect(people.signal(s, 'shop')).toMatchObject({ text: 'Включить сирену в машине' })
    expect(g.goal().at).toBe(car())
    // At the crossing, six or seven metres away from the nearest one, nobody has noticed him.
    expect(crowd().some((f: any) => f.alert)).toBe(false)
  }, 60000)

  it('the horn of another car is not enough: some of them turn round, and she says what it takes', async () => {
    await ready()
    // With pictures, for only there time goes on for what is said.
    const play = (sec: number, each?: () => unknown) => { for (let t = 0; t < sec; t += DT) { Object.assign(s, { hp: 100, food: 100, water: 100 }); g.update(DT); g.animate(DT); each?.() } }
    at(-5, 10.6); play(14)
    const last = crowd().filter((f: any) => !f.lured.to.wall), first = crowd().filter((f: any) => f.lured.to.wall), brown = { x: -12.6, z: 5.9 }
    expect([last.length > 5, first.length > 5]).toEqual([true, true])
    const said = new Set<string>()
    g.patrol.horn(brown)
    play(1.1, () => said.add(text('.voice')))
    const to = (f: any) => Math.abs(Math.atan2(Math.sin(Math.atan2(brown.x - f.x, brown.z - f.z) - f.dir), Math.cos(Math.atan2(brown.x - f.x, brown.z - f.z) - f.dir)))
    expect(last.filter((f: any) => to(f) < 0.6).length).toBeGreaterThan(3)
    expect(first.every((f: any) => to(f) > 1), 'those at the glass hear nothing').toBe(true)
    play(4, () => said.add(text('.voice')))
    expect([...said].map((t) => t.replace(/[\u00a0\u2011]/g, (c) => (c === '\u00a0' ? ' ' : '-')))).toContain(people.WORDS.shop.horn)
    // They have gone nowhere.
    expect(crowd().every((f: any) => far(f, f.lured.home) < 1.6 && !f.alert)).toBe(true)
  }, 60000)
  it('while the siren rests he is told that his work at the door is kept', async () => {
    await ready()
    s.count['once:shop'] = 1; await go(0); await go(5); others()
    Object.assign(s.open, { howl: 0, times: 1, rest: 20 })
    expect(g.patrol.tip).toBe('Спрячьтесь или обыщите дома рядом')
    s.open.shop = 3
    expect(g.patrol.tip).toMatch(/^Дверь сдвинута на \d+%, это сохранится$/)
  }, 60000)
  it('when it howls the picture comes back to him as soon as he wants to go', async () => {
    await ready()
    const look = (sec: number) => { for (let t = 0; t < sec; t += DT) { g.update(DT); g.animate(DT) } }
    howl(); look(1.4)
    expect(g.patrol.wide).toBeGreaterThan(1.3)
    g.stick(1, 0.2); look(2.6); g.stick(0, 0)
    expect(g.patrol.wide).toBeLessThan(1.12)
    // Whoever has started it before he had seen the shop needs no advice any more.
    expect([s.count['once:shop'], s.track]).toEqual([1, 'shop'])
  }, 60000)
  it('two seconds at the car, and all of them go there and see nothing else, back after 45 seconds', async () => {
    await ready('farmer', { 'once:shop': 1 })
    beside()
    // Not while somebody is after him.
    const f = g.spawn('walker', s.x - 3, s.z + 1.5, { alert: true })
    f.wait = 99
    g.use(car())
    expect([g.job, s.open.howl]).toEqual([null, undefined])
    others()
    g.use(car())
    const t = run(4, () => s.open.howl > 0)
    expect(t).toBeGreaterThan(1.9); expect(t).toBeLessThan(2.3)
    // Out of their way, in the lane beside the filling station.
    at(-22.6, 12.2, true)
    // One or two of them may still be on their way around the car to a free place.
    const there = run(20, () => crowd().filter((q: any) => far(q, car()) < 5).length >= lure.size - 1 && crowd().filter((q: any) => q.lured.here).length >= lure.size - 4)
    expect(there, 'all of them are there').toBeTruthy()
    expect(there as number).toBeGreaterThan(5)
    expect(crowd().every((q: any) => !q.alert)).toBe(true)
    // Three metres behind their backs nobody turns round, whether he runs or shoots at somebody else.
    at(-26.4, 6)
    run(2)
    expect(crowd().every((q: any) => !q.alert), 'three metres away').toBe(true)
    const one = crowd().reduce((a: any, q: any) => (far(q, s) < far(a, s) ? q : a))
    at(one.x - 1.4, one.z)
    expect(run(2, () => one.alert), 'but right beside them').toBeTruthy()
    one.hp = 0; g.kill(one)
    for (const q of crowd()) q.alert = false
    // Then it is silent: they stand there for a moment, and go back.
    at(-2, 24)
    expect(run(46, () => !(s.open.howl > 0))).toBeTruthy()
    expect([s.open.times, Math.round(s.open.rest)]).toEqual([1, 28])
    expect(run(22, () => crowd().filter((q: any) => far(q, q.lured.home) < 1.3).length >= lure.size - 2)).toBeGreaterThan(5)
    // The battery has to rest, and it does that three times on one trip.
    beside(); g.use(car())
    expect([g.job, people.signal(s, 'shop').text.startsWith('Сирена отдыхает')]).toEqual([null, true])
    s.open.rest = 0.05; at(-2, 24); run(0.2)
    for (const n of [2, 3]) { howl(); at(-2, 24); s.open.howl = 0.05; run(0.3); expect(s.open.times).toBe(n); if (n < 3) { s.open.rest = 0.05; run(0.2) } }
    beside(); g.use(car())
    expect([g.job, lure.spent(s), people.signal(s, 'shop').text, g.goal().zone]).toEqual([null, true, 'Сирена села до следующей вылазки', 0])
    // On the next trip everybody is there again and so is the battery.
    await go(0); await go(5)
    expect([crowd().length, lure.ready(s), lure.spent(s)]).toEqual([lure.size, true, false])
  }, 90000)

  it('the back door: not as long as they stand before the shop, then in five seconds or in eight, and the heap moves', async () => {
    for (const bar of [true, false]) {
      await ready('farmer', { 'once:shop': 1 })
      if (!bar) s.bag[2] = null
      const o = place()
      at(o.sill.x, o.sill.z)
      run(0.2)
      expect(text('#tip')).toBe(people.WORDS.shop.early)
      g.use(g.nearest())
      expect(g.job).toBe(null)
      howl()
      at(-22.6, 12.2, true); run(9)
      at(o.sill.x, o.sill.z); run(0.3)
      expect(g.nearest()).toBe(o)
      expect(text('#tip')).toBe(bar ? people.WORDS.shop.open : people.WORDS.shop.bare)
      g.use(o)
      // He lets go of it in between: what is done stays done.
      run(1.5)
      const done = s.open.shop
      expect(done).toBeGreaterThan(1)
      at(o.sill.x, o.sill.z - 3); run(0.2); at(o.sill.x, o.sill.z)
      expect([g.job, s.open.shop]).toEqual([null, done])
      g.use(o)
      const t = run(12, () => !!s.follow) as number, whole = 1.5 + t
      expect(whole).toBeGreaterThan(bar ? 3.6 : 6.4); expect(whole).toBeLessThan(bar ? 6.4 : 9.6)
      const { doors } = g.world.place
      expect(doors.find((d: any) => d.id === lure.YARD).free).toBe(true)
      expect(doors.find((d: any) => d.id === lure.SHUT[0]).lock).toBe(null)
      expect(doors.find((d: any) => d.id === lure.SHUT[1]).lock).toBe('bar')
      expect(s.count['out:farmer']).toBe(1)
    }
  }, 120000)

  it('out she comes, saves the hero, they set out, and half way home the siren dies', async () => {
    await ready('farmer', { 'once:shop': 1 })
    howl()
    at(-22.6, 12.2, true); run(9)
    s.open.howl = 6
    const o = place()
    at(o.sill.x, o.sill.z); g.use(o)
    expect(run(12, () => !!s.follow)).toBeTruthy()
    others()
    let scene = false
    expect(run(20, () => { others(); scene ||= g.moment.on; return g.bubble.seen }), 'she asks').toBeTruthy()
    expect([scene, s.open.howl > 0, g.bubble.who.name]).toEqual([true, true, 'Галина'])
    expect(agree()).toBe(true)
    expect(run(6, () => s.follow.go)).toBeTruthy()
    // It howls for as long as they need it.
    const together = (sec: number, each: () => unknown) => run(sec, () => { const m = g.mate; others(); if (far(s, m) > 1.6) { const n = g.world.path(s, m)[0] || m, k = Math.min(1, (3.4 * DT) / Math.max(0.01, far(s, n))); s.x += (n.x - s.x) * k; s.z += (n.z - s.z) * k; g.unstick(s) } s.follow.hp = 100; for (const f of g.foes.filter((q: any) => q.stand || q.pack)) if ((f.age = (f.age || 0) + DT) > 0.8) { f.hp = 0; g.kill(f) } return each() })
    expect(together(60, () => s.follow.wave === 2)).toBeTruthy()
    run(0.1)
    expect(s.open.howl).toBe(0)
    expect(s.z, 'half way').toBeGreaterThan(-9); expect(s.z).toBeLessThan(18)
    // None of the crowd has come after them. But now a few of them have heard where they are, and the others go back to the window.
    expect(crowd().some((f: any) => f.alert)).toBe(false)
    const hunters = () => g.foes.filter((f: any) => String(f.id).startsWith('mob:') && !f.lured && f.alert)
    expect(run(6, () => { s.follow.hp = 100; return hunters().length === lure.CHASE })).toBeTruthy()
    expect(hunters().some((f: any) => f.kind === 'brute')).toBe(false)
    expect(crowd().length).toBe(lure.size - lure.CHASE)
    expect(together(110, () => g.ally.free)).toBeTruthy()
  }, 120000)

  it('the page is loaded again in the middle of it: the siren howls on, whoever has fallen stays away, and the door stays as it was', async () => {
    await ready('gunsmith', { 'once:shop': 1 })
    howl()
    at(-22.6, 12.2, true); run(10)
    const f = crowd()[3]
    f.hp = 0; g.kill(f)
    s.open.shop = 4
    const howls = s.open.howl, save = inv.restore(JSON.stringify(s), null) as any
    expect(save.open).toMatchObject({ howl: howls, times: 1, shop: 4 })
    g.load()
    others()
    expect(crowd().length).toBe(lure.size - 1)
    expect(crowd().every((q: any) => far(q, car()) < 5.2)).toBe(true)
    run(1)
    expect(s.open.howl).toBeCloseTo(howls - 1, 0)
    const o = place(); at(o.sill.x, o.sill.z); g.use(o)
    expect(run(5, () => !!s.follow), 'half of the work was done').toBeLessThan(3.8)
    expect(s.follow.k).toBe('gunsmith')
  }, 90000)

  it('once somebody has been led home from there the shop is a shop again, and its back door stays open', async () => {
    await ready('farmer', { 'once:shop': 1 })
    const box = 'the dumpster in the yard', mine = { t: s.time, g: 0, k: 1, s: [['nails', 7, 0]] }
    s.places[5] = { loot: { '0:-50:-77': mine } }
    g.load(true)
    const f = g.world.place.finds.find((v: any) => v.id === '0:-50:-77')
    expect(f, box).toBeTruthy()
    expect(g.world.place.fill(f).filter(Boolean)).toEqual([{ k: 'nails', n: 7 }])
    Object.assign(s, { folk: { ...s.folk, farmer: { x: 5, z: 12, rot: 0, t: 0 } } })
    s.count['once:yard'] = 1; s.count['out:farmer'] = 1
    g.load(true)
    expect([crowd().length, car(), place().empty]).toEqual([0, undefined, true])
    const { doors } = g.world.place
    expect(doors.find((d: any) => d.id === lure.YARD).free).toBe(true)
    expect(doors.find((d: any) => d.id === lure.SHUT[0]).lock).toBe(null)
    // Those who belong to the town are back between the shelves and on the street.
    expect(g.foes.filter((q: any) => q.x > -20.5 && q.x < -8.8 && q.z > -14 && q.z < -3).length).toBe(6)
  }, 60000)

  it('before anybody knows of her the shop is a shop like every other', async () => {
    await ready('farmer')
    s.folk = {}; delete s.count['call:shop']
    g.load(true)
    expect([crowd().length, place().empty, people.calling(s, 'shop')]).toEqual([0, true, false])
    expect(g.world.place.doors.find((d: any) => d.id === lure.SHUT[0]).lock).toBe(null)
    expect(g.world.place.doors.find((d: any) => d.id === lure.YARD)).toMatchObject({ lock: 'yard', free: false })
  }, 60000)
})
