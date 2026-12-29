// Where a game is kept. A friend who comes by the link has a game of his own: nobody plays into the game of the
// owner, not even on the same phone.
export const MAIN = "mindcrafti.sever.v2", GUEST = "mindcrafti.sever.kent";
export function keyFor(guest, store) {
  if (!guest) return MAIN;
  // The first friends began under the other name and take their game along. Where somebody is signed in to the site,
  // that name belongs to him.
  const owner = store.getItem("accessToken") || store.getItem("authUser"), begun = store.getItem(MAIN);
  if (store.getItem(GUEST) === null && begun !== null && !owner) store.setItem(GUEST, begun);
  return GUEST;
}
