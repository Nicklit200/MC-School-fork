import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { ITEMS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { FITS, IDS, MODS } from '../../sever/gunmods.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// He works on his guns at the bench, in the real game: only the renderer is made of paper. A robot has one finger.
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
  const card = (id: string) => $('#gunshop .part[data-id="' + id + '"]')
  const tap = (id: string) => { finger('pointerdown', [50, 50], 0, card(id)); finger('pointerup', [50, 50]); run(0.1) }
  // Takes a part out of its card and leads it to its place. far: so far beside it he lets go.
  const lead = (id: string, far = 0) => {
    const a: At = [360, 340], z = t().place(id) as At
    finger('pointerdown', a, 0, card(id))
    finger('pointermove', [a[0], a[1] - 14])
    for (let i = 1; i <= 20 && t().held; i++) { finger('pointermove', [a[0] + ((z[0] + far - a[0]) * i) / 20, a[1] + ((z[1] + 30 - a[1]) * i) / 20]); t().step(1 / 60) }
  }
  // Turns or pushes it home.
  const fasten = (id: string, most = 200) => {
    run(1.1)
    if (t().phase !== 'fasten') return 0
    const z = t().place(id) as At
    let n = 0
    finger('pointerdown', [z[0] + 44, z[1] + (MODS[id].at === 'mag' ? 60 : 0)])
    for (; n < most && t().phase === 'fasten'; n++) { finger('pointermove', MODS[id].at === 'mag' ? [z[0] + 44, z[1] + 60 - n * 6] : [z[0] + Math.cos(n * 0.3) * 44, z[1] + Math.sin(n * 0.3) * 44]); t().step(1 / 60) }
    finger('pointerup', z)
    run(0.5)
    return n
  }
  const put = (id: string) => { lead(id); const n = fasten(id); return n }
  const wipe = (most = 400) => {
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
  afterEach(() => { g.gunshop.close(); if (g.panel.mode) g.panel.close(true) })

  it('opens at his own bench and nowhere else, shows what fits and the world stands still', () => {
    s.built = []
    expect(g.gunshop.open('pistol')).toBe(false)
    s.built = [{ t: 'gunbench', x: 6, z: 6, rot: 0, grade: 0 }]
    expect(g.gunshop.open('pistol')).toBe(true)
    expect(document.body.classList.contains('tuning')).toBe(true)
    expect([...document.querySelectorAll('#gunshop .part')].map((e) => (e as HTMLElement).dataset.id)).toEqual(FITS.pistol)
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
        const a: At = [360, 340], z = t().place(id) as At
        finger('pointerdown', a, 0, card(id))
        for (let i = 1; i <= 6; i++) { finger('pointermove', [a[0] + ((z[0] + 40 - a[0]) * i) / 6, a[1] + ((z[1] + 50 - a[1]) * i) / 6]); t().step(1 / 60) }
        expect(t().held).toBe(id)
        finger('pointerup', [z[0] + 40, z[1] + 50])
      } else { lead(id); if (when === 'when it sits') run(1.1); finger('pointerup', t().place(id)) }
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
    finger('pointerup', t().place('bigmag'))
    run(1.1)
    expect(t().phase).toBe('fasten')
    finger('pointerdown', [360, 340], 0, card('laser'))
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
    for (const id of ['silencer', 'laser']) { tap(id); tap(id); run(1.5) }
    const later = put('silencer')
    expect([first > 30, second > 30, third > 5]).toEqual([true, true, true])
    expect(later).toBeLessThan(first * 0.55)
  })

  it('takes a part off again after two taps, and it lies on his shelves', () => {
    s.gear.gun = gun('pistol', 300, 'silencer', 'bigmag')
    s.chest = Array.from({ length: 12 }, () => null)
    g.gunshop.open('pistol')
    tap('silencer')
    expect([card('silencer').textContent, s.gear.gun.mods]).toEqual(['Снять?', ['silencer', 'bigmag']])
    // Whoever does not mean it waits a moment.
    run(3.4)
    expect(card('silencer').textContent).toBe('Глушитель')
    tap('silencer'); tap('silencer')
    run(1.6)
    expect([s.gear.gun, has('silencer'), t().fitted]).toEqual([gun('pistol', 300, 'bigmag'), 1, ['bigmag']])
    tap('bigmag'); tap('bigmag')
    run(1.6)
    expect([s.gear.gun, has('bigmag')]).toEqual([gun('pistol', 200), 1])
  })

  it('leads to the recipe of what he does not have', () => {
    s.chest = Array.from({ length: 12 }, () => null)
    g.gunshop.open('pistol')
    tap('laser')
    const b = $('#gunshop .line button') as HTMLButtonElement
    expect([t().told, b.hidden, b.textContent]).toEqual(['Попадает чаще, но луч вас выдаёт', false, 'Сделать'])
    // And it cannot be lifted out of its card.
    finger('pointerdown', [360, 340], 0, card('laser'))
    finger('pointermove', [360, 300])
    expect(t().held).toBe('')
    finger('pointerup', [360, 300])
    b.click()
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
    expect([t().phase, s.gear.gun, has('cloth'), has('spring')]).toEqual(['free', gun('pistol', 400, 'laser'), 8, 8])
    expect([t().told, $('#gunshop .care').hidden, Math.min(...t().lanes)]).toEqual(['Пистолет как новый', true, 1])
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
      const [[, a], [, b]] = t().barrel() as At[], [, mouth] = t().place(FITS[k].includes('silencer') ? 'silencer' : 'longbarrel') as At
      expect(Math.abs((a + b) / 2 - mouth), k).toBeLessThan(6)
      g.gunshop.close()
    }
  })

  it('gives the part to the hand that wants it while the thumb of the other one rests on the glass', () => {
    g.gunshop.open('pistol')
    finger('pointerdown', [90, 300], 900)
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
    expect([t().gun.k, $('#gunshop h1').textContent, document.querySelectorAll('#gunshop .part').length]).toEqual(['smg', 'Автомат', 5])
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
    tap('laser'); tap('laser')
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
    // With another one in his backpack he has that in his hand after the last shot.
    s.bag[3] = gun('smg', 90, 'silencer')
    yard(gun('pistol', 1), 3, 900)
    g.fire()
    expect([s.gear.gun, s.bag[3]]).toEqual([gun('smg', 90, 'silencer'), gun('pistol', 0)])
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
    expect(quiet).toBeGreaterThan(loud * 1.5)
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

  it('is no harm on a small screen: everything stays on it', () => {
    for (const [w, h] of [[667, 375], [852, 393], [734, 373]]) {
      Object.assign(window, { innerWidth: w, innerHeight: h })
      for (const k of ['pistol', 'rifle']) {
        s.gear.gun = gun(k, 50)
        g.gunshop.open(k)
        run(1)
        for (const id of FITS[k]) { const [x, y] = t().place(id) as At; expect(x > 60 && x < w - 20 && y > 20 && y < h - 70, k + ' ' + id + ' ' + [x, y, w, h].map(Math.round)).toBe(true) }
        g.gunshop.close()
      }
    }
  })
})
