const dbName = 'local-utils-sign';
const storeName = 'signatures';

type StoredSignature = {
  id: string;
  png: ArrayBuffer;
};

function openDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(dbName, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(storeName)) db.createObjectStore(storeName, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('打不开签名库'));
  });
}

function requestOf<T>(db: IDBDatabase, mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const request = run(tx.objectStore(storeName));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('签名库读写失败'));
    tx.oncomplete = () => db.close();
    tx.onerror = () => reject(tx.error ?? new Error('签名库读写失败'));
  });
}

export async function loadSignatures() {
  const db = await openDb();
  const rows = await requestOf<StoredSignature[]>(db, 'readonly', (store) => store.getAll());
  return rows.map((row) => ({ id: row.id, png: new Uint8Array(row.png) }));
}

export async function saveSignature(id: string, png: Uint8Array) {
  const db = await openDb();
  const copy = png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength);
  await requestOf(db, 'readwrite', (store) => store.put({ id, png: copy }));
}

export async function deleteSignature(id: string) {
  const db = await openDb();
  await requestOf(db, 'readwrite', (store) => store.delete(id));
}
