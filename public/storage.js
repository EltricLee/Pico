const connection = new Promise((resolve, reject) => {
  const req = indexedDB.open('pico-studio', 1);
  req.onupgradeneeded = () => {
    req.result.createObjectStore('projects', { keyPath: 'id' });
    req.result.createObjectStore('state');
  };
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});
async function transact(store, mode, action) {
  const db = await connection;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = action(tx.objectStore(store));
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = () => reject(tx.error);
  });
}
export const list = () => transact('projects', 'readonly', (s) => s.getAll());
export const get = (id) => transact('projects', 'readonly', (s) => s.get(id));
export const put = (p) => transact('projects', 'readwrite', (s) => s.put(p));
export const readState = (id) => transact('state', 'readonly', (s) => s.get(id));
export const saveState = (id, value) => transact('state', 'readwrite', (s) => s.put(value, id));
export const remove = async (id) => {
  const db = await connection;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['projects', 'state'], 'readwrite');
    tx.objectStore('state').delete(id);
    tx.objectStore('projects').delete(id);
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
  });
};
