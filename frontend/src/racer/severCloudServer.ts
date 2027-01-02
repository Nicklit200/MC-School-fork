// A small server in memory for the tests of the copy, see cloud.js: it keeps exactly to what was agreed with the real one. And phones, each with a
// browser of its own: what is stored in it, its cookie, its page.
import { expect, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { createCloud } from '../../sever/cloud.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'

export const ROAD = '/api/v1/public/sever-saves/'
export type Save = { rev: number; at: string; info: any; data: string; kept: { data: string; at: number }[] }
type Mode = 'up' | 'away' | 'deaf' | 'broken' | 'web' | number

export function createServer() {
  const saves = new Map<string, Save>(), log: { path: string; body: any; cookie: string; own: boolean; keep: boolean; status: number; bytes: number }[] = []
  let n = 482913077560, bound = ''
  const reply = (status: number, body?: unknown, cookie = '') => ({ status, body, cookie })
  const good = (info: any) => typeof info?.name === 'string' && info.name.length <= 24 && Number.isInteger(info.level) && info.level > 0 && info.level < 100 && typeof info.title === 'string' && info.title.length <= 60
  const isSave = (data: any) => { try { return typeof data === 'string' && !!JSON.parse(data).v } catch { return false } }
  // What is kept of the old one: when the newest kept one is older than six hours, when the level drops, or when he has decided against it.
  const put = (code: string, data: string, info: any, force: boolean) => {
    const o = saves.get(code)!
    if (force || info.level < o.info.level || !o.kept.length || Date.now() - o.kept[0].at > 6 * 36e5) o.kept = [{ data: o.data, at: Date.now() }, ...o.kept].slice(0, 6)
    Object.assign(o, { rev: o.rev + 1, at: new Date().toISOString(), data, info })
    return reply(200, { rev: o.rev, at: o.at }, code)
  }
  function answer(path: string, b: any, cookie: string) {
    if (path === 'new') {
      if (!isSave(b.data) || !good(b.info)) return reply(400)
      const code = String((n += 1))
      saves.set(code, { rev: 1, at: new Date().toISOString(), info: b.info, data: b.data, kept: [] })
      return reply(201, { code, rev: 1, at: saves.get(code)!.at }, code)
    }
    const code = b.code || (path === 'put' ? '' : cookie), o = saves.get(code)
    if (!code) return reply(path === 'put' ? 400 : 204)
    if (!o) return reply(404)
    if (path === 'look') return reply(200, { rev: o.rev, at: o.at, info: o.info })
    if (path === 'get') return reply(200, { code, rev: o.rev, at: o.at, info: o.info, data: o.data }, code)
    if (!isSave(b.data) || !good(b.info)) return reply(400)
    // The same once more changes nothing. Everything else goes only over the version that it names, whoever wants it.
    if (b.data === o.data) return reply(200, { rev: o.rev, at: o.at }, code)
    return b.rev !== o.rev ? reply(409, { rev: o.rev, at: o.at, info: o.info }) : put(code, b.data, b.info, b.force === true)
  }
  const server = {
    saves, log,
    // mode: what happens to a request. lose: so many answers are lost after it has been carried out. slow: so many milliseconds it takes.
    mode: 'up' as Mode, lose: 0, slow: 20, busy: 0, most: 0,
    get code() { return [...saves.keys()][0] },
    at: (code = [...saves.keys()][0]) => saves.get(code)!,
    game: (code = [...saves.keys()][0]) => JSON.parse(saves.get(code)!.data),
    paths: (from = 0) => log.slice(from).map((l) => l.path),
    puts: () => log.filter((l) => l.path === 'put' || l.path === 'new'),
    // The browser of a phone. jar: its cookie.
    send: (jar: { cookie: string }) => async (url: string, o: any) => {
      expect(url.startsWith(ROAD) && !url.includes('?')).toBe(true)
      expect([o.method, o.headers['Content-Type'], o.cache]).toEqual(['POST', 'application/json', 'no-store'])
      const path = url.slice(ROAD.length), own = o.credentials === 'same-origin'
      server.most = Math.max(server.most, ++server.busy)
      const stop = new Promise<never>((_, no) => o.signal.addEventListener('abort', () => no(new DOMException('gone', 'AbortError'))))
      try {
        await Promise.race([new Promise((go) => setTimeout(go, server.mode === 'deaf' ? 1e9 : server.slow)), stop])
        if (server.mode === 'away') throw new TypeError('Load failed')
        const line = { path, body: JSON.parse(o.body), cookie: own ? jar.cookie : '', own, keep: !!o.keepalive, status: 0, bytes: new TextEncoder().encode(o.body).length }
        log.push(line)
        if (typeof server.mode === 'number') { line.status = server.mode; return new Response('{"message":"no"}', { status: server.mode }) }
        if (server.mode === 'web') return new Response('<!doctype html><title>Wi-Fi</title>', { status: 200 })
        const r = answer(path, line.body, line.cookie)
        line.status = r.status
        if (server.lose > 0) { server.lose--; throw new TypeError('The network connection was lost') }
        if (r.cookie && own) jar.cookie = r.cookie
        if (server.mode === 'broken') return new Response(JSON.stringify({ code: 12, rev: 'x', at: null, data: { v: 2 }, info: '<b>' }), { status: path === 'new' ? 201 : 200 })
        return new Response(r.body ? JSON.stringify(r.body) : null, { status: r.status })
      } finally { server.busy-- }
    },
    // The account of the owner, as start.js asks it. A fresh code is made for him every time, the old one goes on.
    account: {
      asked: 0, get bound() { return bound }, set bound(v: string) { bound = v },
      async look() {
        server.account.asked++
        await new Promise((go) => setTimeout(go, server.slow))
        if (server.mode !== 'up') return null
        const o = saves.get(bound)
        if (!o) return { status: 204, got: null }
        const code = String((n += 1))
        saves.set(code, o)
        return { status: 200, got: { code, rev: o.rev, at: o.at, info: o.info, data: o.data } }
      },
      async bind(code: string) { await new Promise((go) => setTimeout(go, server.slow)); if (server.mode !== 'up' || !saves.has(code)) return false; bound = code; return true },
    },
  }
  return server
}
export type Server = ReturnType<typeof createServer>

// A game as far as somebody is with it.
export const game = (o: object = {}) => Object.assign(inv.fresh(), { step: 7, time: 900, xp: 400, look: { sex: 0, skin: 0, tone: 0, hair: 0, beard: 1, name: 'Артур' } }, o) as any
export const names = (link: boolean) => { const own = 'mindcrafti.sever' + (link ? '.play' : ''); return { KEY: own + '.v3', LAST: own + '.v2', OLD: own + '.v1', BEFORE: own + '.before', CLOUD: own + '.cloud', PAGE: own + '.page', TRIP: link ? 'sever.play.go' : 'sever.go' } }
// One after the other: whatever is waiting gets its turn, also the files of the game.
export const tick = async (ms = 0) => { await vi.advanceTimersByTimeAsync(ms); for (let i = 0; i < 6; i++) { await new Promise((go) => setImmediate(go)); await vi.advanceTimersByTimeAsync(0) } }

// Who shares a browser: of what one window stores the others hear a moment later.
const windows = new Map<Map<string, string>, Set<any>>()
// A phone. open(): the page is opened, as start.js and game.js do it. play(): he plays for so many seconds, and the game writes itself down.
export function createPhone(server: Server, { link = true, box = new Map<string, string>(), jar = { cookie: '' } } = {}) {
  const k = names(link), way = { full: false, blocked: false, longest: Infinity }
  const store = {
    getItem: (key: string) => { if (way.blocked) throw new Error('blocked'); return box.get(key) ?? null },
    setItem: (key: string, v: string) => {
      // longest: small notes still find room, a whole game does not.
      if (way.blocked || way.full || String(v).length > way.longest) throw new Error('full')
      box.set(key, String(v))
      for (const o of windows.get(box) || []) if (o !== p && o.win && !o.life.gone) setTimeout(() => o.win.dispatchEvent(Object.assign(new Event('storage'), { key, newValue: String(v) })), 5)
    },
    removeItem: (key: string) => { if (way.blocked) throw new Error('blocked'); box.delete(key) },
  }
  const p = {
    k, box, jar, way, lines: [] as string[], offers: [] as any[], idle: true, reloads: 0, s: null as any, c: null as any, page: null as any, win: null as any, found: null as any, took: 0, fine: true, life: { gone: false },
    note: () => JSON.parse(box.get(k.CLOUD) || '{}'),
    local: () => JSON.parse(box.get(k.KEY) || 'null'),
    // All that the browser has thrown away. A cookie of the server stays.
    clear() { box.clear() },
    // code: he types it on the start page and takes the game behind it. meanwhile: what happens while the place is still being built: the game
    // has been read by then, and it has not begun yet.
    async open({ choose = 'there', account = link ? null : server.account, code = '', meanwhile }: { choose?: 'there' | 'here' | ''; account?: any; code?: string; meanwhile?: () => unknown } = {}) {
      p.page = Object.assign(new EventTarget(), { hidden: false })
      p.win = Object.assign(new EventTarget(), { navigator: { cookieEnabled: !way.blocked }, sessionStorage: { removeItem() {} } })
      p.lines = []; p.offers = []
      // Whatever was open before is gone.
      p.life.gone = true
      const life = (p.life = { gone: false }), send = server.send(jar), c = (p.c = createCloud({ names: k, link, store: () => store, send: (u: string, v: any) => (life.gone ? new Promise(() => {}) : send(u, v)), page: p.page, win: p.win })), from = Date.now()
      let found: any = null
      c.begin({ account }).then((v: any) => { found = v; p.took = Date.now() - from })
      for (let i = 0; i < 400 && !found; i++) await tick(50)
      p.found = found
      if (found.ask && choose) await Promise.all([choose === 'there' ? found.ask.take() : found.ask.stay(), tick(50)])
      if (found.ask && !choose) return p
      if (code) { let done = false; c.find(code).then((r: any) => c.take(r.card)).then((line: string) => { done = true; if (line) p.lines.push(line) }); for (let i = 0; i < 400 && !done; i++) await tick(50) }
      // The game is loaded: it reads what lies there.
      await Promise.all([c.claim(), tick(200)])
      const raw = c.handed ?? (way.blocked ? null : box.get(k.KEY) ?? null)
      p.s = inv.restore(raw, null)
      let wiped = false
      p.save = () => { if (!wiped && !life.gone) p.fine = c.save(p.s) }
      await meanwhile?.()
      c.join({ s: p.s, raw, save: () => p.save(), say: (t: string) => p.lines.push(t), idle: () => p.idle, offer: (o: any) => p.offers.push(o), stop: () => { wiped = true }, again: () => { p.reloads++ } })
      p.reset = () => { p.save(); c.reset(); wiped = true; for (const q of [k.KEY, k.LAST, k.OLD]) box.delete(q) }
      p.save()
      await tick()
      return p
    },
    save() {}, reset() {},
    async play(sec: number, o: object = {}) { Object.assign(p.s, o); for (let t = 0; t < sec; t += 4) { p.s.time += 4; p.save(); await tick(4000) } return p },
    hide() { p.page.hidden = true; p.save(); p.c.flush(); p.page.dispatchEvent(new Event('visibilitychange')) },
    show() { p.page.hidden = false; p.page.dispatchEvent(new Event('visibilitychange')) },
    // The page is gone: nothing of it goes on.
    async close() { p.hide(); p.win.dispatchEvent(new Event('pagehide')); await tick(200); p.life.gone = true },
  }
  windows.set(box, (windows.get(box) || new Set()).add(p))
  return p
}
