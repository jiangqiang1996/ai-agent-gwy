# QuestionArtifact 契约

## 最小字段

```json
{
  "content": "结构化题面文本",
  "layoutType": "text | table-heavy | mixed",
  "confidence": "high | medium | low",
  "completeness": "complete | partial | insufficient",
  "unresolvedRegions": ["无法可靠识别的区域说明"]
}
```

## 字段判定

### confidence

- `high`：题面清晰、选项完整、没有歧义。
- `medium`：大部分可读，但个别词句/数字/选项不确定。
- `low`：题面模糊、缺行、关键信息无法辨认。

### completeness

- `complete`：题干、选项、问题、必要材料齐全。
- `partial`：缺少部分内容，但可能可以讲解。
- `insufficient`：缺少题干、问题或关键条件，无法讲解。

### layoutType

- `text`：纯文字题。
- `table-heavy`：资料分析、表格题。
- `mixed`：图文混排、图形推理、几何题。

## 确认门控触发条件

只要满足任一条，就必须先确认：

- `confidence !== "high"`
- `completeness !== "complete"`

## 确认话术

```
我识别到的题目内容如下，请确认是否有误或信息不完整：

[content 全文]

请确认、补充或纠正。
```

## 处理结果

| 用户回复 | 后续动作 |
|---|---|
| 确认无误 | 以当前 artifact 进入讲解 |
| 补充/纠正 | 更新 content、confidence、completeness 后重新判断 |
| 无法补充 | 根据剩余信息决定能否讲解；不能则明确停止 |

## 多题文件

- 先拆分，再逐题构建 artifact。
- 拆分边界模糊时先问用户，不要自行猜测。
- 逐题确认、逐题讲解，并提示进度。
