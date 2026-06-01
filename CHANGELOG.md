# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-06-01

### Added
- `extract()` with three strategies: `thumbnail`, `grid`, `sceneChange`.
- `probe()` ffprobe wrapper returning `ProbeInfo` with duration, dimensions,
  fps, codec, and bitrate.
- `createPosterMiddleware()` — Express handler with on-disk caching,
  request coalescing, and path-traversal guard.
- `vpf` CLI with strategy aliases, `--json` mode, and per-strategy flags.
- ffmpeg argument builders exposed via `src/strategies/*.ts` so callers
  can run their own ffmpeg invocations using the same arg shape.
- Documentation: `docs/STRATEGIES.md`, `docs/FFMPEG.md`,
  `docs/PERFORMANCE.md`.
- vitest test suite — argument snapshots, timecode unit tests, ffprobe
  parsing tests, supertest middleware integration test.
- GitHub Actions CI workflow that installs ffmpeg + generates fixtures.
