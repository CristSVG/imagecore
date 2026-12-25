import { readLook, type Look } from '../document/look';
import type { Doc } from '../document/document';
import type { Lut } from '../effects/lut';

/** What the user keeps, in this browser only. */
export type SavedLook = { id: string; saved: number; look: Look };
export type SavedPicture = { id: string; name: string; blob: Blob };
/** The photo being edited and the edit itself, stored apart so an edit does not rewrite the photo. */
export type SavedPhoto = { id: 'photo'; token: string; name: string; blob: Blob };
export type SavedEdit = { id: 'edit'; token: string; doc: Doc };
type Stores = { looks: SavedLook; luts: Lut; pictures: SavedPicture; session: SavedPhoto | SavedEdit };

const STORES = ['looks', 'luts', 'pictures', 'session'];
export class BlockedError extends Error {}

let opening: Promise<IDBDatabase> | null = null;
const open = () => (opening ??= new Promise<IDBDatabase>((done, fail) => {
  const request = indexedDB.open('imagecore', 2);
  request.onupgradeneeded = () => {
    for (const name of STORES) if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name, { keyPath: 'id' });
  };
  request.onsuccess = () => {
    // Lets a newer version in another tab upgrade the storage.
    request.result.onversionchange = () => { request.result.close(); opening = null; };
    done(request.result);
  };
  request.onerror = () => { opening = null; fail(request.error); };
  request.onblocked = () => { opening = null; fail(new BlockedError()); };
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
export const clear = (store: keyof Stores) => run(store, 'readwrite', (s) => s.clear());

/** Fills in settings that did not exist when a look was kept. */
export const refreshed = <T extends Pick<Look, 'layers'>>(look: T): Look => readLook({ app: 'imagecore', version: 1, ...look });
