/* Ceph Studio service worker, generated at build time (build/offline.ts). Caches only the app's own files. */
'use strict';
const CACHE = 'ceph-studio-app-27cd3584eba134c0';
// One cache for files fetched on first use, kept across updates (its entries are pruned on activate, below).
const RUNTIME = 'ceph-studio-on-demand';
const PRECACHE = ["./","./assets/index-BMGnqLRG.css","./assets/index-DEywxhT6.js","./favicon.svg","./icon-192.png","./icon-512.png","./icon-maskable-512.png","./manifest.webmanifest"];
const ON_DEMAND_FILES = ["./assets/NotoSans-Bold-my-r4HAi.ttf","./assets/NotoSans-Regular-D96CXwz4.ttf","./assets/auto-detect-session-lGD3o-15.js","./assets/ceph-studio-cepha29-int8-iArzVwuC.onnx.part1.txt","./assets/ceph-studio-cepha29-int8-iArzVwuC.onnx.part2.txt","./assets/ceph-studio-cepha29-int8-iArzVwuC.onnx.part3.txt","./assets/ceph-studio-cepha29-int8-iArzVwuC.onnx.parts.json","./assets/detection-worker-Clx7sD2x.js","./assets/ort-wasm-simd-threaded-qh98TCA_.wasm","./assets/report-session-Ba5DMiQq.js"];
const ON_DEMAND = /(^|\/)(report-session-[\w-]+\.js|[\w-]+\.ttf|auto-detect-session-[\w-]+\.js|detection-worker-[\w-]+\.js|ort-wasm[\w.-]*\.wasm|[\w-]+\.onnx(\.parts\.json|\.part\d+\.txt)?)$/;
const INDEX = new URL('./', self.location).href;

// The kind of an on-demand file: its name without the content hash Vite adds ("assets/detection-worker-AbC12_x9.js" →
// "assets/detection-worker.js"). A kind that is cached means the user has used that feature.
const kind = (url) => new URL(url, self.location).pathname.replace(/-[\w-]{8}((\.\w+)+)$/, '$1');

async function onDemandCaches() {
  return (await caches.keys()).filter((k) => k === RUNTIME || k.startsWith(RUNTIME + '-'));
}

// Large on-demand files (the AI model and engine). A new version tries to cache its own copy of them, but an update is
// never held back by them: on a slow or failing connection the update goes ahead, and Auto-detect fetches them on its
// next use online.
const LARGE = /\.(wasm|onnx(\.[\w.]+)?)$/;
// Fetches bypass the browser's HTTP cache, so a new version never stores an out-of-date copy of a file.
const fresh = (url) => fetch(new Request(url, { cache: 'reload' }));

// For each feature already used (a kind held in an on-demand cache), caches this version's own file of that kind:
// copied when the cache already holds it (same name, so same content; ignoreVary because servers may answer module
// requests with Vary: Origin), otherwise downloaded. With strict, a small file that cannot be cached stops the update.
async function refreshOnDemand(strict) {
  const runtime = await caches.open(RUNTIME);
  const held = new Map();
  for (const name of await onDemandCaches()) {
    const cache = await caches.open(name);
    for (const request of await cache.keys()) held.set(new URL(request.url || request, self.location).href, cache);
  }
  const used = new Set([...held.keys()].map(kind));
  for (const file of ON_DEMAND_FILES) {
    const url = new URL(file, self.location).href;
    if (!used.has(kind(url))) continue;
    const from = held.get(url);
    let response = from ? await from.match(url, { ignoreVary: true }) : undefined;
    if (!response) response = await fresh(url).catch(() => undefined);
    if (response && response.ok) {
      if (from !== runtime || !(await runtime.match(url, { ignoreVary: true }))) await runtime.put(url, response);
    } else if (strict && !LARGE.test(url)) {
      throw new Error('could not cache ' + file);
    }
  }
}

// Install: the app shell, then this version's files for each feature already used (report, Auto-detect), so the new
// version works offline from its first start. If the shell or a small file cannot be downloaded, the update is not
// installed (its partial cache is removed) and the current version keeps running; the browser tries again later.
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      try {
        await (await caches.open(CACHE)).addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' })));
        await refreshOnDemand(true);
      } catch (error) {
        await caches.delete(CACHE);
        throw error;
      }
    })(),
  );
});

// Activate (after every tab of the old version has closed): first, once more and without stopping on failures, cache
// this version's files for any feature used meanwhile; then remove other versions' app caches, older on-demand caches
// and on-demand files this version does not use, so storage does not grow with each update.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      await refreshOnDemand(false).catch(() => undefined);
      for (const name of await caches.keys()) {
        if (name.startsWith('ceph-studio-') && name !== CACHE && name !== RUNTIME) await caches.delete(name);
      }
      const runtime = await caches.open(RUNTIME);
      const keep = new Set(ON_DEMAND_FILES.map((f) => new URL(f, self.location).href));
      for (const request of await runtime.keys()) {
        const url = new URL(request.url || request, self.location).href;
        if (!keep.has(url)) await runtime.delete(request);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.protocol !== self.location.protocol) return; // never blob: or data: (they share the origin)
  if (request.mode === 'navigate') {
    event.respondWith(
      caches.open(CACHE).then((cache) => cache.match(INDEX, { ignoreVary: true })).then((hit) => hit || fetch(request)),
    );
    return;
  }
  event.respondWith(
    // ignoreVary: module scripts are requested in CORS mode, and servers may answer with Vary: Origin.
    caches.match(request, { ignoreVary: true }).then(
      (hit) =>
        hit ||
        fetch(request).then((response) => {
          if (response.ok && ON_DEMAND.test(url.pathname)) {
            const copy = response.clone();
            event.waitUntil(caches.open(RUNTIME).then((cache) => cache.put(request, copy)));
          }
          return response;
        }),
    ),
  );
});
