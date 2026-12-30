import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import { I18nProvider } from '../../i18n/I18nContext';
import { BoardToolbar } from './BoardToolbar';
import { DEFAULT_TOOL_SETTINGS } from './boardTools';
import { lightBoardTheme, overviewDrawingEnabled } from './boardPreview';
import { useOverviewDrawing } from './overviewDrawing';
import { StudentWorkspaces } from './StudentWorkspaces';

const OWNER = '14e3c7c1-1fc8-41bd-858a-6c20efdd957a';
const pupils = [{ userId: 'p1', displayName: 'Анна' }, { userId: 'p2', displayName: 'Борис' }];

function Tile({ id, undo }: { id: string; undo: () => void }) {
  const drawing = useOverviewDrawing();
  const report = drawing?.report;
  useEffect(() => {
    if (!report) return undefined;
    report(id, { canUndo: true, canRedo: false, undo, redo: () => {}, clearMine: () => {} });
    return () => report(id, null);
  }, [report, id, undo]);
  return <button type="button" data-testid={`tile-${id}`} data-tool={drawing?.tool ?? 'none'}
    onClick={() => drawing?.touch(id)}>Доска {id}</button>;
}

function workspaces(props: { drawInOverview?: boolean; overview?: boolean; undo?: Record<string, () => void>; students?: typeof pupils; reserveSecondTile?: boolean }) {
  return <I18nProvider><StudentWorkspaces students={props.students ?? pupils} reserveSecondTile={props.reserveSecondTile} camerasByOwner={new Map()}
    activeBoard={props.overview === false ? 'personal:p1' : 'all-student-boards'} overview={props.overview ?? true} visible
    onSelect={vi.fn()} onOverview={vi.fn()} drawInOverview={props.drawInOverview}
    renderBoard={id => <Tile id={id} undo={props.undo?.[id] ?? (() => {})} />}
    renderCameraBoard={() => null} /></I18nProvider>;
}

describe('the light look and drawing in "All students" are for full version teachers only', () => {
  it('is on for the owner and every school teacher and off for every other account', () => {
    for (const full of [OWNER, '9c263c24-fbfe-44bf-bb22-950609070b5e', 'b3609402-2c3b-499f-8adf-064a71e31e34', '956688de-5022-438d-a86e-c780ee30921d']) {
      expect(lightBoardTheme(full)).toBe(true);
      expect(overviewDrawingEnabled(full)).toBe(true);
    }
    for (const other of ['11111111-1111-4111-8111-111111111111', '', null, undefined]) {
      expect(lightBoardTheme(other)).toBe(false);
      expect(overviewDrawingEnabled(other)).toBe(false);
    }
  });
});

describe('one tool island for every pupil in "All students"', () => {
  it('has no island unless drawing there is switched on, and none on a single pupil\'s board', () => {
    const { rerender } = render(workspaces({}));
    expect(screen.queryByRole('toolbar', { name: 'Инструменты для досок всех учеников' })).not.toBeInTheDocument();
    expect(screen.getByTestId('tile-p1')).toHaveAttribute('data-tool', 'none');
    rerender(workspaces({ drawInOverview: true, overview: false }));
    expect(document.querySelector('.student-workspaces__tools')).toBeNull();
    expect(screen.getByTestId('tile-p1')).toHaveAttribute('data-tool', 'none');
  });

  it('gives every tile the tool picked on the island', async () => {
    render(workspaces({ drawInOverview: true }));
    const island = document.querySelector<HTMLElement>('.student-workspaces__tools')!;
    expect(island).not.toBeNull();
    expect(screen.getByTestId('tile-p1')).toHaveAttribute('data-tool', 'pen');
    await userEvent.click(within(island).getByRole('button', { name: 'Ластик' }));
    expect(screen.getByTestId('tile-p1')).toHaveAttribute('data-tool', 'erase');
    expect(screen.getByTestId('tile-p2')).toHaveAttribute('data-tool', 'erase');
  });

  it('undoes on the board the teacher touched last, and on none before a touch', async () => {
    const undo = { p1: vi.fn(), p2: vi.fn() };
    render(workspaces({ drawInOverview: true, undo }));
    const island = document.querySelector<HTMLElement>('.student-workspaces__tools')!;
    const undoButton = within(island).getByRole('button', { name: 'Отменить' });
    expect(undoButton).toBeDisabled();
    await userEvent.click(screen.getByTestId('tile-p2'));
    expect(undoButton).toBeEnabled();
    await userEvent.click(undoButton);
    expect(undo.p2).toHaveBeenCalledTimes(1);
    expect(undo.p1).not.toHaveBeenCalled();
  });
});

describe('a short tool bar', () => {
  function bar(primaryInMenu: boolean) {
    return <I18nProvider><BoardToolbar tool="pen" onToolChange={() => {}} settings={DEFAULT_TOOL_SETTINGS} onSettingsChange={() => {}}
      eraserMode="partial" onEraserModeChange={() => {}} inputMode="stylus" onInputModeChange={() => {}}
      canUndo={false} canRedo={false} onUndo={() => {}} onRedo={() => {}} onClearMine={() => {}}
      primaryInMenu={primaryInMenu}
      primaryActions={<button type="button" aria-label="Сохранить документы урока">S</button>} /></I18nProvider>;
  }
  it('keeps the primary actions on the bar by default', () => {
    render(bar(false));
    expect(screen.getByRole('button', { name: 'Сохранить документы урока' })).toBeInTheDocument();
  });
  it('moves them into the "more" menu when asked, so nothing is lost', async () => {
    render(bar(true));
    expect(screen.queryByRole('button', { name: 'Сохранить документы урока' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Другие инструменты' }));
    const moved = screen.getByRole('button', { name: 'Сохранить документы урока' });
    expect(moved.closest('.board-toolbar__menu-primary')).not.toBeNull();
  });
});

describe('a lone pupil in "All students"', () => {
  const waiting = () => document.querySelector('.student-workspace--waiting');
  const count = () => document.querySelector('.student-workspaces--overview')?.getAttribute('data-overview-count');
  it('keeps half of the screen and names the empty half, until the second pupil joins', () => {
    const { rerender } = render(workspaces({ students: pupils.slice(0, 1), reserveSecondTile: true }));
    expect(count()).toBe('2');
    expect(waiting()).toHaveTextContent('Второй ученик не подключён');
    rerender(workspaces({ students: pupils, reserveSecondTile: true }));
    expect(count()).toBe('2');
    expect(waiting()).toBeNull();
  });
  it('stays one full-width board for everyone else, and on a single pupil\'s own board', () => {
    const { rerender } = render(workspaces({ students: pupils.slice(0, 1) }));
    expect(count()).toBe('1');
    expect(waiting()).toBeNull();
    rerender(workspaces({ students: pupils.slice(0, 1), reserveSecondTile: true, overview: false }));
    expect(waiting()).toBeNull();
  });
});

describe('a blank page for one pupil', () => {
  const render2 = (canAddPage: boolean, requests: Record<string, number>) => render(<I18nProvider><StudentWorkspaces students={pupils}
    camerasByOwner={new Map()} activeBoard="all-student-boards" overview visible onSelect={vi.fn()} onOverview={vi.fn()} canAddPage={canAddPage}
    renderBoard={(id, _active, _compact, _following, request) => { requests[id] = request; return null; }}
    renderCameraBoard={() => null} /></I18nProvider>);

  it('asks only that pupil\'s board for one more page', async () => {
    const requests: Record<string, number> = {};
    render2(true, requests);
    await userEvent.click(screen.getByRole('button', { name: 'Добавить пустую страницу: Борис' }));
    expect(requests).toEqual({ p1: 0, p2: 1 });
  });

  it('is not offered where it is switched off', () => {
    render2(false, {});
    expect(screen.queryByRole('button', { name: /Добавить пустую страницу/ })).not.toBeInTheDocument();
  });
});
