import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../scripts/bank.mjs", import.meta.url));

function run(root, args) {
  const result = spawnSync(process.execPath, [script, ...args, "--root", root], { encoding: "utf8" });
  return JSON.parse(result.stdout);
}

function write(root, name, content) {
  const path = join(root, name);
  writeFileSync(path, content, "utf8");
  return path;
}

test("import recognises numbered questions, headings, inline answers and duplicates", () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-question-bank-"));
  try {
    const file = write(root, "questions.md", [
      "# 行测",
      "",
      "## 资料分析",
      "",
      "1. 2024 年某市 GDP 同比增长 5.2%，上年为 4.8%，则两年平均增长约为？",
      "A. 5.0%",
      "B. 5.2%",
      "C. 5.4%",
      "D. 5.6%",
      "答案：A",
      "解析：两年平均增长率约为 (5.2%+4.8%)/2=5.0%。",
      "",
      "2. 下列说法正确的是（ ）。",
      "A. 甲",
      "B. 乙",
      "C. 丙",
      "D. 丁",
      "【答案】D 解析：略。",
      "",
      "## 判断推理",
      "",
      "3. 图形推理：下列图形符合规律的是？",
      "A. 图一 B. 图二 C. 图三 D. 图四",
      "答案：C",
      "",
      "4. 2024 年某市 GDP 同比增长 5.2%，上年为 4.8%，则两年平均增长约为？",
      "A. 5.0%",
      "B. 5.2%",
      "C. 5.4%",
      "D. 5.6%",
      "答案：A",
    ].join("\n"));

    const imported = run(root, ["import", "--file", file]);
    assert.equal(imported.ok, true);
    assert.equal(imported.status, "imported");
    assert.equal(imported.added, 3);
    assert.equal(imported.duplicated, 1);
    assert.equal(imported.invalid, 0);

    const bank = JSON.parse(readFileSync(join(root, "data", "question-bank", "bank.json"), "utf8"));
    assert.equal(bank.questions.length, 3);
    assert.equal(bank.questions[0].subject, "行测");
    assert.equal(bank.questions[0].module, "资料分析");
    assert.equal(bank.questions[0].answer, "A");
    assert.deepEqual(bank.questions[0].options.map((option) => option.text), ["5.0%", "5.2%", "5.4%", "5.6%"]);
    assert.equal(bank.questions[1].answer, "D");
    assert.equal(bank.questions[1].explanation, "略。");
    assert.equal(bank.questions[2].module, "判断推理");

    const repeated = run(root, ["import", "--file", file]);
    assert.equal(repeated.ok, true);
    assert.equal(repeated.status, "duplicated");
    assert.equal(repeated.added, 0);
    assert.equal(repeated.duplicated, 4);
    assert.equal(repeated.total, 3);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("import supports CSV, JSON with BOM, object options and multiple answers", () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-question-bank-"));
  try {
    const csv = write(root, "questions.csv", [
      "题干,选项A,选项B,选项C,选项D,答案,解析,模块,来源,难度,标签",
      '"下列属于行政行为的是？","A. 甲","B. 乙","C. 丙","D. 丁",C,"解析内容",常识判断,自编,2,"行政,法律"',
      '"1+1=？","A. 1","B. 2",,,B,,数量关系,自编,1,',
    ].join("\n"));
    const csvResult = run(root, ["import", "--file", csv]);
    assert.equal(csvResult.ok, true);
    assert.equal(csvResult.added, 2);

    const json = write(root, "questions.json", `\uFEFF${JSON.stringify([
      {
        stem: "多选：以下属于公文特点的是？",
        options: { A: "规范性", B: "权威性", C: "随意性", D: "时效性" },
        answer: "ABD",
        explanation: "公文具有规范性和权威性。",
        module: "公共基础知识",
        type: "多选",
        source: "自编",
        tags: ["自编"],
      },
      {
        stem: "概括材料中的问题。",
        answer: "要点一；要点二",
        module: "申论",
        type: "主观",
        minutes: 12,
      },
    ])}`);
    const jsonResult = run(root, ["import", "--file", json]);
    assert.equal(jsonResult.ok, true);
    assert.equal(jsonResult.added, 2);
    assert.equal(jsonResult.selfGenerated, 1);
    assert.equal(jsonResult.total, 4);

    const stats = run(root, ["stats"]);
    assert.equal(stats.stats.selfGenerated, 1);

    const list = run(root, ["list", "--limit", "10"]);
    const csvQuestion = list.items.find((item) => item.module === "常识判断");
    assert.deepEqual(csvQuestion.options.map((option) => option.text), ["甲", "乙", "丙", "丁"]);
    assert.equal(csvQuestion.answer, "C");
    assert.equal(csvQuestion.difficulty, 2);
    assert.deepEqual(csvQuestion.tags, ["行政", "法律"]);

    const multiple = list.items.find((item) => item.module === "公共基础知识");
    assert.equal(multiple.type, "multiple");
    assert.equal(multiple.answer, "ABD");
    assert.equal(multiple.options.length, 4);

    const subjective = list.items.find((item) => item.module === "申论");
    assert.equal(subjective.type, "subjective");
    assert.equal(subjective.minutes, 12);
    assert.equal(subjective.answer, "要点一；要点二");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("text import handles question numbers, inline options, missing answers and subjective questions", () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-question-bank-"));
  try {
    const file = write(root, "mixed.md", [
      "模块：判断推理",
      "来源：自编",
      "",
      "第1题 以下属于多选的是（ ）",
      "A. 甲",
      "B. 乙",
      "C. 丙",
      "D. 丁",
      "答案：AB 解析：甲和乙正确。",
      "",
      "2、没有答案的题",
      "A、一",
      "B、二",
      "",
      "3. 主观题：请概括问题。",
      "答案：问题一是……",
    ].join("\n"));

    const imported = run(root, ["import", "--file", file]);
    assert.equal(imported.ok, true);
    assert.equal(imported.added, 3);
    assert.equal(imported.warnings, 1);
    assert.equal(imported.issues[0].severity, "warning");

    const list = run(root, ["list", "--limit", "10"]);
    assert.equal(list.items[0].type, "multiple");
    assert.equal(list.items[0].answer, "AB");
    assert.equal(list.items[1].answer, "");
    assert.equal(list.items[2].type, "subjective");
    assert.equal(list.items[0].source, "自编");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("plan schedules all questions, today mixes reviews, and record advances the interval", () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-question-bank-"));
  try {
    const questions = [];
    for (const module of ["资料分析", "判断推理", "言语理解"]) {
      for (let index = 1; index <= 4; index += 1) {
        questions.push({
          stem: `${module} 第 ${index} 题`,
          options: { A: "甲", B: "乙", C: "丙", D: "丁" },
          answer: "A",
          explanation: "解析",
          module,
          source: "自编",
        });
      }
    }
    const file = write(root, "bank.json", JSON.stringify(questions));
    const imported = run(root, ["import", "--file", file]);
    assert.equal(imported.ok, true);
    assert.equal(imported.added, 12);

    const planned = run(root, [
      "plan",
      "--days", "4",
      "--daily-minutes", "20",
      "--review-ratio", "0.25",
      "--start", "2026-01-01",
      "--weak", "资料分析",
    ]);
    assert.equal(planned.ok, true);
    assert.equal(planned.status, "created");
    assert.equal(planned.plan.totalQuestions, 12);
    assert.equal(planned.plan.unscheduled, 0);
    assert.equal(planned.preview.length > 0, true);

    const plan = JSON.parse(readFileSync(join(root, "data", "question-bank", "plan.json"), "utf8"));
    const plannedIds = plan.days.flatMap((day) => day.questionIds);
    assert.equal(plannedIds.length, 12);
    assert.equal(new Set(plannedIds).size, 12);

    const today = run(root, ["today", "--date", "2026-01-01", "--minutes", "30"]);
    assert.equal(today.ok, true);
    assert.equal(today.items.length > 0, true);
    const first = today.items[0];

    const wrong = run(root, ["record", "--id", first.id, "--result", "wrong", "--date", "2026-01-01"]);
    assert.equal(wrong.ok, true);
    assert.equal(wrong.record.nextReviewAt, "2026-01-02");
    assert.equal(wrong.record.status, "reviewing");

    const nextDay = run(root, ["today", "--date", "2026-01-02", "--minutes", "30"]);
    const review = nextDay.items.find((item) => item.id === first.id);
    assert.equal(review.kind, "review");
    assert.equal(nextDay.summary.selectedReviews >= 1, true);

    let record = wrong.record;
    for (let index = 0; index < 5; index += 1) {
      const done = run(root, ["record", "--id", first.id, "--result", "right", "--date", record.nextReviewAt]);
      assert.equal(done.ok, true);
      record = done.record;
    }
    assert.equal(record.status, "mastered");
    assert.equal(record.nextReviewAt, null);

    const stats = run(root, ["stats", "--date", "2026-02-25"]);
    assert.equal(stats.ok, true);
    assert.equal(stats.stats.attempted, 1);
    assert.equal(stats.stats.mastered, 1);
    assert.equal(stats.stats.accuracy, 83.3);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("remove deletes a question from the bank, progress and plan references", () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-question-bank-"));
  try {
    const file = write(root, "bank.json", JSON.stringify([
      { stem: "题一", options: { A: "甲", B: "乙" }, answer: "A", module: "言语理解" },
      { stem: "题二", options: { A: "甲", B: "乙" }, answer: "B", module: "言语理解" },
    ]));
    run(root, ["import", "--file", file]);
    run(root, ["plan", "--days", "2", "--daily-minutes", "30", "--start", "2026-01-01"]);
    const list = run(root, ["list", "--limit", "10"]);
    const removedId = list.items[0].id;
    const removed = run(root, ["remove", "--id", removedId]);
    assert.equal(removed.ok, true);
    assert.equal(removed.remaining, 1);

    const after = run(root, ["list", "--limit", "10"]);
    assert.equal(after.total, 1);
    assert.equal(after.items[0].id === removedId, false);

    const plan = JSON.parse(readFileSync(join(root, "data", "question-bank", "plan.json"), "utf8"));
    assert.equal(plan.totalQuestions, 1);
    assert.equal(plan.days.flatMap((day) => day.questionIds).includes(removedId), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("text import handles compact options, example labels and numbered explanations", () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-question-bank-"));
  try {
    const file = write(root, "examples.md", [
      "# 行测",
      "",
      "## 资料分析",
      "",
      "1.5 倍是常见倍数关系，下面进入例题。",
      "",
      "【例题】第一题？",
      "A.5.0%B.5.2%C.5.4%D.5.6%",
      "答案：A",
      "解析：",
      "1. 先看材料",
      "2. 再计算",
      "",
      "【例题】第二题？",
      "A.甲B.乙C.丙D.丁",
      "答案：B",
    ].join("\n"));

    const imported = run(root, ["import", "--file", file]);
    assert.equal(imported.ok, true);
    assert.equal(imported.added, 2);
    assert.equal(imported.invalid, 0);
    assert.equal(imported.warnings, 0);

    const list = run(root, ["list", "--limit", "10"]);
    assert.match(list.items[0].stem, /1\.5 倍/);
    assert.match(list.items[1].stem, /1\.5 倍/);
    assert.deepEqual(list.items[0].options.map((option) => option.text), ["5.0%", "5.2%", "5.4%", "5.6%"]);
    assert.equal(list.items[0].type, "single");
    assert.match(list.items[0].explanation, /先看材料/);
    assert.match(list.items[0].explanation, /再计算/);
    assert.equal(list.items[0].module, "资料分析");
    assert.deepEqual(list.items[1].options.map((option) => option.text), ["甲", "乙", "丙", "丁"]);
    assert.equal(list.items[1].answer, "B");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("module headings switch subject for mixed-subject files", () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-question-bank-"));
  try {
    const file = write(root, "mixed-subjects.md", [
      "# 行测",
      "",
      "## 资料分析",
      "",
      "1. 行测题？",
      "A. 甲",
      "B. 乙",
      "答案：A",
      "",
      "## 申论",
      "",
      "2. 申论题？",
      "A. 甲",
      "B. 乙",
      "答案：B",
      "",
      "一、判断推理",
      "",
      "3. 判断推理题？",
      "A. 甲",
      "B. 乙",
      "答案：A",
    ].join("\n"));

    const imported = run(root, ["import", "--file", file]);
    assert.equal(imported.ok, true);
    assert.equal(imported.added, 3);
    const list = run(root, ["list", "--limit", "10"]);
    assert.equal(list.items[0].subject, "行测");
    assert.equal(list.items[0].module, "资料分析");
    assert.equal(list.items[1].subject, "申论");
    assert.equal(list.items[1].module, "申论");
    assert.equal(list.items[2].subject, "行测");
    assert.equal(list.items[2].module, "判断推理");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("record rejects a second attempt on the same day", () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-question-bank-"));
  try {
    const file = write(root, "one.json", JSON.stringify([
      { stem: "同一天重复记录", options: { A: "甲", B: "乙" }, answer: "A", module: "言语理解" },
    ]));
    run(root, ["import", "--file", file]);
    const id = run(root, ["list", "--limit", "1"]).items[0].id;

    const first = run(root, ["record", "--id", id, "--answer", "A", "--date", "2026-01-01"]);
    assert.equal(first.ok, true);
    assert.equal(first.record.stage, 1);
    assert.equal(first.record.nextReviewAt, "2026-01-04");

    const second = run(root, ["record", "--id", id, "--answer", "A", "--date", "2026-01-01"]);
    assert.equal(second.ok, false);
    assert.match(second.error, /已有作答记录/);

    const progress = JSON.parse(readFileSync(join(root, "data", "question-bank", "progress.json"), "utf8"));
    assert.equal(progress.records[id].attempts, 1);
    assert.equal(progress.records[id].stage, 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("CSV accepts JSON options and 题型, and stats reports module accuracy", () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-question-bank-"));
  try {
    const csv = write(root, "mixed.csv", [
      "题干,选项,答案,解析,模块,题型",
      '"下列属于行政行为的是？","[""A. 甲"",""B. 乙"",""C. 丙"",""D. 丁""]",AB,"解析",常识判断,多选',
      '"1+1=？","[""A. 1"",""B. 2""]",A,"解析",数量关系,单选',
    ].join("\n"));
    const imported = run(root, ["import", "--file", csv]);
    assert.equal(imported.ok, true);
    assert.equal(imported.added, 2);

    const list = run(root, ["list", "--limit", "10"]);
    const multiple = list.items.find((item) => item.module === "常识判断");
    assert.equal(multiple.type, "multiple");
    assert.deepEqual(multiple.options.map((option) => option.text), ["甲", "乙", "丙", "丁"]);

    run(root, ["record", "--id", multiple.id, "--answer", "AB", "--date", "2026-01-01"]);
    const second = list.items.find((item) => item.module === "数量关系");
    run(root, ["record", "--id", second.id, "--answer", "B", "--date", "2026-01-01"]);

    const stats = run(root, ["stats"]);
    const byModule = Object.fromEntries(stats.stats.byModule.map((item) => [item.module, item]));
    assert.equal(byModule["常识判断"].attempts, 1);
    assert.equal(byModule["常识判断"].correct, 1);
    assert.equal(byModule["常识判断"].accuracy, 100);
    assert.equal(byModule["数量关系"].attempts, 1);
    assert.equal(byModule["数量关系"].correct, 0);
    assert.equal(byModule["数量关系"].accuracy, 0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("remove recalculates unscheduled count after deleting an unscheduled question", () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-question-bank-"));
  try {
    const questions = [];
    for (let index = 1; index <= 8; index += 1) {
      questions.push({ stem: `题 ${index}`, options: { A: "甲", B: "乙" }, answer: "A", module: "言语理解" });
    }
    const file = write(root, "eight.json", JSON.stringify(questions));
    run(root, ["import", "--file", file]);
    const planned = run(root, ["plan", "--days", "1", "--daily-minutes", "5", "--review-ratio", "0", "--start", "2026-01-01"]);
    assert.equal(planned.ok, true);
    assert.equal(planned.plan.unscheduled, 3);

    const plan = JSON.parse(readFileSync(join(root, "data", "question-bank", "plan.json"), "utf8"));
    const scheduled = new Set(plan.days.flatMap((day) => day.questionIds));
    const unscheduled = run(root, ["list", "--limit", "10"]).items.find((item) => !scheduled.has(item.id));
    assert.ok(unscheduled);

    const removed = run(root, ["remove", "--id", unscheduled.id]);
    assert.equal(removed.ok, true);
    const updated = JSON.parse(readFileSync(join(root, "data", "question-bank", "plan.json"), "utf8"));
    assert.equal(updated.unscheduled, 2);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("invalid inputs fail without creating a usable plan", () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-question-bank-"));
  try {
    const missing = run(root, ["import", "--file", join(root, "missing.md")]);
    assert.equal(missing.ok, false);
    assert.match(missing.error, /找不到文件/);

    const empty = write(root, "empty.md", "这里只有说明文字，没有题目编号。");
    const emptyResult = run(root, ["import", "--file", empty]);
    assert.equal(emptyResult.ok, false);
    assert.equal(emptyResult.status, "empty");

    const badJson = write(root, "bad.json", "{not json}");
    const badResult = run(root, ["import", "--file", badJson]);
    assert.equal(badResult.ok, false);
    assert.match(badResult.error, /JSON 解析失败/);

    const badQuestion = write(root, "bad-question.md", "1. 缺选项的题\n题型：单选\nA. 只有一个选项\n答案：A\n");
    const badQuestionResult = run(root, ["import", "--file", badQuestion]);
    assert.equal(badQuestionResult.ok, false);
    assert.equal(badQuestionResult.status, "empty");
    assert.equal(badQuestionResult.invalid, 1);
    assert.match(badQuestionResult.error, /没有从文件中识别到可入库的题目/);

    const pdf = write(root, "questions.pdf", "%PDF-1.7");
    const pdfResult = run(root, ["import", "--file", pdf]);
    assert.equal(pdfResult.ok, false);
    assert.match(pdfResult.error, /二进制格式/);

    const badType = run(root, ["import", "--file", empty, "--type", "unknown"]);
    assert.equal(badType.ok, false);
    assert.match(badType.error, /--type/);

    const badDifficulty = run(root, ["import", "--file", empty, "--difficulty", "9"]);
    assert.equal(badDifficulty.ok, false);
    assert.match(badDifficulty.error, /--difficulty/);

    const noPlan = run(root, ["today", "--date", "2026-01-01"]);
    assert.equal(noPlan.ok, false);
    assert.match(noPlan.error, /刷题计划/);

    const badDate = run(root, ["stats", "--date", "2026-02-31"]);
    assert.equal(badDate.ok, false);
    assert.match(badDate.error, /无效日期/);

    const unknownId = run(root, ["record", "--id", "q_missing", "--result", "right"]);
    assert.equal(unknownId.ok, false);
    assert.match(unknownId.error, /找不到题目/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
