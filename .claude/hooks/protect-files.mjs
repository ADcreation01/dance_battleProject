// PreToolUse (Edit|Write|MultiEdit): block edits to secrets, applied migrations and generated files.
// Exit code 2 blocks the tool call and shows stderr to Claude.
import { existsSync, readFileSync } from "node:fs";
import { relative } from "node:path";

const input = JSON.parse(readFileSync(0, "utf8"));
const file = input?.tool_input?.file_path ?? "";
const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const rel = relative(root, file).replaceAll("\\", "/");

const block = (msg) => { process.stderr.write(msg + "\n"); process.exit(2); };

if (/(^|\/)\.env(\.|$)/.test(rel)) block(`Blocked: ${rel} holds secrets. Ask the product owner to change env values.`);
if (rel === "lib/supabase/types.ts") block("Blocked: lib/supabase/types.ts is generated. Run `pnpm db:types` instead.");
if (rel.startsWith("supabase/migrations/") && existsSync(file))
  block(`Blocked: ${rel} already exists. Never edit a migration; create a new one with \`pnpm db:new <name>\`.`);
process.exit(0);
