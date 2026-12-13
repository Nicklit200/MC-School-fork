import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Navigate, Link, useLocation } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { useNativeGroup } from './useNativeGroup';
import { recentGroup, rememberGroup } from './nativeSchool';

function Page() {
  const group = useNativeGroup(false, 'teacher');
  const { pathname } = useLocation();
  return group ? <Navigate to={group} replace /> : <Link to="/students">{pathname}</Link>;
}
function visit(path: string) {
  render(<MemoryRouter initialEntries={[path]}><Page /></MemoryRouter>);
}
afterEach(() => { cleanup(); localStorage.clear(); vi.unstubAllGlobals(); vi.useRealTimers(); });

it('restores a group after a WebView restart, then respects intentional navigation', () => {
  vi.stubGlobal('ReactNativeWebView', { postMessage: vi.fn() });
  visit('/groups/demo?private=ignored');
  cleanup();
  visit('/students?mobileRefresh=test');
  fireEvent.click(screen.getByText('/groups/demo'));
  expect(screen.getByText('/students')).toBeTruthy();
  expect(recentGroup('teacher')).toBeNull();
});

it('ignores a different account, expired state, unsafe routes and browser starts', () => {
  vi.useFakeTimers();
  rememberGroup('teacher', '/groups/demo');
  expect(recentGroup('other')).toBeNull();
  visit('/students?mobileRefresh=test');
  expect(screen.getByText('/students')).toBeTruthy();
  vi.advanceTimersByTime(1800001);
  expect(recentGroup('teacher')).toBeNull();
  for (const path of ['//example.org', '/groups/..', '/groups/demo?secret', '/online-classes/id']) {
    rememberGroup('teacher', path);
    expect(recentGroup('teacher')).toBeNull();
  }
});
