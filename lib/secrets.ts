import type { ApiKeys } from './storage';

// API keys live in the extension origin's IndexedDB. Content scripts use the page's origin, so they
// can't reach it in any browser — unlike storage.local, which Firefox can't restrict.
const DB_NAME = 'yori-secrets';
const STORE_NAME = 'secrets';
const API_KEYS_RECORD = 'apiKeys';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  dbPromise.catch(() => {
    dbPromise = null;
  });
  return dbPromise;
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, mode);
    const request = action(transaction.objectStore(STORE_NAME));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

export async function readApiKeys(): Promise<ApiKeys> {
  const keys = await run<ApiKeys | undefined>('readonly', (store) => store.get(API_KEYS_RECORD));
  return keys ?? {};
}

export async function writeApiKeys(keys: ApiKeys): Promise<void> {
  await run('readwrite', (store) => store.put(keys, API_KEYS_RECORD));
}
