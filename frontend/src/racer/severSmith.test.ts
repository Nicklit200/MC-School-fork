import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { ITEMS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { FITS, IDS, MODS, placesOf, specOf } from '../../sever/gunmods.js'
// @ts-ignore: plain JS game module
import { BARS, barsOf, compare, other, sure, tempo, told, worth } from '../../sever/gunbars.js'
// @ts-ignore: plain JS game module
import { arrange, bend } from '../../sever/gunfields.js'
// @ts-ignore: plain JS game module
import { glide } from '../../sever/gunstage.js'

// The stage paints a few pictures as soon as it is asked for, and here nobody can paint.
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
  Object.assign(globalThis, { Path2D: class {} })
})

const me = { skills: {}, gear: {} } as any, GUNS = Object.keys(FITS)
const all = (k: string) => { let l = [[]] as string[][]; for (const at of placesOf(k)) l = l.flatMap((v) => [v, ...FITS[k].filter((id: string) => MODS[id].at === at).map((id: string) => [...v, id])]); return l }

describe('Sever: what a gun is worth in six bars', () => {
  it('says it with one word each, and always within its line', () => {
    expect(BARS.map(([, name]: string[]) => name)).toEqual(['Урон', 'Точность', 'Дальность', 'Темп', 'Тишина', 'Запас'])
    // Where guns have to be loaded there is one more.
    expect(barsOf().map(([, name]: string[]) => name).slice(6)).toEqual(ITEMS.pistol.mag ? ['Магазин'] : [])
    for (const k of GUNS) for (const mods of all(k)) { const v = Object.values(worth(me, { k, mods })) as number[]; expect(v.length).toBeGreaterThanOrEqual(6); for (const x of v) { expect(x, k + ' ' + mods).toBeGreaterThanOrEqual(0.03); expect(x, k + ' ' + mods).toBeLessThanOrEqual(1) } }
  })
  it('puts the guns in the order in which the game shoots with them', () => {
    const order = (bar: string, by: (k: string) => number) => { const a = [...GUNS].sort((x, y) => worth(me, { k: x })[bar] - worth(me, { k: y })[bar] || x.localeCompare(y)), b = [...GUNS].sort((x, y) => by(x) - by(y) || x.localeCompare(y)); expect(a.map((k) => by(k)), bar).toEqual(b.map((k) => by(k))) }
    order('dmg', (k) => ITEMS[k].dmg); order('range', (k) => ITEMS[k].range); order('life', (k) => ITEMS[k].wear); order('quiet', (k) => +!!ITEMS[k].quiet)
    order('aim', (k) => Math.round(sure(me, { k }) * 1e6)); order('rate', (k) => Math.round(tempo(me, { k }) * 1e6))
  })
  it('shows what each thing gives and what it takes, by the numbers of the game', () => {
    const on = (k: string, id: string) => { const c = compare(me, { k }, other({ k }, MODS[id].at, id)); return Object.entries(c).filter(([, v]: any) => v.more || v.less).map(([b, v]: any) => (v.more ? '+' : '-') + b) }
    expect(on('pistol', 'silencer')).toEqual(['-dmg', '-range', '+quiet'])
    expect(on('smg', 'longbarrel')).toEqual(['+aim', '+range', '-rate'])
    expect(on('pistol', 'laser')).toEqual(['+aim', '-quiet'])
    expect(on('rifle', 'foregrip')).toEqual(['+aim'])
    expect(on('pistol', 'bigmag')).toContain('+life')
    expect(on('smg', 'bigmag')).toContain('+life')
    for (const k of GUNS) for (const id of FITS[k]) expect(on(k, id).some((v) => v[0] === '+'), k + ' ' + id).toBe(true)
    // What stays, what comes on top of it and what goes off it is always the whole bar.
    for (const k of GUNS) for (const id of FITS[k]) { const a = { k }, b = other(a, MODS[id].at, id), c = compare(me, a, b) as any, u = worth(me, a), v = worth(me, b); for (const [n, q] of Object.entries(c) as any) { expect(q.stay + q.less).toBeCloseTo(u[n], 2); expect(q.stay + q.more).toBeCloseTo(v[n], 2) } }
  })
  it('knows what no mending brings back', () => {
    const end = (fix: number, next?: string) => { const o = { k: 'pistol', w: 50, ...(fix ? { fix } : {}) }; return (compare(me, o, next ? other(o, MODS[next].at, next) : null) as any).life }
    expect([end(0).gone, end(1).gone > 0.01, end(3).gone > end(2).gone, end(2).gone > end(1).gone]).toEqual([0, true, true, true])
    // The darker end and what is left are the line of a new one.
    expect(end(3).stay + end(3).gone).toBeCloseTo(end(0).stay, 3)
    expect(end(3, 'bigmag').stay + end(3, 'bigmag').more + end(3, 'bigmag').gone).toBeCloseTo((worth(me, { k: 'pistol', mods: ['bigmag'] }) as any).life, 3)
  })
  it('changes one place only, and changes no gun by asking', () => {
    const o = { k: 'smg', n: 1, w: 900, mods: ['silencer', 'laser'] }, was = JSON.stringify(o)
    expect(other(o, 'muzzle', 'longbarrel').mods).toEqual(['longbarrel', 'laser'])
    expect(other(o, 'rail', null).mods).toEqual(['silencer'])
    expect(other(o, 'mag', 'bigmag').mods).toEqual(['silencer', 'laser', 'bigmag'])
    compare(me, o, other(o, 'mag', 'bigmag'))
    expect(JSON.stringify(o)).toBe(was)
    expect(specOf(o).quiet).toBe(true)
  })
  it('splits the one line of a part into what is good and what is bad about it', () => {
    for (const id of IDS) { const [good, bad] = told(id); expect(good.length, id).toBeGreaterThan(5); expect(bad, id).toMatch(/^но /); expect(good + ', ' + bad + '.').toBe(ITEMS[id].note) }
  })
})

describe('Sever: where the fields stand', () => {
  it('finds a place for each of them in an empty stage, above, below and behind', () => {
    const nx = 123, ny = 63, map = { map: new Uint8Array(nx * ny), nx, ny }
    for (let y = 26; y < 32; y++) for (let x = 20; x < 90; x++) map.map[y * nx + x] = 1
    const p = arrange(map, { w: 734, h: 373, spots: { muzzle: [530, 174], rail: [400, 196], mag: [300, 196] }, taken: [[570, 0, 734, 196]] })
    expect([p.muzzle[1] < 120, p.rail[1] > 220, p.mag[1] > 220, p.mag[0] < p.rail[0]]).toEqual([true, true, true, true])
  })
  it('gives every field some place, also when there is no room at all', () => {
    const nx = 123, ny = 63, map = { map: new Uint8Array(nx * ny).fill(1), nx, ny }, p = arrange(map, { w: 734, h: 373, spots: { muzzle: [500, 150], rail: [400, 200] }, taken: [] })
    for (const q of Object.values(p) as number[][]) expect(q.every(Number.isFinite)).toBe(true)
    expect(p.muzzle).not.toEqual(p.rail)
  })
  it('leads a line out of the field, never through its word, and moves it without a jump', () => {
    const c = [300, 100], half = 26, low = 15
    let last: number[][] | null = null
    for (let i = 0; i <= 720; i++) {
      const a = (i / 360) * Math.PI, to = [c[0] + Math.cos(a) * 130, c[1] + Math.sin(a) * 110], [s, k, e] = bend(c, to, half, low)
      expect(e).toEqual(to)
      // It begins at the edge.
      expect(Math.abs(s[0] - c[0]) <= half + 0.01 && s[1] - c[1] >= -half - 0.01 && s[1] - c[1] <= half + low + 0.01, String(i)).toBe(true)
      expect(Math.abs(Math.abs(s[0] - c[0]) - half) < 0.01 || Math.abs(c[1] - half - s[1]) < 0.01 || Math.abs(c[1] + half + low - s[1]) < 0.01, String(i)).toBe(true)
      if (last) expect(Math.hypot(k[0] - last[1][0], k[1] - last[1][1]), String(i)).toBeLessThan(42)
      last = [s, k, e]
    }
  })
})

describe('Sever: his eye', () => {
  it('glides to where it shall be without running past it, at any number of pictures in a second', () => {
    for (const fps of [20, 60, 120]) {
      const o = { x: 0 } as any
      let most = 0
      for (let i = 0; i < 0.34 * fps; i++) { glide(o, 'x', 1, 13, 1 / fps); most = Math.max(most, o.x) }
      expect(o.x, 'after a third of a second, ' + fps).toBeGreaterThan(0.9)
      for (let i = 0; i < fps; i++) { glide(o, 'x', 1, 13, 1 / fps); most = Math.max(most, o.x) }
      expect(most).toBeLessThanOrEqual(1.0001)
      expect(o.x).toBeCloseTo(1, 3)
    }
  })
})

describe('Sever: words on the stage', () => {
  it('are short, polite and without long dashes', () => {
    for (const name of ['gunshop.js', 'gunbars.js']) {
      const lines = readFileSync(resolve(__dirname, '../../sever/' + name), 'utf8').split('\n').map((l) => l.replace(/^\s*\/\/.*$/, '').replace(/\s\/\/ .*$/, '')).join('\n'), words = [...lines.matchAll(/["'>]([^"'<>\n]*[А-Яа-яЁё][^"'<>\n]*)["'<]/g)].map((m) => m[1])
      expect(words.length, name).toBeGreaterThan(0)
      for (const w of words) { expect(w.length, w).toBeLessThanOrEqual(48); expect(w, w).not.toMatch(/—|\bты\b|\bтвой\b/i) }
    }
  })
})
