import assert from 'node:assert/strict';
import test from 'node:test';
import { budgetPoint, euros, money, monthIndex, parseCharges, parseRows } from '../src/modules/budget-parse.js';

// Invented data only: never paste real figures here.
const FIXED = ['Poste\tMontant mensuel (€)\tDébut\tFin\tStatut', 'Loyer test\t500,00 €\t\t\tEn cours', 'Abonnement test\t10,00 €\t\tfévr. 2027\tEn cours', 'Ancien\t5,00 €\t\t\tTerminé'].join('\n');
const LOANS = ['Travaux\tMensualité J→G (€)\tFin\tStatut', 'Cuisine\t20,50 €\tjanv. 2027\tEn cours', 'Fini\t3,00 €\tsept. 2026\tTerminé', 'Plus tard\t9,00 €\tjuin 2029\tEn cours', 'Sans\t-\tjuin 2029\tEn cours'].join('\n');

test('money: French formats', () => {
  assert.equal(money('1 134,66 €'), 1134.66);
  assert.equal(money('\\-15,59 €'), -15.59);
  assert.equal(money('-'), null);
  assert.equal(money(''), null);
});

test('monthIndex: names, dates and ISO', () => {
  assert.equal(monthIndex('déc. 2026'), 2026 * 12 + 11);
  assert.equal(monthIndex('septembre 2026'), 2026 * 12 + 8);
  assert.equal(monthIndex('01/12/2026'), 2026 * 12 + 11);
  assert.equal(monthIndex('2026-03-02'), 2026 * 12 + 2);
  assert.equal(monthIndex('févr. 2027'), 2027 * 12 + 1);
  assert.equal(monthIndex('rien'), null);
});

test('parseRows: tabs and quoted CSV', () => {
  assert.deepEqual(parseRows('a\tb\n1\t2'), [['a', 'b'], ['1', '2']]);
  assert.deepEqual(parseRows('a,b\n"1,5",2'), [['a', 'b'], ['1,5', '2']]);
});

test('budgetPoint: due, ending soon, finished and empty rows dropped', () => {
  const all = [...parseCharges(FIXED, 'fixed'), ...parseCharges(LOANS, 'loan')];
  assert.deepEqual(all.map((c) => c.name), ['Loyer test', 'Abonnement test', 'Cuisine', 'Plus tard']);
  const ref = 2026 * 12 + 11; // décembre 2026
  const p = budgetPoint(all, ref, 3);
  assert.equal(p.due.length, 4);
  assert.deepEqual(p.ending.map((c) => c.name), ['Cuisine', 'Abonnement test']);
  assert.equal(p.total, 539.5);
  assert.equal(p.freed, 30.5);
  assert.equal(budgetPoint(all, ref + 3, 3).due.some((c) => c.name === 'Cuisine'), false);
});

test('euros', () => assert.equal(euros(1134.6), '1 134,60 €'));
