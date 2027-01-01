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
  if (!process.env.WOOD) Object.assign(g.world, { blocked: () => false, between: () => null, inHouse: () => false, path: () => [], edge: 90 })
  if (!process.env.WOOD) g.world.objects.length = 0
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

  // WOOD=6: so many different woods, with an axe and nothing else, by himself. What he finds he puts away at once, so that there is always
  // something to do. When he hands over, the player walks away from them until nobody follows any more, and binds himself up.
  const W = +(process.env.WOOD || 0)
  it.runIf(W > 0)('measures how he gets on by himself in the wood', async () => {
    vi.spyOn(Math, 'random').mockImplementation(luck)
    const rows: string[] = []
    for (let n = 0; n < W; n++) {
      await new Promise((r) => setTimeout(r, 20))
      dice = 100 + n * 977
      for (const k of Object.keys(s.wild || {})) delete s.wild[k]
      dressed()
      Object.assign(s, { hp: 100, food: 95, water: 95, xp: 0, dead: [], bag: s.bag.map(() => null), zone: 0 })
      s.gear.weapon = { k: process.env.ARM || 'axe', n: 1, w: 999 }
      s.gear.gun = null
      g.arrive(+(process.env.ZONE || 1))
      const all = g.foes.filter((f: any) => !f.spec.timid).length, kills = s.kills, was = s.count.quiet || 0, stops: string[] = []
      let t = 0, low = 100, end = '', calm = 0, blood = 0, had = s.hp, cures = 0
      for (; t < 300 && !end; t += 1 / 30) {
        if (Math.round(t * 30) % 150 === 0) { s.bag.fill(null); inv.give(s, 'pick') }
        if (!g.auto && (calm -= 1 / 30) < 0) { g.stick(0, 0); g.setAuto(true); g.update(1 / 30); if (!g.auto && !g.foes.some((f: any) => f.alert && !f.spec.timid)) end = 'done' }
        g.update(1 / 30)
        if (g.panel.mode === 'map') { g.panel.close(true); s.x *= 0.9; s.z *= 0.9 } else if (g.paused) end = 'DIED'
        if (s.hp < had) blood += had - s.hp
        had = s.hp
        low = Math.min(low, s.hp)
        if (!g.auto && !end) {
          const near = g.foes.filter((f: any) => f.alert && !f.spec.timid && Math.hypot(f.x - s.x, f.z - s.z) < 10)
          if (calm <= 0) { if (near.length) stops.push(t.toFixed(0) + 's/' + Math.round(s.hp) + '/' + near.map((f: any) => f.kind[0]).join('')); calm = 8 }
          if (near.length) { const x = near.reduce((a: number, f: any) => a + s.x - f.x, 0) - s.x * 0.3, z = near.reduce((a: number, f: any) => a + s.z - f.z, 0) - s.z * 0.3, l = Math.hypot(x, z) || 1, C = Math.cos(0.62), N = Math.sin(0.62); g.stick((x * C - z * N) / l, (x * N + z * C) / l) } else { g.stick(0, 0); calm = Math.min(calm, 0.5); if (s.hp < 70) { s.hp += 25; had = s.hp; cures++; calm = 1 } }
        }
      }
      g.stick(0, 0)
      if (g.panel.mode) g.panel.close(true)
      rows.push([n, s.wild?.ground, 'there ' + all, 'killed ' + (s.kills - kills), 'quiet ' + ((s.count.quiet || 0) - was), 'blood ' + Math.round(blood), 'bandages ' + cures, 'low ' + Math.round(low), end || 'alive', t.toFixed(0) + 's', stops.slice(0, 9).join(' ')].join('\t'))
    }
    vi.restoreAllMocks()
    console.log(rows.join('\n'))
  }, 6e6)
})
