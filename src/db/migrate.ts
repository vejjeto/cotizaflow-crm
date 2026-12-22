import { getDbContext } from "./index";

function main(): void {
  const ctx = getDbContext();
  ctx.sqlite.prepare("SELECT 1").get();
  console.info("[cotizaflow-crm] Database migrations applied successfully.");
}

main();
