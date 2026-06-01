# fixtures/

These files are generated, not checked in.

Run:

```bash
npm run fixtures
```

Which invokes `scripts/generate-fixtures.mjs` and produces:

- `sample-1s.mp4` — 1 second, 320x240 @ 24 fps `testsrc`
- `sample-10s.mp4` — 10 seconds, 320x240 @ 24 fps `testsrc`

Requires `ffmpeg` on `PATH`. The CI workflow installs ffmpeg before running
this step.
