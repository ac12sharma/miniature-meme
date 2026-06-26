import {
  currentStreak,
  getScheduledDay,
  isRestDay,
  last7DaysActivity,
  nextRotationIndex,
  orderedDays,
  peekNextRotatingDay,
  workoutsInLastNDays,
} from './scheduling';
import type { Split, SplitDay } from '@/types';

function day(id: number, name: string, orderIndex: number, restDay = false): SplitDay {
  return { id, splitId: 1, name, orderIndex, restDay };
}

const push = day(10, 'Push', 0);
const pull = day(11, 'Pull', 1);
const legs = day(12, 'Legs', 2);
const rest = day(13, 'Rest', 3, true);
const days = [legs, push, rest, pull]; // intentionally unordered

function makeSplit(partial: Partial<Split>): Split {
  return {
    id: 1,
    name: 'PPL',
    isActive: true,
    scheduleMode: 'rotating',
    rotationIndex: 0,
    weekdayMap: {},
    ...partial,
  };
}

// Friday 26 June 2026 (local). getDay() === 5.
const friday = new Date(2026, 5, 26);

describe('orderedDays', () => {
  it('sorts by orderIndex without mutating input', () => {
    const result = orderedDays(days);
    expect(result.map((d) => d.name)).toEqual(['Push', 'Pull', 'Legs', 'Rest']);
    expect(days[0]).toBe(legs); // original untouched
  });
});

describe('getScheduledDay — rotating', () => {
  it('returns the day at the rotation pointer', () => {
    const split = makeSplit({ scheduleMode: 'rotating', rotationIndex: 1 });
    expect(getScheduledDay(split, days, friday)?.name).toBe('Pull');
  });

  it('wraps the pointer around the day list', () => {
    const split = makeSplit({ scheduleMode: 'rotating', rotationIndex: 5 }); // 5 % 4 = 1
    expect(getScheduledDay(split, days, friday)?.name).toBe('Pull');
  });

  it('treats an explicit rest day in the rotation as null', () => {
    // ordered: Push(0) Pull(1) Legs(2) Rest(3) → index 3 is the rest day
    const split = makeSplit({ scheduleMode: 'rotating', rotationIndex: 3 });
    expect(getScheduledDay(split, days, friday)).toBeNull();
    expect(isRestDay(split, days, friday)).toBe(true);
  });
});

describe('getScheduledDay — fixed', () => {
  it('maps the calendar weekday to a split day', () => {
    // Friday (5) → Legs
    const split = makeSplit({ scheduleMode: 'fixed', weekdayMap: { 5: legs.id } });
    expect(getScheduledDay(split, days, friday)?.name).toBe('Legs');
  });

  it('returns null for an unmapped weekday (implicit rest)', () => {
    const split = makeSplit({ scheduleMode: 'fixed', weekdayMap: { 1: push.id } });
    expect(getScheduledDay(split, days, friday)).toBeNull();
  });
});

describe('nextRotationIndex', () => {
  it('advances and wraps', () => {
    expect(nextRotationIndex(0, 4)).toBe(1);
    expect(nextRotationIndex(3, 4)).toBe(0);
  });

  it('is a no-op with no days', () => {
    expect(nextRotationIndex(2, 0)).toBe(2);
  });
});

describe('peekNextRotatingDay', () => {
  it('returns the day after the current pointer', () => {
    const split = makeSplit({ rotationIndex: 0 }); // current Push → next Pull
    expect(peekNextRotatingDay(split, days)?.name).toBe('Pull');
  });
});

describe('currentStreak', () => {
  const today = new Date(2026, 5, 26); // Fri

  it('counts consecutive days ending today', () => {
    const dates = ['2026-06-26', '2026-06-25', '2026-06-24'];
    expect(currentStreak(dates, today)).toBe(3);
  });

  it('keeps the streak alive when today is not trained yet', () => {
    const dates = ['2026-06-25', '2026-06-24'];
    expect(currentStreak(dates, today)).toBe(2);
  });

  it('is zero when neither today nor yesterday was trained', () => {
    const dates = ['2026-06-23'];
    expect(currentStreak(dates, today)).toBe(0);
  });

  it('stops at the first gap', () => {
    const dates = ['2026-06-26', '2026-06-25', '2026-06-23'];
    expect(currentStreak(dates, today)).toBe(2);
  });

  it('handles no history', () => {
    expect(currentStreak([], today)).toBe(0);
  });
});

describe('workoutsInLastNDays', () => {
  const today = new Date(2026, 5, 26);

  it('counts distinct trained days in the window', () => {
    // window is 20→26 Jun; 26, 24, 20 fall inside, 01 does not
    const dates = ['2026-06-26', '2026-06-24', '2026-06-20', '2026-06-01'];
    expect(workoutsInLastNDays(dates, 7, today)).toBe(3);
  });
});

describe('last7DaysActivity', () => {
  const today = new Date(2026, 5, 26);

  it('returns 7 days oldest→newest with today flagged', () => {
    const result = last7DaysActivity(['2026-06-26', '2026-06-22'], today);
    expect(result).toHaveLength(7);
    expect(result[6].isToday).toBe(true);
    expect(result[6].trained).toBe(true);
    expect(result[2].date).toBe('2026-06-22');
    expect(result[2].trained).toBe(true);
    expect(result[5].trained).toBe(false);
  });
});
