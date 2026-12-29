import { beforeEach, describe, expect, it, vi } from 'vitest'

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

  it('stays closed without the word in the link', async () => {
    await visit('/sever/')
    expect(document.documentElement).not.toHaveClass('guest')
    expect(button().textContent).toBe('Вернуться к играм')
    expect(document.getElementById('boot')).not.toBeNull()
    expect(onLeave).not.toHaveBeenCalled()
  })
})
