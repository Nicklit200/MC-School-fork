/** Whether the interface language saved by I18nProvider is Ukrainian. For code outside React components. */
export function savedUiIsUkrainian(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem('language') === 'UK';
  } catch {
    return false;
  }
}
