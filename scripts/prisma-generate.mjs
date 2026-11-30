import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.join(root, "..");

const onVercel = process.env.VERCEL === "1" || process.env.VERCEL_ENV;
const schema = onVercel
  ? "prisma/schema.postgres.prisma"
  : existsSync(path.join(appRoot, "prisma", "schema.prisma"))
    ? "prisma/schema.prisma"
    : "prisma/schema.postgres.prisma";

execSync(`npx prisma generate --schema=${schema}`, {
  cwd: appRoot,
  stdio: "inherit",
  env: process.env,
});