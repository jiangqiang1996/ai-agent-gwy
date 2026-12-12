#!/usr/bin/env node
import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const nodeModules = join(root, "node_modules");

if (!existsSync(nodeModules)) {
  console.error("缺少 node_modules。请先在仓库根目录运行：npm install");
  process.exit(1);
}

const renderOut = join(root, "skills", "gwy-export", "scripts", "vendor", "renderer.bundle.mjs");
const inlineOut = join(root, "skills", "gwy-export", "scripts", "vendor", "inline.bundle.mjs");
const runtimeDir = join(root, "skills", "gwy-export", "scripts", "vendor", "runtime");

const bundles = [
  {
    entry: join(root, "tools", "src", "render", "entry-render.mjs"),
    outfile: renderOut,
  },
  {
    entry: join(root, "tools", "src", "inline", "entry-inline.mjs"),
    outfile: inlineOut,
  },
];

for (const bundle of bundles) {
  await mkdir(dirname(bundle.outfile), { recursive: true });
  await build({
    entryPoints: [bundle.entry],
    outfile: bundle.outfile,
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node20",
    sourcemap: false,
    minify: true,
    legalComments: "eof",
    banner: {
      js: 'import { createRequire as __gwyCreateRequire } from "node:module"; const require = __gwyCreateRequire(import.meta.url);',
    },
  });
  console.log(`built ${bundle.outfile}`);
}

await rm(runtimeDir, { recursive: true, force: true });
await mkdir(runtimeDir, { recursive: true });

const runtimeCopies = [
  ["node_modules/katex/dist/katex.min.css", "katex.min.css"],
  ["node_modules/mermaid/dist/mermaid.min.js", "mermaid.min.js"],
  ["node_modules/chart.js/dist/chart.umd.min.js", "chart.umd.min.js"],
  ["node_modules/d3/dist/d3.min.js", "d3.min.js"],
  ["node_modules/markmap-view/dist/browser/index.js", "markmap-view.js"],
  ["node_modules/markmap-toolbar/dist/index.js", "markmap-toolbar.js"],
  ["node_modules/markmap-toolbar/dist/style.css", "markmap-toolbar.css"],
];

for (const [source, target] of runtimeCopies) {
  const sourcePath = join(root, source);
  if (!existsSync(sourcePath)) {
    console.error(`缺少运行时资源：${source}`);
    process.exit(1);
  }
  await cp(sourcePath, join(runtimeDir, target));
}

const katexFonts = join(root, "node_modules", "katex", "dist", "fonts");
if (!existsSync(katexFonts)) {
  console.error("缺少 KaTeX 字体目录");
  process.exit(1);
}
await cp(katexFonts, join(runtimeDir, "fonts"), { recursive: true });

const notices = `# 第三方依赖与运行时资源

## 打包进 bundle 的库

以下库被打包进 \`renderer.bundle.mjs\` 或 \`inline.bundle.mjs\`，用于 Markdown 渲染与 HTML 资源内联：

| 库 | 用途 | 许可证 |
|---|---|---|
| marked | Markdown 解析 | MIT |
| marked-katex-extension | Markdown 公式扩展 | MIT |
| katex | 公式渲染 | MIT |
| mermaid | 流程图与图表 | MIT |
| cheerio | HTML 解析与资源内联 | MIT |

## 随技能分发的运行时资源

以下文件随技能分发，仅用于离线渲染导出的 HTML：

| 文件 | 来源 | 许可证 |
|---|---|---|
| katex.min.css + fonts/ | KaTeX | MIT |
| mermaid.min.js | Mermaid | MIT |
| chart.umd.min.js | Chart.js | MIT |
| d3.min.js | D3.js | ISC |
| markmap-view.js | Markmap | MIT |
| markmap-toolbar.js / markmap-toolbar.css | Markmap | MIT |

这些库的版权归各自作者所有，仅用于离线渲染导出的 HTML。
`;

await writeFile(join(runtimeDir, "NOTICE.md"), notices, "utf8");
console.log(`copied runtime assets to ${runtimeDir}`);
