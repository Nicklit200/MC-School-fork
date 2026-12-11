import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { EuropeanDateInput, Time24Input, completeDate, completeTime, formatDateTyping, formatTimeTyping } from './EuropeanDateTime';

describe('European date and time typing', () => {
  it('formats a 24-hour time from digits and never shows a.m./p.m.', () => {
    expect(formatTimeTyping('2', true)).toBe('2');
    expect(formatTimeTyping('20', true)).toBe('20:');
    expect(formatTimeTyping('2030', true)).toBe('20:30');
    expect(formatTimeTyping('8', true)).toBe('08:');
    expect(formatTimeTyping('830', true)).toBe('08:30');
    expect(completeTime('20:30')).toBe('20:30');
    expect(completeTime('24:00')).toBe('');
    expect(completeTime('20:3')).toBe('');
  });

  it('formats a date as day.month.year and accepts only real dates', () => {
    expect(formatDateTyping('1011', true)).toBe('10.11.');
    expect(formatDateTyping('10112026', true)).toBe('10.11.2026');
    expect(completeDate('10.11.2026')).toBe('2026-11-10');
    expect(completeDate('31.02.2026')).toBe('');
    expect(completeDate('10.11.20')).toBe('');
  });

  it('lets Backspace run from the minutes back into the hours in one field', async () => {
    const changed = vi.fn();
    function Field() { const [value, setValue] = useState(''); return <Time24Input aria-label="time" value={value} onChange={next => { setValue(next); changed(next); }} />; }
    render(<Field />);
    const input = screen.getByLabelText('time');
    await userEvent.type(input, '2030');
    expect(input).toHaveValue('20:30');
    expect(changed).toHaveBeenLastCalledWith('20:30');
    await userEvent.type(input, '{Backspace}{Backspace}');
    expect(input).toHaveValue('20');
    await userEvent.type(input, '{Backspace}{Backspace}');
    expect(input).toHaveValue('');
    expect(changed).toHaveBeenLastCalledWith('');
  });

  it('shows an ISO date the European way and reports ISO back', async () => {
    const changed = vi.fn();
    function Field() { const [value, setValue] = useState('2026-11-10'); return <EuropeanDateInput aria-label="date" value={value} onChange={next => { setValue(next); changed(next); }} />; }
    render(<Field />);
    const input = screen.getByLabelText('date');
    expect(input).toHaveValue('10.11.2026');
    await userEvent.clear(input);
    await userEvent.type(input, '05122026');
    expect(input).toHaveValue('05.12.2026');
    expect(changed).toHaveBeenLastCalledWith('2026-12-05');
  });
});
