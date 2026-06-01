import path from 'node:path';
import type { ExtractOptions, OutputFormat, StrategyName } from '../types/Options.js';

export function formatExtension(format: OutputFormat): string {
  return format === 'webp' ? '.webp' : '.jpg';
}

export function basenameNoExt(p: string): string {
  const base = path.basename(p);
  const ext = path.extname(base);
  return ext ? base.slice(0, -ext.length) : base;
}

/** thumbnail/grid → file path; sceneChange → directory path. */
export function resolveOutput(opts: ExtractOptions): string {
  const format: OutputFormat = opts.format ?? 'jpg';
  const ext = formatExtension(format);

  if (opts.output && opts.output.length > 0) {
    return opts.output.replace(/[\\/]+$/, '');
  }

  const dir = path.dirname(opts.input);
  const stem = basenameNoExt(opts.input);

  switch (opts.strategy) {
    case 'thumbnail':
      return path.join(dir, `${stem}.poster${ext}`);
    case 'grid':
      return path.join(dir, `${stem}.grid${ext}`);
    case 'sceneChange':
      return path.join(dir, `${stem}.scenes`);
  }
}

/** Deterministic per-frame filename for multi-frame strategies. */
export function frameFilename(
  strategy: StrategyName,
  outDir: string,
  index: number,
  timestampSeconds: number,
  format: OutputFormat,
): string {
  const ms = Math.round(timestampSeconds * 1000);
  const idx = String(index).padStart(4, '0');
  const tsStr = String(ms).padStart(8, '0');
  const ext = formatExtension(format);
  return path.join(outDir, `${strategy}-${idx}-${tsStr}${ext}`);
}
