import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The open link of the game: /sever/play/. Everybody plays there without an account, and always the version that is on the site now.
const { me, onLeave, loaded } = vi.hoisted(() => ({ me: vi.fn(), onLeave: vi.fn(), loaded: vi.fn() }))
vi.mock('../api/client', () => { loaded(); return { api: { auth: { me } } } })
vi.mock('../../sever/game.js', () => ({ ready: Promise.resolve(), onLeave, midway: () => false }))

const file = (path: string) => readFileSync(resolve(process.cwd(), path)).toString()
const page = (path: string) => {
  document.documentElement.className = ''
  document.body.innerHTML = '<div id="boot"><b>Северный рубеж</b><span role="status">Загрузка игры…</span><button id="cancel" hidden>Вернуться к играм</button></div>'
  window.history.replaceState({}, '', path)
  vi.resetModules()
}
const button = () => document.getElementById('cancel') as HTMLButtonElement, status = () => document.querySelector('[role=status]')?.textContent
// A busy machine takes its time.
vi.setConfig({ testTimeout: 240000 })
const until = (f: () => void) => vi.waitFor(f, { timeout: 60000 })
// @ts-ignore: plain JS game module
const saves = () => import('../../sever/saves.js'), start = () => import('../../sever/start.js'), open = () => import('../../sever/open.js')

describe('Sever open link', () => {
  // What a page is still loading in the background belongs to it, and not to the next one.
  afterEach(() => vi.dynamicImportSettled())
  beforeEach(() => {
    me.mockReset()
    onLeave.mockReset()
    loaded.mockReset()
    window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as never
  })

  it('opens the start page without an account and starts the game of the owner with one tap', async () => {
    page('/sever/play/')
    await start()
    await until(() => expect(button().textContent).toBe('Играть'))
    expect([document.documentElement.className, button().hidden, status()]).toEqual(['visitor', false, 'Выживание против зомби. Вход не нужен, игра сохраняется сама.'])
    button().click()
    await until(() => expect(document.getElementById('boot')).toBeNull())
    // Nobody has asked the site who he is, nothing of the site has been loaded for that.
    expect([onLeave.mock.calls.length, me.mock.calls.length, loaded.mock.calls.length]).toEqual([1, 0, 0])
  })

  it('keeps a game of its own, also on the phone of the owner, whose names stay as they are', async () => {
    page('/')
    const owner = { ...(await saves()) }
    expect([owner.OPEN, owner.KEY, owner.LAST, owner.OLD, owner.BEFORE, owner.TRIP]).toEqual([false, 'mindcrafti.sever.v3', 'mindcrafti.sever.v2', 'mindcrafti.sever.v1', 'mindcrafti.sever.before', 'sever.go'])
    for (const path of ['/sever/play', '/sever/play/', '/sever/play/index.html']) {
      page(path)
      const q = { ...(await saves()) }, names = (v: Record<string, unknown>) => [v.KEY, v.LAST, v.OLD, v.BEFORE, v.TRIP]
      expect(q.OPEN, path).toBe(true)
      expect(new Set([...names(q), ...names(owner), 'mindcrafti.sever.kent', 'mindcrafti.sever.vip']).size).toBe(12)
    }
    for (const path of ['/sever/index.html', '/sever/', '/sever/playground/']) { page(path); expect((await saves()).OPEN, path).toBe(false) }
    // The game reads and writes under these names only.
    expect(file('sever/game.js')).not.toMatch(/"mindcrafti\.sever|"sever\.go"/)
  })

  it('is the very same page as the one of the owner, so nothing has to be brought there', () => {
    const conf = file('nginx.conf.template'), block = (head: string) => { const i = conf.indexOf(head); expect(i, head).toBeGreaterThan(0); return conf.slice(conf.indexOf('\n', i) + 1, conf.indexOf('    }\n', i)) }
    const mine = block('location = /sever/index.html {'), link = block('location ~ ^/sever/play(/|/index\\.html)?$ {')
    expect(link).toContain('try_files /sever/index.html =404;')
    expect(link.replace('/sever/index.html', '$uri')).toBe(mine)
    expect(link).toContain('expires -1;')
    const html = file('sever/index.html'), app = JSON.parse(file('public/sever/play.json'))
    expect([html.includes('href="/sever/play.json"'), html.includes('href="./open.css"'), html.includes('noindex')]).toEqual([true, true, true])
    expect([app.start_url, app.scope, app.id, app.orientation]).toEqual(['/sever/play/', '/sever/play/', '/sever/play/', 'landscape'])
  })

  it('gets the newest version when he comes back to a page that has been open for a while, but not on the road', async () => {
    page('/sever/play/')
    const { keepFresh, newer, parts } = await open(), html = (n: string) => '<script type="module" src="/assets/sever-' + n + '.js"></script><link rel="stylesheet" href="/assets/sever-' + n + '.css">'
    document.head.innerHTML = html('a1')
    const mine = parts()
    expect(mine).toEqual(['/assets/sever-a1.js', '/assets/sever-a1.css'])
    // A page that cannot be read, or that is none, is no newer version.
    expect([newer(mine, html('a1')), newer(mine, html('b2')), newer(mine, ''), newer(mine, '<p>502</p>')]).toEqual([false, true, false, false])
    let t = 0, busy = false, there = html('a1')
    const again = vi.fn(), read = vi.fn(async () => there), look = keepFresh({ mine, midway: () => busy, now: () => t, read, again })
    there = html('b2')
    t = 30000
    expect([await look(), read.mock.calls.length]).toEqual([false, 0])
    t = 70000
    busy = true
    expect([await look(), again.mock.calls.length]).toEqual([false, 0])
    t = 140000
    busy = false
    expect([await look(), again.mock.calls.length]).toEqual([true, 1])
    // Without the internet he just plays on.
    t = 280000
    read.mockRejectedValueOnce(new Error('offline'))
    expect([await look(), again.mock.calls.length]).toEqual([false, 1])
  })

  it('a start page that has stood open since yesterday does not begin with an old version: his game may hold things it knows nothing of', async () => {
    const now = vi.spyOn(Date, 'now'), html = (n: string) => '<script type="module" src="/assets/sever-' + n + '.js"></script>'
    let there = html('a1'), asked = 0
    vi.stubGlobal('fetch', vi.fn(async (url: string) => { if (url !== '/sever/play/') throw new TypeError('no net'); asked++; return new Response(there) }))
    for (const [old, hours, begins] of [[false, 12, true], [true, 0, true], [true, 12, false]] as const) {
      page('/sever/play/')
      document.head.innerHTML = html('a1')
      there = html(old ? 'b2' : 'a1'); asked = 0
      const from = new Date(2027, 0, 2).getTime()
      now.mockReturnValue(from)
      await start()
      await until(() => expect(button().textContent).toBe('Играть'))
      now.mockReturnValue(from + hours * 36e5)
      onLeave.mockReset()
      button().click()
      if (begins) await until(() => expect(document.getElementById('boot')).toBeNull())
      else { await until(() => expect(asked).toBe(1)); await new Promise((go) => setTimeout(go, 300)) }
      // It looks only when it has been open for a while, and a newer page is loaded instead of the game.
      expect([asked, onLeave.mock.calls.length, button()?.hidden]).toEqual([hours ? 1 : 0, begins ? 1 : 0, begins ? undefined : true])
    }
    vi.unstubAllGlobals(); now.mockRestore(); document.head.innerHTML = ''
  })

  it('leaves the game of the owner behind his account', async () => {
    page('/sever/')
    await start()
    await until(() => expect(button().hidden).toBe(false))
    expect([button().textContent, document.documentElement.className, onLeave.mock.calls.length]).toEqual(['Вернуться к играм', '', 0])
  })
})
