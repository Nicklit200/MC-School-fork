// The one stream of random numbers everything is grown from: the same seed draws the same thing.
let seed = 17;
export const reseed = (n) => (seed = n);
export function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
// Something with dice of its own. Afterwards the stream goes on as if nothing had been drawn: a shelf at home moves no tree
// in the yard.
export function apart(n, draw) {
  const old = seed;
  seed = n;
  try { return draw(); } finally { seed = old; }
}
