import test from 'node:test';
import assert from 'node:assert/strict';
import { align, mean, sumLast, trendPercent, vsPercent } from '../js/stats.js';

test('mean', () => {
  assert.equal(mean([2, 4, 6]), 4);
  assert.equal(mean([5]), 5);
});

test('align : place les valeurs sur la liste de mois', () => {
  const months = ['2024-01', '2024-02', '2024-03'];
  const rows = [{ annee_mois: '2024-03', p: 3000 }, { annee_mois: '2024-01', p: 1000 }];
  assert.deepEqual(align(months, rows, 'p'), [1000, null, 3000]); // février manque, l'ordre des lignes importe peu
});

test('align : colonne absente ou valeur nulle → null', () => {
  const rows = [{ annee_mois: '2024-01', p: null }];
  assert.deepEqual(align(['2024-01', '2024-02'], rows, 'p'), [null, null]);
  assert.deepEqual(align(['2024-01'], rows, 'absente'), [null]);
});

test('align : une valeur sous le minimum est ignorée (médiane aberrante)', () => {
  const rows = [{ annee_mois: '2024-01', p: 0 }, { annee_mois: '2024-02', p: 42 }, { annee_mois: '2024-03', p: 100 }, { annee_mois: '2024-04', p: 2500 }];
  const months = rows.map(r => r.annee_mois);
  assert.deepEqual(align(months, rows, 'p', 100), [null, null, 100, 2500]); // 100 lui-même est conservé
  assert.deepEqual(align(months, rows, 'p'), [0, 42, 100, 2500]); // sans minimum, 0 est une vraie valeur (compteur)
});

test('trendPercent : +10 % entre deux périodes', () => {
  const values = [...Array(12).fill(100), ...Array(12).fill(110)];
  assert.ok(Math.abs(trendPercent(values, 12) - 10) < 1e-9);
});

test('trendPercent : baisse', () => {
  const values = [...Array(12).fill(200), ...Array(12).fill(150)];
  assert.ok(Math.abs(trendPercent(values, 12) - -25) < 1e-9);
});

test('trendPercent : ignore les mois sans donnée', () => {
  const values = [100, null, 100, 100, ...Array(8).fill(null), 110, 110, null, 110, ...Array(8).fill(null)];
  assert.ok(Math.abs(trendPercent(values, 12) - 10) < 1e-9);
});

test('trendPercent : null s\'il y a moins de 3 points sur une période', () => {
  const values = [...Array(12).fill(null), 100, 100, ...Array(10).fill(null)];
  assert.equal(trendPercent(values, 12), null);
  assert.equal(trendPercent([], 12), null);
  assert.equal(trendPercent([100, 110], 12), null);
});

test('sumLast : somme des n derniers, null compté pour 0', () => {
  assert.equal(sumLast([1, 2, 3, 4, 5], 3), 12);
  assert.equal(sumLast([1, null, 3], 3), 4);
  assert.equal(sumLast([5, 5], 12), 10);
  assert.equal(sumLast([], 12), 0);
});

test('vsPercent : écart avec une référence', () => {
  assert.equal(vsPercent(150, 100), 50);
  assert.equal(vsPercent(75, 100), -25);
  assert.equal(vsPercent(100, 100), 0);
});

test('vsPercent : null si le prix ou la référence manque', () => {
  assert.equal(vsPercent(null, 100), null);
  assert.equal(vsPercent(100, null), null);
  assert.equal(vsPercent(100, 0), null);
  assert.equal(vsPercent(100, undefined), null);
});
