import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { SceneChangeOptions } from '../types/Options.js';
import type { ExtractResult, ExtractedFrame, ProbeInfo } from '../types/Result.js';
import { runOrThrow } from '../ffmpeg/run.js';
import { codecArgs, qualityArgs } from '../ffmpeg/quality.js';
import { ensureDir } from '../utils/safeWrite.js';
import { formatExtension } from '../utils/output.js';

export function buildSceneChangeArgs(
  opts: SceneChangeOptions,
  outputDir: string,
): { args: string[]; pattern: string } {
  const format = opts.format ?? 'jpg';
  const ext = formatExtension(format);
  const threshold = clampFloat(opts.threshold ?? 0.4, 0.05, 0.95);
  const width = opts.width;

  const filterChain: string[] = [`select='gt(scene\\,${threshold})'`];
  if (width && width > 0) {
    filterChain.push(`scale=${Math.round(width)}:-2`);
  }
  // showinfo prints pts_time:X.XXX per emitted frame → we parse it from stderr
  filterChain.push('showinfo');

  const pattern = path.join(outputDir, `scene-%04d${ext}`);

  const args: string[] = [
    '-y',
    '-i',
    opts.input,
    '-vf',
    filterChain.join(','),
    '-vsync',
    'vfr',
    '-an',
    ...codecArgs(format),
    ...qualityArgs(format, opts.quality),
    pattern,
  ];

  if (opts.overwrite === false) {
    args[0] = '-n';
  }

  return { args, pattern };
}

/** Extract `pts_time:X.XXX` values from ffmpeg `showinfo` stderr output. */
export function parseSceneTimestamps(stderr: string): number[] {
  const out: number[] = [];
  const re = /pts_time:([0-9]+(?:\.[0-9]+)?)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(stderr)) !== null) {
    const t = Number(m[1]);
    if (Number.isFinite(t)) out.push(t);
  }
  return out;
}

export async function runSceneChange(
  opts: SceneChangeOptions,
  outputDir: string,
  probeInfo: ProbeInfo,
): Promise<ExtractResult> {
  await ensureDir(path.join(outputDir, '.placeholder'));
  await fs.mkdir(outputDir, { recursive: true });

  const { args } = buildSceneChangeArgs(opts, outputDir);
  const ffmpeg = opts.ffmpegPath ?? 'ffmpeg';
  const maxFrames = clampInt(opts.maxFrames ?? 50, 1, 1000);
  const minGap = Math.max(0, opts.minGapSeconds ?? 1);

  const start = Date.now();
  const result = await runOrThrow(ffmpeg, args);

  // ffmpeg numbers files sequentially regardless of source ts — sort to match showinfo order
  const ext = formatExtension(opts.format ?? 'jpg');
  const all = (await fs.readdir(outputDir))
    .filter((f) => f.startsWith('scene-') && f.endsWith(ext))
    .sort();

  const timestamps = parseSceneTimestamps(result.stderr);

  // pad with 0 if showinfo gave fewer entries than files (rare, older ffmpeg)
  let frames: ExtractedFrame[] = [];
  for (let i = 0; i < all.length; i++) {
    frames.push({
      path: path.join(outputDir, all[i]),
      timestampSeconds: timestamps[i] ?? 0,
    });
  }

  if (minGap > 0 && frames.length > 1) {
    const kept: ExtractedFrame[] = [frames[0]];
    for (let i = 1; i < frames.length; i++) {
      const prev = kept[kept.length - 1].timestampSeconds ?? 0;
      const curr = frames[i].timestampSeconds ?? 0;
      if (curr - prev >= minGap) {
        kept.push(frames[i]);
      } else {
        // delete rejected file so on-disk dir matches the returned result
        await fs.unlink(frames[i].path).catch(() => undefined);
      }
    }
    frames = kept;
  }

  if (frames.length > maxFrames) {
    const dropped = frames.slice(maxFrames);
    frames = frames.slice(0, maxFrames);
    await Promise.all(
      dropped.map((f) => fs.unlink(f.path).catch(() => undefined)),
    );
  }

  await Promise.all(
    frames.map(async (f) => {
      try {
        f.bytes = (await fs.stat(f.path)).size;
      } catch {
        /* ignore */
      }
    }),
  );

  return {
    strategy: 'sceneChange',
    source: probeInfo,
    frames,
    command: [ffmpeg, ...args],
    elapsedMs: Date.now() - start,
  };
}

function clampInt(n: number, lo: number, hi: number): number {
  if (!Number.isFinite(n)) return lo;
  return Math.max(lo, Math.min(hi, Math.round(n)));
}

function clampFloat(n: number, lo: number, hi: number): number {
  if (!Number.isFinite(n)) return lo;
  return Math.max(lo, Math.min(hi, n));
}
