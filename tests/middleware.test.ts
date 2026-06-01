import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import path from 'node:path';
import { promises as fs } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import request from 'supertest';
import { createPosterMiddleware } from '../src/middleware/poster.js';
import { ensureFixture } from './_helpers.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const fixturesDir = path.resolve(here, '..', 'fixtures');
const sample1s = path.join(fixturesDir, 'sample-1s.mp4');
const cacheDir = path.resolve(here, '.cache-middleware-test');

describe('createPosterMiddleware', () => {
  beforeAll(async () => {
    await ensureFixture(sample1s, 1);
    await fs.rm(cacheDir, { recursive: true, force: true });
  }, 60_000);

  afterAll(async () => {
    await fs.rm(cacheDir, { recursive: true, force: true });
  });

  it('generates on first hit, serves from cache on second', async () => {
    const stat = await fs.stat(sample1s).catch(() => null);
    if (!stat) {
      console.warn('Skipping middleware test — fixture missing (ffmpeg not available?)');
      return;
    }

    const app = express();
    app.get(
      '/poster/:id.jpg',
      createPosterMiddleware({
        cacheDir,
        strategy: 'thumbnail',
        resolveSource: (id) => (id === 'sample' ? sample1s : null),
      }),
    );

    const r1 = await request(app).get('/poster/sample.jpg');
    expect(r1.status).toBe(200);
    expect(r1.headers['content-type']).toContain('image/jpeg');
    expect(r1.headers['x-poster-cache']).toBe('MISS');
    expect(r1.body.length).toBeGreaterThan(100);

    const cached = path.join(cacheDir, 'sample.jpg');
    const cstat = await fs.stat(cached);
    expect(cstat.size).toBeGreaterThan(0);

    const r2 = await request(app).get('/poster/sample.jpg');
    expect(r2.status).toBe(200);
    expect(r2.headers['x-poster-cache']).toBe('HIT');
    expect(r2.body.length).toBe(r1.body.length);
  }, 60_000);

  it('returns 404 for an unknown id', async () => {
    const app = express();
    app.get(
      '/poster/:id.jpg',
      createPosterMiddleware({
        cacheDir,
        resolveSource: () => null,
      }),
    );
    const r = await request(app).get('/poster/nope.jpg');
    expect(r.status).toBe(404);
  });

  it('rejects path traversal ids', async () => {
    const app = express();
    app.get(
      '/poster/:id.jpg',
      createPosterMiddleware({
        cacheDir,
        resolveSource: () => sample1s,
      }),
    );
    const r = await request(app).get('/poster/..%2Fevil.jpg');
    expect(r.status).toBe(400);
  });
});
