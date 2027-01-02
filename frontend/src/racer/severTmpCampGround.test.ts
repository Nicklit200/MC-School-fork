import { expect, it, vi } from 'vitest'
import { writeFileSync } from 'node:fs'
// @ts-ignore
import { Group } from 'three'
// @ts-ignore
import { createWorld } from '../../sever/world.js'
// @ts-ignore
import { fresh } from '../../sever/inventory.js'
// @ts-ignore
import { spotsOf } from '../../sever/atlas.js'
// @ts-ignore
import { LANDS } from '../../sever/wild.js'
// @ts-ignore
import { KINDS } from '../../sever/events.js'
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
})
vi.setConfig({ testTimeout: 900000, hookTimeout: 60000 })
// Where the fire of a camp stands: how high the ground is under it and around it, what stands near it or between his eye and the tents.
it('looks at the ground of every camp', async () => {
  const out: any[] = [], many = +(process.env.MANY || 6)
  for (const zone of Object.keys(LANDS).map(Number)) for (const ground of Object.keys(LANDS[zone].grounds)) for (let n = 1; n <= many; n++) {
    if (!KINDS.camp.often[zone]) continue
    const s = Object.assign(fresh(), { zone, trips: n }) as any
    s.wild = { zone, spot: spotsOf(zone)[0].id, seed: n * 104729 + 17 + zone * 101, ground, sky: 'day', event: 'camp', trips: 4, dry: 0, last: [] }
    const w = createWorld(new Group(), s, true) as any, o = w.objects.find((v: any) => v.t === 'fire'), W = w.place.W
    const at = (a: number, c: number) => { const t = o.sits; return [o.x + Math.cos(t) * a + Math.sin(t) * c, o.z - Math.sin(t) * a + Math.cos(t) * c] }
    const high = new Set<number>(); for (let a = -0.75; a <= 0.76; a += 0.25) for (let c = -0.75; c <= 1.3; c += 0.25) high.add(+w.place.floor(...at(a, c), 0).toFixed(2))
    // What stands in the way of his eye: trees and big things from behind his back to 3 m before the fire.
    const inway = w.objects.filter((v: any) => v !== o && v.g && !v.camp && Math.hypot(v.x - o.x, v.z - o.z) < 2.9).map((v: any) => v.t + ' ' + Math.hypot(v.x - o.x, v.z - o.z).toFixed(1))
    const solid = W.solids.filter((v: any) => !v.l && Math.hypot(v.x - o.x, v.z - o.z) - Math.max(v.round || 0, Math.min(v.hw, v.hd)) < 1.9 && !(v.round === 0.5)).map((v: any) => [v.h, +v.hw.toFixed(1), +v.hd.toFixed(1), +Math.hypot(v.x - o.x, v.z - o.z).toFixed(1)].join('/'))
    out.push({ zone, ground, n, seed: s.wild.seed, high: [...high].sort(), mid: w.place.floor(o.x, o.z, 0), inway, solid, back: [W.stage.x, W.stage.z] })
    await new Promise((d) => setTimeout(d, 0))
  }
  writeFileSync(process.env.OUT!, JSON.stringify(out))
  expect(out.length).toBeGreaterThan(1)
})
