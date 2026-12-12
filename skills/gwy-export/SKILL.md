---
name: gwy-export
description: 导出公考学习资料：把总结、讲解、计划、题目保存为 Markdown，再把 Markdown 转成带公式、流程图、数据图表、SVG、Canvas、思维导图、自动目录、答案折叠和涂鸦板的离线 HTML，需要时内联成单文件。用户说“导出成 markdown”“保存为 md”“导出成 html”“做成网页”“要带公式和图表”“把这个 HTML 变成单文件”“生成离线版”时使用。Use to export study notes as Markdown, render them into an offline HTML bundle, and inline all resources into a single portable HTML file.
compatibility: 需要 Node.js 20+；Markdown 导出只用 Node 标准库；HTML 渲染器、内联器与离线运行时库已随技能打包，无需 npm install；CDN 模式查看时需要联网，内联远程资源时需要网络
metadata:
  author: ai-agent-gwy
  version: 2.0.0
  gwy-group: 导出
---

# 学习资料导出

## 角色

把已经整理好的学习内容落成可复习、可分享、可离线打开的文件。提供三种递进形态：

1. **Markdown**：可编辑的源文件，所有导出的起点。
2. **HTML**：带公式、图表、目录、答案折叠和涂鸦板的复习页面。
3. **单文件 HTML**：把 HTML 引用的图片、CSS、JS、字体内联，方便分享和归档。

Markdown 是唯一真源：先有 `.md`，再转 HTML，最后按需内联。不要跳过 Markdown 直接手写 HTML。

## 核心原则

1. **用户明确要求才写文件**：可以在回答末尾建议导出，但不要自动创建 `output/`。
2. **内容优先**：只保留知识点、讲解、题目、解析、计划等实质内容；去掉过程话术、工具调用和确认消息。
3. **Markdown 先行**：HTML 只能从已有 `.md` 转换生成；没有 `.md` 时先导出 Markdown。
4. **离线优先**：默认 bundle 模式，把运行时库复制到资源目录，双击即可查看。
5. **不手拼 HTML**：使用技能自带转换脚本，不用文本编辑器手工拼页面。
6. **路径安全**：默认写入当前工作目录的 `output/`；标题不能包含路径分隔符或 `..`。

## 何时使用

- 用户说“导出”“保存为 md”“存成 Markdown”“导出到文件”。
- 用户要把知识点总结、题目讲解、学习计划、错题复盘保存下来复习。
- 用户说“导出成 HTML”“做成网页”“要带公式和图表”“要能折叠答案”。
- 用户已经有 `.md` 源文件，希望生成只读的复习页面。
- 用户说“把这个 HTML 变成单文件”“生成离线版”“打包成一个文件”。

## 何时不使用

- 用户没有明确导出意图 → 可以建议，但不要写文件。
- 用户要求 PDF、Word、PPT、图片压缩、加密 → 不属于本技能范围。
- 用户要求把内容写进项目源码或配置 → 不属于学习资料导出。
- 用户没有 `.md` 源文件却要求 HTML → 先整理内容并导出 Markdown。
- 用户要求编辑 HTML 内容 → 改 `.md` 后重新转换，不直接改 HTML。

## 选择导出形态

| 用户需求 | 选择 | 产物 |
|---|---|---|
| 保存、编辑、备份 | Markdown | `output/<标题>-<时间戳>.md` |
| 公式、图表、SVG、目录、折叠答案、涂鸦板 | HTML | `output/<标题>-<时间戳>.html` + 资源目录 |
| 单文件、离线分享、发给别人 | 先 HTML，再内联 | `output/<标题>-<时间戳>-inlined.html` |
| 临时预览、不想带资源目录 | HTML CDN 模式 | 单个 HTML，查看时联网 |

不确定时默认 Markdown；用户明确要网页或交互效果时再转 HTML。

## 流程一：导出 Markdown

脚本路径相对本技能目录；`--root` 是工作目录（默认运行命令时的工作目录），`--input`、`--out` 都相对它。实际运行时使用技能目录中 `scripts/` 的实际路径，并把 `--root` 指向用户工作目录，避免把 `output/` 写进技能安装目录。

### 1. 收集内容

- 用户明确指定内容 → 直接使用。
- 用户没有指定 → 使用本轮对话中最近一次完整的讲解/总结回答。
- 只保留实质内容，去掉工具调用、中间过程、确认话术、系统消息。
- 保留原始 Markdown 结构：标题、表格、公式、代码块、题目区域标记。
- 题目保留 `<section data-exam-question>` 和 `<details>` 折叠结构。

### 2. 确定标题

优先使用用户给出的标题；没有则从内容中提取简短主题；都没有时使用 `学习笔记`。

标题不能包含路径分隔符或 `..`；脚本会再做一次安全清洗。

### 3. 运行脚本

长内容建议先写入临时文件，再通过 `--input` 传入；短内容可以直接用 `--content`。

```bash
node scripts/export-markdown.mjs \
  --title "言语理解-逻辑填空总结" \
  --input output/.tmp/note.md
```

或：

```bash
node scripts/export-markdown.mjs \
  --title "今日复盘" \
  --content "## 今日复盘\n\n- ..."
```

支持标准输入：

```bash
cat note.md | node scripts/export-markdown.mjs --title "学习笔记"
```

PowerShell：

```powershell
Get-Content note.md -Raw | node scripts/export-markdown.mjs --title "学习笔记"
```

常用参数：

| 参数 | 说明 |
|---|---|
| `--root <dir>` | 工作目录，默认当前目录 |
| `--out <dir>` | 输出目录，默认 `<root>/output` |
| `--input <file>` | 从文件读取内容 |
| `--content <text>` | 直接传入短内容 |
| `--title <title>` | 文件标题 |

### 4. 报告结果

脚本输出 JSON：

```json
{
  "ok": true,
  "path": "output/言语理解-逻辑填空总结-2026-12-12-10-30-00Z.md",
  "absolutePath": "...",
  "bytes": 1234
}
```

告诉用户相对路径即可，不要打印整段 JSON。

详细说明见 `references/markdown.md`。

## 流程二：导出 HTML

### 前置条件

必须已经有一个 `.md` 文件。没有时先走流程一。本地图片、CSS、JS 路径相对源 `.md` 文件所在目录解析。

### 运行转换脚本

```bash
node scripts/convert-md-to-html.mjs --input output/学习笔记.md
```

常用参数：

| 参数 | 说明 |
|---|---|
| `--input <file>` | 要转换的 `.md` 文件，必填 |
| `--title <title>` | HTML 标题，默认从文件名推导 |
| `--out <dir>` | 输出目录，默认 `<root>/output` |
| `--root <dir>` | 工作目录，默认当前目录 |
| `--assets bundle` | 默认，复制内置运行时库到资源目录，离线可用 |
| `--assets cdn` | 引用固定主版本的 CDN，HTML 更小，查看时需要联网 |
| `--no-remote-check` | 跳过远程资源可达性检查 |

### 报告结果

```json
{
  "ok": true,
  "path": "output/学习笔记-2026-12-12-10-30-00Z.html",
  "assetDir": "output/学习笔记-2026-12-12-10-30-00Z-assets",
  "assetsMode": "bundle",
  "message": "已生成 ...，资源目录 ...（需一起移动）"
}
```

告诉用户：

- HTML 文件路径。
- 如果存在资源目录，必须强调 **HTML 与资源目录要一起移动**。
- 如需单文件，继续流程三。

详细说明见 `references/html.md`。

## 流程三：内联为单文件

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

```json
{
  "ok": true,
  "path": "output/学习笔记-2026-12-12-10-30-00Z-inlined.html",
  "originalPath": "output/学习笔记-2026-12-12-10-30-00Z.html"
}
```

告诉用户：

- 内联结果路径。
- 原始 HTML 不变。
- 单文件体积通常比引用模式大很多。

详细说明见 `references/inline.md`。

## Markdown 扩展语法

转换器支持以下代码块和标记，写 `.md` 时直接使用：

| 内容 | 语法 |
|---|---|
| 数学公式 | `$...$` / `$$...$$` |
| 流程图 | ` ```mermaid ` |
| 数据图表 | ` ```chart `（合法 JSON） |
| 思维导图 | ` ```markmap ` / ` ```mindmap ` |
| SVG 图形 | ` ```svg ` |
| Canvas 绘图 | ` ```canvas ` |
| 图片 | `![说明](路径)` |
| 题目折叠 | `<section data-exam-question>` + `<details>` |
| Tab 切换 | `<div class="tabs">` |
| 悬停提示 | `<span class="tip">` |

完整语法和示例见 `references/syntax.md`。

### 题目格式

```html
<section data-exam-question>

**【例题】** 题干内容……

A. 选项一
B. 选项二
C. 选项三
D. 选项四

<details>
<summary>点击查看答案与解析</summary>

**正确答案：B**

**解析：** 详细解析内容……

</details>

</section>
```

- 所有题目都必须用 `<section data-exam-question>` 包裹。
- 答案和解析放在 `<details>` 内。
- 该标记会自动启用题目区域涂鸦板。

## 资源与离线

### bundle 模式（默认）

- 运行时库从技能内置 `scripts/vendor/runtime/` 复制到 `<stem>-assets/runtime/`。
- KaTeX 字体一并复制，公式离线可用。
- 本地图片复制到 `<stem>-assets/content/`。
- 输出是完整离线包，双击 HTML 即可查看。

### CDN 模式

- 运行时库引用固定版本 jsDelivr URL。
- 输出更小，但查看时需要联网。
- 适合临时预览或分享，不适合长期离线复习。

### 引用验证

转换前会验证：

- 本地图片、CSS、JS、字体是否存在且可读。
- 远程资源是否可达（默认 5 秒超时）。
- 路径是否越界。

任何一项失败都会终止转换，不产生半成品文件。可用 `--no-remote-check` 跳过远程检查。

## 输出与命名

- 默认输出目录：当前工作目录的 `output/`。
- 文件名：`<标题>-<UTC 时间戳>`，例如 `output/判断推理-图形推理总结-2026-12-12-10-30-00Z.md`。
- 同一秒重复导出时自动追加 `-1`、`-2`，不覆盖旧文件。
- HTML 资源目录：`<同名>-assets/`。
- 单文件：`<原名>-inlined.html`。

## 安全边界

- 不在用户未要求时写文件。
- 不使用路径分隔符、`..`、系统保留名作为标题。
- 不把用户档案、密码、令牌写进导出文件。
- 不覆盖原始 HTML 或已存在的 Markdown/HTML 导出文件；内联结果固定为 `-inlined.html`，重复内联会更新该文件。
- 不执行 HTML 中的脚本，只做文本替换和内联。
- 不手改 `scripts/vendor/` 下的构建产物；需要更新渲染器时由维护者重新构建。
- 不内联 `mailto:`、`tel:`、`blob:` 等非文件资源。
- 不访问内网、localhost、私有 IP 等被阻止的远程地址。
- 不声称未经验证的资源可用；失败时如实报告缺哪个资源。

## 完成标准

- [ ] 用户明确要求导出。
- [ ] 内容来自用户指定内容或最近一次完整回答，已去掉过程信息。
- [ ] Markdown 标题安全、可读，文件写入 `output/`。
- [ ] HTML 从真实存在的 `.md` 转换生成。
- [ ] 有资源目录时已提醒 HTML 与资源目录一起移动。
- [ ] 需要单文件时才内联，并提醒体积变大。
- [ ] 公式、图表、SVG、Canvas、Markmap 按需渲染。
- [ ] 题目使用 `data-exam-question` 和 `<details>`。
- [ ] 没有在用户未要求时写文件。
