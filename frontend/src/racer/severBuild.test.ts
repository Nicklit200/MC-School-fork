import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import * as T from 'three'
// @ts-ignore: plain JS game module
import { createWorld } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as yard from '../../sever/yard.js'
// @ts-ignore: plain JS game module
import { createBuilder } from '../../sever/builder.js'
// @ts-ignore: plain JS game module
import { BUILDS, FORT, ITEMS, LOOSE } from '../../sever/data.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// The screen without a picture: a canvas that accepts everything, a camera that really looks.
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
  vi.stubGlobal('Path2D', class {})
})

const Q = Math.PI / 2, said: string[] = []
let s: any, world: any, B: any, scene: any, cam: any, canvas: HTMLCanvasElement, still: boolean[], shoved: any[]
const root = () => document.getElementById('builder')!
const btn = (op: string) => root().querySelector<HTMLElement>('[data-b="' + op + '"]')
const press = (op: string) => { const b = btn(op); if (!b) throw new Error('no button ' + op); b.click() }
const key = (code: string) => B.key(new KeyboardEvent('keydown', { code }))
// The usual picture of the game first, then the mode takes over, as in the game.
const frames = (n = 12, dt = 0.05) => { for (let i = 0; i < n; i++) { cam.position.set(s.x + 6, 13.6, s.z + 8.3); cam.lookAt(s.x, 0.7, s.z); cam.updateMatrixWorld(); B.look(dt) } }
const finger = (type: string, x: number, y: number, id = 1, kind = 'touch') => canvas.dispatchEvent(Object.assign(new MouseEvent(type, { clientX: x, clientY: y }), { pointerId: id, pointerType: kind }))
const tap = (x: number, z: number, kind = 'touch') => { const [a, b] = B.onScreen(x, 0, z); finger('pointerdown', a, b, 1, kind); finger('pointerup', a, b, 1, kind) }
const drag = (from: number[], to: number[], kind = 'touch', wait = 30) => { finger('pointerdown', from[0], from[1], 1, kind); for (let i = 1; i < 9; i++) { finger('pointermove', from[0] + ((to[0] - from[0]) * i) / 8, from[1] + ((to[1] - from[1]) * i) / 8, 1, kind); frames(1) } frames(wait); finger('pointerup', to[0], to[1], 1, kind) }
// Puts it down as he does: if the picture has to move first, he presses once more.
const lay = () => { const n = s.built.length; for (let i = 0; i < 3 && B.hand && s.built.length === n; i++) { press('put'); frames(20) } }
const name = (o: any) => o && (o.spot || o.hole || (o.ruin && 'ruin') || o.t)
const of = (k: string) => world.objects.find((o: any) => o.spot === k || (o.built && o.t === k))
const begin = (more: object = {}) => {
  s = Object.assign(inv.fresh(), { x: 4.6, z: 4.4, step: 99 }, more)
  scene = new T.Scene()
  scene.fog = new T.Fog(0, 21, 40)
  world = createWorld(scene, s, true)
  cam = new T.PerspectiveCamera(30, 844 / 390, 1, 90)
  still = []; shoved = []; said.length = 0
  B = createBuilder({ s, R: { domElement: canvas = document.createElement('canvas'), shadowMap: {} }, cam, scene, sun: new T.DirectionalLight(), say: (t: string) => said.push(t), burst() {}, gainXp() {}, changed() {}, graded() { inv.note(s, 'up') }, improve: (b: any, fn: any) => fn(s, b), art: (k: string) => '<i data-art="' + k + '"></i>', source: (k: string) => 'где: ' + k, eye: () => new T.Vector3(s.x, 0, s.z), get world() { return world }, ahead: () => [s.x, s.z + 3], still: (on: boolean) => still.push(on), shove: (o: any) => shoved.push(o) })
}
const rich = (n = 60) => { s.chest = Object.keys(ITEMS).map((k) => ({ k, n })) }

describe('Sever build mode', () => {
  beforeAll(() => { vi.stubGlobal('innerWidth', 844); vi.stubGlobal('innerHeight', 390) })
  beforeEach(() => { document.body.innerHTML = '<div id="builder" hidden></div>'; begin() })

  it('lets the world stand still, shows almost the whole base and gives everything back in the end', () => {
    B.open()
    expect([still, document.body.className, root().hidden, root().querySelector('h2')!.textContent, btn('done')!.textContent]).toEqual([[true], 'building', false, 'Переставить вещи', 'Готово'])
    frames(14)
    // Of the ground from -20 to 20 most is on the screen, and nine tenths from as far away as he can go.
    const seen = () => { let n = 0; for (let x = -20; x <= 20; x++) for (let z = -20; z <= 20; z++) { const [a, b] = B.onScreen(x, 0, z); if (a > 0 && a < 844 && b > 0 && b < 390) n++ } return n / 41 ** 2 }
    expect(seen()).toBeGreaterThan(0.7)
    for (let i = 0; i < 3; i++) press('far')
    frames(20)
    expect(seen()).toBeGreaterThan(0.88)
    expect(scene.fog.near).toBeGreaterThan(60)
    press('done')
    expect([still, B.on, document.body.className, root().hidden, root().innerHTML]).toEqual([[true, false], false, '', true, ''])
    frames(14)
    // The camera is back where the game puts it, with the usual depth and shadows.
    expect([cam.far, +cam.position.x.toFixed(3), +cam.position.y.toFixed(3)]).toEqual([90, +(s.x + 6).toFixed(3), 13.6])
  })

  it('glides about half a second and never lets go of the base', () => {
    B.open()
    frames(1, 0.1)
    const early = cam.position.y
    frames(1, 0.1)
    expect(cam.position.y).toBeGreaterThan(early)
    expect(cam.position.y).toBeLessThan(33)
    frames(4, 0.1)
    expect(cam.position.y).toBeCloseTo(42 * 0.8)
    // One finger pans, but not away from the base.
    for (let i = 0; i < 12; i++) drag([700, 100], [100, 300], 'touch', 1)
    expect([Math.abs(B.view.x), Math.abs(B.view.z)].every((v) => v <= 20)).toBe(true)
    const at = [B.view.x, B.view.z]
    drag([200, 200], [420, 200], 'touch', 1)
    expect([B.view.x, B.view.z]).not.toEqual(at)
    expect(B.hand).toBeNull()
    // Two fingers come closer, and the ground between them stays where it is.
    B.view.x = B.view.z = 0
    frames(1)
    const [x0, y0] = B.onScreen(3, 0, 3)
    finger('pointerdown', x0 - 40, y0, 1); finger('pointerdown', x0 + 40, y0, 2)
    for (let i = 1; i < 9; i++) { finger('pointermove', x0 - 40 - i * 5, y0, 1); finger('pointermove', x0 + 40 + i * 5, y0, 2) }
    finger('pointerup', x0 - 80, y0, 1); finger('pointerup', x0 + 80, y0, 2)
    expect(B.view.d).toBeCloseTo(21, 0)
    frames(1)
    expect(Math.hypot(B.onScreen(3, 0, 3)[0] - x0, B.onScreen(3, 0, 3)[1] - y0)).toBeLessThan(6)
    for (let i = 0; i < 40; i++) canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, clientX: 400, clientY: 200 }))
    expect(B.view.d).toBe(14)
    for (let i = 0; i < 40; i++) canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, clientX: 400, clientY: 200 }))
    expect(B.view.d).toBe(58)
  })

  it('begins close to the thing he chose in the window, the whole base is a step away', () => {
    rich()
    B.open({ t: 'box' }); frames(14)
    expect([root().querySelector('h2')!.textContent, B.view.d, B.view.x, B.view.z]).toEqual(['Стройка', 23, B.hand.x, B.hand.z])
    // There is nothing to be done with yet: he puts it down or lets it be.
    expect([!!btn('done'), !!btn('back'), !!btn('put'), !!btn('turn')]).toEqual([false, true, true, true])
    // What it costs, and what he has.
    expect(root().querySelector('.price')!.textContent).toBe(Object.values(BUILDS.box.cost).map((n) => '60/' + n).join(''))
    for (let i = 0; i < 4; i++) { press('far'); frames(20) }
    expect(B.view.d).toBeCloseTo(58, 0)
    press('near'); frames(20)
    expect(B.view.d).toBeLessThan(45)
  })

  it('carries the real thing in green or red, turns it and puts it down where he taps', () => {
    rich()
    B.open({ t: 'box' }); frames()
    const h = B.hand
    expect([h.t, h.no, root().querySelector('header p')!.textContent, btn('put')!.classList.contains('dim')]).toEqual(['box', '', 'Перетащите или коснитесь места', false])
    tap(-5, 11)
    expect([h.x, h.z, s.built.length]).toEqual([-5, 11, 0])
    for (const rot of [1, 2, 3, 0]) { press('turn'); expect(h.rot).toBeCloseTo(rot * Q) }
    // On the screen it always turns onwards.
    expect(h.spin).toBeCloseTo(4 * Q)
    key('KeyR')
    tap(1.4, 0.6)
    expect([h.no, root().querySelector('header p')!.className, btn('put')!.classList.contains('dim')]).toEqual(['Мешает: костёр', 'bad', true])
    press('put')
    expect(s.built.length).toBe(0)
    tap(-5, 11)
    key('Enter')
    expect([B.hand, s.built.map((b: any) => [b.t, b.x, b.z, b.rot]), name(shoved.at(-1))]).toEqual([null, [['box', -5, 11, Q]], 'box'])
    // It was paid for, and the game goes on.
    expect([inv.count(s, 'plank'), B.on, still]).toEqual([56, false, [true, false]])
    // Out of the hand nothing is left in the picture.
    expect(world.objects.filter((o: any) => o.t === 'box').length).toBe(1)
  })

  it('shows a thing beside the finger that drags it, and lets a second thumb turn it', () => {
    rich()
    B.open({ t: 'bench' }); frames()
    Object.assign(B.view, { x: 0, z: 4, d: 40 }); frames(1)
    tap(-4, 9)
    const [x, y] = B.onScreen(-4, 0, 9)
    finger('pointerdown', x, y)
    for (let i = 1; i < 6; i++) { finger('pointermove', x + i * 12, y - i * 4); frames(1) }
    frames(30)
    const [a, b] = B.onScreen(B.hand.x, 0, B.hand.z), away = Math.hypot(a - (x + 60), b - (y - 20))
    expect(away).toBeGreaterThan(40)
    expect(b).toBeLessThan(y - 20)
    btn('turn')!.dispatchEvent(Object.assign(new MouseEvent('pointerdown', { bubbles: true, cancelable: true }), { isPrimary: false, pointerType: 'touch' }))
    expect(B.hand.rot).toBeCloseTo(Q)
    finger('pointerup', x + 60, y - 20)
    expect([B.hand.t, s.built.length]).toEqual(['bench', 0])
    // With the mouse nothing is hidden, so it stays right under the pointer. A second click puts it down.
    tap(-4, 9, 'mouse')
    drag(B.onScreen(-4, 0, 9), B.onScreen(-8, 0, 12), 'mouse', 1)
    expect([B.hand.x, B.hand.z]).toEqual([-8, 12])
    tap(-8, 12, 'mouse')
    expect(s.built.map((v: any) => [v.t, v.x, v.z])).toEqual([['bench', -8, 12]])
  })

  it('closes the gaps of the house one after the other and goes on in a row', () => {
    rich()
    B.open({ t: 'wall' }); frames()
    const laid = [] as number[][]
    for (let i = 0; i < 6; i++) { laid.push([B.hand.x, B.hand.z]); expect(B.hand.no).toBe(''); lay() }
    expect(laid.slice(0, 4).map(String).sort()).toEqual(['11,-7', '17,-3', '6,-4', '8,-4'])
    expect(Math.hypot(laid[5][0] - laid[4][0], laid[5][1] - laid[4][1])).toBe(2)
    expect([s.built.every(inv.isFort), s.count['build:fort']]).toEqual([true, 6])
    // Now there is something to be done with. It ends then, or with the material.
    expect(btn('done')!.textContent).toBe('Готово')
    s.chest = [{ k: 'log', n: 3 }]
    B.aim(-10, 12)
    lay()
    expect([B.hand, s.built.length, B.on]).toEqual([null, 7, false])
  })

  it('builds nothing he does not see: the picture goes to the next wall, the first press only shows it', () => {
    rich()
    B.open({ t: 'wall' }); frames()
    B.aim(-3, 12); frames()
    const clear = () => { const [a, b] = B.onScreen(B.hand.x, 0, B.hand.z); return a >= 60 && a <= 734 && b >= 90 && b <= 306 }
    for (let i = 0; i < 7; i++) { lay(); expect(clear(), 'wall ' + i + ' at ' + B.hand.x + ':' + B.hand.z).toBe(true) }
    expect(s.built).toHaveLength(7)
    // He drags the ground until the wall is gone, and presses: it comes back, and only then it is built.
    const [a, b] = B.onScreen(B.hand.x, 0, B.hand.z)
    B.view.d = 14
    drag([a > 422 ? a - 200 : a + 200, 60], [a > 422 ? 780 : 60, b > 195 ? 380 : 60], 'touch', 1)
    for (let i = 0; i < 4; i++) drag([700, 60], [100, 300], 'touch', 1)
    frames()
    if (!clear()) { press('put'); expect(s.built).toHaveLength(7); frames(20); expect(clear()).toBe(true) }
    press('put')
    expect(s.built).toHaveLength(8)
  })

  it('comes closer to what he has chosen, not to the middle of the yard', () => {
    B.open(); frames()
    tap(4.6, -11.2)
    for (let i = 0; i < 4; i++) { press('near'); frames(20) }
    const [a, b] = B.onScreen(B.picked.x, 0, B.picked.z)
    expect([B.view.d < 16, Math.abs(a - 422) < 60, Math.abs(b - 195) < 60]).toEqual([true, true, true])
    // Then the ground is his again.
    drag([300, 200], [420, 200], 'touch', 1)
    frames(10)
    expect(Math.abs(B.onScreen(B.picked.x, 0, B.picked.z)[0] - a)).toBeGreaterThan(80)
  })

  it('keeps a turn that was made in the hand, and takes back a slip before two fingers', () => {
    B.open(); frames()
    const chair = of('chair'), from = chair.rot
    B.choose(chair); B.redraw()
    press('move'); B.aim(-6, 12)
    for (let i = 0; i < 3 && B.hand; i++) { press('put'); frames(20) }
    const now = chair.rot
    press('move'); press('turn')
    press('done')
    expect([chair.x, chair.z, chair.rot === now, inv.fresh && s.spots.chair?.[2] === chair.rot]).toEqual([-6, 12, false, true])
    expect(from).toBeDefined()
    // Two fingers want to come closer. The first one lands on the chair a moment earlier and slips.
    frames(14); B.open(); frames()
    tap(-6, 12)
    const [x, y] = B.onScreen(-6, 0, 12), before = JSON.stringify([chair.x, chair.z, chair.rot, s.spots])
    finger('pointerdown', x, y, 1); finger('pointermove', x + 30, y + 4, 1)
    frames(1)
    finger('pointerdown', x + 120, y, 2)
    expect([B.hand, name(B.picked), JSON.stringify([chair.x, chair.z, chair.rot, s.spots]) === before]).toEqual([null, 'chair', true])
    finger('pointerup', x + 30, y + 4, 1); finger('pointerup', x + 120, y, 2)
  })

  it('selects what stands, moves it, turns it and keeps the way back', () => {
    B.open(); frames()
    tap(4.6, -11.2)
    expect([name(B.picked), root().querySelector('.what')!.textContent, !!btn('scrap'), !!btn('grade')]).toEqual(['sofa', 'ДиванИз старого дома', false, false])
    press('move')
    expect([name(B.hand.o), world.objects.includes(B.hand.o)]).toEqual(['sofa', false])
    B.aim(-6, 12)
    press('back')
    // Nothing happened, and it is still selected.
    expect([of('sofa').x, of('sofa').z, of('sofa').g.visible, s.spots, name(B.picked)]).toEqual([4.6, -11.2, true, {}, 'sofa'])
    // A thing that is selected can be dragged at once.
    drag(B.onScreen(4.6, 0, -11.2), B.onScreen(6, 0, -8), 'mouse', 1)
    expect(B.hand.o.spot).toBe('sofa')
    B.aim(-6, 12)
    press('put')
    expect([s.spots.sofa, name(B.picked)]).toEqual([[-6, 12, 0], 'sofa'])
    press('turn')
    expect(s.spots.sofa).toEqual([-6, 12, Q])
    frames(8)
    expect(of('sofa').g.rotation.y).toBeCloseTo(Q)
    // Where there is no room to turn it comes into the hand and shows why.
    expect(yard.move(world, s, of('sofa'), { x: 4.6, z: -11.2, rot: 0 })).toBe(true)
    press('turn')
    expect([name(B.hand?.o), B.hand?.no, !!of('sofa')]).toEqual(['sofa', 'Здесь стена дома', false])
    key('Escape')
    expect([of('sofa').x, of('sofa').rot]).toEqual([4.6, 0])
    // The well stays, and he is told so.
    B.choose(null); tap(-0.8, -7.8)
    expect([B.picked, said.at(-1)]).toEqual([null, 'Колодец: останется на своём месте'])
  })

  it('upgrades, mends and takes away, but no shelf that is still needed', () => {
    rich()
    B.open(); frames()
    const w = yard.build(world, s, { t: 'wall', x: -8, z: 12, rot: 0 })
    w.hp = 20
    tap(-8, 12)
    expect([name(B.picked), root().querySelector('.what small')!.textContent]).toEqual(['wall', 'Дерево, 20 из 90'])
    press('mend'); expect(w.hp).toBe(90)
    press('mend'); expect(said.at(-1)).toBe('Стена цела')
    press('grade'); expect([w.grade, w.hp, s.count.up]).toEqual([1, 220, 1])
    // Taking away asks once more and says what comes back.
    press('scrap')
    expect([s.built.length, btn('scrap')!.textContent, root().querySelector('.what small')!.textContent]).toEqual([1, 'Точно?', 'Вернётся: сосновое бревно 2, известняк 2'])
    press('scrap'); expect([s.built.length, B.picked]).toEqual([0, null])
    // More things than the other shelves can hold: this one has to stay until some of them are gone.
    yard.build(world, s, { t: 'smallbox', x: -5, z: 12, rot: 0 })
    s.chest = Array.from({ length: 17 }, () => ({ k: 'steel', n: 20 }))
    B.choose(of('smallbox')); B.redraw()
    press('scrap'); press('scrap')
    expect([said.at(-1), s.built.length, inv.sumOf(s.chest, 'steel')]).toEqual(['На складе слишком много вещей: освободите мест 2', 1, 340])
    s.chest.length = 12
    press('scrap'); press('scrap')
    // Logs of the wall and of the shelf.
    expect([s.built.length, inv.sumOf(s.chest, 'steel'), inv.count(s, 'log')]).toEqual([0, 240, yard.half('wall').log + yard.half('smallbox').log])
  })

  it('puts broken walls together with a tap: those of the house and what is left of his own', () => {
    B.open(); frames()
    tap(8, -4)
    expect([name(B.picked), root().querySelector('.what b')!.textContent, btn('fix:mend')!.textContent]).toEqual(['8:-4', 'Сломанная стена', '0/42Собрать стену'])
    press('fix:mend')
    expect([said.at(-1), s.mended]).toEqual(['Не хватает: сосновое бревно 4', []])
    rich()
    press('fix:mend')
    expect([s.mended, B.picked, s.count['build:fort']]).toEqual([['8:-4'], null, 1])
    const b = yard.build(world, s, { t: 'gate', x: -8, z: 12, rot: Q }), o = of('gate')
    s.built.splice(s.built.indexOf(b), 1); world.remove(o); o.g.removeFromParent(); yard.crumble(world, s, b)
    tap(-8, 12)
    expect([root().querySelector('.what b')!.textContent, !!btn('fix:rebuild'), !!btn('fix:sweep')]).toEqual(['Обломки ворот', true, true])
    press('fix:rebuild')
    expect([s.ruins, s.built[0].t, s.built[0].rot, s.built[0].grade]).toEqual([[], 'gate', Q, 0])
  })

  it('goes straight back to the game when he only came to put one thing down', () => {
    rich()
    B.open({ t: 'bench' }); frames()
    // Before his feet.
    expect([B.hand.t, B.hand.x, Math.abs(B.hand.z - 7.4) < 1.5]).toEqual(['bench', 4.5, true])
    press('put')
    expect([B.on, still, s.built.length]).toEqual([false, [true, false], 1])
    B.open({ t: 'saw' }); press('back')
    expect([B.on, s.built.length]).toEqual([false, 1])
    // Walls go on until he has enough.
    B.open({ t: 'wall' }); press('put')
    expect([B.on, B.hand.t]).toEqual([true, 'wall'])
    key('Escape')
    expect(B.on).toBe(false)
  })

  it('says so when he leaves with something in his hand, and does not lose it', () => {
    rich()
    B.open({ t: 'box' }); frames()
    tap(-5, 11); key('KeyB')
    expect([B.on, s.built.length, said.at(-1)]).toEqual([false, 0, 'Не поставлено: полка'])
    // Whoever presses the button for it knows that.
    said.length = 0
    B.open({ t: 'box' }); frames(); tap(-5, 11); press('back')
    expect([B.on, s.built.length, said]).toEqual([false, 0, []])
    // What he was moving stays where he left it when it fits, otherwise where it was.
    B.open(); frames()
    B.choose(of('chest')); B.redraw(); press('move'); tap(-5, 11); key('KeyB')
    expect([B.on, s.spots.chest]).toEqual([false, [-5, 11, Q]])
    B.open(); frames()
    B.choose(of('chest')); B.redraw(); press('move'); tap(1.4, 0.6); press('done')
    expect([s.spots.chest, of('chest').x, said.at(-1)]).toEqual([[-5, 11, Q], -5, 'Старая полка: на старом месте'])
  })

  it('has a picture, a name and four or two ways for everything that can be moved', () => {
    rich()
    B.open(); frames()
    for (const k of Object.keys(LOOSE)) {
      B.choose(of(k)); B.redraw()
      expect([root().querySelector('.what b')!.textContent, !!root().querySelector('.what [data-art]'), !!btn('move'), !!btn('turn')], k).toEqual([LOOSE[k], true, true, true])
      press('move')
      const seen = new Set<string>()
      for (let i = 0; i < 4; i++) { press('turn'); seen.add(B.hand.rot.toFixed(2)) }
      expect(seen.size, k).toBe(k === 'rug' ? 2 : 4)
      press('back')
    }
    B.close()
    for (const t of Object.keys(BUILDS)) { B.open({ t }); expect(root().querySelector('.what b')!.textContent, t).toBe(BUILDS[t].name); const seen = new Set<string>(); for (let i = 0; i < 4; i++) { press('turn'); seen.add(B.hand.rot.toFixed(2)) } expect(seen.size, t).toBe(FORT.includes(t) || t === 'floor' ? 2 : 4); press('back') }
  })
})
