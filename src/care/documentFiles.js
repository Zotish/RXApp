/* Photos and files attached to health documents. They stay on this device, in the browser's own
   database (IndexedDB): they are far too large for the small store the rest of the care data lives in.
   One entry per document, under the document's id. */

const DB_NAME = 'veda-documents';
const STORE = 'files';
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export const filesSupported = () => typeof indexedDB !== 'undefined';

function withStore(mode, run) {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open(DB_NAME, 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore(STORE);
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const db = opening.result;
      const tx = db.transaction(STORE, mode);
      const request = run(tx.objectStore(STORE));
      tx.oncomplete = () => { db.close(); resolve(request?.result); };
      tx.onerror = () => { db.close(); reject(tx.error); };
      tx.onabort = tx.onerror;
    };
  });
}

export const saveFile = (id, blob) => withStore('readwrite', (store) => store.put(blob, id));
/** The photo or file as a Blob, or undefined when this device no longer has it. */
export const readFile = (id) => withStore('readonly', (store) => store.get(id));
/** Never fails: a file that cannot be removed now is only wasted space. */
export function removeFiles(ids) {
  if (!ids.length || !filesSupported()) return Promise.resolve();
  return withStore('readwrite', (store) => { ids.forEach((id) => store.delete(id)); }).catch(() => {});
}
