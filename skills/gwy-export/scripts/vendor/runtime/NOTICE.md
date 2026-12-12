# 第三方依赖与运行时资源

## 打包进 bundle 的库

以下库被打包进 `renderer.bundle.mjs` 或 `inline.bundle.mjs`，用于 Markdown 渲染与 HTML 资源内联：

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
