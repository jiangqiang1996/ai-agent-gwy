#!/usr/bin/env node
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const REGIONS = [
  "北京", "天津", "上海", "重庆", "河北", "山西", "辽宁", "吉林", "黑龙江",
  "江苏", "浙江", "安徽", "福建", "江西", "山东", "河南", "湖北", "湖南",
  "广东", "海南", "四川", "贵州", "云南", "陕西", "甘肃", "青海", "台湾",
  "内蒙古", "广西", "西藏", "宁夏", "新疆", "香港", "澳门",
];

const EXAM_MAP = {
  "国考": "guokao",
  guokao: "guokao",
  "省考": "shengkao",
  shengkao: "shengkao",
  "事业单位": "shiyedanwei",
  shiyedanwei: "shiyedanwei",
};

const EXAM_LABELS = {
  guokao: "国考",
  shengkao: "省考",
  shiyedanwei: "事业单位",
};

const VALID_IDENTITIES = new Set(["working", "campus", "fulltime", "other"]);

const IDENTITY_ALIASES = {
  "在职": "working",
  "应届": "campus",
  "全职": "fulltime",
  "全职备考": "fulltime",
  "其他": "other",
};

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

function usersDir(root) {
  return join(root, "data", "users");
}

function systemDir(root) {
  return join(root, "data", "system");
}

function indexPath(root) {
  return join(systemDir(root), "identity-index.json");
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

function readJson(path, fallback) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return fallback;
  }
}

function normalizeExamTypes(raw, { strict = false } = {}) {
  if (raw === undefined || raw === null || raw === "" || raw === "unset") return [];
  const values = Array.isArray(raw) ? raw : String(raw).split(",");
  const result = [];
  for (const value of values) {
    const key = String(value).trim();
    if (!key) continue;
    const normalized = EXAM_MAP[key];
    if (!normalized) {
      if (strict) {
        throw new Error(`无效考试类型 "${key}"。可选：guokao、shengkao、shiyedanwei（或国考、省考、事业单位）`);
      }
      continue;
    }
    if (!result.includes(normalized)) result.push(normalized);
  }
  return result;
}

function normalizeRegion(raw) {
  if (raw === undefined || raw === null || raw === "" || raw === "unset") return null;
  if (raw === true) {
    throw new Error("--region 需要提供省份名称；清空请写 --region unset");
  }
  const value = String(raw).trim()
    .replace(/(?:省|市|壮族自治区|回族自治区|维吾尔自治区|自治区|特别行政区)$/u, "");
  if (!REGIONS.includes(value)) {
    throw new Error(`无效地区 "${raw}"。可选：${REGIONS.join("、")}`);
  }
  return value;
}

function normalizeIdentity(raw) {
  if (raw === undefined || raw === null || raw === "" || raw === "unset") return null;
  if (raw === true) {
    throw new Error("--identity 需要提供 working、campus、fulltime、other 或 unset");
  }
  const value = String(raw).trim();
  if (VALID_IDENTITIES.has(value)) return value;
  if (IDENTITY_ALIASES[value]) return IDENTITY_ALIASES[value];
  throw new Error(`无效身份 "${value}"。可选：working、campus、fulltime、other、unset`);
}

function normalizeTargetDate(raw) {
  if (raw === undefined || raw === null || raw === "" || raw === "unset") return null;
  if (raw === true) throw new Error("--target-date 需要提供 YYYY-MM-DD 日期");
  const value = String(raw).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(`无效考试日期 "${value}"，请使用 YYYY-MM-DD`);
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error(`无效考试日期 "${value}"，请使用真实日期`);
  }
  return value;
}

function normalizeDailyMinutes(raw) {
  if (raw === undefined || raw === null || raw === "" || raw === "unset") return null;
  if (raw === true) throw new Error("--daily-minutes 需要提供 15–720 之间的整数；清空请写 --daily-minutes unset");
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 15 || value > 720) {
    throw new Error(`无效每日时长 "${raw}"，请提供 15–720 之间的整数分钟`);
  }
  return value;
}

function normalizeGoal(raw) {
  if (raw === undefined || raw === null || raw === "" || raw === "unset") return null;
  if (raw === true) throw new Error("--goal 需要提供目标内容；清空请写 --goal unset");
  const value = String(raw).trim();
  if (!value) return null;
  if (value.length > 200) {
    throw new Error("目标描述不能超过 200 字");
  }
  return value;
}

function formatExamTypes(types) {
  if (!Array.isArray(types) || types.length === 0) return "未设置";
  return types.map((type) => EXAM_LABELS[type] || type).join("、");
}

function formatIdentity(identity) {
  if (identity === "working") return "在职";
  if (identity === "campus") return "应届";
  if (identity === "fulltime") return "全职备考";
  if (identity === "other") return "其他";
  return "未设置";
}

function formatTargetDate(targetDate) {
  return targetDate || "未设置";
}

function formatDailyMinutes(dailyMinutes) {
  return dailyMinutes ? `${dailyMinutes} 分钟` : "未设置";
}

function migrateProfile(raw, fallbackId) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { status: "invalid", reason: "档案根节点必须是对象" };
  }
  if (typeof raw.name !== "string" || raw.name.trim() === "") {
    return { status: "invalid", reason: "档案缺少有效 name" };
  }
  if (typeof raw.createdAt !== "string") {
    return { status: "invalid", reason: "档案缺少 createdAt" };
  }

  let examTypes;
  try {
    examTypes = normalizeExamTypes(raw.examTypes ?? [], { strict: true });
  } catch (error) {
    return { status: "blocked", reason: error.message };
  }

  let identity = null;
  if (raw.identity !== undefined && raw.identity !== null && raw.identity !== "") {
    if (VALID_IDENTITIES.has(raw.identity)) {
      identity = raw.identity;
    } else if (IDENTITY_ALIASES[raw.identity]) {
      identity = IDENTITY_ALIASES[raw.identity];
    } else {
      return { status: "blocked", reason: `无效身份 "${raw.identity}"` };
    }
  }

  let region = null;
  try {
    region = normalizeRegion(raw.region ?? null);
  } catch (error) {
    return { status: "blocked", reason: error.message };
  }

  let targetDate = null;
  let dailyMinutes = null;
  let goal = null;
  try {
    targetDate = normalizeTargetDate(raw.targetDate ?? null);
    dailyMinutes = normalizeDailyMinutes(raw.dailyMinutes ?? null);
    goal = normalizeGoal(raw.goal ?? null);
  } catch (error) {
    return { status: "blocked", reason: error.message };
  }

  let studyPlan = null;
  if (raw.studyPlan && typeof raw.studyPlan === "object" && typeof raw.studyPlan.content === "string" && typeof raw.studyPlan.createdAt === "string") {
    studyPlan = { content: raw.studyPlan.content, createdAt: raw.studyPlan.createdAt };
  }

  const candidateId = typeof raw.id === "string" ? raw.id.trim() : "";
  const safeId = /^[A-Za-z0-9._-]+$/.test(candidateId) && !candidateId.includes("..") ? candidateId : null;

  return {
    status: "ok",
    profile: {
      schemaVersion: 2,
      profileVersion: typeof raw.profileVersion === "number" ? raw.profileVersion : 0,
      id: safeId || (fallbackId && /^[A-Za-z0-9._-]+$/.test(fallbackId) ? fallbackId : randomUUID()),
      name: raw.name.trim(),
      createdAt: raw.createdAt,
      identity,
      examTypes,
      region,
      targetDate,
      dailyMinutes,
      goal,
      studyPlan,
    },
  };
}

function listProfiles(root) {
  const dir = usersDir(root);
  if (!existsSync(dir)) return [];
  const files = readdirSync(dir).filter((name) => name.endsWith(".json"));
  const results = [];
  const nameCount = new Map();
  const idCount = new Map();

  for (const file of files) {
    const filePath = join(dir, file);
    let raw;
    try {
      raw = JSON.parse(readFileSync(filePath, "utf8"));
    } catch {
      results.push({ status: "invalid", file, reason: "JSON 无法解析" });
      continue;
    }
    const migrated = migrateProfile(raw, file.replace(/\.json$/i, ""));
    if (migrated.status !== "ok") {
      results.push({ status: migrated.status, file, reason: migrated.reason });
      continue;
    }
    const profile = migrated.profile;
    results.push({ status: "ok", file, profile });
    nameCount.set(profile.name, (nameCount.get(profile.name) || 0) + 1);
    idCount.set(profile.id, (idCount.get(profile.id) || 0) + 1);
  }

  return results.map((item) => {
    if (item.status !== "ok") return item;
    if ((nameCount.get(item.profile.name) || 0) > 1) {
      return { ...item, status: "blocked", reason: `名字 "${item.profile.name}" 重复` };
    }
    if ((idCount.get(item.profile.id) || 0) > 1) {
      return { ...item, status: "blocked", reason: `档案 id "${item.profile.id}" 重复` };
    }
    return item;
  });
}

function loadIndex(root) {
  return readJson(indexPath(root), {});
}

function saveIndex(root, index) {
  atomicWrite(indexPath(root), JSON.stringify(index, null, 2));
}

function getNameClaim(root, name) {
  return loadIndex(root)[name.trim()] || null;
}

function saveNameClaim(root, name, state, profileId, reason = null) {
  const index = loadIndex(root);
  index[name.trim()] = {
    displayName: name.trim(),
    state,
    profileId,
    reason,
    updatedAt: new Date().toISOString(),
  };
  saveIndex(root, index);
}

function findProfileByName(root, name) {
  const trimmed = name.trim();
  const matches = listProfiles(root).filter((item) => item.profile?.name === trimmed);
  return matches;
}

function checkName(root, name) {
  const trimmed = String(name || "").trim();
  if (!trimmed) throw new Error("必须提供 --name");
  const claim = getNameClaim(root, trimmed);
  if (claim?.state === "blocked") {
    return { status: "blocked", reason: claim.reason || "名字被标记为待修复" };
  }
  const matches = findProfileByName(root, trimmed);
  if (matches.some((item) => item.status === "blocked" || item.status === "invalid")) {
    return { status: "blocked", reason: "存在同名损坏或冲突档案，需要先修复" };
  }
  const loaded = matches.find((item) => item.status === "ok");
  if (loaded) return { status: "existing", profile: loaded.profile };
  return { status: "available" };
}

function buildProfile(input) {
  return {
    schemaVersion: 2,
    profileVersion: 0,
    id: input.id || randomUUID(),
    name: input.name.trim(),
    createdAt: new Date().toISOString(),
    identity: normalizeIdentity(input.identity),
    examTypes: normalizeExamTypes(input.exam, { strict: true }),
    region: normalizeRegion(input.region),
    targetDate: normalizeTargetDate(input.targetDate),
    dailyMinutes: normalizeDailyMinutes(input.dailyMinutes),
    goal: normalizeGoal(input.goal),
    studyPlan: null,
  };
}

function saveProfile(root, profile) {
  const dir = usersDir(root);
  ensureDir(dir);
  const path = join(dir, `${profile.id}.json`);
  atomicWrite(path, JSON.stringify(profile, null, 2));
  return path;
}

function summarize(profile) {
  const plan = profile.studyPlan ? `已保存（${new Date(profile.studyPlan.createdAt).toLocaleDateString("zh-CN")}）` : "未保存";
  return [
    `名字：${profile.name}`,
    `身份：${formatIdentity(profile.identity)}`,
    `考试类型：${formatExamTypes(profile.examTypes)}`,
    `地区：${profile.region || "未设置"}`,
    `考试日期：${formatTargetDate(profile.targetDate)}`,
    `每日可投入：${formatDailyMinutes(profile.dailyMinutes)}`,
    `目标：${profile.goal || "未设置"}`,
    `学习计划：${plan}`,
  ].join("\n");
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const action = options._[0];
  const root = rootOf(options);
  const name = typeof options.name === "string" ? options.name : "";

  if (!action) {
    fail("unknown", "用法：node scripts/profile.mjs <check|create|load|load-or-create|stats|update|plan|overwrite|list> [options]");
    return;
  }

  try {
    switch (action) {
      case "check": {
        const result = checkName(root, name);
        const message = result.status === "existing"
          ? `名字 "${name}" 已存在（${formatExamTypes(result.profile.examTypes)}，${result.profile.region || "未设置"}）`
          : result.status === "blocked"
            ? `名字 "${name}" 当前不可用：${result.reason}`
            : `名字 "${name}" 未被使用，可以创建`;
        out({ ok: true, action, status: result.status, message, profile: result.profile });
        return;
      }
      case "create": {
        const availability = checkName(root, name);
        if (availability.status === "blocked") {
          fail(action, `名字 "${name}" 当前不可用：${availability.reason}`);
          return;
        }
        if (availability.status === "existing") {
          out({ ok: true, action, status: "exists", message: `名字 "${name}" 已存在，请选择加载、换名或覆盖`, profile: availability.profile });
          return;
        }
        const profile = buildProfile({
          name,
          exam: options.exam,
          region: options.region,
          identity: options.identity,
          targetDate: options["target-date"],
          dailyMinutes: options["daily-minutes"],
          goal: options.goal,
        });
        saveProfile(root, profile);
        saveNameClaim(root, profile.name, "claimed", profile.id);
        out({ ok: true, action, status: "created", message: `已创建档案：${profile.name}\n${summarize(profile)}`, profile });
        return;
      }
      case "load":
      case "load-or-create": {
        const availability = checkName(root, name);
        if (availability.status === "blocked") {
          fail(action, `名字 "${name}" 当前不可用：${availability.reason}`);
          return;
        }
        if (availability.status === "existing") {
          out({ ok: true, action, status: "loaded", message: `已加载档案：${availability.profile.name}\n${summarize(availability.profile)}`, profile: availability.profile });
          return;
        }
        if (action === "load") {
          fail(action, `用户 "${name}" 不存在`);
          return;
        }
        const profile = buildProfile({
          name,
          exam: options.exam,
          region: options.region,
          identity: options.identity,
          targetDate: options["target-date"],
          dailyMinutes: options["daily-minutes"],
          goal: options.goal,
        });
        saveProfile(root, profile);
        saveNameClaim(root, profile.name, "claimed", profile.id);
        out({ ok: true, action, status: "created", message: `已创建档案：${profile.name}\n${summarize(profile)}`, profile });
        return;
      }
      case "stats": {
        const availability = checkName(root, name);
        if (availability.status !== "existing") {
          fail(action, `用户 "${name}" 不存在或当前不可用`);
          return;
        }
        out({ ok: true, action, status: "loaded", message: summarize(availability.profile), profile: availability.profile });
        return;
      }
      case "update": {
        const availability = checkName(root, name);
        if (availability.status !== "existing") {
          fail(action, `用户 "${name}" 不存在或当前不可用`);
          return;
        }
        const current = availability.profile;
        const next = { ...current };
        const changes = [];
        const newName = typeof options["new-name"] === "string" ? options["new-name"].trim() : "";

        if (newName && newName !== current.name) {
          const target = checkName(root, newName);
          if (target.status === "blocked") {
            fail(action, `新名字 "${newName}" 当前不可用：${target.reason}`);
            return;
          }
          if (target.status === "existing" && target.profile.id !== current.id) {
            fail(action, `新名字 "${newName}" 已被其他用户使用`);
            return;
          }
          next.name = newName;
          changes.push(`名字→${newName}`);
        }

        if (options.exam !== undefined) {
          const examTypes = normalizeExamTypes(options.exam, { strict: true });
          if (examTypes.join(",") !== current.examTypes.join(",")) {
            next.examTypes = examTypes;
            changes.push(`考试类型→${formatExamTypes(examTypes)}`);
          }
        }
        if (options.region !== undefined) {
          const region = normalizeRegion(options.region);
          if (region !== current.region) {
            next.region = region;
            changes.push(`地区→${region || "未设置"}`);
          }
        }
        if (options.identity !== undefined) {
          const identity = normalizeIdentity(options.identity);
          if (identity !== current.identity) {
            next.identity = identity;
            changes.push(`身份→${formatIdentity(identity)}`);
          }
        }
        if (options["target-date"] !== undefined) {
          const targetDate = normalizeTargetDate(options["target-date"]);
          if (targetDate !== current.targetDate) {
            next.targetDate = targetDate;
            changes.push(`考试日期→${formatTargetDate(targetDate)}`);
          }
        }
        if (options["daily-minutes"] !== undefined) {
          const dailyMinutes = normalizeDailyMinutes(options["daily-minutes"]);
          if (dailyMinutes !== current.dailyMinutes) {
            next.dailyMinutes = dailyMinutes;
            changes.push(`每日可投入→${formatDailyMinutes(dailyMinutes)}`);
          }
        }
        if (options.goal !== undefined) {
          const goal = normalizeGoal(options.goal);
          if (goal !== current.goal) {
            next.goal = goal;
            changes.push(`目标→${goal || "未设置"}`);
          }
        }

        if (changes.length === 0) {
          out({ ok: true, action, status: "unchanged", message: "没有需要更新的字段", profile: current });
          return;
        }

        next.profileVersion = (next.profileVersion || 0) + 1;
        saveProfile(root, next);
        if (next.name !== current.name) {
          saveNameClaim(root, current.name, "released", null);
          saveNameClaim(root, next.name, "claimed", next.id);
        }
        out({ ok: true, action, status: "updated", message: `资料已更新：${changes.join("，")}`, profile: next });
        return;
      }
      case "plan": {
        const availability = checkName(root, name);
        if (availability.status !== "existing") {
          fail(action, `用户 "${name}" 不存在或当前不可用`);
          return;
        }
        let content = "";
        if (typeof options.file === "string") {
          content = readFileSync(resolve(root, options.file), "utf8");
        } else if (typeof options.content === "string") {
          content = options.content;
        }
        if (!content.trim()) {
          fail(action, "必须提供 --file 或 --content");
          return;
        }
        const profile = availability.profile;
        const fullContent = content.trim();
        profile.studyPlan = {
          content: fullContent.slice(0, 5000),
          createdAt: new Date().toISOString(),
        };
        profile.profileVersion = (profile.profileVersion || 0) + 1;
        saveProfile(root, profile);
        const truncated = fullContent.length > 5000;
        out({
          ok: true,
          action,
          status: "saved",
          message: truncated ? "学习计划已保存，但超过 5000 字的部分未保存" : "学习计划已保存",
          truncated,
          profile,
        });
        return;
      }
      case "overwrite": {
        const availability = checkName(root, name);
        if (availability.status !== "existing") {
          fail(action, `用户 "${name}" 不存在，无法覆盖；请直接创建`);
          return;
        }
        const current = availability.profile;
        const profile = buildProfile({
          id: current.id,
          name,
          exam: options.exam,
          region: options.region,
          identity: options.identity,
          targetDate: options["target-date"],
          dailyMinutes: options["daily-minutes"],
          goal: options.goal,
        });
        saveProfile(root, profile);
        saveNameClaim(root, profile.name, "claimed", profile.id);
        out({ ok: true, action, status: "overwritten", message: `已覆盖档案：${profile.name}`, profile });
        return;
      }
      case "list": {
        const items = listProfiles(root)
          .filter((item) => item.status === "ok")
          .map((item) => ({
            id: item.profile.id,
            name: item.profile.name,
            identity: formatIdentity(item.profile.identity),
            examTypes: formatExamTypes(item.profile.examTypes),
            region: item.profile.region || "未设置",
            targetDate: item.profile.targetDate || "未设置",
            dailyMinutes: item.profile.dailyMinutes || null,
            goal: item.profile.goal || null,
            hasStudyPlan: Boolean(item.profile.studyPlan),
          }));
        out({ ok: true, action, status: "listed", message: `共 ${items.length} 份档案`, profiles: items });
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
