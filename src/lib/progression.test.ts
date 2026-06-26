import {
  bestEstimated1RM,
  detectPRs,
  estimate1RM,
  heaviestWeight,
  suggestNextTarget,
  totalVolume,
  type PerformedSet,
} from './progression';

const range = { min: 8, max: 12 };

describe('estimate1RM (Epley)', () => {
  it('returns the weight itself for a single rep', () => {
    expect(estimate1RM(100, 1)).toBe(100);
  });

  it('applies the Epley formula for multiple reps', () => {
    // 100 * (1 + 10/30) = 133.33…
    expect(estimate1RM(100, 10)).toBeCloseTo(133.333, 2);
  });

  it('guards against zero/negative inputs', () => {
    expect(estimate1RM(0, 5)).toBe(0);
    expect(estimate1RM(60, 0)).toBe(0);
  });
});

describe('bestEstimated1RM & heaviestWeight', () => {
  const sets: PerformedSet[] = [
    { weight: 100, reps: 5 },
    { weight: 80, reps: 12 },
    { weight: 110, reps: 1 },
  ];

  it('finds the best estimated 1RM across sets', () => {
    // 80*(1+12/30)=112 is the highest of {116.6, 112, 110}
    expect(bestEstimated1RM(sets)).toBeCloseTo(116.667, 2);
  });

  it('finds the heaviest weight lifted', () => {
    expect(heaviestWeight(sets)).toBe(110);
  });

  it('returns 0 for an empty list', () => {
    expect(bestEstimated1RM([])).toBe(0);
    expect(heaviestWeight([])).toBe(0);
  });
});

describe('suggestNextTarget (double progression)', () => {
  it('asks for a baseline when there is no history', () => {
    const s = suggestNextTarget([], range, 3, 2.5);
    expect(s.kind).toBe('first-time');
    expect(s.weight).toBe(0);
    expect(s.targetReps).toBe(range.min);
  });

  it('increases weight and resets reps when the top of the range is hit on all sets', () => {
    const last: PerformedSet[] = [
      { weight: 60, reps: 12 },
      { weight: 60, reps: 12 },
      { weight: 60, reps: 12 },
    ];
    const s = suggestNextTarget(last, range, 3, 2.5);
    expect(s.kind).toBe('increase-weight');
    expect(s.weight).toBe(62.5);
    expect(s.targetReps).toBe(8);
  });

  it('does not increase weight until enough sets reach the top', () => {
    const last: PerformedSet[] = [
      { weight: 60, reps: 12 },
      { weight: 60, reps: 12 },
    ]; // only 2 of the required 3 sets
    const s = suggestNextTarget(last, range, 3, 2.5);
    expect(s.kind).toBe('add-reps');
    expect(s.weight).toBe(60);
  });

  it('chases one more rep when inside the range', () => {
    const last: PerformedSet[] = [
      { weight: 60, reps: 9 },
      { weight: 60, reps: 9 },
      { weight: 60, reps: 8 },
    ];
    const s = suggestNextTarget(last, range, 3, 2.5);
    expect(s.kind).toBe('add-reps');
    expect(s.weight).toBe(60);
    // limited by the weakest set (8 reps) → aim for 9
    expect(s.targetReps).toBe(9);
  });

  it('caps the rep target at the top of the range', () => {
    const last: PerformedSet[] = [
      { weight: 60, reps: 11 },
      { weight: 60, reps: 11 },
      { weight: 60, reps: 11 },
    ];
    const s = suggestNextTarget(last, range, 3, 2.5);
    expect(s.targetReps).toBe(12);
  });

  it('rebuilds when sets fell below the bottom of the range', () => {
    const last: PerformedSet[] = [
      { weight: 60, reps: 6 },
      { weight: 60, reps: 5 },
    ];
    const s = suggestNextTarget(last, range, 3, 2.5);
    expect(s.kind).toBe('rebuild');
    expect(s.weight).toBe(60);
    expect(s.targetReps).toBe(8);
  });

  it('respects a custom increment', () => {
    const last: PerformedSet[] = [
      { weight: 100, reps: 12 },
      { weight: 100, reps: 12 },
      { weight: 100, reps: 12 },
    ];
    const s = suggestNextTarget(last, range, 3, 5);
    expect(s.weight).toBe(105);
  });
});

describe('detectPRs', () => {
  const date = '2026-06-26';

  it('returns nothing on the first ever session (no history)', () => {
    const current: PerformedSet[] = [{ weight: 100, reps: 5 }];
    expect(detectPRs(1, current, [], date)).toEqual([]);
  });

  it('detects a heaviest-weight PR', () => {
    const history: PerformedSet[] = [{ weight: 90, reps: 5 }];
    const current: PerformedSet[] = [{ weight: 95, reps: 3 }];
    const prs = detectPRs(1, current, history, date);
    expect(prs.some((p) => p.kind === 'weight' && p.value === 95)).toBe(true);
  });

  it('detects an estimated-1RM PR', () => {
    const history: PerformedSet[] = [{ weight: 100, reps: 3 }]; // e1RM 110
    const current: PerformedSet[] = [{ weight: 100, reps: 6 }]; // e1RM 120
    const prs = detectPRs(1, current, history, date);
    expect(prs.some((p) => p.kind === 'e1rm')).toBe(true);
  });

  it('detects a reps PR only at a previously used weight', () => {
    const history: PerformedSet[] = [{ weight: 80, reps: 8 }];
    const current: PerformedSet[] = [{ weight: 80, reps: 10 }];
    const prs = detectPRs(1, current, history, date);
    const repsPR = prs.find((p) => p.kind === 'reps');
    expect(repsPR).toBeDefined();
    expect(repsPR?.value).toBe(10);
    expect(repsPR?.context).toBe(80);
  });

  it('does not fire when nothing was beaten', () => {
    const history: PerformedSet[] = [{ weight: 100, reps: 10 }];
    const current: PerformedSet[] = [{ weight: 90, reps: 8 }];
    expect(detectPRs(1, current, history, date)).toEqual([]);
  });
});

describe('totalVolume', () => {
  it('sums weight × reps', () => {
    expect(
      totalVolume([
        { weight: 100, reps: 5 },
        { weight: 60, reps: 10 },
      ])
    ).toBe(1100);
  });
});
