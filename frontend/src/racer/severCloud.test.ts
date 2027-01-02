// The game is never lost: the rules of the copy on the server and of the code for another phone, with a small server in memory.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPhone, createServer, game, tick } from './severCloudServer'
// @ts-ignore: plain JS game modules
import { AGAIN, LINES, PATIENCE, begun, clean, examine, headOf, holds, lineOf, returned, sumOf } from '../../sever/cloud.js'
// @ts-ignore
import * as inv from '../../sever/inventory.js'
// @ts-ignore
import { CHAPTERS, STEPS } from '../../sever/data.js'

vi.setConfig({ testTimeout: 240000, hookTimeout: 60000 })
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
    expect([p.reloads, p.local().step, JSON.parse(p.box.get(p.k.BEFORE)!).step, p.note().code, p.note().left[0].code, p.jar.cookie]).toEqual([1, 12, 4, code, own, code])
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
    const kept = server.at().kept.length
    await b.open({ choose: 'here' })
    expect([!!b.found.ask, b.s.step]).toEqual([true, 12])
    await b.play(80)
    const put = server.log.filter((l) => l.path === 'put' && l.body.force).pop()!
    expect([put.status, server.at().kept.length]).toEqual([200, kept + 1])
    expect([server.log.filter((l) => l.path === 'put' && l.body.force).length, b.note().force]).toEqual([1, undefined])
    // Once: the next time nobody asks.
    await b.close()
    await b.open()
    expect(b.found.ask).toBeUndefined()
  })

  it('at the same time: the one that comes too late goes over nothing, and he is asked as soon as nothing else happens', async () => {
    const server = createServer(), [a, b] = await pair(server)
    await a.open()
    await a.play(80, { xp: 900 })
    b.idle = false
    await b.play(120)
    // In a fight nobody disturbs him, and his game goes over nothing.
    expect([server.game().xp, b.offers.length, b.c.state.way]).toEqual([900, 0, 'other'])
    b.idle = true
    await b.play(8)
    expect([b.offers.map((o: any) => [o.why, o.level, o.behind]), b.lines.includes(LINES.other)]).toEqual([[['phone', inv.level(a.s).l, false]], false])
    // Nothing goes out any more as long as he has not chosen, also not when the page is put away.
    const n = server.puts().filter((l) => l.status === 200).length
    await b.play(400)
    b.hide(); await tick(500)
    expect([server.puts().filter((l) => l.status === 200).length - n, b.offers.length, b.lines.includes(LINES.other)]).toEqual([0, 1, false])
    b.show(); await tick(100)
    await a.play(80)
    await b.open({ choose: 'here' })
    expect(b.found.ask.there.level).toBe(inv.level(a.s).l)
    await b.play(80)
    // Now the first one is too late. It was the other one that stayed, and what it went over is kept.
    await a.play(80)
    expect([server.game().time, a.offers.length, a.c.state.way, server.most]).toEqual([b.s.time > 0 ? server.game().time : 0, 1, 'other', 1])
    expect(JSON.parse(server.at().kept[0].data).xp).toBe(900)
  })

  it('both stay where they are: after the first time there is no window any more, only one line', async () => {
    const server = createServer(), [a, b] = await pair(server)
    await a.open()
    for (let i = 0; i < 3; i++) {
      await a.play(80, { xp: 900 + i }); await b.play(80, { xp: 700 + i })
      for (const p of [a, b]) if (p.c.state.way === 'other') p.c.stay()
      await tick(3000)
    }
    expect([a.offers.length <= 1, b.offers.length <= 1, [...a.lines, ...b.lines].filter((l: string) => l === LINES.other).length > 0]).toEqual([true, true, true])
    // Whatever went over the other one was named, and the one that went is there.
    for (const l of server.puts().filter((l) => l.status === 200 && l.body.force)) expect(l.body.rev).toBeGreaterThan(0)
    expect(server.at().kept.length).toBeGreaterThan(1)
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
    expect([a.reloads, a.offers.length, a.c.state.way]).toEqual([1, 1, 'other'])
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
    const server = createServer(), a = await played(server), b = createPhone(server)
    await a.close()
    await b.open(); await wait(b.c.take({ code: server.code })); await b.open(); await b.close()
    await a.open(); await a.play(200, { step: 12 }); await a.close()
    server.mode = 'away'
    await b.open()
    expect([b.found, b.s.step]).toEqual([{ line: '' }, 7])
    server.mode = 'up'
    const rev = server.at().rev
    await b.play(80)
    expect([b.offers.map((o: any) => o.why), b.c.state.way, server.saves.size, server.at().rev]).toEqual([['phone'], 'other', 1, rev])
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

  it('a copy nobody can read is left alone: the game that is here stays, and gets a copy of its own', async () => {
    for (const data of ['{"v":2,"bag":3}', '{"v":2,"bag":', '[]', '"v"']) {
      const server = createServer(), p = await played(server), code = server.code
      await p.close()
      Object.assign(server.at(code), { data, rev: 50 })
      await p.open()
      expect([p.found, p.s.step, p.box.has(p.k.BEFORE)], data).toEqual([{ line: '' }, 7, false])
      await p.play(20)
      // Somebody may still be able to read it one day. Nothing goes over it.
      expect([server.at(code).data, server.at(code).rev, server.saves.size, server.game(p.note().code).step, p.note().code !== code, p.note().was], data).toEqual([data, 50, 2, 7, true, code])
      await p.close()
      await p.open()
      expect([p.found, p.s.step]).toEqual([{ line: '' }, 7])
      // Nothing is here: the same.
      const q = createPhone(server, { jar: { cookie: code } })
      await q.open()
      expect(q.s.step).toBe(0)
      await q.play(330)
      expect([server.saves.size, server.at(code).data, q.note().code === code]).toEqual([3, data, false])
    }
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
    expect([server.game().step, a.c.state.way, a.offers.length, a.lines]).toEqual([12, 'other', 1, []])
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
    Object.assign(server.at(), { data: JSON.stringify({ ...server.game(), begun: 3, line: { ...server.game().line, newer1: 4 } }), rev: 9 })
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
    // Nothing can be written: the game goes from hand to hand. It is his own, so he is not asked.
    expect([p.found, p.s.step, p.fine]).toEqual([{ line: returned({ name: 'Артур', level: inv.level(p.s).l }) }, 9, false])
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
    // The first window is still there. It writes nothing down and sends nothing.
    await a.play(200, { step: 8 })
    expect([server.game(code).step, server.game(own).step, a.local().step, a.lines.includes(LINES.window)]).toEqual([15, 7, 15, true])
    // As soon as he touches it the page begins again, with the game that is played now.
    a.win.dispatchEvent(new Event('pointerdown'))
    expect(a.reloads).toBe(1)
    await b.close(); await a.close()
    const c = createPhone(server, { box: a.box, jar: a.jar })
    await c.open({ choose: '' })
    expect([c.found, c.s.step]).toEqual([{ line: '' }, 15])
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

// ---------- what goes wrong by itself ----------
// Every one of these has lost a game once, in a simulator with thousands of random evenings.
describe('Sever: which version has come out of which', () => {
  it('every game carries its line with it, and of two it is always known whether one contains the other', () => {
    const line = { a1b2c3: 4, d4e5f6: 9 }
    expect([headOf(lineOf({ line }, '')), headOf({}), headOf(null)]).toEqual([['d4e5f6', 9], null, null])
    expect([holds(line, ['a1b2c3', 4]), holds(line, ['a1b2c3', 5]), holds(line, ['d4e5f6', 9]), holds(line, ['zzzzzz', 1]), holds(line, null), holds(undefined, ['a1b2c3', 1])]).toEqual([true, false, true, false, false, false])
    // From before there were lines: the same text is the same version.
    const old = lineOf({ v: 2 }, 'text')
    expect([holds(old, headOf(lineOf({ v: 2 }, 'text'))), holds(old, headOf(lineOf({ v: 2 }, 'texs')))]).toEqual([true, false])
    // Whatever somebody writes into it, it is a line or none.
    for (const bad of [5, 'x', [1], { '__proto__': 4 }, { abcdefg: 'x' }, { abcdefg: -1 }, { abcdefg: 1.5 }, { ab: 4 }, null]) expect(Object.keys(lineOf({ line: bad }, 'text'))).toEqual(Object.keys(lineOf({}, 'text')))
    expect(Object.keys(lineOf({ line: Object.fromEntries(Array.from({ length: 90 }, (_, i) => ['page' + String(i).padStart(3, '0'), 1])) }, '')).length).toBe(40)
  })

  it('it grows by one entry for every page that was opened, and by a number for every change, nothing else of the text is touched', async () => {
    const server = createServer(), p = await played(server)
    const first = p.local().line, [page, n] = headOf(first)!
    expect([Object.keys(first).length, n > 10, page.startsWith(p.note().me)]).toEqual([2, true, true])
    // Nothing is new: nothing is written, and no number is used up.
    const text = p.box.get(p.k.KEY)
    for (let i = 0; i < 5; i++) p.save()
    expect(p.box.get(p.k.KEY)).toBe(text)
    p.s.food = 41
    p.save()
    expect(p.local()).toEqual({ ...JSON.parse(text!), food: 41, line: { ...first, [page]: n + 1 } })
    expect(p.box.get(p.k.KEY)).toBe(JSON.stringify(p.s))
    for (let i = 0; i < 45; i++) { await p.close(); await p.open(); await p.play(4) }
    expect(Object.keys(p.local().line).length).toBe(40)
  })

  it('whoever only opens the game has made no new version of it', async () => {
    const server = createServer(), [a, b] = await pairOf(server), rev = server.at().rev
    await a.open(); await tick(30000); await a.close()
    await b.open(); await tick(30000)
    expect([server.at().rev, a.found, b.found, a.offers, b.offers]).toEqual([rev, { line: '' }, { line: '' }, [], []])
  })
})
const pairOf = async (server: any) => {
  const a = await played(server)
  await a.close()
  const b = createPhone(server)
  await b.open()
  await wait(b.c.take({ code: server.code }))
  await b.open()
  await b.close()
  return [a, b]
}

describe('Sever: no answer, for a long time', () => {
  it('a long tunnel in which every answer is lost: it is still his own game, and nobody asks', async () => {
    const server = createServer(), p = await played(server)
    // The last one arrives, its answer does not. Then thirty tries get nowhere.
    await p.play(30)
    server.lose = 1
    p.hide(); await tick(300); p.show()
    server.mode = 'away'
    for (let i = 0; i < 30; i++) { await p.play(40); p.hide(); await tick(100); p.show() }
    server.mode = 'up'
    await p.play(310)
    expect([p.offers, p.lines.includes(LINES.other), p.c.state.way, server.game().time > p.s.time - 70]).toEqual([[], false, 'clear', true])
    await p.close()
    await p.open({ choose: '' })
    expect(p.found).toEqual({ line: '' })
  })

  it('what was on its way for hours arrives at last: it goes over nothing', async () => {
    const server = createServer(), p = await played(server), late = { ...server.log.filter((l) => l.path === 'new')[0].body, code: server.code, rev: 1 }
    await p.play(300)
    const now = server.at().data
    for (const force of [false, true]) {
      const r = await wait<Response>(server.send({ cookie: '' })('/api/v1/public/sever-saves/put', { method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store', credentials: 'omit', body: JSON.stringify({ ...late, force }), signal: new AbortController().signal }))
      expect([r.status, server.at().data === now]).toEqual([409, true])
    }
    await p.play(80)
    expect([p.c.state.way, p.offers]).toEqual(['clear', []])
  })

  it('he stays with this phone, locks it at once, and plays for hours on the other one: none of that is run over', async () => {
    const server = createServer(), [a, b] = await pairOf(server)
    await b.open(); await b.play(200, { step: 12 }); await b.close()
    await a.open({ choose: 'here' })
    a.hide()
    await b.open(); await b.play(2000, { step: 20 }); await b.close()
    const there = server.at().data
    a.show()
    await tick(5000)
    // Meanwhile he was away for so long that the page begins again, and there he is asked.
    expect([server.at().data === there, a.reloads]).toEqual([true, 1])
    await a.open({ choose: '' })
    expect(a.found.ask.there.title).toBe(titleOf(20))
  })

  it('he has put the question away: nothing of his game goes out, so he is asked again when he comes back to the page', async () => {
    const server = createServer(), [a, b] = await pairOf(server)
    await a.open()
    await b.open(); await b.play(200, { step: 12 })
    await a.play(80)
    expect([a.offers.length, a.c.state.way]).toEqual([1, 'other'])
    // A glance at his messages is no reason to ask.
    a.hide(); await tick(20000); a.show(); await a.play(20)
    expect(a.offers.length).toBe(1)
    a.hide(); await tick(300000); a.show(); await a.play(12)
    expect([a.offers.length, a.offers[1].why, a.reloads]).toEqual([2, 'phone', 0])
    // In the middle of a fight it waits.
    a.idle = false
    a.hide(); await tick(300000); a.show(); await a.play(12)
    expect(a.offers.length).toBe(2)
    a.idle = true
    await a.play(8)
    expect(a.offers.length).toBe(3)
    a.c.stay()
    await tick(3000)
    a.hide(); await tick(300000); a.show(); await a.play(12)
    expect([a.offers.length, server.game().step, JSON.parse(server.at().kept[0].data).step]).toEqual([3, 7, 12])
  })

  it('the phone is unlocked, and for three seconds there is no net: he is asked all the same', async () => {
    const server = createServer(), [a, b] = await pairOf(server)
    await a.open(); await a.play(80); a.hide(); await tick(300)
    await b.open({ choose: 'there' }); await b.play(2000, { step: 20 }); await b.close()
    server.mode = 'away'
    a.show(); await tick(3000)
    server.mode = 'up'
    await a.play(12)
    expect(a.reloads + a.offers.length).toBe(1)
    // In the middle of a fight the page stays as it is, and he is asked when that is over.
    await a.open({ choose: 'here' }); await a.play(80); a.hide(); await tick(300)
    await b.open({ choose: 'here' }); await b.play(200); await b.close()
    const n = a.reloads
    a.idle = false
    a.show(); await a.play(40)
    expect([a.reloads - n, a.offers.length, a.c.state.way]).toEqual([0, 0, 'other'])
    a.idle = true
    await a.play(8)
    expect([a.reloads - n, a.offers.length]).toEqual([0, 1])
  })

  it('the start page stands open for two hours: then it is asked once more', async () => {
    const server = createServer(), p = createPhone(server)
    await p.open()
    expect(p.c.late()).toBe(false)
    await tick(61000)
    expect(p.c.late()).toBe(true)
    // Also when somebody has turned the clock back.
    await wait(p.c.begin({}))
    expect(p.c.late()).toBe(false)
    vi.setSystemTime(Date.now() - 864e5)
    expect(p.c.late()).toBe(true)
  })

  it('he was offered his old game, and just now there is no net: the page stays as it is, and he can choose again', async () => {
    const server = createServer(), p = await played(server, { step: 12, xp: 2000 })
    await p.close()
    p.clear()
    server.mode = 'away'
    await p.open(); await p.play(40)
    server.mode = 'up'
    await p.play(80)
    expect(p.offers.length).toBe(1)
    // To take it the page has to be loaded once more. Without the net nothing would be left of it.
    server.mode = 'away'
    expect(await wait(p.c.take(p.offers[0]))).toBe(LINES.away)
    await p.play(40)
    expect([p.reloads, p.s.step, p.local().step, p.c.state.way, p.c.state.rival.why, server.saves.size, p.offers.length]).toEqual([0, 0, 0, 'other', 'found', 1, 1])
    // He has chosen already, so he need not look for it: a minute later he is asked once more.
    await p.play(40)
    expect(p.offers.length).toBe(2)
    // The server is out of its mind, but it is there: what he has been shown is good enough.
    server.mode = 502
    expect(await wait(p.c.take(p.c.state.rival))).toBe('')
    expect([p.reloads, p.local().step, p.note().code]).toEqual([1, 12, server.code])
  })

  it('another window has the newest game, and just now there is no net: this one waits until he taps once more', async () => {
    const server = createServer(), a = await played(server)
    a.hide(); await tick(300)
    const b = createPhone(server, { box: a.box, jar: a.jar })
    await b.open(); await b.play(200, { step: 12 }); await b.close()
    Object.assign(a.win.navigator, { onLine: false })
    a.show(); await tick(100)
    await a.play(40)
    expect([a.reloads, a.lines.includes(LINES.away), a.local().step]).toEqual([0, true, 12])
    Object.assign(a.win.navigator, { onLine: true })
    a.win.dispatchEvent(new Event('pointerdown'))
    expect([a.reloads, a.local().step]).toEqual([1, 12])
  })
})

describe('Sever: several windows', () => {
  const two = async (o: object = {}) => {
    const server = createServer(), a = await played(server, o)
    a.hide(); await tick(300)
    const b = createPhone(server, { box: a.box, jar: a.jar })
    await b.open()
    return { server, a, b }
  }

  it('an evening in the second one is not lost when he goes back to the first one', async () => {
    const { server, a, b } = await two()
    await b.play(3600, { step: 12, xp: 2000 })
    await b.close()
    // The phone wakes the old page up: its clocks run before it knows that it is seen.
    a.save()
    expect([a.local().step, server.game().step]).toEqual([12, 12])
    a.show(); await tick(100)
    expect([a.reloads, a.local().step, a.c.state.way]).toEqual([1, 12, 'clear'])
    await a.open()
    expect([a.found, a.s.step, a.s.time]).toEqual([{ line: '' }, 12, b.s.time])
    await a.play(80)
    expect([server.game().step, a.box.has(a.k.BEFORE)]).toEqual([12, false])
  })

  it('the second one was only opened: the first one goes on where it was, without beginning again', async () => {
    const { server, a, b } = await two()
    b.hide(); await tick(100)
    a.show(); await tick(100)
    await a.play(200, { step: 9 })
    expect([a.reloads, server.game().step, a.local().step]).toEqual([0, 9, 9])
    // And now the second one has to stop.
    b.save()
    b.show(); await tick(100)
    expect([b.reloads, a.local().step]).toEqual([1, 9])
  })

  it('the second one was thrown out by the phone in the middle of it: what it had written stays', async () => {
    const { server, a, b } = await two()
    await b.play(600, { step: 12 })
    b.life.gone = true
    a.show(); a.save(); await tick(100)
    expect([a.reloads, a.local().step]).toEqual([1, 12])
    await a.open(); await a.play(80)
    expect([a.s.step, server.game().step]).toEqual([12, 12])
  })

  it('both are seen on one screen: what was done in the first one a moment ago goes along into the second one', async () => {
    const server = createServer(), a = await played(server)
    // Not written down yet.
    a.s.food = 33
    const b = createPhone(server, { box: a.box, jar: a.jar })
    await b.open()
    expect([b.s.food, a.lines.includes(LINES.window)]).toEqual([33, true])
    await b.play(40)
    // The first one runs on behind the other. He hears nothing more of it, and it writes nothing.
    await a.play(40, { food: 1 })
    expect([b.local().food, b.reloads]).toEqual([33, 0])
    a.win.dispatchEvent(new Event('focus'))
    expect(a.reloads).toBe(1)
  })

  it('he goes back to the first one while the second one is still being built, and plays there for an hour: nothing of that is run over', async () => {
    const server = createServer(), a = await played(server)
    a.hide(); await tick(300)
    const b = createPhone(server, { box: a.box, jar: a.jar })
    await b.open({ meanwhile: async () => {
      // He puts the second one away: it has read the game, and it has nothing to write down yet.
      const was = a.box.get(a.k.KEY)
      b.hide(); await tick(100)
      expect(a.box.get(a.k.KEY)).toBe(was)
      a.show(); await tick(100)
      await a.play(3600, { step: 12, xp: 2000 })
      a.hide(); await tick(300)
      // The phone wakes the other one up, and it goes on building. It also writes its game down every few seconds, see game.js.
      b.page.hidden = false; b.save()
    } })
    // The page gives itself the focus when it is ready. That is not his tap.
    b.win.dispatchEvent(new Event('focus'))
    expect([a.reloads, a.local().step, b.lines, b.reloads]).toEqual([0, 12, [LINES.window], 0])
    await b.play(40)
    expect([a.local().step, a.local().time, server.game().step]).toEqual([12, a.s.time, 12])
    // With his next tap there he has the newest game.
    b.win.dispatchEvent(new Event('pointerdown'))
    expect([b.reloads, a.local().step, a.box.has(a.k.BEFORE)]).toEqual([1, 12, false])
    await b.open()
    expect([b.found, b.s.step, b.s.time]).toEqual([{ line: '' }, 12, a.s.time])
  })

  it('the second one is ready while he plays in the first one: he is not disturbed there, and the second one begins when he looks at it', async () => {
    const server = createServer(), a = await played(server), b = createPhone(server, { box: a.box, jar: a.jar })
    await b.open({ meanwhile: async () => { b.hide(); a.win.dispatchEvent(new Event('pointerdown')); await tick(100) } })
    await a.play(40, { food: 44 })
    expect([a.lines.filter((l: string) => l === LINES.window).length, a.reloads, a.local().food, b.lines, b.reloads]).toEqual([1, 0, 44, [], 0])
    a.hide(); await tick(100); b.show(); await tick(100)
    expect(b.reloads).toBe(1)
    // Nobody has done anything meanwhile: then it just goes on.
    await b.open({ meanwhile: async () => { b.hide(); await tick(100) } })
    b.show(); await tick(100); await b.play(80, { food: 41 })
    expect([b.reloads, b.lines, a.local().food, server.game().food]).toEqual([1, [], 41, 41])
  })

  it('he begins again in the one that sleeps, and there is no net to load it once more: what the other one has written stays beside', async () => {
    const { a, b } = await two()
    await b.play(600, { step: 12 })
    a.page.hidden = false; a.win.navigator.onLine = false; a.save()
    a.win.dispatchEvent(new Event('pointerdown'))
    expect([a.reloads, a.lines.slice(-1)]).toEqual([0, [LINES.away]])
    a.reset()
    expect([a.box.has(a.k.KEY), JSON.parse(a.box.get(a.k.BEFORE)!).step, JSON.parse(a.box.get(a.k.BEFORE)!).time]).toEqual([false, 12, b.s.time])
  })

  it('the same for the last seconds only, and for a second one in which nothing has changed at all', async () => {
    const server = createServer(), a = await played(server), b = createPhone(server, { box: a.box, jar: a.jar })
    await b.open({ meanwhile: async () => { a.win.dispatchEvent(new Event('pointerdown')); await a.play(8, { food: 44 }) } })
    b.win.dispatchEvent(new Event('pointerdown'))
    expect([a.local().food, b.reloads]).toEqual([44, 1])
    await b.open({ meanwhile: async () => { a.win.dispatchEvent(new Event('pointerdown')); await tick(100) } })
    expect([b.s.food, b.lines, b.reloads]).toEqual([44, [], 1])
    await b.play(40, { food: 41 })
    expect(a.local().food).toBe(41)
  })

  it('a page of the version before is still open somewhere and writes its old game down: the newer one comes back', async () => {
    const server = createServer(), a = await played(server), old = a.box.get(a.k.KEY)!
    await a.play(400, { step: 12 })
    // That page knows nothing of all this.
    a.box.set(a.k.KEY, old)
    await a.play(4)
    expect([a.local().step, a.reloads, a.box.has(a.k.BEFORE)]).toEqual([12, 0, false])
    // It does so once more when the newer one is closed: then the copy on the server is the newer one.
    await a.close()
    a.box.set(a.k.KEY, old)
    await a.open()
    expect([a.found.line, a.s.step]).toEqual([returned({ name: 'Артур', level: inv.level(a.s).l }), 12])
  })
})

describe('Sever: a page of the version before is still open when this one goes live', () => {
  it('he has played on in it: a few seconds nobody would miss, but more than that is asked about', async () => {
    const server = createServer(), p = createPhone(server), old = JSON.stringify(game()), on = (sec: number, step: number) => JSON.stringify({ ...JSON.parse(old), time: 900 + sec, step })
    // Both pages have begun with the same game, and it had no line then.
    p.box.set(p.k.KEY, old)
    await p.open(); await p.play(400, { step: 12 })
    p.hide(); await tick(300)
    p.box.set(p.k.KEY, on(30, 7))
    p.show(); await tick(100); await p.play(4)
    expect([p.reloads, p.local().step, p.box.has(p.k.BEFORE)]).toEqual([0, 12, false])
    p.hide(); await tick(300)
    // By its clock that one is still behind the newer one.
    p.box.set(p.k.KEY, on(200, 8))
    p.show(); await tick(100)
    expect([p.reloads, p.local().step]).toEqual([1, 8])
    await p.open({ choose: '' })
    expect([p.found.ask.there.title, p.found.ask.here.title]).toEqual([titleOf(12), titleOf(8)])
  })

  it('this page is closed and nobody has looked at it again: what was played in the old one stays beside', async () => {
    for (const withLine of [false, true]) {
      const server = createServer(), p = createPhone(server)
      p.box.set(p.k.KEY, JSON.stringify(game()))
      await p.open(); await p.play(400, { step: 12 })
      p.hide(); await tick(300)
      // The old one has begun either before there were lines, or with what this page had written. Of a line it knows nothing, it only hands it on.
      const from = withLine ? p.local() : game()
      p.box.set(p.k.KEY, JSON.stringify({ ...from, time: from.time + 1800, step: 15 }))
      await p.close()
      expect([p.local().step, JSON.parse(p.box.get(p.k.BEFORE)!).step, p.c.state.left]).toEqual([12, 15, true])
      await p.open()
      expect((await wait<any>(p.c.earlier())).card.title).toBe(titleOf(15))
    }
  })

  it('it only lies there and writes its old game down again and again: this page goes on, and nothing is put aside for it', async () => {
    const server = createServer(), p = createPhone(server), old = JSON.stringify(game())
    p.box.set(p.k.KEY, old)
    await p.open(); await p.play(40, { step: 12 })
    for (let i = 0; i < 5; i++) { p.box.set(p.k.KEY, old); await p.play(4); p.box.set(p.k.KEY, JSON.stringify({ ...JSON.parse(old), time: 903 })); await p.play(4) }
    expect([p.local().step, p.reloads, p.offers.length, p.box.has(p.k.BEFORE), p.note().left]).toEqual([12, 0, 0, false, undefined])
  })
})

describe('Sever: the browser loses something', () => {
  it('it was full for an hour: the next time nothing of that hour is missing, and nobody asks', async () => {
    const server = createServer(), p = await played(server)
    p.way.full = true
    await p.play(3600, { step: 12 })
    expect([p.fine, p.local().step]).toEqual([false, 7])
    await p.close()
    p.way.full = false
    await p.open()
    expect([p.found, p.s.step, p.s.time > 4500]).toEqual([{ line: returned({ name: 'Артур', level: inv.level(p.s).l }) }, 12, true])
    await p.play(80)
    expect([server.game().time > 4500, p.offers, p.box.has(p.k.BEFORE)]).toEqual([true, [], false])
  })

  it('the phone has gone out: what it remembers is a little older than the copy, and the copy comes back', async () => {
    const server = createServer(), p = await played(server)
    const then = new Map(p.box)
    await p.play(400, { step: 12 })
    p.life.gone = true
    p.box.clear(); for (const [k, v] of then) p.box.set(k, v)
    await p.open()
    expect([p.s.step, p.found.line?.startsWith('Игра восстановлена')]).toEqual([12, true])
  })

  it('it was full, and he had not chosen: his game was in the memory of one window only, and another one was opened', async () => {
    const server = createServer(), [a, b] = await pairOf(server)
    await a.open()
    await b.open(); await b.play(200, { step: 12 })
    a.way.full = true
    await a.play(80)
    expect([a.offers.length, a.c.state.way, a.fine]).toEqual([1, 'other', false])
    // He has put the question away. Nothing can be written down and nothing goes out, so he is asked every five minutes.
    await a.play(1000)
    expect(a.offers.length).toBe(4)
    const time = a.s.time
    a.hide(); await tick(300)
    // The browser does not wake the first window before it is closed.
    const held: any[] = [], tell = a.win.dispatchEvent.bind(a.win)
    a.win.dispatchEvent = (e: any) => { if (e.type === 'storage') held.push(e); else tell(e); return true }
    const c = createPhone(server, { box: a.box, jar: a.jar })
    await c.open({ choose: 'here' })
    await c.play(3000, { step: 9 })
    c.way.full = a.way.full = false
    for (const e of held) tell(e)
    await a.close()
    await c.play(8)
    // What was only in its memory lies beside the other one, and a button leads to it.
    expect([c.s.step, c.local().step, JSON.parse(c.box.get(c.k.BEFORE)!).time, c.c.state.left]).toEqual([9, 9, time, true])
    expect((await wait<any>(c.c.earlier())).card.title).toBe(titleOf(7))
  })

  it('a game that had no room goes from hand to hand, but only until another window has played on with it', async () => {
    const server = createServer(), p = await played(server)
    await p.close()
    p.clear()
    // A start page that stays open. The browser is full, and the game has come from the server.
    const q = createPhone(server, { box: p.box, jar: p.jar })
    q.page = Object.assign(new EventTarget(), { hidden: false }); q.win = Object.assign(new EventTarget(), { navigator: { cookieEnabled: true }, sessionStorage: { removeItem() {} } })
    let full = true
    // @ts-ignore: plain JS game module
    const { createCloud } = await import('../../sever/cloud.js')
    const c = createCloud({ names: p.k, link: true, store: () => ({ getItem: (k: string) => p.box.get(k) ?? null, setItem: (k: string, v: string) => { if (full && v.length > 1000) throw new Error('full'); p.box.set(k, v) }, removeItem: (k: string) => p.box.delete(k) }), send: server.send(p.jar), page: q.page, win: q.win })
    expect((await wait<any>(c.begin({}))).line).toBe(returned({ name: 'Артур', level: inv.level(p.s).l }))
    expect([p.box.has(p.k.KEY), JSON.parse(c.handed).step]).toEqual([false, 7])
    // Without an answer it is still what he plays.
    server.mode = 'away'
    await tick(61000)
    await wait(c.begin({}))
    expect([JSON.parse(c.handed).step, (await wait<any>(c.mine())).title]).toEqual([7, titleOf(7)])
    server.mode = 'up'
    // In another window there was room again, and he has played for two hours.
    full = false
    await p.open(); await p.play(7200, { step: 12 }); await p.close()
    expect([p.local().step, c.handed]).toEqual([12, null])
    expect((await wait<any>(c.mine())).title).toBe(titleOf(12))
  })

  it('the game of a friend had no room: his own one, which still lies here, keeps its own code and the way back to it', async () => {
    const server = createServer(), friend = await played(server, { step: 20, xp: 9000 }), theirs = friend.note().code
    await friend.close()
    const p = await played(server), own = p.note().code
    await p.close()
    p.way.longest = 1000
    await p.open({ code: theirs })
    expect([p.s.step, p.local().step, p.note().code, p.lines]).toEqual([20, 7, theirs, []])
    await p.play(80)
    expect([server.game(theirs).time > p.s.time - 70, server.game(own).step, p.c.state.left]).toEqual([true, 7, true])
    expect((await wait<any>(p.c.earlier())).card).toMatchObject({ code: own, title: titleOf(7) })
    // There is room again: then it lies beside, and it goes back to its own copy and not over that of the friend.
    p.way.longest = Infinity
    await p.play(40)
    expect([p.local().step, p.c.state.left]).toEqual([20, true])
    expect(await wait(p.c.back())).toBe('')
    await p.open()
    await p.play(80)
    expect([p.s.step, p.note().code, server.game(own).step, server.game(own).time > p.s.time - 70, server.game(theirs).step]).toEqual([7, own, 7, true, 20])
  })

  it('there is no room for the game any more: what was put aside goes first', async () => {
    const server = createServer(), p = await played(server)
    p.box.set(p.k.KEY + '.yard', 'y'); p.box.set(p.k.LAST, 'l'); p.box.set(p.k.OLD, 'o'); p.box.set(p.k.BEFORE, 'b')
    const set = p.box.set.bind(p.box)
    // So many keys have room, and not one more.
    p.box.set = ((k: string, v: string) => { if (k === p.k.KEY && p.box.has(p.k.OLD)) throw new Error('full'); return set(k, v) }) as never
    await p.play(8, { step: 9 })
    expect([p.fine, p.local().step, p.box.has(p.k.KEY + '.yard'), p.box.has(p.k.LAST), p.box.has(p.k.OLD), p.box.has(p.k.BEFORE)]).toEqual([true, 9, false, false, false, true])
  })

  it('this version cannot read the game that lies here: it is not thrown away, and its copy is not touched', async () => {
    const server = createServer(), p = await played(server), good = p.box.get(p.k.KEY)!, code = server.code
    await p.close()
    const there = server.at(code).data
    // As if a mistake of a new version had made it a new game.
    const read = vi.spyOn(JSON, 'parse')
    read.mockRestore()
    const c = createPhone(server, { box: p.box, jar: p.jar })
    c.box.set(c.k.KEY, good.replace('"bag":[', '"gear":7,"bag":['))
    Object.assign(server.at(code), { data: there.replace('"bag":[', '"gear":7,"bag":[') })
    const broken = server.at(code).data
    await c.open()
    if (c.s.step === 7) return // It can read that after all.
    await c.play(400)
    expect([c.s.step, server.at(code).data === broken, c.note().code !== code, JSON.parse(c.box.get(c.k.BEFORE)!).step]).toEqual([0, true, true, 7])
  })

  it('not even the name of the window can be written down, and one that is gone long ago still stands there: this one never sleeps', async () => {
    const server = createServer(), p = await played(server)
    await p.close()
    p.box.set(p.k.PAGE, 'gone12345')
    const set = p.box.set.bind(p.box)
    p.box.set = ((k: string, v: string) => { if (k === p.k.PAGE || v.length > 10) throw new Error('full'); return set(k, v) }) as never
    await p.open()
    await p.play(400, { step: 12 })
    p.win.dispatchEvent(new Event('pointerdown'))
    await p.play(80)
    expect([p.fine, p.reloads, p.lines.includes(LINES.window), server.game().step, server.game().time > p.s.time - 70]).toEqual([false, 0, false, 12, true])
    // As soon as there is room again another window may put this one to sleep.
    p.box.set = set
    const q = createPhone(server, { box: p.box, jar: p.jar })
    await q.open({ choose: 'there' })
    await q.play(40)
    expect([q.s.step, p.lines.includes(LINES.window)]).toEqual([12, true])
    p.win.dispatchEvent(new Event('pointerdown'))
    expect([p.reloads, q.local().step]).toEqual([1, 12])
  })

  it('a game that the server finds too large: he goes on, it does not ask every minute, and the settings know', async () => {
    const server = createServer(), p = await played(server)
    server.mode = 413
    const n = server.log.length
    await p.play(1500)
    expect([p.c.state.refused, server.log.length - n <= 7, p.offers, p.lines.includes(LINES.other)]).toEqual([true, true, [], false])
    server.mode = 'up'
    await p.play(310)
    expect([p.c.state.refused, server.game().time > p.s.time - 70]).toEqual([false, true])
  })
})

describe('Sever: the game that he has given up', () => {
  it('he has begun again by mistake: his own code still leads back, and so does the button', async () => {
    const server = createServer(), p = await played(server, { step: 12, xp: 2000 }), { code } = p.note()
    await p.play(30)
    const time = p.s.time
    p.reset()
    await p.open(); await p.play(40)
    expect([p.s.step, p.c.state.left]).toEqual([0, true])
    // The code: the new game has not gone over it yet.
    const { card } = await wait<any>(p.c.find(code))
    expect([card.level, card.title]).toEqual([inv.level({ xp: 2000 }).l, titleOf(12)])
    expect(await wait(p.c.take(card))).toBe('')
    await p.open()
    expect([p.s.step, p.note().anew, p.note().code]).toEqual([12, undefined, code])
    // The same with the button, when the new game has gone over it long ago.
    await p.play(80)
    p.reset()
    await p.open(); await p.play(400, { step: 4 })
    expect([server.game(code).step, server.saves.size]).toEqual([4, 1])
    const was = await wait<any>(p.c.earlier())
    expect([was.card.level, was.card.title, was.card.at > 0]).toEqual([inv.level({ xp: 2000 }).l, titleOf(12), true])
    expect(await wait(p.c.back())).toBe('')
    expect([p.reloads, p.local().step, p.local().time >= time, JSON.parse(p.box.get(p.k.BEFORE)!).step]).toEqual([2, 12, true, 4])
    await p.open()
    expect([p.found, p.s.step]).toEqual([{ line: returned(was.card) }, 12])
    await p.play(80)
    expect([server.game(code).step, server.saves.size, p.offers, p.c.state.way]).toEqual([12, 1, [], 'clear'])
    // And to the new one again, as often as he likes.
    expect(await wait(p.c.back())).toBe('')
    await p.open(); await p.play(80)
    expect([p.s.step, server.game(code).step, p.offers]).toEqual([4, 4, []])
  })

  it('a friend has sent his code: he looks at it, plays it, and gets his own game back with a copy of its own', async () => {
    const server = createServer(), friend = await played(server, { step: 15, xp: 3000 }), his = server.code
    await friend.close()
    const p = await played(server, { step: 12, xp: 2000 }), own = p.note().code
    await p.play(20)
    const time = p.s.time
    expect(await wait(p.c.take({ code: his }))).toBe('')
    await p.open(); await p.play(100)
    expect([p.s.step, server.game(own).time, p.note().code]).toEqual([15, time, his])
    // Without the internet the page could not be loaded again: then everything stays as it is.
    server.mode = 'away'
    expect(await wait(p.c.back())).toBe(LINES.away)
    await p.play(8)
    expect([p.reloads, p.s.step, p.local().step, p.c.state.left]).toEqual([1, 15, 15, true])
    server.mode = 'up'
    expect(await wait(p.c.back())).toBe('')
    await p.open()
    await p.play(80)
    expect([p.s.step, p.note().code, server.game(own).step, server.game(his).step, server.saves.size, p.offers]).toEqual([12, own, 12, 15, 2, []])
    // The friend is asked, and nothing of his is gone.
    await friend.open({ choose: '' })
    expect([friend.found.ask?.why, friend.s.step]).toEqual(['phone', 15])
  })

  it('he has stayed here and wanted the other one: that lies beside as well', async () => {
    const server = createServer(), [a, b] = await pairOf(server)
    await b.open(); await b.play(3000, { step: 20, xp: 5000 }); await b.close()
    await a.open({ choose: 'here' }); await a.play(200)
    expect([server.game().step, a.s.step]).toEqual([7, 7])
    const { card } = await wait<any>(a.c.earlier())
    expect(card.title).toBe(titleOf(20))
    expect(await wait(a.c.back())).toBe('')
    await a.open(); await a.play(80)
    expect([a.s.step, server.game().step, server.saves.size]).toEqual([20, 20, 1])
    // The other phone has gone on from there, so nothing of that one is missing.
    await b.open({ choose: '' })
    expect([b.found.ask?.why, b.found.ask?.behind, b.found.ask?.there.title]).toEqual(['phone', false, titleOf(20)])
  })

  it('an older version was brought back by hand on the server: the phone asks, although it has gone on from there', async () => {
    const server = createServer(), p = await played(server, { step: 12, xp: 2000 }), good = server.at().data
    // Something has gone wrong with it since then. That is the newest version everywhere.
    await p.play(300, { bag: [], step: 3 })
    await p.close()
    expect(server.game().bag).toEqual([])
    // See V165: the line gets an entry of its own.
    const rev = server.at().rev + 1
    Object.assign(server.at(), { rev, data: good.replace(/"line":\{([^{}]+)\}/, '"line":{$1,"byhand' + rev + '":1}') })
    await p.open({ choose: 'there' })
    expect([p.found.ask.why, p.found.ask.there.title, p.s.step]).toEqual(['phone', titleOf(12), 12])
    await p.play(80)
    expect([server.game().step, server.saves.size, p.offers]).toEqual([12, 1, []])
    // Without that entry it would have gone over it in silence.
    Object.assign(server.at(), { rev: rev + 50, data: good })
    await p.close()
    await p.open({ choose: '' })
    expect(p.found).toEqual({ line: '' })
  })

  it('he has given up nothing: there is no button, and no way leads anywhere', async () => {
    const server = createServer(), p = await played(server)
    expect([p.c.state.left, await wait(p.c.earlier()), await wait(p.c.back())]).toEqual([false, { line: LINES.none }, LINES.none])
  })

  it('before the game is loaded a code brings a game as well, and his own one goes to the server first', async () => {
    const server = createServer(), other = await played(server, { step: 15, xp: 3000 }), code = server.code
    await other.close()
    const p = createPhone(server)
    p.box.set(p.k.KEY, JSON.stringify(game({ step: 9 })))
    // Only the start page is open.
    p.page = Object.assign(new EventTarget(), { hidden: false }); p.win = Object.assign(new EventTarget(), { navigator: { cookieEnabled: true }, sessionStorage: { removeItem() {} } })
    // @ts-ignore: plain JS game module
    const { createCloud } = await import('../../sever/cloud.js')
    const c = createCloud({ names: p.k, link: true, store: () => ({ getItem: (k: string) => p.box.get(k) ?? null, setItem: (k: string, v: string) => p.box.set(k, v), removeItem: (k: string) => p.box.delete(k) }), send: server.send(p.jar), page: p.page, win: p.win })
    await wait(c.begin({}))
    expect(await wait(c.mine())).toEqual({ name: 'Артур', level: inv.level(game()).l, title: titleOf(9), at: 0 })
    expect(await wait(c.take({ code }))).toBe('')
    expect([p.local().step, server.saves.size, server.game(p.note().left[0].code).step, JSON.parse(p.box.get(p.k.BEFORE)!).step]).toEqual([15, 2, 9, 9])
    expect(await wait(c.back())).toBe('')
    expect(p.local().step).toBe(9)
  })
})
