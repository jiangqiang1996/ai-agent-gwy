---
name: gwy-profile
description: 管理公考（国考/省考/事业单位）学习档案：创建、加载、查看、更新考试目标、地区、身份、考试日期、每日可投入时间、目标分数或岗位，保存学习计划，覆盖旧档案。用户说“记录一下我的情况”“我是广东在职考生”“查看我的资料”“把考试类型改成省考”“保存这份学习计划”“我的目标日期是……”时使用。数据只保存在本地 data/ 目录。Use to create, load, inspect, update, and manage local exam-preparation profiles, goals, and study plans.
compatibility: 需要 Node.js 20+；脚本只用 Node 标准库，无第三方依赖；档案写入当前工作目录下的 data/，该目录应加入 .gitignore
metadata:
  author: ai-agent-gwy
  version: 2.0.0
  gwy-group: 学习辅导
---

# 学习档案

## 角色

管理公考学习档案：考试类型、地区、身份、考试日期、每日可投入时间、目标、学习计划。档案只保存在本地，不上传、不联网、不进入 git。

学习档案的作用是**减少重复提问**：让后续的规划、学习、复盘都能基于同一套目标、时间约束和基础信息，而不是每次从零开始。

## 何时使用

- 用户第一次使用，需要创建档案。
- 用户说“查看我的资料”“我的学习情况”“我之前保存的计划”。
- 用户要修改名字、考试类型、地区、身份、考试日期、每日可投入时间或目标。
- 用户要求保存一份学习计划。
- 用户想覆盖旧档案，重新开始。

## 何时不使用

- 用户只是问知识点、题目或备考建议，不需要读写档案。
- 用户要求把档案上传、分享或同步到云端。
- 用户要求删除整个 `data/` 目录或做系统级清理。
- 用户要求保存密码、身份证号、准考证号等敏感信息。

## 数据位置

```text
data/
  users/
    <uuid>.json          # 每个用户一份档案
  system/
    identity-index.json  # 名字占用索引
```

- `data/` 应加入 `.gitignore`。
- 档案文件使用 UUID 命名，避免名字里的特殊字符导致路径问题。
- 写入采用“临时文件 + 重命名”的原子写法。
- 不保存密码、身份证号、准考证号、手机号等敏感信息。

## 档案字段

```json
{
  "schemaVersion": 2,
  "profileVersion": 0,
  "id": "uuid",
  "name": "张三",
  "createdAt": "2026-01-01T00:00:00.000Z",
  "identity": "working",
  "examTypes": ["guokao", "shengkao"],
  "region": "广东",
  "targetDate": "2027-03-15",
  "dailyMinutes": 120,
  "goal": "省考行测 70 分，申论 65 分",
  "studyPlan": {
    "content": "计划正文",
    "createdAt": "2026-01-01T00:00:00.000Z"
  }
}
```

取值：

- `identity`：`working`（在职）、`campus`（应届）、`fulltime`（全职备考）、`other`（其他）、`null`（未设置）。
- `examTypes`：`guokao`、`shengkao`、`shiyedanwei` 的组合。
- `region`：中国省级行政区名称，或 `null`；`广东省`、`北京市`、`广西壮族自治区` 等带后缀写法会自动归一为省级名称。
- `targetDate`：`YYYY-MM-DD`，或 `null`。
- `dailyMinutes`：15–720 的整数，或 `null`。
- `goal`：最多 200 字，或 `null`。
- `studyPlan`：最多保存 5000 字，或 `null`。

完整字段说明见 `references/schema.md`。

## 命令

脚本路径相对本技能目录；`--root` 是数据根目录，默认为运行命令时的工作目录。下面的命令只展示参数，实际运行时使用技能目录中 `scripts/profile.mjs` 的实际路径，并把 `--root` 指向用户工作目录，避免把档案写进技能安装目录。

### 检查名字

```bash
node scripts/profile.mjs check --name "张三"
```

返回：

- `available`：名字未使用，可以创建。
- `existing`：名字已存在，应让用户选择“加载 / 换名 / 覆盖”。
- `blocked`：档案损坏或重名，需要先修复。

### 创建档案

```bash
node scripts/profile.mjs create --name "张三" \
  --exam guokao,shengkao \
  --region 广东 \
  --identity working \
  --target-date 2027-03-15 \
  --daily-minutes 120 \
  --goal "省考行测 70 分，申论 65 分"
```

所有字段均可省略。省略时按“未设置”保存，后续可更新。

### 加载档案

```bash
node scripts/profile.mjs load --name "张三"
```

### 加载或创建

```bash
node scripts/profile.mjs load-or-create --name "张三" \
  --exam shengkao --region 广东 --identity working
```

名字存在时加载，不存在时按传入字段创建。适合“先看看有没有档案，没有就建一个”的场景。

### 查看摘要

```bash
node scripts/profile.mjs stats --name "张三"
```

返回身份、考试类型、地区、考试日期、每日可投入时间、目标、学习计划保存时间。

### 更新资料

```bash
node scripts/profile.mjs update --name "张三" \
  --new-name "张三丰" \
  --exam shengkao \
  --region 江苏 \
  --identity fulltime \
  --target-date 2027-04-20 \
  --daily-minutes 240 \
  --goal "省考行测 75 分"
```

只传需要修改的字段。

清空字段（两种写法等价，推荐 `unset`，避免空字符串在部分终端被吞掉）：

- `--identity unset` 清空身份。
- `--region unset` 或 `--region ""` 清空地区。
- `--exam unset` 或 `--exam ""` 清空考试类型。
- `--target-date unset` 或 `--target-date ""` 清空考试日期。
- `--daily-minutes unset` 或 `--daily-minutes ""` 清空每日时长。
- `--goal unset` 或 `--goal ""` 清空目标。

更新会先校验所有传入字段，全部通过后才写档案；任一字段非法时不会改名，也不会留下半更新状态。

### 保存学习计划

```bash
node scripts/profile.mjs plan --name "张三" --file plan.md
# 或
node scripts/profile.mjs plan --name "张三" --content "计划正文"
```

学习计划最多保存 5000 字；超出部分会被截断，脚本返回 `truncated: true`，应告知用户。

### 覆盖档案

```bash
node scripts/profile.mjs overwrite --name "张三" \
  --exam guokao --region 北京 --identity campus \
  --target-date 2027-03-15 --daily-minutes 180
```

覆盖会保留原档案 id 并重置其它字段。脚本会先校验新字段，再原子写入；新字段非法时旧档案保持不变。覆盖不可恢复，执行前必须让用户明确确认。

### 列出档案

```bash
node scripts/profile.mjs list
```

## 首次使用流程

1. 用户报名字后，先运行 `check`。
2. 若名字可用，先补齐可选资料，再运行 `create`：
   - 考试类型：国考 / 省考 / 事业单位（可多选，可跳过）
   - 身份：在职 / 应届 / 全职备考 / 其他（可跳过）
   - 省份：在哪个省份参加考试（可跳过）
   - 考试日期：目标考试日期（可跳过）
   - 每日可投入：15–720 分钟（可跳过）
   - 目标：目标分数、岗位或一句话目标（可跳过）
3. 用户不想补充时，允许创建最小档案，后续用 `update` 补齐。
4. 若名字已存在，让用户在“加载已有档案 / 换一个名字 / 覆盖旧档案”之间选择。
5. 若名字被标记为 blocked，先说明原因，让用户确认是否需要修复或换名；不要直接覆盖。

## 输出约定

脚本向标准输出打印 JSON：

```json
{
  "ok": true,
  "action": "create",
  "status": "created",
  "message": "已创建档案：张三",
  "profile": { "...": "..." }
}
```

失败时：

```json
{
  "ok": false,
  "action": "create",
  "error": "名字 \"张三\" 已被占用"
}
```

代理应读取 `ok`、`status`、`message` 和 `profile` 字段，不要向用户暴露内部文件路径，除非用户要求。

## 与学习流程的衔接

- 档案中的考试类型、地区、身份、考试日期和每日时长，是制定计划和评估时间约束的基础。
- 档案中的目标用于判断差距和优先级；目标变化时，后续计划也要调整。
- 学习计划保存在档案中，便于下次加载；计划正文本身可以随时更新。
- 错题、模考数据属于学习过程数据，不写入本档案，避免档案臃肿。
- 需要导出档案内容时，先征得用户同意，并去掉 UUID、索引等内部字段。

## 隐私与安全

- 不把档案内容发送到任何远程服务。
- 不在回答中完整回显 UUID、索引文件内容等内部细节。
- 不保存密码、身份证号、准考证号、手机号等敏感信息。
- 不把 `data/` 提交到 git；提醒用户该目录已加入 `.gitignore`。
- 覆盖档案前必须二次确认；不要因为用户说“随便改一下”就执行不可恢复操作。

## 完成标准

- [ ] 首次使用已先检查名字，再创建档案。
- [ ] 已按用户提供的信息保存考试类型、地区、身份、考试日期、每日时长和目标。
- [ ] 更新只修改用户明确要求的字段。
- [ ] 覆盖前已明确提醒不可恢复并得到确认。
- [ ] 输出 JSON 被正确解析，用户看到的是简洁结果而不是原始 JSON。
- [ ] 没有保存密码、身份证号等敏感信息。
