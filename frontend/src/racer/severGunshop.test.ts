import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { ITEMS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { FITS, IDS, MODS, placesOf } from '../../sever/gunmods.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// He works on his guns at the bench, in the real game: only the renderer is made of paper. A robot has one finger.
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
  // Every picture is another one, so that a test can tell them apart.
  let drawn = 0
  HTMLCanvasElement.prototype.toDataURL = () => 'data:,' + ++drawn
  Element.prototype.setPointerCapture = () => {}
  Object.assign(globalThis, { Path2D: class {} })
  // The next picture is drawn when a test asks for it: loop().
  window.requestAnimationFrame = (loop) => { Object.assign(window, { loop }); return 0 }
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
const gun = (k: string, w: number, ...list: string[]) => ({ k, n: 1, w, ...(list.length ? { mods: list } : {}) })

describe('Sever: he works on his guns', () => {
  // touch: on a phone every touch has a number of its own, also when it is the same finger.
  let g: any, s: any, touch = 3
  const $ = (q: string) => document.querySelector(q) as HTMLElement
  const t = () => g.gunshop.now, run = (sec: number) => { for (let i = 0; i < Math.round(sec * 60); i++) t()?.step(1 / 60) }
  const finger = (type: string, [x, y]: At, id = 0, on: Element = t()?.el) => { if (!id && type === 'pointerdown') touch++; return on?.dispatchEvent(Object.assign(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true }), { pointerId: id || touch, pointerType: 'touch' })) }
  const field = (at: string) => $('#gunshop .field[data-at="' + at + '"]')
  const touch1 = (e: Element, at: At = [50, 50]) => { finger('pointerdown', at, 0, e); finger('pointerup', at); run(0.05) }
  // The card of a part lies in the row of its place: first he goes near that.
  const near = (at: string) => { if (t().place !== at) { touch1(field(at)); run(0.5) } }
  const card = (id: string) => { near(MODS[id].at); return $('#gunshop .part[data-id="' + id + '"]') }
  const tap = (id: string) => touch1(card(id)), golden = () => $('#gunshop .do') as HTMLButtonElement
  const off = (id: string) => { near(MODS[id].at); if (t().picked !== id) tap(id); golden().click(); run(1.5) }
  // Takes a part out of its card and leads it to its place. far: so far beside it he lets go.
  const lead = (id: string, far = 0) => {
    const c = card(id), a: At = [360, 340], z = t().spot(id) as At
    finger('pointerdown', a, 0, c)
    finger('pointermove', [a[0], a[1] - 14])
    for (let i = 1; i <= 20 && t().held; i++) { finger('pointermove', [a[0] + ((z[0] + far - a[0]) * i) / 20, a[1] + ((z[1] + 30 - a[1]) * i) / 20]); t().step(1 / 60) }
  }
  // Turns or pushes it home.
  const fasten = (id: string, most = 200) => {
    run(1.1)
    if (t().phase !== 'fasten') return 0
    const z = t().spot(id) as At
    let n = 0
    finger('pointerdown', [z[0] + 44, z[1] + (MODS[id].at === 'mag' ? 60 : 0)])
    for (; n < most && t().phase === 'fasten'; n++) { finger('pointermove', MODS[id].at === 'mag' ? [z[0] + 44, z[1] + 60 - n * 6] : [z[0] + Math.cos(n * 0.3) * 44, z[1] + Math.sin(n * 0.3) * 44]); t().step(1 / 60) }
    finger('pointerup', z)
    run(0.5)
    return n
  }
  const put = (id: string) => { lead(id); const n = fasten(id); return n }
  const wipe = (most = 400) => {
    // It swings to its side first.
    run(0.9)
    const [a, z] = t().barrel() as At[]
    let n = 0
    finger('pointerdown', a)
    for (; n < most && t().phase === 'care'; n++) { const u = Math.abs(((n / 24) % 2) - 1); finger('pointermove', [z[0] + (a[0] - z[0]) * u, z[1] + (a[1] - z[1]) * u]); t().step(1 / 60) }
    finger('pointerup', z)
    run(1.2)
    return n
  }
  const has = (k: string) => inv.count(s, k)

  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const game = await import('../../sever/game.js')
    await game.ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  }, 60000)
  beforeEach(() => {
    Object.assign(window, { innerWidth: 734, innerHeight: 373 })
    if (g.panel.mode) g.panel.close(true)
    g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
    for (const k of Object.keys(s.count)) if (/^(fit|care|hint:gunfit)/.test(k)) delete s.count[k]
    Object.assign(s, { hands: {}, folk: {}, skills: {}, zone: 0, step: 99, town: undefined, built: [{ t: 'gunbench', x: 6, z: 6, rot: 0, grade: 2 }] })
    Object.assign(s.gear, { gun: gun('pistol', 400), quick: null, weapon: null, back: { k: 'pack', n: 1 } })
    s.bag.fill(null)
    s.chest = Array.from({ length: 30 }, () => null)
    IDS.forEach((id: string, i: number) => { s.chest[i] = { k: id, n: 1 } })
    for (const [i, k] of ['cloth', 'spring', 'birchplank', 'copperbar', 'rope', 'nails', 'steel'].entries()) s.chest[10 + i] = { k, n: 9 }
  })
  // One that has failed on the road does not take the next ones with it.
  afterEach(() => { if (g.runner) g.runner.end(false, 'quit'); g.gunshop.close(); if (g.panel.mode) g.panel.close(true) })

  it('opens at his own bench and nowhere else, shows what fits and the world stands still', () => {
    s.built = []
    expect(g.gunshop.open('pistol')).toBe(false)
    s.built = [{ t: 'gunbench', x: 6, z: 6, rot: 0, grade: 0 }]
    expect(g.gunshop.open('pistol')).toBe(true)
    expect(document.body.classList.contains('tuning')).toBe(true)
    expect([...document.querySelectorAll('#gunshop .field')].map((e) => (e as HTMLElement).dataset.at)).toEqual(placesOf('pistol'))
    expect([$('#gunshop h1').textContent, g.paused]).toEqual(['Пистолет', true])
    // A second one on top of it does not open.
    expect(g.gunshop.open('pistol')).toBe(false)
    g.gunshop.close()
    expect([$('#gunshop'), document.body.classList.contains('tuning'), g.gunshop.on]).toEqual([null, false, false])
  })

  it('comes from the button on the gun he has, and goes back to that page', () => {
    g.panel.open('craft', { tab: 'gunbench', recipe: 'pistol' })
    const b = $('.plan .yours button') as HTMLButtonElement
    expect([b.textContent, !!$('.card.yours')]).toEqual(['Улучшить', true])
    b.click()
    expect(g.gunshop.on).toBe(true)
    ;($('#gunshop .shut') as HTMLButtonElement).click()
    expect([g.gunshop.on, g.panel.mode, !!$('.plan .yours')]).toEqual([false, 'craft', true])
    // The same from the page of a part that lies ready.
    g.panel.open('craft', { tab: 'gunbench', recipe: 'laser' })
    ;($('.plan .yours button') as HTMLButtonElement).click()
    expect([t().gun.k, t().told]).toEqual(['pistol', 'Попадает чаще, но луч вас выдаёт'])
  })

  it('is the same in the smithy that stands in the place of the bench: his guns first, the parts among the weapons', () => {
    Object.assign(s, { town: { day: 0 }, built: [{ t: 'smithy', x: 6, z: 6, rot: 0, grade: 1 }], folk: { gunsmith: { x: -11, z: 0, rot: 0 } } })
    g.panel.open('craft', { tab: 'smithy', recipe: 'pistol' })
    expect([!!$('.hall .card.yours'), !!$('.plan .yours button')]).toEqual([true, true])
    const names = [...document.querySelectorAll('.hall .list > *')].map((e) => (e.tagName === 'H3' ? '# ' + e.textContent : (e as HTMLElement).dataset.op)), from = names.indexOf('# Оружие'), to = names.findIndex((v, i) => i > from && v?.startsWith('# '))
    expect(from).toBeGreaterThanOrEqual(0)
    for (const id of IDS) expect(names.slice(from, to < 0 ? undefined : to), id).toContain('recipe:' + id)
    ;($('.plan .yours button') as HTMLButtonElement).click()
    expect(g.gunshop.on).toBe(true)
    g.gunshop.close()
    expect(g.panel.mode).toBe('craft')
    Object.assign(s, { town: undefined, folk: {} })
  })

  it('puts on everything that fits with his own hand, and counts it only when it sits', () => {
    for (const k of ['pistol', 'smg', 'rifle', 'shotgun', 'crossbow', 'minigun', 'carbine']) {
      s.gear.gun = gun(k, 100)
      g.gunshop.open(k)
      for (const id of FITS[k]) {
        if (!has(id)) s.chest[20] = { k: id, n: 1 }
        const was = has(id), on = [...(s.gear.gun.mods || [])]
        run(0.2)
        lead(id)
        // What was in its place comes off first.
        run(1.1)
        expect([t().phase, has(id)], k + ' ' + id).toEqual(['fasten', was])
        // Nothing is his gun's yet.
        expect(s.gear.gun.mods || []).toEqual(on)
        expect(fasten(id), k + ' ' + id).toBeGreaterThan(5)
        expect([t().phase, s.gear.gun.mods.includes(id), has(id)], k + ' ' + id).toEqual(['free', true, was - 1])
        expect(t().told).toBe(ITEMS[id].note.replace(/\.$/, ''))
      }
      // In every place the last one, and every one of them is to be seen.
      expect(new Set(s.gear.gun.mods.map((id: string) => MODS[id].at)).size).toBe(s.gear.gun.mods.length)
      expect([...t().fitted].sort()).toEqual([...s.gear.gun.mods].sort())
      g.gunshop.close()
    }
  })

  it('may be turned home with another touch: people let go as soon as it has clicked in, or a little before that', () => {
    for (const [k, id] of [['pistol', 'silencer'], ['smg', 'laser'], ['rifle', 'bigmag']]) for (const when of ['near', 'while it glides', 'when it sits']) {
      if (!has(id)) s.chest[21] = { k: id, n: 1 }
      s.gear.gun = gun(k, 100)
      g.gunshop.open(k)
      run(0.2)
      if (when === 'near') {
        const c = card(id), a: At = [360, 340], z = t().spot(id) as At
        finger('pointerdown', a, 0, c)
        for (let i = 1; i <= 6; i++) { finger('pointermove', [a[0] + ((z[0] + 40 - a[0]) * i) / 6, a[1] + ((z[1] + 50 - a[1]) * i) / 6]); t().step(1 / 60) }
        expect(t().held).toBe(id)
        finger('pointerup', [z[0] + 40, z[1] + 50])
      } else { lead(id); if (when === 'when it sits') run(1.1); finger('pointerup', t().spot(id)) }
      run(1.1)
      expect(t().phase, k + ' ' + when).toBe('fasten')
      fasten(id)
      expect([t().phase, s.gear.gun.mods], k + ' ' + when).toEqual(['free', [id]])
      g.gunshop.close()
    }
  })

  it('pushes a magazine home from wherever his finger begins, also from the cards below it', () => {
    g.gunshop.open('pistol')
    lead('bigmag')
    finger('pointerup', t().spot('bigmag'))
    run(1.1)
    expect(t().phase).toBe('fasten')
    finger('pointerdown', [360, 340], 0, $('#gunshop .part'))
    for (let i = 1; i < 20; i++) { finger('pointermove', [360, 340 - i * 8]); t().step(1 / 60) }
    finger('pointerup', [360, 190])
    run(0.5)
    expect([t().phase, s.gear.gun.mods]).toEqual(['free', ['bigmag']])
  })

  it('gives back what was in that place before', () => {
    s.gear.gun = gun('smg', 1500, 'silencer')
    g.gunshop.open('smg')
    put('longbarrel')
    expect([s.gear.gun.mods, has('silencer'), has('longbarrel')]).toEqual([['longbarrel'], 2, 0])
  })

  it('goes back into its card when he lets go of it somewhere else, or when he leaves in the middle', () => {
    g.gunshop.open('pistol')
    lead('silencer', -260)
    finger('pointerup', [40, 330])
    run(0.6)
    expect([t().phase, t().fitted, has('silencer'), s.gear.gun.mods]).toEqual(['free', [], 1, undefined])
    lead('silencer')
    run(0.6)
    expect(t().phase).toBe('fasten')
    g.gunshop.close()
    expect([has('silencer'), s.gear.gun]).toEqual([1, gun('pistol', 400)])
    // Another window in the middle of it, as on a phone: it hangs on nothing.
    g.gunshop.open('pistol')
    finger('pointerdown', [360, 340], 0, card('laser'))
    finger('pointermove', [360, 320])
    expect(t().held).toBe('laser')
    window.dispatchEvent(new Event('blur'))
    run(0.5)
    expect([t().held, t().phase]).toEqual(['', 'free'])
  })

  it('goes quicker from the third time on', () => {
    g.gunshop.open('pistol')
    const first = put('silencer'), second = put('laser'), third = put('bigmag')
    expect(s.count.fit).toBe(3)
    for (const id of ['silencer', 'laser']) off(id)
    const later = put('silencer')
    expect([first > 30, second > 30, third > 5]).toEqual([true, true, true])
    expect(later).toBeLessThan(first * 0.55)
  })

  it('takes a part off again at its place, and it lies on his shelves', () => {
    s.gear.gun = gun('pistol', 300, 'silencer', 'bigmag')
    s.chest = Array.from({ length: 12 }, () => null)
    g.gunshop.open('pistol')
    near('muzzle')
    // What is on it is what the row speaks of, and nothing is taken off by looking at it.
    expect([t().picked, golden().textContent, t().ghost, s.gear.gun.mods]).toEqual(['silencer', 'Снять', '', ['silencer', 'bigmag']])
    golden().click()
    run(1.6)
    expect([s.gear.gun, has('silencer'), t().fitted]).toEqual([gun('pistol', 300, 'bigmag'), 1, ['bigmag']])
    off('bigmag')
    expect([s.gear.gun, has('bigmag')]).toEqual([gun('pistol', 200), 1])
  })

  it('leads to the recipe of what he does not have', () => {
    s.chest = Array.from({ length: 12 }, () => null)
    g.gunshop.open('pistol')
    tap('laser')
    expect([t().told, golden().hidden, golden().textContent]).toEqual(['Попадает чаще, но луч вас выдаёт', false, 'Сделать'])
    // And it cannot be lifted out of its card.
    finger('pointerdown', [360, 340], 0, card('laser'))
    finger('pointermove', [360, 300])
    expect(t().held).toBe('')
    finger('pointerup', [360, 300])
    golden().click()
    expect([g.gunshop.on, g.panel.mode, $('.plan h2')?.textContent]).toEqual([false, 'craft', 'Лазер'])
  })

  it('wipes a jammed one clean, and only then it has cost him anything', () => {
    s.gear.gun = gun('pistol', 0, 'laser')
    g.gunshop.open('pistol')
    expect([$('#gunshop .care').hidden, $('#gunshop .care').classList.contains('jam'), $('#gunshop .care .go').textContent]).toEqual([false, true, 'Починить'])
    expect(Math.max(...t().lanes)).toBeLessThan(0.2)
    ;($('#gunshop .care .go') as HTMLButtonElement).click()
    expect([t().phase, t().told, has('cloth')]).toEqual(['care', 'Протрите ствол тряпкой', 9])
    const n = wipe()
    expect(n).toBeGreaterThan(20)
    expect(n).toBeLessThan(150)
    expect([t().phase, s.gear.gun, has('cloth'), has('spring')]).toEqual(['free', { ...gun('pistol', 160, 'laser'), fix: 1 }, 8, 8])
    expect([t().told, $('#gunshop .care').hidden, Math.min(...t().lanes)]).toEqual(['Пистолет снова в строю', true, 1])
  })

  it('takes one that has served apart: what is on it and what is still good lie on the shelves, and the next gun is before him', () => {
    s.gear.gun = { ...gun('pistol', 0, 'laser'), fix: 3 }
    s.gear.quick = gun('smg', 300)
    const before = ['laser', 'tube', 'cloth', 'spring'].map(has)
    g.gunshop.open('pistol')
    expect([$('#gunshop h1').textContent, $('#gunshop .care').hidden, $('#gunshop .care .go').textContent, document.querySelectorAll('#gunshop .care .need').length]).toEqual(['Пистолетотслужил', false, 'Разобрать', 2])
    ;($('#gunshop .care .go') as HTMLButtonElement).click()
    run(0.8)
    expect([s.gear.gun, t().gun.k, t().phase, t().told]).toEqual([null, 'smg', 'free', 'Детали на складе'])
    expect(['laser', 'tube', 'cloth', 'spring'].map(has)).toEqual([before[0] + 1, before[1] + 1, before[2], before[3]])
  })

  it('says of a jammed one that it is jammed, and with too little for mending it says what is missing and leads to where that is made', () => {
    s.gear.gun = gun('pistol', 0)
    s.gear.quick = gun('smg', 300)
    s.built.push({ t: 'furnace', x: 9, z: 6, rot: 0, grade: 0 })
    const none = (k: string) => { s.chest = s.chest.map((o: any) => (o?.k === k ? null : o)) }
    none('spring')
    g.gunshop.open('pistol')
    expect([$('#gunshop h1').textContent, !!$('#gunshop header em.jam'), document.querySelectorAll('#gunshop .rack i.jam').length]).toEqual(['Пистолетзаклинило', true, 1])
    const go = () => $('#gunshop .care .go') as HTMLButtonElement, more = () => $('#gunshop .line button') as HTMLButtonElement
    // It does not call him, and it is not dead either: a tap tells him what is missing.
    expect([go().classList.contains('off'), go().disabled]).toEqual([true, false])
    go().click()
    expect([t().phase, t().told, more().hidden, has('cloth'), s.gear.gun.w]).toEqual(['free', 'Не хватает: пружина', false, 9, 0])
    // The picture of a thing says what it is.
    ;($('#gunshop .care .need[data-r="need:cloth"]') as HTMLButtonElement).click()
    expect([t().told, more().hidden]).toEqual(['Ткань', true])
    ;($('#gunshop .care .need.no') as HTMLButtonElement).click()
    more().click()
    expect([g.gunshop.on, g.panel.mode, $('.plan h2')?.textContent]).toEqual([false, 'craft', 'Пружина'])
    g.panel.close(true)
    // What is made by hand has its page as well.
    s.chest[20] = { k: 'spring', n: 3 }
    none('cloth')
    g.gunshop.open('pistol')
    go().click()
    expect(t().told).toBe('Не хватает: ткань')
    more().click()
    expect([g.panel.mode, $('.plan h2')?.textContent]).toEqual(['craft', 'Ткань'])
  })

  it('leads the rag along the barrel, and not through the air below it', () => {
    for (const k of ['pistol', 'smg', 'rifle', 'shotgun']) {
      s.gear.gun = gun(k, 0)
      g.gunshop.open(k)
      run(1)
      t().care()
      run(1)
      const [[, a], [, b]] = t().barrel() as At[], [, mouth] = t().spot(FITS[k].includes('silencer') ? 'silencer' : 'longbarrel') as At
      expect(Math.abs((a + b) / 2 - mouth), k).toBeLessThan(6)
      g.gunshop.close()
    }
  })

  it('gives the part to the hand that wants it while the thumb of the other one rests on the glass', () => {
    g.gunshop.open('pistol')
    finger('pointerdown', [90, 300], 900)
    for (let i = 0; i < 5; i++) finger('pointermove', [90 + i * 5, 300], 900)
    lead('silencer')
    expect(['fasten', 'seat', 'free']).toContain(t().phase)
    run(1)
    expect(t().phase).toBe('fasten')
    finger('pointerup', [90, 300], 900)
    expect(t().phase).toBe('fasten')
  })

  it('turns under his finger all the way round, runs on a little, and a tap on another one changes the gun', () => {
    s.gear.quick = gun('smg', 500)
    g.gunshop.open('pistol')
    run(1)
    const was = t().turn.yaw
    finger('pointerdown', [360, 150]); for (let i = 1; i < 30; i++) { finger('pointermove', [360 + i * 9, 150]); t().step(1 / 60) } finger('pointerup', [630, 150])
    expect(t().turn.yaw - was).toBeGreaterThan(2)
    expect([...document.querySelectorAll('#gunshop .rack button')].length).toBe(2)
    ;($('#gunshop .rack button:not(.on)') as HTMLButtonElement).click()
    expect([t().gun.k, $('#gunshop h1').textContent, document.querySelectorAll('#gunshop .field').length]).toEqual(['smg', 'Автомат', 3])
  })

  it('changes nothing when he goes while one part comes off for another one, or while it flies home', () => {
    s.gear.gun = gun('smg', 1500, 'silencer', 'laser')
    g.gunshop.open('smg')
    const was = [has('silencer'), has('longbarrel')]
    lead('longbarrel')
    run(0.1)
    expect(t().phase).toBe('seat')
    g.gunshop.close()
    expect([s.gear.gun, has('silencer'), has('longbarrel')]).toEqual([gun('smg', 1500, 'silencer', 'laser'), ...was])
    g.gunshop.open('smg')
    lead('longbarrel')
    run(1.1)
    expect(t().phase).toBe('fasten')
    // The page is gone, and comes again: what was written down is what he had.
    const again = inv.restore(JSON.stringify(s), null)
    g.gunshop.close()
    expect([again.gear.gun, again.chest.filter((o: any) => o?.k === 'longbarrel').length]).toEqual([gun('smg', 1500, 'silencer', 'laser'), was[1]])
    // What he takes off is his at once, also when he does not wait until it lies there.
    g.gunshop.open('smg')
    near('rail')
    golden().click()
    g.gunshop.close()
    expect([s.gear.gun, has('laser')]).toEqual([gun('smg', 1500, 'silencer'), 2])
  })

  it('works on a gun he has found as well, without its blueprint', () => {
    const plans = s.plans
    s.plans = {}
    s.gear.gun = gun('rifle', 0, 'laser')
    g.panel.open('craft', { tab: 'gunbench', recipe: 'rifle' })
    expect([!!$('.plan.dark'), $('.plan .yours')?.textContent]).toEqual([true, 'Винтовка: заклинилоПочинить'])
    ;($('.plan .yours button') as HTMLButtonElement).click()
    expect([g.gunshop.on, t().gun.k]).toEqual([true, 'rifle'])
    g.gunshop.close()
    s.plans = plans
  })

  it('leads with a jammed gun straight to its page, and that says what to do', () => {
    s.gear.gun = gun('pistol', 0)
    g.panel.open('craft', { tab: 'gunbench', recipe: 'pistol' })
    expect($('.plan .yours')?.textContent).toBe('Пистолет: заклинилоПочинить')
    // In his inventory it says so as well.
    g.panel.open('bag')
    expect(document.querySelector('#overlay .cell i.jam')).toBeTruthy()
  })

  it('gives its place in his hand to a good one that he takes out of his backpack at home', () => {
    s.gear.gun = gun('pistol', 0, 'laser')
    s.bag[0] = gun('smg', 90)
    s.chest = s.chest.map((o: any) => (o?.k === 'smg' ? null : o))
    g.panel.open('bag')
    const put2 = (type: string, e: EventTarget) => e.dispatchEvent(Object.assign(new MouseEvent(type, { clientX: 9, clientY: 9, bubbles: true, cancelable: true }), { pointerId: 5, pointerType: 'touch' }))
    for (let i = 0; i < 2; i++) { put2('pointerdown', $('#overlay [data-slot="bag:0"]')); put2('pointerup', window) }
    expect([s.gear.gun, s.gear.quick, s.bag.filter((o: any) => o?.k === 'pistol')]).toEqual([gun('smg', 90), null, []])
    expect(s.chest.find((o: any) => o?.k === 'pistol')).toEqual(gun('pistol', 0, 'laser'))
  })

  it('sends him to the bench with a jammed gun before it sends him after a home made one', () => {
    Object.assign(s, { step: g.STEPS.findIndex((v: any) => v.tasks.some((q: any) => q.key === 'clear:bor')), base: {}, track: 'main' })
    s.gear.gun = gun('pistol', 0, 'laser')
    expect(g.goal().tip).toBe('Почините оружие на верстаке')
    s.zone = 1
    expect([g.goal().zone, g.goal().tip]).toEqual([0, 'Заклинило. Почините оружие дома'])
    // Without what it takes, or without a gun bench, it is the home made one as ever.
    s.chest = s.chest.map((o: any) => (o?.k === 'spring' ? null : o))
    expect(g.goal().tip).toMatch(/самопал/)
    s.chest[25] = { k: 'spring', n: 1 }
    s.built = []
    expect(g.goal().tip).toMatch(/самопал/)
    Object.assign(s, { zone: 0, step: 99 })
  })

  // In the yard, with somebody before him.
  const yard = (o: any, far = 3.5, hp = 40) => {
    Object.assign(s, { x: 0, z: 16, l: 0, hp: 100 })
    s.gear.gun = o
    g.changed()
    g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
    const f = g.spawn('walker', s.x + far, s.z, { alert: false })
    f.hp = hp
    for (let i = 0; i < 20; i++) g.update(0.05)
    return f
  }
  const said = () => (document.body.textContent || '')

  it('jams in his hand after the last shot and says so, and with another gun on him he goes on with that', () => {
    yard(gun('pistol', 1, 'laser'), 3, 900)
    g.fire()
    expect(s.gear.gun).toEqual(gun('pistol', 0, 'laser'))
    g.animate(0.05)
    expect(said()).toContain('Заклинило. Почините на верстаке')
    // It is still on its button, and there it says so too.
    g.hud()
    expect([document.getElementById('fire')!.hidden, !!document.querySelector('#fire i.jam')]).toEqual([false, true])
    // Nothing goes off any more.
    for (let i = 0; i < 30; i++) g.update(0.05)
    g.fire()
    expect(s.gear.gun.w).toBe(0)
    // With another one in his backpack he has that in his hand after the last shot: in the free one, and when there is none in exchange for the one that has jammed.
    for (const axe of [null, { k: 'axe', n: 1, w: 50 }]) {
      s.bag[3] = gun('smg', 90, 'silencer')
      yard(gun('pistol', 1), 3, 900)
      s.gear.weapon = axe
      g.fire()
      expect([s.gear.weapon, s.gear.gun, s.bag[3]]).toEqual(axe ? [axe, gun('smg', 90, 'silencer'), gun('pistol', 0)] : [gun('smg', 90, 'silencer'), gun('pistol', 0), null])
      g.hud()
      // The one that fires has the button, and it says nothing of the other one.
      expect([document.getElementById('fire')!.hidden, !!document.querySelector('#fire i.jam')]).toEqual([false, false])
    }
    s.gear.weapon = null
  })

  it('is heard by nobody with the silencer on, and strikes twice as hard whoever has not seen him', () => {
    // One before him, another one a good way off behind that one. What they lose, and who has heard it.
    const shot = (o: any) => {
      const f = yard(o, 5, 5000), far = g.spawn('walker', s.x + 5, s.z + 7, { alert: false })
      // Whoever has not seen him stays like that until the shot.
      for (let i = 0; i < 40 && f.hp === 5000; i++) { for (const v of [f, far]) Object.assign(v, { alert: false, act: 0 }); g.fire(); if (f.hp < 5000) break; for (let j = 0; j < 12; j++) { g.update(0.05); for (const v of [f, far]) Object.assign(v, { alert: false, act: 0 }) } }
      return [5000 - f.hp, !!far.alert]
    }
    const [loud, heard] = shot(gun('pistol', 400)) as [number, boolean], [quiet, heard2] = shot(gun('pistol', 400, 'silencer')) as [number, boolean]
    expect([heard, heard2]).toEqual([true, false])
    // No shot is quite like the other: a twelfth more or less.
    expect(quiet).toBeGreaterThan(loud * 1.4)
  })

  it('has more shots in a row with the larger magazine before he puts in the next one', () => {
    const shots = (o: any) => {
      yard(o, 4, 1e6)
      const was = s.gear.gun.w
      g.firing = true
      for (let i = 0; i < 420; i++) { s.hp = 100; for (const f of g.foes) Object.assign(f, { hp: 1e6, x: s.x + 4, z: s.z }); g.firing = true; g.update(0.04) }
      g.firing = false
      return was - s.gear.gun.w
    }
    const few = shots(gun('smg', 1500)), many = shots(gun('smg', 1500, 'bigmag'))
    expect(few).toBeGreaterThan(60)
    expect(many).toBeGreaterThan(few + 3)
  })

  it('lies with everything on it in the hand of the hero in his inventory', async () => {
    // @ts-ignore: plain JS game module
    const { item } = await import('../../sever/models.js')
    const size = (o: any) => { let n = 0; o.traverseVisible((m: any) => { if (m.isMesh) n += m.geometry.attributes.position.count }); return n }
    const shown = (o: any) => {
      s.gear.gun = o
      g.panel.open('bag')
      $('#overlay .figure').getBoundingClientRect = () => ({ width: 200, height: 300 }) as DOMRect
      let n = 0
      const paint = vi.spyOn(g.R, 'render').mockImplementation((scene) => { n = size(scene) })
      ;(window as any).loop(performance.now() + 40)
      paint.mockRestore()
      g.panel.close(true)
      return n
    }
    for (const look of ['pistol+silencer+laser', 'smg+longbarrel+foregrip+bigmag']) {
      const [k, ...on] = look.split('+'), plain = shown(gun(k, 50))
      expect(plain, k).toBeGreaterThan(0)
      expect(shown(gun(k, 50, ...on)) - plain, look).toBe(size(item(look).mesh()) - size(item(k).mesh()))
    }
  })

  it('tells two guns of one kind apart on their buttons by what is on them, and puts no number on a gun', () => {
    const shown = () => ['fire', 'off', 'quick'].map((id) => $('#' + id + ' .art').outerHTML), pics = (...looks: string[]) => looks.map((k) => Object.assign(document.createElement('i'), { innerHTML: g.panel.art(k) }).innerHTML)
    s.skills = { hands: 1 }
    Object.assign(s.gear, { weapon: gun('pistol', 50), gun: gun('pistol', 50, 'silencer', 'laser'), quick: gun('smg', 900, 'longbarrel') })
    g.hud()
    expect(shown()).toEqual(pics('pistol', 'pistol+silencer+laser', 'smg+longbarrel'))
    expect(new Set(shown()).size).toBe(3)
    expect([$('#quick').textContent, !!$('#quick .wear')]).toEqual(['', true])
  })

  const until = async (stop: () => any, most = 4000) => { for (let i = 0; i < most && !stop(); i++) await new Promise((ok) => setTimeout(ok, 5)); expect(!!stop()).toBe(true) }
  // On the road, on foot or in the car. On he goes until somebody is in his sights: nothing stands in his way, and nobody gets him.
  const WAYS = ['', 'grom'], fireOf = () => $('#run .fire')
  const onward = (most: number, stop: () => any) => { const { run } = g.runner; for (let i = 0; i < most && !stop(); i++) { run.hp = 100; run.things = []; if (run.car) run.car.hp = 100; g.runner.frame(0.05) } return !!stop() }
  const meets = () => onward(2400, () => fireOf().classList.contains('on'))
  // He knows the road already: no lesson about big ones and barrels takes the place of what the game says about his gun.
  const lessons = [...readFileSync(resolve(process.cwd(), 'sever/runner.js')).toString().matchAll(/teach\("(\w+)"/g)].map(([, k]) => 'met:run:' + k)
  const setOut = async (by: string, gear: object) => {
    for (const k of lessons) s.count[k] = 1
    Object.assign(s, { grom: { ...s.grom, hp: 100, fuel: 50, runs: 1, kit: {} }, riding: by, hp: 100 })
    Object.assign(s.gear, { weapon: null, gun: null, quick: null }, gear)
    void g.runRoad(4, g.ROADS.farm, {})
    await until(() => g.runner?.run.state === 'run')
    return g.runner.run
  }
  const comeHome = async () => { g.runner.end(false, 'quit'); await until(() => !g.runner && !g.paused); s.riding = '' }
  // The red line of a laser.
  const shines = () => { let on = false; g.runner.view.scene.traverse((o: any) => { on ||= o.visible && o.name === 'beam' }); return on }

  it('jams on the road, on foot and in the car: it says so, has its sign on the button and stays his', async () => {
    for (const by of WAYS) {
      const run = await setOut(by, { gun: gun('smg', 1, 'longbarrel', 'laser', 'bigmag') })
      expect([by, meets(), run.state, fireOf().classList.contains('jammed')]).toEqual([by, true, 'run', false])
      onward(40, () => { if (s.gear.gun.w) g.runner.act('fire'); return !s.gear.gun.w })
      expect([by, s.gear.gun]).toEqual([by, gun('smg', 0, 'longbarrel', 'laser', 'bigmag')])
      expect([fireOf().classList.contains('jammed'), !!fireOf().querySelector('i.jam'), $('#run')!.textContent], by).toEqual([true, true, expect.stringContaining('Автомат заклинило')])
      // It goes on without it.
      for (let i = 0; i < 30 && run.state === 'run'; i++) { g.runner.act('fire'); onward(1, () => false) }
      expect(s.gear.gun.w).toBe(0)
      await comeHome()
    }
  }, 120000)

  it('has two guns on the road with different things on them: each does what it can do, and the light shines only out of the one that has it', async () => {
    for (const by of WAYS) {
      // The one without a light is in front. The small button knows the other one by its name, whatever is on it.
      const run = await setOut(by, { weapon: gun('pistol', 50, 'silencer'), gun: gun('smg', 1, 'longbarrel', 'laser') }), small = $('#run .swap'), name = () => small.getAttribute('aria-label')
      onward(3, () => false)
      expect([by, small.hidden, name(), run.punch, run.noisy]).toEqual([by, false, 'Взять: автомат', ITEMS.pistol.dmg * 0.85, 5])
      expect([by, meets(), onward(12, () => false), shines()]).toEqual([by, true, false, false])
      g.runner.act('swap')
      expect([by, onward(60, shines), name(), run.punch, run.noisy]).toEqual([by, true, 'Взять: пистолет', ITEMS.smg.dmg, 16])
      // Its last shot: the other one is in his hand at once, and the light is out.
      onward(2400, () => { if (s.gear.weapon.w) g.runner.act('fire'); return !s.gear.weapon.w })
      expect([by, s.gear.weapon, s.gear.gun.k, $('#run')!.textContent]).toEqual([by, gun('smg', 0, 'longbarrel', 'laser'), 'pistol', expect.stringContaining('Автомат заклинило. В руках пистолет')])
      onward(20, () => false)
      expect([by, shines(), run.punch, small.hidden, fireOf().classList.contains('jammed'), !!fireOf().querySelector('i.jam')]).toEqual([by, false, ITEMS.pistol.dmg * 0.85, true, false, false])
      await comeHome()
    }
    // After one pistol comes the next one, as he is told in the yard as well.
    await setOut('', { weapon: gun('pistol', 1), gun: gun('pistol', 50, 'laser') })
    onward(2400, () => { if (s.gear.weapon.w) g.runner.act('fire'); return !s.gear.weapon.w })
    expect([$('#run')!.textContent, s.gear.gun]).toEqual([expect.stringContaining('Пистолет заклинило. В руках следующий'), gun('pistol', 50, 'laser')])
    await comeHome()
  }, 120000)

  it('takes another gun while a part is still on its way back into its card, or a finger rests on one', () => {
    s.gear.quick = gun('crossbow', 100)
    g.gunshop.open('pistol')
    lead('silencer', -260)
    finger('pointerup', [40, 330])
    t().step(1 / 60)
    const other = () => ($('#gunshop .rack button:not(.on)') as HTMLButtonElement).click()
    other()
    run(0.6)
    expect([t().gun.k, t().phase, t().held, has('silencer')]).toEqual(['crossbow', 'free', '', 1])
    other()
    finger('pointerdown', [360, 340], 0, card('silencer'))
    other()
    finger('pointermove', [360, 300])
    run(0.3)
    expect([t().gun.k, t().held]).toEqual(['crossbow', ''])
    put('laser')
    expect(s.gear.quick.mods).toEqual(['laser'])
  })

  it('loses nothing and gets stuck nowhere, whatever fingers do to it', () => {
    let seed = 11
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, any = <V,>(l: V[]) => l[Math.floor(r() * l.length)]
    const KINDS = ['pistol', 'smg', 'rifle', 'crossbow', 'shotgun']
    s.gear.gun = gun('pistol', 200, 'silencer'); s.gear.quick = gun('smg', 0, 'longbarrel', 'laser')
    s.bag[2] = gun('rifle', 90); s.chest[20] = gun('crossbow', 0); s.chest[21] = gun('shotgun', 160, 'foregrip'); s.chest[22] = gun('pistol', 200)
    const all = () => [...Object.values(s.gear), ...s.bag, ...s.chest].filter(Boolean) as any[], guns = () => all().filter((o) => KINDS.includes(o.k))
    // Every part there is, on a gun or beside it, and every gun.
    const sum = () => JSON.stringify([IDS.map((id: string) => all().filter((o) => o.k === id).reduce((a, o) => a + o.n, 0) + guns().filter((o) => o.mods?.includes(id)).length), guns().map((o) => o.k).sort()]), was = sum()
    let changes = 0
    for (let round = 0; round < 70; round++) {
      g.gunshop.open(any(KINDS))
      const look = () => JSON.stringify(guns().map((o) => [o.k, o.mods, o.w])), before = look()
      let down = [] as number[]
      for (let i = 0; i < 26 && t(); i++) {
        const q = r(), at: At = [r() * 734, r() * 373], ids = FITS[t().gun.k], id = any(ids) as string, place = t().spot(id) as At, by: At = [place[0] + (r() - 0.5) * 90, place[1] + (r() - 0.5) * 120]
        if (q < 0.34) { const n = 1000 + Math.floor(r() * 3); finger('pointerdown', at, n, r() < 0.7 ? card(id) : undefined); if (!down.includes(n)) down.push(n) }
        else if (q < 0.7) { const n = any(down.length ? down : [1000]); for (let j = 0; j < 9; j++) { finger('pointermove', [by[0] + Math.cos(j) * 40, by[1] + Math.sin(j) * 40 - j * 9], n); t()?.step(1 / 40) } }
        else if (q < 0.82) { const n = any(down.length ? down : [1000]); finger(r() < 0.85 ? 'pointerup' : 'pointercancel', r() < 0.6 ? by : at, n); down = down.filter((v) => v !== n) }
        else if (q < 0.88) (any([...document.querySelectorAll('#gunshop [data-r]:not([data-r="make"])')]) as HTMLElement)?.click()
        else if (q < 0.9) window.dispatchEvent(new Event('blur'))
        else if (q < 0.95 && t().phase === 'free' && !t().held) { const on = t().gun.mods || []; if (on.length && r() < 0.5) { off(any(on) as string) } else { lead(id); if (r() < 0.6) { finger('pointerup', place); fasten(id) } } }
        else run(r() * 0.5)
        expect(sum(), 'round ' + round + ' step ' + i).toBe(was)
      }
      // Whatever he has begun he can finish.
      if (r() < 0.6 && t()) {
        down.forEach((n) => finger('pointerup', [20, 20], n))
        run(1.5)
        for (let i = 0; i < 9 && t().phase === 'try'; i++) run(1)
        if (t().phase === 'fasten') fasten(t().el.querySelector('.part.away')!.getAttribute('data-id') as string)
        if (t().phase === 'care') wipe()
        run(1)
        expect(t().phase, 'round ' + round).toBe('free')
      }
      g.gunshop.close()
      expect([sum(), document.getElementById('gunshop'), document.body.classList.contains('tuning')], 'round ' + round).toEqual([was, null, false])
      for (const o of guns()) { expect(o.mods ?? [], o.k).toEqual([...new Set(o.mods ?? [])]); expect(o.w).toBeGreaterThanOrEqual(0) }
      changes += +(look() !== before)
      // What mending takes runs out otherwise.
      for (const [i, k] of ['cloth', 'spring', 'birchplank', 'copperbar', 'rope', 'nails', 'steel'].entries()) if (!s.chest.some((o: any) => o?.k === k)) s.chest[s.chest.findIndex((o: any) => !o)] = { k, n: 9 + i }
      if (r() < 0.3) any(guns()).w = 0
    }
    expect(changes).toBeGreaterThan(12)
  })

  // ---------- as in a game of soldiers ----------
  const bars = () => Object.fromEntries([...document.querySelectorAll('#gunshop .bars > div')].map((e) => [(e as HTMLElement).dataset.k, e.className])), solid = (k: string) => parseFloat(($('#gunshop .bars [data-k="' + k + '"] b') as HTMLElement).style.width)
  // Everything of the gun that one sees, on the glass: [x, y] of every corner.
  const corners = () => { const out: At[] = [], T3 = t().scene; T3.updateMatrixWorld(true); t().group.traverseVisible((m: any) => { if (!m.isMesh || m.material.uniforms) return; const q = m.geometry.attributes.position, v = m.position.clone(); for (let i = 0; i < q.count; i += 2) { v.fromBufferAttribute(q, i).applyMatrix4(m.matrixWorld); out.push(t().stage.glass(v)) } }); return out }

  it('shows what he touches on the gun at once, and the bars say what that gives him and what it takes', () => {
    g.gunshop.open('pistol')
    const still = () => Object.values(bars()).every((v) => !v)
    expect([t().ghost, still()]).toEqual(['', true])
    const was = solid('dmg')
    near('muzzle')
    // What he has stands there without another touch.
    expect([t().ghost, t().fitted, s.gear.gun.mods]).toEqual(['silencer', [], undefined])
    expect(bars()).toMatchObject({ dmg: 'less', aim: '', range: 'less', rate: '', quiet: 'more', life: '' })
    expect(solid('dmg')).toBeLessThan(was)
    expect([$('#gunshop .tell span').textContent, $('#gunshop .tell i').textContent]).toEqual(['Стреляет тихо, но бьёт слабее', 'но бьёт слабее'])
    near('rail')
    expect([t().ghost, bars().aim, bars().quiet]).toEqual(['laser', 'more', 'less'])
    near('mag')
    expect([t().ghost, bars()]).toMatchObject(['bigmag', { dmg: '', aim: '', range: '', quiet: '', life: 'more' }])
    t().leave()
    expect([t().ghost, still()]).toEqual(['', true])
    // Nowhere a number, only lines.
    expect($('#gunshop .bars').textContent).not.toMatch(/\d/)
    expect($('#gunshop .bars').textContent).toMatch(/^УронТочностьДальностьТемпТишинаЗапас(Магазин)?$/)
  })

  it('does it for him after two touches, or after the golden button, and then the bars stay where they were led', () => {
    g.gunshop.open('pistol')
    near('muzzle')
    const was = solid('quiet')
    tap('silencer')
    expect([t().phase, has('silencer'), s.gear.gun.mods]).toEqual(['seat', 1, undefined])
    run(1.2)
    expect([t().phase, s.gear.gun.mods, has('silencer'), golden().textContent, bars().quiet]).toEqual(['free', ['silencer'], 0, 'Снять', ''])
    expect(solid('quiet')).toBeGreaterThan(was + 40)
    near('mag')
    golden().click()
    run(1.2)
    expect([t().phase, s.gear.gun.mods]).toEqual(['free', ['silencer', 'bigmag']])
    // For another one in the same place: what was there comes off by itself.
    s.gear.gun = gun('smg', 1500, 'laser')
    g.gunshop.close()
    g.gunshop.open('smg')
    near('rail')
    tap('foregrip')
    expect([t().ghost, t().phase]).toEqual(['foregrip', 'free'])
    tap('foregrip')
    run(2)
    expect([s.gear.gun.mods, has('laser'), has('foregrip')]).toEqual([['foregrip'], 2, 0])
  })

  it('shows how much of a mended gun no mending brings back, on its line and on its bar', () => {
    const end = () => parseFloat(($('#gunshop .bars [data-k="life"] s') as HTMLElement).style.width), line = () => ($('#gunshop header em') as HTMLElement).style.getPropertyValue('--best')
    g.gunshop.open('pistol')
    expect([end(), line()]).toEqual([0, '100%'])
    const was = solid('life')
    g.gunshop.close()
    s.gear.gun = { ...gun('pistol', 40), fix: 2 }
    g.gunshop.open('pistol')
    expect([end() > 3, line(), solid('life') < was]).toEqual([true, '60%', true])
    expect(solid('life') + end()).toBeCloseTo(was, 0)
  })

  it('goes near a place and back: with the same field, with a touch beside it, and by itself when something has been put on', () => {
    g.gunshop.open('smg') || g.gunshop.open('pistol')
    touch1(field('rail'))
    run(0.34)
    // A third of a second, and he is there.
    expect([t().place, t().turn.f > 0.9, t().turn.zoom > 1.25]).toEqual(['rail', true, true])
    touch1(field('rail'))
    run(0.5)
    expect([t().place, t().ghost, t().turn.f < 0.1]).toEqual(['', '', true])
    touch1(field('muzzle'))
    run(0.4)
    finger('pointerdown', [120, 120]); finger('pointerup', [120, 120])
    run(0.1)
    expect(t().place).toBe('')
    near('muzzle')
    golden().click()
    run(1.1)
    expect(t().place).toBe('muzzle')
    run(1.3)
    expect([t().place, t().phase]).toEqual(['', 'free'])
    // The key that closes a window leads back first.
    near('rail')
    window.dispatchEvent(Object.assign(new KeyboardEvent('keydown', { code: 'Escape' })))
    expect([g.gunshop.on, t()?.place]).toEqual([true, ''])
    window.dispatchEvent(Object.assign(new KeyboardEvent('keydown', { code: 'Escape' })))
    expect(g.gunshop.on).toBe(false)
  })

  it('goes from one place straight to the next one', () => {
    g.gunshop.open('smg') || g.gunshop.open('pistol')
    touch1(field('muzzle'))
    run(0.5)
    for (const at of ['rail', 'mag', 'muzzle']) {
      // Beside the open field the others stand small, and one can touch them.
      expect([field(at).className.includes('aside'), field(at).style.pointerEvents]).toEqual([true, 'auto'])
      touch1(field(at))
      run(0.5)
      expect([t().place, MODS[t().ghost].at, t().turn.f > 0.9]).toEqual([at, at, true])
    }
  })

  it('takes him at his word when he touches the next place while a part still glides home', () => {
    s.gear.gun = gun('smg', 900, 'silencer')
    g.gunshop.open('smg')
    near('muzzle')
    tap('longbarrel')
    tap('longbarrel')
    run(0.3)
    expect(t().phase).toBe('seat')
    touch1(field('mag'))
    expect([t().phase, t().place]).toEqual(['seat', 'muzzle'])
    run(2)
    expect([s.gear.gun.mods, has('silencer'), t().place, t().ghost]).toEqual([['longbarrel'], 2, 'mag', 'bigmag'])
  })

  it('does what he has touched while something still moves by itself, and makes haste with it', () => {
    s.gear.gun = gun('smg', 900)
    s.gear.quick = gun('crossbow', 100)
    const until = (f: () => boolean) => { let n = 0; for (; n < 300 && !f(); n++) t().step(1 / 60); return n }
    g.gunshop.open('smg')
    near('muzzle')
    tap('silencer')
    const alone = until(() => t().phase === 'free')
    off('silencer')
    // Two quick touches, and already the other one.
    tap('silencer'); tap('silencer')
    expect([t().phase, t().picked]).toEqual(['seat', 'silencer'])
    touch1(card('longbarrel'))
    const hurried = until(() => t().picked === 'longbarrel')
    expect([s.gear.gun.mods, t().phase, t().ghost]).toEqual([['silencer'], 'free', 'longbarrel'])
    expect(hurried).toBeLessThan(alone * 0.55)
    // The golden button once too often takes nothing off again.
    golden().click(); golden().click(); golden().click()
    run(1.8)
    expect([s.gear.gun.mods, t().phase]).toEqual([['longbarrel'], 'free'])
    // And another gun, while this one is still being put together in the dark.
    t().leave(); run(0.6)
    s.gear.gun.w = 0; g.gunshop.close(); g.gunshop.open('smg')
    run(1); t().care(); wipe()
    expect(t().gun.k).toBe('smg')
    s.gear.gun = gun('smg', 0); g.gunshop.close(); g.gunshop.open('smg'); run(1); t().care(); run(0.9)
    const [a, z] = t().barrel() as At[]
    finger('pointerdown', a); for (let i = 0; i < 400 && t().phase === 'care'; i++) { const u = Math.abs(((i / 24) % 2) - 1); finger('pointermove', [a[0] + (z[0] - a[0]) * (1 - u), a[1]]); t().step(1 / 60) } finger('pointerup', z)
    expect(t().phase).toBe('seat')
    ;($('#gunshop .rack button:not(.on)') as HTMLButtonElement).click()
    run(1.2)
    expect([t().gun.k, t().phase, s.gear.gun.w > 0]).toEqual(['crossbow', 'free', true])
  })

  it('lets the finger fasten it that lies there before the part has clicked in', () => {
    for (const id of ['laser', 'bigmag']) {
      s.gear.gun = gun('smg', 900)
      g.gunshop.open('smg')
      lead(id)
      if (t().held) finger('pointerup', t().spot(id))
      expect(t().phase, id).toBe('seat')
      const z = t().spot(id) as At, mag = id === 'bigmag'
      finger('pointerdown', [z[0] + 44, z[1] + (mag ? 90 : 0)])
      let n = 0
      for (; n < 200 && t().phase !== 'free'; n++) { finger('pointermove', mag ? [z[0] + 44, z[1] + 90 - n * 5] : [z[0] + Math.cos(n * 0.4) * 44, z[1] + Math.sin(n * 0.4) * 44]); t().step(1 / 60) }
      expect([t().phase, s.gear.gun.mods], id).toEqual(['free', [id]])
      finger('pointerup', z)
      g.gunshop.close()
    }
  })

  it('hears the other hand on every button while a thumb rests on the glass', () => {
    // A browser makes no click out of a second finger.
    const other = (e: Element, slip = 0) => { for (const [type, x] of [['pointerdown', 50], ['pointerup', 50 + slip]] as [string, number][]) e.dispatchEvent(Object.assign(new MouseEvent(type, { clientX: x, clientY: 50, bubbles: true, cancelable: true }), { pointerId: 900, pointerType: 'touch', isPrimary: false })) }
    s.gear.quick = gun('smg', 300)
    g.gunshop.open('pistol')
    run(0.5)
    finger('pointerdown', [330, 190], 801)
    other($('#gunshop .try'))
    expect(t().phase).toBe('try')
    for (let i = 0; i < 9 && t().phase === 'try'; i++) run(1)
    near('muzzle')
    // A finger that slips off it has thought better of it.
    other(golden(), 60)
    expect(t().phase).toBe('free')
    other(golden())
    expect(t().phase).toBe('seat')
    run(1.2)
    expect(s.gear.gun.mods).toEqual(['silencer'])
    t().leave(); run(0.5)
    other($('#gunshop .rack button:not(.on)'))
    expect(t().gun.k).toBe('smg')
    finger('pointerup', [330, 190], 801)
  })

  it('is wiped clean however fast his thumb is, and never in no time', () => {
    for (const per of [5, 9, 18, 40]) {
      s.gear.gun = gun('pistol', 0)
      s.count.care = 0
      g.gunshop.open('pistol')
      t().care()
      run(0.9)
      const [a, z] = t().barrel() as At[]
      finger('pointerdown', a)
      let n = 0
      for (; n < 600 && t().phase === 'care'; n++) { const u = 1 - Math.abs(((n / per) % 2) - 1); finger('pointermove', [a[0] + (z[0] - a[0]) * u, a[1] + (z[1] - a[1]) * u]); t().step(1 / 60) }
      finger('pointerup', z)
      run(1.2)
      expect([n > 50 && n < 150, t().phase, s.gear.gun.fix], per + ' pictures for one stroke: ' + n).toEqual([true, 'free', 1])
      g.gunshop.close()
    }
  })

  it('goes one step back with the cross: out of his hand, out of the shots, away with the rag, from a place to the gun, and then out', () => {
    const cross = () => ($('#gunshop .shut') as HTMLButtonElement).click()
    s.gear.gun = gun('smg', 900, 'longbarrel')
    g.gunshop.open('smg')
    lead('silencer')
    if (t().held) finger('pointerup', t().spot('silencer'))
    run(1.1)
    expect(t().phase).toBe('fasten')
    cross()
    run(0.6)
    // What was there before is on it again, and the other one stands there as a ghost.
    expect([t().phase, t().place, t().fitted, t().ghost, s.gear.gun.mods, has('silencer')]).toEqual(['free', 'muzzle', ['longbarrel'], 'silencer', ['longbarrel'], 1])
    cross()
    run(0.5)
    expect([t().place, t().phase]).toEqual(['', 'free'])
    t().try()
    run(0.8)
    cross()
    run(0.4)
    expect([t().phase, t().shots]).toEqual(['free', 0])
    s.gear.gun = gun('smg', 0)
    g.gunshop.close(); g.gunshop.open('smg')
    run(0.5)
    t().care()
    run(0.3)
    cross()
    run(0.4)
    expect([t().phase, $('#gunshop .care').hidden, Math.max(...t().lanes), s.gear.gun.w]).toEqual(['free', false, 0, 0])
    cross()
    expect(g.gunshop.on).toBe(false)
  })

  it('draws a new picture of the gun when everything hangs still, and not in the moment when something clicks in', () => {
    s.gear.gun = gun('carbine', 300)
    s.gear.quick = gun('smg', 300)
    g.gunshop.open('carbine')
    run(2)
    const face = () => ($('#gunshop .rack .on .art') as HTMLElement).style.backgroundImage, was = face()
    near('rail')
    tap('foregrip')
    golden().click()
    for (let i = 0; i < 200 && t().phase !== 'free'; i++) t().step(1 / 60)
    run(0.1)
    expect([s.gear.gun.mods, face()]).toEqual([['foregrip'], was])
    run(1.2)
    expect(face()).not.toBe(was)
  })

  it('says where the things are when he has taken the last gun apart that he had', () => {
    s.gear.gun = { ...gun('pistol', 0, 'laser'), fix: 3 }
    s.chest = s.chest.map((o: any) => (FITS[o?.k] ? null : o)); s.bag = s.bag.map((o: any) => (FITS[o?.k] ? null : o))
    const was = has('laser')
    g.gunshop.open('pistol')
    run(0.5)
    ;($('#gunshop .care .go') as HTMLButtonElement).click()
    run(1)
    expect([g.gunshop.on, s.gear.gun, has('laser'), $('#toast').textContent]).toEqual([false, null, was + 1, 'Детали на складе'])
  })

  it('lets a larger magazine stand above the row, with its line on the steel of it', () => {
    for (const [w, h] of [[734, 373], [852, 393]]) for (const k of ['pistol', 'smg', 'rifle']) {
      Object.assign(window, { innerWidth: w, innerHeight: h })
      s.gear.gun = gun(k, 200)
      g.gunshop.open(k)
      near('mag')
      run(1)
      const { f, box } = t().stage, ps = [] as At[]
      t().group.children.at(-1).traverse((m: any) => { if (!m.isMesh) return; const q = m.geometry.attributes.position, v = m.position.clone(); for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i).applyMatrix4(m.matrixWorld); ps.push(t().stage.glass(v)) } })
      const low = Math.max(...ps.map((v) => v[1])), row = box.t + (box.h - 87) * f
      expect([low < row - 5 * f, low > row - 70 * f], k + ' ' + w + ' ' + low + ' ' + row).toEqual([true, true])
      g.gunshop.close()
    }
  })

  it('has no button that is hardly seen and still answers, and the sign with which he talks to us covers nothing', () => {
    const css = readFileSync(resolve(__dirname, '../../sever/gunshop.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''), rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, who, what]) => [who.trim(), what] as const)
    for (const [who, what] of rules) if (/\.(rack|care|try)$/.test(who) && /opacity: 0/.test(what)) expect(what, who).toContain('pointer-events: none')
    const sign = rules.find(([who]) => who === '.tuning #note#note')![1], right = +sign.match(/--right: calc\(var\(--q\) \* (\d+)\)/)![1], top = +sign.match(/- var\(--q\) \* (\d+)\)/)![1]
    // The cross reaches 50 points from the edge, the bars begin 60 points below it, and no field stands in the last 164.
    expect([right >= 50, right + 32 < 164, top + 32 < 60]).toEqual([true, true, true])
  })

  it('comes closer under two fingers, and hangs from the side again when nobody has touched it for a while', () => {
    g.gunshop.open('pistol')
    run(1)
    const { yaw, roll } = t().turn
    finger('pointerdown', [300, 180], 801); finger('pointerdown', [380, 180], 802)
    for (let i = 1; i <= 10; i++) { finger('pointermove', [300 - i * 6, 180], 801); finger('pointermove', [380 + i * 6, 180], 802); t().step(1 / 60) }
    expect(t().turn.near).toBeGreaterThan(2)
    // One of them goes, the other one turns it.
    finger('pointerup', [440, 180], 802)
    for (let i = 1; i <= 10; i++) { finger('pointermove', [240 + i * 9, 180 + i * 4], 801); t().step(1 / 60) }
    finger('pointerup', [330, 220], 801)
    expect(Math.abs(t().turn.yaw - yaw)).toBeGreaterThan(0.5)
    run(2)
    expect(t().turn.near).toBeGreaterThan(2)
    run(4)
    const now = t().turn, turns = (now.yaw - yaw) / (2 * Math.PI)
    expect(now.near).toBeCloseTo(1, 1)
    expect(now.roll).toBeCloseTo(roll, 1)
    expect(turns).toBeCloseTo(Math.round(turns), 1)
  })

  it('fires for a try and it costs nothing, and one that has jammed does not fire', () => {
    for (const k of ['pistol', 'smg', 'rifle', 'shotgun', 'crossbow', 'minigun', 'carbine']) {
      const o = (s.gear.gun = gun(k, 77, FITS[k][0]))
      g.gunshop.open(k)
      run(0.5)
      ;($('#gunshop .try') as HTMLButtonElement).click()
      expect(t().phase, k).toBe('try')
      let most = 0, n = 0
      for (; n < 600 && t().phase === 'try'; n++) { most = Math.max(most, t().shots); t().step(1 / 60) }
      expect([k, t().phase, most > 1, t().shots]).toEqual([k, 'free', true, 0])
      // Soon over, whatever it is.
      expect(n / 60, k).toBeLessThan(5)
      expect([s.gear.gun, t().gun.w]).toEqual([o, 77])
      g.gunshop.close()
    }
    s.gear.gun = gun('pistol', 0)
    g.gunshop.open('pistol')
    expect($('#gunshop .try').hidden).toBe(true)
    t().try()
    expect(t().phase).toBe('free')
  })

  it('keeps its fields clear of the gun, of each other, of the bars and of his thumbs, whatever is on the gun', () => {
    const all = (k: string) => { let l = [[]] as string[][]; for (const at of placesOf(k)) l = l.flatMap((v) => [v, ...FITS[k].filter((id: string) => MODS[id].at === at).map((id: string) => [...v, id])]); return l }
    for (const [w, h] of [[734, 373], [667, 375]] as At[]) for (const k of Object.keys(FITS)) for (const mods of all(k).filter((_, i, l) => w === 734 || i === l.length - 1)) {
      Object.assign(window, { innerWidth: w, innerHeight: h })
      s.gear.gun = gun(k, 5000, ...mods)
      g.gunshop.open(k)
      run(1.6)
      const say = [w, k, ...mods].join(' '), { f, box } = t().stage, list = t().fields(), ps = corners(), boxes = list.map((q: any) => [box.l + (q.x - 26) * f, box.t + (q.y - 26) * f, box.l + (q.x + 26) * f, box.t + (q.y + 26) * f])
      expect(list.map((q: any) => q.at), say).toEqual(placesOf(k))
      for (const [i, [a, b, c, d]] of boxes.entries()) {
        expect(ps.filter(([x, y]) => x > a && x < c && y > b && y < d).length, say + ' ' + list[i].at).toBe(0)
        for (const [x0, y0, x1, y1] of [[w - 160 * f, 0, w, 192 * f], [0, 0, 70 * f, h], [0, h - 80 * f, 112 * f, h], [w - 76 * f, h - 70 * f, w, h], ...boxes.slice(i + 1)] as number[][]) expect(c > x0 && a < x1 && d > y0 && b < y1, say + ' ' + list[i].at + ' ' + [a, b, c, d].map(Math.round) + ' over ' + [x0, y0, x1, y1].map(Math.round)).toBe(false)
        expect(a > 0 && b > 0 && c < w && d < h - 10, say).toBe(true)
      }
      // And the gun hangs in the middle between his guns and the bars, as large as there is room for.
      const xs = ps.map((p) => p[0]), ys = ps.map((p) => p[1]), [mx, my] = t().stage.middle, wide = (Math.max(...xs.slice(0, 1e5)) - Math.min(...xs.slice(0, 1e5))) / f, high = (Math.max(...ys.slice(0, 1e5)) - Math.min(...ys.slice(0, 1e5))) / f
      expect(Math.abs((Math.max(...xs.slice(0, 1e5)) + Math.min(...xs.slice(0, 1e5))) / 2 - mx) + Math.abs((Math.max(...ys.slice(0, 1e5)) + Math.min(...ys.slice(0, 1e5))) / 2 - my), say).toBeLessThan(26 * f)
      expect([wide > 400 || high > 185, wide < 510, high < 250], say + ' ' + wide + ' ' + high).toEqual([true, true, true])
      g.gunshop.close()
    }
  })

  it('hangs the next gun in the middle as well, however he has turned the one before', () => {
    s.gear.quick = gun('smg', 900, 'silencer')
    g.gunshop.open('pistol')
    run(1)
    finger('pointerdown', [300, 180]); for (let i = 1; i < 14; i++) { finger('pointermove', [300 - i * 12, 180 + i * 5]); t().step(1 / 60) } finger('pointerup', [132, 250])
    run(0.3)
    ;($('#gunshop .rack button:not(.on)') as HTMLButtonElement).click()
    run(2.5)
    const ps = corners(), xs = ps.map((p) => p[0]), ys = ps.map((p) => p[1]), [mx, my] = t().stage.middle
    expect([Math.abs((Math.max(...xs) + Math.min(...xs)) / 2 - mx) < 20, Math.abs((Math.max(...ys) + Math.min(...ys)) / 2 - my) < 20]).toEqual([true, true])
  })

  it('is no harm on a small screen: everything stays on it', () => {
    for (const [w, h] of [[667, 375], [852, 393], [734, 373]]) {
      Object.assign(window, { innerWidth: w, innerHeight: h })
      for (const k of ['pistol', 'rifle']) {
        s.gear.gun = gun(k, 50)
        g.gunshop.open(k)
        run(1)
        for (const id of FITS[k]) { const [x, y] = t().spot(id) as At; expect(x > 60 && x < w - 20 && y > 20 && y < h - 70, k + ' ' + id + ' ' + [x, y, w, h].map(Math.round)).toBe(true) }
        g.gunshop.close()
      }
    }
  })
})
