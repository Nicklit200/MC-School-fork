import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import * as labor from '../../sever/labor.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { RECIPES } from '../../sever/data.js'

// Somebody who never draws his thumb over the glass: he only taps, three times a second, on what catches his eye. He has to get through as well. It stands behind inTheGame() in the file of a dish, so the game is
// there already. eye(): where he looks now, or nothing: the middle of the picture. most: so many seconds it takes him at most.
export function onlyTaps(k: string, most: number, eye: (now: any) => [number, number] | null | undefined) {
  describe('Sever: cooked with taps alone: ' + k, () => {
    it('comes out right, and does not take him much longer', () => {
      const g = (window as any).sever, s = g.s, now = () => g.crafts.now, cost = Object.entries(RECIPES[k].cost as Record<string, number>); let dice = 4711, told: any, t = 0
      vi.spyOn(Math, 'random').mockImplementation(() => (dice = (dice * 16807) % 2147483647) / 2147483647); Object.assign(window, { innerWidth: 852, innerHeight: 393 })
      if (g.panel.mode) g.panel.close(true); s.chest.length = 0; s.bag.fill(null); Object.assign(s, { zone: 0, wave: 0, stove: { t: 'stove' } }); Object.assign(s.estate, { kitchen: 2, house: 1 }); Object.assign(s.count, { ['go:' + k]: 2, ['by:' + k]: 6, ['table:' + k]: 2, ['clean:' + k]: 0 })
      for (const [i, n] of cost) s.chest.push(inv.make(i, n * 3)); expect([labor.start(s, 'stove', k, 3), g.crafts.open('stove')]).toEqual([true, true])
      const put = (type: string, [x, y]: [number, number]) => now()?.el.dispatchEvent(Object.assign(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true }), { pointerId: 3, pointerType: 'touch', isPrimary: true })), run = (sec: number) => { for (let u = 0; u < sec && g.crafts.on; u += 1 / 60, t += 1 / 60) { g.crafts.frame(1 / 60); const q = now()?.k.log?.[0]; if (q?.skill !== undefined) told = q } }
      while (g.crafts.on && t < 90) { const p = eye(now()) || [470, 215]; put('pointerdown', p); run(0.1); put('pointerup', p); run(0.23) }
      vi.restoreAllMocks(); console.info(k, 'with taps alone', t.toFixed(1) + ' s', JSON.stringify(told))
      expect([g.crafts.on, told?.skill, s.chest.filter((q: any) => q?.k === k).reduce((a: number, q: any) => a + q.n, 0)]).toEqual([false, 1, labor.yieldOf(3, 1)]); expect(t).toBeLessThan(most)
    })
  })
}
