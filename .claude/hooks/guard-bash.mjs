// PreToolUse (Bash): block commands that can damage shared environments.
import { readFileSync } from "node:fs";

const cmd = JSON.parse(readFileSync(0, "utf8"))?.tool_input?.command ?? "";
const rules = [
  [/supabase\s+db\s+reset\b.*--linked/, "Resetting a linked (remote) Supabase DB is not allowed."],
  [/supabase\s+db\s+push\b/, "Migrations reach staging/production only through CI. Open a PR instead."],
  [/git\s+push\b.*(--force|-f\b)/, "Force push is not allowed."],
  [/rm\s+-rf\s+(\/|~|\.)(\s|$)/, "Refusing a broad rm -rf."],
  [/wrangler\s+deploy\b|opennextjs-cloudflare\s+deploy\b/, "Production deploys go through CI after the release-check skill and owner approval."],
];
for (const [re, msg] of rules) {
  if (re.test(cmd)) { process.stderr.write(`Blocked: ${msg}\n`); process.exit(2); }
}
process.exit(0);
