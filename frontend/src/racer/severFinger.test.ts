import { describe, expect, it } from 'vitest'
// @ts-ignore: plain JS game module
import { touched } from '../../sever/finger.js'

// The campfire as it stands in the picture: stones 24 pixels wide, flames 50 pixels high. A twig lies beside it.
const fire = { o: 'fire', x0: 350, y0: 110, x1: 350, y1: 60, r: 24 }, twig = { o: 'twig', x0: 405, y0: 118, x1: 405, y1: 114, r: 10 }
const shed = { o: 'wardrobe', x0: 500, y0: 90, x1: 500, y1: 5, r: 20 }, all = [fire, twig, shed]

describe('Sever finger', () => {
  it('means the thing that is seen under it, from the foot to the top', () => {
    for (const y of [112, 95, 80, 66, 50]) expect(touched(352, y, all), 'fire at ' + y).toBe('fire')
    for (const y of [92, 50, 8]) expect(touched(498, y, all), 'wardrobe at ' + y).toBe('wardrobe')
    expect(touched(406, 116, all)).toBe('twig')
  })

  it('leaves the ground beside things to his feet', () => {
    expect(touched(300, 90, all)).toBeNull()
    expect(touched(352, 175, all)).toBeNull()
    expect(touched(450, 60, all)).toBeNull()
    expect(touched(100, 100, [])).toBeNull()
  })

  it('takes the closer one where two are near', () => {
    expect(touched(388, 116, all)).toBe('twig')
    expect(touched(370, 100, all)).toBe('fire')
  })
})
