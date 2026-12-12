#!/usr/bin/env node
import { existsSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";

import { renderToHtmlBundle } from "./vendor/renderer.bundle.mjs";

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

function out(payload, code = 0) {
  process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
  process.exitCode = code;
}

function fail(message) {
  out({ ok: false, error: message }, 1);
}

const TIMESTAMP_PATTERN = /-\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}Z$/;

function titleFromStem(stem) {
  return stem.replace(TIMESTAMP_PATTERN, "") || stem;
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const root = resolve(options.root || process.cwd());
  const inputArg = typeof options.input === "string" ? options.input : options._[0];

  if (!inputArg) {
    fail("必须提供 --input <markdown 文件>");
    return;
  }

  const inputPath = resolve(root, inputArg);
  if (!existsSync(inputPath)) {
    fail(`文件不存在：${inputPath}`);
    return;
  }

  let stat;
  try {
    stat = statSync(inputPath);
  } catch (error) {
    fail(`无法读取文件：${error instanceof Error ? error.message : String(error)}`);
    return;
  }
  if (!stat.isFile()) {
    fail("输入路径不是文件");
    return;
  }
  if (extname(inputPath).toLowerCase() !== ".md") {
    fail("输入文件必须是 .md");
    return;
  }

  const content = readFileSync(inputPath, "utf8");
  const title = typeof options.title === "string" && options.title.trim()
    ? options.title.trim()
    : titleFromStem(basename(inputPath, ".md"));
  const outputDir = options.out ? resolve(root, options.out) : join(root, "output");
  const assetsMode = options.assets === undefined ? "bundle" : String(options.assets);
  if (assetsMode !== "bundle" && assetsMode !== "cdn") {
    fail("--assets 只能是 bundle 或 cdn");
    return;
  }
  const runtimeMode = assetsMode;
  const validateRemote = options["no-remote-check"] !== true;

  renderToHtmlBundle({
    worktree: root,
    outputDir,
    markdownContent: content,
    safeTitle: title,
    runtimeMode,
    validateRemote,
    contentBaseDir: dirname(inputPath),
  })
    .then((result) => {
      out({
        ok: true,
        path: result.relativePath,
        absolutePath: result.absolutePath,
        assetDir: result.assetDir?.relativePath ?? null,
        assetsMode: result.runtimeMode,
        features: result.features,
        message: result.assetDir
          ? `已生成 ${result.relativePath}，资源目录 ${result.assetDir.relativePath}（需一起移动）`
          : `已生成 ${result.relativePath}`,
      });
    })
    .catch((error) => {
      fail(error instanceof Error ? error.message : String(error));
    });
}

main();
