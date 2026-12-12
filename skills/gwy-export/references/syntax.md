# Markdown 扩展语法

转换器会把以下代码块和标记渲染成对应组件。编写 `.md` 时直接使用这些语法。

## 数学公式

```markdown
行内公式：$E=mc^2$

块级公式：

$$
\sum_{i=1}^{n} a_i = S
$$
```

使用 KaTeX 渲染，转换时由脚本生成静态 HTML，打开即可看到公式。

## Mermaid 流程图

````markdown
```mermaid
graph TD
    A[开始] --> B{判断}
    B -->|是| C[结果1]
    B -->|否| D[结果2]
```
````

也支持 `mindmap`、`sequenceDiagram`、`stateDiagram` 等 Mermaid 图。

## Chart.js 数据图表

````markdown
```chart
{"type":"bar","data":{"labels":["2019","2020","2021"],"datasets":[{"label":"GDP","data":[7.1,6.8,7.5]}]}}
```
````

支持 `bar`、`line`、`pie`、`doughnut` 等 Chart.js 配置。必须是合法 JSON。

## Markmap 思维导图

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

也可以写 ` ```mindmap `。节点超过 50 个时自动使用大画布模式。

## SVG 图形

````markdown
```svg
<svg width="200" height="100" viewBox="0 0 200 100">
  <circle cx="50" cy="50" r="40" fill="#2563eb"/>
</svg>
```
````

SVG 中的 `<script>` 和事件属性会被移除。

## Canvas 动态绘图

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

## 图片

```markdown
![题图](images/question-1.png)
```

- 本地图片：路径相对 **源 `.md` 文件所在目录** 解析，复制到资源目录的 `content/` 下，并以相对路径引用。
- 远程图片：保留原 URL，转换时默认验证可达性；不可达会失败。
- 如果资源验证失败，不会产生半成品 HTML。

## 题目与答案折叠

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

## Tab 切换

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

## 悬停提示

```html
<span class="tip">路程<span class="tip-text">路程 = 速度 × 时间</span></span>
```

## 自动目录

- 当内容包含 2 个及以上 `##` / `###` / `####` 标题时，自动生成侧边栏目录。
- 目录支持滚动高亮和点击跳转。
- 不要在 Markdown 里手写目录。

## 导出友好的写法

- 标题用 `##` / `###`，方便生成目录。
- 公式用 `$...$` 或 `$$...$$`。
- 表格用标准 GFM 表格。
- 代码块标注语言（`mermaid`、`svg`、`chart`、`canvas`、`markmap`）。
- 题目用 `<section data-exam-question>`，答案用 `<details>`。
- 不使用只有装饰作用、导出后无法显示的自定义 HTML。
