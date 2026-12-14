/*
 * Kolyn Quick scene engine v1.
 *
 * Renders a declarative scene (data, never code) written by the model: shapes, plots, formulas,
 * sliders, buttons, steps and answer checks. Expressions are parsed by the small interpreter below.
 * There is no eval, no Function constructor and no HTML taken from the scene: every string is
 * escaped or set as text. The engine runs inside the same sandboxed runtime as generated apps.
 */
(() => {
  'use strict';
  const PALETTE = ['#2763d1', '#e8590c', '#1f9d61', '#9c36b5', '#e0a800', '#d64545', '#0c8599', '#d6336c', '#6c7e99', '#1d2733'];
  // Stage looks. The model picks one per scene; every colour an item names is taken from the theme's palette.
  const THEMES = {
    light: { stage: '#ffffff', ink: '#1d2733', muted: '#6c7e99', grid: '#e9eef6', axis: '#8a97ab', halo: '#ffffff', palette: PALETTE },
    paper: { stage: 'radial-gradient(circle,#e3d6bf 1px,transparent 1.4px) 0 0/22px 22px,#fbf6ea', ink: '#2b2620', muted: '#857a69', grid: '#e9dfcc', axis: '#9a8f7c', halo: '#fbf6ea',
      palette: ['#2a5db8', '#d9541a', '#2a8a55', '#8a3aa6', '#c99400', '#c43d3d', '#0d7f8f', '#c7336a', '#857a69', '#2b2620'] },
    sky: { stage: 'linear-gradient(165deg,var(--ks-soft) 0%,#ffffff 62%)', ink: '#1d2733', muted: '#6c7e99', grid: 'rgba(29,39,51,.07)', axis: '#8a97ab', halo: '#ffffff', palette: PALETTE },
    night: { stage: 'radial-gradient(120% 90% at 50% 0%,#1c2a4a 0%,#0e1628 70%)', ink: '#f1f5f9', muted: '#94a3b8', grid: 'rgba(255,255,255,.08)', axis: 'rgba(255,255,255,.45)', halo: '#111a2e',
      palette: ['#6ea8ff', '#ff9a5c', '#4ade80', '#c995f5', '#fcd34d', '#ff7b7b', '#3fd0e0', '#ff7eb6', '#94a3b8', '#f1f5f9'] },
    chalk: { stage: 'radial-gradient(130% 100% at 30% 0%,#2a5f4e 0%,#1c4034 75%)', ink: '#f6f3e6', muted: '#b9cfc4', grid: 'rgba(255,255,255,.09)', axis: 'rgba(255,255,255,.5)', halo: '#214a3c',
      palette: ['#9cc9ff', '#ffb98a', '#b4f0b0', '#e0b8f5', '#ffe58a', '#ff9c9c', '#9ae6e6', '#ffb3d1', '#c5d1c9', '#f6f3e6'] }
  };
  const COLORS = ['blue', 'orange', 'green', 'purple', 'yellow', 'red', 'teal', 'pink', 'gray', 'ink'];
  const LIMITS = { expr: 200, nodes: 120, depth: 24, repeat: 400, instances: 1500, samples: 240 };
  const WORDS = {
    ru: { check: 'Проверить', next: 'Дальше', back: 'Назад', reset: 'Сначала', play: 'Пуск', pause: 'Пауза', right: 'Верно', wrong: 'Пока неверно', answer: 'Ответ' },
    de: { check: 'Prüfen', next: 'Weiter', back: 'Zurück', reset: 'Neu', play: 'Start', pause: 'Pause', right: 'Richtig', wrong: 'Noch nicht richtig', answer: 'Antwort' },
    en: { check: 'Check', next: 'Next', back: 'Back', reset: 'Reset', play: 'Play', pause: 'Pause', right: 'Correct', wrong: 'Not yet', answer: 'Answer' },
  };

  /* ---------- expressions ---------- */
  const gcd = (a, b) => { a = Math.abs(Math.round(a)); b = Math.abs(Math.round(b)); let n = 0; while (b && n++ < 200) { const t = a % b; a = b; b = t; } return a; };
  const rad = Math.PI / 180;
  const FUNCS = {
    sin: [1, 1, Math.sin], cos: [1, 1, Math.cos], tan: [1, 1, Math.tan], asin: [1, 1, Math.asin], acos: [1, 1, Math.acos], atan: [1, 1, Math.atan],
    atan2: [2, 2, Math.atan2], sind: [1, 1, a => Math.sin(a * rad)], cosd: [1, 1, a => Math.cos(a * rad)], tand: [1, 1, a => Math.tan(a * rad)],
    sqrt: [1, 1, Math.sqrt], cbrt: [1, 1, Math.cbrt], abs: [1, 1, Math.abs], ln: [1, 1, Math.log], log: [1, 1, Math.log10], exp: [1, 1, Math.exp],
    floor: [1, 1, Math.floor], ceil: [1, 1, Math.ceil], sign: [1, 1, Math.sign],
    round: [1, 2, (a, d) => { const p = Math.pow(10, Math.max(0, Math.min(6, Math.round(d || 0)))); return Math.round(a * p) / p; }],
    min: [1, 8, Math.min], max: [1, 8, Math.max], mod: [2, 2, (a, b) => b === 0 ? NaN : a - b * Math.floor(a / b)], pow: [2, 2, Math.pow],
    clamp: [3, 3, (v, lo, hi) => Math.min(hi, Math.max(lo, v))], gcd: [2, 2, gcd], lcm: [2, 2, (a, b) => { const g = gcd(a, b); return g ? Math.abs(Math.round(a) * Math.round(b)) / g : 0; }],
    hypot: [2, 2, Math.hypot], if: [3, 3, (c, a, b) => c ? a : b],
  };
  const tokenize = text => {
    const tokens = [];
    const pattern = /\s*(?:(\d+(?:\.\d+)?)|([A-Za-z_][A-Za-z0-9_]*)|(<=|>=|==|!=|&&|\|\||[-+*\/%^()<>!?:,=]))/y;
    let at = 0;
    while (at < text.length) {
      pattern.lastIndex = at;
      const match = pattern.exec(text);
      if (!match) { if (!text.slice(at).trim()) break; throw new Error('bad expression'); }
      at = pattern.lastIndex;
      tokens.push(match[1] !== undefined ? { n: Number(match[1]) } : match[2] !== undefined ? { id: match[2] } : { op: match[3] });
    }
    return tokens;
  };
  /** Compiles an expression into a tree of closures over an environment object. */
  const compile = source => {
    const text = String(source == null ? '' : source);
    if (!text.trim() || text.length > LIMITS.expr) throw new Error('bad expression');
    const tokens = tokenize(text);
    let at = 0, nodes = 0, depth = 0;
    const peek = op => at < tokens.length && tokens[at].op === op;
    const take = op => { if (peek(op)) { at++; return true; } return false; };
    const node = fn => { if (++nodes > LIMITS.nodes) throw new Error('expression too long'); return fn; };
    const down = parser => () => { if (++depth > LIMITS.depth) throw new Error('expression too deep'); const result = parser(); depth--; return result; };
    const binary = (next, ops) => () => {
      let left = next();
      for (;;) {
        const token = tokens[at];
        if (!token || !token.op || !ops[token.op]) return left;
        at++;
        const a = left, b = next(), f = ops[token.op];
        left = node(env => f(a(env), b(env)));
      }
    };
    let ternary;
    const primary = down(() => {
      const token = tokens[at++];
      if (!token) throw new Error('bad expression');
      if (token.n !== undefined) { const value = token.n; return node(() => value); }
      if (token.op === '(') { const inner = ternary(); if (!take(')')) throw new Error('bad expression'); return inner; }
      if (token.id === undefined) throw new Error('bad expression');
      const name = token.id;
      if (peek('(')) {
        at++;
        const spec = Object.prototype.hasOwnProperty.call(FUNCS, name) ? FUNCS[name] : null;
        if (!spec) throw new Error('unknown function ' + name);
        const args = [];
        if (!peek(')')) do { args.push(ternary()); } while (take(','));
        if (!take(')') || args.length < spec[0] || args.length > spec[1]) throw new Error('bad call of ' + name);
        const f = spec[2];
        if (name === 'if') return node(env => args[0](env) ? args[1](env) : args[2](env));
        return node(env => f.apply(null, args.map(arg => arg(env))));
      }
      return node(env => { const value = env[name]; return typeof value === 'number' ? value : value === true ? 1 : value === false ? 0 : NaN; });
    });
    const power = () => { const base = primary(); if (take('^')) { const exponent = unary(); return node(env => Math.pow(base(env), exponent(env))); } return base; };
    const unary = down(() => {
      if (take('-')) { const inner = unary(); return node(env => -inner(env)); }
      if (take('+')) return unary();
      if (take('!')) { const inner = unary(); return node(env => inner(env) ? 0 : 1); }
      return power();
    });
    const product = binary(unary, { '*': (a, b) => a * b, '/': (a, b) => a / b, '%': (a, b) => a % b });
    const sum = binary(product, { '+': (a, b) => a + b, '-': (a, b) => a - b });
    const eq = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
    const compare = binary(sum, { '<': (a, b) => a < b ? 1 : 0, '<=': (a, b) => a <= b || eq(a, b) ? 1 : 0, '>': (a, b) => a > b ? 1 : 0,
      '>=': (a, b) => a >= b || eq(a, b) ? 1 : 0, '==': (a, b) => eq(a, b) ? 1 : 0, '=': (a, b) => eq(a, b) ? 1 : 0, '!=': (a, b) => eq(a, b) ? 0 : 1 });
    const and = binary(compare, { '&&': (a, b) => a && b ? 1 : 0 });
    const or = binary(and, { '||': (a, b) => a || b ? 1 : 0 });
    ternary = down(() => {
      const condition = or();
      if (!take('?')) return condition;
      const yes = ternary();
      if (!take(':')) throw new Error('bad expression');
      const no = ternary();
      return node(env => condition(env) ? yes(env) : no(env));
    });
    const root = ternary();
    if (at !== tokens.length) throw new Error('bad expression');
    return env => { try { const value = root(env); return typeof value === 'number' && Number.isFinite(value) ? value : NaN; } catch { return NaN; } };
  };
  const cache = new Map();
  const expr = source => {
    const key = String(source);
    let fn = cache.get(key);
    if (!fn) { try { fn = compile(key); } catch { fn = () => NaN; } if (cache.size < 2000) cache.set(key, fn); }
    return fn;
  };

  /* ---------- helpers ---------- */
  const esc = value => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const px = value => (Math.round(value * 10) / 10).toString();
  const element = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text != null) node.textContent = text; return node; };
  const niceStep = (range, pixels) => {
    const rough = range / Math.max(3, Math.min(12, Math.floor(pixels / 55))), power = Math.pow(10, Math.floor(Math.log10(rough))), unit = rough / power;
    return (unit < 1.5 ? 1 : unit < 3.5 ? 2 : unit < 7.5 ? 5 : 10) * power;
  };


  // Both drawing engines use the same screen-space labels. Geometry stays in world coordinates.
  function placeLabels(svg, width, height) {
    const labels = Array.from(svg.querySelectorAll('.ks-point-label'));
    if (!labels.length) return;
    // Bound collision work for dense sampled curves, even on every animation frame.
    if (labels.length > 100) return;
    const occupied = Array.from(svg.querySelectorAll('text:not(.ks-point-label),circle[data-point]'))
      .slice(0, 500).map(node => node.getBBox());
    const segments = Array.from(svg.querySelectorAll('g > line')).slice(0, 200).map(line => {
      const x = line.x1.baseVal.value, y = line.y1.baseVal.value;
      const dx = line.x2.baseVal.value - x, dy = line.y2.baseVal.value - y;
      return { x, y, dx, dy, lengthSquared: dx * dx + dy * dy };
    });
    const measured = labels.map(node => ({ node, box: node.getBBox() }));
    for (const { node, box } of measured) {
      const point = node.previousElementSibling;
      const x = point.cx.baseVal.value, y = point.cy.baseVal.value, gap = point.r.baseVal.value + 5;
      if (x < 0 || y < 0 || x > width || y > height) { node.setAttribute('visibility', 'hidden'); continue; }
      const w = box.width, h = box.height;
      let best, least = Infinity;
      for (const [dx, dy] of [[1,-1],[-1,-1],[1,1],[-1,1],[0,-1],[0,1],[1,0],[-1,0]]) {
        const left = Math.max(6, Math.min(width - w - 6, x + dx * (gap + w / 2) - w / 2));
        const top = Math.max(6, Math.min(height - h - 6, y + dy * (gap + h / 2) - h / 2));
        let overlap = 0;
        for (const other of occupied) {
          const dw = Math.min(left + w + 3, other.x + other.width) - Math.max(left - 3, other.x);
          const dh = Math.min(top + h + 3, other.y + other.height) - Math.max(top - 3, other.y);
          if (dw > 0 && dh > 0) overlap += dw * dh;
        }
        // Keep a label off the trajectory, especially where a segment leaves its own point.
        for (const line of segments) {
          const cx = left + w / 2 - line.x, cy = top + h / 2 - line.y;
          const t = Math.max(0, Math.min(1, (cx * line.dx + cy * line.dy) / (line.lengthSquared || 1)));
          if (Math.abs(cx - t * line.dx) < w / 2 + 3 && Math.abs(cy - t * line.dy) < h / 2 + 3) overlap += 40;
        }
        if (overlap < least) { best = { x: left, y: top, width: w, height: h }; least = overlap; }
        if (!overlap) break;
      }
      occupied.push(best);
      node.setAttribute('transform', 'translate(' + px(best.x - box.x) + ' ' + px(best.y - box.y) + ')');
    }
  }

  const STYLE = `
.ks{--ks-accent:#2763d1;--ks-soft:#e9f0fc;height:100%;display:flex;flex-direction:column;gap:10px;font:15px/1.35 -apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",Roboto,sans-serif;color:#1d2733;-webkit-tap-highlight-color:transparent}
.ks-hint{margin:0;color:#455875;font-size:15px;text-align:center}
.ks-stage{position:relative;flex:1 1 0;min-height:120px;border-radius:20px;background:#fff;overflow:hidden;box-shadow:inset 0 0 0 1px rgba(29,39,51,.07),0 1px 2px rgba(29,39,51,.04),0 8px 24px -12px rgba(29,39,51,.18);animation:ks-in .35s ease-out both}
.ks-stage.is-dark{box-shadow:inset 0 0 0 1px rgba(255,255,255,.06),0 10px 28px -12px rgba(14,22,40,.55)}
.ks-stage svg{position:absolute;inset:0;width:100%;height:100%;display:block;max-width:none}
.ks-stage.is-drag svg{touch-action:none;cursor:grab}
.ks-stage.is-dark svg .ks-glow{filter:drop-shadow(0 0 5px currentColor)}
.ks-pulse{transform-box:fill-box;transform-origin:center;animation:ks-pulse 1.8s ease-in-out infinite}
.ks-tex{position:absolute;inset:0;pointer-events:none}
.ks-tex>div{position:absolute;width:max-content;white-space:nowrap;transform-origin:top left;border-radius:8px}
.ks-step{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:16px;background:var(--ks-soft)}
.ks-step-body{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:6px}
.ks-step p{margin:0;font-size:16px;font-weight:500;text-align:center}
.ks-dots{display:flex;gap:5px}
.ks-dots i{width:6px;height:6px;border-radius:3px;background:rgba(29,39,51,.18);transition:width .2s,background .2s}
.ks-dots i.is-on{width:18px;background:var(--ks-accent)}
.ks-panel{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:4px 18px;align-items:center;font-variant-numeric:tabular-nums}
.ks-row{display:flex;align-items:center;gap:10px;min-height:44px}
.ks-row label{flex:0 1 auto;min-width:0;font-weight:600;overflow-wrap:anywhere}
.ks-row output{flex:0 0 auto;min-width:48px;padding:3px 8px;border-radius:9px;background:var(--ks-soft);text-align:center;font-variant-numeric:tabular-nums;color:var(--ks-accent);font-weight:700}
.ks-row input[type=range]{flex:1 1 60px;min-width:60px;margin:0;height:36px;background:transparent;appearance:none;-webkit-appearance:none;--p:50%}
.ks-row input[type=range]::-webkit-slider-runnable-track{height:6px;border-radius:3px;background:linear-gradient(to right,var(--ks-accent) var(--p),#dfe5ee var(--p))}
.ks-row input[type=range]::-moz-range-track{height:6px;border-radius:3px;background:linear-gradient(to right,var(--ks-accent) var(--p),#dfe5ee var(--p))}
.ks-row input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:26px;height:26px;margin-top:-10px;border-radius:50%;background:#fff;border:0;box-shadow:0 0 0 1px rgba(29,39,51,.08),0 2px 6px rgba(29,39,51,.28)}
.ks-row input[type=range]::-moz-range-thumb{width:26px;height:26px;border-radius:50%;background:#fff;border:0;box-shadow:0 0 0 1px rgba(29,39,51,.08),0 2px 6px rgba(29,39,51,.28)}
.ks-row input[type=range]:active::-webkit-slider-thumb{transform:scale(1.12)}
.ks input[type=number],.ks input[type=text]{min-height:40px;padding:6px 10px;border:1.5px solid #dfe5ee;border-radius:12px;background:#fff;color:inherit;font:inherit;font-weight:600;text-align:center;outline:none;transition:border-color .15s,box-shadow .15s}
.ks input[type=number]:focus,.ks input[type=text]:focus{border-color:var(--ks-accent);box-shadow:0 0 0 3px var(--ks-soft)}
.ks-row input[type=number]{width:96px}
.ks button{min-height:40px;padding:6px 16px;border:0;border-radius:20px;background:#eef2f8;color:#1d2733;font:inherit;font-weight:600;transition:transform .12s,background .15s,opacity .15s}
.ks button:active{transform:scale(.96);background:#dfe8f5}
.ks button:disabled{opacity:.35}
.ks button.is-on,.ks button.is-main{background:var(--ks-accent);color:#fff}
.ks button.ks-round{width:40px;padding:0;border-radius:50%;font-size:18px;flex:0 0 40px}
.ks button.ks-quiet{background:transparent;color:#6c7e99}
.ks-buttons{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
.ks-seg{display:flex;gap:3px;flex-wrap:wrap;padding:3px;border-radius:14px;background:#eef2f8}
.ks-seg button{min-height:34px;padding:4px 12px;border-radius:11px;background:transparent}
.ks-seg button.is-on{background:#fff;color:var(--ks-accent);box-shadow:0 1px 3px rgba(29,39,51,.18)}
.ks-check{display:flex;flex-wrap:wrap;align-items:center;gap:8px;justify-content:center;padding:8px 10px;border-radius:16px;background:#f6f8fb}
.ks-check span{font-weight:600}.ks-check em{font-style:normal;font-weight:700;min-width:20px}
.ks-check em.is-right{color:#1f9d61;animation:ks-pop .3s ease-out}.ks-check em.is-wrong{color:#d64545;animation:ks-shake .3s}
.ks-switch{appearance:none;-webkit-appearance:none;width:50px;height:30px;min-height:30px;border-radius:15px;background:#d5dbe5;position:relative;margin:0;transition:background .15s}
.ks-switch::after{content:"";position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:transform .15s}
.ks-switch:checked{background:var(--ks-accent)}.ks-switch:checked::after{transform:translateX(20px)}
@keyframes ks-in{from{opacity:0;transform:scale(.985)}to{opacity:1;transform:none}}
@keyframes ks-pulse{0%,100%{transform:scale(1);opacity:.2}50%{transform:scale(1.35);opacity:.08}}
@keyframes ks-pop{0%{transform:scale(.6)}70%{transform:scale(1.15)}100%{transform:none}}
@keyframes ks-shake{25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}
@media (prefers-reduced-motion:reduce){.ks *,.ks-stage{animation:none!important;transition:none!important}}
[hidden]{display:none!important}
`;

  const mount = (api, scene) => {
    const language = WORDS[scene.language] ? scene.language : 'ru';
    const words = WORDS[language];
    const comma = language !== 'en';
    const vars = Array.isArray(scene.vars) ? scene.vars : [];
    const byName = Object.create(null);
    for (const item of vars) byName[item.name] = item;
    const steps = Array.isArray(scene.steps) ? scene.steps : [];
    const view = scene.view || { xMin: 0, xMax: 10, yMin: 0, yMax: 10 };
    const items = Array.isArray(scene.items) ? scene.items : [];
    const look = scene.look || {};
    const themeName = THEMES[look.theme] ? look.theme : 'light', theme = THEMES[themeName], palette = theme.palette;
    const dark = themeName === 'night' || themeName === 'chalk';
    const accentIndex = Math.max(0, COLORS.indexOf(look.accent)) % 8;
    // Controls sit on the white card, so the accent comes from the light palette whatever the stage looks like.
    const accent = PALETTE[accentIndex];
    const soft = 'rgba(' + [1, 3, 5].map(at => parseInt(accent.slice(at, at + 2), 16)).join(',') + ',.11)';
    let state = api.state.get(), handles = [], frame = 0, tween = 0, playing = null;
    const format = (value, digits) => {
      if (!Number.isFinite(value)) return '?';
      const d = Number.isFinite(digits) ? Math.max(0, Math.min(6, digits)) : 2;
      let text = String(Number(value.toFixed(d)));
      if (comma) text = text.replace('.', ',');
      return text.replace('-', '−');
    };
    /** Replaces [[expression]] and [[expression|digits]] with the current value. */
    const fill = (template, env, tex) => String(template == null ? '' : template).replace(/\[\[([^\]|]{1,200})(?:\|(\d))?\]\]/g, (whole, source, digits) => {
      const text = format(expr(source)(env), digits === undefined ? 2 : Number(digits));
      return tex ? text.replace('−', '-').replace(',', '{,}') : text;
    });
    const snap = (item, value) => {
      if (!Number.isFinite(value)) return item.value;
      const step = item.step > 0 ? item.step : 0;
      let next = Math.min(item.max, Math.max(item.min, value));
      if (step) next = Math.min(item.max, Math.max(item.min, Number((item.min + Math.round((next - item.min) / step) * step).toFixed(6))));
      return next;
    };
    const set = patch => { if (!api.readOnly) api.state.set(patch); };

    const style = document.createElement('style');
    style.textContent = STYLE;
    document.head.appendChild(style);
    const root = element('div', 'ks');
    root.style.setProperty('--ks-accent', accent); root.style.setProperty('--ks-soft', soft);
    if (scene.hint) root.appendChild(element('p', 'ks-hint', scene.hint));
    const stage = element('div', 'ks-stage' + (dark ? ' is-dark' : ''));
    stage.dataset.theme = themeName;
    stage.style.background = theme.stage;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const texLayer = element('div', 'ks-tex');
    stage.appendChild(svg); stage.appendChild(texLayer);
    root.appendChild(stage);
    if (items.some(item => item.type === 'point' && (item.dragX || item.dragY))) stage.classList.add('is-drag');

    /* step bar */
    let stepText = null, stepCount = null, stepBack = null, stepNext = null;
    if (steps.length) {
      const bar = element('div', 'ks-step');
      stepBack = element('button', 'ks-round', '‹'); stepBack.type = 'button'; stepBack.setAttribute('aria-label', words.back);
      stepNext = element('button', 'ks-round is-main', '›'); stepNext.type = 'button'; stepNext.setAttribute('aria-label', words.next);
      stepText = element('p'); stepCount = element('div', 'ks-dots');
      for (let k = 0; k < steps.length; k++) stepCount.appendChild(element('i'));
      const body = element('div', 'ks-step-body'); body.append(stepText, stepCount);
      stepBack.addEventListener('click', () => set({ step: Math.max(0, (state.step || 0) - 1) }));
      stepNext.addEventListener('click', () => set({ step: Math.min(steps.length - 1, (state.step || 0) + 1) }));
      bar.append(stepBack, body, stepNext);
      root.appendChild(bar);
    }

    /* controls */
    const panel = element('div', 'ks-panel');
    const updaters = [];
    const stopMotion = () => { if (tween) { cancelAnimationFrame(tween); tween = 0; } playing = null; };
    for (const item of vars) {
      if (item.control === 'hidden' || !item.control) continue;
      const row = element('div', 'ks-row');
      const label = element('label', '', item.label || item.name);
      row.appendChild(label);
      if (item.control === 'toggle') {
        const input = element('input', 'ks-switch'); input.type = 'checkbox'; input.setAttribute('aria-label', item.label || item.name);
        input.addEventListener('change', () => { stopMotion(); set({ [item.name]: input.checked ? 1 : 0 }); });
        row.appendChild(input);
        updaters.push(() => { input.checked = !!state[item.name]; input.disabled = api.readOnly; });
      } else if (item.control === 'choice' && Array.isArray(item.options) && item.options.length) {
        const group = element('div', 'ks-seg');
        const buttons = item.options.map(option => {
          const button = element('button', '', option.label); button.type = 'button';
          button.addEventListener('click', () => { stopMotion(); set({ [item.name]: snap(item, option.value) }); });
          group.appendChild(button);
          return [button, option.value];
        });
        row.appendChild(group);
        updaters.push(() => { for (const [button, value] of buttons) button.classList.toggle('is-on', Math.abs(state[item.name] - value) < 1e-9); });
      } else if (item.control === 'input') {
        const input = element('input'); input.type = 'number'; input.min = item.min; input.max = item.max; input.step = item.step || 'any';
        input.inputMode = 'decimal'; input.setAttribute('aria-label', item.label || item.name);
        input.addEventListener('change', () => { stopMotion(); set({ [item.name]: snap(item, Number(String(input.value).replace(',', '.'))) }); });
        row.appendChild(input);
        updaters.push(() => { if (document.activeElement !== input) input.value = String(state[item.name]); input.disabled = api.readOnly; });
      } else if (item.control === 'stepper') {
        const minus = element('button', 'ks-round', '−'), plus = element('button', 'ks-round', '+'), output = element('output');
        minus.type = plus.type = 'button';
        const move = direction => { stopMotion(); set({ [item.name]: snap(item, state[item.name] + direction * (item.step || 1)) }); };
        minus.addEventListener('click', () => move(-1)); plus.addEventListener('click', () => move(1));
        row.append(minus, output, plus);
        updaters.push(() => { output.textContent = format(state[item.name], 3); });
      } else {
        const input = element('input'); input.type = 'range'; input.min = item.min; input.max = item.max; input.step = item.step || 'any';
        input.setAttribute('aria-label', item.label || item.name);
        const output = element('output');
        input.addEventListener('input', () => { stopMotion(); set({ [item.name]: snap(item, Number(input.value)) }); });
        row.append(input, output);
        if (item.animate > 0) {
          const play = element('button', 'ks-round', '▶'); play.type = 'button'; play.setAttribute('aria-label', words.play);
          play.addEventListener('click', () => {
            if (playing === item.name) { stopMotion(); render(); return; }
            stopMotion();
            playing = item.name;
            const from = state[item.name] >= item.max - 1e-9 ? item.min : state[item.name];
            const duration = Math.max(0.5, Math.min(60, item.animate)) * 1000 * (item.max - from) / Math.max(1e-9, item.max - item.min);
            const started = performance.now();
            const tick = time => {
              const part = Math.min(1, (time - started) / Math.max(1, duration));
              const value = from + (item.max - from) * part;
              set({ [item.name]: part >= 1 ? item.max : item.step > 0 && (item.max - item.min) / item.step <= 40 ? snap(item, value) : Number(value.toFixed(4)) });
              if (part >= 1 || api.readOnly) { tween = 0; playing = null; render(); } else tween = requestAnimationFrame(tick);
            };
            tween = requestAnimationFrame(tick);
            render();
          });
          row.appendChild(play);
          updaters.push(() => { play.textContent = playing === item.name ? '⏸' : '▶'; play.setAttribute('aria-label', playing === item.name ? words.pause : words.play); });
        }
        updaters.push(() => {
          input.value = String(state[item.name]); input.disabled = api.readOnly; output.textContent = format(state[item.name], 3);
          input.style.setProperty('--p', (100 * (state[item.name] - item.min) / Math.max(1e-9, item.max - item.min)).toFixed(1) + '%');
        });
      }
      panel.appendChild(row);
    }
    if (panel.children.length) root.appendChild(panel);

    /* buttons */
    const buttonBar = element('div', 'ks-buttons');
    const sceneButtons = (Array.isArray(scene.buttons) ? scene.buttons : []).map(spec => {
      const button = element('button', '', spec.label); button.type = 'button';
      button.addEventListener('click', () => {
        if (api.readOnly) return;
        stopMotion();
        const env = environment(), target = {}, from = {};
        for (const action of Array.isArray(spec.set) ? spec.set : []) {
          const item = byName[action.var];
          if (action.var === 'step' && steps.length) target.step = Math.min(steps.length - 1, Math.max(0, Math.round(expr(action.expr)(env))));
          else if (item) target[item.name] = snap(item, expr(action.expr)(env));
        }
        const smooth = Object.keys(target).filter(name => name !== 'step' && byName[name].control !== 'toggle' && byName[name].control !== 'choice'
          && Number.isFinite(target[name]) && Math.abs(target[name] - state[name]) > 1e-9);
        if (!smooth.length) { set(target); return; }
        for (const name of smooth) from[name] = state[name];
        const started = performance.now();
        const tick = time => {
          const part = Math.min(1, (time - started) / 350), eased = 1 - Math.pow(1 - part, 3), patch = {};
          for (const name of Object.keys(target)) patch[name] = part >= 1 || from[name] === undefined ? target[name] : Number((from[name] + (target[name] - from[name]) * eased).toFixed(4));
          set(patch);
          tween = part >= 1 ? 0 : requestAnimationFrame(tick);
        };
        tween = requestAnimationFrame(tick);
      });
      buttonBar.appendChild(button);
      return [button, spec];
    });
    const reset = element('button', 'ks-quiet', '↺ ' + words.reset); reset.type = 'button';
    reset.addEventListener('click', () => { if (api.readOnly) return; stopMotion(); api.state.reset(); });
    buttonBar.appendChild(reset);
    root.appendChild(buttonBar);

    /* checks */
    const checks = Array.isArray(scene.checks) ? scene.checks : [];
    const marks = [];
    checks.forEach((spec, index) => {
      const row = element('div', 'ks-check');
      const input = element('input'); input.type = 'text'; input.inputMode = 'decimal'; input.setAttribute('aria-label', words.answer); input.placeholder = '?';
      input.style.width = '96px';
      const button = element('button', 'is-main', words.check); button.type = 'button';
      const mark = element('em'); mark.setAttribute('role', 'status');
      const run = () => {
        const typed = String(input.value).trim().replace(',', '.');
        if (!typed) return;
        const fraction = /^(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/.exec(typed);
        const value = fraction ? Number(fraction[1]) / Number(fraction[2]) : Number(typed);
        const expected = expr(spec.answer)(environment());
        const correct = Number.isFinite(value) && Number.isFinite(expected) && Math.abs(value - expected) <= Math.max(1e-9, Math.abs(spec.tolerance) || 0);
        marks[index] = correct;
        mark.className = correct ? 'is-right' : 'is-wrong';
        mark.textContent = correct ? '✓ ' + words.right : '✗ ' + words.wrong;
        api.reportResult({ correct: checks.every((_, i) => marks[i] === true), score: marks.filter(value => value === true).length, maxScore: checks.length });
      };
      button.addEventListener('click', run);
      input.addEventListener('keydown', event => { if (event.key === 'Enter') run(); });
      input.addEventListener('input', () => { mark.textContent = ''; });
      row.append(element('span', '', spec.question), input, button, mark);
      root.appendChild(row);
    });

    api.root.textContent = '';
    api.root.appendChild(root);

    /* ---------- rendering ---------- */
    const environment = () => {
      const env = Object.create(null);
      env.pi = Math.PI; env.e = Math.E;
      COLORS.forEach((name, index) => { env[name] = index; });
      env.i = 0; env.j = 0; env.t = 0; env.x = 0;
      for (const item of vars) { const value = state[item.name]; env[item.name] = typeof value === 'number' ? value : value ? 1 : 0; }
      env.step = steps.length ? Math.min(steps.length - 1, Math.max(0, Math.round(state.step || 0))) : 0;
      for (const def of Array.isArray(scene.defs) ? scene.defs : []) env[def.name] = expr(def.expr)(env);
      return env;
    };
    const color = (source, env) => {
      if (source == null || source === '' || source === 'none') return null;
      const value = expr(source)(env);
      return Number.isFinite(value) ? palette[((Math.round(value) % palette.length) + palette.length) % palette.length] : palette[0];
    };
    const tex = new Map();
    const formula = source => {
      let html = tex.get(source);
      if (html === undefined) {
        try { html = window.katex ? window.katex.renderToString(source, { throwOnError: false, trust: false, strict: 'ignore', maxExpand: 200, maxSize: 20 }) : null; }
        catch { html = null; }
        if (tex.size > 400) tex.clear();
        tex.set(source, html);
      }
      return html;
    };

    const draw = () => {
      frame = 0;
      const width = stage.clientWidth, height = stage.clientHeight;
      if (width < 10 || height < 10) return;
      const env = environment();
      const xRange = view.xMax - view.xMin, yRange = view.yMax - view.yMin;
      let sx = width / xRange, sy = height / yRange, ox = 0, oy = 0;
      if (view.equal !== false) { const s = Math.min(sx, sy); ox = (width - s * xRange) / 2; oy = (height - s * yRange) / 2; sx = sy = s; }
      const X = x => ox + (x - view.xMin) * sx, Y = y => height - oy - (y - view.yMin) * sy;
      const out = [], formulas = [];
      handles = [];
      svg.setAttribute('viewBox', `0 0 ${width} ${height}`);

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

      let budget = LIMITS.instances;
      const ok = (...values) => values.every(value => Number.isFinite(value) && Math.abs(value) < 1e7);
      const arrowHead = (x1, y1, x2, y2, paint, size) => {
        const angle = Math.atan2(y2 - y1, x2 - x1), a = angle + 2.6, b = angle - 2.6;
        return `<polygon points="${px(x2)},${px(y2)} ${px(x2 + size * Math.cos(a))},${px(y2 + size * Math.sin(a))} ${px(x2 + size * Math.cos(b))},${px(y2 + size * Math.sin(b))}" fill="${paint}"/>`;
      };
      for (const item of items) {
        const repeat = item.repeat || null;
        const n = repeat ? Math.max(0, Math.min(LIMITS.repeat, Math.round(expr(repeat.n)(env)) || 0)) : 1;
        const m = repeat && repeat.m != null && repeat.m !== '' ? Math.max(0, Math.min(LIMITS.repeat, Math.round(expr(repeat.m)(env)) || 0)) : 1;
        let own = LIMITS.repeat;
        for (let i = 0; i < n && budget > 0 && own > 0; i++) for (let j = 0; j < m && budget > 0 && own > 0; j++) {
          budget--; own--;
          env.i = i; env.j = j;
          if (item.show != null && item.show !== '' && !expr(item.show)(env)) continue;
          const v = name => expr(item[name])(env);
          // Optional turn about a pivot, in world coordinates, so a turned shape keeps its side lengths.
          const turn = item.turn && typeof item.turn === 'object' ? item.turn : null;
          const tilt = turn ? expr(turn.angle)(env) : 0, pivotX = turn ? expr(turn.x)(env) : 0, pivotY = turn ? expr(turn.y)(env) : 0;
          const turned = turn && Number.isFinite(tilt) && Number.isFinite(pivotX) && Number.isFinite(pivotY) && tilt !== 0;
          const cosT = turned ? Math.cos(tilt * rad) : 1, sinT = turned ? Math.sin(tilt * rad) : 0;
          const P = (x, y) => turned ? [pivotX + (x - pivotX) * cosT - (y - pivotY) * sinT, pivotY + (x - pivotX) * sinT + (y - pivotY) * cosT] : [x, y];
          const stroke = color(item.color, env) || theme.ink;
          const paint = color(item.fill, env);
          const alpha = item.opacity != null && item.opacity !== '' ? Math.max(0, Math.min(1, expr(item.opacity)(env))) : NaN;
          const weight = item.style === 'thin' ? 1.25 : item.style === 'bold' ? 4 : 2.5;
          const line = `stroke="${stroke}" stroke-width="${weight}" stroke-linecap="round" stroke-linejoin="round"${item.style === 'dashed' ? ' stroke-dasharray="7 6"' : ''}`;
          const area = paint ? `fill="${paint}" fill-opacity="${Number.isFinite(alpha) ? alpha : 0.3}"` : 'fill="none"';
          const fade = !paint && Number.isFinite(alpha) ? ` opacity="${alpha}"` : '';
          if (item.type === 'line') {
            const a = P(v('x1'), v('y1')), b = P(v('x2'), v('y2'));
            const x1 = X(a[0]), y1 = Y(a[1]), x2 = X(b[0]), y2 = Y(b[1]);
            if (!ok(x1, y1, x2, y2)) continue;
            out.push(`<g${fade}><line x1="${px(x1)}" y1="${px(y1)}" x2="${px(x2)}" y2="${px(y2)}" ${line}/>`
              + (item.arrow === 'end' || item.arrow === 'both' ? arrowHead(x1, y1, x2, y2, stroke, 7 + weight * 2) : '')
              + (item.arrow === 'both' ? arrowHead(x2, y2, x1, y1, stroke, 7 + weight * 2) : '') + '</g>');
          } else if (item.type === 'rect') {
            const x = v('x'), y = v('y'), w = v('w'), h = v('h');
            if (!ok(x, y, w, h)) continue;
            if (turned) {
              const corners = [P(x, y), P(x + w, y), P(x + w, y + h), P(x, y + h)].map(c => px(X(c[0])) + ',' + px(Y(c[1])));
              out.push(`<polygon points="${corners.join(' ')}" ${area} ${line}${fade}/>`);
              continue;
            }
            const left = X(Math.min(x, x + w)), top = Y(Math.max(y, y + h));
            out.push(`<rect x="${px(left)}" y="${px(top)}" width="${px(Math.abs(w) * sx)}" height="${px(Math.abs(h) * sy)}" rx="2" ${area} ${line}${fade}/>`);
          } else if (item.type === 'circle') {
            const r = Math.abs(v('r')), [x, y] = P(v('x'), v('y'));
            if (!ok(x, y, r)) continue;
            out.push(`<ellipse cx="${px(X(x))}" cy="${px(Y(y))}" rx="${px(r * sx)}" ry="${px(r * sy)}" ${area} ${line}${fade}/>`);
          } else if (item.type === 'sector') {
            const r = Math.abs(v('r')), from = v('from') + (turned ? tilt : 0), to = v('to') + (turned ? tilt : 0), [x, y] = P(v('x'), v('y'));
            if (!ok(x, y, r, from, to)) continue;
            const span = Math.max(-360, Math.min(360, to - from)), parts = Math.max(2, Math.ceil(Math.abs(span) / 6));
            let d = `M${px(X(x))},${px(Y(y))}`;
            for (let k = 0; k <= parts; k++) { const angle = (from + span * k / parts) * rad; d += `L${px(X(x + r * Math.cos(angle)))},${px(Y(y + r * Math.sin(angle)))}`; }
            out.push(`<path d="${d}Z" ${area} ${line}${fade}/>`);
          } else if (item.type === 'polygon') {
            const points = [];
            for (const point of Array.isArray(item.points) ? item.points.slice(0, 40) : []) { const at = P(expr(point.x)(env), expr(point.y)(env)), x = X(at[0]), y = Y(at[1]); if (ok(x, y)) points.push(px(x) + ',' + px(y)); }
            if (points.length >= 2) out.push(`<polygon points="${points.join(' ')}" ${area} ${line}${fade}/>`);
          } else if (item.type === 'area') {
            // The region between a function and a base line: drawn by the engine, so it cannot end up on the wrong side.
            const from = v('from'), to = v('to'), fy = expr(item.expr), base = expr(item.base);
            if (!ok(from, to) || to <= from) continue;
            const upper = [], lower = [];
            for (let k = 0; k <= 120; k++) {
              env.x = from + (to - from) * k / 120;
              const top = fy(env), bottom = base(env);
              if (!ok(top, bottom)) continue;
              upper.push(px(X(env.x)) + ',' + px(Y(top))); lower.push(px(X(env.x)) + ',' + px(Y(bottom)));
            }
            env.x = 0;
            if (upper.length >= 2) out.push(`<polygon points="${upper.concat(lower.reverse()).join(' ')}" fill="${paint || stroke}" fill-opacity="${Number.isFinite(alpha) ? alpha : 0.3}" stroke="none"/>`);
          } else if (item.type === 'ngon') {
            // A regular polygon by construction: every side and angle is equal whatever the model's arithmetic.
            const x = v('x'), y = v('y'), r = Math.abs(v('r')), sides = Math.max(3, Math.min(60, Math.round(v('n')) || 3)), start = v('angle');
            if (!ok(x, y, r, start)) continue;
            const points = [];
            for (let k = 0; k < sides; k++) { const at = P(x + r * Math.cos((start + 360 * k / sides) * rad), y + r * Math.sin((start + 360 * k / sides) * rad)); points.push(px(X(at[0])) + ',' + px(Y(at[1]))); }
            out.push(`<polygon points="${points.join(' ')}" ${area} ${line}${fade}/>`);
          } else if (item.type === 'plot' || item.type === 'curve') {
            const plot = item.type === 'plot';
            const from = plot ? view.xMin - ox / sx : v('from'), to = plot ? view.xMax + ox / sx : v('to');
            if (!ok(from, to)) continue;
            const fx = plot ? null : expr(item.x), fy = plot ? expr(item.expr) : expr(item.y);
            let d = '', pen = false, lastY = 0;
            for (let k = 0; k <= LIMITS.samples; k++) {
              const t = from + (to - from) * k / LIMITS.samples;
              if (plot) env.x = t; else env.t = t;
              const at = plot ? [t, fy(env)] : P(fx(env), fy(env)), x = X(at[0]), y = Y(at[1]);
              if (!ok(x, y) || (pen && Math.abs(y - lastY) > height * 3)) { pen = false; continue; }
              d += (pen ? 'L' : 'M') + px(x) + ',' + px(Math.max(-height, Math.min(2 * height, y)));
              pen = true; lastY = y;
            }
            env.x = 0; env.t = 0;
            if (d) out.push(`<path d="${d}" fill="none" class="ks-glow" style="color:${stroke}" ${line}${fade}/>`);
          } else if (item.type === 'numberline') {
            const y = v('y'), from = v('from'), to = v('to'), step = Math.abs(v('step')) || 1;
            if (!ok(y, from, to) || to <= from) continue;
            const yy = Y(y), x1 = X(from) - 14, x2 = X(to) + 14;
            // Preserve each unit mark. Thin only the labels, keeping zero when it is on the lattice.
            const gap = Math.max(format(from, 4).length, format(to, 4).length, format(from + step, 4).length) * 8 + 5;
            const stride = [1, 2, 5, 10, 20, 50].find(n => n * step * sx >= gap) || 80;
            const zero = Math.round(-from / step);
            const first = from <= 0 && to >= 0 && Math.abs(from + zero * step) < step * 1e-6 ? zero : 0;
            let ticks = '';
            for (let value = from, k = 0; value <= to + step * 1e-6 && k < 80; value = from + ++k * step) {
              ticks += `<line x1="${px(X(value))}" y1="${px(yy - 7)}" x2="${px(X(value))}" y2="${px(yy + 7)}" stroke="${stroke}" stroke-width="2"/>`;
              if ((k - first) % stride === 0) ticks += `<text x="${px(X(value))}" y="${px(yy + 26)}" font-size="14" fill="${theme.ink}" text-anchor="middle">${esc(format(value, 4))}</text>`;
            }
            out.push(`<g${fade}><line x1="${px(x1)}" y1="${px(yy)}" x2="${px(x2)}" y2="${px(yy)}" ${line}/>` + arrowHead(x1, yy, x2 + 8, yy, stroke, 10) + arrowHead(x2, yy, x1 - 8, yy, stroke, 10) + ticks + '</g>');
          } else if (item.type === 'text') {
            const at = P(v('x'), v('y')), x = X(at[0]), y = Y(at[1]);
            if (!ok(x, y)) continue;
            const size = item.size === 'l' ? 24 : item.size === 's' ? 13 : 17;
            out.push(`<text class="ks-caption" x="${px(x)}" y="${px(y + size * 0.35)}" font-size="${size}" font-weight="${item.size === 's' ? 400 : 600}" fill="${stroke}" text-anchor="${item.anchor === 'start' ? 'start' : item.anchor === 'end' ? 'end' : 'middle'}"${fade} paint-order="stroke" stroke="${theme.halo}" stroke-width="4" stroke-linejoin="round">${esc(fill(item.text, env, false))}</text>`);
          } else if (item.type === 'formula') {
            const at = P(v('x'), v('y')), x = X(at[0]), y = Y(at[1]);
            if (ok(x, y) && formulas.length < 40) formulas.push({ x, y, size: item.size === 'l' ? 26 : item.size === 's' ? 15 : 20, color: stroke, tex: fill(item.tex, env, true), anchor: item.anchor });
          } else if (item.type === 'point') {
            const at = P(v('x'), v('y')), x = X(at[0]), y = Y(at[1]);
            if (!ok(x, y)) continue;
            const drag = !!(item.dragX && byName[item.dragX] || item.dragY && byName[item.dragY]);
            out.push((drag ? `<circle cx="${px(x)}" cy="${px(y)}" r="15" fill="${stroke}" class="ks-pulse"/>` : '')
              + `<circle data-point="" cx="${px(x)}" cy="${px(y)}" r="${drag ? 9 : 5}" fill="${stroke}" stroke="${theme.halo}" stroke-width="${drag ? 3 : 2}"/>`
              + (item.label ? `<text class="ks-point-label" x="${px(x + 12)}" y="${px(y - 10)}" font-size="16" font-weight="600" fill="${stroke}" paint-order="stroke" stroke="${theme.halo}" stroke-width="4">${esc(fill(item.label, env, false))}</text>` : ''));
            if (drag) handles.push({ x, y, dragX: byName[item.dragX] || null, dragY: byName[item.dragY] || null });
          }
        }
      }
      env.i = 0; env.j = 0;
      svg.innerHTML = out.join('');
      stage.dataset.map = [ox, oy, sx, sy, height].join(' ');

      texLayer.textContent = '';
      for (const item of formulas) {
        const box = element('div');
        const html = formula(item.tex);
        if (html) box.innerHTML = html; else box.textContent = item.tex; // KaTeX output only, with trust disabled.
        box.style.cssText = `left:0;top:0;font-size:${item.size}px;color:${item.color};background:${theme.halo}e6;padding:2px 5px`;
        texLayer.appendChild(box);
      }

      // Read all bounds before writing transforms. Only labels move, never the geometry.
      const fit = (start, length, limit) => Math.max(8, Math.min(start, limit - length - 8));
      const annotations = Array.from(texLayer.children, (node, i) => {
        const { x, y, anchor } = formulas[i];
        const w = node.offsetWidth, h = node.offsetHeight;
        const scale = Math.min(1, Math.max(1, width - 16) / w, Math.max(1, height - 16) / h);
        const offset = anchor === 'start' ? 0 : anchor === 'end' ? 1 : 0.5;
        const left = fit(x - w * scale * offset, w * scale, width);
        const top = fit(y - h * scale / 2, h * scale, height);
        return { node, x, y, transform: `translate(${px(left)}px,${px(top)}px) scale(${scale})` };
      });
      const captions = Array.from(svg.querySelectorAll('.ks-caption'), node => ({ node, rect: node.getBBox() }));
      for (const { node, x, y, transform } of annotations) {
        if (x >= 0 && x <= width && y >= 0 && y <= height) node.style.transform = transform;
        else node.hidden = true;
      }
      for (const { node, rect } of captions) {
        const x = Number(node.getAttribute('x')), y = Number(node.getAttribute('y'));
        if (x < 0 || x > width || y < 0 || y > height || !rect.width) continue;
        // Keep short captions beside their object even on a narrow portrait card.
        const space = node.getAttribute('text-anchor') === 'middle' ? 2 * Math.min(x - 8, width - x - 8) : width - 16;
        const scale = Math.min(1, Math.max(1, width - 16) / rect.width, Math.max(0.78, space / rect.width));
        const left = fit(x + (rect.x - x) * scale, rect.width * scale, width);
        const top = fit(rect.y + rect.height * (1 - scale) / 2, rect.height * scale, height);
        node.setAttribute('transform', `translate(${px(left - rect.x * scale)} ${px(top - rect.y * scale)}) scale(${scale})`);
      }

      placeLabels(svg, width, height);
      for (const update of updaters) update();
      for (const [button, spec] of sceneButtons) button.hidden = spec.show != null && spec.show !== '' && !expr(spec.show)(env);
      if (steps.length) {
        stepText.textContent = fill(steps[env.step], env, false);
        stepCount.setAttribute('aria-label', (env.step + 1) + ' / ' + steps.length);
        for (let k = 0; k < stepCount.children.length; k++) stepCount.children[k].classList.toggle('is-on', k === env.step);
        stepBack.disabled = env.step <= 0 || api.readOnly; stepNext.disabled = env.step >= steps.length - 1 || api.readOnly;
      }
    };
    const render = () => { if (!frame) frame = requestAnimationFrame(draw); };

    /* dragging handles */
    let dragging = null;
    const world = event => {
      const box = stage.getBoundingClientRect();
      const [ox, oy, sx, sy, height] = (stage.dataset.map || '0 0 1 1 1').split(' ').map(Number);
      return { px: event.clientX - box.left, py: event.clientY - box.top,
        x: view.xMin + (event.clientX - box.left - ox) / sx, y: view.yMin + (height - oy - (event.clientY - box.top)) / sy };
    };
    svg.addEventListener('pointerdown', event => {
      if (api.readOnly || !handles.length) return;
      const at = world(event);
      let best = null, distance = 34;
      for (const handle of handles) { const d = Math.hypot(handle.x - at.px, handle.y - at.py); if (d < distance) { distance = d; best = handle; } }
      if (!best) return;
      stopMotion();
      dragging = best;
      try { svg.setPointerCapture(event.pointerId); } catch { /* pointer already gone */ }
      event.preventDefault();
    });
    svg.addEventListener('pointermove', event => {
      if (!dragging) return;
      const at = world(event), patch = {};
      if (dragging.dragX) patch[dragging.dragX.name] = snap(dragging.dragX, at.x);
      if (dragging.dragY) patch[dragging.dragY.name] = snap(dragging.dragY, at.y);
      set(patch);
      event.preventDefault();
    });
    const drop = () => { dragging = null; };
    svg.addEventListener('pointerup', drop); svg.addEventListener('pointercancel', drop);

    api.state.subscribe((next, meta) => { state = next; if (meta && meta.source === 'reset') stopMotion(); render(); });
    if (typeof ResizeObserver === 'function') new ResizeObserver(render).observe(stage);
    document.fonts?.addEventListener('loadingdone', render);
    window.addEventListener('resize', render);
    render();
  };

  window.KolynScene = Object.freeze({ mount, compile, placeLabels, niceStep, limits: LIMITS, style: STYLE, themes: THEMES, palette: PALETTE, colors: COLORS, words: WORDS });
})();
