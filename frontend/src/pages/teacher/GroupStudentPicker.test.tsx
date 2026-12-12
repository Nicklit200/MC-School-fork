import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../api/client';
import type { GroupMemberCandidate, StudentGroup } from '../../api/types';
import { I18nProvider } from '../../i18n/I18nContext';
import { GroupStudentPicker } from './GroupStudentPicker';

vi.mock('../../api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api/client')>();
  return { ...actual, api: { ...actual.api, groups: {
    ...actual.api.groups, memberCandidates: vi.fn(), moveMembers: vi.fn(),
  } } };
});

const group: StudentGroup = { id: 'target', name: 'Группа 2', googleDriveTranscriptFolderId: null, students: [] };
const candidates: GroupMemberCandidate[] = [
  { id: 'a', fullName: 'Мелисса', username: null, groups: [{ id: 'source', name: 'Группа 1' }] },
  { id: 'b', fullName: 'Алекс', username: null, groups: [] },
];

describe('GroupStudentPicker', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.groups.memberCandidates).mockResolvedValue(candidates);
    vi.mocked(api.groups.moveMembers).mockResolvedValue(group);
  });

  function setup() {
    const changed = vi.fn();
    render(<I18nProvider><GroupStudentPicker group={group} onChanged={changed} /></I18nProvider>);
    return changed;
  }

  it('opens the name list and filters pupils without requiring email', async () => {
    setup();
    const search = screen.getByRole('searchbox', { name: 'Добавить учеников' });
    await userEvent.click(search);
    expect(await screen.findByText('Мелисса')).toBeInTheDocument();
    await userEvent.type(search, 'мел');
    expect(screen.queryByText('Алекс')).not.toBeInTheDocument();
    expect(screen.getByText('Группа 1')).toBeInTheDocument();
  });

  it('does not move another group member until explicitly confirmed', async () => {
    const changed = setup();
    await userEvent.click(screen.getByRole('searchbox'));
    await userEvent.click(await screen.findByRole('checkbox', { name: /Мелисса/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Добавить (1)' }));
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(api.groups.moveMembers).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Да, перенести' }));
    await waitFor(() => expect(api.groups.moveMembers).toHaveBeenCalledWith('target',
      [{ studentId: 'a', sourceGroupIds: ['source'] }]));
    expect(changed).toHaveBeenCalledWith(group, 1);
  });

  it('cancel leaves the pupil in their original group', async () => {
    setup();
    await userEvent.click(screen.getByRole('searchbox'));
    await userEvent.click(await screen.findByRole('checkbox', { name: /Мелисса/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Добавить (1)' }));
    await userEvent.click(screen.getByRole('button', { name: 'Отмена' }));
    expect(api.groups.moveMembers).not.toHaveBeenCalled();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('adds an ungrouped pupil with no transfer prompt', async () => {
    setup();
    await userEvent.click(screen.getByRole('searchbox'));
    await userEvent.click(await screen.findByRole('checkbox', { name: /Алекс/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Добавить (1)' }));
    await waitFor(() => expect(api.groups.moveMembers).toHaveBeenCalledWith('target',
      [{ studentId: 'b', sourceGroupIds: [] }]));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
});
