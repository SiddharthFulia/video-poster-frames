# Strategies

`video-poster-frames` ships three frame-extraction strategies. They are
designed to be composable building blocks — most apps want exactly one of
them depending on the surface they're rendering.

## thumbnail

| | |
|---|---|
| What it does | Picks one frame from the first `sampleSize` frames of the source. |
| ffmpeg primitive | `-vf thumbnail=N` |
| Output | Single image |
| Best for | "Hero poster" on a card, OG / Twitter card preview, lazy LCP image |
| Cost | ~1 frame decode per sample (default 100), then 1 encode |
| Determinism | Deterministic for a given input + sample size |

ffmpeg's `thumbnail` filter computes a histogram for every frame in the
window and picks the one most distant from the average — a cheap heuristic
for "the most visually interesting frame in the first few seconds". Pair
with `seek` if you want to skip a title card.

```ts
await extract({
  strategy: 'thumbnail',
  input: 'clip.mp4',
  output: 'poster.jpg',
  width: 1280,
  quality: 82,
  sampleSize: 120,
});
```

## grid

| | |
|---|---|
| What it does | NxM contact sheet of evenly-spaced frames. |
| ffmpeg primitive | One `-ss/-i` per tile + `xstack` + `pad` |
| Output | Single composite image |
| Best for | Video chapter pickers, admin previews, scrub thumbnails |
| Cost | N*M seek+decode operations, one encode |
| Determinism | Deterministic (timestamps are computed in JS) |

The grid samples N*M evenly-spaced timestamps, scales each tile to
`tileWidth`, stitches them via `xstack`, and applies optional outer
padding. We use per-tile `-ss` (input seek) so each tile lands close to the
exact requested timestamp even on long clips.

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

## sceneChange

| | |
|---|---|
| What it does | Emits a frame every time the scene-change score exceeds a threshold. |
| ffmpeg primitive | `-vf select='gt(scene\,X)',showinfo -vsync vfr` |
| Output | Many images in a directory |
| Best for | Chapter / "key moments" UIs, video summaries, AI captioning input |
| Cost | Full decode of the source (one pass) |
| Determinism | Deterministic for a given threshold |

ffmpeg's `scene` expression returns ~0 between similar frames and spikes
toward 1 on cuts. `0.4` is a balanced default; `0.25` returns more frames,
`0.55` returns fewer. We also post-process with `minGapSeconds` and
`maxFrames` so neighbouring detections don't double-pick.

```ts
await extract({
  strategy: 'sceneChange',
  input: 'clip.mp4',
  output: 'keyframes/',
  threshold: 0.35,
  minGapSeconds: 1.5,
  maxFrames: 30,
});
```

## When to use which

| Surface | Strategy |
|---|---|
| `<video poster="...">` attribute | `thumbnail` |
| Email preview image | `thumbnail` |
| Admin "pick a still" UI | `grid` |
| YouTube-style scrubber sprite | `grid` (large NxM, then split client-side) |
| "Highlights" carousel | `sceneChange` |
| AI captioning input | `sceneChange` with low threshold |
