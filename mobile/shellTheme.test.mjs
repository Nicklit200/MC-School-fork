import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { initialShellColor, parseShellColorMessage, statusBarStyleForColor, schoolThemeBridge } from './shellTheme.ts';

const origin = 'https://mc-school-production.up.railway.app';
test('dashboard fallback and status bar contrast match light and dark backgrounds', () => {
  assert.equal(initialShellColor('PARENT'), '#151719');
  assert.equal(initialShellColor('STUDENT'), '#151719');
  assert.equal(statusBarStyleForColor(initialShellColor('PARENT')), 'light-content');
  assert.equal(statusBarStyleForColor(initialShellColor('TEACHER')), 'dark-content');
  assert.equal(statusBarStyleForColor('#ffffff'), 'dark-content');
  assert.equal(statusBarStyleForColor('#000000'), 'light-content');
});

test('only valid theme reports from the school origin can change native chrome', () => {
  const good = JSON.stringify({ type: 'mindcrafti:shell-theme', color: '#151719' });
  assert.equal(parseShellColorMessage(origin + '/parent/settings', good, origin), '#151719');
  assert.equal(parseShellColorMessage(origin + '.example/parent', good, origin), null);
  assert.equal(parseShellColorMessage('https://other.example', good, origin), null);
  for (const payload of ['null', '{', '{"type":"logout","color":"#151719"}',
    '{"type":"mindcrafti:shell-theme","color":"transparent"}',
    '{"type":"mindcrafti:shell-theme","color":"#123"}']) {
    assert.equal(parseShellColorMessage(origin, payload, origin), null);
  }
});

test('bridge reports theme changes without changing navigation or auth', () => {
  const posted = [], observers = [], pending = [];
  const shell = { backgroundColor: 'rgb(21, 23, 25)', isConnected: true };
  const body = { backgroundColor: 'rgb(247, 248, 250)' };
  const root = { backgroundColor: 'rgba(0, 0, 0, 0)' };
  const document = { body, documentElement: root, querySelector: () => shell, getElementById: () => root };
  class MutationObserver {
    constructor(callback) { this.callback = callback; observers.push(this); }
    observe() {}
    disconnect() {}
  }
  const window = {
    location: { origin }, ReactNativeWebView: { postMessage: data => posted.push(JSON.parse(data)) },
    requestAnimationFrame: fn => pending.push(fn), getComputedStyle: node => node, addEventListener() {},
  };
  window.top = window;
  vm.runInNewContext(schoolThemeBridge(origin), { window, document, MutationObserver });
  pending.shift()();
  assert.equal(posted[0].color, '#151719');
  shell.backgroundColor = 'rgb(247, 248, 250)';
  observers[0].callback();
  pending.shift()();
  assert.equal(posted[1].color, '#f7f8fa');
  observers[0].callback();
  pending.shift()();
  assert.equal(posted.length, 2);
});
