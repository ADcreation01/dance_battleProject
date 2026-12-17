// Fails if the server bundle is over the Workers free limit of 3 MiB gzip.
// Run after `pnpm build:cf`. The dry run only packages the Worker; nothing is uploaded.
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const LIMIT_KIB = 3 * 1024;
const require = createRequire(import.meta.url);
const wrangler = join(dirname(require.resolve("wrangler/package.json")), "bin", "wrangler.js");

const run = spawnSync(
  process.execPath,
  // Extra arguments are passed on, for example `--env production` to check that environment's config.
  [
    wrangler,
    "versions",
    "upload",
    "--dry-run",
    "--outdir",
    ".wrangler/size-check",
    ...process.argv.slice(2),
  ],
  { encoding: "utf8" },
);
const output = `${run.stdout ?? ""}${run.stderr ?? ""}`;
const match = output.match(/Total Upload:\s*([\d.]+)\s*KiB\s*\/\s*gzip:\s*([\d.]+)\s*KiB/);

if (run.status !== 0 || !match) {
  console.error(output);
  console.error("Could not measure the bundle. Run `pnpm build:cf` first, then try again.");
  process.exit(1);
}

const [, raw, gzip] = match.map(Number);
const percent = Math.round((gzip / LIMIT_KIB) * 100);
console.log(`Worker bundle: ${raw} KiB, ${gzip} KiB gzip (${percent}% of the 3 MiB limit)`);

if (gzip > LIMIT_KIB) {
  console.error("Over the limit. Remove or lazy-load a server dependency.");
  process.exit(1);
}
