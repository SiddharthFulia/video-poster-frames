#!/usr/bin/env node
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const fixturesDir = path.resolve(here, '..', 'fixtures');

const targets = [
  {
    out: path.join(fixturesDir, 'sample-1s.mp4'),
    args: [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'testsrc=duration=1:size=320x240:rate=24',
      '-pix_fmt',
      'yuv420p',
    ],
  },
  {
    out: path.join(fixturesDir, 'sample-10s.mp4'),
    args: [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'testsrc=duration=10:size=320x240:rate=24',
      '-pix_fmt',
      'yuv420p',
    ],
  },
];

await fs.mkdir(fixturesDir, { recursive: true });

let missingFfmpeg = false;

for (const t of targets) {
  try {
    const stat = await fs.stat(t.out);
    if (stat.size > 0) {
      console.log(`[fixtures] ${path.basename(t.out)} already exists, skipping`);
      continue;
    }
  } catch {
    /* generate */
  }

  console.log(`[fixtures] generating ${path.basename(t.out)} ...`);
  const code = await new Promise((resolve) => {
    const child = spawn('ffmpeg', [...t.args, t.out], { stdio: 'inherit' });
    child.on('error', () => {
      missingFfmpeg = true;
      resolve(-1);
    });
    child.on('close', (c) => resolve(c ?? -1));
  });
  if (missingFfmpeg) break;
  if (code !== 0) {
    console.error(`[fixtures] ffmpeg exited ${code} while generating ${t.out}`);
    process.exit(1);
  }
}

if (missingFfmpeg) {
  console.warn(
    '[fixtures] ffmpeg not found on PATH — skipped fixture generation. ' +
      'Install ffmpeg (https://ffmpeg.org/) so the fixture-dependent tests can run.',
  );
}
