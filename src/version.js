/**
 * version.js — dead-doctor
 * The version shown in the CLI, read from package.json so it always matches the release.
 */

import { readFileSync } from "node:fs";

export const VERSION = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
).version;
