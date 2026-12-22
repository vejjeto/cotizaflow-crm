import { type DatabaseContext, getDbContext } from "./index";
import { seedDatabase } from "./seed";

const globalForSeed = globalThis as unknown as {
  __cotizaSeeded?: boolean;
};

export function getSeededDbContext(): DatabaseContext {
  const ctx = getDbContext();
  if (!globalForSeed.__cotizaSeeded) {
    seedDatabase(ctx);
    globalForSeed.__cotizaSeeded = true;
  }
  return ctx;
}
