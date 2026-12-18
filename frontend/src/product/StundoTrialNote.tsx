import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useI18n } from '../i18n/I18nContext';
import './stundo-trial-note.css';

/** Stundo: one line above the cabinet that says how much of the free month is left. */
export function StundoTrialNote() {
  const { language } = useI18n();
  const [trial, setTrial] = useState<{ daysLeft: number; expired: boolean } | null>(null);
  useEffect(() => {
    let live = true;
    api.auth.trial().then(status => { if (live && status) setTrial(status); }).catch(() => undefined);
    return () => { live = false; };
  }, []);
  if (!trial) return null;
  const tr = (ru: string, de: string, uk: string) => (language === 'DE' ? de : language === 'UK' ? uk : ru);
  return <p className="stundo-trial-note" data-expired={trial.expired || undefined} role="status">
    {trial.expired
      ? tr('Бесплатный месяц закончился. Оплата подписки появится здесь в ближайшее время.',
        'Der kostenlose Monat ist vorbei. Die Bezahlung des Abos erscheint hier in Kürze.',
        'Безкоштовний місяць закінчився. Оплата підписки з\'явиться тут найближчим часом.')
      : tr(`Бесплатный месяц: осталось дней: ${trial.daysLeft}`,
        `Kostenloser Monat: noch ${trial.daysLeft} ${trial.daysLeft === 1 ? 'Tag' : 'Tage'}`,
        `Безкоштовний місяць: залишилося днів: ${trial.daysLeft}`)}
  </p>;
}
