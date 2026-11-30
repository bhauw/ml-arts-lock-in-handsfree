# Offer model, run 2026-11-29

```
Log: 2402 rows, 2255 not-studying minutes, 51 of them within 30 min of a start, 11 starts over 11 days.
Real offers: 46 shown → 3 accepted, 29 dismissed, 14 ignored (6.5% yes).

Leave-one-day-out (good moments caught / minutes flagged):
  2026-11-19  rows  45  good moments  11  rule 0/6  learned 2/6
  2026-11-20  rows 477  good moments  20  rule 0/16  learned 0/16
  2026-11-21  rows 269  good moments   0  rule 0/27  learned 0/27
  2026-11-22  rows 165  good moments   0  rule 0/53  learned 0/53
  2026-11-23  rows 360  good moments   3  rule 1/72  learned 0/72
  2026-11-24  rows 248  good moments   3  rule 1/49  learned 0/49
  2026-11-25  rows  84  good moments   0  rule 0/17  learned 0/17
  2026-11-26  rows 166  good moments   0  rule 0/0  learned 0/0
  2026-11-27  rows  88  good moments   0  rule 0/0  learned 0/0
  2026-11-28  rows 209  good moments   0  rule 0/80  learned 0/80
  2026-11-29  rows 144  good moments  14  rule 1/67  learned 7/67

RULE     3/387 flagged minutes led to studying = 0.8%
LEARNED  9/387 flagged minutes led to studying = 2.3%
Base rate (any random minute): 2.3%

What the model leans on (trained on all days, + = more likely to study soon):
  -2.22  night
  -2.09  behind-ness
  -1.61  active min
  +1.47  due count
  -0.93  free time
  +0.87  hour cos
  -0.71  idle
  -0.54  study app open
  -0.29  hour sin
  -0.23  weekend
  +0.23  due soon (log h)
  -0.03  calendar free
```

## What this says (honest read)
- The hand-written rule picked 387 minutes to offer; only 3 (0.8%) were followed by her studying within 30 min. That's worse than picking minutes at random (2.3%).
- The learned model, given the same 387 offers, caught 9 (2.3%): 3x the rule, but only equal to random. 7 of its 9 hits are from one day (11/29).
- So: the rule is offering at the wrong moments, and 11 study starts over 11 days isn't enough for a model to learn the right ones yet. Real "yes" clicks: 3 of 46.
- What it leans on: less likely to study at night, when very behind, or after long unbroken laptop use; more likely when several things are due. "Behind = less likely" fits avoidance, which is the whole problem the app is for.
- For 12/4: present it as a one-person, two-week, small-sample test of learned vs rules. Not "it learns for everyone". More logging days (and starting sessions from the offer) are what would change the result.
