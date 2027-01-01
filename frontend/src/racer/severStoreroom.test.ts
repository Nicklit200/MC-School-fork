import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { ORDER, SIZE, SORTS, amounts, createPlaces, groundOf, mostOf, pieces, planOf, roomOf, scene, single, solidsOf } from '../../sever/storeplan.js'
// @ts-ignore: plain JS game module
import { ITEMS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { WINGS } from '../../sever/plot.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

type Place = { unit: string; x: number; y: number; z: number; form?: string; w: number; d: number }
const ALL = Object.keys(ITEMS), LEVELS = [0, 1, 2, 3, 4], spot = (p: Place) => [p.x, p.y, p.z].map((v) => v.toFixed(3)).join(' ')
// So many places the shelves have on every level, see estate.js.
const CELLS = [15, 25, 70, 240, 400]
const fill = (kinds: string[], n = 3) => kinds.map((k) => ({ k, n: Math.min(n, ITEMS[k].max || 1) }))

describe('What lies where in the storehouse', () => {
  it('knows every thing, each of them once', () => {
    expect([...ORDER].sort()).toEqual([...ALL].sort())
    expect(Object.keys(SORTS)).toEqual(['arms', 'tools', 'wear', 'food', 'wood', 'metal', 'iron', 'soft', 'parts', 'big'])
    // What hangs on a wall has a measured size there.
    for (const k of ALL) if (single(k) && !['head', 'body', 'legs', 'feet', 'back'].includes(ITEMS[k].slot)) expect(SIZE[k]?.length, k).toBe(3)
  })

  it('has a place of its own for each of them in the barn and in the big storehouse, and no two in the same one', () => {
    for (const level of [3, 4]) {
      const places = createPlaces(level), seen = new Map<string, string>()
      for (const k of ALL) for (let i = 0; i < (single(k) ? 2 : 1); i++) {
        const p = places.of(k, i)
        if (!p) { expect(i, k).toBe(1); continue }
        expect(seen.get(spot(p)), k + ' ' + i).toBeUndefined()
        seen.set(spot(p), k)
      }
    }
  })

  it('shows small numbers as they are and large ones as more of a pile, never as nothing', () => {
    for (const k of ALL.filter((v) => !single(v))) for (const small of [false, true]) {
      expect([pieces(k, 0, small), pieces(k, 1, small)]).toEqual([0, 1])
      let was = 0
      for (let n = 0; n < 200; n++) { const now = pieces(k, n, small); expect(now - was, k + n).toBeGreaterThanOrEqual(0); expect(now - was).toBeLessThanOrEqual(1); was = now }
      expect(was).toBe(mostOf(k, small))
      expect(was).toBeGreaterThan(1)
    }
    expect(amounts([{ k: 'log', n: 12 }, null, { k: 'log', n: 3 }, { k: 'axe', n: 1, w: 9 }, { k: 'axe', n: 1, w: 4 }, { k: 'nobody', n: 3 }])).toEqual({ log: 15, axe: 2 })
  })

  it('finds something to show for everything that fits onto the shelves of a level', () => {
    for (const level of LEVELS) for (let from = 0; from < ALL.length; from += 7) {
      const kinds = Array.from({ length: Math.min(CELLS[level], ALL.length) }, (_, i) => ALL[(from + i * 11) % ALL.length]), list = scene(fill([...new Set(kinds)]), level), shown = new Set(list.map(([k]: [string]) => k))
      for (const k of new Set(kinds)) expect(shown.has(k), level + ' ' + k).toBe(true)
    }
    // Nothing but weapons, nothing but clothes: then they stand in the barrel and lie folded.
    for (const level of LEVELS) for (const sort of ['arms', 'tools', 'wear']) { const kinds = SORTS[sort].split(' ').filter(single), list = scene(fill(kinds), level); expect(new Set(list.map(([k]: [string]) => k)).size, level + sort).toBe(kinds.length) }
  })

  it('moves nothing because something else comes or goes', () => {
    for (const level of LEVELS) {
      const places = createPlaces(level), chest = fill(['log', 'nails', 'rope', 'water', 'axe', 'bat', 'jacket', 'can']), at = () => new Map(scene(chest, level, places).map(([k, i, p]: [string, number, Place]) => [k + i, spot(p)])), before = at()
      chest.push(...fill(['plank', 'stone', 'pistol', 'boots', 'apple', 'bolts']))
      const more = at()
      for (const [id, v] of before) expect(more.get(id), level + id).toBe(v)
      chest.splice(0, 3)
      for (const [id, v] of at()) expect(v, level + String(id)).toBe(more.get(id))
      // A second one of a kind stands beside the first.
      chest.push({ k: 'axe', n: 1 })
      const two = at()
      expect([two.get('axe0'), two.get('axe1') !== undefined, two.get('axe1') === two.get('axe0')]).toEqual([more.get('axe0'), true, false])
    }
  })

  it('leaves room to walk between all of it, and nothing stands in the door or in the gate', () => {
    for (const level of [2, 3, 4]) {
      const list = solidsOf(level), [x0, z0, x1, z1] = roomOf(level).in, free = (x: number, z: number) => x > x0 + 0.3 && x < x1 - 0.3 && z > z0 + 0.3 && z < z1 - 0.3 && !list.some((o: any) => Math.abs(o.x - x) < o.hw + 0.3 && Math.abs(o.z - z) < o.hd + 0.3)
      for (const a of list) for (const b of list) if (a !== b && !(a.id === 'tools' && b.id === 'tools')) expect(Math.min(a.hw + b.hw - Math.abs(a.x - b.x), a.hd + b.hd - Math.abs(a.z - b.z)), level + a.id + b.id).toBeLessThan(0.02)
      // From the door through the whole room: before every piece of furniture there is a place to stand.
      const seen = new Set<string>(), todo = [[1.1, -11.45]], id = (x: number, z: number) => Math.round(x * 10) + ':' + Math.round(z * 10)
      expect(free(1.1, -11.45), 'door').toBe(true)
      while (todo.length) { const [x, z] = todo.pop()!; if (seen.has(id(x, z)) || !free(x, z)) continue; seen.add(id(x, z)); for (const [a, b] of [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]]) todo.push([x + a, z + b]) }
      if (level > 2) expect(seen.has(id(4.5, -14.6)), 'gate').toBe(true)
      // The board with the tools hangs behind the stand with the others.
      for (const o of list) if (o.id !== 'tools') expect([...seen].some((v) => { const [x, z] = v.split(':').map((n) => +n / 10); return Math.hypot(Math.max(0, Math.abs(x - o.x) - o.hw), Math.max(0, Math.abs(z - o.z) - o.hd)) < 0.9 }), level + o.id).toBe(true)
    }
  })

  it('stays inside its walls', () => {
    for (const level of LEVELS) for (const q of planOf(level).units) {
      const [a, b, c, d] = groundOf(q), [x0, z0, x1, z1] = level < 2 ? WINGS.house : level < 3 ? [-1.6, -15.2, 5, -11] : WINGS.store
      expect([a >= x0, b >= z0, c <= x1, d <= z1], level + q.id + [a, b, c, d]).toEqual([true, true, true, true])
    }
  })
})
