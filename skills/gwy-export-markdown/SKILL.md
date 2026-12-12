---
name: gwy-export-markdown
description: 将讲解、总结、计划或题目内容导出为 Markdown 文件到 output/。用户说“导出成 markdown”“保存为 md”“把这段内容存下来”“导出到文件”时使用。只写 .md 源文件；需要公式渲染、图表、涂鸦板等交互效果时，再转换为 HTML。Use to save study notes, explanations, plans, and questions as timestamped Markdown files in output/.
compatibility: 需要 Node.js 20+；脚本只用 Node 标准库，无第三方依赖；写入当前工作目录下的 output/，该目录应加入 .gitignore
metadata:
  author: ai-agent-gwy
  version: 1.0.0
  gwy-group: 导出
---

# 导出 Markdown

## 角色

把本轮已经整理好的内容落成一份可编辑的 Markdown 源文件，保存到 `output/`。

Markdown 是导出的**第一形态**：先有 .md，再由其他流程转换为 HTML。不要跳过 .md 直接生成 HTML。

## 何时使用

- 用户明确说“导出”“保存为 md”“存成 Markdown”“导出到文件”。
- 用户想把知识点总结、题目讲解、学习计划保存下来复习。
- 用户想先拿到可编辑的源文件，之后再转 HTML。

## 何时不使用

- 用户没有明确导出意图。可以在回答末尾建议导出，但不要自动写文件。
- 用户要求 HTML、PDF、Word 等其他格式 → 先导出 .md，再做格式转换。
- 用户要求把内容写进项目源码或配置 → 不属于学习资料导出。

## 内容收集

1. 用户明确指定了要导出的内容 → 直接使用。
2. 用户没有指定 → 使用本轮对话中**最近一次完整的老师/讲解回答**。
3. 只保留实质内容：知识点、讲解、题目、解析、计划。不要包含工具调用、中间过程、确认话术或系统消息。
4. 保留原始 Markdown 结构：标题、表格、公式、代码块、题目区域标记。
5. 如果内容包含题目，保留 `<section data-exam-question>` 和 `<details>` 折叠结构。

## 执行步骤

### 1. 确定标题

优先使用用户给出的标题；没有则从内容中提取一个简短主题；都没有时使用 `学习笔记`。

标题不能包含路径分隔符或 `..`。脚本会再做一次安全清洗。

### 2. 准备内容

长内容建议先写入一个临时文件，再通过 `--input` 传入；短内容可以直接用 `--content`。

临时文件可以放在 `output/.tmp/` 下，导出完成后删除。

### 3. 运行脚本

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

支持从标准输入读取：

```bash
cat note.md | node scripts/export-markdown.mjs --title "学习笔记"
```

PowerShell 可用：

```powershell
Get-Content note.md -Raw | node scripts/export-markdown.mjs --title "学习笔记"
```

可选参数：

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

## 适用范围

适合导出：

- 知识点总结、框架梳理、易错辨析。
- 题目讲解、答案解析、经典例题。
- 学习计划、周复盘、错题整理。
- 含简单 Mermaid 图、数学公式、纯文本题目的笔记。

以下内容建议同时提供 HTML 版本：

- Canvas 动态绘图、Chart.js 图表、SVG 图形。
- Markmap / Mindmap 知识图谱。
- 需要折叠答案、Tab 切换、Tooltip 的交互内容。
- 含题图、截图、手写笔记图片的内容。
- 需要自动目录的长文档。

## 输出文件命名

`<标题>-<UTC 时间戳>.md`，例如：

```
output/判断推理-图形推理总结-2026-12-12-10-30-00Z.md
```

同一秒重复导出时自动追加 `-1`、`-2`，不会覆盖旧文件。

## 安全边界

- 不在用户未要求时写文件。
- 不使用路径分隔符、`..`、系统保留名作为标题。
- 不把用户档案、密钥、令牌写进导出文件。
- 不覆盖已有文件。

## 完成标准

- [ ] 用户明确要求导出。
- [ ] 内容来自用户指定内容或最近一次完整回答，已去掉过程信息。
- [ ] 标题安全、可读。
- [ ] 文件写入 `output/`，并告知用户相对路径。
- [ ] 保留了题目区域和折叠解析结构。
- [ ] 如果内容富含图表/交互，已建议转换为 HTML。
