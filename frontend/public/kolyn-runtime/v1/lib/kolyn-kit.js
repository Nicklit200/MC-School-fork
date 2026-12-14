/*
 * Kolyn Kit: the drawing and controls library for generated apps (Studio and Advanced).
 *
 * Trusted local code, loaded inside the sandbox next to the generated script. It gives that script the
 * same stage, shapes, controls and look as Kolyn Quick scenes, so the model writes the idea and not the
 * layout. It adds no capability: everything here is DOM and SVG inside the sandboxed frame.
 */
(() => {
  'use strict';
  const S = window.KolynScene;
  const rad = Math.PI / 180;
  const esc = value => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const px = value => (Math.round(value * 10) / 10).toString();
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text != null) node.textContent = text; return node; };
  const finite = (...values) => values.every(value => typeof value === 'number' && Number.isFinite(value) && Math.abs(value) < 1e7);
  const niceStep = S.niceStep;
  const MAX_MARKS = 4000;

  const app = (api, options) => {
    const opts = options && typeof options === 'object' ? options : {};
    const language = S.words[api.language] ? api.language : 'ru', words = S.words[language], comma = language !== 'en';
    const themeName = S.themes[opts.theme] ? opts.theme : 'light', theme = S.themes[themeName], palette = theme.palette;
    const accent = S.palette[Math.max(0, S.colors.indexOf(opts.accent)) % 8];
    const soft = 'rgba(' + [1, 3, 5].map(at => parseInt(accent.slice(at, at + 2), 16)).join(',') + ',.11)';
    const paint = (value, fallback) => {
      if (value == null || value === '') return fallback;
      const index = S.colors.indexOf(value);
      if (index >= 0) return palette[index];
      return /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|hsla?\([\d\s.,%deg]+\))$/i.test(String(value)) ? String(value) : fallback;
    };
    const format = (value, digits) => {
      if (typeof value !== 'number' || !Number.isFinite(value)) return '?';
      let text = String(Number(value.toFixed(Number.isFinite(digits) ? Math.max(0, Math.min(6, digits)) : 2)));
      if (comma) text = text.replace('.', ',');
      return text.replace('-', '−');
    };

    const texCacheAll = new Map();
    const tex = (source, display) => {
      const key = (display ? 'D' : 'I') + source;
      let html = texCacheAll.get(key);
      if (html === undefined) {
        try { html = window.katex ? window.katex.renderToString(source, { throwOnError: false, trust: false, strict: 'ignore', maxExpand: 200, maxSize: 20, displayMode: false }) : null; } catch { html = null; }
        if (texCacheAll.size > 400) texCacheAll.clear();
        texCacheAll.set(key, html);
      }
      return html;
    };
    /** Plain text where the parts between $ signs are typeset as formulas. KaTeX output only, trust disabled. */
    const rich = (node, value, limit) => {
      const text = String(value == null ? '' : value).slice(0, limit || 240);
      if (node._ksText === text) return;
      node._ksText = text; node.textContent = '';
      if (text.indexOf('$') < 0) { node.textContent = text; return; }
      text.split('$').forEach((part, index) => {
        if (!part) return;
        const html = index % 2 ? tex(part) : null;
        if (html) { const span = document.createElement('span'); span.innerHTML = html; node.appendChild(span); }
        else node.appendChild(document.createTextNode(part));
      });
    };

    const style = document.createElement('style');
    style.textContent = S.style + '.ks-note{margin:0;text-align:center;font-size:16px;font-weight:500}.ks-stage canvas{position:absolute;inset:0;width:100%;height:100%}.ks-math{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:6px 28px;padding:10px 14px;border-radius:16px;background:var(--ks-soft);font-size:20px}.ks-math>div{max-width:100%;overflow-x:auto;overflow-y:hidden}.ks-label3{position:absolute;transform:translate(-50%,-130%);font-weight:600;font-size:15px;white-space:nowrap;text-shadow:0 0 4px #fff,0 0 4px #fff}.is-dark .ks-label3{text-shadow:0 0 4px #000,0 0 4px #000}';
    document.head.appendChild(style);
    const root = el('div', 'ks');
    root.style.setProperty('--ks-accent', accent); root.style.setProperty('--ks-soft', soft);
    if (opts.hint) root.appendChild(el('p', 'ks-hint', String(opts.hint).slice(0, 200)));
    const stageSlot = el('div'); stageSlot.style.cssText = 'flex:1 1 0;min-height:120px;display:flex;gap:10px';
    const note = el('p', 'ks-note'); note.hidden = true;
    const mathBox = el('div', 'ks-math'); mathBox.hidden = true;
    const stepSlot = el('div'), panel = el('div', 'ks-panel'), buttons = el('div', 'ks-buttons'), checks = el('div');
    checks.style.cssText = 'display:flex;flex-direction:column;gap:8px';
    root.append(stageSlot, mathBox, note, stepSlot, panel, buttons, checks);
    api.root.textContent = '';
    api.root.appendChild(root);

    let state = api.state.get(), frame = 0, drawer = null, ticker = null, loopId = 0, last = 0, clock = 0, running = false;
    const boards = [], updaters = [], local = {};
    const set = patch => { if (!api.readOnly && patch && typeof patch === 'object') api.state.set(patch); };
    const number = (key, fallback) => typeof state[key] === 'number' ? state[key] : fallback;

    const redrawNow = () => {
      frame = 0;
      for (const board of boards) board.begin();
      if (drawer) drawer(state, boards[0] || null, local);
      for (const board of boards) board.end();
      for (const update of updaters) update();
      panel.hidden = !panel.children.length; buttons.hidden = !buttons.children.length;
    };
    const redraw = () => { if (!frame) frame = requestAnimationFrame(redrawNow); };

    /* ---------- board ---------- */
    const board = viewOptions => {
      const view = Object.assign({ xMin: -10, xMax: 10, yMin: -10, yMax: 10, equal: true, axes: false, grid: false }, viewOptions || {});
      if (!(view.xMax - view.xMin > 1e-9) || !(view.yMax - view.yMin > 1e-9)) { view.xMin = -10; view.xMax = 10; view.yMin = -10; view.yMax = 10; }
      const stage = el('div', 'ks-stage' + (themeName === 'night' || themeName === 'chalk' ? ' is-dark' : ''));
      stage.dataset.theme = themeName; stage.style.background = theme.stage;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.style.touchAction = 'none';
      const texLayer = el('div', 'ks-tex');
      stage.append(svg, texLayer);
      stageSlot.appendChild(stage);
      let out = [], formulas = [], handles = [], width = 0, height = 0, sx = 1, sy = 1, ox = 0, oy = 0, marks = 0;
      const X = x => ox + (x - view.xMin) * sx, Y = y => height - oy - (y - view.yMin) * sy;
      const texCache = new Map();
      const look = o => {
        const options = o || {}, stroke = paint(options.color, theme.ink), fill = options.fill ? paint(options.fill, stroke) : null;
        const weight = finite(options.width) ? Math.max(0.5, Math.min(12, options.width)) : 2.5;
        const opacity = finite(options.opacity) ? Math.max(0, Math.min(1, options.opacity)) : null;
        return { stroke, fill,
          line: `stroke="${stroke}" stroke-width="${weight}" stroke-linecap="round" stroke-linejoin="round"${options.dash ? ' stroke-dasharray="7 6"' : ''}`,
          area: fill ? `fill="${fill}" fill-opacity="${opacity == null ? 0.3 : opacity}"` : 'fill="none"',
          fade: !fill && opacity != null ? ` opacity="${opacity}"` : '', weight };
      };
      const push = text => { if (marks++ < MAX_MARKS) out.push(text); };
      const turnPoint = (options, x, y) => {
        const turn = options && options.turn;
        if (!turn || !finite(turn.angle)) return [x, y];
        const cx = finite(turn.x) ? turn.x : 0, cy = finite(turn.y) ? turn.y : 0, c = Math.cos(turn.angle * rad), s = Math.sin(turn.angle * rad);
        return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c];
      };
      const points = (list, options) => (Array.isArray(list) ? list.slice(0, 400) : []).map(point => turnPoint(options, Number(point[0]), Number(point[1])))
        .filter(point => finite(point[0], point[1])).map(point => px(X(point[0])) + ',' + px(Y(point[1])));
      const head = (x1, y1, x2, y2, color, size) => {
        const angle = Math.atan2(y2 - y1, x2 - x1), a = angle + 2.6, b = angle - 2.6;
        return `<polygon points="${px(x2)},${px(y2)} ${px(x2 + size * Math.cos(a))},${px(y2 + size * Math.sin(a))} ${px(x2 + size * Math.cos(b))},${px(y2 + size * Math.sin(b))}" fill="${color}"/>`;
      };
      const self = {
        view,
        begin() {
          width = stage.clientWidth; height = stage.clientHeight; out = []; formulas = []; handles = []; marks = 0;
          const xRange = view.xMax - view.xMin, yRange = view.yMax - view.yMin;
          sx = width / xRange; sy = height / yRange; ox = 0; oy = 0;
          if (view.equal !== false) { const s = Math.min(sx, sy); ox = (width - s * xRange) / 2; oy = (height - s * yRange) / 2; sx = sy = s; }
          if (width < 10 || height < 10) return;
          if (view.grid || view.axes) {
            const stepX = niceStep(width / sx, width), stepY = view.equal !== false ? stepX : niceStep(height / sy, height);
            const left = view.xMin - ox / sx, right = view.xMax + ox / sx, bottom = view.yMin - oy / sy, top = view.yMax + oy / sy;
            const axisY = Math.min(top, Math.max(bottom, 0)), axisX = Math.min(right, Math.max(left, 0));
            for (let x = Math.ceil(left / stepX) * stepX, n = 0; x <= right && n < 80; x += stepX, n++) {
              if (view.grid) out.push(`<line x1="${px(X(x))}" y1="0" x2="${px(X(x))}" y2="${height}" stroke="${theme.grid}" stroke-width="1"/>`);
              if (view.axes && Math.abs(x) > stepX / 2 && X(x) > 16 && X(x) < width - 16) out.push(`<text x="${px(X(x))}" y="${px(Math.min(height - 4, Y(axisY) + 16))}" font-size="13" fill="${theme.muted}" text-anchor="middle">${esc(format(x, 4))}</text>`);
            }
            for (let y = Math.ceil(bottom / stepY) * stepY, n = 0; y <= top && n < 80; y += stepY, n++) {
              if (view.grid) out.push(`<line x1="0" y1="${px(Y(y))}" x2="${width}" y2="${px(Y(y))}" stroke="${theme.grid}" stroke-width="1"/>`);
              if (view.axes && Math.abs(y) > stepY / 2 && Y(y) > 12 && Y(y) < height - 12) out.push(`<text x="${px(Math.max(32, X(axisX) - 7))}" y="${px(Y(y) + 4)}" font-size="13" fill="${theme.muted}" text-anchor="end">${esc(format(y, 4))}</text>`);
            }
            if (view.axes) {
              out.push(`<line x1="0" y1="${px(Y(axisY))}" x2="${width}" y2="${px(Y(axisY))}" stroke="${theme.axis}" stroke-width="1.5"/>`);
              out.push(`<line x1="${px(X(axisX))}" y1="0" x2="${px(X(axisX))}" y2="${height}" stroke="${theme.axis}" stroke-width="1.5"/>`);
            }
          }
        },
        end() {
          if (width < 10 || height < 10) return;
          svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
          svg.innerHTML = out.join('');
          S.placeLabels(svg, width, height);
          svg.style.cursor = handles.length ? 'grab' : '';
          texLayer.textContent = '';
          for (const item of formulas.slice(0, 40)) {
            const box = el('div');
            let html = texCache.get(item.tex);
            if (html === undefined) {
              try { html = window.katex ? window.katex.renderToString(item.tex, { throwOnError: false, trust: false, strict: 'ignore', maxExpand: 200, maxSize: 20 }) : null; } catch { html = null; }
              if (texCache.size > 400) texCache.clear();
              texCache.set(item.tex, html);
            }
            if (html) box.innerHTML = html; else box.textContent = item.tex; // KaTeX output only, with trust disabled.
            box.style.cssText = `left:${px(item.x)}px;top:${px(item.y)}px;font-size:${item.size}px;color:${item.color};transform:translate(${item.anchor === 'start' ? '0' : item.anchor === 'end' ? '-100%' : '-50%'},-50%)`;
            texLayer.appendChild(box);
          }
        },
        line(x1, y1, x2, y2, o) {
          const a = turnPoint(o, x1, y1), b = turnPoint(o, x2, y2), L = look(o);
          if (!finite(a[0], a[1], b[0], b[1])) return self;
          const ax = X(a[0]), ay = Y(a[1]), bx = X(b[0]), by = Y(b[1]), arrow = o && o.arrow;
          push(`<g${L.fade}><line x1="${px(ax)}" y1="${px(ay)}" x2="${px(bx)}" y2="${px(by)}" ${L.line}/>`
            + (arrow ? head(ax, ay, bx, by, L.stroke, 7 + L.weight * 2) : '') + (arrow === 'both' ? head(bx, by, ax, ay, L.stroke, 7 + L.weight * 2) : '')
            + '</g>' + (o && o.label ? `<text x="${px((ax + bx) / 2 + 10)}" y="${px((ay + by) / 2 - 8)}" font-size="15" font-weight="600" fill="${L.stroke}" paint-order="stroke" stroke="${theme.halo}" stroke-width="4">${esc(o.label)}</text>` : ''));
          return self;
        },
        arrow(x1, y1, x2, y2, o) { return self.line(x1, y1, x2, y2, Object.assign({}, o, { arrow: (o && o.arrow) || 'end' })); },
        polygon(list, o) { const p = points(list, o), L = look(o); if (p.length >= 2) push(`<polygon points="${p.join(' ')}" ${L.area} ${L.line}${L.fade}/>`); return self; },
        path(list, o) { const p = points(list, o), L = look(o); if (p.length >= 2) push(`<polyline points="${p.join(' ')}" fill="none" class="ks-glow" style="color:${L.stroke}" ${L.line}${L.fade}/>`); return self; },
        rect(x, y, w, h, o) { return finite(x, y, w, h) ? self.polygon([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], o) : self; },
        ngon(x, y, r, n, angle, o) {
          if (!finite(x, y, r)) return self;
          const sides = Math.max(3, Math.min(60, Math.round(n) || 3)), start = finite(angle) ? angle : 90, list = [];
          for (let k = 0; k < sides; k++) list.push([x + r * Math.cos((start + 360 * k / sides) * rad), y + r * Math.sin((start + 360 * k / sides) * rad)]);
          return self.polygon(list, o);
        },
        circle(x, y, r, o) {
          const c = turnPoint(o, x, y), L = look(o);
          if (finite(c[0], c[1], r)) push(`<ellipse cx="${px(X(c[0]))}" cy="${px(Y(c[1]))}" rx="${px(Math.abs(r) * sx)}" ry="${px(Math.abs(r) * sy)}" ${L.area} ${L.line}${L.fade}/>`);
          return self;
        },
        /** Pie slice from angle `from` to `to` in degrees, counter-clockwise. */
        sector(x, y, r, from, to, o) {
          if (!finite(x, y, r, from, to)) return self;
          const span = Math.max(-360, Math.min(360, to - from)), parts = Math.max(2, Math.ceil(Math.abs(span) / 6)), list = [[x, y]];
          for (let k = 0; k <= parts; k++) list.push([x + r * Math.cos((from + span * k / parts) * rad), y + r * Math.sin((from + span * k / parts) * rad)]);
          return self.polygon(list, o);
        },
        /** Open arc, and with a label an angle mark. */
        arc(x, y, r, from, to, o) {
          if (!finite(x, y, r, from, to)) return self;
          const span = Math.max(-360, Math.min(360, to - from)), parts = Math.max(2, Math.ceil(Math.abs(span) / 6)), list = [];
          for (let k = 0; k <= parts; k++) list.push([x + r * Math.cos((from + span * k / parts) * rad), y + r * Math.sin((from + span * k / parts) * rad)]);
          self.path(list, o);
          if (o && o.label) { const mid = (from + span / 2) * rad; self.text(x + r * 1.45 * Math.cos(mid), y + r * 1.45 * Math.sin(mid), o.label, { color: o.color, size: 15 }); }
          return self;
        },
        angle(x, y, from, to, o) { return self.arc(x, y, (o && finite(o.r) ? o.r : (view.xMax - view.xMin) / 14), from, to, o); },
        plot(fn, o) {
          if (typeof fn !== 'function') return self;
          const from = o && finite(o.from) ? o.from : view.xMin - ox / sx, to = o && finite(o.to) ? o.to : view.xMax + ox / sx, L = look(o);
          let d = '', pen = false, lastY = 0;
          for (let k = 0; k <= 240; k++) {
            const x = from + (to - from) * k / 240, value = Number(fn(x)), sxp = X(x), syp = Y(value);
            if (!finite(value) || (pen && Math.abs(syp - lastY) > height * 3)) { pen = false; continue; }
            d += (pen ? 'L' : 'M') + px(sxp) + ',' + px(Math.max(-height, Math.min(2 * height, syp)));
            pen = true; lastY = syp;
          }
          if (d) push(`<path d="${d}" fill="none" class="ks-glow" style="color:${L.stroke}" ${L.line}${L.fade}/>`);
          return self;
        },
        /** Parametric curve: fn(t) returns [x, y]. */
        curve(fn, from, to, o) {
          if (typeof fn !== 'function' || !finite(from, to)) return self;
          const list = [];
          for (let k = 0; k <= 240; k++) { const point = fn(from + (to - from) * k / 240); if (Array.isArray(point)) list.push(point); }
          return self.path(list, o);
        },
        /** Filled region between fn and the base (0 or another function) from `from` to `to`. */
        area(fn, from, to, o) {
          if (typeof fn !== 'function' || !finite(from, to) || to <= from) return self;
          const base = o && typeof o.base === 'function' ? o.base : () => (o && finite(o.base) ? o.base : 0), upper = [], lower = [];
          for (let k = 0; k <= 120; k++) { const x = from + (to - from) * k / 120, top = Number(fn(x)), bottom = Number(base(x)); if (finite(top, bottom)) { upper.push([x, top]); lower.push([x, bottom]); } }
          const L = look(Object.assign({ fill: (o && (o.fill || o.color)) || 'blue' }, o));
          const p = points(upper.concat(lower.reverse()));
          if (p.length >= 3) push(`<polygon points="${p.join(' ')}" fill="${L.fill}" fill-opacity="${o && finite(o.opacity) ? o.opacity : 0.3}" stroke="none"/>`);
          return self;
        },
        numberline(y, from, to, step, o) {
          if (!finite(y, from, to) || to <= from) return self;
          const L = look(o), gap = Math.abs(step) || 1, yy = Y(y), x1 = X(from) - 14, x2 = X(to) + 14;
          let ticks = '';
          for (let value = from, k = 0; value <= to + gap * 1e-6 && k < 80; value = from + ++k * gap)
            ticks += `<line x1="${px(X(value))}" y1="${px(yy - 7)}" x2="${px(X(value))}" y2="${px(yy + 7)}" stroke="${L.stroke}" stroke-width="2"/><text x="${px(X(value))}" y="${px(yy + 26)}" font-size="14" fill="${theme.ink}" text-anchor="middle">${esc(format(value, 4))}</text>`;
          push(`<g><line x1="${px(x1)}" y1="${px(yy)}" x2="${px(x2)}" y2="${px(yy)}" ${L.line}/>` + head(x1, yy, x2 + 8, yy, L.stroke, 10) + head(x2, yy, x1 - 8, yy, L.stroke, 10) + ticks + '</g>');
          return self;
        },
        text(x, y, value, o) {
          const at = turnPoint(o, x, y);
          if (!finite(at[0], at[1])) return self;
          const size = o && finite(o.size) ? Math.max(9, Math.min(48, o.size)) : 17, color = paint(o && o.color, theme.ink), anchor = o && o.anchor;
          push(`<text x="${px(X(at[0]))}" y="${px(Y(at[1]) + size * 0.35)}" font-size="${size}" font-weight="${o && o.bold === false ? 400 : 600}" fill="${color}" text-anchor="${anchor === 'start' ? 'start' : anchor === 'end' ? 'end' : 'middle'}" paint-order="stroke" stroke="${theme.halo}" stroke-width="4" stroke-linejoin="round">${esc(String(value).slice(0, 200))}</text>`);
          return self;
        },
        formula(x, y, tex, o) {
          if (finite(x, y)) formulas.push({ x: X(x), y: Y(y), tex: String(tex).slice(0, 300), size: o && finite(o.size) ? Math.max(10, Math.min(40, o.size)) : 20, color: paint(o && o.color, theme.ink), anchor: o && o.anchor });
          return self;
        },
        point(x, y, o) {
          if (!finite(x, y)) return self;
          const color = paint(o && o.color, theme.ink);
          push(`<circle data-point="" cx="${px(X(x))}" cy="${px(Y(y))}" r="${o && finite(o.r) ? Math.max(2, Math.min(30, o.r)) : 5}" fill="${color}" stroke="${theme.halo}" stroke-width="2"/>`
            + (o && o.label ? `<text class="ks-point-label" x="${px(X(x) + 12)}" y="${px(Y(y) - 10)}" font-size="16" font-weight="600" fill="${color}" paint-order="stroke" stroke="${theme.halo}" stroke-width="4">${esc(String(o.label).slice(0, 60))}</text>` : ''));
          return self;
        },
        /** Draggable point. onDrag(x, y) receives world coordinates; usually it calls app.set({...}). */
        handle(x, y, onDrag, o) {
          if (!finite(x, y)) return self;
          const color = paint(o && o.color, accent), hidden = o && o.hidden;
          if (!hidden) push(`<circle cx="${px(X(x))}" cy="${px(Y(y))}" r="15" fill="${color}" class="ks-pulse"/><circle data-point="" cx="${px(X(x))}" cy="${px(Y(y))}" r="9" fill="${color}" stroke="${theme.halo}" stroke-width="3"/>`
            + (o && o.label ? `<text class="ks-point-label" x="${px(X(x) + 14)}" y="${px(Y(y) - 12)}" font-size="16" font-weight="600" fill="${color}" paint-order="stroke" stroke="${theme.halo}" stroke-width="4">${esc(String(o.label).slice(0, 60))}</text>` : ''));
          if (typeof onDrag === 'function' && handles.length < 60) handles.push({ x: X(x), y: Y(y), reach: o && finite(o.reach) ? Math.max(20, Math.min(120, o.reach)) : 34, onDrag });
          return self;
        },
        toScreen: (x, y) => [X(x), Y(y)],
        get width() { return width; }, get height() { return height; },
      };
      let dragging = null;
      const world = event => { const box = stage.getBoundingClientRect(); const pxl = event.clientX - box.left, pyl = event.clientY - box.top; return { px: pxl, py: pyl, x: view.xMin + (pxl - ox) / sx, y: view.yMin + (height - oy - pyl) / sy }; };
      svg.addEventListener('pointerdown', event => {
        if (api.readOnly || !handles.length) return;
        const at = world(event); let best = null, distance = Infinity;
        for (const handle of handles) { const d = Math.hypot(handle.x - at.px, handle.y - at.py); if (d < handle.reach && d < distance) { distance = d; best = handle; } }
        if (!best) return;
        dragging = best;
        try { svg.setPointerCapture(event.pointerId); } catch { /* pointer already gone */ }
        event.preventDefault();
      });
      svg.addEventListener('pointermove', event => { if (!dragging) return; const at = world(event); dragging.onDrag(at.x, at.y); event.preventDefault(); });
      const drop = () => { dragging = null; };
      svg.addEventListener('pointerup', drop); svg.addEventListener('pointercancel', drop);
      if (typeof ResizeObserver === 'function') new ResizeObserver(redraw).observe(stage);
      boards.push(self);
      redraw();
      return self;
    };

    /* ---------- 3D space (needs "three" in libraries) ---------- */
    const space = spaceOptions => {
      const T = window.THREE;
      if (!T) throw new Error('app.space needs "three" in libraries');
      const o = Object.assign({ distance: 12, yaw: 35, pitch: 22 }, spaceOptions || {});
      const keys = o.keys && typeof o.keys === 'object' ? o.keys : {};
      const base = finite(o.distance) && o.distance > 0 ? o.distance : 12;
      const cam = { yaw: finite(o.yaw) ? o.yaw : 35, pitch: finite(o.pitch) ? o.pitch : 22, dist: base };
      const centre = Array.isArray(o.target) && finite(o.target[0], o.target[1], o.target[2]) ? o.target : [0, 0, 0];
      const stage = el('div', 'ks-stage' + (themeName === 'night' || themeName === 'chalk' ? ' is-dark' : ''));
      stage.dataset.theme = themeName; stage.style.background = theme.stage; stage.style.touchAction = 'none'; stage.style.cursor = 'grab';
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      renderer.domElement.style.touchAction = 'none';
      const labelLayer = el('div', 'ks-tex');
      stage.append(renderer.domElement, labelLayer);
      stageSlot.appendChild(stage);
      const scene = new T.Scene(), camera = new T.PerspectiveCamera(36, 1, 0.05, 2000), group = new T.Group();
      const sun = new T.DirectionalLight(0xffffff, 1.7); sun.position.set(2.5, 4, 5);
      camera.add(sun); scene.add(camera, group, new T.HemisphereLight(0xffffff, 0x9aa7b8, 1.5));
      let width = 0, height = 0, labels = [], handles = [], made = 0, pending = 0, sent = 0, sendTimer = 0;
      const V = p => new T.Vector3(Number(p && p[0]) || 0, Number(p && p[1]) || 0, Number(p && p[2]) || 0);
      const colour = (value, fallback) => new T.Color(paint(value, fallback));
      const place = () => {
        if (keys.yaw && typeof state[keys.yaw] === 'number' && !pointers.size) cam.yaw = state[keys.yaw];
        if (keys.pitch && typeof state[keys.pitch] === 'number' && !pointers.size) cam.pitch = state[keys.pitch];
        cam.pitch = Math.max(-89, Math.min(89, cam.pitch)); cam.dist = Math.max(base * 0.3, Math.min(base * 4, cam.dist));
        const yaw = cam.yaw * rad, pitch = cam.pitch * rad;
        camera.position.set(centre[0] + cam.dist * Math.cos(pitch) * Math.sin(yaw), centre[1] + cam.dist * Math.sin(pitch), centre[2] + cam.dist * Math.cos(pitch) * Math.cos(yaw));
        camera.lookAt(centre[0], centre[1], centre[2]); camera.updateMatrixWorld();
      };
      const screen = p => { const v = V(p).project(camera); return { x: (v.x + 1) / 2 * width, y: (1 - v.y) / 2 * height, front: v.z < 1 }; };
      const frame3 = () => {
        pending = 0;
        if (width < 10 || height < 10) return;
        place();
        renderer.render(scene, camera);
        let shown = 0;
        for (const item of labels) {
          const at = screen(item.p);
          if (!at.front) continue;
          const node = labelLayer.children[shown++] || labelLayer.appendChild(el('div', 'ks-label3'));
          rich(node, item.text, 80);
          node.style.left = px(at.x) + 'px'; node.style.top = px(at.y) + 'px'; node.style.color = item.color; node.style.fontSize = item.size + 'px';
        }
        while (labelLayer.children.length > shown) labelLayer.lastChild.remove();
        for (const handle of handles) handle.at = screen(handle.p);
      };
      const render = () => { if (!pending) pending = requestAnimationFrame(frame3); };
      const share = () => {
        if (api.readOnly || (!keys.yaw && !keys.pitch)) return;
        const send = () => { sendTimer = 0; sent = Date.now(); const patch = {}; if (keys.yaw) patch[keys.yaw] = Math.round(((cam.yaw % 360) + 540) % 360 - 180); if (keys.pitch) patch[keys.pitch] = Math.round(cam.pitch); set(patch); };
        if (!sendTimer) sendTimer = setTimeout(send, Math.max(0, 140 - (Date.now() - sent)));
      };
      const material = options => {
        const opacity = options && finite(options.opacity) ? Math.max(0.05, Math.min(1, options.opacity)) : 1;
        return new T.MeshStandardMaterial({ color: colour(options && (options.fill || options.color), accent), transparent: opacity < 1, opacity, depthWrite: opacity >= 1,
          side: T.DoubleSide, flatShading: !(options && options.smooth), roughness: 0.75, metalness: 0 });
      };
      const keep = object => { if (made++ < 600) group.add(object); return object; };
      const lineOf = (points, options) => {
        const geometry = new T.BufferGeometry().setFromPoints(points), color = colour(options && options.color, theme.ink);
        const line = new T.Line(geometry, options && options.dash ? new T.LineDashedMaterial({ color, dashSize: base * 0.025, gapSize: base * 0.018 }) : new T.LineBasicMaterial({ color }));
        if (options && options.dash) line.computeLineDistances();
        return keep(line);
      };
      const self3 = {
        THREE: T, scene, camera, renderer, group, render,
        begin() { group.traverse(child => { if (child.geometry) child.geometry.dispose(); if (child.material) child.material.dispose(); }); group.clear(); labels = []; handles = []; made = 0; },
        end() { frame3(); },
        /** Any THREE object. It is removed and disposed before the next draw. */
        add(object) { return object && object.isObject3D ? keep(object) : object; },
        /** A THREE geometry as a shaded body with drawn edges. options: color, opacity, edges, at, smooth. */
        mesh(geometry, options) {
          const mesh = keep(new T.Mesh(geometry, material(options)));
          if (options && Array.isArray(options.at)) mesh.position.copy(V(options.at));
          if (!options || options.edges !== false) mesh.add(new T.LineSegments(new T.EdgesGeometry(geometry, 12), new T.LineBasicMaterial({ color: colour(options && options.edgeColor, theme.ink) })));
          return mesh;
        },
        /** A body from its vertices and faces: faces are lists of vertex numbers. Every face is flat and every edge is drawn. */
        solid(vertices, faces, options) {
          const points = (Array.isArray(vertices) ? vertices.slice(0, 400) : []).map(V), triangles = [], edges = [], seen = new Set();
          for (const face of (Array.isArray(faces) ? faces.slice(0, 400) : [])) {
            const ring = (Array.isArray(face) ? face : []).map(index => points[index]).filter(Boolean);
            for (let k = 1; k + 1 < ring.length; k++) triangles.push(ring[0], ring[k], ring[k + 1]);
            for (let k = 0; k < face.length && ring.length === face.length; k++) {
              const a = face[k], b = face[(k + 1) % face.length], id = a < b ? a + ':' + b : b + ':' + a;
              if (!seen.has(id)) { seen.add(id); edges.push(points[a], points[b]); }
            }
          }
          const geometry = new T.BufferGeometry().setFromPoints(triangles); geometry.computeVertexNormals();
          const mesh = keep(new T.Mesh(geometry, material(options)));
          if ((!options || options.edges !== false) && edges.length) mesh.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(edges), new T.LineBasicMaterial({ color: colour(options && options.edgeColor, theme.ink) })));
          return mesh;
        },
        /** One flat polygon in space. */
        face(points, options) { return self3.solid(points, [points.map((_, index) => index)], options); },
        segment(a, b, options) {
          const line = lineOf([V(a), V(b)], options);
          if (options && options.label) labels.push({ p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], text: options.label, color: paint(options.color, theme.ink), size: 15 });
          return line;
        },
        path(points, options) { return lineOf((Array.isArray(points) ? points.slice(0, 800) : []).map(V), options); },
        arrow(a, b, options) {
          const from = V(a), to = V(b), direction = to.clone().sub(from), length = direction.length();
          if (!(length > 1e-9)) return null;
          self3.segment(a, b, options);
          const cone = keep(new T.Mesh(new T.ConeGeometry(base * 0.014, base * 0.045, 16), new T.MeshBasicMaterial({ color: colour(options && options.color, theme.ink) })));
          cone.position.copy(to).addScaledVector(direction.normalize(), -base * 0.022); cone.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), direction);
          return cone;
        },
        point(p, options) {
          const dot = keep(new T.Mesh(new T.SphereGeometry(options && finite(options.r) ? options.r : base * 0.013, 16, 12), new T.MeshBasicMaterial({ color: colour(options && options.color, theme.ink) })));
          dot.position.copy(V(p));
          if (options && options.label) self3.label(p, options.label, options);
          return dot;
        },
        /** Text at a point in space; parts between $ signs are formulas. */
        label(p, text, options) { if (labels.length < 60) labels.push({ p: [p[0], p[1], p[2]], text, color: paint(options && options.color, theme.ink), size: options && finite(options.size) ? Math.max(10, Math.min(30, options.size)) : 15 }); return self3; },
        /** Floor grid in the plane y = height. */
        grid(size, height0) { const grid = keep(new T.GridHelper(finite(size) ? size : base, 10, colour(null, theme.axis), colour(null, theme.grid))); grid.position.y = finite(height0) ? height0 : 0; return grid; },
        /**
         * Draggable point in space. With options.axis ([x,y,z]) it slides along that direction, otherwise it moves in the
         * plane facing the viewer. onDrag([x,y,z]) usually calls app.set({...}).
         */
        handle(p, onDrag, options) {
          self3.point(p, { color: (options && options.color) || 'yellow', r: base * 0.017, label: options && options.label });
          if (typeof onDrag === 'function' && handles.length < 30) handles.push({ p: [p[0], p[1], p[2]], axis: options && Array.isArray(options.axis) ? V(options.axis).normalize() : null, onDrag });
          return self3;
        },
        toScreen: p => { const at = screen(p); return [at.x, at.y]; },
        get yaw() { return cam.yaw; }, get pitch() { return cam.pitch; },
        view(yaw, pitch, distance) { if (finite(yaw)) cam.yaw = yaw; if (finite(pitch)) cam.pitch = pitch; if (finite(distance)) cam.dist = distance; render(); return self3; },
      };
      const pointers = new Map();
      let grabbed = null, pinch = 0;
      const local3 = event => { const box = stage.getBoundingClientRect(); return { x: event.clientX - box.left, y: event.clientY - box.top }; };
      stage.addEventListener('pointerdown', event => {
        const at = local3(event);
        pointers.set(event.pointerId, at);
        try { stage.setPointerCapture(event.pointerId); } catch { /* pointer already gone */ }
        if (pointers.size === 1 && !api.readOnly) {
          let distance = 40;
          for (const handle of handles) { const d = handle.at ? Math.hypot(handle.at.x - at.x, handle.at.y - at.y) : Infinity; if (d < distance) { distance = d; grabbed = { handle, start: V(handle.p), from: at }; } }
        }
        if (pointers.size === 2) { const list = [...pointers.values()]; pinch = Math.hypot(list[0].x - list[1].x, list[0].y - list[1].y); grabbed = null; }
        stage.style.cursor = 'grabbing';
        event.preventDefault();
      });
      stage.addEventListener('pointermove', event => {
        const before = pointers.get(event.pointerId);
        if (!before) return;
        const at = local3(event);
        pointers.set(event.pointerId, at);
        if (pointers.size >= 2) {
          const list = [...pointers.values()], gap = Math.hypot(list[0].x - list[1].x, list[0].y - list[1].y);
          if (pinch > 0 && gap > 0) cam.dist *= pinch / gap;
          pinch = gap; render();
        } else if (grabbed) {
          const start = grabbed.start;
          if (grabbed.handle.axis) {
            const a = screen([start.x, start.y, start.z]), tip = start.clone().add(grabbed.handle.axis), b = screen([tip.x, tip.y, tip.z]);
            const ux = b.x - a.x, uy = b.y - a.y, size = ux * ux + uy * uy;
            if (size > 1e-6) { const t = ((at.x - grabbed.from.x) * ux + (at.y - grabbed.from.y) * uy) / size, next = start.clone().addScaledVector(grabbed.handle.axis, t); grabbed.handle.onDrag([next.x, next.y, next.z]); }
          } else {
            const ray = new T.Raycaster(); ray.setFromCamera(new T.Vector2(at.x / width * 2 - 1, 1 - at.y / height * 2), camera);
            const plane = new T.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new T.Vector3()), start), hit = ray.ray.intersectPlane(plane, new T.Vector3());
            if (hit) grabbed.handle.onDrag([hit.x, hit.y, hit.z]);
          }
        } else { cam.yaw -= (at.x - before.x) * 0.45; cam.pitch += (at.y - before.y) * 0.45; cam.pitch = Math.max(-89, Math.min(89, cam.pitch)); share(); render(); }
        event.preventDefault();
      });
      const release = event => { pointers.delete(event.pointerId); pinch = 0; if (!pointers.size) { grabbed = null; stage.style.cursor = 'grab'; } };
      stage.addEventListener('pointerup', release); stage.addEventListener('pointercancel', release);
      stage.addEventListener('wheel', event => { cam.dist *= Math.exp(Math.max(-1, Math.min(1, event.deltaY / 300))); render(); event.preventDefault(); }, { passive: false });
      const fit = () => { width = stage.clientWidth; height = stage.clientHeight; if (width < 10 || height < 10) return; renderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix(); frame3(); };
      if (typeof ResizeObserver === 'function') new ResizeObserver(fit).observe(stage);
      fit();
      boards.push(self3);
      redraw();
      return self3;
    };

    /* ---------- controls ---------- */
    const row = label => { const node = el('div', 'ks-row'); node.appendChild(el('label', '', String(label == null ? '' : label).slice(0, 40))); panel.appendChild(node); return node; };
    const clampStep = (o, value) => {
      const min = finite(o.min) ? o.min : 0, max = finite(o.max) ? o.max : 10, step = o.step > 0 ? o.step : 0;
      let next = Math.min(max, Math.max(min, Number(value)));
      if (!Number.isFinite(next)) next = min;
      if (step) next = Math.min(max, Math.max(min, Number((min + Math.round((next - min) / step) * step).toFixed(6))));
      return next;
    };
    const self = {
      board, space, set, redraw, local, format, language, words,
      /** Formulas under the stage, typeset with KaTeX: a LaTeX string, a list of them, or a function of the state. */
      math(value) {
        mathBox.hidden = false;
        updaters.push(() => {
          const list = [].concat(typeof value === 'function' ? value(state) : value).slice(0, 6).map(item => String(item).slice(0, 300)), key = list.join('\n');
          if (mathBox._ksKey === key) return;
          mathBox._ksKey = key; mathBox.textContent = '';
          for (const item of list) { const box = el('div'), html = tex('\\displaystyle ' + item); if (html) box.innerHTML = html; else box.textContent = item; mathBox.appendChild(box); }
        });
        return self;
      },
      // Keep every value as text, including strings supplied by a generated program.
      table(headers, rows) {
        const columns = headers.slice(0, 8);
        const wrap = el('div', 'ks-table');
        const table = el('table');
        const head = table.createTHead().insertRow();
        for (const title of columns) {
          const th = el('th', '', String(title).slice(0, 64));
          th.scope = 'col';
          head.appendChild(th);
        }
        const body = table.createTBody();
        wrap.appendChild(table);
        root.insertBefore(wrap, note);
        updaters.push(() => {
          const data = typeof rows === 'function' ? rows(state) : rows;
          const values = Array.isArray(data) ? data.slice(0, 100) : [];
          wrap.hidden = !values.length;
          while (body.rows.length > values.length) body.deleteRow(-1);
          values.forEach((row, i) => {
            const tr = body.rows[i] || body.insertRow();
            columns.forEach((_, j) => {
              const cell = tr.cells[j] || tr.insertCell();
              const value = String(row?.[j] ?? '').slice(0, 100);
              if (cell.textContent !== value) cell.textContent = value;
            });
          });
        });
        redraw();
        return self;
      },
      get state() { return state; }, get readOnly() { return api.readOnly; }, get time() { return clock; },
      color: name => paint(name, theme.ink),
      slider(key, o) {
        o = o || {};
        const node = row(o.label || key), input = el('input'), output = el('output');
        input.type = 'range'; input.min = finite(o.min) ? o.min : 0; input.max = finite(o.max) ? o.max : 10; input.step = o.step > 0 ? o.step : 'any';
        input.setAttribute('aria-label', o.label || key);
        input.addEventListener('input', () => set({ [key]: clampStep(o, input.value) }));
        node.append(input, output);
        updaters.push(() => {
          const value = number(key, Number(input.min));
          input.value = String(value); input.disabled = api.readOnly; output.textContent = format(value, 3) + (o.unit ? ' ' + String(o.unit).slice(0, 6) : '');
          input.style.setProperty('--p', (100 * (value - input.min) / Math.max(1e-9, input.max - input.min)).toFixed(1) + '%');
        });
        return self;
      },
      stepper(key, o) {
        o = o || {};
        const node = row(o.label || key), minus = el('button', 'ks-round', '−'), plus = el('button', 'ks-round', '+'), output = el('output');
        minus.type = plus.type = 'button';
        minus.addEventListener('click', () => set({ [key]: clampStep(o, number(key, 0) - (o.step > 0 ? o.step : 1)) }));
        plus.addEventListener('click', () => set({ [key]: clampStep(o, number(key, 0) + (o.step > 0 ? o.step : 1)) }));
        node.append(minus, output, plus);
        updaters.push(() => { output.textContent = format(number(key, 0), 3); });
        return self;
      },
      toggle(key, o) {
        const node = row((o && o.label) || key), input = el('input', 'ks-switch'); input.type = 'checkbox'; input.setAttribute('aria-label', (o && o.label) || key);
        input.addEventListener('change', () => set({ [key]: typeof state[key] === 'number' ? (input.checked ? 1 : 0) : input.checked }));
        node.appendChild(input);
        updaters.push(() => { input.checked = !!state[key]; input.disabled = api.readOnly; });
        return self;
      },
      choice(key, list, o) {
        const node = row((o && o.label) || ''), group = el('div', 'ks-seg');
        const made = (Array.isArray(list) ? list.slice(0, 8) : []).map(option => {
          const value = option && typeof option === 'object' ? option.value : option, button = el('button', '', String(option && typeof option === 'object' ? option.label : option).slice(0, 24));
          button.type = 'button'; button.addEventListener('click', () => set({ [key]: value }));
          group.appendChild(button); return [button, value];
        });
        node.appendChild(group);
        updaters.push(() => { for (const [button, value] of made) button.classList.toggle('is-on', state[key] === value); });
        return self;
      },
      input(key, o) {
        o = o || {};
        const node = row(o.label || key), input = el('input'); input.type = 'number'; input.inputMode = 'decimal'; input.setAttribute('aria-label', o.label || key);
        input.addEventListener('change', () => set({ [key]: clampStep(o, String(input.value).replace(',', '.')) }));
        node.appendChild(input);
        updaters.push(() => { if (document.activeElement !== input) input.value = String(number(key, 0)); input.disabled = api.readOnly; });
        return self;
      },
      button(label, onClick, o) {
        const button = el('button', o && o.main ? 'is-main' : '', String(label).slice(0, 40)); button.type = 'button';
        button.addEventListener('click', () => { if (!api.readOnly && typeof onClick === 'function') onClick(state); redraw(); });
        buttons.appendChild(button);
        if (o && typeof o.show === 'function') updaters.push(() => { button.hidden = !o.show(state); });
        if (o && typeof o.label === 'function') updaters.push(() => { button.textContent = String(o.label(state)).slice(0, 40); });
        return self;
      },
      reset(label) {
        const button = el('button', 'ks-quiet', '↺ ' + (label || words.reset)); button.type = 'button';
        button.addEventListener('click', () => { if (!api.readOnly) { clock = 0; api.state.reset(); } });
        buttons.appendChild(button);
        return self;
      },
      /** Step by step explanation. `key` is a number in the state from 0 to texts.length - 1. */
      steps(key, texts) {
        const list = (Array.isArray(texts) ? texts : []).slice(0, 12);
        if (!list.length) return self;
        const bar = el('div', 'ks-step'), back = el('button', 'ks-round', '‹'), next = el('button', 'ks-round is-main', '›'), body = el('div', 'ks-step-body'), text = el('p'), dots = el('div', 'ks-dots');
        back.type = next.type = 'button'; back.setAttribute('aria-label', words.back); next.setAttribute('aria-label', words.next);
        for (let k = 0; k < list.length; k++) dots.appendChild(el('i'));
        const at = () => Math.max(0, Math.min(list.length - 1, Math.round(number(key, 0))));
        back.addEventListener('click', () => set({ [key]: Math.max(0, at() - 1) }));
        next.addEventListener('click', () => set({ [key]: Math.min(list.length - 1, at() + 1) }));
        body.append(text, dots); bar.append(back, body, next); stepSlot.appendChild(bar);
        updaters.push(() => {
          const index = at(), value = list[index];
          rich(text, typeof value === 'function' ? value(state) : value);
          for (let k = 0; k < dots.children.length; k++) dots.children[k].classList.toggle('is-on', k === index);
          back.disabled = index <= 0 || api.readOnly; next.disabled = index >= list.length - 1 || api.readOnly;
        });
        return self;
      },
      /** A caption under the stage: a string or a function of the state. */
      note(value) { note.hidden = false; updaters.push(() => { rich(note, typeof value === 'function' ? value(state) : value); }); return self; },
      /** A question with a number answer. `answer` is a number or a function of the state. The answer is never shown. */
      check(question, answer, o) {
        const line = el('div', 'ks-check'), input = el('input'), button = el('button', 'is-main', words.check), mark = el('em');
        input.type = 'text'; input.inputMode = 'decimal'; input.placeholder = '?'; input.style.width = '96px'; input.setAttribute('aria-label', words.answer);
        button.type = 'button'; mark.setAttribute('role', 'status');
        const index = checks.children.length, marks = self._marks || (self._marks = []);
        const run = () => {
          const typed = String(input.value).trim().replace(',', '.');
          if (!typed) return;
          const fraction = /^(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/.exec(typed);
          const value = fraction ? Number(fraction[1]) / Number(fraction[2]) : Number(typed), expected = Number(typeof answer === 'function' ? answer(state) : answer);
          const correct = Number.isFinite(value) && Number.isFinite(expected) && Math.abs(value - expected) <= Math.max(1e-9, Math.abs(o && o.tolerance) || 0);
          marks[index] = correct;
          mark.className = correct ? 'is-right' : 'is-wrong'; mark.textContent = correct ? '✓ ' + words.right : '✗ ' + words.wrong;
          api.reportResult({ correct: marks.length === checks.children.length && marks.every(item => item === true), score: marks.filter(item => item === true).length, maxScore: checks.children.length });
        };
        button.addEventListener('click', run);
        input.addEventListener('keydown', event => { if (event.key === 'Enter') run(); });
        input.addEventListener('input', () => { mark.textContent = ''; });
        const ask = el('span'); rich(ask, question, 200);
        line.append(ask, input, button, mark);
        checks.appendChild(line);
        return self;
      },
      result(value) { api.reportResult(value); return self; },
      /** fn(state, board, local) draws everything. Boards are cleared before each call. */
      draw(fn) { drawer = typeof fn === 'function' ? fn : null; redraw(); return self; },
      /**
       * Simulation loop: fn(dt, time, state, local) runs every frame while it is playing, dt in seconds.
       * Keep fast changing values in `local`; write to the state only what both people must share.
       */
      loop(fn) { ticker = typeof fn === 'function' ? fn : null; return self; },
      play() {
        if (running || !ticker) return self;
        running = true; last = 0;
        const tick = now => {
          if (!running) return;
          const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now; clock += dt;
          if (ticker(dt, clock, state, local) === false) { running = false; redrawNow(); return; }
          redrawNow();
          loopId = requestAnimationFrame(tick);
        };
        loopId = requestAnimationFrame(tick);
        return self;
      },
      pause() { running = false; cancelAnimationFrame(loopId); redraw(); return self; },
      get playing() { return running; },
      restart() { clock = 0; for (const key of Object.keys(local)) delete local[key]; redraw(); return self; },
      /** Play and pause button for the loop. */
      playButton() {
        const button = el('button', 'is-main', '▶ ' + words.play); button.type = 'button';
        button.addEventListener('click', () => { if (running) self.pause(); else self.play(); });
        buttons.appendChild(button);
        updaters.push(() => { button.textContent = running ? '⏸ ' + words.pause : '▶ ' + words.play; });
        return self;
      },
    };
    api.state.subscribe((next, meta) => { state = next; if (meta && meta.source === 'reset') { clock = 0; for (const key of Object.keys(local)) delete local[key]; } redraw(); });
    window.addEventListener('resize', redraw);
    return self;
  };

  window.Kolyn = Object.freeze({ app });
})();
