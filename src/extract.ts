import type { ExtractOptions } from './types/Options.js';
import type { ExtractResult } from './types/Result.js';
import { probe } from './ffmpeg/probe.js';
import { getStrategy } from './strategies/index.js';
import { resolveOutput } from './utils/output.js';

/** Probe source, resolve output path, dispatch to the registered strategy. */
export async function extract(options: ExtractOptions): Promise<ExtractResult> {
  if (!options.input) {
    throw new Error('extract(): "input" is required.');
  }
  if (!options.strategy) {
    throw new Error('extract(): "strategy" is required.');
  }

  const probeInfo = await probe(options.input, options.ffprobePath);
  const output = resolveOutput(options);
  const runner = getStrategy(options.strategy);
  return runner(options, output, probeInfo);
}
