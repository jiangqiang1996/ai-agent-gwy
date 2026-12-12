#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const skillsDir = join(root, "skills");
const errors = [];
const warnings = [];

function walk(dir, predicate, results = []) {
  if (!existsSync(dir)) return results;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git") continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, predicate, results);
    else if (predicate(full)) results.push(full);
  }
  return results;
}

function parseFrontmatter(text) {
  if (!text.startsWith("---\n")) return null;
  const end = text.indexOf("\n---", 4);
  if (end === -1) return null;
  const block = text.slice(4, end);
  const data = {};
  let current = null;
  for (const rawLine of block.split("\n")) {
    const line = rawLine.replace(/\r$/, "");
    if (!line.trim()) continue;
    const indent = line.match(/^\s*/)[0].length;
    const match = line.match(/^\s*([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!match) continue;
    const [, key, value] = match;
    if (indent > 0 && current) {
      if (!data[current] || typeof data[current] !== "object") data[current] = {};
      data[current][key] = value;
    } else {
      current = key;
      data[key] = value === "" ? {} : value;
    }
  }
  return data;
}

function checkSkill(skillName) {
  const skillDir = join(skillsDir, skillName);
  const skillFile = join(skillDir, "SKILL.md");
  if (!existsSync(skillFile)) {
    errors.push(`${skillName}: 缺少 SKILL.md`);
    return;
  }

  const text = readFileSync(skillFile, "utf8");
  const fm = parseFrontmatter(text);
  if (!fm) {
    errors.push(`${skillName}: frontmatter 缺失或不完整`);
    return;
  }

  if (fm.name !== skillName) {
    errors.push(`${skillName}: frontmatter name "${fm.name}" 与目录名不一致`);
  }
  if (!/^gwy-[a-z0-9]+(-[a-z0-9]+)*$/.test(skillName)) {
    errors.push(`${skillName}: 技能名必须符合 gwy-<slug> 格式`);
  }
  if (!fm.description || String(fm.description).trim().length < 10) {
    errors.push(`${skillName}: description 缺失或过短`);
  } else if (String(fm.description).length > 1024) {
    errors.push(`${skillName}: description 超过 1024 字符`);
  }

  const forbidden = [
    /\.opencode\b/i,
    /\bopencode\b/i,
    /\bclaude code\b/i,
    /\bcursor\b/i,
    /\bcodex\b/i,
    /\bwindsurf\b/i,
    /\bcline\b/i,
    /\bgemini cli\b/i,
    /\bgithub copilot\b/i,
    /\$ARGUMENTS\b/,
    /\bsubagent_type\b/i,
    /\bAskUserQuestion\b/,
    /`user-profile`\s*工具/,
    /`export-document`\s*工具/,
    /`convert-md-to-html`\s*工具/,
    /`inline-html-resources`\s*工具/,
  ];
  for (const pattern of forbidden) {
    if (pattern.test(text)) {
      errors.push(`${skillName}: 出现宿主专属或旧工具表述 ${pattern}`);
    }
  }

  const refPattern = /(?:references|scripts)\/[A-Za-z0-9_./-]+/g;
  for (const match of text.matchAll(refPattern)) {
    const rel = match[0].replace(/[.,;:]+$/, "");
    const target = join(skillDir, rel);
    if (!existsSync(target)) {
      errors.push(`${skillName}: 引用了不存在的路径 ${rel}`);
    }
  }

  const bodyLines = text.split("\n").length;
  if (bodyLines > 500) {
    warnings.push(`${skillName}: SKILL.md 有 ${bodyLines} 行，建议拆分到 references/`);
  }
}

function checkCrossSkillReferences(skillName, skillDir, allSkillNames) {
  const files = walk(skillDir, (file) => {
    if (file.includes(`${join("scripts", "vendor", "")}`)) return false;
    return /\.(md|mjs|js)$/.test(file);
  });

  const others = allSkillNames.filter((name) => name !== skillName);
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    for (const other of others) {
      if (text.includes(other)) {
        errors.push(`${skillName}: ${relative(root, file)} 引用了其它技能 ${other}`);
      }
    }
  }
}

function checkSkillIsolation(skillName, skillDir) {
  const files = walk(skillDir, (file) => {
    if (file.includes(`${join("scripts", "vendor", "")}`)) return false;
    return /\.(md|mjs|js)$/.test(file);
  });

  const outsidePatterns = [
    { pattern: /\btools\//, label: "tools/ 目录" },
    { pattern: /\bnode_modules\b/, label: "node_modules" },
    { pattern: /(?:^|[^\w])package\.json\b/, label: "根目录 package.json" },
    { pattern: /[A-Za-z]:[\\/]/, label: "绝对 Windows 路径" },
    { pattern: /(?:^|\s)\/(?:Users|home|root|opt|var)\//, label: "绝对 Unix 路径" },
  ];

  for (const file of files) {
    const text = readFileSync(file, "utf8");
    for (const { pattern, label } of outsidePatterns) {
      if (pattern.test(text)) {
        errors.push(`${skillName}: ${relative(root, file)} 引用了技能目录之外的 ${label}`);
      }
    }

    const withinSkill = (target) => target === skillDir || target.startsWith(`${skillDir}${sep}`);

    for (const match of text.matchAll(/(?:\.\.\/)+[A-Za-z0-9_./-]+/g)) {
      const resolved = resolve(dirname(file), match[0]);
      if (!withinSkill(resolved)) {
        errors.push(`${skillName}: ${relative(root, file)} 的相对引用越出技能目录：${match[0]}`);
      }
    }

    for (const match of text.matchAll(/^import\s+(?:[^"']+?\s+from\s+)?["']([^"']+)["']/gm)) {
      const specifier = match[1];
      if (specifier.startsWith("node:")) continue;
      if (specifier.startsWith("./") || specifier.startsWith("../")) {
        const resolved = resolve(dirname(file), specifier);
        if (!withinSkill(resolved)) {
          errors.push(`${skillName}: ${relative(root, file)} 的相对 import 越出技能目录：${specifier}`);
        }
      } else {
        errors.push(`${skillName}: ${relative(root, file)} 引用了外部包 ${specifier}，技能必须自包含`);
      }
    }
  }
}

function checkScripts() {
  const scripts = walk(skillsDir, (file) => file.endsWith(".mjs") && !file.includes(`${join("vendor", "")}`));
  const toolScripts = walk(join(root, "tools"), (file) => file.endsWith(".mjs"));
  for (const file of [...scripts, ...toolScripts]) {
    const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
    if (result.status !== 0) {
      errors.push(`${relative(root, file)}: node --check 失败\n${result.stderr}`);
    }
  }
}

function checkRuntime() {
  const runtime = join(skillsDir, "gwy-export-html", "scripts", "vendor", "runtime");
  if (!existsSync(runtime)) {
    errors.push("gwy-export-html: 缺少 vendor/runtime，请运行 npm run build:vendor");
    return;
  }
  const required = ["katex.min.css", "mermaid.min.js", "chart.umd.min.js", "d3.min.js", "markmap-view.js", "markmap-toolbar.js", "markmap-toolbar.css"];
  for (const file of required) {
    if (!existsSync(join(runtime, file))) {
      errors.push(`gwy-export-html: vendor/runtime 缺少 ${file}`);
    }
  }
}

function main() {
  if (!existsSync(skillsDir)) {
    console.error("缺少 skills/ 目录");
    process.exit(1);
  }

  const skillNames = readdirSync(skillsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
    .map((entry) => entry.name)
    .sort();

  if (skillNames.length === 0) {
    errors.push("skills/ 下没有任何技能");
  }

  for (const name of skillNames) {
    checkSkill(name);
    checkSkillIsolation(name, join(skillsDir, name));
    checkCrossSkillReferences(name, join(skillsDir, name), skillNames);
  }
  checkScripts();
  checkRuntime();

  for (const warning of warnings) console.warn(`WARN  ${warning}`);
  for (const error of errors) console.error(`ERROR ${error}`);

  if (errors.length > 0) {
    console.error(`\n校验失败：${errors.length} 个错误，${warnings.length} 个警告`);
    process.exit(1);
  }

  console.log(`校验通过：${skillNames.length} 个技能，${warnings.length} 个警告`);
}

main();
