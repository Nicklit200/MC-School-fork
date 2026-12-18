import { PageSkeleton } from './Skeleton';
import { Component, type ReactNode } from 'react';

function isGerman() {
  try { return localStorage.getItem('language') === 'DE'; } catch { return false; }
}

function isUkrainian() {
  try { return localStorage.getItem('language') === 'UK'; } catch { return false; }
}

export function PageLoading() {
  return <PageSkeleton label={isGerman() ? 'Seite wird geladen…' : isUkrainian() ? 'Завантажуємо сторінку…' : 'Загружаем страницу…'} />;
}

export class RouteErrorBoundary extends Component<{ routeKey: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidUpdate(previous: Readonly<{ routeKey: string; children: ReactNode }>) {
    if (this.state.failed && previous.routeKey !== this.props.routeKey) this.setState({ failed: false });
  }
  render() {
    if (!this.state.failed) return this.props.children;
    const de = isGerman();
    const uk = isUkrainian();
    return <main data-mindcrafti-state="error" className="panel" role="alert" style={{ maxWidth: 560, margin: '48px auto', padding: 24 }}>
      <h1>{de ? 'Seite konnte nicht geöffnet werden' : uk ? 'Не вдалося відкрити сторінку' : 'Не удалось открыть страницу'}</h1>
      <p>{de ? 'Bitte lade die Seite erneut. Deine Anmeldung bleibt erhalten.' : uk ? 'Оновіть сторінку та спробуйте знову. Вхід в акаунт збережеться.' : 'Обновите страницу и попробуйте снова. Вход в аккаунт сохранится.'}</p>
      <button className="btn" type="button" onClick={() => window.location.reload()}>
        {de ? 'Seite neu laden' : uk ? 'Оновити сторінку' : 'Обновить страницу'}
      </button>
    </main>;
  }
}
