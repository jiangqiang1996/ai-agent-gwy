# 档案数据结构

## 文件布局

```text
data/
  users/
    5f0c2f4a-...json
  system/
    identity-index.json
```

## 用户档案

```json
{
  "schemaVersion": 2,
  "profileVersion": 2,
  "id": "5f0c2f4a-...",
  "name": "张三",
  "createdAt": "2026-01-01T08:00:00.000Z",
  "identity": "working",
  "examTypes": ["guokao", "shengkao"],
  "region": "广东",
  "targetDate": "2027-03-15",
  "dailyMinutes": 120,
  "goal": "省考行测 70 分，申论 65 分",
  "studyPlan": {
    "content": "第一阶段：……",
    "createdAt": "2026-01-02T08:00:00.000Z"
  }
}
```

## 字段说明

| 字段 | 类型 | 说明 |
|---|---|---|
| `schemaVersion` | number | 当前为 2 |
| `profileVersion` | number | 每次更新递增 |
| `id` | string | UUID，文件名来源 |
| `name` | string | 显示名，唯一 |
| `createdAt` | string | ISO 时间 |
| `identity` | `working` / `campus` / `fulltime` / `other` / `null` | 在职 / 应届 / 全职备考 / 其他 / 未设置 |
| `examTypes` | string[] | `guokao` / `shengkao` / `shiyedanwei` |
| `region` | string / `null` | 省级行政区名称；带“省/市/自治区”后缀会自动归一 |
| `targetDate` | string / `null` | 目标考试日期，`YYYY-MM-DD` |
| `dailyMinutes` | number / `null` | 每日可投入分钟数，15–720 |
| `goal` | string / `null` | 目标分数、岗位或一句话目标，最多 200 字 |
| `studyPlan` | object / `null` | 学习计划，最多 5000 字 |

## 名字索引

```json
{
  "张三": {
    "displayName": "张三",
    "state": "claimed",
    "profileId": "5f0c2f4a-...",
    "reason": null,
    "updatedAt": "2026-01-01T08:00:00.000Z"
  }
}
```

`state`：

- `claimed`：名字已被占用。
- `released`：名字已释放，可重新使用。
- `blocked`：名字需要人工修复，禁止直接创建或覆盖。

## 兼容旧档案

脚本会尽量补齐旧字段：

- 缺少 `id` → 使用文件名，或自动生成 UUID。
- 缺少 `examTypes` → 空数组。
- 缺少 `region` → `null`。
- 缺少 `targetDate` → `null`。
- 缺少 `dailyMinutes` → `null`。
- 缺少 `goal` → `null`。
- 缺少 `studyPlan` → `null`。
- 旧档案中的中文身份（在职 / 应届 / 全职 / 全职备考 / 其他）会自动映射到 `working` / `campus` / `fulltime` / `other`。
- `schemaVersion` 为 1 的旧档案会按当前结构读取，保存时写为 2。
- 学习计划超过 5000 字时，写入会截断并在命令输出中返回 `truncated: true`。

以下情况会标记为 blocked 或 invalid，不会直接写回：

- JSON 无法解析。
- 缺少 `name` 或 `createdAt`。
- 考试类型、地区、身份、日期、每日时长、目标取值非法。
- 名字或 id 重复。

## 数据边界

- 档案只保存“相对稳定”的信息：身份、考试目标、地区、时间约束、目标、学习计划。
- 错题、模考、正确率等过程数据不写入档案，避免档案膨胀。
- 不保存密码、身份证号、准考证号、手机号等敏感信息。
- 所有写入采用临时文件 + 重命名，避免中断导致文件损坏。
