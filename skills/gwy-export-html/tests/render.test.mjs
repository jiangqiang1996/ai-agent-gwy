import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { renderToHtmlBundle } from "../scripts/vendor/renderer.bundle.mjs";

const markdown = `# 测试文档

## 公式

行内公式 $E=mc^2$。

## 题目

<section data-exam-question>

**【例题】** 某商品先涨价 20%，再降价 20%，最终价格如何？

A. 不变
B. 上涨
C. 下降
D. 无法判断

<details>
<summary>点击查看答案与解析</summary>

**正确答案：C**

</details>

</section>
`;

test("renders formulas, TOC, question marker and CDN runtime refs", async () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-render-"));
  try {
    const result = await renderToHtmlBundle({
      worktree: root,
      outputDir: join(root, "output"),
      markdownContent: markdown,
      safeTitle: "测试",
      runtimeMode: "cdn",
    });

    assert.equal(result.runtimeMode, "cdn");
    const html = readFileSync(result.absolutePath, "utf8");
    assert.match(html, /class="toc"/);
    assert.match(html, /class="katex"/);
    assert.match(html, /data-exam-question/);
    assert.match(html, /cdn\.jsdelivr\.net/);
    assert.equal(result.assetDir, undefined);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("bundle mode copies vendored runtime assets", async () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-render-"));
  try {
    const result = await renderToHtmlBundle({
      worktree: root,
      outputDir: join(root, "output"),
      markdownContent: "## 图\n\n```mermaid\ngraph TD\nA-->B\n```\n",
      safeTitle: "运行时",
      runtimeMode: "bundle",
    });

    assert.equal(result.runtimeMode, "bundle");
    assert.ok(result.assetDir);
    assert.equal(existsSync(join(result.assetDir.absolutePath, "runtime", "mermaid.min.js")), true);
    const html = readFileSync(result.absolutePath, "utf8");
    assert.match(html, /runtime\/mermaid\.min\.js/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
