# 父子 Session 级联删除设计

## 背景

演示工作台使用 PostgreSQL 持久化 Session。父 Session 创建的子代理也会创建独立的 `nexum_session` 记录。现有删除事务删除父记录和部分关联数据，但没有删除子 Session 自身，因此浏览器刷新后列表会重新读出这些子 Session。

## 决策

删除父 Session 时，将父 Session 与其所有后代 Session 作为一个删除单元，在一个 PostgreSQL 事务中完成。任何目标 Session 正在运行或拥有活动执行声明时，整个删除失败并回滚。工作目录和全局配置不属于 Nexum Session 元数据，不删除。

## 验收标准

1. 删除已结束父 Session 后，父 Session 和子 Session 均不出现在 `GET /api/nexum/session` 返回中。
2. 删除范围内存在运行中 Session 时，返回稳定运行冲突，父子树记录均保留。
3. 无关 Session、工作目录和全局模型配置不受影响。
4. 事务失败时没有部分删除。

## 验证

使用真实 PostgreSQL persistence 测试删除和回滚边界，并运行受影响包的类型检查、根目录检查和差异审计。
