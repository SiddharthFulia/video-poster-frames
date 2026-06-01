import type { ExtractOptions, StrategyName } from '../types/Options.js';
import type { ExtractResult, ProbeInfo } from '../types/Result.js';
import { runThumbnail } from './thumbnail.js';
import { runGrid } from './grid.js';
import { runSceneChange } from './sceneChange.js';

export type StrategyRunner = (
  opts: ExtractOptions,
  output: string,
  probe: ProbeInfo,
) => Promise<ExtractResult>;

export const strategies: Record<StrategyName, StrategyRunner> = {
  thumbnail: (opts, output, probe) =>
    runThumbnail(opts as Extract<ExtractOptions, { strategy: 'thumbnail' }>, output, probe),
  grid: (opts, output, probe) =>
    runGrid(opts as Extract<ExtractOptions, { strategy: 'grid' }>, output, probe),
  sceneChange: (opts, output, probe) =>
    runSceneChange(
      opts as Extract<ExtractOptions, { strategy: 'sceneChange' }>,
      output,
      probe,
    ),
};

export function getStrategy(name: StrategyName): StrategyRunner {
  const runner = strategies[name];
  if (!runner) throw new Error(`Unknown strategy: ${name}`);
  return runner;
}

export * from './thumbnail.js';
export * from './grid.js';
export * from './sceneChange.js';
