// The thing that is seen under a finger. What stands upright reaches far up in the picture: the ground behind the flames
// of the campfire would be the wrong answer.
// seen: things as they are on the screen, from the foot (x0, y0) to the top (x1, y1), r is half their width in pixels.
export function touched(x, y, seen, slack = 16) {
  let best = null, least = slack;
  for (const v of seen) {
    const dx = v.x1 - v.x0, dy = v.y1 - v.y0, u = Math.max(0, Math.min(1, ((x - v.x0) * dx + (y - v.y0) * dy) / (dx * dx + dy * dy || 1)));
    const d = Math.hypot(x - v.x0 - dx * u, y - v.y0 - dy * u) - v.r;
    if (d < least) { least = d; best = v.o; }
  }
  return best;
}
