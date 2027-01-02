// How he strikes: with every weapon in its own way, see strokes.js and melee.js. That no two of them look alike, that it hits before him and at the
// moment of the game, that nothing he holds goes through himself, that his hands stay on it and his feet where they stand, and that it is all gone afterwards.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import * as T from 'three'

vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })
// Before the modules of the game are read: they paint their materials on a canvas, and nobody loads a picture here.
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
})
// @ts-ignore: plain JS game module
import { ITEMS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { kitOut, reveal } from '../../sever/gearup.js'
// @ts-ignore: plain JS game module
import { createGleam, createJolt } from '../../sever/gleam.js'
// @ts-ignore: plain JS game module
import * as melee from '../../sever/melee.js'
// @ts-ignore: plain JS game module
import { item, pose, survivor } from '../../sever/models.js'
// @ts-ignore: plain JS game module
import * as people from '../../sever/people3d.js'
// @ts-ignore: plain JS game module
import { falls, passes, reel, thrown } from '../../sever/reel.js'
// @ts-ignore: plain JS game module
import { fitted } from '../../sever/inhand.js'
// @ts-ignore: plain JS game module
import { AT, LINE, SHAPE, kindOf, oneHanded, seriesOf } from '../../sever/strokes.js'

const GAME = resolve(process.cwd(), 'sever'), DT = 1 / 60, FULL = { body: 'jacket', legs: 'jeans', feet: 'boots', back: 'bigpack' }
beforeAll(() => { const b = readFileSync(GAME + '/people.bin'); people.take(JSON.parse(readFileSync(GAME + '/people.json', 'utf8')), b.buffer.slice(b.byteOffset, b.byteOffset + b.length), {}) })
// Everything he can strike with, and his fists.
const BLADES = Object.keys(ITEMS).filter((k) => ITEMS[k].slot === 'weapon' && !ITEMS[k].power && SHAPE[k]), ALL = ['', ...BLADES, 'knife', 'armyknife'], rate = (k: string) => (ITEMS[k]?.slot === 'weapon' ? ITEMS[k].rate : 0.5)
type How = { other?: string; left?: boolean; work?: string; dark?: boolean; gear?: Record<string, string> }

// A man with a clock, as the game moves him: the usual pose, at ease, then how he strikes.
function man(k: string, { other = '', left = false, work = '', dark = false, gear = FULL }: How = {}) {
  const s: any = { look: { sex: 0, skin: 0, tone: 0, hair: 0, beard: 1 }, gear: { ...Object.fromEntries(Object.entries(gear).map(([slot, v]) => [slot, { k: v, w: 1e6 }])), weapon: k ? { k, w: 9 } : null, gun: other ? { k: other, w: 9 } : null, quick: null } }
  const r = survivor(s), what = left ? other : k, long = rate(what), lands = melee.landsAt(what), me: any = { r, s, k, what, long, lands, t: 0, x: 0, z: 0, dir: 0, phase: 0, list: seriesOf(what, { one: left || oneHanded(k, other), work, dark, other: left ? k : other }) }
  kitOut(r, s)
  me.m = k ? fitted(item(k).mesh(r.hold), k) : null
  if (me.m) me.m.rotation.x = Math.PI / 2 - 0.25
  me.step = (o: any = {}, dt = DT) => {
    me.t += dt; me.phase += dt * (o.move || 0) * 10
    pose(r, { phase: me.phase, move: o.move || 0, idle: me.t, crouch: o.crouch || 0 }); people.stand(r, me.t, o.calm || 0, { tool: k })
    const on = reveal(r, 'weapon', other ? 'gun' : '', 0)
    people.hands(r, { tool: k, other: on })
    const mine = melee.fight(r, dt, { tool: k, other: on, lands, long, left, work, dark, ready: !work, x: me.x, z: me.z, dir: me.dir, phase: me.phase, ...o })
    r.g.position.set(me.x, 0, me.z); r.g.rotation.y = melee.lookOf(r, me.dir); r.g.updateMatrixWorld(true)
    return mine
  }
  // One whole blow that hits something. see: after every picture, with how far he is, from 0 to 1.
  me.blow = (see: (u: number) => void = () => {}, o: any = {}, dt = DT) => { let hit = false; for (let v = long; v > 0; v -= dt) { if (!hit && 1 - v / long >= lands) { hit = true; melee.landed(r, what) } me.step({ swing: v, ...o }, dt); see(1 - v / long) } }
  me.tool = () => (left ? r.kit.list.find((v: any) => v.k === other && v.hand)?.hand.children[0] : me.m)
  me.end = () => { const t = me.tool(); return t ? new T.Vector3(0, SHAPE[what][1], 0).applyMatrix4(t.matrixWorld) : new T.Vector3(0, -0.06, 0.03).applyMatrix4(r.arms[left ? 0 : 1].hand.matrixWorld) }
  me.feet = () => r.legs.map((l: any) => new T.Vector3(0, -0.46, 0.085).applyMatrix4(l.low.matrixWorld))
  for (let i = 0; i < 40; i++) me.step({}, DT)
  return me
}

describe('Sever blows', () => {
  it('every weapon has its own stance, its own walk and two or three blows that differ, and no two weapons strike alike', () => {
    expect(BLADES.length).toBeGreaterThan(11)
    const ways: Record<string, number[][]> = {}
    for (const k of ALL) {
      expect([k, kindOf(k).own || !k, kindOf(k).own || !k]).toEqual([k, true, true])
      const me = man(k); expect(me.list.length, k).toBeGreaterThan(1)
      ways[k] = me.list.map(() => { const out: number[] = []; let i = 0; me.blow((u: number) => { if (u >= [0.3, 0.42, 0.5, 0.62][i]) { out.push(...me.end().toArray()); i++ } }); return out })
      // One blow does not look like the one before it.
      for (let i = 1; i < ways[k].length; i++) expect(far(ways[k][i], ways[k][i - 1]), k + ' ' + i).toBeGreaterThan(0.16)
    }
    for (const a of ALL) for (const b of ALL) if (a < b && kindOf(a).like !== b && kindOf(b).like !== a && !(kindOf(a).like && kindOf(a).like === kindOf(b).like)) expect(Math.max(...ways[a].slice(0, 2).map((v, i) => far(v, ways[b][i]))), a + ' and ' + b).toBeGreaterThan(0.2)
  })
  // How far apart the ends of two things are on the average, in metres, at the same moments.
  const far = (a: number[], b: number[]) => { let d = 0; for (let i = 0; i < a.length; i += 3) d += Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2]); return d / (a.length / 3) }

  const PAIRS: [string, How][] = [...ALL.map((k): [string, How] => [k, {}]), ['axe', { other: 'machete' }], ['axe', { other: 'machete', left: true }], ['bat', { other: 'wrench' }], ['bat', { other: 'wrench', left: true }], ['nailbat', { other: 'crowbar' }], ['nailbat', { other: 'crowbar', left: true }], ['machete', { other: 'sabre', left: true }], ['sabre', { other: 'axe' }], ['pistol', { other: 'machete', left: true }]]
  it.each(PAIRS)('%s %j: it hits before him at the moment of the game, his hands are on it, and nothing of it goes through himself', (k, how) => {
    const me = man(k, how), { r } = me, two = !how.left && !oneHanded(k, how.other || ''), shape = SHAPE[me.what], back = new T.Matrix4(), top = new T.Matrix4(), p = new T.Vector3()
    const look = (u: number) => {
      // His knees and his elbows bend one way only.
      for (const l of r.legs) expect(l.low.rotation.x).toBeGreaterThan(-1e-6)
      for (const a of r.arms) expect(a.low.rotation.x).toBeLessThan(1e-6)
      const tool = me.tool()
      if (!tool) return
      if (two && r.bout.at[AT.join] > 0.99) { const a = new T.Vector3().applyMatrix4(tool.matrixWorld), b = new T.Vector3(0, 1, 0).applyMatrix4(tool.matrixWorld), near = new T.Vector3(); for (const i of [0, 1]) { const h = new T.Vector3(0, i ? -0.03 : -0.045, i ? 0.03 : 0.026).applyMatrix4(r.arms[i].hand.matrixWorld); new T.Line3(a, b).closestPointToPoint(h, false, near); expect(near.distanceTo(h), 'hand ' + i + ' at ' + u.toFixed(2)).toBeLessThan(0.03) } }
      back.copy(r.torso.matrixWorld).invert().multiply(tool.matrixWorld); top.copy(r.head.matrixWorld).invert().multiply(tool.matrixWorld)
      for (let y = shape[0]; y <= shape[1]; y += 0.05) {
        p.set(0, y, 0).applyMatrix4(back);
        // An oval for his trunk, a box for the largest backpack, a ball for his head. A finger's breadth is allowed.
        if (p.y > 0 && p.y < 0.5) expect(Math.hypot(p.x / 0.17, p.z / 0.14), 'trunk at ' + u.toFixed(2) + ', ' + y.toFixed(2)).toBeGreaterThan(0.77)
        expect(p.x > -0.24 && p.x < 0.19 && p.y > 0.07 && p.y < 0.66 && p.z > -0.42 && p.z < -0.17, 'backpack at ' + u.toFixed(2) + ', ' + y.toFixed(2)).toBe(false)
        expect(p.set(0, y, 0).applyMatrix4(top).distanceTo(new T.Vector3(0, 0.14, 0)), 'head at ' + u.toFixed(2) + ', ' + y.toFixed(2)).toBeGreaterThan(0.1)
        expect(p.set(0, y, 0).applyMatrix4(tool.matrixWorld).y, 'ground at ' + u.toFixed(2)).toBeGreaterThan(-0.09)
      }
    }
    for (let n = 0; n < me.list.length + 1; n++) { let hit: any = null; me.blow((u: number) => { look(u); if (!hit && u >= me.lands) hit = me.end() }); if (me.what || n % 3 !== 1) expect([hit.z > 0.5, Math.abs(hit.x) < 0.62, hit.y > 0.05 && hit.y < 1.95], k + ' blow ' + (n + 1) + ' ends at ' + hit.toArray().map((v: number) => v.toFixed(2))).toEqual([true, true, true]) }
    for (let i = 0; i < 40; i++) { me.step(); look(i / 40) }
  })

  it('it begins in his hips, his trunk follows and the weapon comes last and fast', () => {
    for (const k of ['bat', 'machete', 'sabre']) {
      const me = man(k), turn = (o: any) => { const v = new T.Vector3(0, 0, 1).applyQuaternion(o.getWorldQuaternion(new T.Quaternion())); return Math.atan2(v.x, v.z) }, hips: number[] = [], trunk: number[] = [], tip: number[] = []; let was = me.end()
      me.blow(() => { hips.push(turn(me.r.hips)); trunk.push(turn(me.r.torso)); const now = me.end(); tip.push(now.distanceTo(was)); was = now })
      // When each of them turns fastest before it hits.
      const quick = (l: number[]) => { let best = 0, at = 0; for (let i = 1; i < Math.ceil(l.length * 0.56); i++) { const d = Math.abs(l[i] - l[i - 1]); if (d > best) { best = d; at = i } } return at }, last = tip.slice(0, Math.ceil(tip.length * 0.6)), at = last.indexOf(Math.max(...last))
      expect([quick(hips) <= quick(trunk), quick(trunk) <= at, Math.max(...last) / DT > 7], k + ' ' + [quick(hips), quick(trunk), at]).toEqual([true, true, true])
    }
  })

  it('his feet stand where they stand, and one of them goes forward with the blow, through the air', () => {
    for (const k of ['axe', 'bat', 'spear', 'sledge', 'machete', 'sabre', '']) {
      const me = man(k); let was = me.feet(), first = was, steps = 0
      me.blow(() => { const now = me.feet(); now.forEach((p: any, i: number) => { expect(p.y, k).toBeGreaterThan(-0.02); const d = Math.hypot(p.x - was[i].x, p.z - was[i].z); if (p.y < 0.006 && was[i].y < 0.006) expect(d, k + ' slides').toBeLessThan(0.006); steps = Math.max(steps, p.z - first[i].z) }); was = now })
      expect(steps, k).toBeGreaterThan(0.07)
    }
  })

  it('the next blow follows the one before as long as he goes on, and after a pause it is the first again', () => {
    const me = man('machete'), seen: number[] = [], one = () => { me.blow(); seen.push(me.r.bout.n) }
    for (let i = 0; i < 4; i++) one()
    for (let t = 0; t < 0.2; t += DT) me.step()
    one()
    for (let t = 0; t < 0.6; t += DT) me.step()
    one()
    expect(seen).toEqual([0, 1, 2, 0, 1, 0])
  })

  it('what is in his other hand strikes in the same way, as in a mirror', () => {
    const a = man('machete'), b = man('wrench', { other: 'machete', left: true }), one: number[] = [], two: number[] = []
    a.blow(() => one.push(...a.end().toArray())); b.blow(() => { const p = b.end(); two.push(-p.x, p.y, p.z) })
    const from = Math.floor(one.length / 3 / 4) * 3
    expect(far(one.slice(from), two.slice(from))).toBeLessThan(0.09)
  })

  it('what he has hit stops him for two or three pictures, and the blow takes no longer for it', () => {
    const me = man('bat'), plain = man('bat'), ends: any[] = []
    for (let v = me.long, hit = false; v > 0; v -= DT) { if (!hit && 1 - v / me.long >= me.lands) { melee.landed(me.r, 'bat'); hit = true } me.step({ swing: v }); plain.step({ swing: v }); ends.push([me.end(), plain.end()]) }
    const at = ends.findIndex((_, i) => 1 - (me.long - i * DT) / me.long >= me.lands), still = ends.slice(at, at + 6).filter(([p], i) => i && p.distanceTo(ends[at + i - 1][0]) < 0.004).length
    expect([still >= 1 && still <= 4, ends[at][0].distanceTo(ends[at - 1][0]) > 0.02, ends.at(-1)[0].distanceTo(ends.at(-1)[1]) < 0.01], 'still for ' + still).toEqual([true, true, true])
    expect([melee.STOP.light, melee.STOP.heavy].every((v) => v > 1.9 / 60 && v < 4 / 60)).toBe(true)
  })

  it('how he holds a gun is no business of this, but with one in his hand he strikes all the same', () => {
    for (const k of ['pistol', 'smg', 'rifle']) {
      expect(kindOf(k).own, k).toBe(false)
      const me = man(k); let mine = true
      for (let i = 0; i < 20; i++) mine = me.step()
      expect([mine, me.r.bout?.w || 0], k).toEqual([false, 0])
      const was = me.r.arms[1].hand.getWorldPosition(new T.Vector3()); let far = 0
      me.blow(() => { far = Math.max(far, me.r.arms[1].hand.getWorldPosition(new T.Vector3()).distanceTo(was)) })
      expect(far, k).toBeGreaterThan(0.25)
      for (let i = 0; i < 60; i++) mine = me.step({ ready: false, calm: 1 })
      expect(mine, k).toBe(false)
    }
  })

  it('he walks on with his own legs while he strikes, and carries it in its own way', () => {
    const hand = (k: string) => { const me = man(k); for (let i = 0; i < 40; i++) me.step({ move: 1, ready: false }); return [...me.end().toArray()] }
    const all = ['axe', 'bat', 'spear', 'sledge', 'machete', 'sabre', 'crowbar'].map(hand)
    for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) expect(far(all[i], all[j])).toBeGreaterThan(0.08)
    const me = man('axe'), legs = () => me.r.legs.map((l: any) => l.up.rotation.x), plain = man('bat')
    for (let i = 0; i < 30; i++) me.step({ move: 0.8 })
    me.blow(() => {}, { move: 0.8 }); pose(plain.r, { phase: me.phase, move: 0.8, idle: me.t })
    legs().forEach((v: number, i: number) => expect(v).toBeCloseTo(plain.r.legs[i].up.rotation.x, 1))
  })

  it('a tree is felled from the side and into the same notch, stone is broken from above: that is work', () => {
    const tree = man('axe', { work: 'tree' }), marks: any[] = [], side: number[] = []
    for (let n = 0; n < 4; n++) { let hit: any = null, far = 0; tree.blow((u: number) => { const p = tree.end(); if (u > 0.3 && u < tree.lands && p.y < 1.7) far = Math.min(far, p.x); if (!hit && u >= tree.lands) hit = p }); marks.push(hit); side.push(far) }
    for (const m of marks.slice(1)) expect(m.distanceTo(marks[1])).toBeLessThan(0.03)
    expect([marks[1].y > 0.7 && marks[1].y < 1.15, side[1] < -0.45]).toEqual([true, true])
    const ore = man('pick', { work: 'ore' }); let high = 0, low = 9
    ore.blow(); ore.blow((u: number) => { const p = ore.end(); if (u < 0.4) high = Math.max(high, p.y); if (Math.abs(u - ore.lands) < 0.05) low = Math.min(low, p.y) })
    expect([high > 1.9, low < 0.95]).toEqual([true, true])
  })

  it('out of the dark there is only one thrust, and his other hand lies on the shoulder before him', () => {
    const me = man('knife', { dark: true }); expect(me.list.length).toBe(1)
    // Whoever stands within reach of the real knife: it is half as long as its drawing, so he comes nearer by what is missing.
    me.blow((u: number) => { if (Math.abs(u - 0.5) < 0.03) { const h = new T.Vector3(0, -0.05, 0.03).applyMatrix4(me.r.arms[0].hand.matrixWorld); expect([h.y > 1.2, h.z > 0.45, me.end().z > 0.8]).toEqual([true, true, true]) } }, { gap: 0.7 })
  })

  it('when his hands are needed for something else, or he stands at ease, nothing of it is left on him', () => {
    for (const end of [{ off: true }, { ready: false, calm: 1 }]) {
      const me = man('bat'); me.blow()
      let mine = true
      for (let i = 0; i < 90; i++) mine = me.step(end)
      expect([mine, me.r.hips.rotation.x, me.r.hips.rotation.y, me.r.hips.position.z].map((v) => (typeof v === 'number' ? v + 0 : v))).toEqual([false, 0, 0, 0])
    }
    // Without anything in his hands and nobody near his arms hang as they always have.
    const me = man(''); let mine = true
    for (let i = 0; i < 90; i++) mine = me.step({ ready: false, calm: Math.min(1, i / 20) })
    expect(mine).toBe(false)
  })

  it('whoever is hit stands still as long as the one who struck, loses no time by it, and is thrown where the weapon went', () => {
    const f: any = { dir: 0, rig: null }
    thrown(f, 1, 0, 0, 1, melee.STOP.heavy)
    let real = 0, his = 0, still = 0
    for (let i = 0; i < 60; i++) { real += DT; const d = passes(f, DT); his += d; if (!d) still++ }
    expect([still >= 2 && still <= 4, Math.abs(real - his) < 1e-6]).toEqual([true, true])
    const r = survivor({ look: { sex: 0, skin: 0, tone: 0, hair: 0, beard: 1 }, gear: { weapon: null } }), head = () => { r.g.updateMatrixWorld(true); return new T.Vector3(0, 0.15, 0).applyMatrix4(r.head.matrixWorld) }
    for (const [x, z] of [[1, 0], [-1, 0], [0, -1]]) { pose(r, {}); const a = head(); f.rig = r; thrown(f, x, z, 0, 1, 0); for (let i = 0; i < 4; i++) { pose(r, {}); reel(f, DT) } const b = head(); expect((b.x - a.x) * x + (b.z - a.z) * z, [x, z].join()).toBeGreaterThan(0.1) }
    // On his back with his feet towards the blow, or on his face when it came from behind.
    const back = falls(f, 0, -2), face = falls(f, 0.2, 2)
    expect([back.on, Math.cos(back.turn) > 0.999, face.on, Math.cos(face.turn) > 0.98]).toEqual([1, true, -1, true])
  })

  it('the light behind a blade is round, also after it has stood still in somebody', () => {
    for (const k of ALL.filter((k) => LINE[k])) {
      const me = man(k), last = new T.Vector3(); let on = false, far = 0, n = 0
      me.blow(() => {
        const b = me.r.bout
        if (!b.flies) return void (on = false)
        for (let i = 0; i < b.many; i++) { if (on) far = Math.max(far, last.distanceTo(b.tips[i])); last.copy(b.tips[i]); on = true; n++ }
      })
      expect([far < 0.34, n > 3, n < 90], `${k}: ${far.toFixed(2)} ${n}`).toEqual([true, true, true])
    }
  })

  it('the light behind a blade is one small mesh that is only there while it flies', () => {
    const scene = new T.Scene(), g = createGleam(scene), me = man('sabre'), mesh: any = scene.children[0]
    expect([scene.children.length, mesh.visible, mesh.geometry.attributes.position.count < 300]).toEqual([1, false, true])
    let on = 0
    me.blow(() => { if (me.r.bout.flies) g.follow(me, me.r.bout, 0); g.step(DT); on += +mesh.visible })
    expect([on > 4, [...mesh.geometry.attributes.position.array].every(Number.isFinite), Math.max(...mesh.geometry.attributes.fade.array) <= 1]).toEqual([true, true, true])
    for (let i = 0; i < 20; i++) g.step(DT)
    expect(mesh.visible).toBe(false)
    const j = createJolt(); let much = 0
    j.hit(0.16); for (let i = 0; i < 60; i++) { j.step(DT); much = Math.max(much, Math.abs(j.y)) }
    expect([much > 0.05 && much < 0.16, j.y === 0]).toEqual([true, true])
  })
})
