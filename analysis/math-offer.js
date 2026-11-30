// The math offer: lock in only offers a focus round for MATH.
// Why (Lucy, 11/30): homework she likes gets done in spare time anyway. Math is the
// one she avoids, and it needs real thinking, so that's what needs a protected round.
// The old rule offered whenever *anything* was due, so in finals season it nudged
// her toward projects she'd do anyway (3 of 46 offers accepted).
//
// Pure functions (no app, no real clock) so they can be tested in node and
// copied into the lock in app's Offer.swift.
(function (root) {
  // Math deadlines, in the computer's local time. weekday: 0 = Sun … 6 = Sat.
  const MATH_DEADLINES = [
    { what: 'math homework', weekday: 4, hour: 23, minute: 59 }, // Thursdays (edit if it moves)
    { what: 'math quiz', weekday: 5, hour: 23, minute: 59 },     // every Friday
  ];
  // One-off math dates, e.g. { what: 'math final', at: '2026-12-15T09:00' }
  const MATH_ONE_OFFS = [];

  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  const OPTIONS = {
    dueWithinHours: 7 * 24,   // math is due this week
    enoughMathMinutes: 25,    // one full round of math today: leave her alone
    minActiveMinutes: 2,      // she's actually at the computer
    nightWithinHours: 24,     // at night, only if math is due within a day
    quietMinutes: 45,         // after an offer (taken or not), wait this long
  };

  // The next math deadline after `now`: { what, at: Date, hours }
  function nextMathDue(now, deadlines = MATH_DEADLINES, oneOffs = MATH_ONE_OFFS) {
    const found = [];
    for (const d of deadlines) {
      for (let k = 0; k <= 7; k++) {
        const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k, d.hour, d.minute);
        if (at.getDay() === d.weekday && at > now) { found.push({ what: d.what, at }); break; }
      }
    }
    for (const o of oneOffs) { const at = new Date(o.at); if (at > now) found.push({ what: o.what, at }); }
    if (!found.length) return null;
    found.sort((a, b) => a.at - b.at);
    return { ...found[0], hours: (found[0].at - now) / 3600000 };
  }

  // s: { now: Date, calendarFree, activeMinutes, night, sessionRunning,
  //      mathMinutesToday, minutesSinceOffer }
  // → { offer: true/false, why: the reason, in words, due: next math deadline }
  function mathOffer(s, options) {
    const o = Object.assign({}, OPTIONS, options || {});
    const due = nextMathDue(s.now, o.deadlines, o.oneOffs);
    const no = why => ({ offer: false, why, due });
    if (s.sessionRunning) return no('already in a round');
    if (!due || due.hours > o.dueWithinHours) return no('no math due this week');
    if ((s.mathMinutesToday || 0) >= o.enoughMathMinutes) return no('already did math today');
    if (!s.calendarFree) return no('calendar is busy');
    if ((s.activeMinutes || 0) < o.minActiveMinutes) return no('not at the computer');
    if (s.night && due.hours > o.nightWithinHours) return no('night, and math is not due tomorrow');
    if ((s.minutesSinceOffer ?? Infinity) < o.quietMinutes) return no('offered recently');
    const when = due.hours < 24 ? `due in ${Math.max(1, Math.round(due.hours))} h` : `due ${DAYS[due.at.getDay()]}`;
    const done = s.mathMinutesToday ? `${Math.round(s.mathMinutesToday)} min of math so far today` : 'no math yet today';
    return { offer: true, why: `${due.what} ${when} · ${done}`, due };
  }

  const api = { mathOffer, nextMathDue, MATH_DEADLINES, MATH_ONE_OFFS, OPTIONS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MathOffer = api;
})(this);
