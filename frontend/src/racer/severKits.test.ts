import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as rules from '../../sever/table.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { BUILDS, ITEMS, RECIPES } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { KITS } from '../../sever/kits.js'
// @ts-ignore: plain JS game module
import { brushOf, drawsOf } from '../../sever/gunparts.js'
// @ts-ignore: plain JS game module
import { FITS } from '../../sever/gunmods.js'
// @ts-ignore: plain JS game module
import { Kit } from '../../sever/models.js'
// @ts-ignore: plain JS game module
import { covers, mask } from '../../sever/chalk.js'
// @ts-ignore: plain JS game module
import { RARITY, longOf, rareOf } from '../../sever/rarity.js'
import { thumbs } from './severThumbs'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// Everything he makes with his own hands at the table, in the real game: only the renderer is made of paper. A good thumb does what
// the small hand shows, a clumsy one does it badly. Only some of them: KIT=axe,cap npx vitest run src/racer/severKits.test.ts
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
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))

const ONLY = (globalThis as any).process?.env?.KIT?.split(','), ALL = (Object.keys(KITS) as string[]).filter((k) => !ONLY || ONLY.includes(k)), SIZES = [[734, 373], [844, 390], [667, 375]]
const DO = ['sew', 'cut', 'rub', 'wind', 'turn', 'pull', 'hit', 'hold'], MOVES = (k: string): any[] => [...KITS[k].parts.map((p: any) => p.then), KITS[k].last].filter(Boolean)
type At = [number, number]

describe('Sever kits, what is written down', () => {
  for (const k of ALL) it(k + ': is told in short words, in few parts, and with something for his hand to do', () => {
    const q = KITS[k], r = RECIPES[k], names = q.parts.map((p: any) => p.name), ids = q.parts.map((p: any) => p.id)
    expect(r, 'a recipe').toBeTruthy()
    expect(q.where, 'the table fits the place where it is made').toBe(!r.at ? 'hand' : r.at === 'stove' ? 'kitchen' : r.at === 'furnace' ? 'forge' : 'bench')
    expect(['roll', 'sway', 'turn']).toContain(q.show)
    // Ordinary things are done in a moment, the rare ones are a small work.
    const rare = rareOf(k), plain = rare === 1
    expect(q.parts.length).toBeGreaterThanOrEqual(1)
    expect(q.parts.length).toBeLessThanOrEqual([0, 3, 4, 5, 6, 7][rare])
    expect([new Set(names).size, new Set(ids).size]).toEqual([names.length, ids.length])
    for (const n of names) expect(n, n).toMatch(/^[А-ЯЁ][а-яё]{2,9}$/)
    expect(MOVES(k).length).toBeGreaterThanOrEqual(1)
    expect(MOVES(k).length, 'movements of his hand').toBeLessThanOrEqual(plain ? 1 : [0, 1, 2, 2, 3, 4][rare])
    expect(q.last).toBeTruthy()
    for (const v of MOVES(k)) {
      expect(DO, v.do).toContain(v.do)
      expect(v.text, v.text).toMatch(/^[А-ЯЁ][а-яё ]{3,25}$/)
      if (v.do === 'hit') expect(v.at.length).toBeLessThanOrEqual(3)
    }
    if (q.last.on) expect(ids).toContain(q.last.on)
    // What is left over is something the recipe asks for.
    if (q.left) expect(Object.keys(r.cost)).toContain(q.left)
    expect(Object.keys(r.cost)).toContain(rules.leftOf(k))
  })
  // A name that is drawn twice makes two pieces, and only the last of them moves or goes away: rust that stays however long he files. And where the
  // broken edge is wider than the frame around an opening, the opening closes, and what he puts in there is never seen.
  it('draws every piece that moves only once, and what is cut out of something is open', () => {
    // Every thing has its own brush: weapons another one than an axe.
    const made = (of: any, kit: any) => { const own: any = () => of(new Kit(), own); return of(kit, own) }
    const within = (l: number[][], [x, y]: number[]) => { let c = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i][1] > y !== l[j][1] > y && x < ((l[j][0] - l[i][0]) * (y - l[i][1])) / (l[j][1] - l[i][1]) + l[i][0]) c = !c; return c }
    // How much of its openings one can look through: so many of the places in them are covered by nothing.
    const clear = (of: any, pts: number[][], thick: number, more: any) => {
      const k = new Kit(), tris: number[][][] = [], spots: number[][] = []
      made(of, k).slab('shiny', 0xffffff, pts, thick, { ...more, x: 0 })
      for (const geo of Object.values(k.parts).flat() as any[]) { const p = geo.attributes.position, I = geo.index; for (let i = 0; i < (I || p).count; i += 3) tris.push([0, 1, 2].map((j) => { const v = I ? I.getX(i + j) : i + j; return [p.getY(v), p.getZ(v)] })) }
      for (const h of more.hole as number[][][]) { const ys = h.map((c) => c[0]), zs = h.map((c) => c[1]), on = (l: number[], u: number) => Math.min(...l) + (Math.max(...l) - Math.min(...l)) * u; for (let i = 0; i < 49; i++) { const at = [on(ys, ((i % 7) + 0.53) / 7), on(zs, (Math.floor(i / 7) + 0.47) / 7)]; if (within(h, at)) spots.push(at) } }
      return spots.filter((at) => !tris.some((t) => within(t, at))).length / spots.length
    }
    const look = (what: string, draw: (o: any) => void, of: any) => {
      const names: string[] = [], open: any[][] = []
      const spy = (o: any): any => new Proxy(o, { get: (q, m) => typeof q[m] !== 'function' ? q[m] : (...a: any[]) => { if (m === 'own') names.push(a[0]); if (m === 'slab' && a[4]?.hole?.length) open.push(a); const r = q[m](...a); return r && typeof r === 'object' && r.slab ? spy(r) : r } })
      draw(spy(made(of, new Kit())))
      expect(names.filter((n, i) => names.indexOf(n) !== i), what + ': twice').toEqual([])
      for (const [, , pts, thick, more] of open) expect(clear(of, pts, thick, more), what + ': how much of its opening is open').toBeGreaterThan(0.6)
    }
    for (const k of Object.keys(KITS)) for (const p of KITS[k].parts) look(k + ' ' + p.id, p.draw, brushOf(k))
    for (const k of Object.keys(FITS)) drawsOf(k).forEach((p: any, i: number) => look(k + ' ' + (p.id || i), p.draw, brushOf(k)))
    for (const k of Object.keys(FITS)) for (const id of FITS[k]) look(k + ' with ' + id, drawsOf(k + '+' + id).at(-1).draw, brushOf(k))
  })
  it('knows how rare every single thing is', () => {
    expect(Object.keys(ITEMS).filter((k) => !RARITY[k])).toEqual([])
    expect(Object.keys(RARITY).filter((k) => !ITEMS[k])).toEqual([])
  })
  it('never asks for the same movements in the same order twice', () => {
    const seen = new Map<string, string>()
    for (const k of Object.keys(KITS)) { const way = MOVES(k).map((v) => v.do + ':' + (v.tool || v.what || '')).join(' > ') + ' / ' + KITS[k].parts.length; expect(seen.get(way), k + ' does the same as ' + seen.get(way) + ': ' + way).toBeUndefined(); seen.set(way, k) }
  })
})

describe('Sever kits in the game', () => {
  let g: any, s: any
  const t = () => g.table.now, robot = thumbs(t, () => [innerWidth, innerHeight])
  const run = (sec: number) => { for (let i = 0; i < Math.round(sec * 60); i++) t()?.step(1 / 60) }
  const have = (i: string) => inv.count(s, i) + Object.values(s.gear).filter((o: any) => o?.k === i).length, costs = (k: string) => Object.fromEntries(Object.keys(RECIPES[k].cost).map((c) => [c, have(c)]))
  const load = () => {
    s.bag.fill(null)
    s.chest.length = 0
    for (const c of new Set(Object.keys(KITS).flatMap((k) => Object.keys(RECIPES[k].cost)))) s.chest.push(ITEMS[c].wear || ITEMS[c].slot ? inv.make(c) : { k: c, n: 60 })
    for (let i = 0; i < 14; i++) s.chest.push(null)
  }
  // How long until something is so. Whoever plays is asked first.
  const until = (stop: () => any, most: number, thumb: (dt: number) => void) => { let sec = 0; while (sec < most && t() && !stop()) { thumb(1 / 60); t()?.step(1 / 60); sec += 1 / 60 } return sec }
  const clean = () => { delete s.table; for (const k of Object.keys(s.count)) if (/^(craft|table|clean):/.test(k)) delete s.count[k]; robot.fresh(7); load() }

  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const game = await import('../../sever/game.js')
    await game.ready
    g = (window as any).sever
    s = g.s
    // His clothes are cut from his own model: here it is, as in the game.
    // @ts-ignore: plain JS game module
    const people: any = await import('../../sever/people3d.js'), file = (n: string) => readFileSync(resolve(process.cwd(), 'sever/people.' + n)), bin = file('bin')
    // @ts-ignore: no types for three in this project
    people.take(JSON.parse(file('json').toString()), bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length), new (await import('three')).Texture())
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  }, 60000)
  beforeEach(() => {
    Object.assign(window, { innerWidth: 734, innerHeight: 373 })
    if (g.panel.mode) g.panel.close(true)
    g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
    // Every bench is there and as good as it can be, and everybody who is needed for a recipe lives here.
    Object.assign(s, { hands: {}, plans: {}, folk: Object.fromEntries(['carpenter', 'smelter', 'gunsmith', 'mechanic', 'farmer'].map((f) => [f, { step: 9 }])), skills: {}, zone: 0, step: 99, town: undefined, built: Object.keys(BUILDS).filter((b) => ['bench', 'loom', 'gunbench', 'stove', 'saw', 'garage', 'furnace'].includes(b)).map((b, i) => ({ t: b, x: 6 + i, z: 6, rot: 0, grade: 2 })) })
    Object.assign(s.gear, { gun: null, weapon: null, knife: { k: 'knife', n: 1 }, back: { k: 'pack', n: 1 } })
    clean()
  })
  afterEach(async () => { if (g.table.on) g.table.close(); if (g.panel.mode) g.panel.close(true); await new Promise((r) => setTimeout(r, 0)) })

  it('leaves a third more at the loom than in his bare hands, out of the same material, when it is put together at the table', () => {
    for (const [station, third] of [['', 0], ['loom', 1], ['loom', 2]] as const) {
      clean()
      const n = third === 2 ? 6 : 3, had = have('rope'), grass = have('fiber')
      expect(g.table.open('rope', n, station)).toBe(true)
      until(() => t().phase === 'won', 90, robot.good)
      const { more = 0, top = 0, left } = t().given
      expect([station, have('rope') - had - more - (top || 0), grass - have('fiber') - (left === 'fiber' ? -1 : 0)]).toEqual([station, n + third, RECIPES.rope.cost.fiber * n])
      g.table.close()
    }
  })

  for (const k of ALL) describe(k, () => {
    const parts = rules.PARTS[k].length, r = RECIPES[k], one = ITEMS[k]
    // Of what there can be only one he has none yet: the first knife goes to his belt.
    beforeEach(() => { for (const p of Object.keys(s.gear)) if (one.one && s.gear[p]?.k === k) s.gear[p] = null })
    it('is made by a good thumb in less than half a minute, and paid for once, at the very end', () => {
      const before = costs(k), had = have(k)
      expect(g.table.open(k), 'it opens').toBe(true)
      let paid = ''
      const sec = until(() => t().phase === 'won', 60, (dt) => { if (!t().given && !paid && JSON.stringify(costs(k)) !== JSON.stringify(before)) paid = 'at ' + t().phase + ' ' + t().n; robot.good(dt) })
      expect(t()?.phase, 'after ' + sec.toFixed(0) + ' s: ' + t()?.told).toBe('won')
      expect(paid, 'paid too early').toBe('')
      expect(sec, 'seconds of a robot').toBeGreaterThan(1.5)
      expect(sec, 'seconds of a robot').toBeLessThan(longOf(k))
      const left = t().given.left, more = t().given.more || 0
      for (const [c, n] of Object.entries(r.cost)) expect(have(c), c).toBe(before[c] - (n as number) + (left === c ? 1 : 0))
      expect(have(k) - had).toBe((r.n || 1) + more)
      expect([t().given.clean, t().bad]).toEqual([true, 0])
      // A knife for the road cuts him free as often as it does, clean or not.
      if (one.wear && one.slot !== 'knife') expect(t().given.w).toBe(Math.round(one.wear * (['head', 'body', 'legs', 'feet'].includes(one.slot) ? 1.2 : 1.15)))
      // Counted are the pieces: of powder there are three in one go.
      expect(s.count['craft:' + k]).toBe(r.n || 1)
      expect(s.table?.[k]).toBeUndefined()
    })
    it('comes together under a clumsy thumb as well, and is never lost by it', () => {
      const before = costs(k), had = have(k)
      g.table.open(k)
      robot.fresh(11)
      const sec = until(() => t().phase === 'won', 110, robot.clumsy)
      expect(t()?.phase, 'after ' + sec.toFixed(0) + ' s at ' + t()?.n + ' ' + t()?.told).toBe('won')
      for (const [c, n] of Object.entries(r.cost)) expect(have(c), c).toBe(before[c] - (n as number) + (t().given.left === c ? 1 : 0))
      expect(have(k)).toBeGreaterThan(had)
    })
    it('goes as fast as he can, the seventh time: whatever he does counts at once, and nothing of it is lost', () => {
      // Thumbs that are quicker than any human: a part flies over in three pictures, a seam takes eight, a blow comes every third one. When there is
      // nothing for them to do they touch the glass all the same, and then the game has to be ready.
      const swift = () => {
        const hand = (p: At, type = 'pointermove') => robot.finger(type, p), tick = () => { t()?.step(1 / 60); return 1 / 60 }, go = (list: At[], n: number) => { let sec = 0; hand(list[0], 'pointerdown'); for (let i = 1; i <= n && t(); i++) { const u = (i / n) * (list.length - 1), j = Math.min(list.length - 2, Math.floor(u)), v = u - j; hand([list[j][0] + (list[j + 1][0] - list[j][0]) * v, list[j][1] + (list[j + 1][1] - list[j][1]) * v]); sec += tick() } if (t()) hand(list.at(-1)!, 'pointerup'); return sec + tick() }
        let sec = 0
        while (sec < 20 && g.table.on && t().phase !== 'won') {
          const w = t().want
          if (!w) { const c: At = [innerWidth / 2, innerHeight - 8]; hand(c, 'pointerdown'); hand(c, 'pointerup'); sec += tick(); continue }
          if (w.how === 'drag') sec += go([w.from, w.to], 3)
          else if (w.how === 'swipe') sec += go(w.path, 8)
          else if (w.how === 'pull') sec += go([w.at, [w.at[0] + w.dir[0] * w.long * 1.1, w.at[1] + w.dir[1] * w.long * 1.1]], 3)
          else if (w.how === 'turn') sec += go(Array.from({ length: 25 }, (_, i) => [w.at[0] + Math.cos(i * 0.5) * w.r, w.at[1] + Math.sin(i * 0.5) * w.r] as At), 12)
          else if (w.how === 'hold') { const work = t().work; hand(w.at, 'pointerdown'); while (t()?.work === work && !work.over && sec < 20) sec += tick(); if (t()) hand(w.at, 'pointerup') }
          else { hand(w.at, 'pointerdown'); hand(w.at, 'pointerup'); sec += tick() + tick() + tick() }
        }
        return sec
      }
      const first = (g.table.open(k), swift())
      expect(t().bad).toBe(0)
      t().shut(true)
      clean()
      for (const p of Object.keys(s.gear)) if (one.one && s.gear[p]?.k === k) s.gear[p] = null
      s.count['table:' + k] = 6
      expect(g.table.open(k)).toBe(true)
      expect([t().pace, t().show]).toEqual([2, 0])
      const seventh = swift()
      expect([g.table.on, s.count['craft:' + k], s.count['clean:' + k]], 'after ' + seventh.toFixed(1) + ' s').toEqual([false, r.n || 1, 1])
      // For them it is over in a moment the first time already. What the game would take for itself is what gets shorter.
      expect(seventh, 'the first time ' + first.toFixed(2) + ' s').toBeLessThanOrEqual(Math.min(2.5, first + 0.05))
    })
    it('goes together in one order and in no other', () => {
      g.table.open(k)
      const id = (i: number) => rules.PARTS[k][i][0], hand = (i: number) => { const a = t().from(id(i)) as At, b = t().to(id(i)) as At; robot.finger('pointerdown', a); for (let n = 1; n <= 20; n++) { robot.finger('pointermove', [a[0] + ((b[0] - a[0]) * n) / 20, a[1] + ((b[1] - a[1]) * n) / 20]); t().step(1 / 60) } robot.finger('pointerup', b); run(0.6) }
      for (let i = 1; i < parts; i++) hand(i)
      expect([t().n, t().bad], 'nothing but the first of them goes in').toEqual([0, parts - 1])
      hand(0)
      expect(t().n).toBe(1)
    })
    const busy = KITS[k].parts.findIndex((p: any, i: number) => p.then && i < parts - 1)
    if (busy >= 0) it('lets nothing else in while a part waits for his hand, also right after he comes back', () => {
      const other = () => { const id = rules.PARTS[k][busy + 1][0], a = t().from(id) as At, b = t().to(id) as At; robot.finger('pointerup', a); robot.fresh(); robot.finger('pointerdown', a); for (let n = 1; n <= 20; n++) { robot.finger('pointermove', [a[0] + ((b[0] - a[0]) * n) / 20, a[1] + ((b[1] - a[1]) * n) / 20]); t().step(1 / 60) } robot.finger('pointerup', b); run(0.1) }
      g.table.open(k)
      until(() => t().n > busy, 40, robot.good)
      other()
      expect([t().n, t().bad], 'just laid down').toEqual([busy + 1, 0])
      g.table.close()
      expect(g.table.open(k)).toBe(true)
      other()
      expect([t().n, t().bad, t().phase], 'just come back').toEqual([busy + 1, 0, 'hand'])
    })
    it('stays as he has left it, after every part and in the middle of every movement', () => {
      g.table.open(k)
      let rounds = 0
      for (let i = 0; i < 40 && t() && t().phase !== 'won'; i++) {
        const n = t().n, phase = t().phase
        until(() => t().n !== n || t().phase !== phase || (t().work && t().work.u > 0.3), 12, robot.good)
        if (!t() || ['rise', 'won'].includes(t().phase) || t().given) break
        const was = [t().n, t().bad], busy = t().phase === 'hand'
        g.table.close()
        const again = inv.restore(JSON.stringify(s), null)
        expect(again.table?.[k]?.n || 0, 'written down').toBe(was[0])
        if (busy) expect(again.table[k].open, 'his hand was not done').toBe(1)
        s.table = again.table
        robot.fresh()
        expect(g.table.open(k)).toBe(true)
        run(0.5)
        expect([t().n, t().bad]).toEqual(was)
        if (busy) expect(t().phase).toBe('hand')
        rounds++
        // This time the movement is done to its end.
        if (busy) until(() => t().phase !== 'hand', 12, robot.good)
        if (t().phase === 'last') break
      }
      expect(rounds).toBeGreaterThanOrEqual(parts)
      until(() => t().phase === 'won', 20, robot.good)
      expect(t().phase).toBe('won')
    })
    it('lies free on every screen, and every part has room for a finger', () => {
      for (const [w, h] of SIZES) {
        Object.assign(window, { innerWidth: w, innerHeight: h })
        delete s.table
        expect(g.table.open(k)).toBe(true)
        run(1)
        t().scene.updateMatrixWorld(true)
        const what = (id: string) => id + ' ' + w + 'x' + h, f = t().f, [cx, cy] = t().mid as At, W = w / f / 2, H = h / f / 2
        const corners = (q: any) => { const pts: number[] = []; q.g.traverseVisible((m: any) => { if (!m.isMesh) return; const a = m.geometry.attributes.position, v = q.g.position.clone(), x = m.geometry.index, n = x ? x.count : a.count; for (let i = 0; i < n; i++) { v.fromBufferAttribute(a, x ? x.getX(i) : i).applyMatrix4(m.matrixWorld); if (!Number.isFinite(v.x + v.y + v.z)) expect.fail(what(q.id) + ' has a corner that is no number'); pts.push(...t().point(v)) } }); return pts }
        const all = t().parts.map((q: any) => ({ id: q.id, m: mask(corners(q), 3) })), used = new Map<string, string>()
        const place = mask(t().parts.flatMap((q: any) => { const p = q.g.parent, at = q.g.position.clone(), turn = q.g.quaternion.clone(), size = q.g.scale.clone(); t().gun.add(q.g); q.g.position.copy(q.c); q.g.quaternion.identity(); q.g.scale.setScalar(1); t().gun.updateMatrixWorld(true); const pts = corners(q); p.add(q.g); q.g.position.copy(at); q.g.quaternion.copy(turn); q.g.scale.copy(size); p.updateMatrixWorld(true); return pts }), 3)
        for (const { id, m } of all) {
          let over = 0, of = 0
          for (let z = 0; z < m.h; z++) for (let x = 0; x < m.w; x++) {
            if (!m.on[z * m.w + x]) continue
            const u = m.x0 + (x + 0.5) * 3, v = m.z0 + (z + 0.5) * 3, cell = Math.floor(u / 3) + ',' + Math.floor(v / 3), other = used.get(cell)
            if (other && other !== id) expect.fail(what(id) + ' lies on ' + other)
            used.set(cell, id)
            of++
            if (covers(place, u, v)) over++
            if (Math.abs(u) > W || Math.abs(v) > H) expect.fail(what(id) + ' leaves the picture')
            if (u > W - 50 && v < 50 - H) expect.fail(what(id) + ' lies under the cross')
            if (u < -W + 166 && v < -H + 118) expect.fail(what(id) + ' lies on the page')
            if (Math.abs(u) < 92 && v < -H + 26) expect.fail(what(id) + ' lies under the words')
          }
          expect(over / of, what(id) + ' covers the place of the finished thing').toBeLessThan(0.06)
        }
        for (const q of t().parts) { const o = t().outline(q); for (const a of [-21, 0, 21]) for (const b of [-21, 0, 21]) expect(t().at(cx + o.mid[0] * f + a, cy + o.mid[1] * f + b)?.id, what(q.id) + ' ' + a + ' ' + b).toBe(q.id) }
        g.table.close()
      }
    })
    it('is shown whole at the end, and what he works on lies where a thumb can get at it', () => {
      g.table.open(k)
      const M = 6, seen: string[] = []
      until(() => {
        const w = t().want
        for (const p of !w ? [] : w.how === 'swipe' ? w.path : [w.at, w.from, w.to].filter(Boolean)) if (p[0] < M || p[0] > innerWidth - M || p[1] < M || p[1] > innerHeight - M) seen.push(w.how + ' ' + (t().work?.step.text || t().n) + ' at ' + p.map(Math.round))
        return t().phase === 'won'
      }, 60, robot.good)
      expect([...new Set(seen)]).toEqual([])
      run(0.3)
      t().scene.updateMatrixWorld(true)
      // The whole of it is on the glass, and above the words.
      const box = [1e9, 1e9, -1e9, -1e9], eye = t().cam
      eye.updateMatrixWorld(true)
      t().gun.traverseVisible((m: any) => { if (!m.isMesh) return; const a = m.geometry.attributes.position, v = m.position.clone(); for (let i = 0; i < a.count; i += 3) { v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).project(eye); const x = (v.x * 0.5 + 0.5) * innerWidth, y = (0.5 - v.y * 0.5) * innerHeight; box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y) } })
      expect(box[0], 'left').toBeGreaterThan(8)
      expect(box[1], 'top').toBeGreaterThan(4)
      expect(box[2], 'right').toBeLessThan(innerWidth - 8)
      expect(box[3], 'the words').toBeLessThan(innerHeight - 92)
      expect(Math.max(box[2] - box[0], box[3] - box[1]), 'as large as it can be').toBeGreaterThan(150)
    })
  })
  // Three of them are made at benches that have a window and a master of their own, see orders.js.
  const AT = [['chainsaw', 'saw'], ['fuel', 'garage'], ['powder', 'gunbench']].filter(([k]) => ALL.includes(k)), op = (v: string) => document.querySelector<HTMLButtonElement>('#overlay [data-op="' + v + '"]')
  const window2 = (tab: string, recipe: string) => { if (g.panel.mode) g.panel.close(true); g.panel.open('craft', { tab, recipe }) }
  for (const [k, tab] of AT) it(k + ': the table opens at its own bench as well, and what was begun there the old way is finished the old way', () => {
    window2(tab, k)
    expect([op('make')?.textContent, op('make')?.disabled, !!op('order:put')]).toEqual([expect.stringContaining('своими руками'), false, true])
    op('make')!.click()
    expect([g.table.now?.k, g.job]).toEqual([k, null])
    until(() => t().phase === 'won', 40, robot.good)
    run(1.5)
    t()?.shut(true)
    // He stands in the same window again and reads that it is ready.
    expect([g.table.on, g.panel.mode, document.querySelector('#overlay .plan h2')?.textContent]).toEqual([false, 'craft', ITEMS[k].name])
    expect(have(k)).toBeGreaterThanOrEqual(RECIPES[k].n || 1)
    const b = s.built.find((v: any) => v.t === tab)
    b.mine = { k, n: 1, done: 0, t: 2, took: { ...RECIPES[k].cost } }
    window2(tab, k)
    expect([!!op('make'), op('order:go')?.textContent]).toEqual([false, expect.stringContaining('Продолжить')])
    op('order:go')!.click()
    expect([g.table.on, b.mine.took, g.job?.k ?? k]).toEqual([false, RECIPES[k].cost, k])
    delete b.mine
  })
})
