// The game is never lost: the rules of the copy on the server and of the code for another phone, with a small server in memory.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPhone, createServer, game, tick } from './severCloudServer'
// @ts-ignore: plain JS game modules
import { AGAIN, LINES, PATIENCE, begun, clean, examine, returned, sumOf } from '../../sever/cloud.js'
// @ts-ignore
import * as inv from '../../sever/inventory.js'
// @ts-ignore
import { CHAPTERS, STEPS } from '../../sever/data.js'

vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })
const DAY = new Date(2027, 0, 2, 12, 0, 0), titleOf = (step: number) => CHAPTERS[STEPS[step].chapter].title
beforeEach(() => { vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] }); vi.setSystemTime(DAY) })
afterEach(() => { vi.useRealTimers() })

// A phone on which somebody has played for a while, with its copy on the server.
const played = async (server: any, o: object = {}, more: object = {}) => {
  const p = createPhone(server, more)
  p.box.set(p.k.KEY, JSON.stringify(game(o)))
  await p.open()
  await p.play(80)
  return p
}

describe('Sever: what goes to the server', () => {
  it('nothing of a game that has hardly begun, then a copy with a code, and after that one a minute at most', async () => {
    const server = createServer(), p = createPhone(server)
    await p.open()
    expect([p.found, server.paths(), p.s.step]).toEqual([{ line: '' }, ['get'], 0])
    await p.play(200)
    expect([server.saves.size, server.paths()]).toEqual([0, ['get']])
    // The third step of the story. Before anything is created it is asked what lies there.
    p.s.step = 3
    await p.play(8)
    expect([server.paths().slice(1), server.saves.size, p.note().code, p.note().rev]).toEqual([['look', 'new'], 1, server.code, 1])
    expect(server.at().info).toEqual({ name: 'Выживший', level: 1, title: 'Заселение' })
    await p.play(12)
    expect(p.lines).toEqual([LINES.kept])
    const from = server.log.length
    await p.play(600)
    expect(server.paths(from).every((v) => v === 'put')).toBe(true)
    expect(server.log.length - from).toBeGreaterThanOrEqual(9)
    expect(server.log.length - from).toBeLessThanOrEqual(10)
    // All of it is there, and it is the text that lies in the browser.
    p.hide(); await tick(100)
    expect(server.at().data).toBe(p.box.get(p.k.KEY))
    expect([p.lines.length, server.most, server.at().kept.length]).toEqual([1, 1, 1])
  })

  it('five minutes are enough as well', async () => {
    const server = createServer(), p = createPhone(server)
    await p.open()
    await p.play(312)
    expect([begun({ step: 2, time: 299 }), begun({ step: 3 }), begun({ time: 300 }), begun(null), server.saves.size]).toEqual([false, true, true, false, 1])
  })

  it('at once when he comes home, when a chapter or a level is behind him, and when the page is put away', async () => {
    const server = createServer(), p = await played(server, { zone: 1, xp: 0 })
    const since = async (sec: number) => { const n = server.log.length; await p.play(sec); return server.paths(n).filter((v) => v === 'put').length }
    await p.play(60)
    const at = () => server.puts().length
    let n = at()
    await p.play(20)
    p.s.zone = 0
    await p.play(4)
    expect(at() - n).toBe(1)
    // Two great moments right after each other keep their distance, but none waits for the minute.
    n = at()
    p.s.xp = 90
    await p.play(20)
    expect(at() - n).toBe(1)
    await p.play(16)
    n = at()
    p.s.step = 9
    await p.play(4)
    expect([at() - n, server.at().info.title]).toEqual([1, titleOf(9)])
    // The page is put away: now, and in a way that goes on without it.
    await p.play(8)
    n = at()
    p.hide()
    await tick(100)
    expect([at() - n, server.log[server.log.length - 1].keep, server.game().time]).toEqual([1, true, p.s.time])
    // Put away twice, and nothing is new: also when the phone says so twice in the same moment.
    p.c.flush(); await tick(100)
    expect(at() - n).toBe(1)
    p.show(); p.s.food = 50
    n = at()
    p.hide(); p.c.flush(); await tick(10); p.c.flush(); await tick(300)
    expect([at() - n, server.game().food, server.most]).toEqual([1, 50, 1])
    expect(await since(0)).toBe(0)
  })

  it('tells him once where the code is, when the next chapter is behind him', async () => {
    const server = createServer(), p = await played(server)
    await p.play(40)
    expect(p.lines).toEqual([LINES.kept])
    p.s.step = 9
    await p.play(40)
    expect(p.lines).toEqual([LINES.kept, LINES.code])
    p.s.step = 15
    await p.play(60)
    expect(p.lines.length).toBe(2)
    // Also not when he comes back.
    await p.close()
    await p.open()
    await p.play(90, { step: 20 })
    expect(p.lines).toEqual([])
  })

  it('goes out no faster when nobody answers: after one, two and five minutes, without a word', async () => {
    const server = createServer(), p = await played(server)
    await p.play(20)
    const from = Date.now(), at: number[] = [], count = p.lines.length
    server.mode = 503
    let n = server.log.length
    for (let t = 0; t < 1500; t += 4) { await p.play(4); if (server.log.length > n) { n = server.log.length; at.push(Date.now() - from) } }
    const gaps = at.slice(1).map((v, i) => Math.round((v - at[i]) / 6000) / 10)
    expect(AGAIN).toEqual([60000, 120000, 300000])
    expect(gaps).toEqual([1, 2, 5, 5, 5, 5])
    expect([p.lines.length, p.c.state.waits]).toEqual([count, true])
    // It is there again, and the phone is told that it is online.
    server.mode = 'up'
    p.win.dispatchEvent(new Event('online'))
    await p.play(8)
    expect([server.game().time > 1000, p.c.state.waits]).toEqual([true, false])
  })
})

describe('Sever: when the browser has thrown everything away', () => {
  it('the cookie leads back to the game, and he is told in one line', async () => {
    const server = createServer(), p = await played(server, { step: 12, xp: 2000 })
    await p.close()
    p.clear()
    await p.open()
    const level = inv.level(p.s).l
    expect([p.found, p.s.step, p.s.look.name, p.note().code, p.took < 500]).toEqual([{ line: 'Игра восстановлена: Артур, ур. ' + level }, 12, 'Артур', server.code, true])
    await p.play(90)
    expect([p.lines[0], server.saves.size, server.game().step]).toEqual([returned({ name: 'Артур', level }), 1, 12])
  })

  it('without the cookie the code does it: he types it in, and the game that was there is kept', async () => {
    const server = createServer(), old = await played(server, { step: 12, xp: 2000 })
    await old.close()
    const code = old.note().code, p = createPhone(server)
    await p.open()
    await p.play(400, { step: 4, xp: 30 })
    const own = p.note().code
    expect(own).not.toBe(code)
    const { card } = await wait<any>(p.c.find(code))
    expect([card.name, card.level, card.title]).toEqual(['Артур', inv.level(old.s).l, titleOf(12)])
    // Looking at it has changed nothing.
    expect([p.jar.cookie, p.local().step]).toEqual([own, 4])
    expect(await wait(p.c.take(card))).toBe('')
    expect([p.reloads, p.local().step, JSON.parse(p.box.get(p.k.BEFORE)!).step, p.note().code, p.note().was, p.jar.cookie]).toEqual([1, 12, 4, code, own, code])
    // Its own copy is as new as it was.
    expect(server.game(own).time).toBe(p.s.time)
    await p.open()
    expect([p.found, p.s.step]).toEqual([{ line: returned(card) }, 12])
    await p.play(80)
    expect([server.at(code).rev > 2, server.game(own).step]).toEqual([true, 4])
  })

  it('what lies there and has hardly begun gives way to the real one', async () => {
    const server = createServer(), p = await played(server)
    await p.close()
    p.clear()
    p.box.set(p.k.KEY, JSON.stringify(inv.fresh()))
    await p.open()
    expect([p.s.step, p.box.has(p.k.BEFORE)]).toEqual([7, false])
  })

  it('a damaged game is none, and its code leads to the good one', async () => {
    const server = createServer(), p = await played(server)
    await p.close()
    p.box.set(p.k.KEY, '{"v":2,"bag":')
    p.jar.cookie = ''
    await p.open()
    expect([p.s.step, server.log[server.log.length - 1].body.code]).toEqual([7, server.code])
  })
})
const wait = async <T,>(f: Promise<T>) => { let v: any, done = false; f.then((r) => { v = r; done = true }, (e) => { v = e; done = true }); for (let i = 0; i < 400 && !done; i++) await tick(50); return v as T }

describe('Sever: two phones', () => {
  // Both know the same copy.
  const pair = async (server: any) => {
    const a = await played(server)
    await a.close()
    const b = createPhone(server)
    await b.open()
    await wait(b.c.take({ code: server.code }))
    await b.open()
    return [a, b]
  }

  it('in turns: whoever comes later is asked once, and goes on from there', async () => {
    const server = createServer(), [a, b] = await pair(server)
    await b.play(200, { step: 12, xp: 3000 })
    await b.close()
    await a.open({ choose: '' })
    const { ask } = a.found
    expect([ask.why, ask.there.level, ask.there.title, ask.here.title, ask.behind]).toEqual(['phone', inv.level(b.s).l, titleOf(12), titleOf(7), false])
    expect([new Date(ask.there.at).getDate(), Date.now() - ask.there.at < 10000, ask.here.at > 0 && ask.here.at < ask.there.at]).toEqual([2, true, true])
    await a.open()
    expect([a.s.step, JSON.parse(a.box.get(a.k.BEFORE)!).step]).toEqual([12, 7])
    await a.play(80)
    await a.close()
    // And back again: now the other one is asked. Here he stays with what he has.
    expect(server.at().info.level).toBe(inv.level(a.s).l)
    await b.open({ choose: 'here' })
    const kept = server.at().kept.length
    expect([!!b.found.ask, b.s.step]).toEqual([true, 12])
    await b.play(80)
    const put = server.log.filter((l) => l.path === 'put').pop()!
    expect([put.status, server.at().kept.length]).toEqual([200, kept + 1])
    expect([server.log.filter((l) => l.path === 'put' && l.body.force).length, b.note().force]).toEqual([1, undefined])
    // Once: the next time nobody asks.
    await b.close()
    await b.open()
    expect(b.found.ask).toBeUndefined()
  })

  it('at the same time: the one that comes too late stops, says so in one line, and is asked at its next start', async () => {
    const server = createServer(), [a, b] = await pair(server)
    await a.open()
    await Promise.all([b.play(0), a.play(0)])
    await a.play(80, { xp: 900 })
    a.s = { ...a.s }
    await b.play(200)
    // Not one of them has gone over the other.
    expect([server.game().xp, b.lines.includes(LINES.other), b.c.state.way, b.c.state.rival.level]).toEqual([900, true, 'other', inv.level(a.s).l])
    // Nothing goes out any more, also not when the page is put away.
    const n = server.log.length
    await b.play(400)
    b.hide(); await tick(500)
    expect([server.log.length, b.lines.filter((l: string) => l === LINES.other).length]).toEqual([n, 1])
    b.show()
    await a.play(80)
    await b.open({ choose: 'here' })
    expect(b.found.ask.there.level).toBe(inv.level(a.s).l)
    await b.play(80)
    // Now the first one is too late.
    await a.play(80)
    expect([server.game().time, a.lines.pop(), server.most]).toEqual([server.game().time, LINES.other, 1])
    expect(JSON.parse(server.at().kept[0].data).xp).toBe(900)
  })

  it('a page that was open all the time begins again when he has played elsewhere meanwhile, if nothing is lost by it', async () => {
    const server = createServer(), [a, b] = await pair(server)
    await a.open()
    await a.play(80)
    a.hide(); await tick(300)
    await b.open()
    await b.play(200, { xp: 900 })
    await b.close()
    a.show(); await tick(500)
    expect([a.reloads, a.lines.includes(LINES.other)]).toEqual([1, false])
    await a.open({ choose: '' })
    expect(!!a.found.ask).toBe(true)
    // In the middle of a fight the page stays, and he is told.
    await a.open({ choose: 'here' })
    await a.play(80)
    a.hide(); await tick(300)
    await b.open()
    await b.play(80)
    await b.close()
    a.idle = false
    a.show(); await tick(500)
    a.idle = true
    await tick(4000)
    expect([a.reloads, a.lines.includes(LINES.other), a.c.state.way]).toEqual([1, true, 'other'])
  })

  it('an answer that was lost is not another phone', async () => {
    const server = createServer(), p = await played(server)
    await p.play(30)
    server.lose = 1
    p.hide(); await tick(300)
    expect(p.note().rev).toBe(server.at().rev - 1)
    await p.open({ choose: '' })
    expect([p.found.ask, p.note().rev]).toEqual([undefined, server.at().rev])
    // The same while he plays on, and with the very first one.
    await p.play(30)
    server.lose = 1
    p.hide(); await tick(300)
    p.show()
    await p.play(150)
    expect([p.c.state.way, server.game().time > p.s.time - 70, p.lines]).toEqual(['clear', true, []])
    const other = createServer(), q = createPhone(other)
    q.box.set(q.k.KEY, JSON.stringify(game()))
    await q.open()
    other.lose = 1
    await q.play(30)
    expect([other.saves.size, q.note().code]).toEqual([0, undefined])
    await q.play(90)
    expect([other.saves.size, q.note().code]).toEqual([1, other.code])
  })
})

describe('Sever: the server is slow, away or out of its mind', () => {
  it('away at the start: a new game begins, it never goes over the real one, and as soon as there is an answer he is offered his own', async () => {
    const server = createServer(), p = await played(server, { step: 12, xp: 2000 })
    await p.close()
    p.clear()
    server.mode = 'deaf'
    await p.open()
    // Four seconds, not more.
    expect([p.s.step, p.took >= PATIENCE.none - 100, p.took <= PATIENCE.none + 200, p.found]).toEqual([0, true, true, { line: '' }])
    const size = server.log.length
    await p.play(20)
    // It answers again while he still lies beside the car.
    server.mode = 'up'
    await p.play(80)
    expect([p.offers.length, p.offers[0].name, p.offers[0].level, server.at().rev, server.puts().filter((_: any, i: number) => i >= 0).length]).toEqual([1, 'Артур', inv.level({ xp: 2000 }).l, server.at().rev, server.puts().length])
    expect(server.log.slice(size).every((l: any) => l.path !== 'put' && l.path !== 'new')).toBe(true)
    // He plays on without an answer: still nothing goes over it.
    await p.play(400, { step: 4 })
    expect([server.saves.size, server.game().step, server.log.slice(size).filter((l: any) => l.path === 'put' || l.path === 'new').length, p.offers.length]).toEqual([1, 12, 0, 1])
    // One tap, and he has it.
    expect(await wait(p.c.take(p.offers[0]))).toBe('')
    await p.open()
    expect([p.s.step, JSON.parse(p.box.get(p.k.BEFORE)!).step]).toEqual([12, 4])
  })

  it('he may stay with the new one all the same: then the old one is kept by the server', async () => {
    const server = createServer(), p = await played(server, { step: 12, xp: 2000 })
    await p.close()
    p.clear()
    server.mode = 'away'
    await p.open()
    await p.play(340)
    server.mode = 'up'
    await p.play(304)
    expect(p.offers.length).toBe(1)
    p.c.stay()
    await p.play(20)
    expect([server.saves.size, server.game().step, JSON.parse(server.at().kept[0].data).step, p.note().code]).toEqual([1, 0, 12, server.code])
    await p.close()
    await p.open()
    expect(p.found.ask).toBeUndefined()
  })

  it('with a game of his own here the start waits no longer than two and a half seconds', async () => {
    const server = createServer(), p = await played(server)
    await p.close()
    server.slow = 9000
    await p.open()
    expect([p.took >= PATIENCE.mine - 100, p.took <= PATIENCE.mine + 200, p.s.step]).toEqual([true, true, 7])
    // So slow an answer is an answer: the copy is renewed all the same.
    await p.play(120)
    expect([server.game().time > p.s.time - 90, server.most]).toEqual([true, 1])
    // One that needs longer than a request may take is none.
    server.slow = 20000
    const rev = p.note().rev
    await p.play(120)
    expect([p.c.state.waits, p.note().rev]).toEqual([true, rev])
    server.slow = 20
    await p.play(310)
    expect([p.c.state.way, p.lines.includes(LINES.other), server.game().time > p.s.time - 130]).toEqual(['clear', false, true])
  })

  it('another phone that has gone on is asked about also when the answer comes after the start', async () => {
    const server = createServer(), a = await played(server)
    await a.close()
    const b = createPhone(server)
    b.box.set(b.k.KEY, JSON.stringify(game({ id: 'g1' })))
    b.box.set(b.k.CLOUD, JSON.stringify({ code: server.code, rev: 1, sum: 'x', id: 'g1', told: 1 }))
    server.mode = 'away'
    await b.open()
    expect([b.found, b.s.step]).toEqual([{ line: '' }, 7])
    server.mode = 'up'
    await b.play(80)
    expect([b.lines, b.c.state.way, server.saves.size, server.puts().length]).toEqual([[LINES.other], 'other', 1, server.puts().length])
  })

  for (const mode of [500, 502, 429, 503, 404, 403, 'web', 'broken'] as any[]) it('answers with ' + mode + ': the game starts, nothing is changed, and nothing is lost', async () => {
    const server = createServer(), p = await played(server)
    await p.close()
    const { rev } = server.at(), mine = p.box.get(p.k.KEY), code = p.note().code
    server.mode = mode
    await p.open()
    expect([p.found, p.s.step, p.box.get(p.k.KEY) === JSON.stringify(p.s) || p.box.get(p.k.KEY) === mine]).toEqual([{ line: '' }, 7, true])
    await p.play(400)
    expect([server.at().rev, server.saves.size, p.note().code, p.lines, p.offers]).toEqual([rev, 1, code, [], []])
    // Nothing is here, and it answers like that: a new game, and no new copy of it.
    const q = createPhone(server, { jar: { cookie: server.code } })
    await q.open()
    await q.play(400)
    expect([q.s.step, server.saves.size, server.at().rev, q.lines]).toEqual([0, 1, rev, []])
    server.mode = 'up'
    await p.play(310)
    expect([server.at().rev > rev, server.saves.size, p.c.state.way, server.game().time > p.s.time - 70]).toEqual([true, 1, 'clear', true])
  })

  it('has lost the game: then it gets a new code, and the old one is not forgotten', async () => {
    const server = createServer(), p = await played(server)
    const old = server.code
    await p.close()
    server.saves.clear()
    await p.open()
    await p.play(30)
    expect([server.saves.size, p.note().code === server.code, p.note().was, server.code !== old]).toEqual([1, true, old, true])
  })

  it('a copy nobody can read is refused, and the game that is here stays', async () => {
    const server = createServer(), p = await played(server)
    await p.close()
    for (const data of ['{"v":2,"bag":3}', '{"v":2,"bag":[],"gear":5,"story":3,"begun":2,"built":7}', '[]', '"v"']) {
      Object.assign(server.at(), { data, rev: server.at().rev + 1 })
      await p.open()
      expect([p.found, p.s.step, p.box.has(p.k.BEFORE)], data).toEqual([{ line: '' }, 7, false])
      await p.play(20)
      // The good one goes over it, and it is kept for whoever wants to look at it.
      expect([server.game().step, server.at().kept[0].data]).toEqual([7, data])
      await p.close()
    }
    // Nothing is here: the unreadable one is left alone, the new game gets a code of its own.
    Object.assign(server.at(), { data: '{"v":2,"bag":3}', rev: 50 })
    p.clear()
    await p.open()
    expect(p.s.step).toBe(0)
    await p.play(330)
    expect([server.saves.size, server.at().rev, server.at().data, p.note().code === server.code]).toEqual([2, 50, '{"v":2,"bag":3}', false])
  })
})

describe('Sever: he thinks about it for a while', () => {
  it('and gets what the other phone has done meanwhile', async () => {
    const server = createServer(), a = await played(server, { step: 7 })
    await a.close()
    const b = createPhone(server)
    await b.open()
    await wait(b.c.take({ code: server.code }))
    await b.open()
    await b.play(60, { step: 12, xp: 2000 })
    await a.open({ choose: '' })
    expect(a.found.ask.there.title).toBe(titleOf(12))
    await b.play(200, { step: 15 })
    await wait(a.found.ask.take())
    expect([a.local().step, a.note().rev]).toEqual([15, server.at().rev])
    // Without an answer what he has been shown is good enough.
    await b.play(80, { step: 16 })
    a.box.set(a.k.KEY, JSON.stringify(game({ step: 7, id: a.note().id })))
    await a.open({ choose: '' })
    await tick(90000)
    server.mode = 'deaf'
    await wait(a.found.ask.take())
    expect(a.local().step).toBe(16)
  })
})

describe('Sever: he begins again', () => {
  it('the code stays, nothing is brought back, and the server keeps the old game when the new one has really begun', async () => {
    const server = createServer(), p = await played(server, { step: 12, xp: 2000 }), { code } = p.note()
    await p.play(30)
    p.reset()
    await p.open()
    expect([p.found, p.s.step, p.note().code]).toEqual([{}, 0, code])
    await p.play(100)
    expect([server.game().step, p.offers, p.lines]).toEqual([12, [], []])
    // Also the next day, before the third step.
    await p.close()
    await p.open()
    expect(p.s.step).toBe(0)
    await p.play(60, { step: 3 })
    expect([server.saves.size, server.game().step, JSON.parse(server.at().kept[0].data).step, p.note().code, p.note().anew, p.note().force]).toEqual([1, 3, 12, code, undefined, undefined])
    expect(server.log.filter((l: any) => l.path === 'put' && l.body.force).length).toBe(1)
    await p.close()
    await p.open()
    expect([p.found, p.s.step]).toEqual([{ line: '' }, 3])
  })

  it('also in the moment when a copy is on its way', async () => {
    const server = createServer(), p = await played(server)
    server.slow = 3000
    await p.play(30)
    const from = server.log.length
    p.save(); p.c.flush()
    await tick(100)
    p.reset()
    await tick(5000)
    expect(server.log.length).toBeGreaterThanOrEqual(from)
    server.slow = 20
    await p.open()
    expect([p.s.step, p.note().anew]).toEqual([0, true])
    await p.play(40, { step: 5 })
    expect([server.game().step, p.c.state.way, p.lines]).toEqual([5, 'clear', []])
  })

  it('and another phone that goes on with the old one meanwhile is not run over', async () => {
    const server = createServer(), a = await played(server, { step: 12, xp: 2000 })
    await a.close()
    const b = createPhone(server)
    await b.open()
    await wait(b.c.take({ code: server.code }))
    a.reset()
    await b.open()
    await b.play(100)
    await b.close()
    await a.open()
    await a.play(40, { step: 4 })
    expect([server.game().step, a.c.state.way, a.lines]).toEqual([12, 'other', [LINES.other]])
    await a.open({ choose: '' })
    expect([a.found.ask.there.level > a.found.ask.here.level, a.found.ask.behind]).toEqual([true, false])
  })
})

describe('Sever: a code is typed in', () => {
  it('wrong, too often, without the internet, or his own', async () => {
    const server = createServer(), p = await played(server)
    expect(await wait(p.c.find('000000000000'))).toEqual({ line: LINES.none })
    expect(await wait(p.c.find(server.code))).toEqual({ line: LINES.mine })
    server.mode = 429
    expect(await wait(p.c.find('000000000000'))).toEqual({ line: LINES.often })
    server.mode = 'away'
    expect(await wait(p.c.find('000000000000'))).toEqual({ line: LINES.away })
    server.mode = 'broken'
    expect(await wait(p.c.find('000000000000'))).toEqual({ line: LINES.away })
    expect([p.local().step, p.reloads, p.box.has(p.k.BEFORE)]).toEqual([7, 0, false])
  })

  it('a game from a newer version, or one nobody can read: refused, and all stays as it is', async () => {
    const server = createServer(), other = await played(server), p = createPhone(server)
    p.box.set(p.k.KEY, JSON.stringify(game({ step: 5 })))
    await p.open()
    const code = server.code, good = server.at(code).data
    for (const [o, line] of [[{ begun: 3 }, LINES.newer], [{ v: 3 }, LINES.newer], [{ story: 4 }, LINES.newer], [{ begun: 1 }, LINES.bad], [{ bag: 1 }, LINES.bad]] as [object, string][]) {
      server.at(code).data = JSON.stringify({ ...JSON.parse(good), ...o })
      expect(await wait(p.c.take({ code })), line).toBe(line)
      await p.play(8)
      expect([p.local().step, p.reloads, p.box.has(p.k.BEFORE), p.note().code !== code]).toEqual([5, 0, false, true])
    }
    server.mode = 'away'
    expect(await wait(p.c.take({ code }))).toBe(LINES.away)
    expect([other.s.step, p.local().step]).toEqual([7, 5])
  })

  it('a newer one at the start is no reason to forget anything: nothing goes over it', async () => {
    const server = createServer(), p = await played(server)
    await p.close()
    Object.assign(server.at(), { data: JSON.stringify({ ...server.game(), begun: 3 }), rev: 9 })
    await p.open()
    expect([p.found, p.s.step]).toEqual([{ line: LINES.newer }, 7])
    await p.play(200)
    expect(server.at().rev).toBe(9)
    p.clear()
    await p.open()
    await p.play(400)
    expect([p.found.line, server.at().rev, server.saves.size]).toEqual([LINES.newer, 9, 1])
  })

  it('a name is only ever a name', () => {
    expect(clean({ name: '<img src=x onerror=alert(1)>', level: 3, title: 'Дом' })).toEqual({ name: '<img src=x onerror=alert', level: 3, title: 'Дом' })
    expect(clean({ name: '\u202eАртур\u0000\n', level: '7', title: 4 })).toEqual({ name: 'Артур', level: 7, title: '' })
    expect(clean(null)).toEqual({ name: 'Выживший', level: 1, title: '' })
    expect([clean({ level: 400 }).level, clean({ level: -4 }).level, clean({ level: NaN }).level, clean({ name: {} }).name]).toEqual([99, 1, 1, 'Выживший'])
  })

  it('every game is looked at before it takes the place of another', async () => {
    const good = game()
    expect([(await examine(JSON.stringify(good))).way, (await examine('')).way, (await examine('null')).way, (await examine('{"v":2}')).way]).toEqual(['good', 'bad', 'bad', 'bad'])
    expect((await examine(JSON.stringify({ ...good, begun: 1 }))).way).toBe('old')
    expect((await examine(JSON.stringify({ ...good, look: { name: 'Оля' } }))).info).toEqual({ name: 'Оля', level: inv.level(good).l, title: titleOf(7) })
    expect((await examine(JSON.stringify({ ...good, step: 999 }))).info.title).toBe(CHAPTERS[CHAPTERS.length - 1].title)
    expect([sumOf('a') === sumOf('a'), sumOf('ab') === sumOf('ba')]).toEqual([true, false])
  })
})

describe('Sever: a browser without room', () => {
  it('full: what he does still goes to the server, and he finds it there', async () => {
    const server = createServer(), p = await played(server)
    p.way.full = true
    await p.play(90, { step: 9 })
    expect([server.game().step, p.local().step]).toEqual([9, 7])
    await p.close()
    await p.open()
    // Nothing can be written: the game goes from hand to hand.
    expect([p.found.ask?.there.title, p.s.step]).toEqual([titleOf(9), 9])
    await p.play(90)
    expect([server.game().step, p.lines.includes(LINES.other)]).toEqual([9, false])
    p.way.full = false
    await p.play(8)
    expect(p.local().step).toBe(9)
  })

  it('no room for two: the one that is kept aside is left out, the one he plays is not', async () => {
    const server = createServer(), p = await played(server)
    await p.close()
    const a = createPhone(server)
    a.box.set(a.k.KEY, JSON.stringify(game({ step: 4 })))
    a.box.set(a.k.LAST, 'x')
    await a.open()
    const set = a.box.set.bind(a.box)
    a.box.set = ((k: string, v: string) => { if (k === a.k.BEFORE) throw new Error('full'); return set(k, v) }) as never
    expect(await wait(a.c.take({ code: server.code }))).toBe('')
    expect([a.local().step, a.box.has(a.k.LAST)]).toEqual([7, false])
  })

  it('blocked, but with a cookie: he finds his game there', async () => {
    const server = createServer(), p = createPhone(server)
    p.way.blocked = true
    await p.open()
    p.win.navigator.cookieEnabled = true
    await p.play(30, { step: 8 })
    expect([server.saves.size, p.jar.cookie]).toEqual([1, server.code])
    await p.close()
    await p.open()
    expect([p.found.line, p.s.step]).toEqual([returned({ name: 'Выживший', level: 1 }), 8])
  })

  it('blocked, and no cookies either: nothing is created that nobody could ever find', async () => {
    const server = createServer(), p = createPhone(server)
    p.way.blocked = true
    await p.open()
    await p.play(400, { step: 8 })
    expect(server.saves.size).toBe(0)
  })
})

describe('Sever: his own version in the cabinet', () => {
  it('leaves the cookie to the open link, and asks his account instead', async () => {
    const server = createServer(), link = await played(server, { step: 15 })
    await link.close()
    const jar = link.jar, cookie = jar.cookie, p = createPhone(server, { link: false, jar })
    p.box.set(p.k.KEY, JSON.stringify(game({ step: 9 })))
    await p.open()
    await p.play(40)
    // Two games in one browser: each has its own copy, and his account knows his.
    expect([p.found.ask, server.saves.size, jar.cookie, server.account.bound, p.note().bound, p.note().code !== link.note().code]).toEqual([undefined, 2, cookie, p.note().code, p.note().code, true])
    expect(server.log.filter((l: any) => !l.own).map((l: any) => l.path + l.cookie)).toEqual(['new'])
    // Once is enough.
    const bind = vi.spyOn(server.account, 'bind')
    await p.play(200)
    expect(bind).not.toHaveBeenCalled()
    await p.close()
    // Everything in the browser is gone.
    p.clear()
    await p.open()
    expect([p.found.line, p.s.step, jar.cookie]).toEqual([returned({ name: 'Артур', level: inv.level(p.s).l }), 9, cookie])
    await p.play(80)
    expect([server.at(p.note().code).rev > 3, server.account.bound]).toEqual([true, p.note().code])
  })

  it('a second computer of his is asked, and not a game is created beside the other', async () => {
    const server = createServer(), p = createPhone(server, { link: false })
    p.box.set(p.k.KEY, JSON.stringify(game({ step: 9 })))
    await p.open()
    await p.play(40)
    await p.close()
    const q = createPhone(server, { link: false })
    q.box.set(q.k.KEY, JSON.stringify(game({ step: 12, xp: 2000 })))
    await q.open({ choose: '' })
    expect([q.found.ask.why, q.found.ask.behind, new Set(server.saves.values()).size]).toEqual(['found', true, 1])
    await q.open({ choose: 'here' })
    await q.play(40)
    expect([new Set(server.saves.values()).size, server.game(q.note().code).step]).toEqual([1, 12])
  })

  it('the account does not answer: a game begins, and nothing is created before it does', async () => {
    const server = createServer(), p = createPhone(server, { link: false })
    p.box.set(p.k.KEY, JSON.stringify(game({ step: 9 })))
    await p.open()
    await p.play(40)
    await p.close()
    p.clear()
    server.mode = 'away'
    await p.open()
    await p.play(330)
    expect([p.s.step, server.saves.size]).toEqual([0, 1])
    server.mode = 'up'
    await p.play(304)
    expect([p.offers.length, server.game(server.account.bound).step]).toEqual([1, 9])
  })
})

describe('Sever: two windows, and games that have nothing to do with each other', () => {
  it('his own is lost, the code is not, and nobody answers at the start: the new one never goes over it, however long he plays', async () => {
    const server = createServer(), p = await played(server, { step: 12, xp: 2000 })
    await p.close()
    p.box.delete(p.k.KEY)
    server.mode = 'away'
    await p.open()
    await p.play(340)
    const from = server.log.length, { rev } = server.at()
    expect([p.s.step, begun(p.s)]).toEqual([0, true])
    server.mode = 'up'
    await p.play(304)
    expect([server.at().rev, server.game().step, p.offers.length, p.lines, server.paths(from)]).toEqual([rev, 12, 1, [], ['look', 'get']])
    // The next time he is asked before the game starts.
    await p.close()
    await p.open({ choose: '' })
    expect([p.found.ask.why, p.found.ask.there.title, p.found.ask.behind]).toEqual(['found', titleOf(12), false])
  })

  it('in one window he takes another game: what is still open in the other one does not go over it', async () => {
    const server = createServer(), far = await played(server, { step: 15, xp: 3000 }), code = server.code
    await far.close()
    const a = await played(server, { step: 7 }), own = a.note().code, b = createPhone(server, { box: a.box, jar: a.jar })
    await b.open()
    expect(await wait(b.c.take({ code }))).toBe('')
    await b.open()
    await b.play(40)
    expect([b.s.step, b.note().code]).toEqual([15, code])
    // The first window goes on and writes its own game down.
    await a.play(200, { step: 8 })
    expect([server.game(code).step, server.game(own).step, a.local().step]).toEqual([15, 7, 8])
    // And whoever comes next is asked which of them it shall be.
    await a.close()
    const c = createPhone(server, { box: a.box, jar: a.jar })
    await c.open({ choose: '' })
    expect([c.found.ask?.there.title, c.found.ask?.here.title]).toEqual([titleOf(15), titleOf(8)])
  })

  it('the same game in two windows is no other phone', async () => {
    const server = createServer(), a = await played(server), b = createPhone(server, { box: a.box, jar: a.jar })
    await b.open()
    for (let i = 0; i < 6; i++) { await a.play(40); await b.play(40) }
    expect([a.lines.includes(LINES.other), b.lines.includes(LINES.other), server.saves.size]).toEqual([false, false, 1])
  })

  it('a page that is older than the game which lies here leaves it alone', async () => {
    const server = createServer(), p = await played(server)
    await p.close()
    const newer = JSON.stringify({ ...p.local(), begun: 9 })
    p.box.set(p.k.KEY, newer)
    Object.assign(server.at(), { rev: 40, data: JSON.stringify(game({ step: 12 })) })
    await p.open()
    expect([p.found, server.at().rev]).toEqual([{ line: LINES.newer }, 40])
  })

  it('whoever turns the clock of his phone back is not forgotten', async () => {
    const server = createServer(), p = await played(server)
    vi.setSystemTime(Date.now() - 864e5)
    const n = server.puts().length
    await p.play(400)
    expect(server.puts().length).toBeGreaterThan(n)
  })
})
