import { useEffect, useState } from 'react';
import { morningWorkbookApi } from '../../api/morningWorkbook';

/** Teacher switch on the pupil overview: may the 09:00 job generate a personal workbook? */
export function MorningWorkbookSwitch({ studentId, language }: { studentId: string; language: 'DE' | 'RU' | 'UK' }) {
  const tr = (ru: string, de: string) => language === 'DE' ? de : ru;
  const [autoGenerate, setAutoGenerate] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    setAutoGenerate(null);
    setError(null);
    morningWorkbookApi.get(studentId)
      .then(setting => { if (live) setAutoGenerate(setting.autoGenerate); })
      .catch(() => { if (live) setError(tr('Не удалось загрузить настройку.', 'Einstellung konnte nicht geladen werden.')); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentId]);

  async function toggle() {
    if (autoGenerate === null || saving) return;
    setSaving(true);
    setError(null);
    try {
      const saved = await morningWorkbookApi.update(studentId, !autoGenerate);
      setAutoGenerate(saved.autoGenerate);
    } catch {
      setError(tr('Не удалось сохранить. Попробуйте ещё раз.', 'Speichern fehlgeschlagen. Bitte erneut versuchen.'));
    } finally {
      setSaving(false);
    }
  }

  return <section className="group-overview-card" style={{ marginBottom: 18 }} aria-label={tr('Автоматическая тетрадь', 'Automatisches Arbeitsheft')}>
    <div className="row" style={{ gap: 12, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
      <div>
        <strong>{tr('Автоматическая тетрадь в 9:00', 'Automatisches Arbeitsheft um 9:00')}</strong>
        <div className="muted" role="status" style={{ fontSize: 13 }}>
          {autoGenerate === null
            ? (error ?? tr('Загружаем…', 'Laden…'))
            : autoGenerate
              ? tr('Включена: утром сервер сам готовит персональную тетрадь, если есть план или прошлые уроки.',
                  'Aktiv: Morgens erstellt der Server das persönliche Arbeitsheft, wenn Plan oder frühere Stunden vorhanden sind.')
              : tr('Остановлена: утром тетрадь не создаётся. Кнопка «Создать сейчас» в уроке по-прежнему работает.',
                  'Gestoppt: Morgens wird kein Arbeitsheft erstellt. „Jetzt erstellen“ in der Stunde funktioniert weiterhin.')}
        </div>
      </div>
      <button type="button" className="btn" disabled={autoGenerate === null || saving}
        aria-pressed={autoGenerate === false}
        onClick={() => void toggle()}>
        {saving ? tr('Сохраняем…', 'Speichern…')
          : autoGenerate === false ? tr('Включить автогенерацию', 'Automatik einschalten')
            : tr('Остановить автогенерацию', 'Automatik stoppen')}
      </button>
    </div>
    {error && autoGenerate !== null && <div className="banner banner--error" role="alert" style={{ marginTop: 8 }}>{error}</div>}
  </section>;
}
