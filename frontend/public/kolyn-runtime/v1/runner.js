/*
 * Kolyn generated app runtime v1.
 *
 * This page runs model-written code. It must only ever execute inside a sandboxed iframe with an
 * opaque origin (sandbox="allow-scripts" plus the "sandbox" CSP directive on this response) so that
 * the code has no access to the school application's DOM, cookies, storage or tokens. The Content
 * Security Policy blocks every network request. The removals below are an extra layer, not the wall.
 *
 * The generated code shares this JavaScript realm, so nothing here is trusted by the host either:
 * the host validates every message it receives against a strict schema.
 */
(() => {
  'use strict';
  const PROTOCOL = 1;
  const LIMITS = { state: 6000, string: 500, nodes: 600, depth: 6, loopMs: 2000, errors: 10, workers: 4, snapshotNodes: 4000 };

  // Refuse to run anything unless this document is framed AND has an opaque origin.
  if (window.top === window || window.origin !== 'null') {
    document.documentElement.textContent = '';
    return;
  }

  // Capture the primitives the runtime needs before any generated code can replace them.
  const NativeWorker = window.Worker;
  const portPost = MessagePort.prototype.postMessage;
  const nativeSetTimeout = window.setTimeout.bind(window);
  const nativeSetInterval = window.setInterval.bind(window);
  const nativeClearTimeout = window.clearTimeout.bind(window);
  const now = performance.now.bind(performance);
  const jsonParse = JSON.parse, jsonStringify = JSON.stringify;
  const createObjectURL = URL.createObjectURL.bind(URL), revokeObjectURL = URL.revokeObjectURL.bind(URL);

  // Defence in depth. CSP connect-src 'none' and the sandbox flags are what actually enforce these.
  const blocked = name => () => { throw new Error(name + ' is not available in a Mindcrafti app'); };
  for (const name of ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'RTCPeerConnection', 'webkitRTCPeerConnection',
    'BroadcastChannel', 'SharedWorker', 'Worker', 'open', 'showOpenFilePicker', 'showSaveFilePicker', 'showDirectoryPicker',
    'Notification', 'PaymentRequest', 'importScripts']) {
    try { Object.defineProperty(window, name, { value: blocked(name), writable: false, configurable: false }); } catch { /* keep going */ }
  }
  try { Object.defineProperty(Navigator.prototype, 'sendBeacon', { value: () => false, writable: false, configurable: false }); } catch { /* keep going */ }

  // A WebGL canvas can only be captured for the lesson PDF if its buffer is preserved.
  const nativeGetContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, options) {
    if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl')
      return nativeGetContext.call(this, type, Object.assign({}, options, { preserveDrawingBuffer: true }));
    return nativeGetContext.call(this, type, options);
  };

  let port = null, booted = false, errorCount = 0;
  let state = {}, initial = {}, schema = [], readOnly = false, language = 'ru';
  const subscribers = new Set();
  const send = message => { if (port) { try { portPost.call(port, message); } catch { /* host is gone */ } } };

  const reportError = (message, line) => {
    if (errorCount++ >= LIMITS.errors) return;
    send({ type: 'error', message: String(message == null ? 'error' : message).slice(0, 300), line: Number.isFinite(line) ? line : 0 });
  };
  window.addEventListener('error', event => { reportError(event.message || (event.error && event.error.message), event.lineno); });
  window.addEventListener('unhandledrejection', event => { reportError('Unhandled promise rejection: ' + (event.reason && event.reason.message || event.reason)); });

  /* ---------- state ---------- */
  const clone = value => jsonParse(jsonStringify(value));
  const bounded = (value, depth, counter) => {
    if (++counter.n > LIMITS.nodes || depth > LIMITS.depth) return false;
    if (value === null || typeof value === 'boolean') return true;
    if (typeof value === 'number') return Number.isFinite(value);
    if (typeof value === 'string') return value.length <= LIMITS.string;
    if (Array.isArray(value)) return value.every(item => bounded(item, depth + 1, counter));
    if (typeof value === 'object') return Object.keys(value).every(key => key.length <= 60 && bounded(value[key], depth + 1, counter));
    return false;
  };
  /** Returns a state with exactly the declared keys, or null. Numbers are clamped to their declared range. */
  const conform = (candidate, fallback) => {
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return null;
    const next = {};
    for (const field of schema) {
      let value = candidate[field.key];
      const previous = fallback ? fallback[field.key] : undefined;
      if (field.type === 'number') {
        if (typeof value !== 'number' || !Number.isFinite(value)) value = previous;
        if (typeof value !== 'number') return null;
        value = Math.min(field.max, Math.max(field.min, value));
      } else if (field.type === 'boolean') {
        if (typeof value !== 'boolean') value = previous;
        if (typeof value !== 'boolean') return null;
      } else if (field.type === 'string') {
        if (typeof value !== 'string') value = previous;
        if (typeof value !== 'string') return null;
        value = value.slice(0, field.maxLength);
      } else {
        if (value === undefined) value = previous;
        if (value === undefined) return null;
      }
      next[field.key] = value;
    }
    let text;
    try { text = jsonStringify(next); } catch { return null; }
    if (text.length > LIMITS.state || !bounded(next, 0, { n: 0 })) return null;
    return jsonParse(text);
  };
  const notify = source => {
    for (const subscriber of Array.from(subscribers)) {
      try { subscriber(clone(state), { source }); } catch (error) { reportError(error && error.message, 0); }
    }
  };
  let sendTimer = 0, lastSent = 0, sentText = '';
  const flush = () => {
    sendTimer = 0;
    const text = jsonStringify(state);
    if (text === sentText) return;
    sentText = text; lastSent = now();
    send({ type: 'state', state: jsonParse(text) });
  };
  // At most one state message per 80 ms: leading edge for responsiveness, trailing edge for the final value.
  const queueSend = () => {
    if (sendTimer) return;
    const wait = Math.max(0, 80 - (now() - lastSent));
    sendTimer = nativeSetTimeout(flush, wait);
  };
  const applyLocal = (candidate, source) => {
    if (readOnly) return;
    const next = conform(candidate, state);
    if (!next || jsonStringify(next) === jsonStringify(state)) return;
    state = next;
    notify(source);
    queueSend();
  };

  /* ---------- terminable computation ---------- */
  let workers = 0;
  const compute = (fn, input, options) => new Promise((resolve, reject) => {
    if (typeof fn !== 'function') { reject(new Error('compute needs a function')); return; }
    if (workers >= LIMITS.workers || !NativeWorker) { reject(new Error('compute is busy')); return; }
    const timeoutMs = Math.min(10000, Math.max(50, Number(options && options.timeoutMs) || 2000));
    let url, worker, timer;
    const finish = (callback, value) => {
      nativeClearTimeout(timer);
      try { worker.terminate(); } catch { /* already gone */ }
      revokeObjectURL(url); workers--; callback(value);
    };
    try {
      // The function was instrumented with loop-guard calls; inside the worker the timeout is the guard.
      const body = 'var __mcg=function(){};onmessage=function(e){try{postMessage({ok:true,value:(' + String(fn) + ')(e.data)})}catch(err){postMessage({ok:false,error:String(err&&err.message||err)})}}';
      url = createObjectURL(new Blob([body], { type: 'text/javascript' }));
      worker = new NativeWorker(url);
      workers++;
    } catch (error) { if (url) revokeObjectURL(url); reject(new Error('compute is not available')); return; }
    timer = nativeSetTimeout(() => finish(reject, new Error('compute timeout')), timeoutMs);
    worker.onmessage = event => event.data && event.data.ok ? finish(resolve, event.data.value) : finish(reject, new Error(String(event.data && event.data.error).slice(0, 200)));
    worker.onerror = () => finish(reject, new Error('compute failed'));
    worker.postMessage(input === undefined ? null : input);
  });

  /* ---------- loop guard ---------- */
  // Stops an accidental endless loop in generated code after LIMITS.loopMs of one uninterrupted task.
  // This is instrumentation, not isolation: deliberately hostile code can evade it.
  let guardCount = 0, guardStart = 0, guardArmed = false;
  const guard = () => {
    if ((++guardCount & 1023) !== 0) return;
    const time = now();
    if (!guardStart) {
      guardStart = time;
      if (!guardArmed) { guardArmed = true; nativeSetTimeout(() => { guardStart = 0; guardArmed = false; }, 0); }
      return;
    }
    if (time - guardStart > LIMITS.loopMs) { guardStart = 0; throw new Error('MC_LOOP_TIMEOUT: a loop ran for too long and was stopped'); }
  };
  const LOOPS = { ForStatement: 1, WhileStatement: 1, DoWhileStatement: 1, ForInStatement: 1, ForOfStatement: 1 };
  const instrument = (source, guardName) => {
    const tree = window.acorn.parse(source, { ecmaVersion: 'latest', sourceType: 'script', allowHashBang: false });
    const edits = [];
    const stack = [tree];
    let visited = 0;
    while (stack.length) {
      const node = stack.pop();
      if (++visited > 200000) throw new SyntaxError('Program is too large');
      if (LOOPS[node.type] && node.body) {
        if (node.body.type === 'BlockStatement') edits.push([node.body.start + 1, guardName + '();']);
        else { edits.push([node.body.start, '{' + guardName + '();']); edits.push([node.body.end, '}']); }
      }
      for (const key in node) {
        const value = node[key];
        if (!value || typeof value !== 'object' || key === 'loc' || key === 'range') continue;
        if (Array.isArray(value)) { for (const item of value) if (item && typeof item.type === 'string') stack.push(item); }
        else if (typeof value.type === 'string') stack.push(value);
      }
    }
    // Apply from the end so earlier positions stay valid. For equal positions, closing braces go first.
    edits.sort((a, b) => b[0] - a[0] || (a[1] === '}' ? 1 : -1));
    let output = source;
    for (const [at, text] of edits) output = output.slice(0, at) + text + output.slice(at);
    return output;
  };

  /* ---------- snapshot painter ---------- */
  // Paints the visible page onto a canvas without <foreignObject>, which taints canvases in Safari.
  // Covers boxes, borders, text, <canvas> (including WebGL), inline <svg>, data: images and form controls.
  const SVG_PROPS = ['fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'stroke-linecap',
    'stroke-linejoin', 'opacity', 'font-family', 'font-size', 'font-weight', 'font-style', 'text-anchor', 'dominant-baseline',
    'visibility', 'display', 'transform', 'transform-origin', 'transform-box', 'paint-order', 'letter-spacing'];
  const loadImage = src => new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image); image.onerror = () => reject(new Error('image'));
    image.src = src;
  });
  const transparent = color => !color || color === 'transparent' || /rgba\(.*,\s*0\)$/.test(color);
  const roundRect = (ctx, x, y, w, h, r) => {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  };
  const fontOf = style => `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const paintWords = (ctx, textNode, style) => {
    let text = textNode.nodeValue || '';
    if (!text.trim()) return;
    ctx.font = fontOf(style); ctx.fillStyle = style.color; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    const metrics = ctx.measureText('Hg');
    const ascent = metrics.fontBoundingBoxAscent || metrics.actualBoundingBoxAscent || parseFloat(style.fontSize) * 0.8;
    const descent = metrics.fontBoundingBoxDescent || metrics.actualBoundingBoxDescent || parseFloat(style.fontSize) * 0.2;
    const range = document.createRange();
    const pattern = /\S+/g;
    let match, words = 0;
    while ((match = pattern.exec(text)) && words++ < 2000) {
      range.setStart(textNode, match.index); range.setEnd(textNode, match.index + match[0].length);
      const rects = range.getClientRects();
      if (!rects.length) continue;
      let word = match[0];
      if (style.textTransform === 'uppercase') word = word.toUpperCase();
      if (rects.length === 1) {
        const box = rects[0];
        ctx.fillText(word, box.left, box.top + (box.height + ascent - descent) / 2);
      } else {
        // A word broken across lines: place each character where the browser put it.
        for (let i = 0; i < match[0].length; i++) {
          range.setStart(textNode, match.index + i); range.setEnd(textNode, match.index + i + 1);
          const box = range.getBoundingClientRect();
          if (box.width) ctx.fillText(word[i], box.left, box.top + (box.height + ascent - descent) / 2);
        }
      }
    }
  };
  const paintSvg = async (ctx, element, box) => {
    const copy = element.cloneNode(true);
    const originals = [element, ...element.querySelectorAll('*')], copies = [copy, ...copy.querySelectorAll('*')];
    if (originals.length > LIMITS.snapshotNodes) return;
    for (let i = 0; i < originals.length; i++) {
      const style = getComputedStyle(originals[i]);
      let inline = '';
      for (const property of SVG_PROPS) { const value = style.getPropertyValue(property); if (value) inline += property + ':' + value + ';'; }
      copies[i].setAttribute('style', inline);
      copies[i].removeAttribute('class');
    }
    for (const foreign of Array.from(copy.querySelectorAll('foreignObject, script, image, use[href^="http"], a'))) foreign.remove();
    copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    copy.setAttribute('width', String(box.width)); copy.setAttribute('height', String(box.height));
    copy.style.setProperty('transform', 'none');
    const image = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(copy)));
    ctx.drawImage(image, box.left, box.top, box.width, box.height);
  };
  const paintControl = (ctx, element, style, box) => {
    const type = (element.getAttribute('type') || 'text').toLowerCase();
    if (element.tagName === 'INPUT' && type === 'range') {
      const min = Number(element.min || 0), max = Number(element.max || 100), value = Number(element.value);
      const fraction = max > min ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 0;
      const y = box.top + box.height / 2, left = box.left + 8, right = box.right - 8;
      ctx.lineCap = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = '#dce6f3';
      ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
      ctx.strokeStyle = '#2763d1'; ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(left + (right - left) * fraction, y); ctx.stroke();
      ctx.fillStyle = '#2763d1'; ctx.beginPath(); ctx.arc(left + (right - left) * fraction, y, 9, 0, Math.PI * 2); ctx.fill();
      return;
    }
    if (element.tagName === 'INPUT' && (type === 'checkbox' || type === 'radio')) {
      const size = Math.min(box.width, box.height, 18), x = box.left + (box.width - size) / 2, y = box.top + (box.height - size) / 2;
      ctx.lineWidth = 1.5; ctx.strokeStyle = '#6c7e99'; ctx.fillStyle = element.checked ? '#2763d1' : '#ffffff';
      if (type === 'radio') { ctx.beginPath(); ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      else { roundRect(ctx, x, y, size, size, 3); ctx.fill(); ctx.stroke(); }
      return;
    }
    let text = element.tagName === 'SELECT' ? (element.selectedOptions[0] ? element.selectedOptions[0].textContent : '') : String(element.value || element.placeholder || '');
    if (type === 'password') text = '';
    ctx.save();
    ctx.beginPath(); ctx.rect(box.left, box.top, box.width, box.height); ctx.clip();
    ctx.font = fontOf(style); ctx.fillStyle = element.value ? style.color : '#6c7e99'; ctx.textBaseline = 'middle';
    ctx.textAlign = style.textAlign === 'center' ? 'center' : style.textAlign === 'right' || style.textAlign === 'end' ? 'right' : 'left';
    const pad = parseFloat(style.paddingLeft) || 0;
    const x = ctx.textAlign === 'center' ? box.left + box.width / 2 : ctx.textAlign === 'right' ? box.right - pad : box.left + pad;
    ctx.fillText(text.split('\n')[0].slice(0, 200), x, box.top + box.height / 2);
    ctx.restore();
  };
  const paintElement = async (ctx, element, budget) => {
    if (budget.n-- <= 0) return;
    const style = getComputedStyle(element);
    if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') return;
    const opacity = parseFloat(style.opacity);
    if (opacity === 0) return;
    const box = element.getBoundingClientRect();
    ctx.save();
    if (opacity < 1) ctx.globalAlpha *= opacity;
    const radius = parseFloat(style.borderTopLeftRadius) || 0;
    if (box.width > 0 && box.height > 0) {
      if (!transparent(style.backgroundColor)) { ctx.fillStyle = style.backgroundColor; roundRect(ctx, box.left, box.top, box.width, box.height, radius); ctx.fill(); }
      const sides = ['Top', 'Right', 'Bottom', 'Left'].map(side => ({ width: parseFloat(style['border' + side + 'Width']) || 0,
        color: style['border' + side + 'Color'], kind: style['border' + side + 'Style'] }));
      const uniform = sides.every(side => side.width === sides[0].width && side.color === sides[0].color && side.kind === sides[0].kind);
      if (uniform && sides[0].width > 0 && sides[0].kind !== 'none' && !transparent(sides[0].color)) {
        const w = sides[0].width;
        ctx.lineWidth = w; ctx.strokeStyle = sides[0].color;
        roundRect(ctx, box.left + w / 2, box.top + w / 2, box.width - w, box.height - w, Math.max(0, radius - w / 2)); ctx.stroke();
      } else if (!uniform) {
        const draw = (side, x, y, w, h) => { if (side.width > 0 && side.kind !== 'none' && !transparent(side.color)) { ctx.fillStyle = side.color; ctx.fillRect(x, y, w, h); } };
        draw(sides[0], box.left, box.top, box.width, sides[0].width);
        draw(sides[1], box.right - sides[1].width, box.top, sides[1].width, box.height);
        draw(sides[2], box.left, box.bottom - sides[2].width, box.width, sides[2].width);
        draw(sides[3], box.left, box.top, sides[3].width, box.height);
      }
    }
    const tag = element.tagName;
    try {
      if (element instanceof HTMLCanvasElement) { if (element.width && element.height && box.width) ctx.drawImage(element, box.left, box.top, box.width, box.height); }
      else if (element instanceof SVGSVGElement) { if (box.width && box.height) await paintSvg(ctx, element, box); }
      else if (tag === 'IMG') {
        if (/^data:image\/(?:png|jpeg|gif|webp);/i.test(element.currentSrc || element.src) && element.complete && element.naturalWidth)
          ctx.drawImage(element, box.left, box.top, box.width, box.height);
      } else if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') paintControl(ctx, element, style, box);
      else if (!(element instanceof SVGElement)) {
        if (style.overflow !== 'visible' && box.width > 0 && box.height > 0) { ctx.beginPath(); ctx.rect(box.left, box.top, box.width, box.height); ctx.clip(); }
        for (const child of Array.from(element.childNodes)) {
          if (child.nodeType === 3) paintWords(ctx, child, style);
          else if (child.nodeType === 1) await paintElement(ctx, child, budget);
        }
      }
    } catch { /* one unpaintable element must not lose the whole snapshot */ }
    ctx.restore();
  };
  // Only requested in a disposable review frame. No selector or code comes from the host.
  const snapshot = async (width, probe) => {
    if (probe != null) {
      if (readOnly || ![0, 0.5, 1].includes(probe)) throw new Error('Invalid probe');
      const slider = Array.from(document.querySelectorAll('#app input[type="range"]:enabled'))
        .find(node => node.getClientRects().length && getComputedStyle(node).visibility === 'visible');
      if (!slider) throw new Error('No slider');
      const min = slider.min === '' ? 0 : Number(slider.min);
      const max = slider.max === '' ? 100 : Number(slider.max);
      if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) throw new Error('Invalid range');
      slider.valueAsNumber = min + probe * (max - min); // browser snaps to the control's step
      slider.dispatchEvent(new Event('input', { bubbles: true }));
      slider.dispatchEvent(new Event('change', { bubbles: true }));
      await new Promise(resolve => nativeSetTimeout(resolve, 450));
    }
    const viewWidth = Math.max(1, window.innerWidth), viewHeight = Math.max(1, window.innerHeight);
    const scale = Math.min(3, Math.max(0.25, (Number(width) || viewWidth) / viewWidth));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewWidth * scale); canvas.height = Math.round(viewHeight * scale);
    const ctx = nativeGetContext.call(canvas, '2d');
    ctx.scale(scale, scale);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, viewWidth, viewHeight);
    await paintElement(ctx, document.body, { n: LIMITS.snapshotNodes });
    return canvas.toDataURL('image/png');
  };

  /* ---------- boot ---------- */
  const loadLibrary = name => new Promise((resolve, reject) => {
    const timer = nativeSetTimeout(() => reject(new Error('timeout')), 15000);
    const done = () => { nativeClearTimeout(timer); resolve(); };
    if (name === 'three') {
      window.__mcThreeReady = done;
      const script = document.createElement('script');
      script.type = 'module';
      script.textContent = "import * as THREE from './lib/three.module.min.js'; window.THREE = THREE; window.__mcThreeReady();";
      script.onerror = () => reject(new Error('three'));
      document.head.appendChild(script);
    } else if (name === 'katex') {
      const link = document.createElement('link');
      link.rel = 'stylesheet'; link.href = 'lib/katex.min.css';
      document.head.appendChild(link);
      const script = document.createElement('script');
      script.src = 'lib/katex.min.js';
      script.onload = done; script.onerror = () => reject(new Error('katex'));
      document.head.appendChild(script);
    } else if (name === 'scene') {
      // The declarative scene engine of Kolyn Quick: trusted local code that renders data.
      const script = document.createElement('script');
      script.src = 'lib/kolyn-scene.js';
      script.onload = done; script.onerror = () => reject(new Error('scene'));
      document.head.appendChild(script);
    } else if (name === 'kit') {
      // Kolyn Kit: the trusted drawing and controls library for generated code. It builds on the scene engine's look.
      const chain = (files, at) => {
        if (at >= files.length) { done(); return; }
        if ((files[at] === 'lib/katex.min.js' && window.katex) || (files[at] === 'lib/kolyn-scene.js' && window.KolynScene)) { chain(files, at + 1); return; }
        const script = document.createElement('script');
        script.src = files[at];
        script.onload = () => chain(files, at + 1); script.onerror = () => reject(new Error('kit'));
        document.head.appendChild(script);
      };
      if (!window.katex) { const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = 'lib/katex.min.css'; document.head.appendChild(link); }
      chain(['lib/katex.min.js', 'lib/kolyn-scene.js', 'lib/kolyn-kit.js'], 0);
    } else reject(new Error('unknown library'));
  });

  const boot = async message => {
    if (booted) return;
    booted = true;
    const source = message.source || {};
    const fail = (stage, error) => send({ type: 'boot-error', stage, message: String(error && error.message || error).slice(0, 300),
      line: error && error.loc ? error.loc.line : 0 });
    schema = Array.isArray(message.schema) ? message.schema.filter(field => field && typeof field.key === 'string') : [];
    readOnly = message.readOnly === true;
    language = ['ru', 'de', 'en'].includes(message.language) ? message.language : 'ru';
    document.documentElement.lang = language;
    initial = conform(message.initialState, null);
    state = conform(message.state, initial) || initial;
    if (!initial || !state) { fail('STATE', 'initial state does not match the schema'); return; }
    sentText = jsonStringify(state);
    let program;
    try { program = instrument(String(source.js || ''), '__mcg'); }
    catch (error) { fail('SYNTAX', error); return; }
    try { for (const name of Array.isArray(source.libraries) ? source.libraries : []) await loadLibrary(String(name)); }
    catch (error) { fail('LIBRARY', error); return; }
    const style = document.createElement('style');
    style.textContent = String(source.css || '');
    document.head.appendChild(style);
    const root = document.getElementById('app');
    root.innerHTML = String(source.html || ''); // Scripts inserted through innerHTML never execute.
    for (const dangerous of Array.from(root.querySelectorAll('script, iframe, frame, object, embed, link, meta, base, form'))) dangerous.remove();

    const api = Object.freeze({
      root,
      state: Object.freeze({
        get: () => clone(state),
        set: patch => { if (patch && typeof patch === 'object' && !Array.isArray(patch)) applyLocal(Object.assign({}, state, patch), 'local'); },
        reset: () => applyLocal(initial, 'reset'),
        subscribe: subscriber => {
          if (typeof subscriber !== 'function') return () => {};
          subscribers.add(subscriber);
          try { subscriber(clone(state), { source: 'init' }); } catch (error) { reportError(error && error.message, 0); }
          return () => subscribers.delete(subscriber);
        },
      }),
      reportResult: result => {
        if (!result || typeof result !== 'object') return;
        const number = value => typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(1000, value)) : null;
        send({ type: 'result', result: { correct: result.correct === true, score: number(result.score), maxScore: number(result.maxScore),
          detail: typeof result.detail === 'string' ? result.detail.slice(0, 200) : '' } });
      },
      compute,
      get readOnly() { return readOnly; },
      language,
    });
    let bootError = null;
    const onBootError = event => { bootError = bootError || event.message || 'error'; };
    window.addEventListener('error', onBootError);
    window.__mcBoot = { api, guard };
    const script = document.createElement('script');
    // The wrapper keeps generated top-level names out of the global scope.
    script.textContent = '(function(Mindcrafti,__mcg){\n' + program + '\n})(window.__mcBoot.api,window.__mcBoot.guard);';
    document.body.appendChild(script); // Runs synchronously; a thrown error arrives through the error event.
    window.removeEventListener('error', onBootError);
    delete window.__mcBoot;
    if (bootError) { fail('RUNTIME', bootError); return; }
    send({ type: 'ready', protocol: PROTOCOL });
    nativeSetInterval(() => send({ type: 'heartbeat' }), 1000);
  };

  const inspect = message => {
    const selectors = Array.isArray(message.selectors) ? message.selectors.slice(0, 12) : [];
    const missing = [];
    for (const selector of selectors) {
      try { if (!document.querySelector('#app ' + String(selector)) && !document.querySelector(String(selector))) missing.push(String(selector).slice(0, 80)); }
      catch { missing.push(String(selector).slice(0, 80)); }
    }
    const root = document.getElementById('app');
    const box = root.getBoundingClientRect();
    send({ type: 'inspect', id: message.id, missing, elements: root.querySelectorAll('*').length,
      controls: root.querySelectorAll('button, input, select, textarea, [role="button"], [role="slider"], svg, canvas').length,
      textLength: (root.textContent || '').trim().length, width: Math.round(box.width), height: Math.round(box.height),
      scrollHeight: Math.round(root.scrollHeight) });
  };

  const onPortMessage = event => {
    const message = event.data;
    if (!message || typeof message !== 'object') return;
    if (message.type === 'init' && message.protocol === PROTOCOL) { void boot(message); return; }
    if (!booted) return;
    if (message.type === 'state') {
      const next = conform(message.state, state);
      if (!next || jsonStringify(next) === jsonStringify(state)) return;
      state = next; sentText = jsonStringify(state);
      notify(message.source === 'reset' ? 'reset' : 'remote');
    } else if (message.type === 'readonly') { readOnly = message.readOnly === true; }
    else if (message.type === 'inspect') inspect(message);
    else if (message.type === 'snapshot') {
      snapshot(message.width, message.probe).then(dataUrl => send({ type: 'snapshot', id: message.id, dataUrl }),
        error => send({ type: 'snapshot', id: message.id, error: String(error && error.name || 'error').slice(0, 60) }));
    }
  };

  // The only window-level message accepted: one connect from the direct parent that carries the port.
  window.addEventListener('message', event => {
    if (port || event.source !== window.parent || !event.data || event.data.type !== 'mc-kolyn-connect'
      || event.data.protocol !== PROTOCOL || !event.ports || !event.ports[0]) return;
    port = event.ports[0];
    port.onmessage = onPortMessage;
    send({ type: 'hello', protocol: PROTOCOL });
  });
})();
