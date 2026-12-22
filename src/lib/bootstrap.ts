import { runSeed } from "./seed";

const g = globalThis as unknown as { __sksBootstrapped?: boolean };

export function ensureBootstrapped(): void {
  if (g.__sksBootstrapped) return;
  try {
    runSeed(false);
    g.__sksBootstrapped = true;
  } catch (err) {
    console.error("Database bootstrap error:", err);
  }
}
