import { beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { forget, GUEST, keyFor, MAIN } from '../../sever/saves.js'
// @ts-ignore: plain JS game module
import { outdated, restore } from '../../sever/inventory.js'

const { me, onLeave } = vi.hoisted(() => ({ me: vi.fn(), onLeave: vi.fn() }))
vi.mock('../api/client', () => ({ api: { auth: { me } } }))
vi.mock('../../sever/game.js', () => ({ ready: Promise.resolve(), onLeave }))

// The page a friend of the owner gets by the link, without the site around it.
const visit = async (address: string) => {
  window.history.replaceState({}, '', address)
  document.documentElement.className = ''
  document.body.innerHTML = '<div id="boot"><b>Северный рубеж</b><span role="status">Загрузка игры…</span><button id="cancel" hidden>Вернуться к играм</button></div>'
  vi.resetModules()
  // @ts-ignore: plain JS game module
  await import('../../sever/start.js')
}
const button = () => document.getElementById('cancel') as HTMLButtonElement

describe('Sever for friends', () => {
  beforeEach(() => {
    me.mockReset()
    onLeave.mockReset()
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('opens by the link without an account and starts with a tap', async () => {
    await visit('/sever/?kent')
    expect(document.documentElement).toHaveClass('guest')
    expect([button().textContent, button().hidden]).toEqual(['Играть', false])
    button().click()
    expect(button().hidden).toBe(true)
    await vi.waitFor(() => expect(document.getElementById('boot')).toBeNull())
    expect(onLeave).toHaveBeenCalledOnce()
    // Nobody asked the site who he is.
    expect(me).not.toHaveBeenCalled()
  })

  it('is a game of its own, also on the phone of the owner', () => {
    const phone = (data: Record<string, string>) => ({ data, getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => { data[k] = v }, removeItem: (k: string) => { delete data[k] } })
    const owner = phone({ accessToken: 'x', [MAIN]: 'his game' })
    expect([keyFor(false, owner), keyFor(true, owner), owner.data[GUEST], owner.data[MAIN]]).toEqual([MAIN, GUEST, undefined, 'his game'])
    // A friend who began in the first hour goes on where he was, once.
    const friend = phone({ [MAIN]: 'first steps' })
    expect([keyFor(true, friend), friend.data[GUEST]]).toEqual([GUEST, 'first steps'])
    friend.data[GUEST] = 'further on'
    keyFor(true, friend)
    expect(friend.data[GUEST]).toBe('further on')
    expect(keyFor(true, phone({}))).toBe(GUEST)
    // A new game of the friend is new, and the owner's button leaves the friend alone.
    forget(GUEST, friend)
    keyFor(true, friend)
    expect([outdated(friend.data[GUEST]), restore(friend.data[GUEST], null).step, friend.data[MAIN]]).toEqual([false, 0, 'first steps'])
    friend.data[GUEST] = 'second try'
    forget(MAIN, friend)
    expect([friend.data[GUEST], friend.data[MAIN]]).toEqual(['second try', undefined])
  })

  it('stays closed without the word in the link', async () => {
    await visit('/sever/')
    expect(document.documentElement).not.toHaveClass('guest')
    expect(button().textContent).toBe('Вернуться к играм')
    expect(document.getElementById('boot')).not.toBeNull()
    expect(onLeave).not.toHaveBeenCalled()
  })
})
