/* Service Worker — Portal Kaderisasi PC IPNU IPPNU Kota Surabaya */
'use strict';

const CACHE_PREFIX = 'kaderisasi-';
const CACHE_VERSION = 'v1.1.0';
const STATIC_CACHE = CACHE_PREFIX + 'static-' + CACHE_VERSION;
const PAGE_CACHE = CACHE_PREFIX + 'pages-' + CACHE_VERSION;

const CORE_STATIC = [
  './manifest.json',
  './assets/css/styles.css',
  './assets/js/config.js',
  './assets/js/ui.js',
  './assets/js/api.js',
  './assets/js/layout.js',
  './assets/icons/icon.svg',
];

// Catatan: jika hosting mengaktifkan clean URL (redirect 308 dari *.html ke tanpa ekstensi),
// sesuaikan entri di bawah ke path kanonis tanpa .html agar lolos filter !res.redirected.
const CORE_PAGES = [
  './',
  './index.html',
  './pedoman.html',
];

const OFFLINE_HTML =
  '<!DOCTYPE html>' +
  '<html lang="id">' +
  '<head>' +
    '<meta charset="UTF-8" />' +
    '<meta name="viewport" content="width=device-width, initial-scale=1.0" />' +
    '<meta name="theme-color" content="#065f46" />' +
    '<title>Tidak Ada Koneksi — Kaderisasi Surabaya</title>' +
    '<style>' +
      '*{box-sizing:border-box}' +
      'body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f8fafc;color:#0f172a}' +
      '.box{width:100%;max-width:420px;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:28px 24px;text-align:center;box-shadow:0 12px 32px rgba(15,23,42,.06)}' +
      '.badge{width:54px;height:54px;margin:0 auto 14px;border-radius:14px;background:#ecfdf5;color:#065f46;display:grid;place-items:center;font-weight:800;font-size:1.35rem}' +
      'h1{margin:0 0 8px;font-size:1.2rem;font-weight:800}' +
      'p{margin:0 0 20px;font-size:.9rem;line-height:1.55;color:#64748b}' +
      '.actions{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}' +
      '.btn{appearance:none;border:1px solid #cbd5e1;background:#fff;color:#0f172a;padding:10px 16px;border-radius:10px;font-size:.88rem;font-weight:700;text-decoration:none;cursor:pointer}' +
      '.btn-primary{background:#065f46;border-color:#065f46;color:#fff}' +
    '</style>' +
  '</head>' +
  '<body>' +
    '<div class="box">' +
      '<div class="badge" aria-hidden="true">!</div>' +
      '<h1>Koneksi Internet Terputus</h1>' +
      '<p>Halaman ini belum tersimpan untuk akses offline. Periksa jaringan Anda, lalu coba muat ulang.</p>' +
      '<div class="actions">' +
        '<button type="button" class="btn btn-primary" onclick="location.reload()">Muat Ulang</button>' +
        '<a href="./index.html" class="btn">Ke Beranda</a>' +
      '</div>' +
    '</div>' +
  '</body>' +
  '</html>';

function canCacheResponse(res) {
  if (!res || !res.ok || res.type !== 'basic' || res.redirected) return false;
  const cc = (res.headers.get('Cache-Control') || '').toLowerCase();
  return cc.indexOf('no-store') === -1;
}

async function safeCachePut(cacheName, key, res) {
  try {
    const cache = await caches.open(cacheName);
    await cache.put(key, res);
  } catch (_err) {
    // Jangan gagalkan respons jaringan hanya karena penyimpanan cache gagal
  }
}

async function safePrecache(cacheName, urls) {
  await Promise.allSettled(
    urls.map(async function (url) {
      const req = new Request(url, { cache: 'reload' });
      const res = await fetch(req);
      if (canCacheResponse(res)) {
        await safeCachePut(cacheName, url, res);
      }
    })
  );
}

self.addEventListener('install', function (event) {
  event.waitUntil(
    Promise.all([
      safePrecache(STATIC_CACHE, CORE_STATIC),
      safePrecache(PAGE_CACHE, CORE_PAGES),
    ]).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (key) {
          if (key.indexOf(CACHE_PREFIX) === 0 && key !== STATIC_CACHE && key !== PAGE_CACHE) {
            return caches.delete(key);
          }
          return Promise.resolve();
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

function isHtmlRequest(req) {
  if (req.mode === 'navigate') return true;
  const accept = req.headers.get('accept') || '';
  return accept.indexOf('text/html') !== -1;
}

function isStaticAsset(pathname) {
  return /\.(css|js|svg|png|jpe?g|webp|gif|ico|woff2?|json)$/i.test(pathname);
}

function isHomePath(pathname) {
  return pathname === '/' || /\/index\.html$/i.test(pathname);
}

async function networkFirstPage(req, url) {
  const cacheKey = new Request(url.origin + url.pathname);
  try {
    const fresh = await fetch(req, { cache: 'no-cache' });
    if (canCacheResponse(fresh)) {
      await safeCachePut(PAGE_CACHE, cacheKey, fresh.clone());
    }
    return fresh;
  } catch (_err) {
    const cache = await caches.open(PAGE_CACHE);
    const matched = await cache.match(cacheKey);
    if (matched) return matched;

    if (isHomePath(url.pathname)) {
      const home = (await cache.match('./')) || (await cache.match('./index.html'));
      if (home) return home;
    }

    return new Response(OFFLINE_HTML, {
      status: 503,
      statusText: 'Offline',
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
  }
}

async function networkFirstStatic(req) {
  try {
    const fresh = await fetch(req, { cache: 'no-cache' });
    if (canCacheResponse(fresh)) {
      await safeCachePut(STATIC_CACHE, req, fresh.clone());
    }
    return fresh;
  } catch (_err) {
    const cache = await caches.open(STATIC_CACHE);
    const cached = await cache.match(req);
    return cached || Response.error();
  }
}

async function staleWhileRevalidate(event, req) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(req);

  const networkPromise = fetch(req).then(async function (fresh) {
    if (canCacheResponse(fresh)) {
      await safeCachePut(STATIC_CACHE, req, fresh.clone());
    }
    return fresh;
  }).catch(function () {
    return null;
  });

  if (cached) {
    event.waitUntil(networkPromise);
    return cached;
  }

  const fresh = await networkPromise;
  return fresh || Response.error();
}

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch (_err) {
    return;
  }

  // Abaikan skema non-http(s), file sw.js itu sendiri, dan seluruh request lintas-domain (GAS, Drive, dll.)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (url.origin !== self.location.origin) return;
  if (/\/sw\.js$/i.test(url.pathname)) return;
  if (url.searchParams.has('no_sw')) return;

  if (isStaticAsset(url.pathname)) {
    // config.js selalu diutamakan dari jaringan agar perubahan API_URL cepat berlaku
    if (/\/config\.js$/i.test(url.pathname)) {
      event.respondWith(networkFirstStatic(req));
      return;
    }
    event.respondWith(staleWhileRevalidate(event, req));
    return;
  }

  if (isHtmlRequest(req)) {
    event.respondWith(networkFirstPage(req, url));
  }
});

self.addEventListener('message', function (event) {
  const data = event.data || {};
  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (data.type === 'CLEAR_CACHE') {
    event.waitUntil(
      caches.keys().then(function (keys) {
        return Promise.all(
          keys.map(function (key) {
            return key.indexOf(CACHE_PREFIX) === 0 ? caches.delete(key) : Promise.resolve();
          })
        );
      }).then(function () {
        if (event.ports && event.ports[0]) {
          event.ports[0].postMessage({ ok: true });
        }
      })
    );
  }
});