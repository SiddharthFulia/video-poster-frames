export type StrategyName = 'thumbnail' | 'grid' | 'sceneChange';

export type OutputFormat = 'jpg' | 'webp';

/** Seconds (number) or HH:MM:SS[.ss] (string). */
export type Timecode = number | string;

export interface CommonExtractOptions {
  input: string;
  output?: string;
  format?: OutputFormat;
  /** 1..100, mapped per-encoder in ffmpeg/quality.ts. */
  quality?: number;
  width?: number;
  ffmpegPath?: string;
  ffprobePath?: string;
  overwrite?: boolean;
}

export interface ThumbnailOptions extends CommonExtractOptions {
  strategy: 'thumbnail';
  /** Frames the `thumbnail` filter inspects. Range 2..500, default 100. */
  sampleSize?: number;
  seek?: Timecode;
}

export interface GridOptions extends CommonExtractOptions {
  strategy: 'grid';
  cols?: number;
  rows?: number;
  tileWidth?: number;
  padding?: number;
  background?: string;
  evenlySpaced?: boolean;
}

export interface SceneChangeOptions extends CommonExtractOptions {
  strategy: 'sceneChange';
  /** Range 0..1, default 0.4 — lower = more frames. */
  threshold?: number;
  maxFrames?: number;
  /** Drops near-duplicate detections; default 1.0s. */
  minGapSeconds?: number;
}

export type ExtractOptions = ThumbnailOptions | GridOptions | SceneChangeOptions;
