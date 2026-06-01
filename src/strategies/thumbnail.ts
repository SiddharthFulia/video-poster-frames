import { promises as fs } from 'node:fs';
import type { ThumbnailOptions } from '../types/Options.js';
import type { ExtractResult, ProbeInfo } from '../types/Result.js';
import { runOrThrow } from '../ffmpeg/run.js';
import { codecArgs, muxerArgs, qualityArgs } from '../ffmpeg/quality.js';
import {
  commitPartial,
  discardPartial,
  ensureDir,
  partialPath,
} from '../utils/safeWrite.js';
import { parseTimecode } from '../utils/timecodes.js';

export function buildThumbnailArgs(
  opts: ThumbnailOptions,
  outputPath: string,
): string[] {
  const format = opts.format ?? 'jpg';
  const sample = clamp(opts.sampleSize ?? 100, 2, 500);
  const width = opts.width;

  const filters: string[] = [`thumbnail=${sample}`];
  if (width && width > 0) {
    filters.push(`scale=${Math.round(width)}:-2`);
  }

  const args: string[] = ['-y'];

  // -ss before -i = fast input seek; only opt-in to avoid clipping short clips
  if (opts.seek !== undefined) {
    args.push('-ss', String(parseTimecode(opts.seek)));
  }

  args.push(
    '-i',
    opts.input,
    '-vf',
    filters.join(','),
    '-frames:v',
    '1',
    '-an',
    ...codecArgs(format),
    ...qualityArgs(format, opts.quality),
    ...muxerArgs(format),
    outputPath,
  );

  if (opts.overwrite === false) {
    args[0] = '-n';
  }
  return args;
}

export async function runThumbnail(
  opts: ThumbnailOptions,
  outputPath: string,
  probeInfo: ProbeInfo,
): Promise<ExtractResult> {
  const partial = partialPath(outputPath);
  await ensureDir(outputPath);

  const args = buildThumbnailArgs(opts, partial);
  const ffmpeg = opts.ffmpegPath ?? 'ffmpeg';

  const start = Date.now();
  try {
    await runOrThrow(ffmpeg, args);
    await commitPartial(outputPath);
  } catch (err) {
    await discardPartial(outputPath);
    throw err;
  }

  let bytes: number | undefined;
  try {
    bytes = (await fs.stat(outputPath)).size;
  } catch {
    bytes = undefined;
  }

  return {
    strategy: 'thumbnail',
    source: probeInfo,
    frames: [{ path: outputPath, bytes }],
    command: [ffmpeg, ...args],
    elapsedMs: Date.now() - start,
  };
}

function clamp(n: number, lo: number, hi: number): number {
  if (!Number.isFinite(n)) return lo;
  return Math.max(lo, Math.min(hi, Math.round(n)));
}
