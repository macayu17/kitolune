export const PREFERENCE_DB = 'kitolune';
export const PREFERENCE_STORE = 'preferences';
export const PREFERENCE_KEY = 'settings';

export interface Preferences {
  version: 1;
  theme: 'system' | 'light' | 'dark';
}

export const DEFAULT_PREFERENCES: Preferences = { version: 1, theme: 'system' };

export function normalizePreferences(value: unknown): Preferences {
  if (typeof value !== 'object' || value === null) return DEFAULT_PREFERENCES;
  const record = value as Record<string, unknown>;
  const theme = record.theme;
  if (record.version !== 1) return DEFAULT_PREFERENCES;
  if (theme !== 'system' && theme !== 'light' && theme !== 'dark') return DEFAULT_PREFERENCES;
  return { version: 1, theme };
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed.'));
  });
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(PREFERENCE_DB, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(PREFERENCE_STORE)) {
        database.createObjectStore(PREFERENCE_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB could not be opened.'));
  });
}

export async function readPreferences(): Promise<Preferences> {
  const database = await openDatabase();
  try {
    const stored = await requestToPromise(
      database
        .transaction(PREFERENCE_STORE, 'readonly')
        .objectStore(PREFERENCE_STORE)
        .get(PREFERENCE_KEY),
    );
    return normalizePreferences(stored);
  } finally {
    database.close();
  }
}

export async function writePreferences(preferences: Preferences): Promise<void> {
  const safe = normalizePreferences(preferences);
  const database = await openDatabase();
  try {
    await requestToPromise(
      database
        .transaction(PREFERENCE_STORE, 'readwrite')
        .objectStore(PREFERENCE_STORE)
        .put(safe, PREFERENCE_KEY),
    );
  } finally {
    database.close();
  }
}

export async function clearPreferences(): Promise<void> {
  const database = await openDatabase();
  try {
    await requestToPromise(
      database.transaction(PREFERENCE_STORE, 'readwrite').objectStore(PREFERENCE_STORE).clear(),
    );
  } finally {
    database.close();
  }
}
