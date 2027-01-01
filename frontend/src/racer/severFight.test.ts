import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { measure } from '../../sever/tools/fighter.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { ITEMS } from '../../sever/data.js'

// How hard a fight is: a robot with the eyes and the thumbs of a player fights in the real game without a picture. Only the renderer is
// made of paper, and nobody loads the pictures of the big places.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })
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
  window.requestAnimationFrame = () => 0
})
vi.mock('three', async (load) => {
  const real = await load<Record<string, any>>()
  class WebGLRenderer {
    domElement = document.createElement('canvas'); shadowMap = {}; info = { render: {}, memory: {}, programs: [] }
    getPixelRatio() { return 1 }
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} render() {}
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})

let g: any, s: any
// Dice that are the same every time.
let dice = 7
const luck = () => { dice = (dice * 1103515245 + 12345) & 0x7fffffff; return dice / 0x7fffffff }
const dressed = () => { Object.assign(s.gear, { knife: null, back: null, quick: null, head: null, body: inv.make('jacket'), legs: inv.make('jeans'), feet: inv.make('boots') }); s.skills = {} }

beforeAll(async () => {
  document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
  // @ts-ignore: plain JS game module
  const game = await import('../../sever/game.js')
  await game.ready
  g = (window as any).sever
  s = g.s
  g.items = ITEMS
  s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  Object.assign(s, { step: 99, trips: 5 })
  Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, kill: 1, house: 1, 'once:roll': 1, 'once:sly': 1, 'once:zipgun': 1, 'once:two': 1, 'open:chest': 1 })
  g.arrive(1)
  if (g.panel.mode) g.panel.close(true)
  // An open field: neither trees nor walls.
  Object.assign(g.world, { blocked: () => false, between: () => null, inHouse: () => false, path: () => [], edge: 90 })
  g.world.objects.length = 0
}, 60000)

describe('Sever fights', () => {
  // FIGHTS=20 OUT=file: the whole table, as it stands in the report.
  const N = +(process.env.FIGHTS || 0)
  it.runIf(N > 0)('measures the whole table', () => {
    const rows: string[] = [], T0 = Date.now()
    vi.spyOn(Math, 'random').mockImplementation(luck)
    const teams: Record<string, string[]> = JSON.parse(process.env.TEAMS || 'null') || { one: ['walker'], two: ['walker', 'walker'], three: ['walker', 'walker', 'walker'], runner: ['runner'], heavy: ['heavy'], soldier: ['soldier'] }
    const arms = (process.env.ARMS || 'fist,axe,bat,nailbat,machete,zipgun,pistol,smg').split(','), manners = (process.env.HOW || 'stands,back,clumsy,sly').split(',')
    for (const [name, kinds] of Object.entries(teams)) for (const k of arms) for (const manner of manners) {
      const gun = ITEMS[k]?.slot === 'gun'
      if (gun && manner === 'sly') continue
      dressed()
      dice = 7
      const v = measure(g, N, { kinds, hand: gun || k === 'fist' ? null : k, gun: gun ? k : null, manner })
      rows.push([name, k, manner, v.won, v.lost, v.blows, v.sec, v.kills].join('\t'))
      if (process.env.OUT) writeFileSync(process.env.OUT, ['who\twith\thow\twon%\tlost\tblows\tsec\tkills', ...rows].join('\n') + '\n')
    }
    vi.restoreAllMocks()
    console.log(rows.join('\n'), '\n', (Date.now() - T0) / 1000, 's')
    expect(rows.length).toBeGreaterThan(0)
  }, 6e6)
})
