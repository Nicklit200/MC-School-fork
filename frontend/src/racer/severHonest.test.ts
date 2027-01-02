// A saved game can be handed over with a code, so nothing of it is believed, see honest.js. Every value of real saves becomes a piece of a
// page here, one after the other, and then every window of the real game is opened and searched for it.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
// Three games that were really played: one far in the story, one with people at work, one at its end.
import SAVES from './severSaves.json'
// @ts-ignore: plain JS game modules
import { honest } from '../../sever/honest.js'
// @ts-ignore
import * as inv from '../../sever/inventory.js'

vi.setConfig({ testTimeout: 600000, hookTimeout: 120000 })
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
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))

type Path = string[]
const text = (o: unknown) => JSON.stringify(o), copy = <T,>(o: T): T => structuredClone(o), MARK = '"><x-pwn></x-pwn><i title="'
function* leaves(o: any, path: Path = []): Generator<Path> { if (o && typeof o === 'object' && Object.keys(o).length) for (const k of Object.keys(o)) yield* leaves(o[k], [...path, k]); else yield path }
const put = (o: any, path: Path, v: unknown) => { let at = o; for (const k of path.slice(0, -1)) at = at[k]; at[path[path.length - 1]] = v; return o }
// Of a hundred equal things in a list one is enough.
const places = (o: any) => { const seen = new Set<string>(); return [...leaves(o)].filter((p) => { const like = p.map((k) => (/^\d+(:|$)/.test(k) ? '#' : k)).join('.'); return seen.has(like) ? false : !!seen.add(like) }) }

describe('Sever: an honest save', () => {
  it('is not touched: the text of it stays the same, letter by letter', () => {
    const named = ['Д. Ёлкина-2', "Мар'яна", 'Лук’ян', '🏴\u200d☠️ Джек', 'Том & "Волк"', ''].map((name) => ({ ...inv.fresh(), look: { sex: 1, skin: 4, tone: 5, hair: 5, beard: 3, name } }))
    for (const s of [...SAVES, inv.fresh(), ...named]) expect(text(honest(copy(s)))).toBe(text(s))
  })

  it('what stands in the table there is taken in every form in which the game writes it down', () => {
    const thing = { k: 'axe', n: 1, w: 31 }, work = { k: 'plank', n: 4, done: 1, t: 12.5, all: 40, own: 1, took: { log: 2 } }, more = {
      raid: 'horde', wave: 2, hordes: 3, risen: true, won: true, steady: false, due: 1, dueAt: 'bor', bound: null, sheath: 'machete', watched: 'pistol', riding: 'bike', track: 'wheels',
      buff: { k: 'swift', from: 'stew', until: 1234.5 }, pin: { id: 'craft:axe', so: 2 }, follow: { k: 'mechanic', hp: 100, left: 5, met: 0, go: 0, x: 1.5, z: -4, again: 1, wave: 0, his: 0, from: 12 },
      // He has left the bicycle somewhere in the yard: the game writes a one for that.
      built: [{ t: 'bike', x: 2, z: 9, rot: 1, loose: 1, from: [1, 2, 0.5], store: [thing, null] }, { t: 'moto', x: 4, z: 1, rot: 0, loose: true }, { t: 'furnace', x: 1, z: 1, rot: 0, k: null, mine: work, out: [null, thing] }],
      folk: { mechanic: { x: 1, z: 2, t: 30.5, raw: 1 } }, cast: { cab: 'mechanic' }, roads: { bor: { v: 2, of: 14, dead: ['bor:1:2'], been: true, open: true } }, spots: { truck: [1.5, 2, 0] }, mended: ['wall:1'],
      orders: { carpenter: { at: 3, jobs: [{ k: 'plank', n: 4, done: 1, now: work }], ready: [thing], made: { plank: 3 } } }, fire: { t: 'fire', heat: 2, in: [null], out: [] }, stove: { t: 'stove', mine: work }, home: { t: 'house', grade: 1, mod: 'house' },
      knock: { trip: 3, zone: 1, was: '', list: [{ id: 'd1', what: 'man', lock: 'plank', seed: 4, who: 'mechanic' }], bag: ['x'], met: [] }, wild: { zone: 1, spot: 'pine1', seed: 812.5, ground: 'moss', sky: 'dusk', event: null, dry: 1, past: [], last: ['moss/dusk'], trips: 2 },
      rests: { '1:b2': [thing, null] }, taken: { '1:t3': -1e9 }, dead: ['1:4', 7], stays: { bike: { log: 2 } }, fallen: null, news: { moved: ['Егор ушёл из кабины.'], estate: [['log', 4]], skills: true },
    }, s = { ...inv.fresh(), ...more }
    expect(text(honest(copy(s)))).toBe(text(s))
  })

  it('the backpack he has lost comes through as it lies there', () => {
    const at = { zone: 1, spot: 'bor', seed: 812.5, x: 12.25, z: -30.5, l: 0, out: 1 }, back = { k: 'bigpack', n: 1 }, list = [{ k: 'axe', n: 1, w: 31 }, { k: 'log', n: 14 }, null]
    for (const fallen of [{ at, back, list }, { at: { road: 'bor', m: 410.5, x: -2.25, spot: 'bor' }, back: null, list, got: 1 }]) {
      const s = { ...inv.fresh(), fallen }
      expect(text(honest(copy(s)))).toBe(text(s))
    }
    // What somebody else has written into it is looked at like all the rest.
    const strange = inv.restore(text({ ...inv.fresh(), fallen: { at: { ...at, spot: MARK }, back: { k: MARK }, list: [{ k: 'axe', n: 1e12, w: MARK }, MARK, { k: 'toString', n: 1 }] } }), null)
    expect([strange.fallen.list.map((o: any) => [o.k, o.n]), text(strange).includes('pwn')]).toEqual([[['axe', 1]], false])
    expect(inv.restore(text({ ...inv.fresh(), fallen: MARK }), null).fallen).toBeUndefined()
  })

  it('keeps what a later version may have added, as long as it is harmless', () => {
    const more = { ...inv.fresh(), lost: { at: 4, road: 'bor', things: [{ k: 'axe', n: 1 }, null], deep: { a: [1, 2, { b: true }] } }, mood: 'calm', far: 12.5, on: false }
    expect(text(honest(copy(more)))).toBe(text(more))
    expect(inv.restore(text(more), null).lost).toEqual(more.lost)
  })
})

describe('Sever: a save from somebody else', () => {
  it('no value of it is ever a piece of a page, and no name of one either', async () => {
    for (const s of SAVES) for (const p of places(s)) {
      if (Math.random() < 0.05) await new Promise((go) => setTimeout(go))
      expect(text(inv.restore(text(put(copy(s), p, MARK)), null)), p.join('.')).not.toMatch(/[<>]/)
      // The same as the name of something.
      const at = copy(s) as any; let o = at; for (const k of p.slice(0, -1)) o = o[k]
      if (!Array.isArray(o)) { o[MARK] = o[p[p.length - 1]]; expect(text(inv.restore(text(at), null)), p.join('.')).not.toMatch(/[<>]/) }
    }
  })

  it('numbers are numbers, and choices are some of those there are', () => {
    const all: [string, unknown, unknown][] = [
      ['xp', 'много', 0], ['xp', 1e300, 1e8], ['xp', -5, 0], ['kills', MARK, 0], ['kills', 3.9, 3], ['hp', {}, 100], ['hp', 1e9, 1000], ['food', null, 92], ['water', [1], 90], ['time', '12', 0], ['wave', MARK, 0], ['wave', 400, 9],
      ['step', 'x', 0], ['step', -3, 0], ['zone', 77, 0], ['zone', '1', 0], ['risen', MARK, false], ['won', 1, false], ['steady', MARK, undefined], ['steady', true, true], ['raid', MARK, null], ['raid', 'horde', 'horde'], ['raid', 'toString', null],
      ['sound', { music: MARK, sfx: 4 }, { music: 0.7, sfx: 1 }], ['sound', 'x', { music: 0.7, sfx: 0.9 }], ['look', MARK, null], ['riding', 'toString', ''], ['skills', { axe: MARK, constructor: 9 }, {}], ['trips', MARK, 0], ['hordes', 'x', 0],
    ]
    for (const [k, v, want] of all) expect(inv.restore(text({ ...inv.fresh(), trips: 0, [k]: v }), null)[k], k + ' ' + text(v)).toEqual(want)
    const look = (o: object) => inv.restore(text({ ...inv.fresh(), look: o }), null).look
    expect(look({ sex: 7, skin: 99, tone: -1, hair: 2.5, beard: 'x', name: '<b>Ар"тур&\u202e\n' })).toEqual({ sex: 1, skin: 4, tone: 0, hair: 2, name: '‹b›Ар"тур&' })
    expect(look({ name: 'я'.repeat(80) }).name.length).toBe(24)
    // Of a thing: what it is, how many, and how much is left of it.
    const s = inv.restore(text({ ...inv.fresh(), chest: [{ k: 'axe', n: MARK, w: MARK }, { k: '__proto__', n: 1 }, { k: 'log', n: '5' }, 'log', 7, { k: 'log', n: 4 }] }), null)
    // A number may be a text, as it always could. How many it is when that is nonsense nobody knows: then there are none.
    expect(s.chest.filter(Boolean)).toEqual([{ k: 'log', n: 9 }])
    expect(inv.restore(text({ ...inv.fresh(), chest: [{ k: 'axe', n: 1, w: MARK }, { k: 'pick', w: '12' }] }), null).chest.filter(Boolean)).toEqual([{ k: 'axe', n: 1, w: expect.any(Number) }, { k: 'pick', n: 1, w: 12 }])
    // Where something stands is nonsense: what lies in it is still there. The same with somebody who lives there.
    const { folk } = inv.restore(text({ ...inv.fresh(), folk: { carpenter: { x: MARK, t: 5 }, smelter: 'x' } }), null)
    expect([Object.keys(folk), folk.carpenter.t, typeof folk.carpenter.x]).toEqual([['carpenter'], 5, 'number'])
    expect(inv.restore(text({ ...inv.fresh(), built: [{ t: 'castle', x: MARK, store: [{ k: 'steel', n: 2 }] }, { t: MARK, x: 1, z: 1, store: [{ k: 'steel', n: 9 }] }] }), null).chest.find((o: any) => o?.k === 'steel')).toEqual({ k: 'steel', n: 2 })
    expect(text(s)).not.toMatch(/pwn|proto/)
    expect(inv.restore(text({ ...inv.fresh(), buff: { k: 'toString', until: 9 } }), null).buff).toBeNull()
    expect(inv.restore(text({ ...inv.fresh(), folk: { carpenter: MARK, robber: { x: 1, z: 1, t: 1 } }, follow: { k: 'robber' }, cast: { cell: MARK } }), null)).toMatchObject({ folk: {}, follow: null, cast: {} })
  })

  it('nothing in it reaches beyond it, and it can neither be endless nor bottomless', () => {
    const evil = text(inv.fresh()).slice(0, -1) + ',"__proto__":{"evil":1},"constructor":{"prototype":{"evil":1}},"deep":' + '['.repeat(900) + ']'.repeat(900) + ',"count":{"__proto__":{"evil":1}}}', s = inv.restore(evil, null)
    expect([({} as any).evil, s.evil, s.count.evil, s.v, JSON.stringify(s.deep).length < 40]).toEqual([undefined, undefined, undefined, 2, true])
    // A million axes: nobody waits for them.
    const from = performance.now(), many = inv.restore(text({ ...inv.fresh(), chest: Array.from({ length: 400 }, () => ({ k: 'axe', n: 1e6 })) }), null)
    expect([many.chest.length < 7000, performance.now() - from < 20000]).toEqual([true, true])
    // And one entry with a million logs does not take the room of what lies behind it.
    const next = inv.restore(text({ ...inv.fresh(), chest: [{ k: 'log', n: 1e9 }, { k: 'axe', n: 1 }, { k: 'armypack', n: 1 }] }), null)
    expect(['axe', 'armypack'].map((k) => next.chest.filter((o: any) => o?.k === k).length)).toEqual([1, 1])
    // However much there is before it: what lies in one place stays.
    const last = inv.restore(text({ ...inv.fresh(), chest: [...Array.from({ length: 9 }, () => ({ k: 'engine', n: 1e6 })), { k: 'axe', n: 1, w: 7 }] }), null)
    expect(last.chest.find((o: any) => o?.k === 'axe')).toEqual({ k: 'axe', n: 1, w: 7 })
  })
})

describe('Sever: a save from somebody else in the real game', () => {
  let g: any, s: any
  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    localStorage.setItem('mindcrafti.sever.v3', text({ ...SAVES[0], zone: 0, x: 6, z: 9 }))
    // @ts-ignore: plain JS game module
    await (await import('../../sever/game.js')).ready
    g = (window as any).sever; s = g.s
  })
  const WINDOWS = ['bag', 'craft', 'journal', 'map', 'settings', 'look', 'village', 'trade', 'field', 'stock', 'fire', 'skills', 'help', 'packing']
  const play = (r: any) => { for (const k of Object.keys(s)) delete s[k]; Object.assign(s, copy(r)) }
  // Every window, and the glass itself. What stands in them, and what went wrong.
  const look = (r: any, mark = 'x-pwn') => {
    const found: string[] = [], broke: string[] = []
    for (const w of ['', ...WINDOWS]) {
      play(r)
      try { if (g.panel.mode) g.panel.close(true); if (w) g.panel.open(w); else { g.changed(); g.hud() } } catch (e) { broke.push((w || 'glass') + ': ' + String(e).slice(0, 120)) }
      if (document.querySelector(mark) || document.body.innerHTML.includes('x-pwn&gt;')) found.push(w || 'glass')
      document.querySelectorAll('x-pwn').forEach((e) => e.remove())
    }
    try { if (g.panel.mode) g.panel.close(true) } catch { /* The next one. */ }
    return { found, broke }
  }

  // Without these it is no game of this version any more, and a new one begins. They take their turn alone.
  const ALONE = ['v', 'story', 'begun', 'cleared', 'rides', 'parts']
  it('every value of it is a strange piece of a page: no window shows it, and every window opens', async () => {
    // The backpack he has fetched back stands in his yard.
    const fallen = { at: { zone: 0, spot: 'bor', seed: 5.5, x: 3, z: 11, l: 0, out: 1 }, back: null, list: [{ k: 'bigpack', n: 1 }, { k: 'axe', n: 1, w: 31 }], got: 0 }
    const noise = vi.spyOn(console, 'error').mockImplementation(() => {}), base = { ...SAVES[0], zone: 0, x: 6, z: 9, fallen }, bad: string[] = []
    expect(look(inv.restore(text(base), null))).toEqual({ found: [], broke: [] })
    const all = places(base), some = all.filter((p) => !ALONE.includes(p[0])), rows = Math.ceil(some.length / 8)
    // Eight of them at once, from eight different corners of the game: one by one it takes minutes.
    const sets = [...all.filter((p) => ALONE.includes(p[0])).map((p) => [p]), ...Array.from({ length: rows }, (_, i) => some.filter((_, j) => j % rows === i))]
    for (const set of sets) {
      const s = copy(base)
      for (const p of set) put(s, p, MARK)
      const r = inv.restore(text(s), null)
      // Whoever has no face chooses one before he sees anything else.
      r.look ||= { sex: 0, skin: 0, tone: 0, hair: 0, beard: 0, name: 'Новый' }
      const { found, broke } = look(r)
      if (found.length || broke.length) bad.push(set.map((p) => p.join('.')).join(', ') + ' ' + text({ found, broke }))
      await new Promise((go) => setTimeout(go))
    }
    noise.mockRestore()
    expect(bad).toEqual([])
    expect(all.length).toBeGreaterThan(300)
  })

  it('a name with quotes in it is a name in every window, and never a word of the page', () => {
    for (const name of ['" x-pwn="1', "' x-pwn='1", '" x-pwn=1 "']) {
      const { found, broke } = look(inv.restore(text({ ...SAVES[0], zone: 0, x: 6, z: 9, look: { ...(SAVES[0] as any).look, name } }), null), '[x-pwn]')
      expect([found, broke, s.look.name]).toEqual([[], [], name])
    }
  })

  it('would have found it: what nobody has looked at does come into the page', () => {
    const noise = vi.spyOn(console, 'error').mockImplementation(() => {}), r = inv.restore(text({ ...SAVES[0], zone: 0, x: 6, z: 9 }), null)
    expect(look({ ...r, kills: MARK }).found).toContain('journal')
    noise.mockRestore()
  })
})
