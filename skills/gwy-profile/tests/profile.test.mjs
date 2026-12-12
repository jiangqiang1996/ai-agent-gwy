import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../scripts/profile.mjs", import.meta.url));

function run(root, args) {
  const result = spawnSync(process.execPath, [script, ...args, "--root", root], { encoding: "utf8" });
  const payload = JSON.parse(result.stdout);
  return { result, payload };
}

test("profile create, check, stats, update, plan and overwrite", () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-profile-"));
  try {
    const created = run(root, ["create", "--name", "张三", "--exam", "guokao,shengkao", "--region", "广东", "--identity", "working"]);
    assert.equal(created.payload.ok, true);
    assert.equal(created.payload.status, "created");
    assert.deepEqual(created.payload.profile.examTypes, ["guokao", "shengkao"]);
    assert.equal(created.payload.profile.region, "广东");
    assert.equal(created.payload.profile.identity, "working");

    const checked = run(root, ["check", "--name", "张三"]);
    assert.equal(checked.payload.status, "existing");

    const stats = run(root, ["stats", "--name", "张三"]);
    assert.equal(stats.payload.ok, true);
    assert.match(stats.payload.message, /张三/);

    const updated = run(root, ["update", "--name", "张三", "--new-name", "李四", "--region", "江苏", "--identity", "campus"]);
    assert.equal(updated.payload.ok, true);
    assert.equal(updated.payload.profile.name, "李四");
    assert.equal(updated.payload.profile.region, "江苏");
    assert.equal(updated.payload.profile.identity, "campus");

    const planned = run(root, ["plan", "--name", "李四", "--content", "第一阶段：基础"]);
    assert.equal(planned.payload.ok, true);
    assert.equal(planned.payload.profile.studyPlan.content, "第一阶段：基础");

    const profileFile = join(root, "data", "users", `${planned.payload.profile.id}.json`);
    assert.equal(existsSync(profileFile), true);
    const saved = JSON.parse(readFileSync(profileFile, "utf8"));
    assert.equal(saved.name, "李四");

    const overwritten = run(root, ["overwrite", "--name", "李四", "--exam", "shiyedanwei"]);
    assert.equal(overwritten.payload.ok, true);
    assert.deepEqual(overwritten.payload.profile.examTypes, ["shiyedanwei"]);
    assert.equal(overwritten.payload.profile.studyPlan, null);

    const listed = run(root, ["list"]);
    assert.equal(listed.payload.ok, true);
    assert.equal(listed.payload.profiles.length, 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("legacy profile without id keeps the file stem as id", () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-profile-"));
  try {
    const usersDir = join(root, "data", "users");
    mkdirSync(usersDir, { recursive: true });
    writeFileSync(join(usersDir, "legacy.json"), JSON.stringify({
      name: "旧用户",
      createdAt: "2025-01-01T00:00:00.000Z",
      examTypes: [],
      region: null,
      studyPlan: null,
    }), "utf8");

    const loaded = run(root, ["load", "--name", "旧用户"]);
    assert.equal(loaded.payload.ok, true);
    assert.equal(loaded.payload.profile.id, "legacy");

    const updated = run(root, ["update", "--name", "旧用户", "--region", "北京"]);
    assert.equal(updated.payload.ok, true);
    assert.equal(updated.payload.profile.id, "legacy");
    assert.equal(existsSync(join(usersDir, "legacy.json")), true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("profile rejects invalid region and duplicate names", () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-profile-"));
  try {
    run(root, ["create", "--name", "张三"]);
    const duplicate = run(root, ["create", "--name", "张三"]);
    assert.equal(duplicate.payload.status, "exists");

    const invalid = run(root, ["create", "--name", "王五", "--region", "火星"]);
    assert.equal(invalid.payload.ok, false);
    assert.match(invalid.payload.error, /无效地区/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
