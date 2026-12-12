---
name: gwy-profile
description: 管理公考学习档案：创建、加载、查看、更新用户资料，保存学习计划，覆盖旧档案。用户说“记录一下我的情况”“我是广东在职考生”“查看我的资料”“把考试类型改成省考”“保存这份学习计划”时使用。数据只保存在本地 data/ 目录。Use to create, load, inspect, update, and back up local exam-preparation profiles and study plans.
compatibility: 需要 Node.js 20+；脚本只用 Node 标准库，无第三方依赖；档案写入当前工作目录下的 data/，该目录应加入 .gitignore
metadata:
  author: ai-agent-gwy
  version: 1.0.0
  gwy-group: 学习辅导
---

# 学习档案

## 角色

管理公考学习档案：考试类型、地区、身份、学习计划。档案只保存在本地，不上传、不联网、不进入 git。

## 何时使用

- 用户第一次使用，需要创建档案。
- 用户说“查看我的资料”“我的学习情况”“我之前保存的计划”。
- 用户要修改名字、考试类型、地区或身份。
- 用户要求保存一份学习计划。
- 用户想覆盖旧档案，重新开始。

## 何时不使用

- 用户只是问知识点、题目或备考建议，不需要读写档案。
- 用户要求把档案上传、分享或同步到云端。
- 用户要求删除整个 `data/` 目录或做系统级清理。

## 数据位置

```
data/
  users/
    <uuid>.json          # 每个用户一份档案
  system/
    identity-index.json  # 名字占用索引
```

- `data/` 应加入 `.gitignore`。
- 档案文件使用 UUID 命名，避免名字里的特殊字符导致路径问题。
- 写入采用“临时文件 + 重命名”的原子写法。

## 档案字段

```json
{
  "schemaVersion": 1,
  "profileVersion": 0,
  "id": "uuid",
  "name": "张三",
  "createdAt": "2026-01-01T00:00:00.000Z",
  "identity": "working",
  "examTypes": ["guokao", "shengkao"],
  "region": "广东",
  "studyPlan": {
    "content": "计划正文",
    "createdAt": "2026-01-01T00:00:00.000Z"
  }
}
```

取值：

- `identity`：`working`（在职）、`campus`（应届）、`null`（未设置）。
- `examTypes`：`guokao`、`shengkao`、`shiyedanwei` 的组合。
- `region`：中国省级行政区名称，或 `null`。
- `studyPlan`：最多保存 5000 字，或 `null`。

## 命令

所有命令都在技能目录下运行；`<root>` 默认为当前工作目录，可用 `--root` 指定。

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
  --identity working
```

`--exam`、`--region`、`--identity` 均可省略。省略时按“未设置”保存，后续可更新。

### 加载档案

```bash
node scripts/profile.mjs load --name "张三"
```

### 查看摘要

```bash
node scripts/profile.mjs stats --name "张三"
```

返回身份、考试类型、地区、学习计划保存时间。

### 更新资料

```bash
node scripts/profile.mjs update --name "张三" \
  --new-name "张三丰" \
  --exam shengkao \
  --region 江苏 \
  --identity campus
```

只传需要修改的字段。`--identity unset` 表示清空身份；`--region ""` 表示清空地区；`--exam ""` 表示清空考试类型。

### 保存学习计划

```bash
node scripts/profile.mjs plan --name "张三" --file plan.md
# 或
node scripts/profile.mjs plan --name "张三" --content "计划正文"
```

### 覆盖档案

```bash
node scripts/profile.mjs overwrite --name "张三" \
  --exam guokao --region 北京 --identity campus
```

覆盖不可恢复，执行前必须让用户明确确认。

### 列出档案

```bash
node scripts/profile.mjs list
```

## 首次使用流程

1. 用户报名字后，先运行 `check`。
2. 若名字可用，先补齐可选资料，再运行 `create`：
   - 考试类型：国考 / 省考 / 事业单位（可多选，可跳过）
   - 身份：在职 / 应届（可跳过）
   - 省份：在哪个省份参加考试（可跳过）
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

## 隐私与安全

- 不把档案内容发送到任何远程服务。
- 不在回答中完整回显 UUID、索引文件内容等内部细节。
- 不把 `data/` 提交到 git；提醒用户该目录已加入 `.gitignore`。
- 覆盖档案前必须二次确认；不要因为用户说“随便改一下”就执行不可恢复操作。

## 完成标准

- [ ] 首次使用已先检查名字，再创建档案。
- [ ] 已按用户提供的信息保存考试类型、地区、身份。
- [ ] 更新只修改用户明确要求的字段。
- [ ] 覆盖前已明确提醒不可恢复并得到确认。
- [ ] 输出 JSON 被正确解析，用户看到的是简洁结果而不是原始 JSON。
