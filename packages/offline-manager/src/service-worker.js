/* global MANIFEST */
const CORE_CACHE = `kitolune-core-${MANIFEST.coreVersion}`;
const MERGE = MANIFEST.packs.find((pack) => pack.id === 'merge-pdf');
const packName = (pack) => `kitolune-pack-${pack.id}-${pack.version}`;
const ALLOWED = new Set(
  [...MANIFEST.coreAssets, ...MANIFEST.packs.flatMap((pack) => pack.assets)].map(
    (asset) => asset.url,
  ),
);
ALLOWED.add('/offline-manifest.json');
const nativeFetch = globalThis.fetch.bind(globalThis);

// Only public, enumerated static assets can leave this worker; discard caller headers.
globalThis.fetch = (input, init = {}) => {
  const url = new URL(
    typeof input === 'string' || input instanceof URL ? input : input.url,
    self.location.origin,
  );
  const method = init.method ?? (input instanceof Request ? input.method : 'GET');
  if (
    method !== 'GET' ||
    url.origin !== self.location.origin ||
    url.search ||
    !ALLOWED.has(url.pathname)
  ) {
    return Promise.reject(new Error('Only installed static asset requests are permitted.'));
  }
  return nativeFetch(url.href, {
    method: 'GET',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
    cache: init.cache,
    signal: init.signal,
  });
};

async function sha256(bytes) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
}

async function install() {
  const existing = new Set(await caches.keys());
  const queue = [
    ...MANIFEST.coreAssets.map((asset) => ({ asset, name: CORE_CACHE })),
    ...MERGE.assets.map((asset) => ({ asset, name: packName(MERGE) })),
  ];
  const work = async () => {
    for (let entry = queue.shift(); entry; entry = queue.shift()) {
      const { asset, name } = entry;
      const cache = await caches.open(name);
      const cached = await cache.match(asset.url);
      if (cached) {
        const bytes = await cached.arrayBuffer();
        if (bytes.byteLength === asset.bytes && (await sha256(bytes)) === asset.sha256) continue;
      }
      const response = await fetch(asset.url, { cache: 'reload' });
      if (!response.ok) throw new Error('A static asset could not be installed.');
      const bytes = await response.arrayBuffer();
      if (bytes.byteLength !== asset.bytes || (await sha256(bytes)) !== asset.sha256)
        throw new Error('Asset integrity check failed.');
      await cache.put(asset.url, new Response(bytes, { headers: response.headers }));
    }
  };
  const results = await Promise.allSettled(Array.from({ length: 4 }, work));
  if (results.some((result) => result.status === 'rejected')) {
    // An active worker may still own unchanged packs or the same shell version.
    for (const name of [CORE_CACHE, packName(MERGE)]) {
      if (!existing.has(name)) await caches.delete(name);
    }
    throw new Error('Offline installation failed. Reconnect and retry.');
  }
}

self.addEventListener('install', (event) => event.waitUntil(install()));
// Let navigation establish control. A page already loading may still reference the previous build.

async function notFound() {
  const cached = await (await caches.open(CORE_CACHE)).match('/404.html');
  if (!cached) return Response.error();
  return new Response(await cached.arrayBuffer(), { status: 404, headers: cached.headers });
}

async function handle(request) {
  const url = new URL(request.url);
  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    [...url.searchParams.keys()].some((key) => key !== '_rsc')
  )
    return Response.error();
  if (url.pathname === '/offline-manifest.json') {
    return new Response(JSON.stringify(MANIFEST), {
      headers: { 'content-type': 'application/json' },
    });
  }
  let key = url.pathname;
  if (request.mode === 'navigate' && !key.endsWith('/') && !key.split('/').pop().includes('.'))
    key += '/';
  if (!ALLOWED.has(key)) {
    if (request.mode === 'navigate') return notFound();
    // Reopened documents can still reference an immutable asset from a previous offline cache.
    // These fallback requests never reach the network.
    if (/^\/_next\/static\/(chunks|media)\/[\w.~%-]+\.(css|js|woff2)$/.test(key)) {
      for (const name of await caches.keys()) {
        if (!/^kitolune-core-[a-f0-9]{16}$/.test(name) || name === CORE_CACHE) continue;
        const cached = await (await caches.open(name)).match(key);
        if (cached) return cached;
      }
    }
    return Response.error();
  }
  const core = await caches.open(CORE_CACHE);
  let response = await core.match(key);
  if (response) return response;
  const owner = MANIFEST.packs.find((pack) => pack.assets.some((asset) => asset.url === key));
  if (owner) response = await (await caches.open(packName(owner))).match(key);
  if (response) return response;
  try {
    return await fetch(key);
  } catch {
    return request.mode === 'navigate' ? notFound() : Response.error();
  }
}

// Consented analytics on information pages. Each page's CSP still blocks Clarity everywhere else.
const isAnalytics = ({ hostname, pathname }) =>
  hostname === 'c.bing.com' ||
  /(^|\.)clarity\.ms$/.test(hostname) ||
  pathname.startsWith('/_vercel/');

// The feedback form is the one request that may leave the page with data the visitor typed.
const isFeedback = (request, { origin, pathname }) =>
  request.method === 'POST' &&
  origin === self.location.origin &&
  (pathname === '/api/feedback' || pathname === '/api/feedback/');

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (!isAnalytics(url) && !isFeedback(event.request, url))
    event.respondWith(handle(event.request));
});
