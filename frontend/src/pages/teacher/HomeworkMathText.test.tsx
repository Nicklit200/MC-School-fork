import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { HomeworkMathText, homeworkMathSegments, plainMathToLatex } from './HomeworkMathText';

describe('teacher homework mathematical typography', () => {
  it('renders slash fractions as stacked math in the exercise and answers', () => {
    const { container } = render(<HomeworkMathText value="-1/2+3/4-(-1/4), вычислить" />);
    // A compound expression may be split into multiple KaTeX spans; the
    // important contract is that all three fractions render mathematically.
    expect(container.querySelectorAll('.katex').length).toBeGreaterThanOrEqual(1);
    expect(container.querySelectorAll('mfrac')).toHaveLength(3);
    expect(container).toHaveTextContent('вычислить');
    // KaTeX's accessible MathML annotation intentionally contains TeX source;
    // check the rendered math nodes, not hidden annotation textContent.
    expect(container.querySelectorAll('mfrac')).toHaveLength(3);
  });

  it('preserves explanatory prose while typesetting the calculation', () => {
    const { container } = render(<HomeworkMathText value="1/2, так как -4/8+6/8+2/8=4/8" />);
    expect(container.querySelectorAll('mfrac')).toHaveLength(5);
    expect(container).toHaveTextContent('так как');
  });

  it('supports radicals, powers, Greek symbols, inequalities and multiplication', () => {
    const { container } = render(<HomeworkMathText value="√(x^2+9)+sqrt(16) ≥ π×2" />);
    expect(container.querySelectorAll('msqrt')).toHaveLength(2);
    expect(container.querySelectorAll('msup')).toHaveLength(1);
    expect(container.querySelector('.katex')).not.toBeNull();
  });

  it('renders explicit LaTeX input without treating it as executable HTML', () => {
    const { container } = render(<HomeworkMathText value={'Решение: \\(\\frac{1}{2}+\\sqrt{9}\\)'} />);
    expect(container.querySelectorAll('mfrac')).toHaveLength(1);
    expect(container.querySelectorAll('msqrt')).toHaveLength(1);
    expect(container).toHaveTextContent('Решение:');
    const attack = render(<HomeworkMathText value={'\\(\\href{javascript:alert(1)}{click}\\)'} />);
    expect(attack.container.querySelector('a[href^="javascript:"]')).toBeNull();
  });

  it('keeps ordinary explanation as text without creating math markup', () => {
    const { container } = render(<HomeworkMathText value="Необходимо повторить правило сложения дробей." />);
    expect(container.querySelector('.katex')).toBeNull();
    expect(screen.getByText('Необходимо повторить правило сложения дробей.')).toBeInTheDocument();
  });

  it('does not remove unfamiliar input on a KaTeX parse error', () => {
    const { container } = render(<HomeworkMathText value={'\\(\\badCommand{123}\\)'} />);
    expect(container).toHaveTextContent('badCommand123');
  });

  it('tells a colon in a sentence from a division', () => {
    const math = (value: string) => homeworkMathSegments(value).filter(part => part.kind === 'math').map(part => part.source);
    expect(math('к знаменателю 35: 14/35 + 15/35')).toEqual(['14/35 + 15/35']);
    expect(math('3/4 : 9/8')).toEqual(['3/4 : 9/8']);
    expect(math('35:5 = 7')).toEqual(['35:5 = 7']);
  });

  it('never shows a backslash, whatever notation the check returned', () => {
    const cases: [string, number][] = [
      ['\\frac{3}{4} : \\frac{9}{8}', 2], ['3\\frac{1}{2} \\text{ см}', 1], ['\frac{3}{4}', 1], ['\\frac{3}{4', 0], ['50\\%', 0],
      ['\\text{нет решений}', 0], ['3/4 \\cdot \\frac12', 2], ['(2x+1)/(x-3)', 1], ['12\\,cm²', 0], ['a) 3\\cdot 5 = 15 \\\\ b) 2', 0],
      ['Сначала переверни \\(\\frac{9}{8}\\), затем умножь: 3/4 · 8/9 = 2/3', 4], ['C:\\ нет', 0],
    ];
    for (const [value, fractions] of cases) {
      const { container, unmount } = render(<HomeworkMathText value={value} />);
      expect(container.querySelectorAll('mfrac'), value).toHaveLength(fractions);
      container.querySelectorAll('annotation').forEach(node => node.remove());
      expect(container.textContent, value).not.toContain('\\');
      unmount();
    }
  });

  it('converts common raw fractional and square-root notations without calculating answers', () => {
    expect(plainMathToLatex('1/2+3/4')).toBe('\\frac{1}{2}+\\frac{3}{4}');
    expect(plainMathToLatex('sqrt(9)+√(16)')).toBe('\\sqrt{9}+\\sqrt{16}');
    expect(plainMathToLatex('x^2')).toBe('x^2');
    const parts = homeworkMathSegments('1/2, так как 2/4');
    expect(parts.filter(p => p.kind === 'math')).toHaveLength(2);
  });
});
