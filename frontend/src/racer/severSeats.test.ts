// He sits down on whatever is made for it, at the table, on the sofa, by the fire, and gets up again the moment he is needed. What it is
// good for, who comes and sits down beside him, and that he slides along a corner he only brushes. Room to walk: severRoom.test.ts.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import { Group, Vector3 } from 'three'
// @ts-ignore: plain JS game module
import { createWorld } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import { FOLK } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import * as E from '../../sever/estate.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { CALM, REST, SEATS, TASTE, TOPS, WORDS, pair, seatsOf, spots, wordOf } from '../../sever/seats.js'
// @ts-ignore: plain JS game module
import { sit } from '../../sever/sitting.js'
import { walk } from './severGaps'

vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))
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
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} compile() {} render() {}
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})

const ALL = Object.keys(FOLK), TOP: Record<string, number> = Object.fromEntries(E.IDS.map((id: string) => [id, E.topOf(id)])), far = (a: any, b: any) => Math.hypot(a.x - b.x, a.z - b.z)
const shown = (q: any) => `${q.kind} ${q.i} (${q.l}) ${q.x.toFixed(2)}, ${q.z.toFixed(2)}`

describe('Sever seats: the rules', () => {
  it('a chair has one place, a sofa two or three beside each other, and it turns with the thing', () => {
    expect([seatsOf('chair', 0, 0, 0).length, seatsOf('sofa', 0, 0, 0, { w: 1.7 }).length, seatsOf('sofa', 0, 0, 0, { w: 2 }).length, seatsOf('table', 0, 0, 0).length]).toEqual([1, 2, 3, 0])
    for (const k of Object.keys(SEATS)) for (const q of seatsOf(k, 3, 4, 1, {})) {
      expect(far(q, { x: 3, z: 4 }), k).toBeLessThan(1.3)
      expect([q.y > 0.3, q.y < 0.8, q.t], k).toEqual([true, true, 'seat'])
      // Whoever sits beside him does not sit on him.
      for (const o of seatsOf(k, 3, 4, 1, {})) if (o.i !== q.i) expect(far(o, q), k).toBeGreaterThan(0.42)
    }
    // To the east: his back to the west.
    const [q] = seatsOf('armchair', 1, 2, Math.PI / 2)
    expect([q.x > 1, q.z.toFixed(2), q.dir]).toEqual([true, '2.00', Math.PI / 2])
  })
  it('a chair in front of a table belongs to it, a stool turns towards it, one with its back to it does not', () => {
    const top = { x: 0, z: 0, y: TOPS.table[0], turn: 0, l: 0, hw: 0.8, hd: 0.45 }
    const [a, b, c, d] = pair([...seatsOf('chair', 0, -0.6, 0), ...seatsOf('chair', 0, -0.6, Math.PI), ...seatsOf('stool', 1.05, 0, 0), ...seatsOf('chair', 0, -0.6, 0, {}, 1)], [top])
    expect([a.top, b.top, c.top, d.top]).toEqual([0.77, 0, 0.77, 0])
    expect(a.edge).toBeLessThan(0.3)
    expect(Math.sin(c.dir)).toBeCloseTo(-1, 1)
  })
  it('there is always something to say, in one short line, and nobody knows whether the hero is a man or a woman', () => {
    for (const k of ALL) for (const kind of ['sofa', 'chair', 'log']) for (let i = 0; i < 9; i++) {
      const w = wordOf(k, { kind }, () => i / 9)
      expect(w.length, w).toBeLessThanOrEqual(48)
      expect(w).toMatch(/^[А-ЯЁ].*[.!?]$/)
      expect(w).not.toMatch(/[–—]/)
    }
    for (const k of Object.keys(WORDS)) expect(['any', 'fire', ...ALL]).toContain(k)
  })
  it('he comes to every seat in his house on his own feet, and there is one in every room in which people live', () => {
    const s = Object.assign(inv.fresh(), { zone: 0, folk: Object.fromEntries(ALL.map((k) => [k, { x: 0, z: 9, t: 0 }])), town: { at: 1 }, estate: { ...E.START, ...TOP } }) as any
    E.sync(s)
    const w = createWorld(new Group(), s, true) as any, map = walk(w), seats = w.place.W.seats, bad: string[] = []
    for (const q of seats) {
      const list = spots(q, (p: any) => !w.blocked(p.x, p.z, 0.25, 'hero', p.l), (p: any) => !w.place.parted(p, q, q.l))
      if (!list.length) { bad.push('no room at ' + shown(q)); continue }
      if (!list.some((p: any) => map.got(p.x, p.z, q.l))) bad.push('nobody gets to ' + shown(q))
      if (!Number.isFinite(q.x + q.z + q.dir + q.y)) bad.push('nowhere: ' + shown(q))
      // Two of them never sit on each other.
      for (const o of seats) if (o !== q && o.l === q.l && far(o, q) < 0.4) bad.push('on each other: ' + shown(q) + ' and ' + shown(o))
    }
    expect(bad).toEqual([])
    const rooms = new Set(seats.map((q: any) => w.place.roomAt(q.x, q.z, q.l)?.name || 'outside'))
    for (const k of ['Дом', 'Кухня', 'Комната', 'Кабинет', 'outside']) expect([...rooms]).toContain(k)
    expect(seats.filter((q: any) => q.kind === 'chair' && q.top).length).toBeGreaterThan(5)
    for (const k of ['sofa', 'pot', 'plank']) expect(seats.some((q: any) => q.kind === k), k).toBe(true)
  })
})

// In every place there is, the wild ones with a camp in them.
describe('Sever seats: where nobody lives any more', () => {
  const place = (zone: number, more = {}) => createWorld(new Group(), Object.assign(inv.fresh(), { zone }, more), true) as any
  it.each([[4, 20], [5, 100], [6, 75], [7, 85], [8, 85], [12, 80]])('in place %i there are seats to be had, and he gets up from each of them again', (zone, least) => {
    const w = place(zone)
    for (const d of w.place.doors) if (!d.free) w.place.W.openDoor(d, 1, true)
    const map = walk(w), seats = w.place.W.seats, ok = seats.filter((q: any) => spots(q, (p: any) => !w.blocked(p.x, p.z, 0.25, 'hero', p.l), (p: any) => !w.place.parted(p, q, q.l)).some((p: any) => map.got(p.x, p.z, q.l)))
    expect(seats.every((q: any) => Number.isFinite(q.x + q.z + q.y + q.dir))).toBe(true)
    // His knees are never in a wall when he could as well look the other way.
    const wall = (q: any, d: number) => w.place.parted(q, { x: q.x + Math.sin(q.dir) * d, z: q.z + Math.cos(q.dir) * d }, q.l)
    expect(seats.filter((q: any) => q.free && !q.top && wall(q, 0.6) && !wall(q, -0.6)).map(shown)).toEqual([])
    // Nothing stands right before whoever sits on a sofa or a bench. Only in the tower there is no more room than that.
    const before = (q: any) => w.blocked(q.x + Math.sin(q.dir) * 0.55, q.z + Math.cos(q.dir) * 0.55, 0.08, 'hero', q.l)
    expect(seats.filter((q: any) => ['sofa', 'armchair', 'bench', 'seats', 'chair', 'wheelchair'].includes(q.kind) && !q.top && !(zone === 12 && q.l === 2) && before(q)).map(shown)).toEqual([])
    // At a table there is room for his chest, and he looks at it.
    const tops = w.place.W.tops, mine = (q: any) => tops.filter((t: any) => t.l === q.l).sort((a: any, b: any) => far(a, q) - far(b, q))[0]
    expect(seats.filter((q: any) => q.top && (q.edge < 0.12 || q.edge > 0.5 || Math.cos(Math.atan2(mine(q).x - q.x, mine(q).z - q.z) - q.dir) < 0.1)).map(shown)).toEqual([])
    expect(ok.length, `${ok.length} of ${seats.length}`).toBeGreaterThanOrEqual(least)
  })
})

let g: any, s: any
const DT = 1 / 30, $ = (q: string) => document.querySelector(q) as HTMLElement
const run = (seconds: number, each?: () => unknown) => { for (let t = 0; t < seconds - 1e-9; t += DT) { g.update(DT); if (each?.()) return t + DT } return null }
const down = (q: string) => ($(q) as any).onpointerdown({ pointerId: 1, timeStamp: performance.now() }), up = (q: string) => ($(q) as any).onlostpointercapture({})
const use = () => { down('#use'); up('#use') }
// What lies over the picture for a while goes away by the clock on the wall, and that stands still here.
const quiet = () => { for (const q of ['#toast', '#banner']) $(q).className = ''; document.querySelectorAll('.brought').forEach((e) => e.remove()); g.animate(DT); g.hud() }
const SLOTS = { weapon: null, gun: null, knife: null, back: null, quick: null, head: null, body: null, legs: null, feet: null }, m = (k: string, n = 1) => inv.make(k, n)
const has = (gear: object, bag: any[] = []) => { Object.assign(s.gear, SLOTS, gear); s.bag.fill(null); bag.forEach((o, i) => (s.bag[i] = o)); g.changed(true); g.hud() }
const empty = () => { g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()) }
const seats = (kind: string) => g.world.place.W.seats.filter((q: any) => (kind === 'fire' ? ['log', 'plank'].includes(q.kind) : q.kind === kind) && q.l === 0)
// He stands where one sits down from, and looks at it.
function before(q: any) {
  const p = spots(q, (v: any) => !g.world.blocked(v.x, v.z, 0.25, 'hero', v.l), (v: any) => !g.world.place.parted(v, q, q.l))[0]
  g.sitting.drop()
  Object.assign(s, { x: p.x, z: p.z, l: q.l })
  g.face(Math.atan2(q.x - p.x, q.z - p.z))
  run(0.25)
  return p
}
const seated = (q: any) => { const p = before(q); g.sitting.sit(q); expect(run(3, () => g.sitting.sits), shown(q)).not.toBeNull(); return p }

describe('Sever seats in the game', () => {
  beforeAll(async () => {
    localStorage.clear()
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const game = await import('../../sever/game.js')
    await game.ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
    Object.assign(s, { folk: Object.fromEntries(ALL.map((k) => [k, { x: 0, z: 9, t: 1e6 }])), town: { at: 1 }, step: 99 })
    Object.assign(s.estate, { house: 3, kitchen: 2, workshop: 2, store: 2, fence: 2 })
    E.sync(s)
    // The figure he really sees, with the pictures of the game.
    // @ts-ignore: plain JS game module
    const people = await import('../../sever/people3d.js'), file = (f: string) => readFileSync(resolve(process.cwd(), 'sever', f)), b = file('people.bin')
    people.take(JSON.parse(file('people.json').toString()), b.buffer.slice(b.byteOffset, b.byteOffset + b.length), {})
    g.travel(0)
    await vi.waitFor(() => expect(g.paused).toBe(false), { timeout: 20000 })
    if (g.panel.mode) g.panel.close(true)
    g.changed(true)
    run(0.5)
    expect(!!g.hero().fine).toBe(true)
  })
  beforeEach(() => {
    if (g.panel.mode) g.panel.close(true)
    empty()
    for (const q of ['#hit', '#off', '#fire']) up(q)
    g.stick(0, 0)
    g.sitting.drop()
    Object.assign(s, { zone: 0, hp: 100, food: 100, water: 100, step: 99, wave: 0, buff: null, skills: {} })
    has({})
    g.setAuto(false)
  })

  it('the hand shows a chair, he goes there by himself, turns round and sits down softly', () => {
    for (const kind of ['chair', 'sofa', 'fire']) {
      const q = seats(kind)[0]
      before(q)
      quiet()
      const near = g.nearest()
      expect([near?.t, $('#tip').textContent, $('#use').getAttribute('aria-label') ?? ''], kind).toEqual(['seat', 'Сесть', expect.any(String)])
      // Never all at once: a step at a time, and his feet never leave the ground.
      let last = { x: s.x, z: s.z }, most = 0
      use()
      const t = run(5, () => { most = Math.max(most, far(s, last)); last = { x: s.x, z: s.z }; return g.sitting.sits })
      expect(t, kind).not.toBeNull()
      expect(most, kind).toBeLessThan(0.16)
      const seat = g.sitting.seat
      g.hud()
      expect([far(s, seat) < 0.01, $('#tip').textContent], kind).toEqual([true, 'Встать'])
      use()
      expect(run(1, () => !g.sitting.on), kind + ': he gets up when the hand says so').toBeLessThan(0.4)
      expect(g.world.blocked(s.x, s.z, 0.25, 'hero', s.l), kind).toBe(false)
    }
  })
  it('the first touch of the stick, a blow and a hit bring him to his feet at once', () => {
    const q = seats('chair').find((v: any) => v.top)
    has({ weapon: m('axe') })
    for (const [what, go] of [['stick', () => g.stick(1, 0)], ['blow', () => down('#hit')], ['hit', () => g.hurtHero(3)]] as [string, () => void][]) {
      seated(q)
      // His weapon hangs on him and is not in his hand.
      g.animate(DT)
      const axe = g.hero().kit.list.find((o: any) => o.slot === 'weapon')
      expect([!!axe.hand?.visible, !!axe.away?.visible], what).toEqual([false, true])
      go()
      const t = run(1, () => !g.sitting.on)
      g.stick(0, 0)
      up('#hit')
      expect(t, what).not.toBeNull()
      expect(t, what).toBeLessThan(0.36)
      expect(g.world.blocked(s.x, s.z, 0.25, 'hero', s.l), what).toBe(false)
      run(1)
    }
  })
  it('told to work by himself he gets up and begins, and told to sit down he stops working', () => {
    const q = seats('chair').find((v: any) => v.top), on = () => $('#auto').getAttribute('aria-pressed')
    seated(q)
    g.setAuto(true)
    expect(run(1, () => !g.sitting.on)).toBeLessThan(0.36)
    expect(on()).toBe('true')
    g.setAuto(false)
    before(q)
    quiet()
    g.setAuto(true)
    use()
    expect([run(5, () => g.sitting.sits) !== null, on()]).toEqual([true, 'false'])
    run(1)
    expect(g.sitting.sits).toBe(true)
  })
  it('he sits the way a person sits: soles on the floor, hands on the table or on his knees, his head over everything', () => {
    const r = g.hero(), at = (o: any, x = 0, y = 0, z = 0) => o.localToWorld(new Vector3(x, y, z)), bad: string[] = []
    const all = g.world.place.W.seats.filter((q: any, i: number, list: any[]) => list.findIndex((v) => v.kind === q.kind && !!v.top === !!q.top) === i)
    expect(all.length).toBeGreaterThan(4)
    for (const q of all) {
      if (q.l) continue
      seated(q)
      for (let t = 0.1; t < 90; t += 1.9) {
        g.animate(DT)
        sit(r, q, t, 1, q.x)
        r.g.updateMatrixWorld(true)
        const name = `${shown(q)} after ${t.toFixed(0)} s: `, ground = r.g.position.y, soles = r.legs.map((v: any) => at(v.low, 0, -0.46)), hands = r.arms.map((v: any) => at(v.hand)), head = at(r.head)
        for (const p of [...soles, ...hands, head]) if (!Number.isFinite(p.x + p.y + p.z)) bad.push(name + 'nowhere')
        for (const p of soles) if (!q.high && Math.abs(p.y - ground) > 0.06) bad.push(name + 'sole at ' + (p.y - ground).toFixed(2))
        for (const p of hands) if (p.y - ground < (q.top && far(p, q) > q.edge + 0.08 ? q.top : q.y)) bad.push(name + 'hand at ' + (p.y - ground).toFixed(2))
        if (head.y - ground < q.y + 0.5) bad.push(name + 'head at ' + (head.y - ground).toFixed(2))
        if (r.hips.position.y - q.y < 0.02 || r.hips.position.y - q.y > 0.2) bad.push(name + 'hips at ' + r.hips.position.y.toFixed(2))
      }
    }
    expect(bad).toEqual([])
  })
  it('nobody leans back with a backpack on: it stands beside him as long as he sits, and is on his back again when he goes', () => {
    has({ back: m('pack') })
    const packs = () => g.hero().g.parent.children.filter((o: any) => o.userData.k === 'pack'), mine = () => g.hero().fine.geometry.index.count
    run(0.2)
    const full = mine()
    for (const [kind, off] of [['chair', true], ['sofa', true], ['fire', false]] as [string, boolean][]) {
      for (const q of seats(kind).slice(0, 4)) {
        seated(q)
        const list = packs()
        expect(list.length, shown(q)).toBe(off ? 1 : 0)
        expect([!!g.sitting.pack, mine() < full], shown(q)).toEqual([off, off])
        if (off) {
          const [p] = list, d = far(p.position, q)
          expect([d > 0.3, d < 0.9, Math.abs(p.position.y - g.hero().g.position.y) < 0.01, g.world.blocked(p.position.x, p.position.z, 0.1, 'hero', q.l)], shown(q)).toEqual([true, true, true, false])
        }
        use()
        expect(run(1, () => !g.sitting.on), shown(q)).not.toBeNull()
        run(0.1)
        expect([packs().length, mine()], shown(q)).toEqual([0, full])
      }
    }
    // Neither does it stay behind when he is somewhere else all at once.
    seated(seats('chair')[0])
    g.sitting.drop()
    run(0.1)
    expect([packs().length, mine()]).toEqual([0, full])
  })
  it('sitting he gets well faster than standing about, on his own sofa best of all, but not in the middle of a fight', () => {
    const won = (q?: any) => { if (q) seated(q); else { g.sitting.drop(); Object.assign(s, { x: 1.4, z: 7.5, l: 0 }) } s.hp = 40; Object.assign(s, { food: 100, water: 100 }); run(8); return (s.hp - 40) / 8 }
    const stands = won(), chair = won(seats('chair')[0]), sofa = won(seats('sofa')[0])
    expect(chair).toBeGreaterThan(stands * 1.3)
    expect(sofa).toBeGreaterThan(chair * 1.3)
    expect(Math.abs(sofa - REST.sofa)).toBeLessThan(0.5)
    // He needs less meanwhile.
    const need = (q?: any) => { if (q) seated(q); else { g.sitting.drop(); Object.assign(s, { x: 1.4, z: 7.5, l: 0 }) } s.food = 80; run(8); return 80 - s.food }
    expect(need(seats('chair')[0]) / need()).toBeCloseTo(CALM, 1)
  })
  it('what he eats at a table does him a fifth more good, on the sofa as much as anywhere', () => {
    const eat = (q: any) => { seated(q); has({ quick: m('can', 2) }); s.food = 10; run(1); down('#off'); up('#off'); return s.food - 10 }
    const plain = eat(seats('sofa')[0]), table = eat(seats('chair').find((v: any) => v.top))
    expect(plain).toBeGreaterThan(5)
    expect(table / plain).toBeCloseTo(TASTE, 2)
  })
  it('after a while one of his people comes and sits down beside him, says a word, and goes when he gets up', () => {
    // A plate with words is as large as it is on a phone, or it would never find a place beside a head.
    for (const [k, v] of [['offsetWidth', 150], ['offsetHeight', 30]] as const) Object.defineProperty($('#chatter'), k, { configurable: true, get: () => v })
    for (const q of [seats('chair').find((v: any) => v.top), seats('sofa')[0], seats('fire')[0]]) {
      seated(q)
      const said = new Set<string>(), line = () => { quiet(); const el = $('#chatter'); if (el && !el.hidden && el.textContent) said.add(el.textContent) }
      // Not at once, but he does not wait for an hour either.
      const t = run(70, () => { g.animate(DT); line(); return g.life.list.some((p: any) => p.at?.id === 'company' && p.seat && p.sit > 0.95) }), pal = g.life.list.find((p: any) => p.at?.id === 'company' && p.seat)
      expect(t, shown(q)).toBeGreaterThan(5)
      expect(pal.seat.q, shown(q)).not.toBe(q)
      expect([far(pal.o, pal.seat) < 0.1, far(pal.o, s) < 5, g.life.seated(pal.seat.q)], shown(q)).toEqual([true, true, true])
      run(12, () => { g.animate(DT); line(); return said.size })
      expect(said.size, shown(q) + ': not a word').toBeGreaterThan(0)
      // He stays as long as the hero does.
      run(20)
      expect([g.sitting.sits, !!pal.seat], shown(q)).toEqual([true, true])
      use()
      expect(run(12, () => !g.life.list.some((p: any) => p.at?.id === 'company')), shown(q)).not.toBeNull()
      run(2)
    }
  })
  it('he slides along a corner he only brushes, and stops where he runs into something', () => {
    // A box in the open, straight and askew.
    let spot: any = null
    for (let x = -3; x < 9 && !spot; x += 0.5) for (let z = 4; z < 16 && !spot; z += 0.5) { let free = true; for (let a = -2.4; a <= 2.4 && free; a += 0.3) for (let b = -2.4; b <= 2.4 && free; b += 0.3) free = !g.world.blocked(x + a, z + b, 0.3, 'hero', 0); if (free) spot = { x, z } }
    expect(spot).not.toBeNull()
    // The stick is turned with the picture: which way is east on it?
    Object.assign(s, { x: spot.x - 2, z: spot.z, l: 0 })
    g.stick(1, 0); run(0.5); g.stick(0, 0)
    const [a, b] = [s.x - spot.x + 2, s.z - spot.z], long = Math.hypot(a, b), east = () => g.stick(a / long, -b / long)
    run(0.5)
    const box: any = { t: 'crate', x: spot.x, z: spot.z, l: 0, rot: 0, hw: 0.5, hd: 0.5, r: 0, size: 1, g: new Group(), empty: true }
    g.world.objects.push(box)
    try {
      const past = (over: number, side: number) => { Object.assign(s, { x: spot.x - 1.4, z: spot.z + side * (0.75 - over), l: 0 }); run(0.1); east(); run(1.3); g.stick(0, 0); const won = s.x - spot.x; run(0.3); return won }
      for (const side of [1, -1]) for (const over of [0.02, 0.06, 0.1]) expect(past(over, side), `${over} over the corner`).toBeGreaterThan(0.6)
      for (const side of [1, -1]) for (const over of [0.3, 0.5]) expect(past(over, side), `${over} over the corner`).toBeLessThan(-0.6)
    } finally { g.world.objects.splice(g.world.objects.indexOf(box), 1) }
  })
})
