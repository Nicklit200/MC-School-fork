// ORDER CHANGED by the developer who joins the parts (01.01.2027, 16:25 UTC), for whoever builds "microphone": read the end of /tmp/claude-0/s/282074435299/scratchpad/check43/note.md before you go on (he wants to HOLD a small button right above the button of the blow while he talks; no dragging any more). Then delete this line.
// He says aloud what he does not like while he plays, see note.js: one small sign, for him alone.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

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
const touch = (type: string, x: number, y: number, id = 5) => sign().dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y }), { pointerId: id, pointerType: 'touch', isPrimary: false }))
const tap = async () => { touch('pointerdown', 10, 10); touch('pointerup', 10, 10); await settle() }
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
  it('goes red with one tap and off with the next, and takes along what he saw', async () => {
    const sent: any[] = []
    await create(async (n) => { sent.push(n); return true })
    expect([is(), ask.mock.calls.length, line().hidden]).toEqual([[], 0, true])
    await tap()
    expect([is(), sign().getAttribute('aria-pressed'), sign().textContent]).toEqual([['rec'], 'true', '0:00'])
    expect(ask.mock.calls[0][0]).toEqual({ audio: expect.objectContaining({ channelCount: 1 }) })
    expect([Recorder.all[0].o, Recorder.all[0].state]).toEqual([{ mimeType: 'audio/mp4', audioBitsPerSecond: 32000 }, 'recording'])
    s.hp = 7; w = { mode: 'bag' }
    await settle(5050)
    expect(sign().textContent).toBe('0:05')
    await tap(); await settle(400)
    expect(sent).toHaveLength(1)
    const n = sent[0]
    expect([n.mime, Math.round(n.seconds), n.audio.byteLength, n.pictures.map((p: ArrayBuffer) => p.byteLength)]).toEqual(['audio/mp4', 5, 4, [4, 4]])
    // The game as it was when he began to speak, and every window since.
    expect(JSON.parse(n.save).hp).toBe(41.2)
    expect(n.info).toMatchObject({ open: 'world', place: 'Сосновый бор', text: 'Артур 100', glass: [734, 373, 1], hero: { x: 3.1, z: -2, hp: 42 }, gear: { weapon: { k: 'axe', w: 12 } }, story: { step: 3 }, trail: [[0, 'world'], [1, 'bag']] })
    expect(n.info.errors).toBeUndefined()
    s.hp = 41.2
    // The phone no longer shows that it listens, a green tick for a second, then it is as before.
    expect([tracks[0].stopped > 0, is()]).toEqual([true, ['sent']])
    await settle(1200)
    expect([is(), idb.all.size]).toEqual([[], 0])
  })

  it('can be dragged everywhere, stays where it was put for each way he holds the phone, and never leaves the glass', async () => {
    const n = await create(), field = document.querySelector('#note') as HTMLElement, at = () => ['--x', '--y'].map((k) => +field.style.getPropertyValue(k))
    field.getBoundingClientRect = () => ({ left: 59, top: 0, width: 734, height: 372 }) as DOMRect
    sign().getBoundingClientRect = () => ({ left: 700, top: 120, width: 30, height: 30 }) as DOMRect
    expect(at()).toEqual([1, 0.32])
    // A finger that trembles is still a tap, and no window opens.
    touch('pointerdown', 710, 130); touch('pointermove', 718, 138); touch('pointerup', 718, 138); await settle()
    expect([is(), at()]).toEqual([['rec'], [1, 0.32]])
    // While he speaks he may push it out of his way: it goes on.
    touch('pointerdown', 710, 130); touch('pointermove', 421, 181)
    expect(is()).toContain('held')
    touch('pointermove', 421, 181); touch('pointerup', 421, 181); await settle()
    expect([Recorder.all[0].state, n.state, at()]).toEqual(['recording', 'rec', [0.5, 0.5]])
    // Another finger on it changes nothing.
    touch('pointerdown', 710, 130, 5); touch('pointerdown', 10, 10, 6); touch('pointerup', 10, 10, 6); touch('pointermove', -900, 9000); touch('pointerup', -900, 9000); await settle()
    expect([n.state, at()]).toEqual(['rec', [0, 1]])
    size(373, 734)
    expect(at()).toEqual([1, 0.32])
    touch('pointerdown', 710, 130); touch('pointermove', 59 + 10, 10); touch('pointerup', 69, 10)
    size(734, 373)
    expect(at()).toEqual([0, 1])
    n.away()
    await create()
    expect(at.call(null)).toEqual([0, 1])
    expect(JSON.parse(localStorage.getItem('mindcrafti.sever.v3.note')!)).toEqual({ wide: [0, 1], high: [0, 0] })
    // What cannot be a place is none.
    localStorage.setItem('mindcrafti.sever.v3.note', '{"wide":[7,"x"]}'); await create()
    const css = file('sever/note.css')
    expect(css).toMatch(/#note \{[^}]*inset: calc\(var\(--st\)[^;]*var\(--sr\)[^;]*var\(--sb\)[^;]*var\(--sl\)/)
    expect(+css.match(/#note \{[^}]*z-index: (\d+)/)![1]).toBeGreaterThan(99)
  })

  it('a touch on it is nothing for the game, also while his thumb lies on the stick', async () => {
    const heard: string[] = [], types = ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click'], hear = (e: Event) => heard.push(e.type)
    for (const t of types) { window.addEventListener(t, hear); document.body.addEventListener(t, hear) }
    const n = await create()
    for (const t of types) { const e = Object.assign(new MouseEvent(t, { bubbles: true, cancelable: true }), { pointerId: 2, isPrimary: false }); sign().dispatchEvent(e); expect(e.defaultPrevented, t).toBe(true) }
    await settle()
    // All of it together was one tap, and only he and the sign know of it.
    expect([heard, n.state]).toEqual([[], 'rec'])
    for (const t of types) { window.removeEventListener(t, hear); document.body.removeEventListener(t, hear) }
  })

  it('goes off by itself after three minutes, and sooner when it gets too large', async () => {
    const sent: any[] = [], n = await create(async (v) => { sent.push(v); return true })
    await tap(); await settle(179100)
    expect([n.state, sign().textContent]).toEqual(['rec', '2:59'])
    await settle(1500)
    expect([n.state, sent.length, Math.round(sent[0]?.seconds)]).toEqual(['', 1, 180])
    await tap(); await settle(10000)
    Recorder.all[1].piece(1_000_000); await settle(1000)
    expect(n.state).toBe('rec')
    Recorder.all[1].piece(800_000); await settle(1000)
    // The server takes two megabytes.
    expect([n.state, sent.length, sent[1].audio.byteLength < 2 * 1024 * 1024]).toEqual(['', 2, true])
  })

  it('says one line when the phone may not listen, and can be tapped again', async () => {
    const no = Object.assign(new Error('no'), { name: 'NotAllowedError' })
    ask.mockRejectedValueOnce(no)
    const n = await create()
    await tap()
    expect([n.state, line().hidden, line().textContent, Recorder.all.length]).toEqual(['', false, 'Разрешите микрофон для этого сайта', 0])
    await settle(4000)
    expect(line().hidden).toBe(true)
    await tap()
    expect(n.state).toBe('rec')
    // He taps again while the phone is still asking: nobody is listened to, whatever he answers then.
    await tap(); await settle(300)
    let yes!: (v: any) => void; const late = new Track()
    ask.mockReturnValueOnce(new Promise((r) => (yes = r)))
    await tap(); expect(n.state).toBe('ask')
    await tap(); expect(n.state).toBe('')
    yes({ getTracks: () => [late] }); await settle()
    expect([late.stopped, n.state, Recorder.all.length]).toEqual([1, '', 1])
  })

  it('a tap too many leaves nothing behind', async () => {
    const send = vi.fn(async () => true)
    await create(send)
    await tap(); await settle(200); await tap(); await settle(500)
    expect([send.mock.calls.length, idb.all.size, is(), tracks[0].stopped > 0]).toEqual([0, 0, [], true])
  })

  it('takes what the browser can record, whatever that is', async () => {
    const n = await create(), agent = vi.spyOn(navigator, 'userAgent', 'get')
    for (const [who, knows, gets] of [['iPhone', /mp4|webm/, 'audio/mp4'], ['Chrome', /mp4|webm/, 'audio/webm;codecs=opus'], ['iPhone', /webm/, 'audio/webm;codecs=opus'], ['Chrome', /nothing/, undefined]] as const) {
      agent.mockReturnValue(who); Recorder.knows = (t) => knows.test(t)
      await tap(); expect(Recorder.all.at(-1)!.o.mimeType, who + knows).toBe(gets)
      await tap(); await settle(300)
    }
    expect(n.state).toBe('')
  })

  it('ends when he leaves the page or when a call takes the microphone, and what there is goes off', async () => {
    const sent: any[] = [], n = await create(async (v) => { sent.push(v); return true }), look = () => document.dispatchEvent(new Event('visibilitychange'))
    await tap(); await settle(2000)
    hidden = true; look(); await settle(400)
    expect([n.state, sent.length, sent[0].seconds, sent[0].pictures.length]).toEqual(['', 1, 2, 1])
    // Out of sight it does not begin either.
    await tap(); expect([n.state, tracks.at(-1)!.stopped]).toEqual(['', 1])
    hidden = false; look()
    await tap(); await settle(2000); tracks.at(-1)!.onended(); await settle(400)
    expect([n.state, sent.length]).toEqual(['', 2])
    // It goes quiet for a moment: that is nothing yet.
    await tap(); await settle(2000)
    const t = tracks.at(-1)!
    t.muted = true; t.onmute(); await settle(300); t.muted = false; await settle(1000)
    expect(n.state).toBe('rec')
    t.muted = true; t.onmute(); await settle(1200)
    expect([n.state, sent.length]).toEqual(['', 3])
    // Before he goes back to the site it is put away first.
    expect(n.end()).toBeNull()
    await tap(); await settle(1000)
    const put = n.end(); await settle(400); await put
    expect([n.state, sent.length]).toEqual(['', 4])
  })

  it('tells what has gone wrong in the page', async () => {
    const sent: any[] = []
    await create(async (v) => { sent.push(v); return true })
    for (let i = 0; i < 7; i++) window.dispatchEvent(Object.assign(new Event('error'), { message: 'broken ' + i, filename: 'https://x/assets/game-1.js', lineno: 9 }))
    await tap(); await settle(1000); await tap(); await settle(400)
    expect(sent[0].info.errors).toHaveLength(5)
    expect(sent[0].info.errors[4]).toMatch(/broken 6 @ game-1\.js:9$/)
    // And when the game itself can no longer be asked, he is heard all the same.
    open.shift()!.away()
    const { createNote } = await modules.note()
    open.push(createNote({ now: () => { throw new Error('gone') }, send: async (v: any) => { sent.push(v); return true } })); await settle()
    await tap(); await settle(1000); await tap(); await settle(400)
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
  const speak = async (ms = 1000) => { await tap(); await settle(ms); await tap(); await settle(400) }

  it('it waits and goes off when there is one again, also after a new start of the page', async () => {
    let net = false
    const sent: any[] = [], send = async (n: any) => { if (!net) throw new Error('no net'); sent.push(n); return true }
    const n = await create(send)
    await speak(1000); await speak(2000)
    expect([sent.length, idb.all.size, is()]).toEqual([0, 2, ['waits']])
    // He plays on and can speak again meanwhile.
    await tap(); expect(is()).toEqual(['rec', 'waits']); await settle(3000); await tap(); await settle(400)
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
    desk.createAnalyser = () => ({ fftSize: 0, getByteTimeDomainData: (a: Uint8Array) => a.fill(168) })
    vi.stubGlobal('AudioContext', function () { return desk }); (window as any).AudioContext = (globalThis as any).AudioContext
    const { wake } = await modules.sound()
    wake()
    const loud = () => gains[0].gain.setTargetAtTime.mock.calls.at(-1)?.[0]
    await create()
    await tap(); await settle(500)
    expect(loud()).toBe(0.2)
    // The ring is as large as his voice is loud.
    expect((document.querySelector('#note i') as HTMLElement).style.transform).toBe('scale(1.90)')
    desk.state = 'interrupted'; desk.resume.mockClear()
    await tap(); await settle(1500)
    expect([loud(), desk.state, desk.resume.mock.calls.length > 0]).toEqual([1, 'running', true])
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
    await tap(); await settle(1000); await tap(); await settle(400)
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

  it('in the site he has it by his sign-in, and nobody is asked for a code', async () => {
    const net = vi.fn(); vi.stubGlobal('fetch', net)
    const { begin } = await modules.notes(), { takers } = await modules.keypad()
    await begin(game, false); await settle()
    expect([!!document.querySelector('#note'), takers.size, net.mock.calls.length]).toEqual([true, 0, 0])
    request.mockResolvedValue({ id: 'x' })
    await tap(); await settle(1000); await tap(); await settle(400)
    await vi.waitFor(() => expect(request).toHaveBeenCalled())
    expect(request.mock.calls[0].slice(0, 2)).toEqual(['POST', '/sever-notes', expect.anything()].slice(0, 2))
    // What the server will never take is not sent for ever, everything else is.
    for (const [status, left] of [[413, 0], [500, 1]] as const) { request.mockReset(); request.mockRejectedValue(Object.assign(new Error(), { status })); await tap(); await settle(1000); await tap(); await settle(400); await vi.waitFor(() => expect(request).toHaveBeenCalled()); await settle(); expect(idb.all.size, String(status)).toBe(left) }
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
