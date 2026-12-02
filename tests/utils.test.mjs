import test from 'node:test';
import assert from 'node:assert/strict';
import { esc, fmt, norm } from '../js/utils.js';

const plain = s => s.replace(/[  ]/g, ' ');

test('fmt : séparateur de milliers à la française', () => {
  assert.equal(plain(fmt(10671)), '10 671');
  assert.equal(plain(fmt(1172)), '1 172');
  assert.equal(fmt(0), '0');
  assert.equal(fmt(816), '816');
});

test('fmt : accepte un nombre en texte', () => {
  assert.equal(plain(fmt('4500')), '4 500');
});

test('esc : échappe les cinq caractères dangereux', () => {
  assert.equal(esc(`<script>alert("x")&'y'</script>`), '&lt;script&gt;alert(&quot;x&quot;)&amp;&#39;y&#39;&lt;/script&gt;');
});

test('esc : laisse le reste intact et accepte les nombres', () => {
  assert.equal(esc("L'Abergement-de-Varey"), 'L&#39;Abergement-de-Varey');
  assert.equal(esc('Saint-Étienne'), 'Saint-Étienne');
  assert.equal(esc(33063), '33063');
});

test('esc : ne double-échappe pas à un second appel manuel (un seul passage)', () => {
  assert.equal(esc('&amp;'), '&amp;amp;');
});

test('norm : minuscules sans accents, espaces de bord retirés', () => {
  assert.equal(norm("  Côtes-d'Armor "), "cotes-d'armor");
  assert.equal(norm('ÉLÈVE'), 'eleve');
  assert.equal(norm('La Réunion'), 'la reunion');
  assert.equal(norm('Haute-Corse'), 'haute-corse');
});
