import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { FOES, ITEMS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import * as melee from '../../sever/melee.js'

// How he strikes, in the whole game without a picture: what one sees is new, what it does is what it was. The figure itself is the real one here. The postures alone are in
// severMelee.test.ts.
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
const DT = 1 / 60, tick = (n = 1, each?: (i: number) => unknown) => { for (let i = 0; i < n; i++) { g.update(DT); g.animate(DT); if (each?.(i)) return i } return n }
beforeAll(async () => {
  document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
  // @ts-ignore: plain JS game module
  const people = await import('../../sever/people3d.js'), b = readFileSync(resolve(process.cwd(), 'sever/people.bin'))
  people.take(JSON.parse(readFileSync(resolve(process.cwd(), 'sever/people.json'), 'utf8')), b.buffer.slice(b.byteOffset, b.byteOffset + b.length), {})
  // @ts-ignore: plain JS game module
  await (await import('../../sever/game.js')).ready
  g = (window as any).sever; s = g.s
  s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
  Object.assign(s, { step: 99, trips: 5 }); Object.assign(s.count, { 'equip:weapon': 1, 'kill:home': 1, kill: 1, house: 1, 'once:roll': 1, 'once:sly': 1, 'once:zipgun': 1, 'once:two': 1, 'open:chest': 1 })
  g.arrive(1)
  while (g.panel.mode) g.panel.close(true)
  Object.assign(g.world, { blocked: () => false, between: () => null, inHouse: () => false, path: () => [], edge: 90 })
  g.world.objects.length = 0
}, 180000)
// An open field, he looks ahead along z, and somebody stands before him who does nothing.
function field(k: string, d = 1.35, other: string | null = null) {
  for (const f of g.foes.splice(0)) f.g.removeFromParent()
  Object.assign(s, { x: 0, z: 0, l: 0, hp: 100, food: 100, water: 100, skills: {}, steady: false }); Object.assign(s.gear, { knife: null, back: null, quick: null, weapon: k ? { k, n: 1, w: 1e6 } : null, gun: other ? { k: other, n: 1, w: 1e6 } : null })
  g.setSneak(false); g.setAuto(false); g.changed(true); g.face(0)
  // Whatever fight there was is over.
  tick(400)
  const f = g.spawn('walker', 0, d, { guard: true }); Object.assign(f, { dir: Math.PI, hp: 1e6, alert: true, wait: 1e6, stun: 1e6 }); f.spec = { ...f.spec, speed: 0, armor: 0 }
  tick(20)
  return f
}

describe('Sever blows in the game', () => {
  it('a blow takes as long as it always has, hits once, and when it hits says the weapon', () => {
    for (const k of ['axe', 'bat', 'sledge', 'machete', 'spear', 'pick', '']) {
      const f = field(k, k === 'spear' ? 1.9 : 1.3), rate = k ? ITEMS[k].rate : 0.5, lands = melee.landsAt(k); let hp = f.hp, at = -1, hits = 0, ends = -1
      expect(g.hero().fine, k).toBeTruthy()
      g.attack()
      for (let i = 0; i < 120 && ends < 0; i++) { tick(1); if (f.hp < hp) { hits++; hp = f.hp; if (at < 0) at = (i + 1) * DT } if (g.blowAt() === null) ends = (i + 1) * DT }
      expect([hits, Math.abs(at - rate * lands) < DT * 1.5, Math.abs(ends - rate) < DT * 1.5], k + ' hits at ' + at.toFixed(3) + ', ends at ' + ends.toFixed(3)).toEqual([1, true, true])
    }
  })

  it('whoever is hit loses no time by it, and neither does the hero: as many blows as ever in ten seconds', () => {
    const f = field('bat', 1.2); let n = 0, hp = f.hp, idle = f.idle, t = 0
    for (; t < 10; t += DT) { s.food = s.water = 100; if (g.blowAt() === null) g.attack(); tick(1); if (f.hp < hp) { n++; hp = f.hp } Object.assign(f, { x: 0, z: s.z + 1.2 }) }
    expect(Math.abs(n - 10 / ITEMS.bat.rate)).toBeLessThan(1.6)
    expect(Math.abs(f.idle - idle - t)).toBeLessThan(0.1)
  })

  it('he comes a hand’s breadth nearer with a blow, never into somebody, and through no wall', () => {
    let f = field('axe', 1.6)
    g.attack(); tick(60)
    expect([s.z > 0.05 && s.z < 0.16, Math.abs(s.x) < 1e-6]).toEqual([true, true])
    f = field('axe', 1.0); g.attack(); tick(60)
    expect(s.z).toBeLessThan(0.02)
    f = field('axe', 1.6)
    g.world.blocked = () => true
    g.attack(); tick(60)
    g.world.blocked = () => false
    expect([s.z, f.hp < 1e6]).toEqual([0, true])
  })

  it('he is thrown where the weapon goes: with the bat to one side, and with the next blow to the other one', () => {
    const f = field('bat', 1.2), sides: number[] = []
    for (let i = 0; i < 2; i++) { const x = f.x; g.attack(); tick(60, () => g.blowAt() === null); sides.push(f.x - x) }
    expect([sides[0] > 0.02, sides[1] < -0.02], sides.map((v) => v.toFixed(3)).join()).toEqual([true, true])
  })

  it('when something heavy comes down the picture nods, and in the one that keeps still it does not move at all', () => {
    const still = (steady: boolean) => { field('sledge', 1.2); s.steady = steady; tick(240); const y = g.cam.position.y - 0; let far = 0; g.attack(); tick(54, () => { far = Math.max(far, Math.abs(g.cam.position.y - y)) }); return far }
    const a = still(false), b = still(true)
    s.steady = false
    expect([a > 0.03, b < 0.002], [a, b].map((v) => v.toFixed(4)).join()).toEqual([true, true])
  })

  it('he stands ready as long as somebody is near, and afterwards nothing of it is left on him', () => {
    const f = field('bat', 4); f.stun = 0; tick(40)
    const b = g.hero().bout
    expect([b.w > 0.9, b.planted > 0.9]).toEqual([true, true])
    f.g.removeFromParent(); g.foes.length = 0
    tick(60 * 12)
    expect([b.w < 0.01, b.planted, g.hero().hips.rotation.y + 0]).toEqual([true, 0, 0])
  })

  // Where the middle of what hits is in the picture in which it hits, above his feet and ahead of him.
  const lands = (f: any, n = 1) => { const out: { y: number; z: number }[] = []; let hp = f.hp; for (let i = 0; i < 400 && out.length < n; i++) { if (g.blowAt() === null) g.attack(); tick(1); if (f.hp < hp) { hp = f.hp; const b = g.hero().bout, m = Math.max(0, b.many - 1); out.push({ y: (b.roots[m].y + b.tips[m].y) / 2, z: b.tips[m].z - s.z }) } } tick(70, () => g.blowAt() === null); return out }

  it('a dog is hit where it is, and not above it: with everything he has', () => {
    for (const k of ['axe', 'bat', 'machete', 'sledge', 'crowbar', 'pick']) {
      field(k); for (const f of g.foes.splice(0)) f.g.removeFromParent()
      const dog = g.spawn('hound', 0, 1.1, { guard: true }); Object.assign(dog, { dir: Math.PI, hp: 1e6, alert: true, wait: 1e6, stun: 1e6 }); dog.spec = { ...dog.spec, speed: 0, armor: 0 }; tick(20)
      for (const { y } of lands(dog, 2)) expect(Math.abs(y - 0.7), k + ' at ' + y.toFixed(2)).toBeLessThan(0.22)
      // And whoever stands upright is hit in his chest as ever.
      for (const { y } of lands(field(k), 2)) expect(y, k).toBeGreaterThan(0.85)
    }
  })

  it('the nearer somebody is the further up he takes a long spear: it does not stand out of his back by a metre', () => {
    for (const k of ['spear', 'fork']) for (const d of [1.05, 1.5, 2.1]) for (const { z } of lands(field(k, d), 2)) expect(z - d, k + ' at ' + d).toBeLessThan(0.62)
    // And as long as nobody is that near he holds it by its end.
    lands(field('spear', 2.3)); tick(60)
    expect(Math.abs(g.hero().bout.at[16])).toBeLessThan(0.05)
  })

  it('what lies in his other hand strikes by its own button, with the other arm', () => {
    const f = field('axe', 1.25, 'machete'), hp = f.hp
    g.attack(s.gear.gun)
    let left = false; tick(60, () => { left ||= g.hero().bout.left && !!g.hero().bout.blow; return g.blowAt() === null })
    expect([left, f.hp < hp, FOES.walker.hp > 0]).toEqual([true, true, true])
  })
})
