# HTML 导出

## 前置条件

必须已经有一个 `.md` 文件。如果只有对话内容，先导出 Markdown，再转换。

**HTML 只能从已有 `.md` 转换生成，不要跳过 Markdown 直接拼 HTML。**

Markdown 中引用的本地图片、CSS、JS、字体，路径相对 **源 `.md` 文件所在目录** 解析；导出后的 HTML 与资源目录一起移动。

## 转换器能力

- KaTeX 公式：行内 `$...$`、块级 `$$...$$`。
- Mermaid 流程图、时序图、状态图、mindmap。
- Chart.js 数据图表：`chart` 代码块，合法 JSON。
- SVG 图形：`svg` 代码块。
- Canvas 动态绘图：`canvas` 代码块。
- Markmap 思维导图：`markmap` / `mindmap` 代码块。
- 本地/远程图片。
- 自动侧边栏目录（2 个及以上 `##` / `###` / `####` 标题）。
- 题目答案折叠与题目区域涂鸦板。
- Tab 切换、悬停提示。

## 参数

| 参数 | 说明 |
|---|---|
| `--input <file>` | 要转换的 `.md` 文件，必填 |
| `--title <title>` | HTML 标题，默认从文件名推导 |
| `--out <dir>` | 输出目录，默认 `<root>/output` |
| `--root <dir>` | 工作目录，默认当前目录 |
| `--assets bundle` | 默认，复制内置运行时库到资源目录，离线可用 |
| `--assets cdn` | 引用固定版本 CDN，HTML 更小，查看时需要联网 |
| `--no-remote-check` | 跳过远程资源可达性检查 |

## 输出

```json
{
  "ok": true,
  "path": "output/学习笔记-2026-12-12-10-30-00Z.html",
  "absolutePath": "...",
  "assetDir": "output/学习笔记-2026-12-12-10-30-00Z-assets",
  "assetsMode": "bundle",
  "features": {
    "hasKatex": true,
    "hasMermaid": true,
    "hasCharts": false,
    "hasMarkmap": false,
    "hasCanvas": false,
    "hasScratchpad": false
  },
  "message": "已生成 ...，资源目录 ...（需一起移动）"
}
```

- 没有资源时 `assetDir` 为 `null`。
- `features` 列出实际使用的渲染能力。
- 输出文件名带 UTC 时间戳，不覆盖旧文件。

## bundle 模式

- 运行时库从技能内置 `scripts/vendor/runtime/` 复制到 `<stem>-assets/runtime/`。
- KaTeX 字体一并复制，公式离线可用。
- 本地图片复制到 `<stem>-assets/content/`。
- 输出是完整离线包，双击 HTML 即可查看。
- **HTML 与资源目录必须一起移动**，否则图片和运行时库会丢失。

## CDN 模式

- 运行时库引用固定主版本的 jsDelivr URL。
- 输出更小，但查看时需要联网。
- 适合临时预览或分享，不适合长期离线复习。

## 引用验证

转换前会验证：

- 本地图片、CSS、JS、字体是否存在且可读。
- 远程资源是否可达（单个请求默认 5 秒超时；HEAD 失败会回退 GET）。
- 路径是否越界。

本地图片会复制到资源目录；本地 CSS/JS/字体只做验证，不会自动复制或改写，建议在 Markdown 中内联，或确保它们在输出目录下仍能被相对路径访问。

任何一项失败都会终止转换，不产生半成品文件。可用 `--no-remote-check` 跳过远程检查。

## 性能预算

- 转换（≤20 个引用资源）：p50 < 500 ms，p95 < 1.5 s（不含文件系统冷启动）。
- 单个远程请求 5 秒超时；并发验证，整体耗时取决于最慢的资源。
- 无 `data-exam-question` 标记的文档不注入涂鸦板资源。
- 同一资源在单次转换中只复制一次。

## 题目与涂鸦板

- 用 `<section data-exam-question>` 或 `<div data-exam-question>` 包裹题目内容即可启用涂鸦板。
- 涂鸦板只在标记区域内激活，不影响其他内容的阅读、选择和滚动。
- 涂鸦为临时功能，刷新或重新打开页面后自动消失。
- 没有 `data-exam-question` 标记时，不注入涂鸦板资源。

## 关键注意

- 不要跳过 `.md` 直接生成 HTML。
- 不要用文本编辑器手工拼 HTML 代替转换脚本。
- HTML 与资源目录必须一起移动。
- 只有用户明确要求导出时才写文件。
- 转换结果是只读页面；需要修改内容时，改 `.md` 后重新转换。
- 不要声称未经验证的资源可用；转换失败时如实报告缺哪个资源。
