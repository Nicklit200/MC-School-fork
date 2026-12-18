import { describe, expect, it } from 'vitest';
import { stundoHome, stundoRouteAllowed } from './productMode';

describe('Stundo screens', () => {
  it.each([
    '/login', '/students', '/students/s1', '/students/s1/homeworks', '/students/s1/lessons',
    '/teacher/students/s1/lesson-history/t1/e1', '/groups', '/groups/g1/lessons', '/teacher/lessons',
    '/teacher/lessons/ev1', '/teacher/settings', '/lesson-board/ev1', '/online-classes/c1',
    '/student/lessons', '/student/homeworks/h1/worksheet', '/settings', '/for-teachers',
  ])('opens %s', (path) => {
    expect(stundoRouteAllowed(path)).toBe(true);
  });

  it.each([
    '/parents', '/parent', '/skills', '/teacher/help', '/teacher/games', '/today', '/my-cards',
    '/students/s1/cards', '/students/s1/drive', '/students/s1/month-plan', '/groups/g1/month-plan',
    '/admin/leads', '/admin/prompts', '/teachers', '/teacher/post-homework-review/c1', '/workbook-drafts/t/d',
  ])('closes %s', (path) => {
    expect(stundoRouteAllowed(path)).toBe(false);
  });

  it('sends each role to its start page', () => {
    expect(stundoHome('STUDENT')).toBe('/student/homeworks');
    expect(stundoHome('TEACHER')).toBe('/students');
    expect(stundoHome(undefined)).toBe('/login');
  });
});
