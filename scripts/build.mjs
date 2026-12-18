#!/usr/bin/env node
/**
 * Safe build wrapper for JobTrack.
 *
 * - Always generates the Prisma client and runs `next build`.
 * - Only runs `prisma migrate deploy` on Vercel production builds (or when
 *   RUN_MIGRATIONS=true is explicitly set), preventing PR preview builds and
 *   database-less CI builds from mutating or failing against production DBs.
 */
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);

function resolvePackageBin(pkgName, binName = pkgName) {
  const pkgJsonPath = require.resolve(`${pkgName}/package.json`);
  const pkg = require(pkgJsonPath);
  const binRel =
    typeof pkg.bin === "string" ? pkg.bin : pkg.bin?.[binName];
  if (!binRel) {
    throw new Error(`Could not resolve "${binName}" binary for package "${pkgName}".`);
  }
  return path.resolve(path.dirname(pkgJsonPath), binRel);
}

function runNodeBin(binPath, args) {
  execFileSync(process.execPath, [binPath, ...args], { stdio: "inherit" });
}

const prismaBin = resolvePackageBin("prisma");
const nextBin = resolvePackageBin("next");

console.log("[build] Generating Prisma Client...");
runNodeBin(prismaBin, ["generate"]);

const shouldRunMigrations =
  process.env.VERCEL_ENV === "production" ||
  process.env.RUN_MIGRATIONS === "true";

if (shouldRunMigrations) {
  console.log("[build] Deploying Prisma migrations...");
  runNodeBin(prismaBin, ["migrate", "deploy"]);
} else {
  console.log(
    `[build] Skipping prisma migrate deploy (VERCEL_ENV=${process.env.VERCEL_ENV || "unset"}).`,
  );
}

console.log("[build] Running Next.js build...");
runNodeBin(nextBin, ["build"]);
