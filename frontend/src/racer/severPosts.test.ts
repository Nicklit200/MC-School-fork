import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import { Group } from 'three'
// @ts-ignore: plain JS game module
import { createWorld } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import { fresh, restore } from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { FOES } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { LANDS, setOut, turned } from '../../sever/wild.js'
// @ts-ignore: plain JS game module
import { KINDS, MOST, announce, arriving, createHappening, find, finish, happens, passing } from '../../sever/events.js'
// @ts-ignore: plain JS game module
import * as P from '../../sever/posts.js'
// @ts-ignore: plain JS game module
import { CALM, EARS, THEN, createRadio } from '../../sever/radio.js'
// @ts-ignore: plain JS game module
import { carries } from '../../sever/haul.js'
// @ts-ignore: plain JS game module
import * as knock from '../../sever/knock.js'
// @ts-ignore: plain JS game module
import { createChart } from '../../sever/mapcard.js'
// @ts-ignore: plain JS game module
import { MOST as FITS } from '../../sever/bubble.js'
// @ts-ignore: plain JS game module
import { random } from '../../sever/loot.js'
import { gaps, pockets, tell, things, walk } from './severGaps'

// The posts on the roads that are still held: who hears of the first one, what each of them looks like, and the line of three.

vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
})

const can = () => true
// Somebody who has been in the oak wood and has made himself a pistol.
const hunter = (more: object = {}) => { const s = Object.assign(fresh(), { trips: 20, wild: { trips: 6, air: 20 }, x: 0, z: 0 }, more) as any; Object.assign(s.count, { 'zone:9': 2, 'zone:1': 5, 'craft:pistol': 1 }); return s }
const set = (s: any, reach: (z: number) => boolean = can) => {
  const said: any[] = [], heard: any[] = [], g = { s, dice: () => 0.1, play: (...a: any[]) => heard.push(a), save: vi.fn(), speak: (t: string) => said.push(t), after: (_: number, fn: () => void) => fn(), say: (who: any, list: string[]) => said.push(list), can: reach }
  return { said, heard, radio: createRadio(g) as any }
}
// He is at home and nobody wants anything from him for a while.
const quiet = (radio: any, sec = 30) => { let n = 0; for (let t = 0; t < sec; t += 0.25) if (radio.call(t)) n++; return n }
// He goes to the one that waits for him and stands in the middle of it.
function there(s: any) {
  const sign = s.signs.find((q: any) => q.waits), { zone } = P.THREE[sign.no - 1]
  s.bound = sign.spot; setOut(s, zone, random(s.trips * 7 + 3)); s.zone = zone
  const world = createWorld(new Group(), s, true) as any, foes = world.spawns.map((f: any) => ({ ...f, hp: 90 })), h = createHappening({ s, world, foes, speak() {}, save() {}, busy: () => false }) as any
  h.enter(); Object.assign(s, { x: h.stage.x, z: h.stage.z }); h.tick(1)
  return { zone, sign, world, foes, h, box: world.place.finds.find((f: any) => f.o.prize), men: foes.filter((f: any) => f.keeps) }
}
const home = (s: any) => { setOut(s, 0); s.zone = 0; s.trips++ }

describe('Sever posts: who hears of the first one', () => {
  it('whoever owns a real gun or has owned one, and has been in the oak wood', () => {
    const s = hunter()
    expect(P.armed(s)).toBe(true)
    delete s.count['craft:pistol']
    expect([P.armed(s), P.next(s, can)]).toEqual([false, null])
    // In his hand, in a box at home, in the boot of the car: it is his. A thing of wood and tape is none.
    for (const more of [{ gear: { ...s.gear, gun: { k: 'shotgun', n: 1, w: 3 } } }, { chest: [null, { k: 'smg', n: 1, w: 3 }] }, { built: [{ t: 'bike', store: [{ k: 'rifle', n: 1, w: 9 }] }] }]) expect(P.armed({ ...s, ...more })).toBe(true)
    expect(P.armed({ ...s, gear: { ...s.gear, gun: { k: 'zipgun', n: 1, w: 3 } } })).toBe(false)
    s.count['get:pistol'] = 1
    expect(P.next(s, can)).toMatchObject({ kind: 'post', spot: 'oak1', waits: 1, first: 1, no: 1 })
    expect(P.next(s, () => false)).toBeNull()
    s.count['zone:9'] = 0
    expect(P.next(s, can)).toBeNull()
  })
  it('once, with bursts from far away before the voice, although the set has spoken already and two others are marked', () => {
    const s = hunter({ signs: [{ spot: 'pine2', kind: 'moto', left: 2, told: 1 }, { spot: 'deep1', kind: 'train', left: 3, told: 1 }] }), { said, heard, radio } = set(s)
    // Nobody has touched the glass yet, so nobody could hear it: it waits for that, but not for ever.
    expect(radio.call(CALM + EARS - 0.5)).toBe(false)
    expect(quiet(radio)).toBeGreaterThan(THEN * 3)
    expect(heard.map((v) => v[0])).toEqual(['fire-far', 'ether'])
    // It comes from the side on which it lies: to the west, that is left.
    expect(heard[0][3]).toBeLessThan(-0.5)
    expect(said).toEqual([['Кшш... Застава к западу от вас не отвечает.', 'Но стреляет.'], 'В дубраве стреляют. Очередями.'])
    expect(s.signs.map((q: any) => q.kind)).toEqual(['moto', 'train', 'post'])
    expect(s.signs[2]).toMatchObject({ ...P.FIELD, form: 'road' })
    s.trips += 2
    expect(quiet(radio)).toBe(0)
    expect(said.length).toBe(2)
  })
  it('and nobody who has no gun or cannot get there', () => {
    const a = hunter(), b = hunter(); delete a.count['craft:pistol']
    expect([quiet(set(a).radio), quiet(set(b, (z) => z === 1).radio)]).toEqual([0, 0])
    expect([a.signs || [], b.signs || []].flat().filter((q: any) => q.kind === 'post')).toEqual([])
  })
  it('waits for him, however long he is somewhere else, also over a new start, and takes no room from the others', () => {
    const s = hunter(); quiet(set(s).radio)
    for (let i = 0; i < 9; i++) { arriving(s, 'mine1'); arriving(s, null) }
    expect(s.signs.length).toBe(1)
    const again = restore(JSON.stringify(s), null) as any
    expect(again.signs).toEqual(s.signs)
    again.wild = { trips: 4 }
    for (let i = 0; i < 6; i++) announce(again, can, random(i + 3))
    expect([passing(again).length, again.signs.length]).toEqual([MOST, MOST + 1])
    expect((restore(JSON.stringify(again), null) as any).signs.length).toBe(MOST + 1)
    // What he finds himself pushes out one of the others, never the one that waits.
    again.wild = { zone: 1, spot: 'pine1', seed: 5, ground: 'glade', sky: 'day', event: 'den', trips: 4 }; find(again)
    expect(again.signs.filter((q: any) => q.waits).length).toBe(1)
    // On the map stands that it waits, and for the others how long they are still there.
    const chart = createChart({ g: { journey: () => ({}), events: KINDS }, s: again, btn: () => '', art: () => '', at: () => [9, 'oak1'] } as any) as any
    expect(chart.view()).toContain('ждёт вас')
  })
})

describe('Sever posts: what each of them looks like', () => {
  it('never the same twice in a row, every third one from behind, and every kind of it once from there', () => {
    const list = Array.from({ length: 18 }, (_, n) => P.look(n))
    expect(list[0]).toEqual({ form: 'road', back: 0 })
    for (let i = 1; i < list.length; i++) expect(list[i].form).not.toBe(list[i - 1].form)
    expect(list.map((q) => q.back).join('')).toBe('001'.repeat(6))
    expect(new Set(list.filter((q) => q.back).map((q) => q.form)).size).toBe(3)
    expect(new Set(list.filter((q) => !q.back).map((q) => q.form)).size).toBe(3)
  })
  it('the wood is drawn again until he does not come from above', () => {
    const s = hunter(); s.count.posts = 1
    for (let i = 0; i < 60; i++) { s.signs = [{ spot: 'oak2', kind: 'post', left: 3, told: 1 }]; s.bound = 'oak2'; setOut(s, 9, random(i * 31 + 7)); expect(turned(s.wild.seed)).not.toBe(2) }
    // The first one: from below, and always the same.
    expect(turned(P.FIELD.seed)).toBe(0)
  })
  const wood = (zone: number, seed: number, more: object) => { const s = Object.assign(fresh(), { zone, trips: 30 }) as any; s.wild = { zone, spot: { 1: 'pine1', 9: 'oak1', 11: 'black1' }[zone], seed, ground: 'road', sky: Object.keys(LANDS[zone].skies)[0], event: 'post', trips: 4, dry: 0, past: [], last: [], ...more }; return createWorld(new Group(), s, true) as any }
  const near = (o: any, x: number, z: number) => { if (o.round) return Math.max(0, Math.hypot(x - o.x, z - o.z) - o.round); const c = Math.cos(o.turn || 0), n = Math.sin(o.turn || 0), a = x - o.x, b = z - o.z; return Math.hypot(Math.max(0, Math.abs(a * c - b * n) - o.hw), Math.max(0, Math.abs(a * n + b * c) - o.hd)) }
  it.each(P.FORMS as string[])('%s: things to hide behind on his side, two ways, nobody in the open, and room to walk', (form) => {
    for (const zone of [1, 9, 11]) for (const back of [0, 1]) for (const seed of [17177, 7960, 23798, 31717]) {
      const w = wood(zone, seed, { form, back }), { W } = w.place, post = W.post, id = [form, zone, back, seed].join(' '), men = w.spawns.filter((f: any) => f.kind === 'sentry'), at = (f: any) => post.uv(f.x, f.z)
      expect([post.form, post.back, men.length], id).toEqual([form, !!back, zone === 11 ? 3 : 2])
      // Each of them looks along the road, to where nobody comes from when he comes from behind.
      const [X0, Z0] = post.at(0, 0), [X1, Z1] = post.at(-5, 0), ahead = Math.atan2(X1 - X0, Z1 - Z0)
      for (const f of men) { expect(Math.cos(f.keeps.dir - ahead), id).toBeGreaterThan(0.9); expect(f.guard).toBe(true) }
      const from = post.uv(w.start[0], w.start[1])[0]
      expect(back ? from > 15 : from < -15, id + ' ' + from).toBe(true)
      // Right before each of the first two something stands that stops a bullet and that he can look over, 0.8 m away.
      for (const f of men.slice(0, 2)) { const d = Math.min(...W.solids.filter((o: any) => o.h >= 0.5 && o.h <= 1.3 && !o.thin).map((o: any) => near(o, ...(post.at(at(f)[0] - 0.8, at(f)[1]) as [number, number])))); expect(d, id).toBeLessThan(0.1) }
      // What he can hide behind: high enough for somebody on his knee, low enough to shoot over it, and never farther from the next one than he runs while one of them loads.
      const mine = post.covers.filter(([, u]: any) => u < -1), high = mine.map(([, u, v]: any) => W.solids.reduce((a: any, o: any) => (near(o, ...(post.at(u, v) as [number, number])) < near(a, ...(post.at(u, v) as [number, number])) ? o : a)).h)
      expect(mine.length, id).toBeGreaterThanOrEqual(3)
      for (const h of high) { expect(h).toBeGreaterThan(0.85); expect(h).toBeLessThanOrEqual(1) }
      for (const [, u, v] of mine) expect(Math.min(...mine.filter((q: any) => q[1] !== u).map((q: any) => Math.hypot(q[1] - u, q[2] - v))), id).toBeLessThan(6.5)
      expect(mine.some((q: any) => q[2] > 1.5) && (form === 'camp' || mine.some((q: any) => q[2] < -1.5)), id).toBe(true)
      // The tents hide and stop no bullet.
      if (form === 'camp') expect(W.solids.filter((o: any) => o.thin && o.tall).length).toBe(2)
      const list = things(w), map = walk(w, { list })
      expect(gaps(w, { list }).map(tell), id).toEqual([])
      expect(pockets(w, map), id).toEqual([])
      // Nothing that only fills a gap lies between his things.
      expect(W.solids.filter((o: any) => o.h === 0.6 && o.round).map((o: any) => post.uv(o.x, o.z)).filter(([u, v]: any) => u > -12 && u < 12 && Math.abs(v) < 9), id).toEqual([])
    }
  })
  it('at the first one of his life nobody else is near, and the second man guards the other end', () => {
    const w = wood(9, P.FIELD.seed, { form: 'road', first: 1, sky: 'dusk' }), st = w.place.W.stage, men = w.spawns.filter((f: any) => f.kind === 'sentry'), post = w.place.W.post
    expect(w.spawns.filter((f: any) => f.kind !== 'sentry' && Math.hypot(f.x - st.x, f.z - st.z) < 20)).toEqual([])
    expect(men.map((f: any) => !!f.keeps.first)).toEqual([true, false])
    expect(Math.cos(men[0].keeps.dir - men[1].keeps.dir)).toBeLessThan(-0.9)
    // From the first block he reaches him with a pistol, and he is noticed only a few steps before it.
    const [u, v] = post.uv(men[0].x, men[0].z), block = post.covers[0]
    expect(Math.hypot(block[1] - 0.9 - u, block[2] - v)).toBeLessThan(9)
  })
})

describe('Sever posts: what one finds there', () => {
  it('the automatic of the first one, mended for the last time, and in the box two of the parts of a new one', () => {
    const s = hunter(); quiet(set(s).radio)
    const { men, box } = there(s), pockets2 = carries(s, { ...FOES.sentry, ...men[0].as }, new Set(), random(3))
    expect(pockets2[0]).toMatchObject({ k: 'smg', w: 45, fix: 3 })
    expect(men[1].as?.gives?.[0]?.[0] ?? 'nothing').toMatch(/smg|nothing/)
    expect(box.sure).toMatchObject({ tube: 1, receiver: 1 })
    // Nobody needs a crowbar for it, and it can be got to.
    expect(box.lock).toBeNull()
    // Without somebody who gives it nothing has changed.
    expect(carries(s, { ...FOES.sentry }, new Set(), () => 0.99).filter(Boolean)).toEqual([])
  })
})

describe('Sever posts: three of them', () => {
  it('one leads to the next, each waits until it is taken, and with the third comes the drawing of the automatic', () => {
    const s = hunter(), { said, radio } = set(s), texts: string[] = []
    for (const [i, q] of (P.THREE as any[]).entries()) {
      quiet(radio)
      expect(s.signs.filter((v: any) => v.waits)).toMatchObject([{ spot: q.spot, no: i + 1 }])
      texts.push(P.errand(s).text)
      expect(P.errand(s)).toMatchObject({ line: 'post', goal: 'post:' + q.zone, step: i })
      const a = there(s), seed = s.wild.seed
      expect([s.wild.form, s.wild.back]).toEqual([P.look(i).form, P.look(i).back])
      expect(a.h.goal(a.zone).at).toBeTruthy()
      // He has looked into the box behind their backs and goes: they still stand, and so it is not done.
      if (!i) { a.box.seen = a.box.empty = true; a.h.tick(1); a.h.leave(); expect([P.taken(s), s.signs.some((v: any) => v.waits)]).toEqual([0, true]) }
      home(s)
      // He comes back: the same wood, the same post, and it does not count once more.
      const b = there(s)
      expect([s.wild.seed, s.wild.form, P.been(s)]).toEqual([seed, P.look(i).form, i + 1])
      for (const f of b.men) f.hp = 0
      b.h.tick(1)
      expect(P.errand(s).text).toBe('Открыть армейский ящик')
      expect(b.h.goal(b.zone).at).toBe(b.box)
      expect(b.box.o.plan).toBe(i === 2 ? 'smg' : undefined)
      b.box.seen = true; b.h.tick(1)
      expect([P.taken(s), s.signs.some((v: any) => v.waits)]).toEqual([i + 1, false])
      b.box.empty = true; b.h.leave(); home(s)
      expect(s.signs).toEqual([])
    }
    // That is all. From now on the set tells of other things again.
    expect(P.errand(s)).toBeNull()
    const words = said.flat()
    quiet(radio)
    expect(s.signs.some((v: any) => v.waits)).toBe(false)
    // Everything that is said or written fits and has no long dash.
    for (const t of [...words, ...texts, P.TITLE, P.OVER, KINDS.post.name, KINDS.post.hint, ...KINDS.post.spy]) { expect(t.length, t).toBeLessThanOrEqual(FITS); expect(t).not.toMatch(/[—–%]|undefined/) }
  })
  it('others happen only to those who have been to the first one', () => {
    const s = hunter(), old = { trips: 9, dry: 3, past: [] }, kinds = (n: number) => new Set(Array.from({ length: n }, (_, i) => happens(s, 9, old, random(i + 1))))
    expect(kinds(200).has('post')).toBe(false)
    s.count.posts = 1
    expect(kinds(200).has('post')).toBe(true)
    // Then the man who should have relieved them can show him another one, and before that he has nothing to show.
    const rides = { ...s, built: [{ t: 'bike' }, { t: 'moto' }], signs: [], roads: undefined }, shown = Array.from({ length: 20 }, (_, i) => { const q = { ...rides, signs: [], count: { ...s.count, posts: i % 2 } } as any; return knock.thanks(q, 'relief', random(i + 5)).sign?.kind || '' })
    expect(shown.filter((_, i) => !(i % 2)).join('')).toBe('')
    for (const t of [knock.GUESTS.relief.says]) expect(t.length).toBeLessThanOrEqual(FITS)
    // Not while one waits for him.
    s.signs = [{ spot: 'oak2', kind: 'post', left: 6, waits: 1, no: 2 }]
    expect(kinds(200).has('post')).toBe(false)
    finish(s)
  })
})
