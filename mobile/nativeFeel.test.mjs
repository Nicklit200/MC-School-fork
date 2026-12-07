import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { nativeFeelScript, NATIVE_VIEWPORT } from './nativeFeel.ts';

const origin = 'https://mc-school-production.up.railway.app';

function fakePage(pageOrigin, { top = true, loading = false } = {}) {
  const appended = [], listeners = {};
  const element = tag => ({ tag, attrs: {}, textContent: '',
    setAttribute(name, value) { this.attrs[name] = value; } });
  const viewport = element('meta');
  viewport.attrs.name = 'viewport';
  viewport.attrs.content = 'width=device-width, initial-scale=1.0, viewport-fit=cover';
  const head = { appendChild: node => appended.push(node) };
  const window = { location: { origin: pageOrigin } };
  window.top = top ? window : {};
  const document = {
    head, documentElement: head, readyState: loading ? 'loading' : 'complete',
    createElement: element,
    querySelector: selector => (selector === 'meta[name=viewport]' ? viewport : null),
    addEventListener: (type, fn) => { listeners[type] = fn; },
  };
  return { context: vm.createContext({ window, document }), appended, viewport, listeners };
}

test('school pages get app-like touch behaviour and a locked viewport', () => {
  const page = fakePage(origin);
  vm.runInContext(nativeFeelScript(origin), page.context);
  assert.equal(page.appended.length, 1);
  assert.match(page.appended[0].textContent, /-webkit-touch-callout:none/);
  assert.match(page.appended[0].textContent, /overscroll-behavior:none/);
  assert.equal(page.viewport.attrs.content, NATIVE_VIEWPORT);
  assert.match(NATIVE_VIEWPORT, /user-scalable=no/);
  assert.match(NATIVE_VIEWPORT, /viewport-fit=cover/);
});

test('the viewport is locked again after the page parses its own meta tag', () => {
  const page = fakePage(origin, { loading: true });
  vm.runInContext(nativeFeelScript(origin), page.context);
  page.viewport.attrs.content = 'width=device-width';
  page.listeners.DOMContentLoaded();
  assert.equal(page.viewport.attrs.content, NATIVE_VIEWPORT);
});

test('other origins, frames and repeated injections are left untouched', () => {
  for (const page of [fakePage('https://other.example'), fakePage(origin, { top: false })]) {
    vm.runInContext(nativeFeelScript(origin), page.context);
    assert.equal(page.appended.length, 0);
  }
  const page = fakePage(origin);
  vm.runInContext(nativeFeelScript(origin), page.context);
  vm.runInContext(nativeFeelScript(origin), page.context);
  assert.equal(page.appended.length, 1);
});
