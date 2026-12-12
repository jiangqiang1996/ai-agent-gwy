#!/usr/bin/env node
import { existsSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const skillsDir = join(root, "skills");

function walk(dir, results = []) {
  if (!existsSync(dir)) return results;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git") continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, results);
    else if (entry.name.endsWith(".test.mjs")) results.push(full);
  }
  return results;
}

const tests = [...walk(skillsDir), ...walk(join(root, "tools", "tests"))];

if (tests.length === 0) {
  console.log("没有发现测试文件。");
  process.exit(0);
}

console.log(`运行 ${tests.length} 个测试文件：`);
for (const file of tests) {
  console.log(`  - ${relative(root, file)}`);
}

const result = spawnSync(process.execPath, ["--test", ...tests], {
  cwd: root,
  stdio: "inherit",
});

process.exit(result.status ?? 1);
