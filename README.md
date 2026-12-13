# AI Agent Gwy Skills

**公务员 / 事业单位考试学习辅导 Agent Skills 合集** —— 围绕“诊断 → 规划 → 题库 → 学习 → 练习 → 判分 → 复盘 → 面试 → 导出”的学习闭环，把公考备考中会遇到的问题拆成一组可单独安装、可组合使用的技能。

遵循 [Agent Skills 规范](https://agentskills.io/specification)，可安装到 **Claude Code、Codex、Cursor、OpenCode、GitHub Copilot、Gemini CLI、Cline、Windsurf、Amp、Roo Code、Kiro、OpenClaw** 等 40+ 宿主。

- 纯 **SKILL.md + Node.js 脚本**，无插件、无宿主 SDK、无运行时服务
- 每个技能**自包含**：只装一个也能独立使用，技能之间零交叉引用
- **用户只需要 `skills/` 目录**；仓库里的 `tools/`、`.github/` 只用于开发、校验和发版，不随技能运行
- 学习档案、错题本只保存在本地 `data/`，不上传、不联网
- 内置 HTML 渲染器与运行时库，无需 `npm install` 即可导出离线网页

> **过渡期说明：本项目功能已并入 [AI Agent Exam Skills](https://github.com/jiangqiang1996/ai-agent-exam)** —— 新项目已覆盖公务员、事业单位、国企、职业资格等全部考试，并包含本项目的公考/事业单位功能。新用户请优先使用新项目；本项目仅作为过渡期项目保留。安装方式相同：`npx skills add https://github.com/jiangqiang1996/ai-agent-exam.git`。

---

## 学习闭环

```mermaid
flowchart LR
    P[学习档案] --> A[学情诊断与规划]
    A --> B[考点精讲]
    A --> QB[题库构建与每日刷题]
    B --> C[题目精讲]
    QB --> C
    C --> D[判分批改]
    QB --> D
    D --> E[复盘与错题]
    E --> A
    B --> F[申论与面试素材]
    E --> G[面试训练]
    F --> G
    B --> H[资料导出]
    C --> H
    E --> H
    G --> H
    QB --> H
```

这套技能不是“一个万能助教”，而是按学习环节分工：

- **先搞清楚目标、时间、基础**，再决定学什么、怎么学。
- **知识点和题目分开处理**：一个讲体系，一个讲具体题。
- **做完题要判分、归因、复盘**，否则刷题只是重复。
- **申论素材和面试单独训练**，因为它们的能力结构不同。
- **学习档案和导出是支撑层**，让过程可延续、结果可复习。

### 为什么是这 10 个技能

重构前，技能更像“按输出格式分组”：知识讲解、题目讲解、档案、判分，再加三个导出工具。实际备考中，用户遇到的问题并不是按格式出现的，而是按学习阶段出现的：不知道怎么开始、计划执行不下去、知识点不成体系、题目不会做、做完不知道差在哪、错题反复错、申论没素材、进面不会答。

因此这次重构按“学习环节 + 问题类型”重新拆分：

| 原来的能力 / 新需求 | 现在的位置 |
|---|---|
| 知识讲解 + 备考计划混在一个总入口 | 拆成 `gwy-plan`（诊断与规划）和 `gwy-tutor`（考点精讲） |
| 题目讲解 | `gwy-explain`，保留题面确认门控，补充综应/公基 |
| 判分 | `gwy-grade`，补充分题型评分细则和批改话术 |
| 学习档案 | `gwy-profile`，补充考试日期、每日时长、目标和身份类型 |
| 三个导出工具 | 合并为 `gwy-export`，按 Markdown → HTML → 单文件三步组织 |
| 缺失的环节 | 新增 `gwy-review`（复盘/错题）、`gwy-material`（申论/面试素材）、`gwy-interview`（面试训练） |
| 用户自带的题目文件 | 新增 `gwy-question-bank`（题库构建与每日刷题） |

第 10 个技能解决的是“用户手里已经有题目，但题目散、重复、模块混乱、不知道每天刷什么”的问题：它把文件切成结构化题目，去重后生成每日新题与回刷计划，并把做题结果留在本地；文件只有讲义或笔记时，也能按材料生成标注为自编的练习题。切题、排程和进度跟踪需要脚本与数据文件，和纯规划不是同一类工作，因此单独成一个技能。

拆分原则：

1. **一个技能解决一类问题**，触发词不重叠，避免“什么都找同一个技能”。
2. **知识点和具体题目分开**，因为一个要体系，一个要逐题确认。
3. **判分和复盘分开**，判分看单题/单篇，复盘看长期数据和错因。
4. **计划与知识分开**，计划回答“怎么安排”，知识回答“怎么学”。
5. **面试独立**，因为面试的能力结构、训练方式和笔试差异很大。
6. **题库与刷题排程独立**，因为切题、去重、每日容量计算和进度回刷需要脚本与本地数据，不同于纯规划。
7. **每个技能自包含**，不引用其它技能；组合方式由用户在 README 的流程里选择。

---

## 技能一览

| 技能 | 解决的问题 | 典型触发 | 产物 / 依赖 |
|---|---|---|---|
| `gwy-plan` | 不知道从哪开始、怎么安排时间、计划完不成、国考还是省考、怎么选岗 | “帮我制定备考计划”“每天只有一小时”“还剩三个月来得及吗” | 学情诊断、阶段计划、每周任务、每日动作；纯 Markdown |
| `gwy-tutor` | 某个模块/题型不懂，需要知识框架、方法、易错点和经典例题 | “讲讲图形推理”“资料分析公式”“申论大作文怎么立意” | 知识框架、方法清单、易错辨析、1 道例题；纯 Markdown |
| `gwy-explain` | 拿到一道具体题，不知道为什么选这个、错项错在哪 | “这道题怎么做”“为什么选 B”“分析这张题图” | 题面确认、知识点、解题步骤、选项辨析；纯 Markdown，图片题需多模态 |
| `gwy-grade` | 做完题想知道对错、申论/综应能得多少分、差在哪 | “这答案能得多少分”“批改一下这篇大作文” | 客观题判分、主观题四维评分、得分点/失分点/改写示例；Node.js |
| `gwy-review` | 错题散、正确率上不去、模考不会复盘、不知道复习什么 | “整理错题本”“分析这次模考”“正确率上不去” | 错题本、错因分布、间隔复习、模考复盘；Node.js + 本地 `data/review/` |
| `gwy-question-bank` | 题目文件散乱、重复、模块混乱、不知道每天刷什么；只有讲义没有现成题 | “用这些文件建题库”“按这份讲义出题”“根据题库排每日刷题计划”“今天刷什么” | 本地题库、自编练习题、每日计划、回刷队列、正确率统计；Node.js + 本地 `data/question-bank/` |
| `gwy-material` | 申论没素材、面试只会说套话、时政不会整理 | “积累申论素材”“整理时政热点”“给我一些人物事例” | 主题素材卡、主题矩阵、素材配题练习；纯 Markdown |
| `gwy-interview` | 进面后不知道怎么练、答题卡壳、无领导/结构化小组没经验 | “面试怎么准备”“帮我模拟面试”“无领导怎么练” | 审题框架、示范作答、模拟追问、五维点评；纯 Markdown |
| `gwy-profile` | 每次都要重复说考试类型、地区、身份、目标、时间 | “记录一下我的情况”“查看我的资料”“保存这份计划” | 本地学习档案、目标、时间约束、学习计划；Node.js + 本地 `data/` |
| `gwy-export` | 想把总结、讲解、计划保存成可复习/可分享的文件 | “导出成 markdown”“做成网页”“变成单文件” | Markdown → HTML → 单文件；Node.js + 内置渲染器 |

---

## 技能详解

### 1. `gwy-plan`：学情诊断与备考规划

**作用**：先判断用户处在什么阶段、目标是什么、约束有哪些，再把目标拆成阶段计划、每周任务、每日动作和复盘节点。

**适合**：

- 刚开始备考，不知道第一步做什么。
- 要制定、重排或调整国考/省考/事业单位计划。
- 给出剩余时间、每天可用时长，判断“来不来得及”。
- 比较国考与省考、不同地区、不同岗位方向。
- 计划执行不下去，需要诊断卡点和调整。

**不适合**：系统讲知识点、讲一道具体题、判分、分析长期错题。

**输出**：五段式诊断（现状、目标差距、主要矛盾、优先级、风险）+ 四层计划（阶段、每周、每日、复盘）+ 取舍建议。

**关键文件**：`references/diagnosis.md`（诊断问卷、目标定位、选岗）、`references/study-plan.md`（计划模板）、`references/plan-adjustment.md`（计划调整）、`references/exam-calendar.md`（考试流程与节点）、`references/resources.md`（资料选择）、`references/roles/`（在职/应届 × 国考/省考 4 张经验卡）。

**依赖**：纯 Markdown，无脚本。

---

### 2. `gwy-tutor`：考点精讲

**作用**：把一类题或一个模块讲成可复用的知识框架和方法体系，再配少量经典例题帮助理解。

**适合**：

- 总结言语、数量、判断、资料、常识、政治理论、科学推理、申论、公共基础知识。
- 梳理知识框架、比较题型、理解方法适用条件。
- 问“这个模块怎么学”“这类题怎么识别”“公式怎么用”“大作文怎么立意”。
- 需要 1 道代表性经典例题。

**不适合**：具体题目讲解、制定计划、判分、错题复盘、导出。

**输出**：单角色长回答（考什么 → 知识框架 → 核心方法 → 易错辨析 → 经典例题 → 复习建议）或多角色互补判断 + 总结。

**关键文件**：`references/routing.md`（科目路由）、`references/knowledge-map.md`（知识地图）、`references/exam-context.md`（国考/省考/事业单位与地区语境）、`references/roles/`（9 张学科老师卡）、`references/output-format.md`（题目与图示规范）。

**依赖**：纯 Markdown。图形题、几何题、资料图表使用 SVG/Canvas/Mermaid/Chart.js/Markmap 代码块绘制。

---

### 3. `gwy-explain`：题目精讲

**作用**：把用户提供的题目收敛成结构化题面，确认无误后，先总结知识点，再讲清解题步骤、选项辨析和易错点。

**适合**：

- 图片题、文字题、文件中的题目。
- 行测、申论、事业单位职测/综应、公共基础知识。
- 用户问“这道题为什么选 B”“讲讲这个材料题”“这道申论题怎么答”。

**不适合**：批量出题、制定计划、判分、导出。

**输出**：`QuestionArtifact`（题面、布局、置信度、完整度、未识别区域）+ 确认门控 + 五段讲解（考什么、解题步骤、选项辨析、易错点、同类题提醒）。

**关键文件**：`references/question-artifact.md`（题面契约与确认门控）、`references/subject-playbook.md`（分科目讲解手册，含综应和公基）。

**依赖**：纯 Markdown；图片题依赖宿主多模态识别能力。

---

### 4. `gwy-grade`：判分与批改

**作用**：客观题做确定性选项对比；主观题按内容、结构、语言、题型规范四个维度给分档、得分点、失分点和改进建议。

**适合**：

- 给出自己的选项和正确答案，想知道对错。
- 上传/粘贴申论小题、大作文、综应答案，想知道大概分数和失分点。
- 对比两版答案、找差距。
- 批量判客观题。

**不适合**：讲一道新题、制定计划、分析长期错题趋势、预测真实考试分数。

**输出**：客观题判分 JSON/结论；主观题档位 + 区间分 + 评分假设 + 得分点 + 失分点 + 改写示例。

**关键文件**：`scripts/grade.mjs`（客观题规范化对比）、`references/objective.md`（客观题规则）、`references/subjective.md`（分题型评分细则）、`references/feedback.md`（批改话术）。

**依赖**：Node.js 20+；脚本只用标准库。

---

### 5. `gwy-review`：复盘与错题管理

**作用**：把错题、套卷、模考和阶段数据转成可执行的改进项，管理本地错题本，按间隔重复安排复习。

**适合**：

- 整理错题本、查看今天该复习什么。
- 刚做完一套卷/模考，要分析分数结构、时间分配和取舍。
- 正确率上不去、同类题反复错、刷题没效果。
- 要制定日/周/月复盘节奏。

**不适合**：讲一道新题、判一篇申论、制定从零开始的长期计划、纯情绪宣泄。

**输出**：错因分类（知识盲区/方法不会/审题错误/计算失误/时间不够/蒙错/状态问题）+ 1–3 个改进动作 + 验证方式 + 错题本记录。

**关键文件**：`scripts/review.mjs`（错题本增删查改、到期复习、统计）、`references/error-book.md`（错题规范）、`references/mock-review.md`（套卷/模考复盘）、`references/review-cycle.md`（复盘周期与平台期）。

**依赖**：Node.js 20+；数据只写 `data/review/`。

---

### 6. `gwy-question-bank`：题库构建与每日刷题

**作用**：把用户提供的题目文件整理成本地题库；文件是讲义、教材或笔记时，按材料生成标注为自编的练习题；再按每天可用时间生成每日刷题计划，并跟踪正确率和错题回刷。

**适合**：

- 提供 TXT、Markdown、CSV、JSON、Word、PDF 或图片，要求整理成题库。
- 题目散、重复、模块混乱，需要切题、去重、分类。
- 只有讲义或笔记，要求按材料出练习题。
- 要按每天 30/60 分钟安排新题和复习。
- 要记录当天结果、查看正确率、让错题按 1、3、7、14、30 天回刷。

**不适合**：只讲一道题、系统讲知识点、批改申论、分析长期错题原因、把自编题当真题。

**输出**：本地题库（`data/question-bank/bank.json`）+ 每日计划（`plan.json`）+ 做题进度（`progress.json`）+ 7 天预览 + 每日结算。

**关键文件**：`scripts/bank.mjs`（切题、去重、排程、记录、回刷）、`references/import-format.md`（文件格式与转写）、`references/planning.md`（排程规则）、`references/data-schema.md`（数据结构）。

**依赖**：Node.js 20+；数据只写 `data/question-bank/`；PDF/Word/图片需要当前环境具备读取或 OCR 能力。

---

### 7. `gwy-material`：申论与面试素材

**作用**：按主题整理时政热点、政策表述、人物事例、数据案例、名言金句，并训练用户把素材用到申论和面试中。

**适合**：

- 申论大作文没素材、综合分析不会展开。
- 面试只会说套话、案例少。
- 要整理某个主题的素材卡、主题矩阵。
- 要给一道题配素材、做素材论证练习。

**不适合**：系统讲申论题型方法、批改整篇答案、制定计划、模拟面试。

**输出**：素材卡（主题、背景、事实、观点、适用题型、使用示例、注意事项）+ 主题矩阵 + 素材配题/论证/口述练习。

**关键文件**：`references/material-card.md`（素材卡模板）、`references/topic-bank.md`（12 个高频主题）、`references/usage.md`（申论/面试用法）、`references/sources.md`（来源与核实）。

**依赖**：纯 Markdown；时政内容需要联网核验或用户提供来源。

---

### 8. `gwy-interview`：面试训练

**作用**：帮用户判断面试形式、拆解答题结构、做模拟面试和点评，覆盖结构化面试、无领导小组讨论、结构化小组。

**适合**：

- 第一次进面，不知道从哪开始。
- 练综合分析、组织管理、人际沟通、应急应变、自我认知、言语表达、材料题。
- 要模拟面试、追问、压力测试。
- 答题卡壳、内容空泛、逻辑乱、超时。

**不适合**：学笔试知识点、批改申论、整理素材、预测面试题。

**输出**：审题要点 + 答题框架 + 口语化示范作答 + 模拟追问 + 五维点评（审题、内容、结构、表达、时间）+ 下一次训练动作。

**关键文件**：`references/question-types.md`（七大题型框架）、`references/mock-interview.md`（模拟流程与评分表）、`references/scoring.md`（表达与评分维度）、`references/leaderless.md`（无领导/结构化小组）。

**依赖**：纯 Markdown；需要宿主交互式提问能力做模拟面试。

---

### 9. `gwy-profile`：学习档案

**作用**：管理考试类型、地区、身份、考试日期、每日可投入时间、目标、学习计划，减少重复提问，让规划和复盘基于同一套约束。

**适合**：

- 第一次使用，创建档案。
- 查看/修改个人资料、目标、时间约束。
- 保存学习计划。
- 覆盖旧档案、重新开始。

**不适合**：只问知识点/题目、不需要读写档案、要求云端同步或保存敏感信息。

**输出**：本地 `data/users/<uuid>.json` 档案 + 名字索引；JSON 结果，代理转成简洁摘要。

**关键文件**：`scripts/profile.mjs`（check/create/load/stats/update/plan/overwrite/list）、`references/schema.md`（数据结构）。

**依赖**：Node.js 20+；数据只写 `data/`。

---

### 10. `gwy-export`：学习资料导出

**作用**：把学习内容保存为 Markdown，再转成带公式、图表、目录、答案折叠、涂鸦板的离线 HTML，需要时内联成单文件。

**适合**：

- 保存知识点总结、题目讲解、计划、复盘。
- 要网页、公式、流程图、数据图表、思维导图、折叠答案、涂鸦板。
- 要单文件、离线分享、长期归档。

**不适合**：PDF/Word/PPT、图片压缩、加密、直接编辑 HTML。

**输出**：

- Markdown：`output/<标题>-<时间戳>.md`。
- HTML：`output/<标题>-<时间戳>.html` + `<同名>-assets/` 资源目录。
- 单文件：`output/<标题>-<时间戳>-inlined.html`。

**关键文件**：`scripts/export-markdown.mjs`、`scripts/convert-md-to-html.mjs`、`scripts/inline-html.mjs`、`scripts/vendor/`（渲染器、内联器、离线运行时库）、`references/markdown.md`、`references/html.md`、`references/inline.md`、`references/syntax.md`。

**依赖**：Node.js 20+；渲染器与运行时库已打包，无需 `npm install`。

---

## 一般使用流程

### 最小可用组合

如果只想先开始，不需要一次装完：

```text
gwy-plan（先定目标和计划）
  → gwy-tutor（按计划学知识点）
  → gwy-explain（遇到不会的题就讲）
  → gwy-export（把笔记导出来复习）
```

### 完整学习闭环

#### 第 1 步：建立学习档案

告诉代理你的考试类型、地区、身份、考试日期、每天可投入时间、目标。代理会创建本地档案，后续需要时可以直接加载，不必每次从头说明。

```text
我是广东在职考生，准备省考，目标日期 2027 年 3 月，每天大概 1 小时，行测目标 70 分。
```

#### 第 2 步：学情诊断与规划

如果已经建立档案，先把档案中的考试类型、地区、身份、考试日期、每日时长和目标告诉代理；代理会基于这些约束做诊断。还没有档案时，代理会先问清基础、剩余时间、薄弱模块，再给诊断和四层计划。计划要能落到每天的具体动作。

```text
帮我看看现在的情况，排一个 3 个月计划。
```

#### 第 3 步：按计划学知识点

每个模块先要框架，再要方法和易错点，最后用 1 道经典例题验证。

```text
先梳理资料分析的公式体系，再给我一道代表性例题。
```

#### 第 4 步：导入题库，生成每日刷题计划

把题目文件交给代理，代理会切题、去重、识别模块和答案，生成题库，再按每天可用时间排新题与回刷。文件里已经有题目就直接整理；只有讲义或笔记时，代理会先出 3 道样题确认，再生成标注为自编的练习题。

```text
这是我整理的资料分析和判断推理题目，帮我做成题库，每天 40 分钟，排一个月。
```

#### 第 5 步：做题与讲题

遇到具体题，直接发文字或图片。题面不清晰时，代理会先让你确认，再讲解。

```text
这道题为什么选 B？（附题目图片）
```

#### 第 6 步：判分与批改

客观题对答案；申论、综应、大作文按四维评分，给得分点、失分点和改写示例。

```text
这是我写的申论大作文，帮我按考试标准批改一下。
```

#### 第 7 步：复盘与错题

把错题记录到本地错题本，按 1、3、7、14、30、60 天复习；套卷和模考按分数结构、时间分配、取舍复盘。

```text
帮我把这道错题记下来，按间隔复习安排。
分析一下这次模考，主要问题在哪。
```

#### 第 8 步：素材积累

按主题整理素材卡，每条素材有来源、观点、适用题型和使用示例；用“素材配题/论证/口述”验证会不会用。

```text
帮我整理基层治理主题的素材，每个角度给我一条能用的。
```

#### 第 9 步：面试训练

进面后按目标形式练审题、框架、口述和追问；无领导/结构化小组单独练互评和回应。

```text
帮我模拟一道结构化面试题，我答完你追问并点评。
```

#### 第 10 步：导出复习资料

把总结、讲解、计划导出为 Markdown；需要公式、图表、折叠答案时转 HTML；需要单文件分享时内联。

```text
把刚才的资料分析总结导出成 HTML，要能离线打开。
```

### 不同场景的推荐组合

| 场景 | 推荐流程 |
|---|---|
| 从零开始 | `gwy-profile` → `gwy-plan` → `gwy-tutor` → `gwy-export` |
| 自带题库 | `gwy-question-bank`（建库+每日计划）→ `gwy-explain`（不会的题）→ `gwy-review`（长期错题） |
| 日常刷题 | `gwy-question-bank` → `gwy-explain` → `gwy-grade` → `gwy-review` |
| 正确率平台期 | `gwy-review` → `gwy-tutor`（补方法）→ `gwy-explain`（验证） |
| 申论备考 | `gwy-tutor`（题型方法）→ `gwy-material`（素材）→ `gwy-grade`（批改）→ `gwy-review`（复盘） |
| 考前冲刺 | `gwy-review`（错题/模考）→ `gwy-plan`（调整节奏）→ `gwy-export`（资料归档） |
| 面试准备 | `gwy-profile`（考情）→ `gwy-interview`（模拟）→ `gwy-material`（素材）→ `gwy-review`（复盘） |

> 技能之间零交叉引用，代理不会自动调用另一个技能；你需要什么就触发什么，或按上表组合使用。

---

## 安装

### 用 `npx skills`（推荐）

```bash
# 安装全部技能到当前项目（交互选择技能与宿主）
npx skills add https://github.com/jiangqiang1996/ai-agent-gwy.git

# 只装一个技能，装到指定宿主
npx skills add https://github.com/jiangqiang1996/ai-agent-gwy.git --skill gwy-plan -a claude-code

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
  gwy-plan/
  gwy-tutor/
  gwy-explain/
  gwy-grade/
  gwy-review/
  gwy-question-bank/
  gwy-material/
  gwy-interview/
  gwy-profile/
  gwy-export/
```

每个技能目录内的 `references/`、`scripts/`、`tests/` 都是该技能的自包含资产。用户运行时**不需要**仓库根目录的 `tools/`、`package.json`、`.github/`。

### 从 1.x 升级

v2 重构了技能职责与目录名：

| 1.x | 2.x |
|---|---|
| `gwy-coach` | 拆分为 `gwy-plan`（诊断与规划）+ `gwy-tutor`（考点精讲） |
| `gwy-explain-question` | `gwy-explain` |
| `gwy-export-markdown`、`gwy-export-html`、`gwy-inline-html` | 合并为 `gwy-export` |
| 无 | 新增 `gwy-review`、`gwy-material`、`gwy-interview` |

2.1.0 新增 `gwy-question-bank`，用于从用户文件构建题库并排每日刷题计划；安装后不影响已有技能和数据。

升级前先移除旧技能目录，再安装新技能，避免旧触发词和新触发词同时存在。已有的本地学习档案会按新结构读取，缺少的字段自动补为未设置。

### 环境要求

| 技能 | 要求 |
|---|---|
| `gwy-plan`、`gwy-tutor`、`gwy-material`、`gwy-interview` | 纯 Markdown，无额外依赖 |
| `gwy-explain` | 纯 Markdown；图片题依赖宿主多模态识别能力 |
| `gwy-profile`、`gwy-grade`、`gwy-review` | Node.js 20+ |
| `gwy-question-bank` | Node.js 20+；数据只写 `data/question-bank/`；PDF/Word/图片需要当前环境具备读取或 OCR 能力 |
| `gwy-export` | Node.js 20+；渲染器与运行时库已随技能打包，无需 `npm install` |

---

## 卸载

```bash
# 卸载指定技能（交互确认）
npx skills remove gwy-plan

# 指定技能 + 跳过确认
npx skills remove -s gwy-plan -y

# 只从指定宿主移除
npx skills remove -s gwy-plan -a opencode -y

# 卸载全局安装的技能
npx skills remove -s gwy-plan -g -y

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
| 安装（指定技能 + 宿主） | `npx skills add <repo> --skill gwy-plan -a opencode` |
| 全局安装全部 | `npx skills add <repo> --skill '*' -g -a '*'` |
| 查看已安装 | `npx skills list` |
| 更新 | `npx skills update` |
| 更新指定技能 | `npx skills update gwy-plan` |
| 卸载 | `npx skills remove -s gwy-plan -y` |
| 临时用一次（不安装） | `npx skills use <repo>@gwy-plan` |

> 本仓库地址：`https://github.com/jiangqiang1996/ai-agent-gwy.git`
> 如果你使用 Gitee 镜像，把地址替换为对应仓库地址即可。

---

## 使用示例

### 学情诊断与计划

> 我是河南应届生，准备省考，每天 3 小时，行测现在 55 分左右，申论没系统学过，帮我排一个 4 个月计划。

代理会先确认地区特色题型、薄弱模块和目标岗位，再给诊断、阶段计划和每周任务。

### 知识点总结

> 帮我系统梳理判断推理的图形推理，先给知识框架，再给方法清单，最后来一道经典例题。

代理会加载行测总老师和判断推理老师，按“位置 → 样式 → 属性 → 数量 → 空间”整理规律，并用 SVG 画出题干和选项。

### 题目讲解

> 这道题选什么？帮我讲一下。（附题目图片）

代理先识别题面；如果图片不清晰或选项残缺，会先把识别结果发给你确认，确认后再讲知识点和解法。

### 申论批改

> 这是我写的 2024 省考申论大作文，帮我按考试标准批改，指出立意、分论点和语言的问题。

代理会给档位、区间分、得分点、失分点和一段改写示例。

### 错题复盘

```bash
# 记录一道错题
node skills/gwy-review/scripts/review.mjs add \
  --topic "资料分析" \
  --question "2024 国考副省级第 120 题：比重变化" \
  --correct "B" --mine "C" --reason "计算失误"

# 查看今天该复习什么
node skills/gwy-review/scripts/review.mjs due

# 查看统计
node skills/gwy-review/scripts/review.mjs stats
```

### 题库与每日刷题

```bash
# 1. 导入整理好的 Markdown 题库
node skills/gwy-question-bank/scripts/bank.mjs import \
  --file "data/question-bank/imports/2024-国考行测.md" \
  --subject "行测" --source "2024 国考"

# 2. 排 30 天计划，每天 45 分钟，资料分析加权
node skills/gwy-question-bank/scripts/bank.mjs plan \
  --days 30 --daily-minutes 45 --weak "资料分析"

# 3. 查看今天刷什么
node skills/gwy-question-bank/scripts/bank.mjs today

# 4. 记录一道客观题
node skills/gwy-question-bank/scripts/bank.mjs record --id "q_..." --answer "B"

# 5. 查看正确率和到期复习
node skills/gwy-question-bank/scripts/bank.mjs stats
```

### 学习档案

```bash
node skills/gwy-profile/scripts/profile.mjs check --name "张三"
node skills/gwy-profile/scripts/profile.mjs create --name "张三" \
  --exam shengkao --region 广东 --identity working \
  --target-date 2027-03-15 --daily-minutes 120 --goal "行测 70 分"
node skills/gwy-profile/scripts/profile.mjs stats --name "张三"
```

### 判题

```bash
node skills/gwy-grade/scripts/grade.mjs --type objective --correct "ABD" --user "a,b,d"
```

### 导出复习资料

```bash
# 1. 先导出 Markdown
node skills/gwy-export/scripts/export-markdown.mjs \
  --title "图形推理总结" --input output/.tmp/note.md

# 2. 再转 HTML（默认离线包）
node skills/gwy-export/scripts/convert-md-to-html.mjs \
  --input output/图形推理总结-2026-12-12-10-30-00Z.md

# 3. 需要单文件时内联
node skills/gwy-export/scripts/inline-html.mjs \
  --input output/图形推理总结-2026-12-12-10-30-00Z.html
```

### 素材积累

> 帮我整理基层治理主题的素材，按政策、案例、数据、观点各给我一条，标注来源，再示范怎么用进大作文分论点。

代理会生成素材卡，说明适用题型和使用位置，并提醒你核实时效和来源。

### 面试模拟

> 帮我模拟广东省考结构化面试，一道综合分析题，我答完你追问两个问题并点评。

代理会按审题、内容、结构、表达、时间五维点评，并给下一次训练动作。

---

## 项目结构

```text
.
├─ skills/                     # 用户真正需要的全部内容
│  ├─ gwy-plan/                # 学情诊断、目标定位、计划与调整
│  │  ├─ SKILL.md
│  │  └─ references/           # 诊断表、计划模板、调整规则、考试流程、资料选择、4 张经验卡
│  ├─ gwy-tutor/               # 考点精讲
│  │  ├─ SKILL.md
│  │  └─ references/           # 路由、知识地图、考试语境、输出规范、9 张角色卡
│  ├─ gwy-explain/             # 题目精讲
│  │  ├─ SKILL.md
│  │  └─ references/           # 题面契约、分科目讲解手册
│  ├─ gwy-grade/               # 判分与批改
│  │  ├─ SKILL.md
│  │  ├─ references/           # 客观题、主观题、批改话术
│  │  ├─ scripts/grade.mjs
│  │  └─ tests/
│  ├─ gwy-review/              # 复盘与错题管理
│  │  ├─ SKILL.md
│  │  ├─ references/           # 错题本、模考复盘、复盘周期
│  │  ├─ scripts/review.mjs
│  │  └─ tests/
│  ├─ gwy-question-bank/       # 题库构建与每日刷题
│  │  ├─ SKILL.md
│  │  ├─ references/           # 导入格式、排程规则、数据结构
│  │  ├─ scripts/bank.mjs
│  │  └─ tests/
│  ├─ gwy-material/            # 申论与面试素材
│  │  ├─ SKILL.md
│  │  └─ references/           # 素材卡、主题库、用法、来源
│  ├─ gwy-interview/           # 面试训练
│  │  ├─ SKILL.md
│  │  └─ references/           # 题型、模拟、评分、无领导
│  ├─ gwy-profile/             # 学习档案
│  │  ├─ SKILL.md
│  │  ├─ references/schema.md
│  │  ├─ scripts/profile.mjs
│  │  └─ tests/
│  └─ gwy-export/              # 学习资料导出
│     ├─ SKILL.md
│     ├─ references/           # Markdown、HTML、内联、扩展语法
│     ├─ scripts/              # 三个入口脚本 + vendor 渲染器/运行时
│     └─ tests/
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

`gwy-export` 的 `scripts/vendor/` 是构建产物，已提交到仓库，普通用户不需要安装依赖。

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
- scope：模块名，如 `plan` `tutor` `explain` `grade` `review` `export` `release`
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
git commit -s -m "fix(export): handle missing local image"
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

## 主项目：AI Agent Exam Skills（本项目进入过渡期）

> 仓库地址：[github.com/jiangqiang1996/ai-agent-exam](https://github.com/jiangqiang1996/ai-agent-exam)

**AI Agent Exam Skills** 是作者考试技能的主项目，已经包含本项目的公考/事业单位功能，并扩展到国企招聘、软考、法考、CPA、税务师、教师资格、建造师、执业医师/药师/护士、经济师、社工、CATTI、银行/国企招聘等考试。

覆盖范围包括：

- **公职招录**：国考、省考、选调生、事业单位联考/单招、军队文职
- **国企招聘**：国家电网、南方电网、烟草、铁路、石油石化、运营商、金融、建筑、军工等
- **计算机与软件**：软考（初级/中级/高级）、计算机等级、通信工程师、厂商认证
- **法律**：法考客观题/主观题、企业合规
- **财会金融**：CPA、税务师、会计职称、经济师、审计师、统计师、证券/基金/银行从业
- **教师教育**：教师资格笔试/面试、教师招聘、普通话
- **建筑工程**：一/二级建造师、造价、监理、消防、安全、建筑师、房地产估价、环评、咨询、测绘
- **医药卫生**：执业医师、执业药师、护士执业、卫生资格
- **管理社科**：社工、人力资源管理师、导游、专利代理师、出版专业
- **语言翻译**：CATTI 笔译/口译、翻译资格

它同样包含 10 个技能：学情诊断与规划（含选岗）、考点精讲、题目精讲、判分批改、复盘错题、题库与每日刷题、申论/综应/论文/面试素材、面试与实操训练、学习档案、资料导出。

```bash
# 安装全部技能（推荐新用户使用）
npx skills add https://github.com/jiangqiang1996/ai-agent-exam.git

# 只装一个技能
npx skills add https://github.com/jiangqiang1996/ai-agent-exam.git --skill exam-plan -a claude-code
```

**迁移建议**：

1. 新用户直接安装 AI Agent Exam Skills，不要再安装本项目。
2. 老用户可以保留本项目一段时间，但不要同时启用两套同类技能，以免代理误判触发词。
3. 迁移时先卸载本项目的 `gwy-*` 技能，再安装新项目的 `exam-*` 技能；两套项目的数据目录兼容，学习档案和错题本可按原有路径继续读取。
4. 本项目后续只做过渡期维护，新功能统一在新项目开发。

---

## 作者的另一款开源软件：墨灵 InkMind

> 仓库地址：[github.com/jiangqiang1996/InkMind](https://github.com/jiangqiang1996/InkMind)

如果你除了备考，还对写小说感兴趣，可以看看作者的另一款开源软件 **墨灵（InkMind）**。它是一款面向小说作者的 AI 辅助创作桌面应用，把灵感、世界观、角色、大纲、正文、检查修复、封面与发版串成一条完整的创作流程；作品以文件形式保存在本地，随时可以编辑、迁移和备份。

### 现在开始写小说，正是好时候

- **门槛被 AI 拉低了**：过去卡在文笔、结构和知识储备上的问题，现在可以由 AI 补位，你只需要负责创意和判断。
- **一个人也能完成一部作品**：从设定到成稿，重复性工作可以交给工具，个人作者也能稳定更新。
- **好故事一直缺**：短剧、漫剧、有声、影视改编都在找内容，小说是成本最低的故事源头。
- **创作本身就是积累**：写作训练表达、结构和共情能力，这些能力在备考、工作和自媒体里同样用得上。
- **先写，才会有作品**：工具再好，故事也得有人写。第一部不必完美，写出来最重要。

想动手的话，直接去仓库看看：[jiangqiang1996/InkMind](https://github.com/jiangqiang1996/InkMind)。

---

## 相关链接

- 代码仓库：[github.com/jiangqiang1996/ai-agent-gwy](https://github.com/jiangqiang1996/ai-agent-gwy)
- 全考试主项目（含公考/事业单位/国企）：[github.com/jiangqiang1996/ai-agent-exam](https://github.com/jiangqiang1996/ai-agent-exam)
- 墨灵 InkMind（AI 辅助小说创作）：[github.com/jiangqiang1996/InkMind](https://github.com/jiangqiang1996/InkMind)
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
