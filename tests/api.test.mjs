import test, { beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';

// api.js passe par cache.js, qui lit `location` à l'import : on simule un site en ligne (pas de /__session) et un
// navigateur sans Cache API, donc tout passe par le `fetch` simulé ci-dessous.
const saved = { location: globalThis.location, fetch: globalThis.fetch };
globalThis.location = { hostname: 'alleedamien.github.io' };
const { communesUrl, fetchCommunePrices, fetchCommunesGeo, fetchDepartmentPrices, fetchMonthly, fetchTerritoryDetails } = await import('../js/api.js');
after(() => { globalThis.location = saved.location; globalThis.fetch = saved.fetch; });

let urls;
const respond = body => async url => {
  urls.push(String(url));
  return { ok: true, status: 200, json: async () => body(new URL(url)) };
};
beforeEach(() => { urls = []; });

test('contours des communes : adresse du fichier du département', async () => {
  globalThis.fetch = respond(() => ({ features: [] }));
  await fetchCommunesGeo('33', 'Gironde');
  await fetchCommunesGeo('22', "Côtes-d'Armor");
  await fetchCommunesGeo('2A', 'Corse-du-Sud');
  await fetchCommunesGeo('974', 'La Réunion');
  const base = 'https://raw.githubusercontent.com/gregoiredavid/france-geojson/master/departements/';
  assert.deepEqual(urls, [
    `${base}33-gironde/communes-33-gironde.geojson`,
    `${base}22-cotes-d-armor/communes-22-cotes-d-armor.geojson`,
    `${base}2A-corse-du-sud/communes-2A-corse-du-sud.geojson`,
    `${base}974-la-reunion/communes-974-la-reunion.geojson`
  ]);
});

test('communesUrl : même adresse que celle demandée par fetchCommunesGeo', () => {
  assert.equal(communesUrl('75', 'Paris'), 'https://raw.githubusercontent.com/gregoiredavid/france-geojson/master/departements/75-paris/communes-75-paris.geojson');
});

// Réponse paginée : `total` lignes, code 33001…, les lignes multiples de 7 n'ont pas de prix
const paged = total => url => {
  const page = Number(url.searchParams.get('page'));
  const size = Number(url.searchParams.get('page_size'));
  const data = [];
  for (let i = (page - 1) * size + 1; i <= Math.min(page * size, total); i++) {
    data.push({ code_geo: `33${String(i).padStart(3, '0')}`, price: i % 7 === 0 ? null : i * 10, sales: i });
  }
  return { data, meta: { page, page_size: size, total } };
};

test('prix des communes : toutes les pages sont récupérées (450 communes → 3 pages)', async () => {
  globalThis.fetch = respond(paged(450));
  const { prices, sales } = await fetchCommunePrices('33', 'price', 'sales');
  assert.equal(urls.length, 3);
  assert.deepEqual(urls.map(u => new URL(u).searchParams.get('page')).sort(), ['1', '2', '3']);
  assert.equal(Object.keys(prices).length, 450 - Math.floor(450 / 7)); // les communes sans prix sont écartées
  assert.equal(prices['33001'], 10);
  assert.equal(prices['33007'], undefined);
  assert.equal(sales['33001'], 1);
});

test('prix des communes : une seule page quand il y a peu de communes', async () => {
  globalThis.fetch = respond(paged(30));
  await fetchCommunePrices('33', 'price', 'sales');
  assert.equal(urls.length, 1);
});

test('prix des communes : filtre sur l\'intervalle des codes INSEE du département', async () => {
  globalThis.fetch = respond(paged(5));
  await fetchCommunePrices('33', 'price', 'sales');
  const q = new URL(urls[0]).searchParams;
  assert.equal(q.get('echelle_geo__exact'), 'commune');
  assert.equal(q.get('code_geo__greater'), '33000');
  assert.equal(q.get('code_geo__less'), '33999');
  assert.equal(q.get('columns'), 'code_geo,price,sales');
});

test('prix des communes : DOM (97x) → codes à 5 chiffres commençant par 97x', async () => {
  globalThis.fetch = respond(paged(5));
  await fetchCommunePrices('971', 'price', 'sales');
  const q = new URL(urls[0]).searchParams;
  assert.equal(q.get('code_geo__greater'), '97100');
  assert.equal(q.get('code_geo__less'), '97199');
});

test('prix des communes : Corse (2A / 2B)', async () => {
  globalThis.fetch = respond(paged(5));
  await fetchCommunePrices('2A', 'price', 'sales');
  const q = new URL(urls[0]).searchParams;
  assert.equal(q.get('code_geo__greater'), '2A000');
  assert.equal(q.get('code_geo__less'), '2A999');
});

test('prix des communes : sans colonne de ventes, seule la colonne de prix est demandée', async () => {
  globalThis.fetch = respond(paged(5));
  const { sales } = await fetchCommunePrices('33', 'price');
  assert.equal(new URL(urls[0]).searchParams.get('columns'), 'code_geo,price');
  assert.deepEqual(sales, {});
});

test('prix des départements : renvoie seulement { code: prix }', async () => {
  globalThis.fetch = respond(() => ({
    data: [{ code_geo: '75', price: 10125 }, { code_geo: '23', price: 816 }, { code_geo: '976', price: null }],
    meta: { total: 3 }
  }));
  const prices = await fetchDepartmentPrices('price');
  assert.deepEqual(prices, { 75: 10125, 23: 816 });
  assert.equal(new URL(urls[0]).searchParams.get('echelle_geo__exact'), 'departement');
});

test('détails d\'un territoire : une ligne, ou undefined s\'il n\'y a aucune vente', async () => {
  globalThis.fetch = respond(url => ({ data: url.searchParams.get('code_geo__exact') === 'nation' ? [{ code_geo: 'nation' }] : [] }));
  assert.deepEqual(await fetchTerritoryDetails('nation', 'nation'), { code_geo: 'nation' });
  assert.equal(await fetchTerritoryDetails('99999'), undefined);
  const q = new URL(urls[0]).searchParams;
  assert.equal(q.get('echelle_geo__exact'), 'nation');
  assert.equal(q.get('page_size'), '1');
});

test('statistiques mensuelles : triées du plus ancien au plus récent', async () => {
  globalThis.fetch = respond(() => ({ data: [{ annee_mois: '2021-07' }] }));
  const rows = await fetchMonthly('33063');
  assert.deepEqual(rows, [{ annee_mois: '2021-07' }]);
  const q = new URL(urls[0]).searchParams;
  assert.equal(q.get('annee_mois__sort'), 'asc');
  assert.equal(q.get('echelle_geo__exact'), 'commune');
  assert.equal(q.get('code_geo__exact'), '33063');
  assert.match(urls[0], /^https:\/\/tabular-api\.data\.gouv\.fr\//);
});

test('réponse en erreur : la promesse est rejetée avec le statut', async () => {
  globalThis.fetch = async () => ({ ok: false, status: 429, json: async () => ({}) });
  await assert.rejects(fetchMonthly('33063'), /429/);
});
