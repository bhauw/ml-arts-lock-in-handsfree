// Learned vs rules: would a small model trained on Lucy's own log pick better
// moments to offer a study session than the hand-written rule?
// Run: node analysis/offer-model.cjs [path/to/lockin-log.jsonl]
// Honest scope: one person, ~2 weeks, a handful of real starts. A small-sample test, not "it learns for everyone".
//
// 11/30 update: the first run showed the old rule offered for the wrong work
// (anything due → finals projects she does anyway). The offer is now about MATH
// only (math-offer.js), so this also scores the math rule, and the learned model
// gets "hours until the next math deadline" as a feature.
const fs = require('fs'), os = require('os'), path = require('path');
const { mathOffer, nextMathDue } = require('./math-offer.js');
const LOG = process.argv[2] || path.join(os.homedir(), 'Library/Application Support/StudyTimerBar/lockin-log.jsonl');
const rows = fs.readFileSync(LOG, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)).sort((a, b) => a.ts - b.ts);
const WINDOW = 30 * 60; // "she started studying within 30 min" = a good moment

// Times a study session began: explicit start/accept, or a snapshot flipping to running.
// If the app tags sessions with a subject, only MATH starts count as a good moment;
// older logs have no subject, so every start counts (and the report says so).
const subjectOf = r => [r.subject, r.label, r.task, r.title, r.signals && r.signals.subject].filter(Boolean).join(' ');
const MATH_ONLY = rows.some(r => (r.event === 'start' || r.event === 'accept') && subjectOf(r));
const starts = [];
let wasRunning = false;
for (const r of rows) {
  const run = !!(r.signals && r.signals.sessionRunning);
  const began = r.event === 'start' || r.event === 'accept' || (r.event === 'snapshot' && run && !wasRunning);
  if (began && (!MATH_ONLY || /math/i.test(subjectOf(r)))) starts.push(r.ts);
  if (r.event === 'snapshot') wasRunning = run;
}
const day = ts => new Date(ts * 1000).toLocaleDateString('en-CA');
const data = rows.filter(r => r.event === 'snapshot' && !r.signals.sessionRunning).map(r => {
  const s = r.signals, due = nextMathDue(new Date(r.ts * 1000));
  return { s, ts: r.ts, mathDueH: due ? due.hours : 168, day: day(r.ts), y: starts.some(t => t > r.ts && t - r.ts <= WINDOW) ? 1 : 0 };
});

// The new rule (math-offer.js): math due this week, no full math round today,
// calendar free, at the computer, and at night only if math is due tomorrow.
// (The 45-min quiet time is left out here: this scores which minutes it picks.)
const mathRule = d => mathOffer({ now: new Date(d.ts * 1000), calendarFree: d.s.calendarFree, activeMinutes: d.s.activeMinutes,
  night: d.s.night, mathMinutesToday: d.s.mathMinutesToday || 0 }).offer;

// The rule the app uses today (Offer.swift): free on the calendar, 2+ min active,
// something due, and at night only if behind (pressure >= 0.6).
const rule = s => s.calendarFree && s.activeMinutes >= 2 && s.dueCount7d > 0 && (!s.night || (s.pressure || 0) >= 0.6);

const STUDY_APPS = /(notion|pages|word|figma|xcode|code|brightspace|gradescope|docs\.google|nyu)/i;
const features = d => {
  const s = d.s, h = (s.hour || 0) / 24 * 2 * Math.PI;
  return [1, Math.sin(h), Math.cos(h), s.calendarFree ? 1 : 0, Math.min(s.freeMinutes || 0, 240) / 240,
    Math.min(s.activeMinutes || 0, 60) / 60, Math.min(s.idleSeconds || 0, 120) / 120,
    Math.log1p(Math.max(0, s.dueInHours ?? 168)) / 5, Math.min(s.dueCount7d || 0, 8) / 8,
    Math.min(s.pressure || 0, 2) / 2, s.night ? 1 : 0, (s.weekday === 1 || s.weekday === 7) ? 1 : 0,
    STUDY_APPS.test(`${s.frontApp || ''} ${s.browserDomain || ''}`) ? 1 : 0,
    Math.log1p(Math.min(d.mathDueH, 168)) / 5];
};
const NAMES = ['bias', 'hour sin', 'hour cos', 'calendar free', 'free time', 'active min', 'idle', 'due soon (log h)', 'due count', 'behind-ness', 'night', 'weekend', 'study app open', 'math due soon (log h)'];

// Logistic regression, plain gradient descent, L2. Positives weighted up (they're rare).
function train(set) {
  const w = new Array(NAMES.length).fill(0), pos = set.filter(d => d.y).length || 1;
  const wPos = (set.length - pos) / pos;
  for (let ep = 0; ep < 400; ep++) {
    const g = new Array(w.length).fill(0);
    for (const d of set) {
      const x = features(d), p = 1 / (1 + Math.exp(-x.reduce((a, v, i) => a + v * w[i], 0)));
      const k = (p - d.y) * (d.y ? wPos : 1);
      x.forEach((v, i) => g[i] += k * v);
    }
    w.forEach((_, i) => w[i] -= 0.5 * (g[i] / set.length + 0.01 * w[i]));
  }
  return w;
}
const score = (w, d) => 1 / (1 + Math.exp(-features(d).reduce((a, v, i) => a + v * w[i], 0)));

// Leave one day out: train on the other days, test on the held-out day.
// To be fair, the model gets the same number of "offers" per day as the rule made that day.
const days = [...new Set(data.map(d => d.day))];
let R = { fire: 0, hit: 0 }, L = { fire: 0, hit: 0 }, M = { fire: 0, hit: 0 }, lines = [];
for (const dd of days) {
  const test = data.filter(d => d.day === dd), trainSet = data.filter(d => d.day !== dd);
  if (!trainSet.some(d => d.y)) continue;
  const w = train(trainSet);
  const rFire = test.filter(d => rule(d.s));
  const lFire = [...test].sort((a, b) => score(w, b) - score(w, a)).slice(0, rFire.length);
  const mFire = test.filter(mathRule);
  const rh = rFire.filter(d => d.y).length, lh = lFire.filter(d => d.y).length, mh = mFire.filter(d => d.y).length;
  R.fire += rFire.length; R.hit += rh; L.fire += lFire.length; L.hit += lh; M.fire += mFire.length; M.hit += mh;
  lines.push(`${dd}  rows ${String(test.length).padStart(3)}  good moments ${String(test.filter(d => d.y).length).padStart(3)}  rule ${rh}/${rFire.length}  learned ${lh}/${lFire.length}  math rule ${mh}/${mFire.length}`);
}
const pct = (a, b) => b ? (100 * a / b).toFixed(1) + '%' : 'n/a';
const ev = e => rows.filter(r => r.event === e).length;
const wAll = train(data);
console.log(`Log: ${rows.length} rows, ${data.length} not-studying minutes, ${data.filter(d => d.y).length} of them within 30 min of a start, ${starts.length} starts over ${days.length} days.`);
console.log(MATH_ONLY
  ? 'Good moment = a MATH session started within 30 min (sessions are tagged with a subject).'
  : 'Good moment = ANY session started within 30 min: this log has no subject on sessions yet, so it can\'t tell math from other work.');
console.log(`Real offers: ${ev('offer')} shown → ${ev('accept')} accepted, ${ev('dismiss')} dismissed, ${ev('ignored')} ignored (${pct(ev('accept'), ev('offer'))} yes).\n`);
console.log('Leave-one-day-out (good moments caught / minutes flagged):');
lines.forEach(l => console.log('  ' + l));
console.log(`\nRULE     ${R.hit}/${R.fire} flagged minutes led to studying = ${pct(R.hit, R.fire)}`);
console.log(`LEARNED  ${L.hit}/${L.fire} flagged minutes led to studying = ${pct(L.hit, L.fire)}`);
console.log(`MATH     ${M.hit}/${M.fire} flagged minutes led to studying = ${pct(M.hit, M.fire)}  (new math-only rule)`);
console.log(`Base rate (any random minute): ${pct(data.filter(d => d.y).length, data.length)}`);
console.log('\nWhat the model leans on (trained on all days, + = more likely to study soon):');
NAMES.map((n, i) => [n, wAll[i]]).slice(1).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
  .forEach(([n, v]) => console.log(`  ${v >= 0 ? '+' : '-'}${Math.abs(v).toFixed(2)}  ${n}`));
