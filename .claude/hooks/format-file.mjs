// PostToolUse (Edit|Write|MultiEdit): format and lint-fix the changed file. Never blocks.
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const file = JSON.parse(readFileSync(0, "utf8"))?.tool_input?.file_path ?? "";
if (/\.(ts|tsx|js|mjs|json|css|md)$/.test(file)) {
  spawnSync("pnpm", ["exec", "prettier", "--write", "--log-level", "warn", file], { stdio: "ignore" });
}
if (/\.(ts|tsx)$/.test(file)) {
  spawnSync("pnpm", ["exec", "eslint", "--fix", "--quiet", file], { stdio: "ignore" });
}
process.exit(0);
