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

vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })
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
const note = () => JSON.parse(localStorage.getItem(k.CLOUD) || '{}'), kept = (key = k.KEY) => JSON.parse(localStorage.getItem(key) || 'null')
// The page as it comes from the site. link: the open one, otherwise his own in the frame of the cabinet.
function page(link = true) {
  while (closing.length) closing.pop()!()
  watchPage()
  vi.resetModules()
  document.documentElement.className = ''
  document.body.className = ''
  document.body.innerHTML = html
  window.history.replaceState({}, '', link ? '/sever/play/' : '/sever/index.html')
  k = names(link)
  Object.defineProperty(window, 'frameElement', { configurable: true, value: link ? null : Object.assign(document.createElement('iframe'), {}) })
  if (!link) window.frameElement!.setAttribute('data-sever', '')
}
// A page that is closed is gone with everything that it was waiting for. In one window for all tests somebody has to see to that.
const closing: (() => void)[] = []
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
  server = createServer(); server.slow = 5; jar = { cookie: '' }
  vi.stubGlobal('fetch', vi.fn((url: string, o: any) => (String(url).startsWith('/api/v1/public/sever-saves/') ? server.send(jar)(String(url), o) : Promise.reject(new TypeError('no net')))))
  window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as never
  me.mockReset().mockResolvedValue({}); client.mockReset(); request.mockReset()
  // jsdom cannot load a page once more, and says so.
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => { while (closing.length) closing.pop()!(); vi.unstubAllGlobals(); vi.doUnmock('../../sever/game.js') })

// A copy of somebody who has gone on: twelve digits lead to it.
const there = (o: object = {}, info: object = {}, at = new Date()) => {
  const g = game({ step: 12, xp: 2000, ...o })
  server.saves.set('700100200300', { rev: 5, at: at.toISOString(), info: { name: g.look.name, level: inv.level(g).l, title: titleOf(g.step), ...info }, data: JSON.stringify(g), kept: [] })
  return '700100200300'
}
const rest = (ms: number) => new Promise((go) => setTimeout(go, ms))

describe('Sever: the start page', () => {
  // What the game would have found when it was loaded.
  let loaded: { step: number | undefined; note: any }[] = []
  const start = async () => {
    loaded = []
    vi.doMock('../../sever/game.js', () => { loaded.push({ step: kept()?.step, note: note() }); return { ready: Promise.resolve(), onLeave() {}, midway: () => false } })
    // @ts-ignore: plain JS game module
    await import('../../sever/start.js')
  }

  it('says who was found before he taps, and plays that game', async () => {
    page()
    jar.cookie = there()
    await start()
    await vi.waitFor(() => expect(text('#boot [role=status]')).toBe('Игра восстановлена: Артур, ур. ' + inv.level({ xp: 2000 }).l))
    expect([loaded.length, named('Играть').hidden]).toEqual([0, false])
    named('Играть').click()
    await vi.waitFor(() => expect($('#boot')).toBeNull())
    expect([loaded[0].step, loaded[0].note.code, client.mock.calls.length]).toEqual([12, '700100200300', 0])
  })

  it('asks when another phone has gone on: two cards with level, chapter and hour, nothing of them is ever more than text', async () => {
    page()
    const at = new Date(); at.setHours(0, 20)
    const code = there({ look: { ...game().look, name: '<img src=x>' } }, {}, at), mine = new Date(Date.now() - 864e5)
    localStorage.setItem(k.KEY, JSON.stringify(game({ step: 7, id: 'g1' })))
    localStorage.setItem(k.CLOUD, JSON.stringify({ code, rev: 3, sum: 'x', id: 'g1', told: 1, seen: +mine }))
    await start()
    await vi.waitFor(() => expect($('.choice')).toBeTruthy())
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
    await vi.waitFor(() => expect($('#boot')).toBeNull())
    expect([loaded.length, loaded[0].step, loaded[0].note.rev, kept(k.BEFORE).step]).toEqual([1, 12, 5, 7])
  })

  it('he stays with what is here, also when he has tapped before there was an answer', async () => {
    page()
    server.slow = 300
    const code = there({}, { name: '<b>' })
    localStorage.setItem(k.KEY, JSON.stringify(game({ step: 7, xp: 9000, id: 'g1' })))
    localStorage.setItem(k.CLOUD, JSON.stringify({ code, rev: 3, sum: 'x', id: 'g1', told: 1 }))
    await start()
    await vi.waitFor(() => expect(named('Играть')).toBeTruthy())
    named('Играть').click()
    expect([named('Играть').hidden, text('#boot [role=status]')]).toEqual([true, 'Загрузка игры…'])
    await vi.waitFor(() => expect($('.choice')).toBeTruthy(), { timeout: 3000 })
    // Here he is ahead, and the golden button says so.
    expect([text('.choice h2'), named('Остаться здесь').className]).toEqual(['Игра шла и на другом телефоне', 'gold'])
    await rest(480)
    named('Остаться здесь').click()
    await vi.waitFor(() => expect($('#boot')).toBeNull())
    expect([loaded.length, loaded[0].step, loaded[0].note.force, loaded[0].note.rev]).toEqual([1, 7, true, 5])
  })

  it('a slow answer is good enough as long as he only looks at the page', async () => {
    page()
    server.slow = 2900
    there()
    localStorage.setItem(k.KEY, JSON.stringify(game({ step: 7, id: 'g1' })))
    localStorage.setItem(k.CLOUD, JSON.stringify({ code: '700100200300', rev: 3, sum: 'x', id: 'g1', told: 1 }))
    await start()
    await vi.waitFor(() => expect($('.choice')).toBeTruthy(), { timeout: 15000 })
    expect([text('.choice h2'), loaded.length]).toEqual(['На другом телефоне вы ушли дальше', 0])
  })

  it('without an answer the tap leads to the game all the same', async () => {
    page()
    server.mode = 'deaf'
    localStorage.setItem(k.KEY, JSON.stringify(game()))
    await start()
    await vi.waitFor(() => expect(named('Играть')).toBeTruthy())
    const from = performance.now()
    named('Играть').click()
    await vi.waitFor(() => expect($('#boot')).toBeNull(), { timeout: 4000 })
    expect([performance.now() - from < 2800, loaded[0].step]).toEqual([true, 7])
  })

  it('in the cabinet his account finds the game, and another computer of his is asked about', async () => {
    page(false)
    there({ step: 15 })
    const data = server.at()
    request.mockImplementation(async (method: string, path: string, body: any) => { if (path !== '/sever-save') throw new Error(path); if (method === 'PUT') return { rev: 1, body }; return { code: '700100200300', rev: data.rev, at: data.at, info: data.info, data: data.data } })
    await start()
    await vi.waitFor(() => expect($('#boot')).toBeNull())
    expect([loaded[0].step, loaded[0].note.code, request.mock.calls.map((c) => c[0] + ' ' + c[1]), server.paths()]).toEqual([15, '700100200300', ['GET /sever-save'], []])
    page(false)
    localStorage.clear()
    localStorage.setItem(k.KEY, JSON.stringify(game({ step: 7 })))
    await start()
    await vi.waitFor(() => expect($('.choice')).toBeTruthy())
    expect([text('.choice h2'), loaded.length, jar.cookie]).toEqual(['Нашлась ваша прежняя игра', 0, ''])
    await rest(480)
    named('Остаться здесь').click()
    await vi.waitFor(() => expect($('#boot')).toBeNull())
    expect(loaded[0].step).toBe(7)
  })
})

describe('Sever: in the running game', () => {
  // Opened as start.js does it, and his game is there.
  const open = async (o: object | null = {}) => {
    page()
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
  // A real finger, as the phone tells of it.
  const finger = (e: Element, type: string) => e.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, detail: 1, button: 0 }), { pointerId: 7, pointerType: 'touch', isPrimary: true }))
  const tap = (e: Element) => { finger(e, 'pointerdown'); finger(e, 'pointerup'); e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })) }
  const type = async (code: string) => { for (const d of code) { tap($('#keypad [data-key="' + d + '"]')); await rest(5) } }
  const settings = async () => { tap($('#gear')); await vi.waitFor(() => expect($('#overlay').className).toBe('view-settings')); await rest(320) }
  const put = async () => { window.dispatchEvent(new Event('pagehide')); await rest(120) }

  it('the settings show the copy and the code, he copies it, types in another one, and plays that game', async () => {
    const { g } = await open({ step: 7 })
    await settings()
    // The copy goes out while the window is open: the line in it goes with it, and there is the code.
    await put()
    await vi.waitFor(() => expect(text('.cloud .kept')).toBe('На сервере: только что'))
    const own = server.code
    expect([...document.querySelectorAll('.cloud .code b')].map((e) => e.textContent)).toEqual(own.match(/.{3}/g))
    expect(text('.view-settings')).not.toMatch(/в этом браузере/)
    const write = vi.fn(async () => {})
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: write } })
    tap(named('Копировать'))
    await vi.waitFor(() => expect(text('#toast')).toBe('Код скопирован'))
    expect(write).toHaveBeenCalledWith(own.match(/.{3}/g)!.join(' '))

    const code = there({ step: 12, look: { ...game().look, name: 'Оля' } }, {}, new Date(new Date(Date.now() - 864e5).setHours(21, 14)))
    tap(named('Ввести код'))
    expect([$('#keypad').querySelectorAll('.cells i').length, document.querySelectorAll('input:not([type=range])').length]).toEqual([12, 0])
    // Wrong, and then too often.
    await type('000000000000')
    await vi.waitFor(() => expect(text('#keypad p')).toBe('Такого кода нет'))
    server.mode = 429
    await type('000000000001')
    await vi.waitFor(() => expect(text('#keypad p')).toBe('Слишком часто, подождите час'))
    server.mode = 'up'
    expect([kept().step, server.at(own).rev]).toEqual([7, 1])
    await type(code)
    await vi.waitFor(() => expect($('#overlay').className).toBe('view-dialog'), { timeout: 3000 })
    const level = inv.level({ xp: 2000 }).l
    expect([$('#keypad'), text('.dialog h1'), text('.found b'), text('.found span'), [...document.querySelectorAll('.dialog button')].map((b) => b.textContent + ' ' + b.className)]).toEqual([null, 'Игра найдена', 'Оля, ур. ' + level + ', вчера 21:14', 'Глава «' + titleOf(12) + '»', ['Играть эту игру gold', 'Остаться здесь ']])
    // Nothing has happened yet.
    expect([kept().step, jar.cookie]).toEqual([7, own])
    await rest(320)
    tap(named('Играть эту игру'))
    await vi.waitFor(() => expect(kept().step).toBe(12))
    // The page that goes away does not write its own game over it.
    g.s.xp += 50
    await put()
    window.dispatchEvent(new Event('blur'))
    expect([kept().step, kept().look.name, kept(k.BEFORE).step, note().code, note().was, server.game(own).step]).toEqual([12, 'Оля', 7, code, own, 7])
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
    await vi.waitFor(() => expect(text('#toast')).toBe('Прогресс теперь хранится и на сервере'), { timeout: 9000 })
    // Sixty pictures and as many things that are written down: not one request.
    const n = server.log.length, frame = () => (globalThis as any).frame(performance.now())
    for (let i = 0; i < 60; i++) { frame(); g.event('eat') }
    expect(server.log.length).toBe(n)
    // And what is remembered each time costs next to nothing.
    // @ts-ignore: plain JS game module
    const { cloud } = await import('../../sever/cloud.js'), raw = JSON.stringify(g.s), from = performance.now()
    for (let i = 0; i < 1000; i++) cloud.mark(g.s, raw)
    expect((performance.now() - from) / 1000).toBeLessThan(0.2)
  })

  it('another phone goes on meanwhile: one line, the settings say where, and a button leads to the choice', async () => {
    const { g } = await open({ step: 7 })
    await put()
    const code = server.code, o = server.at(code)
    Object.assign(o, { rev: 9, data: JSON.stringify(game({ step: 15, xp: 3000 })), info: { name: 'Артур', level: 9, title: 'x' } })
    await rest(50)
    g.s.xp += 30
    await put()
    await settings()
    await vi.waitFor(() => expect(text('.cloud .kept')).toBe('Игра открыта и на другом телефоне'))
    expect([text('.cloud .there'), named('Выбрать игру').className, server.at(code).rev]).toEqual([expect.stringMatching(/^Там: ур\. \d+, сегодня \d\d:\d\d$/), 'gold', 9])
    // Without the internet it says that it waits.
  })

  it('the server was away when he had nothing left: as soon as it answers, his own game is offered to him', async () => {
    page()
    jar.cookie = there({ step: 12 })
    server.mode = 'away'
    const { g, found } = await open(null)
    expect([found, g.s.step]).toEqual([{ line: '' }, 0])
    g.s.step = 4
    server.mode = 'up'
    await put()
    await vi.waitFor(() => expect($('#overlay').className).toBe('view-dialog'), { timeout: 9000 })
    expect([text('.dialog h1'), text('.found b')?.replace(/, \S+ \d\d:\d\d$/, ''), server.at().rev, kept().step]).toEqual(['Нашлась ваша прежняя игра', 'Артур, ур. ' + inv.level({ xp: 2000 }).l, 5, 4])
    await rest(320)
    tap(named('Остаться здесь'))
    await put()
    await vi.waitFor(() => expect(server.game().step).toBe(4))
    expect(JSON.parse(server.at().kept[0].data).step).toBe(12)
  })

  it('he begins again: the code stays, and the next game goes over the old one only when it has begun', async () => {
    const { g } = await open({ step: 7 })
    await put()
    const own = server.code
    await settings()
    tap(named('Новая игра')); await rest(10)
    tap(named('Точно начать заново?'))
    expect([kept(), note().anew, note().force, note().code]).toEqual([null, true, true, own])
    await put()
    expect([kept(), server.game(own).step]).toEqual([null, 7])
    const again = await open(null)
    expect([again.found, again.g.s.step, g.s.step]).toEqual([{}, 0, 7])
  })

  it('without its start page the game has nothing to do with the server', async () => {
    page()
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
