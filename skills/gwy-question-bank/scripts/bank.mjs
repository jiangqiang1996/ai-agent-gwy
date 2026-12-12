#!/usr/bin/env node
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, isAbsolute, join, resolve } from "node:path";

const SCHEMA_VERSION = 1;
const REVIEW_INTERVALS = [1, 3, 7, 14, 30];
const DEFAULT_PLAN_DAYS = 30;
const DEFAULT_DAILY_MINUTES = 60;
const DEFAULT_REVIEW_RATIO = 0.25;
const MAX_PLAN_DAYS = 365;

const MODULE_MINUTES = {
  "资料分析": 2,
  "数量关系": 2.5,
  "判断推理": 1.5,
  "言语理解": 1,
  "常识判断": 0.8,
  "政治理论": 0.8,
  "科学推理": 1.5,
  "申论": 15,
  "公共基础知识": 0.8,
  "综合应用": 15,
};

const SUBJECT_BY_MODULE = {
  "资料分析": "行测",
  "数量关系": "行测",
  "判断推理": "行测",
  "言语理解": "行测",
  "常识判断": "行测",
  "政治理论": "行测",
  "科学推理": "行测",
  "申论": "申论",
  "公共基础知识": "公共基础知识",
  "综合应用": "综合应用",
};

const BINARY_EXTENSIONS = new Set([
  ".pdf", ".docx", ".doc", ".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp",
  ".xlsx", ".xls", ".pptx", ".ppt", ".zip", ".rar", ".7z",
]);

const MULTI_KEYS = new Set(["file", "weak"]);

function out(payload, code = 0) {
  process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
  process.exitCode = code;
}

function fail(action, message, extra = {}) {
  out({ ok: false, action, error: message, ...extra }, 1);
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
    if (MULTI_KEYS.has(key)) {
      const previous = options[key];
      if (previous === undefined) options[key] = [next];
      else if (Array.isArray(previous)) previous.push(next);
      else options[key] = [previous, next];
    } else {
      options[key] = next;
    }
    i += 1;
  }
  return options;
}

function rootOf(options) {
  return resolve(options.root || process.cwd());
}

function dataDir(root) {
  return join(root, "data", "question-bank");
}

function bankPath(root) {
  return join(dataDir(root), "bank.json");
}

function progressPath(root) {
  return join(dataDir(root), "progress.json");
}

function planPath(root) {
  return join(dataDir(root), "plan.json");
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

function readJson(path, fallback, label) {
  if (!existsSync(path)) return fallback;
  let raw;
  try {
    raw = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    throw new Error(`${label}无法解析，请先修复 ${path}`);
  }
  return raw;
}

function readBank(root) {
  const raw = readJson(bankPath(root), null, "题库文件");
  if (!raw) return { version: SCHEMA_VERSION, createdAt: null, updatedAt: null, sources: [], questions: [] };
  if (!Array.isArray(raw.questions)) throw new Error("题库文件格式错误：questions 必须是数组");
  return raw;
}

function readProgress(root) {
  const raw = readJson(progressPath(root), null, "刷题进度文件");
  if (!raw) return { version: SCHEMA_VERSION, updatedAt: null, records: {} };
  if (!raw.records || typeof raw.records !== "object" || Array.isArray(raw.records)) {
    throw new Error("进度文件格式错误：records 必须是对象");
  }
  return raw;
}

function readPlan(root) {
  return readJson(planPath(root), null, "刷题计划文件");
}

function saveBank(root, bank) {
  bank.updatedAt = new Date().toISOString();
  atomicWrite(bankPath(root), JSON.stringify(bank, null, 2));
}

function saveProgress(root, progress) {
  progress.updatedAt = new Date().toISOString();
  atomicWrite(progressPath(root), JSON.stringify(progress, null, 2));
}

function savePlan(root, plan) {
  atomicWrite(planPath(root), JSON.stringify(plan, null, 2));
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

function listOption(options, key) {
  const raw = options[key];
  if (raw === undefined || raw === true || raw === null) return [];
  const values = Array.isArray(raw) ? raw : [raw];
  return values.flatMap((value) => String(value).split(/[，,、;；]/)).map((value) => value.trim()).filter(Boolean);
}

function numberOption(options, key, fallback, min, max, label) {
  const raw = options[key];
  if (raw === undefined || raw === true || raw === null || raw === "") return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new Error(`--${key} 必须是 ${min}–${max} 之间的数字（${label}）`);
  }
  return value;
}

function ratioOption(options, key, fallback) {
  const raw = options[key];
  if (raw === undefined || raw === true || raw === null || raw === "") return fallback;
  const text = String(raw).trim();
  let value = text.endsWith("%") ? Number(text.slice(0, -1)) / 100 : Number(text);
  if (!Number.isFinite(value)) throw new Error(`--${key} 必须是 0–0.8 之间的小数或百分比`);
  if (value > 1) value /= 100;
  return Math.min(0.8, Math.max(0, value));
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

function startDateOf(options) {
  const raw = typeof options.start === "string" ? options.start.trim() : "";
  if (!raw) return localDateOf(new Date());
  if (!isValidDate(raw)) throw new Error(`无效开始日期 "${raw}"，请使用 YYYY-MM-DD`);
  return raw;
}

function addDays(date, days) {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function roundMinutes(value) {
  return Math.round(value * 10) / 10;
}

function letterAt(index) {
  return String.fromCharCode(65 + index);
}

function cleanInlineMarkdown(value) {
  return String(value)
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .trim();
}

function normalizeSubject(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/行测|行政职业能力/.test(raw)) return "行测";
  if (/申论/.test(raw)) return "申论";
  if (/公共基础|公基/.test(raw)) return "公共基础知识";
  if (/综合应用|综应/.test(raw)) return "综合应用";
  if (/职测|职业能力/.test(raw)) return "职测";
  return raw.slice(0, 40);
}

function subjectFromTitle(title) {
  const raw = String(title || "").trim();
  if (/行测|行政职业能力/.test(raw)) return "行测";
  if (/申论/.test(raw)) return "申论";
  if (/公共基础|公基/.test(raw)) return "公共基础知识";
  if (/综合应用|综应/.test(raw)) return "综合应用";
  if (/职测|职业能力/.test(raw)) return "职测";
  return "";
}

function moduleFromTitle(title) {
  const text = String(title || "");
  for (const keyword of Object.keys(MODULE_MINUTES)) {
    if (text.includes(keyword)) return keyword;
  }
  return "";
}

function inferSubject(module) {
  const text = String(module || "");
  for (const [keyword, subject] of Object.entries(SUBJECT_BY_MODULE)) {
    if (text.includes(keyword)) return subject;
  }
  return "";
}

function normalizeType(value) {
  const raw = String(value || "").trim().toLowerCase();
  if (!raw) return "";
  if (raw === "single" || raw === "multiple" || raw === "subjective") return raw;
  if (/多选|多项|不定项/.test(raw)) return "multiple";
  if (/主观|简答|论述|写作|申论|材料|综合|问答/.test(raw)) return "subjective";
  if (/单选|单项|判断|客观/.test(raw)) return "single";
  return "";
}

function parseDifficulty(value) {
  const raw = Number(String(value || "").trim());
  if (!Number.isFinite(raw)) return null;
  const rounded = Math.round(raw);
  if (rounded < 1 || rounded > 5) return null;
  return rounded;
}

function normalizeTags(value) {
  if (value === undefined || value === null || value === "") return [];
  const values = Array.isArray(value) ? value : String(value).split(/[，,、;；|]/);
  const result = [];
  for (const item of values) {
    const tag = cleanInlineMarkdown(item);
    if (tag && !result.includes(tag)) result.push(tag);
    if (result.length >= 10) break;
  }
  return result;
}

function normalizeObjectiveAnswer(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const compact = raw.toUpperCase().replace(/[\s,，、;；/|。．.：:]+/g, "");
  if (/^[A-H]+$/.test(compact)) return [...new Set(compact.split(""))].sort().join("");
  const leading = compact.match(/^[A-H]+/);
  if (leading) return [...new Set(leading[0].split(""))].sort().join("");
  return raw;
}

function normalizeAnswer(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const candidate = raw.replace(/^(?:选择|选|答案是|答案|我选)\s*/i, "").trim();
  return /^[A-Ha-h\s,，、;；/|。．.：:]+$/.test(candidate)
    ? normalizeObjectiveAnswer(candidate)
    : raw.replace(/\s+/g, " ").trim();
}

function fingerprintOf(stem, options, type) {
  const material = [
    stem,
    ...options.map((option) => `${option.label}${option.text}`),
    type,
  ]
    .join("|")
    .toLowerCase()
    .replace(/[\s\u3000]+/g, "")
    .replace(/[，。！？；：、,.!?;:'"“”‘’（）()【】\[\]<>《》…—\-_/\\]/g, "");
  return createHash("sha256").update(material).digest("hex");
}

function parseOptionLine(line) {
  const match = String(line).match(/^\s*([A-Ha-h])\s*[.、．)）:：]\s*(.+)$/);
  if (!match) return null;
  const text = match[2].trim();
  if (!text) return null;
  return { label: match[1].toUpperCase(), text };
}

function splitOptionsFromLine(line) {
  const text = String(line);
  const matches = [...text.matchAll(/(?<![A-Za-z0-9])([A-H])\s*[.、．)）:：]\s*/g)];
  if (matches.length < 3) return null;
  const labels = matches.map((match) => match[1]);
  if (new Set(labels).size !== labels.length) return null;
  const markerStarts = matches.map((match) => match.index + match[0].indexOf(match[1]));
  const prefix = text.slice(0, markerStarts[0]).trim();
  const options = matches.map((match, index) => {
    const start = match.index + match[0].length;
    const end = index + 1 < matches.length ? markerStarts[index + 1] : text.length;
    return { label: match[1].toUpperCase(), text: text.slice(start, end).trim() };
  });
  if (options.some((option) => !option.text)) return null;
  return { prefix, options };
}

function parseQuestionNumber(line) {
  const text = String(line).replace(/^\s*[-*]\s+/, "").trim();
  if (/^\s*(?:\*\*)?(?:第\s*)?\d{1,4}[.．]\d/.test(text)) return null;
  const patterns = [
    /^(?:\*\*)?第\s*(\d{1,4})\s*题\s*[:：.、．)）]?\s*(.*?)(?:\*\*)?$/,
    /^(?:\*\*)?[（(]\s*(\d{1,4})\s*[）)]\s*(.*?)(?:\*\*)?$/,
    /^(?:\*\*)?[Qq]\s*(\d{1,4})\s*[.、．)）:：]\s*(.*?)(?:\*\*)?$/,
    /^(?:\*\*)?(?:第\s*)?(\d{1,4})\s*[.、．)）:：]\s*(.*?)(?:\*\*)?$/,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      return {
        number: Number(match[1]),
        rest: cleanInlineMarkdown((match[2] || "").replace(/^\*\*\s*/, "").replace(/\s*\*\*$/, "")),
      };
    }
  }
  return null;
}

function looksLikeQuestionStart(lines, index) {
  let optionSeen = false;
  for (let i = index + 1; i < Math.min(lines.length, index + 14); i += 1) {
    const line = lines[i].trim();
    if (!line) continue;
    if (/^#{1,4}\s*/.test(line)) break;
    if (/^(?:-{3,}|={3,}|\*{3,})$/.test(line)) break;
    if (parseQuestionNumber(line)) break;
    if (/^[【\[]\s*(?:例题|题目|练习|真题|考题)\s*[】\]]/.test(line)) break;
    if (/^[【\[]\s*[^】\]]{1,40}\s*[】\]]$/.test(line)) break;
    const cnSection = line.match(/^[一二三四五六七八九十]+\s*[、.．]\s*(.{1,40})$/);
    if (cnSection && (moduleFromTitle(cnSection[1]) || subjectFromTitle(cnSection[1]))) break;
    if (parseMetadataLine(line)) break;
    if (parseOptionLine(line) || splitOptionsFromLine(line)) {
      optionSeen = true;
      break;
    }
    if (/^(?:【?\s*(?:正确)?答案|【?\s*(?:解析|分析|详解)|(?:解析|分析|详解)\s*[:：])/.test(line)) break;
  }
  return optionSeen;
}

function splitAnswerAndExplanation(rest) {
  const marker = /(?:【\s*(?:解析|分析|详解|答案解析|点拨)\s*】|(?:解析|分析|详解|答案解析|点拨)\s*[:：])/;
  const index = rest.search(marker);
  if (index === -1) return { answer: rest.trim(), explanation: "" };
  return {
    answer: rest.slice(0, index).trim().replace(/[。；;，,]\s*$/, ""),
    explanation: rest.slice(index).replace(marker, "").trim(),
  };
}

function parseAnswerLine(line) {
  const patterns = [
    /^(?:【\s*(?:正确)?答案\s*】|【\s*参考答案\s*】)\s*[:：]?\s*(.+)$/,
    /^(?:\*\*)?(?:正确)?答案(?:\*\*)?\s*[:：]\s*(.+)$/,
    /^(?:\*\*)?参考答案(?:\*\*)?\s*[:：]\s*(.+)$/,
    /^(?:【\s*答\s*】|答)\s*[:：]\s*(.+)$/,
    /^(?:正确)?答案\s+(.+)$/,
  ];
  for (const pattern of patterns) {
    const match = String(line).match(pattern);
    if (match) return match[1].trim();
  }
  return null;
}

function parseExplanationLine(line) {
  const match = String(line).match(/^(?:【\s*(?:解析|分析|详解|答案解析|点拨)\s*】|(?:解析|分析|详解|答案解析|点拨)\s*[:：])\s*(.*)$/);
  return match ? match[1].trim() : null;
}

function parseMetadataLine(line) {
  const match = String(line).match(/^(?:【\s*(模块|科目|题型|类型|来源|难度|标签|知识点|图片|图示)\s*】|(模块|科目|题型|类型|来源|难度|标签|知识点|图片|图示)\s*[:：])\s*(.+)$/);
  if (!match) return null;
  return { key: match[1] || match[2], value: match[3].trim() };
}

function applyMetadata(target, key, value) {
  switch (key) {
    case "模块":
      target.module = cleanInlineMarkdown(value).slice(0, 60);
      break;
    case "科目":
      target.subject = normalizeSubject(value);
      break;
    case "题型":
    case "类型":
      target.type = normalizeType(value) || cleanInlineMarkdown(value).slice(0, 40);
      break;
    case "来源":
      target.source = cleanInlineMarkdown(value).slice(0, 300);
      break;
    case "难度":
      target.difficulty = parseDifficulty(value);
      break;
    case "标签":
    case "知识点":
      target.tags = normalizeTags(value);
      break;
    case "图片":
    case "图示":
      target.image = cleanInlineMarkdown(value).slice(0, 300);
      break;
    default:
      break;
  }
}

function applyHeading(title, level, state) {
  const text = cleanInlineMarkdown(title);
  if (/^(?:例题|题目|练习|真题|考题|答案|解析|分析|材料(?:[一二三四五六七八九十\d]+)?|说明)$/.test(text)) return;
  const module = moduleFromTitle(text);
  if (module) {
    state.section.module = module;
    const inferred = inferSubject(module);
    const currentSubject = state.section.subject;
    if (inferred && (
      !currentSubject
      || ["申论", "公共基础知识", "综合应用"].includes(inferred)
      || ["申论", "公共基础知识"].includes(currentSubject)
    )) {
      state.section.subject = inferred;
    }
    return;
  }
  const subject = subjectFromTitle(text);
  if (subject) {
    state.section.subject = subject;
    state.section.module = "";
    return;
  }
  const type = normalizeType(text);
  if (type && /(?:题|类型)$/.test(text)) {
    state.section.type = type;
    return;
  }
  if (level >= 2) {
    state.section.module = text.slice(0, 60);
  } else if (!state.section.source) {
    state.section.source = text.slice(0, 300);
  }
}

function dedupeOptions(rawOptions) {
  const map = new Map();
  for (const raw of rawOptions || []) {
    const label = String(raw?.label || "").trim().toUpperCase();
    const text = cleanInlineMarkdown(raw?.text || "");
    if (!label || !text) continue;
    if (map.has(label)) map.set(label, `${map.get(label)}\n${text}`);
    else map.set(label, text);
  }
  return [...map.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([label, text]) => ({ label, text }));
}

function stripOptionPrefix(label, text) {
  const escaped = String(label).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return String(text).trim().replace(new RegExp(`^${escaped}\\s*[.、．)）:：]\\s*`), "").trim();
}

function normalizeOptionList(raw) {
  if (raw === undefined || raw === null || raw === "") return [];
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (
      (trimmed.startsWith("[") && trimmed.endsWith("]"))
      || (trimmed.startsWith("{") && trimmed.endsWith("}"))
    ) {
      try {
        return normalizeOptionList(JSON.parse(trimmed));
      } catch {
        // 不是合法 JSON 时按普通选项文本继续解析
      }
    }
  }
  if (Array.isArray(raw)) {
    return dedupeOptions(raw.map((item, index) => {
      if (item && typeof item === "object") {
        const label = String(item.label ?? item.key ?? item.option ?? letterAt(index));
        return {
          label,
          text: stripOptionPrefix(label, item.text ?? item.value ?? item.content ?? ""),
        };
      }
      const text = String(item);
      const parsed = parseOptionLine(text);
      return parsed || { label: letterAt(index), text };
    }));
  }
  if (typeof raw === "object") {
    return dedupeOptions(Object.entries(raw).map(([label, text]) => ({
      label,
      text: stripOptionPrefix(label, text),
    })));
  }
  const text = String(raw);
  const lines = text.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  if (lines.length >= 2) {
    const parsed = lines.map(parseOptionLine);
    if (parsed.every(Boolean)) return dedupeOptions(parsed);
  }
  const inline = splitOptionsFromLine(text.replace(/\n+/g, " "));
  return inline ? dedupeOptions(inline.options) : [];
}

function buildQuestion(raw) {
  const location = {};
  if (Number.isInteger(raw.line)) location.line = raw.line;
  if (Number.isInteger(raw.index)) location.index = raw.index;
  if (Number.isInteger(raw.row)) location.row = raw.row;

  const issues = [];
  const stem = cleanInlineMarkdown(raw.stem || "").trim();
  const options = normalizeOptionList(raw.options);
  const answerRaw = String(raw.answer || "").trim();
  const explanation = String(raw.explanation || "").trim();
  const normalizedObjectiveAnswer = normalizeObjectiveAnswer(answerRaw);
  const looksObjective = options.length >= 2 || /^[A-H]+$/.test(normalizedObjectiveAnswer);
  const inferredType = looksObjective
    ? (/^[A-H]{2,}$/.test(normalizedObjectiveAnswer) ? "multiple" : "single")
    : "subjective";
  const type = normalizeType(raw.type) || inferredType;
  const answer = type === "subjective" ? answerRaw : normalizeObjectiveAnswer(answerRaw);
  const module = cleanInlineMarkdown(raw.module || "").slice(0, 60) || "未分类";
  const subject = normalizeSubject(raw.subject) || inferSubject(module);
  const source = cleanInlineMarkdown(raw.source || "").slice(0, 300);
  const image = cleanInlineMarkdown(raw.image || "").slice(0, 300);
  const difficulty = parseDifficulty(raw.difficulty);
  const tags = normalizeTags(raw.tags);
  const minutes = Number.isFinite(Number(raw.minutes)) && Number(raw.minutes) > 0
    ? Math.min(240, Number(raw.minutes))
    : null;

  if (!stem) {
    issues.push({ severity: "error", reason: "缺少题干", ...location });
    return { question: null, issues };
  }
  if (type !== "subjective" && options.length < 2) {
    issues.push({ severity: "error", reason: "客观题选项少于 2 个", ...location });
    return { question: null, issues };
  }
  if (!answer && options.length < 2 && !explanation) {
    issues.push({ severity: "error", reason: "缺少选项、答案与解析", ...location });
    return { question: null, issues };
  }
  if (!answer) {
    issues.push({ severity: "warning", reason: "缺少答案，练习时只能自评", ...location });
  }

  const fingerprint = fingerprintOf(stem, options, type);
  const question = {
    id: `q_${fingerprint.slice(0, 12)}`,
    subject,
    module,
    type,
    stem,
    options,
    answer,
    explanation,
    source,
    difficulty,
    tags,
    image,
    minutes,
    fingerprint,
    createdAt: new Date().toISOString(),
  };
  return { question, issues };
}

function createQuestion(number, rest, section, line) {
  const question = {
    number,
    line,
    subject: section.subject || "",
    module: section.module || "",
    source: section.source || "",
    type: section.type || "",
    difficulty: section.difficulty ?? null,
    tags: [...(section.tags || [])],
    image: section.image || "",
    stemParts: [],
    options: [],
    answer: "",
    explanationParts: [],
    inExplanation: false,
    blankAfterExplanation: false,
    materialParts: [],
  };
  const inline = splitOptionsFromLine(rest);
  if (inline) {
    if (inline.prefix) question.stemParts.push(inline.prefix);
    question.options.push(...inline.options);
  } else if (rest) {
    question.stemParts.push(rest);
  }
  return question;
}

function appendToLastOption(question, text) {
  if (!question.options.length) {
    question.stemParts.push(text);
    return;
  }
  const last = question.options[question.options.length - 1];
  last.text = `${last.text}\n${text}`;
}

function parseText(text, defaults, fileName) {
  const normalized = String(text).replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (normalized.includes("\u0000")) throw new Error(`${fileName} 可能是二进制文件，请先转为文本`);
  if (normalized.includes("\uFFFD")) throw new Error(`${fileName} 不是 UTF-8 编码，请另存为 UTF-8 后重试`);
  const lines = normalized.split("\n");
  const items = [];
  const fileIssues = [];
  const state = {
    section: {
      subject: defaults.subject || "",
      module: defaults.module || "",
      source: defaults.source || fileName,
      type: defaults.type || "",
      difficulty: defaults.difficulty ?? null,
      tags: [...(defaults.tags || [])],
    },
  };
  let current = null;
  let expected = null;
  let pendingMaterial = [];

  const spawnQuestion = (number, rest, line) => {
    const question = createQuestion(number, rest, state.section, line);
    question.materialParts = [...pendingMaterial];
    return question;
  };

  const pushCurrent = () => {
    if (!current) return;
    const material = current.stemParts.length ? current.materialParts : [];
    const result = buildQuestion({
      stem: [...material, ...current.stemParts].join("\n"),
      options: current.options,
      answer: current.answer,
      explanation: current.explanationParts.join("\n"),
      subject: current.subject || state.section.subject,
      module: current.module || state.section.module,
      type: current.type || state.section.type,
      source: current.source || state.section.source,
      difficulty: current.difficulty ?? state.section.difficulty,
      tags: current.tags.length ? current.tags : state.section.tags,
      image: current.image,
      minutes: current.minutes,
      line: current.line,
    });
    if (result.question) items.push(result);
    else fileIssues.push(...result.issues.map((issue) => ({ ...issue, severity: "error" })));
    current = null;
  };

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line || line === "```" || line.startsWith("```")) {
      if (!line && current?.inExplanation) current.blankAfterExplanation = true;
      continue;
    }
    if (/^(?:-{3,}|={3,}|\*{3,})$/.test(line)) {
      pushCurrent();
      expected = null;
      pendingMaterial = [];
      continue;
    }

    const heading = line.match(/^(#{1,4})\s*(.+)$/);
    if (heading) {
      pushCurrent();
      expected = null;
      pendingMaterial = [];
      applyHeading(heading[2], heading[1].length, state);
      continue;
    }

    const exampleLabel = line.match(/^[【\[]\s*(?:例题|题目|练习|真题|考题)\s*[】\]]\s*(.*)$/);
    if (exampleLabel) {
      pushCurrent();
      expected = null;
      current = spawnQuestion(null, exampleLabel[1], index + 1);
      continue;
    }

    const answer = parseAnswerLine(line);
    if (answer !== null) {
      if (!current) {
        fileIssues.push({ line: index + 1, severity: "warning", reason: "答案行出现在题目之前，已忽略" });
        continue;
      }
      const split = splitAnswerAndExplanation(answer);
      current.answer = split.answer;
      current.blankAfterExplanation = false;
      if (split.explanation) {
        current.explanationParts.push(split.explanation);
        current.inExplanation = true;
      }
      continue;
    }

    const explanation = parseExplanationLine(line);
    if (explanation !== null) {
      if (current) {
        current.inExplanation = true;
        current.blankAfterExplanation = false;
        if (explanation) current.explanationParts.push(explanation);
      }
      continue;
    }

    const metadata = parseMetadataLine(line);
    if (metadata) {
      applyMetadata(current || state.section, metadata.key, metadata.value);
      continue;
    }

    const bracket = line.match(/^[【\[]\s*([^】\]]{1,40})\s*[】\]]$/);
    if (bracket) {
      pushCurrent();
      expected = null;
      pendingMaterial = [];
      if (bracket[1] === "材料") continue;
      applyHeading(bracket[1], 2, state);
      continue;
    }

    const cnSection = line.match(/^[一二三四五六七八九十]+\s*[、.．]\s*(.{1,40})$/);
    if (cnSection && (moduleFromTitle(cnSection[1]) || subjectFromTitle(cnSection[1]))) {
      pushCurrent();
      applyHeading(cnSection[1], 2, state);
      expected = null;
      pendingMaterial = [];
      continue;
    }

    const numbered = parseQuestionNumber(line);
    if (numbered) {
      let isNew;
      if (!current) {
        isNew = true;
      } else if (current.inExplanation) {
        isNew = looksLikeQuestionStart(lines, index)
          || (expected !== null && current.blankAfterExplanation && numbered.number === expected);
      } else if (expected === null) {
        isNew = true;
      } else {
        isNew = numbered.number === expected || looksLikeQuestionStart(lines, index);
      }
      if (isNew) {
        const isEmptyPlaceholder = current
          && current.stemParts.length === 0
          && current.options.length === 0
          && !current.answer;
        if (isEmptyPlaceholder) {
          current.number = numbered.number;
          current.line = index + 1;
          current.materialParts = [...pendingMaterial];
          current.stemParts.push(numbered.rest);
        } else {
          pushCurrent();
          current = spawnQuestion(numbered.number, numbered.rest, index + 1);
        }
        expected = numbered.number + 1;
        continue;
      }
    }

    if (!current) {
      if (!parseOptionLine(line) && !splitOptionsFromLine(line)) pendingMaterial.push(line);
      continue;
    }

    if (!current.inExplanation) {
      const inline = splitOptionsFromLine(line);
      if (inline) {
        if (inline.prefix) {
          if (current.options.length === 0) current.stemParts.push(inline.prefix);
          else appendToLastOption(current, inline.prefix);
        }
        for (const option of inline.options) {
          const existing = current.options.find((item) => item.label === option.label);
          if (existing) existing.text = `${existing.text}\n${option.text}`;
          else current.options.push(option);
        }
        continue;
      }
      const option = parseOptionLine(line);
      if (option) {
        const existing = current.options.find((item) => item.label === option.label);
        if (existing) existing.text = `${existing.text}\n${option.text}`;
        else current.options.push(option);
        continue;
      }
    }

    if (current.inExplanation) {
      current.explanationParts.push(line);
      current.blankAfterExplanation = false;
    } else if (current.options.length > 0) {
      appendToLastOption(current, line);
    } else {
      current.stemParts.push(line);
    }
  }
  pushCurrent();

  return { items, issues: fileIssues };
}

function parseCsvRows(text) {
  const normalized = String(text).replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < normalized.length; index += 1) {
    const char = normalized[index];
    if (quoted) {
      if (char === '"') {
        if (normalized[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((entry) => entry.some((cell) => cell.trim() !== ""));
}

function normalizeHeader(value) {
  return String(value).trim().replace(/\s+/g, "").toLowerCase();
}

function parseCsv(text, defaults, fileName) {
  const rows = parseCsvRows(text);
  if (rows.length < 2) throw new Error(`${fileName} 没有数据行`);
  const headers = rows[0].map(normalizeHeader);
  const aliases = {
    stem: ["题干", "题目", "问题", "question", "stem"],
    answer: ["答案", "正确答案", "answer", "key"],
    explanation: ["解析", "答案解析", "分析", "explanation", "analysis"],
    subject: ["科目", "考试科目", "subject"],
    module: ["模块", "知识点", "topic", "module", "category"],
    source: ["来源", "出处", "source"],
    difficulty: ["难度", "difficulty"],
    tags: ["标签", "tags"],
    type: ["类型", "题目类型", "题型", "type"],
    options: ["选项", "options"],
    image: ["图片", "图示", "image"],
    minutes: ["用时", "分钟", "minutes"],
  };
  const column = {};
  for (const [key, names] of Object.entries(aliases)) {
    column[key] = headers.findIndex((header) => names.includes(header));
  }
  if (column.stem === -1) {
    throw new Error(`${fileName} 缺少题干列，表头可写：题干,选项A,选项B,选项C,选项D,答案,解析,模块,来源`);
  }
  const optionColumns = [];
  for (const label of ["A", "B", "C", "D", "E", "F", "G", "H"]) {
    const index = headers.findIndex((header) => (
      header === `选项${label.toLowerCase()}`
      || header === label.toLowerCase()
      || header === `option${label.toLowerCase()}`
      || header === `option_${label.toLowerCase()}`
      || header === `${label.toLowerCase()}项`
    ));
    if (index !== -1) optionColumns.push({ label, index });
  }

  const items = [];
  for (let rowIndex = 1; rowIndex < rows.length; rowIndex += 1) {
    const row = rows[rowIndex];
    const raw = {
      stem: column.stem === -1 ? "" : row[column.stem],
      answer: column.answer === -1 ? "" : row[column.answer],
      explanation: column.explanation === -1 ? "" : row[column.explanation],
      subject: column.subject === -1 ? undefined : row[column.subject],
      module: column.module === -1 ? undefined : row[column.module],
      source: column.source === -1 ? undefined : row[column.source],
      difficulty: column.difficulty === -1 ? undefined : row[column.difficulty],
      tags: column.tags === -1 ? undefined : row[column.tags],
      type: column.type === -1 ? undefined : row[column.type],
      image: column.image === -1 ? undefined : row[column.image],
      minutes: column.minutes === -1 ? undefined : row[column.minutes],
      row: rowIndex + 1,
    };
    const options = optionColumns
      .filter(({ index }) => String(row[index] || "").trim())
      .map(({ label, index }) => ({ label, text: row[index] }));
    if (column.options !== -1) {
      const extra = normalizeOptionList(row[column.options] || "");
      options.push(...extra);
    }
    raw.options = options;
    raw.subject = raw.subject || defaults.subject;
    raw.module = raw.module || defaults.module;
    raw.source = raw.source || defaults.source || fileName;
    raw.type = raw.type || defaults.type;
    raw.difficulty = raw.difficulty === undefined || raw.difficulty === "" ? defaults.difficulty : raw.difficulty;
    raw.tags = raw.tags || defaults.tags;
    items.push(buildQuestion(raw));
  }
  return { items, issues: [] };
}

function parseJson(text, defaults, fileName) {
  let raw;
  try {
    raw = JSON.parse(String(text).replace(/^\uFEFF/, ""));
  } catch (error) {
    throw new Error(`${fileName} JSON 解析失败：${error.message}`);
  }
  const list = Array.isArray(raw) ? raw : Array.isArray(raw?.questions) ? raw.questions : null;
  if (!list) throw new Error(`${fileName} 需要是题目数组，或包含 questions 数组的对象`);
  const items = list.map((entry, index) => {
    if (!entry || typeof entry !== "object") {
      return {
        question: null,
        issues: [{ index: index + 1, severity: "error", reason: "题目不是对象" }],
      };
    }
    const answer = entry.answer ?? entry.答案 ?? "";
    const type = entry.type ?? entry.题型 ?? "";
    const rawQuestion = {
      stem: entry.stem ?? entry.question ?? entry.title ?? entry.题干 ?? "",
      options: entry.options ?? entry.选项 ?? entry.choices ?? [],
      answer,
      explanation: entry.explanation ?? entry.analysis ?? entry.解析 ?? entry.答案解析 ?? "",
      subject: entry.subject || entry.科目 || defaults.subject,
      module: entry.module || entry.topic || entry.category || entry.模块 || defaults.module,
      source: entry.source || entry.来源 || defaults.source || fileName,
      type: type || defaults.type,
      difficulty: entry.difficulty ?? entry.难度 ?? defaults.difficulty,
      tags: entry.tags || entry.标签 || defaults.tags,
      image: entry.image || entry.图片 || "",
      minutes: entry.minutes ?? entry.用时 ?? null,
      index: index + 1,
    };
    return buildQuestion(rawQuestion);
  });
  return { items, issues: [] };
}

function parseFile(filePath, defaults) {
  const ext = extname(filePath).toLowerCase();
  if (BINARY_EXTENSIONS.has(ext)) {
    throw new Error(`${basename(filePath)} 是二进制格式（${ext}），请先提取为 .md、.txt、.csv 或 .json 后重试`);
  }
  const text = readFileSync(filePath, "utf8");
  const name = basename(filePath);
  if (ext === ".json") return parseJson(text, defaults, name);
  if (ext === ".csv") return parseCsv(text, defaults, name);
  return parseText(text, defaults, name);
}

function resolveFile(root, file) {
  return isAbsolute(file) ? file : resolve(root, file);
}

function issueLabel(issue) {
  if (issue.line) return `第 ${issue.line} 行`;
  if (issue.row) return `第 ${issue.row} 行`;
  if (issue.index) return `第 ${issue.index} 条`;
  return "";
}

function handleImport(options, root) {
  const files = listOption(options, "file");
  if (!files.length) throw new Error("必须提供 --file（可重复使用）");
  const typeRaw = textOption(options, "type", 40);
  const difficultyRaw = textOption(options, "difficulty", 10);
  const fileType = normalizeType(typeRaw);
  if (typeRaw && !fileType) throw new Error("--type 只能是 single、multiple 或 subjective（也支持单选/多选/主观）");
  const fileDifficulty = parseDifficulty(difficultyRaw);
  if (difficultyRaw && fileDifficulty === null) throw new Error("--difficulty 必须是 1–5 的整数");
  const defaults = {
    subject: normalizeSubject(textOption(options, "subject", 40)),
    module: textOption(options, "module", 60),
    source: textOption(options, "source", 300),
    type: fileType,
    difficulty: fileDifficulty,
    tags: normalizeTags(textOption(options, "tags", 300)),
  };
  const bank = readBank(root);
  const existing = new Map(bank.questions.map((question) => [question.fingerprint, question]));
  const batch = new Map();
  const issues = [];
  const sample = [];
  let added = 0;
  let duplicated = 0;
  let invalid = 0;
  let warnings = 0;
  let parsedTotal = 0;
  let selfGenerated = 0;

  for (const file of files) {
    const absolute = resolveFile(root, file);
    if (!existsSync(absolute) || !statSync(absolute).isFile()) {
      throw new Error(`找不到文件：${file}`);
    }
    const name = basename(absolute);
    const parsed = parseFile(absolute, defaults);
    parsedTotal += parsed.items.length;
    if (parsed.items.length === 0) {
      warnings += 1;
      issues.push({ file: name, severity: "warning", reason: "未识别到题目，已跳过该文件" });
    }
    for (const fileIssue of parsed.issues) {
      if (fileIssue.severity === "error") invalid += 1;
      else warnings += 1;
      issues.push({ file: name, ...fileIssue });
    }
    let fileAdded = 0;
    let fileDuplicated = 0;
    let fileInvalid = 0;
    for (const item of parsed.items) {
      for (const itemIssue of item.issues) {
        if (itemIssue.severity === "error") invalid += 1;
        else warnings += 1;
        issues.push({ file: name, ...itemIssue });
      }
      if (!item.question) {
        fileInvalid += 1;
        continue;
      }
      const question = item.question;
      if (existing.has(question.fingerprint) || batch.has(question.fingerprint)) {
        duplicated += 1;
        fileDuplicated += 1;
        continue;
      }
      if (question.image && !existsSync(resolveFile(root, question.image))) {
        warnings += 1;
        issues.push({ file: name, severity: "warning", reason: `图片不存在：${question.image}` });
      }
      batch.set(question.fingerprint, question);
      bank.questions.push(question);
      added += 1;
      fileAdded += 1;
      if (question.tags.includes("自编")) selfGenerated += 1;
      if (sample.length < 3) {
        sample.push({ id: question.id, module: question.module, stem: question.stem.slice(0, 60) });
      }
    }
    bank.sources = Array.isArray(bank.sources) ? bank.sources : [];
    bank.sources.push({
      file: name,
      importedAt: new Date().toISOString(),
      added: fileAdded,
      duplicated: fileDuplicated,
      invalid: fileInvalid,
    });
    bank.sources = bank.sources.slice(-50);
  }

  if (parsedTotal === 0) {
    out({
      ok: false,
      action: "import",
      status: "empty",
      error: "没有从文件中识别到可入库的题目。请检查 issues 中的原因，补齐题号、选项和答案后重试，或改用 CSV/JSON 格式。",
      invalid,
      warnings,
      issues: issues.slice(0, 30),
    }, 1);
    return;
  }

  bank.createdAt = bank.createdAt || new Date().toISOString();
  saveBank(root, bank);
  out({
    ok: true,
    action: "import",
    status: added > 0 ? "imported" : duplicated > 0 ? "duplicated" : "invalid",
    message: `导入完成：新增 ${added} 道，重复 ${duplicated} 道，无效 ${invalid} 道，警告 ${warnings} 条`,
    added,
    duplicated,
    invalid,
    warnings,
    selfGenerated,
    total: bank.questions.length,
    sample,
    issues: issues.slice(0, 30),
  });
}

function handleList(options, root) {
  const bank = readBank(root);
  const progress = readProgress(root);
  const module = textOption(options, "module", 60);
  const subject = normalizeSubject(textOption(options, "subject", 40));
  const typeRaw = textOption(options, "type", 40);
  const type = normalizeType(typeRaw) || typeRaw;
  const status = textOption(options, "status", 20);
  if (status && !new Set(["new", "reviewing", "mastered"]).has(status)) {
    throw new Error("--status 只能是 new、reviewing 或 mastered");
  }
  const limit = numberOption(options, "limit", 20, 1, 200, "返回条数");
  const offset = numberOption(options, "offset", 0, 0, 100000, "偏移量");
  const statusOf = (question) => {
    const record = progress.records[question.id];
    if (!record || !record.attempts) return "new";
    return record.status === "mastered" ? "mastered" : "reviewing";
  };
  const filtered = bank.questions.filter((question) => {
    if (module && !String(question.module || "").includes(module)) return false;
    if (subject && question.subject !== subject) return false;
    if (type && question.type !== type) return false;
    if (status && statusOf(question) !== status) return false;
    return true;
  });
  const items = filtered.slice(offset, offset + limit).map((question) => ({
    ...question,
    progress: progress.records[question.id] || null,
  }));
  out({
    ok: true,
    action: "list",
    status: "listed",
    message: `共 ${filtered.length} 道，返回 ${items.length} 道`,
    total: filtered.length,
    items,
  });
}

function countDue(progress, bank, date) {
  const ids = new Set(bank.questions.map((question) => question.id));
  return Object.entries(progress.records).filter(([id, record]) => (
    ids.has(id)
    && record
    && record.status !== "mastered"
    && record.nextReviewAt
    && record.nextReviewAt <= date
  )).length;
}

function handleStats(options, root) {
  const bank = readBank(root);
  const progress = readProgress(root);
  const plan = readPlan(root);
  const date = todayOf(options);
  const byModule = new Map();
  const byType = new Map();
  let withAnswer = 0;
  let withoutAnswer = 0;
  let selfGenerated = 0;

  for (const question of bank.questions) {
    const module = byModule.get(question.module) || {
      module: question.module,
      total: 0,
      attempted: 0,
      mastered: 0,
      attempts: 0,
      correct: 0,
      accuracy: null,
    };
    module.total += 1;
    const record = progress.records[question.id];
    if (record?.attempts) {
      module.attempted += 1;
      module.attempts += record.attempts;
      module.correct += record.correct || 0;
    }
    if (record?.status === "mastered") module.mastered += 1;
    byModule.set(question.module, module);
    byType.set(question.type, (byType.get(question.type) || 0) + 1);
    if (question.answer) withAnswer += 1;
    else withoutAnswer += 1;
    if (Array.isArray(question.tags) && question.tags.includes("自编")) selfGenerated += 1;
  }

  for (const module of byModule.values()) {
    module.accuracy = module.attempts
      ? Math.round((module.correct / module.attempts) * 1000) / 10
      : null;
  }

  const records = Object.values(progress.records);
  const attempted = records.filter((record) => record?.attempts).length;
  const mastered = records.filter((record) => record?.status === "mastered").length;
  const reviewing = records.filter((record) => record?.attempts && record?.status !== "mastered").length;
  const attempts = records.reduce((sum, record) => sum + (record?.attempts || 0), 0);
  const correct = records.reduce((sum, record) => sum + (record?.correct || 0), 0);
  const due = countDue(progress, bank, date);
  const stats = {
    date,
    total: bank.questions.length,
    withAnswer,
    withoutAnswer,
    selfGenerated,
    attempted,
    reviewing,
    mastered,
    due,
    accuracy: attempts ? Math.round((correct / attempts) * 1000) / 10 : null,
    byModule: [...byModule.values()].sort((left, right) => right.total - left.total || left.module.localeCompare(right.module)),
    byType: [...byType.entries()].map(([type, count]) => ({ type, count })),
    plan: plan ? {
      startDate: plan.startDate,
      endDate: plan.endDate,
      dailyMinutes: plan.dailyMinutes,
      totalQuestions: plan.totalQuestions,
      unscheduled: plan.unscheduled,
    } : null,
  };
  out({
    ok: true,
    action: "stats",
    status: "stats",
    message: `题库 ${stats.total} 道（自编 ${stats.selfGenerated} 道），已练 ${stats.attempted} 道，掌握 ${stats.mastered} 道，今天到期 ${stats.due} 道`,
    stats,
  });
}

function minutesForQuestion(question) {
  if (Number.isFinite(question.minutes) && question.minutes > 0) return question.minutes;
  const module = String(question.module || "");
  for (const [keyword, minutes] of Object.entries(MODULE_MINUTES)) {
    if (module.includes(keyword)) return minutes;
  }
  if (question.type === "subjective") return 15;
  return 1.5;
}

function moduleCountsOf(questions) {
  const counts = {};
  for (const question of questions) {
    counts[question.module] = (counts[question.module] || 0) + 1;
  }
  return counts;
}

function handlePlan(options, root) {
  const bank = readBank(root);
  if (bank.questions.length === 0) throw new Error("题库为空，请先导入题目");
  const progress = readProgress(root);
  const requestedDays = Math.round(numberOption(options, "days", DEFAULT_PLAN_DAYS, 1, MAX_PLAN_DAYS, "计划天数"));
  const dailyMinutes = numberOption(options, "daily-minutes", DEFAULT_DAILY_MINUTES, 5, 720, "每日分钟数");
  const reviewRatio = ratioOption(options, "review-ratio", DEFAULT_REVIEW_RATIO);
  const startDate = startDateOf(options);
  const weakModules = [...new Set(listOption(options, "weak"))];
  const weakSet = new Set(weakModules);
  const existingPlan = readPlan(root);

  const eligible = bank.questions.filter((question) => {
    const record = progress.records[question.id];
    return !record || !record.attempts;
  });
  if (eligible.length === 0) {
    const due = countDue(progress, bank, localDateOf(new Date()));
    out({
      ok: true,
      action: "plan",
      status: "empty",
      message: due > 0
        ? `没有未练习的新题；今天还有 ${due} 道到期复习。`
        : "题库里的题都已练过，且没有到期复习；可以补充新题或重新导入变式题。",
      due,
      total: bank.questions.length,
    });
    return;
  }

  const queues = new Map();
  for (const question of eligible) {
    const queue = queues.get(question.module) || [];
    queue.push(question);
    queues.set(question.module, queue);
  }
  const moduleNames = [...queues.keys()];
  const unknownWeak = weakModules.filter((module) => !moduleNames.includes(module));
  const cycle = [];
  for (const module of moduleNames) {
    const weight = weakSet.has(module) ? 2 : 1;
    for (let index = 0; index < weight; index += 1) cycle.push(module);
  }
  const newBudget = Math.max(1, dailyMinutes * (1 - reviewRatio));
  const days = [];
  let cursor = 0;

  for (let dayIndex = 0; dayIndex < requestedDays; dayIndex += 1) {
    const date = addDays(startDate, dayIndex);
    let remaining = newBudget;
    let misses = 0;
    const picked = [];
    const maxMisses = Math.max(2, cycle.length * 2);

    while (misses < maxMisses) {
      const module = cycle[cursor % cycle.length];
      const queue = queues.get(module);
      const next = queue?.[0];
      if (!next) {
        cursor += 1;
        misses += 1;
        continue;
      }
      const minutes = minutesForQuestion(next);
      if (picked.length > 0 && minutes > remaining + 0.001) {
        cursor += 1;
        misses += 1;
        continue;
      }
      queue.shift();
      if (queue.length === 0) queues.delete(module);
      picked.push(next);
      remaining -= minutes;
      cursor += 1;
      misses = 0;
      if (remaining <= 0.001) break;
    }

    if (picked.length === 0) {
      let bestModule = null;
      let bestQuestion = null;
      let bestMinutes = Infinity;
      for (const [module, queue] of queues) {
        const candidate = queue[0];
        if (!candidate) continue;
        const minutes = minutesForQuestion(candidate);
        if (minutes < bestMinutes) {
          bestMinutes = minutes;
          bestModule = module;
          bestQuestion = candidate;
        }
      }
      if (!bestQuestion) break;
      queues.get(bestModule).shift();
      if (queues.get(bestModule).length === 0) queues.delete(bestModule);
      picked.push(bestQuestion);
    }

    days.push({
      date,
      questionIds: picked.map((question) => question.id),
      estimatedMinutes: roundMinutes(picked.reduce((sum, question) => sum + minutesForQuestion(question), 0)),
      modules: moduleCountsOf(picked),
    });
    if (queues.size === 0) break;
  }

  const used = days.reduce((sum, day) => sum + day.questionIds.length, 0);
  const unscheduled = eligible.length - used;
  const plan = {
    version: SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    startDate,
    endDate: days[days.length - 1]?.date || startDate,
    dailyMinutes,
    reviewRatio,
    weakModules,
    days,
    totalQuestions: used,
    unscheduled,
  };
  savePlan(root, plan);
  out({
    ok: true,
    action: "plan",
    status: existingPlan ? "replaced" : "created",
    message: `已生成 ${days.length} 天计划：覆盖 ${used} 道新题，每天 ${dailyMinutes} 分钟，其中约 ${Math.round(reviewRatio * 100)}% 留给到期复习${unscheduled ? `；${unscheduled} 道暂未排入` : ""}`,
    plan: {
      startDate: plan.startDate,
      endDate: plan.endDate,
      days: days.length,
      dailyMinutes,
      reviewRatio,
      totalQuestions: used,
      unscheduled,
    },
    warnings: unknownWeak.length ? [`题库中没有这些模块：${unknownWeak.join("、")}`] : [],
    preview: days.slice(0, 7).map((day) => ({
      date: day.date,
      questions: day.questionIds.length,
      minutes: day.estimatedMinutes,
      modules: day.modules,
    })),
  });
}

function handleToday(options, root) {
  const bank = readBank(root);
  const progress = readProgress(root);
  const plan = readPlan(root);
  const date = todayOf(options);
  if (!plan) throw new Error("还没有刷题计划，请先运行 plan 生成计划");
  const budget = numberOption(options, "minutes", plan.dailyMinutes || DEFAULT_DAILY_MINUTES, 1, 720, "今日分钟数");
  const byId = new Map(bank.questions.map((question) => [question.id, question]));
  const attempted = new Set(
    Object.entries(progress.records)
      .filter(([, record]) => record?.attempts)
      .map(([id]) => id),
  );

  const reviews = Object.entries(progress.records)
    .filter(([id, record]) => (
      byId.has(id)
      && record
      && record.status !== "mastered"
      && record.nextReviewAt
      && record.nextReviewAt <= date
    ))
    .sort(([, left], [, right]) => left.nextReviewAt.localeCompare(right.nextReviewAt))
    .map(([id, record]) => ({
      question: byId.get(id),
      kind: "review",
      reason: `到期复习（原定 ${record.nextReviewAt}）`,
      minutes: minutesForQuestion(byId.get(id)),
    }));

  const newItems = [];
  for (const day of plan.days || []) {
    if (day.date > date) break;
    for (const id of day.questionIds) {
      if (attempted.has(id) || !byId.has(id)) continue;
      if (newItems.some((item) => item.question.id === id)) continue;
      newItems.push({
        question: byId.get(id),
        kind: "new",
        reason: day.date === date ? "今日新题" : `补做（原定 ${day.date}）`,
        minutes: minutesForQuestion(byId.get(id)),
      });
    }
  }

  const selectedReviews = [];
  let used = 0;
  for (const item of reviews) {
    if (selectedReviews.length > 0 && used + item.minutes > budget + 0.001) continue;
    selectedReviews.push(item);
    used += item.minutes;
    if (used >= budget) break;
  }
  const selectedNew = [];
  for (const item of newItems) {
    if (used + item.minutes > budget + 0.001 && (selectedReviews.length > 0 || selectedNew.length > 0)) continue;
    selectedNew.push(item);
    used += item.minutes;
    if (used >= budget) break;
  }

  const selected = [...selectedReviews, ...selectedNew];
  const byModule = {};
  for (const item of selected) {
    byModule[item.question.module] = (byModule[item.question.module] || 0) + 1;
  }
  if (selected.length === 0) {
    let message = `今天（${date}）没有到期复习和新题。`;
    if (plan.startDate && plan.startDate > date) {
      message = `计划从 ${plan.startDate} 开始，今天（${date}）没有安排。`;
    } else if (plan.endDate && plan.endDate < date) {
      message = `计划已于 ${plan.endDate} 结束，今天（${date}）没有到期复习和新题。`;
    }
    out({
      ok: true,
      action: "today",
      status: "done",
      message,
      date,
      budgetMinutes: budget,
      items: [],
      summary: { dueReviews: reviews.length, newQuestions: newItems.length, selected: 0, deferred: 0 },
    });
    return;
  }

  out({
    ok: true,
    action: "today",
    status: "ready",
    message: `今天（${date}）：复习 ${selectedReviews.length} 道，新题 ${selectedNew.length} 道，预计 ${roundMinutes(used)} 分钟。`,
    date,
    budgetMinutes: budget,
    items: selected.map((item) => ({
      ...item.question,
      kind: item.kind,
      reason: item.reason,
      minutes: item.minutes,
    })),
    summary: {
      dueReviews: reviews.length,
      newQuestions: newItems.length,
      selectedReviews: selectedReviews.length,
      selectedNew: selectedNew.length,
      deferredReviews: reviews.length - selectedReviews.length,
      deferredNew: newItems.length - selectedNew.length,
      byModule,
    },
  });
}

function handleRecord(options, root) {
  const bank = readBank(root);
  const progress = readProgress(root);
  const date = todayOf(options);
  const id = requireText(options, "id", "题目 id", 80);
  const question = bank.questions.find((item) => item.id === id);
  if (!question) throw new Error(`题库中找不到题目：${id}`);
  const answerOption = textOption(options, "answer", 200);
  const resultOption = textOption(options, "result", 20).toLowerCase();
  const note = textOption(options, "note", 200);
  const minutes = numberOption(options, "minutes", null, 0, 240, "本题用时");
  let result;

  if (resultOption === "skip") {
    out({
      ok: true,
      action: "record",
      status: "skipped",
      message: "已跳过，本题不写入进度。",
      id,
    });
    return;
  }
  const existingRecord = progress.records[id];
  const alreadyRecorded = existingRecord?.lastAttemptAt === date
    || (Array.isArray(existingRecord?.history) && existingRecord.history.some((entry) => entry?.date === date));
  if (alreadyRecorded) {
    throw new Error(`该题在 ${date} 已有作答记录；同一天重复记录会推进回刷阶段，请按实际作答日期使用 --date 记录`);
  }
  if (resultOption && resultOption !== "right" && resultOption !== "wrong") {
    throw new Error("--result 只能是 right、wrong 或 skip");
  }
  if (answerOption) {
    if (question.type === "subjective") {
      throw new Error("主观题请用 --result right|wrong 自评，--answer 只用于客观题自动判分");
    }
    if (question.type !== "subjective" && !question.answer) {
      throw new Error("该题没有标准答案，请用 --result right|wrong 记录");
    }
    result = normalizeAnswer(answerOption) === normalizeAnswer(question.answer) ? "right" : "wrong";
  } else if (resultOption === "right" || resultOption === "wrong") {
    result = resultOption;
  } else {
    throw new Error("必须提供 --answer（客观题自动判分）或 --result right|wrong");
  }

  const record = progress.records[id] || {
    attempts: 0,
    correct: 0,
    wrong: 0,
    stage: 0,
    status: "new",
    firstAttemptAt: date,
    lastAttemptAt: null,
    lastResult: null,
    lastAnswer: null,
    nextReviewAt: null,
    history: [],
  };
  record.attempts = (record.attempts || 0) + 1;
  record.firstAttemptAt = record.firstAttemptAt || date;
  record.lastAttemptAt = date;
  record.lastResult = result;
  record.lastAnswer = answerOption || null;
  if (result === "wrong") {
    record.wrong = (record.wrong || 0) + 1;
    record.stage = 0;
    record.status = "reviewing";
    record.nextReviewAt = addDays(date, 1);
  } else {
    record.correct = (record.correct || 0) + 1;
    record.stage = Math.min((record.stage || 0) + 1, REVIEW_INTERVALS.length);
    if (record.stage >= REVIEW_INTERVALS.length) {
      record.status = "mastered";
      record.nextReviewAt = null;
    } else {
      record.status = "reviewing";
      record.nextReviewAt = addDays(date, REVIEW_INTERVALS[record.stage]);
    }
  }
  record.history = Array.isArray(record.history) ? record.history : [];
  record.history.push({ date, result, minutes, note: note || null });
  record.history = record.history.slice(-20);
  progress.records[id] = record;
  saveProgress(root, progress);

  const message = record.status === "mastered"
    ? "已记录：回答正确，本题已掌握。"
    : `已记录：回答${result === "right" ? "正确" : "错误"}，下次复习 ${record.nextReviewAt}。`;
  out({
    ok: true,
    action: "record",
    status: record.status,
    message,
    record: {
      id,
      status: record.status,
      stage: record.stage,
      attempts: record.attempts,
      correct: record.correct,
      wrong: record.wrong,
      nextReviewAt: record.nextReviewAt,
    },
    question: {
      id: question.id,
      module: question.module,
      stem: question.stem.slice(0, 60),
    },
  });
}

function recalculatePlan(plan, bank, progress) {
  const byId = new Map(bank.questions.map((question) => [question.id, question]));
  for (const day of plan.days || []) {
    day.questionIds = day.questionIds.filter((id) => byId.has(id));
    const questions = day.questionIds.map((id) => byId.get(id));
    day.estimatedMinutes = roundMinutes(questions.reduce((sum, question) => sum + minutesForQuestion(question), 0));
    day.modules = moduleCountsOf(questions);
  }
  plan.days = (plan.days || []).filter((day) => day.questionIds.length > 0);
  plan.totalQuestions = plan.days.reduce((sum, day) => sum + day.questionIds.length, 0);
  plan.endDate = plan.days.length ? plan.days[plan.days.length - 1].date : plan.startDate;
  const attempted = new Set(
    Object.entries(progress.records)
      .filter(([, record]) => record?.attempts)
      .map(([id]) => id),
  );
  const eligible = bank.questions.filter((question) => !attempted.has(question.id)).length;
  plan.unscheduled = Math.max(0, eligible - plan.totalQuestions);
  return plan;
}

function handleRemove(options, root) {
  const id = requireText(options, "id", "题目 id", 80);
  const bank = readBank(root);
  const progress = readProgress(root);
  const plan = readPlan(root);
  const question = bank.questions.find((item) => item.id === id);
  if (!question) throw new Error(`题库中找不到题目：${id}`);
  bank.questions = bank.questions.filter((item) => item.id !== id);
  saveBank(root, bank);

  if (progress.records[id]) {
    delete progress.records[id];
    saveProgress(root, progress);
  }
  if (plan) {
    recalculatePlan(plan, bank, progress);
    savePlan(root, plan);
  }
  out({
    ok: true,
    action: "remove",
    status: "removed",
    message: `已从题库删除 1 道题目：${question.stem.slice(0, 40)}`,
    remaining: bank.questions.length,
  });
}

function usage() {
  return [
    "用法：node scripts/bank.mjs <import|list|stats|plan|today|record|remove> [options]",
    "",
    "import  --file <路径> [--file <路径>] [--subject 行测] [--module 资料分析] [--source 来源] [--type single] [--difficulty 3] [--tags 自编]",
    "list    [--module 资料分析] [--subject 行测] [--type single] [--status new|reviewing|mastered] [--limit 20] [--offset 0]",
    "stats   [--date YYYY-MM-DD]",
    "plan    [--days 30] [--daily-minutes 60] [--review-ratio 0.25] [--start YYYY-MM-DD] [--weak 资料分析,数量关系]",
    "today   [--date YYYY-MM-DD] [--minutes 30]",
    "record  --id <题目 id> (--answer B | --result right|wrong|skip) [--date YYYY-MM-DD] [--minutes 2] [--note 备注]",
    "remove  --id <题目 id>",
  ].join("\n");
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const action = options._[0];
  const root = rootOf(options);
  if (!action || action === "help") {
    out({ ok: true, action: "help", message: usage() });
    return;
  }
  try {
    switch (action) {
      case "import":
        handleImport(options, root);
        return;
      case "list":
        handleList(options, root);
        return;
      case "stats":
        handleStats(options, root);
        return;
      case "plan":
        handlePlan(options, root);
        return;
      case "today":
        handleToday(options, root);
        return;
      case "record":
        handleRecord(options, root);
        return;
      case "remove":
        handleRemove(options, root);
        return;
      default:
        fail(action, `未知操作 "${action}"\n${usage()}`);
    }
  } catch (error) {
    fail(action, error instanceof Error ? error.message : String(error));
  }
}

main();
