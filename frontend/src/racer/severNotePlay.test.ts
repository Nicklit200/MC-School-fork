// The sign with the microphone in the real game, see note.js and severNote.test.ts: whatever happens to his hero, he can go on speaking.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { read, scene, tale } from '../../sever/notesight.js'
// @ts-ignore: plain JS game module
import { takers } from '../../sever/keypad.js'
// @ts-ignore: plain JS game module
import { createNote } from '../../sever/note.js'

vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })
// The real game with a renderer of paper, as in severPlay.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
  HTMLCanvasElement.prototype.toDataURL = () => 'data:,'
  Element.prototype.setPointerCapture = () => {}
  Object.assign(globalThis, { Path2D: class {} })
  // The loop of the game waits in "frame": only the tests let it go on.
  window.requestAnimationFrame = (f) => { if (f.name === 'loop') Object.assign(globalThis, { frame: f }); return 0 }
})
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
class Recorder {
  static isTypeSupported = () => true
  state = 'inactive'; mimeType = 'audio/mp4'; ondataavailable: any; onstop: any
  start() { this.state = 'recording' }
  stop() { this.state = 'inactive'; setTimeout(() => { this.ondataavailable({ data: new Blob([new Uint8Array(9)]) }); this.onstop() }) }
}

describe('Sever note in the game', () => {
  let game: any, g: any, s: any, n: any, sent: any[] = []
  const $ = (q: string) => document.querySelector(q) as HTMLElement
  const until = async (fine: () => boolean) => { for (let i = 0; i < 900 && !fine(); i++) await new Promise((go) => setTimeout(go, 10)); expect(fine()).toBe(true) }
  const finger = (e: Element, type: string, id: number) => e.dispatchEvent(Object.defineProperty(Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: 5, clientY: 5 }), { pointerId: id, pointerType: 'touch', isPrimary: id === 1 }), 'timeStamp', { value: performance.now() }))
  const sign = () => $('#note button'), hold = () => finger(sign(), 'pointerdown', 2), letGo = () => finger(sign(), 'pointerup', 2), tap = () => { hold(); letGo() }, twice = () => { tap(); tap() }
  // The buttons of the game listen with a property, which this browser of paper does not know.
  const thumb = (q: string, type: string, id: number, x = 5, y = 5) => ($(q) as any)['on' + type](Object.assign(new MouseEvent(type, { clientX: x, clientY: y }), { pointerId: id, pointerType: 'touch' }))
  const frames = (k: number) => { for (let i = 0; i < k; i++) (globalThis as any).frame(performance.now() + (at += 40)) }
  let at = 5000

  beforeAll(async () => {
    Object.assign(window, { innerWidth: 734, innerHeight: 373 })
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    game = await import('../../sever/game.js')
    await game.ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
    if (!Blob.prototype.arrayBuffer) Blob.prototype.arrayBuffer = function () { return new Promise((yes) => { const r = new FileReader(); r.onload = () => yes(r.result as ArrayBuffer); r.readAsArrayBuffer(this) }) }
  }, 60000)
  beforeEach(async () => {
    vi.stubGlobal('MediaRecorder', Recorder)
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) } })
    if (g.panel.mode) g.panel.close(true)
    Object.assign(s, { zone: 0, x: -4, z: -1, l: 0, hp: 100, food: 100, water: 100, step: 99, riding: '', chest: Array(15).fill(null) })
    Object.assign(s.count, { 'open:chest': 1, 'equip:weapon': 1, 'kill:home': 1, house: 1, 'once:roll': 1, call: 1 })
    s.gear = { weapon: inv.make('bat'), gun: null, knife: null, back: inv.make('pack'), quick: inv.make('bandage', 2), head: null, body: inv.make('jacket'), legs: null, feet: null }
    g.load()
    g.foes.splice(0).forEach((f: any) => f.g.removeFromParent())
    await until(() => !g.paused)
    sent = []
    n = createNote({ now: () => game.now(), send: async (v: any) => { sent.push(v); return true } })
  })
  afterEach(() => { n.away(); takers.clear(); vi.unstubAllGlobals() })

  it('he dies, is brought home, and is still speaking', async () => {
    s.bag.fill(null); s.bag[0] = inv.make('log', 7)
    twice(); await until(() => n.state === 'rec')
    g.hurtHero(500)
    expect(g.panel.mode).toBe('dialog')
    frames(60)
    await new Promise((go) => setTimeout(go, 1100))
    expect(n.state).toBe('rec')
    $('#overlay [data-op="choose:0"]').click(); await until(() => !g.paused && !g.panel.mode)
    frames(5)
    await new Promise((go) => setTimeout(go, 1100))
    expect([n.state, document.body.contains($('#note'))]).toEqual(['rec', true])
    tap(); await until(() => sent.length === 1)
    // What he had before it happened is in the saved game that goes with it, and the way through the windows with the seconds.
    expect(JSON.parse(sent[0].save).bag[0]).toEqual({ k: 'log', n: 7 })
    expect(sent[0].info).toMatchObject({ open: 'world', place: 'Старый дом', hero: { hp: 100 }, gear: { weapon: { k: 'bat' } } })
    expect(sent[0].info.trail.map((v: any[]) => v[1])).toEqual(['world', 'dialog', 'world'])
    expect(sent[0].info.missing).toBeUndefined()
  })

  it('holding it is no blow and no step, and his other thumb goes on walking and striking', async () => {
    const stick = $('#stick'), hero = () => JSON.stringify([s.hp, s.gear, g.panel.mode, $('#hit').className]), before = hero(), from = [s.x, s.z]
    stick.getBoundingClientRect = () => ({ left: 30, top: 225, width: 90, height: 90 }) as DOMRect
    // His left thumb pulls him along, his right one holds the sign and wanders over the button he strikes with.
    thumb('#stick', 'pointerdown', 1, 118, 270)
    hold(); await until(() => n.state === 'rec')
    finger(sign(), 'pointermove', 2)
    for (let i = 0; i < 20; i++) g.update(0.05)
    expect([n.state, hero()]).toEqual(['rec', before])
    expect(Math.hypot(s.x - from[0], s.z - from[1])).toBeGreaterThan(0.5)
    await new Promise((go) => setTimeout(go, 400))
    letGo(); await until(() => n.state === '')
    expect(hero()).toBe(before)
    thumb('#stick', 'lostpointercapture', 1)
    // And the other way round: he strikes while it listens without his finger.
    twice(); await until(() => n.state === 'rec')
    thumb('#hit', 'pointerdown', 3); expect($('#hit').classList.contains('down')).toBe(true); thumb('#hit', 'lostpointercapture', 3)
    expect(n.state).toBe('rec')
    tap(); await until(() => n.state === '')
  })

  it('every scene has a name, and its words are the ones he reads', () => {
    const told = () => { const t = { ...tale(game.now()), ...read(game.now()) }; expect(t.missing, t.open).toBeUndefined(); return t }
    expect([scene(game.now()), told().text.includes('Робот')]).toEqual(['world', true])
    for (const [mode, word] of [['bag', 'Склад'], ['craft', 'руками'], ['settings', 'Настройки'], ['journal', 'Журнал'], ['skills', 'Навыки'], ['map', 'Старый дом']] as const) {
      g.panel.open(mode)
      expect([scene(game.now()), told().text.toLowerCase().includes(word.toLowerCase())], mode).toEqual([mode, true])
      g.panel.close(true)
    }
    g.base.open(); expect(scene(game.now())).toBe('base'); expect(told().text).toMatch(/Усадьба|Дом/); g.base.close()
    ;['log', 'stone', 'rope', 'cloth'].forEach((k, i) => { s.bag[i] = inv.make(k, 5) })
    expect(g.table.open('spear')).toBe(true)
    expect([scene(game.now()), told().open, told().what]).toEqual(['table', 'table', 'spear'])
    g.table.close()
    expect(scene(game.now())).not.toBe('table')
  })

  it('his settings have a switch for it, and nobody else finds one there', async () => {
    const button = () => document.querySelector('#overlay [data-op="mic"]') as HTMLElement | null
    g.panel.open('settings'); expect(button()).toBeNull(); g.panel.close(true)
    // @ts-ignore: plain JS game module
    const notes = await import('../../sever/notes.js')
    n.away()
    await notes.begin(game, false)
    g.panel.open('settings')
    expect([button()?.textContent, !!$('#note button')]).toEqual(['Микрофон: включён', true])
    button()!.click(); await until(() => button()?.textContent === 'Микрофон: выключен')
    expect($('#note button')).toBeNull()
    button()!.click(); await until(() => button()?.textContent === 'Микрофон: включён')
    expect(!!$('#note button')).toBe(true)
    button()!.click(); await until(() => !$('#note button'))
    g.panel.close(true); localStorage.removeItem('mindcrafti.sever.v3.mic.off')
  })

  it('the settings have a button for a code only as long as somebody takes one', () => {
    const button = () => document.querySelector('#overlay [data-op="code"]') as HTMLElement | null
    g.panel.open('settings'); expect(button()).toBeNull(); g.panel.close(true)
    takers.set(8, async () => ({ ok: true, line: 'Микрофон включён' }))
    g.panel.open('settings')
    expect(button()?.textContent).toBe('Ввести код')
    button()!.click()
    expect(document.querySelectorAll('#keypad .cells i')).toHaveLength(8)
    document.querySelector('#keypad [data-key="away"]')!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true }))
    expect([document.querySelector('#keypad'), g.panel.mode]).toEqual([null, 'settings'])
    g.panel.close(true)
  })
})
