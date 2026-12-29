import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { User } from '../api/types';
import { BOARD_PREVIEW_OWNER_IDS } from '../features/online-classes/boardPreview';
import { I18nProvider } from '../i18n/I18nContext';
import { TeacherShell } from './TeacherShell';

function shell(id: string) {
  const user: User = { id, fullName: 'Test Teacher', email: null, username: 'teacher', role: 'TEACHER', status: 'ACTIVE', preferredLanguage: 'RU', googleDriveTrialTranscriptFolderId: null };
  const { container } = render(<MemoryRouter><I18nProvider>
    <TeacherShell user={user} isImpersonating={false} returningToAdmin={false} onReturnToAdmin={() => {}} onLogout={() => {}}>content</TeacherShell>
  </I18nProvider></MemoryRouter>);
  return container.querySelector('.teacher-shell') as HTMLElement;
}

describe('TeacherShell board look', () => {
  it('gives the owner the look of the light lesson room, whatever theme is stored', () => {
    localStorage.setItem('mindcrafti.teacherTheme', 'dark');
    const el = shell(BOARD_PREVIEW_OWNER_IDS[0]);
    expect(el.dataset.look).toBe('board');
    expect(el.dataset.theme).toBe('light');
    expect(el.querySelector('.teacher-sidebar a[href="/teacher/help"]')).toBeNull();
    expect(el.querySelector('.teacher-sidebar a[href="/parents"]')).toBeNull();
    expect(el.querySelector('.teacher-sidebar a[href="/teacher/games"]')?.textContent).toBe('Игры');
    expect([...el.querySelectorAll('.teacher-mobile-nav a')].map(a => a.getAttribute('href'))).toEqual(['/students', '/teacher/lessons', '/teacher/games', '/teacher/settings']);
    expect(el.querySelector('.teacher-mobile-nav button')).toBeNull();
    localStorage.removeItem('mindcrafti.teacherTheme');
  });

  it('gives another teacher with the full version the same cabinet without games', () => {
    const el = shell(BOARD_PREVIEW_OWNER_IDS[1]);
    expect(el.dataset.look).toBe('board');
    expect(el.querySelector('a[href="/teacher/games"]')).toBeNull();
    expect([...el.querySelectorAll('.teacher-mobile-nav a')].map(a => a.getAttribute('href'))).toEqual(['/students', '/teacher/lessons', '/teacher/settings']);
  });

  it('leaves every other teacher on the released cabinet', () => {
    const el = shell('another-teacher');
    expect(el.dataset.look).toBeUndefined();
    expect(el.querySelector('.teacher-sidebar a[href="/teacher/help"]')).not.toBeNull();
    expect(el.querySelector('a[href="/teacher/games"]')).toBeNull();
    expect(el.querySelectorAll('.teacher-mobile-nav a')).toHaveLength(3);
    expect(el.querySelector('.teacher-mobile-nav button')).not.toBeNull();
    expect(el.dataset.theme).toBe('light');
  });
});
