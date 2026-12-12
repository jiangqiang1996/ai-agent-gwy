# AI Agent Gwy Skills

**公务员 / 事业单位考试通用 Agent Skills 合集** —— 把行测、申论、题目讲解、备考计划、学习档案、判题与 Markdown / HTML 导出，做成一组可移植的 AI 代理技能。

遵循 [Agent Skills 规范](https://agentskills.io/specification)，可安装到 **Claude Code、Codex、Cursor、OpenCode、GitHub Copilot、Gemini CLI、Cline、Windsurf、Amp、Roo Code、Kiro、OpenClaw** 等 40+ 宿主。

- 纯 **SKILL.md + Node.js 脚本**，无插件、无宿主 SDK、无运行时服务
- 每个技能**自包含**：只装一个也能独立使用，技能之间零交叉引用
- **用户只需要 `skills/` 目录**；仓库里的 `tools/`、`.github/` 只用于开发、校验和发版，不随技能运行
- 内置 HTML 渲染器与运行时库，无需 `npm install` 即可导出离线网页
- 学习档案只保存在本地 `data/`，不上传、不联网

---

## 项目特色

### 1. 总结优先，而不是一上来就刷题

`gwy-coach` 先判断用户要的是知识点总结、模块框架、经典例题、备考计划还是状元经验，再加载对应的老师/状元角色卡，用 2–4 个互补视角组织答案。默认先搭框架、再讲易错、最后补 1 个代表性例题。

### 2. 题目讲解有确认门控

`gwy-explain-question` 支持图片题、文字题、文件中的题目。系统先把题面收敛成结构化 `QuestionArtifact`；置信度不高或题面不完整时，必须先让用户确认，绝不硬讲。

### 3. 图示用代码画，不用文字描述

图形推理、几何、行程、资料图表等必须用 SVG / Canvas / Mermaid / Chart.js / Markmap 代码块绘制。图推题的题干和 A/B/C/D 选项都要画完整图案，达到真题级视觉密度。

### 4. Markdown 是唯一真源，HTML 是渲染结果

- `gwy-export-markdown`：先落成可编辑的 `.md`。
- `gwy-export-html`：从 `.md` 生成带公式、图表、目录、答案折叠、题目涂鸦板的 HTML 离线包。
- `gwy-inline-html`：把 HTML + 资源目录内联成单文件，方便分享。

### 5. 纯技能，装一个就能用

每个技能都是自包含的 `SKILL.md` + Node 脚本；需要第三方渲染能力时，依赖已打包进技能的 vendor 产物。技能之间**零交叉引用**，可以整套安装，也可以只拷走一个独立使用。

---

## 安装

### 用 `npx skills`（推荐）

```bash
# 安装全部技能到当前项目（交互选择技能与宿主）
npx skills add https://github.com/jiangqiang1996/ai-agent-gwy.git

# 只装一个技能，装到指定宿主
npx skills add https://github.com/jiangqiang1996/ai-agent-gwy.git --skill gwy-coach -a claude-code

# 装到多个宿主
npx skills add https://github.com/jiangqiang1996/ai-agent-gwy.git -a claude-code -a cursor -a opencode

# 全局安装（所有项目可用）
npx skills add https://github.com/jiangqiang1996/ai-agent-gwy.git --skill '*' -g -a '*'

# 等价简写：全部技能 + 全部宿主 + 跳过确认
npx skills add https://github.com/jiangqiang1996/ai-agent-gwy.git --all

# 先看看有哪些技能（不安装）
npx skills add https://github.com/jiangqiang1996/ai-agent-gwy.git --list
```

常用参数：

| 参数 | 说明 |
|---|---|
| `--skill <name>` / `-s` | 指定技能（`*` = 全部） |
| `--agent <agents>` / `-a` | 指定宿主（`*` = 全部） |
| `--global` / `-g` | 装到用户级目录，所有项目可用 |
| `--copy` | 用复制代替软链接（默认软链接，Windows 自动降级为复制） |
| `--list` / `-l` | 只列出仓库里的技能，不安装 |
| `--yes` / `-y` | 跳过交互确认 |

> 想把 CLI 装到本机长期使用：`npm install -g skills`，之后把上面的 `npx skills` 直接写成 `skills` 即可。

### 手动安装

把需要的技能目录复制到宿主约定的技能目录即可。**只复制 `skills/<技能名>/` 整个目录**，不要只复制 `SKILL.md`：

```text
skills/
  gwy-coach/
  gwy-explain-question/
  gwy-profile/
  gwy-grade/
  gwy-export-markdown/
  gwy-export-html/
  gwy-inline-html/
```

每个技能目录内的 `references/`、`scripts/`、`tests/` 都是该技能的自包含资产。用户运行时**不需要**仓库根目录的 `tools/`、`package.json`、`.github/`。

### 环境要求

| 技能 | 要求 |
|---|---|
| 纯 Markdown 技能（`gwy-coach`、`gwy-explain-question`） | 无额外依赖 |
| `gwy-profile`、`gwy-grade`、`gwy-export-markdown` | Node.js 20+ |
| `gwy-export-html` | Node.js 20+；渲染器与运行时库已随技能打包，无需 `npm install` |
| `gwy-inline-html` | Node.js 20+；内联器已随技能打包，无需 `npm install`；含远程资源时需要网络 |

---

## 卸载

```bash
# 卸载指定技能（交互确认）
npx skills remove gwy-coach

# 指定技能 + 跳过确认
npx skills remove -s gwy-coach -y

# 只从指定宿主移除
npx skills remove -s gwy-coach -a opencode -y

# 卸载全局安装的技能
npx skills remove -s gwy-coach -g -y

# 卸载全部技能
npx skills remove --all
```

> `remove` 会删掉技能目录并清空 `skills-lock.json` 中的对应条目（锁文件本身保留）。
> 手工删除技能目录同样有效，但锁文件条目会残留，建议优先用 `remove`。

---

## 命令速查

| 目的 | 命令 |
|---|---|
| 查看仓库里有哪些技能 | `npx skills add <repo> --list` |
| 安装（交互选择） | `npx skills add <repo>` |
| 安装（指定技能 + 宿主） | `npx skills add <repo> --skill gwy-coach -a opencode` |
| 全局安装全部 | `npx skills add <repo> --skill '*' -g -a '*'` |
| 查看已安装 | `npx skills list` |
| 更新 | `npx skills update` |
| 更新指定技能 | `npx skills update gwy-coach` |
| 卸载 | `npx skills remove -s gwy-coach -y` |
| 临时用一次（不安装） | `npx skills use <repo>@gwy-coach` |

> 本仓库地址：`https://github.com/jiangqiang1996/ai-agent-gwy.git`
> 如果你使用 Gitee 镜像，把地址替换为对应仓库地址即可。

---

## 技能目录

| 技能 | 用途 |
|---|---|
| `gwy-coach` | **公考辅导总入口**：行测/申论知识点总结、模块框架、跨模块策略、经典例题、状元经验、备考计划。内置 13 张老师/状元角色卡，单会话内多视角编排 |
| `gwy-explain-question` | **题目讲解**：图片题、文字题、文件题；先收敛 `QuestionArtifact`，置信度不足时走确认门控；按科目给知识点、解题步骤、选项辨析与易错点 |
| `gwy-profile` | **学习档案**：创建、加载、查看、更新考试类型/地区/身份，保存学习计划，覆盖旧档案；数据只写本地 `data/` |
| `gwy-grade` | **判题与评分**：客观题规范化对比；主观题按内容、结构、语言、题型规范四维给分档与改进建议 |
| `gwy-export-markdown` | **导出 Markdown**：把总结、讲解、计划、题目保存为带时间戳的 `.md` 到 `output/` |
| `gwy-export-html` | **导出 HTML**：把 `.md` 渲染成带 KaTeX、Mermaid、Chart.js、SVG、Canvas、Markmap、自动目录、答案折叠、题目涂鸦板的离线 HTML 包 |
| `gwy-inline-html` | **内联 HTML 资源**：把 HTML 引用的图片、CSS、JS、字体内联成单文件离线包 |

### 典型组合

```text
总结知识点        → gwy-coach
讲解图片/文字题   → gwy-explain-question
保存学习档案      → gwy-profile
制定/调整计划     → gwy-coach（计划模板）
判分/评分         → gwy-grade
导出复习资料      → gwy-export-markdown → gwy-export-html → gwy-inline-html
```

---

## 使用示例

### 知识点总结

> 帮我系统梳理一下判断推理的图形推理，先给知识框架，再给一个经典例题。

系统会加载行测总老师 + 判断推理老师，先给规律清单，再按真题复杂度用 SVG 画出题干与选项。

### 题目讲解

> 这道题选什么？帮我讲一下。（附题目图片）

系统先识别题面；如果图片不清晰或选项残缺，会先把识别结果发给你确认，确认后再讲知识点和解法。

### 备考计划

> 我是广东在职考生，准备省考，每天大概 1 小时，帮我排一个 3 个月计划。

系统会按在职约束给阶段、每周任务、每日最小动作和复盘节点，并提醒广东科学推理专项。

### 导出复习资料

```bash
# 1. 先导出 Markdown
node skills/gwy-export-markdown/scripts/export-markdown.mjs \
  --title "图形推理总结" --input output/.tmp/note.md

# 2. 再转 HTML（默认离线包）
node skills/gwy-export-html/scripts/convert-md-to-html.mjs \
  --input output/图形推理总结-2026-12-12-10-30-00Z.md

# 3. 需要单文件时内联
node skills/gwy-inline-html/scripts/inline-html.mjs \
  --input output/图形推理总结-2026-12-12-10-30-00Z.html
```

### 学习档案

```bash
node skills/gwy-profile/scripts/profile.mjs check --name "张三"
node skills/gwy-profile/scripts/profile.mjs create --name "张三" --exam shengkao --region 广东 --identity working
node skills/gwy-profile/scripts/profile.mjs stats --name "张三"
```

### 判题

```bash
node skills/gwy-grade/scripts/grade.mjs --type objective --correct "ABD" --user "a,b,d"
```

---

## 项目结构

```text
.
├─ skills/                     # 用户真正需要的全部内容
│  ├─ gwy-coach/
│  │  ├─ SKILL.md
│  │  └─ references/           # 路由表、计划模板、13 张角色卡
│  ├─ gwy-explain-question/
│  │  ├─ SKILL.md
│  │  └─ references/           # QuestionArtifact 契约、科目讲解手册
│  ├─ gwy-profile/
│  │  ├─ SKILL.md
│  │  ├─ references/
│  │  ├─ scripts/profile.mjs
│  │  └─ tests/
│  ├─ gwy-grade/
│  ├─ gwy-export-markdown/
│  ├─ gwy-export-html/
│  │  └─ scripts/
│  │     ├─ convert-md-to-html.mjs
│  │     └─ vendor/            # 打包好的渲染器 + 离线运行时库
│  └─ gwy-inline-html/
│     └─ scripts/
│        ├─ inline-html.mjs
│        └─ vendor/
├─ tools/                      # 仓库内部开发工具，不随技能运行
│  ├─ build-vendor.mjs         # 重新打包渲染器与运行时库
│  ├─ validate.mjs             # 技能规范 / 自包含校验
│  ├─ run-tests.mjs
│  └─ src/                     # 渲染器可读源码
├─ docs/images/                # README 支持作者图片
├─ .github/workflows/          # 自动校验、打 tag、发 release
├─ AGENTS.md                   # 仓库开发规范
├─ LICENSE                     # AGPL-3.0-only
├─ package.json                # 仓库开发依赖与脚本
└─ README.md
```

> **再次强调**：用户安装/复制时只需要 `skills/` 下的技能目录。`tools/` 只用于维护者重新构建 vendor 产物；技能运行时不引用它。

---

## 开发与校验

```bash
npm install          # 安装仓库开发依赖（仅维护者需要）
npm run build:vendor # 重新打包 HTML 渲染器与运行时库
npm run validate     # 校验技能结构、frontmatter、自包含与脚本语法
npm test             # 运行技能内测试
npm run check        # validate + test（提交前必跑）
```

`gwy-export-html` 和 `gwy-inline-html` 的 `scripts/vendor/` 是构建产物，已提交到仓库，普通用户不需要安装依赖。

---

## 分支与发布

本项目采用「主干 + 短生命周期分支」的开发模型，并遵循 **每次提交都打 tag、发 release** 的发布规则。

### 分支模型

| 分支 | 用途 | 生命周期 |
|---|---|---|
| `main` / `master` | 唯一长期分支，受保护；每次推送自动校验、打 tag、发预发布 | 永久 |
| `feat/<issue>-<slug>` | 新功能 | 合并后删除 |
| `fix/<issue>-<slug>` | 缺陷修复 | 合并后删除 |
| `docs/<slug>` | 文档 | 合并后删除 |
| `refactor/<slug>` | 重构（不改变行为） | 合并后删除 |
| `test/<slug>` | 测试补充 | 合并后删除 |
| `chore/<slug>` | 构建、依赖、工具链 | 合并后删除 |
| `hotfix/<slug>` | 线上严重问题，从主干拉出 | 合并后删除 |

命名规则：`类型/简短描述`，全小写，单词用连字符，例如 `fix/12-export-path`。

> 当前仓库远端主干为 `master`；如果之后重命名为 `main`，工作流同样生效。

### 提交规范

遵循 [Conventional Commits](https://www.conventionalcommits.org/)：

```text
<type>(<scope>): <subject>
```

- type：`feat` `fix` `docs` `refactor` `test` `chore` `perf` `build` `ci`
- scope：模块名，如 `coach` `export-html` `profile` `release`
- 一个提交只做一件事；禁止 `update`、`fix bug` 之类无意义信息
- 第三方贡献必须签名：`git commit -s`（DCO）

### 开发流程

1. 先开 Issue（或确认已有 Issue），架构级改动先讨论方案。
2. 从最新主干拉出分支。
3. 小步提交，本地通过 `npm run check`。
4. 推送分支并发起 PR。
5. CI 通过 + 至少 1 名维护者审核。
6. **Squash merge** 到主干，删除源分支。
7. 合并后自动触发 `build-and-release`：校验、打包、创建 **tag + prerelease**。

### PR 规范

- 标题使用与提交相同的 Conventional Commits 格式。
- 描述中说明：背景、改动内容、测试方式、关联 Issue（`Closes #123`）。
- 单个 PR 聚焦一个主题；禁止混入无关格式化或批量重命名。
- 必须包含测试，或说明为何不需要测试。
- 不允许提交 `.env`、密钥、构建产物、`node_modules`。
- 技能文案改动附触发词与使用示例；导出功能改动附生成文件截图或结构说明。

### 第三方 PR 管理

- 所有外部 PR 先到先审，不做「先到先合」。
- 优先受理：缺陷修复、文档、测试、可复现的性能问题。
- 架构级改动、新增依赖、协议或数据格式变更先转 Issue 讨论。
- 明确不接受：只改格式的 PR、夹带无关改动的 PR、无法说明用途的 PR。
- Fork PR 的 CI 默认需维护者批准后运行；不在 fork PR 中暴露 Secrets。

### 贡献者协议（DCO）

提交 PR 即表示你同意以 AGPL-3.0-only 授权你的贡献，并确认你拥有所提交代码的版权或相应授权。提交时请签名：

```bash
git commit -s -m "fix(export-html): handle missing local image"
```

### 发布规则（每次提交都要 tag + release）

本项目把「每次提交」都视为一次可追溯的构建：

- **主干每次推送**：`.github/workflows/release-on-main.yml` 自动执行
  1. `npm ci`
  2. `npm run build:vendor`
  3. `npm run check`
  4. 打包 `skills/` 为 `ai-agent-gwy-skills.zip`
  5. 创建 tag `v<版本>-build.<运行号>` 并发布 **prerelease**
- **正式版本**：维护者更新 `package.json` 版本号，打 `vX.Y.Z` tag 并推送；
  `.github/workflows/release-tag.yml` 会校验、打包并发布正式 release。
- 每个 release 都附带 `ai-agent-gwy-skills.zip`，解压后把 `skills/` 下需要的目录复制到宿主即可。
- 重跑同一工作流时，release 会补传/覆盖产物，保持幂等。

> 本地提交后请确保推送主干或创建 tag，让工作流完成 tag 与 release；不要只在本地保留未发布的提交。

---

## 开源协议

本项目以 [AGPL-3.0-only](LICENSE) 协议开源。

**开源不等于免费。** 作者没有任何义务提供免费的技术支持或安装指导；不会用的地方，请先问 AI。要提意见，请使用仓库的 Issue；不会用 Issue 也可以问 AI。

**允许商用，但必须完全开源。** 用本项目二次开发赚钱，或将其集成进已有项目赚钱，你必须完整开源相关的全部源码；哪怕只是把改造后的项目部署到云服务上提供给用户使用，也必须完全开源云服务端的源码。所有基于本软件的下游二开产品都允许商用，但必须无条件开源全部内容：禁止闭源提供 Web 服务，禁止闭源分发各端软件给他人使用。

---

## 相关链接

- 代码仓库：[github.com/jiangqiang1996/ai-agent-gwy](https://github.com/jiangqiang1996/ai-agent-gwy)
- Agent Skills 规范：[agentskills.io/specification](https://agentskills.io/specification)
- 技能安装 CLI：[skills](https://www.npmjs.com/package/skills)

## 支持作者

开源一个软件并不容易，哪怕用 AI 开发，同样需要时间和成本：AI 可以完成 80% 的工作，剩下的 20% 往往要付出更多。如果你经济上比较宽裕，可以请作者喝一杯咖啡：

![赞赏码](docs/images/%E8%B5%9E%E8%B5%8F%E7%A0%81.png)

没有大家的支持，任何开源项目都走不长远。

如果暂时不方便经济支持，关注作者的微信公众号和微信视频号，同样是对作者的助力：

![公众号](docs/images/%E5%85%AC%E4%BC%97%E5%8F%B7.png)
![微信视频号](docs/images/%E5%BE%AE%E4%BF%A1%E8%A7%86%E9%A2%91%E5%8F%B7.jpg)

也欢迎关注作者的抖音号，作者会不定时直播分享 ComfyUI、漫剧、小说与 AI 使用技巧：

![抖音号](docs/images/%E6%8A%96%E9%9F%B3%E5%8F%B7.png)
