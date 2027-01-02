import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { ORDER, SIZE, SORTS, amounts, createPlaces, groundOf, mostOf, pieces, planOf, roomOf, scene, single, solidsOf } from '../../sever/storeplan.js'
// @ts-ignore: plain JS game module
import { ITEMS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { WINGS } from '../../sever/plot.js'
// @ts-ignore: three comes without types
import * as T from 'three'
// @ts-ignore: plain JS game module
import { createWorld } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import { fresh, make, restore } from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import { baked, draw, shows } from '../../sever/storegoods.js'
// @ts-ignore: plain JS game module
import { arm } from '../../sever/gunparts.js'
// @ts-ignore: plain JS game module
import { lay, stand } from '../../sever/gunrough.js'
// @ts-ignore: plain JS game module
import { sizeOf } from '../../sever/inhand.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
})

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
    for (const level of LEVELS) for (const sort of ['arms', 'tools', 'wear']) { const kinds = SORTS[sort].split(' ').filter(single).slice(0, CELLS[level]), list = scene(fill(kinds), level); expect(new Set(list.map(([k]: [string]) => k)).size, level + sort).toBe(kinds.length) }
  })

  it('moves nothing because something else comes or goes', () => {
    for (const level of LEVELS) {
      const places = createPlaces(level), chest = fill(['log', 'nails', 'rope', 'water', 'axe', 'bat', 'jacket', 'can']), at = () => new Map(scene(chest, level, places).map(([k, i, p]: [string, number, Place]) => [k + i, spot(p)])), before = at()
      chest.push(...fill(['plank', 'stone', 'pistol', 'boots', 'apple', 'bolts']))
      const more = at()
      for (const [id, v] of before) expect(more.get(id), level + String(id)).toBe(v)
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
      // Nobody gets into a place from which there is no way out: everything that is free is on the way.
      for (let i = -60; i < 45; i++) for (let j = -65; j < 10; j++) { const x = 1.1 + i * 0.1, z = -11.45 + j * 0.1; if (free(x, z)) expect([0, 1, -1].some((a) => [0, 1, -1].some((b) => seen.has(id(x + a * 0.1, z + b * 0.1)))), level + ' ' + [x.toFixed(1), z.toFixed(1)]).toBe(true) }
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

// The yard at home on this level, with these things on the shelves.
const yard = (level: number, chest: any[], more: object = {}) => { const s = Object.assign(fresh(), { zone: 0, chest: [...chest], count: { 'open:chest': 1 } }, more); s.estate.store = level; if (level > 1) s.estate.house = 2; const world = createWorld(new T.Scene(), s, true); return { s, world, store: world.store } }
const pass = (store: any, sec: number) => { let n = 0; for (let t = 0; t < sec; t += 1 / 30) if (store.step(1 / 30)) n++; return n }
const faces = (g: any) => { let n = 0, calls = 0; g.traverse((m: any) => { if (m.isMesh) { calls++; n += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3 } }); return [n, calls] }

describe('How the storehouse looks', () => {
  it('shows what he owns from the first moment on, and nothing else', () => {
    for (const level of LEVELS) {
      const { store } = yard(level, [{ k: 'log', n: 3 }, { k: 'axe', n: 1, w: 30 }, null, { k: 'can', n: 2 }])
      expect([...store.shown].sort(), 'level ' + level).toEqual(['axe#0', 'can#0', 'can#1', 'log#0', 'log#1', 'log#2'])
      expect(store.waiting).toBe(0)
    }
    expect(yard(4, []).store.shown).toEqual([])
  })

  it('takes a thing away at once, and brings a new one to its place when he stands in the room', () => {
    const { s, store } = yard(4, [{ k: 'log', n: 3 }, { k: 'axe', n: 1, w: 30 }, { k: 'pistol', n: 1, w: 9 }])
    // He is out in the yard: what has gone is gone, what has come waits for him.
    Object.assign(s, { x: 3, z: 8 })
    s.chest = [{ k: 'log', n: 2 }, { k: 'axe', n: 1, w: 30 }, { k: 'bat', n: 1, w: 20 }, { k: 'can', n: 2 }]
    store.sync()
    expect([[...store.shown].sort(), store.waiting]).toEqual([['axe#0', 'log#0', 'log#1'], 3])
    pass(store, 3)
    expect(store.waiting).toBe(3)
    // He walks in: one after the other.
    Object.assign(s, { x: 1, z: -13 })
    pass(store, 0.3)
    expect(store.waiting).toBeGreaterThan(0)
    pass(store, 2)
    expect([[...store.shown].sort(), store.waiting]).toEqual([['axe#0', 'bat#0', 'can#0', 'can#1', 'log#0', 'log#1'], 0])
    // Nothing is left of what was on its way, and nothing of what he takes.
    const [, calls] = faces(store.g)
    s.chest.pop(); store.sync(); pass(store, 1)
    expect([store.shown.includes('can#0'), faces(store.g)[1]]).toEqual([false, calls - 1])
    store.g.traverse((m: any) => { if (m.isMesh) for (const v of m.geometry.attributes.position.array) if (!Number.isFinite(v)) throw new Error('NaN') })
  })

  it('notices by itself what somebody else has taken or brought', () => {
    const { s, store } = yard(3, [{ k: 'can', n: 3 }, { k: 'iron', n: 4 }])
    Object.assign(s, { x: 1, z: -13 })
    s.chest[0].n--; pass(store, 0.6)
    expect(store.shown.filter((id: string) => id.startsWith('can')).length).toBe(2)
    s.chest[1].n++; pass(store, 2)
    expect(store.shown.filter((id: string) => id.startsWith('iron')).length).toBe(5)
  })

  it('does not hold him up when he brings a whole carload', () => {
    const { s, store } = yard(4, []), list = fill(ALL.filter((k) => !single(k)), 20)
    Object.assign(s, { x: 1, z: -13 })
    s.chest = list
    store.sync()
    expect(store.waiting).toBeGreaterThan(300)
    pass(store, 6)
    expect(store.waiting).toBe(0)
  })

  it('stays quick: few pictures, few facets, however full it is', () => {
    const everything = ALL.flatMap((k) => Array.from({ length: single(k) ? 2 : 1 }, () => ({ k, n: Math.min(20, ITEMS[k].max || 1) }))).concat(Array.from({ length: 60 }, (_, i) => ({ k: ['log', 'plank', 'stone', 'ingot', 'nails', 'can'][i % 6], n: 10 })))
    const [none, before] = faces(yard(4, []).store.g), [all, after] = faces(yard(4, everything).store.g)
    expect(all - none).toBeLessThan(60000)
    expect(after - before).toBeLessThanOrEqual(25)
  })

  it('leaves out only what nobody can see from where he is looked at', () => {
    // From above, from the south and from the east it is seen, from below, from the north and from the west never.
    expect([shows(0, 1, 0), shows(0, 0, 1), shows(1, 0, 0), shows(0, -1, 0), shows(0, 0, -1), shows(-1, 0, 0)]).toEqual([true, true, true, false, false, false])
    const places = createPlaces(4)
    for (const k of ALL.filter((v) => !['head', 'body', 'legs', 'feet', 'back'].includes(ITEMS[v].slot))) { const o = baked((b: any) => draw(b, k, 0, places.of(k, 0))); expect(o.idx.length, k).toBeGreaterThan(6); expect([...o.idx].every((i: number) => i < o.n), k).toBe(true) }
  })

  it('hangs a gun as large as it is in his hand, in the middle of its place whatever is on it, and on two pegs', () => {
    const long = (look: string) => { const b = new T.Box3().setFromObject(arm(look).mesh().levels[0].object, true); return b.max.y - b.min.y }, reach = (k: string, p: any, look?: string) => { const o = baked((b: any) => draw(b, k, 0, p, look), true); let a = 1e9, z = -1e9, back = 1e9; for (let i = 0; i < o.n; i++) { a = Math.min(a, o.pos[i * 3]); z = Math.max(z, o.pos[i * 3]); back = Math.min(back, o.pos[i * 3 + 2]) } return [a, z, back] }
    for (const level of [2, 3, 4]) {
      const places = createPlaces(level)
      for (const k of ['rifle', 'shotgun', 'smg', 'pistol', 'zipgun', 'carbine', 'minigun', 'crossbow']) {
        const p = places.of(k, 0), [a, z, back] = reach(k, p), all = long(k) * sizeOf(k), room = Math.min(all, p.room)
        expect(['along', 'flat'].includes(p.form), level + k).toBe(true)
        expect(Math.abs((a + z) / 2 - p.x), level + k + ' in the middle').toBeLessThan(0.02)
        // On the narrow wall of the first storehouse the longest ones are a little smaller.
        expect(Math.abs(z - a - room), level + k + ' ' + (z - a) + ' instead of ' + room).toBeLessThan(0.045)
        expect(room, level + k).toBeGreaterThan(all * 0.84)
        // The pegs come out of the wall.
        expect(p.z - back, level + k).toBeGreaterThan(0.095)
      }
      // A blade lies as well as they do.
      { const p = places.of('sabre', 0), [a, z] = reach('sabre', p); expect([Math.abs((a + z) / 2 - p.x) < 0.02, z - a < p.room + 0.02, z - a > 0.98 * sizeOf('sabre')], level + ' sabre').toEqual([true, true, true]) }
      for (const [k, look] of [['rifle', 'rifle+silencer+laser+bigmag'], ['shotgun', 'shotgun+longbarrel'], ['pistol', 'pistol+silencer+bigmag']]) { const p = places.of(k, 0), [a, z] = reach(k, p, look); expect([Math.abs((a + z) / 2 - p.x) < 0.02, z - a < p.room + 0.02], level + look).toEqual([true, true]) }
    }
  })

  it('shows him a gun that others have left as large as he will hold it: on its side on a shelf, on its butt in a rack, a pistol on the bar', () => {
    const GUNS = Object.keys(ITEMS).filter((k) => ITEMS[k].slot === 'gun'), all = (fn: (b: any) => void) => { const o = baked((b: any) => { const was = b.base; b.base = 0; b.at(0, 0); fn(b); b.base = was }, true); return { n: o.idx.length / 3, r: [0, 1, 2].map((c) => { let a = 1e9, z = -1e9; for (let i = c; i < o.pos.length; i += 3) { a = Math.min(a, o.pos[i]); z = Math.max(z, o.pos[i]) } return [a, z] }), pos: o.pos } }
    const long = (look: string) => { const b = new T.Box3().setFromObject(arm(look).mesh().levels[0].object, true); return (b.max.y - b.min.y) * sizeOf(look) }
    for (const look of [...GUNS, 'rifle+silencer+laser+bigmag', 'shotgun+longbarrel']) {
      const { n, r: [x, y, z] } = all((b) => lay(b, look))
      expect(n, look).toBeGreaterThan(250); expect(n, look).toBeLessThan(2400)
      // Its middle is where its place is, and nothing of it is below the board.
      expect(Math.abs(x[1] - x[0] - long(look)), look).toBeLessThan(0.045); expect(Math.abs(x[0] + x[1]), look).toBeLessThan(0.01); expect(y[0], look).toBeGreaterThan(-0.002); expect(Math.abs(z[0] + z[1]), look).toBeLessThan(0.03)
      for (const [up, back] of [[0.79, 0.035], [0.92, 0.07]]) {
        const q = all((b) => stand(b, look, [up, back])), short = long(look) < 0.6
        // On the foot of the rack, or on its bar, before the wall behind it.
        if (short) expect([q.r[1][0] > up - 0.3, q.r[1][1] < up + 0.14], look).toEqual([true, true]); else expect([Math.abs(q.r[1][0]) < 0.02, q.r[1][1] > 0.8], look).toEqual([true, true])
        expect(q.r[2][0], look).toBeGreaterThan(-0.24)
        // The bar holds it, and it does not go through.
        let nearest = 9; for (let i = 0; i < q.pos.length; i += 3) if (Math.abs(q.pos[i + 1] - up) < 0.07) nearest = Math.min(nearest, q.pos[i + 2])
        if (!look.startsWith('crossbow') && !look.startsWith('minigun')) expect(nearest, look + ' at the bar').toBeGreaterThan(-back - 0.03)
      }
    }
    // What nobody can see of it is left out where nothing moves.
    const some = (still: boolean) => baked((b: any) => { b.still = still; lay(b, 'rifle'); b.still = false }, true).idx.length
    expect(some(true)).toBeLessThan(some(false) * 0.85)
  })

  it('stands in for the wardrobe: what hung there hangs here, as worn as it was, also when it is full', () => {
    const old = { ...fresh(), closet: [make('vest'), null, { k: 'jeans', n: 1, w: 7 }, { k: 'cap', n: 1, w: 3 }], chest: Array.from({ length: 15 }, () => ({ k: 'stone', n: 20 })), count: { 'open:chest': 1 } }
    const s = restore(JSON.stringify(old), null)
    expect([s.closet, s.chest.filter(Boolean).length, s.news.rail]).toEqual([undefined, 18, true])
    for (const [k, w] of [['vest', ITEMS.vest.wear], ['jeans', 7], ['cap', 3]]) expect(s.chest.find((o: any) => o?.k === k)?.w, k as string).toBe(w)
    // And only once.
    expect(restore(JSON.stringify(s), null).chest.filter(Boolean).length).toBe(18)
    // What is new goes there too.
    const t = Object.assign(fresh(), { count: { 'open:chest': 1 } })
    expect([stock.stow(t, 'jacket', 1, 5), t.chest.find((o: any) => o?.k === 'jacket')]).toEqual([0, { k: 'jacket', n: 1, w: 5 }])
  })

  it('has something for his hand before every part of it', () => {
    for (const level of LEVELS) {
      const { world } = yard(level, []), own = world.objects.filter((o: any) => o.store === 'chest' && !o.hid), at = (tab: string) => own.filter((o: any) => o.tab === tab)
      expect(own.filter((o: any) => o.t === 'chest').length, 'level ' + level).toBe(1)
      for (const [tab, name] of [['arms', 'Оружие'], ['wear', 'Одежда'], ...(level > 1 ? [['food', 'Еда'], ['tools', 'Инструменты']] : []), ['all', 'Склад']]) expect(new Set(at(tab).map((o: any) => o.name)), level + tab).toEqual(new Set([name]))
      // Each of them stops whoever walks.
      for (const o of own) expect(world.blocked(o.x, o.z, 0.2), level + o.name).toBe(true)
    }
  })
})
