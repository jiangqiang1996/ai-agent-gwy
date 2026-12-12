import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { renderToHtmlBundle } from "../scripts/vendor/renderer.bundle.mjs";

const convertScript = fileURLToPath(new URL("../scripts/convert-md-to-html.mjs", import.meta.url));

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

test("converter CLI accepts a Chinese markdown filename", () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-render-"));
  try {
    const relative = "output/图形推理总结-2026-12-12-10-30-00Z.md";
    const mdPath = join(root, relative);
    mkdirSync(dirname(mdPath), { recursive: true });
    writeFileSync(mdPath, "## 公式\n\n$E=mc^2$\n", "utf8");

    const result = spawnSync(process.execPath, [convertScript, "--root", root, "--input", relative, "--assets", "cdn"], {
      encoding: "utf8",
    });
    const payload = JSON.parse(result.stdout);
    assert.equal(payload.ok, true);
    assert.equal(payload.assetsMode, "cdn");
    assert.equal(existsSync(join(root, payload.path)), true);

    const bad = spawnSync(process.execPath, [convertScript, "--root", root, "--input", relative, "--assets", "cdnx"], {
      encoding: "utf8",
    });
    const badPayload = JSON.parse(bad.stdout);
    assert.equal(badPayload.ok, false);
    assert.match(badPayload.error, /--assets/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("resolves local images relative to the source markdown file", () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-render-"));
  try {
    const mdPath = join(root, "output", "note.md");
    mkdirSync(dirname(mdPath), { recursive: true });
    writeFileSync(mdPath, "![题图](pic.png)\n", "utf8");
    writeFileSync(join(root, "output", "pic.png"), Buffer.from("fake-png"));

    const result = spawnSync(process.execPath, [convertScript, "--root", root, "--input", "output/note.md", "--assets", "cdn"], {
      encoding: "utf8",
    });
    const payload = JSON.parse(result.stdout);
    assert.equal(payload.ok, true);
    const html = readFileSync(join(root, payload.path), "utf8");
    assert.match(html, /content\/pic\.png/);
    assert.equal(existsSync(join(root, payload.assetDir, "content", "pic.png")), true);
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

test("sanitizes unsafe titles and does not wrap option-like code blocks", async () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-render-"));
  try {
    const result = await renderToHtmlBundle({
      worktree: root,
      outputDir: join(root, "output"),
      markdownContent: "## 示例\n\n```text\nA. 这不是选项\nB. 这也不是\n```\n",
      safeTitle: "../evil",
      runtimeMode: "cdn",
    });

    assert.equal(result.relativePath.startsWith("output/"), true);
    assert.doesNotMatch(result.relativePath, /\.\./);
    assert.equal(existsSync(result.absolutePath), true);
    const html = readFileSync(result.absolutePath, "utf8");
    assert.doesNotMatch(html, /data-exam-question/);
    assert.equal(result.features.hasScratchpad, false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("wraps labelled questions without swallowing following prose", async () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-render-"));
  try {
    const result = await renderToHtmlBundle({
      worktree: root,
      outputDir: join(root, "output"),
      markdownContent: [
        "## 例题",
        "",
        "【例题】某商品先涨价 20%，再降价 20%，最终价格如何？",
        "A. 不变",
        "B. 上涨",
        "C. 下降",
        "D. 无法判断",
        "答案：C",
        "",
        "后续说明。",
      ].join("\n"),
      safeTitle: "自动包裹",
      runtimeMode: "cdn",
    });

    const html = readFileSync(result.absolutePath, "utf8");
    assert.match(html, /data-exam-question/);
    assert.equal(result.features.hasScratchpad, true);
    assert.doesNotMatch(html, /<p>后续说明。<\/p>\n<\/details>/);
    assert.ok(html.indexOf("后续说明") > html.lastIndexOf("</details>"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("does not enable scratchpad for marker text inside code blocks", async () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-render-"));
  try {
    const result = await renderToHtmlBundle({
      worktree: root,
      outputDir: join(root, "output"),
      markdownContent: "## 格式说明\n\n```html\n<section data-exam-question>\n答案\n</section>\n```\n",
      safeTitle: "代码示例",
      runtimeMode: "cdn",
    });

    assert.equal(result.features.hasScratchpad, false);
    const html = readFileSync(result.absolutePath, "utf8");
    assert.doesNotMatch(html, /<section data-exam-question>/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("builds a TOC only from level 2 and deeper headings", async () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-render-"));
  try {
    const shallow = await renderToHtmlBundle({
      worktree: root,
      outputDir: join(root, "output"),
      markdownContent: "# 唯一标题\n\n## 一个二级标题\n\n正文\n",
      safeTitle: "浅目录",
      runtimeMode: "cdn",
    });
    assert.doesNotMatch(readFileSync(shallow.absolutePath, "utf8"), /class="toc"/);

    const deep = await renderToHtmlBundle({
      worktree: root,
      outputDir: join(root, "output"),
      markdownContent: "# 标题\n\n## 第一节\n\n### 小节\n\n正文\n",
      safeTitle: "深目录",
      runtimeMode: "cdn",
    });
    assert.match(readFileSync(deep.absolutePath, "utf8"), /class="toc"/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("normalizes protocol-relative remote references for offline files", async () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-render-"));
  try {
    const scheme = "https:";
    const remote = `${scheme}//cdn.example.com/x.png`;
    const result = await renderToHtmlBundle({
      worktree: root,
      outputDir: join(root, "output"),
      markdownContent: `![题图](${remote})\n`,
      safeTitle: "协议相对",
      runtimeMode: "cdn",
      validateRemote: false,
    });
    const html = readFileSync(result.absolutePath, "utf8");
    const expectedSrc = `src="${scheme}//cdn.example.com/x.png"`;
    assert.equal(html.includes(expectedSrc), true);
    assert.equal(html.includes('src="//cdn.example.com'), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("blocks remote redirects to private addresses during validation", async () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-render-"));
  const calls = [];
  const originalFetch = globalThis.fetch;
  const scheme = "https:";
  const remoteImage = `${scheme}//example.com/pic.png`;
  const privateImage = `${scheme}//127.0.0.1/pic.png`;
  try {
    globalThis.fetch = async (url) => {
      calls.push(String(url));
      return {
        ok: false,
        status: 302,
        headers: { get: () => privateImage },
        text: async () => "",
        arrayBuffer: async () => new ArrayBuffer(0),
      };
    };

    await assert.rejects(
      () => renderToHtmlBundle({
        worktree: root,
        outputDir: join(root, "output"),
        markdownContent: `![题图](${remoteImage})\n`,
        safeTitle: "重定向",
        runtimeMode: "cdn",
      }),
      /资源验证失败/,
    );
    assert.equal(calls.some((url) => url.includes("127.0.0.1")), false);
  } finally {
    globalThis.fetch = originalFetch;
    rmSync(root, { recursive: true, force: true });
  }
});
