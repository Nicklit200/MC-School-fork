// A robot's finger on the large pictures of bicycle, motorcycle and car, see rigview.js: it pulls things out of the inventory at the left
// edge and lets go of them, as he does. In the tests nothing is laid out, so the cells get the places they have on his phone.
const plain = Element.prototype.getBoundingClientRect, box = (left: number, top: number, width: number, height: number) => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON() {} }) as DOMRect
Element.prototype.getBoundingClientRect = function (this: Element) {
  const rig = this.closest?.('#rig')
  if (!rig) return plain.call(this)
  if (this.matches('.bag, .rows')) return box(12, 47, 169, 321)
  if (this.matches('.cell')) {
    const all = [...rig.querySelectorAll('.cells')], i = [...this.parentElement!.children].indexOf(this), above = all.slice(0, all.indexOf(this.parentElement!)).reduce((a, e) => a + Math.ceil(e.children.length / 4) * 43 + 18, 62)
    return box(12 + (i % 4) * 43, above + Math.floor(i / 4) * 43, 40, 40)
  }
  return plain.call(this)
}

export const DT = 1 / 30
// now: the picture that is open, tick: so many seconds of it go by. id: which finger it is.
export function finger(now: () => any, tick: (seconds: number) => void, id = 7) {
  const el = () => document.querySelector('#rig') as HTMLElement
  let x = 0, y = 0
  const ev = (type: string, on: Element = el()) => on?.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, detail: 1 }), { pointerId: id, pointerType: 'touch' }))
  const cell = (p: string, from = '') => [...document.querySelectorAll('#rig [data-cell][data-p="' + p + '"]')].find((e) => (e as HTMLElement).dataset.cell!.startsWith(from) && !/none|away/.test(e.className)) as HTMLElement
  const mid = (e: Element) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }
  const f = {
    cell, ev,
    get hand() { return now()?.work.bag.hand },
    get at() { return [x, y] },
    down(e: Element, X?: number, Y?: number) { [x, y] = X === undefined ? mid(e) : [X, Y!]; ev('pointerdown', e) },
    // So many pixels in a second, as a thumb goes.
    to(X: number, Y: number, speed = 800) { for (let i = 0; i < 200; i++) { const d = Math.hypot(X - x, Y - y), u = Math.min(1, (speed * DT) / (d || 1)); x += (X - x) * u; y += (Y - y) * u; ev('pointermove'); tick(DT); if (u >= 1) break } },
    up() { ev('pointerup') },
    cancel() { ev('pointercancel') },
    tap(e: Element) { f.down(e); tick(DT); f.up() },
    touch(X: number, Y: number) { f.down(el(), X, Y); tick(DT); f.up() },
    // Out of its cell, from: "bag" or "home".
    take(p: string, from = '') { const e = cell(p, from); if (!e) throw new Error('not there: ' + p); f.down(e); tick(DT); f.to(x + 16, y); return !!f.hand && !f.hand.back },
    // And over to where it belongs: the stand turns under it meanwhile, so it looks again and again. Until the magnet has it.
    bring(p: string) { for (let i = 0; i < 80 && f.hand && !f.hand.snap; i++) { const q = now().place(p); if (!q) break; const d = Math.hypot(q[0] - x, q[1] + 24 - y), u = Math.min(1, (800 * DT) / (d || 1)); x += (q[0] - x) * u; y += (q[1] + 24 - y) * u; ev('pointermove'); tick(DT) } return !!f.hand?.snap },
    // All of it: pulled out, brought there, let go. rest: so long he looks at it.
    put(p: string, from = '', rest = 0.5) { if (!f.take(p, from)) { f.up(); return false } const near = f.bring(p); f.up(); tick(rest); return near },
  }
  return f
}
