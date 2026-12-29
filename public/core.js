// NotRigged core: the same file runs in the Worker, in the browser and in the tests.
// Preference per date: 0 = I want it, 1 = OK, 2 = impossible.
export const FORBID = 1e13, EMPTY = 1e11, SCALE = 1e5;

export async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export function randomHex(bytes = 16) {
  return [...crypto.getRandomValues(new Uint8Array(bytes))]
    .map(b => b.toString(16).padStart(2, '0')).join('');
}

// Hungarian algorithm (Kuhn-Munkres), minimum cost, rows <= columns, O(rows^2 * cols).
// Returns, for every row, the column assigned to it.
export function hungarian(cost) {
  const n = cost.length, m = cost[0].length;
  const u = Array(n + 1).fill(0), v = Array(m + 1).fill(0);
  const owner = Array(m + 1).fill(0), way = Array(m + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    owner[0] = i;
    let j0 = 0;
    const minv = Array(m + 1).fill(Infinity), used = Array(m + 1).fill(false);
    do {
      used[j0] = true;
      const i0 = owner[j0];
      let delta = Infinity, j1 = 0;
      for (let j = 1; j <= m; j++) {
        if (used[j]) continue;
        const cur = cost[i0 - 1][j - 1] - u[i0] - v[j];
        if (cur < minv[j]) { minv[j] = cur; way[j] = j0; }
        if (minv[j] < delta) { delta = minv[j]; j1 = j; }
      }
      for (let j = 0; j <= m; j++) {
        if (used[j]) { u[owner[j]] += delta; v[j] -= delta; }
        else minv[j] -= delta;
      }
      j0 = j1;
    } while (owner[j0] !== 0);
    do { const j1 = way[j0]; owner[j0] = owner[j1]; j0 = j1; } while (j0);
  }
  const rows = Array(n).fill(-1);
  for (let j = 1; j <= m; j++) if (owner[j]) rows[owner[j] - 1] = j - 1;
  return rows;
}

export const receiptFor = (roundId, b) => sha256(JSON.stringify([roundId, b.s, b.p, b.salt]));

export const setupPrint = r => sha256(JSON.stringify(
  [r.id, r.dates.map(d => [d.d, d.seats]), r.students.map(s => [s.name, s.turns])]));

const sortBallots = bs => [...bs].sort((a, b) => a.s - b.s);

export const finalSeed = (round, seed, ballots) => sha256(JSON.stringify(
  [seed, round.id, round.dates.map(d => [d.d, d.seats]),
    round.students.map(s => [s.name, s.turns]),
    sortBallots(ballots).map(b => [b.s, b.p, b.salt])]));

// Rules, in strict order of priority:
// 1. nobody gets an "impossible" date  2. fill as many seats as possible
// 3. fewer past turns go first         4. respect wishes   5. sealed dice break ties
export async function solve(round, ballots, dice, excluded = -1) {
  const n = round.students.length;
  const prefs = Array.from({ length: n }, () => round.dates.map(() => 1)); // silent = OK
  for (const b of ballots) prefs[b.s] = b.p;
  const jitter = [];
  for (let i = 0; i < n; i++) {
    jitter.push([]);
    for (let d = 0; d < round.dates.length; d++)
      jitter[i].push(parseInt((await sha256(`${dice}:${i}:${d}`)).slice(0, 8), 16) % 1000);
  }
  const seats = round.dates.flatMap((date, d) => Array(date.seats).fill(d));
  const cost = seats.map(d => [
    ...round.students.map((s, i) => {
      if (i === excluded || prefs[i][d] === 2) return FORBID;
      return (s.turns * 1000 + (prefs[i][d] === 0 ? 0 : 10)) * SCALE + jitter[i][d];
    }),
    ...seats.map(() => EMPTY), // one "leave it empty" column per seat
  ]);
  return hungarian(cost)
    .map((col, row) => ({ date: seats[row], student: col < n ? col : null }))
    .sort((a, b) => a.date - b.date || (a.student ?? 999) - (b.student ?? 999));
}

export async function draw(round, seed, ballots) {
  return solve(round, ballots, await finalSeed(round, seed, ballots));
}

// Counterfactual: re-run the draw without this student and compare.
export async function explain(round, seed, ballots, schedule, i) {
  const me = round.students[i], mine = schedule.find(x => x.student === i);
  const p = ballots.find(b => b.s === i)?.p ?? round.dates.map(() => 1);
  const word = ['wanted it', 'said OK', 'said impossible'];
  if (!mine) {
    if (p.every(x => x === 2)) return ['You marked every date as impossible.'];
    return [`You are not in this round. Every seat you could take went to someone with fewer past turns, a stronger wish, or (on an exact tie) a luckier sealed die. Your past turns: ${me.turns}.`];
  }
  const dice = await finalSeed(round, seed, ballots);
  const without = await solve(round, ballots, dice, i);
  const before = new Set(schedule.map(x => x.student));
  const newcomers = without.map(x => x.student).filter(s => s !== null && !before.has(s));
  const lines = [`You got ${round.dates[mine.date].d}: you ${word[p[mine.date]]}, and your past turns are ${me.turns}.`];
  if (newcomers.length) lines.push(`Without you, ${newcomers.map(s =>
    `${round.students[s].name} (past turns: ${round.students[s].turns})`).join(', ')} would have entered.`);
  else lines.push('Without you, one seat would have stayed empty: nobody else could cover it.');
  return lines;
}

// Every check runs on the viewer's own device.
export async function verify(proof, memory = {}) {
  const { round, seed, commitment, ballots, schedule } = proof;
  const checks = [];
  const add = (ok, label) => checks.push({ ok, label });
  add(await sha256(seed) === commitment, 'The revealed secret matches the seal published before voting');
  if (memory.commitment) add(memory.commitment === commitment, 'The seal is the one your browser saw first');
  if (memory.setup) add(memory.setup === await setupPrint(round), 'Class list, past turns and dates were not edited');
  const receipts = await Promise.all(ballots.map(b => receiptFor(round.id, b)));
  add(receipts.every((r, k) => r === ballots[k].receipt), 'Every published ballot matches its receipt');
  if (memory.receipt) add(receipts.includes(memory.receipt), 'Your own ballot is included, unchanged');
  add(new Set(ballots.map(b => b.s)).size === ballots.length, 'Nobody has two ballots');
  const again = await draw(round, seed, ballots);
  add(JSON.stringify(again) === JSON.stringify(schedule), 'Recomputing the draw gives exactly this schedule');
  return checks;
}
