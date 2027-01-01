import { sha256, randomHex, draw, receiptFor } from '../public/core.js';

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
});
const fail = (status, error) => json({ error }, status);
const text = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max;

function validate(body) {
  const { title, dates, students } = body;
  if (!text(title, 60)) return 'Give the round a title (max 60 characters).';
  if (!Array.isArray(dates) || dates.length < 1 || dates.length > 20) return 'Use 1 to 20 dates.';
  if (!dates.every(d => d && text(d.d, 20) && Number.isInteger(d.seats) && d.seats >= 1 && d.seats <= 6))
    return 'Each date needs a label and 1 to 6 seats.';
  if (dates.reduce((n, d) => n + d.seats, 0) > 40) return 'Max 40 seats.';
  if (!Array.isArray(students) || students.length < 2 || students.length > 40) return 'Use 2 to 40 students.';
  if (!students.every(s => s && text(s.name, 30) && Number.isInteger(s.turns) && s.turns >= 0 && s.turns <= 9))
    return 'Each student needs a name and past turns from 0 to 9.';
  if (new Set(students.map(s => s.name.trim().toLowerCase())).size !== students.length)
    return 'Two students have the same name.';
  return null;
}

async function create(env, body) {
  const error = validate(body);
  if (error) return fail(400, error);
  const id = randomHex(8), adminKey = randomHex(16), seed = randomHex(32);
  const keys = body.students.map(() => randomHex(16));
  const students = await Promise.all(body.students.map(async (s, i) =>
    ({ name: s.name.trim(), turns: s.turns, keyHash: await sha256(keys[i]) })));
  await env.DB.prepare(`INSERT INTO rounds (id,title,dates,students,seed,commitment,admin_hash)
    VALUES (?,?,?,?,?,?,?)`).bind(id, body.title.trim(),
    JSON.stringify(body.dates.map(d => ({ d: d.d.trim(), seats: d.seats }))),
    JSON.stringify(students), seed, await sha256(seed), await sha256(adminKey)).run();
  return json({ id, adminKey, keys }, 201);
}

async function load(env, id) {
  const row = await env.DB.prepare('SELECT * FROM rounds WHERE id = ?').bind(id).first();
  if (!row) return null;
  const ballots = (await env.DB.prepare('SELECT * FROM ballots WHERE round_id = ? ORDER BY student')
    .bind(id).all()).results.map(b => ({ s: b.student, p: JSON.parse(b.prefs), salt: b.salt, receipt: b.receipt }));
  const full = JSON.parse(row.students);
  const round = { id, title: row.title, dates: JSON.parse(row.dates),
    students: full.map(({ name, turns }) => ({ name, turns })) };
  return { row, round, full, ballots };
}

// Ballots, seed and schedule leave the server only after the round is closed.
function publicView({ row, round, ballots }) {
  const view = { round, commitment: row.commitment, closed: !!row.closed, voted: ballots.map(b => b.s) };
  if (row.closed) Object.assign(view, { seed: row.seed, ballots, schedule: JSON.parse(row.schedule) });
  return view;
}

async function vote(env, data, body) {
  const { row, round, full } = data;
  const { student, key, prefs } = body;
  if (row.closed) return fail(409, 'This round is closed.');
  if (!Number.isInteger(student) || !full[student] || typeof key !== 'string'
    || await sha256(key) !== full[student].keyHash) return fail(403, 'This personal link is not valid.');
  if (!Array.isArray(prefs) || prefs.length !== round.dates.length || !prefs.every(p => [0, 1, 2].includes(p)))
    return fail(400, 'Choose an answer for every date.');
  const b = { s: student, p: prefs, salt: randomHex(16) };
  const receipt = await receiptFor(round.id, b);
  // The WHERE EXISTS guard stops a vote that races with the close button.
  const res = await env.DB.prepare(`INSERT OR REPLACE INTO ballots (round_id,student,prefs,salt,receipt)
    SELECT ?,?,?,?,? WHERE EXISTS (SELECT 1 FROM rounds WHERE id = ? AND closed = 0)`)
    .bind(round.id, student, JSON.stringify(prefs), b.salt, receipt, round.id).run();
  return res.meta.changes ? json({ receipt }) : fail(409, 'This round is closed.');
}

async function close(env, data) {
  const { row, round } = data;
  if (row.closed) return fail(409, 'Already closed.');
  // Lock first, then read the ballots, so none can slip in afterwards.
  await env.DB.prepare('UPDATE rounds SET closed = 1, schedule = ? WHERE id = ?').bind('[]', round.id).run();
  const { ballots } = await load(env, round.id);
  const schedule = await draw(round, row.seed, ballots);
  await env.DB.prepare('UPDATE rounds SET schedule = ? WHERE id = ?')
    .bind(JSON.stringify(schedule), round.id).run();
  return json(publicView(await load(env, round.id)));
}

async function api(request, env, path) {
  let body = {};
  if (request.method !== 'GET') {
    const raw = await request.text();
    if (raw.length > 10000) return fail(413, 'Request too large.');
    try { body = JSON.parse(raw); } catch { return fail(400, 'Invalid JSON.'); }
    if (!body || typeof body !== 'object') return fail(400, 'Invalid JSON.');
  }
  if (path === '/api/rounds' && request.method === 'POST') return create(env, body);
  const match = path.match(/^\/api\/rounds\/([0-9a-f]{16})(?:\/(ballot|close))?$/);
  if (!match) return fail(404, 'Not found.');
  const data = await load(env, match[1]);
  if (!data) return fail(404, 'Round not found.');
  const action = match[2];
  if (!action && request.method === 'GET') return json(publicView(data));
  if (action === 'ballot' && request.method === 'PUT') return vote(env, data, body);
  const isRep = typeof body.adminKey === 'string' && await sha256(body.adminKey) === data.row.admin_hash;
  if (action === 'close' && request.method === 'POST') return isRep ? close(env, data) : fail(403, 'Wrong rep link.');
  if (!action && request.method === 'DELETE') {
    if (!isRep) return fail(403, 'Wrong rep link.');
    await env.DB.batch([
      env.DB.prepare('DELETE FROM ballots WHERE round_id = ?').bind(match[1]),
      env.DB.prepare('DELETE FROM rounds WHERE id = ?').bind(match[1])]);
    return json({ deleted: true });
  }
  return fail(405, 'Method not allowed.');
}

export default {
  // Runs once a day (see "triggers" in wrangler.jsonc): delete rounds older than 60 days.
  async scheduled(_event, env) {
    const old = "created_at < datetime('now','-60 days')";
    await env.DB.batch([
      env.DB.prepare(`DELETE FROM ballots WHERE round_id IN (SELECT id FROM rounds WHERE ${old})`),
      env.DB.prepare(`DELETE FROM rounds WHERE ${old}`),
    ]);
  },
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith('/api/')) {
      try { return await api(request, env, pathname); }
      catch (e) { console.error(e); return fail(500, 'Server error.'); }
    }
    return env.ASSETS.fetch(request);
  },
};
