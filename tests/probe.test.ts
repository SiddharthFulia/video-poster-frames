import { describe, it, expect, beforeAll } from 'vitest';
import path from 'node:path';
import { promises as fs } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { probe, parseRationalFps } from '../src/ffmpeg/probe.js';
import { ensureFixture } from './_helpers.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const fixturesDir = path.resolve(here, '..', 'fixtures');
const sample1s = path.join(fixturesDir, 'sample-1s.mp4');

describe('parseRationalFps', () => {
  it('parses "30/1"', () => {
    expect(parseRationalFps('30/1')).toBe(30);
  });
  it('parses "30000/1001"', () => {
    expect(parseRationalFps('30000/1001')).toBeCloseTo(29.97, 1);
  });
  it('returns 0 for empty / N/A / 0/0', () => {
    expect(parseRationalFps('')).toBe(0);
    expect(parseRationalFps('N/A')).toBe(0);
    expect(parseRationalFps('0/0')).toBe(0);
    expect(parseRationalFps(undefined)).toBe(0);
  });
});

describe('probe (against fixture)', () => {
  beforeAll(async () => {
    await ensureFixture(sample1s, 1);
  }, 60_000);

  it('returns sane info for a known clip', async () => {
    const stat = await fs.stat(sample1s).catch(() => null);
    if (!stat) {
      console.warn('Skipping probe test — fixture missing (ffmpeg not available?)');
      return;
    }
    const info = await probe(sample1s);
    expect(info.width).toBeGreaterThan(0);
    expect(info.height).toBeGreaterThan(0);
    expect(info.fps).toBeGreaterThan(0);
    expect(info.durationSeconds).toBeGreaterThan(0);
    expect(typeof info.codec).toBe('string');
  });
});
