// Where the local Supabase stack and the app under test live. Values come from the environment
// (E2E_*) or, when those are not set, from `supabase status` of the running local stack.
import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

/** The ticket secret of the test server (playwright.config.ts) and of tests that need the mail key. */
export const e2eTicketSecret = "e2e-only-ticket-secret-not-a-real-key-0123456789";

export type E2eEnv = {
  appUrl: string;
  supabaseUrl: string;
  anonKey: string;
  serviceKey: string;
  mailpitUrl: string;
};

let cached: E2eEnv | undefined;

function statusOutput(): Record<string, string> {
  // The Supabase CLI needs Docker's tools on the path. On Windows Docker Desktop keeps them here.
  const docker = path.join(
    process.env.LOCALAPPDATA ?? "",
    "Programs",
    "DockerDesktop",
    "resources",
    "bin",
  );
  const env = { ...process.env };
  if (existsSync(docker)) env.PATH = `${env.PATH}${path.delimiter}${docker}`;
  const out = execSync("pnpm exec supabase status -o env", { env, encoding: "utf8" });
  const values: Record<string, string> = {};
  for (const line of out.split(/\r?\n/)) {
    const m = line.match(/^([A-Z_]+)="?(.*?)"?$/);
    if (m) values[m[1]!] = m[2]!;
  }
  return values;
}

export function e2eEnv(): E2eEnv {
  if (cached) return cached;
  const given = {
    supabaseUrl: process.env.E2E_SUPABASE_URL,
    anonKey: process.env.E2E_SUPABASE_ANON_KEY,
    serviceKey: process.env.E2E_SUPABASE_SERVICE_KEY,
  };
  const stack = given.supabaseUrl && given.anonKey && given.serviceKey ? null : statusOutput();
  cached = {
    appUrl: process.env.E2E_APP_URL ?? "http://localhost:3100",
    supabaseUrl: given.supabaseUrl ?? stack!.API_URL!,
    anonKey: given.anonKey ?? stack!.PUBLISHABLE_KEY ?? stack!.ANON_KEY!,
    serviceKey: given.serviceKey ?? stack!.SERVICE_ROLE_KEY!,
    mailpitUrl: process.env.E2E_MAILPIT_URL ?? "http://127.0.0.1:54324",
  };
  return cached;
}
