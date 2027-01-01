import { draw, explain, verify, sha256, randomHex, receiptFor, setupPrint } from './core.js';

const app = document.getElementById('app');
const IT = (new URLSearchParams(location.search).get('lang') ?? navigator.language).startsWith('it');
const t = (en, it) => IT ? it : en;
document.documentElement.lang = IT ? 'it' : 'en';
document.getElementById('lang').append(Object.assign(document.createElement('a'),
  { href: IT ? '?lang=en' + location.hash : '?lang=it' + location.hash, textContent: IT ? 'English' : 'Italiano' }));

// Tiny DOM helper. Text always goes in as text, never as HTML.
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  el.append(...kids.flat().filter(x => x !== false && x != null));
  return el;
}
const show = (...kids) => app.replaceChildren(...kids.flat().filter(Boolean));
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)) ?? {}; } catch { return {}; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify({ ...this.get(k), ...v })); } catch { /* private mode */ } },
};
async function call(path, method = 'GET', body) {
  const res = await fetch('/api/rounds' + path, { method, body: body && JSON.stringify(body), headers: body ? { 'Content-Type': 'application/json' } : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
  return data;
}
const guard = fn => async (...args) => { try { await fn(...args); } catch (e) { alert(e.message); } };
const base = () => location.origin + location.pathname + location.search;

function home() {
  const title = h('input', { id: 'title', maxlength: 60, value: IT ? 'Storia, gennaio' : 'History, January' });
  const dates = h('textarea', { id: 'dates', rows: 4 }, IT ? 'Lun 11 gen, 2\nGio 14 gen, 2\nLun 18 gen, 2' : 'Mon 11 Jan, 2\nThu 14 Jan, 2\nMon 18 Jan, 2');
  const names = h('textarea', { id: 'names', rows: 8 }, 'Anna, 0\nBruno, 1\nChiara, 0\nDavide, 0\nElena, 1\nFabio, 0');
  const lines = el => el.value.split('\n').map(x => x.trim()).filter(Boolean).map(x => x.split(',').map(y => y.trim()));
  const create = guard(async () => {
    const body = { title: title.value,
      dates: lines(dates).map(([d, seats]) => ({ d, seats: Number(seats || 1) })),
      students: lines(names).map(([name, turns]) => ({ name, turns: Number(turns || 0) })) };
    const made = await call('', 'POST', body);
    store.set('r:' + made.id, { keys: made.keys, adminKey: made.adminKey });
    location.hash = `r=${made.id}&a=${made.adminKey}`;
  });
  show(
    h('h1', {}, t('The class draw you can check yourself.', 'Il sorteggio di classe che puoi controllare tu.')),
    h('p', {}, t('Who volunteers for the oral exam, and when? Everyone says what suits them, the computer finds the fairest schedule, and every classmate can check it was not rigged.',
      'Chi va volontario all’interrogazione, e quando? Ognuno dice cosa gli va bene, il computer trova il calendario più equo e ogni compagno può controllare che non sia truccato.')),
    h('p', {}, h('a', { href: '#demo', class: 'btn primary' }, t('Try the 30-second demo', 'Prova la demo da 30 secondi'))),
    h('div', { class: 'card' },
      h('h2', {}, t('Start a real round', 'Crea un giro vero')),
      h('label', { for: 'title' }, t('Title', 'Titolo')), title,
      h('label', { for: 'dates' }, t('Dates: one per line, "label, seats"', 'Date: una per riga, "nome, posti"')), dates,
      h('label', { for: 'names' }, t('Students: one per line, "nickname, past turns"', 'Studenti: uno per riga, "soprannome, turni già fatti"')), names,
      h('button', { class: 'primary', onclick: create }, t('Create round', 'Crea giro'))));
}

const answers = () => [t('I want it', 'Voglio'), 'OK', t("Can't", 'Non posso')];

function ballotForm(round, onSend, initial) {
  const prefs = initial ?? round.dates.map(() => 1);
  return h('div', {},
    round.dates.map((date, d) => {
      const buttons = answers().map((label, v) => h('button', {
        'aria-pressed': String(prefs[d] === v),
        onclick: () => { prefs[d] = v; buttons.forEach((b, k) => b.setAttribute('aria-pressed', String(k === v))); },
      }, label));
      return h('p', { class: 'row' }, h('strong', {}, date.d), buttons);
    }),
    h('button', { class: 'primary', onclick: guard(() => onSend(prefs)) }, t('Send my ballot', 'Invia la mia scheda')));
}

function scheduleList(proof) {
  return h('ul', {}, proof.round.dates.map((date, d) => h('li', {}, h('strong', {}, date.d + ': '),
    proof.schedule.filter(x => x.date === d)
      .map(x => x.student === null ? t('(empty)', '(vuoto)') : proof.round.students[x.student].name).join(', '))));
}

// --- Parte 5 della Guida C: controlli di verifica in italiano (?lang=it) ---
const TR = {
  'The revealed secret matches the seal published before voting': 'Il segreto rivelato corrisponde al sigillo',
  'The seal is the one your browser saw first': 'Il sigillo è quello visto all’inizio',
  'Class list, past turns and dates were not edited': 'Elenco, turni e date non modificati',
  'Every published ballot matches its receipt': 'Ogni scheda corrisponde alla sua ricevuta',
  'Your own ballot is included, unchanged': 'La tua scheda c’è ed è invariata',
  'Nobody has two ballots': 'Nessuno ha due schede',
  'Recomputing the draw gives exactly this schedule': 'Rifacendo il sorteggio si ottiene lo stesso calendario',
};

// Secondo passo facoltativo della Guida C: traduci anche le frasi di «Perché io?».
function trWhy(line) {
  if (!IT) return line;
  const pref = w => w === 'I want it' ? 'Voglio' : w === "Can't" ? 'Non posso' : 'OK';
  return line
    .replace(/^(.+) got "(.+)"\.$/, '$1 ha ottenuto "$2".')
    .replace(/^They marked this date as (.+)\.$/, 'Ha segnato questa data come: $1.')
    .replace(/^(.+) is not scheduled in this round\.$/, '$1 non è nel calendario di questo giro.')
    .replace(/^Marked dates: (.+)\.$/, 'Date segnate: $1.')
    .replace(/ = (I want it|Can't|OK)/g, (_, w) => ' = ' + pref(w))
    .replace(/^Either every reachable seat was taken by a student with fewer past turns or a stronger preference, or the only seats left were marked impossible for .+\.$/,
      'O tutti i posti raggiungibili sono andati a chi aveva meno turni o una preferenza più forte, oppure gli unici posti rimasti erano quelli segnati come impossibili.')
    .replace(/^Past turns: (.+) had (\d+) already; students with fewer past turns come first\.$/,
      'Turni già fatti: $1 ne aveva già $2; passano prima gli studenti con meno turni.')
    .replace(/^(\d+) of (\d+) seats are filled; nobody was given a date they marked as impossible\.$/,
      '$1 posti su $2 sono pieni; nessuno ha ricevuto una data che aveva segnato come impossibile.')
    .replace(/^When everything else was equal, the sealed dice decided \(seed (.+)\)\.$/,
      'A parità di tutto il resto hanno deciso i dadi sigillati (segreto $1…).')
    .replace(/marked this date as (I want it|Can't|OK)/, (_, w) => 'segnato questa data come ' + pref(w));
}

// Result screen, shared by real rounds and the demo.
function results(proof, me, memory, isDemo) {
  const who = h('select', { 'aria-label': t('Choose a student', 'Scegli uno studente') },
    proof.round.students.map((s, i) => h('option', { value: i, selected: i === me ? '' : null }, s.name)));
  const why = h('ul');
  const report = h('div', { role: 'status' });
  const check = async target => {
    const checks = await verify(target, memory);
    const ok = checks.every(c => c.ok);
    report.replaceChildren(
      h('p', { class: 'verdict ' + (ok ? 'good' : 'bad') }, ok ? t('VERIFIED: all checks pass', 'VERIFICATO: tutti i controlli superati') : t('TAMPERED', 'MANOMESSO')),
      h('ul', {}, checks.map(c => h('li', { class: c.ok ? 'pass' : 'fail' }, IT ? (TR[c.label] ?? c.label) : c.label))));
  };
  const cheat = () => {
    const fake = structuredClone(proof);
    const seat = fake.schedule.find(x => x.student !== null);
    const lucky = fake.round.students.findIndex((_, i) => !fake.schedule.some(x => x.student === i));
    if (!seat || lucky < 0) return alert(t('Nobody is free to swap in.', 'Nessuno è libero per lo scambio.'));
    const out = fake.round.students[seat.student].name;
    seat.student = lucky;
    check(fake).then(() => report.prepend(h('p', {},
      t(`A cheater replaced ${out} with ${fake.round.students[lucky].name}. The checks say:`,
        `Un imbroglione ha sostituito ${out} con ${fake.round.students[lucky].name}. I controlli dicono:`))));
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(proof)], { type: 'application/json' }));
    const a = h('a', { href: url, download: 'proof.json' }); document.body.append(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  };
  return [
    h('div', { class: 'card' }, h('h2', {}, t('Schedule', 'Calendario')), scheduleList(proof)),
    h('div', { class: 'card' }, h('h2', {}, t('Why me?', 'Perché io?')), h('div', { class: 'row' }, who,
      h('button', { onclick: guard(async () => why.replaceChildren(...(await explain(proof.round, proof.seed,
        proof.ballots, proof.schedule, Number(who.value))).map(line => h('li', {}, trWhy(line))))) }, t('Explain', 'Spiega'))), why),
    h('div', { class: 'card' }, h('h2', {}, t('Do not trust us. Check.', 'Non fidarti. Controlla.')),
      h('div', { class: 'row' },
        h('button', { class: 'primary', onclick: guard(() => check(proof)) }, t('Verify on my device', 'Verifica sul mio dispositivo')),
        isDemo && h('button', { onclick: cheat }, t('Try to rig it', 'Prova a truccarlo')),
        h('button', { onclick: download }, t('Download proof', 'Scarica la prova'))),
      report),
  ];
}

// The demo runs entirely in the browser with a made-up class.
function demo() {
  const names = ['You', 'Anna', 'Bruno', 'Chiara', 'Davide', 'Elena', 'Fabio', 'Giulia', 'Luca', 'Marta'];
  const round = { id: 'demo', title: 'Demo class',
    dates: ['Mon 11', 'Thu 14', 'Mon 18'].map(d => ({ d, seats: 2 })),
    students: names.map((name, i) => ({ name, turns: [2, 5, 9].includes(i) ? 1 : 0 })) };
  const seed = randomHex(32);
  sha256(seed).then(commitment => show(
    h('h1', {}, t('Your turn: what suits you?', 'Tocca a te: cosa ti va bene?')),
    h('p', { class: 'soft' }, t('A made-up class of 10. Past turns: you have 0. Nothing is sent anywhere.',
      'Una classe inventata di 10. Turni già fatti: tu 0. Nulla viene inviato.')),
    h('p', { class: 'mono' }, t('Seal published before voting: ', 'Sigillo pubblicato prima del voto: ') + commitment),
    h('div', { class: 'card' }, ballotForm(round, async prefs => {
      const ballots = names.map((_, s) => ({ s, salt: randomHex(8),
        p: s === 0 ? [...prefs] : round.dates.map(() => [0, 1, 1, 2, 2][crypto.getRandomValues(new Uint8Array(1))[0] % 5]) }));
      for (const b of ballots) b.receipt = await receiptFor(round.id, b);
      const proof = { round, seed, commitment, ballots, schedule: await draw(round, seed, ballots) };
      const memory = { commitment, receipt: ballots[0].receipt, setup: await setupPrint(round) };
      show(h('h1', {}, t('The draw is done', 'Sorteggio fatto')), results(proof, 0, memory, true));
      scrollTo(0, 0);
    }))));
}

async function roundPage(params) {
  const id = params.get('r'), key = params.get('k'), adminKey = params.get('a');
  const student = params.has('s') ? Number(params.get('s')) : null;
  const view = await call('/' + id);
  const slot = `r:${id}` + (student === null ? '' : `:${student}`);
  const memory = store.get(slot);
  if (!memory.commitment) {
    Object.assign(memory, { commitment: view.commitment, setup: await setupPrint(view.round) });
    store.set(slot, memory);
  }
  const head = [h('h1', {}, view.round.title),
    h('p', { class: 'mono' }, t('Seal: ', 'Sigillo: ') + view.commitment)];
  if (view.closed) return show(head, results(view, student, memory, false));

  const status = h('p', {}, t(`${view.voted.length} of ${view.round.students.length} have voted.`,
    `Hanno votato ${view.voted.length} su ${view.round.students.length}.`));
  if (student !== null && view.round.students[student]) {
    const send = async prefs => {
      const { receipt } = await call(`/${id}/ballot`, 'PUT', { student, key, prefs });
      store.set(slot, { receipt });
      await roundPage(params);
    };
    return show(head, status,
      view.voted.includes(student) && h('p', { class: 'card' }, memory.receipt
        ? t('Your ballot is in. You can change it until the round closes. Receipt: ', 'Scheda ricevuta. Puoi cambiarla fino alla chiusura. Ricevuta: ') + memory.receipt.slice(0, 16)
        : t('A ballot already exists for you. If it was not sent from another of your devices, tell the class.', 'Esiste già una scheda a tuo nome. Se non l’hai inviata tu da un altro dispositivo, avvisa la classe.')),
      h('div', { class: 'card' }, h('h2', {}, view.round.students[student].name), ballotForm(view.round, send)));
  }
  if (adminKey) {
    const keys = store.get('r:' + id).keys;
    const link = i => `${base()}#r=${id}&s=${i}&k=${keys[i]}`;
    const copy = value => guard(async () => { await navigator.clipboard.writeText(value); alert(t('Copied', 'Copiato')); });
    return show(head, status,
      h('div', { class: 'card' }, h('h2', {}, t('Rep panel', 'Pannello rappresentante')),
        keys ? h('ul', {}, view.round.students.map((s, i) => h('li', { class: 'row' }, h('strong', {}, s.name),
          view.voted.includes(i) ? '✔' : '…',
          h('button', { onclick: copy(link(i)) }, t('Copy private link', 'Copia link privato')))))
          : h('p', {}, t('Personal links are only on the device that created this round.', 'I link personali sono solo sul dispositivo che ha creato il giro.')),
        h('div', { class: 'row' },
          h('button', { onclick: copy(`${base()}#r=${id}`) }, t('Copy public link', 'Copia link pubblico')),
          h('button', { class: 'primary', onclick: guard(async () => {
            if (!confirm(t('Close voting and draw? This cannot be undone.', 'Chiudere il voto e sorteggiare? Non si può annullare.'))) return;
            await call(`/${id}/close`, 'POST', { adminKey });
            await roundPage(params);
          }) }, t('Close and draw', 'Chiudi e sorteggia')))));
  }
  show(head, status, h('p', {}, t('Voting is open. Use your private link to vote.', 'Il voto è aperto. Usa il tuo link privato per votare.')));
}

async function route() {
  const hash = location.hash.slice(1);
  try {
    if (hash === 'demo') demo();
    else if (hash.startsWith('r=')) await roundPage(new URLSearchParams(hash));
    else home();
  } catch (e) { show(h('p', { class: 'card' }, e.message), h('p', {}, h('a', { href: '#' }, 'Home'))); }
}
addEventListener('hashchange', route);
route();
