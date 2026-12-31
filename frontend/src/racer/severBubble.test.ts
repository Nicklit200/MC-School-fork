import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { FOLK, ITEMS, SPOT, STEPS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { SAYS } from '../../sever/cycle.js'
// @ts-ignore: plain JS game module
import * as people from '../../sever/people.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { MOST, seat } from '../../sever/bubble.js'
// @ts-ignore: plain JS game module
import { AGREED, PLEA, need } from '../../sever/invite.js'

// Short words are tied to the next one on a plate, and a hyphen holds both parts together, see tie() in bubble.js.
const plain = (t: any) => String(t ?? '').replace(/\u00a0/g, ' ').replace(/\u2011/g, '-')

// Nobody opens a window to talk: words stand over the heads, and where he has to decide there are two buttons. First where
// a plate finds room and what is said, then the real game with a renderer made of paper.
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
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} render() {} compile() {}
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})
// The woods are drawn with pictures from a file, and nobody loads them here.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

describe('Sever plates', () => {
  // What stands on the screen, as it was measured there: his numbers, the tasks, the small map, the stick, the round buttons.
  const SCREENS: Record<string, [number, number, number[][]]> = {
    '844x390': [844, 390, [[14, 8, 164, 54], [0, 64, 264, 160], [680, 6, 792, 118], [804, 10, 832, 38], [34, 189, 164, 319], [12, 323, 71, 382], [781, 179, 827, 227], [762, 237, 838, 313], [676, 175, 745, 244], [692, 315, 760, 382], [772, 320, 834, 382], [476, 328, 676, 374], [370, 290, 474, 316]]],
    '750x340': [750, 340, [[14, 12, 164, 52], [0, 64, 237, 150], [586, 6, 698, 118], [710, 10, 738, 38], [625, 214, 669, 258], [34, 164, 147, 277], [12, 281, 63, 332], [689, 151, 733, 195], [677, 204, 744, 271], [600, 148, 660, 209], [615, 273, 674, 332], [686, 278, 740, 332], [403, 278, 599, 324], [337, 242, 413, 266]]],
    '667x375': [667, 375, [[14, 12, 164, 52], [0, 64, 237, 150], [503, 6, 615, 118], [627, 10, 655, 38], [533, 240, 579, 286], [34, 182, 159, 307], [12, 311, 68, 367], [604, 171, 650, 218], [587, 227, 661, 300], [504, 166, 571, 233], [520, 302, 585, 367], [597, 307, 657, 367], [308, 313, 504, 359], [296, 277, 371, 301]]],
    '1280x592': [1280, 592, [[35, 20, 231, 70], [0, 111, 360, 230], [1051, 16, 1204, 169], [1213, 20, 1245, 52], [60, 327, 216, 483], [32, 499, 106, 573], [1173, 308, 1238, 373], [1155, 381, 1252, 479], [1060, 367, 1146, 453], [1072, 472, 1152, 552], [1166, 492, 1247, 573], [840, 514, 1040, 555], [560, 452, 720, 482]]],
  }
  it('find room for the question at every place of the screen, whole, and on nothing he needs', () => {
    for (const [name, [w, h, list]] of Object.entries(SCREENS)) {
      const boxes = list.map(([left, top, right, bottom]) => ({ left, top, right, bottom })), field = [3, 3, w - 3, h - 3]
      let near = 0, all = 0
      for (let x = -60; x <= w + 60; x += 17) for (let y = -40; y <= h + 60; y += 13) for (const [pw, ph] of [w > 800 ? [246, 112] : [220, 109], [225, 58]]) {
        const left = x - pw / 2, top = y - ph - 9, [dx, dy] = seat(left, top, pw, ph, boxes, field), l = left + dx, t = top + dy
        expect([l >= 3 - 1e-6, t >= 3 - 1e-6, l + pw <= w - 3 + 1e-6, t + ph <= h - 3 + 1e-6], name + ' ' + x + ':' + y).toEqual([true, true, true, true])
        expect(list.find((b) => b[0] < l + pw && b[2] > l && b[1] < t + ph && b[3] > t), name + ' ' + x + ':' + y).toBeUndefined()
        // Around the hero, where nearly everybody stands who speaks to him, it hangs over the head or right beside it.
        if (Math.hypot(x - w / 2, y - h / 2) < h * 0.2) { all++; if (Math.hypot(dx, dy) < 90) near++ }
      }
      expect(near / all, name).toBeGreaterThan(0.85)
    }
  })

  it('hold short and plain words that fit everybody', () => {
    expect(Object.keys(FOLK).every((k) => PLEA[k] && people.TALK[k])).toBe(true)
    const s = inv.fresh() as any, said = [...Object.values(PLEA).flatMap((v: any) => Object.values(v)), ...Object.values(people.TALK).flatMap(({ gifts, ...v }: any) => [...Object.values(v), ...Object.values(gifts)]), ...Object.keys(FOLK).map((k) => need(s, k)), ...Object.keys(FOLK).map((k) => need({ ...s, folk: { smelter: { x: 0, z: 0, t: 0 } } }, k))] as string[]
    // What the hero thinks stands in the same plates.
    const thought = [...Object.values(people.WORDS).flatMap((v: any) => [v.call[1], v.smell, ...(v.lack ? [v.lack] : [])]), ...(STEPS as any[]).flatMap((v) => v.say || []), ...Object.values(SAYS).flat()] as string[]
    for (const t of thought) expect([t.length <= MOST, /[\u2013\u2014]/.test(t)], t).toEqual([true, false])
    for (const t of said) {
      expect(t.length, t).toBeLessThanOrEqual(MOST)
      expect(t, t).toMatch(/^[А-ЯЁ].*[.!?]$/)
      expect(t, t).not.toMatch(/[\u2013\u2014]/)
      // Nothing that is only true for a man or for a woman.
      expect(t, t).not.toMatch(/(?<![а-яё])(цел|цела|жив|жива|ранен|ранена|сам|сама|успел|успела|пришёл|пришла|вернулся|вернулась|спас|спасла|рад|рада|должен|должна)(?![а-яё])/i)
    }
    // His name and his trade stand in the first words, and only there.
    for (const [k, v] of Object.entries(FOLK) as [string, any][]) { expect([PLEA[k].who.includes(v.name), PLEA[k].who.includes(v.job)], k).toEqual([true, true]); expect(need(s, k).toLowerCase()).toContain(v.job) }
    expect(new Set(Object.values(PLEA).map((v: any) => v.who + v.take)).size).toBe(Object.keys(PLEA).length)
  })
})

describe('Sever talks in the game', () => {
  const DT = 1 / 25, sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
  let g: any, s: any, windows: string[] = []
  const $ = (q: string) => document.querySelector(q) as HTMLElement, text = (q: string) => $(q)?.textContent?.replace(/\s+/g, ' ').trim() || ''
  const empty = () => g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
  const until = async (fine: () => boolean) => { for (let i = 0; i < 700 && !fine(); i++) await sleep(10); expect(fine()).toBe(true) }
  const run = (sec: number, each?: () => unknown) => { let t = 0; for (; t < sec - 1e-9 && !g.panel.mode; t += DT) { Object.assign(s, { food: 100, water: 100 }); g.update(DT); if (each?.()) return t + DT } return t }
  const go = async (zone: number) => { if (g.panel.mode) g.panel.close(true); g.travel(zone); await until(() => s.zone === zone && !g.paused); empty() }
  // Titles and cards go by themselves, by the clock on the wall. Here they are gone at once.
  const quiet = () => { $('#banner').className = ''; document.querySelectorAll('.brought').forEach((e) => e.remove()) }
  // Everything that can be read over the heads now.
  const plates = () => [...document.querySelectorAll<HTMLElement>('.plate')].filter((e) => !e.hidden).map((e) => plain(e.querySelector('p > span')!.textContent)), asked = () => g.bubble.text
  const button = (op: string) => $('[data-say="' + op + '"]') as HTMLButtonElement
  const press = (code: string) => { window.dispatchEvent(new KeyboardEvent('keydown', { code })); window.dispatchEvent(new KeyboardEvent('keyup', { code })) }
  // So far out of his door and so far aside: a trailer in the wood looks every time another way.
  const place = () => g.world.objects.find((o: any) => o.who), front = (dz = 0, dx = 0) => { const o = place(), t = g.world.taps?.find((v: any) => v.person === o); return t ? t.at(dx, 1.05 + dz) : { x: o.sill.x + dx, z: o.sill.z + dz } }
  const before = (dz = 0, dx = 0) => { const { x, z } = front(dz, dx); Object.assign(s, { x, z }) }
  // Works until he steps out.
  const free = async (p: string) => {
    await go(SPOT[p].zone)
    s.count['once:smoke'] = s.count['once:rail'] = s.count['once:bars'] = 1
    g.bubble.hush()
    before()
    for (let i = 0; i < 80 && !g.mate; i++) { if (!g.job) g.use(place()); run(0.5, () => { empty(); return g.mate }) }
    expect(g.mate, p).toBeTruthy()
    run(5, () => { empty(); return !g.mate.out })
    // First he saves the hero, see severRescue.test.ts.
    run(8, () => !g.moment.on)
  }

  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const it2 = await import('../../sever/game.js')
    await it2.ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
    const { open } = g.panel
    g.panel.open = (id: string, o: any) => { windows.push(id); return open(id, o) }
  })
  beforeEach(async () => {
    if (g.panel.mode) g.panel.close(true)
    if (g.builder.on) g.builder.close()
    empty()
    if (s.zone) { s.follow = null; g.load(); await go(0) }
    Object.assign(s, { hp: 100, food: 100, water: 100, step: 99, wave: 0, buff: null, skills: {}, folk: {}, follow: null, built: [{ t: 'bike', x: 15, z: 15, rot: 0, store: Array(15).fill(null) }], prints: [], track: 'main', open: {}, cast: { trailer9: 'carpenter', wagon10: 'smelter', cell: 'gunsmith' }, hordes: 0, risen: false })
    for (const k of Object.keys(s.count)) if (/^(out|met|way|own|craft|once|part|parts):/.test(k)) delete s.count[k]
    // What he thinks when he has no gun comes on a clock of its own, and would lie among the words that are looked at here.
    Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, 'once:gate': 1, 'once:zipgun': 1, 'open:chest': 1, 'open:truck': 1, 'call:trailer9': 1, 'call:wagon10': 1, call: 1, 'zone:3': 1 })
    s.gear = { weapon: inv.make('machete'), gun: null, knife: null, back: { k: 'pack', n: 1 }, quick: null, head: null, body: null, legs: null, feet: null }
    s.bag.fill(null)
    s.bag[0] = inv.make('axe'); s.bag[1] = inv.make('pick'); s.bag[2] = inv.make('crowbar')
    s.chest.fill(null)
    // Nothing but them in the wood: no part of a motorcycle, nothing that has happened, and no word on the radio at home.
    s.chest[20] = inv.make('frame'); s.chest[21] = inv.make('tyre', 2)
    s.wild = { trips: 0 }
    // Always the same wood and the same mine, with the trailer and the wagon in it.
    s.signs = [['oak1', 'trailer'], ['deep1', 'train']].map(([spot, kind]) => ({ spot, kind, left: 99, told: 1, seen: 1, seed: 21 }))
    s.roads = Object.fromEntries(Object.keys(g.ROADS).map((id) => [id, { v: 1, been: true, dead: g.ROADS[id].groups.flatMap((v: any) => Array.from({ length: v.n }, (_, i) => v.id + (i + 1))) }]))
    g.setAuto(false)
    g.load()
    empty()
    windows = []
  })

  for (const [p, k] of [['trailer9', 'carpenter'], ['wagon10', 'gunsmith'], ['cell', 'smelter']]) {
    it('out of the ' + p + ' comes the ' + k + ': a name, a question, and off they go, all within seven seconds and without a window', async () => {
      s.cast = { trailer9: 'carpenter', wagon10: 'gunsmith', cell: 'smelter' }
      if (p !== 'cell') s.folk = { farmer: { x: -12, z: 12, t: 0 } }
      await free(p)
      const w = PLEA[k], xp = s.xp
      run(0.1)
      expect(people.nameOf(s, k)).toBe(FOLK[k].name)
      // Somebody who was after him from further away loses him now, and those who stand about do not notice him.
      const f = g.spawn('runner', s.x - 9, s.z + 3, { alert: true })
      run(0.1)
      expect([plates(), asked(), g.mate.name]).toEqual([[w.who], '', FOLK[k].name])
      let t = 0.1 + run(5, () => asked())
      expect([asked(), button('yes').textContent, button('no').textContent, t < 3]).toEqual([w.take, '' + (p === 'cell' ? 'Пойдём со мной' : 'Пойдём с нами') + 'E', 'Не сейчасQ', true])
      run(1)
      expect([f.alert, s.hp, people.line(s, k).text]).toEqual([false, 100, 'Позвать ' + { carpenter: 'плотника', gunsmith: 'оружейника', smelter: 'шахтёра' }[k] + ' в поселение'])
      await sleep(320)
      button('yes').click()
      expect([plates(), s.follow.go]).toEqual([[need(s, k)], 0])
      t += run(5, () => s.follow.go)
      // He does not wait until his words are gone.
      expect([plates(), t < 6, s.follow.met, s.xp - xp >= AGREED, s.count['way:' + k]]).toEqual([[w.off], true, 1, true, 1])
      run(3)
      expect([plates().includes(w.off), windows]).toEqual([false, []])
    })
  }

  it('the first moment counts for nothing, and E is yes, Q is no, but only while the question can be seen', async () => {
    await free('trailer9')
    s.gear.gun = inv.make('pistol')
    run(5, () => asked())
    button('yes').click()
    press('KeyE')
    press('KeyQ')
    expect([asked(), s.follow?.yes, s.gear.gun.w]).toEqual([PLEA.carpenter.take, undefined, inv.make('pistol').w])
    await sleep(320)
    press('KeyE')
    expect([asked(), s.follow.yes]).toEqual(['', 1])
    // Loaded again in the middle: he sets out at once.
    g.load()
    empty()
    run(0.2)
    expect([s.follow.go, s.follow.yes, plates()]).toEqual([1, undefined, [PLEA.carpenter.off]])
  })

  it('is hidden from seven metres on and as long as somebody attacks, and there again afterwards', async () => {
    await free('trailer9')
    run(5, () => asked())
    const m = g.mate, { take } = PLEA.carpenter
    Object.assign(s, { x: m.x, z: m.z + 7.6 })
    run(0.2)
    expect([asked(), $('#asks').hidden]).toEqual(['', true])
    Object.assign(s, { x: m.x, z: m.z + 3 })
    run(0.2)
    expect(asked()).toBe(take)
    // Without a word he goes far away: that is a no.
    Object.assign(s, { x: m.x, z: m.z + 16 })
    run(0.2, empty)
    expect([s.follow, g.mate, g.invite.host?.k, plates()]).toEqual([null, null, 'carpenter', []])
    // He asks again, but not while a zombie runs at the hero.
    Object.assign(s, { x: m.x, z: m.z + 5 })
    run(0.3, empty)
    expect(asked(), 'not from afar').toBe('')
    Object.assign(s, { x: m.x, z: m.z + 3.4 })
    run(0.3, empty)
    expect(asked()).toBe(PLEA.carpenter.again)
    const f = g.spawn('walker', s.x + 5, s.z, { alert: true })
    f.wait = 99
    run(0.2)
    expect(asked()).toBe('')
    empty()
    run(0.2)
    expect(asked()).toBe(PLEA.carpenter.again)
  })

  it('no: he goes back to his door and stays, also after a new start, a trip home and a faint', async () => {
    await free('trailer9')
    const door = () => { const h = g.invite.host, at = g.den.step1; return [h?.k, Math.hypot(h.x - at.x, h.z - at.z) < 0.4] }
    // In front of the door, a few steps away.
    { const { x, z } = front(4, 1); Object.assign(g.mate, { x, z }) }
    before(4)
    run(5, () => asked())
    await sleep(320)
    button('no').click()
    expect([plates(), s.follow, g.mate]).toEqual([[PLEA.carpenter.stay], null, null])
    run(5, empty)
    expect([door(), asked(), g.den.o.empty]).toEqual([['carpenter', true], '', false])
    // The journal knows what is left to do, and every other way is open to the hero.
    expect(people.lines(s).find((e: any) => e.line === 'trailer9')).toMatchObject({ title: 'Егор', text: 'Позвать плотника в поселение', goal: 'trailer9:9' })
    // As long as the story wants the first one at home the mark leads back to him, not to an empty yard.
    s.step = STEPS.findIndex((v: any) => v.tasks[0].key === 'with:home')
    s.track = 'main'
    { const q = g.goal(); expect([!!q.at, q.zone ?? 9]).toEqual([true, 9]) }
    s.step = 99
    const again = async () => { before(3); run(0.4, empty); expect([asked(), door()]).toEqual([PLEA.carpenter.again, ['carpenter', true]]) }
    before(13)
    run(0.3, empty)
    await again()
    // Exactly one of him: nobody stands in the trailer any more.
    g.load()
    empty()
    await again()
    expect(inv.restore(JSON.stringify(s), null)).toMatchObject({ follow: null, count: { 'out:carpenter': 1, 'met:carpenter': 1 } })
    await go(0)
    expect(people.signal(s, 'trailer9').text).toBe('Позвать плотника в поселение')
    await go(9)
    expect(g.world.objects.some((o: any) => o.who && o.open && !o.empty)).toBe(true)
    await again()
    // Beside him the hand button does the same as yes.
    before(1.3, 0.4)
    run(0.3, empty)
    expect([text('#tip'), g.nearest()]).toEqual(['Позвать', g.invite.host])
    await sleep(320)
    g.use()
    run(3, () => { empty(); return s.follow?.go })
    expect([s.follow.k, s.follow.go, g.mate?.k, g.invite.host, g.den.o.empty]).toEqual(['carpenter', 1, 'carpenter', null, true])
    // He is lost on the way: next time one word is enough.
    run(1, empty)
    const f = g.spawn('heavy', s.x + 0.9, s.z, { alert: true })
    for (let i = 0; i < 400 && !g.panel.mode; i++) { s.hp = Math.min(s.hp, 1); f.x = s.x + 0.9; f.z = s.z; g.update(DT) }
    expect(text('.dialog p')).toMatch(/Егор отбился и ждёт вас/)
    $('[data-op="choose:0"]').click()
    await until(() => s.zone === 0 && !g.paused)
    await go(9)
    before(3)
    run(0.4, empty)
    expect([asked(), button('yes').textContent]).toEqual([PLEA.carpenter.lost, 'ИдёмE'])
    await sleep(320)
    button('yes').click()
    expect([s.follow.go, s.follow.again, plates()]).toEqual([1, 1, [PLEA.carpenter.off]])
  })

  it('at home he asks where he may sleep, gives away his weapon and says what he needs, all of it over his head', async () => {
    s.built.push({ t: 'saw', x: -9, z: 6, rot: 0 })
    s.gear.gun = inv.make('pistol')
    Object.assign(s.count, { 'met:carpenter': 1, 'way:carpenter': 1, 'out:carpenter': 1 })
    Object.assign(s, { follow: { k: 'carpenter', hp: 100, left: 0, met: 1, go: 1 }, track: 'trailer9', zone: 1, x: 0, z: 0 })
    g.load()
    await go(0)
    windows = []
    expect([s.follow, s.folk.carpenter.raw, s.track, people.line(s, 'carpenter').text]).toEqual([null, 1, 'wood', 'Показать, где ставить палатку'])
    // Not under the title of the place, nor under what he has brought.
    expect($('#banner').className).toBe('on')
    run(3, empty)
    expect(asked()).toBe('')
    quiet()
    run(12, () => { empty(); return asked() })
    expect([asked(), button('yes').textContent, button('no')]).toEqual([people.TALK.carpenter.tent, 'Показать местоE', null])
    await sleep(320)
    button('yes').click()
    expect([g.builder.on, g.builder.hand?.folk]).toEqual([true, 'carpenter'])
    const spot = [[-12, 10], [-14, 2], [-10, -8], [-15, 12], [8, 12], [-6, 14]].find(([x, z]) => { g.builder.aim(x, z); return !g.builder.hand.no })!
    expect(spot, 'a free place').toBeTruthy()
    for (let i = 0; i < 4 && g.builder.on; i++) { g.builder.put(); g.builder.look?.(1) }
    const gift = () => !!$('#floats').textContent?.includes('+1 ' + ITEMS.chainsaw.name)
    expect([s.folk.carpenter.raw, s.gear.weapon.k, gift(), text('#banner')]).toEqual([undefined, 'chainsaw', false, expect.stringMatching(/Егор, плотник.*Новый житель|очко навыка/)])
    const heard: string[] = []
    // As long as the title stands he waits with his words.
    run(1, empty)
    g.animate(DT)
    expect($('.plate.wait')).toBeTruthy()
    quiet()
    let given = false
    run(9, () => { empty(); given ||= gift(); for (const t of plates()) if (t && !heard.includes(t)) heard.push(t) })
    expect([heard, given]).toEqual([[people.TALK.carpenter.gives, people.TALK.carpenter.up2], true])
    // Later: one plate with what he needs. Is nobody after it yet, there is one button to follow it.
    s.track = 'main'
    s.step = 5
    const man = () => g.life.list[0].o, hand = () => { Object.assign(s, { x: man().x + 1, z: man().z }); g.use(man()); run(0.1) }
    hand()
    expect([asked(), button('yes').textContent, button('no')]).toEqual([people.TALK.carpenter.up2, 'ПоказатьE', null])
    await sleep(320)
    button('yes').click()
    expect(s.track).toBe('wood')
    hand()
    expect([asked(), plates()]).toEqual(['', [people.TALK.carpenter.up2]])
    // What he has found he tells first, once.
    Object.assign(s.count, { 'part:carpenter': s.time, 'parts:carpenter': 1 })
    hand()
    expect(plates()).toEqual([people.TALK.carpenter.gifts['']])
    hand()
    expect(plates()).toEqual([people.TALK.carpenter.up2])
    expect(windows).toEqual([])
  })

  it('the mechanic too: he asks where he may sleep, gives away the wrench he has fought with, and says step by step what he needs', async () => {
    s.cast = { trailer9: 'carpenter', wagon10: 'smelter', cell: 'gunsmith', cab: 'mechanic' }
    s.gear.weapon = inv.make('machete')
    s.built = [{ t: 'bike', x: 15, z: 15, rot: 0, store: Array(15).fill(null) }]
    Object.assign(s.count, { 'met:mechanic': 1, 'way:mechanic': 1, 'out:mechanic': 1 })
    Object.assign(s, { follow: { k: 'mechanic', hp: 100, left: 0, met: 1, go: 1 }, track: 'cab', zone: 1, x: 0, z: 0 })
    g.load()
    expect([g.mate.name, g.ally && g.mate.k]).toEqual(['Михалыч', 'mechanic'])
    // What he fights with is the very thing he is going to give away.
    run(0.1)
    expect([g.mate.tool.k, g.mate.tool.mesh.parent === g.mate.hold]).toEqual(['wrench', true])
    await go(0)
    windows = []
    quiet()
    run(12, () => { empty(); return asked() })
    expect([asked(), people.line(s, 'mechanic').text]).toEqual([people.TALK.mechanic.tent, 'Показать, где ставить палатку'])
    await sleep(320)
    button('yes').click()
    const spot = [[-12, 10], [-14, 2], [-10, -8], [-15, 12], [8, 12], [-6, 14]].find(([x, z]) => { g.builder.aim(x, z); return !g.builder.hand.no })!
    expect(spot, 'a free place').toBeTruthy()
    for (let i = 0; i < 4 && g.builder.on; i++) { g.builder.put(); g.builder.look?.(1) }
    expect([s.folk.mechanic.raw, s.gear.weapon, s.bag.some((o: any) => o?.k === 'machete')]).toEqual([undefined, { k: 'wrench', n: 1, w: FOLK.mechanic.own[1] }, true])
    quiet()
    let given = false
    const heard: string[] = []
    run(9, () => { empty(); given ||= !!$('#floats').textContent?.includes('+1 ' + ITEMS.wrench.name); for (const t of plates()) if (t && !heard.includes(t)) heard.push(t) })
    expect([heard, given]).toEqual([[people.TALK.mechanic.gives, people.TALK.mechanic.bench], true])
    // The garage, its second level, the four parts, the motorcycle, the third level.
    const man = () => g.life.list.find((v: any) => v.k === 'mechanic').o, hand = () => { Object.assign(s, { x: man().x + 1, z: man().z, track: people.line(s, 'mechanic')?.line || 'main' }); g.use(man()); run(0.1); return plates() }
    const steps: [() => void, string][] = [[() => { s.built.push({ t: 'garage', x: -8, z: 6, rot: 0 }) }, 'up2'], [() => { s.built.at(-1).grade = 1 }, 'parts'], [() => { for (const k of ['frame', 'gastank', 'block']) s.chest[s.chest.indexOf(null)] = inv.make(k); s.chest[s.chest.indexOf(null)] = inv.make('tyre', 2) }, 'moto'], [() => { s.built.push({ t: 'moto', x: -8, z: 6, rot: 0, store: Array(30).fill(null) }) }, 'up3'],
      // And then the car in the yard: its room, its parts, the drawing. When it runs, he is content.
      [() => { s.built.find((b: any) => b.t === 'garage').grade = 2 }, 'carbay'], [() => { s.built.push({ t: 'carbay', x: 10, z: -9, rot: 0 }) }, 'roll'], [() => { s.built.at(-1).car = 1 }, 'hunt'], [() => { s.grom.on = { bigwheel: 1, radiator: 1, gearbox: 1, pump: 1, battery: 1 }; s.chest[s.chest.indexOf(null)] = inv.make('v8') }, 'plan'], [() => { s.chest[s.chest.indexOf(null)] = inv.make('plan') }, 'mount'], [() => { s.grom.on.v8 = 1 }, 'last']]
    for (const [now, word] of steps) { now(); run(5, empty); expect(hand(), word).toEqual([(people.TALK.mechanic as any)[word]]); run(5, empty) }
    expect(windows).toEqual([])
  })

  it('a new trace, news of an older game, a beaten horde and the first gun open no window either', async () => {
    delete s.count['call:trailer9']
    // The bunker has called him before, and nobody else is heard just now: one voice after the other.
    s.count['call:bunker'] = 1
    delete s.count.call; delete s.count['call:wagon10']
    // Somebody lives here already: before that nobody knocks in the wood.
    Object.assign(s, { x: 0, z: 8, folk: { mechanic: { x: -12, z: 12, t: 0 } } })
    quiet()
    run(4, () => { empty(); return s.count['call:trailer9'] })
    expect([text('#banner'), s.track, people.signal(s, 'trailer9').goal]).toEqual(['Где-то рядом живой человек' + people.WORDS.trailer9.call[0], 'trailer9', 'trailer9:9'])
    await sleep(700)
    expect(plain(text('#speech'))).toBe(people.WORDS.trailer9.call[1])
    // Whoever is after somebody else's wishes stays with them.
    s.folk = { smelter: { x: -12, z: 12, t: 0 } }
    s.track = 'ore'
    delete s.count['call:trailer9']
    s.count.called = -1e9
    quiet()
    run(4, () => { empty(); return s.count['call:trailer9'] })
    expect([s.count['call:trailer9'], s.track]).toEqual([1, 'ore'])
    s.news = { back: true, fog: true, guns: true, points: 3 }
    g.news()
    expect([text('.brought h3'), document.querySelectorAll('.brought li').length, s.news]).toEqual(['Пока вас не было', 3, undefined])
    // His things first, then the newest.
    expect(text('.brought li')).toMatch(/склад/i)
    // The first tap keeps the card, the next one closes it.
    $('.brought').click()
    expect($('.brought').className).toContain('kept')
    $('.brought').click()
    expect($('.brought')).toBeNull()
    Object.assign(s, { raid: 'horde', wave: 3, folk: {} })
    g.reserve.length = 0
    const f = g.spawn('walker', s.x + 1, s.z, { id: 'wave3x', alert: true })
    Object.assign(f, { hp: 1, wait: 99 })
    run(5, () => { g.attack(); return !s.wave })
    await sleep(1700)
    expect([text('#banner'), text('.brought h3'), document.querySelectorAll('.brought i b').length]).toEqual(['Побед над Ордой: 1Орда отбита', 'Награда', 5])
    // The first gun is in his hand at once, and he is told how often it fires.
    run(1, empty)
    s.count['once:gate'] = 0
    s.gift = [{ ...inv.make('pistol'), w: 8 }]
    g.use({ t: 'gift', x: s.x, z: s.z, r: 1, store: 'gift', name: 'Ящик' })
    ;($('[data-op=takeall]') as HTMLButtonElement).click()
    if (g.panel.mode) g.panel.close(true)
    expect([s.gear.gun?.k, s.gear.gun?.w]).toEqual(['pistol', 8])
    await sleep(250)
    expect(text('#toast')).toMatch(/^Пистолет в руках\. Осталось 8 выстрелов$/)
    expect(windows).toEqual(['store'])
  })
})
