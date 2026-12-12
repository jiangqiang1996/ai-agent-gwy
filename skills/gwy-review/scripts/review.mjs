#!/usr/bin/env node
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const INTERVALS = [1, 3, 7, 14, 30, 60];
const STATUSES = new Set(["active", "mastered", "archived"]);

function out(payload, code = 0) {
  process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
  process.exitCode = code;
}

function fail(action, message) {
  out({ ok: false, action, error: message }, 1);
}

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

function rootOf(options) {
  return resolve(options.root || process.cwd());
}

function recordsPath(root) {
  return join(root, "data", "review", "records.json");
}

function ensureDir(path) {
  mkdirSync(path, { recursive: true });
}

function atomicWrite(path, content) {
  ensureDir(dirname(path));
  const tmp = `${path}.tmp`;
  writeFileSync(tmp, content, "utf8");
  try {
    if (existsSync(path)) unlinkSync(path);
    renameSync(tmp, path);
  } catch (error) {
    try {
      if (existsSync(path)) unlinkSync(path);
      renameSync(tmp, path);
    } catch {
      throw error;
    }
  }
}

function readRecords(root) {
  const path = recordsPath(root);
  if (!existsSync(path)) return [];
  let raw;
  try {
    raw = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    throw new Error("错题数据文件无法解析，请先修复 data/review/records.json");
  }
  if (!Array.isArray(raw)) throw new Error("错题数据必须是数组");
  const invalid = raw.find((item) => (
    !item
    || typeof item !== "object"
    || typeof item.id !== "string"
    || typeof item.topic !== "string"
    || typeof item.question !== "string"
    || !STATUSES.has(item.status)
    || (item.reviewCount !== undefined && !Number.isInteger(item.reviewCount))
    || (item.lastReviewedAt !== undefined && item.lastReviewedAt !== null && typeof item.lastReviewedAt !== "string")
    || (item.nextReviewAt !== undefined && item.nextReviewAt !== null && typeof item.nextReviewAt !== "string")
    || (item.createdAt !== undefined && typeof item.createdAt !== "string")
  ));
  if (invalid) throw new Error("错题数据中存在损坏记录，请先修复 data/review/records.json");
  return raw;
}

function saveRecords(root, records) {
  atomicWrite(recordsPath(root), JSON.stringify(records, null, 2));
}

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return false;
  return date.toISOString().slice(0, 10) === value;
}

function localDateOf(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function todayOf(options) {
  const raw = typeof options.date === "string" ? options.date.trim() : "";
  if (!raw) return localDateOf(new Date());
  if (!isValidDate(raw)) throw new Error(`无效日期 "${raw}"，请使用 YYYY-MM-DD`);
  return raw;
}

function addDays(date, days) {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function textOption(options, key, maxLength) {
  const raw = options[key];
  if (raw === undefined || raw === true || raw === null) return "";
  return String(raw).trim().slice(0, maxLength);
}

function requireText(options, key, label, maxLength) {
  const value = textOption(options, key, maxLength);
  if (!value) throw new Error(`必须提供 --${key}（${label}）`);
  return value;
}

function findRecord(records, id) {
  const record = records.find((item) => item.id === id);
  if (!record) throw new Error(`找不到错题记录：${id}`);
  return record;
}

function summarize(record) {
  const next = record.status === "mastered" ? "已掌握" : `下次复习 ${record.nextReviewAt}`;
  return `[${record.topic}] ${record.question.slice(0, 40)}（${record.reason || "其他"}，${next}）`;
}

function addRecord(options) {
  const date = todayOf(options);
  const topic = requireText(options, "topic", "模块或题型", 40);
  const question = requireText(options, "question", "题干摘要或错题描述", 500);
  const reason = textOption(options, "reason", 40) || "其他";
  const record = {
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    topic,
    source: textOption(options, "source", 200),
    question,
    correctAnswer: textOption(options, "correct", 20),
    myAnswer: textOption(options, "mine", 20),
    reason,
    note: textOption(options, "note", 1000),
    status: "active",
    reviewCount: 0,
    lastReviewedAt: null,
    nextReviewAt: addDays(date, INTERVALS[0]),
  };
  return record;
}

function listRecords(records, options, date) {
  const topic = textOption(options, "topic", 40);
  const status = textOption(options, "status", 20);
  if (status && !STATUSES.has(status)) {
    throw new Error(`无效状态 "${status}"，可选：active、mastered、archived`);
  }
  const filtered = records.filter((record) => {
    if (topic && record.topic !== topic) return false;
    if (status && record.status !== status) return false;
    return true;
  });
  const dueOnly = options.due === true;
  return filtered
    .filter((record) => !dueOnly || (record.status === "active" && record.nextReviewAt && record.nextReviewAt <= date))
    .sort((a, b) => {
      const left = a.nextReviewAt || "9999-12-31";
      const right = b.nextReviewAt || "9999-12-31";
      if (left !== right) return left.localeCompare(right);
      return String(a.createdAt || "").localeCompare(String(b.createdAt || ""));
    });
}

function buildStats(records, date) {
  const topics = new Map();
  const reasons = new Map();
  let due = 0;
  let active = 0;
  let mastered = 0;
  let archived = 0;

  for (const record of records) {
    if (record.status === "active") active += 1;
    if (record.status === "mastered") mastered += 1;
    if (record.status === "archived") archived += 1;
    const isDue = record.status === "active" && record.nextReviewAt && record.nextReviewAt <= date;
    if (isDue) due += 1;

    const topic = topics.get(record.topic) || { topic: record.topic, total: 0, active: 0, mastered: 0, due: 0 };
    topic.total += 1;
    if (record.status === "active") topic.active += 1;
    if (record.status === "mastered") topic.mastered += 1;
    if (isDue) topic.due += 1;
    topics.set(record.topic, topic);

    reasons.set(record.reason || "其他", (reasons.get(record.reason || "其他") || 0) + 1);
  }

  return {
    date,
    total: records.length,
    active,
    mastered,
    archived,
    due,
    byTopic: [...topics.values()].sort((a, b) => b.total - a.total || a.topic.localeCompare(b.topic)),
    byReason: [...reasons.entries()]
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason)),
  };
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const action = options._[0];
  const root = rootOf(options);

  if (!action) {
    fail("unknown", "用法：node scripts/review.mjs <add|list|due|done|mastered|archive|remove|stats> [options]");
    return;
  }

  try {
    const date = todayOf(options);
    const records = readRecords(root);

    switch (action) {
      case "add": {
        const record = addRecord(options);
        records.push(record);
        saveRecords(root, records);
        out({
          ok: true,
          action,
          status: "created",
          message: `已记录错题：${summarize(record)}`,
          record,
        });
        return;
      }
      case "list":
      case "due": {
        const filtered = listRecords(records, action === "due" ? { ...options, due: true } : options, date);
        out({
          ok: true,
          action,
          status: "listed",
          message: `共 ${filtered.length} 条记录`,
          records: filtered,
        });
        return;
      }
      case "done": {
        const id = requireText(options, "id", "错题 id", 80);
        const record = findRecord(records, id);
        if (record.status === "mastered") {
          out({ ok: true, action, status: "mastered", message: "该错题已标记为掌握", record });
          return;
        }
        if (record.lastReviewedAt === date) {
          throw new Error(`该错题在 ${date} 已复习过；同一天重复记录会打乱间隔，请按实际复习日期记录`);
        }
        record.reviewCount = (record.reviewCount || 0) + 1;
        record.lastReviewedAt = date;
        const note = textOption(options, "note", 1000);
        if (note) {
          record.note = record.note ? `${record.note}\n${note}` : note;
        }
        if (record.reviewCount >= INTERVALS.length) {
          record.status = "mastered";
          record.nextReviewAt = null;
        } else {
          record.status = "active";
          record.nextReviewAt = addDays(date, INTERVALS[record.reviewCount]);
        }
        saveRecords(root, records);
        out({
          ok: true,
          action,
          status: record.status === "mastered" ? "mastered" : "reviewed",
          message: record.status === "mastered"
            ? `已完成第 ${record.reviewCount} 次复习，标记为掌握`
            : `已完成第 ${record.reviewCount} 次复习，下次复习 ${record.nextReviewAt}`,
          record,
        });
        return;
      }
      case "mastered":
      case "archive": {
        const id = requireText(options, "id", "错题 id", 80);
        const record = findRecord(records, id);
        record.status = action === "mastered" ? "mastered" : "archived";
        record.nextReviewAt = null;
        saveRecords(root, records);
        out({
          ok: true,
          action,
          status: record.status,
          message: action === "mastered" ? "已标记为掌握" : "已归档",
          record,
        });
        return;
      }
      case "remove": {
        const id = requireText(options, "id", "错题 id", 80);
        findRecord(records, id);
        const next = records.filter((item) => item.id !== id);
        saveRecords(root, next);
        out({ ok: true, action, status: "removed", message: "已删除该错题记录" });
        return;
      }
      case "stats": {
        const stats = buildStats(records, date);
        out({
          ok: true,
          action,
          status: "stats",
          message: `共 ${stats.total} 条，待复习 ${stats.due} 条，已掌握 ${stats.mastered} 条`,
          stats,
        });
        return;
      }
      default:
        fail(action, `未知操作 "${action}"`);
    }
  } catch (error) {
    fail(action, error instanceof Error ? error.message : String(error));
  }
}

main();
