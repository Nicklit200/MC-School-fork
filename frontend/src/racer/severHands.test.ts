import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as T from 'three'
// @ts-ignore: plain JS game module
import { PARTS, START } from '../../sever/estate.js'
// @ts-ignore: plain JS game module
import { SCRIPTS } from '../../sever/scripts.js'
// @ts-ignore: plain JS game module
import { U } from '../../sever/batch.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 90000, hookTimeout: 60000 })

// He builds his rooms with his own hands, in the real game: only the renderer is made of paper. A robot has one thumb, once a
// good one, and once a clumsy one that comes too early, slips off, lets go and forgets what it was doing.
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
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} render() {} compile() {}
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})
// The house is drawn with pictures from a file, and nobody loads them here.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))

type At = [number, number]
const ALL = Object.entries(PARTS as Record<string, { levels: unknown[] }>).flatMap(([id, p]) => p.levels.map((_, i) => [id, i + 1] as [string, number]))
const SIZES: At[] = [[734, 373], [844, 390], [667, 375]], FILES = ['handiwork', 'scripts', 'worksite', 'palms', 'handtools', 'deeds', 'chores', 'layers', 'labours', 'handsound']
const source = (n: string) => readFileSync(resolve(process.cwd(), 'sever/' + n + '.js')).toString()
// Three houses: he has hardly begun, he is half way, and there is nothing left but this.
const HOUSES: Record<string, object> = {
  poor: { house: 1, workshop: 1 }, mid: { house: 2, workshop: 3, carpentry: 2, smeltery: 2, store: 2, garage: 2, kitchen: 1, farm: 2, fence: 1, mast: 1, mine: 1 },
  rich: { house: 3, workshop: 5, carpentry: 3, smeltery: 3, store: 4, garage: 3, kitchen: 2, farm: 3, fence: 3, mast: 2, mine: 1 },
}

describe('Sever hands, what is written down', () => {
  it('has a scene for every level of every part, three to five works in each, and no two are alike', () => {
    expect(Object.fromEntries(Object.entries(SCRIPTS as Record<string, unknown[]>).map(([k, v]) => [k, v.length]))).toEqual(Object.fromEntries(Object.entries(PARTS as Record<string, { levels: unknown[] }>).map(([k, v]) => [k, v.levels.length])))
    const kinds = ALL.map(([id, l]) => SCRIPTS[id][l - 1].rounds.flatMap((r: any) => r.do.map(([name, o]: any) => [name, o.what, o.item, o.thing, o.list, o.log && 'log'].filter(Boolean).join(' '))).join(', '))
    expect(new Set(kinds).size).toBe(ALL.length)
    for (const [id, l] of ALL) { const n = SCRIPTS[id][l - 1].rounds.flatMap((r: any) => r.do).length; expect(n, id + l).toBeGreaterThanOrEqual(l === 1 ? 2 : 3); expect(n, id + l).toBeLessThanOrEqual(5) }
  })

  it('says little: one short line for a work, never a long dash, no figures', () => {
    const words = FILES.flatMap((n) => [...source(n).matchAll(/(["'`])((?:(?!\1).)*[А-Яа-яЁё](?:(?!\1).)*)\1/g)].map((m) => m[2]).filter((w) => !w.includes('<')))
    expect(words.length).toBeGreaterThan(60)
    for (const w of words) { expect(w.length, w).toBeLessThanOrEqual(48); expect(w).not.toMatch(/[—–!0-9]/); expect(w).toMatch(/^[А-ЯЁ]/) }
    for (const [id, l] of ALL) for (const r of SCRIPTS[id][l - 1].rounds) if (r.say) expect(r.say.split(' ').length, r.say).toBeLessThanOrEqual(4)
  })

  it('stands on its own: nothing of the ride and nothing of the other games is used', () => {
    for (const n of FILES) expect(source(n), n).not.toMatch(/from ["'](\.\/(kent|vip)\/|\.\.\/)|https?:/)
  })
})

describe('Sever hands in the game', () => {
  let g: any, s: any, W = 734, H = 373
  const now = () => g.handiwork.now
  const finger = (type: string, [x, y]: At, id = 3) => now()?.el.dispatchEvent(Object.assign(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true }), { pointerId: id, pointerType: 'touch' }))
  const at = (p: any): At => (Array.isArray(p) ? p : now().pixels(p)) as At
  const done: number[] = [], told: string[] = []
  const size = ([w, h]: At) => { [W, H] = [w, h]; Object.assign(window, { innerWidth: w, innerHeight: h }) }
  const house = (k: string, id: string, l: number) => { s.estate = { ...START, ...HOUSES[k], [id]: l - 1 }; s.folk = k === 'poor' ? {} : { gunsmith: { x: 5, z: 5, rot: 0 }, carpenter: { x: 5, z: 5, rot: 0 }, mechanic: { x: 5, z: 5, rot: 0 } } }
  const open = (id: string, l: number, from = 0) => g.handiwork.open(id, l, { from, left: 60, done: (u: number) => done.push(u) })

  // ---------- two thumbs ----------
  // What both of them see: places to touch must lie free on the glass, away from the cross.
  const free = (p: any, what: string) => { const [x, y] = at(p); for (const [v, max] of [[x, W], [y, H]]) { expect(v, what + ' at ' + [x, y].map(Math.round)).toBeGreaterThan(18); expect(v, what + ' at ' + [x, y].map(Math.round)).toBeLessThan(max - 14) } expect(x > W - 56 && y < 56, what + ' under the cross').toBe(false) }
  function seen(id: string) {
    const w = now()?.want
    if (!w) return
    const what = id + ' ' + w.how
    if (w.how === 'swipe') for (const p of w.path) free(p, what)
    else if (w.how === 'drag') { free(w.from, what + ' from'); free(w.to, what + ' to') }
    else free(w.at, what)
  }
  let q: any = {}
  function good(dt: number) {
    const w = now().want, put = (type: string, p: At) => { q.p = p; if (type === 'pointerdown') q.down = true; finger(type, p) }, up = () => { finger('pointerup', q.p); q.down = false; q.how = '' }
    if (q.up) { q.up = false; return up() }
    if (!w) { if (q.down) up(); return }
    if (q.how !== w.how && q.down) return up()
    q.how = w.how
    if (w.how === 'tap') { if (w.good && !q.down) { put('pointerdown', at(w.at)); q.up = true } }
    else if (w.how === 'hold') { if (!q.down) put('pointerdown', at(w.at)) }
    else if (w.how === 'drag') { const a = at(w.from), b = at(w.to); if (!q.down) { if (w.free) { q.a = a; q.u = 0; put('pointerdown', a) } } else { q.u = Math.min(1, q.u + dt / 0.5); put('pointermove', [q.a[0] + (b[0] - q.a[0]) * q.u, q.a[1] + (b[1] - q.a[1]) * q.u + 22 * q.u]) } }
    else if (w.how === 'pull') { if (!q.down) { if (w.free) { q.a = at(w.at); q.u = 0; put('pointerdown', q.a) } } else { q.u += dt / 0.4; if (q.u > 1.1) up(); else put('pointermove', [q.a[0] + w.dir[0] * w.long * q.u, q.a[1] + w.dir[1] * w.long * q.u]) } }
    else if (w.how === 'turn') { const c = at(w.at); q.an = (q.an || 0) + dt * 9; put(q.down ? 'pointermove' : 'pointerdown', [c[0] + Math.cos(q.an) * w.r, c[1] + Math.sin(q.an) * w.r]) }
    else if (w.how === 'swipe') { const p = at(w.next); if (!q.down) put('pointerdown', p); else { const k = Math.min(1, dt * 9); put('pointermove', [q.p[0] + (p[0] - q.p[0]) * k, q.p[1] + (p[1] - q.p[1]) * k]) } }
  }
  // A die of its own, so that every run is the same.
  let seed = 7
  const die = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 }, off = (n: number) => (die() - 0.5) * 2 * n
  function clumsy(dt: number) {
    const w = now().want, put = (type: string, p: At) => { q.p = p; if (type === 'pointerdown') q.down = true; finger(type, p) }, up = (kind = 'pointerup') => { finger(kind, q.p); q.down = false; q.wait = 0.1 + die() * 0.4 }
    if ((q.wait = (q.wait || 0) - dt) > 0) return
    // A second finger, a palm on the edge, a tap somewhere: all of that happens.
    if (die() < 0.02) { finger('pointerdown', [die() * W, H - 30], 9); finger('pointerup', [die() * W, H - 30], 9) }
    if (!w) { if (q.down) up(); else if (die() < 0.04) { put('pointerdown', [W * 0.2 + die() * W * 0.6, H * 0.4 + die() * H * 0.5]); q.t = 0.1 } return }
    if (q.how !== w.how && q.down) { q.how = w.how; return up() }
    q.how = w.how
    // Now and then somebody rings, and his thumb is gone.
    if (q.down && die() < 0.006) return up('pointercancel')
    if (w.how === 'tap') { if (q.down) up(); else { const [x, y] = at(w.at); put('pointerdown', [x + off(26), y + off(26)]); q.wait = 0.05 } }
    else if (w.how === 'hold') { if (!q.down) { const [x, y] = at(w.at); put('pointerdown', [x + off(22), y + off(22)]); q.t = 0.25 + die() * 0.7 } else if ((q.t -= dt) < 0) up() }
    else if (w.how === 'drag') {
      const b = at(w.to)
      if (!q.down) { const a = at(w.from); q.a = [a[0] + off(24), a[1] + off(24)]; q.u = 0; q.bad = die() < 0.35; put('pointerdown', q.a) }
      else { q.u = Math.min(1, q.u + dt / 0.7); const c: At = q.bad ? [b[0] + (q.a[0] > W / 2 ? -190 : 190), b[1] + 60] : [b[0] + 16, b[1] + 26]; put('pointermove', [q.a[0] + (c[0] - q.a[0]) * q.u + off(5), q.a[1] + (c[1] - q.a[1]) * q.u + off(5)]); if (q.u >= 1 && (q.bad || die() < 0.1)) up() }
    }
    else if (w.how === 'pull') { if (!q.down) { const [x, y] = at(w.at); q.a = [x + off(28), y + off(28)]; q.u = 0; q.far = 0.45 + die() * 0.8; put('pointerdown', q.a) } else { q.u += dt / 0.45; if (q.u > q.far) up(); else put('pointermove', [q.a[0] + w.dir[0] * w.long * q.u + off(9), q.a[1] + w.dir[1] * w.long * q.u + off(9)]) } }
    else if (w.how === 'turn') { const c = at(w.at); q.an = (q.an || 0) + dt * (die() < 0.12 ? -6 : 7); put(q.down ? 'pointermove' : 'pointerdown', [c[0] + Math.cos(q.an) * w.r * (0.7 + die() * 0.6), c[1] + Math.sin(q.an) * w.r * (0.7 + die() * 0.6)]) }
    else if (w.how === 'swipe') { const p = at(w.next); if (!q.down) put('pointerdown', [p[0] + off(14), p[1] + off(14)]); else { const k = Math.min(1, dt * 6); put('pointermove', [q.p[0] + (p[0] - q.p[0]) * k + off(4), q.p[1] + (p[1] - q.p[1]) * k + off(4)]); if (die() < 0.015) up() } }
  }
  // Every drawing that was ever in the picture, and every one that has been thrown away.
  let drawn = new Map<any, string>()
  const gone = new Set<any>(), lent = (m: any) => m.isInstancedMesh || String(m.material?.customProgramCacheKey?.()).startsWith('land')
  function look() {
    now()?.scene.traverse((m: any) => { if (!(m.isMesh || m.isPoints || m.isSprite) || !m.geometry || lent(m) || drawn.has(m.geometry)) return; const q = m.geometry; drawn.set(q, [m.name, m.parent?.name, q.type, m.material?.type, q.attributes.position?.count].join(' ')); q.addEventListener('dispose', () => gone.add(q)) })
  }
  // Plays until it is over or for so long. Returns how long it took.
  function play(id: string, thumb: (dt: number) => void, most = 120, until?: () => boolean) {
    let t = 0, last = now().share, asked = '', still = 0
    q = {}
    const dt = 1 / 30
    for (; t < most && g.handiwork.on; t += dt) {
      const n = now(), how = n.want?.how || ''
      // Nobody is quicker than that: he looks first, and by then everything has to lie where he can touch it.
      if (how !== asked) { asked = how; still = how ? 0.45 : 0 }
      if (still > 0 && (still -= dt) <= 0) seen(id)
      if (thumb === good && !(Math.round(t * 30) % 20)) look()
      if (still <= 0) thumb(dt)
      n.step(dt)
      if (n.line && told.at(-1) !== n.line) told.push(n.line)
      expect(n.share, id + ' goes back').toBeGreaterThanOrEqual(last)
      last = n.share
      if (until?.()) break
    }
    return t
  }

  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const game = await import('../../sever/game.js')
    await game.ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  }, 60000)
  let shouts: any[] = []
  beforeEach(() => {
    size(SIZES[0])
    if (g.panel.mode) g.panel.close(true)
    Object.assign(s, { zone: 0, step: 99, wave: 0 })
    done.length = told.length = 0
    drawn = new Map()
    gone.clear()
    seed = 7
    shouts = []
    for (const k of ['error', 'warn'] as const) vi.spyOn(console, k).mockImplementation((...a) => { shouts.push(a.map(String).join(' ').slice(0, 300)) })
  })
  // One breath for the machine between two of them.
  afterEach(() => new Promise((next) => { setTimeout(next, 5) }))
  afterEach(() => { vi.restoreAllMocks(); if (g.handiwork.on) { g.handiwork.close(); for (let i = 0; i < 30 && g.handiwork.on; i++) now().step(0.05) } })

  for (const [i, [id, l]] of ALL.entries()) {
    const name = id + ' ' + l
    it(name + ': a good thumb builds it in one go, a clumsy one as well, and whoever goes away comes back to it', () => {
      // Half way with the house, on the phone of the one it is made for.
      house('mid', id, l)
      expect(open(id, l), name).toBe(true)
      expect([now().skipped, document.body.classList.contains('handmade')]).toEqual([[], true])
      const t = play(name, good)
      expect([g.handiwork.on, done, shouts], name).toEqual([false, [1], []])
      expect([...drawn].filter(([q]) => !gone.has(q)).map(([, v]) => v), name + ' is left behind').toEqual([])
      expect(t, name).toBeGreaterThan(12)
      expect(t, name).toBeLessThan(45)
      for (const w of told) { expect(w.length, w).toBeLessThanOrEqual(48); expect(w).not.toMatch(/[—–]/) }

      // The richest house, a narrow screen, a thumb that does everything wrong.
      done.length = 0
      size(SIZES[2])
      house('rich', id, l)
      open(id, l)
      expect(now().skipped).toEqual([])
      const slow = play(name + ' clumsy', clumsy, 200)
      expect([g.handiwork.on, done, shouts], name + ' clumsy after ' + Math.round(slow)).toEqual([false, [1], []])

      // A new game, a wide screen: he goes in the middle of it, and what he has done counts and stays done.
      done.length = 0
      size(SIZES[1])
      house('poor', id, l)
      open(id, l)
      expect(now().skipped).toEqual([])
      const goal = 0.25 + (i % 5) * 0.12
      play(name + ' left', good, 60, () => now().share >= goal)
      const share = now().share
      expect(share, name).toBeGreaterThanOrEqual(goal)
      now().el.querySelector('.shut').dispatchEvent(new MouseEvent('click', { bubbles: true }))
      for (let n = 0; n < 20 && g.handiwork.on; n++) now().step(1 / 30)
      expect([g.handiwork.on, done], name).toEqual([false, [share]])
      expect(open(id, l, share), name).toBe(true)
      expect(now().share).toBe(share)
      const rest = play(name + ' again', good)
      expect([g.handiwork.on, done, shouts], name).toEqual([false, [share, 1], []])
      expect(rest, name).toBeLessThan(t + 6)
    })
  }

  it('can be left at any moment, by the cross, by a key, by the game, and because somebody is at the gate', () => {
    house('mid', 'workshop', 2)
    const ways = [() => now().el.querySelector('.shut').dispatchEvent(new MouseEvent('click', { bubbles: true })), () => dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true })), () => g.handiwork.close(), () => { s.wave = 2 }]
    for (let i = 0; i < 16; i++) {
      done.length = 0
      open('workshop', 2)
      play('left ' + i, good, 0.1 + i * 2.1)
      if (!g.handiwork.on) continue
      const share = now().share
      ways[i % 4]()
      for (let n = 0; n < 12 && g.handiwork.on; n++) now().step(1 / 30)
      expect([g.handiwork.on, done], 'way ' + (i % 4) + ' after ' + (0.1 + i * 2.1)).toEqual([false, [share]])
      s.wave = 0
    }
    expect(shouts).toEqual([])
  })

  it('leaves nothing behind: every drawing is thrown away, what is lent goes back, and the keys belong to the game again', () => {
    house('mid', 'store', 3)
    const lent = [U.rise.value.toArray(), U.lift.value, U.lure.value, U.focus.value.map((v: any) => v.toArray())], bodies = document.body.children.length
    for (const [id, l] of [['smeltery', 1], ['mine', 1], ['store', 4], ['house', 3]] as [string, number][]) {
      open(id, l)
      play(id, good, 14)
      const gone = new Set<any>(), all = new Set<any>()
      const lawn = new Set((g.handiwork.now.scene.children as any[]).filter((m) => m.isInstancedMesh || String(m.material?.customProgramCacheKey?.()).startsWith('land')).map((m) => m.geometry))
      now().scene.traverse((m: any) => { if ((m.isMesh || m.isPoints || m.isSprite) && m.geometry && !lawn.has(m.geometry)) { all.add(m.geometry); m.geometry.addEventListener('dispose', () => gone.add(m.geometry)) } })
      expect(all.size, id).toBeGreaterThan(40)
      g.handiwork.close()
      for (let n = 0; n < 12 && g.handiwork.on; n++) now().step(1 / 30)
      expect([...all].filter((q) => !gone.has(q)).length, id).toBe(0)
      expect([...lawn].some((q) => gone.has(q))).toBe(false)
      expect([U.rise.value.toArray(), U.lift.value, U.lure.value, U.focus.value.map((v: any) => v.toArray())]).toEqual(lent)
      expect([document.body.children.length, document.querySelector('#hands'), document.body.classList.contains('handmade')]).toEqual([bodies, null, false])
    }
    const heard = vi.fn()
    addEventListener('keydown', heard)
    dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }))
    removeEventListener('keydown', heard)
    expect(heard).toHaveBeenCalledTimes(1)
    void T
  })

  it('never fails as a whole: a work without a place is left out, and when all of it goes wrong he stands in his yard', () => {
    const script = SCRIPTS.house[0], was = script.rounds
    house('mid', 'house', 1)
    try {
      script.rounds = [{ say: 'Поставьте рояль', do: [['place', { item: 'piano' }]] }, ...was.slice(2)]
      expect(open('house', 1)).toBe(true)
      expect(now().skipped).toHaveLength(1)
      play('without', good)
      expect(done).toEqual([1])
      // Nothing of it is there.
      done.length = 0
      script.rounds = [{ say: 'Поставьте рояль', do: [['place', { item: 'piano' }]] }]
      expect([open('house', 1, 0.4), g.handiwork.on, done, document.querySelector('#hands')]).toEqual([false, false, [0.4], null])
      expect(U.lift.value).toBe(99)
      // And the next one is as good as ever.
      script.rounds = was
      expect(open('house', 1)).toBe(true)
    } finally { script.rounds = was }
  })

  it('is no window: nobody has to choose anything, there is one line and one cross', () => {
    house('mid', 'kitchen', 1)
    open('kitchen', 1)
    for (let i = 0; i < 14; i++) {
      play('kitchen', good, 1.7)
      if (!g.handiwork.on) break
      const el = now().el as HTMLElement
      expect(el.querySelectorAll('button').length).toBe(1)
      expect(el.querySelector('[role="dialog"], a, input')).toBe(null)
      expect(el.textContent!.replace(/\s+/g, ' ').trim().length).toBeLessThanOrEqual(48)
    }
  })
})
