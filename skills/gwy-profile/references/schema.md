# 档案数据结构

## 文件布局

```
data/
  users/
    5f0c2f4a-...json
  system/
    identity-index.json
```

## 用户档案

```json
{
  "schemaVersion": 1,
  "profileVersion": 2,
  "id": "5f0c2f4a-...",
  "name": "张三",
  "createdAt": "2026-01-01T08:00:00.000Z",
  "identity": "working",
  "examTypes": ["guokao", "shengkao"],
  "region": "广东",
  "studyPlan": {
    "content": "第一阶段：……",
    "createdAt": "2026-01-02T08:00:00.000Z"
  }
}
```

## 字段说明

| 字段 | 类型 | 说明 |
|---|---|---|
| `schemaVersion` | number | 当前为 1 |
| `profileVersion` | number | 每次更新递增 |
| `id` | string | UUID，文件名来源 |
| `name` | string | 显示名，唯一 |
| `createdAt` | string | ISO 时间 |
| `identity` | `working` / `campus` / `null` | 在职 / 应届 / 未设置 |
| `examTypes` | string[] | `guokao` / `shengkao` / `shiyedanwei` |
| `region` | string / `null` | 省级行政区名称 |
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

- 缺少 `id` → 自动生成 UUID。
- 缺少 `examTypes` → 空数组。
- 缺少 `region` → `null`。
- 缺少 `studyPlan` → `null`。

以下情况会标记为 blocked 或 invalid，不会直接写回：

- JSON 无法解析。
- 缺少 `name` 或 `createdAt`。
- 考试类型、地区、身份取值非法。
- 名字或 id 重复。
