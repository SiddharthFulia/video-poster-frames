import path from 'node:path';
import { promises as fs } from 'node:fs';
import { createReadStream } from 'node:fs';
import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { extract } from '../extract.js';
import type { StrategyName, OutputFormat } from '../types/Options.js';
import { exists } from '../utils/safeWrite.js';
import { formatExtension } from '../utils/output.js';

export interface PosterMiddlewareOptions {
  /** Map id (e.g. "intro" from /poster/intro.jpg) → absolute source path, or null/throw for 404. */
  resolveSource: (id: string, req: Request) => Promise<string | null> | string | null;
  cacheDir: string;
  strategy?: StrategyName;
  format?: OutputFormat;
  width?: number;
  quality?: number;
  paramName?: string;
  cacheControl?: string;
  onError?: (err: unknown) => void;
}

/** Express handler: lazy-extract on first hit, cache to disk, serve on subsequent hits. */
export function createPosterMiddleware(
  opts: PosterMiddlewareOptions,
): RequestHandler {
  if (!opts || !opts.cacheDir) {
    throw new Error('createPosterMiddleware: cacheDir is required.');
  }
  if (typeof opts.resolveSource !== 'function') {
    throw new Error('createPosterMiddleware: resolveSource must be a function.');
  }

  const strategy: StrategyName = opts.strategy ?? 'thumbnail';
  const format: OutputFormat = opts.format ?? 'jpg';
  const ext = formatExtension(format);
  const cacheControl =
    opts.cacheControl ?? 'public, max-age=31536000, immutable';
  const onError = opts.onError ?? ((err) => console.error('[poster]', err));
  const paramName = opts.paramName ?? 'id';

  // per-id in-flight map so two concurrent first-hits don't spawn two ffmpegs on the same source
  const inflight = new Map<string, Promise<string>>();

  return async function posterHandler(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      let id: string | undefined =
        (req.params && (req.params as Record<string, string>)[paramName]) ||
        undefined;

      if (!id) {
        const base = path.basename(req.path);
        const dot = base.lastIndexOf('.');
        id = dot > 0 ? base.slice(0, dot) : base;
      }
      if (!id) {
        res.status(400).send('Missing id');
        return;
      }

      // refuse path traversal
      if (id.includes('/') || id.includes('\\') || id.includes('..')) {
        res.status(400).send('Bad id');
        return;
      }

      const cachePath = path.join(opts.cacheDir, `${id}${ext}`);

      if (await exists(cachePath)) {
        res.setHeader('Content-Type', format === 'webp' ? 'image/webp' : 'image/jpeg');
        res.setHeader('Cache-Control', cacheControl);
        res.setHeader('X-Poster-Cache', 'HIT');
        createReadStream(cachePath).pipe(res);
        return;
      }

      const sourcePath = await opts.resolveSource(id, req);
      if (!sourcePath) {
        res.status(404).send('Not found');
        return;
      }

      let job = inflight.get(id);
      if (!job) {
        job = (async () => {
          await fs.mkdir(opts.cacheDir, { recursive: true });
          // re-check after acquiring the in-flight slot
          if (await exists(cachePath)) return cachePath;

          if (strategy === 'sceneChange') {
            throw new Error(
              'sceneChange strategy is not supported by the single-file poster middleware.',
            );
          }

          const result = await extract({
            strategy,
            input: sourcePath,
            output: cachePath,
            format,
            width: opts.width,
            quality: opts.quality,
          } as Parameters<typeof extract>[0]);
          return result.frames[0].path;
        })();
        inflight.set(id, job);
        job.finally(() => inflight.delete(id));
      }

      const writtenPath = await job;

      res.setHeader('Content-Type', format === 'webp' ? 'image/webp' : 'image/jpeg');
      res.setHeader('Cache-Control', cacheControl);
      res.setHeader('X-Poster-Cache', 'MISS');
      createReadStream(writtenPath).pipe(res);
    } catch (err) {
      onError(err);
      if (!res.headersSent) {
        res.status(500).send('Poster extraction failed');
      } else {
        next(err);
      }
    }
  };
}
