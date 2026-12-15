import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { scanUnusedImports } from "../src/scanner.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", ".test-imports-fixture");

function write(rel, content) {
  const full = path.join(root, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
}

function fail(msg, data) {
  console.error("FAIL", msg, data ?? "");
  process.exit(1);
}

fs.rmSync(root, { recursive: true, force: true });

// Code right after an import that has braces and parentheses. This used to be
// read as an import line and crashed with "Unterminated group".
write("cart.ts", `import { useStore } from './store'
const total = useStore({ select: (s) => s.items.reduce((x, y) => x + y, 0) })
export default total
`);

// `$` is a valid name and a regex anchor; it must be escaped, not matched as end-of-input.
write("money.ts", `import { $, format } from './fmt'
export const price = format(10)
`);

// Multi-line import with a type specifier, an alias and a comment.
write("page.tsx", `import {
  Button,
  type ButtonProps,
  Card as Panel, // the wrapper
  Unused,
} from './ui'
export function Page(p: ButtonProps) { return Panel(Button(p)) }
`);

// Destructuring and object literals that look like specifiers but aren't imports.
write("config.ts", `import { load } from './load'
const { host, port } = load()
export default { host, port }
`);

let issues;
try {
  issues = await scanUnusedImports(root);
} catch (e) {
  fail("scanner threw:", e.message);
}

const unused = Object.fromEntries(issues.map((i) => [i.file, i.extra.map((u) => u.name).sort()]));
console.log("unused imports", unused);

const expect = {
  "money.ts": ["$"],
  "page.tsx": ["Unused"],
};
for (const [file, names] of Object.entries(expect)) {
  if (JSON.stringify(unused[file]) !== JSON.stringify(names)) fail(`${file}: expected ${names}, got`, unused[file]);
}
for (const file of ["cart.ts", "config.ts"]) {
  if (unused[file]) fail(`${file}: false positive`, unused[file]);
}
if (issues.find((i) => i.file === "page.tsx")?.line !== 1) fail("page.tsx: wrong line number");

fs.rmSync(root, { recursive: true, force: true });
console.log("PASS");
