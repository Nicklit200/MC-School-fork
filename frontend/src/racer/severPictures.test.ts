import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import * as T from 'three'

// Before the modules of the game are read: they paint their materials on a canvas.
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
})
// @ts-ignore: plain JS game module
import { ITEMS, PICTURES, SHEET } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { SMALL } from '../../sever/nodes.js'
// @ts-ignore: plain JS game module
import { laid, tiny } from '../../sever/finds.js'
// @ts-ignore: plain JS game module
import { item } from '../../sever/models.js'
// @ts-ignore: plain JS game module
import { PILES } from '../../sever/smallparts.js'

const HERE = 'sever/things.webp'
// Width and height out of the first bytes of a picture with a see-through ground.
const sizeOf = (b: Buffer) => { expect(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 16)).toBe('RIFFWEBPVP8X'); return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)] }
// All corners of a pile, and how many faces it has.
const pile = (k: string, n: number) => { let faces = 0; const box = new T.Box3(), v = new T.Vector3(); for (const { solid } of laid([[{ k, n }, 0, 0, 0]]).squares.values()) { faces += solid.i / 3; for (let i = 0; i < solid.v; i++) box.expandByPoint(v.fromArray(solid.pos, i * 3)) } return { faces, box } }

describe('Sever pictures', () => {
  it('has a painted picture for every small part, each of them once', () => {
    expect(PICTURES.filter((k: string) => !ITEMS[k])).toEqual([])
    expect(new Set(PICTURES).size).toBe(PICTURES.length)
    expect(PICTURES.filter((k: string) => SHEET.includes(k))).toEqual([])
    expect(SMALL.filter((k: string) => !PICTURES.includes(k))).toEqual([])
  })
  it('keeps them in one light sheet, eight in a row', () => {
    expect(existsSync(HERE)).toBe(true)
    const b = readFileSync(HERE), [w, h] = sizeOf(b), cell = w / 8
    expect(cell).toBeGreaterThanOrEqual(128)
    expect(h).toBe(cell * Math.ceil(PICTURES.length / 8))
    expect(b.length).toBeLessThan(700 * 1024)
  })
  it('gives every small part a form of its own in the world, no two alike', () => {
    const seen = new Map<string, string>()
    for (const k of SMALL) {
      const m = item(k).mesh(), box = new T.Box3().setFromObject(m), size = box.getSize(new T.Vector3())
      expect(Math.max(size.x, size.y, size.z), k).toBeGreaterThan(0.2)
      expect(Math.max(size.x, size.y, size.z), k).toBeLessThan(1.6)
      const form = m.children[0].children.map((q: any) => q.geometry.attributes.position.count).join() + size.toArray().map((v: number) => v.toFixed(2)).join()
      expect(seen.get(form), k).toBe(undefined)
      seen.set(form, k)
    }
  })
  it('lays few and many of them down as a pile that fits into its place and has few corners', () => {
    for (const k of Object.keys(PILES)) {
      expect(tiny(k), k).toBe(true)
      for (const n of [1, Math.ceil(ITEMS[k].max / 2), ITEMS[k].max]) {
        const { faces, box } = pile(k, n)
        expect(faces, k + ' ' + n).toBeGreaterThan(10)
        expect(faces, k + ' ' + n).toBeLessThan(850)
        expect(box.min.y, k + ' ' + n).toBeGreaterThan(-0.03)
        expect(box.max.y, k + ' ' + n).toBeLessThan(0.5)
        expect(Math.max(-box.min.x, box.max.x), k + ' ' + n).toBeLessThan(0.36)
      }
    }
  })
})
