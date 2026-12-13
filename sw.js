// 版: 065ce4a4f3（中身が変わると版も変わり、古い保存分を入れ替える）
const CACHE = 'pmp-065ce4a4f3';
const FONTS = 'pmp-fonts-v1';
const FILES = ["./", "index.html", "terms.json", "fsrs.js", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"];
const TYPES = {'': 'text/html', 'index.html': 'text/html', 'terms.json': 'json', 'fsrs.js': 'javascript', 'manifest.webmanifest': 'json', 'icon-180.png': 'image/png', 'icon-192.png': 'image/png', 'icon-512.png': 'image/png'};
const scopeBase = new URL('./', self.registration.scope).pathname;
// 公開物かどうか：決まったファイルで、種類が合い、転送（ログイン画面など）されていないものだけ保存する
const keyOf = u => { const p = new URL(u).pathname; return p.startsWith(scopeBase) ? p.slice(scopeBase.length) : null; };
const good = (key, r) => r && r.ok && !r.redirected && (r.headers.get('content-type') || '').includes(TYPES[key]);
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => fetch(new Request(f, {cache: 'reload'})).then(r => {
    const key = f === './' ? '' : f; if (!good(key, r)) throw new Error('bad ' + f); return c.put(f, r);
  })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('pmp-') && k !== CACHE && k !== FONTS).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const fromCache = key => caches.open(CACHE).then(c => c.match(key === '' ? './' : key));
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com'){
    e.respondWith(caches.open(FONTS).then(c => c.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }))));
    return;
  }
  if (u.origin !== location.origin) return;
  let key = keyOf(req.url); if (key === null) return;
  if (req.mode === 'navigate' || key === 'index.html') key = '';
  if (!(key in TYPES)) return;
  // 通信できれば最新（3秒で諦める）、だめなら保存分。おかしな応答（404・500・ログイン画面）は使わない
  e.respondWith(new Promise(resolve => {
    let done = false; const finish = r => { if (!done){ done = true; resolve(r); } };
    const net = fetch(req, {cache: 'no-cache'}).then(r => {
      if (good(key, r)){ const copy = r.clone(); caches.open(CACHE).then(c => c.put(key === '' ? './' : key, copy)); finish(r); }
      else fromCache(key).then(c => finish(c || r));
    }).catch(() => fromCache(key).then(c => c ? finish(c) : finish(Response.error())));
    setTimeout(() => fromCache(key).then(c => { if (c) finish(c); }), 3000);
  }));
});
