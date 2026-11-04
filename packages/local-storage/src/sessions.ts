export interface LocalSession {
  id: string;
  createdAt: number;
  route: string;
  files: File[];
}

const databaseName = 'kitolune-sessions';
const storeName = 'sessions';
export const SESSION_BYTES = 64 * 1024 * 1024;
export const SESSION_COUNT = 5;

export function assertLocalSession(session: LocalSession): void {
  if (
    !session.id ||
    session.id.length > 100 ||
    !Number.isFinite(session.createdAt) ||
    !/^\/[a-z0-9-/]*$/.test(session.route)
  )
    throw new Error('This session is invalid.');
  if (
    !session.files.length ||
    session.files.length > 20 ||
    session.files.some(
      (file) =>
        !(file instanceof Blob) ||
        !file.size ||
        file.size > 32 * 1024 * 1024 ||
        typeof file.name !== 'string',
    )
  )
    throw new Error('This session contains unsupported files.');
  if (session.files.reduce((size, file) => size + file.size, 0) > SESSION_BYTES)
    throw new Error('A saved session can contain up to 64 MiB.');
}

function openSessions(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName, { keyPath: 'id' });
    request.onerror = () =>
      reject(new Error('Browser storage is unavailable. Your files are still open.'));
    request.onblocked = () => reject(new Error('Close other Kitolune tabs and try again.'));
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
  });
}

export async function readLocalSessions(): Promise<LocalSession[]> {
  const database = await openSessions();
  try {
    return await new Promise((resolve, reject) => {
      const request = database.transaction(storeName).objectStore(storeName).getAll();
      request.onsuccess = () => {
        try {
          const sessions = request.result as LocalSession[];
          sessions.forEach(assertLocalSession);
          resolve(sessions.sort((a, b) => b.createdAt - a.createdAt));
        } catch {
          reject(
            new Error('Saved session data could not be read. Clear saved sessions to start again.'),
          );
        }
      };
      request.onerror = () => reject(new Error('Saved sessions could not be read.'));
    });
  } finally {
    database.close();
  }
}

export async function saveLocalSession(session: LocalSession): Promise<void> {
  assertLocalSession(session);
  const database = await openSessions();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      let message = 'Browser storage is full or unavailable. Nothing was saved.';
      const request = store.getAll();
      request.onsuccess = () => {
        try {
          const others = (request.result as LocalSession[]).filter(
            (item) => item.id !== session.id,
          );
          others.forEach(assertLocalSession);
          const bytes = [...others, session].reduce(
            (total, item) => total + item.files.reduce((size, file) => size + file.size, 0),
            0,
          );
          if (others.length >= SESSION_COUNT || bytes > SESSION_BYTES) {
            message =
              'Saved sessions are full (5 sessions / 64 MiB). Delete a saved session first.';
            transaction.abort();
          } else store.put(session);
        } catch {
          transaction.abort();
        }
      };
      transaction.oncomplete = () => resolve();
      transaction.onabort = transaction.onerror = () => reject(new Error(message));
    });
  } finally {
    database.close();
  }
}

export async function deleteLocalSession(id?: string): Promise<void> {
  const database = await openSessions();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      if (id) store.delete(id);
      else store.clear();
      transaction.oncomplete = () => resolve();
      transaction.onabort = transaction.onerror = () =>
        reject(new Error('The saved session could not be deleted.'));
    });
  } finally {
    database.close();
  }
}
