import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { CACHE_NAME, CACHE_TTL } from '../js/config.js';

// Simule le navigateur : fetch, location, localStorage et Cache API. Chaque test importe cache.js « à neuf »
// (paramètre d'adresse différent), car le module vide ou prépare son cache dès son chargement.
const saved = {};
for (const k of ['fetch', 'location', 'localStorage', 'caches']) saved[k] = Object.getOwnPropertyDescriptor(globalThis, k);
const setGlobal = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
afterEach(() => {
  for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; }
});

let counter = 0;

// Cache API en mémoire ; `store` : url → Response
function fakeCaches(store = new Map()) {
  const log = { deleted: [] };
  const cache = {
    match: async url => store.get(url)?.clone(),
    put: async (url, response) => { store.set(url, response); }
  };
  return {
    store, log,
    api: { open: async () => cache, delete: async name => { log.deleted.push(name); store.clear(); return true; } }
  };
}

const storage = (initial = {}) => {
  const data = { ...initial };
  return { getItem: k => data[k] ?? null, setItem: (k, v) => { data[k] = String(v); }, data };
};

const okJson = body => ({ ok: true, status: 200, json: async () => body, clone() { return this; }, text: async () => JSON.stringify(body) });

async function load({ hostname = 'alleedamien.github.io', fetchImpl, caches, localStorage = storage() }) {
  setGlobal('location', { hostname });
  setGlobal('fetch', fetchImpl);
  setGlobal('localStorage', localStorage);
  if (caches) setGlobal('caches', caches.api); else delete globalThis.caches;
  return import(`../js/cache.js?test=${++counter}`);
}

test('1re demande : réseau ; 2e demande : cache, sans nouvelle requête', async () => {
  let calls = 0;
  const caches = fakeCaches();
  const { cachedJson } = await load({ caches, fetchImpl: async () => { calls++; return okJson({ n: 1 }); } });
  assert.deepEqual(await cachedJson('https://exemple.test/a'), { n: 1 });
  assert.equal(calls, 1);
  assert.deepEqual(await cachedJson('https://exemple.test/a'), { n: 1 });
  assert.equal(calls, 1, 'servi par le cache');
  await cachedJson('https://exemple.test/b');
  assert.equal(calls, 2, 'une autre adresse retourne au réseau');
});

test('entrée du cache plus vieille que la durée de vie : retour au réseau', async () => {
  let calls = 0;
  const caches = fakeCaches();
  const url = 'https://exemple.test/vieux';
  caches.store.set(url, new Response('{"n":0}', { headers: { 'x-cached-at': String(Date.now() - CACHE_TTL - 1000) } }));
  const { cachedJson } = await load({ caches, fetchImpl: async () => { calls++; return okJson({ n: 2 }); } });
  assert.deepEqual(await cachedJson(url), { n: 2 });
  assert.equal(calls, 1);
});

test('entrée récente du cache : utilisée', async () => {
  let calls = 0;
  const caches = fakeCaches();
  const url = 'https://exemple.test/frais';
  caches.store.set(url, new Response('{"n":7}', { headers: { 'x-cached-at': String(Date.now() - 1000) } }));
  const { cachedJson } = await load({ caches, fetchImpl: async () => { calls++; return okJson({ n: 2 }); } });
  assert.deepEqual(await cachedJson(url), { n: 7 });
  assert.equal(calls, 0);
});

test('navigateur sans Cache API : tout passe par le réseau', async () => {
  let calls = 0;
  const { cachedJson } = await load({ caches: null, fetchImpl: async () => { calls++; return okJson({ ok: true }); } });
  assert.deepEqual(await cachedJson('https://exemple.test/x'), { ok: true });
  await cachedJson('https://exemple.test/x');
  assert.equal(calls, 2);
});

test('réponse en erreur : exception avec le statut et l\'adresse, rien n\'est mis en cache', async () => {
  const caches = fakeCaches();
  const { cachedJson } = await load({ caches, fetchImpl: async () => ({ ok: false, status: 404 }) });
  await assert.rejects(cachedJson('https://exemple.test/absent'), /404 https:\/\/exemple\.test\/absent/);
  assert.equal(caches.store.size, 0);
});

test('en ligne : /__session n\'est jamais demandé et le cache n\'est pas vidé', async () => {
  const requested = [];
  const caches = fakeCaches();
  const { cachedJson } = await load({ hostname: 'alleedamien.github.io', caches, fetchImpl: async url => { requested.push(url); return okJson({}); } });
  await cachedJson('https://exemple.test/a');
  assert.ok(!requested.includes('/__session'));
  assert.deepEqual(caches.log.deleted, []);
});

test('en local, serveur relancé (identifiant différent) : le cache est vidé et l\'identifiant mémorisé', async () => {
  const caches = fakeCaches();
  caches.store.set('https://exemple.test/ancien', new Response('{}'));
  const localStorage = storage({ 'session-id': 'ancien-lancement' });
  const { cachedJson } = await load({
    hostname: 'localhost', caches, localStorage,
    fetchImpl: async url => okJson(url === '/__session' ? { id: 'nouveau-lancement' } : { n: 1 })
  });
  await cachedJson('https://exemple.test/a');
  assert.deepEqual(caches.log.deleted, [CACHE_NAME]);
  assert.equal(localStorage.data['session-id'], 'nouveau-lancement');
});

test('en local, même serveur (identifiant identique, simple F5) : le cache est conservé', async () => {
  const caches = fakeCaches();
  const localStorage = storage({ 'session-id': 'meme-lancement' });
  const { cachedJson } = await load({
    hostname: 'localhost', caches, localStorage,
    fetchImpl: async url => okJson(url === '/__session' ? { id: 'meme-lancement' } : { n: 1 })
  });
  await cachedJson('https://exemple.test/a');
  assert.deepEqual(caches.log.deleted, []);
});

test('en local sans /__session (autre serveur) : le cache est conservé et les données se chargent', async () => {
  const caches = fakeCaches();
  const { cachedJson } = await load({
    hostname: 'localhost', caches,
    fetchImpl: async url => (url === '/__session' ? { ok: false, status: 404, json: async () => { throw new Error('404'); } } : okJson({ n: 3 }))
  });
  assert.deepEqual(await cachedJson('https://exemple.test/a'), { n: 3 });
  assert.deepEqual(caches.log.deleted, []);
});
