import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import * as T from 'three'
// @ts-ignore: plain JS game module
import { ITEMS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { HOLD } from '../../sever/gunmoves.js'

// From a blow to a shot and back, in the whole game: each of the two halves has tests of its own (severMelee, severGunplay), here is what lies between them. Nothing he has jumps from one
// place to another, his hand is on whatever it brings, and nobody turns around within one picture.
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
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} compile() {} render() {}
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})

let g: any, s: any
const DT = 1 / 60, tick = (n = 1, each?: (i: number) => unknown) => { for (let i = 0; i < n; i++) { g.update(DT); g.animate(DT); if (each?.(i)) return i } return n }
const $ = (id: string) => document.getElementById(id) as HTMLButtonElement, press = (id: string, on = true) => { if (on) $(id).onpointerdown!({ pointerId: 1, preventDefault() {} } as never); else $(id).onlostpointercapture!({} as never) }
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
// An open field, and somebody stands before him who does nothing. a, b: what is in his first hand and in the second one.
function field(a: string, b: string, d = 1.3) {
  for (const id of ['hit', 'fire', 'off']) press(id, false)
  for (const f of g.foes.splice(0)) f.g.removeFromParent()
  const own = (k: string) => (k ? { k, n: 1, w: 1e6 } : null)
  Object.assign(s, { x: 0, z: 0, l: 0, hp: 100, food: 100, water: 100, skills: {}, steady: false }); Object.assign(s.gear, { knife: null, back: { k: 'pack', n: 1 }, quick: null, weapon: own(a), gun: own(b) })
  g.setSneak(false); g.setAuto(false); g.stick(0, 0); g.changed(true); g.face(0)
  // Whatever fight there was is over.
  tick(400)
  const f = g.spawn('walker', 0, d, { guard: true }); Object.assign(f, { dir: Math.PI, hp: 1e6, alert: true, wait: 1e6, stun: 1e6 }); f.spec = { ...f.spec, speed: 0, armor: 0 }
  tick(20)
  return f
}
const V = () => new T.Vector3(), Q = () => new T.Quaternion()
const seen = (m: any) => { for (let o = m; o; o = o.parent) { if (!o.visible) return false; if (o === g.hero().g) return true } return false }
// Where each of his things is right now, as he sees it: in his hand, on its way back, in the other hand, or hanging on him.
function things() {
  const r = g.hero(), inv = r.g.matrixWorld.clone(), all: { k: string, where: string, p: any }[] = []
  r.g.updateMatrixWorld(true); inv.copy(r.g.matrixWorld).invert()
  const put = (k: string, where: string, m: any) => { if (m && seen(m)) all.push({ k, where, p: m.getWorldPosition(V()).applyMatrix4(inv) }) }
  put(g.held()?.k, 'hand', g.held()?.m); put(g.guns.sling.putting?.k, 'goes', g.guns.sling.putting?.mesh)
  for (const o of r.kit.list) { put(o.k, 'left', o.hand); put(o.k, 'hangs', o.away?.userData.thing || o.away) }
  return all
}
const ahead = (o: any) => V().set(0, 0, 1).applyQuaternion(o.getWorldQuaternion(Q()))
// How far his fist is from the place on a thing where it belongs: the grip of a gun, and anywhere along a shaft.
const fist = () => g.hero().arms[1].hand.localToWorld(V().set(0, -0.03, 0.03))
const off = (k: string, m: any) => { g.hero().g.updateMatrixWorld(true); m.updateWorldMatrix(true, false); const f = fist(); return Math.min(...(HOLD[k] ? [[HOLD[k].grip[0], HOLD[k].grip[1]]] : Array.from({ length: 50 }, (_, i) => [i * 0.02, 0])).map(([y, z]) => m.localToWorld(V().set(0, y, z)).distanceTo(f))) }

describe('Sever: from a blow to a shot and back', () => {
  it('nobody turns around within one picture, and nothing jumps from one place to another', () => {
    const bad: string[] = []
    for (const [a, b] of [['bat', 'smg'], ['axe', 'pistol'], ['sledge', 'shotgun'], ['pistol', 'axe'], ['rifle', 'sabre']]) {
      field(a, b)
      let was: any = null
      const look = (name: string) => () => {
        const now = { chest: ahead(g.hero().torso), waist: ahead(g.hero().hips), all: things() }, u = g.blowAt(), flies = u !== null && u > 0.28 && u < 0.72
        for (const k of [a, b]) { const n = now.all.filter((o) => o.k === k).length; if (n !== 1) bad.push(a + '+' + b + ' ' + name + ': ' + k + ' is seen ' + n + ' times') }
        if (was && !flies) {
          for (const k of ['chest', 'waist'] as const) { const t = now[k].angleTo(was[k]); if (t > 0.5) bad.push(a + '+' + b + ' ' + name + ': his ' + k + ' turns by ' + t.toFixed(2)) }
          for (const o of now.all) { const d = was.all.find((v: any) => v.k === o.k)?.p.distanceTo(o.p); if (d > 0.55) bad.push(a + '+' + b + ' ' + name + ': ' + o.k + ' jumps ' + d.toFixed(2) + ' to ' + o.where) }
        }
        was = now
      }
      for (const [id, n] of [['hit', 50], ['fire', 50], ['hit', 50], ['fire', 12], ['hit', 40]] as [string, number][]) { press(id); tick(n, look(id)); press(id, false) }
      tick(150, look('after'))
    }
    expect(bad.slice(0, 8)).toEqual([])
  })

  it('no gun goes off before it is in his hands, and it does so as soon as ever', async () => {
    const { DRAW } = await import('../../sever/gunplay.js' as string), out: string[] = []
    for (const k of ['pistol', 'smg', 'shotgun', 'rifle', 'carbine']) {
      field('axe', k, 2.4)
      const n = g.guns.m.shots, place = g.hero().kit.list.find((o: any) => o.k === k).away.userData.place
      press('fire')
      const at = (tick(90, () => g.guns.m.shots > n) + 1) * DT, d = g.guns.sling.draw
      if (d && d.v < 0.94) out.push(k + ' shoots from its place at ' + d.v.toFixed(2))
      if (off(k, g.held().m) > 0.08) out.push(k + ': his hand is ' + off(k, g.held().m).toFixed(2) + ' away from it')
      if (Math.abs(at - DRAW[place]) > DT * 1.6) out.push(k + ' takes ' + at.toFixed(2) + ' instead of ' + DRAW[place])
      press('fire', false)
    }
    expect(out).toEqual([])
  })

  it('a shot while he is still getting his gun out does not leave it where it hangs', () => {
    const f = field('rifle', 'sabre', 1.6)
    // After the blow with the other one the rifle comes back at leisure, and in the middle of that he shoots.
    press('off'); if (!$('off').hidden) tick(1); press('off', false); g.attack(s.gear.gun); tick(60, () => g.blowAt() === null); tick(6)
    expect(g.guns.sling.busy && g.held().k).toBe('rifle')
    const n = g.guns.m.shots, hp = f.hp
    press('fire'); tick(60, () => g.guns.m.shots > n); press('fire', false)
    expect([g.guns.sling.draw?.v ?? 1, f.hp <= hp]).toEqual([expect.toSatisfy((v: number) => v > 0.94), true])
  })

  it('his hand goes to his belt for an axe and brings it, also while he walks', () => {
    for (const walks of [false, true]) {
      const f = field('axe', 'pistol', 2)
      press('fire'); tick(30); press('fire', false); f.g.removeFromParent(); g.foes.length = 0
      if (walks) g.stick(0.5, 0.5)
      expect(tick(400, () => g.held().k === 'axe')).toBeLessThan(400)
      let puts = 9, takes = 9, there = false
      tick(70, () => {
        const { putting, draw } = g.guns.sling
        if (putting && putting.v < 0.1 && putting.v > 0) puts = Math.min(puts, off('pistol', putting.mesh))
        if (draw && !putting && Math.abs(draw.v) < 0.06) takes = Math.min(takes, off('axe', draw.v > 0 ? draw.mesh : draw.node))
        there ||= !!draw && draw.v > 0
      })
      g.stick(0, 0)
      expect([puts < 0.06, takes < 0.12, there, g.guns.sling.busy], (walks ? 'walking ' : 'standing ') + puts.toFixed(2) + ' ' + takes.toFixed(2)).toEqual([true, true, true, false])
    }
  })

  it('what he strikes with is snatched from where it hangs, and sits in his hand long before it lands', () => {
    for (const k of ['axe', 'sledge', 'machete', 'spear']) {
      field(k, 'pistol', k === 'spear' ? 1.8 : 1.3)
      press('fire'); tick(40); press('fire', false)
      expect(g.held().k).toBe('pistol')
      g.attack()
      expect([g.held().k, g.guns.sling.draw?.v < 0], k).toEqual([k, true])
      tick(60, () => g.blowAt() >= 0.4)
      expect(g.guns.draws, k + ' is not in his hand yet').toBe(false)
    }
  })

  it('after two guns have changed their places each of them goes to its own', () => {
    field('pistol', 'smg', 2.4)
    for (const [k, other] of [['smg', 'pistol'], ['pistol', 'smg']]) {
      press('off'); press('off', false)
      const { putting, draw } = g.guns.sling
      expect([g.held().k, putting?.k, draw?.k, putting?.place, draw?.place]).toEqual([k, other, k, other === 'pistol' ? 'thigh' : 'chest', k === 'pistol' ? 'thigh' : 'chest'])
      tick(70, () => { const n = things(); expect([n.filter((o) => o.k === 'pistol').length, n.filter((o) => o.k === 'smg').length]).toEqual([1, 1]) })
    }
  })

  it('two pistols of the same kind are two things: one tap puts the empty one away and brings the other one', () => {
    field('pistol', 'pistol', 2.4)
    const [a, b] = [s.gear.weapon, s.gear.gun], side = (o: any) => g.hero().kit.list.find((v: any) => v.of === o).at.join(''), before = [side(a), side(b)]
    expect([g.held().o === a, before[0] !== before[1]]).toEqual([true, true])
    press('off'); press('off', false)
    expect([g.held().o === b, g.guns.sling.putting?.k, g.guns.sling.draw?.k, g.loader.left]).toEqual([true, 'pistol', 'pistol', ITEMS.pistol.mag])
    tick(70, () => { expect(things().filter((o) => o.k === 'pistol').length).toBe(2) })
    expect([[side(a), side(b)], g.guns.sling.busy, things().find((o) => o.where === 'hangs')!.p.x < 0]).toEqual([before, false, before[0] === 'thigh-1'])
  })

  it('two long guns cross on his back: each keeps its own shoulder when they change places, none of them jumps over to the other one', () => {
    field('rifle', 'shotgun', 2.4)
    const at = (k: string) => g.hero().kit.list.find((o: any) => o.k === k).at.join(''), before = [at('rifle'), at('shotgun')]
    for (let i = 0; i < 2; i++) {
      const was = things().find((o) => o.where === 'hangs')!
      press('off'); press('off', false); tick(1)
      const now = things().find((o) => o.k === was.k)!
      expect([[at('rifle'), at('shotgun')], now.where, now.p.distanceTo(was.p) < 0.1]).toEqual([before, 'hangs', true])
      tick(70)
      expect([g.held().k, g.guns.sling.busy]).toEqual([was.k, false])
    }
  })

  it('a tool that lies in his backpack comes out of it over his shoulder, and the knife out of its sheath', () => {
    for (const back of [true, false]) {
      field('pistol', '', 3)
      if (!back) { s.gear.back = null; g.changed(true); tick(5) }
      const axe = new T.Group(); g.hero().hold.add(axe); g.guns.plan(0.3, false)
      g.guns.change(null, { k: 'axe', look: 'axe', p: '', m: axe, o: null })
      // Without a backpack there is no place on him it could come from: then it is in his hand.
      expect([g.guns.sling.draw?.place, axe.visible]).toEqual(back ? ['back', false] : [undefined, true])
      g.changed(true)
    }
    const f = field('bat', '', 0.95); s.gear.knife = { k: 'knife', n: 1 }; g.changed(true); g.setSneak(true); tick(30)
    Object.assign(f, { alert: false, calm: 0, dir: 0, stun: 0 }); f.spec.sight = 0; g.attack()
    expect([g.held().k, g.guns.sling.draw?.k, g.guns.sling.draw?.place]).toEqual(['knife', 'knife', 'belt'])
    tick(60, () => g.blowAt() >= 0.4)
    expect(g.guns.draws).toBe(false)
    g.setSneak(false)
  })

  it('the strap before his chest is there as long as the gun hangs on it, and does not stick out into the air without it', () => {
    field('axe', 'smg', 2.4)
    const o = g.hero().kit.list.find((v: any) => v.k === 'smg'), strap = o.away.userData.on.userData.strap
    expect([o.away.visible, strap.visible]).toEqual([true, true])
    press('fire'); tick(40)
    expect([g.guns.draws, o.away.visible, strap.visible]).toEqual([false, false, false])
    // As long as somebody is near he keeps it in his hands.
    press('fire', false); for (const f of g.foes.splice(0)) f.g.removeFromParent()
    tick(400, () => g.held().k === 'axe' && !g.guns.sling.busy)
    expect([o.away.visible, strap.visible]).toEqual([true, true])
  })

  it('no two of his guns sound alike when they go off', () => {
    const all = Object.keys(HOLD).map((k) => ITEMS[k].sound || (ITEMS[k].spread ? 'blast' : 'shot'))
    expect(new Set(all).size, all.join()).toBe(all.length)
  })

  it('as long as his thumb stays on the button of the second weapon he does not put it away between two blows', () => {
    field('rifle', 'sabre', 1.5)
    press('hit')
    const held = new Set<string>(); tick(150, () => { held.add(g.held()?.k); return false })
    press('hit', false)
    expect([...held]).toEqual(['sabre'])
    tick(90)
    expect([g.held().k, ITEMS.rifle.slot]).toEqual(['rifle', 'gun'])
  })
})
