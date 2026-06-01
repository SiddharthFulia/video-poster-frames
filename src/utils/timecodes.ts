import type { Timecode } from '../types/Options.js';

/** Parse number | "SS[.ss]" | "MM:SS[.ss]" | "HH:MM:SS[.ss]" → seconds. Throws on garbage. */
export function parseTimecode(tc: Timecode): number {
  if (typeof tc === 'number') {
    if (!Number.isFinite(tc) || tc < 0) {
      throw new Error(`Invalid numeric timecode: ${tc}`);
    }
    return tc;
  }
  const str = tc.trim();
  if (str === '') throw new Error('Empty timecode string');

  const parts = str.split(':');
  if (parts.length > 3) {
    throw new Error(`Too many ":" segments in timecode: "${tc}"`);
  }

  let h = 0;
  let m = 0;
  let s = 0;

  if (parts.length === 1) {
    s = Number(parts[0]);
  } else if (parts.length === 2) {
    m = Number(parts[0]);
    s = Number(parts[1]);
  } else {
    h = Number(parts[0]);
    m = Number(parts[1]);
    s = Number(parts[2]);
  }

  if (!Number.isFinite(h) || !Number.isFinite(m) || !Number.isFinite(s)) {
    throw new Error(`Non-numeric component in timecode: "${tc}"`);
  }
  if (h < 0 || m < 0 || s < 0) {
    throw new Error(`Negative component in timecode: "${tc}"`);
  }
  if (m >= 60 || s >= 60) {
    // strict: minutes/seconds must be normalised
    throw new Error(`Minutes or seconds component out of range in: "${tc}"`);
  }

  return h * 3600 + m * 60 + s;
}

/** Format seconds → HH:MM:SS.sss (ffmpeg-safe). */
export function formatTimecode(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) {
    throw new Error(`Cannot format invalid seconds: ${totalSeconds}`);
  }
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds - h * 3600 - m * 60;
  const hh = String(h).padStart(2, '0');
  const mm = String(m).padStart(2, '0');
  const ss = s.toFixed(3).padStart(6, '0');
  return `${hh}:${mm}:${ss}`;
}

/** N evenly-spaced timestamps inside [0, duration], inset from edges to skip title cards / fades. */
export function evenlySpacedTimestamps(
  durationSeconds: number,
  count: number,
  inset = 0.05,
): number[] {
  if (count <= 0) return [];
  if (durationSeconds <= 0) {
    return new Array(count).fill(0);
  }
  const safeInset = Math.max(0, Math.min(0.45, inset));
  const start = durationSeconds * safeInset;
  const end = durationSeconds * (1 - safeInset);
  const span = end - start;
  if (count === 1) return [start + span / 2];
  const step = span / (count - 1);
  const out: number[] = [];
  for (let i = 0; i < count; i++) out.push(start + step * i);
  return out;
}
