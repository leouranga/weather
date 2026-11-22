/**
 * Runs Vitest with a normalised working directory.
 *
 * On Windows, editors sometimes start terminals in "c:\..." (lowercase drive
 * letter). Vitest then loads two copies of itself ("c:" and "C:") and every
 * test file fails with "Cannot read properties of undefined (reading 'config')".
 * Upper-casing the drive letter avoids that. On macOS/Linux this is a no-op.
 */
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

const cwd = process.cwd().replace(/^[a-z]:/, (drive) => drive.toUpperCase());
const require = createRequire(path.join(cwd, "package.json"));
const vitestCli = path.join(path.dirname(require.resolve("vitest/package.json")), "vitest.mjs");

const result = spawnSync(process.execPath, [vitestCli, ...process.argv.slice(2)], {
  cwd,
  stdio: "inherit",
});
process.exit(result.status ?? 1);
