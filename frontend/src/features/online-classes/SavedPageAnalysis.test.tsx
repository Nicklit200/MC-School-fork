import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PageAnalysisFeedback } from './SavedPageAnalysis';

const solution = '## Задание 1\n1. Сократим $\\frac{6}{8} = \\frac{3}{4}$\n2. Корень: $\\sqrt{16} = 4$\n✅ Ответ: $\\frac{3}{4}$';

describe('PageAnalysisFeedback prepared solution', () => {
  it('shows the solution open before any check, with real fractions and roots', () => {
    const { container } = render(<PageAnalysisFeedback current={{ results: [] }} pageNumber={1} de={false} inline solution={solution} />);
    const details = container.querySelector('details.kolin-saved-page__solution') as HTMLDetailsElement;
    expect(details).not.toBeNull();
    expect(details.open).toBe(true);
    expect(screen.getByText('Как решать')).toBeInTheDocument();
    expect(container.querySelectorAll('.kolin-saved-page__solution .katex .mfrac').length).toBeGreaterThanOrEqual(2);
    expect(container.querySelector('.kolin-saved-page__solution .katex .sqrt')).not.toBeNull();
    // KaTeX keeps the LaTeX only in its hidden MathML annotation, never as visible text.
    const visible = container.cloneNode(true) as HTMLElement;
    visible.querySelectorAll('.katex-mathml').forEach(node => node.remove());
    expect(visible.textContent).not.toContain('\\frac');
    expect(visible.textContent).not.toContain('\\sqrt');
    expect(container.textContent).not.toContain('Отсутствие результата');
  });

  it('puts the check result first and folds the solution after a check', () => {
    const { container } = render(<PageAnalysisFeedback pageNumber={1} de={false} inline solution={solution} current={{ results: [{
      id: 'a', studentId: 's', boardId: 'b', pageNumber: 1, documentVersion: 1, sharedDocumentVersion: 0, revision: 2,
      state: 'READY', text: '✅ Задание 1 верно', failureCode: null, capturedAt: '2026-12-11T10:00:00Z', finishedAt: null,
    }] }} />);
    const details = container.querySelector('details.kolin-saved-page__solution') as HTMLDetailsElement;
    expect(details.open).toBe(false);
    const blocks = Array.from(container.querySelectorAll('aside > .kolin-saved-page__content, aside > details'));
    expect(blocks[0].tagName).toBe('DIV');
    expect(blocks[1]).toBe(details);
  });

  it('keeps the same open solution element when a saved check arrives in the owner pilot', () => {
    const { container, rerender } = render(<PageAnalysisFeedback ownerScrollPilot current={{ results: [] }} pageNumber={1} de={false} inline solution={solution} />);
    const details = container.querySelector('details.kolin-saved-page__solution') as HTMLDetailsElement;
    fireEvent(details, new Event('toggle'));
    rerender(<PageAnalysisFeedback ownerScrollPilot pageNumber={1} de={false} inline solution={solution} current={{ results: [{
      id: 'a', studentId: 's', boardId: 'b', pageNumber: 1, documentVersion: 1, sharedDocumentVersion: 0, revision: 2,
      state: 'READY', text: '✅ Задание 1 верно', failureCode: null, capturedAt: '2026-12-11T10:00:00Z', finishedAt: null,
    }] }} />);
    expect(container.querySelector('details.kolin-saved-page__solution')).toBe(details);
    expect(details.open).toBe(true);
  });

  it('isolates the owner review scrollport and retains its offset on a background refresh', () => {
    const ancestorWheel = vi.fn();
    const longSolution = Array.from({ length: 20 }, (_, i) => `## Block ${i + 1}\n${solution}`).join('\n\n');
    const renderReview = () => <div onWheel={ancestorWheel}><PageAnalysisFeedback ownerScrollPilot inline
      current={{ results: [] }} pageNumber={1} de={false} solution={longSolution} /></div>;
    const { rerender } = render(renderReview());
    const body = screen.getByRole('region', { name: 'Решения · Лист 1' });
    body.scrollTop = 650;
    const wheel = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 50 });
    fireEvent(body, wheel);
    expect(wheel.defaultPrevented).toBe(false);
    expect(ancestorWheel).not.toHaveBeenCalled();
    rerender(renderReview());
    expect(screen.getByRole('region', { name: 'Решения · Лист 1' })).toBe(body);
    expect(body.scrollTop).toBe(650);
    expect(screen.getByText('Block 20')).toBeInTheDocument();
  });

  it('keeps the old empty-state text when there is no prepared solution', () => {
    render(<PageAnalysisFeedback current={{ results: [] }} pageNumber={2} de={false} inline />);
    expect(screen.getByText(/Отсутствие результата/)).toBeInTheDocument();
  });
});
