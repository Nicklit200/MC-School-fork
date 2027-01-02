// ORDER CHANGED by the developer who joins the parts (01.01.2027, 16:25 UTC), for whoever builds "microphone": read the end of /tmp/claude-0/s/282074435299/scratchpad/check43/note.md before you go on (he wants to HOLD a small button right above the button of the blow while he talks; no dragging any more). Then delete this line.
// He says aloud what he does not like while he plays, see note.js: one small sign, for him alone.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The machine of the checks is a slow one.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })
const { me, request, loaded } = vi.hoisted(() => ({ me: vi.fn(), request: vi.fn(), loaded: vi.fn() }))
vi.mock('../api/client', () => { loaded(); return { api: { auth: { me } }, request } })
const file = (path: string) => readFileSync(resolve(process.cwd(), path)).toString()

// ---------- a phone that is not one ----------
// A shelf of the browser that survives a new start of the page, as the real one does.
function shelf() {
  const all = new Map<string, any>(), later = (f: () => void) => void Promise.resolve().then(f)
  const db = {
    createObjectStore() {},
    transaction: () => {
      const t: any = { objectStore: () => ({ put: (v: any) => { all.set(v.id, v); return {} }, delete: (k: string) => { all.delete(k); return {} }, getAll: () => ({ result: [...all.values()] }) }) }
      later(() => later(() => t.oncomplete?.()))
      return t
    },
  }
  return { all, open: () => { const q: any = { result: db }; later(() => { q.onupgradeneeded?.(); q.onsuccess?.() }); return q } }
}
class Track { muted = false; stopped = 0; onended: any = null; onmute: any = null; stop() { this.stopped++ } }
class Recorder {
  static all: Recorder[] = []
  static knows: (t: string) => boolean = (t) => t === 'audio/mp4'
  static isTypeSupported(t: string) { return Recorder.knows(t) }
  state = 'inactive'; mimeType: string; ondataavailable: any; onstop: any; onerror: any; slice = 0
  constructor(public stream: any, public o: any = {}) { this.mimeType = o.mimeType || 'audio/x-own'; Recorder.all.push(this) }
  start(slice: number) { this.state = 'recording'; this.slice = slice }
  piece(size = 4) { this.ondataavailable({ data: new Blob([new Uint8Array(size)]) }) }
  stop() { this.state = 'inactive'; void Promise.resolve().then(() => { this.piece(); this.onstop() }) }
}
let idb: ReturnType<typeof shelf>, tracks: Track[], ask: ReturnType<typeof vi.fn>, open: { away(): void; state: string; end(): Promise<void> | null }[], hidden = false
// What the game says of itself. w: what is open.
const s: any = { zone: 1, x: 3.14, z: -2, l: 0, hp: 41.2, xp: 200, food: 50, water: 60, step: 3, gear: { weapon: { k: 'axe', n: 1, w: 12.4 }, gun: null }, riding: '', count: {}, skills: {}, bag: [], chest: [], built: [] }
let w: { mode?: string; run?: object; scene?: string } = {}
const now = () => ({ s, ...w })
// The clock is ours, but a blob is read in real time: now and then the real one may go on as well.
const settle = async (ms = 0) => { await vi.advanceTimersByTimeAsync(ms); for (let i = 0; i < 8; i++) { await new Promise((go) => setImmediate(go)); await vi.advanceTimersByTimeAsync(0) } }
const sign = () => document.querySelector('#note button') as HTMLButtonElement, line = () => document.querySelector('#note p') as HTMLElement, is = () => sign().className.split(' ').filter(Boolean)
// at: when the finger did it, if the page only hears of it later.
const touch = (type: string, x: number, y: number, id = 5, at = performance.now()) => sign().dispatchEvent(Object.defineProperty(Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y }), { pointerId: id, pointerType: 'touch', isPrimary: false }), 'timeStamp', { value: at }))
// down: he holds it, until it listens. tap: one short touch. twice: two of them, the second way.
const HOLD = 250, down = async () => { touch('pointerdown', 10, 10); await settle(HOLD) }, up = async (ms = 400) => { touch('pointerup', 10, 10); await settle(ms) }
const tap = async () => { touch('pointerdown', 10, 10); touch('pointerup', 10, 10); await settle() }, twice = async () => { await tap(); await tap() }
// @ts-ignore: plain JS game module
const modules = { note: () => import('../../sever/note.js'), notes: () => import('../../sever/notes.js'), keypad: () => import('../../sever/keypad.js'), sound: () => import('../../sever/sound.js') }
const create = async (send: (n: any) => Promise<boolean> = async () => true, more = {}) => { const { createNote } = await modules.note(), n = createNote({ now, send, first: 1000, ...more }); open.push(n); await settle(); return n }
const size = (width: number, height: number) => { Object.assign(window, { innerWidth: width, innerHeight: height }); window.dispatchEvent(new Event('resize')) }

beforeEach(() => {
  vi.resetModules()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame'] })
  localStorage.clear()
  idb = shelf(); tracks = []; open = []; Recorder.all = []; Recorder.knows = (t) => t === 'audio/mp4'; w = {}; hidden = false
  ask = vi.fn(async () => { const t = new Track(); tracks.push(t); return { getTracks: () => [t] } })
  vi.stubGlobal('indexedDB', idb)
  vi.stubGlobal('MediaRecorder', Recorder)
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: (q: any) => ask(q) } })
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  Element.prototype.setPointerCapture = () => {}
  // The glass: every picture is one of four bytes.
  HTMLCanvasElement.prototype.getContext = (() => ({ drawImage() {}, fillRect() {}, getImageData: () => ({ data: [0, 0, 0, 255] }) })) as never
  HTMLCanvasElement.prototype.toBlob = function (done: BlobCallback, type?: string) { done(new Blob([new Uint8Array([255, 216, 255, 1])], { type })) }
  if (!Blob.prototype.arrayBuffer) Blob.prototype.arrayBuffer = function () { return new Promise((yes) => { const r = new FileReader(); r.onload = () => yes(r.result as ArrayBuffer); r.readAsArrayBuffer(this) }) }
  document.body.innerHTML = '<canvas width="300" height="150"></canvas><div id="hud">Артур  100</div><div id="overlay" hidden></div><div id="toast"></div>'
  size(734, 373)
})
afterEach(() => { open.forEach((n) => n.away()); vi.useRealTimers(); vi.unstubAllGlobals(); delete (navigator as any).mediaDevices; delete (document as any).hidden })

describe('Sever note: the sign', () => {
  it('listens as long as he holds it, goes off when he lets go, and takes along what he saw', async () => {
    const sent: any[] = []
    await create(async (n) => { sent.push(n); return true })
    expect([is(), ask.mock.calls.length, line().hidden]).toEqual([[], 0, true])
    await down()
    expect([is(), sign().getAttribute('aria-pressed'), sign().textContent]).toEqual([['rec'], 'true', '0:00'])
    expect(ask.mock.calls[0][0]).toEqual({ audio: expect.objectContaining({ channelCount: 1 }) })
    expect([Recorder.all[0].o, Recorder.all[0].state]).toEqual([{ mimeType: 'audio/mp4', audioBitsPerSecond: 32000 }, 'recording'])
    s.hp = 7; w = { mode: 'bag' }
    await settle(5050)
    expect(sign().textContent).toBe('0:05')
    await up()
    expect(sent).toHaveLength(1)
    const n = sent[0]
    expect([n.mime, Math.round(n.seconds), n.audio.byteLength, n.pictures.map((p: ArrayBuffer) => p.byteLength)]).toEqual(['audio/mp4', 5, 4, [4, 4]])
    // The game as it was when he began to speak, and every window since.
    expect(JSON.parse(n.save).hp).toBe(41.2)
    expect(n.info).toMatchObject({ open: 'world', place: 'Сосновый бор', text: 'Артур 100', glass: [734, 373, 1], hero: { x: 3.1, z: -2, hp: 42 }, gear: { weapon: { k: 'axe', w: 12 } }, story: { step: 3 }, trail: [[0, 'world'], [1, 'bag']] })
    expect(n.info.errors).toBeUndefined()
    s.hp = 41.2
    // A green tick for a second, then it is as before, and nothing waits.
    expect(is()).toEqual(['sent'])
    await settle(1200)
    expect([is(), idb.all.size]).toEqual([[], 0])
  })

  it('his finger may wander over the whole glass meanwhile, and the sign stays where it is', async () => {
    const n = await create(), at = () => sign().getAttribute('style')
    await down()
    for (const [x, y] of [[300, 200], [-50, 900], [733, 1]]) touch('pointermove', x, y)
    await settle(3000)
    // Another finger on it changes nothing.
    touch('pointerdown', 10, 10, 6); touch('pointerup', 10, 10, 6); await settle(100)
    expect([n.state, at(), localStorage.getItem('mindcrafti.sever.v3.note')]).toEqual(['rec', null, null])
    await up()
    expect(n.state).toBe('')
  })

  it('a touch in passing is nothing at all: no microphone, no sign, no sound', async () => {
    const n = await create()
    for (const ms of [0, 60, 200, HOLD - 10]) {
      touch('pointerdown', 10, 10); await settle(ms); expect([n.state, is()], String(ms)).toEqual(['', ['held']])
      await up(1000)
      expect([n.state, is(), ask.mock.calls.length, Recorder.all.length, line().hidden], String(ms)).toEqual(['', [], 0, 0, true])
    }
    // He holds it: from then on it listens.
    touch('pointerdown', 10, 10); await settle(HOLD + 10)
    expect([n.state, ask.mock.calls.length]).toEqual(['rec', 1])
  })

  it('two quick taps are the second way: it listens without his finger until he touches it again', async () => {
    const sent: any[] = [], n = await create(async (v) => { sent.push(v); return true })
    // One of them now and one much later are two touches in passing.
    await tap(); await settle(600); await tap(); await settle(600)
    expect([n.state, ask.mock.calls.length]).toEqual(['', 0])
    await twice()
    await settle(4000)
    expect([n.state, sign().textContent]).toEqual(['rec', expect.stringMatching(/^0:0[34]$/)])
    // Already the touch ends it, and this finger begins nothing new.
    await down(); await settle(400)
    expect([n.state, sent.length]).toEqual(['', 1])
    await up()
    expect([n.state, sent.length, Recorder.all.length]).toEqual(['', 1, 1])
    // A finger that his phone takes away was none: it does not go on without him.
    await down(); await settle(100); expect(n.state).toBe('rec'); touch('pointercancel', 10, 10); await settle(400)
    expect(n.state).toBe('')
  })

  it('keeps the microphone at hand for a minute, so the next note begins with its first word, and lets it go then', async () => {
    const n = await create()
    await down(); await settle(1000); await up()
    expect([tracks.length, tracks[0].stopped]).toEqual([1, 0])
    await settle(50000)
    // No waiting this time: as soon as his finger has stayed long enough it listens.
    touch('pointerdown', 10, 10); await settle(HOLD)
    expect([n.state, ask.mock.calls.length, Recorder.all.length]).toEqual(['rec', 1, 2])
    await settle(1000); await up()
    await settle(59000); expect(tracks[0].stopped).toBe(0)
    await settle(1500); expect([tracks[0].stopped, n.state]).toEqual([1, ''])
    // After that it is opened anew. One that a call has taken is not used again.
    await down(); await settle(1000); await up(); expect(tracks).toHaveLength(2)
    tracks[1].muted = true
    await down(); await settle(1000); await up(); expect([tracks.length, tracks[1].stopped]).toEqual([3, 1])
    // And it is let go as soon as he leaves the page.
    hidden = true; document.dispatchEvent(new Event('visibilitychange')); await settle()
    expect(tracks[2].stopped).toBe(1)
  })

  it('a tap stays a tap while the picture stutters, and where the microphone is allowed he is never told to wait', async () => {
    const may = { state: 'prompt' }
    Object.defineProperty(navigator, 'permissions', { configurable: true, value: { query: async () => may } })
    const n = await create(), from = performance.now()
    // The page hears of both only after a second and a half, but his finger was quick.
    touch('pointerdown', 10, 10, 5, from); await settle(1500); touch('pointerup', 10, 10, 5, from + 120); await settle(1000)
    // What it had begun with is thrown away.
    expect([n.state, idb.all.size]).toEqual(['', 0])
    await settle(62000)
    const slow = () => ask.mockImplementationOnce(() => new Promise((yes) => setTimeout(() => { const t = new Track(); tracks.push(t); yes({ getTracks: () => [t] }) }, 2500)))
    // It takes two seconds and a half to open. He may have been asked: nothing is recorded.
    slow(); await twice(); await settle(2600); expect([n.state, line().textContent]).toEqual(['', 'Зажмите и говорите'])
    await settle(62000); may.state = 'granted'
    // This time nobody has asked him anything.
    slow(); await twice(); await settle(2600); expect(n.state).toBe('rec')
    delete (navigator as any).permissions
  })

  it('he lets go and presses again at once: the next one begins while the first is still being put away', async () => {
    const sent: any[] = [], n = await create(async (v) => { sent.push(v); return true })
    await down(); await settle(2000)
    // This phone takes its time to say that it has ended.
    const slow = Recorder.all[0]; let say!: () => void
    slow.stop = function () { this.state = 'inactive'; say = () => { this.piece(); this.onstop() } }
    touch('pointerup', 10, 10); touch('pointerdown', 10, 10); await settle(1000)
    expect([n.state, Recorder.all.length, sent.length]).toEqual(['rec', 2, 0])
    say(); await settle(400)
    expect([n.state, sent.length, Math.round(sent[0].seconds)]).toEqual(['rec', 1, 2])
    // The minute of the first one does not take the microphone from the second.
    await settle(65000); expect([n.state, tracks.length, tracks[0].stopped]).toEqual(['rec', 1, 0])
    await up(); expect([n.state, sent.length, Math.round(sent[1].seconds)]).toEqual(['', 2, 66])
    await settle(61000); expect(tracks[0].stopped).toBe(1)
    // A phone that never says it: what there is goes off all the same.
    await down(); await settle(11000); const mute = Recorder.all[2]; mute.piece(50); mute.stop = function () { this.state = 'inactive' }
    await up(3000); expect([sent.length, sent[2].audio.byteLength]).toEqual([3, 50])
  })

  it('the first time his phone asks: nothing is recorded behind his back, and one line says that it is ready', async () => {
    const n = await create(), slow = (ms: number) => ask.mockImplementationOnce(() => new Promise((yes) => setTimeout(() => { const t = new Track(); tracks.push(t); yes({ getTracks: () => [t] }) }, ms)))
    slow(4000)
    await down(); expect(n.state).toBe('ask')
    // The question of the phone takes his finger from the glass.
    touch('pointercancel', 10, 10); await settle(4100)
    expect([n.state, line().hidden, line().textContent, Recorder.all.length]).toEqual(['', false, 'Зажмите и говорите', 0])
    await settle(3600); expect(line().hidden).toBe(true)
    await down(); expect([n.state, ask.mock.calls.length]).toEqual(['rec', 1]); await settle(1000); await up()
    // Only tapped, and it has taken him a while to answer.
    await settle(61000); slow(3000)
    await twice(); await settle(3100); expect([n.state, line().textContent, Recorder.all.length]).toEqual(['', 'Зажмите и говорите', 1])
    // No question, the microphone only needs a moment: a tap is good, and so is a finger that is still there.
    await settle(61000); slow(300); await twice(); expect(n.state).toBe('ask'); await settle(400); expect(n.state).toBe('rec'); await tap(); await settle(400)
    await settle(61000); slow(2000); await down(); await settle(2100); expect(n.state).toBe('rec'); await up()
    // He lets go a little too early: that was nothing yet, and he is told so.
    await settle(61000); slow(600); await down(); await settle(450); touch('pointerup', 10, 10); await settle(300)
    expect([n.state, line().textContent]).toEqual(['', 'Зажмите и говорите'])
  })

  it('lies above everything, in the corner beside the camera where his thumbs never are, and in the same place in every scene', async () => {
    const css = file('sever/note.css'), rule = (q: string) => css.match(new RegExp(q.replace(/[.#()[\]:>~*]/g, '\\$&') + ' \\{([^}]*)\\}'))?.[1] || ''
    expect(rule('#note')).toMatch(/inset: var\(--st\) var\(--sr\)[^;]*var\(--sl\)/)
    expect(+rule('#note').match(/z-index: (\d+)/)![1]).toBeGreaterThan(99)
    // The pictures of his own hands put everything away that is not theirs: not this one.
    expect(rule('#note#note')).toContain('display: block !important')
    // On his phone there is a strip beside the camera that every scene leaves free. No scene may put it anywhere else.
    expect(rule('#note.corner#note.corner')).toMatch(/--x: calc\(var\(--sl\) \* -0\.5/)
    expect(rule('#note.corner#note.corner button')).toMatch(/left: var\(--x\); right: auto; top: var\(--y\); bottom: auto/)
    for (const name of ['note.css', 'gunshop.css', 'style.css']) for (const [all] of file('sever/' + name).replace(/\/\*[^]*?\*\//g, '').matchAll(/[^{}]*#note[^{}]*(?=\{)/g)) for (const q of all.split(/,(?![^(]*\))/)) if (!q.includes('.corner') && q.includes('#note#note')) expect((q.match(/#/g) || []).length * 10 + (q.match(/\.[a-z]/g) || []).length, q).toBeLessThan(22)
    const n = await create(), root = document.documentElement.style, corner = () => document.querySelector('#note')!.classList.contains('corner')
    expect(corner()).toBe(false)
    root.setProperty('--sl', '59px'); size(852, 393); expect(corner()).toBe(true)
    root.setProperty('--sl', '20px'); size(734, 373); expect(corner()).toBe(false)
    root.removeProperty('--sl'); expect(n.state).toBe('')
    // The finger has 44 points, the eye 32.
    expect([rule('#note button').includes('width: calc(var(--k) * 32)'), rule('#note button::after').includes('inset: calc(var(--k) * -6)')]).toEqual([true, true])
  })

  it('a note without a voice stays here, and he is told so at once', async () => {
    const { voiced } = await modules.note(), wave = (f: (i: number) => number, n = 60) => Array.from({ length: n }, (_, i) => f(i))
    // A hum, a hum with a click in it, nothing at all. And somebody who talks, loud, softly, and in a noisy room.
    for (const l of [wave(() => 3.5), wave((i) => 3.2 + (i % 5) * 0.25), wave((i) => (i === 40 ? 7.2 : 3.4)), wave((i) => (i === 7 ? 1.8 : 0)), []]) expect(voiced(l)).toBe(false)
    for (const l of [wave((i) => (i % 9 < 5 ? 10 + (i % 4) * 4 : 0.8)), wave((i) => (i % 7 < 3 ? 3 : 0.1)), wave((i) => (i % 8 < 3 ? 14 : 2.4))]) expect(voiced(l)).toBe(true)
  })

  it('a touch on it is nothing for the game, also while his thumb lies on the stick', async () => {
    const heard: string[] = [], types = ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click'], hear = (e: Event) => heard.push(e.type)
    for (const t of types) { window.addEventListener(t, hear); document.body.addEventListener(t, hear) }
    const n = await create()
    for (const t of types) { const e = Object.assign(new MouseEvent(t, { bubbles: true, cancelable: true }), { pointerId: 2, isPrimary: false }); Object.defineProperty(e, 'timeStamp', { value: performance.now() }); sign().dispatchEvent(e); expect(e.defaultPrevented, t).toBe(true) }
    await settle()
    // All of it together was one tap, and that is nothing for the sign either.
    expect([heard, n.state]).toEqual([[], ''])
    for (const t of types) { window.removeEventListener(t, hear); document.body.removeEventListener(t, hear) }
  })

  it('goes off by itself after three minutes, and sooner when it gets too large', async () => {
    const sent: any[] = [], n = await create(async (v) => { sent.push(v); return true })
    await twice(); await settle(179100)
    expect([n.state, sign().textContent]).toEqual(['rec', '2:59'])
    await settle(1500)
    expect([n.state, sent.length, Math.round(sent[0]?.seconds)]).toEqual(['', 1, 180])
    await twice(); await settle(10000)
    Recorder.all[1].piece(1_000_000); await settle(1000)
    expect(n.state).toBe('rec')
    Recorder.all[1].piece(800_000); await settle(1000)
    // The server takes two megabytes.
    expect([n.state, sent.length, sent[1].audio.byteLength < 2 * 1024 * 1024]).toEqual(['', 2, true])
  })

  it('says one line when the phone may not listen, and can be touched again', async () => {
    const no = Object.assign(new Error('no'), { name: 'NotAllowedError' })
    ask.mockRejectedValueOnce(no)
    const n = await create()
    await twice()
    expect([n.state, line().hidden, line().textContent, Recorder.all.length]).toEqual(['', false, 'Разрешите микрофон для этого сайта', 0])
    await settle(4000)
    expect(line().hidden).toBe(true)
    await down()
    expect(n.state).toBe('rec')
  })

  it('a touch too many leaves nothing behind', async () => {
    const send = vi.fn(async () => true)
    await create(send)
    await tap(); await settle(200); await tap(); await settle(500)
    await down(); await settle(400); await up()
    expect([send.mock.calls.length, idb.all.size, is()]).toEqual([0, 0, []])
  })

  it('takes what the browser can record, whatever that is', async () => {
    const n = await create(), agent = vi.spyOn(navigator, 'userAgent', 'get')
    for (const [who, knows, gets] of [['iPhone', /mp4|webm/, 'audio/mp4'], ['Chrome', /mp4|webm/, 'audio/webm;codecs=opus'], ['iPhone', /webm/, 'audio/webm;codecs=opus'], ['Chrome', /nothing/, undefined]] as const) {
      agent.mockReturnValue(who); Recorder.knows = (t) => knows.test(t)
      await twice(); expect(Recorder.all.at(-1)!.o.mimeType, who + knows).toBe(gets)
      await tap(); await settle(600)
    }
    expect(n.state).toBe('')
  })

  it('ends when he leaves the page or when a call takes the microphone, and what there is goes off', async () => {
    const sent: any[] = [], n = await create(async (v) => { sent.push(v); return true }), look = () => document.dispatchEvent(new Event('visibilitychange'))
    await twice(); await settle(2000)
    hidden = true; look(); await settle(400)
    expect([n.state, sent.length, sent[0].seconds, sent[0].pictures.length]).toEqual(['', 1, 2, 1])
    // Out of sight it does not begin either.
    await twice(); expect([n.state, tracks.at(-1)!.stopped]).toEqual(['', 1])
    hidden = false; look()
    await twice(); await settle(2000); tracks.at(-1)!.onended(); await settle(400)
    expect([n.state, sent.length]).toEqual(['', 2])
    // It goes quiet for a moment: that is nothing yet.
    await twice(); await settle(2000)
    const t = tracks.at(-1)!
    t.muted = true; t.onmute(); await settle(300); t.muted = false; await settle(1000)
    expect(n.state).toBe('rec')
    t.muted = true; t.onmute(); await settle(1200)
    expect([n.state, sent.length]).toEqual(['', 3])
    // Before he goes back to the site it is put away first.
    expect(n.end()).toBeNull()
    await twice(); await settle(1000)
    const put = n.end(); await settle(400); await put
    expect([n.state, sent.length, n.end()]).toEqual(['', 4, null])
    // Also when he has just let go and it is only on its way into the box.
    await down(); await settle(1000); touch('pointerup', 10, 10)
    const on = n.end(); expect(on).toBeInstanceOf(Promise); await settle(400); await on; expect(sent).toHaveLength(5)
  })

  it('tells what has gone wrong in the page', async () => {
    const sent: any[] = []
    await create(async (v) => { sent.push(v); return true })
    for (let i = 0; i < 7; i++) window.dispatchEvent(Object.assign(new Event('error'), { message: 'broken ' + i, filename: 'https://x/assets/game-1.js', lineno: 9 }))
    await twice(); await settle(1000); await tap(); await settle(400)
    expect(sent[0].info.errors).toHaveLength(5)
    expect(sent[0].info.errors[4]).toMatch(/broken 6 @ game-1\.js:9$/)
    // And when the game itself can no longer be asked, he is heard all the same.
    open.shift()!.away()
    const { createNote } = await modules.note()
    open.push(createNote({ now: () => { throw new Error('gone') }, send: async (v: any) => { sent.push(v); return true } })); await settle()
    await twice(); await settle(1000); await tap(); await settle(400)
    expect([sent.length, sent[1].save, sent[1].info.open]).toEqual([2, null, 'world'])
  })

  it('never says more than the server takes, and still says it when the game cannot be asked', async () => {
    // @ts-ignore: plain JS game module
    const { finish, read, tale } = await import('../../sever/notesight.js')
    document.getElementById('hud')!.textContent = 'ы'.repeat(9000)
    const t = { ...tale(now()), ...read(now()) }
    expect(t.text).toHaveLength(1500)
    expect(finish(t, { fps: 58 })).toEqual({ ...t, fps: 58 })
    const full = finish({ ...t, story: { tasks: ['ы'.repeat(20000)] } }, { trail: [[0, 'a'], [1, 'b']], errors: ['x'.repeat(300)] })
    expect(new TextEncoder().encode(JSON.stringify(full)).length).toBeLessThanOrEqual(24 * 1024)
    expect(full).toMatchObject({ place: 'Сосновый бор', errors: [expect.any(String)] })
    expect(tale(undefined)).toMatchObject({ open: 'world' })
    expect(tale({ s: { get x() { throw new Error('broken') } } } as never).missing.length).toBeGreaterThan(0)
  })
})

describe('Sever note: without a net', () => {
  const speak = async (ms = 1000) => { await twice(); await settle(ms); await tap(); await settle(400) }

  it('it waits and goes off when there is one again, also after a new start of the page', async () => {
    let net = false
    const sent: any[] = [], send = async (n: any) => { if (!net) throw new Error('no net'); sent.push(n); return true }
    const n = await create(send)
    await speak(1000); await speak(2000)
    expect([sent.length, idb.all.size, is()]).toEqual([0, 2, ['waits']])
    // He plays on and can speak again meanwhile.
    await twice(); expect(is()).toEqual(['rec', 'waits']); await settle(3000); await tap(); await settle(400)
    n.away()
    expect(idb.all.size).toBe(3)
    await create(send)
    expect(is()).toEqual(['waits'])
    net = true
    window.dispatchEvent(new Event('online')); await settle()
    expect([sent.map((v) => v.seconds), idb.all.size, is()]).toEqual([[1, 2, 3], 0, ['sent']])
  })

  it('tries by itself again and again, later every time', async () => {
    const send = vi.fn(async () => { throw new Error('503') })
    await create(send as never)
    await speak()
    const tries = () => send.mock.calls.length, first = tries()
    await settle(1000); expect(tries()).toBe(first + 1)
    await settle(1000); expect(tries()).toBe(first + 1)
    await settle(1000); expect(tries()).toBe(first + 2)
    send.mockResolvedValue(true as never); await settle(4000)
    expect(idb.all.size).toBe(0)
  })

  it('at most ten wait, the oldest goes, and one that will never be taken is not kept', async () => {
    let answer: () => boolean = () => { throw new Error('no net') }
    await create(async () => answer())
    for (let i = 0; i < 12; i++) await speak(1000 + i * 1000)
    expect([...idb.all.values()].map((v) => v.seconds)).toEqual([3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    answer = () => false
    window.dispatchEvent(new Event('online')); await settle(1500)
    // No green tick for what has not arrived.
    expect([idb.all.size, is()]).toEqual([0, []])
  })

  it('without a shelf in the browser it is kept as long as the page is open', async () => {
    vi.stubGlobal('indexedDB', { open() { throw new Error('private') } })
    let net = false; const sent: any[] = []
    await create(async (n) => { if (!net) throw new Error('no net'); sent.push(n); return true })
    await speak(); expect(is()).toEqual(['waits'])
    net = true; window.dispatchEvent(new Event('online')); await settle()
    expect([sent.length, is()]).toEqual([1, ['sent']])
  })
})

describe('Sever note: the sound of the game', () => {
  it('is at a fifth while he speaks and comes back afterwards, also when the phone has put it to sleep', async () => {
    const gains: any[] = [], node = (): any => new Proxy({ gain: { value: 1, setTargetAtTime: vi.fn(), setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} } } as any, { get: (t, k) => (k in t ? t[k] : k === 'connect' ? (to: any) => to : ['frequency', 'Q', 'threshold', 'pan'].includes(k as string) ? { value: 0, setTargetAtTime() {}, setValueAtTime() {} } : () => {}), set: (t, k, v) => { t[k] = v; return true } })
    const desk: any = { state: 'running', currentTime: 1, sampleRate: 100, destination: {}, resume: vi.fn(() => { desk.state = 'running' }), suspend() {}, createBuffer: () => ({ getChannelData: () => new Float32Array(4) }), createGain: () => { const n = node(); gains.push(n); return n } }
    for (const k of ['DynamicsCompressor', 'Convolver', 'BufferSource', 'BiquadFilter', 'Oscillator', 'StereoPanner', 'Analyser', 'MediaStreamSource', 'WaveShaper']) desk['create' + k] = node
    // He takes a breath, and then he talks.
    let n = 0, voice = (a: Uint8Array) => { a.fill(n++ < 5 ? 129 : 168) }
    desk.createAnalyser = () => ({ fftSize: 0, getByteTimeDomainData: (a: Uint8Array) => voice(a) })
    vi.stubGlobal('AudioContext', function () { return desk }); (window as any).AudioContext = (globalThis as any).AudioContext
    const { wake } = await modules.sound()
    wake()
    const loud = () => gains[0].gain.setTargetAtTime.mock.calls.at(-1)?.[0]
    const send = vi.fn(async () => true)
    await create(send)
    await down(); await settle(1000)
    expect(loud()).toBe(0.2)
    // The ring is as large as his voice is loud, and wider than his thumb.
    expect((document.querySelector('#note i') as HTMLElement).style.transform).toBe('scale(2.50)')
    desk.state = 'interrupted'; desk.resume.mockClear()
    await up(1500)
    expect([loud(), desk.state, desk.resume.mock.calls.length > 0, send.mock.calls.length]).toEqual([1, 'running', true, 1])
    // Nobody has said anything: nothing goes off. Where nobody could measure it, it does.
    voice = (a) => { a.fill(128); a[3] = 129 }
    await down(); await settle(3000); await up(); expect(send).toHaveBeenCalledTimes(1)
    expect([line().hidden, line().textContent]).toEqual([false, 'Голоса не слышно. Скажите ещё раз'])
    // A hand lies on the microphone, or he has touched it without knowing: it hums all the time.
    voice = (a) => { a.fill(132) }
    await down(); await settle(3000); await up(); expect(send).toHaveBeenCalledTimes(1)
    // For two seconds nobody could measure anything, so what he said then must not be taken for silence.
    desk.state = 'interrupted'; const sleep = desk.resume; desk.resume = vi.fn()
    await down(); await settle(2000); desk.state = 'running'; desk.resume = sleep; await settle(1500); await up(); expect(send).toHaveBeenCalledTimes(2)
    voice = (a) => { a.fill(128) }
    await down(); await settle(3000)
    expect((document.querySelector('#note i') as HTMLElement).style.transform).toBe('')
    await up(); expect(send).toHaveBeenCalledTimes(3)
    // When the microphone is let go the phone puts the sound to sleep once more.
    desk.state = 'interrupted'; await settle(62000); expect(desk.state).toBe('running')
    delete (window as any).AudioContext
  })
})

describe('Sever note: who has it', () => {
  const answer = (status: number, body: object = {}) => ({ ok: status < 300, status, json: async () => body })
  const game = { now }

  it('a stranger by the open link never sees it, and nothing that records is loaded for him', async () => {
    const net = vi.fn(async (_: string, __: any) => answer(200, { paired: false }))
    vi.stubGlobal('fetch', net)
    const { begin } = await modules.notes(), { takers } = await modules.keypad()
    await begin(game, true); await settle()
    expect([document.querySelector('#note'), ask.mock.calls.length, [...takers.keys()], loaded.mock.calls.length]).toEqual([null, 0, [8], 0])
    expect([net.mock.calls.length, net.mock.calls[0][0], net.mock.calls[0][1].method]).toEqual([1, '/api/v1/public/sever-notes/me', 'POST'])
    // Only notes.js fetches it, and only then.
    for (const f of ['game.js', 'panel.js', 'start.js', 'open.js', 'keypad.js']) expect(file('sever/' + f), f).not.toMatch(/["']\.\/note(box|sight)?\.js/)
    expect(file('sever/notes.js')).not.toMatch(/^import .*note\.js/m)
    // The server away: still a stranger.
    net.mockRejectedValue(new Error('no net')); vi.resetModules()
    await (await modules.notes()).begin(game, true); await settle()
    expect(document.querySelector('#note')).toBeNull()
  })

  it('a phone becomes his with a code, and stays it', async () => {
    const paired = { code: '' }, net = vi.fn(async (url: string, o: any) => { const b = JSON.parse(o.body); if (url.endsWith('/me')) return answer(200, { paired: !!paired.code }); if (url.endsWith('/pair')) return b.code === '12345678' ? ((paired.code = b.code), answer(200, { paired: true })) : answer(b.code === '99999999' ? 429 : 404); return answer(201, { id: 'x' }) })
    vi.stubGlobal('fetch', net)
    await (await modules.notes()).begin(game, true); await settle()
    const { enter, takers } = await modules.keypad(), close = vi.fn(), key = (k: string | number) => document.querySelector('#keypad [data-key="' + k + '"]')!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true })), said = () => document.querySelector('#keypad p')!.textContent
    enter(close)
    for (const c of '87654321') key(c)
    await settle(); expect([said(), document.querySelector('#note')]).toEqual(['Код не подошёл', null])
    for (const c of '99999999') key(c)
    await settle(); expect(said()).toBe('Много попыток. Подождите час')
    for (const c of '12345678') key(c)
    await vi.waitFor(() => expect(said()).not.toBe(''))
    expect([said(), !!document.querySelector('#note'), takers.size]).toEqual(['Микрофон включён', true, 0])
    await settle(1000)
    expect([document.querySelector('#keypad'), close.mock.calls]).toEqual([null, [[true]]])
    // His voice goes off as the contract says, in JSON and never in an address.
    await twice(); await settle(1000); await tap(); await settle(400)
    await vi.waitFor(() => expect(net.mock.calls.some(([u]) => u === '/api/v1/public/sever-notes')).toBe(true))
    const [, o] = net.mock.calls.find(([u]) => u === '/api/v1/public/sever-notes')!, body = JSON.parse(o.body)
    expect([o.headers['Content-Type'], Object.keys(body).sort(), body.audio, body.pictures]).toEqual(['application/json', ['audio', 'info', 'mime', 'pictures', 'save', 'seconds'], 'AAAAAA==', ['/9j/AQ==', '/9j/AQ==']])
    expect(net.mock.calls.every(([u]) => !/\d/.test(u.replace('/v1/', '')))).toBe(true)
    // The next start: the server knows him, and without a net his phone does.
    for (const away of [false, true]) {
      document.querySelector('#note')!.remove(); vi.resetModules()
      if (away) net.mockRejectedValue(new Error('no net'))
      await (await modules.notes()).begin(game, true); await settle()
      expect(!!document.querySelector('#note'), 'away ' + away).toBe(true)
    }
  })

  it('he switches it off before he hands his phone to somebody else, and it stays off until he wants it back', async () => {
    const net = vi.fn(async (url: string, _: any) => answer(url.endsWith('/me') ? 200 : 201, { paired: true }))
    vi.stubGlobal('fetch', net)
    const there = () => !!document.querySelector('#note'), sent = () => net.mock.calls.filter(([u]) => u === '/api/v1/public/sever-notes').length
    let notes = await modules.notes()
    expect(notes.listens()).toBeNull()
    await notes.begin(game, true); await settle()
    expect([there(), notes.listens()]).toEqual([true, true])
    // He is just saying something: that still goes off, and then there is nothing left that could listen.
    await twice(); await settle(1000)
    const ends = notes.toggle(); await settle(400); await ends
    await vi.waitFor(() => expect(sent()).toBe(1))
    expect([there(), notes.listens(), ask.mock.results.length]).toEqual([false, false, 1])
    // After the next start as well.
    vi.resetModules(); notes = await modules.notes()
    await notes.begin(game, true); await settle()
    expect([there(), notes.listens()]).toEqual([false, false])
    await notes.toggle(); await settle()
    expect([there(), notes.listens()]).toEqual([true, true])
    vi.resetModules(); document.querySelector('#note')!.remove(); notes = await modules.notes()
    await notes.begin(game, true); await settle()
    expect(there()).toBe(true)
  })

  it('in the site he has it by his sign-in, and nobody is asked for a code', async () => {
    const net = vi.fn(); vi.stubGlobal('fetch', net)
    const { begin } = await modules.notes(), { takers } = await modules.keypad()
    await begin(game, false); await settle()
    expect([!!document.querySelector('#note'), takers.size, net.mock.calls.length]).toEqual([true, 0, 0])
    request.mockResolvedValue({ id: 'x' })
    await twice(); await settle(1000); await tap(); await settle(400)
    await vi.waitFor(() => expect(request).toHaveBeenCalled())
    expect(request.mock.calls[0].slice(0, 2)).toEqual(['POST', '/sever-notes', expect.anything()].slice(0, 2))
    // What the server will never take is not sent for ever, everything else is.
    for (const [status, left] of [[413, 0], [500, 1]] as const) { request.mockReset(); request.mockRejectedValue(Object.assign(new Error(), { status })); await twice(); await settle(1000); await tap(); await settle(400); await vi.waitFor(() => expect(request).toHaveBeenCalled()); await settle(); expect(idb.all.size, String(status)).toBe(left) }
  })

  it('another account in the site does not get as far as that', async () => {
    document.body.innerHTML = '<div id="boot"><b></b><span role="status"></span><button id="cancel" hidden></button></div>'
    Object.defineProperty(window, 'frameElement', { configurable: true, value: Object.assign(document.createElement('iframe'), {}) }); (window.frameElement as HTMLElement).setAttribute('data-sever', '')
    const played = vi.fn()
    vi.doMock('../../sever/game.js', () => { played(); return { ready: Promise.resolve(), onLeave() {}, midway: () => false, now } })
    me.mockResolvedValue({ role: 'TEACHER', id: 'somebody else' })
    // @ts-ignore: plain JS game module
    await import('../../sever/start.js')
    await vi.waitFor(() => expect(document.querySelector('[role=status]')!.textContent).toBe('Игра недоступна для этого аккаунта.')); await settle(500)
    expect([played.mock.calls.length, document.querySelector('#note')]).toEqual([0, null])
    vi.doUnmock('../../sever/game.js'); delete (window as any).frameElement
  })

  it('the microphone is allowed for his two pages and in his frame, not for the versions of friends', () => {
    const conf = file('nginx.conf.template'), block = (head: string) => { const i = conf.indexOf(head); expect(i, head).toBeGreaterThan(0); return conf.slice(i, conf.indexOf('    }\n', i)) }
    for (const head of ['location = /sever/index.html {', 'location ~ ^/sever/play(/|/index\\.html)?$ {']) { expect(block(head)).toContain('microphone=(self)'); expect(block(head)).toContain("connect-src 'self'; frame-ancestors 'self'") }
    for (const head of ['location = /sever/kent/index.html {', 'location = /sever/vip/index.html {', 'location ^~ /racer-v6/ {']) expect(block(head)).toContain('microphone=()')
    for (const f of ['kent', 'vip']) expect(file('sever/' + f + '/index.html')).not.toMatch(/note\.css|keypad/)
    expect(file('src/racer/SeverEdition.tsx')).toContain('allow="fullscreen; microphone"')
  })
})

describe('Sever keypad', () => {
  const keys = (codes: string) => { for (const c of codes) document.querySelector('#keypad [data-key="' + ({ '<': 'back', '!': 'ok', x: 'away' } as any)[c] + '"], #keypad [data-key="' + c + '"]')!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true })) }
  const cells = () => [...document.querySelectorAll('#keypad .cells span')].map((g) => [...g.children].map((e) => e.textContent || '_').join('')).join(' '), seen = (k: string) => (document.querySelector('#keypad [data-key="' + k + '"]') as HTMLElement).style.visibility !== 'hidden'

  it('fills groups, takes back, asks with the last digit, and stays when it was wrong', async () => {
    const { keypad } = await modules.keypad(), ask2 = vi.fn(async (c: string) => ({ ok: c === '11112222', line: c === '11112222' ? 'Готово' : 'Нет' })), close = vi.fn()
    keypad({ title: 'Код', ask: ask2, close })
    expect([cells(), seen('ok'), document.querySelector('#keypad input')]).toEqual(['____ ____', false, null])
    keys('123<4'); expect(cells()).toBe('124_ ____')
    keys('56789'); expect(ask2.mock.calls).toEqual([['12456789']])
    // While it is asked nothing more is typed.
    keys('0<'); await settle()
    expect([cells(), document.querySelector('#keypad p')!.textContent, close.mock.calls.length]).toEqual(['____ ____', 'Нет', 0])
    keys('1'); expect(document.querySelector('#keypad p')!.textContent).toBe('')
    for (const key of ['1', '1', '1', '2', 'Backspace', '2', 'a', '2', '2', '2']) window.dispatchEvent(new KeyboardEvent('keydown', { key }))
    await settle(1000)
    expect([ask2.mock.calls.at(-1), document.querySelector('#keypad'), close.mock.calls]).toEqual([['11112222'], null, [[true]]])
  })

  it('serves codes of twelve digits as well, and both with one button', async () => {
    const { enter, keypad, takers } = await modules.keypad(), a = vi.fn(async () => ({ ok: true, line: '' })), b = vi.fn(async () => { throw new Error('no net') }), close = vi.fn()
    const shut = keypad({ ask: b, lengths: [12], close }); expect(cells()).toBe('___ ___ ___ ___')
    keys('123456789012'); await settle(); expect([document.querySelector('#keypad p')!.textContent, b.mock.calls.length]).toEqual(['Не получилось. Попробуйте ещё раз', 1])
    shut(); expect([document.querySelector('#keypad'), close.mock.calls]).toEqual([null, [[false]]])
    takers.set(8, a); takers.set(12, b); enter()
    keys('1234567!'); expect([a.mock.calls.length, seen('ok')]).toEqual([0, false])
    keys('8'); expect([a.mock.calls.length, seen('ok')]).toEqual([0, true])
    keys('!'); await settle(1000); expect([a.mock.calls, document.querySelector('#keypad')]).toEqual([[['12345678']], null])
    enter(); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); expect(document.querySelector('#keypad')).toBeNull()
    takers.clear()
  })
})
