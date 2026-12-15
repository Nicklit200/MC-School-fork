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
    localStorage.removeItem('mindcrafti.teacherTheme');
  });

  it('leaves every other teacher on the released cabinet', () => {
    const el = shell('another-teacher');
    expect(el.dataset.look).toBeUndefined();
    expect(el.dataset.theme).toBe('light');
  });
});
