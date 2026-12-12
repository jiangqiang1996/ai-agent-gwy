import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../scripts/export-markdown.mjs", import.meta.url));

function run(root, args) {
  const result = spawnSync(process.execPath, [script, ...args, "--root", root], { encoding: "utf8" });
  return JSON.parse(result.stdout);
}

test("export markdown writes a timestamped file", () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-export-md-"));
  try {
    writeFileSync(join(root, "note.md"), "## 标题\n\n内容", "utf8");
    const payload = run(root, ["--title", "学习笔记", "--input", "note.md"]);
    assert.equal(payload.ok, true);
    assert.match(payload.path, /^output\/学习笔记-\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}Z\.md$/);
    const exported = readFileSync(join(root, payload.path), "utf8");
    assert.match(exported, /## 标题/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("export markdown rejects path traversal and empty content", () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-export-md-"));
  try {
    const traversal = run(root, ["--title", "../evil", "--content", "hello"]);
    assert.equal(traversal.ok, false);
    assert.match(traversal.error, /路径分隔符|\.\./);

    const empty = run(root, ["--title", "空内容"]);
    assert.equal(empty.ok, false);
    assert.match(empty.error, /不能为空/);
    assert.equal(existsSync(join(root, "output")), false);

    mkdirSync(join(root, "dir"));
    const directory = run(root, ["--input", "dir"]);
    assert.equal(directory.ok, false);
    assert.match(directory.error, /不是文件/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
