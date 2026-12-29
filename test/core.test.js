import test from 'node:test';
import assert from 'node:assert/strict';
import { hungarian, solve, draw, verify, explain, sha256, receiptFor, FORBID } from '../public/core.js';

const round = (turns, dates) => ({
  id: 't', dates: dates.map((seats, k) => ({ d: `2027-01-1${k}`, seats })),
  students: turns.map((t, i) => ({ name: `S${i}`, turns: t })),
});

function brute(cost, row = 0, used = new Set()) {
  if (row === cost.length) return 0;
  let best = Infinity;
  cost[row].forEach((c, j) => {
    if (used.has(j)) return;
    used.add(j); best = Math.min(best, c + brute(cost, row + 1, used)); used.delete(j);
  });
  return best;
}

test('hungarian equals brute force on 300 random matrices', () => {
  for (let k = 0; k < 300; k++) {
    const n = 1 + k % 5, m = n + k % 3;
    const cost = Array.from({ length: n }, () => Array.from({ length: m }, () => Math.floor(Math.random() * 100)));
    const cols = hungarian(cost);
    assert.equal(new Set(cols).size, n);
    assert.equal(cols.reduce((s, j, i) => s + cost[i][j], 0), brute(cost));
  }
});

test('an impossible date is never assigned', async () => {
  for (let k = 0; k < 50; k++) {
    const r = round([0, 0, 0, 0], [2, 1]);
    const ballots = r.students.map((_, s) => ({ s, p: [Math.floor(Math.random() * 3), Math.floor(Math.random() * 3)], salt: 'x' }));
    for (const x of await solve(r, ballots, `d${k}`))
      if (x.student !== null) assert.notEqual(ballots[x.student].p[x.date], 2);
  }
});

test('a seat stays empty only if nobody can take it', async () => {
  const out = await solve(round([0, 0], [1]), [{ s: 0, p: [2] }, { s: 1, p: [2] }], 'd');
  assert.equal(out[0].student, null);
});

test('fewer past turns beat a stronger wish', async () => {
  const out = await solve(round([2, 0], [1]), [{ s: 0, p: [0] }, { s: 1, p: [1] }], 'd');
  assert.equal(out[0].student, 1);
});

test('same inputs, same schedule', async () => {
  const r = round([0, 0, 0, 0, 0], [2, 1]);
  assert.deepEqual(await draw(r, 'seed', []), await draw(r, 'seed', []));
});

async function proofOf() {
  const r = round([0, 1, 0, 0], [1, 1]), seed = 'abc';
  const ballots = [{ s: 0, p: [0, 1], salt: '1' }, { s: 2, p: [2, 0], salt: '2' }];
  for (const b of ballots) b.receipt = await receiptFor(r.id, b);
  return { round: r, seed, commitment: await sha256(seed), ballots, schedule: await draw(r, seed, ballots) };
}

test('an honest proof passes, tampering fails', async () => {
  const p = await proofOf();
  const memory = { receipt: p.ballots[0].receipt };
  assert.ok((await verify(p, memory)).every(c => c.ok));
  const swapped = structuredClone(p);
  swapped.schedule[0].student = 3;
  assert.ok((await verify(swapped, memory)).some(c => !c.ok));
  const edited = structuredClone(p);
  edited.ballots[0].p = [2, 2];
  assert.ok((await verify(edited, memory)).some(c => !c.ok));
});

test('explain answers for chosen and not chosen students', async () => {
  const p = await proofOf();
  for (let i = 0; i < 4; i++)
    assert.ok((await explain(p.round, p.seed, p.ballots, p.schedule, i))[0].startsWith('You'));
});
