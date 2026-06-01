import { spawn, SpawnOptions } from 'node:child_process';

export interface RunOptions {
  cwd?: string;
  /** SIGKILL after this many ms. */
  timeoutMs?: number;
  captureStderr?: boolean;
}

export interface RunResult {
  exitCode: number;
  stdout: string;
  stderr: string;
  command: string[];
}

/** Spawn binary with array args — no shell, so quoting / injection is moot. */
export function runBinary(
  binary: string,
  args: string[],
  opts: RunOptions = {},
): Promise<RunResult> {
  const captureStderr = opts.captureStderr !== false;

  return new Promise((resolve, reject) => {
    const spawnOpts: SpawnOptions = {
      cwd: opts.cwd,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    };

    const child = spawn(binary, args, spawnOpts);

    let stdout = '';
    let stderr = '';
    let killedByTimeout = false;

    const timer = opts.timeoutMs
      ? setTimeout(() => {
          killedByTimeout = true;
          child.kill('SIGKILL');
        }, opts.timeoutMs)
      : null;

    child.stdout?.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf8');
    });

    if (captureStderr) {
      child.stderr?.on('data', (chunk: Buffer) => {
        stderr += chunk.toString('utf8');
      });
    }

    child.on('error', (err) => {
      if (timer) clearTimeout(timer);
      reject(err);
    });

    child.on('close', (code) => {
      if (timer) clearTimeout(timer);
      if (killedByTimeout) {
        const err = new Error(
          `Binary "${binary}" exceeded timeout of ${opts.timeoutMs}ms and was killed.`,
        );
        (err as NodeJS.ErrnoException).code = 'ETIMEDOUT';
        reject(err);
        return;
      }
      resolve({
        exitCode: code ?? -1,
        stdout,
        stderr,
        command: [binary, ...args],
      });
    });
  });
}

/** Run a binary and throw on non-zero exit. */
export async function runOrThrow(
  binary: string,
  args: string[],
  opts: RunOptions = {},
): Promise<RunResult> {
  const result = await runBinary(binary, args, opts);
  if (result.exitCode !== 0) {
    throw new Error(
      `${binary} exited with code ${result.exitCode}\n` +
        `command: ${[binary, ...args].join(' ')}\n` +
        `stderr:\n${result.stderr.slice(-4000)}`,
    );
  }
  return result;
}
