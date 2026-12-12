---
name: gwy-inline-html
description: 将已有 HTML 文件中引用的图片、CSS、JavaScript、字体等资源内联为 data URL 或内嵌标签，生成单文件离线包。用户说“把这个 HTML 的资源内联”“HTML 变成单文件”“生成离线版 HTML”“打包成一个文件”时使用。只在用户明确要求时触发。Use to inline all local and remote resources of an existing HTML file into a single portable offline HTML file.
compatibility: 需要 Node.js 20+；内联器已随技能打包，无需 npm install；含远程资源时需要网络
metadata:
  author: ai-agent-gwy
  version: 1.0.0
  gwy-group: 导出
---

# 内联 HTML 资源

## 角色

把已有的 HTML 导出文件中所有引用的资源内联进 HTML，生成一个独立的单文件离线包。

## 何时使用

仅在用户明确要求时使用，常见表达：

- “把这个 HTML 的资源内联”
- “内联 HTML 资源”
- “把 HTML 变成单文件”
- “生成离线版 HTML”
- “把导出的 HTML 打包成单文件”

## 何时不使用

- 普通导出流程中不要自动内联。
- 用户只是要 HTML 文件，不要求单文件 → 用普通 HTML 导出。
- 用户要求压缩图片、转 PDF、加密 → 不属于本技能范围。
- HTML 中的资源本身无法访问 → 先修复资源，再内联。

## 执行步骤

### 1. 确定目标 HTML

- 用户明确指定路径 → 使用指定路径。
- 用户没有指定 → 使用本轮最近一次 HTML 导出的结果文件。
- 找不到 HTML → 提示用户先导出 HTML 或提供文件路径。

### 2. 运行内联脚本

```bash
node scripts/inline-html.mjs --input output/学习笔记-2026-12-12-10-30-00Z.html
```

常用参数：

| 参数 | 说明 |
|---|---|
| `--input <file>` | 要内联的 HTML 文件，必填 |
| `--root <dir>` | 工作目录，默认当前目录 |

### 3. 报告结果

脚本输出 JSON：

```json
{
  "ok": true,
  "path": "output/学习笔记-2026-12-12-10-30-00Z-inlined.html",
  "originalPath": "output/学习笔记-2026-12-12-10-30-00Z.html"
}
```

告诉用户：

- 内联结果文件路径。
- 原始 HTML 文件保持不变。
- 内联后的文件体积通常比引用模式大很多。

## 行为说明

- 先验证所有引用资源可访问：
  - 本地文件存在且可读。
  - 远程 URL 安全且可达。
  - 路径不越界。
- 验证通过后，内联：
  - `<img src>` → `data:` URL。
  - `<link rel="stylesheet">` → `<style>`，并递归处理 CSS 中的 `url()` 和 `@import`。
  - `<script src>` → 内联脚本内容。
  - `<source src>` → `data:` URL。
- 已经是 `data:` URL 的资源保持不变。
- 任何资源不可达都会终止操作，不产生半成品文件。
- 输出文件名为 `<原名>-inlined.html`，与原始文件同目录。

## 安全边界

- 不内联 `mailto:`、`tel:`、`blob:` 等非文件资源。
- 不访问内网、localhost、私有 IP 等被阻止的远程地址。
- 不执行 HTML 中的脚本，只做文本替换和内联。
- 不在用户未要求时触发内联。
- 不覆盖原始 HTML 文件。

## 完成标准

- [ ] 用户明确要求内联。
- [ ] 目标 HTML 文件存在。
- [ ] 所有引用资源验证通过。
- [ ] 已生成 `*-inlined.html`，原文件未修改。
- [ ] 已告知用户单文件体积会变大。
- [ ] 资源不可达时没有留下半成品文件。
