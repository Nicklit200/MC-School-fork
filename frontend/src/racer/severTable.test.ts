import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as rules from '../../sever/table.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as stock from '../../sever/stock.js'
// @ts-ignore: plain JS game module
import { ITEMS, RECIPES } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { band, covers, long, mask, rings } from '../../sever/chalk.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// He puts his weapons together on a table, in the real game: only the renderer is made of paper. A robot has one finger and pulls
// the parts where they belong, or where they do not belong yet.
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

// The weapons. Everything else he makes there is in severKits.test.ts.
const ALL = Object.keys(rules.TIMES) as string[], SIZES = [[734, 373], [844, 390], [667, 375]]
type At = [number, number]

describe('Sever table, the rules', () => {
  const s = (o: object = {}) => ({ count: {}, ...o }) as any

  it('has four to nine parts for every weapon that is made, each with a short name', () => {
    expect(ALL.sort()).toEqual(Object.keys(RECIPES).filter((k) => ITEMS[k].slot === 'gun').sort())
    expect(Object.fromEntries(ALL.map((k) => [k, rules.PARTS[k].length]))).toEqual({ zipgun: 4, pistol: 6, shotgun: 6, rifle: 7, crossbow: 6, smg: 8, minigun: 9 })
    for (const k of ALL) {
      const names = rules.PARTS[k].map((v: string[]) => v[1])
      expect(new Set(names).size, k).toBe(names.length)
      for (const n of names) { expect(n).toMatch(/^[А-ЯЁ][а-яё]{3,8}$/); expect(n).not.toMatch(/патрон|гильз/i) }
    }
    // What the recipe asks for is here under the same name.
    for (const [part, name] of [['tube', /Ствол/], ['receiver', /Затвор/], ['spring', /Пружина/]] as [string, RegExp][]) for (const k of ALL) if (RECIPES[k].cost[part] && k !== 'crossbow') expect(rules.PARTS[k].map((v: string[]) => v[1]).join(), k).toMatch(name)
  })

  it('lets the gunsmith do it after so many times, and the home made one never', () => {
    expect(rules.TIMES).toMatchObject({ pistol: 2, shotgun: 2, rifle: 2, crossbow: 2, smg: 2, minigun: 1 })
    const a = s()
    expect([rules.learned(a, 'pistol'), rules.twice(a, 'pistol')]).toEqual([false, [0, 2]])
    expect([rules.did(a, 'pistol'), rules.learned(a, 'pistol'), rules.did(a, 'pistol'), rules.learned(a, 'pistol'), rules.did(a, 'pistol')]).toEqual([false, false, true, true, false])
    expect([a.hands.pistol, rules.twice(a, 'pistol')]).toEqual([3, [2, 2]])
    expect([rules.did(a, 'minigun'), rules.learned(a, 'minigun')]).toEqual([true, true])
    for (let i = 0; i < 9; i++) expect(rules.did(a, 'zipgun')).toBe(false)
    expect([rules.learned(a, 'zipgun'), rules.twice(a, 'zipgun')]).toEqual([false, null])
    // What is not put together on the table nobody has to learn.
    expect([rules.learned(a, 'ingot'), rules.has('ingot')]).toEqual([true, false])
    // And neither what he only makes for himself.
    expect([rules.learned(a, 'axe'), rules.has('axe'), rules.did(a, 'axe'), a.hands.axe, rules.known(a, 'axe')]).toEqual([true, true, false, undefined, true])
  })

  it('takes older games as they are: whoever has made it before has shown it often enough', () => {
    const a = rules.handy(s({ count: { 'craft:pistol': 1, 'craft:minigun': 4, 'craft:zipgun': 3 } }))
    expect(a.hands).toEqual({ pistol: 2, minigun: 1, zipgun: 3 })
    expect(['pistol', 'minigun', 'zipgun', 'rifle'].map((k) => rules.learned(a, k))).toEqual([true, true, false, false])
    // But at the table he has never sat: every right place shows itself. How often he has made it is behind him all the same.
    expect([rules.known(a, 'pistol'), rules.timesOf(a, 'pistol'), rules.timesOf(a, 'zipgun')]).toEqual([false, 1, 3])
    // Nothing is counted twice, and nothing that makes no sense stays.
    const b = rules.handy(s({ hands: { pistol: 1, sword: 4, rifle: 'x', smg: -3 }, table: { pistol: { n: 99, bad: 2 }, rifle: 7, sword: { n: 1 }, smg: { n: 3.7, bad: 'a' } }, watched: 'rifle', count: { 'craft:pistol': 5 } }))
    expect([b.hands, b.table, b.watched]).toEqual([{ pistol: 1 }, { pistol: { n: 6, bad: 2 }, smg: { n: 3, bad: 0 } }, undefined])
    expect(rules.handy(JSON.parse(JSON.stringify(b)))).toEqual(b)
    for (const v of [null, 7, [], 'x']) expect(rules.handy(s({ hands: v, table: v, watched: v })).hands).toEqual({})
    // restore() asks it for every game.
    const old = inv.fresh()
    Object.assign(old.count, { 'craft:rifle': 2 })
    expect(inv.restore(JSON.stringify(old), null).hands).toEqual({ rifle: 2 })
    expect(inv.restore(JSON.stringify(inv.fresh()), null).hands).toEqual({})
  })

  it('makes a weapon without a mistake last longer, and never shorter', () => {
    expect([rules.shotsFor(50, 0), rules.shotsFor(50, 1), rules.shotsFor(50, 9), rules.shotsFor(8, 0)]).toEqual([57, 50, 50, 9])
    for (const k of ALL) expect(rules.shotsFor(ITEMS[k].wear, 0), k).toBeGreaterThan(ITEMS[k].wear)
  })

  it('speaks of a rifle as of a she', () => {
    expect([rules.word('rifle'), rules.word('pistol')]).toEqual(['Понял, как ты её собираешь. Дальше я сам.', 'Понял, как ты его собираешь. Дальше я сам.'])
    for (const k of ALL) expect(rules.word(k)).not.toMatch(/[—–]/)
  })
})

describe('Sever table, the more often the faster', () => {
  const s = (o: object = {}) => ({ count: {}, ...o }) as any, after = (n: number, k = 'zipgun') => { const a = s(); for (let i = 0; i < n; i++) rules.did(a, k); return a }

  it('counts every time, and goes by a third faster the third time and twice as fast the seventh time', () => {
    expect([0, 1, 2, 6, 8].map((n) => +rules.paceOf(after(n), 'zipgun').toFixed(2))).toEqual([1, 1.17, 1.33, 2, 2.33])
    expect(rules.paceOf(after(40), 'zipgun')).toBe(2.5)
    // Every thing for itself.
    expect(rules.paceOf(after(6), 'axe')).toBe(1)
  })

  it('shows less and less at the end: all of it twice, a glance twice, and then nothing', () => {
    expect([0, 1, 2, 3, 4, 5, 20].map((n) => rules.showOf(after(n), 'zipgun'))).toEqual([2, 2, 1, 1, 0, 0, 0])
  })

  it('needs no game any more the tenth time, or after three times without a mistake', () => {
    expect([8, 9, 10, 30].map((n) => [rules.mastered(after(n), 'zipgun'), rules.leftTo(after(n), 'zipgun')])).toEqual([[false, 1], [true, 0], [true, 0], [true, 0]])
    const a = s()
    for (let i = 0; i < 3; i++) { expect(rules.mastered(a, 'axe')).toBe(false); rules.did(a, 'axe', 0) }
    expect([rules.mastered(a, 'axe'), rules.leftTo(a, 'axe')]).toEqual([true, 6])
  })

  it('counts what he had made before it was counted, once, and not what others make for him later', () => {
    const a = rules.handy(s({ count: { 'craft:zipgun': 12, 'table:zipgun': 12, 'craft:powder': 27, 'table:powder': 1, 'craft:ingot': 40, 'craft:plank': 4, 'craft:beam': 30 } }))
    expect(['zipgun', 'powder', 'ingot', 'plank', 'beam'].map((k) => rules.timesOf(a, k))).toEqual([12, 9, 40, 4, 0])
    expect(['zipgun', 'powder', 'ingot', 'plank'].map((k) => rules.mastered(a, k))).toEqual([true, true, true, false])
    // The carpenter has sawn a hundred boards since then.
    a.count['craft:plank'] = 104
    expect(rules.timesOf(rules.handy(JSON.parse(JSON.stringify(a))), 'plank')).toBe(4)
    // In a new game every time is counted from the beginning.
    const fresh = inv.fresh()
    fresh.count['craft:plank'] = 60; fresh.count['table:plank'] = 2
    expect(rules.timesOf(inv.restore(JSON.stringify(fresh), null), 'plank')).toBe(2)
  })

  it('says on the page how often he has to, in dots and a few words, and then only that it is his', () => {
    const box = document.createElement('div'), see = (a: any) => { box.innerHTML = rules.skillLine(a, 'zipgun'); return [box.querySelectorAll('i').length, box.querySelectorAll('i.clean').length, box.querySelectorAll('u').length, box.querySelectorAll('b').length, box.textContent] }
    expect(see(s())).toEqual([0, 0, 9, 1, 'Ещё 9, и делаете сразу'])
    const a = after(6)
    a.count['clean:zipgun'] = 2
    expect(see(a)).toEqual([6, 2, 3, 1, 'Ещё 3, и делаете сразу'])
    expect(see(after(9))).toEqual([0, 0, 0, 1, 'Освоено'])
    for (const k of Object.keys(rules.PARTS)) for (const line of [rules.readyLine(k), rules.readyLine(k, 12), rules.knownLine(k)]) { expect(line.length, line).toBeLessThanOrEqual(48); expect(line).not.toMatch(/[—–]/) }
    // Several words, and the first one is an adjective: that decides nothing, the thing itself does.
    expect(['softpants', 'highboots', 'greaves', 'ironboots', 'tacpants', 'assault', 'goggles', 'mask', 'spear'].map((k) => rules.readyLine(k).split(' ').at(-1))).toEqual(['готовы', 'готовы', 'готовы', 'готовы', 'готовы', 'готовы', 'готовы', 'готова', 'готово'])
    expect([rules.readyLine('zipgun'), rules.readyLine('rifle'), rules.readyLine('rope', 3), rules.knownLine('zipgun')]).toEqual(['Самопал готов', 'Винтовка готова', 'Верёвка: 3', 'Самопал: дальше сразу'])
  })
})

describe('Sever table, a line of chalk', () => {
  const square = [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]
  it('goes once around a thing, and around its hole if it is asked to', () => {
    const [ring, ...more] = rings(mask(square, 0.02))
    expect(more.length).toBe(0)
    expect(long(ring)).toBeGreaterThan(3.7)
    expect(long(ring)).toBeLessThan(4.2)
    // A frame: four bars.
    const bars = [[0, 0, 1, 0.2], [0, 0.8, 1, 1], [0, 0, 0.2, 1], [0.8, 0, 1, 1]].flatMap(([a, b, c, d]) => [a, b, c, b, c, d, a, b, c, d, a, d]), m = mask(bars, 0.02)
    expect([rings(m).length, rings(m, true).length, covers(m, 0.1, 0.5), covers(m, 0.5, 0.5)]).toEqual([1, 2, true, false])
    // Further out than the thing itself.
    expect(long(rings(mask(square, 0.02, 0.1))[0])).toBeGreaterThan(long(ring) + 0.4)
    const { pos, at, idx } = band([ring], 0.05, 0.3)
    expect([pos.length, at.length, pos[1], Math.max(...idx) < pos.length / 3]).toEqual([at.length, pos.length, 0.3, true])
  })
})

describe('Sever table in the game', () => {
  let g: any, s: any
  const $ = (q: string) => document.querySelector(q) as HTMLElement, text = (q: string) => $(q)?.textContent?.replace(/\s+/g, ' ').trim() || ''
  const t = () => g.table.now, run = (sec: number) => { for (let i = 0; i < Math.round(sec * 60); i++) t()?.step(1 / 60) }
  const finger = (type: string, [x, y]: At, id = 3) => t()?.el.dispatchEvent(Object.assign(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true }), { pointerId: id, pointerType: 'touch' }))
  const drag = (a: At, z: At, sec = 0.35) => { const n = Math.round(sec * 60); finger('pointerdown', a); for (let i = 1; i <= n; i++) { finger('pointermove', [a[0] + ((z[0] - a[0]) * i) / n, a[1] + ((z[1] - a[1]) * i) / n]); t()?.step(1 / 60) } finger('pointerup', z) }
  const pull = (id: string) => { drag(t().from(id), t().to(id)); run(0.75) }
  const ids = (k: string): string[] => rules.PARTS[k].map((v: string[]) => v[0])
  const have = (k: string) => inv.count(s, k), costs = (k: string) => Object.fromEntries(Object.keys(RECIPES[k].cost).map((c) => [c, have(c)]))
  // The last touch, as it is told to him.
  function last(k: string) {
    run(1.4)
    expect(t().phase, k).toBe('last')
    const at = t().to(({ zipgun: 'bolt', pistol: 'slide', shotgun: 'barrels', rifle: 'bolt', crossbow: 'string', smg: 'bolt', minigun: 'barrels' } as any)[k]) as At
    if (k === 'shotgun') drag([at[0] + 40, at[1] + 30], [at[0] + 40, at[1] - 70])
    else if (k === 'minigun') { finger('pointerdown', at); for (let i = 0; i < 90 && t().phase === 'last'; i++) { finger('pointermove', [at[0], at[1] + Math.sin(i * 0.35) * 30]); t().step(1 / 60) } finger('pointerup', at) }
    else drag([at[0] + 20, at[1]], [at[0] - 95, at[1]])
  }
  const open = (k: string) => { g.panel.open('craft', { tab: k === 'zipgun' ? 'items' : 'gunbench', recipe: k }); ($('[data-op="make"]') as HTMLButtonElement).click(); expect(g.table.on, k).toBe(true) }
  const build = (k: string) => { for (const id of ids(k).slice(t().n)) pull(id); last(k); run(3) }
  const press = (what: string) => ($('#table [data-t="' + what + '"]') as HTMLButtonElement).click()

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
    delete s.table; delete s.watched
    // Nobody has learned anything yet: after three clean ones there would be no table any more.
    for (const k of Object.keys(s.count)) if (k.startsWith('clean:')) delete s.count[k]
    Object.assign(s, { hands: {}, plans: { shotgun: 1, crossbow: 1, rifle: 1, smg: 1, minigun: 1 }, folk: {}, skills: {}, zone: 0, step: 99, town: undefined, built: [{ t: 'gunbench', x: 6, z: 6, rot: 0, grade: 2 }] })
    for (const k of Object.keys(s.count)) if (/^(craft|table|clean):/.test(k)) delete s.count[k]
    Object.assign(s.gear, { gun: null, back: { k: 'pack', n: 1 } })
    s.bag.fill(null)
    s.chest.fill(null)
    let i = 0
    for (const c of new Set(ALL.flatMap((k) => Object.keys(RECIPES[k].cost)))) s.chest[i++] = { k: c, n: 90 }
    while (s.chest.length < i + 12) s.chest.push(null)
  })
  afterEach(() => { if (g.table.on) g.table.close(); if (g.panel.mode) g.panel.close(true) })

  for (const k of ALL) {
    it(k + ': goes together in one order and in no other, and it is paid for once, at the very end', () => {
      const before = costs(k), all = ids(k)
      open(k)
      expect([t().n, t().phase, document.body.classList.contains('tabled')]).toEqual([0, 'build', true])
      let bad = 0
      for (let n = 0; n < all.length; n++) {
        for (const wrong of all.slice(n + 1)) { pull(wrong); expect([t().n, t().bad], all.slice(0, n).join() + ' then ' + wrong).toEqual([n, ++bad]) }
        pull(all[n])
        expect([t().n, t().bad], all.slice(0, n + 1).join()).toEqual([n + 1, bad])
        // Nothing is gone yet, and the work is written down.
        expect([costs(k), s.table]).toEqual([before, { [k]: { n: n + 1, bad } }])
      }
      last(k)
      run(3)
      expect([t().phase, text('#table h1')]).toEqual(['won', ITEMS[k].name + (ITEMS[k].she ? ' готова' : ' готов')])
      for (const [c, n] of Object.entries(RECIPES[k].cost) as [string, number][]) expect(have(c), c).toBe((before[c] as number) - n)
      expect([s.gear.gun, s.hands[k], s.count['craft:' + k], s.table]).toEqual([{ k, n: 1, w: ITEMS[k].wear }, 1, 1, undefined])
      press('have')
      // In the window he came from he reads that it is ready.
      expect([g.table.on, g.panel.mode, $('#table'), document.body.classList.contains('tabled'), text('.plan .won')]).toEqual([false, 'craft', null, false, ITEMS[k].name + (ITEMS[k].she ? ' готова' : ' готов')])
      for (const [c, n] of Object.entries(RECIPES[k].cost) as [string, number][]) expect(have(c), c).toBe((before[c] as number) - n)
    }, 60000)
  }

  it('tells him nothing the first time he is wrong, and what comes first the second time', () => {
    open('pistol')
    expect(t().told).toBe('Соберите по порядку')
    run(2.5)
    pull('grip')
    pull('slide')
    expect(t().told).toBe('')
    drag(t().from('slide'), t().to('slide'))
    run(0.3)
    expect(t().told).toBe('Сначала ствол')
    // At the next place he may be wrong once again.
    run(3)
    pull('barrel')
    pull('slide')
    expect([t().told, t().bad, t().n]).toEqual(['', 3, 2])
  }, 30000)

  it('is no mistake when a part is only touched or laid down somewhere else', () => {
    open('pistol')
    const a = t().from('slide') as At
    finger('pointerdown', a); run(0.05); finger('pointerup', a); run(0.5)
    drag(a, [a[0] + 90, a[1] + 4]); run(0.6)
    // The finger is taken away from him: a call.
    finger('pointerdown', a); run(0.3); finger('pointercancel', a); run(0.6)
    expect([t().n, t().bad, t().held, t().from('slide').map(Math.round)]).toEqual([0, 0, null, a.map(Math.round)])
  }, 30000)

  it('gives fifteen in a hundred more for a work without a mistake', () => {
    open('pistol')
    build('pistol')
    expect([s.gear.gun.w, text('#table .clean')]).toEqual([Math.round(ITEMS.pistol.wear * 1.15), 'Без ошибок: на 15% прочнее'])
    // A smith gets more out of it as well.
    press('have')
    s.skills = { smith: 10 }
    s.gear.gun = null
    open('pistol')
    build('pistol')
    expect(s.gear.gun.w).toBe(Math.round(Math.round(ITEMS.pistol.wear * 1.5) * 1.15))
  }, 60000)

  it('stays as he has left it: after the cross, after a new start of the page, and beside another weapon', () => {
    open('rifle')
    for (const id of ids('rifle').slice(0, 3)) pull(id)
    pull('mag')
    const before = costs('rifle')
    press('shut')
    // The window of the bench is there again.
    expect([g.table.on, g.panel.mode, text('.plan h2')]).toEqual([false, 'craft', 'Винтовка'])
    expect([costs('rifle'), s.table]).toEqual([before, { rifle: { n: 3, bad: 1 } }])
    const again = inv.restore(JSON.stringify(s), null)
    expect([again.table, again.hands]).toEqual([s.table, s.hands])
    g.panel.close(true)
    open('pistol')
    expect(t().n).toBe(0)
    pull('grip')
    g.table.close()
    g.panel.close(true)
    open('rifle')
    expect([t().n, t().bad, t().parts.filter((q: any) => q.in).map((q: any) => q.id)]).toEqual([3, 1, ['stock', 'trigger', 'barrel']])
    build('rifle')
    expect([s.gear.gun?.k, s.gear.gun?.w, s.table]).toEqual(['rifle', ITEMS.rifle.wear, { pistol: { n: 1, bad: 0 } }])
  }, 60000)

  it('waits for the last touch as well, whatever he had put together', () => {
    for (const k of ['shotgun', 'crossbow', 'minigun']) {
      s.table = { [k]: { n: ids(k).length, bad: 0 } }
      open(k)
      last(k)
      run(3)
      expect([t().phase, s.hands[k]], k).toEqual(['won', 1])
      press('have')
    }
    // Pulled only half, it goes back and nothing has happened.
    s.table = { pistol: { n: 6, bad: 0 } }
    open('pistol')
    run(1.2)
    const at = t().to('slide') as At
    drag([at[0] + 20, at[1]], [at[0], at[1]])
    run(0.6)
    expect([t().phase, s.hands.pistol]).toEqual(['last', undefined])
  }, 60000)

  it('is written down after two of them, and the gunsmith says so when they meet, if he lives here', () => {
    const say = vi.spyOn(g.life, 'tell')
    open('pistol')
    build('pistol')
    expect(text('#table .prize')).toMatch(/Оружейник сможет собирать сам: 1 из 2/)
    press('again')
    build('pistol')
    expect([s.hands.pistol, s.watched, rules.learned(s, 'pistol')]).toEqual([2, undefined, true])
    expect(text('#table .prize')).toMatch(/Оружейник теперь соберёт его сам/)
    press('have')
    g.table.tick(5)
    expect(say).not.toHaveBeenCalled()
    // The same with him at home.
    Object.assign(s, { hands: { rifle: 1 }, folk: { gunsmith: { x: 5, z: 5, rot: 0, at: 0 } } })
    open('rifle')
    build('rifle')
    expect([s.watched, text('#table .prize')]).toEqual(['rifle', expect.stringMatching(/Семён теперь соберёт её сам/)])
    press('have')
    g.table.tick(5)
    expect(say).toHaveBeenCalledTimes(1)
    const [words, , done] = say.mock.calls[0] as any
    expect([words('gunsmith'), words('carpenter')]).toEqual(['Понял, как ты её собираешь. Дальше я сам.', ''])
    done()
    expect(s.watched).toBeUndefined()
    // Every next one is only a weapon.
    open('rifle')
    build('rifle')
    expect([s.watched, text('#table .prize')]).toEqual([undefined, expect.not.stringMatching(/Семён/)])
    say.mockRestore()
  }, 90000)

  it('is told by the gunsmith himself, over his head, once', () => {
    Object.assign(s, { folk: { gunsmith: { x: 6, z: 9, rot: 0, at: 0 } }, watched: 'pistol', hands: { pistol: 2 }, x: 3, z: 6, food: 90, water: 90, hp: 100, step: 99, wave: 0 })
    g.load()
    const he = g.life.list.find((v: any) => v.k === 'gunsmith')
    expect(he).toBeTruthy()
    let heard = 0
    for (let i = 0; i < 2400 && heard < 40; i++) {
      g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
      // Nobody speaks into a message that is still to be read, and here they stay for ever.
      for (const id of ['toast', 'banner']) document.getElementById(id)!.className = ''
      if (i % 40 === 0 && !he.inside) { Object.assign(s, { x: he.o.x + 1.6, z: he.o.z + 1.2 }); g.unstick?.(s) }
      g.update(1 / 20)
      if (i % 4 === 0) g.animate(1 / 20)
      if (/Понял, как ты его собираешь. Дальше я сам./.test(document.body.textContent!.replace(/\s+/g, ' '))) heard++
    }
    expect(heard).toBeGreaterThan(0)
    expect(s.watched).toBeUndefined()
    s.folk = {}
    g.load()
  }, 60000)

  it('does not open without the blueprint, without the parts and without a place for it', () => {
    s.plans = {}
    expect([g.table.open('rifle'), text('#toast')]).toEqual([false, expect.stringMatching(/^Чертёж: /)])
    expect([g.table.open('pistol'), g.table.close()][0]).toBe(true)
    s.chest.fill(null)
    expect(g.table.open('pistol')).toBe(false)
    // Every shelf and every pocket is full, and in his hand is a gun already.
    s.chest.length = 0
    for (const [c, n] of Object.entries(RECIPES.pistol.cost)) s.chest.push({ k: c, n: (n as number) + 1 })
    while (s.chest.length < stock.room(s)) s.chest.push({ k: 'log', n: ITEMS.log.max })
    for (let i = 0; i < inv.slotCount(s); i++) s.bag[i] = { k: 'log', n: ITEMS.log.max }
    s.gear.gun = { k: 'pistol', n: 1, w: 3 }
    const was = JSON.stringify([s.chest, s.bag, s.gear])
    expect([g.table.open('pistol'), JSON.stringify([s.chest, s.bag, s.gear])]).toEqual([false, was])
  }, 30000)

  it('lies free on every screen: nothing on top of anything, nothing under the cross, and every part has room for a finger', () => {
    for (const [w, h] of SIZES) for (const k of ALL) {
      Object.assign(window, { innerWidth: w, innerHeight: h })
      s.table = undefined
      expect(g.table.open(k), k).toBe(true)
      // Until the last of them lies on the cloth.
      run(1)
      t().scene.updateMatrixWorld(true)
      const what = (id: string) => k + ' ' + id + ' ' + w + 'x' + h, f = t().f, [cx, cy] = t().mid as At, W = w / f / 2, H = h / f / 2
      const shape = (q: any) => { const pts: number[] = []; q.g.traverseVisible((m: any) => { if (!m.isMesh) return; const a = m.geometry.attributes.position, v = q.g.position.clone(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); pts.push(...t().point(v)) } }); return mask(pts, 3) }
      const all = t().parts.map((q: any) => ({ id: q.id, m: shape(q) })), used = new Map<string, string>()
      for (const { id, m } of all) for (let z = 0; z < m.h; z++) for (let x = 0; x < m.w; x++) {
        if (!m.on[z * m.w + x]) continue
        const u = m.x0 + (x + 0.5) * 3, v = m.z0 + (z + 0.5) * 3, cell = Math.floor(u / 3) + ',' + Math.floor(v / 3), other = used.get(cell)
        if (other && other !== id) expect.fail(what(id) + ' lies on ' + other)
        used.set(cell, id)
        if (Math.abs(u) > W || Math.abs(v) > H) expect.fail(what(id) + ' leaves the picture')
        if (u > W - 50 && v < 50 - H) expect.fail(what(id) + ' lies under the cross')
      }
      // 44 points around its middle belong to it and to nobody else.
      for (const q of t().parts) { const o = t().outline(q); for (const a of [-21, 0, 21]) for (const b of [-21, 0, 21]) expect(t().at(cx + o.mid[0] * f + a, cy + o.mid[1] * f + b)?.id, what(q.id) + ' ' + a + ' ' + b).toBe(q.id) }
      g.table.close()
    }
  }, 90000)

  it('keeps everything when the phone is turned while he holds a part', () => {
    open('pistol')
    pull('grip')
    finger('pointerdown', t().from('barrel'))
    run(0.2)
    expect(t().held).toBe('barrel')
    Object.assign(window, { innerWidth: 844, innerHeight: 390 })
    run(0.5)
    expect([t().held, t().n, t().bad]).toEqual([null, 1, 0])
    pull('barrel')
    expect(t().n).toBe(2)
  }, 30000)

  it('hears the keys, and the game behind it does not', () => {
    open('pistol')
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyI', cancelable: true }))
    expect(g.panel.mode).toBe('craft')
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', cancelable: true }))
    expect([g.table.on, g.panel.mode]).toEqual([false, 'craft'])
  })

  // ---------- the more often the faster ----------
  // A thumb of its own, as quick as he likes: id: which one, n: so many pictures for the whole way.
  const flick = (id: string, n = 3, who = 3) => { const a = t().from(id) as At, z = t().to(id) as At; finger('pointerdown', a, who); for (let i = 1; i <= n; i++) { finger('pointermove', [a[0] + ((z[0] - a[0]) * i) / n, a[1] + ((z[1] - a[1]) * i) / n], who); t()?.step(1 / 60) } finger('pointerup', z, who) }
  const often = (k: string, n: number) => { s.count['table:' + k] = n }
  const go = () => ($('[data-op="make"]') as HTMLButtonElement).click()
  const bolt = (n = 3) => { const a = t().to('bolt') as At; finger('pointerdown', [a[0] + 20, a[1]]); for (let i = 1; i <= n; i++) { finger('pointermove', [a[0] + 20 - (110 * i) / n, a[1]]); t()?.step(1 / 60) } finger('pointerup', [a[0] - 90, a[1]]) }

  it('loses no touch of a quick finger: a flick of three pictures puts a part in, the very first time', () => {
    open('zipgun')
    for (const id of ids('zipgun')) { flick(id); t().step(1 / 60) }
    expect([t().n, t().bad]).toEqual([4, 0])
    // And he need not wait for the last part either: what still goes on is done the moment he touches the glass.
    bolt()
    run(0.1)
    expect([t().phase, s.count['craft:zipgun']]).toEqual(['rise', 1])
    // A thumb that was still at work does not take the sight of it from him. Touched once more after that, it is over at once.
    const touch = () => { finger('pointerdown', [300, 180]); finger('pointerup', [300, 180]); return t().phase }
    expect(touch()).toBe('rise')
    run(0.3)
    expect(touch()).toBe('won')
    press('have')
  }, 30000)

  it('knows a mere touch from a flick, and a flick to nowhere is no mistake', () => {
    open('zipgun')
    const a = t().from('tube') as At
    finger('pointerdown', a); finger('pointermove', [a[0] + 4, a[1] + 3]); finger('pointerup', [a[0] + 4, a[1] + 3]); run(0.5)
    finger('pointerdown', a); finger('pointermove', [a[0] + 60, a[1] - 10]); finger('pointerup', [a[0] + 60, a[1] - 10]); run(0.5)
    expect([t().n, t().bad]).toEqual([0, 0])
    // Of a flick the browser may tell only where it began and where it ended.
    const b = t().from('wood') as At
    finger('pointerdown', b); finger('pointerup', t().to('wood'))
    expect(t().n).toBe(1)
  }, 30000)

  it('has room for both thumbs: the next part waits over its place until the one before it is in', () => {
    open('zipgun')
    const at = (id: string) => [t().from(id), t().to(id)] as [At, At], [a, a2] = at('wood'), [b, b2] = at('tube')
    finger('pointerdown', a, 3); finger('pointerdown', b, 4)
    expect(t().holds).toEqual(['wood', 'tube'])
    for (let i = 1; i <= 6; i++) { finger('pointermove', [b[0] + ((b2[0] - b[0]) * i) / 6, b[1] + ((b2[1] - b[1]) * i) / 6], 4); t().step(1 / 60) }
    finger('pointerup', b2, 4)
    run(0.5)
    // Over its place, no mistake, and not in.
    expect([t().n, t().bad, t().holds]).toEqual([0, 0, ['wood']])
    for (let i = 1; i <= 6; i++) { finger('pointermove', [a[0] + ((a2[0] - a[0]) * i) / 6, a[1] + ((a2[1] - a[1]) * i) / 6], 3); t().step(1 / 60) }
    finger('pointerup', a2, 3)
    run(0.1)
    expect([t().n, t().bad]).toEqual([2, 0])
    // Laid down again, the one that waited goes back as well.
    const [c, c2] = at('tape'), [d, d2] = at('bolt')
    finger('pointerdown', c, 3); finger('pointerdown', d, 4)
    for (let i = 1; i <= 6; i++) { finger('pointermove', [d[0] + ((d2[0] - d[0]) * i) / 6, d[1] + ((d2[1] - d[1]) * i) / 6], 4); t().step(1 / 60) }
    finger('pointerup', d2, 4)
    run(0.3)
    finger('pointermove', [c[0] + 30, c[1] + 10], 3); finger('pointerup', [c[0] + 30, c[1] + 10], 3)
    run(1)
    expect([t().n, t().bad, t().from('bolt').map(Math.round)]).toEqual([2, 0, d.map(Math.round)])
    void c2
    // But two wrong ones at once do not help him.
    finger('pointerdown', d, 4); for (let i = 1; i <= 20; i++) { finger('pointermove', [d[0] + ((d2[0] - d[0]) * i) / 20, d[1] + ((d2[1] - d[1]) * i) / 20], 4); t().step(1 / 60) } finger('pointerup', d2, 4)
    run(0.6)
    expect([t().n, t().bad]).toEqual([2, 1])
  }, 30000)

  it('is done in less than half a second by a robot quicker than any human, the seventh time', () => {
    often('zipgun', 6)
    open('zipgun')
    expect([t().pace, t().show]).toEqual([2, 0])
    let sec = 0
    const plan = ids('zipgun').map((id) => [t().from(id), t().to(id)] as [At, At]), tick = () => { t()?.step(1 / 60); sec += 1 / 60 }
    // Two thumbs: the second one begins while the first one still pulls.
    for (let f = 0; f <= 14; f++) { plan.forEach(([a, z], j) => { const u = (f - j * 3) / 5; if (u < 0 || u > 1) return; const p: At = [a[0] + (z[0] - a[0]) * u, a[1] + (z[1] - a[1]) * u]; finger(u ? 'pointermove' : 'pointerdown', p, 3 + (j % 2)); if (u === 1) finger('pointerup', p, 3 + (j % 2)) }); tick() }
    bolt(3); sec += 3 / 60
    while (g.table.on && sec < 5) tick()
    expect(sec).toBeLessThan(0.5)
    expect([s.count['craft:zipgun'], s.count['clean:zipgun'], g.panel.mode, text('.plan .won'), text('.knack')]).toEqual([1, 1, 'craft', 'Самопал готов', 'Ещё 2, и делаете сразу'])
  }, 30000)

  it('does what it does by itself a third faster the third time, and twice as fast the seventh time', () => {
    // From the last part in his hand to the last touch, while he only looks on: it flies over, is screwed in, and the arrow comes.
    const looks = (times: number) => { delete s.table; often('zipgun', times); open('zipgun'); for (const id of ids('zipgun').slice(0, 3)) { flick(id); run(1.5) } flick('bolt'); let sec = 0; while (t().phase !== 'last' && sec < 4) { t().step(1 / 60); sec += 1 / 60 } g.table.close(); g.panel.close(true); return sec }
    const [first, third, seventh] = [looks(0), looks(2), looks(6)]
    expect(first).toBeGreaterThan(0.7)
    // To a picture or two.
    expect(Math.abs(third / first - 0.75), 'third ' + third.toFixed(2) + ' of ' + first.toFixed(2)).toBeLessThan(0.08)
    expect(Math.abs(seventh / first - 0.5), 'seventh ' + seventh.toFixed(2) + ' of ' + first.toFixed(2)).toBeLessThan(0.08)
  }, 30000)

  it('shows it whole twice, for half a second the third time, and not at all from the fifth time on, and one tap makes the next one', () => {
    const end = () => { let sec = 0; while (g.table.on && sec < 4) { if (t().phase === 'won' && $('#table [data-t="have"]')) return 'page'; t().step(1 / 60); sec += 1 / 60 } return sec }, seen: unknown[] = []
    g.panel.open('craft', { tab: 'items', recipe: 'zipgun' })
    for (let i = 0; i < 10; i++) {
      go()
      if (!g.table.on) { seen.push('at once'); continue }
      // One mistake every time, or his hands would know it after three.
      flick('tape'); run(0.8)
      for (const id of ids('zipgun')) { flick(id); run(0.3) }
      run(1)
      bolt()
      const sec = end()
      seen.push(typeof sec === 'number' ? (sec < 0.1 ? 'nothing' : sec < 0.62 ? 'a glance' : sec) : sec)
      if (g.table.on) press('have')
      expect([g.panel.mode, text('.plan h2'), ($('[data-op="make"]') as HTMLButtonElement).disabled], 'time ' + (i + 1)).toEqual(['craft', 'Самопал', false])
    }
    expect(seen).toEqual(['page', 'page', 'a glance', 'a glance', 'nothing', 'nothing', 'nothing', 'nothing', 'nothing', 'at once'])
    // The last one is as good as his best, without a game.
    const all = [...s.bag, ...s.chest].filter((o: any) => o?.k === 'zipgun')
    expect([all.length, Math.max(...all.map((o: any) => o.w)), s.count['table:zipgun'], text('.knack')]).toEqual([9, Math.round(ITEMS.zipgun.wear * 1.15), 10, 'Освоено'])
  }, 60000)

  it('tells in one line what has to be told, when there is no page for it any more', () => {
    // From an older game: he has made many, and the gunsmith has watched only once.
    often('pistol', 5); s.hands = { pistol: 1 }; s.folk = { gunsmith: { x: 5, z: 5, rot: 0, at: 0 } }
    open('pistol')
    for (const id of ids('pistol')) { flick(id); run(0.2) }
    last('pistol'); run(0.3)
    expect([g.table.on, text('.plan .won'), s.watched]).toEqual([false, 'Семён теперь соберёт его сам', 'pistol'])
    // And the time after which his hands know it.
    often('pistol', 8)
    open('pistol')
    flick('slide'); run(0.8)
    for (const id of ids('pistol')) { flick(id); run(0.2) }
    last('pistol'); run(0.3)
    expect([g.table.on, text('.plan .won'), text('.knack')]).toEqual([false, 'Пистолет: дальше сразу', 'Освоено'])
  }, 60000)

  it('is there at once the tenth time, whatever lay half done on the table', () => {
    often('zipgun', 9); s.table = { zipgun: { n: 2, bad: 1 } }
    const before = costs('zipgun')
    g.panel.open('craft', { tab: 'items', recipe: 'zipgun' })
    expect(text('[data-op="make"]')).toBe('Сделатьсразу')
    go()
    expect([g.table.on, g.panel.mode, s.gear.gun, s.table, text('.plan .won')]).toEqual([false, 'craft', { k: 'zipgun', n: 1, w: Math.round(ITEMS.zipgun.wear * 1.15) }, undefined, 'Самопал готов'])
    for (const [c, n] of Object.entries(RECIPES.zipgun.cost) as [string, number][]) expect(have(c), c).toBe((before[c] as number) - n)
  }, 30000)

  it('is made on the way as well: the home made one needs no bench', () => {
    s.bag[0] = { k: 'log', n: 1 }; s.bag[1] = { k: 'nails', n: 3 }; s.bag[2] = { k: 'tape', n: 1 }; s.bag[3] = { k: 'bolts', n: 1 }
    s.chest.fill(null)
    s.zone = 1
    s.took = {}
    open('zipgun')
    build('zipgun')
    press('have')
    expect([s.gear.gun?.k, s.bag.filter(Boolean).length, s.took]).toEqual(['zipgun', 0, { zipgun: 1 }])
    s.zone = 0
    delete s.took
  }, 30000)
})
