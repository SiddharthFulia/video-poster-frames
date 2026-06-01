import { runOrThrow } from './run.js';
import type { ProbeInfo } from '../types/Result.js';

interface FfprobeStream {
  codec_type?: string;
  codec_name?: string;
  width?: number;
  height?: number;
  r_frame_rate?: string;
  avg_frame_rate?: string;
  duration?: string;
  bit_rate?: string;
}

interface FfprobeFormat {
  duration?: string;
  bit_rate?: string;
}

interface FfprobeJson {
  streams?: FfprobeStream[];
  format?: FfprobeFormat;
}

/** Parse a "30000/1001" frame-rate string to a float. Returns 0 if unknown. */
export function parseRationalFps(value: string | undefined | null): number {
  if (!value) return 0;
  const trimmed = value.trim();
  if (trimmed === '' || trimmed === '0/0' || trimmed === 'N/A') return 0;
  if (!trimmed.includes('/')) {
    const flat = Number(trimmed);
    return Number.isFinite(flat) ? flat : 0;
  }
  const [num, den] = trimmed.split('/').map(Number);
  if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) return 0;
  return num / den;
}

/** Run ffprobe + parse JSON. Throws on non-zero exit or no video stream. */
export async function probe(
  inputPath: string,
  ffprobePath = 'ffprobe',
): Promise<ProbeInfo> {
  const args = [
    '-v',
    'error',
    '-print_format',
    'json',
    '-show_format',
    '-show_streams',
    '-select_streams',
    'v:0',
    inputPath,
  ];

  const result = await runOrThrow(ffprobePath, args);

  let parsed: FfprobeJson;
  try {
    parsed = JSON.parse(result.stdout) as FfprobeJson;
  } catch (err) {
    throw new Error(
      `ffprobe returned non-JSON output for "${inputPath}": ${(err as Error).message}`,
    );
  }

  const stream = parsed.streams?.[0];
  if (!stream || stream.codec_type !== 'video') {
    throw new Error(`No video stream found in "${inputPath}".`);
  }

  const durationSeconds = Number(
    stream.duration ?? parsed.format?.duration ?? 0,
  );

  // prefer r_frame_rate (source), fall back to avg_frame_rate
  const fps =
    parseRationalFps(stream.r_frame_rate) ||
    parseRationalFps(stream.avg_frame_rate);

  const bitrateRaw = stream.bit_rate ?? parsed.format?.bit_rate;
  const bitrate = bitrateRaw ? Number(bitrateRaw) : undefined;

  return {
    durationSeconds: Number.isFinite(durationSeconds) ? durationSeconds : 0,
    width: stream.width ?? 0,
    height: stream.height ?? 0,
    fps,
    codec: stream.codec_name ?? 'unknown',
    bitrate: bitrate && Number.isFinite(bitrate) ? bitrate : undefined,
  };
}
