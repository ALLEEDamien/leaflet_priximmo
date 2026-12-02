import test from 'node:test';
import assert from 'node:assert/strict';
import * as config from '../js/config.js';

const types = Object.entries(config.PROPERTY_TYPES);

test('4 types de bien, dont le type par défaut', () => {
  assert.deepEqual(Object.keys(config.PROPERTY_TYPES), ['all', 'appartement', 'maison', 'local']);
  assert.ok(config.DEFAULT_TYPE in config.PROPERTY_TYPES);
});

test('chaque type a un libellé et ses 4 colonnes', () => {
  for (const [id, t] of types) {
    assert.ok(t.label, `${id} : libellé`);
    for (const key of ['column', 'salesColumn', 'monthlyColumn', 'monthlySalesColumn']) {
      assert.equal(typeof t[key], 'string', `${id}.${key}`);
    }
  }
});

test('noms de colonnes conformes au jeu DVF (une faute de frappe casserait l\'API sans erreur visible)', () => {
  for (const [id, t] of types) {
    assert.match(t.column, /^med_prix_m2_whole_[a-z_]+$/, id);
    assert.match(t.salesColumn, /^nb_ventes_whole_[a-z_]+$/, id);
    assert.match(t.monthlyColumn, /^med_prix_m2_[a-z_]+$/, id);
    assert.match(t.monthlySalesColumn, /^nb_ventes_[a-z_]+$/, id);
    // période entière et mensuel portent sur le même type de bien
    assert.equal(t.monthlyColumn, t.column.replace('_whole', ''), id);
    assert.equal(t.monthlySalesColumn, t.salesColumn.replace('_whole', ''), id);
  }
});

test('colonnes uniques d\'un type à l\'autre', () => {
  const all = types.flatMap(([, t]) => [t.column, t.salesColumn, t.monthlyColumn, t.monthlySalesColumn]);
  assert.equal(new Set(all).size, all.length);
});

test('URLs : en https, et finissant par / là où le code concatène un chemin', () => {
  for (const url of [config.DEPARTMENTS_GEOJSON_URL, config.COMMUNES_GEOJSON_BASE, config.API_URL, config.MONTHLY_API_URL, config.BASEMAP_STYLE_URL]) {
    assert.match(url, /^https:\/\//);
  }
  assert.ok(config.COMMUNES_GEOJSON_BASE.endsWith('/'));
  assert.ok(config.API_URL.endsWith('/data/'));
  assert.ok(config.MONTHLY_API_URL.endsWith('/data/'));
});

test('seuils et paramètres de cache cohérents', () => {
  assert.ok(config.MIN_RANKING_SALES > 0);
  assert.ok(config.MIN_PLAUSIBLE_PRICE > 0);
  assert.ok(config.PAGE_SIZE > 0 && config.PAGE_SIZE <= 200, 'l\'API limite la taille de page à 200');
  assert.ok(config.CACHE_TTL > 0);
  assert.ok(config.CACHE_NAME.length > 0);
});
