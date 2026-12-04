// IndexedDB lives here, in the extension's origin: sites can neither read nor wipe it.
const api = globalThis.browser ?? globalThis.chrome;
let db;

const open = () =>
  (db ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("marca-texto", 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("highlights", { keyPath: "id" }).createIndex("page", "page");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => ((db = null), reject(request.error));
  }));

async function run(mode, action) {
  const tx = (await open()).transaction("highlights", mode);
  const request = action(tx.objectStore("highlights"));
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error);
  });
}

const ops = {
  list: ({ page }) => run("readonly", (store) => store.index("page").getAll(page)),
  put: ({ item }) => run("readwrite", (store) => store.put(item)),
  remove: ({ id }) => run("readwrite", (store) => store.delete(id)),
};

api.runtime.onMessage.addListener((msg, _sender, reply) => {
  ops[msg.op]?.(msg).then(reply, (error) => (console.error(error), reply(null)));
  return true; // reply is asynchronous
});
