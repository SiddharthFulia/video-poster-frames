import path from 'node:path';
import express from 'express';
import { createPosterMiddleware } from '../src/middleware/poster.js';

const app = express();

const SOURCES: Record<string, string> = {
  intro: path.resolve('fixtures/sample-10s.mp4'),
  promo: path.resolve('fixtures/sample-1s.mp4'),
};

app.get(
  '/poster/:id.jpg',
  createPosterMiddleware({
    cacheDir: path.resolve('.poster-cache'),
    strategy: 'thumbnail',
    width: 1280,
    quality: 82,
    resolveSource: async (id) => SOURCES[id] ?? null,
  }),
);

app.get(
  '/grid/:id.jpg',
  createPosterMiddleware({
    cacheDir: path.resolve('.poster-cache/grid'),
    strategy: 'grid',
    width: 1600,
    quality: 80,
    resolveSource: async (id) => SOURCES[id] ?? null,
  }),
);

const port = Number(process.env.PORT ?? 3001);
app.listen(port, () => {
  console.log(`poster server on http://localhost:${port}`);
  console.log(`try:  curl http://localhost:${port}/poster/intro.jpg -o intro.jpg`);
});
