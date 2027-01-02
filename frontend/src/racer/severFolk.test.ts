import { describe, expect, it, vi } from 'vitest'

// The people who live with him: from level two of their room on they make things by themselves, from level three on they go out for what they
// need as well. The rules, in yards of paper. How it looks in the real game: severFolkPlay.test.ts.
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
  HTMLCanvasElement.prototype.toDataURL = () => 'data:,'
})
vi.mock('three', async (load) => {
  const real = await load<Record<string, any>>()
  class TextureLoader { constructor(private manager: any) {} load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() } }
  return { ...real, TextureLoader }
})
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import * as works from '../../sever/works.js'
// @ts-ignore: plain JS game module
import * as forage from '../../sever/forage.js'
// @ts-ignore: plain JS game module
import { PARTS, START, sync } from '../../sever/estate.js'
// @ts-ignore: plain JS game module
import { FOLK, ITEMS } from '../../sever/data.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

type Goods = Record<string, number>
const ALL = Object.keys(FOLK), NAMES: Record<string, string> = { carpenter: 'carpentry', smelter: 'smeltery', gunsmith: 'workshop', mechanic: 'garage' }
const lay = (s: any, things: Goods) => { for (const [k, n] of Object.entries(things)) for (let r = n; r > 0;) { const m = Math.min(r, ITEMS[k].max || 1); s.chest.push(inv.make(k, m)); r -= m } stock.arrange(s) }
const of = (s: any, k: string) => inv.sumOf(s.chest, k)
// A game at home: how far the house is, who lives in it and what lies on the shelves. Everything else is as far as it can be, so that nobody has to
// leave anything for the next part of the house.
const TOP = Object.fromEntries(Object.entries(PARTS as Record<string, any>).map(([id, p]) => [id, p.levels.length]))
const house = (levels: Goods, who: string[], things: Goods = {}, more: object = {}) => {
  const s = inv.fresh() as any
  for (const l of [s.chest, s.truck, s.gift, s.bag]) l.fill(null)
  s.count['open:chest'] = 1
  s.time = 5000
  Object.assign(s, { estate: { ...START, ...TOP, ...levels }, folk: Object.fromEntries(who.map((k) => [k, { x: 0, z: 0, rot: 0, t: -9999 }])), siege: false, orders: {}, keep: {} }, more)
  sync(s)
  s.chest = []
  lay(s, things)
  return s
}
const pass = (s: any, sec: number, step = 2) => { const out: any[] = []; for (let t = 0; t < sec; t += step) { s.time += step; out.push(...works.work(s)) } return out }

describe('Sever people who work by themselves', () => {
  it('begins with level two of his room, and nothing before', () => {
    for (const [w, part, raw, made] of [['carpenter', 'carpentry', 'log', 'plank'], ['smelter', 'smeltery', 'copper', 'copperbar'], ['gunsmith', 'workshop', 'sulfur', 'powder']]) {
      const one = house({ [part]: 1 }, [w], { [raw]: 40, log: 40, coal: 40 }), two = house({ [part]: 2 }, [w], { [raw]: 40, log: 40, coal: 40 })
      pass(one, 200)
      pass(two, 200)
      expect([w, of(one, made), of(two, made) > 0, forage.self(one, w), forage.self(two, w), forage.walks(two, w)]).toEqual([w, 0, true, false, true, false])
    }
  })
})
void NAMES
void ALL
