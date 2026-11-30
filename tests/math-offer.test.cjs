// node tests/math-offer.test.cjs
const assert = require('assert');
const { mathOffer, nextMathDue } = require('../analysis/math-offer.js');

let passed = 0;
function test(name, fn) { fn(); passed++; console.log('ok -', name); }
const at = (d, h, m = 0) => new Date(2026, 10, d, h, m); // November 2026, local time (Nov 30 is a Monday)
const base = { now: at(30, 14), calendarFree: true, activeMinutes: 5, night: false, mathMinutesToday: 0 };

test('next math deadline from Monday is Thursday homework', () => {
  const d = nextMathDue(at(30, 14));
  assert.equal(d.what, 'math homework');
  assert.equal(d.at.getDay(), 4);
  assert.ok(Math.abs(d.hours - (3 * 24 + 9 + 59 / 60)) < 0.01, `hours ${d.hours}`);
});

test('after Thursday homework, the Friday quiz is next', () => {
  assert.equal(nextMathDue(new Date(2026, 11, 4, 0, 30)).what, 'math quiz'); // Fri Dec 4, 00:30
});

test('offers on a free Monday afternoon with no math yet, and says why', () => {
  const r = mathOffer(base);
  assert.equal(r.offer, true);
  assert.equal(r.why, 'math homework due Thursday · no math yet today');
});

test('one full round of math today means no more offers', () => {
  assert.equal(mathOffer({ ...base, mathMinutesToday: 25 }).offer, false);
  assert.equal(mathOffer({ ...base, mathMinutesToday: 10 }).why, 'math homework due Thursday · 10 min of math so far today');
});

test('busy calendar, away from the computer, or already in a round: no offer', () => {
  assert.equal(mathOffer({ ...base, calendarFree: false }).why, 'calendar is busy');
  assert.equal(mathOffer({ ...base, activeMinutes: 0 }).why, 'not at the computer');
  assert.equal(mathOffer({ ...base, sessionRunning: true }).why, 'already in a round');
});

test('at night only when math is due within a day', () => {
  assert.equal(mathOffer({ ...base, now: at(30, 23), night: true }).offer, false);
  const thu = mathOffer({ ...base, now: new Date(2026, 11, 3, 21, 0), night: true }); // Thu 9 pm
  assert.equal(thu.offer, true);
  assert.equal(thu.why, 'math homework due in 3 h · no math yet today');
});

test('waits 45 min after an offer', () => {
  assert.equal(mathOffer({ ...base, minutesSinceOffer: 20 }).why, 'offered recently');
  assert.equal(mathOffer({ ...base, minutesSinceOffer: 50 }).offer, true);
});

test('no math deadline this week: no offer', () => {
  const r = mathOffer({ ...base }, { deadlines: [], oneOffs: [] });
  assert.equal(r.offer, false);
  assert.equal(r.why, 'no math due this week');
});

test('a one-off date (the final) counts as a math deadline', () => {
  const r = mathOffer({ ...base }, { deadlines: [], oneOffs: [{ what: 'math final', at: '2026-12-02T09:00' }] });
  assert.equal(r.offer, true);
  assert.equal(r.why, 'math final due Wednesday · no math yet today');
});

console.log(`\n${passed} passed`);
