import { useEffect, useState } from 'react';
import { promptSettingsApi } from '../../api/promptSettings';
import { brandGuideApi } from '../../api/brandGuide';
import { useI18n } from '../../i18n/I18nContext';

export function AdminPromptSettingsPage() {
  const { language } = useI18n();
  const uk = language === 'UK';
  const [groupPrompt, setGroupPrompt] = useState('');
  const [individualPrompt, setIndividualPrompt] = useState('');
  const [diagnosticPrompt, setDiagnosticPrompt] = useState('');
  const [errorCorrectionPrompt, setErrorCorrectionPrompt] = useState('');
  const [workbookPrompt, setWorkbookPrompt] = useState('');
  const [homeworkPrompt, setHomeworkPrompt] = useState('');
  const [brandGuideText, setBrandGuideText] = useState('');
  const [brandGuideFilename, setBrandGuideFilename] = useState<string | null>(null);
  const [brandGuideHasPdf, setBrandGuideHasPdf] = useState(false);
  const [brandGuideUpdatedAt, setBrandGuideUpdatedAt] = useState<string | null>(null);
  const [brandGuideFile, setBrandGuideFile] = useState<File | null>(null);
  const [brandGuideSaving, setBrandGuideSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([promptSettingsApi.get(), brandGuideApi.get()])
      .then(([settings, brandGuide]) => {
        setGroupPrompt(settings.groupLessonPrompt);
        setIndividualPrompt(settings.individualLessonPrompt);
        setDiagnosticPrompt(settings.diagnosticLessonPrompt);
        setErrorCorrectionPrompt(settings.errorCorrectionPrompt ?? '');
        setWorkbookPrompt(settings.workbookPrompt ?? '');
        setHomeworkPrompt(settings.homeworkPrompt ?? '');
        setBrandGuideText(brandGuide.guideText ?? '');
        setBrandGuideFilename(brandGuide.filename);
        setBrandGuideHasPdf(brandGuide.hasPdf);
        setBrandGuideUpdatedAt(brandGuide.updatedAt);
      })
      .catch((e) => setError(e instanceof Error ? e.message : (uk ? 'Не вдалося завантажити промти та Brand Guide' : 'Не удалось загрузить промты и Brand Guide')))
      .finally(() => setLoading(false));
  }, []);

  async function save() {
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const settings = await promptSettingsApi.update(
        groupPrompt,
        individualPrompt,
        diagnosticPrompt,
        errorCorrectionPrompt,
        workbookPrompt,
        homeworkPrompt,
      );
      setGroupPrompt(settings.groupLessonPrompt);
      setIndividualPrompt(settings.individualLessonPrompt);
      setDiagnosticPrompt(settings.diagnosticLessonPrompt);
      setErrorCorrectionPrompt(settings.errorCorrectionPrompt ?? '');
      setWorkbookPrompt(settings.workbookPrompt ?? '');
      setHomeworkPrompt(settings.homeworkPrompt ?? '');
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : (uk ? 'Не вдалося зберегти промти' : 'Не удалось сохранить промты'));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="panel">{uk ? 'Завантажуємо налаштування…' : 'Загружаем настройки…'}</div>;

  return (
    <div className="stack" style={{ maxWidth: 980 }}>
      <div>
        <h1 style={{ marginBottom: 8 }}>{uk ? 'Промти школи' : 'Промты школы'}</h1>
        <p className="muted" style={{ marginTop: 0 }}>
          {uk
            ? 'Ці інструкції задає адміністратор. Вчителі можуть використовувати актуальні версії в ChatGPT, але не можуть їх змінювати.'
            : 'Эти инструкции задаёт администратор. Учителя могут использовать актуальные версии в ChatGPT, но не могут их изменять.'}
        </p>
      </div>

      {error && <div className="banner banner--error">{error}</div>}
      {saved && <div className="banner banner--success">{uk ? 'Промти збережено. Нова версія одразу доступна вчителям.' : 'Промты сохранены. Новая версия сразу доступна учителям.'}</div>}

      <div className="panel stack">
        <div>
          <h2 style={{ margin: 0 }}>{uk ? 'Групові уроки' : 'Групповые уроки'}</h2>
          <p className="muted">{uk ? 'Промт для логіки та змісту групового уроку. Workbook і домашнє завдання налаштовуються окремо нижче.' : 'Промт для логики и содержания группового урока. Workbook и домашняя работа настраиваются отдельно ниже.'}</p>
        </div>
        <textarea
          className="input"
          value={groupPrompt}
          maxLength={30000}
          onChange={(event) => { setGroupPrompt(event.target.value); setSaved(false); }}
          placeholder={uk ? 'Вставте промт для групових уроків…' : 'Вставьте промт для групповых уроков…'}
          style={{ minHeight: 280, resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.5 }}
        />
        <div className="muted">{groupPrompt.length.toLocaleString()} / 30 000 {uk ? 'символів' : 'символов'}</div>
      </div>

      <div className="panel stack">
        <div>
          <h2 style={{ margin: 0 }}>{uk ? 'Індивідуальні уроки' : 'Индивидуальные уроки'}</h2>
          <p className="muted">{uk ? 'Промт для логіки та змісту індивідуального уроку. Workbook і домашнє завдання налаштовуються окремо нижче.' : 'Промт для логики и содержания индивидуального урока. Workbook и домашняя работа настраиваются отдельно ниже.'}</p>
        </div>
        <textarea
          className="input"
          value={individualPrompt}
          maxLength={30000}
          onChange={(event) => { setIndividualPrompt(event.target.value); setSaved(false); }}
          placeholder={uk ? 'Вставте промт для індивідуальних уроків…' : 'Вставьте промт для индивидуальных уроков…'}
          style={{ minHeight: 280, resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.5 }}
        />
        <div className="muted">{individualPrompt.length.toLocaleString()} / 30 000 {uk ? 'символів' : 'символов'}</div>
      </div>

      <div className="panel stack">
        <div>
          <h2 style={{ margin: 0 }}>{uk ? 'Робочий зошит / Workbook' : 'Рабочая тетрадь / Workbook'}</h2>
          <p className="muted">
            {uk
            ? 'Окремий промт лише для створення учнівського робочого зошита уроку та відповідей для вчителя. Домашнє завдання сюди не входить.'
            : 'Отдельный промт только для создания ученической рабочей тетради урока и ответов преподавателю. Домашка сюда не входит.'}
          </p>
        </div>
        <textarea
          className="input"
          value={workbookPrompt}
          maxLength={30000}
          onChange={(event) => { setWorkbookPrompt(event.target.value); setSaved(false); }}
          placeholder={uk ? 'Вставте промт для створення робочого зошита…' : 'Вставьте промт для создания рабочей тетради…'}
          style={{ minHeight: 320, resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.5 }}
        />
        <div className="muted">{workbookPrompt.length.toLocaleString()} / 30 000 {uk ? 'символів' : 'символов'}</div>
      </div>

      <div className="panel stack">
        <div>
          <h2 style={{ margin: 0 }}>{uk ? 'Домашнє завдання' : 'Домашняя работа'}</h2>
          <p className="muted">
            {uk
            ? 'Окремий промт лише для створення домашніх завдань. Робочий зошит уроку сюди не входить.'
            : 'Отдельный промт только для создания домашних заданий. Рабочая тетрадь урока сюда не входит.'}
          </p>
        </div>
        <textarea
          className="input"
          value={homeworkPrompt}
          maxLength={30000}
          onChange={(event) => { setHomeworkPrompt(event.target.value); setSaved(false); }}
          placeholder={uk ? 'Вставте промт для створення домашнього завдання…' : 'Вставьте промт для создания домашней работы…'}
          style={{ minHeight: 320, resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.5 }}
        />
        <div className="muted">{homeworkPrompt.length.toLocaleString()} / 30 000 {uk ? 'символів' : 'символов'}</div>
      </div>

      <div className="panel stack">
        <div>
          <h2 style={{ margin: 0 }}>{uk ? 'Діагностика' : 'Диагностика'}</h2>
          <p className="muted">{uk ? 'Головний промт для пробних діагностичних уроків і перевірки рівня учня.' : 'Главный промт для пробных диагностических уроков и проверки уровня ученика.'}</p>
        </div>
        <textarea
          className="input"
          value={diagnosticPrompt}
          maxLength={30000}
          onChange={(event) => { setDiagnosticPrompt(event.target.value); setSaved(false); }}
          placeholder={uk ? 'Вставте промт для діагностики…' : 'Вставьте промт для диагностики…'}
          style={{ minHeight: 280, resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.5 }}
        />
        <div className="muted">{diagnosticPrompt.length.toLocaleString()} / 30 000 {uk ? 'символів' : 'символов'}</div>
      </div>

      <div className="panel stack">
        <div>
          <h2 style={{ margin: 0 }}>{uk ? 'Робота над помилками' : 'Работа над ошибками'}</h2>
          <p className="muted">
            {uk
            ? 'Промт для персонального PDF з реальними фрагментами виконаної роботи учня, поясненням помилки та тренуванням.'
            : 'Промт для персонального PDF с реальными фрагментами выполненной работы ученика, объяснением ошибки и тренировкой.'}
          </p>
        </div>
        <textarea
          className="input"
          value={errorCorrectionPrompt}
          maxLength={30000}
          onChange={(event) => { setErrorCorrectionPrompt(event.target.value); setSaved(false); }}
          placeholder={uk ? 'Вставте промт для роботи над помилками…' : 'Вставьте промт для работы над ошибками…'}
          style={{ minHeight: 360, resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.5 }}
        />
        <div className="muted">{errorCorrectionPrompt.length.toLocaleString()} / 30 000 {uk ? 'символів' : 'символов'}</div>
      </div>


      <div className="panel stack">
        <div>
          <h2 style={{ margin: 0 }}>Brand Guide</h2>
          <p className="muted" style={{ marginBottom: 0 }}>
            {uk
              ? 'Головний візуальний стандарт Mindcrafti. Конектор ChatGPT отримує звідси актуальну версію перед створенням PDF, домашніх завдань, діагностик, звітів, презентацій та інших фірмових матеріалів.'
              : <>Главный визуальный стандарт Mindcrafti. Коннектор ChatGPT получает отсюда актуальную версию перед созданием PDF,
            домашних заданий, диагностик, отчётов, презентаций и других фирменных материалов.</>}
          </p>
        </div>

        <textarea
          className="input"
          value={brandGuideText}
          maxLength={30000}
          onChange={(event) => { setBrandGuideText(event.target.value); setSaved(false); }}
          placeholder={uk ? 'Правила Brand Guide…' : 'Правила Brand Guide…'}
          style={{ minHeight: 300, resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.5 }}
        />
        <div className="muted">{brandGuideText.length.toLocaleString()} / 30 000 {uk ? 'символів' : 'символов'}</div>

        <div className="stack" style={{ gap: 8 }}>
          <div>
            <strong>PDF:</strong>{' '}
            {brandGuideHasPdf
              ? (brandGuideFilename ?? 'Mindcrafti Brand Guide')
              : (uk ? 'ще не завантажено' : 'ещё не загружен')}
          </div>
          {brandGuideUpdatedAt && (
            <div className="muted">
              {uk ? 'Оновлено: ' : 'Обновлено: '}{new Date(brandGuideUpdatedAt).toLocaleString()}
            </div>
          )}
          <input
            className="input"
            type="file"
            accept="application/pdf,.pdf"
            onChange={(event) => {
              setBrandGuideFile(event.target.files?.[0] ?? null);
              setSaved(false);
            }}
          />
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {brandGuideHasPdf && (
              <button
                className="btn btn--secondary"
                type="button"
                onClick={() => void brandGuideApi.openPdf().catch((e) => setError(e instanceof Error ? e.message : (uk ? 'Не вдалося відкрити Brand Guide' : 'Не удалось открыть Brand Guide')))}
              >
                {uk ? 'Відкрити поточний PDF' : 'Открыть текущий PDF'}
              </button>
            )}
            <button
              className="btn"
              type="button"
              disabled={brandGuideSaving}
              onClick={() => {
                setBrandGuideSaving(true);
                setSaved(false);
                setError(null);
                const action = brandGuideFile
                  ? brandGuideApi.uploadPdf(brandGuideFile, brandGuideText)
                  : brandGuideApi.updateText(brandGuideText);
                void action
                  .then((brandGuide) => {
                    setBrandGuideText(brandGuide.guideText ?? '');
                    setBrandGuideFilename(brandGuide.filename);
                    setBrandGuideHasPdf(brandGuide.hasPdf);
                    setBrandGuideUpdatedAt(brandGuide.updatedAt);
                    setBrandGuideFile(null);
                    setSaved(true);
                  })
                  .catch((e) => setError(e instanceof Error ? e.message : (uk ? 'Не вдалося зберегти Brand Guide' : 'Не удалось сохранить Brand Guide')))
                  .finally(() => setBrandGuideSaving(false));
              }}
            >
              {brandGuideSaving ? (uk ? 'Зберігаємо Brand Guide…' : 'Сохраняем Brand Guide…') : (brandGuideFile ? (uk ? 'Зберегти текст і завантажити PDF' : 'Сохранить текст и загрузить PDF') : (uk ? 'Зберегти Brand Guide' : 'Сохранить Brand Guide'))}
            </button>
          </div>
        </div>
      </div>

      <button className="btn" type="button" disabled={saving} onClick={() => void save()} style={{ alignSelf: 'flex-start' }}>
        {saving ? (uk ? 'Зберігаємо…' : 'Сохраняем…') : (uk ? 'Зберегти промти' : 'Сохранить промты')}
      </button>
    </div>
  );
}
