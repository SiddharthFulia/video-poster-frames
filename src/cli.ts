#!/usr/bin/env node
import { extract } from './extract.js';
import type {
  ExtractOptions,
  StrategyName,
  OutputFormat,
} from './types/Options.js';

interface ParsedArgs {
  positional: string[];
  flags: Map<string, string | true>;
}

function parseArgv(argv: string[]): ParsedArgs {
  const positional: string[] = [];
  const flags = new Map<string, string | true>();
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') {
      positional.push(...argv.slice(i + 1));
      break;
    }
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      if (eq > -1) {
        flags.set(a.slice(2, eq), a.slice(eq + 1));
      } else {
        const next = argv[i + 1];
        if (next !== undefined && !next.startsWith('--')) {
          flags.set(a.slice(2), next);
          i++;
        } else {
          flags.set(a.slice(2), true);
        }
      }
    } else {
      positional.push(a);
    }
  }
  return { positional, flags };
}

function flagAsNumber(flags: Map<string, string | true>, name: string): number | undefined {
  const v = flags.get(name);
  if (v === undefined || v === true) return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

function flagAsString(flags: Map<string, string | true>, name: string): string | undefined {
  const v = flags.get(name);
  if (v === undefined || v === true) return undefined;
  return v;
}

const HELP = `vpf — video-poster-frames CLI

Usage:
  vpf <strategy> <input> [--output PATH] [options]

Strategies:
  thumbnail     Pick one "best" frame from the first N frames (default).
  grid          NxM contact sheet (default 4x3).
  scene         Extract scene-change keyframes via select=gt(scene,0.4).

Common options:
  --output PATH       Output file (thumbnail/grid) or dir (scene). Optional.
  --format jpg|webp   Default: jpg.
  --quality 1..100    Default: 85.
  --width PX          Resize to width PX, keeping aspect. Optional.
  --ffmpeg PATH       Override ffmpeg binary path.
  --ffprobe PATH      Override ffprobe binary path.
  --json              Print the ExtractResult as JSON on stdout.

Strategy-specific:
  thumbnail
    --sample N         How many frames the thumbnail filter inspects (default 100).
    --seek HH:MM:SS    Optional seek before sampling.
  grid
    --cols N           Default 4.
    --rows N           Default 3.
    --tile-width PX    Per-tile width, default 320.
    --padding PX       Inter-tile padding, default 4.
    --background COLOR Default black.
  scene
    --threshold X      0..1, default 0.4.
    --max-frames N     Default 50.
    --min-gap S        Min gap (seconds) between kept frames, default 1.

Examples:
  vpf thumbnail clip.mp4 --output poster.jpg --width 1280 --quality 80
  vpf grid clip.mp4 --output sheet.jpg --cols 5 --rows 4
  vpf scene clip.mp4 --output ./keyframes --threshold 0.35 --max-frames 20
`;

function strategyAlias(input: string): StrategyName | null {
  switch (input) {
    case 'thumbnail':
    case 'thumb':
      return 'thumbnail';
    case 'grid':
    case 'sheet':
    case 'mosaic':
      return 'grid';
    case 'scene':
    case 'scenechange':
    case 'sceneChange':
    case 'keyframe':
    case 'keyframes':
      return 'sceneChange';
    default:
      return null;
  }
}

export async function main(argv: string[]): Promise<number> {
  if (argv.length === 0 || argv.includes('--help') || argv.includes('-h')) {
    process.stdout.write(HELP);
    return 0;
  }

  const { positional, flags } = parseArgv(argv);
  if (positional.length < 2) {
    process.stderr.write('Error: expected <strategy> <input>\n\n' + HELP);
    return 2;
  }

  const [rawStrategy, input] = positional;
  const strategy = strategyAlias(rawStrategy);
  if (!strategy) {
    process.stderr.write(`Error: unknown strategy "${rawStrategy}"\n`);
    return 2;
  }

  const format = (flagAsString(flags, 'format') ?? 'jpg') as OutputFormat;
  if (format !== 'jpg' && format !== 'webp') {
    process.stderr.write(`Error: --format must be jpg or webp\n`);
    return 2;
  }

  const base: Partial<ExtractOptions> = {
    input,
    output: flagAsString(flags, 'output'),
    format,
    quality: flagAsNumber(flags, 'quality'),
    width: flagAsNumber(flags, 'width'),
    ffmpegPath: flagAsString(flags, 'ffmpeg'),
    ffprobePath: flagAsString(flags, 'ffprobe'),
  };

  let options: ExtractOptions;
  if (strategy === 'thumbnail') {
    options = {
      ...base,
      strategy: 'thumbnail',
      sampleSize: flagAsNumber(flags, 'sample'),
      seek: flagAsString(flags, 'seek'),
    } as ExtractOptions;
  } else if (strategy === 'grid') {
    options = {
      ...base,
      strategy: 'grid',
      cols: flagAsNumber(flags, 'cols'),
      rows: flagAsNumber(flags, 'rows'),
      tileWidth: flagAsNumber(flags, 'tile-width'),
      padding: flagAsNumber(flags, 'padding'),
      background: flagAsString(flags, 'background'),
    } as ExtractOptions;
  } else {
    options = {
      ...base,
      strategy: 'sceneChange',
      threshold: flagAsNumber(flags, 'threshold'),
      maxFrames: flagAsNumber(flags, 'max-frames'),
      minGapSeconds: flagAsNumber(flags, 'min-gap'),
    } as ExtractOptions;
  }

  const result = await extract(options);

  if (flags.has('json')) {
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
  } else {
    process.stdout.write(
      `${result.strategy}: wrote ${result.frames.length} file(s) in ${result.elapsedMs}ms\n`,
    );
    for (const f of result.frames) {
      process.stdout.write(
        `  ${f.path}${f.timestampSeconds !== undefined ? `  @ ${f.timestampSeconds.toFixed(3)}s` : ''}${f.bytes !== undefined ? `  (${f.bytes}b)` : ''}\n`,
      );
    }
  }
  return 0;
}

const invokedDirectly =
  process.argv[1] && process.argv[1].endsWith('cli.js');

if (invokedDirectly) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (err) => {
      process.stderr.write(`vpf: ${(err as Error).message}\n`);
      process.exit(1);
    },
  );
}
