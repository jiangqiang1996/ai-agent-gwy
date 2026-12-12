# AI Agent Gwy Skills - 仓库开发规范

## 项目定位

本仓库是**公务员/事业单位考试 Agent Skills 合集**，附带一个仅服务于维护者开发流程的项目内代理。除 `.opencode/agents/` 外，不再包含插件、命令或其它 OpenCode 配置。

- 面向用户的唯一真源是 `skills/`。
- 用户只需要复制/安装 `skills/<技能名>/`，不需要 `tools/`、`.opencode/`、`.github/`、`package.json`、`docs/`。
- `tools/` 只用于维护者构建 vendor 产物、校验和测试，不随技能运行。
- `.opencode/agents/` 只用于维护者开发技能与文档，不随技能分发，也不得成为任何技能的依赖。

## 目录结构

```text
skills/<name>/               # 技能，可单独拷走独立使用
  SKILL.md                   # 唯一必需文件
  references/                # 渐进披露的细则与角色卡
    roles/<role>.md          # 角色卡
  scripts/                   # 可执行脚本（.mjs）
    vendor/                  # 打包好的依赖与运行时资源（HTML/内联技能）
  tests/                     # 技能内测试（*.test.mjs）
tools/                       # 仓库内部工具，不随技能分发
  src/render/                # HTML 渲染器可读源码
  src/inline/                # HTML 资源内联器可读源码
  build-vendor.mjs           # 重新打包 vendor
  validate.mjs               # 规范 / 自包含校验
  run-tests.mjs              # 测试运行器
.opencode/agents/            # 维护者代理，不随技能分发
  gwy-skill-maintainer.md    # 技能与文档维护助手
.github/workflows/           # 自动校验、tag、release
docs/images/                 # README 支持作者图片
```

## 硬性约束

以下约束针对 `skills/`。`.opencode/agents/` 属于维护者工具，不受技能规范约束，但不得被技能引用。

违反以下任一条，`npm run validate` 直接报错。

1. **用户侧只依赖 `skills/`**：技能文件不得引用 `skills/` 之外的任何文件、脚本、包或路径。
2. **自包含**：每个技能可被单独复制到任意宿主，不得依赖其它技能。
3. **零交叉引用**：技能正文不得出现其它技能的名称。
4. **宿主无关**：不得出现 OpenCode、Claude Code、Cursor、Codex 等宿主专属语法、工具名、配置键或路径。
5. **不保留旧工具调用**：不得出现 `user-profile` / `export-document` / `convert-md-to-html` / `inline-html-resources` 等旧插件工具名；统一改为运行技能自带脚本。
6. **脚本可用**：所有 `.mjs` 必须通过 `node --check`；技能入口脚本只能 import `node:` 内置模块或技能内相对路径。
7. **改动后必跑**：`npm run build:vendor && npm run check` 必须全绿。
8. **一步到位**：直接改成最终形态，不保留旧写法、兼容别名、迁移分支或 TODO 占位。

## 技能规范

### 命名

- 目录名 == frontmatter `name`。
- 统一使用 `gwy-` 前缀。
- 只允许小写字母、数字、连字符：`^gwy-[a-z0-9]+(-[a-z0-9]+)*$`。
- 禁止纯数字或通用词命名。

### Frontmatter

只使用以下字段：

```yaml
---
name: gwy-example
description: 一句话说清「做什么 + 什么时候用」，覆盖中英文触发词
compatibility: 运行前置条件
metadata:
  author: ai-agent-gwy
  version: 1.0.0
  gwy-group: 学习辅导 | 导出
---
```

- `description` 是技能召回的**唯一依据**，必须包含用户会说的触发词。
- `compatibility` 必须与实际依赖一致。

### 正文结构

推荐骨架：

```markdown
# 技能名

## 角色
## 核心原则
## 何时使用
## 何时不使用
## 执行流程
## 输出格式
## 安全边界
## 完成标准
```

- 正文建议不超过 500 行；超长内容拆到 `references/`。
- 相对引用必须真实存在：`references/xxx.md`、`scripts/xxx.mjs`。
- 题目输出统一使用 `<section data-exam-question>` + `<details>`。
- 图示统一使用 SVG / Canvas / Mermaid / Chart.js / Markmap 代码块，禁止用文字描述替代图形。

### 脚本

- 放 `scripts/`，扩展名 `.mjs`。
- 纯 Node 标准库优先。
- HTML 渲染、资源内联等需要第三方库的能力，用 `tools/build-vendor.mjs` 打包成 `scripts/vendor/*.bundle.mjs`，连同运行时资源一起提交。
- 技能运行时不得要求用户 `npm install`。
- 写文件前确认目标路径；导出默认写入当前工作目录的 `output/`，档案默认写入 `data/`。
- 密码、令牌一律走环境变量，不落文件、不进日志。

### 角色卡

- 放在 `references/roles/<role>.md`。
- 角色卡是技能内部实现细节，不是技能之间的接口。
- 角色卡不得引用其它技能。

## 校验与测试

```bash
npm install          # 仅维护者需要，安装构建/测试依赖
npm run build:vendor # 重新生成 scripts/vendor 与 runtime
npm run validate     # 结构 / frontmatter / 自包含 / 脚本语法
npm test             # 技能内测试
npm run check        # validate + test
```

`tools/validate.mjs` 会检查：

- `SKILL.md` 是否存在、frontmatter 是否合法、name 是否与目录一致。
- 是否出现宿主专属表述或旧工具名。
- `references/`、`scripts/` 引用是否存在。
- 技能文件是否引用 `tools/`、`node_modules`、根目录 `package.json` 或绝对路径。
- 相对引用/import 是否越出技能目录。
- 所有非 vendor `.mjs` 是否通过 `node --check`。
- HTML 技能是否缺少 vendor/runtime 必需文件。

## 提交 / 分支 / 发布

### 分支

- 主干：`main` / `master`（当前远端为 `master`）。
- 短分支：`feat/`、`fix/`、`docs/`、`refactor/`、`test/`、`chore/`、`hotfix/`。
- 所有改动通过 PR 合入主干，使用 Squash merge。

### 提交

遵循 Conventional Commits：

```text
<type>(<scope>): <subject>
```

示例：`feat(coach): add shenlun role card`。

第三方贡献必须签名：`git commit -s`。

### 发布（每次提交都要 tag + release）

- 主干每次推送触发 `.github/workflows/release-on-main.yml`：
  1. `npm ci`
  2. `npm run build:vendor`
  3. `npm run check`
  4. 打包 `skills/` 为 `ai-agent-gwy-skills.zip`
  5. 创建 tag `v<版本>-build.<运行号>`，发布 prerelease
- 正式版本：更新 `package.json` 版本号，打 `vX.Y.Z` tag 并推送，触发 `.github/workflows/release-tag.yml` 发布正式 release。
- 每个 release 必须附带 `ai-agent-gwy-skills.zip`。
- 不要在本地保留未发布的提交；推送主干或创建 tag，让工作流完成 tag 与 release。

## 许可证

本项目使用 **AGPL-3.0-only**。所有新增文件默认继承该协议；引入第三方库时必须在 `scripts/vendor/runtime/NOTICE.md` 中登记来源与许可证。
