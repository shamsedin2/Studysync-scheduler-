import { describe, expect, it } from 'vitest';
import { minuteTick, niceMinuteScale } from './chartScale';

describe('chart scale (SSS-10)', () => {
  it('rounds the axis up to clean minute steps', () => {
    expect(niceMinuteScale(0)).toEqual({ max: 15, ticks: [0, 15] });
    expect(niceMinuteScale(50)).toEqual({ max: 60, ticks: [0, 15, 30, 45, 60] });
    expect(niceMinuteScale(100)).toEqual({ max: 120, ticks: [0, 30, 60, 90, 120] });
    expect(niceMinuteScale(200)).toEqual({ max: 240, ticks: [0, 60, 120, 180, 240] });
  });

  it('labels ticks in minutes then hours', () => {
    expect([0, 30, 60, 90, 120].map(minuteTick)).toEqual(['0', '30 min', '1 h', '1.5 h', '2 h']);
  });
});
