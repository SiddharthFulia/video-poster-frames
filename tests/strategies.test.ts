import { describe, it, expect } from 'vitest';
import { buildThumbnailArgs } from '../src/strategies/thumbnail.js';
import { buildGridArgs, planGrid } from '../src/strategies/grid.js';
import {
  buildSceneChangeArgs,
  parseSceneTimestamps,
} from '../src/strategies/sceneChange.js';

describe('buildThumbnailArgs', () => {
  it('emits -y -i, thumbnail filter, -frames:v 1, mjpeg', () => {
    const args = buildThumbnailArgs(
      { strategy: 'thumbnail', input: 'in.mp4', width: 1280, quality: 80 },
      '/tmp/out.jpg.partial',
    );
    expect(args).toMatchInlineSnapshot(`
      [
        "-y",
        "-i",
        "in.mp4",
        "-vf",
        "thumbnail=100,scale=1280:-2",
        "-frames:v",
        "1",
        "-an",
        "-c:v",
        "mjpeg",
        "-q:v",
        "8",
        "-f",
        "image2",
        "/tmp/out.jpg.partial",
      ]
    `);
  });

  it('clamps sampleSize and supports webp + -n', () => {
    const args = buildThumbnailArgs(
      {
        strategy: 'thumbnail',
        input: 'in.mp4',
        sampleSize: 1000,
        format: 'webp',
        quality: 90,
        overwrite: false,
      },
      '/tmp/out.webp.partial',
    );
    expect(args[0]).toBe('-n');
    expect(args).toContain('-c:v');
    expect(args[args.indexOf('-c:v') + 1]).toBe('libwebp');
    expect(args).toContain('-quality');
    expect(args.join(' ')).toContain('thumbnail=500');
  });

  it('respects --seek (input seek)', () => {
    const args = buildThumbnailArgs(
      { strategy: 'thumbnail', input: 'in.mp4', seek: '00:00:10' },
      '/tmp/out.jpg.partial',
    );
    expect(args[1]).toBe('-ss');
    expect(args[2]).toBe('10');
  });
});

describe('planGrid + buildGridArgs', () => {
  it('plans 4x3 timestamps across a 60s clip', () => {
    const layout = planGrid(
      { strategy: 'grid', input: 'in.mp4' },
      60,
    );
    expect(layout.cols).toBe(4);
    expect(layout.rows).toBe(3);
    expect(layout.timestamps.length).toBe(12);
    expect(layout.timestamps[0]).toBeGreaterThan(0);
    expect(layout.timestamps[layout.timestamps.length - 1]).toBeLessThan(60);
  });

  it('builds one -ss/-i pair per tile + an xstack filter graph', () => {
    const layout = planGrid(
      { strategy: 'grid', input: 'in.mp4', cols: 2, rows: 2, tileWidth: 160, padding: 0 },
      10,
    );
    const args = buildGridArgs(
      { strategy: 'grid', input: 'in.mp4', cols: 2, rows: 2, tileWidth: 160, padding: 0 },
      '/tmp/grid.jpg.partial',
      layout,
    );
    expect(args.filter((a) => a === '-ss').length).toBe(4);
    expect(args.filter((a) => a === '-i').length).toBe(4);
    const fc = args[args.indexOf('-filter_complex') + 1];
    expect(fc).toContain('xstack=inputs=4');
    expect(fc).toContain('scale=160:-2');
    expect(fc).toContain('[out]');
    expect(args[args.indexOf('-map') + 1]).toBe('[out]');
    expect(args[args.indexOf('-frames:v') + 1]).toBe('1');
  });
});

describe('buildSceneChangeArgs', () => {
  it('uses select=gt(scene,X), showinfo, vsync vfr, numbered pattern', () => {
    const { args, pattern } = buildSceneChangeArgs(
      { strategy: 'sceneChange', input: 'in.mp4', threshold: 0.35 },
      '/tmp/scenes',
    );
    const filter = args[args.indexOf('-vf') + 1];
    expect(filter).toContain("select='gt(scene\\,0.35)'");
    expect(filter).toContain('showinfo');
    expect(args).toContain('-vsync');
    expect(args[args.indexOf('-vsync') + 1]).toBe('vfr');
    expect(pattern).toMatch(/scene-%04d\.jpg$/);
  });

  it('clamps threshold + supports webp', () => {
    const { args } = buildSceneChangeArgs(
      {
        strategy: 'sceneChange',
        input: 'in.mp4',
        threshold: 2,
        format: 'webp',
      },
      '/tmp/scenes',
    );
    const filter = args[args.indexOf('-vf') + 1];
    expect(filter).toContain('gt(scene\\,0.95)');
    expect(args[args.indexOf('-c:v') + 1]).toBe('libwebp');
  });
});

describe('parseSceneTimestamps', () => {
  it('extracts every pts_time:* it finds', () => {
    const stderr = `
      [Parsed_showinfo @ 0x1] n: 0 pts: 0 pts_time:0 ...
      [Parsed_showinfo @ 0x1] n: 1 pts: 1024 pts_time:1.5 ...
      [Parsed_showinfo @ 0x1] n: 2 pts: 2048 pts_time:3.25 ...
    `;
    expect(parseSceneTimestamps(stderr)).toEqual([0, 1.5, 3.25]);
  });

  it('returns empty for irrelevant input', () => {
    expect(parseSceneTimestamps('nothing here')).toEqual([]);
  });
});
