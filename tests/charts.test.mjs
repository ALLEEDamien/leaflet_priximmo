import test from 'node:test';
import assert from 'node:assert/strict';
import { monthLabel, monthLabelLong, niceScale } from '../js/charts.js';

test('niceScale : graduations rondes qui couvrent [min, max]', () => {
  const { lo, hi, step } = niceScale(0, 1234);
  assert.equal(step, 500);
  assert.equal(lo, 0);
  assert.equal(hi, 1500);
});

test('niceScale : l\'intervalle englobe toujours les données', () => {
  for (const [min, max] of [[753, 10671], [238, 1438], [8500, 14600], [0, 13], [3, 3000]]) {
    const { lo, hi, step } = niceScale(min, max);
    assert.ok(lo <= min && hi >= max, `${min}-${max} → ${lo}-${hi}`);
    assert.ok(step > 0);
  }
});

test('niceScale : mode entier pour les compteurs (jamais de demi-vente)', () => {
  const { hi, step } = niceScale(0, 2, 4, true);
  assert.equal(step, 1);
  assert.equal(hi, 2);
  assert.equal(Number.isInteger(niceScale(0, 15, 4, true).step), true);
});

test('niceScale : sans le mode entier, le pas peut être fractionnaire', () => {
  assert.equal(niceScale(0, 2).step, 0.5);
});

test('monthLabel : mois court et année sur 2 chiffres', () => {
  const label = monthLabel('2021-07');
  assert.ok(label.startsWith('juil'), label);
  assert.ok(label.endsWith('21'), label);
  assert.ok(!label.includes('.'), 'pas de point');
});

test('monthLabelLong : mois en toutes lettres', () => {
  assert.equal(monthLabelLong('2024-06'), 'juin 2024');
  assert.equal(monthLabelLong('2026-01'), 'janvier 2026');
});
