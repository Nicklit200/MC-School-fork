import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: no types for it here
import * as T from 'three'

// A gun in the hands of somebody else, far away: few triangles, and it is as long and as high as the real one.
vi.hoisted(() => {
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (/ImageData/.test(k) ? (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } } : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
})
const many = (g: any) => { let n = 0; g.traverse((m: any) => { if (m.isMesh) n += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3 }); return n }
const size = (g: any) => new T.Box3().setFromObject(g, true).getSize(new T.Vector3())

describe('Sever: a gun far away', () => {
  it('has hardly any corners, and the length and the height of the real one', async () => {
    // @ts-ignore: plain JS game module
    const { distant } = await import('../../sever/gunfar.js')
    // @ts-ignore: plain JS game module
    const { live } = await import('../../sever/gunlive.js')
    for (const k of ['smg', 'rifle', 'shotgun', 'carbine']) {
      const far = distant(k), real = live(k, true), a = size(far), b = size(real)
      expect(many(far), k).toBeLessThan(240)
      // Only thin things may be missing: a sight, the end of a strap.
      expect([Math.abs(a.y - b.y) < b.y * 0.12, Math.abs(a.z - b.z) < b.z * 0.25], k).toEqual([true, true])
      // Both point the same way, and all of them share what has been made once.
      expect(far.userData.live.mouth.distanceTo(real.userData.live.mouth), k).toBeLessThan(0.1)
      expect(distant(k).children[0].geometry).toBe(far.children[0].geometry)
    }
    // The magazine comes out of it.
    const g = distant('smg')
    g.userData.live.set({ mag: 0 })
    expect(g.userData.live.part.mag.visible).toBe(false)
  })
})
