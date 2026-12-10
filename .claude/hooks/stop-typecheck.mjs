// Stop: before Claude finishes, make sure the project still type-checks.
// Exit 2 sends the errors back to Claude to fix. stop_hook_active prevents an endless loop.
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const input = JSON.parse(readFileSync(0, "utf8"));
if (input?.stop_hook_active) process.exit(0);

// A shell is needed because on Windows pnpm is a .cmd file, which cannot be started directly.
// The command is a fixed string, so nothing from the input reaches the shell.
const r = spawnSync("pnpm -s typecheck", {
  encoding: "utf8",
  shell: true,
  cwd: process.env.CLAUDE_PROJECT_DIR || process.cwd(),
});
if (r.status !== 0) {
  const out = ((r.stdout ?? "") + (r.stderr ?? "")).split("\n").slice(0, 40).join("\n");
  const why = r.error ? `Typecheck could not run: ${r.error.message}` : "Type errors remain. Fix them before finishing:";
  process.stderr.write(`${why}\n${out}\n`);
  process.exit(2);
}
process.exit(0);
