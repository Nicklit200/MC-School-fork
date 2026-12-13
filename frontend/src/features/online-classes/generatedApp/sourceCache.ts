import { kolinApi } from '../../../api/kolin';
import { parseSource, type AppSource } from './protocol';

/** A version's source never changes, so one successful read per page session is enough. */
const cache = new Map<string, Promise<AppSource>>();

export function loadAppSource(classId: string, versionId: string): Promise<AppSource> {
  const key = classId + ':' + versionId;
  let entry = cache.get(key);
  if (!entry) {
    entry = kolinApi.appSource(classId, versionId).then(value => {
      const source = parseSource(value);
      if (!source || source.versionId !== versionId) throw new Error('Invalid app source');
      return source;
    });
    cache.set(key, entry);
    entry.catch(() => { if (cache.get(key) === entry) cache.delete(key); });
  }
  return entry;
}
/** Test seam: lets fixtures run apps without a server. */
export function primeAppSource(classId: string, source: AppSource) { cache.set(classId + ':' + source.versionId, Promise.resolve(source)); }
