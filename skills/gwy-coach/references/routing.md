# 科目与角色路由

## 科目关键词

| 关键词 | 角色卡 |
|---|---|
| 言语、逻辑填空、片段阅读、语句表达、语句排序、接语选择 | `references/roles/yanyu.md` |
| 数量、数学运算、行程、工程、排列组合、概率、利润、几何、容斥 | `references/roles/shuliang.md` |
| 判断、图形推理、定义判断、类比推理、逻辑判断、加强削弱 | `references/roles/panduan.md` |
| 资料、速算、增长率、比重、平均数、倍数、图表 | `references/roles/ziliao.md` |
| 常识、法律、宪法、民法、刑法、经济、科技、人文、地理、公文 | `references/roles/changshi.md` |
| 政治、理论、时政、党史、新思想、马原 | `references/roles/zhengzhi.md` |
| 科学推理、物理、化学、生物、广东科学推理 | `references/roles/kexue.md` |
| 申论、归纳概括、综合分析、提出对策、贯彻执行、大作文、申发论述 | `references/roles/shenlun.md` |
| 行测（笼统）、备考顺序、时间分配、跨模块 | `references/roles/xingce-general.md` |

无法判断时先加载 `xingce-general.md`，在回答中给出一个通用框架，并追问一句更具体的模块。

## 状元路由

| 条件 | 角色卡 |
|---|---|
| 国考 + 在职 | `references/roles/guokao-working.md` |
| 国考 + 应届 | `references/roles/guokao-campus.md` |
| 省考 + 在职 | `references/roles/shengkao-working.md` |
| 省考 + 应届 | `references/roles/shengkao-campus.md` |

规则：

1. 身份未设置时不要猜状元身份；默认走老师路径。
2. 考试类型不足以区分国考/省考时，不要猜；先走老师回答，必要时再追问。
3. 同时备考多个考试时，按当前问题的主语境择一；只有用户明确要求比较时才同时使用两张状元卡。
4. 省考有地区时，在角色发言中自然体现该地区语境；没有地区时使用泛省考语境，不要伪造省份。
5. 事业单位本轮不单独映射状元卡；默认走老师路径。

## 考试上下文注入

使用角色卡时，在内部提示中带上：

```
考试类型：国考 / 省考 / 事业单位 / 未设置
地区：广东 / 未设置
身份：在职 / 应届 / 未设置
```

即使字段缺失，也要明确写“未设置”，不要让角色卡自行编造。
