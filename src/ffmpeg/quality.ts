import type { OutputFormat } from '../types/Options.js';

/** Map user 1..100 → per-encoder flags. jpg uses `-q:v` (2..31, lower=better); webp uses `-quality` (0..100). */
export function qualityArgs(format: OutputFormat, quality?: number): string[] {
  const q = typeof quality === 'number' ? clamp(quality, 1, 100) : 85;

  if (format === 'webp') {
    return ['-quality', String(q), '-compression_level', '4'];
  }

  // invert + scale: q=100 → 2 (best), q=1 → 31 (worst)
  const jpgQ = Math.max(2, Math.min(31, Math.round(31 - (q - 1) * (29 / 99))));
  return ['-q:v', String(jpgQ)];
}

export function codecArgs(format: OutputFormat): string[] {
  if (format === 'webp') return ['-c:v', 'libwebp'];
  return ['-c:v', 'mjpeg'];
}

/**
 * Force the output muxer so ffmpeg doesn't depend on the filename extension —
 * we write to a `.partial` sibling, which has no recognised extension.
 */
export function muxerArgs(format: OutputFormat): string[] {
  if (format === 'webp') return ['-f', 'webp'];
  return ['-f', 'image2'];
}

function clamp(n: number, lo: number, hi: number): number {
  if (n < lo) return lo;
  if (n > hi) return hi;
  return n;
}
