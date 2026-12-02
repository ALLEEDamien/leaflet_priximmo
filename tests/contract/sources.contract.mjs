// Tests de « contrat » : vérifient que les sources de données réelles ont toujours la forme attendue par le code.
// Ils appellent le réseau : lancés à part (npm run test:contract), chaque semaine par GitHub Actions.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  API_URL, BASEMAP_STYLE_URL, COMMUNES_GEOJSON_BASE, DEPARTMENTS_GEOJSON_URL, MONTHLY_API_URL, PROPERTY_TYPES
} from '../../js/config.js';

// api.js lit `location` à l'import (via cache.js) : on simule un site en ligne
globalThis.location = { hostname: 'contrat.test' };
const { communesUrl } = await import('../../js/api.js');

const OPTIONS = { timeout: 60000 };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Les API publiques ont parfois des ratés : 3 essais avant de déclarer l'échec
async function getJson(url, tries = 3) {
  let error;
  for (let i = 1; i <= tries; i++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status} pour ${url}`);
      return await res.json();
    } catch (e) {
      error = e;
      await sleep(1000 * i);
    }
  }
  throw error;
}

const columnsOf = key => Object.values(PROPERTY_TYPES).map(t => t[key]);

test('DVF, statistiques sur la période : colonnes de chaque type de bien présentes', OPTIONS, async () => {
  const { data: [row], meta } = await getJson(`${API_URL}?echelle_geo__exact=departement&page_size=1`);
  assert.ok(meta.total >= 90, `départements trouvés : ${meta.total}`);
  for (const column of [...columnsOf('column'), ...columnsOf('salesColumn'), 'code_geo', 'libelle_geo', 'echelle_geo']) {
    assert.ok(column in row, `colonne « ${column} » absente`);
  }
});

test('DVF, statistiques sur la période : ligne nationale et ligne communale', OPTIONS, async () => {
  const nation = await getJson(`${API_URL}?echelle_geo__exact=nation&page_size=1`);
  assert.equal(nation.meta.total, 1);
  assert.ok(nation.data[0][PROPERTY_TYPES.all.column] > 0);
  const bordeaux = await getJson(`${API_URL}?echelle_geo__exact=commune&code_geo__exact=33063&page_size=1`);
  assert.equal(bordeaux.data[0].code_geo, '33063');
});

test('DVF : le filtre par intervalle de codes INSEE fonctionne (communes de Gironde)', OPTIONS, async () => {
  const { meta } = await getJson(`${API_URL}?echelle_geo__exact=commune&code_geo__greater=33000&code_geo__less=33999&page_size=1`);
  assert.ok(meta.total > 400, `communes de Gironde : ${meta.total}`);
});

test('DVF : une page de 200 lignes est acceptée', OPTIONS, async () => {
  const { data } = await getJson(`${API_URL}?echelle_geo__exact=commune&code_geo__greater=33000&code_geo__less=33999&page_size=200`);
  assert.equal(data.length, 200);
});

test('DVF, statistiques mensuelles : colonnes présentes, mois au bon format, au moins 3 ans', OPTIONS, async () => {
  const { data } = await getJson(`${MONTHLY_API_URL}?echelle_geo__exact=nation&code_geo__exact=nation&annee_mois__sort=asc&page_size=200`);
  assert.ok(data.length >= 36, `mois disponibles : ${data.length}`);
  for (const row of data) assert.match(row.annee_mois, /^\d{4}-\d{2}$/);
  for (const column of [...columnsOf('monthlyColumn'), ...columnsOf('monthlySalesColumn')]) {
    assert.ok(column in data[0], `colonne mensuelle « ${column} » absente`);
  }
  const months = data.map(r => r.annee_mois);
  assert.deepEqual(months, [...months].sort(), 'mois triés du plus ancien au plus récent');
});

test('contours des départements : au moins 96 départements avec code et nom', OPTIONS, async () => {
  const geo = await getJson(DEPARTMENTS_GEOJSON_URL);
  assert.ok(geo.features.length >= 96, `départements : ${geo.features.length}`);
  for (const f of geo.features) {
    assert.equal(typeof f.properties.code, 'string');
    assert.equal(typeof f.properties.nom, 'string');
  }
});

test('contours des communes : le fichier de chaque département existe (adresse construite par le code)', OPTIONS, async () => {
  const geo = await getJson(DEPARTMENTS_GEOJSON_URL);
  const missing = [];
  const queue = [...geo.features];
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (queue.length) {
      const { code, nom } = queue.shift().properties;
      const res = await fetch(communesUrl(code, nom), { method: 'HEAD' });
      if (!res.ok) missing.push(`${code} ${nom} (${res.status})`);
    }
  }));
  assert.deepEqual(missing, []);
});

test('contours des communes : un fichier a des communes avec code et nom', OPTIONS, async () => {
  const geo = await getJson(`${COMMUNES_GEOJSON_BASE}33-gironde/communes-33-gironde.geojson`);
  assert.ok(geo.features.length > 400);
  for (const f of geo.features) {
    assert.match(f.properties.code, /^33\d{3}$/);
    assert.ok(f.properties.nom);
  }
});

test('fond de carte : le style est servi et contient des couches', OPTIONS, async () => {
  const style = await getJson(BASEMAP_STYLE_URL);
  assert.ok(Array.isArray(style.layers) && style.layers.length > 10);
});
