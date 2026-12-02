import test from 'node:test';
import assert from 'node:assert/strict';
import { MIN_RANKING_SALES } from '../js/config.js';
import { rankOf, TOP } from '../js/rank.js';

const item = (code, price, sales = 50) => ({ code, nom: code, price, sales });
// n communes éligibles de prix 100, 200, … (code c1 = la moins chère)
const series = n => Array.from({ length: n }, (_, i) => item(`c${i + 1}`, (i + 1) * 100));

test('commune inconnue : null', () => {
  assert.equal(rankOf(series(3), 'zzz'), null);
  assert.equal(rankOf([], 'c1'), null);
});

test(`moins de ${MIN_RANKING_SALES} ventes : hors classement`, () => {
  const items = [item('a', 3000, MIN_RANKING_SALES - 1), item('b', 2000)];
  assert.deepEqual(rankOf(items, 'a'), { eligible: false, sales: MIN_RANKING_SALES - 1 });
});

test(`exactement ${MIN_RANKING_SALES} ventes : classée`, () => {
  const result = rankOf([item('a', 3000, MIN_RANKING_SALES), item('b', 2000)], 'a');
  assert.equal(result.eligible, true);
  assert.equal(result.fromTop, 1);
});

test('nombre de ventes manquant : traité comme 0', () => {
  const result = rankOf([{ code: 'a', nom: 'a', price: 1000 }], 'a');
  assert.deepEqual(result, { eligible: false, sales: 0 });
});

test('les communes non éligibles ne comptent pas dans le total ni dans le rang', () => {
  const items = [item('cher', 5000, 3), item('b', 4000), item('c', 3000)];
  const result = rankOf(items, 'c');
  assert.equal(result.total, 2);
  assert.equal(result.fromTop, 2); // « cher » (3 ventes) ne la dépasse pas
  assert.equal(result.fromBottom, 1);
});

test('rang depuis le haut et depuis le bas', () => {
  const items = series(20);
  const r = rankOf(items, 'c15'); // 15e moins chère = 6e plus chère
  assert.equal(r.fromBottom, 15);
  assert.equal(r.fromTop, 6);
  assert.equal(r.total, 20);
  assert.equal(r.top, TOP);
});

test('top des plus chères / des moins chères / hors du top', () => {
  const items = series(20);
  assert.equal(rankOf(items, 'c20').inTop, 'high');
  assert.equal(rankOf(items, `c${21 - TOP}`).inTop, 'high'); // dernière place du top
  assert.equal(rankOf(items, `c${20 - TOP}`).inTop, null); // première place hors du top
  assert.equal(rankOf(items, 'c1').inTop, 'low');
  assert.equal(rankOf(items, `c${TOP}`).inTop, 'low');
  assert.equal(rankOf(items, `c${TOP + 1}`).inTop, null);
});

test('égalité de prix : même rang', () => {
  const items = [item('a', 3000), item('b', 3000), item('c', 1000)];
  assert.equal(rankOf(items, 'a').fromTop, 1);
  assert.equal(rankOf(items, 'b').fromTop, 1);
  assert.equal(rankOf(items, 'c').fromTop, 3);
});

test('petit département : une commune dans les deux tops est classée « plus chères »', () => {
  const r = rankOf(series(3), 'c2');
  assert.equal(r.fromTop, 2);
  assert.equal(r.fromBottom, 2);
  assert.equal(r.inTop, 'high');
});

test('une seule commune éligible', () => {
  const r = rankOf([item('a', 1234)], 'a');
  assert.equal(r.total, 1);
  assert.equal(r.fromTop, 1);
  assert.equal(r.fromBottom, 1);
});
