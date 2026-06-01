export { extract } from './extract.js';
export { probe } from './ffmpeg/probe.js';
export { getStrategy, strategies } from './strategies/index.js';

export { createPosterMiddleware } from './middleware/poster.js';
export type { PosterMiddlewareOptions } from './middleware/poster.js';

export type {
  ExtractOptions,
  ThumbnailOptions,
  GridOptions,
  SceneChangeOptions,
  OutputFormat,
  StrategyName,
  Timecode,
  CommonExtractOptions,
} from './types/Options.js';

export type {
  ExtractResult,
  ExtractedFrame,
  ProbeInfo,
} from './types/Result.js';

export {
  parseTimecode,
  formatTimecode,
  evenlySpacedTimestamps,
} from './utils/timecodes.js';
