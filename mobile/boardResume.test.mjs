import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { boardPath, captureTeacher, readTeacher, resumeBoard } from './boardResume.ts';

const origin = 'https://school.example';
const path = '/online-classes/room-1';
const prefix = 'mindcrafti.impersonation.';
function page() {
  const values = new Map();
  const messages = [];
  const backStack = [];
  const window = { ReactNativeWebView: { postMessage: value => messages.push(value) } };
  window.top = window;
  return {
    window, values, messages, backStack,
    location: { origin, pathname: path, search: '?mobileBoardResume=1' },
    localStorage: { getItem: key => key === 'accessToken' ? 'real-admin' : null },
    sessionStorage: { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) },
    history: {
      replaceState: (_, __, url) => backStack[0] = url,
      pushState: (_, __, url) => backStack.push(url),
    },
  };
}

test('allow only school board routes, never copy query or fragment', () => {
  for (const route of [path, '/lesson-board/evt_123', '/board-lab']) {
    assert.equal(boardPath(origin + route + '?token=private#secret', origin), route);
  }
  for (const route of ['/login', '/teachers', '/teacher/lessons', '/online-classes', '/lesson-board/..',
    '/online-classes/a/b', '/lesson-board/%2F', '.evil.example' + path]) {
    assert.equal(boardPath(origin + route, origin), null);
  }
});

test('a fresh renderer restores only the active teacher tab and a usable back target', () => {
  const old = page();
  old.values.set(prefix + 'role', 'TEACHER');
  old.values.set(prefix + 'userId', 'teacher-42');
  old.values.set(prefix + 'accessToken', 'temporary.jwt.token');
  old.values.set(prefix + 'userName', 'Private');
  runInNewContext(captureTeacher(origin, 7), old);
  const [message] = old.messages;
  assert.doesNotMatch(message, /Private|real-admin/);
  const teacher = readTeacher(origin + path, message, origin, 7, path);
  assert.deepEqual(teacher, { id: 'teacher-42', token: 'temporary.jwt.token' });
  assert.equal(readTeacher(origin + path, message, origin, 8, path), null);
  assert.equal(readTeacher(origin + path, message, origin, 7, '/board-lab'), null);
  assert.equal(readTeacher(origin + '.evil/', message, origin, 7, path), null);
  const next = page();
  runInNewContext(resumeBoard({ path, teacher }), next);
  assert.equal(next.values.get(prefix + 'accessToken'), teacher.token);
  assert.equal(next.values.get(prefix + 'adminToken'), 'real-admin');
  assert.equal(next.values.get(prefix + 'returnTo'), '/admin/lessons?teacherId=teacher-42');
  assert.deepEqual(next.backStack, ['/teacher/lessons', path]);
});

test('never capture from subframes, other sites or non-teacher sessions', () => {
  for (const change of [p => p.window.top = {}, p => p.location.origin += '.evil',
    p => p.values.set(prefix + 'role', 'STUDENT'), p => p.values.clear()]) {
    const p = page();
    p.values.set(prefix + 'role', 'TEACHER');
    p.values.set(prefix + 'accessToken', 'temporary');
    change(p);
    runInNewContext(captureTeacher(origin, 2), p);
    assert.deepEqual(p.messages, []);
  }
});

test('ordinary loads, different rooms and direct logins never receive a temporary token', () => {
  for (const change of [p => p.location.search = '', p => p.location.pathname = '/teachers', p => p.window.top = {}]) {
    const p = page();
    change(p);
    runInNewContext(resumeBoard({ path, teacher: { id: 't', token: 'tmp' } }), p);
    assert.equal(p.values.size, 0);
    assert.deepEqual(p.backStack, []);
  }
  const direct = page();
  runInNewContext(resumeBoard({ path }), direct);
  assert.equal(direct.values.size, 0);
  assert.deepEqual(direct.backStack, ['/', path]);
});
