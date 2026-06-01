import type { StrategyName } from './Options.js';

export interface ProbeInfo {
  durationSeconds: number;
  width: number;
  height: number;
  fps: number;
  codec: string;
  bitrate?: number;
}

export interface ExtractedFrame {
  path: string;
  timestampSeconds?: number;
  bytes?: number;
}

export interface ExtractResult {
  strategy: StrategyName;
  source: ProbeInfo;
  frames: ExtractedFrame[];
  /** Full ffmpeg arg array — useful for debugging + snapshot tests. */
  command: string[];
  elapsedMs: number;
}
