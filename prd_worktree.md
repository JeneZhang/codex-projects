# Worktree Task — 面向 Agent 并行开发的 Git 原生任务环境

> 所属 Epic: [WorkBuddy M1](../README.md) | 模块: 工作区

## 背景

用户使用 CodeBuddy Agent 时，常常需要同时推进多个独立任务（feature、bugfix、实验性方案等）。当前所有 Agent 共享同一个 Project Workspace，文件系统层面的互相污染是主要痛点：一个 Agent 的改动会干扰另一个 Agent 的工作上下文。

Worktree Task 利用 Git worktree 的原生能力，为每个并行 Agent 提供完全隔离的工作目录，同时保持与主仓库的分支和对象共享。

## 概述

Worktree Task 为单个 Agent 提供隔离的开发上下文。底层由一个产品管理的 Git worktree 提供支撑；用户自己的 Project Workspace 仍然是主仓库工作树，不受影响。

- **Project Workspace**：用户的项目文件夹，也是主 Git 工作树。
- **普通任务**：在 Project Workspace 当前工作目录中直接发起的 Agent 任务，**不创建 worktree**，与用户共享同一工作树。
- **Worktree Task**：可选能力，为隔离并行工作创建独立 worktree 的任务，与 Project Workspace 文件系统层面互不干扰。

用户在 Project Workspace 中**同时具备两类任务入口**，按是否需要隔离自行选择。

## 目标

1. 支持用户同时运行多个 Agent，避免文件系统层面的互相污染。
2. 让任务与分支之间的关系足够清晰，便于用户理解。
3. 保持 Git 原生语义，使熟悉 Git 的用户能够推断系统真实行为。
4. 让任务创建比直接操作 Git worktree 更简单。

## V1 非目标

- 不支持非 Git 项目。
- 不支持跨多个仓库的 worktree task。
- 不支持基于任意 commit（detached HEAD）创建。
- 不支持从已有 Worktree Task fork 新 Task（后续版本扩展）。
- 不支持在 Task 内切换分支（V1 一个 Task 锁定一个分支，后续版本扩展）。
- 不涵盖远端发布、PR、Sync from base 等后续 Git 操作（后续版本扩展）。

## 术语定义

| 术语 | 定义 |
|------|------|
| **Project Workspace** | 用户当前打开的项目文件夹。主 Git 仓库的工作树，可直接被用户或主 Agent 使用。 |
| **普通任务** | 在 Project Workspace 当前工作目录中直接发起的 Agent 任务，不创建 worktree，与用户和其他普通任务共享同一工作树。 |
| **Worktree Task** | 从 Project Workspace 派生的产品级任务环境，创建独立 worktree 用于隔离并行工作。 |
| **Agent Session** | 运行在某个 Worktree Task 或直接运行在 Project Workspace 中的 Agent 会话。 |
| **Base Branch** | （内部概念，不暴露给用户）创建 Worktree Task 时所基于的分支，默认为 origin 的默认分支（通常是 `origin/main`）。 |
| **Branch Context** | Worktree Task 当前检出的 Git 分支。V1 以分支为中心，不使用 detached HEAD。 |

## 核心用户场景

| # | 场景 | 用户选择 |
|---|------|----------|
| S1 | 用户处于项目初期 / 0-1 研发阶段，或希望让 Agent 在当前工作目录中直接处理一个轻量任务（小修改、单点查询等），不介意与自己的工作共享文件系统。 | 在 Project Workspace 中**新建普通任务** |
| S2 | 用户希望让 Agent 处理一个独立任务（feature/bugfix/实验性方案），不污染当前工作目录，也不被自己其他 Agent 的改动干扰。 | 在 Project Workspace 中**新建 Worktree Task** |
| S3 | 用户希望多个 Agent 并行处理不同 feature 或 bug，彼此互不干扰。 | 创建多个 Worktree Task |

**两类任务对照**：

| 维度 | 普通任务 | Worktree Task |
|------|----------|---------------|
| 工作目录 | 与 Project Workspace 共享 | 独立 worktree 目录 |
| 分支 | 跟随 Project Workspace 当前分支 | 自动新建独立分支并锁定 |
| 隔离性 | 与用户和其他普通任务共享文件系统，存在互相污染风险 | 文件系统层面完全隔离 |
| 创建耗时 | 即时 | 数十秒到一分钟（取决于项目大小） |
| 适用场景 | 项目初期 / 0-1 研发阶段、轻量改动、单点查询、不需要并行 | 项目进入并行迭代阶段、需要多 Agent 同时工作、需要隔离试验性方案 |

## 用户流程

### 从 Project Workspace 创建 Worktree Task

```mermaid
flowchart TD
    A[用户在 Project Workspace] --> B[发起新建任务: 输入 Prompt]
    B --> B1[系统根据 Prompt 自动生成 Task 名称]
    B1 --> H[Task 进入 Creating 状态]
    H --> H1[UI 展示创建进度]
    H1 --> H2{创建结果}
    H2 -->|成功| I[基于 origin/main HEAD 创建 worktree + 自动新建任务分支]
    H2 -->|失败| Failed[Task 进入 Failed 状态]

    I --> J[Task 进入 Ready 状态]
    J --> K[Agent 自动启动并执行用户输入的 Prompt]
    K --> L[Task 进入 Active 状态]

    Failed --> Retry{用户操作}
    Retry -->|重试| H
    Retry -->|删除| Cleanup[清理失败的 Task]
```

**创建即新建任务**：
- 创建 Worktree Task 不是一个独立的"准备环境"步骤，而是直接发起一个新任务。
- 用户在创建时只需输入 **Prompt**（任务描述/指令）。
- **Task 名称由系统根据 Prompt 自动生成**，无需用户输入，生成后用户可后续 rename。
- worktree 创建完成后，Agent 自动启动并执行用户输入的 prompt，Task 直接进入 Active 状态。

> 对于大型项目，worktree 创建可能需要数十秒到一分钟，需明确的状态反馈（Creating / Ready / Failed）。

## 状态模型

```mermaid
stateDiagram-v2
    [*] --> Creating : 用户发起新建任务

    Creating --> Active : 创建成功，Agent 启动执行 prompt
    Creating --> Failed : 创建失败
    Creating --> [*] : 用户取消

    Active --> Ready : Agent 停止/完成

    Ready --> Active : 用户继续对话/启动新 Agent
    Ready --> Archived : 用户归档（clean）

    Failed --> Creating : 用户重试
    Failed --> [*] : 用户删除

    Archived --> Active : 用户恢复（保留资源时）/ 重新启动 Agent
    Archived --> [*] : 用户删除
```

| 状态 | 说明 | 可用操作 |
|------|------|----------|
| **Creating** | 系统正在创建 worktree 与分支，可能耗时数十秒到一分钟 | 取消创建 |
| **Active** | 有 Agent 正在该 Task 中工作 | 停止 Agent |
| **Ready** | Task 创建完成或 Agent 已停止，无活跃 Agent | 继续对话/启动 Agent、Rename Task、归档（clean 时）、删除 |
| **Failed** | 创建/恢复失败，需人工处理 | 重试、删除 |
| **Archived** | 已归档。归档时若选择**保留资源**，worktree 与分支仍在，可直接恢复继续工作；若选择**同时清理资源**，worktree 与分支一并被移除，Task 仅保留元数据与历史对话用于查看 | 恢复（仅保留资源时）、删除 |

## 与 Git Branch 的关系

- 每个 Worktree Task **创建时自动新建一个 local branch**，并锁定使用。
- Task 身份由系统分配的 **Task ID** 与任务元数据决定，不由分支名决定。
- **分支独占**：每个 branch 只能被一个 Worktree Task（或 Project Workspace）checkout，由 Git 原生强制。
- Project Workspace 可停留在 main 或用户自行选择的任意分支上。

### 分支命名

- 创建 Worktree Task 时默认自动创建一个新的 local branch。
- 分支名从系统自动生成的 **Task 名称**派生，格式为 `agent/{task-name-slug}`（英文、kebab-case），如 Task 名为"登录页优化"则生成 `agent/login-page`。若已存在同名分支，自动追加序号（如 `agent/login-page-2`）。
- 前缀 `agent/` 用于与用户手动创建的分支区分。

## Task 类型标识

Worktree Task 与普通任务在 UI 上有明确区分：

- **类型标签**：Worktree Task 在任务列表和详情页上展示独特的类型标识（如图标或标签）。
- **分支展示**：任务卡片始终显示当前 Branch Context（如 `agent/login-page`），仅作只读展示，不提供切换入口。

## 信息架构

### Project Workspace 视图

- 主要操作：**新建任务**（在当前 Project Workspace 中直接发起，不创建 worktree）、**新建 Worktree Task**（创建独立 worktree 隔离环境）
- 展示该项目下所有 Worktree Task 的平级列表

### Worktree Task 列表

| 字段 | 说明 |
|------|------|
| 任务名称 | 用户可见标题 |
| Task ID | 系统分配的唯一标识 |
| 负责 Agent | 当前关联的 Agent Session |
| Branch Context | 当前检出的分支（只读展示） |
| 状态标签 | 当前状态 |
| 最后活跃时间 | 最近一次 Agent 活动 |

## 操作规则

### Rename Task

- 用户可以随时修改 Task 名称（Creating 和 Failed 状态除外）。
- Rename Task **不会**修改分支名，两者独立管理。

### 归档、恢复与删除

```mermaid
flowchart TD
    A[用户对某个 Worktree Task 操作] --> B{操作类型}

    B -->|归档| C{工作树状态?}
    C -->|Dirty| C2[阻止归档，提示先提交或 stash]
    C -->|Clean| C0[弹窗: 是否同时清理 worktree 与分支?]
    C0 -->|保留 worktree 与分支（默认）| C1[仅变更状态标记<br/>保留 worktree + 本地分支 + 元数据 + 历史对话<br/>Task 进入 Archived 状态]
    C0 -->|同时清理 worktree 与分支| C1b[移除 worktree + 删除本地分支<br/>保留元数据 + 历史对话<br/>Task 进入 Archived 状态（不可恢复）]

    B -->|恢复 Archived Task| R{归档时是否保留资源?}
    R -->|是| R1[直接切回 Ready 状态<br/>worktree 与分支仍在，历史对话可继续]
    R -->|否| R2[阻止恢复<br/>提示: 已清理资源，无法恢复，仅可查看历史]

    B -->|删除| D{工作树状态?}
    D -->|Clean 或已归档清理| D1[确认对话框: 删除不可恢复]
    D -->|Dirty| D2[警告: 存在未提交改动，是否强制删除?]
    D1 -->|确认| E[清理元数据 + 历史对话 + 剩余的 Worktree/分支（如有）]
    D2 -->|强制删除| E
    D2 -->|取消| F[返回]
```

**归档规则**：
- **前置条件**：工作树为 clean（无未提交改动）。
- 归档时弹窗询问用户「是否同时清理 worktree 与本地分支」，**二者绑定同时生效**（同时清理或同时保留）：
  - **保留 worktree 与分支**（默认）：仅将 Task 标记为 Archived，物理资源（worktree 目录 + 本地分支）保持不变，可随时恢复继续工作
  - **同时清理 worktree 与分支**：移除 worktree 工作目录并删除本地分支，释放磁盘与分支占用；仅保留元数据与历史对话。**勾选后该 Task 将无法恢复，归档时需明确提示用户**
- 无论哪种选择，元数据与历史对话均保留。

**恢复规则**：
- 仅当归档时选择**保留 worktree 与分支**的 Task 可恢复。
- 恢复操作：直接将 Task 状态切回 Ready，worktree 目录与分支保持原样，历史上下文可继续。
- 若归档时已清理资源，恢复入口置灰或隐藏，提示用户"该 Task 归档时已清理 worktree 与分支，无法恢复，仅可查看历史对话或永久删除"。

**删除规则**：
- 工作树为 clean 时，确认后即可删除。
- 工作树为 dirty 时，提示"存在未提交改动，是否强制删除？"，用户确认后强制删除。
- 删除时同时清理元数据、历史对话和 Managed Git Worktree，明确提示不可恢复。
- 有活跃 Agent 时不允许删除，需先停止 Agent。

## 异常处理

| 场景 | 处理方式 |
|------|----------|
| Project Workspace 不是 Git 仓库 | 创建 Worktree Task 入口置灰/禁用，hover 时提示"当前项目不是 Git 仓库" |
| 创建 worktree 失败（磁盘空间/权限） | Task 进入 Failed 状态，展示原因，提供重试或清理入口 |
| 目标分支已被其他 Task 检出 | 阻止创建（自动新建分支时追加序号规避） |
| 主仓库 `.git` 损坏或不可访问 | 所有关联 Task 标记为 Failed，提示用户修复主仓库 |
| Task 目录被外部删除 | Task 标记为 Failed，提示"找不到对应的 worktree 目录，你可以删除此任务" |
| 用户通过命令行执行 `git worktree remove` | 下次访问该 Task 时检测到 worktree 目录不存在，标记为 Failed，提示用户清理 |
| 用户删除了 Task 的 base branch | worktree 不受影响，Task 仍可继续工作 |
| 创建时源有未提交改动 | 不影响创建，新 Task 基于源分支的 HEAD commit 创建，不包含未提交改动 |

## 业务规则

| 规则 | 说明 |
|------|------|
| Git 前提 | Project Workspace 必须是有效的 Git 仓库 |
| Task ID 唯一性 | 系统分配，格式为 `ts-{短随机串}`，全局唯一 |
| 分支独占（Git 原生） | 每个 local branch 只能被一个 worktree（Task 或 Project Workspace）checkout |
| 分支锁定 | 每个 Task 创建后绑定一个新的 local branch，生命周期内不切换 |
| 默认归档 | Task 结束优先归档，不默认删除 |
| 归档前置条件 | 工作树必须为 clean 才允许归档 |
| 归档资源清理绑定 | 归档时 worktree 与本地分支必须同时保留或同时清理，不允许拆分处理 |
| 删除保护 | 工作树 dirty 时删除需提示用户是否强制删除；有活跃 Agent 时不允许删除 |
| Task 类型标识 | Worktree Task 有独特的类型标识，与普通任务在 UI 上明确区分 |

## 验收标准

### 创建

- [ ] 从 Project Workspace 可成功创建 Worktree Task（基于 origin 默认分支）
- [ ] 创建时仅需输入 Prompt
- [ ] 系统根据 Prompt 自动生成 Task 名称
- [ ] Task 创建后用户可 rename 修改 Task 名称
- [ ] 创建时自动生成任务分支（`agent/{slug}` 格式），不可编辑
- [ ] 源工作树有未提交改动时不影响创建，新 Task 从 clean 状态开始
- [ ] 创建过程中 Task 展示 Creating 状态（spinner + 进度提示），可取消
- [ ] 创建成功后 Agent 自动启动并执行用户输入的 prompt，Task 进入 Active 状态
- [ ] Agent 完成或停止后 Task 进入 Ready 状态
- [ ] 创建失败时 Task 进入 Failed 状态并展示失败原因，可重试或删除

### 隔离与 Agent 工作

- [ ] Agent 在 Worktree Task 中的文件改动不影响 Project Workspace
- [ ] 多个 Agent 可在不同 Task 中并行工作互不干扰
- [ ] Agent 始终能看到自己操作的目录路径
- [ ] Task 状态在 Active / Ready 之间正确转换
- [ ] Task 的分支锁定，生命周期内不可切换

### 归档、恢复与删除

- [ ] 工作树 clean 时可归档 Task；dirty 时阻止归档并提示先提交或 stash
- [ ] 归档时弹出选项询问"是否同时清理 worktree 与本地分支"，默认保留
- [ ] worktree 与分支的清理状态**必须同步**：同时保留或同时删除，不允许一方保留、另一方删除
- [ ] 选择同时清理：归档时弹窗明确提示"该 Task 将无法恢复"
- [ ] 选择保留：归档后 worktree 与分支仍在，Task 标记为 Archived，可随时恢复
- [ ] 无论哪种选择，元数据和历史对话始终保留
- [ ] Archived Task（保留资源）可发起恢复，直接切回 Ready 状态并继续历史对话
- [ ] Archived Task（已清理资源）恢复入口置灰/隐藏，告知用户无法恢复
- [ ] 工作树 clean 时删除需确认对话框；dirty 时提示"存在未提交改动，是否强制删除？"
- [ ] 删除时同时清理元数据、历史对话与剩余的 Worktree/分支（若归档时已清理，则仅清理元数据与历史对话），明确提示不可恢复
- [ ] 有活跃 Agent 时不允许删除

### 信息展示

- [ ] Project Workspace 视图同时提供"新建任务"和"新建 Worktree Task"两个入口
- [ ] Worktree Task 在任务列表中有独特的类型标识，与普通任务区分
- [ ] Task 卡片始终显示当前 Branch Context（只读，无切换入口）
- [ ] Task 列表展示：名称、类型标识、branch、状态、最后活跃时间
- [ ] 前台不暴露 Git worktree 术语，使用 "Worktree Task"
