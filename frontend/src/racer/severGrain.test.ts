import { describe, expect, it, vi } from 'vitest'
// @ts-expect-error the game is plain JavaScript
import { GRAIN, createGrain } from '../../sever/grain.js'

// How finely the world is drawn. ms: what one picture takes at a given fineness, for so many seconds.
const play = (dense: number) => {
  const apply = vi.fn(), g = createGrain(dense, apply)
  return { g, apply, run(seconds: number, ms: number | ((ratio: number, i: number) => number)) { let t = 0, i = 0; while (t < seconds) { const v = (typeof ms === 'number' ? ms : ms(g.ratio, i++)) / 1000; g.frame(v); t += v } return g.ratio } }
}

describe('Sever: how fine the picture is', () => {
  it('begins as fine as the glass allows, and never above its most', () => {
    expect([1, 1.5, 2, 3].map((d) => play(d).g.ratio)).toEqual([1, 1.5, 2, GRAIN.most])
  })

  it('a few long pictures, as when something is made or loaded, do not make it coarser', () => {
    const p = play(3)
    expect(p.run(60, (_, i) => (i % 30 === 0 ? 380 : 16.7))).toBe(GRAIN.most)
    expect(p.apply).not.toHaveBeenCalled()
  })

  it('a phone that is too slow for it gets a coarser one until it can keep up, and no coarser than that', () => {
    // So slow that only a picture with fewer dots runs smoothly.
    const p = play(3), heavy = (r: number) => (r > 1.6 ? 34 : 16.7)
    expect(p.run(12, heavy)).toBe(1.5)
    const weak = play(3)
    weak.run(40, (r) => 60 * (r / 2))
    expect(weak.g.ratio).toBe(GRAIN.least)
    expect(weak.g.coarse).toBe(true)
  })

  it('comes back by itself as soon as it is quick again', () => {
    const p = play(3)
    p.run(20, (r) => 30 * r)
    expect(p.g.ratio).toBe(GRAIN.least)
    expect(p.run(60, 16.7)).toBe(GRAIN.most)
    expect(p.g.coarse).toBe(false)
  })

  it('thirty pictures a second to save the battery: it tries once, sees that it brings nothing, and stays fine', () => {
    const p = play(3)
    p.run(20, 33.4)
    expect(p.g.ratio).toBe(GRAIN.most)
    const often = p.apply.mock.calls.length
    p.run(300, 33.4)
    expect([p.g.ratio, p.apply.mock.calls.length]).toEqual([GRAIN.most, often])
  })

  it('does not go up and down all the time when it is just too much: each time it waits longer', () => {
    const p = play(3), edge = (r: number) => (r > 1.8 ? 30 : 16.7)
    p.run(600, edge)
    // Ten minutes: no more than a handful of tries.
    expect(p.apply.mock.calls.length).toBeLessThan(16)
    expect(p.g.ratio).toBe(1.75)
  })

  it('a glass with one dot for a point is left alone', () => {
    const p = play(1)
    p.run(60, 50)
    expect([p.g.ratio, p.apply.mock.calls.length]).toEqual([1, 0])
  })

  it('a picture after a pause says nothing', () => {
    const p = play(3)
    for (let i = 0; i < 500; i++) p.g.frame(0.9)
    expect(p.apply).not.toHaveBeenCalled()
  })
})
