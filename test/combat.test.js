import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, createFighter, applyHit, clampHealth, resetCombo, resolveRound, formatClock } from '../src/combat.js';
import { ROSTER, pickOpponent } from '../src/roster.js';

test('soco tira vida do adversário e contabiliza o acerto', () => {
  const a = createFighter('moises', 'Moisés', '#fff');
  const b = createFighter('krishna', 'Krishna', '#00f');
  const r = applyHit(a, b, CONFIG.punchDamage);
  assert.equal(r.defender.health, 94);
  assert.equal(r.attacker.hits, 1);
  assert.equal(r.attacker.combo, 1);
  assert.equal(r.damage, 6);
  assert.equal(r.knockout, false);
});

test('combo aumenta o dano e reset zera o multiplicador', () => {
  let a = createFighter('a', 'A', '#fff');
  let b = createFighter('b', 'B', '#00f');
  let r = applyHit(a, b, 10); a = r.attacker; b = r.defender; // 10
  r = applyHit(a, b, 10); a = r.attacker; b = r.defender;     // 15
  r = applyHit(a, b, 10); a = r.attacker; b = r.defender;     // 20
  assert.equal(b.health, 55);
  assert.equal(applyHit(a, b, 10).damage, 25); // combo 3 → 2.5x
  a = resetCombo(a);
  assert.equal(a.combo, 0);
  assert.equal(applyHit(a, b, 10).damage, 10);
});

test('vida nunca passa de 0 nem de 100', () => {
  assert.equal(clampHealth(-50), 0);
  assert.equal(clampHealth(999), 100);
  let a = createFighter('a', 'A', '#fff');
  let b = createFighter('b', 'B', '#000');
  for (let i = 0; i < 30; i++) ({ attacker: a, defender: b } = applyHit(a, b, 10));
  assert.equal(b.health, 0);
  assert.equal(applyHit(a, b, 10).knockout, true);
});

test('nocaute decide a luta', () => {
  const a = createFighter('a', 'A', '#fff');
  const b = { ...createFighter('b', 'B', '#000'), health: 0 };
  assert.deepEqual(resolveRound(a, b, 10), { winner: 'a', reason: 'nocaute' });
});

test('tempo decide por vida, depois por acertos', () => {
  const a = createFighter('a', 'A', '#fff');
  const b = createFighter('b', 'B', '#000');
  assert.equal(resolveRound(a, b, 10).winner, null);
  assert.equal(resolveRound(a, b, CONFIG.roundSeconds).reason, 'empate');
  assert.equal(resolveRound({ ...a, health: 80 }, { ...b, health: 50 }, CONFIG.roundSeconds).winner, 'a');
  assert.equal(resolveRound({ ...a, hits: 3 }, { ...b, hits: 1 }, CONFIG.roundSeconds).reason, 'decisão-por-acertos');
});

test('relógio mostra 07:00 no início e 00:00 no fim', () => {
  assert.equal(formatClock(0), '07:00');
  assert.equal(formatClock(CONFIG.roundSeconds), '00:00');
  assert.equal(formatClock(CONFIG.roundSeconds + 99), '00:00');
});

test('roster tem dossiê e especial com fonte para todo avatar', () => {
  assert.equal(ROSTER.length, 3);
  for (const def of ROSTER) {
    assert.ok(def.dossier.startsWith('characters/'), `${def.id} sem dossiê`);
    assert.ok(def.special?.name, `${def.id} sem golpe especial`);
    assert.ok(def.special.damage > CONFIG.kickDamage, `${def.id} especial fraco demais`);
    assert.ok(def.special.basis.length > 20, `${def.id} sem base citada`);
  }
  assert.equal(pickOpponent(ROSTER[0], 1).id, 'krishna');
  assert.equal(pickOpponent(ROSTER[0], 2).id, 'shiva');
});
