import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
// A canvas of paper, before anything of the game is loaded.
import './severCook'
// @ts-ignore: plain JS game module
import { anew } from '../../sever/kitchen.js'

const DISHES = ['omelet', 'skewer', 'broth', 'ragout', 'porridge', 'soup', 'pie'], text = (k: string) => readFileSync(resolve(process.cwd(), 'sever/dishes/' + k + 'look.js')).toString()
describe('Sever: what the seven dishes have in common', () => {
  it('has a name of its own for every movement: what he has done in one dish is no reason to show it later in another one', () => {
    const where: Record<string, string> = {}
    for (const k of DISHES) { const kinds = new Set([...text(k).matchAll(/kind: "([a-z]+)"/g)].map((m) => m[1]!)); expect(kinds.size, k).toBeGreaterThanOrEqual(2); for (const v of kinds) { expect([v, where[v] ?? k]).toEqual([v, k]); where[v] = k } }
  })
  it('tells the small hand in every step how long it has to be silent', () => {
    for (const k of DISHES) for (const m of text(k).matchAll(/k\.want = (?!null)[^;]*;/g)) { const n = (m[0].match(/how: "/g) || []).length; expect((m[0].match(/quiet: /g) || []).length, k + ': ' + m[0].slice(0, 90)).toBe(n) }
  })
  it('begins a step with a new touch, or with a thumb that still lies there as soon as it goes on', () => {
    const dt = 1 / 60, thumb = { down: true, hit: false, x: 300, y: 200 }, run = (ask: (dt: number) => boolean, sec: number, vx = 0) => { for (let t = 0; t < sec; t += dt) { thumb.x += vx * dt; if (ask(dt)) return true } return false }
    // It lies there from the step before, and its last movement runs out: nothing has begun.
    const a = anew(thumb); expect([run(a, 0.3, 300), run(a, 3)]).toEqual([false, false])
    // Now it goes on, and it has begun for good, also when it lies still again.
    expect([run(a, 0.3, 300), run(a, 0.1)]).toEqual([true, true])
    // A new touch begins at once, and no thumb at all never.
    const b = anew(thumb); thumb.hit = true; expect(b(dt)).toBe(true); thumb.hit = false; const c = anew(thumb); thumb.down = false; expect(run(c, 2, 400)).toBe(false); thumb.down = thumb.hit = true; expect(c(dt)).toBe(true)
  })
})
