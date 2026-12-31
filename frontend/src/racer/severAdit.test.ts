import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { FOLK, RECIPES, SPOT } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { WORDS } from '../../sever/people.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'

// Short words are tied to the next one on a plate, and a hyphen holds both parts together, see tie() in bubble.js.
const plain = (t: any) => String(t ?? '').replace(/\u00a0/g, ' ').replace(/\u2011/g, '-')

// The blocked shaft in the quarry and the cage in the depot in the real game, only the renderer is made of paper: every blow
// breaks something off, whoever waits can be heard from afar, and the way home is free however the place is laid out.
const heard = vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
  HTMLCanvasElement.prototype.toDataURL = () => 'data:,'
  Element.prototype.setPointerCapture = () => {}
  Object.assign(globalThis, { Path2D: class {} })
  window.requestAnimationFrame = () => 0
  Object.assign(window, { innerWidth: 844, innerHeight: 390 })
  return [] as any[][]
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
vi.mock('../../sever/sound.js', async (load) => ({ ...(await load<Record<string, any>>()), play: (...a: any[]) => void heard.push(a) }))
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

const DT = 1 / 25
let g: any, s: any
const $ = (q: string) => document.querySelector(q) as HTMLElement
const alone = () => { g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()) }
// Plays on until something is true. quiet: nobody disturbs him.
const run = (sec: number, fine: () => unknown = () => false, quiet = true) => { for (let t = 0; t < sec; t += DT) { if (quiet) alone(); Object.assign(s, { food: 100, water: 100 }); g.update(DT); if (!g.panel.mode) g.animate(DT); if (fine()) return true } return false }
const place = () => g.world.objects.find((o: any) => o.who), done = () => s.open[place().t] || 0, down = () => place().g.userData.pile.parts.filter((p: any) => p.down).length
// He stands in the place, as somebody who has got so far. trips: which layout it has.
function enter(p: string, { trips = 4, tools = [p === 'cell' ? 'crowbar' : 'pick'], hand = 'machete' as string | null, keep = false } = {}) {
  if (g.panel.mode) g.panel.close(true)
  if (!keep) {
    Object.assign(s, { hp: 100, food: 100, water: 100, step: 99, wave: 0, follow: null, folk: {}, open: {}, dead: [], prints: [], taken: {}, l: 0, cast: { lodge: 'carpenter', adit: 'smelter', cell: 'gunsmith' }, built: [{ t: 'bike', x: 15, z: 15, rot: 0, store: Array(15).fill(null) }, { t: 'furnace', x: -6, z: 4, rot: 0 }, { t: 'bench', x: -9, z: 4, rot: 0 }] })
    s.folk.carpenter = { x: -12, z: 8, t: 0 }
    for (const k of Object.keys(s.count)) if (/^(out|once):/.test(k)) delete s.count[k]
    Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'once:gate': 1, 'open:chest': 1, 'open:truck': 1, 'call:lodge': 1, 'call:adit': 1, call: 1, 'zone:3': 1, 'once:adit': 1, 'once:cell': 1 })
    s.roads = Object.fromEntries(Object.keys(g.ROADS).map((id) => [id, { v: 1, been: true, dead: g.ROADS[id].groups.flatMap((v: any) => Array.from({ length: v.n }, (_, i) => v.id + (i + 1))) }]))
    s.gear = { ...s.gear, weapon: hand && inv.make(hand), gun: null, knife: null, back: { k: 'pack', n: 1 } }
    s.bag.fill(null)
    tools.forEach((k, i) => (s.bag[i] = inv.make(k)))
    s.trips = trips
  }
  s.zone = SPOT[p].zone
  Object.assign(s, { x: 0, z: 0 })
  g.load(!keep)
  ;[s.x, s.z] = g.world.start
}
const before = () => { const { x, z } = place().sill; Object.assign(s, { x, z }) }
const work = (n: number) => { before(); g.use(place()); return run(14, () => done() >= n || g.mate) }

beforeAll(async () => {
  document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
  // @ts-ignore: plain JS game module
  await (await import('../../sever/game.js')).ready
  g = (window as any).sever
  s = g.s
  s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  if (g.panel.mode) g.panel.close(true)
})

describe('Sever shaft and cage', () => {
  it('can be reached and left in every layout, nothing big stands on the rails, and all of it takes few draw calls', async () => {
    // @ts-ignore: plain JS game module
    const { onTrack } = await import('../../sever/adit.js')
    for (const p of ['adit', 'cell']) for (let trips = 0; trips < 24; trips++) {
      enter(p, { trips })
      const o = place(), w = g.world, start = { x: w.start[0], z: w.start[1] }, out = g.den.site.way.at(-1), step = { x: o.x + out[0], z: o.z + out[1] }, end = (list: any[], q: any) => Math.hypot(list.at(-1).x - q.x, list.at(-1).z - q.z)
      const at = p + ' ' + trips
      expect([w.blocked(o.sill.x, o.sill.z, 0.3, 'hero'), w.blocked(step.x, step.z, 0.27, 'hero')], at).toEqual([false, false])
      expect([end(w.path(start, o.sill), o.sill) < 1, end(w.path(step, start), start) < 1.2], at).toEqual([true, true])
      if (p === 'adit') for (const v of w.objects) if (v.node?.tool || /tree/.test(v.t)) expect(onTrack(v.x, v.z, 0.9), at + v.t).toBe(false)
      let n = 0
      o.g.traverse((m: any) => { if (m.isMesh) n++ })
      expect(n, at).toBeLessThanOrEqual(6)
    }
  })

  it('the cage stands far inside the depot: no green border is in the picture when he stands before it, and the boss is not near', () => {
    enter('cell')
    before()
    run(2.5)
    const E = g.world.edge, seen = (x: number, z: number) => { const [u, v] = g.project(x, 0, z); return u > 0 && u < innerWidth && v > 0 && v < innerHeight }
    for (let i = -E; i <= E; i += 0.25) for (const [x, z] of [[i, -E], [i, E], [-E, i], [E, i]]) expect(seen(x, z), x + ' ' + z).toBe(false)
    expect([seen(place().sill.x, place().sill.z), Math.hypot(place().sill.x, place().sill.z + 11.5) > 10.5]).toEqual([true, true])
    // What was there before still lies there.
    expect([[0, -15], [-10.5, 12.5], [15.5, 1], [-16, -9]].every(([x, z]) => g.world.objects.some((o: any) => o.t === 'cache' && o.x === x && o.z === z))).toBe(true)
  })

  it('two beat against it as long as they do not see the hero, and he walks right before it by himself', () => {
    for (const p of ['adit', 'cell']) {
      enter(p)
      const o = place(), list = g.foes.filter((f: any) => f.post)
      expect(list, p).toHaveLength(2)
      heard.length = 0
      run(5, undefined, false)
      for (const f of list) expect([f.alert, Math.hypot(f.x - o.sill.x, f.z - o.sill.z) < 1.5, Math.cos(f.dir) < -0.9], p).toEqual([false, true, true])
      expect(heard.some(([k]) => k === g.den.site.fist), p).toBe(true)
      alone()
      Object.assign(s, { x: o.sill.x + 1.5, z: o.sill.z + 3 })
      g.walkTo(o, o)
      expect(run(9, () => g.job?.o === o && !g.way), p).toBe(true)
      expect(Math.hypot(s.x - o.sill.x, s.z - o.sill.z), p).toBeLessThan(0.4)
    }
  })

  it('every blow breaks something off, it stays off after a new start, and light comes through more and more', () => {
    enter('adit')
    const light = () => { const { array } = place().g.userData.light.geometry.attributes.color; return array.reduce((a: number, v: number) => a + v, 0) }, dark = light()
    expect(work(4)).toBe(true)
    // The line at the button is drawn a few times in a second.
    run(0.16)
    expect([down(), $('#tip').textContent, parseFloat($('#tip').style.getPropertyValue('--p')) >= 40, light() > dark * 1.1]).toEqual([4, 'Разбираю завал', true, true])
    const half = light()
    run(2, () => !g.job || done() > 4)
    // The page goes away and comes back.
    const n = done(), save = inv.restore(JSON.stringify(s), null) as any
    expect(save.open).toEqual({ adit: n })
    enter('adit', { keep: true })
    expect([done(), down(), light() >= half]).toEqual([n, n, true])
    // What has rolled aside lies there, and nobody walks through it. The way stays free.
    const p = place().g.userData.pile.parts[0].to
    expect([g.world.blocked(place().x + p.x, place().z + p.z, 0.1, 'hero'), g.world.blocked(place().sill.x, place().sill.z, 0.3, 'hero')]).toEqual([true, false])
  })

  it('the lock is a step of its own: bare hands, blades, an axe or a pick do nothing, and he says once what he needs', () => {
    for (const [hand, tools] of [[null, []], ['machete', []], ['axe', ['pick']], ['chainsaw', []], ['machete', ['cutter']]] as const) {
      const name = hand + ' ' + tools
      enter('cell', { hand, tools: [...tools] })
      before()
      $('#speech').textContent = ''
      // As soon as he is not saying anything else.
      expect(run(8, () => plain($('#speech').textContent) === WORDS.cell.lack), name).toBe(true)
      expect($('#tip').textContent, name).toBe(tools[0] === 'cutter' ? 'Для пилы нужен отрезной диск' : 'Ржавый замок: нужен лом или пила')
      g.use(g.nearest())
      run(1.5)
      expect([g.job, done(), g.mate], name).toEqual([null, 0, null])
      $('#speech').textContent = ''
      run(6)
      expect($('#speech').textContent, name).toBe('')
    }
  })

  it('a crowbar opens it with nine blows, the disc saw runs through it in two and a half seconds, and both wear as at a door', () => {
    enter('cell')
    before()
    run(0.2)
    expect($('#tip').textContent).toBe('Сбить замок')
    const bar = s.bag[0], was = bar.w
    heard.length = 0
    g.use(g.nearest())
    expect(run(12, () => g.mate)).toBe(true)
    expect([heard.filter(([k]) => k === 'lock').length, was - bar.w]).toEqual([9, 4])
    enter('cell', { tools: ['cutter'] })
    s.bag[1] = { k: 'disc', n: 2 }
    before()
    run(0.2)
    expect($('#tip').textContent).toBe('Спилить замок')
    g.use(g.nearest())
    run(0.8)
    // What is cut stays cut when he has to let go of it.
    const half = done()
    expect([half > 1, $('#tip').textContent, parseFloat($('#tip').style.getPropertyValue('--p')) > 20]).toEqual([true, 'Пилю замок', true])
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyS' }))
    run(0.2)
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyS' }))
    expect([g.job, done()]).toEqual([null, half])
    enter('cell', { tools: ['cutter'] })
    s.bag[1] = { k: 'disc', n: 2 }
    before()
    heard.length = 0
    g.use(g.nearest())
    const from = s.time
    expect(run(12, () => g.mate)).toBe(true)
    expect([Math.abs(s.time - from - 2.5) < 0.4, heard.some(([k]) => k === 'grind'), heard.some(([k]) => k === 'lock' || k === 'pry'), s.bag[1].n, inv.sumOf(s.bag, 'cutter')]).toEqual([true, true, false, 1, 1])
    // With both he takes the crowbar and saves the disc.
    enter('cell', { tools: ['cutter', 'crowbar'] })
    s.bag[2] = { k: 'disc', n: 1 }
    before()
    g.use(g.nearest())
    expect(run(12, () => g.mate)).toBe(true)
    expect([s.bag[2]?.n, s.bag[1].w]).toEqual([1, 56])
  })

  it('whoever has no tool for the lock is led to the crowbar first, and it can be made before he has ever seen the depot', () => {
    enter('cell', { tools: [] })
    delete s.count['zone:3']
    const home = (chest: [string, number][]) => { s.zone = 0; s.track = 'cell'; s.chest.fill(null); chest.forEach(([k, n], i) => (s.chest[i] = { ...inv.make(k), n })); g.load(); alone(); return g.goal() }
    expect(inv.staffed(s, RECIPES.crowbar)).toBe(true)
    // Nothing of it comes from the depot.
    expect([home([]), home([['ingot', 9]]), home([['tape', 9]])].map((v) => [v.tip, v.zone === undefined || v.zone < 3])).toEqual(Array(3).fill(['Сначала сделайте: лом', true]))
    expect(home([['ingot', 3], ['tape', 1]])).toMatchObject({ tip: 'Сначала сделайте: лом', at: { t: 'bench' }, k: 'crowbar' })
    // It lies on the shelves: the window before the outing shows it.
    expect(home([['crowbar', 1]]).tools).toEqual(['crowbar'])
    s.bag[0] = inv.make('crowbar')
    // With it in his bag he sits on his bicycle first, and from there the way is shown.
    expect(home([])).toMatchObject({ tip: 'Сядьте на велосипед' })
    s.riding = 'bike'
    expect(g.goal()).toMatchObject({ zone: 3 })
    s.riding = ''
    s.count['zone:3'] = 1
  })

  it('the shaft needs a pick, and a better one takes fewer blows', () => {
    enter('adit', { tools: [] })
    before()
    run(0.2)
    expect($('#tip').textContent).toBe('Завал: нужна кирка')
    g.use(g.nearest())
    run(1)
    expect([g.job, done()]).toEqual([null, 0])
    enter('adit', { tools: ['titanpick'] })
    before()
    heard.length = 0
    g.use(g.nearest())
    expect(run(12, () => g.mate)).toBe(true)
    expect(heard.filter(([k]) => k === 'mine').length).toBe(7)
  })

  it('he calls at the first blow, half way and when it is quiet again, two come half way, and then he asks without a window', () => {
    for (const [p, half] of [['adit', 5], ['cell', 5]] as const) {
      enter(p)
      const voice = () => ($('.voice').hidden ? '' : plain($('.voice').textContent)), [first, middle, last] = WORDS[p].door
      expect(work(1), p).toBe(true)
      expect(voice(), p).toBe(first)
      run(9, () => done() >= half)
      expect([voice(), g.foes.length], p).toEqual([middle, 2])
      for (const f of g.foes) expect([Math.hypot(f.x - s.x, f.z - s.z) > 8, f.alert], p).toEqual([true, true])
      alone()
      // He lets go of his work: nobody is near, so there comes a word.
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyS' }))
      run(0.1)
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyS' }))
      expect(run(4, () => voice() === last), p).toBe(true)
      work(99)
      expect(g.mate, p).toBeTruthy()
      expect(run(20, () => g.bubble.seen), p).toBe(true)
      const o = place(), m = g.mate
      expect([Math.hypot(m.x - o.sill.x, m.z - o.sill.z) < 2.6, g.bubble.who === m, g.panel.mode], p).toEqual([true, true, null])
      // What is his own he still needs himself.
      expect(Object.values(s.gear).some((v: any) => v?.k === FOLK[s.follow.k].own[0]), p).toBe(false)
      const now = vi.spyOn(performance, 'now').mockReturnValue(performance.now() + 5000)
      expect(g.bubble.yes(), p).toBe(true)
      now.mockRestore()
      expect(run(4, () => s.follow.go), p).toBe(true)
    }
  })

  it('whoever waits stands there to be seen, and it is he who comes out, not a second one', () => {
    for (const p of ['adit', 'cell']) {
      enter(p)
      const bodies = () => { let n = 0; place().g.traverse((m: any) => { if (m.isSkinnedMesh) n++ }); return n }, o = place(), [x, z] = g.den.site.inside
      expect(bodies(), p).toBe(1)
      work(99)
      expect([bodies(), Math.hypot(g.mate.x - o.x - x, g.mate.z - o.z - z) < 0.2], p).toEqual([0, true])
      // The hero has lost him on the way: he stands at his open door, and there is only one of him.
      s.follow = null
      enter(p, { keep: true })
      expect([bodies(), g.invite.host?.k, place().open, !!place().node, g.foes.some((f: any) => f.post)], p).toEqual([0, s.cast[p], true, false, false])
      before()
      run(0.2)
      expect($('#tip').textContent, p).toMatch(/^Позвать/)
      // Once he is at home the place is empty.
      s.folk[s.cast[p]] = { x: 0, z: 0, t: 0 }
      enter(p, { keep: true })
      expect([bodies(), place().empty, g.nearest() === place()], p).toEqual([0, true, false])
    }
  })

  it('his knocks lead the hero to him: faint from the entrance, louder near him, from the right side, and drawn on the small map', () => {
    for (const [p, sound] of [['adit', 'rail'], ['cell', 'bars']] as const) {
      enter(p)
      // Volume and side of the next three knocks, heard from there.
      const listen = (x: number, z: number) => { Object.assign(s, { x, z }); heard.length = 0; expect(run(12, () => { Object.assign(s, { x, z }); return heard.some(([k]) => k === sound) }), p).toBe(true); const [, v, far, pan] = heard.find(([k]) => k === sound)!; return { v, far, pan, wave: g.den.wave } }
      const { x, z } = place().sill, [sx, sz] = g.world.start, off = listen(sx, sz), mid = listen((x + sx) / 2, (z + sz) / 2), near = listen(x + 1, z + 6)
      expect([off.v > 0.1, mid.v > off.v, near.v > mid.v, near.v > 0.6, off.far > near.far, off.wave > 0], p).toEqual([true, true, true, true, true, true])
      // On the screen the right side is east and a little north.
      expect([listen(x + 4, z).pan < -0.3, listen(x - 4, z).pan > 0.3], p).toEqual([true, true])
      // While somebody works at it, and once he is out, nobody knocks.
      before()
      g.use(place())
      run(1)
      heard.length = 0
      run(9, () => g.mate)
      s.follow.left = 0
      run(4)
      expect(heard.filter(([k]) => k === sound), p).toEqual([])
    }
  })

  it('a post stands where the rails end: it points to the shaft and takes the hand from nothing else', () => {
    enter('adit')
    const post = g.world.objects.find((o: any) => o.leads), o = place()
    expect(Math.hypot(post.x - g.world.start[0], post.z - g.world.start[1])).toBeLessThan(3)
    // Along its own x lies the mouth.
    expect(Math.abs(Math.atan2(-(o.sill.z - post.z), o.sill.x - post.x) - post.rot)).toBeLessThan(0.05)
    Object.assign(s, { x: post.x - 0.9, z: post.z, track: 'main' })
    run(0.2)
    expect([g.nearest() === post, $('#tip').textContent]).toEqual([true, WORDS.adit.post])
    g.use(post)
    expect([s.track, plain($('#speech').textContent)]).toEqual(['adit', WORDS.adit.smell])
  })
})
