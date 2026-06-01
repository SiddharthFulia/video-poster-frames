# ffmpeg filter cheatsheet

This page exists because the ffmpeg filter syntax is famously hostile and
the exact strings we emit are *not* obvious. If you're reading the
`command` field of an `ExtractResult` and wondering what it means, start
here.

## How we invoke ffmpeg

We never shell out. Arguments are passed as a string array to
`child_process.spawn`, so:

- there is no quoting / escaping problem,
- there is no shell injection,
- you can copy-paste the `command` array into a terminal (after joining
  with spaces) and reproduce the run exactly.

## The `thumbnail` filter

```
-vf thumbnail=100
```

ffmpeg builds a histogram for each of the next 100 frames, computes the
average, and emits the frame furthest from that average. Combine with
`-frames:v 1` to write a single image. If you want to skip a title card,
use input seek (`-ss BEFORE -i`).

## The `xstack` grid stitch

```
-filter_complex
"[0:v]scale=160:-2,setsar=1[t0];
 [1:v]scale=160:-2,setsar=1[t1];
 ...
 [t0][t1]...[tN]xstack=inputs=N:layout=0_0|w0_0|0_h0|w0_h0:fill=black[stacked];
 [stacked]pad=iw+12:ih+12:6:6:color=black[out]"
-map "[out]" -frames:v 1
```

- Each input is scaled to `tileWidth` and gets `setsar=1` so xstack treats
  them as equally-sized.
- The `layout` string is a `|`-separated list of `X_Y` expressions where
  `wK` / `hK` refer to the width / height of tile `K` (so cells are
  positioned relative to their neighbours, no manual pixel math needed).
- `fill=black` paints any gaps; `pad=` adds an outer margin.

## The `select=gt(scene\,X)` scene detector

```
-vf "select='gt(scene\,0.4)',showinfo" -vsync vfr
```

- `scene` is a per-frame expression that returns approximately 0 for
  similar frames and approaches 1 on hard cuts. The threshold 0.4 is the
  ffmpeg-recommended starting point.
- The backslash before the comma is **required** — inside `select=`,
  commas are filter-graph separators, so `gt(scene,0.4)` would parse as
  two arguments. Escape it.
- `showinfo` is appended so ffmpeg prints `pts_time:X.XXX` to stderr for
  every emitted frame. We parse those values to fill
  `ExtractedFrame.timestampSeconds`.
- `-vsync vfr` prevents ffmpeg from duplicating frames to keep a constant
  output frame rate — without it, you'd get hundreds of identical images.

## Quality mapping (`src/ffmpeg/quality.ts`)

| Format | User quality 1..100 | ffmpeg arg |
|---|---|---|
| jpg | 100 (best) | `-q:v 2` |
| jpg | 80 | `-q:v 8` |
| jpg | 50 | `-q:v 17` |
| jpg | 1 (worst) | `-q:v 31` |
| webp | any | `-quality N -compression_level 4` |

JPEG's `-q:v` is inverted (2 = best, 31 = worst), so we re-map. WebP's
`-quality` is naturally 0..100 so we pass through.

## ffprobe JSON

```bash
ffprobe -v error -print_format json -show_format -show_streams \
  -select_streams v:0 INPUT
```

We parse the first video stream's `r_frame_rate`, `width`, `height`,
`duration`, `codec_name`, and `bit_rate`. `r_frame_rate` is a rational
like `"30000/1001"` — see `parseRationalFps()` for the divide.
