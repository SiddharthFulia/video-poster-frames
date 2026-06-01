import { promises as fs } from 'node:fs';
import type { GridOptions } from '../types/Options.js';
import type { ExtractResult, ProbeInfo } from '../types/Result.js';
import { runOrThrow } from '../ffmpeg/run.js';
import { codecArgs, muxerArgs, qualityArgs } from '../ffmpeg/quality.js';
import {
  commitPartial,
  discardPartial,
  ensureDir,
  partialPath,
} from '../utils/safeWrite.js';
import { evenlySpacedTimestamps, formatTimecode } from '../utils/timecodes.js';

export interface GridLayout {
  cols: number;
  rows: number;
  tileWidth: number;
  padding: number;
  background: string;
  timestamps: number[];
}

export function planGrid(opts: GridOptions, durationSeconds: number): GridLayout {
  const cols = clamp(opts.cols ?? 4, 1, 12);
  const rows = clamp(opts.rows ?? 3, 1, 12);
  const tileWidth = clamp(opts.tileWidth ?? 320, 32, 2048);
  const padding = clamp(opts.padding ?? 4, 0, 64);
  const background = opts.background ?? 'black';
  const count = cols * rows;
  const timestamps = evenlySpacedTimestamps(durationSeconds, count);
  return { cols, rows, tileWidth, padding, background, timestamps };
}

export function buildGridArgs(
  opts: GridOptions,
  outputPath: string,
  layout: GridLayout,
): string[] {
  const format = opts.format ?? 'jpg';
  const { cols, rows, tileWidth, padding, background, timestamps } = layout;

  const args: string[] = ['-y'];

  // one -ss/-i per tile so each input seeks individually
  for (const ts of timestamps) {
    args.push('-ss', formatTimecode(ts), '-i', opts.input);
  }

  // xstack (not tile) because tile operates on a single stream
  const filters: string[] = [];

  for (let i = 0; i < timestamps.length; i++) {
    filters.push(
      `[${i}:v]scale=${tileWidth}:-2,setsar=1[t${i}]`,
    );
  }

  const layoutParts: string[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const xExpr =
        c === 0
          ? '0'
          : Array.from({ length: c }, (_, k) => `w${k}`).join('+');
      const yExpr =
        r === 0
          ? '0'
          : Array.from({ length: r }, (_, k) => `h${k * cols}`).join('+');
      layoutParts.push(`${xExpr}_${yExpr}`);
    }
  }

  const tileRefs = timestamps.map((_, i) => `[t${i}]`).join('');
  filters.push(
    `${tileRefs}xstack=inputs=${timestamps.length}:layout=${layoutParts.join('|')}:fill=${background}[stacked]`,
  );

  if (padding > 0) {
    filters.push(
      `[stacked]pad=iw+${padding * 2}:ih+${padding * 2}:${padding}:${padding}:color=${background}[out]`,
    );
  } else {
    filters.push(`[stacked]null[out]`);
  }

  args.push(
    '-filter_complex',
    filters.join(';'),
    '-map',
    '[out]',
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

export async function runGrid(
  opts: GridOptions,
  outputPath: string,
  probeInfo: ProbeInfo,
): Promise<ExtractResult> {
  const layout = planGrid(opts, probeInfo.durationSeconds);
  const partial = partialPath(outputPath);
  await ensureDir(outputPath);

  const args = buildGridArgs(opts, partial, layout);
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
    strategy: 'grid',
    source: probeInfo,
    frames: [
      {
        path: outputPath,
        bytes,
        timestampSeconds: layout.timestamps[0],
      },
    ],
    command: [ffmpeg, ...args],
    elapsedMs: Date.now() - start,
  };
}

function clamp(n: number, lo: number, hi: number): number {
  if (!Number.isFinite(n)) return lo;
  return Math.max(lo, Math.min(hi, Math.round(n)));
}
