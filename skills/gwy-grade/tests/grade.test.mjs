import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../scripts/grade.mjs", import.meta.url));

function run(args) {
  const result = spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });
  return JSON.parse(result.stdout);
}

test("objective grading normalizes case, separators and order", () => {
  const correct = run(["--type", "objective", "--correct", "ABD", "--user", "a,b,d"]);
  assert.equal(correct.ok, true);
  assert.equal(correct.correct, true);
  assert.equal(correct.userAnswer, "ABD");

  const wrong = run(["--type", "objective", "--correct", "B", "--user", "C"]);
  assert.equal(wrong.correct, false);
  assert.match(wrong.message, /B/);

  const duplicate = run(["--type", "objective", "--correct", "AB", "--user", "AAB"]);
  assert.equal(duplicate.correct, true);

  const empty = run(["--type", "objective", "--correct", "B", "--user", ""]);
  assert.equal(empty.ok, false);
  assert.match(empty.error, /没有 A–Z/);

  const singleHint = run(["--type", "objective", "--correct", "B", "--user", "AC"]);
  assert.equal(singleHint.correct, false);
  assert.match(singleHint.hint, /单选题/);
});

test("subjective grading returns a rubric instruction", () => {
  const result = run(["--type", "subjective"]);
  assert.equal(result.ok, true);
  assert.equal(result.type, "subjective");
  assert.match(result.message, /评分维度/);
});
