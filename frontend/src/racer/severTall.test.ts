// Opened from the home screen of an iPhone the page is told a height without the strip with the clock, and the game ended above the lower edge.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
// @ts-ignore: plain JS game module
import { install, lacking } from '../../sever/tall.js'

// His phone, as it tells its size: always as if it were held upright.
const glass = { width: 393, height: 852 }

describe('Sever on the whole glass', () => {
  it('knows when the strip with the clock is missing, and only then', () => {
    const at = (w: number, h: number, more = {}) => lacking({ w, h, glass, app: true, ...more })
    // As on his picture: 334 points of 393.
    expect(at(852, 334)).toBe(393)
    // All is well, or nearly.
    expect([at(852, 393), at(852, 400)]).toEqual([0, 0])
    // Upright the game waits for him to turn the phone. In half a window on a tablet, in a browser with a bar of its own and in another page
    // the height that is missing belongs to somebody else.
    expect([at(393, 793), at(600, 334), at(852, 334, { app: false }), at(852, 334, { framed: true }), at(852, 250)]).toEqual([0, 0, 0, 0, 0])
    expect(lacking({ w: 667, h: 355, glass: { width: 375, height: 667 }, app: true })).toBe(375)
  })

  describe('in the page', () => {
    const was = Object.getOwnPropertyDescriptor(window, 'innerHeight')!, root = document.documentElement, heard: [string, () => void][] = []
    // The page as his phone gives it. h: what it is told.
    const phone = (h: number, more: object = {}) => {
      const size = { w: 852, h }, win: any = { navigator: { standalone: true }, document, screen: glass, scrollY: 0, scrollTo() { win.scrollY = 0 }, addEventListener: (name: string, f: () => void) => { heard.push([name, f]) }, ...more }
      win.top ??= win
      Object.defineProperty(win, 'innerWidth', { configurable: true, get: () => size.w })
      Object.defineProperty(win, 'innerHeight', { configurable: true, get: () => size.h })
      return { win, size, tell: (name: string) => heard.filter(([n]) => n === name).forEach(([, f]) => f()) }
    }
    afterEach(() => { heard.length = 0; root.classList.remove('tall'); root.style.removeProperty('--tall'); Object.defineProperty(window, 'innerHeight', was) })

    it('gives the true height to everybody who asks, and the body is as high as the glass', () => {
      const { win, size, tell } = phone(334)
      expect(install(win)).toBe(true)
      expect([win.innerHeight, root.classList.contains('tall'), root.style.getPropertyValue('--tall')]).toEqual([393, true, '393px'])
      // Nobody rolls it away.
      win.scrollY = 59; tell('scroll')
      expect(win.scrollY).toBe(0)
      // The phone has thought better of it, and later it is wrong again.
      size.h = 393; tell('resize')
      expect([win.innerHeight, root.classList.contains('tall')]).toEqual([393, false])
      size.h = 334; tell('resize')
      expect([win.innerHeight, root.classList.contains('tall')]).toEqual([393, true])
      // Held upright it is what it is.
      Object.assign(size, { w: 393, h: 793 }); tell('resize')
      expect([win.innerHeight, root.classList.contains('tall')]).toEqual([793, false])
    })

    it('leaves every other page alone', () => {
      const a = phone(334, { navigator: {} }), b = phone(334, { top: {} })
      expect([install(a.win), a.win.innerHeight, install(b.win), b.win.innerHeight, root.classList.contains('tall'), heard.length]).toEqual([false, 334, false, 334, false, 0])
    })

    it('is asked before anything of the game, and what is fixed is fixed to the body then', () => {
      const read = (f: string) => readFileSync(resolve(process.cwd(), 'sever/' + f)).toString(), start = read('start.js')
      expect(start.indexOf("from './tall.js'")).toBeGreaterThan(0)
      expect(start.indexOf('install()')).toBeLessThan(start.indexOf("import('./game.js')"))
      // Nobody has loaded the game before that: it is only ever fetched by start.js.
      expect(read('index.html')).not.toMatch(/src="[^"]*game\.js"/)
      expect(read('style.css')).toMatch(/\.tall body \{[^}]*height: var\(--tall\); transform:/)
    })
  })
})
