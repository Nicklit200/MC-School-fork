import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { BEFORE, bring, KEY, OLD } from '../../sever/kent/saves.js'
// @ts-ignore: plain JS game module
import { watchZoom } from '../../sever/kent/zoom.js'
// @ts-ignore: plain JS game module
import * as vip from '../../sever/vip/saves.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

const { me, onLeave } = vi.hoisted(() => ({ me: vi.fn(), onLeave: vi.fn() }))
vi.mock('../api/client', () => ({ api: { auth: { me } } }))
vi.mock('../../sever/game.js', () => ({ ready: Promise.resolve(), onLeave: () => { throw new Error('the version of the owner') } }))
vi.mock('../../sever/kent/game.js', () => ({ ready: Promise.resolve(), onLeave }))
vi.mock('../../sever/vip/game.js', () => ({ ready: Promise.resolve(), onLeave }))

const file = (path: string) => readFileSync(resolve(process.cwd(), path))
const page = () => {
  document.documentElement.className = ''
  document.body.innerHTML = '<div id="boot"><b>Северный рубеж</b><span role="status">Загрузка игры…</span><button id="cancel" hidden>Вернуться к играм</button></div>'
  vi.resetModules()
}
const button = () => document.getElementById('cancel') as HTMLButtonElement
const phone = (data: Record<string, string>) => ({ data, getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => { data[k] = v }, removeItem: (k: string) => { delete data[k] } })
const MAIN = 'mindcrafti.sever.v2', game = (more = {}) => JSON.stringify({ v: 2, story: 3, step: 9, ...more })

describe('Sever for friends', () => {
  beforeEach(() => {
    me.mockReset()
    onLeave.mockReset()
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('sends the link to the page of the friends before anything is drawn', () => {
    const go = (search: string, framed = false) => {
      const replace = vi.fn(), self = {}
      new Function('self', 'top', 'location', file('public/sever/go.js').toString())(self, framed ? {} : self, { search, replace })
      return replace.mock.calls.flat()
    }
    expect(go('?kent')).toEqual(['/sever/kent/'])
    expect(go('?kent=1&x')).toEqual(['/sever/kent/'])
    // The game inside the site stays where it is.
    expect(go('')).toEqual([])
    expect(go('?kent', true)).toEqual([])
    const html = file('sever/index.html').toString()
    expect(html.indexOf('/sever/go.js')).toBeGreaterThan(0)
    expect(html.indexOf('/sever/go.js')).toBeLessThan(html.indexOf('stylesheet'))
  })

  it('opens without an account and starts with a tap', async () => {
    page()
    // @ts-ignore: plain JS game module
    await import('../../sever/kent/start.js')
    expect(document.documentElement).toHaveClass('guest')
    expect([button().textContent, button().hidden]).toEqual(['Играть', false])
    button().click()
    expect(button().hidden).toBe(true)
    await vi.waitFor(() => expect(document.getElementById('boot')).toBeNull())
    expect(onLeave).toHaveBeenCalledOnce()
    // Nobody asked the site who he is.
    expect(me).not.toHaveBeenCalled()
  })

  it('does not open the version of the owner without an account', async () => {
    page()
    window.history.replaceState({}, '', '/sever/')
    // @ts-ignore: plain JS game module
    await import('../../sever/start.js')
    expect(document.documentElement).not.toHaveClass('guest')
    expect(button().textContent).toBe('Вернуться к играм')
    expect(document.getElementById('boot')).not.toBeNull()
  })

  it('keeps a game of its own, also on the phone of the owner', () => {
    expect(new Set([KEY, OLD, BEFORE, MAIN, 'mindcrafti.sever.v1', 'mindcrafti.sever.before']).size).toBe(6)
    const owner = phone({ accessToken: 'x', [MAIN]: game() })
    bring(owner)
    expect([owner.data[KEY], owner.data[MAIN]]).toEqual([undefined, game()])
    // Who began in the first hour goes on where he was, but a new game of his is really new.
    const friend = phone({ [MAIN]: game() })
    bring(friend)
    expect(friend.data[KEY]).toBe(game())
    friend.removeItem(KEY)
    bring(friend)
    expect(friend.data[KEY]).toBeUndefined()
    // A game of the owner's newer version is nothing this version could read.
    for (const raw of [game({ story: 4 }), 'broken']) {
      const other = phone({ [MAIN]: raw })
      bring(other)
      expect([other.data[KEY], other.data[MAIN]]).toEqual([undefined, raw])
    }
  })

  it('lets two fingers shrink a page that two quick taps have enlarged', () => {
    document.body.innerHTML = ''
    const view = Object.assign(new EventTarget(), { scale: 1, offsetLeft: 0, offsetTop: 0, width: 844 }), zoomed = () => [document.documentElement.classList.contains('zoomed'), !!document.getElementById('zoom')]
    watchZoom(view)
    expect(zoomed()).toEqual([false, false])
    Object.assign(view, { scale: 2.5, offsetLeft: 120, offsetTop: 40, width: 338 })
    view.dispatchEvent(new Event('resize'))
    expect([zoomed(), document.getElementById('zoom')!.style.left, document.getElementById('zoom')!.style.fontSize]).toEqual([[true, true], '120px', '6px'])
    view.scale = 1
    view.dispatchEvent(new Event('resize'))
    expect(zoomed()).toEqual([false, false])
    for (const css of ['sever/style.css', 'sever/kent/style.css']) expect(file(css).toString()).toContain('.zoomed, .zoomed * { touch-action: manipulation !important; }')
  })

  // The owner gave this version to his friends: his own version goes on in frontend/sever, this one stays as it is.
  // See sever/kent/README.md before you change the sum.
  it('stays the version the friends have got', () => {
    const folder = resolve(process.cwd(), 'sever/kent'), sum = createHash('sha256')
    const files = (readdirSync(folder, { recursive: true }) as string[]).map((f) => f.replace(/\\/g, '/')).filter((f) => /\.\w+$/.test(f) && f !== 'README.md').sort()
    for (const f of files) sum.update(f).update(readFileSync(join(folder, f)))
    expect([files.length, sum.digest('hex').slice(0, 16)]).toEqual([41, '5a9c8cf6d72a412d'])
  })
})

describe('Sever by the second link', () => {
  beforeEach(() => {
    me.mockReset()
    onLeave.mockReset()
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
  })

  it('opens without an account and starts with a tap', async () => {
    page()
    // @ts-ignore: plain JS game module
    await import('../../sever/vip/start.js')
    expect(document.documentElement).toHaveClass('guest')
    expect([button().textContent, button().hidden]).toEqual(['Играть', false])
    button().click()
    await vi.waitFor(() => expect(document.getElementById('boot')).toBeNull())
    expect(onLeave).toHaveBeenCalledOnce()
    expect(me).not.toHaveBeenCalled()
  })

  it('keeps a game of its own beside the owner and his friends', () => {
    expect(new Set([vip.KEY, vip.OLD, vip.BEFORE, KEY, OLD, BEFORE, MAIN, 'mindcrafti.sever.v1', 'mindcrafti.sever.before']).size).toBe(9)
    const game = file('sever/vip/game.js').toString()
    expect(game).toContain('from "./saves.js"')
    expect(game).not.toMatch(/"mindcrafti\.sever/)
  })

  it('has a page and a place on the home screen of its own', () => {
    const html = file('sever/vip/index.html').toString(), app = JSON.parse(file('public/sever/vip.json').toString())
    expect(html).toContain('href="/sever/vip.json"')
    expect(html).not.toContain('/sever/go.js')
    expect([app.start_url, app.scope]).toEqual(['/sever/vip/', '/sever/vip/'])
    expect(file('vite.config.ts').toString()).toContain("'sever/vip/index.html'")
    expect(file('nginx.conf.template').toString()).toContain('location = /sever/vip/index.html {')
  })

  // The owner gave this version away as well, see sever/vip/README.md before you change the sum.
  it('stays the version that was given away', () => {
    const folder = resolve(process.cwd(), 'sever/vip'), sum = createHash('sha256')
    const files = (readdirSync(folder, { recursive: true }) as string[]).map((f) => f.replace(/\\/g, '/')).filter((f) => /\.\w+$/.test(f) && f !== 'README.md').sort()
    for (const f of files) sum.update(f).update(readFileSync(join(folder, f)))
    expect([files.length, sum.digest('hex').slice(0, 16)]).toEqual([144, '8500f7ff41c11d32'])
  })
})
