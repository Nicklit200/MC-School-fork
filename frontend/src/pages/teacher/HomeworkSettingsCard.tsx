import { useEffect, useId, useState } from 'react';
import { api, type StudentHomeworkSettings } from '../../api/client';
import type { Language } from '../../api/types';

const promptLimit = 4000;

export function HomeworkSettingsCard({ studentId, language }: { studentId: string; language: Language }) {
  const tr = (ru: string, de: string, uk: string) => language === 'DE' ? de : language === 'UK' ? uk : ru;
  const headingId = useId();
  const descriptionId = useId();
  const [settings, setSettings] = useState<StudentHomeworkSettings | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  useEffect(() => {
    let active = true;
    api.students.getHomeworkSettings(studentId)
      .then(result => { if (active) setSettings(result); })
      .catch(() => { if (active) setLoadError(true); });
    return () => { active = false; };
  }, [studentId, loadAttempt]);

  function edit(prompt: string) {
    setSettings({ prompt });
    setSaveState('idle');
  }

  async function save() {
    if (!settings || saveState === 'saving') return;
    setSaveState('saving');
    try {
      setSettings(await api.students.updateHomeworkSettings(studentId, settings));
      setSaveState('saved');
    } catch {
      setSaveState('error');
    }
  }

  const saving = saveState === 'saving';

  return <section className="group-overview-card" style={{ marginBottom: 18 }} aria-labelledby={headingId}>
    <div className="group-overview-card__header">
      <div>
        <h2 id={headingId}>{tr('Промпт', 'Prompt', 'Промпт')}</h2>
        <p id={descriptionId} className="muted" style={{ margin: '5px 0 0' }}>
          {tr('Промпт автоматически подставляется при создании домашки для этого ученика.',
            'Der Prompt wird beim Erstellen der Hausaufgaben für dieses Kind automatisch eingefügt.',
            'Промпт автоматично підставляється під час створення домашнього завдання для цього учня.')}
        </p>
      </div>
      {settings && <button className="btn" type="button" onClick={() => void save()} disabled={saving}>
        {saving ? tr('Сохраняем…', 'Speichern…', 'Зберігаємо…') : tr('Сохранить', 'Speichern', 'Зберегти')}
      </button>}
    </div>

    {loadError ? <div className="banner banner--error" role="alert">
      {tr('Не удалось загрузить настройки домашки.', 'Die Hausaufgabeneinstellungen konnten nicht geladen werden.', 'Не вдалося завантажити налаштування домашнього завдання.')}
      {' '}<button className="btn btn--secondary" type="button" onClick={() => {
        setLoadError(false);
        setLoadAttempt(attempt => attempt + 1);
      }}>{tr('Повторить', 'Erneut versuchen', 'Повторити')}</button>
    </div> : !settings ? <p className="muted" role="status">{tr('Загрузка…', 'Laden…', 'Завантаження…')}</p> : <>
      <textarea className="input" rows={5} maxLength={promptLimit} value={settings.prompt}
        disabled={saving} aria-labelledby={headingId} aria-describedby={descriptionId}
        onChange={event => edit(event.target.value)} />
      {saveState === 'saved' && <p className="banner banner--success" role="status">
        {tr('Настройки домашки сохранены.', 'Hausaufgabeneinstellungen gespeichert.', 'Налаштування домашнього завдання збережено.')}
      </p>}
      {saveState === 'error' && <p className="banner banner--error" role="alert">
        {tr('Не удалось сохранить настройки. Попробуйте ещё раз.',
          'Die Einstellungen konnten nicht gespeichert werden. Bitte erneut versuchen.',
          'Не вдалося зберегти налаштування. Спробуйте ще раз.')}
      </p>}
    </>}
  </section>;
}
