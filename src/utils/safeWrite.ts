import { promises as fs } from 'node:fs';
import path from 'node:path';

/** `.partial` sibling — write here, then rename so readers never see a half-written file. */
export function partialPath(finalPath: string): string {
  return `${finalPath}.partial`;
}

export async function ensureDir(forFilePath: string): Promise<void> {
  await fs.mkdir(path.dirname(forFilePath), { recursive: true });
}

/** Atomic-ish rename. On EEXIST (Windows) delete + retry once. */
export async function commitPartial(finalPath: string): Promise<void> {
  const partial = partialPath(finalPath);
  try {
    await fs.rename(partial, finalPath);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'EEXIST') {
      await fs.unlink(finalPath).catch(() => undefined);
      await fs.rename(partial, finalPath);
    } else {
      throw err;
    }
  }
}

/** Best-effort cleanup on failure. Never throws. */
export async function discardPartial(finalPath: string): Promise<void> {
  await fs.unlink(partialPath(finalPath)).catch(() => undefined);
}

export async function exists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}
