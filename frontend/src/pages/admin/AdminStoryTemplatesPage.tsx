import { useEffect, useState } from 'react';
import { storyTemplatesApi, type StoryTemplateInfo } from '../../api/storyTemplates';
import { AdminMindcraftiStudioPage } from './AdminMindcraftiStudioPage';
import { useI18n } from '../../i18n/I18nContext';

function useIsUkrainian() { try { return useI18n().language === 'UK'; } catch { return false; } }

export function AdminStoryTemplatesPage() {
  const uk = useIsUkrainian();
  const [info, setInfo] = useState<StoryTemplateInfo | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    storyTemplatesApi.get().then(setInfo).catch((e: unknown) =>
      setError(e instanceof Error ? e.message : (uk ? 'Не вдалося отримати шаблон' : 'Не удалось получить шаблон')))
      .finally(() => setLoading(false));
  }, []);

  async function save() {
    if (!file) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const next = await storyTemplatesApi.upload(file);
      setInfo(next);
      setFile(null);
      setNotice(uk ? 'Новий майстер-шаблон збережено. ChatGPT отримає його через Mindcrafti-конектор.' : 'Новый мастер-шаблон сохранён. ChatGPT получит его через Mindcrafti-коннектор.');
    } catch (e) {
      setError(e instanceof Error ? e.message : (uk ? 'Помилка завантаження шаблону' : 'Ошибка загрузки шаблона'));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="panel">{uk ? 'Завантажуємо шаблони Stories...' : 'Загружаем шаблоны Stories...'}</div>;

  return (
    <div className="stack" style={{ width: '100%', maxWidth: 'none' }}>
      <div>
        <h1 style={{ marginBottom: 0, fontSize: 20 }}>{uk ? 'Шаблони Instagram Stories' : 'Шаблоны Instagram Stories'}</h1>
      </div>
      {error && <div className="banner banner--error">{error}</div>}
      {notice && <div className="banner banner--success">{notice}</div>}
      <AdminMindcraftiStudioPage />
      <details className="stories-master-settings">
      <summary>{uk ? 'PPTX-майстер і правила оформлення' : 'PPTX-мастер и правила оформления'}</summary>
      <div className="panel stack">
        <h2 style={{ margin: 0 }}>{uk ? 'Головний майстер-файл' : 'Главный мастер-файл'}</h2>
        <div><strong>{uk ? 'Стан:' : 'Состояние:'}</strong> {info?.configured ? (uk ? 'Завантажено' : 'Загружен') : (uk ? 'Ще не завантажено' : 'Ещё не загружен')}</div>
        {info?.configured && <>
          <div><strong>Файл:</strong> {info.filename}</div>
          <div><strong>{uk ? 'Версія:' : 'Версия:'}</strong> {info.version}</div>
          <div><strong>{uk ? 'Розмір:' : 'Размер:'}</strong> {Math.round(info.sizeBytes / 1024)} КБ</div>
          <div><strong>SHA-256:</strong> <code style={{ overflowWrap: 'anywhere' }}>{info.sha256}</code></div>
          {info.updatedAt && <div className="muted">{uk ? 'Оновлено:' : 'Обновлён:'} {new Date(info.updatedAt).toLocaleString(uk ? 'uk-UA' : 'ru-RU')}</div>}
          <button className="btn btn--secondary" type="button" style={{ alignSelf: 'flex-start' }}
            onClick={() => void storyTemplatesApi.download().catch((e: unknown) =>
              setError(e instanceof Error ? e.message : (uk ? 'Не вдалося завантажити PPTX' : 'Не удалось скачать PPTX')))}>
            {uk ? 'Завантажити поточний майстер' : 'Скачать текущий мастер'}
          </button>
        </>}
        <div className="muted">{uk ? 'PPTX має містити рівно 3 редаговані слайди. Перша Story із затвердженим фото, друга з висновками, третя з порадами. Фон, фото, логотип і декоративні елементи не змінюються.' : 'PPTX должен содержать ровно 3 редактируемых слайда. Первая Story с утверждённым фото, вторая с выводами, третья с советами. Фон, фото, логотип и декоративные элементы не меняются.'}</div>
        <label htmlFor="story-master-file"><strong>{info?.configured ? (uk ? 'Замінити майстер-файл' : 'Заменить мастер-файл') : (uk ? 'Завантажити майстер-файл' : 'Загрузить мастер-файл')}</strong></label>
        <input id="story-master-file" className="input" type="file" accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
          onChange={e => { setFile(e.target.files?.[0] ?? null); setNotice(''); }} />
        <button className="btn" type="button" disabled={saving || !file} onClick={() => void save()} style={{ alignSelf: 'flex-start' }}>
          {saving ? (uk ? 'Зберігаємо...' : 'Сохраняем...') : (uk ? 'Затвердити новий майстер' : 'Утвердить новый мастер')}
        </button>
        {info?.configured && <div className="muted">{uk ? 'Заміна оновлює майстер для всіх майбутніх генерацій. Збережи попередній PPTX локально перед заміною, якщо потрібна резервна копія.' : 'Замена обновляет мастер для всех будущих генераций. Сохрани предыдущий PPTX локально перед заменой, если нужна резервная копия.'}</div>}
      </div>
      <div className="panel stack">
        <h2 style={{ margin: 0 }}>{uk ? 'Фіксовані параметри' : 'Фиксированные параметры'}</h2>
        <div>Instagram Stories: 1080 x 1920 px, формат 9:16.</div>
        <div>{uk ? 'Сувора безпечна зона: 250 px зверху, 350 px знизу, 70 px зліва та справа.' : 'Строгая безопасная зона: 250 px сверху, 350 px снизу, 70 px слева и справа.'}</div>
        <div>{uk ? 'Жодних довгих тире. Жодної кнопки пробного уроку. Не змінювати фотографію, логотип або оформлення.' : 'Никаких длинных тире. Никакой кнопки пробного урока. Не менять фотографию, логотип или оформление.'}</div>
        <p className="muted" style={{ marginBottom: 0 }}>{uk ? 'Через конектор ChatGPT читає поточну версію та завантажує вихідний PPTX частинами. Тому попередні копії з діалогів більше не слід використовувати як майстер.' : 'Через коннектор ChatGPT читает текущую версию и скачивает исходный PPTX по частям. Поэтому предыдущие копии из диалогов больше не должны использоваться как мастер.'}</p>
      </div>
      </details>
    </div>
  );
}
