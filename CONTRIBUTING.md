# Contributing

Thanks for your interest in `video-poster-frames`. This is a small
single-purpose library; the bar for contributions is high but the surface
is also small.

## Dev loop

```bash
# 1. Install
npm install

# 2. Generate test fixtures (requires ffmpeg on PATH)
npm run fixtures

# 3. Typecheck
npm run lint

# 4. Build
npm run build

# 5. Test
npm test
```

## Adding a new strategy

1. Create `src/strategies/<name>.ts` exporting:
   - `build<Name>Args(opts, output, ...)` — returns the ffmpeg arg array.
     This function MUST be pure (no fs / no spawn) so we can snapshot-test it.
   - `run<Name>(opts, output, probe)` — orchestrates `ensureDir`,
     partial-write, `runOrThrow`, and returns an `ExtractResult`.
2. Add the discriminated union variant to `src/types/Options.ts`.
3. Register the runner in `src/strategies/index.ts`.
4. Add a snapshot test in `tests/strategies.test.ts`.
5. Document the strategy in `docs/STRATEGIES.md`.

## Conventions

- ES modules only; `.js` import extensions in source.
- Strict TypeScript — no `any` in public types.
- Never shell out — pass args to `spawn` as an array.
- Never write to a final output path directly — always write `.partial`
  then `rename`. The `safeWrite.ts` utilities cover this.
- Every external call (`ffmpeg`, `ffprobe`) must funnel through
  `src/ffmpeg/run.ts` so we keep one place to add timeouts / metrics.

## Reporting bugs

Please include:
- the full `ExtractResult.command` array,
- the ffmpeg version (`ffmpeg -version`),
- the platform (Linux / macOS / Windows),
- and a minimal source file or a `testsrc` snippet that reproduces the issue.
