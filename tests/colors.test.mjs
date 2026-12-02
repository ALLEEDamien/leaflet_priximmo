import test from 'node:test';
import assert from 'node:assert/strict';
import { createScale, NO_DATA_COLOR } from '../js/colors.js';

// fmt() sépare les milliers par une espace insécable : on la remplace pour comparer
const labels = (values, options) => createScale(values, options).legendItems().map(i => i.label.replace(/[  ]/g, ' '));
const GREEN = '#1a9850';
const DARK_RED = '#7f0000';

test('prix absent : couleur « pas de donnée »', () => {
  const scale = createScale([1000, 2000, 3000]);
  assert.equal(scale.color(null), NO_DATA_COLOR);
  assert.equal(scale.color(undefined), NO_DATA_COLOR);
});

test('aucune donnée ou prix tous identiques : une seule classe', () => {
  assert.deepEqual(labels([]), ['Prix uniforme']);
  assert.deepEqual(labels([1500, 1500, 1500, 1500]), ['Prix uniforme']);
});

test('quantiles : 7 classes, du plus haut au plus bas', () => {
  const values = [1000, 2000, 3000, 4000, 5000, 6000, 7000];
  assert.deepEqual(labels(values), [
    '≥ 7 000', '6 000 – 7 000', '5 000 – 6 000', '4 000 – 5 000', '3 000 – 4 000', '2 000 – 3 000', '< 2 000'
  ]);
});

test('quantiles : le prix le plus bas est vert, le plus haut rouge foncé', () => {
  const scale = createScale([1000, 2000, 3000, 4000, 5000, 6000, 7000]);
  assert.equal(scale.color(1000), GREEN);
  assert.equal(scale.color(7000), DARK_RED);
});

test('quantiles : la couleur ne descend jamais quand le prix monte', () => {
  const values = Array.from({ length: 97 }, (_, i) => 800 + i * 90);
  const scale = createScale(values);
  const palette = ['#1a9850', '#66bd63', '#d9ef8b', '#ffffbf', '#fdae61', '#d73027', '#7f0000'];
  const indexes = values.map(v => palette.indexOf(scale.color(v)));
  assert.ok(indexes.every(i => i >= 0), 'toute couleur vient de la palette');
  for (let i = 1; i < indexes.length; i++) assert.ok(indexes[i] >= indexes[i - 1]);
});

test('légende : les couleurs de la légende sont celles de color()', () => {
  const scale = createScale([1000, 2000, 3000, 4000, 5000, 6000, 7000]);
  const items = scale.legendItems();
  assert.equal(items.length, 7);
  assert.equal(items[0].color, DARK_RED); // la classe la plus haute en premier
  assert.equal(items.at(-1).color, GREEN);
});

test('communes : bas à 1 000, haut = moyenne du top 5 moins 50 arrondie à la dizaine', () => {
  // top 5 = 3000..5000, moyenne 4000, moins 50 = 3950 ; pas = (3950 - 1000) / 7
  const values = [800, 1200, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000];
  assert.deepEqual(labels(values, { spread: true }), [
    '≥ 3 500', '3 100 – 3 500', '2 700 – 3 100', '2 300 – 2 700', '1 850 – 2 300', '1 400 – 1 850', '< 1 400'
  ]);
});

test('communes : le bas reste à 1 000 même quand tous les prix sont élevés', () => {
  const values = [5000, 5200, 5400, 5600, 5800, 6000];
  const result = labels(values, { spread: true });
  assert.equal(result.at(-1), '< 1 650'); // premier seuil = 1 000 + (5 550 - 1 000) / 7 arrondi
  assert.equal(result[0], '≥ 4 900');
});

test('communes : tous les prix sous 1 000 → écart minimal de 50 €/m² par classe', () => {
  const values = [300, 400, 500, 600, 700, 800, 900];
  assert.deepEqual(labels(values, { spread: true }), [
    '≥ 1 300', '1 250 – 1 300', '1 200 – 1 250', '1 150 – 1 200', '1 100 – 1 150', '1 050 – 1 100', '< 1 050'
  ]);
});

test('communes : une seule commune ne plante pas', () => {
  assert.equal(labels([2000], { spread: true }).length, 7);
});

test('communes : tous les seuils sont des valeurs finissant par 0', () => {
  for (const values of [
    [800, 1200, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000],
    [5000, 5200, 5400, 5600, 5800, 6000],
    [300, 400, 500, 600, 700, 800, 900],
    [1043, 1377, 2891, 3320, 4113, 5789, 10671]
  ]) {
    for (const label of labels(values, { spread: true })) {
      const numbers = label.replace(/\s/g, '').match(/\d+/g).map(Number);
      for (const n of numbers) assert.equal(n % 10, 0, `${label} (seuil ${n})`);
    }
  }
});

test('communes : un prix sous le bas ou au-dessus du haut prend la première / dernière couleur', () => {
  const scale = createScale([800, 1200, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000], { spread: true });
  assert.equal(scale.color(200), GREEN);
  assert.equal(scale.color(999), GREEN);
  assert.equal(scale.color(20000), DARK_RED);
});
