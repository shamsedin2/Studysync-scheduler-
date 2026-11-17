const {
  parseDayKey,
  isDayKey,
  addDays,
  localDayKey,
  localHour,
  dayIndex,
  startOfLocalDay,
} = require('../../src/utils/dayKeys');

describe('dayKeys', () => {
  it('validates YYYY-MM-DD keys, rejecting impossible dates', () => {
    expect(isDayKey('2026-11-16')).toBe(true);
    expect(isDayKey('2026-02-31')).toBe(false);
    expect(isDayKey('11/16/2026')).toBe(false);
    expect(isDayKey(undefined)).toBe(false);
    expect(parseDayKey('2026-11-16')).toBe(Date.UTC(2026, 10, 16));
  });

  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it("converts instants to the student's local day and hour", () => {
    const instant = '2026-11-17T02:30:00Z'; // 9:30 PM Monday in New York
    expect(localDayKey(instant, 300)).toBe('2026-11-16');
    expect(localHour(instant, 300)).toBe(21);
    expect(localDayKey(instant, 0)).toBe('2026-11-17');
  });

  it('counts whole days from a start key', () => {
    expect(dayIndex('2026-11-18T12:00:00Z', '2026-11-16', 0)).toBe(2);
    expect(dayIndex('2026-11-15T12:00:00Z', '2026-11-16', 0)).toBe(-1);
  });

  it('finds the UTC instant a local day starts at', () => {
    expect(startOfLocalDay('2026-11-16', 300).toISOString()).toBe('2026-11-16T05:00:00.000Z');
  });
});
