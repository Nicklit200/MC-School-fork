// Small adjustments that make the embedded school site behave like an app
// rather than a web page: no page pinch or double-tap zoom (the lesson board
// handles its own gestures), no grey tap flash, no long-press link menus and
// no text selection on buttons and navigation. Text inputs keep normal editing.
// Runs only on the trusted school origin, before the page's own content loads.
export const NATIVE_FEEL_CSS = [
  'html,body{overscroll-behavior:none;-webkit-tap-highlight-color:transparent;-webkit-text-size-adjust:100%}',
  'a,button,img,label,nav,header,[role=button],[role=tab],[role=link]'
    + '{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}',
].join('');

export const NATIVE_VIEWPORT = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover';

export function nativeFeelScript(origin: string): string {
  return String.raw`(function () {
    if (window.location.origin !== ${JSON.stringify(origin)}
        || window.top !== window || window.__mindcraftiNativeFeel) return;
    window.__mindcraftiNativeFeel = true;
    var style = document.createElement('style');
    style.setAttribute('data-mindcrafti-native', '');
    style.textContent = ${JSON.stringify(NATIVE_FEEL_CSS)};
    (document.head || document.documentElement).appendChild(style);
    function lockViewport() {
      var meta = document.querySelector('meta[name=viewport]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('name', 'viewport');
        (document.head || document.documentElement).appendChild(meta);
      }
      meta.setAttribute('content', ${JSON.stringify(NATIVE_VIEWPORT)});
    }
    lockViewport();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', lockViewport, { once: true });
  })(); true;`;
}
