// Driver/Pumper Practice: study app for Nick. Progress saves on this device only.
const SECS = [
  ['Maintenance & inspection', 1, 45],
  ['Driving & positioning', 46, 113],
  ['Pumps & testing', 114, 170],
  ['Water supply & drafting', 171, 226],
  ['Hydraulics & relay', 227, 325],
  ['Foam', 326, 364],
  ['Standpipes & sprinklers', 365, 375],
];
const KEY = 'dpp.v1';
const BY = {};
QUESTIONS.forEach(q => { BY[q.n] = q; });
const ALL = QUESTIONS.map(q => q.n);
const secOf = n => SECS.findIndex(s => n >= s[1] && n <= s[2]);
const secIds = i => ALL.filter(n => n >= SECS[i][1] && n <= SECS[i][2]);
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const LETTERS = 'ABCD';

// hist: question number -> true/false (last answer). missed: numbers still in the missed pile.
let S = { hist: {}, missed: [], round: null, test: { count: 50, timer: false } };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) S = { ...S, ...s }; } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
  window.scrollTo(0, 0);
  if (id === 'home') drawHome();
}

function stats(ids) {
  let done = 0, right = 0;
  ids.forEach(n => { if (n in S.hist) { done++; if (S.hist[n]) right++; } });
  return { done, right, total: ids.length, pct: done ? Math.round(right / done * 100) : null };
}

/* ---------- Home ---------- */
function drawHome() {
  const a = stats(ALL);
  $('homeSub').textContent = `${ALL.length} questions · ${SECS.length} sections`;
  $('ring').style.setProperty('--p', a.pct || 0);
  $('ringPct').textContent = a.pct == null ? '–' : a.pct + '%';
  $('ovAnswered').textContent = `${a.done} of ${a.total} answered`;
  $('ovRight').textContent = a.done ? `${a.right} right on the last try` : 'Pick a section to start';
  $('ovBar').style.width = (a.done / a.total * 100) + '%';

  const R = S.round;
  $('resumeBtn').hidden = !R;
  if (R) $('resumeTxt').textContent = `${R.title} · question ${Math.min(R.i + 1, R.list.length)} of ${R.list.length}`;

  const m = S.missed.length;
  $('missedTxt').textContent = m ? `${m} to work on` : 'Nothing here yet';

  const rows = [['All sections', ALL, -1]].concat(SECS.map((s, i) => [s[0], secIds(i), i]));
  $('secList').innerHTML = rows.map(([name, ids, i]) => {
    const t = stats(ids);
    return `<button class="row" data-sec="${i}">
      <span class="t"><b>${esc(name)}</b>
        <span class="meta">${t.done}/${t.total} done${t.pct != null ? ` · ${t.pct}% right` : ''}</span>
        <span class="bar"><i style="width:${t.done / t.total * 100}%"></i></span></span>
      <svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button>`;
  }).join('');
}

$('secList').addEventListener('click', e => {
  const b = e.target.closest('.row');
  if (b) sectionSheet(+b.dataset.sec);
});
$('resumeBtn').onclick = () => { show('quiz'); render(); };
$('missedBtn').onclick = missedSheet;
$('testBtn').onclick = testSheet;
$('resetBtn').onclick = () => openSheet(`
  <h3>Reset all progress?</h3>
  <p class="muted">This clears every answer, score and the missed pile on this device. It can't be undone.</p>
  <div class="sheet-btns">
    <button class="btn primary" data-act="reset">Reset everything</button>
    <button class="btn" data-act="close">Cancel</button>
  </div>`, {
  reset() { S = { hist: {}, missed: [], round: null, test: S.test }; save(); closeSheet(); drawHome(); },
});

/* ---------- Sheets ---------- */
let acts = {};
function openSheet(html, actions) {
  $('sheetBody').innerHTML = html;
  acts = { close: closeSheet, ...actions };
  document.body.classList.add('sheet-open');
}
function closeSheet() { document.body.classList.remove('sheet-open'); }
$('sheetBg').onclick = closeSheet;
$('sheet').addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b && acts[b.dataset.act]) acts[b.dataset.act](b);
});

function sectionSheet(i) {
  const ids = i < 0 ? ALL : secIds(i);
  const name = i < 0 ? 'All sections' : SECS[i][0];
  const t = stats(ids);
  const notDone = ids.filter(n => !(n in S.hist));
  const missed = ids.filter(n => S.missed.includes(n));
  openSheet(`
    <h3>${esc(name)}</h3>
    <p class="muted">${t.total} questions · ${t.done} done${t.pct != null ? ` · ${t.pct}% right` : ''}</p>
    <div class="sheet-btns">
      <button class="btn primary" data-act="order">Start in order</button>
      <button class="btn" data-act="shuf">Shuffle</button>
      ${notDone.length && notDone.length < ids.length ? `<button class="btn" data-act="new">Only ones not done yet (${notDone.length})</button>` : ''}
      ${missed.length ? `<button class="btn" data-act="miss">Only ones I missed (${missed.length})</button>` : ''}
    </div>`, {
    order: () => start('practice', name, ids),
    shuf: () => start('practice', name, shuffle(ids)),
    new: () => start('practice', name, notDone),
    miss: () => start('missed', name + ' · missed', shuffle(missed)),
  });
}

function missedSheet() {
  const m = S.missed.slice().sort((a, b) => a - b);
  if (!m.length) return openSheet(`
    <h3>Missed pile</h3>
    <p class="muted empty">Any question answered wrong lands here. Get it right once and it comes off the pile.</p>
    <div class="sheet-btns"><button class="btn" data-act="close">OK</button></div>`);
  openSheet(`
    <h3>Missed pile</h3>
    <p class="muted">${m.length} question${m.length > 1 ? 's' : ''}. Get one right and it comes off the pile.</p>
    <div class="sheet-btns">
      <button class="btn primary" data-act="shuf">Shuffle</button>
      <button class="btn" data-act="order">In order</button>
    </div>`, {
    shuf: () => start('missed', 'Missed pile', shuffle(m)),
    order: () => start('missed', 'Missed pile', m),
  });
}

function testSheet() {
  const T = S.test;
  const seg = (key, vals, labels) => `<div class="seg" data-key="${key}">${vals.map((v, j) =>
    `<button data-act="seg" data-v="${v}" class="${String(T[key]) === String(v) ? 'on' : ''}">${labels[j]}</button>`).join('')}</div>`;
  openSheet(`
    <h3>Practice test</h3>
    <p class="muted">Random questions from every section. Answers are shown at the end.</p>
    <div class="lbl">Questions</div>
    ${seg('count', [25, 50, 100], ['25', '50', '100'])}
    <div class="lbl">Timer (1 minute per question)</div>
    ${seg('timer', [false, true], ['Off', 'On'])}
    <div class="sheet-btns"><button class="btn primary" data-act="go">Start test</button></div>`, {
    seg(b) {
      const key = b.parentNode.dataset.key;
      T[key] = key === 'count' ? +b.dataset.v : b.dataset.v === 'true';
      [...b.parentNode.children].forEach(x => x.classList.toggle('on', x === b));
      save();
    },
    go: () => start('test', `Practice test · ${T.count}`, shuffle(ALL).slice(0, T.count), T.timer ? T.count * 60000 : 0),
  });
}

/* ---------- Quiz ---------- */
function start(mode, title, list, ms) {
  if (!list.length) return;
  S.round = { mode, title, list, i: 0, picks: {}, end: ms ? Date.now() + ms : null };
  save(); closeSheet(); show('quiz'); render();
}

const R = () => S.round;
const cur = () => BY[R().list[R().i]];
const isTest = () => R().mode === 'test';

function render() {
  const r = R(), q = cur(), pick = r.picks[q.n], locked = !isTest() && pick != null;
  $('qTitle').textContent = r.title;
  $('qCount').textContent = `${r.i + 1} of ${r.list.length}`;
  $('qBar').style.width = ((r.i + (pick != null ? 1 : 0)) / r.list.length * 100) + '%';
  $('qTag').textContent = `#${q.n} · ${SECS[secOf(q.n)][0]}`;
  $('qText').textContent = q.q;
  $('opts').innerHTML = q.o.map((t, j) =>
    `<button class="opt" data-i="${j}"><span class="l">${LETTERS[j]}</span><span class="x">${esc(t)}</span></button>`).join('');
  $('fb').className = 'fb'; $('fb').textContent = '';
  if (isTest()) {
    if (pick != null) $('opts').children[pick].classList.add('pick');
  } else if (locked) mark(pick);
  if (!isTest()) {
    const done = Object.keys(r.picks).filter(n => r.picks[n] === BY[n].a).length;
    $('qRight').textContent = Object.keys(r.picks).length ? `${done}/${Object.keys(r.picks).length}` : '';
  }
  $('prevBtn').disabled = r.i === 0;
  $('nextBtn').disabled = pick == null;
  $('nextBtn').textContent = r.i === r.list.length - 1 ? 'Finish' : 'Next';
  tick();
}

function mark(pick) {
  const q = cur();
  [...$('opts').children].forEach((b, j) => {
    b.disabled = true;
    if (j === q.a) b.classList.add('ok'); else if (j === pick) b.classList.add('bad');
  });
  const ok = pick === q.a;
  $('fb').className = 'fb ' + (ok ? 'ok' : 'bad');
  $('fb').textContent = ok ? 'Correct.' : `Not quite. The answer is ${LETTERS[q.a]}.`;
}

function record(n, ok) {
  S.hist[n] = ok;
  if (ok) S.missed = S.missed.filter(x => x !== n);
  else if (!S.missed.includes(n)) S.missed.push(n);
}

function answer(j) {
  const r = R(), q = cur();
  if (!isTest() && r.picks[q.n] != null) return;
  r.picks[q.n] = j;
  if (isTest()) {
    [...$('opts').children].forEach((b, k) => b.classList.toggle('pick', k === j));
  } else {
    record(q.n, j === q.a);
    mark(j);
  }
  save();
  render();
}

$('opts').addEventListener('click', e => {
  const b = e.target.closest('.opt');
  if (b && !b.disabled) answer(+b.dataset.i);
});
$('nextBtn').onclick = () => {
  const r = R();
  if (r.picks[cur().n] == null) return;
  if (r.i >= r.list.length - 1) return finish();
  r.i++; save(); render(); window.scrollTo(0, 0);
};
$('prevBtn').onclick = () => { const r = R(); if (r.i > 0) { r.i--; save(); render(); window.scrollTo(0, 0); } };
$('quitBtn').onclick = () => openSheet(`
  <h3>Take a break?</h3>
  <p class="muted">Leave for now and pick up right here later, or end now and see your score.</p>
  <div class="sheet-btns">
    <button class="btn primary" data-act="later">Leave for now</button>
    <button class="btn" data-act="end">End and see score</button>
    <button class="btn" data-act="close">Keep going</button>
  </div>`, {
  later: () => { closeSheet(); show('home'); },
  end: () => { closeSheet(); finish(); },
});

// Test timer
let timerId = null;
function tick() {
  clearInterval(timerId);
  const r = R();
  if (!r || !isTest()) return;
  const el = $('qRight');
  if (!r.end) { el.textContent = ''; el.classList.remove('warn'); return; }
  const step = () => {
    if (!$('quiz').classList.contains('on') || !S.round) return clearInterval(timerId);
    const left = Math.max(0, S.round.end - Date.now());
    const s = Math.ceil(left / 1000);
    el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    el.classList.toggle('warn', s <= 60);
    if (!left) { clearInterval(timerId); finish(true); }
  };
  step();
  timerId = setInterval(step, 1000);
}

/* ---------- Results ---------- */
function finish(timeUp) {
  clearInterval(timerId);
  const r = R();
  if (!r) return show('home');
  const test = r.mode === 'test';
  if (test) r.list.forEach(n => { if (r.picks[n] != null) record(n, r.picks[n] === BY[n].a); });
  const answered = r.list.filter(n => r.picks[n] != null);
  const scored = test ? r.list : answered;
  if (!scored.length) { S.round = null; save(); return show('home'); }
  const right = scored.filter(n => r.picks[n] === BY[n].a).length;
  const wrong = scored.filter(n => r.picks[n] !== BY[n].a);
  const pct = Math.round(right / scored.length * 100);

  $('dRing').style.setProperty('--p', pct);
  $('dPct').textContent = pct + '%';
  $('dTitle').textContent = timeUp ? "Time's up" : pct >= 90 ? 'Great work' : pct >= 70 ? 'Nice job' : 'Keep at it';
  const skipped = r.list.length - answered.length;
  $('dTxt').textContent = `${right} of ${scored.length} right` +
    (test && skipped ? ` · ${skipped} not answered` : '') +
    (!test && answered.length < r.list.length ? ` · stopped at ${answered.length} of ${r.list.length}` : '');
  $('dRetry').hidden = !wrong.length;
  $('dRetry').onclick = () => start('missed', 'Retry misses', shuffle(wrong));
  $('dMissWrap').hidden = !wrong.length;
  $('dMiss').innerHTML = wrong.map(n => {
    const q = BY[n], p = r.picks[n];
    return `<div class="rv"><div class="n">#${n} · ${esc(SECS[secOf(n)][0])}</div>
      <div class="q">${esc(q.q)}</div>
      <div class="yours">${p == null ? 'No answer' : `You picked ${LETTERS[p]}. ${esc(q.o[p])}`}</div>
      <div class="right">${LETTERS[q.a]}. ${esc(q.o[q.a])}</div></div>`;
  }).join('');
  S.round = null; save();
  show('done');
}
$('dHome').onclick = () => show('home');

// Keyboard: 1-4 or A-D to answer, Enter for next
addEventListener('keydown', e => {
  if (!$('quiz').classList.contains('on') || document.body.classList.contains('sheet-open') || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase(), m = { 1: 0, 2: 1, 3: 2, 4: 3, a: 0, b: 1, c: 2, d: 3 };
  if (k in m) { answer(m[k]); e.preventDefault(); }
  else if (k === 'enter') { $('nextBtn').click(); e.preventDefault(); }
});

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
show('home');
