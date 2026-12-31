import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { FOLK, ITEMS, SPOT } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import * as people from '../../sever/people.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// Somebody is freed and brought home, in the real game: he saves the hero from behind, they fight their way out together,
// only one path leads out, and at home the player says where his tent stands. Only the renderer is made of paper.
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
  Object.assign(window, { innerWidth: 844, innerHeight: 390 })
})
vi.mock('three', async (load) => {
  const real = await load<Record<string, any>>()
  class WebGLRenderer {
    domElement = document.createElement('canvas'); shadowMap = {}; info = { render: {}, memory: {}, programs: [] }
    getPixelRatio() { return 1 }
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} render() {} compile() {}
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})
// The pictures of the farm never come here.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))


const DT = 1 / 25

describe('Sever rescue in the game', () => {
  let g: any, s: any
  const $ = (q: string) => document.querySelector(q) as HTMLElement, text = (q: string) => $(q)?.textContent?.replace(/\s+/g, ' ').trim() || ''
  const empty = () => g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
  const until2 = async (fine: () => boolean) => { for (let i = 0; i < 700 && !fine(); i++) await new Promise((go) => setTimeout(go, 10)); expect(fine()).toBe(true) }
  // To the farm and into the town only an engine gets him, to the hospital only the car. One tap ends the last stretch of the road.
  const CAR = { bigwheel: 1, v8: 1, radiator: 1, gearbox: 1, pump: 1, battery: 1 }
  const go = async (zone: number) => {
    if (g.panel.mode) g.panel.close(true)
    if (zone > 3 && zone < 7) s.built.push({ t: 'moto', x: 12, z: 15, rot: 0, store: Array(30).fill(null) })
    if (zone === 6) { s.built.push({ t: 'garage', x: 0, z: 14, rot: 0, grade: 2 }, { t: 'carbay', x: -10, z: -5, rot: 0, car: 1 }); Object.assign(s.grom, { on: { ...CAR }, hp: 100 }) }
    g.travel(zone)
    await until2(() => { g.runner?.act('skip'); return s.zone === zone && !g.paused })
    empty()
  }
  // Plays on for a while. alone: nobody disturbs them, the hero is never hungry.
  const run = (sec: number, alone = true, each?: () => unknown) => { for (let t = 0; t < sec && g.panel.mode !== 'dialog'; t += DT) { if (alone) empty(); Object.assign(s, { food: 100, water: 100 }); if (!alone) s.hp = 100; g.update(DT); if (each?.()) return true } return false }
  const choose = () => { const b = $('[data-op="choose:0"]'); expect(b, 'a window with a button').toBeTruthy(); b.click() }
  const place = () => g.world.objects.find((o: any) => o.who), entrance = () => ({ x: g.world.start[0], z: g.world.start[1] })
  const far = (a: any, b: any) => Math.hypot(a.x - b.x, a.z - b.z)

  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const it2 = await import('../../sever/game.js')
    await it2.ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  }, 60000)
  beforeEach(async () => {
    if (g.panel.mode) g.panel.close(true)
    if (g.builder.on) g.builder.close()
    empty()
    // Whoever was on his way in the test before is brought home, so that nobody holds the hero up.
    if (s.zone) { if (g.mate) s.follow ??= { k: g.mate.k, hp: 100, left: 0 }; await go(0) }
    s.grom = { ...s.grom, on: {} }
    Object.assign(s, { hp: 100, food: 100, water: 100, step: 99, wave: 0, buff: null, skills: {}, folk: {}, follow: null, built: [{ t: 'bike', x: 15, z: 15, rot: 0, store: Array(15).fill(null) }], prints: [], track: 'main', open: {}, cast: { trailer9: 'smelter', wagon10: 'gunsmith', cell: 'carpenter', cab: 'mechanic', shop: 'farmer' } })
    for (const k of Object.keys(s.count)) if (/^(out|freed|craft|once|own|met|way):/.test(k)) delete s.count[k]
    Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'once:gate': 1, 'once:zipgun': 1, 'open:chest': 1, 'open:truck': 1, call: 1, 'zone:3': 1 })
    s.gear = { weapon: inv.make('machete'), gun: null, knife: null, back: { k: 'pack', n: 1 }, quick: null, head: null, body: null, legs: null, feet: null }
    s.bag.fill(null)
    s.bag[0] = inv.make('axe'); s.bag[1] = inv.make('pick'); s.bag[2] = inv.make('crowbar')
    s.chest.fill(null)
    s.roads = Object.fromEntries(Object.keys(g.ROADS).map((id) => [id, { v: 2, been: true, open: true, dead: g.ROADS[id].groups.flatMap((v: any) => Array.from({ length: v.n }, (_, i) => v.id + (i + 1))) }]))
    g.setAuto(false)
  })

  const stop = () => { for (let i = 0; i < 5 && g.panel.mode; i++) g.panel.close(true) }
  // Who sits where: this one at this place, the others somewhere else, never two of them in the same wood or town.
  const cast = (p: string, who: string) => { const rest = Object.keys(FOLK).filter((k) => k !== who), zones = new Set([(SPOT as any)[p].zone]), free = Object.keys(SPOT).filter((v) => { const { zone } = (SPOT as any)[v]; return !zones.has(zone) && zones.add(zone) }); s.cast = { [p]: who, ...Object.fromEntries(rest.map((k, i) => [free[i], k])) } }
  // The place is opened, whatever that takes elsewhere: he steps out. Up to the beginning of what comes then.
  async function open(p: string, who = s.cast[p]) {
    cast(p, who)
    // As long as nobody lives with him only whoever has been heard is there.
    for (const k of Object.keys(s.count)) if (/^(call|out|met|way)/.test(k)) delete s.count[k]
    s.follow = null
    // Nothing of a wood is left to chance: what has happened there is marked on his map, with its seed.
    const { zone, box } = (SPOT as any)[p]
    s.wild = { trips: 0 }
    s.signs = zone > 8 ? [{ spot: { 9: 'oak1', 10: 'deep1' }[zone as 9 | 10], kind: { wagon: 'train', trailer: 'trailer' }[box as 'wagon' | 'trailer'], left: 99, told: 1, seen: 1, seed: 21 }] : []
    s.count[people.heard(p)] = s.count['zone:' + (SPOT as any)[p].zone] = 1
    await go((SPOT as any)[p].zone)
    const o = place(), t = g.world.taps.find((q: any) => q.person === o)
    Object.assign(s, { x: o.sill.x, z: o.sill.z, l: o.l || 0 })
    // Behind a locked door: that is opened first, see severKnock.test.ts.
    if (t) { g.unstick(s); g.use(t.hand); expect(run(7, true, () => s.follow), 'the door of the ' + p).toBe(true) } else g.unbar(o)
    empty()
  }
  // The hero says yes to whoever asks him. A tap in the first moment would not count.
  const agree = () => { const now = vi.spyOn(performance, 'now').mockReturnValue(performance.now() + 5000); const ok = g.bubble.yes(); now.mockRestore(); return ok }
  // Up to his question, yes, and off. Returns everything he has said.
  async function free(p: string, who?: string) {
    const said: string[] = [], speak = vi.spyOn(g.bubble, 'say').mockImplementation(((_: unknown, text: string) => { said.push(text) }) as never)
    await open(p, who)
    expect(run(20, true, () => g.bubble.seen), 'he is free, and asks').toBe(true)
    said.push(g.bubble.text)
    expect(agree()).toBe(true)
    expect(run(6, true, () => s.follow.go), 'they set out').toBe(true)
    speak.mockRestore()
    empty()
    return said.join(' ')
  }
  const stands = () => g.foes.filter((f: any) => f.pack)
  // Both walk on together, nobody can do anything to the hero, and whoever stands in the way falls over after a while.
  const together = (sec: number, each?: () => unknown, hard = 0.7) => run(sec, false, () => {
    // Between houses he goes around the corners.
    const m = g.mate, d = far(s, m), n = (g.world.place && d > 1.6 && g.world.path(s, m)[0]) || m, k = Math.min(1, (3.2 * DT) / Math.max(0.01, far(s, n)))
    if (!g.auto && !m.down && d > 1.6) { s.x += (n.x - s.x) * k; s.z += (n.z - s.z) * k; g.unstick(s) }
    s.follow.hp = Math.max(60, s.follow.hp)
    for (const f of stands()) if ((f.age = (f.age || 0) + DT) > hard) { f.hp = 0; g.kill(f) }
    return each?.()
  })

  // Every place once, with one after the other of them, and everybody once at the first place.
  const PEOPLE = Object.keys(FOLK), pairs = [...Object.keys(SPOT).map((p, i) => [p, PEOPLE[i % PEOPLE.length]]), ...PEOPLE.map((k) => ['cell', k])].filter(([p, k], i, all) => all.findIndex((q) => q[0] === p && q[1] === k) === i)
  for (const [p, who] of pairs) {
    it(who + ' at the ' + p + ': he saves the hero from behind, once, and nobody is hurt', async () => {
      await open(p, who)
      const windows = vi.spyOn(g.panel, 'open')
      // Out he comes. Before that nothing special happens.
      expect(run(12, true, () => g.moment.on), 'it begins').toBe(true)
      const { x, z, hp } = s, m = g.mate, bodies = g.corpses.length
      let least = 99, slow = 1, seen = 0, t = 0
      for (; t < 9 && g.moment.on; t += DT) {
        g.update(DT)
        expect([s.x, s.z, s.hp]).toEqual([x, z, hp])
        expect([m.x, m.z, m.g.position.y].every(Number.isFinite)).toBe(true)
        slow = Math.min(slow, g.moment.pace)
        const f = g.foes.find((q: any) => q.id === 'moment')
        if (f) { seen++; least = Math.min(least, far(f, s)); expect(document.body.classList.contains('scene')).toBe(true) }
        // Nothing can be pressed as long as it lasts.
        if (g.moment.on) { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyI' })); expect(g.panel.mode).toBeFalsy() }
      }
      // Between the shelves and the door of the store room nobody can leap at him. There they only talk.
      if (p === 'store' && !seen) return void expect(run(8, true, () => g.bubble.seen), 'he asks').toBe(true)
      expect([seen > 20, slow < 0.4, least > 0.9]).toEqual([true, true, true])
      expect(t, 'about three seconds').toBeGreaterThan(2.4)
      expect(t).toBeLessThan(5.6)
      // The one who came lies before his feet, the picture is as before, and it does not come again.
      expect(g.corpses.length).toBe(bodies + 1)
      expect(far(g.corpses.at(-1), s)).toBeLessThan(2)
      expect([document.body.classList.contains('scene'), g.moment.on, g.moment.pace, g.foes.length]).toEqual([false, false, 1, 0])
      // Right after it he speaks, without a window, and it does not begin a second time.
      let again = false
      expect(run(8, true, () => { again ||= g.moment.on; return g.bubble.seen }), 'he asks').toBe(true)
      expect([again, windows.mock.calls.length, g.bubble.who === g.mate]).toEqual([false, 0, true])
      windows.mockRestore()
    }, 60000)
  }

  it('it goes the same way in small and in large steps of the clock, and stops with the place', async () => {
    for (const step of [1 / 240, 0.4]) {
      await open('trailer9', 'smelter')
      run(12, true, () => g.moment.on)
      const bodies = g.corpses.length
      let t = 0
      for (; t < 9 && g.moment.on; t += step) g.update(step)
      expect([g.moment.on, g.corpses.length - bodies]).toEqual([false, 1])
      expect(t).toBeLessThan(6)
      stop()
      s.follow = null
      await go(0)
    }
    await open('wagon10', 'gunsmith')
    run(12, true, () => g.moment.on)
    g.update(0.5)
    g.load()
    expect([g.moment.on, g.moment.due, document.body.classList.contains('scene'), g.foes.some((f: any) => f.id === 'moment')]).toEqual([false, false, false, false])
    // The page was gone in the middle of it: they talk, that one does not come a second time.
    let again = false
    expect(run(9, true, () => { again ||= g.moment.on; return g.bubble.seen })).toBe(true)
    expect(again).toBe(false)
  }, 60000)

  it('whoever is at the throat of the hero is fought first, and he helps', async () => {
    await open('wagon10', 'smelter')
    run(12, true, () => g.moment.on)
    expect(g.moment.on).toBe(true)
    // From the beginning, with somebody beside him.
    await open('wagon10', 'smelter')
    let f: any = null
    run(8, false, () => { s.hp = 100; if (!f && !g.mate.out) { f = g.spawn('walker', s.x - 1.6, s.z + 1.4, { alert: true }); f.wait = 9 } return f && (g.moment.on || g.bubble.seen) })
    expect([!!f, g.foes.includes(f), g.moment.on]).toEqual([true, false, true])
  }, 60000)

  for (const p of Object.keys(SPOT)) {
    it('out of the ' + p + ': he goes ahead by himself, three times they are stopped, and only at the path they get out', async () => {
      const who = s.cast[p] || PEOPLE[Object.keys(SPOT).indexOf(p) % PEOPLE.length], said = await free(p, who)
      expect([s.follow.k, people.nameOf(s, who), g.mate.name]).toEqual([who, (FOLK as any)[who].name, (FOLK as any)[who].name])
      expect(said).toContain((FOLK as any)[who].name)
      expect(said).not.toMatch(/undefined|null|NaN|[—–]/)
      // His weapon stays in his own hands until they are at home.
      expect([g.mate.tool.k, g.mate.tool.mesh.parent === g.mate.hold, Object.values(s.gear).some((o: any) => o?.k === g.mate.tool.k)]).toEqual([(FOLK as any)[who].own[0], true, false])
      const { box, room } = (SPOT as any)[p], m = () => g.mate, start = far(m(), entrance()), here = { x: s.x, z: s.z }, high = !!s.l
      expect(start, 'deep in the place').toBeGreaterThan(box ? 12 : room ? 20 : 24)
      expect([s.follow.wave, s.follow.left]).toEqual([0, 0])
      // The hero does not move at all: he goes on all the same, at the pace of somebody who walks.
      const stood = { x: m().x, z: m().z }
      run(2.4)
      expect([s.x, s.z]).toEqual([here.x, here.z])
      // Around a wagon or a trailer first, and out of a house through its door, wherever that is.
      if (!room) expect(start - far(m(), entrance()), 'towards the path').toBeGreaterThan(box ? 0.5 : 2)
      expect(far(m(), stood)).toBeGreaterThan(box || room ? 1.5 : 2.5)
      expect(far(m(), stood)).toBeLessThan(2.4 * 3.2)
      // Another border does not lead out with him, and the right one not before the way is free.
      const [ex, ez] = [entrance().x, entrance().z], side = Math.abs(ex) > Math.abs(ez), at = { x: s.x, z: s.z, l: s.l || 0 }, him = { x: m().x, z: m().z, l: m().l || 0 }
      const out = side ? { x: Math.sign(ex) * (g.world.edge + 1), z: ez } : { x: ex, z: Math.sign(ez) * (g.world.edge + 1) }
      for (const q of [side ? { x: -Math.sign(ex) * (g.world.edge + 1), z: 0 } : { x: 0, z: -Math.sign(ez) * (g.world.edge + 1) }, { x: ex, z: ez }, out]) { Object.assign(s, q, { l: 0 }); run(0.1); expect(g.panel.mode).toBeFalsy() }
      Object.assign(s, at); Object.assign(m(), him); empty()
      Object.assign(s.follow, { wave: 0, left: 0 }); g.ally.go(m())
      // The golden arrow at the edge of the picture leads there, also when the path lies far below it, behind the camera.
      const goal = g.goal().at, dx = goal.x - s.x, dz = goal.z - s.z, YAW = 0.62
      // Upstairs the stairs come first.
      if (!high) expect(Math.hypot(goal.x - ex, goal.z - ez), 'the path is his goal').toBeLessThan(7)
      // The picture needs a moment to come after him.
      for (let i = 0; i < 150; i++) g.animate(1 / 30)
      const [px, py] = $('#waypoint').style.transform.match(/-?[\d.]+(?=px)/g)!.map(Number), right = dx * Math.cos(YAW) - dz * Math.sin(YAW), down = dx * Math.sin(YAW) + dz * Math.cos(YAW)
      if (Math.abs(right) > 8) expect(Math.sign(px - innerWidth / 2), p + ' right ' + right.toFixed(0)).toBe(Math.sign(right))
      if (Math.abs(down) > 8) expect(Math.sign(py - innerHeight / 2), p + ' down ' + down.toFixed(0)).toBe(Math.sign(down))
      // One stand after the other, each of them bigger. On a short way the last one comes while somebody of the one before is still
      // there: only where the new ones begin counts, far enough from both of them.
      const came: number[] = []
      let wave = 0
      if (room) g.setAuto(true)
      expect(together(room ? 170 : 110, () => {
        if (s.follow.wave !== wave) { wave = s.follow.wave; came.push(s.follow.left); for (const f of stands()) if (String(f.id).startsWith('stand' + wave + '.')) { expect(far(f, s)).toBeGreaterThan(7); expect(far(f, m())).toBeGreaterThan(6) } }
        return g.ally.free
      }), 'they get through').toBe(true)
      if (room) g.setAuto(false)
      expect(s.l || 0, 'both of them are out of the house').toBe(0)
      expect(came.length).toBe(3)
      expect(came[0]).toBeGreaterThanOrEqual(4)
      expect(came[2]).toBe(Math.max(...came))
      expect(text('#banner')).toContain('Путь свободен!')
      // The hero is faster and stands at the border first: he is told to wait, and as soon as the man is there the map opens by
      // itself, without one step back.
      Object.assign(s, out)
      run(0.2)
      expect([!!g.panel.mode, m().there, text('#toast')]).toEqual([false, false, expect.stringMatching(/Дождитесь (его|её)/)])
      for (let i = 0; i < 300 && !g.panel.mode; i++) { s.hp = 100; run(0.1) }
      expect([g.panel.mode, far(m(), entrance()) < 6], 'he has come to the path').toEqual(['map', true])
      g.panel.close(true)
      Object.assign(s, { x: ex, z: ez })
      expect(together(30, () => m().there), 'he waits at the path').toBe(true)
      expect(far(m(), entrance())).toBeLessThan(2)
      Object.assign(s, { x: ex, z: ez })
      run(0.2)
      Object.assign(s, out)
      run(0.2)
      expect(g.panel.mode).toBe('map')
      g.panel.close(true)
    }, 90000)
  }

  it('he waits for a hero who stays behind, calls him, and comes back for him', async () => {
    await free('trailer9')
    const m = g.mate
    // Nobody comes in between here.
    s.follow.wave = 3
    const here = { x: s.x, z: s.z }
    let most = 0, still = 0, said = ''
    const speak = vi.spyOn(g.bubble, 'say').mockImplementation(((who: unknown, text: string) => { if (who === m && far(m, s) > 8.6) said ||= text }) as never)
    run(8, true, () => { most = Math.max(most, far(m, s)); if (far(m, s) > 8.6) still += DT })
    speak.mockRestore()
    expect(most).toBeGreaterThan(8.6)
    expect(most, 'not out of sight').toBeLessThan(11)
    expect(still, 'he stands and looks back').toBeGreaterThan(2)
    expect(said.length).toBeGreaterThan(2)
    expect(run(12, true, () => far(m, here) < 3), 'then he comes back').toBe(true)
    // The hero is in need far away from him: he does not wait six seconds then.
    run(3.4)
    expect(far(m, s)).toBeGreaterThan(6)
    for (const [x, z] of [[1.4, 1.2], [-1.4, 1.2], [0, 1.7]]) { const f = g.spawn('walker', s.x + x, s.z + z, { alert: true }); f.fond = 1; f.hp = 400 }
    expect(run(5, false, () => far(m, s) < 3.4), 'he runs to help').toBe(true)
  }, 60000)

  for (const who of Object.keys(FOLK)) {
    it(who + ' fights with what is his: he goes for them, strikes, throws them back and kills, and the hero stays out of it', async () => {
      await free('trailer9', who)
      const m = g.mate, gun = m.tool.way === 'gun', kills = s.kills, sleeper = g.spawn('walker', m.x + 6, m.z + 7, {})
      Object.assign(s.follow, { wave: 3, left: 0 })
      Object.assign(s, { x: m.x - 1.5, z: m.z - 1.5 })
      const f = g.spawn('walker', m.x + 3.4, m.z + 3.4, { alert: true })
      let hits = 0, hp = f.hp, thrown = 0, near = 9, t = 0
      s.follow.hp = 100
      for (; t < 14 && g.foes.includes(f); t += DT) {
        Object.assign(s, { hp: 100, food: 100, water: 100 })
        sleeper.alert = false; Object.assign(sleeper, { x: m.x + 6, z: m.z + 7 })
        g.update(DT)
        expect(far(m, s), 'he does not stand in the hero').toBeGreaterThan(0.2)
        if (f.hp < hp) { hits++; hp = f.hp; thrown = Math.max(thrown, Math.hypot(f.push.x, f.push.z)); near = Math.min(near, far(f, m)) }
      }
      expect(g.foes.includes(f), 'he gets him').toBe(false)
      expect([s.kills - kills, s.follow.his]).toEqual([1, 1])
      // A sword, and a wrench of two kilos, may be enough at the first blow.
      expect(hits).toBeGreaterThan(['smelter', 'farmer', 'mechanic'].includes(who) ? 0 : 1)
      expect(thrown).toBeGreaterThan(1)
      expect(near).toBeLessThan(gun ? 9.2 : 2.6)
      // Numbers of his own over the zombie, and a body like any other.
      expect(document.querySelector('#floats .ally')).toBeTruthy()
      expect(g.corpses.some((c: any) => far(c, f) < 0.5)).toBe(true)
      // Whoever has not noticed them hears nothing of it.
      expect(g.foes.includes(sleeper) && sleeper.hp).toBe(40)
    }, 60000)
  }

  it('he never fires through the hero', async () => {
    await free('trailer9', 'gunsmith')
    const m = g.mate
    Object.assign(s.follow, { wave: 3, left: 0 })
    const f = g.spawn('walker', m.x + 5, m.z, { alert: true })
    for (let t = 0; t < 4; t += DT) {
      // Exactly between them, wherever he goes.
      Object.assign(f, { x: m.x + 5, z: m.z, wait: 9 })
      Object.assign(s, { hp: 100, x: m.x + 2.2, z: m.z })
      g.update(DT)
    }
    expect(f.hp).toBe(40)
    // He steps aside: now he may.
    for (let t = 0; t < 4 && f.hp === 40; t += DT) { Object.assign(f, { x: m.x + 5, z: m.z, wait: 9 }); Object.assign(s, { hp: 100, x: m.x - 1, z: m.z + 2 }); g.update(DT) }
    expect(f.hp).toBeLessThan(40)
  }, 60000)

  it('the page is loaded again in the middle of a stand: as many as were left come once more, and nothing that is over', async () => {
    await free('trailer9')
    expect(together(60, () => s.follow.wave === 2 && s.follow.left > 0, 1.2)).toBe(true)
    run(0.4, false)
    const { wave, left, his } = s.follow, save = inv.restore(JSON.stringify(s), null) as any
    expect(save.follow).toMatchObject({ wave, left, go: 1, met: 1 })
    g.load()
    expect(g.foes.length ? stands().length : 0).toBe(0)
    empty()
    run(0.3, false)
    expect([s.follow.wave, s.follow.left, s.follow.his, g.mate.down]).toEqual([wave, left, his, false])
    expect(stands().length).toBeGreaterThan(0)
    expect(together(60, () => g.ally.free)).toBe(true)
    expect(s.follow.wave).toBe(3)
  }, 90000)

  it('somebody who was on his way before there were stands goes on from where he is', async () => {
    await free('cell')
    const m = g.mate, e = entrance(), o = place(), at = { x: o.x + (e.x - o.x) * 0.5, z: o.z + (e.z - o.z) * 0.5 }
    s.follow = { k: s.follow.k, hp: 80, left: 7, x: at.x, z: at.z, met: 1, go: 1 }
    Object.assign(s, at)
    g.unstick(s)
    g.load()
    empty()
    run(0.3, false)
    expect(m).not.toBe(g.mate)
    // Two of them lie behind him already: only the last ones are still to come.
    expect(s.follow.wave).toBe(2)
    expect(together(60, () => g.ally.free)).toBe(true)
  }, 90000)

  it('stops when he is hurt too badly, and goes on when the hero has helped him up', async () => {
    await free('trailer9')
    s.follow.wave = 3
    run(1.4)
    // Over his head stands how he is.
    const long = g.mate.bar.scale.x
    s.follow.hp = 50
    run(0.1)
    expect([g.mate.bar.visible, g.mate.bar.scale.x < long * 0.7]).toEqual([true, true])
    // When it is quiet he binds up his wounds.
    run(4)
    expect(s.follow.hp).toBeGreaterThan(53)
    Object.assign(s, { x: g.mate.x + 1, z: g.mate.z })
    g.ally.hurt(g.mate, 900)
    run(0.5)
    const at = { x: g.mate.x, z: g.mate.z }
    // He lies there, and they leave him alone.
    const f = g.spawn('walker', at.x + 1, at.z, { alert: true })
    run(3, false)
    expect([g.mate.down, far(g.mate, at) < 0.05, s.follow.hp, f.mark]).toEqual([true, true, 0, false])
    empty()
    Object.assign(s, { x: at.x + 0.8, z: at.z })
    g.use(g.mate)
    run(3)
    expect([g.mate.down, s.follow.hp >= 60]).toEqual([false, true])
    run(4)
    expect(far(g.mate, at)).toBeGreaterThan(2)
  }, 60000)

  it('in automatic mode the hero goes with him and does not stop for twigs', async () => {
    await free('trailer9')
    s.follow.wave = 3
    g.setAuto(true)
    const start = far(s, entrance())
    run(9, true, () => { expect(far(s, g.mate)).toBeLessThan(6) })
    expect(start - far(s, entrance())).toBeGreaterThan(12)
    expect(g.auto).toBe(true)
    g.setAuto(false)
  }, 60000)

  it('at home the player says where he lives, and what he has fought with is given away then, once', async () => {
    await free('trailer9')
    const tool = (FOLK as any).smelter.own[0], has = () => [...Object.values(s.gear), ...s.bag, ...s.chest].filter((v: any) => v?.k === tool).length
    expect(has()).toBe(0)
    await go(0)
    const [k] = Object.keys(s.folk), again = () => inv.restore(JSON.stringify(s), null) as any
    expect([k, s.follow, s.folk[k].raw, g.mate]).toEqual(['smelter', null, 1, null])
    // The title of the place and the card of what he has brought go first, by the clock on the wall.
    $('#banner').className = ''
    document.querySelectorAll('.brought').forEach((e) => e.remove())
    expect(run(9, true, () => g.bubble.seen), 'he wants to know where he may sleep').toBe(true)
    // The page is gone before he has chosen: nothing is lost.
    expect(again().folk.smelter.raw).toBe(1)
    expect(agree()).toBe(true)
    // It is green where it comes up: he may leave it there with one press.
    expect([g.builder.on, g.builder.hand?.t, g.builder.hand?.folk, g.builder.hand?.no]).toEqual([true, 'camp', 'smelter', ''])
    const spot = [[-12, 10], [-14, 2], [-10, -8], [-15, 12], [8, 12], [-6, 14]].find(([x, z]) => { g.builder.aim(x, z); return !g.builder.hand.no })!
    expect(spot, 'a free place').toBeTruthy()
    const { x, z } = g.builder.hand
    for (let i = 0; i < 4 && g.builder.on; i++) { g.builder.put(); g.builder.look?.(1) }
    expect([g.builder.on, s.folk.smelter.x, s.folk.smelter.z, s.folk.smelter.raw]).toEqual([false, x, z, undefined])
    expect([has(), s.count['own:smelter']]).toEqual([1, 1])
    // He is a miner: a mine is what he asks for first.
    expect(people.line(s, 'smelter')).toMatchObject({ id: 'mine', who: 'smelter' })
    expect(again().folk.smelter).toMatchObject({ x, z })
  }, 60000)

  it('when the hero faints on the way, the door stays open and one word is enough the next time', async () => {
    await free('trailer9')
    run(2)
    const f = g.spawn('heavy', s.x + 0.9, s.z, { alert: true }), { name } = (FOLK as any).smelter
    f.fond = 1
    for (let i = 0; i < 300 && g.panel.mode !== 'dialog'; i++) { s.hp = Math.min(s.hp, 1); f.x = s.x + 0.9; f.z = s.z; g.update(DT) }
    expect([text('.dialog h1'), text('.dialog p').includes(name)]).toEqual(['Вы потеряли сознание', true])
    expect(text('.dialog p')).not.toMatch(/undefined|null|NaN/)
    choose()
    await until2(() => s.zone === 0 && !g.paused)
    expect([s.follow, people.waits(s, 'smelter'), people.open(s, 'smelter')]).toEqual([null, true, true])
    await go(9)
    const o = place()
    Object.assign(s, { x: o.sill.x, z: o.sill.z })
    // He stands before his open door. Nobody comes from behind a second time: one word, and off, with only a few of them in
    // the way.
    let scene = false
    expect(run(12, true, () => { scene ||= g.moment.on; return g.bubble.seen })).toBe(true)
    expect(agree()).toBe(true)
    expect(run(6, true, () => { scene ||= g.moment.on; return s.follow?.go })).toBe(true)
    expect([s.follow.k, s.follow.again, scene]).toEqual(['smelter', 1, false])
    let most = 0
    expect(together(90, () => { most = Math.max(most, s.follow.left); return g.ally.free })).toBe(true)
    expect([s.follow.wave, most <= 4]).toEqual([2, true])
  }, 90000)
})
