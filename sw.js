// Keeps the app and the last encrypted data on the device, for opening it without a signal.
const SHELL = "stocklist-shell-084314c032f74233", DATA = "stocklist-data-2";
const FILES = ["./", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(SHELL)
  .then(c => c.addAll(FILES.map(f => new Request(f, {cache: "reload"})))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith("stocklist-") && k !== SHELL && k !== DATA).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
// Data: always the network first. The saved copy is used only if that fails, and is labelled.
async function data() {
  const store = await caches.open(DATA), key = new URL("data.enc", self.registration.scope).href;
  let why = "offline", res;
  try {
    res = await fetch(key + "?t=" + Date.now(), {cache: "no-store"});
    if (res.ok) { await store.put(key, res.clone()); return res; }
    why = "error";
  } catch (e) {}
  const old = await store.match(key);
  if (!old) return res || Response.error();
  return new Response(await old.blob(), {headers: {"Content-Type": "application/json", "X-Stocklist-Saved": why}});
}
// Company names: the address carries a day mark, so a saved copy is right until the mark changes.
async function names(req) {
  const store = await caches.open(DATA), old = await store.match(req);
  if (old) return old;
  const res = await fetch(req, {cache: "no-store"});
  if (res.ok) {
    for (const k of await store.keys()) if (k.url.includes("/names.enc")) await store.delete(k);
    await store.put(req, res.clone());
  }
  return res;
}
async function page() {
  const store = await caches.open(SHELL);
  try {
    const res = await fetch("./", {cache: "no-cache"});
    if (res.ok) { await store.put("./", res.clone()); return res; }
  } catch (e) {}
  return (await store.match("./")) || Response.error();
}
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url), home = new URL(self.registration.scope).pathname;
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (u.pathname === home + "data.enc") e.respondWith(data());
  else if (u.pathname === home + "names.enc") e.respondWith(names(e.request));
  else if (e.request.mode === "navigate") { if (u.pathname === home || u.pathname === home + "index.html") e.respondWith(page()); }
  else e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
