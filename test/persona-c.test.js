import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { verify, setupPrint, sha256, draw, receiptFor } from '../public/core.js';

// Persona C (Guida C, Parte 5): le 7 etichette di verifica hanno una traduzione IT.
test('TR traduce tutte le etichette di verify in italiano', async () => {
  const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  const labels = [
    'The revealed secret matches the seal published before voting',
    'The seal is the one your browser saw first',
    'Class list, past turns and dates were not edited',
    'Every published ballot matches its receipt',
    'Your own ballot is included, unchanged',
    'Nobody has two ballots',
    'Recomputing the draw gives exactly this schedule',
  ];
  for (const l of labels) assert.ok(app.includes(`'${l}':`), `manca traduzione per: ${l}`);
  assert.ok(app.includes('IT ? (TR[c.label]'), 'check deve usare TR in italiano');
});

test('le etichette attese esistono davvero in core.verify', async () => {
  const seed = 'ab'.repeat(32);
  const round = { id: 't', title: 'T', dates: [{ d: 'Mon', seats: 1 }],
    students: [{ name: 'Anna', turns: 0 }] };
  const ballot = { s: 0, p: [0], salt: 'aa' };
  ballot.receipt = await receiptFor(round.id, ballot);
  const proof = { round, seed, commitment: await sha256(seed), ballots: [ballot],
    schedule: await draw(round, seed, [ballot]) };
  const checks = await verify(proof, { commitment: proof.commitment,
    setup: await setupPrint(round), receipt: ballot.receipt });
  assert.equal(checks.length, 7);
  assert.ok(checks.every(c => c.ok));
});
