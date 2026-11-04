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

interface StoredSession extends Omit<LocalSession, 'files'> {
  encoding: 'bytes-v1';
  files: { name: string; type: string; lastModified: number; bytes: ArrayBuffer }[];
}

export async function serializeLocalSession(session: LocalSession): Promise<StoredSession> {
  assertLocalSession(session);
  const files: StoredSession['files'] = [];
  // WebKit on Windows cannot persist Blob/File records, but supports ArrayBuffers.
  for (const file of session.files)
    files.push({
      name: file.name,
      type: file.type,
      lastModified: file.lastModified,
      bytes: await file.arrayBuffer(),
    });
  return {
    id: session.id,
    createdAt: session.createdAt,
    route: session.route,
    encoding: 'bytes-v1',
    files,
  };
}

export function restoreLocalSession(value: LocalSession | StoredSession): LocalSession {
  if ('encoding' in value) {
    if (
      value.encoding !== 'bytes-v1' ||
      !Array.isArray(value.files) ||
      !value.files.length ||
      value.files.length > 20
    )
      throw new Error('This saved session has an unsupported format.');
    let total = 0;
    for (const file of value.files) {
      if (
        !file ||
        !(file.bytes instanceof ArrayBuffer) ||
        !file.bytes.byteLength ||
        file.bytes.byteLength > 32 * 1024 * 1024 ||
        typeof file.name !== 'string' ||
        typeof file.type !== 'string' ||
        !Number.isFinite(file.lastModified)
      )
        throw new Error('This saved session contains an invalid file.');
      total += file.bytes.byteLength;
    }
    if (total > SESSION_BYTES) throw new Error('A saved session can contain up to 64 MiB.');
    const session: LocalSession = {
      id: value.id,
      createdAt: value.createdAt,
      route: value.route,
      files: value.files.map(
        (file) =>
          new File([file.bytes], file.name, { type: file.type, lastModified: file.lastModified }),
      ),
    };
    assertLocalSession(session);
    return session;
  }
  assertLocalSession(value);
  return value;
}

export function assertLocalSession(session: LocalSession): void {
  if (
    typeof session.id !== 'string' ||
    !session.id ||
    session.id.length > 100 ||
    !Number.isFinite(session.createdAt) ||
    typeof session.route !== 'string' ||
    !/^\/[a-z0-9-/]*$/.test(session.route)
  )
    throw new Error('This session is invalid.');
  if (
    !Array.isArray(session.files) ||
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
          const sessions = (request.result as (LocalSession | StoredSession)[]).map(
            restoreLocalSession,
          );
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
  const stored = await serializeLocalSession(session);
  const database = await openSessions();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      let message = 'Browser storage is full or unavailable. Nothing was saved.';
      const request = store.getAll();
      request.onsuccess = () => {
        try {
          const others = (request.result as (LocalSession | StoredSession)[])
            .map(restoreLocalSession)
            .filter((item) => item.id !== session.id);
          const bytes = [...others, session].reduce(
            (total, item) => total + item.files.reduce((size, file) => size + file.size, 0),
            0,
          );
          if (others.length >= SESSION_COUNT || bytes > SESSION_BYTES) {
            message =
              'Saved sessions are full (5 sessions / 64 MiB). Delete a saved session first.';
            transaction.abort();
          } else store.put(stored);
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
