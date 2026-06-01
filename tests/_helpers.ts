import { promises as fs } from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

/** Idempotent fixture mp4 generation via ffmpeg testsrc. No-op if ffmpeg missing — tests must self-skip. */
export async function ensureFixture(
  outPath: string,
  durationSeconds: number,
): Promise<void> {
  try {
    const stat = await fs.stat(outPath);
    if (stat.size > 0) return;
  } catch {
    /* not present — generate */
  }

  await fs.mkdir(path.dirname(outPath), { recursive: true });

  const args = [
    '-y',
    '-f',
    'lavfi',
    '-i',
    `testsrc=duration=${durationSeconds}:size=320x240:rate=24`,
    '-pix_fmt',
    'yuv420p',
    outPath,
  ];

  await new Promise<void>((resolve) => {
    const child = spawn('ffmpeg', args, { stdio: 'ignore' });
    child.on('error', () => resolve());
    child.on('close', () => resolve());
  });
}
