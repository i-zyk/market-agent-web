# 开发工作流

> 本文件是 JS 工作流 `.claude/workflows/zyk-dyna-workflow.js` 的节点规范：脚本负责流程跳转、测试轮数计数和硬闸门判定，每个节点的具体做法以本文件为准。修改节点规则时改这里。节点 agent 不能直接提问，本文件里所有「问你」的地方都按「暂停」处理：工作流停下来返回问题，你带着答复重新运行。

## 流程图

```mermaid
flowchart TD
  PAUSE([暂停等你<br>你答复后回原节点继续])
  W1["W1: 初始化"] --> RESUME{有进行中的提交点?}
  RESUME -->|是| JUMP["按状态文件跳回原节点"]
  RESUME -->|否| SPECS{specs 完整?}
  SPECS -->|否| W2["W2: 拆需求"]
  SPECS -->|是| W3
  W2 --> W3["W3: 选 feature、排批次"]
  W3 -->|全部完成| W8
  W3 -->|被依赖卡住| PAUSE
  W3 -->|有可做的| HOW{串行还是并行?}
  subgraph BATCH["批次循环（每批都走）"]
    HOW -->|串行| W4a["W4a: 串行开发"]
    HOW -->|并行| W4b["W4b: 并行开发"]
    W4b -->|失败| W4a
    W4a --> W6["W6: 批次测试 + 留痕"]
    W4b --> W6
    W6 -->|不过| FIX["修复"]
    FIX --> W6
    W6 -->|通过| W7a["W7a: 打勾 + 沉淀经验<br>（不提交）"]
    W7a --> CP{到提交点了?}
  end
  CP -->|否| W3
  subgraph COMMIT["提交点"]
    CP -->|是| W5["W5: Codex 审一轮<br>修采纳项"]
    W5 --> W6R["W6: 回归测试"]
    W6R -->|不过| FIXR["修复<br>不再送 Codex"]
    FIXR --> W6R
    W6R -->|通过| W7b["W7b: 验收完整性检查"]
    W7b --> GATE["硬闸门提交"]
  end
  GATE --> W3
  W6 -->|3 轮不过| PAUSE
  W6R -->|3 轮不过| PAUSE
  W8["W8: 交付<br>全量测试 → Codex 审整个分支<br>→ 安全审查 + 依赖审计<br>→ 文档同步 → 汇总报告"] --> END([结束])
  W8 -->|出问题| PAUSE
```

任何节点出问题都按「暂停」一节处理：停下来等你答复，答复后回到原节点继续。

## 总原则

- **进度只记在磁盘上**：任务进度以 tasks.md 的勾选为准，流程位置以状态文件为准，已交付的内容以 git 提交为准。不依赖对话里的记忆。中断后（包括 `/clear` 之后）重新运行 zyk-dyna-workflow 工作流（args 传同一个项目目录），W1 会按状态文件接着做。
- **两种提交模式**：在 W1 选一次，记在状态文件里。
  - **task 模式**：每批都是提交点。
  - **feature 模式**：一个 feature 的任务全部做完，或者未提交的改动超过 800 行，才到提交点。
- **到提交点才提交**：批次循环里只打勾、不提交。提交只在提交点发生，而且必须通过硬闸门（见 W7b）。
- **Codex 每个提交点只审一轮**：W5 审完修复后交给回归测试兜底，修复后不复审，回归测试失败修完也不重新送审。W8 再对整个分支审一轮。
- **先计划后编码**：每个任务先探索相关代码、输出计划，再动手（见 W4a）。
- **高风险改动先确认**：数据库迁移、不兼容的接口变更、新增或升级依赖、删除功能、安全相关逻辑、CI / 构建配置，design.md 没有明确写出的，暂停让你确认（清单见 W4a）。
- **只有测试通过才能打勾**：没有通过 W6 的任务，不能改成 `- [✅]`。
- **只在本地提交**：所有提交都落在工作分支上，不推送、不创建 PR。交付后由你决定怎么合并。

## 状态文件

路径：`<项目目录>/.workflow/state.json`。W1 创建时，把 `.workflow/` 追加到 `.git/info/exclude`，让它不进入提交，也不改动项目的 `.gitignore`。

| 字段 | 含义 |
|------|------|
| `mode` | 提交模式：`task` 或 `feature` |
| `branch` | 工作分支名 |
| `base` | 默认分支名，W8 审整个分支时用作对比基准 |
| `node` | 当前所在节点，如 `W4a`、`W6`、`W5`、`W7b`；提交点里的回归测试记为 `W6R`，用来和批次测试区分 |
| `batch` | 本批内容，如 `[{"feature": "01-user-login", "tasks": ["2"]}]`，并行时每项还记 worktree 路径 |
| `uncommitted` | 已打勾但还没提交的任务，如 `[{"feature": "01-user-login", "task": "1"}]` |
| `test_rounds` | 当前节点测试已经修了几轮 |
| `cr_done` | 本提交点的 Codex 审查是否已完成 |
| `tested_after_last_change` | 最近一次改代码之后，回归测试是否已通过 |
| `paused` | 没有暂停时为 `null`；暂停时为 `{"node": "W6", "reason": "..."}` |

规则：每进入一个节点，先把 `node` 改成该节点；节点内有进展（打勾、审查完成、测试通过、提交）就立即更新对应字段。

## 暂停

任何节点遇到下面的情况都要暂停：需求有歧义、高风险改动需要确认、测试 3 轮不过、测试环境起不来、来历不明的改动、硬闸门修不过、交付检查出严重问题，以及流程图里所有连到「暂停」的情况。

1. 把 `paused` 写成 `{"node": "<当前节点>", "reason": "<原因>"}`。
2. 告诉你：卡在哪个节点、是什么问题、已经试过什么、需要你做什么。不要硬编，也不要跳过。
3. 你答复后，把 `paused` 改回 `null`，回到原节点继续。会话已经结束的话，重新运行 zyk-dyna-workflow 工作流，W1 会从原节点接着做。

## W1：初始化

项目目录 = 参数；没给就用当前工作目录。

1. **找技术参考**：项目根目录下的 `AGENTS.md`（不区分大小写，也接受 `AGENT.md`）。找不到时问你：是给出路径，还是新建一个 `AGENTS.md`。
2. **找 Codex 插件**：按「Codex 环境」一节确定 `CODEX_PLUGIN`。续跑时只重新定位路径，不重复做安装检查。
3. **有进行中的提交点？** 看状态文件：
   - **存在，并且 `node` 不是 `done`**：核对一致性。当前分支要等于 `branch`；`git status` 里的未提交改动，要能对应到 `uncommitted` 和 `batch` 里的任务。一致就用一行告诉你「从 Wx 继续，原因」，然后跳到该节点。`paused` 不为空时，先把暂停原因再告诉你一遍，等你答复。不一致时暂停，说明哪里对不上。
   - **不存在，但工作区有未提交改动**：暂停，问你这些改动是什么、要不要保留。
   - **不存在，工作区也干净**：按下面第 4～8 步从头初始化。
4. **specs 完整？** `<项目目录>/specs/README.md` 存在，并且 README 里列出的每个 feature 文件夹都有 requirements.md、design.md、tasks.md，才算完整。不完整就进入 W2。
5. **需求文档**（只在需要 W2 时找）：在 `docs/` 下找。有 `docs/PRD.md`（不区分大小写）就用它；否则 `docs/` 下只有一个 `.md` 就用它；有多个就列出来问你用哪些；没有就暂停。
6. **Git**：项目必须是 git 仓库，不是的话问你是否执行 `git init`。记下默认分支作为 `base`。当前在默认分支上时，新建并切到 `workflow/<YYYYMMDD>`；已经在其他分支上时，问你是否就在这个分支上做。
7. **Codex 环境**：按「Codex 环境」一节做完整检查。
8. **提交模式**：用 AskUserQuestion 问一次，选项是 feature 模式（提交和 Codex 审查次数少）和 task 模式（每批都提交、都审查）。
9. 创建状态文件，把 `.workflow/` 加进 `.git/info/exclude`。然后用每项一行告诉你结果：AGENTS.md、specs、分支、Codex、提交模式。

## Codex 环境

CR 使用 openai/codex-plugin-cc。插件的 `/codex:review` 等命令只能由用户手动输入，所以工作流直接调用插件自带的 `scripts/codex-companion.mjs`。按顺序检查，缺什么就自动补上：

1. **找插件**：`ls -d ~/.claude/plugins/cache/openai-codex/codex/*/ 2>/dev/null | sort -V | tail -1`，结果记为 `CODEX_PLUGIN`。找不到就用 `claude` 命令自动安装，然后重新查找：

   ```bash
   claude plugin marketplace add openai/codex-plugin-cc
   claude plugin install codex@openai-codex
   ```

   PATH 里没有 `claude` 时，用 VS Code 扩展自带的 `~/.vscode/extensions/anthropic.claude-code-*/resources/native-binary/claude`（取最新版本）。

2. **检查是否就绪**：

   ```bash
   node "$CODEX_PLUGIN/scripts/codex-companion.mjs" setup --json
   ```

   `ready` 为 `true` 就继续。否则看各项：
   - `codex.available` 为 `false`：自动安装 Codex CLI。有 Homebrew 就用 `brew install codex`；没有才用 `npm i -g @openai/codex`（全局 npm 目录归 root 所有时会因为权限失败，不要用 sudo）。装完重新检查。
   - `auth.loggedIn` 为 `false`：登录需要你在浏览器里操作，暂停，请你在 Claude Code 里输入 `! codex login` 完成登录，然后重新检查。
   - `node.available` 为 `false`：暂停，告诉你需要安装 Node.js 18.18 以上版本。

3. 安装了什么就用一行告诉你。如果你不同意安装，或者装不上，这次 CR 改由 Claude 子 agent 代替（见「CR 规则」），并在汇总报告里写明。

不要开启插件的 review gate（`--enable-review-gate`）：它会在 Claude 每次结束回复时触发审查，和本工作流的 CR 重复。

## W2：拆需求

1. 用 Skill 工具调用 `prd-split`，参数：`--prd <需求文档> [--prd ...] --tech <AGENTS.md 路径> --out <项目目录>/specs`。prd-split 不会覆盖已有的 feature 文件夹，遇到冲突会列出来问你。
2. 拆分汇总里有「待确认问题」时，暂停，把问题列给你；你答复后更新对应文件，再进入 W3。

## W3：选 feature、排批次

1. 读 `specs/README.md` 的依赖表，以及每个 feature 的 tasks.md。
2. **判断 feature 状态**：
   - 已完成：README 中该 feature 的状态是 `- [✅]`（只在 W7b 验收通过后才会勾上）。
   - 进行中：有已勾选的任务，或者出现在 `uncommitted` 里。
   - 未开始：其余的。
3. **可做的 feature**：未完成，并且依赖的 feature 都已完成。
4. **排批次**，按下面的顺序判断：
   1. 有进行中、并且还有未提交改动的 feature：本批串行继续它（W4a）。
   2. 可做的 feature 有 2 个以上，并且工作区干净：本批并行（W4b），按序号最多取 4 个。并行要求工作区干净，因为 worktree 从 HEAD 创建，看不到未提交的改动。
   3. 其他情况：串行，取序号最小的可做 feature。
5. **每批做多少**：
   - 串行：取该 feature 的下一个未勾选任务（有子任务的按子任务顺序做）。
   - 并行，task 模式：每个 feature 各取下一个未勾选任务。
   - 并行，feature 模式：每个 feature 把剩下的任务全部做完。
6. **全部完成**：所有 feature 都已完成，进入 W8。
7. **被依赖卡住**：还有 feature 没完成，但都不可做（比如依赖的 feature 正等着你确认问题）。这时暂停，列出每个被卡住的 feature 和卡住它的依赖。
8. 把本批写进 `batch`，用一行告诉你：这一批做哪些 feature 的哪些任务、串行还是并行。

## W4a：串行开发

对本批的每个任务依次执行：

1. 读该 feature 的 requirements.md、design.md、tasks.md，以及 AGENTS.md。
2. **探索并输出计划**：先读和本任务相关的代码，然后用不超过 10 行告诉你：要改哪些文件、接口或数据结构有什么变化、要测哪些点、有什么风险。计划和 design.md 不一致时，更新 design.md 并说明改了什么、为什么。
3. **高风险检查**：计划涉及下面任意一项，并且 design.md 里**没有明确写出**这项改动时，暂停让你确认计划，确认后再开发：
   - 数据库结构迁移，或删除数据
   - 对外 API / 接口的不兼容变更
   - 新增或升级依赖
   - 删除已有功能或文件
   - 鉴权、权限、安全相关逻辑
   - CI / 构建配置

   design.md 里已经明确写出的，只用一行告诉你，然后继续。
4. 按计划、design.md 和 AGENTS.md 的约定实现，同时写好该任务要求的测试。
5. 实现过程中发现 design.md 有错或不可行：改代码的同时更新 design.md，并告诉你改了什么、为什么。

本批任务都写完后，进入 W6（批次测试）。

## W4b：并行开发

1. **分派**：每个 feature 用 Agent 工具启动一个 `general-purpose` 子 agent，设置 `isolation: "worktree"`，在同一条消息里一起启动。给每个 agent 的指令包括：
   - 负责的 feature 目录、要做的任务范围（见 W3 第 5 步）、AGENTS.md 路径，以及本文件的路径（`<项目目录>/.claude/workflows/zyk-workflow.spec.md`）
   - 按本文件 W4a 开发，再按 W6 的测试规则在自己的 worktree 里测试；3 轮不过就停下来，把失败情况交回
   - 测试通过后，可以在自己 feature 的 tasks.md 里打勾、写测试留痕
   - **高风险改动**：子 agent 不能直接问你。遇到 W4a 第 3 步要确认的情况，就停下来，把计划放在最终回复里交回，并标明「待确认」
   - **不要修改 AGENTS.md 和 specs/README.md**，要沉淀的经验写在最终回复里交回
   - **不要 commit、push，也不要创建 PR**。结束前在 worktree 里执行 `git add -A`，只暂存，方便主流程取出改动
   - 最终回复包括：worktree 路径、完成了哪些任务、测试结果、要写入 AGENTS.md 的经验
2. **取回改动**：全部 agent 结束后，按 feature 序号依次把各 worktree 的改动应用到主工作区：

   ```bash
   git -C <worktree 路径> diff --cached --binary | git apply
   ```

   `git apply` 要么全部应用，要么一点都不改，所以应用失败（冲突）时主工作区保持原样。
3. **失败转 W4a**：下面几种情况，该 feature 本批改为串行，由主流程在 W4a 里重做：子 agent 测试 3 轮不过、交回「待确认」（先暂停问你，确认后再做）、改动应用失败。
4. **清理**：改动取回后（包括应用失败、转为串行的情况），用 `git worktree remove --force <路径>` 删除 worktree，再删掉它的临时分支。
5. 进入 W6，对合并后的主工作区做批次测试。子 agent 交回的经验在 W7a 写入 AGENTS.md。

## W6：测试 + 留痕

W6 有两种用法：

- **批次测试**（批次循环里）：跑本批改动涉及的模块的测试。
- **回归测试**（提交点里，W5 之后）：跑本提交点所有未提交改动涉及的模块的完整测试，并且包括 lint 和类型检查。

**测试命令以 AGENTS.md 为准**；AGENTS.md 没写时，按下表识别（monorepo 按子目录分别识别，W8 再跑全量）：

| 类型 | 识别依据 | 自动化测试 |
|------|----------|------------|
| 网页前端 | `package.json` 中有 react / vue / next / nuxt / vite / angular 等 | 单元测试（vitest / jest）；有 Playwright / Cypress 配置时加跑 E2E；涉及页面交互的任务用 `run` skill 实际打开页面验证 |
| App - iOS | `*.xcodeproj`、`*.xcworkspace`、`Package.swift` | `xcodebuild test` |
| App - Android | `build.gradle(.kts)` 中有 `com.android` | `./gradlew test`；有设备或模拟器时加跑 `connectedAndroidTest` |
| App - Flutter | `pubspec.yaml` | `flutter test` |
| App - React Native | `package.json` 中有 `react-native` | jest；有 Detox 配置时加跑 E2E |
| 后端 - Node | `package.json` 中有 express / koa / nest / fastify 等 | 项目的 `test` 脚本（通常包含 supertest 接口测试） |
| 后端 - Python | `pyproject.toml`、`requirements.txt` | `pytest` |
| 后端 - Go | `go.mod` | `go test ./...` |
| 后端 - Java / Kotlin | `pom.xml`、`build.gradle` 中有 spring | `mvn test` / `./gradlew test` |

此外，lint 和类型检查（如果项目有配置）也要通过。

- **通过**：
  - 批次测试：在 tasks.md 本批每个任务下追加一行留痕 `  - 测试：<命令>，通过（第 N 轮）`，然后进入 W7a。
  - 回归测试：把 `tested_after_last_change` 设为 `true`，结果记下来写进提交信息，然后进入 W7b。
- **失败**：直接修复，再重新测试，`test_rounds` 加 1。回归测试失败修完也不重新送 Codex。同一节点连续 3 轮还没通过，暂停，把失败原因和已经试过的方法告诉你。
- 测试环境起不来（缺数据库、缺模拟器等）：暂停，告诉你缺什么。不要跳过测试直接打勾。
- 只要改了代码，就把 `tested_after_last_change` 设为 `false`。

## W7a：打勾 + 沉淀经验（不提交）

1. 把 tasks.md 中本批通过测试的任务（和它的子任务）从 `- [ ]` 改为 `- [✅]`，并加进 `uncommitted`。
2. **写入经验**：开发中遇到的坑，或对后续开发有价值的信息（包括并行子 agent 交回的），追加到 AGENTS.md 末尾的 `## 经验与踩坑` 小节（没有就新建）。格式：

   ```markdown
   - [YYYY-MM-DD][R0X] <一句话说明问题或结论>；<怎么解决 / 以后怎么做>
   ```

   值得写的：环境和依赖的坑、框架或库的反直觉行为、AGENTS.md 没写但项目实际在用的约定、对后续需求有影响的设计决定。
   不写的：任务进度（已在 tasks.md）、只对当前任务有意义的细节、代码里一看就知道的东西。写之前先看有没有重复的条目。
3. **不提交**。
4. **到提交点了？**
   - task 模式：是。
   - feature 模式：本批让某个 feature 的任务全部打勾了，或者未提交的改动超过 800 行，就是提交点。行数 = 下面两个数相加：

     ```bash
     git diff HEAD --numstat | awk '{a+=$1+$2} END {print a+0}'                   # 已跟踪文件的增删行数
     git ls-files --others --exclude-standard -z | xargs -0 cat 2>/dev/null | wc -l  # 新文件的行数
     ```

   不是提交点就回到 W3 取下一批；是提交点就进入 W5。

## CR 规则（遵循 /codex:review）

本工作流的所有 Codex CR 都使用 `/codex:review`，并遵守它的要求。`/codex:review` 只能由用户手动输入，所以工作流直接调用它背后的脚本，执行的是同一个审查：

```bash
node "$CODEX_PLUGIN/scripts/codex-companion.mjs" review --wait <范围参数>
```

- **只用 review**：不用 adversarial-review。`/codex:review` 不接受额外的审查指令，也就是不能附加关注点文本，所以不要在命令后面加说明；对照 specs 和 AGENTS.md 的判断放在 Claude 评审那一步做。
- **前台运行**：始终带 `--wait`，在前台运行并等待结果，不需要再问你。审查需要一到几分钟，Bash 的 timeout 设为 600000。
- **审查范围**：提交点（W5）用 `--scope working-tree`，审查所有未提交的改动，包括新建但还没有被 git 跟踪的文件。交付（W8）用 `--scope branch --base <base>`，审查整个工作分支。
- **先确认有可审的改动**：W5 看 `git status --short --untracked-files=all`，W8 看 `git diff --shortstat <base>...HEAD`。确实为空才算没有可审的，这时跳过审查并在留痕中注明；拿不准就照常审查。
- **不能只审暂存区或只审未暂存的部分**：所以不要用 `git add` 挑文件来控制审查范围。
- **审查时只审不改**：运行审查期间不修改任何文件。先把 Codex 输出中 `# Codex Review` 之后的部分**原样**展示给你，不改写、不删减，再另起一段给出 Claude 的评审和修复计划。
- **Claude 逐条评审**：对照相关 feature 的 requirements.md、design.md 和 AGENTS.md，把每条 CR 判定为「采纳」或「不采纳」。不采纳必须写出理由（例如误报、超出本次范围、与 design.md 或 AGENTS.md 的规定冲突）。
- **修复**：修复所有采纳的问题，修完交给回归测试兜底。不要为了确认修复效果再跑一次 Codex，也不要因为 CR 的问题停下来和你来回讨论。只有两种情况要暂停问你：采纳的问题需要改需求或 design.md，或者修复落在 W4a 第 3 步的高风险清单里。
- **没有插件时**：用 Agent 工具启动一个 `general-purpose` 子 agent 代替。让它查看同样范围的 diff，只报告真实问题，每条给出 文件:行号、问题、修复建议和严重程度，不修改任何文件。

## W5：提交点 Codex 审一轮

1. 按「CR 规则」运行 `review --wait --scope working-tree`，逐条评审，修复采纳的问题。
2. **留痕**：在本提交点涉及的每个 feature 的 tasks.md 末尾追加一行：
   `- CR（YYYY-MM-DD）：Codex 提出 N 条，采纳 M 条；不采纳：<简述及理由>`
3. 把 `cr_done` 设为 `true`，进入 W6（回归测试）。

## W7b：验收完整性检查 → 硬闸门提交

1. **验收完整性检查**：本提交点里任务全部打勾的 feature，逐条对照 requirements.md 的验收标准：
   - 满足的改为 `- [✅]`；
   - 有不满足的：在 tasks.md 里补任务（`- [ ]`），这个 feature 先不算完成，交给后续批次处理；
   - 验收标准全部满足后，把 `specs/README.md` 中该 feature 的状态改为 `- [✅]`。
2. **硬闸门**：下面每一项都必须通过，任意一项不过就不提交。能修的就修（修了代码要回到 W6 重跑回归测试），修不了就暂停。
   - `cr_done` 为 `true`，并且 `tested_after_last_change` 为 `true`（最近一次改代码之后回归测试通过，lint 和类型检查也包括在内）
   - 本提交点打勾的每个任务，在 tasks.md 里都有测试留痕
   - 勾选一致：README 里勾成 `- [✅]` 的 feature，它的任务和验收标准全部是 `- [✅]`
   - 没有无关文件：用 `git status --short --untracked-files=all` 检查，没有构建产物、本地配置之类的东西。有的话加进 `.gitignore`，或者问你
   - 没有密钥：检查新增内容里有没有疑似密钥。命中的逐条判断，真的是密钥就暂停：

     ```bash
     git diff HEAD | grep -nE '^\+.*(api[_-]?key|secret|password|token|BEGIN [A-Z ]*PRIVATE KEY)'
     git ls-files --others --exclude-standard -z | xargs -0 grep -nE '(api[_-]?key|secret|password|token|BEGIN [A-Z ]*PRIVATE KEY)' 2>/dev/null
     ```
3. **提交**：`git add -A && git commit -F <提交信息文件>`。提交信息：
   - 标题：
     - task 模式：`feat(R0X): 任务 <编号> <任务标题>`；
     - feature 模式，feature 完成：`feat(R0X): 完成 <需求名称>`；
     - feature 模式，因为超过 800 行而提交：`feat(R0X): <需求名称>（部分：任务 <起>–<止>）`；
     - 本次提交涉及多个 feature 时，括号里写多个编号，如 `feat(R01,R03): ...`。
   - 正文：包含的任务、CR 统计（提出 / 采纳）、回归测试结果。
4. 更新状态文件：清空 `uncommitted`，`cr_done`、`tested_after_last_change`、`test_rounds` 复位。用两三行告诉你：提交了什么、对应的 commit、CR 采纳了多少、新增了哪些经验条目。然后回到 W3。

## W8：交付

1. **全量测试**：在工作分支上跑全部测试，包括 lint、类型检查和 E2E。失败就暂停。
2. **Codex 审整个分支**：按「CR 规则」运行 `review --wait --scope branch --base <base>`，逐条评审、修复采纳的问题。有修复的话，跑一次全量测试，再按 W7b 第 2 步过硬闸门（这里只检查测试、无关文件和密钥），然后提交，标题为 `fix: 交付前 CR 修复`。修复后不复审。
3. **安全审查**：用 Skill 工具调用 `security-review`，审查本分支的改动。调用不了时，用一个 `general-purpose` 子 agent 审查 `git diff <base>...HEAD`，重点看注入、鉴权和越权、敏感数据泄露、密钥、不安全的依赖用法。
4. **依赖审计**：按项目类型运行。工具没装就不装，在报告里写「未执行」：

   | 类型 | 命令 |
   |------|------|
   | Node | `npm audit --omit=dev`（pnpm 用 `pnpm audit --prod`，yarn 用 `yarn npm audit`） |
   | Python | `pip-audit` |
   | Go | `govulncheck ./...` |
   | Java / Kotlin | 项目配了 OWASP dependency-check 插件就运行它 |
   | iOS / Android / Flutter | 项目配了扫描工具就运行；没有就列出本分支新增的依赖，放进报告让你核对 |

   安全审查或依赖审计发现高危问题时暂停，列出问题。修复会涉及升级依赖或安全逻辑，属于高风险改动，需要你确认。中低危问题写进报告。
5. **文档同步**：对照本分支实际做出来的功能，更新项目 README、`docs/` 下的相关文档，以及 AGENTS.md 里的命令和约定。确认 specs 里所有 tasks.md、验收标准和 README 状态都是 `- [✅]`。有改动就提交，标题为 `docs: 同步文档`。
6. **汇总报告**：
   - 工作分支名、提交模式
   - 完成的 feature 列表，以及对应的 commit
   - 测试结果
   - CR 统计：每个提交点和整分支审查中，Codex 共提出多少条、采纳多少条
   - 安全审查和依赖审计的结果，包括「未执行」的项
   - 本次新增到 AGENTS.md 的经验条目
   - 遗留问题：未解决的待确认问题、开发中修改过 design.md 的地方、建议后续处理的事项
   - 下一步：工作分支没有推送，也没有建 PR，由你决定怎么合并
7. 把状态文件的 `node` 设为 `done`。
