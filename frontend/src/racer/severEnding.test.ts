// How the story ends: with the fence around his house, and with a card of its own. There was a siren on the roof once that called a horde, and a
// radio station that called three waves. Whoever has one of them in an older game gets back what it has cost, and nothing else is left of them.
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { BUILDS, CHAPTERS, FOLK, FROM, ITEMS, RECIPES, STEPS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as E from '../../sever/estate.js'
// @ts-ignore: plain JS game module
import { TALKS } from '../../sever/gossip.js'
// @ts-ignore: plain JS game module
import * as village from '../../sever/village.js'
// @ts-ignore: plain JS game module
import { POOLS } from '../../sever/loot.js'
// @ts-ignore: plain JS game module
import { STEP, victories } from '../../sever/siege.js'
import SAVES from './severSaves.json'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 90000 })

// The real game without a picture, as in severPlay.test.ts.
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k in t ? t[k] : () => ({ width: 1 })),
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
// The wood is drawn with pictures from a file, and nobody loads them here.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))

type Goods = Record<string, number>
const SIREN = { ingot: 2, copperbar: 1, tape: 1 }, BOTH = { ingot: 6, copperbar: 1, tape: 3, chip: 3, bolts: 4 }, KINDS = Object.keys(BOTH)
const again = (s: object) => inv.restore(JSON.stringify(s), null) as any
const stock = (s: any) => Object.fromEntries(KINDS.map((k) => [k, inv.sumOf(s.chest, k)]).filter(([, n]) => n)) as Goods
const full = (o: Goods) => Object.fromEntries(KINDS.filter((k) => o[k]).map((k) => [k, o[k]]))
// A game of the version before, in which he has come so far.
const old = (more: object = {}) => ({ ...(inv.fresh() as any), chest: Array(40).fill(null), trips: 9, step: 30, wave: 0, raid: null, hordes: 0, won: false, estate: { ...E.START, house: 1, workshop: 2, mast: 0 }, ...more })
const ended = (more: object = {}) => again({ ...(inv.fresh() as any), trips: 9, step: STEPS.length, ...more })
const GONE = ['wave', 'raid', 'hordes', 'won']

describe('Sever: the end of the story', () => {
  it('comes with the fence and with what makes it stronger: nobody is called to it', () => {
    expect(CHAPTERS.at(-1)).toMatchObject({ title: 'Крепость', part: 'Рубеж', story: 'Мертвецы под окнами. Забор решит всё.' })
    expect(CHAPTERS.at(-1).steps.map((v: any) => [v.say, v.tasks.map((t: any) => [t.key, t.text])])).toEqual([['Двор открыт со всех сторон. Нужен забор.', [['build:fort', 'Поставить забор вокруг дома']]], ['Дерево долго не простоит.', [['up', 'Укрепить забор кирпичом и сталью']]]])
    expect(STEPS.flatMap((v: any) => v.tasks.map((t: any) => t.key)).filter((k: string) => /siren|horde|radio|signal|wave/.test(k))).toEqual([])
    expect(CHAPTERS.map((c: any) => c.part).filter(Boolean)).toEqual(['Один', 'Люди', 'Рубеж'])
  })

  it('has neither the one nor the other any more: no part, no thing to make, and nothing that only they gave', () => {
    expect([E.IDS.includes('mast'), E.IDS.length, 'mast' in E.START, BUILDS.siren, BUILDS.radio, E.partOf('siren'), E.partOf('radio')]).toEqual([false, 11, false, undefined, undefined, null, null])
    // What the prize was made of he finds or makes, and where the best of it lies is true.
    for (const k of ['receiver', 'powder', 'steel', 'bandage', 'bolts']) expect(FROM[k] || RECIPES[k], k).toBeTruthy()
    const lies = Object.keys(POOLS).filter((p) => POOLS[p].items?.some(([k]: any) => k === 'receiver'))
    expect([FROM.receiver, lies.includes('safe'), lies.length > 1]).toEqual(['сейфы, оружейные за решётками', true, true])
  })

  it('leaves no word about them anywhere in the game: only the siren of the police car in the town still howls', () => {
    const dir = resolve(process.cwd(), 'sever'), files = readdirSync(dir, { recursive: true }).map(String).filter((f) => f.endsWith('.js') && !/^(kent|vip)\b/.test(f)), found: string[] = []
    expect(files.length).toBeGreaterThan(100)
    for (const f of files) for (const line of readFileSync(resolve(dir, f), 'utf8').split('\n').filter((l) => !/^\s*\/\//.test(l))) {
      for (const [word] of line.matchAll(/(?<![а-яё])(орд(а|ы|е|у|ой|ам|ами|ах)|радиостанци[а-яё]*|мачт[а-яё]*|отбейте атаку|созва[а-яё]*|спасател[а-яё]*)(?![а-яё])/gi)) found.push(f + ': ' + word)
      if (!['people.js', 'patrol.js'].includes(f)) for (const [word] of line.matchAll(/(?<![а-яё])сирен[а-яё]*/gi)) found.push(f + ': ' + word)
    }
    // He is told once that it has been taken down.
    expect(found).toEqual(['game.js: Мачту'])
  })

  it('says every new line in the words of his phone: short, polite, without a dash', () => {
    const lines = [...CHAPTERS.map((c: any) => c.story), ...STEPS.flatMap((v: any) => v.tasks.map((t: any) => t.text)), ...['copper', 'copperbar', 'plate', 'bolts', 'chip', 'minigun'].map((k) => ITEMS[k].note), 'Мачту разобрали, материалы на складе.', ...E.IDS.flatMap((id: string) => E.PARTS[id].levels.flatMap((l: any) => (l.gives || []).map(([, t]: string[]) => t)))].filter(Boolean)
    for (const t of lines) { expect(t).not.toMatch(/[—–]/); expect(t).not.toMatch(/(?<![а-яё])(ты|тебя|тебе|твой|твоя|твоё|твои)(?![а-яё])/i) }
    for (const t of [...['copper', 'copperbar', 'plate', 'bolts', 'chip', 'minigun'].map((k) => ITEMS[k].note), ...CHAPTERS.filter((c: any) => ['Крепость', 'Ржавая жила'].includes(c.title)).map((c: any) => c.story)]) expect(t.length, t).toBeLessThanOrEqual(48)
    for (const t of TALKS as any[]) for (const [, x] of t.say) expect(x).not.toMatch(/[—–]/)
  })
})

describe('Sever: games that have a siren or a radio station', () => {
  const site = (to: number, hand = 0) => ({ id: 'mast', to, hand })
  it.each([
    ['a siren', { estate: { ...E.START, mast: 1 } }, SIREN],
    ['a radio station', { estate: { ...E.START, mast: 2 } }, BOTH],
    ['a siren just begun', { site: site(1) }, SIREN],
    ['a radio station half done', { estate: { ...E.START, mast: 1 }, site: site(2, 0.6) }, BOTH],
    ['a siren from before the great house', { estate: undefined, built: [{ t: 'bench', x: -6, z: 4, rot: 0 }, { t: 'siren', x: 1, z: 1, rot: 0 }] }, SIREN],
    ['both from before the great house', { estate: undefined, built: [{ t: 'bench', x: -6, z: 4, rot: 0 }, { t: 'siren', x: 1, z: 1, rot: 0 }, { t: 'radio', x: 3, z: 1, rot: 0 }] }, BOTH],
  ] as [string, object, Goods][])('%s: all of it is on the shelves again, once, and he is told', (_, more, cost) => {
    const s = again(old(more))
    expect([stock(s), s.news?.mast, s.site]).toEqual([full(cost), true, undefined])
    expect(['mast' in s.estate, s.built.some((b: any) => ['siren', 'radio'].includes(b.t))]).toEqual([false, false])
    for (const k of GONE) expect(k in s, k).toBe(false)
    // He has read it. However often the page is opened from now on, nothing comes a second time.
    delete s.news
    const next = again(s), third = again(next)
    expect([stock(next), next.news?.mast, stock(third), third.news?.mast]).toEqual([full(cost), undefined, full(cost), undefined])
    // And when he has not read it yet he is told later, but gets nothing more.
    expect([stock(again(again(old(more)))), again(again(old(more))).news?.mast]).toEqual([full(cost), true])
  })

  it('who has none gets nothing and hears nothing, and any other site goes on', () => {
    for (const more of [{}, { estate: undefined, built: [{ t: 'bench', x: -6, z: 4, rot: 0 }] }, { site: { id: 'kitchen', to: 1, hand: 0.4 } }]) {
      const s = again(old(more))
      expect([stock(s), s.news?.mast, s.site]).toEqual([{}, undefined, (more as any).site])
    }
    expect([stock(again(inv.fresh())), again(inv.fresh()).news]).toEqual([stock(inv.fresh()), undefined])
  })

  it('takes the pin off what nobody can build any more, and leaves every other one', () => {
    expect(['part:mast', 'build:siren', 'build:radio', 'part:kitchen'].map((id) => again(old({ pin: { id, so: 0 } })).pin)).toEqual([null, null, null, { id: 'part:kitchen', so: 0 }])
  })

  it('finds room for it on the fullest shelves, and all that lay there is still there', () => {
    const s = old({ estate: { ...E.START, mast: 2 } })
    s.chest = Array.from({ length: s.chest.length }, () => inv.make('stone', ITEMS.stone.max))
    const stones = inv.sumOf(s.chest, 'stone'), now = again(s)
    expect([stock(now), inv.sumOf(now.chest, 'stone')]).toEqual([full(BOTH), stones])
  })

  it('opens in the middle of an attack as if there had been none: nobody is left of it, and his victories count at the fence', () => {
    for (const [wave, raid] of [[1, 'horde'], [3, 'horde'], [2, 'signal']] as const) {
      const s = again(old({ wave, raid, hordes: 2, step: 46, estate: { ...E.START, fence: 1, mast: 2 }, base: { wave: 1 }, village: { t: 5, at: 5, go: 1, had: 1, over: 0, log: [], same: ['', 0], mood: {}, lock: {}, pot: [], late: [], auto: '', hungry: 0, grown: {}, won: [2, 90] }, folk: { carpenter: { x: 0, z: 0, t: 0 } } }))
      for (const k of GONE) expect(k in s, k).toBe(false)
      expect([s.step, s.base, s.siege.won, victories(s), stock(s)]).toEqual([STEPS.length, {}, 2 * STEP, 2 * STEP, full(BOTH)])
      // Nobody makes a feast of it a second time.
      village.live(s)
      expect(s.time - s.village.won[1]).toBeGreaterThanOrEqual(village.DAY)
    }
  })

  it('whoever stood in one of the steps that are gone is through with the story, everybody else stays where he was', () => {
    for (let step = 0; step < 48; step++) {
      const s = again(old({ step }))
      expect([step, s.step, !!inv.current(s), s.count['told:end']]).toEqual([step, Math.min(step, STEPS.length), step < STEPS.length, undefined])
    }
    // Whoever has won stays so, and nobody tells him a second time how it ends.
    const s = again(old({ step: 48, won: true }))
    expect([s.step, inv.current(s), s.count['told:end'], 'won' in s]).toEqual([STEPS.length, null, 1, false])
  })

  it('has no trace of them in the real games of the version before', () => {
    for (const [i, save] of SAVES.entries()) {
      const s = again(save), had = { ...(save as any).estate } as Goods, was = Object.fromEntries(KINDS.map((k) => [k, (save.chest as any[]).concat(save.bag as any[]).reduce((n, o) => n + (o?.k === k ? o.n : 0), 0)]))
      expect([i, s.step, s.news.mast, inv.current(s)]).toEqual([i, STEPS.length, true, null])
      const back = had.mast > 1 || (save.built as any[]).some((b) => b.t === 'radio') ? BOTH : SIREN, all = Object.fromEntries(KINDS.map((k) => [k, inv.sumOf([...s.chest, ...s.bag], k) - was[k]]))
      expect([i, full(all)]).toEqual([i, full(back)])
      delete s.news
      expect(JSON.stringify(s)).not.toMatch(/mast\b|siren|"radio"|horde|"raid"|"wave"|build:radio|signal/)
    }
  })
})

describe('Sever: after the story', () => {
  it('there is always something to follow: what the people want, then his own house, until every part of it stands', () => {
    // Nobody lives there, and the bicycle stands already: nothing but the house is left.
    const s = ended({ built: [{ t: 'bike', x: 0, z: 0, rot: 0, store: Array(15).fill(null) }], estate: { ...E.START, house: 1 } }), seen: string[] = []
    expect(inv.current(s)).toBeNull()
    for (let i = 0; i < 60; i++) {
      const all = inv.errands(s), e = all.find((v: any) => v.line === 'manor')
      if (!E.IDS.some((id: string) => E.next(s, id))) { expect(all).toEqual([]); break }
      expect(all.length).toBeGreaterThan(0)
      if (!e) break
      // It is the only line, and it is one line: his eyes go from the list to the window of the house.
      expect([all.length, e.title, e.goal]).toEqual([1, 'Ваш дом', 'room:' + e.id])
      expect(e.text.length, e.text).toBeLessThanOrEqual(48)
      expect(E.aimOf(s, e.goal)).toEqual({ id: e.id, lvl: E.levelOf(s, e.id) + 1 })
      seen.push(e.text)
      E.rise(s, e.id)
    }
    expect(seen.length).toBeGreaterThan(20)
    expect(new Set(seen).size).toBe(seen.length)
    // What is begun comes first.
    const t = ended({ built: [{ t: 'bike', x: 0, z: 0, rot: 0, store: Array(15).fill(null) }], estate: { ...E.START, house: 1 }, site: { id: 'kitchen', to: 1, hand: 0.3 } })
    expect(inv.errands(t).map((e: any) => e.text)).toEqual(['Построить: ' + E.PARTS.kitchen.levels[0].name.toLowerCase()])
  })

  it('comes after everything else he could do, and never while the story goes on', () => {
    const folk = Object.fromEntries(Object.keys(FOLK).map((k) => [k, { x: 0, z: 0, t: 0 }]))
    expect(inv.errands(ended({ folk })).map((e: any) => e.line)).not.toContain('manor')
    expect(inv.errands(ended({ folk })).length).toBeGreaterThan(5)
    const s = ended({ built: [{ t: 'bike', x: 0, z: 0, rot: 0, store: Array(15).fill(null) }] })
    for (const step of [20, 41, 42]) expect(inv.errands({ ...s, step }).map((e: any) => e.line)).not.toContain('manor')
  })
})

describe('Sever: the end of the story in the game', () => {
  let g: any, s: any
  const $ = (q: string) => document.querySelector(q) as HTMLElement, text = (q: string | Element) => ((typeof q === 'string' ? $(q) : q)?.textContent || '').replace(/[\s\u00a0\u2003]+/g, ' ').trim(), DT = 1 / 20
  const empty = () => g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
  const run = (sec: number, each?: () => unknown) => { for (let t = 0; t < sec; t += DT) { empty(); Object.assign(s, { food: 90, water: 90, hp: 100 }); g.update(DT); g.animate(DT); if (each?.()) return t } return sec }
  const quiet = () => { $('#banner').className = ''; document.querySelectorAll('.brought').forEach((e) => e.remove()) }
  const press = (word: string) => { const b = [...document.querySelectorAll('#overlay button')].find((e) => text(e) === word) as HTMLButtonElement; expect(b, word).toBeTruthy(); b.click() }
  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // Somebody comes back who stood before the radio station, with both of them on his roof.
    localStorage.setItem('mindcrafti.sever.v3', JSON.stringify({ ...SAVES[2], zone: 0, x: 4, z: 9 }))
    // @ts-ignore: plain JS game module
    await (await import('../../sever/game.js')).ready
    g = (window as any).sever; s = g.s
  })

  it('tells him first what has become of the mast, then how the story ends, and each of them once', () => {
    expect([text('.brought h3'), text('.brought li')]).toEqual(['Пока вас не было', 'Мачту разобрали, материалы на складе.'])
    // Nothing comes over a card he has not read.
    run(4)
    expect(g.panel.mode || null).toBe(null)
    quiet()
    const xp = s.xp
    run(4, () => g.panel.mode)
    expect([g.panel.mode, s.xp - xp]).toEqual(['dialog', 150])
    expect([text('.dialog h1'), [...document.querySelectorAll('.dialog p')].map(text)]).toEqual(['Рубеж стоит', ['Была разбитая машина. Теперь крепость и люди.', [Object.keys(s.folk).length, s.kills, s.trips].join(' ')]])
    expect([...document.querySelectorAll('.dialog p span[aria-label]')].map((e) => e.getAttribute('aria-label'))).toEqual(['Жителей: ' + Object.keys(s.folk).length, 'Побеждено врагов: ' + s.kills, 'Вылазок: ' + s.trips])
    press('Жить дальше')
    run(8)
    expect(g.panel.mode || null).toBe(null)
    const next = again(s)
    expect([next.count['told:end'], next.news]).toEqual([1, undefined])
  })

  it('leaves nothing of them in his yard, in the window of his house and on his screen', () => {
    expect(g.world.objects.filter((o: any) => /siren|radio|mast/.test(o.t))).toEqual([])
    g.base.open()
    run(1)
    const shown = [...document.querySelectorAll('#base nav [data-op^="part:"]')].map((e) => e.getAttribute('aria-label'))
    expect(shown).toEqual(E.IDS.map((id: string) => E.PARTS[id].name))
    expect([shown.length, text('#base').match(/Мачта|Сирена|Радиостанция/)]).toEqual([11, null])
    g.base.close()
    run(1)
    // He is led on: a line with a title of its own stands there, and the mark knows the way.
    g.hud()
    expect(text('#quest')).not.toBe('')
    expect(text('#quest')).not.toMatch(/Свободная игра/)
  })

  it('ends with the last beam of the stronger fence: the title first, then the card, and not with the dead at the door', () => {
    Object.assign(s, { step: STEPS.length - 1, base: {}, siege: false })
    delete s.count['told:end']
    quiet()
    expect(inv.current(s).tasks.map((t: any) => t.key)).toEqual(['up'])
    g.event('up', 1)
    expect([s.step, inv.current(s)]).toEqual([STEPS.length, null])
    const near = vi.spyOn(g.siege, 'near').mockReturnValue(true)
    run(5)
    expect(g.panel.mode || null).toBe(null)
    near.mockRestore()
    quiet()
    run(8, () => g.panel.mode)
    expect([g.panel.mode, text('.dialog h1')]).toEqual(['dialog', 'Рубеж стоит'])
    press('Жить дальше')
    // Out there nobody tells him either, he hears it when he is at home.
    delete s.count['told:end']
    s.zone = 2
    run(5)
    expect(g.panel.mode || null).toBe(null)
    s.zone = 0
    s.count['told:end'] = 1
  })

  it('is written down in his journal', () => {
    g.panel.open('journal')
    expect(text('#overlay')).toContain('Главная история пройдена.')
    expect(text('#overlay')).not.toMatch(/(?<![а-яё])орд(а|ы|у|ой)(?![а-яё])/i)
    g.panel.close(true)
    g.panel.open('help')
    expect(text('#overlay')).not.toMatch(/(?<![а-яё])орд(а|ы|у|ой)(?![а-яё])|радиостанци/i)
    g.panel.close(true)
  })
})
