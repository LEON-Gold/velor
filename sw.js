// Keeps the app itself available offline. The data never passes through here: it is in IndexedDB and on GitHub's API.
const V = "vellor-78";
const FILES = ["./", "index.html", "css/app.css?v=48", "css/velvet.css?v=6", "css/stage.webp", "css/stage-far.webp", "css/stage-soft.webp", "css/velvet.webp", "css/gold-chain.webp", "css/gold-rings.webp", "css/gold-goods.webp", "css/gold-bars.webp", "css/gold-coins.webp", "css/gold-scale.webp", "css/gold-key.webp", "js/app.js?v=72", "js/charts.js?v=3", "js/motion.js?v=3", "js/splash.js?v=1", "css/mark-gold.webp", "js/logo.js?v=1", "js/store.js", "js/calc.js?v=28", "js/fi.js?v=2", "js/fi-c.js?v=2", "js/fi-d.js?v=3", "js/fi-e.js?v=4", "js/help.js?v=8", "js/paysvc.js?v=3", "js/bkplan.js?v=1", "js/theme.js", "js/jalali.js", "js/vendor/qrcode.min.js", "fonts/vazirmatn-arabic.woff2", "fonts/vazirmatn-latin.woff2", "fonts/marcellus-latin.woff2", "icon-180.png", "manifest.webmanifest"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin || /\/p\//.test(u.pathname)) return; // the published p/ files are never kept here
  // the newest app when online, the saved one when not
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => { if (r.status !== 200) return r; const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: false }).then(r => r || caches.match("./"))));
});
