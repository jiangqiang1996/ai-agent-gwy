#!/usr/bin/env node
import { existsSync, statSync } from "node:fs";
import { extname, resolve } from "node:path";

import { inlineHtmlResources } from "./vendor/inline.bundle.mjs";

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

function main() {
  const options = parseArgs(process.argv.slice(2));
  const root = resolve(options.root || process.cwd());
  const inputArg = typeof options.input === "string" ? options.input : options._[0];

  if (!inputArg) {
    fail("必须提供 --input <html 文件>");
    return;
  }

  const htmlPath = resolve(root, inputArg);
  if (!existsSync(htmlPath)) {
    fail(`文件不存在：${htmlPath}`);
    return;
  }

  let stat;
  try {
    stat = statSync(htmlPath);
  } catch (error) {
    fail(`无法读取文件：${error instanceof Error ? error.message : String(error)}`);
    return;
  }
  if (!stat.isFile()) {
    fail("输入路径不是文件");
    return;
  }
  if (extname(htmlPath).toLowerCase() !== ".html") {
    fail("输入文件必须是 .html");
    return;
  }

  inlineHtmlResources(htmlPath, {
    allowedRoots: [root, resolve(htmlPath, "..")],
  })
    .then((result) => {
      out({
        ok: true,
        path: result.inlinedPath,
        originalPath: result.originalPath,
        message: `已生成单文件离线包：${result.inlinedPath}（原文件未修改）`,
      });
    })
    .catch((error) => {
      fail(error instanceof Error ? error.message : String(error));
    });
}

main();
