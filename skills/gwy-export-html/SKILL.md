---
name: gwy-export-html
description: 将已有的 .md 文件转换为可双击打开的 HTML 学习文档：公式、流程图、数据图表、SVG、Canvas、思维导图、自动目录、题目折叠与涂鸦板。用户说“导出成 html”“保存为网页”“把这份总结做成网页”“要带公式和图表”时使用。默认生成 HTML + 同级资源目录的离线包；也可选择 CDN 模式生成更小的单文件。Use to render Markdown study notes into an interactive offline HTML bundle with math, diagrams, charts, TOC, collapsible answers, and scratchpad support.
compatibility: 需要 Node.js 20+；转换器与运行时库已随技能打包，无需 npm install；运行时资源默认从技能内置 vendor 目录复制，CDN 模式需要联网查看
metadata:
  author: ai-agent-gwy
  version: 1.0.0
  gwy-group: 导出
---

# 导出 HTML

## 角色

把一份已有的 Markdown 学习文档渲染成**可双击打开的 HTML**：支持 KaTeX 公式、Mermaid 流程图、Chart.js 图表、SVG、Canvas、Markmap 思维导图、自动侧边栏目录、题目答案折叠和题目区域涂鸦板。

需要公式、图表、图片等资源时，输出 **HTML 文件 + 同级资源目录** 的完整离线包；纯文字文档可能只有一个 HTML 文件。运行时库从技能内置 vendor 目录复制，不依赖网络查看。

## 何时使用

- 用户明确说“导出成 HTML”“保存为网页”“做成可打开的网页”。
- 内容包含公式、图表、SVG、Canvas、思维导图、交互折叠或题图，Markdown 阅读体验不够。
- 用户想要自动目录、答案折叠、题目涂鸦等交互功能。
- 用户已经有 .md 源文件，希望生成只读的复习页面。

## 何时不使用

- 用户只要求 Markdown 文件 → 先导出 .md 即可。
- 用户没有 .md 源文件，也没有明确导出意图 → 先整理内容并导出 .md。
- 用户要求 PDF、Word、PPT → 不属于本技能范围。

## 前置条件

必须已经有一个 `.md` 文件。如果只有对话内容，先用 Markdown 导出流程把内容落成 .md，再做 HTML 转换。

**HTML 只能从已有 .md 转换生成，不要跳过 .md 直接拼 HTML。**

## 执行步骤

### 1. 确认 .md 路径

用户明确指定了文件 → 使用指定路径。
用户没有指定 → 使用本轮最近一次导出的 .md 文件。
找不到 .md → 先导出 .md，再回来转换。

### 2. 运行转换脚本

```bash
node scripts/convert-md-to-html.mjs --input output/学习笔记.md
```

常用参数：

| 参数 | 说明 |
|---|---|
| `--input <file>` | 要转换的 .md 文件，必填 |
| `--title <title>` | HTML 标题，默认从文件名推导 |
| `--out <dir>` | 输出目录，默认 `<root>/output` |
| `--root <dir>` | 工作目录，默认当前目录 |
| `--assets bundle` | 默认，复制内置运行时库到资源目录，离线可用 |
| `--assets cdn` | 引用固定版本 CDN，HTML 更小，但查看时需要联网 |
| `--no-remote-check` | 跳过远程图片可达性检查 |

### 3. 报告结果

脚本输出 JSON：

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
- 如果存在资源目录，必须强调 **HTML 与资源目录要一起移动**，否则图片和运行时库会丢失。
- 如需单文件离线包，再对 HTML 做资源内联。

## Markdown 扩展语法

转换器会把以下代码块渲染成对应组件。编写 .md 时直接使用这些语法。

### 数学公式

```markdown
行内公式：$E=mc^2$

块级公式：

$$
\sum_{i=1}^{n} a_i = S
$$
```

使用 KaTeX 渲染，转换时在服务端完成，HTML 打开即可看到公式。

### Mermaid 流程图

````markdown
```mermaid
graph TD
    A[开始] --> B{判断}
    B -->|是| C[结果1]
    B -->|否| D[结果2]
```
````

也支持 `mindmap`、`sequenceDiagram`、`stateDiagram` 等 Mermaid 图。

### Chart.js 数据图表

````markdown
```chart
{"type":"bar","data":{"labels":["2019","2020","2021"],"datasets":[{"label":"GDP","data":[7.1,6.8,7.5]}]}}
```
````

支持 `bar`、`line`、`pie`、`doughnut` 等 Chart.js 配置。必须是合法 JSON。

### Markmap 思维导图

````markdown
```markmap
# 数量关系
## 工程问题
### 基本公式
### 常见陷阱
## 行程问题
### 相遇追及
### 比例法
```
````

也可以写 ` ```mindmap `。节点超过 50 个时自动使用大画布模式（更高、更宽的容器）。

### SVG 图形

````markdown
```svg
<svg width="200" height="100" viewBox="0 0 200 100">
  <circle cx="50" cy="50" r="40" fill="#2563eb"/>
</svg>
```
````

SVG 中的 `<script>` 和事件属性会被移除。

### Canvas 动态绘图

````markdown
```canvas
ctx.beginPath();
ctx.moveTo(50, 200);
ctx.bezierCurveTo(100, 50, 200, 50, 250, 200);
ctx.strokeStyle = "#2563eb";
ctx.lineWidth = 2;
ctx.stroke();
```
````

代码中可直接使用 `canvas` 和 `ctx` 变量。禁止使用 `fetch`、`XMLHttpRequest`、`eval`、`import`、`Function` 等高风险 API；转换器会拦截并显示错误。

### 图片

```markdown
![题图](images/question-1.png)
```

- 本地图片：复制到同级资源目录的 `content/` 下，并以相对路径引用。
- 远程图片：保留原 URL，转换时默认验证可达性；不可达会失败。
- 如果资源验证失败，不会产生半成品 HTML。

### 题目与答案折叠

```html
<section data-exam-question>

**【例题】** 某商品先涨价 20%……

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

- 所有题目（例题、练习题、讲解题）都必须用 `<section data-exam-question>` 包裹。
- 答案和解析放在 `<details>` 内。
- 该标记会自动启用题目区域涂鸦板。

### Tab 切换

```html
<div class="tabs">
  <div class="tab-buttons">
    <button class="tab-btn active" onclick="switchTab(event,'tab-1')">方法一</button>
    <button class="tab-btn" onclick="switchTab(event,'tab-2')">方法二</button>
  </div>
  <div class="tab-panel active" id="tab-1">方法一内容</div>
  <div class="tab-panel" id="tab-2">方法二内容</div>
</div>
```

### 悬停提示

```html
<span class="tip">路程<span class="tip-text">路程 = 速度 × 时间</span></span>
```

### 自动目录

- 当内容包含 **2 个及以上** `##` / `###` / `####` 标题时，自动生成侧边栏目录。
- 目录支持滚动高亮和点击跳转。
- 不要在 Markdown 里手写目录。

## 题目区域涂鸦板

- 用 `<section data-exam-question>` 或 `<div data-exam-question>` 包裹题目内容即可启用。
- 涂鸦板只在标记区域内激活，不影响其他内容的阅读、选择和滚动。
- 涂鸦为临时功能，刷新或重新打开页面后自动消失。
- 没有 `data-exam-question` 标记时，不注入涂鸦板资源。

## 资源与离线

### 默认 bundle 模式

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

## 性能预算

- 转换（≤20 个引用资源）：p50 < 500 ms，p95 < 1.5 s（不含文件系统冷启动）。
- 远程验证总耗时上限 5 秒。
- 无 `data-exam-question` 标记的文档不注入涂鸦板资源。
- 同一资源在单次转换中只复制一次。

## 关键注意

- 不要跳过 .md 直接生成 HTML。
- 不要用文本编辑器手工拼 HTML 代替转换脚本。
- HTML 与资源目录必须一起移动。
- 只有用户明确要求导出时才写文件。
- 转换结果是只读页面；需要修改内容时，改 .md 后重新转换。
- 不要声称未经验证的资源可用；转换失败时如实报告缺哪个资源。

## 完成标准

- [ ] 输入是真实存在的 .md 文件。
- [ ] 转换成功，输出了 HTML；有资源目录时已提醒一起移动。
- [ ] 公式、图表、SVG、Canvas、Markmap 按需渲染。
- [ ] 题目使用 `data-exam-question` 和 `<details>`。
- [ ] 两个及以上标题时自动生成目录。
- [ ] 资源验证失败时没有留下半成品文件。
- [ ] 没有在用户未要求时写文件。
