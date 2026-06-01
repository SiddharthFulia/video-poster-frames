import { describe, it, expect } from 'vitest';
import {
  parseTimecode,
  formatTimecode,
  evenlySpacedTimestamps,
} from '../src/utils/timecodes.js';

describe('parseTimecode', () => {
  it('passes numbers through', () => {
    expect(parseTimecode(0)).toBe(0);
    expect(parseTimecode(12.5)).toBe(12.5);
  });

  it('parses SS', () => {
    expect(parseTimecode('30')).toBe(30);
    expect(parseTimecode('30.5')).toBe(30.5);
  });

  it('parses MM:SS', () => {
    expect(parseTimecode('01:30')).toBe(90);
    expect(parseTimecode('00:00.5')).toBe(0.5);
  });

  it('parses HH:MM:SS.ss', () => {
    expect(parseTimecode('01:02:03')).toBe(3723);
    expect(parseTimecode('00:00:00.250')).toBeCloseTo(0.25, 5);
  });

  it('throws on garbage', () => {
    expect(() => parseTimecode('')).toThrow();
    expect(() => parseTimecode('abc')).toThrow();
    expect(() => parseTimecode('1:2:3:4')).toThrow();
    expect(() => parseTimecode(-1)).toThrow();
    expect(() => parseTimecode('00:70:00')).toThrow();
  });
});

describe('formatTimecode', () => {
  it('formats seconds → HH:MM:SS.sss', () => {
    expect(formatTimecode(0)).toBe('00:00:00.000');
    expect(formatTimecode(3723.5)).toBe('01:02:03.500');
  });

  it('throws on negative', () => {
    expect(() => formatTimecode(-1)).toThrow();
  });
});

describe('evenlySpacedTimestamps', () => {
  it('returns empty for count <= 0', () => {
    expect(evenlySpacedTimestamps(10, 0)).toEqual([]);
    expect(evenlySpacedTimestamps(10, -3)).toEqual([]);
  });

  it('handles count = 1', () => {
    const ts = evenlySpacedTimestamps(10, 1);
    expect(ts.length).toBe(1);
    expect(ts[0]).toBeGreaterThan(0);
    expect(ts[0]).toBeLessThan(10);
  });

  it('returns monotonic increasing values inset from edges', () => {
    const ts = evenlySpacedTimestamps(100, 5);
    expect(ts.length).toBe(5);
    expect(ts[0]).toBeGreaterThan(0);
    expect(ts[ts.length - 1]).toBeLessThan(100);
    for (let i = 1; i < ts.length; i++) {
      expect(ts[i]).toBeGreaterThan(ts[i - 1]);
    }
  });

  it('returns zeros for zero-duration input', () => {
    const ts = evenlySpacedTimestamps(0, 4);
    expect(ts).toEqual([0, 0, 0, 0]);
  });
});
