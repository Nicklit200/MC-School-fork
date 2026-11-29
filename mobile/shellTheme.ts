/** Native system chrome follows the trusted school UI without privileged native actions. */
export function initialShellColor(role?: string): string {
  return role === 'PARENT' || role === 'STUDENT' ? '#151719' : '#f7f8fa';
}

export function parseShellColorMessage(url: string, data: string, origin: string): string | null {
  if (typeof url !== 'string' || !(url === origin || url.startsWith(origin + '/'))) return null;
  if (typeof data !== 'string' || data.length > 128) return null;
  try {
    const message = JSON.parse(data);
    if (!message || message.type !== 'mindcrafti:shell-theme'
        || typeof message.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(message.color)) return null;
    return message.color.toLowerCase();
  } catch {
    return null;
  }
}

/** WCAG relative luminance chooses the higher-contrast status bar text. */
export function statusBarStyleForColor(color: string): 'light-content' | 'dark-content' {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return 'dark-content';
  const channels = [1, 3, 5].map(index => {
    const value = parseInt(color.slice(index, index + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
  });
  const luminance = 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  return luminance <= 0.179 ? 'light-content' : 'dark-content';
}

/** Observe outer theme attributes and shell replacement, not individual whiteboard mutations. */
export function schoolThemeBridge(origin: string): string {
  return String.raw`(function () {
    if (window.location.origin !== ${JSON.stringify(origin)}
        || window.top !== window || window.__mindcraftiShellThemeInstalled) return;
    if (!window.ReactNativeWebView || !document.body) return;
    window.__mindcraftiShellThemeInstalled = true;
    var lastColor = null, watchedShell = null, scheduled = false;
    var shellSelector = '.student-shell, .teacher-shell';
    function rgbToHex(value) {
      var match = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([01](?:\.\d+)?))?\s*\)$/.exec(value);
      if (!match || (match[4] !== undefined && Number(match[4]) !== 1)) return null;
      var channels = [Number(match[1]), Number(match[2]), Number(match[3])];
      if (channels.some(function (n) { return n < 0 || n > 255; })) return null;
      return '#' + channels.map(function (n) { return ('0' + n.toString(16)).slice(-2); }).join('');
    }
    function schedule() {
      if (scheduled) return;
      scheduled = true;
      window.requestAnimationFrame(report);
    }
    var attrs = new MutationObserver(schedule);
    function watchShell(shell) {
      attrs.disconnect();
      var options = { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-color-scheme', 'data-variant'] };
      [document.documentElement, document.body, shell].forEach(function (element) {
        if (element) attrs.observe(element, options);
      });
      watchedShell = shell;
    }
    function report() {
      scheduled = false;
      var shell = document.querySelector(shellSelector);
      if (shell !== watchedShell) watchShell(shell);
      var elements = [shell, document.body, document.documentElement];
      var color = null;
      for (var i = 0; i < elements.length; i++) {
        if (!elements[i]) continue;
        color = rgbToHex(window.getComputedStyle(elements[i]).backgroundColor);
        if (color) break;
      }
      if (color && color !== lastColor) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'mindcrafti:shell-theme', color: color }));
        lastColor = color;
      }
    }
    watchShell(document.querySelector(shellSelector));
    var tree = new MutationObserver(function () {
      if (!watchedShell || !watchedShell.isConnected) schedule();
    });
    tree.observe(document.getElementById('root') || document.body, { childList: true, subtree: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('pageshow', schedule);
    window.addEventListener('load', schedule);
    var scheme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)');
    if (scheme && scheme.addEventListener) scheme.addEventListener('change', schedule);
    schedule();
  })(); true;`;
}
