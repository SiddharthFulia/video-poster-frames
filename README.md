# video-poster-frames

> Extract poster frames, NxM thumbnail grids, and scene-change keyframes
> from any video. Node + TypeScript library, CLI, and Express middleware
> — wraps ffmpeg, ships its own argument builders, and never shells out.

[![CI](https://github.com/SiddharthFulia/video-poster-frames/actions/workflows/ci.yml/badge.svg)](./github/workflows/ci.yml)
![Node 20+](https://img.shields.io/badge/node-%3E%3D20-brightgreen)
![License MIT](https://img.shields.io/badge/license-MIT-blue)

## Why

Every project that handles user-uploaded video eventually needs the same
three things:

1. **A single poster frame** — for `<video poster>`, OG cards, lazy LCP.
2. **A contact sheet** — for "pick a still" UIs and YouTube-style scrub strips.
3. **Scene-change keyframes** — for "key moments" carousels, AI captioning,
   and chapter pickers.

ffmpeg can do all three but the filter strings are famously hostile.
This library is a ~30-file wrapper that:

- exposes a single `extract({ strategy, input, ... })` entry point,
- ships per-strategy argument builders that are pure functions (so they
  can be snapshot-tested),
- writes atomically via `.partial → rename`,
- includes an Express middleware that lazy-extracts on first hit and
  serves from disk on every subsequent hit.

## Install

```bash
npm install video-poster-frames
# ffmpeg + ffprobe must be on PATH
```

## Library usage

```ts
import { extract } from 'video-poster-frames';

const result = await extract({
  strategy: 'thumbnail',
  input: '/path/to/clip.mp4',
  output: '/path/to/poster.jpg',
  width: 1280,
  quality: 82,
});

console.log(result.frames[0].path);     // → /path/to/poster.jpg
console.log(result.source.durationSeconds); // → 47.04
console.log(result.command);            // → ['ffmpeg', '-y', '-i', ...]
```

## Three strategies, one API

| Strategy | Output | ffmpeg primitive | Use it for |
|---|---|---|---|
| `thumbnail` | 1 image | `-vf thumbnail=N -frames:v 1` | hero poster, OG image, lazy LCP |
| `grid` | 1 image (composite) | per-tile `-ss` + `xstack` + `pad` | contact sheet, "pick a still" UI |
| `sceneChange` | N images | `select=gt(scene\,X) + showinfo + -vsync vfr` | key moments, AI captioning |

See [`docs/STRATEGIES.md`](./docs/STRATEGIES.md) for a deeper comparison.

### thumbnail

```ts
await extract({
  strategy: 'thumbnail',
  input: 'clip.mp4',
  output: 'poster.jpg',
  width: 1280,
  quality: 82,
  sampleSize: 120,   // frames the thumbnail filter inspects (default 100)
  seek: '00:00:03',  // optional — skip an intro card
});
```

### grid

```ts
await extract({
  strategy: 'grid',
  input: 'clip.mp4',
  output: 'sheet.jpg',
  cols: 5,
  rows: 4,
  tileWidth: 240,
  padding: 6,
  background: '#0a0a0e',
});
```

### sceneChange

```ts
const r = await extract({
  strategy: 'sceneChange',
  input: 'clip.mp4',
  output: 'keyframes/',   // directory
  threshold: 0.35,        // 0..1, default 0.4
  maxFrames: 30,
  minGapSeconds: 1.5,
});
console.log(r.frames.length, 'keyframes');
console.log(r.frames.map((f) => f.timestampSeconds));
```

## CLI

```bash
npx vpf thumbnail clip.mp4 --output poster.jpg --width 1280 --quality 80
npx vpf grid clip.mp4 --output sheet.jpg --cols 5 --rows 4
npx vpf scene clip.mp4 --output ./keyframes --threshold 0.35 --max-frames 20
```

See `examples/cli-*.sh`. Pass `--json` to emit the full `ExtractResult`
on stdout for piping into other tools.

## Express middleware

The middleware turns any HTTP route into a lazy poster endpoint. Posters
are extracted on first hit, cached on disk, and served immutably on
subsequent hits.

```ts
import express from 'express';
import { createPosterMiddleware } from 'video-poster-frames';

const app = express();

app.get(
  '/poster/:id.jpg',
  createPosterMiddleware({
    cacheDir: '.poster-cache',
    strategy: 'thumbnail',
    width: 1280,
    quality: 82,
    resolveSource: async (id) => {
      // your business logic: id → source video path
      return await db.videos.findPath(id);
    },
  }),
);
```

The middleware adds:

- `Content-Type: image/jpeg` (or `image/webp`)
- `Cache-Control: public, max-age=31536000, immutable` (overridable)
- `X-Poster-Cache: HIT|MISS`

Concurrent first-hits for the same id are coalesced into a single ffmpeg
invocation, so a thundering-herd of consumers won't spawn N processes.

## API

```ts
import {
  extract,
  probe,
  createPosterMiddleware,
  parseTimecode,
  formatTimecode,
} from 'video-poster-frames';

import type {
  ExtractOptions,
  ExtractResult,
  ProbeInfo,
} from 'video-poster-frames';
```

## Architecture

```
src/
  extract.ts             ← public extract() entry
  index.ts               ← re-exports
  cli.ts                 ← `vpf` CLI

  ffmpeg/
    run.ts               ← spawn wrapper with timeout
    probe.ts             ← ffprobe JSON → ProbeInfo
    quality.ts           ← jpg / webp quality mapping

  strategies/
    thumbnail.ts         ← `-vf thumbnail=N`
    grid.ts              ← `xstack` + `pad`
    sceneChange.ts       ← `select=gt(scene\,X)` + showinfo
    index.ts             ← strategy registry

  middleware/
    poster.ts            ← Express handler + lazy cache

  types/
    Options.ts           ← public discriminated union
    Result.ts            ← public result types

  utils/
    safeWrite.ts         ← .partial → rename
    timecodes.ts         ← HH:MM:SS parsing
    output.ts            ← resolve output path
```

## Testing

```bash
npm run fixtures   # generate sample-1s.mp4 + sample-10s.mp4
npm test           # vitest run
```

Snapshot tests assert the exact ffmpeg argument arrays — when ffmpeg
behaviour changes (rare) the snapshots will flag it.

## License

MIT © 2026 Siddharth Fulia
