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
    const created = run(root, [
      "create",
      "--name", "张三",
      "--exam", "guokao,shengkao",
      "--region", "广东",
      "--identity", "working",
      "--target-date", "2027-03-15",
      "--daily-minutes", "120",
      "--goal", "省考行测 70 分",
    ]);
    assert.equal(created.payload.ok, true);
    assert.equal(created.payload.status, "created");
    assert.deepEqual(created.payload.profile.examTypes, ["guokao", "shengkao"]);
    assert.equal(created.payload.profile.region, "广东");
    assert.equal(created.payload.profile.identity, "working");
    assert.equal(created.payload.profile.targetDate, "2027-03-15");
    assert.equal(created.payload.profile.dailyMinutes, 120);
    assert.equal(created.payload.profile.goal, "省考行测 70 分");

    const checked = run(root, ["check", "--name", "张三"]);
    assert.equal(checked.payload.status, "existing");

    const stats = run(root, ["stats", "--name", "张三"]);
    assert.equal(stats.payload.ok, true);
    assert.match(stats.payload.message, /张三/);
    assert.match(stats.payload.message, /2027-03-15/);
    assert.match(stats.payload.message, /120 分钟/);

    const updated = run(root, [
      "update",
      "--name", "张三",
      "--new-name", "李四",
      "--region", "江苏",
      "--identity", "fulltime",
      "--target-date", "2027-04-20",
      "--daily-minutes", "240",
      "--goal", "省考行测 75 分",
    ]);
    assert.equal(updated.payload.ok, true);
    assert.equal(updated.payload.profile.name, "李四");
    assert.equal(updated.payload.profile.region, "江苏");
    assert.equal(updated.payload.profile.identity, "fulltime");
    assert.equal(updated.payload.profile.targetDate, "2027-04-20");
    assert.equal(updated.payload.profile.dailyMinutes, 240);
    assert.equal(updated.payload.profile.goal, "省考行测 75 分");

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
    assert.equal(loaded.payload.profile.targetDate, null);
    assert.equal(loaded.payload.profile.dailyMinutes, null);
    assert.equal(loaded.payload.profile.goal, null);

    const updated = run(root, ["update", "--name", "旧用户", "--region", "北京"]);
    assert.equal(updated.payload.ok, true);
    assert.equal(updated.payload.profile.id, "legacy");
    assert.equal(existsSync(join(usersDir, "legacy.json")), true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("profile can clear optional fields", () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-profile-"));
  try {
    run(root, ["create", "--name", "钱八", "--identity", "fulltime", "--target-date", "2027-03-15", "--daily-minutes", "180", "--goal", "行测 70"]);
    const cleared = run(root, ["update", "--name", "钱八", "--identity", "unset", "--target-date", "", "--daily-minutes", "", "--goal", ""]);
    assert.equal(cleared.payload.ok, true);
    assert.equal(cleared.payload.profile.identity, null);
    assert.equal(cleared.payload.profile.targetDate, null);
    assert.equal(cleared.payload.profile.dailyMinutes, null);
    assert.equal(cleared.payload.profile.goal, null);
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

    const invalidDate = run(root, ["create", "--name", "赵六", "--target-date", "2027-02-31"]);
    assert.equal(invalidDate.payload.ok, false);
    assert.match(invalidDate.payload.error, /无效考试日期/);

    const invalidMinutes = run(root, ["create", "--name", "孙七", "--daily-minutes", "5"]);
    assert.equal(invalidMinutes.payload.ok, false);
    assert.match(invalidMinutes.payload.error, /每日时长/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("profile overwrite validates before replacing and keeps the same id", () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-profile-"));
  try {
    const created = run(root, ["create", "--name", "吴九", "--region", "广东", "--goal", "行测 70"]);
    assert.equal(created.payload.ok, true);
    const originalId = created.payload.profile.id;

    const failed = run(root, ["overwrite", "--name", "吴九", "--region", "火星"]);
    assert.equal(failed.payload.ok, false);
    assert.match(failed.payload.error, /无效地区/);

    const afterFailure = run(root, ["stats", "--name", "吴九"]);
    assert.equal(afterFailure.payload.ok, true);
    assert.equal(afterFailure.payload.profile.id, originalId);
    assert.equal(afterFailure.payload.profile.region, "广东");
    assert.equal(afterFailure.payload.profile.goal, "行测 70");

    const overwritten = run(root, ["overwrite", "--name", "吴九", "--region", "江苏", "--exam", "shiyedanwei"]);
    assert.equal(overwritten.payload.ok, true);
    assert.equal(overwritten.payload.profile.id, originalId);
    assert.equal(overwritten.payload.profile.region, "江苏");
    assert.equal(overwritten.payload.profile.goal, null);
    assert.deepEqual(overwritten.payload.profile.examTypes, ["shiyedanwei"]);

    const listed = run(root, ["list"]);
    assert.equal(listed.payload.profiles.length, 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("profile update validates all fields before saving a rename", () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-profile-"));
  try {
    run(root, ["create", "--name", "周十", "--region", "浙江"]);
    const failed = run(root, [
      "update",
      "--name", "周十",
      "--new-name", "周十一",
      "--region", "火星",
    ]);
    assert.equal(failed.payload.ok, false);
    assert.match(failed.payload.error, /无效地区/);

    assert.equal(run(root, ["check", "--name", "周十"]).payload.status, "existing");
    assert.equal(run(root, ["check", "--name", "周十一"]).payload.status, "available");
    assert.equal(run(root, ["stats", "--name", "周十"]).payload.profile.region, "浙江");
    assert.equal(run(root, ["list"]).payload.profiles.length, 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("profile validates exam types and clears fields with unset", () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-profile-"));
  try {
    const invalid = run(root, ["create", "--name", "郑十二", "--exam", "guokao,unknown"]);
    assert.equal(invalid.payload.ok, false);
    assert.match(invalid.payload.error, /无效考试类型/);
    assert.equal(existsSync(join(root, "data", "users")), false);

    const created = run(root, [
      "create",
      "--name", "郑十二",
      "--exam", "国考,事业单位",
      "--region", "福建省",
      "--identity", "在职",
      "--daily-minutes", "90",
      "--goal", "行测 70",
    ]);
    assert.equal(created.payload.ok, true);
    assert.deepEqual(created.payload.profile.examTypes, ["guokao", "shiyedanwei"]);
    assert.equal(created.payload.profile.region, "福建");
    assert.equal(created.payload.profile.identity, "working");

    const cleared = run(root, [
      "update",
      "--name", "郑十二",
      "--exam", "unset",
      "--region", "unset",
      "--identity", "unset",
      "--daily-minutes", "unset",
      "--goal", "unset",
    ]);
    assert.equal(cleared.payload.ok, true);
    assert.deepEqual(cleared.payload.profile.examTypes, []);
    assert.equal(cleared.payload.profile.region, null);
    assert.equal(cleared.payload.profile.identity, null);
    assert.equal(cleared.payload.profile.dailyMinutes, null);
    assert.equal(cleared.payload.profile.goal, null);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("legacy Chinese identity is migrated instead of dropped", () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-profile-"));
  try {
    const usersDir = join(root, "data", "users");
    mkdirSync(usersDir, { recursive: true });
    writeFileSync(join(usersDir, "legacy-cn.json"), JSON.stringify({
      name: "旧档案",
      createdAt: "2025-01-01T00:00:00.000Z",
      identity: "在职",
      examTypes: ["guokao"],
      region: "北京",
    }), "utf8");

    const loaded = run(root, ["load", "--name", "旧档案"]);
    assert.equal(loaded.payload.ok, true);
    assert.equal(loaded.payload.profile.identity, "working");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
