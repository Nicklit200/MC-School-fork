// The friends' version keeps its game apart from the version of the owner, also on the same phone.
export const KEY = "mindcrafti.sever.kent", OLD = "mindcrafti.sever.kent.v1", BEFORE = "mindcrafti.sever.kent.before";
const MAIN = "mindcrafti.sever.v2", DONE = "mindcrafti.sever.kent.begun";
// The first friends began before the two versions were parted: their game comes along, once. Where somebody is signed
// in to the site, that game belongs to him.
export function bring(store) {
  if (store.getItem(DONE) !== null) return;
  store.setItem(DONE, "1");
  const begun = store.getItem(MAIN);
  if (begun === null || store.getItem(KEY) !== null || store.getItem("accessToken") || store.getItem("authUser")) return;
  try { if (JSON.parse(begun).story === 3) store.setItem(KEY, begun); } catch { /* A damaged game stays where it is. */ }
}
