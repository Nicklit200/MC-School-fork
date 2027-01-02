import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game modules
import * as inv from '../../sever/inventory.js'
// @ts-ignore
import * as cycle from '../../sever/cycle.js'
// @ts-ignore
import * as wheels from '../../sever/wheels.js'
// @ts-ignore
import { card, fogged, shown } from '../../sever/doom.js'
// @ts-ignore
import { POOLS } from '../../sever/loot.js'
// @ts-ignore: plain JS game module
import { PLACES } from '../../sever/boxes.js'
// @ts-ignore
import { TRADERS } from '../../sever/market.js'
// @ts-ignore
import { CROPS } from '../../sever/field.js'
// @ts-ignore
import { FOES, FOLK, ITEMS, LOOT, NODES, RECIPES, STAYS } from '../../sever/data.js'

vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })
// The real game with a renderer of paper, as in severPlay.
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
  // The loop of the game waits in "frame": only the tests let it go on.
  window.requestAnimationFrame = (f) => { Object.assign(globalThis, { frame: f }); return 0 }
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

const has = (list: any[]) => list.filter(Boolean).map((o) => [o.k, o.n]).sort()
const game = (o: object = {}) => Object.assign(inv.fresh(), { count: { 'open:chest': 1 } }, o) as any

describe('Sever: what stays with him when he has died', () => {
  it('is only what lies there once: everything else can be found or made again', () => {
    const again = new Set<string>(Object.keys(RECIPES)), add = (...l: string[]) => l.forEach((k) => again.add(k))
    for (const p of Object.values(POOLS) as any[]) add(...p.items.map((v: any[]) => v[0]))
    for (const t of Object.values(LOOT) as object[]) add(...Object.keys(t))
    for (const p of Object.values(PLACES) as any[]) add(...Object.keys(p.parts))
    for (const f of Object.values(FOES) as any[]) add(...Object.keys(f.loot || {}))
    for (const n of Object.values(NODES) as any[]) if (n.gives) add(n.gives[0])
    for (const t of Object.values(TRADERS) as any[]) add(...t.gives.map((v: any[]) => v[0]))
    // The old bicycles, the parts that lie in their places again, the beds, what the red boxes in the depot hold, and what the
    // people bring: Egor has another motor as soon as there is none, and what one of them had in his hands can be made as well.
    add(...cycle.PARTS, ...Object.keys(wheels.LIE), ...Object.keys(CROPS), 'egg', 'chip', ...(Object.values(FOLK) as any[]).flatMap((p) => (p.brings || []).map((v: any[]) => v[0])))
    expect(Object.keys(ITEMS).filter((k) => !again.has(k)).sort()).toEqual([...STAYS].sort())
    for (const k of STAYS) expect(ITEMS[k], k).toBeTruthy()
  })

  it('and what lies there once is still in his backpack', () => {
    const s = game({ zone: 7 })
    s.bag[0] = { k: 'plan', n: 1 }; s.bag[3] = { k: 'plank', n: 9 }; s.bag[4] = { k: 'flightjacket', n: 1 }; s.bag[5] = { k: 'chain', n: 1 }; s.bag[6] = { k: 'chain', n: 1 }
    expect([inv.afterDeath(s).sort(), has(s.bag)]).toEqual([[['chain', 2], ['plank', 9]], [['flightjacket', 1], ['plan', 1]]])
  })

  it('a part of the bicycle is one he looks for again, and he is told of the next one', () => {
    const s = game({ zone: 1, built: [{ t: 'bench', x: 0, z: 0, rot: 0 }] })
    s.bag[0] = { k: 'bikeframe', n: 1 }; s.bag[1] = { k: 'chain', n: 1 }
    cycle.news(s)
    expect(cycle.lack(s)).toEqual(['wheel', 'wheel', 'bikebar', 'bikeseat'])
    inv.afterDeath(s)
    expect([cycle.lack(s)[0], cycle.lack(s).includes('chain'), cycle.news(s)]).toEqual(['bikeframe', true, null])
    s.bag[0] = { k: 'chain', n: 1 }
    expect(cycle.news(s)).toMatchObject({ k: 'chain', n: 1 })
  })
})

describe('Sever: the card of death', () => {
  const art = (k: string) => '<i>' + k + '</i>'

  it('shows what he misses most first, in two rows at most, and how many more there were', () => {
    const lost = [['nails', 20], ['log', 5], ['pistol', 1], ['frame', 1], ['berry', 3]] as [string, number][]
    expect(shown(lost)).toEqual({ list: [['frame', 1], ['pistol', 1], ['nails', 20], ['log', 5], ['berry', 3]], more: 0 })
    const all = Object.keys(ITEMS).slice(0, 21).map((k) => [k, 2]) as [string, number][]
    expect([shown(all).list.length, shown(all).more, shown(all.slice(0, 16)).list.length, shown(all.slice(0, 16)).more]).toEqual([15, 6, 16, 0])
    const box = document.createElement('div')
    box.innerHTML = card({ why: 'Причина: бегун', lost: all, art })
    expect([box.querySelector('.why')!.textContent, box.querySelector('h2')!.textContent, box.querySelectorAll('.gone li').length, box.querySelector('.gone .rest')!.textContent, box.querySelector('small')!.textContent]).toEqual(['Причина: бегун', 'Рюкзак он не забрал', 16, 'и ещё 6', 'Оружие в руках и одежда при вас'])
    box.innerHTML = card({ why: '', lost: [], art, more: 'Егор ждёт' })
    expect([box.querySelector('.gone'), box.querySelector('h2')!.textContent, box.querySelector('small')!.textContent]).toEqual([null, 'Рюкзак был пуст', 'Оружие в руках и одежда при вас. Егор ждёт'])
  })

  it('says how far it still was, in proper words', () => {
    const at = (left: number, o = {}) => fogged({ left, ...o })
    expect([at(84), at(21), at(11), at(1, { home: true }), at(5, { crash: true })]).toEqual(['Вас повалили в тумане, до цели оставалось 84 метра', 'Вас повалили в тумане, до цели оставался 21 метр', 'Вас повалили в тумане, до цели оставалось 11 метров', 'Вас повалили в тумане, до дома оставался 1 метр', 'Вы разбились в тумане, до цели оставалось 5 метров'])
  })
})

describe('Sever: dying in the game', () => {
  let g: any, s: any
  const DT = 1 / 30, KEY = 'mindcrafti.sever.v3', $ = (q: string) => document.querySelector(q) as HTMLElement, text = (q: string) => $(q)?.textContent ?? null
  const until = async (fine: () => boolean) => { for (let i = 0; i < 900 && !fine(); i++) await new Promise((go) => setTimeout(go, 10)); expect(fine()).toBe(true) }
  const written = () => inv.restore(localStorage.getItem(KEY), null) as any
  const empty = () => { g.foes.splice(0).forEach((f: any) => f.g.removeFromParent()) }
  const goods = (o: Record<string, number>) => { s.bag.fill(null); Object.entries(o).forEach(([k, n], i) => { s.bag[i] = inv.make(k, n) }) }
  const press = async () => { $('#overlay [data-op="choose:0"]').click(); await until(() => !g.runner && !g.paused && !g.panel.mode) }
  const freed = (...ids: string[]) => { s.roads = Object.fromEntries(ids.map((id) => [id, { been: true, dead: g.ROADS[id].groups.flatMap((v: any) => Array.from({ length: v.n }, (_, i) => v.id + (i + 1))) }])) }
  // On foot through the fog, and there somebody gets him.
  const setOut = async (to: number) => { g.leave(to); await until(() => !!g.runner && !document.querySelector('#fade')!.className) }
  const bite = () => {
    const { run } = g.runner
    Object.assign(run, { hp: 1, mercy: 0, knife: 0 })
    // On two wheels he rides into a stone that fills the whole way: there nobody is bitten to death at once.
    if (run.chase) run.things = [{ k: 'rock', x: 0, z: run.m + 8, w: 12, d: 0.7, high: 1.4, hit: false, bumped: false, turn: 0, n: 0 }]
    for (let i = 0; i < 1500 && !g.runner.over; i++) {
      const f = run.near.find((o: any) => o.state !== 'down' && o.state !== 'past' && o.z > run.m)
      if (f && i > 20) Object.assign(f, { state: 'grab', x: run.x, z: run.m + 0.3, hit: false, do: 'drift', t: 9 })
      g.runner.frame(DT)
    }
    expect(g.runner.over).toBe(true)
  }

  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const play = await import('../../sever/game.js')
    await play.ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  }, 60000)
  beforeEach(async () => {
    if (g.runner) g.runner.end(false, 'quit')
    if (g.panel.mode) g.panel.close(true)
    document.querySelectorAll('.brought').forEach((e) => e.remove())
    delete s.due; delete s.dueAt
    Object.assign(s, { zone: 0, x: -4, z: -1, l: 0, hp: 100, food: 100, water: 100, step: 99, base: {}, buff: null, risen: false, track: 'main', folk: {}, follow: null, riding: '', roads: {}, skills: { hands: 1 }, chest: Array(15).fill(null), places: {} })
    s.built.length = 0
    Object.assign(s.cycle, { out: false, tank: 0 })
    Object.assign(s.count, { 'open:chest': 1, 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'call:lodge': 1, 'call:adit': 1, call: 1 })
    s.gear = { weapon: inv.make('bat'), gun: null, knife: null, back: inv.make('pack'), quick: inv.make('bandage', 2), head: null, body: inv.make('jacket'), legs: null, feet: null }
    g.load()
    empty()
    await until(() => !g.paused)
  })

  it('on a map: he falls, the backpack is gone from that very moment, and one button leads home', async () => {
    freed('bor')
    g.travel(1); await until(() => s.zone === 1 && !g.paused); empty()
    goods({ log: 12, chain: 1, axe: 1 })
    // The last blow tears his jacket like every other one, all the rest of what he has on him and in his hands stays as it is.
    // The backpack itself is gone with what was in it.
    const trips = s.trips, onHim = (gear: any) => JSON.stringify({ ...gear, body: gear.body?.k }), gear = onHim({ ...s.gear, back: null })
    g.hurtHero(500)
    // Written down before he has touched anything. A new start of the page brings nothing back.
    const now = written()
    expect([now.zone, has(now.bag), now.due, now.took, now.trips, onHim(now.gear)]).toEqual([0, [], undefined, undefined, trips + 1, gear])
    expect([now.hp, now.food >= 45, now.water >= 45, now.risen, now.dead]).toEqual([70, true, true, false, []])
    // The outing is over: what he had found and lost may lie there again the very next time, see fallen() in haul.js.
    expect([now.luck.home, now.luck.last]).toEqual([1, []])
    // Whoever has not seen the card because the page went away is told at the next start.
    expect(now.news).toEqual({ died: true })
    expect([g.panel.mode, text('.dialog h1'), text('.dialog .why'), [...document.querySelectorAll('.gone li')].map((e) => e.getAttribute('aria-label')), $('#overlay').className]).toEqual(['dialog', 'Неизвестный принёс вас домой', 'Причина: зомби', ['Велосипедная цепь', 'Сосновое бревно, 12', 'Топор'], 'view-dialog doom'])
    expect([...document.querySelectorAll('#overlay button')].map((e) => e.textContent)).toEqual(['Домой'])
    // He goes down on his back while the picture gets dark. The rest of the world stands still.
    const at = g.hero().g.position.clone();
    for (let i = 1; i < 25; i++) (globalThis as any).frame(performance.now() + 5000 + i * 40)
    expect([g.hero().g.rotation.x < -1.3, Math.hypot(g.hero().g.position.x - at.x, g.hero().g.position.z - at.z) > 0.2, document.body.classList.contains('dead')]).toEqual([true, true, true])
    await press()
    g.update(DT)
    expect([s.zone, has(s.bag), document.body.classList.contains('dead'), g.hero().g.rotation.x, s.news, written().news]).toEqual([0, [], false, 0, undefined, undefined])
  })

  it('of hunger out there as well: the rule is the same whatever it was', async () => {
    freed('bor')
    g.travel(1); await until(() => s.zone === 1 && !g.paused); empty()
    goods({ stone: 7 })
    Object.assign(s, { hp: 1, food: 0, water: 50 })
    for (let i = 0; i < 200 && !g.panel.mode; i++) g.update(DT)
    expect([text('.dialog h1'), text('.dialog .why'), has(s.bag)]).toEqual(['Неизвестный принёс вас домой', 'Причина: голод', []])
    await press()
  })

  it('in the fog on the way there: what he had packed is lost, the run is no longer his, and there is no once more', async () => {
    goods({ axe: 1, can: 3 })
    s.gear.gun = inv.make('pistol')
    await setOut(1)
    // Whom he has got on this run does not count.
    const { run } = g.runner
    for (const f of run.near.slice(0, 2)) { f.state = 'down'; f.fell = f.z; run.killed.push(f.id) }
    bite()
    const now = written()
    expect([now.zone, has(now.bag), now.due, now.hp, now.gear.gun.k, now.roads.bor?.dead || []]).toEqual([0, [], undefined, 70, 'pistol', []])
    expect([text('#overlay .dialog h1'), /^Вас повалили в тумане, до цели остава/.test(text('.dialog .why')!), $('#run').className.includes('dead'), $('#run .slip').hidden]).toEqual(['Неизвестный принёс вас домой', true, true, true])
    expect(document.body.textContent).not.toMatch(/Ещё раз|доползли|потеряли сознание/)
    // Their hands on him, a hard cut, and behind the card it stays dark.
    expect([g.runner.view.gone, $('#run').className.includes('taken')]).toEqual([true, true])
    for (let i = 0; i < 40; i++) g.runner.frame(DT)
    await press()
    expect([s.zone, has(s.bag), document.querySelector('#run'), document.body.className.includes('running')]).toEqual([0, [], null, false])
  })

  it('in the fog on the way back with a full backpack: at home without it, but what lay in the box of his bicycle is there', async () => {
    s.built.push({ t: 'bike', x: -14, z: -8, rot: 0, store: Array(15).fill(null) })
    Object.assign(s, { zone: 1, riding: 'bike' }); s.cycle.out = true
    g.load(true); empty()
    s.riding = ''
    goods({ log: 20, iron: 9, plan: 1, gem: 2 })
    s.took = { axe: 1 }
    s.built[0].store[0] = { k: 'hide', n: 4 }
    Object.assign(s, { dueAt: 'pine2', hp: 80 })
    s.follow = null
    await setOut(0)
    expect([g.runner.run.back, g.runner.run.road]).toEqual([true, 'bor'])
    bite()
    const now = written()
    // The only sheet of the drawing stays his. Nothing goes to the shelves by itself: it is on him, and the hides lie in the box.
    expect([now.zone, has(now.bag), has(now.chest), now.built[0].store.some(Boolean), now.riding, now.cycle.out, now.due, now.dueAt, now.took]).toEqual([0, [['plan', 1]], [], true, '', false, undefined, undefined, undefined])
    expect([/до дома остава/.test(text('.dialog .why')!), [...document.querySelectorAll('.gone li')].map((e) => e.getAttribute('aria-label'))]).toEqual([true, ['Самоцвет, 2', 'Сосновое бревно, 20', 'Железная руда, 9'].sort((a, b) => ['Самоцвет, 2', 'Сосновое бревно, 20', 'Железная руда, 9'].indexOf(a) - ['Самоцвет, 2', 'Сосновое бревно, 20', 'Железная руда, 9'].indexOf(b))])
    await press()
    // What has come home in its box he sees as soon as he stands, like everything he brings.
    for (let i = 0; i < 90 && !g.panel.mode; i++) g.update(DT)
    expect([s.zone, g.panel.mode, document.querySelectorAll('.goes').length, g.world.objects.some((o: any) => o.t === 'bike')]).toEqual([0, 'stock', 2, true])
    g.panel.close(true)
  })

  it('the second chance of the skill comes first, in the fog as on the maps, once on every outing', async () => {
    s.skills = { health: 10 }
    s.hp = inv.maxHp(s)
    goods({ log: 3 })
    await setOut(1)
    const { run } = g.runner
    Object.assign(run, { hp: 1, mercy: 0, knife: 0 })
    for (let i = 0; i < 1500 && !s.risen; i++) { const f = run.near.find((o: any) => o.state !== 'down' && o.z > run.m); if (f && i > 20) Object.assign(f, { state: 'grab', x: run.x, z: run.m + 0.3, hit: false, do: 'drift', t: 9 }); g.runner.frame(DT) }
    expect([s.risen, g.runner.over, has(s.bag), written().risen]).toEqual([true, false, [['log', 3]], true])
    bite()
    expect([has(s.bag), s.risen, text('.dialog h1')]).toEqual([[], false, 'Неизвестный принёс вас домой'])
    await press()
  })

  it('in his own yard he loses nothing', async () => {
    goods({ log: 11, bandage: 3, axe: 1 })
    g.hurtHero(500)
    const now = written(), all = [...now.bag, ...now.chest]
    expect(now.news).toBeUndefined()
    expect([inv.sumOf(all, 'log'), inv.sumOf(all, 'bandage'), inv.sumOf(all, 'axe')]).toEqual([11, 3, 1])
    expect([text('.dialog h1'), text('.dialog p'), $('#overlay').className]).toEqual(['Вы потеряли сознание', 'Причина: зомби. Вы очнётесь в доме, все вещи целы.', 'view-dialog'])
    await press()
    expect(s.zone).toBe(0)
  })

  it('whoever turns round is not dead: he is where he set out, nothing lost and nothing won', async () => {
    goods({ log: 11 })
    s.gear.gun = inv.make('pistol')
    await setOut(1)
    const { run } = g.runner
    for (let i = 0; i < 120; i++) g.runner.frame(DT)
    for (const f of run.near.slice(0, 2)) { f.state = 'down'; f.fell = f.z; run.killed.push(f.id) }
    // Nobody is at his heels: then the card says something else.
    for (const f of run.near) if (f.state !== 'down') f.z = run.m + 30
    g.runner.act('pause')
    expect([text('#run .slip')!.includes('Если повернуть назад, рюкзак цел, но убитые не в счёт.'), text('#run [data-run=quit]')]).toEqual([true, 'Повернуть назад'])
    // But this is no door out of his death: not out of a grip, and not when he is badly hurt.
    const card = () => { g.runner.act('on'); g.runner.act('pause'); return [text('#run .slip p')!.replace(/^.*? метр\S*\. /, ''), !!$('#run [data-run=quit]')] }, hp = run.hp
    run.held = { id: run.near[2]?.id || 'x', t: 0 }
    expect(card()).toEqual(['Вас держат, назад не повернуть.', false])
    run.held = null
    run.hp = Math.floor(run.max / 4)
    expect(card()).toEqual(['Вы ранены, назад не добежать.', false])
    run.hp = hp
    expect(card()[1]).toBe(true)
    g.runner.act('quit')
    await until(() => !g.runner && !g.paused)
    expect([s.zone, has(s.bag), s.roads.bor?.dead || [], s.due]).toEqual([0, [['log', 11]], [], undefined])
  })

  it('the line on the button of his gun is as long as what is left of it, yellow and then red', async () => {
    for (const [part, wide, tone] of [[1, '100%', ''], [0.5, '50%', 'some'], [0.2, '20%', 'few']] as const) {
      s.gear.gun = { ...inv.make('pistol'), w: part * ITEMS.pistol.wear }
      await setOut(1)
      g.runner.frame(DT)
      const e = $('#run .fire')!
      expect([(e.querySelector('b i') as HTMLElement).style.width, ['some', 'few'].filter((c) => e.classList.contains(c)).join(), /\d/.test(e.textContent || '')]).toEqual([wide, tone, false])
      g.runner.end(false, 'quit')
      await until(() => !g.runner && !g.paused)
    }
  })

  it('a bandage in the run is used up only when it is on, and the gun is down meanwhile', async () => {
    s.hp = 30
    s.gear.gun = inv.make('pistol')
    s.gear.quick = inv.make('bandage', 2)
    await setOut(1)
    const { run } = g.runner, wait = (sec: number) => { for (let i = 0; i < Math.round(sec / DT); i++) g.runner.frame(DT) }, button = () => $('#run .balm')!
    // Nobody is near for once.
    run.near.length = run.foes.length = 0
    run.next = 1e9
    g.runner.act('heal')
    wait(1)
    expect([s.gear.quick.n, s.hp, run.hp, $('#run')!.classList.contains('tending'), parseFloat((button().querySelector('.ring') as SVGElement).style.strokeDashoffset) < 180]).toEqual([2, 30, 30, true, true])
    wait(1.2)
    expect([s.gear.quick.n, s.hp, run.hp, $('#run')!.classList.contains('tending')]).toEqual([1, 55, 55, false])
    // Whoever falls meanwhile lets go of it, and it is not used up.
    wait(1.3)
    g.runner.act('heal')
    wait(0.3)
    expect($('#run')!.classList.contains('tending')).toBe(true)
    run.state = 'lost'
    wait(0.05)
    expect([$('#run')!.classList.contains('tending'), run.cure, s.gear.quick.n]).toEqual([false, null, 1])
    run.state = 'run'
    g.runner.end(false, 'quit')
    await until(() => !g.runner && !g.paused)
  })

  it('a try with things that are lent costs nothing and can be done again', async () => {
    goods({ log: 11 })
    const before = written()
    void g.runRoad(1, g.ROADS.bor, { trial: { gun: 'pistol', shots: 5, knife: false } })
    await until(() => !!g.runner && !document.querySelector('#fade')!.className)
    bite()
    expect([g.panel.mode, text('#run .slip h1'), [...document.querySelectorAll('#run .slip button')].map((e) => e.textContent), has(s.bag), s.hp]).toEqual([null, 'Вас повалили', ['Ещё раз', 'Вернуться'], [['log', 11]], before.hp])
    g.runner.act('again')
    await until(() => !!g.runner && !g.runner.over && !document.querySelector('#fade')!.className)
    g.runner.act('quit')
    await until(() => !g.runner && !g.paused)
    expect([s.zone, has(s.bag), s.trips]).toEqual([0, [['log', 11]], before.trips])
  })
})

describe('Sever: games from before one could die', () => {
  it('keep all they have, and are told once what it costs now', () => {
    const old = { ...game({ zone: 2, trips: 5 }), mortal: undefined } as any
    old.bag[0] = { k: 'iron', n: 9 }; old.bag[1] = { k: 'chip', n: 2 }
    const s = inv.restore(JSON.stringify(old), null) as any
    expect([has(s.bag), s.news?.death, s.mortal]).toEqual([[['chip', 2], ['iron', 9]], true, 1])
    // Not a second time, and not to somebody who has just begun.
    delete s.news
    expect(inv.restore(JSON.stringify(s), null).news?.death).toBeUndefined()
    expect(inv.restore(JSON.stringify({ ...inv.fresh(), mortal: undefined }), null).news?.death).toBeUndefined()
    // A run that was going on when the page went away in the version before: he is where he was, with everything.
    expect([inv.restore(JSON.stringify(old), null).zone, inv.restore(JSON.stringify(old), null).due]).toEqual([2, undefined])
  })
})
