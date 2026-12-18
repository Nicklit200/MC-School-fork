import { useEffect, useRef, useState, type InputHTMLAttributes } from 'react';
import { useI18n } from '../i18n/I18nContext';

/**
 * Date and time fields that always read the European way, whatever the
 * browser's own language: day.month.year and a 24-hour clock. The native
 * controls follow the browser locale and show month/day/year and a.m./p.m.
 * to many teachers. Values in and out stay ISO: `YYYY-MM-DD` and `HH:MM`.
 */

function useIsUkrainian() { try { return useI18n().language === 'UK'; } catch { return false; } }

const digitsOf = (text: string) => text.replace(/\D/g, '');

/** `HH:MM` as far as typed. A lone first digit above 2 can only be an hour below ten. */
export function formatTimeTyping(text: string, forward: boolean): string {
  let digits = digitsOf(text).slice(0, 4);
  if (digits.length >= 1 && Number(digits[0]) > 2) digits = `0${digits}`.slice(0, 4);
  if (digits.length < 2) return digits;
  const hours = digits.slice(0, 2), minutes = digits.slice(2);
  // The colon appears by itself while typing on, and is not forced back while deleting.
  return minutes || forward ? `${hours}:${minutes}` : hours;
}

export function completeTime(text: string): string {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(text);
  return match ? text : '';
}

/** `DD.MM.YYYY` as far as typed. */
export function formatDateTyping(text: string, forward: boolean): string {
  const digits = digitsOf(text).slice(0, 8);
  const parts = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)];
  if (digits.length < 2) return digits;
  if (digits.length < 4) return parts[1] || forward ? `${parts[0]}.${parts[1]}` : parts[0];
  return parts[2] || forward ? `${parts[0]}.${parts[1]}.${parts[2]}` : `${parts[0]}.${parts[1]}`;
}

/** ISO date for a complete, real `DD.MM.YYYY`; empty otherwise. */
export function completeDate(text: string): string {
  const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(text);
  if (!match) return '';
  const [, day, month, year] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  const real = date.getUTCFullYear() === Number(year) && date.getUTCMonth() === Number(month) - 1 && date.getUTCDate() === Number(day);
  return real && Number(year) >= 1900 ? `${year}-${month}-${day}` : '';
}

export function europeanDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return match ? `${match[3]}.${match[2]}.${match[1]}` : '';
}

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
  value: string;
  onChange: (value: string) => void;
};

/** One typed field: `text` is what is shown, `value` the complete ISO value or ''. */
function useTyped(value: string, show: (value: string) => string, complete: (text: string) => string) {
  const [text, setText] = useState(() => show(value));
  // Follow the owner's value unless it is just what this text already means.
  useEffect(() => { setText(current => complete(current) === value ? current : show(value)); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return [text, setText] as const;
}

/** 24-hour time, typed as digits: `2030` becomes `20:30`. */
export function Time24Input({ value, onChange, ...rest }: FieldProps) {
  const uk = useIsUkrainian();
  const [text, setText] = useTyped(value, shown => shown, completeTime);
  return <input {...rest} type="text" inputMode="numeric" autoComplete="off" placeholder={uk ? 'ГГ:ХХ' : 'ЧЧ:ММ'} maxLength={5}
    pattern="([01][0-9]|2[0-3]):[0-5][0-9]" value={text}
    onChange={event => {
      const next = formatTimeTyping(event.target.value, event.target.value.length > text.length);
      setText(next);
      onChange(completeTime(next));
    }} />;
}

/** Day.month.year, typed as digits, with the device's calendar on a button. */
export function EuropeanDateInput({ value, onChange, className, ...rest }: FieldProps) {
  const uk = useIsUkrainian();
  const [text, setText] = useTyped(value, europeanDate, completeDate);
  const picker = useRef<HTMLInputElement | null>(null);
  return <span className="european-date">
    <input {...rest} className={className} type="text" inputMode="numeric" autoComplete="off" placeholder={uk ? 'ДД.ММ.РРРР' : 'ДД.ММ.ГГГГ'} maxLength={10}
      pattern="[0-9]{2}\.[0-9]{2}\.[0-9]{4}" value={text}
      onChange={event => {
        const raw = event.target.value;
        // A pasted or programmatic ISO date is taken as it is.
        const next = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? europeanDate(raw) : formatDateTyping(raw, raw.length > text.length);
        setText(next);
        onChange(completeDate(next));
      }} />
    <input ref={picker} className="european-date__native" type="date" tabIndex={-1} aria-hidden="true" value={value}
      onChange={event => { if (event.target.value) onChange(event.target.value); }} />
    <button type="button" className="european-date__button" aria-label={uk ? 'Календар / Kalender' : 'Календарь / Kalender'} title={uk ? 'Календар / Kalender' : 'Календарь / Kalender'}
      onClick={() => { const native = picker.current; if (!native) return; try { native.showPicker(); } catch { native.focus(); } }}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
    </button>
  </span>;
}
