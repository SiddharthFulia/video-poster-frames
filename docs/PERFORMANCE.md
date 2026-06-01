# Performance notes

These are rules of thumb gathered from running the library against a mix
of MP4 / WebM / MOV inputs from 5 seconds to 2 hours.

## Always probe first

Every call to `extract()` runs `ffprobe` once on the input. Cache that
result in your application layer if you call `extract()` repeatedly
against the same source — the probe is cheap (~30ms) but it's still
overhead you can skip.

## thumbnail is cheap

`-vf thumbnail=100` only decodes the first ~100 frames of the source.
On a 1080p H.264 input this is typically 60–150ms wall-clock. Default
sample size of 100 is a good sweet spot — going up to 300 buys you a
slightly more interesting frame at 3x the decode cost.

## grid scales linearly with cell count

The grid strategy spawns one `-ss/-i` per cell. For a 4x3 grid this means
12 input contexts inside one ffmpeg invocation — still one process, but
12 seek+decode pairs. Wall-clock on a 1080p source is roughly:

| Layout | Approx. time |
|---|---|
| 3x3 | 0.4s |
| 4x3 (default) | 0.6s |
| 5x4 | 1.0s |
| 8x6 | 2.5s |

Beyond 8x6 you'd be better off generating the source frames into a temp
dir with `sceneChange`-style numbering and stitching client-side.

## sceneChange decodes the whole file

The `select` filter is applied frame-by-frame, so ffmpeg has to walk the
entire stream. Wall-clock is roughly `duration / 5x` on a modern CPU —
i.e. a 5-minute clip processes in ~1 minute. For long-form (>30min)
sources, consider:

- pre-segmenting and running `sceneChange` per-segment in parallel,
- raising the threshold to skip subtle transitions,
- or running an inexpensive pre-pass at lower resolution and re-fetching
  only the timestamps that survive.

## The middleware

`createPosterMiddleware` uses an in-process `Map` to coalesce concurrent
first-hit requests for the same id. If you scale horizontally, point all
nodes at the same shared `cacheDir` (e.g. an EFS mount or a sync'd S3
overlay) and the lazy-extract flow stays correct — readers only fail if
they win the race against a still-writing `.partial` file, in which case
they get a 500 and the next retry succeeds.

## Output formats

| Format | Encode speed | Decoded size | Browser support |
|---|---|---|---|
| jpg | fastest | larger | universal |
| webp | ~2x slower | ~30% smaller | modern browsers |

Default to jpg. Switch to webp when (a) you control the consumer or (b)
storage is the bottleneck, not CPU.
