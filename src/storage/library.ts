import type { Look } from '../document/look';
import type { Lut } from '../effects/lut';

/** What the user keeps, in this browser only. */
export type SavedLook = { id: string; saved: number; look: Look };
type Stores = { looks: SavedLook; luts: Lut };

let opening: Promise<IDBDatabase> | null = null;
const open = () => (opening ??= new Promise<IDBDatabase>((done, fail) => {
  const request = indexedDB.open('imagecore', 1);
  request.onupgradeneeded = () => {
    request.result.createObjectStore('looks', { keyPath: 'id' });
    request.result.createObjectStore('luts', { keyPath: 'id' });
  };
  request.onsuccess = () => done(request.result);
  request.onerror = () => { opening = null; fail(request.error); };
}));

async function run<T>(store: keyof Stores, mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const transaction = (await open()).transaction(store, mode);
  const request = work(transaction.objectStore(store));
  return new Promise((done, fail) => {
    transaction.oncomplete = () => done(request.result);
    transaction.onerror = transaction.onabort = () => fail(transaction.error);
  });
}

export const loadAll = <S extends keyof Stores>(store: S) => run<Stores[S][]>(store, 'readonly', (s) => s.getAll());
export const keep = <S extends keyof Stores>(store: S, item: Stores[S]) => run(store, 'readwrite', (s) => s.put(item));
export const discard = (store: keyof Stores, id: string) => run(store, 'readwrite', (s) => s.delete(id));
