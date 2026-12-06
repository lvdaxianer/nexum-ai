# Design

## Context

PostgreSQL Persistence 当前通过 `atomicDeletePostgresSession` 在一个事务中依次删除记录、Session binding、子代理、事件和 Session 根记录。Session 根记录被其他写事务占用时，删除会等待数据库锁；通用查询/事务超时只能限制较长的操作边界，不能把锁等待快速转换成用户可恢复的失败状态。详见 `proposal.md` 与对应 Spec Delta。

## Goals / Non-Goals

**Goals:**

- 让 PostgreSQL 删除事务在锁竞争下有明确且有限的等待边界。
- 统一删除顺序，减少删除事务和运行中写入事务之间的锁顺序冲突。
- 保持 Session 删除的原子性、级联清理范围、公开路由和成功响应不变。
- 保证前端收到失败响应后恢复可操作状态。

**Non-Goals:**

- 不引入异步删除队列、软删除或新的公开 API。
- 不删除工作目录，不改动其他 Session 的数据。
- 不调整 PostgreSQL schema 版本或迁移现有数据。

## Decisions

### 1. 在事务内使用 PostgreSQL `set_config` 设置本地锁等待上限

推荐在删除事务开始处调用 `set_config('lock_timeout', '固定毫秒数ms', true)`。这样只影响当前事务，锁等待超过边界会让事务失败并回滚；固定值在代码中集中定义，避免受外部输入影响。

备选方案是只依赖连接级 `statement_timeout`，但它会把锁等待和慢查询混在一起，且默认边界更长，不能快速恢复 UI。另一个备选方案是异步删除任务，但会改变当前同步 DELETE 契约和页面状态模型，超出本次修复范围。

### 2. 先删除 Session 根记录，再清理无外键记录

在同一事务内先删除 `nexum_session` 根记录，利用现有 `ON DELETE CASCADE` 清理消息、交互、执行、事件、事件序号、Session Skill/Tool binding 和子代理；随后按 Session 标识清理没有外键约束的 `nexum_record`。这减少逐表删除的往返和锁获取顺序差异，并在任意步骤失败时整体回滚。

备选方案是保留逐表删除并只增加锁超时。它改动更小，但仍保留多个锁获取点和潜在的锁顺序冲突，因此不作为最终方案。

### 3. 前端沿用现有请求生命周期并确保错误路径复位

删除按钮和确认框继续在请求期间显示 busy 状态；只有成功响应后才移除列表项和切换 Session。异常路径统一清除 busy 状态、保留 Session，并展示 caller-safe 错误。由于后端新增有限锁等待，正常网络路径会在有限时间内进入现有 catch 分支，不新增全局 fetch 超时或后台任务。

### 4. 删除前复核持久化执行声明

Session Service 在确认 Session 不是 `running` 后，继续读取执行声明并拒绝仍有 `running` claim 的删除请求。这样可以覆盖 Session 状态与执行记录短暂不一致的窗口，避免删除事务与后台执行写入互相等待；已完成、失败、取消和恢复终态的 claim 不阻止删除。

备选方案是只相信 Session 状态，但它无法防护进程恢复或终态写入交错时的陈旧状态；把 claim 检查放进数据库删除 SQL 又会让 Core 生命周期规则泄漏到适配器，因此采用 Service 边界复核。

## Risks / Trade-offs

- [锁等待仍可能导致短暂等待] → 使用事务级锁等待上限，并保留现有整体事务/查询超时。
- [删除根记录依赖正确的外键级联] → 在 PostgreSQL schema 与回归测试中验证所有关联表均声明 `ON DELETE CASCADE`。
- [`nexum_record` 仍需扫描 JSONB payload] → 保留现有 Session 范围清理语义；本次不改变通用记录 schema，避免扩大迁移范围。
- [数据库失败会返回通用删除失败] → 继续使用现有 caller-safe 错误映射，服务端日志保留内部诊断上下文。

## Migration Plan

无需数据库迁移。部署新服务后，删除事务自动使用新的锁等待边界；若出现异常，可回滚应用版本，不涉及 schema 回滚。

## Open Questions

无。
