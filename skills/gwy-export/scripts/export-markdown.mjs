#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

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

const WINDOWS_RESERVED = new Set([
  "CON", "PRN", "AUX", "NUL",
  "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8", "COM9",
  "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9",
]);

function out(payload, code = 0) {
  process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
  process.exitCode = code;
}

function fail(message) {
  out({ ok: false, error: message }, 1);
}

function timestamp() {
  return new Date().toISOString().replace(/[:T]/g, "-").replace(/\.\d{3}Z$/, "Z");
}

function sanitizeTitle(raw) {
  const title = String(raw || "").trim() || "学习笔记";
  if (title.includes("..") || /[\\/]/.test(title)) {
    throw new Error("标题不能包含路径分隔符或 ..");
  }
  const sanitized = title
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/[. ]+$/g, "")
    .replace(/^[-. ]+/g, "");
  if (!sanitized) return "学习笔记";
  if (WINDOWS_RESERVED.has(sanitized.toUpperCase())) {
    throw new Error("标题不能使用系统保留名称");
  }
  return sanitized;
}

function readStdin() {
  try {
    return readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const root = resolve(options.root || process.cwd());
  const outputDir = options.out ? resolve(root, options.out) : join(root, "output");

  let content = "";
  if (typeof options.input === "string") {
    const inputPath = resolve(root, options.input);
    if (!existsSync(inputPath)) {
      fail(`输入文件不存在：${inputPath}`);
      return;
    }
    let info;
    try {
      info = statSync(inputPath);
    } catch (error) {
      fail(`无法读取输入文件：${error instanceof Error ? error.message : String(error)}`);
      return;
    }
    if (!info.isFile()) {
      fail("输入路径不是文件");
      return;
    }
    try {
      content = readFileSync(inputPath, "utf8");
    } catch (error) {
      fail(`无法读取输入文件：${error instanceof Error ? error.message : String(error)}`);
      return;
    }
  } else if (typeof options.content === "string") {
    content = options.content;
  } else {
    content = readStdin();
  }

  if (!content.trim()) {
    fail("导出内容不能为空。请提供 --input、--content 或从标准输入传入内容。");
    return;
  }

  let safeTitle;
  try {
    safeTitle = sanitizeTitle(options.title);
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
    return;
  }

  mkdirSync(outputDir, { recursive: true });

  const stamp = timestamp();
  let target = join(outputDir, `${safeTitle}-${stamp}.md`);
  let index = 1;
  while (existsSync(target)) {
    target = join(outputDir, `${safeTitle}-${stamp}-${index}.md`);
    index += 1;
    if (index > 1000) {
      fail("无法生成唯一的导出路径，请稍后重试");
      return;
    }
  }

  writeFileSync(target, content, "utf8");
  const stat = statSync(target);
  out({
    ok: true,
    title: safeTitle,
    path: relative(root, target).replace(/\\/g, "/"),
    absolutePath: target,
    bytes: stat.size,
    message: `已导出到 ${relative(root, target).replace(/\\/g, "/")}`,
  });
}

main();
