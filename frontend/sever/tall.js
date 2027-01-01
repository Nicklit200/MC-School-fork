// Opened from the home screen of an iPhone the page is told a height that is short by the strip with the clock: it was there while the phone
// was still held upright, and after he has turned it the page goes on without it. The game ended a thumb's breadth above the lower edge then,
// and below it there was nothing. The glass itself knows better: everything that asks for innerHeight gets the true one, and whatever is fixed
// to the page is fixed to the body, which is as high as the glass (.tall in style.css). In another page, or in a browser with a bar of its own,
// nothing of this happens: there the height that is missing belongs to somebody else.
const { abs, max, min } = Math;
// The strip is between 20 and 62 points high.
const STRIP = 70;
// w, h: what the page is told. glass: how large the screen is, an iPhone gives that as if it were always held upright. app: opened from the
// home screen. framed: the game lies in another page. Returns the true height, or 0 when nothing is missing.
export function lacking({ w, h, glass, app, framed = false }) {
  const long = max(glass.width, glass.height), low = min(glass.width, glass.height), gap = low - h;
  return app && !framed && w > h && abs(w - long) < 2 && gap > 0 && gap <= STRIP ? low : 0;
}
// Before anything of the game has asked for the height. win: the page.
export function install(win = window) {
  if (!win.navigator.standalone || win.top !== win) return false;
  const own = Object.getOwnPropertyDescriptor(win, "innerHeight"), root = win.document.documentElement;
  const told = () => (own?.get ? own.get.call(win) : own ? own.value : root.clientHeight), now = () => lacking({ w: win.innerWidth, h: told(), glass: win.screen, app: true });
  Object.defineProperty(win, "innerHeight", { configurable: true, get: () => now() || told() });
  const fit = () => { const h = now(); root.classList.toggle("tall", h > 0); if (h) root.style.setProperty("--tall", h + "px"); };
  // The first to hear of it, so that the picture is drawn in the right size at once.
  win.addEventListener("resize", fit);
  // What is higher than the page is told could be rolled away.
  win.addEventListener("scroll", () => { if (root.classList.contains("tall") && win.scrollY) win.scrollTo(0, 0); }, { passive: true });
  fit();
  return true;
}
