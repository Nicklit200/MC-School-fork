// The copy on the server as he sees it: the question on the start page, the part in the settings, the keys for a code and the card with what was
// found, in the real page and the real game, with the small server of severCloudServer.ts behind them.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createServer, game, names, type Server } from './severCloudServer'
// @ts-ignore: plain JS game modules
import * as inv from '../../sever/inventory.js'
// @ts-ignore
import { CHAPTERS, STEPS } from '../../sever/data.js'

vi.setConfig({ testTimeout: 240000, hookTimeout: 60000 })
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))
const { me, client, request } = vi.hoisted(() => {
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
  return { me: vi.fn(), client: vi.fn(), request: vi.fn() }
})
vi.mock('../api/client', () => { client(); return { api: { auth: { me } }, request } })
vi.mock('./severAccess', () => ({ canPlaySever: () => true }))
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

const html = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
const $ = (q: string) => document.querySelector(q) as HTMLElement, text = (q: string) => $(q)?.textContent?.replace(/\s+/g, ' ').trim()
const named = (t: string, from: ParentNode = document) => [...from.querySelectorAll('button')].find((b) => b.textContent!.includes(t) || b.getAttribute('aria-label') === t) as HTMLButtonElement
const titleOf = (step: number) => CHAPTERS[STEPS[step].chapter].title
let server: Server, jar: { cookie: string }, k: ReturnType<typeof names>
// What the routes of the microphone answer, see notes.js. null: nobody is there.
let spoken: ((path: string, body: any) => Response) | null = null
const note = () => JSON.parse(localStorage.getItem(k.CLOUD) || '{}'), kept = (key = k.KEY) => JSON.parse(localStorage.getItem(key) || 'null')
// The page as it comes from the site. link: the open one, otherwise his own in the frame of the cabinet.
async function page(link = true) {
  await left()
  watchPage()
  // First the address: what the page before is still loading would otherwise make the names of its own game those of this one.
  window.history.replaceState({}, '', link ? '/sever/play/' : '/sever/index.html')
  vi.resetModules()
  document.documentElement.className = ''
  document.body.className = ''
  document.body.innerHTML = html
  k = names(link)
  Object.defineProperty(window, 'frameElement', { configurable: true, value: link ? null : Object.assign(document.createElement('iframe'), {}) })
  if (!link) window.frameElement!.setAttribute('data-sever', '')
}
// A page that is closed is gone with everything that it was waiting for. In one window for all tests somebody has to see to that.
const closing: (() => void)[] = []
// What it loads in the background and nobody waits for, like the microphone, is waited for: for the next page all modules are thrown away, and
// it would find those half done.
async function left() {
  await vi.dynamicImportSettled()
  while (closing.length) closing.pop()!()
}
function watchPage() {
  const { setTimeout: later, setInterval: every, clearTimeout: no, clearInterval: never } = globalThis, put: [EventTarget, string, any, any][] = [], ids: any[] = [], was = [window.addEventListener, document.addEventListener]
  for (const at of [window, document]) {
    const add = at.addEventListener.bind(at) as any
    at.addEventListener = ((type: string, f: any, o: any) => { put.push([at, type, f, o]); add(type, f, o) }) as never
  }
  Object.assign(globalThis, { setTimeout: (...a: any[]) => { const id = (later as any)(...a); ids.push(id); return id }, setInterval: (...a: any[]) => { const id = (every as any)(...a); ids.push(id); return id } })
  closing.push(() => {
    Object.assign(globalThis, { setTimeout: later, setInterval: every })
    window.addEventListener = was[0] as never
    document.addEventListener = was[1] as never
    for (const [at, type, f, o] of put) at.removeEventListener(type, f, o)
    for (const id of ids) { no(id); never(id) }
  })
}
beforeEach(() => {
  localStorage.clear(); sessionStorage.clear()
  server = createServer(); server.slow = 5; jar = { cookie: '' }; spoken = null
  vi.stubGlobal('fetch', vi.fn((url: string, o: any) => {
    if (String(url).startsWith('/api/v1/public/sever-saves/')) return server.send(jar)(String(url), o)
    if (spoken && String(url).startsWith('/api/v1/public/sever-notes/')) return Promise.resolve(spoken(String(url).split('/').pop()!, JSON.parse(o.body)))
    return Promise.reject(new TypeError('no net'))
  }))
  window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as never
  me.mockReset().mockResolvedValue({}); client.mockReset(); request.mockReset()
  // jsdom cannot load a page once more, and says so.
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(async () => {
  await left()
  vi.unstubAllGlobals()
  vi.doUnmock('../../sever/game.js')
})

// A copy of somebody who has gone on: twelve digits lead to it.
const there = (o: object = {}, info: object = {}, at = new Date()) => {
  const g = game({ step: 12, xp: 2000, ...o })
  server.saves.set('700100200300', { rev: 5, at: at.toISOString(), info: { name: g.look.name, level: inv.level(g).l, title: titleOf(g.step), ...info }, data: JSON.stringify(g), kept: [] })
  return '700100200300'
}
const rest = (ms: number) => new Promise((go) => setTimeout(go, ms))
// A busy machine takes its time.
const until = <T,>(f: () => T | Promise<T>) => vi.waitFor(f, { timeout: 60000, interval: 20 })
// A real finger, as the phone tells of it.
const finger = (e: Element, type: string) => e.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, detail: 1, button: 0 }), { pointerId: 7, pointerType: 'touch', isPrimary: true }))
const tap = (e: Element) => { finger(e, 'pointerdown'); finger(e, 'pointerup'); e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })) }
const type = async (code: string) => { for (const d of code) { tap($('#keypad [data-key="' + d + '"]')); await rest(5) } }

describe('Sever: the start page', () => {
  // What the game would have found when it was loaded.
  let loaded: { step: number | undefined; note: any }[] = []
  const start = async () => {
    loaded = []
    vi.doMock('../../sever/game.js', () => { loaded.push({ step: kept()?.step, note: note() }); return { ready: Promise.resolve(), onLeave() {}, midway: () => false } })
    // @ts-ignore: plain JS game module
    await import('../../sever/start.js')
  }
  // In the cabinet nobody taps first, so there the game begins after PATIENCE, with an answer or without one. A busy machine needs longer than
  // that to read the modules of a page that is made of paper, and that is not what is tried here.
  const calm = async () => {
    // @ts-ignore: plain JS game module
    Object.assign((await import('../../sever/cloud.js')).PATIENCE, { mine: 60000, none: 60000 })
  }

  it('says who was found before he taps, and plays that game', async () => {
    await page()
    jar.cookie = there()
    await start()
    await until(() => expect(text('#boot [role=status]')).toBe('Игра восстановлена: Артур, ур. ' + inv.level({ xp: 2000 }).l))
    expect([loaded.length, named('Играть').hidden]).toEqual([0, false])
    named('Играть').click()
    await until(() => expect($('#boot')).toBeNull())
    expect([loaded[0].step, loaded[0].note.code, client.mock.calls.length]).toEqual([12, '700100200300', 0])
  })

  it('asks when another phone has gone on: two cards with level, chapter and hour, nothing of them is ever more than text', async () => {
    await page()
    const at = new Date(); at.setHours(0, 20)
    const code = there({ id: 'g1', look: { ...game().look, name: '<img src=x>' } }, {}, at), mine = new Date(Date.now() - 864e5)
    localStorage.setItem(k.KEY, JSON.stringify(game({ step: 7, id: 'g1' })))
    localStorage.setItem(k.CLOUD, JSON.stringify({ code, rev: 3, head: ['abcde1234', 3], told: 1, seen: +mine }))
    await start()
    await until(() => expect($('.choice')).toBeTruthy())
    const two = (n: number) => String(n).padStart(2, '0'), cards = [...document.querySelectorAll('.choice .phone')].map((e) => [...e.children].map((c) => c.textContent))
    expect([text('.choice h2'), [...document.querySelectorAll('.choice button')].map((b) => b.textContent + ' ' + b.className)]).toEqual(['На другом телефоне вы ушли дальше', ['Продолжить оттуда gold', 'Остаться здесь ']])
    expect(cards).toEqual([['Там', 'ур. ' + inv.level({ xp: 2000 }).l, titleOf(12), 'сегодня 00:20'], ['Здесь', 'ур. ' + inv.level({ xp: 400 }).l, titleOf(7), 'вчера ' + two(mine.getHours()) + ':' + two(mine.getMinutes())]])
    expect([document.querySelectorAll('.choice img').length, $('#boot').classList.contains('asking'), loaded.length]).toEqual([0, true, 0])
    // The finger that was on its way to the button that stood there a moment ago chooses nothing.
    named('Продолжить оттуда').click()
    await rest(60)
    expect([loaded.length, kept().step]).toEqual([0, 7])
    await rest(450)
    named('Продолжить оттуда').click()
    named('Остаться здесь').click()
    await until(() => expect($('#boot')).toBeNull())
    expect([loaded.length, loaded[0].step, loaded[0].note.rev, kept(k.BEFORE).step]).toEqual([1, 12, 5, 7])
  })

  it('he stays with what is here, also when he has tapped before there was an answer', async () => {
    await page()
    server.slow = 300
    const code = there({ id: 'g1' }, { name: '<b>' })
    localStorage.setItem(k.KEY, JSON.stringify(game({ step: 7, xp: 9000, id: 'g1' })))
    localStorage.setItem(k.CLOUD, JSON.stringify({ code, rev: 3, head: ['abcde1234', 3], told: 1 }))
    await start()
    await until(() => expect(named('Играть')).toBeTruthy())
    named('Играть').click()
    expect([named('Играть').hidden, text('#boot [role=status]')]).toEqual([true, 'Загрузка игры…'])
    await until(() => expect($('.choice')).toBeTruthy())
    // Here he is ahead, and the golden button says so.
    expect([text('.choice h2'), named('Остаться здесь').className]).toEqual(['Игра шла и на другом телефоне', 'gold'])
    await rest(480)
    named('Остаться здесь').click()
    await until(() => expect($('#boot')).toBeNull())
    expect([loaded.length, loaded[0].step, loaded[0].note.code]).toEqual([1, 7, code])
    // What he has decided is done at once, and the other one is kept: there and here.
    await until(() => expect(server.game().step).toBe(7))
    expect([JSON.parse(server.at().kept[0].data).step, kept(k.BEFORE).step, server.puts().map((l) => [l.body.rev, l.body.force])]).toEqual([12, 12, [[5, true]]])
  })

  it('a slow answer is good enough as long as he only looks at the page', async () => {
    await page()
    server.slow = 2900
    there({ id: 'g1' })
    localStorage.setItem(k.KEY, JSON.stringify(game({ step: 7, id: 'g1' })))
    localStorage.setItem(k.CLOUD, JSON.stringify({ code: '700100200300', rev: 3, head: ['abcde1234', 3], told: 1 }))
    await start()
    await until(() => expect($('.choice')).toBeTruthy())
    expect([text('.choice h2'), loaded.length]).toEqual(['На другом телефоне вы ушли дальше', 0])
  })

  it('without an answer the tap leads to the game all the same', async () => {
    await page()
    server.mode = 'deaf'
    localStorage.setItem(k.KEY, JSON.stringify(game()))
    await start()
    await until(() => expect(named('Играть')).toBeTruthy())
    const from = performance.now()
    named('Играть').click()
    await until(() => expect($('#boot')).toBeNull())
    // Two and a half seconds, see severCloud.test.ts, and not the fifteen that a request may take.
    expect([performance.now() - from < 9000, loaded[0].step]).toEqual([true, 7])
  })

  it('the page has stood open since this morning, and he has played on the other phone: with the tap he is asked', async () => {
    await page()
    const code = there({ step: 7, id: 'g1', line: { abcde1234: 3 } })
    localStorage.setItem(k.KEY, JSON.stringify(game({ step: 7, id: 'g1', line: { abcde1234: 3 } })))
    localStorage.setItem(k.CLOUD, JSON.stringify({ code, rev: 5, head: ['abcde1234', 3], told: 1 }))
    await start()
    await until(() => expect(named('Играть')).toBeTruthy())
    await rest(100)
    expect([$('.choice'), server.paths()]).toEqual([null, ['look']])
    Object.assign(server.at(code), { rev: 9, data: JSON.stringify(game({ step: 15, xp: 3000, id: 'g1', line: { abcde1234: 3, zzzzz1111: 400 } })) })
    const now = Date.now()
    vi.spyOn(Date, 'now').mockImplementation(() => now + 6 * 3600e3)
    named('Играть').click()
    await until(() => expect($('.choice')).toBeTruthy())
    expect([text('.choice h2'), loaded.length]).toEqual(['На другом телефоне вы ушли дальше', 0])
    await rest(480)
    named('Продолжить оттуда').click()
    await until(() => expect($('#boot')).toBeNull())
    expect([loaded.length, loaded[0].step, kept(k.BEFORE).step]).toEqual([1, 15, 7])
    vi.mocked(Date.now).mockRestore()
  })

  it('the game that he has brought does not start: one button, and the one before is there again', async () => {
    await page()
    const code = there({ step: 15 })
    localStorage.setItem(k.KEY, JSON.stringify(game({ step: 7 })))
    await start()
    vi.doMock('../../sever/game.js', () => { loaded.push({ step: kept()?.step, note: note() }); return { ready: Promise.reject(new Error('no such thing')), onLeave() {}, midway: () => false } })
    await until(() => expect(named('Ввести код')).toBeTruthy())
    tap(named('Ввести код'))
    await type(code)
    await until(() => expect($('.choice')).toBeTruthy())
    await rest(480)
    tap(named('Играть эту игру'))
    await until(() => expect(text('#boot [role=status]')).toMatch(/^Не удалось запустить игру/))
    const buttons = () => [...document.querySelectorAll('#boot button')].filter((b) => !(b as HTMLElement).hidden).map((b) => b.textContent)
    expect([kept().step, buttons()]).toEqual([15, ['Ещё раз', 'Вернуть прежнюю игру']])
    tap(named('Вернуть прежнюю игру'))
    await until(() => expect(kept().step).toBe(7))
    expect(kept(k.BEFORE).step).toBe(15)
    // The next time only the net is gone: that is no reason to change anything.
    await page()
    await start()
    vi.doMock('../../sever/game.js', () => ({ ready: Promise.reject(new TypeError('Failed to fetch dynamically imported module: /assets/game.js')), onLeave() {}, midway: () => false }))
    await until(() => expect(named('Играть')?.hidden).toBe(false))
    named('Играть').click()
    await until(() => expect(text('#boot [role=status]')).toMatch(/^Не удалось запустить игру/))
    expect([kept().step, buttons()]).toEqual([7, ['Ещё раз']])
  })

  it('a new phone: a small button under the golden one, twelve digits, one tap, and he plays his game', async () => {
    await page()
    const code = there({ look: { ...game().look, name: 'Оля' } }, { name: 'Оля' }, new Date(new Date(Date.now() - 864e5).setHours(21, 14)))
    await start()
    await until(() => expect(named('Ввести код')).toBeTruthy())
    // No word more on the page than before, and nobody has to read anything about it.
    expect([...document.querySelectorAll('#boot > *')].map((e) => e.tagName + ' ' + e.textContent)).toEqual(['B Северный рубеж', 'SPAN Выживание против зомби. Вход не нужен, игра сохраняется сама.', 'BUTTON Играть', 'BUTTON Ввести код', 'SMALL '])
    tap(named('Ввести код'))
    // One place for both codes.
    expect([$('#keypad').querySelectorAll('.cells i').length, $('#keypad [data-key="ok"]').style.visibility]).toEqual([12, 'hidden'])
    await type('000000000000')
    await until(() => expect(text('#keypad p')).toBe('Такого кода нет'))
    await type(code)
    await until(() => expect(text('#keypad p')).toMatch(/^Оля, ур\. \d+, вчера 21:14$/))
    await until(() => expect($('.choice')).toBeTruthy())
    const level = inv.level({ xp: 2000 }).l
    expect([$('#keypad'), text('.choice h2'), [...document.querySelectorAll('.choice .phone')].map((e) => [...e.children].map((c) => c.textContent)), [...document.querySelectorAll('.choice button')].map((b) => b.textContent + ' ' + b.className)]).toEqual([null, 'Игра найдена', [['Оля', 'ур. ' + level, titleOf(12), 'вчера 21:14']], ['Играть эту игру gold', 'Назад ']])
    // Nothing has happened yet, and he may think better of it.
    await rest(480)
    tap(named('Назад'))
    await until(() => expect($('.choice')).toBeNull())
    expect([kept(), loaded.length, named('Играть').hidden, $('#boot').className, jar.cookie]).toEqual([null, 0, false, '', ''])
    tap(named('Ввести код'))
    await type(code)
    await until(() => expect($('.choice')).toBeTruthy())
    await rest(480)
    // Just now there is no net: he reads it there, and taps once more.
    server.mode = 'away'
    tap(named('Играть эту игру'))
    await until(() => expect(text('.choice p')).toBe('Нет связи, попробуйте ещё раз'))
    expect([loaded.length, kept()]).toEqual([0, null])
    server.mode = 'up'
    tap(named('Играть эту игру'))
    await until(() => expect($('#boot')).toBeNull())
    expect([loaded.length, loaded[0].step, loaded[0].note.code, kept().look.name, jar.cookie]).toEqual([1, 12, code, 'Оля', code])
  })

  it('a code on a phone on which somebody plays: he sees both games, and the one that goes is kept', async () => {
    await page()
    const code = there({}, { name: '<b>Оля' })
    localStorage.setItem(k.KEY, JSON.stringify(game({ step: 7 })))
    await start()
    await until(() => expect(named('Ввести код')).toBeTruthy())
    tap(named('Ввести код'))
    await type(code)
    await until(() => expect($('.choice')).toBeTruthy())
    expect([[...document.querySelectorAll('.choice h3')].map((e) => e.textContent), document.querySelectorAll('.choice .phone b').length]).toEqual([['<b>Оля', 'Здесь'], 2])
    await rest(480)
    tap(named('Играть эту игру'))
    await until(() => expect($('#boot')).toBeNull())
    expect([loaded.length, loaded[0].step, kept(k.BEFORE).step]).toEqual([1, 12, 7])
  })

  it('while he types nothing else is put before him, and a game that he has brought himself is not asked about', async () => {
    await page()
    server.slow = 150
    const code = there({ step: 15 })
    server.saves.set('700100200301', { ...server.at(code), rev: 7, data: JSON.stringify(game({ step: 12, id: 'g1' })) })
    localStorage.setItem(k.KEY, JSON.stringify(game({ step: 7, id: 'g1' })))
    localStorage.setItem(k.CLOUD, JSON.stringify({ code: '700100200301', rev: 3, head: ['abcde1234', 3], told: 1 }))
    await start()
    await until(() => expect(named('Ввести код')).toBeTruthy())
    tap(named('Ввести код'))
    await rest(700)
    expect([!!$('#keypad'), $('.choice')]).toEqual([true, null])
    // He closes the keys without a code: now he is asked.
    tap($('#keypad [data-key="away"]'))
    await until(() => expect(text('.choice h2')).toBe('На другом телефоне вы ушли дальше'))
    // The same once more, and this time he brings a game.
    await page()
    await start()
    await until(() => expect(named('Ввести код')).toBeTruthy())
    tap(named('Ввести код'))
    await type(code)
    await until(() => expect(text('.choice h2')).toBe('Игра найдена'))
    await rest(480)
    tap(named('Играть эту игру'))
    await until(() => expect($('#boot')).toBeNull())
    expect([loaded.length, loaded[0].step, document.querySelectorAll('.choice').length]).toEqual([1, 15, 0])
  })

  it('eight digits and the tick there make the phone his for the microphone, and nothing else changes', async () => {
    await page()
    const asked: string[] = []
    spoken = (path, body) => { asked.push(path + ' ' + body.code); return new Response(JSON.stringify({ paired: true }), { status: body.code === '48291307' ? 200 : 404 }) }
    await start()
    await until(() => expect(named('Ввести код')).toBeTruthy())
    tap(named('Ввести код'))
    await type('48291308')
    expect($('#keypad [data-key="ok"]').style.visibility).toBe('')
    tap($('#keypad [data-key="ok"]'))
    await until(() => expect(text('#keypad p')).toBe('Код не подошёл'))
    await type('48291307')
    tap($('#keypad [data-key="ok"]'))
    await until(() => expect(text('#keypad p')).toBe('Микрофон включён'))
    await until(() => expect($('#keypad')).toBeNull())
    expect([asked, localStorage.getItem(k.KEY + '.mic'), named('Играть').hidden, $('.choice'), loaded.length, document.querySelector('#note')]).toEqual([['pair 48291308', 'pair 48291307'], '1', false, null, 0, null])
    // The game begins with one tap as always.
    tap(named('Играть'))
    await until(() => expect($('#boot')).toBeNull())
    expect(loaded.length).toBe(1)
  })

  it('in the cabinet his account finds the game, and another computer of his is asked about', async () => {
    await page(false)
    there({ step: 15 })
    const data = server.at()
    request.mockImplementation(async (method: string, path: string, body: any) => { if (path !== '/sever-save') throw new Error(path); if (method === 'PUT') return { rev: 1, body }; return { code: '700100200300', rev: data.rev, at: data.at, info: data.info, data: data.data } })
    await calm()
    await start()
    await until(() => expect($('#boot')).toBeNull())
    expect([loaded[0].step, loaded[0].note.code, request.mock.calls.map((c) => c[0] + ' ' + c[1]), server.paths()]).toEqual([15, '700100200300', ['GET /sever-save'], []])
    await page(false)
    localStorage.clear()
    localStorage.setItem(k.KEY, JSON.stringify(game({ step: 7 })))
    await calm()
    await start()
    await until(() => expect($('.choice')).toBeTruthy())
    expect([text('.choice h2'), loaded.length, jar.cookie]).toEqual(['Нашлась ваша прежняя игра', 0, ''])
    await rest(480)
    named('Остаться здесь').click()
    await until(() => expect($('#boot')).toBeNull())
    expect(loaded[0].step).toBe(7)
  })
})

describe('Sever: in the running game', () => {
  // Opened as start.js does it, and his game is there.
  const open = async (o: object | null = {}) => {
    await page()
    if (o) localStorage.setItem(k.KEY, JSON.stringify(game({ look: { ...game().look }, count: { 'open:chest': 1 }, ...o })))
    // @ts-ignore: plain JS game modules
    const { cloud } = await import('../../sever/cloud.js')
    const found = await cloud.begin()
    // @ts-ignore
    await (await import('../../sever/game.js')).ready
    const g = (window as any).sever
    // Whoever has no face yet stands before the mirror until he has one.
    g.s.look ||= { ...game().look, name: 'Новый' }
    while (g.panel.mode) g.panel.close(true)
    return { g, cloud, found }
  }
  const settings = async () => { tap($('#gear')); await until(() => expect($('#overlay').className).toBe('view-settings')); await rest(320) }
  const put = async () => { window.dispatchEvent(new Event('pagehide')); await rest(120) }

  it('the settings show the copy and the code, he copies it, types in another one, and plays that game', async () => {
    const { g } = await open({ step: 7 })
    await settings()
    // The copy goes out while the window is open: the line in it goes with it, and there is the code.
    await put()
    await until(() => expect(text('.cloud .kept')).toBe('На сервере: только что'))
    const own = server.code
    expect([...document.querySelectorAll('.cloud .code b')].map((e) => e.textContent)).toEqual(own.match(/.{3}/g))
    expect(text('.view-settings')).not.toMatch(/в этом браузере/)
    const write = vi.fn(async () => {})
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: write } })
    tap(named('Копировать'))
    await until(() => expect(text('#toast')).toBe('Код скопирован'))
    expect(write).toHaveBeenCalledWith(own.match(/.{3}/g)!.join(' '))

    const code = there({ step: 12, look: { ...game().look, name: 'Оля' } }, {}, new Date(new Date(Date.now() - 864e5).setHours(21, 14)))
    tap(named('Ввести код'))
    expect([$('#keypad').querySelectorAll('.cells i').length, document.querySelectorAll('input:not([type=range])').length]).toEqual([12, 0])
    // Wrong, and then too often.
    await type('000000000000')
    await until(() => expect(text('#keypad p')).toBe('Такого кода нет'))
    server.mode = 429
    await type('000000000001')
    await until(() => expect(text('#keypad p')).toBe('Много попыток, попробуйте позже'))
    server.mode = 'up'
    expect([kept().step, server.at(own).rev]).toEqual([7, 1])
    await type(code)
    await until(() => expect($('#overlay').className).toBe('view-dialog'))
    const level = inv.level({ xp: 2000 }).l
    expect([$('#keypad'), text('.dialog h1'), text('.found b'), text('.found span'), [...document.querySelectorAll('.dialog button')].map((b) => b.textContent + ' ' + b.className)]).toEqual([null, 'Игра найдена', 'Оля, ур. ' + level + ', вчера 21:14', 'Глава «' + titleOf(12) + '»', ['Играть эту игру gold', 'Остаться здесь ']])
    // Nothing has happened yet.
    expect([kept().step, jar.cookie]).toEqual([7, own])
    await rest(320)
    tap(named('Играть эту игру'))
    await until(() => expect(kept().step).toBe(12))
    // The page that goes away does not write its own game over it.
    g.s.xp += 50
    await put()
    window.dispatchEvent(new Event('blur'))
    expect([kept().step, kept().look.name, kept(k.BEFORE).step, note().code, note().left[0].code, server.game(own).step]).toEqual([12, 'Оля', 7, code, own, 7])
  })

  it('a code is typed on his own keys as well, and the game hears nothing of it', async () => {
    const { g } = await open({ step: 7 })
    await settings()
    tap(named('Ввести код'))
    const heard = vi.fn()
    document.addEventListener('keydown', heard)
    for (const key of ['1', '2', 'Backspace', 'q', '3']) document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    expect([[...document.querySelectorAll('#keypad .cells i')].map((e) => e.textContent).join(''), heard.mock.calls.length, g.panel.mode]).toEqual(['13', 0, 'settings'])
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    expect([$('#keypad'), g.panel.mode]).toEqual([null, 'settings'])
    document.removeEventListener('keydown', heard)
  })

  it('tells him once that the copy is there, and stays out of the picture', async () => {
    const { g } = await open({ step: 7 })
    await put()
    await until(() => expect(text('#toast')).toBe('Прогресс теперь хранится и на сервере'))
    // Sixty pictures and as many things that are written down: not one request.
    const n = server.log.length, frame = () => (globalThis as any).frame(performance.now())
    for (let i = 0; i < 60; i++) { frame(); g.event('eat') }
    expect(server.log.length).toBe(n)
    // And what is remembered each time costs next to nothing.
    // @ts-ignore: plain JS game module
    const { cloud } = await import('../../sever/cloud.js'), raw = JSON.stringify(g.s), from = performance.now()
    for (let i = 0; i < 200; i++) { g.s.food -= 0.01; cloud.save(g.s) }
    const each = (performance.now() - from) / 200, plain = performance.now()
    for (let i = 0; i < 200; i++) localStorage.setItem('plain', JSON.stringify(g.s) + i)
    // As much as to write a game of this size down in any case.
    expect([each < 6 * ((performance.now() - plain) / 200) + 1, raw.length > 2000]).toEqual([true, true])
  })

  it('another phone has written something, but the game here is further: then staying is the golden button', async () => {
    const { g } = await open({ step: 15, xp: 3000, id: 'g1' })
    await put()
    Object.assign(server.at(server.code), { rev: 9, data: JSON.stringify(game({ step: 7, xp: 40, id: 'g1', line: { zzzzz1111: 400 } })), info: { name: 'Артур', level: 1, title: 'x' } })
    await rest(50)
    g.s.xp += 30
    await put()
    await until(() => expect($('#overlay').className).toBe('view-dialog'))
    expect([text('.dialog h1'), [...document.querySelectorAll('.dialog button')].map((b) => b.textContent + ' ' + b.className)]).toEqual(['Игра шла и на другом телефоне', ['Остаться здесь gold', 'Продолжить оттуда ']])
    await rest(320)
    tap(named('Остаться здесь'))
    await until(() => expect(server.game(server.code).step).toBe(15))
  })

  it('another phone goes on meanwhile: he is asked as soon as nothing else happens, and the settings keep the question', async () => {
    const { g } = await open({ step: 7, id: 'g1' })
    await put()
    const code = server.code, o = server.at(code)
    Object.assign(o, { rev: 9, data: JSON.stringify(game({ step: 15, xp: 3000, id: 'g1', line: { zzzzz1111: 400 } })), info: { name: 'Артур', level: 9, title: 'x' } })
    await rest(50)
    g.s.xp += 30
    await put()
    await until(() => expect($('#overlay').className).toBe('view-dialog'))
    expect([text('.dialog h1'), [...document.querySelectorAll('.dialog button')].map((b) => b.textContent + ' ' + b.className), server.at(code).rev]).toEqual(['На другом телефоне вы ушли дальше', ['Продолжить оттуда gold', 'Остаться здесь '], 9])
    // He puts the question away with his key. It waits in the settings.
    g.panel.close(true)
    await settings()
    await until(() => expect(text('.cloud .kept')).toBe('Игра открыта и на другом телефоне'))
    expect([text('.cloud .there'), named('Выбрать игру').className]).toEqual([expect.stringMatching(/^Там: ур\. \d+, сегодня \d\d:\d\d$/), 'gold'])
    tap(named('Выбрать игру'))
    await until(() => expect($('#overlay').className).toBe('view-dialog'))
    await rest(320)
    tap(named('Остаться здесь'))
    await until(() => expect(server.game(code).step).toBe(7))
    expect([server.at(code).rev, JSON.parse(server.at(code).kept[0].data).step]).toEqual([10, 15])
    // And should he have tapped the wrong button, there is a way back.
    await settings()
    expect(named('Вернуть прежнюю игру')).toBeTruthy()
    tap(named('Вернуть прежнюю игру'))
    await until(() => expect(text('.dialog h1')).toBe('Прежняя игра'))
    expect([text('.found b'), text('.found span')]).toEqual([expect.stringMatching(/^Артур, ур\. \d+, сегодня \d\d:\d\d$/), 'Глава «' + titleOf(15) + '»'])
    await rest(320)
    tap(named('Играть эту игру'))
    await until(() => expect(kept().step).toBe(15))
    await put()
    expect([kept().step, kept(k.BEFORE).step, note().code]).toEqual([15, 7, code])
  })

  it('the server does not want the game: the settings say so, and that it waits when nobody answers', async () => {
    const { g } = await open({ step: 7 })
    const line = async () => { while (g.panel.mode) g.panel.close(true); await settings(); return [text('.cloud .kept'), $('.cloud .kept').className] }
    expect(await line()).toEqual(['Код появится через минуту', 'kept'])
    server.mode = 'away'
    await put()
    await until(async () => expect(await line()).toEqual(['Ждёт связи', 'kept']))
    server.mode = 'up'
    await put()
    await until(() => expect(server.saves.size).toBe(1))
    expect((await line())[1]).toBe('kept on')
    server.mode = 413
    g.s.xp += 10
    await put()
    await until(async () => expect(await line()).toEqual(['Копия не обновляется', 'kept off']))
    // The code still leads to what was sent last.
    expect(text('.cloud .code')).toBe(server.code)
  })

  it('the server was away when he had nothing left: as soon as it answers, his own game is offered to him', async () => {
    await page()
    jar.cookie = there({ step: 12 })
    server.mode = 'away'
    const { g, found } = await open(null)
    expect([found, g.s.step]).toEqual([{ line: '' }, 0])
    g.s.step = 4
    server.mode = 'up'
    await put()
    await until(() => expect($('#overlay').className).toBe('view-dialog'))
    expect([text('.dialog h1'), text('.found b')?.replace(/, \S+ \d\d:\d\d$/, ''), server.at().rev, kept().step]).toEqual(['Нашлась ваша прежняя игра', 'Артур, ур. ' + inv.level({ xp: 2000 }).l, 5, 4])
    await rest(320)
    tap(named('Остаться здесь'))
    await put()
    await until(() => expect(server.game().step).toBe(4))
    expect(JSON.parse(server.at().kept[0].data).step).toBe(12)
  })

  it('he begins again: the code stays, and the next game goes over the old one only when it has begun', async () => {
    const { g } = await open({ step: 7 })
    await put()
    const own = server.code
    await settings()
    tap(named('Новая игра')); await rest(10)
    tap(named('Точно начать заново?'))
    expect([kept(), note().anew, note().code, kept(k.BEFORE).step]).toEqual([null, true, own, 7])
    await put()
    expect([kept(), server.game(own).step]).toEqual([null, 7])
    const again = await open(null)
    expect([again.found, again.g.s.step, g.s.step]).toEqual([{}, 0, 7])
  })

  it('without its start page the game has nothing to do with the server', async () => {
    await page()
    // @ts-ignore: plain JS game module
    await (await import('../../sever/game.js')).ready
    const g = (window as any).sever
    g.s.look = game().look
    while (g.panel.mode) g.panel.close(true)
    await put()
    g.panel.open('settings')
    expect([server.log.length, localStorage.getItem(k.CLOUD), $('.cloud'), named('Ввести код'), /Прогресс сохраняется в этом браузере/.test(text('#overlay')!)]).toEqual([0, null, null, undefined, true])
  })
})
