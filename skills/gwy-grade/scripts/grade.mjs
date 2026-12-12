#!/usr/bin/env node
function parseArgs(argv) {
  const options = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith("--")) {
      options._.push(arg);
      continue;
    }
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) {
      options[key] = true;
      continue;
    }
    options[key] = next;
    i += 1;
  }
  return options;
}

function normalizeAnswer(raw) {
  const letters = String(raw || "")
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .split("");
  return Array.from(new Set(letters)).sort().join("");
}

function out(payload, code = 0) {
  process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
  process.exitCode = code;
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const type = options.type || "objective";

  if (type !== "objective") {
    out({
      ok: true,
      type: "subjective",
      message: "主观题需要按评分维度判断，请使用技能文档中的四维评分流程。",
    });
    return;
  }

  const correct = options.correct;
  const user = options.user;

  if (typeof correct !== "string" || typeof user !== "string") {
    out({ ok: false, type, error: "必须提供 --correct 和 --user" }, 1);
    return;
  }

  const normalizedCorrect = normalizeAnswer(correct);
  const normalizedUser = normalizeAnswer(user);

  if (!normalizedCorrect) {
    out({ ok: false, type, error: "正确答案中没有 A–Z 选项" }, 1);
    return;
  }

  const isCorrect = normalizedCorrect === normalizedUser;

  out({
    ok: true,
    type,
    correct: isCorrect,
    correctAnswer: normalizedCorrect,
    userAnswer: normalizedUser,
    message: isCorrect ? "回答正确" : `回答错误，正确答案是 ${normalizedCorrect}`,
  });
}

main();
