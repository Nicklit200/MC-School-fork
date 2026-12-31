// @ts-ignore: plain JS game module
import { settleIn } from '../../sever/estate.js'

// What a test has put into the yard as single things becomes part of the great house, as when an older game is opened: every
// station goes to its place in its wing. The levels follow from what stands there.
export function intoHouse<T>(s: T): T {
  const o = s as any, at = [o.x, o.z]
  delete o.estate
  settleIn(o)
  delete o.news
  ;[o.x, o.z] = at
  return s
}
