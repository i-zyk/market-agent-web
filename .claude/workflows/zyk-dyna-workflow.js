export const meta = {
  name: 'zyk-dyna-workflow',
  description: '开发工作流（JS 版）：初始化 → 拆需求 → 批次开发/测试/打勾 → 提交点 Codex 审查、回归测试、验收、硬闸门提交 → 交付',
  whenToUse: '按 specs 逐个需求把项目开发到交付。节点规则读 <项目目录>/.claude/workflows/zyk-workflow.spec.md，本脚本只管流程。args: { project: "<项目目录>", mode?: "task" | "feature", answer?: "<对上次暂停的答复>" }',
  phases: [
    { title: '初始化', detail: 'W1 初始化 / 续跑，W2 拆需求' },
    { title: '批次循环', detail: 'W3 排批次 → W4a 串行 / W4b 并行开发 → W6 批次测试（≤3 轮）→ W7a 打勾' },
    { title: '提交点', detail: 'W5 Codex 审查 + 评审修复 → W6R 回归测试（≤3 轮）→ W7b 验收 → 闸门检查 → 提交' },
    { title: '交付', detail: 'W8 全量测试 → 整分支 CR → 安全审查 + 依赖审计（并行）→ 文档同步 → 汇总报告' },
  ],
}

// ───────────────────────── 参数 ─────────────────────────
// 节点规则只有一份：SPEC（同目录的 zyk-workflow.spec.md）。本脚本只负责流程跳转、轮数计数和闸门判定。
// 脚本不能读写文件：进度全部记在项目的状态文件里，由各节点的 agent 读写。

const A = (args && typeof args === 'object') ? args : { project: typeof args === 'string' ? args : undefined }
const P = A.project
const SPEC = `${P}/.claude/workflows/zyk-workflow.spec.md`
const STATE = `${P}/.workflow/state.json`
const MAX_STEPS = 500
const MAX_TEST_ROUNDS = 3
const MAX_GATE_FIXES = 3
const MAX_PARALLEL = 4

if (!P) {
  return { status: 'paused', node: 'W1', question: '没有指定项目目录。请用 args: { project: "<项目目录>" } 重新运行。' }
}

// ───────────────────────── Schemas ─────────────────────────

const BASE = {
  status: { enum: ['ok', 'paused'] },
  summary: { type: 'string', description: '本节点做了什么；规范里「告诉你」的内容都写在这里' },
  question: { type: 'string', description: 'status 为 paused 时：卡在哪里、试过什么、需要用户做什么' },
}

const NODE = { type: 'object', required: ['status', 'summary'], properties: BASE }

const INIT = {
  type: 'object',
  required: ['status', 'summary', 'next'],
  properties: {
    ...BASE,
    next: { enum: ['W2', 'W3', 'W4a', 'W6', 'W7a', 'W5', 'W6R', 'W7b', 'W8', 'done'], description: '下一个要执行的节点' },
  },
}

const PLAN = {
  type: 'object',
  required: ['status', 'summary', 'action'],
  properties: {
    ...BASE,
    action: { enum: ['batch', 'done', 'blocked'] },
    how: { enum: ['serial', 'parallel'] },
    items: {
      type: 'array',
      items: {
        type: 'object',
        required: ['feature', 'tasks', 'wholeFeature'],
        properties: {
          feature: { type: 'string', description: 'feature 文件夹名，如 01-user-login' },
          tasks: { type: 'array', items: { type: 'string' }, description: '任务编号；wholeFeature 为 true 时列出剩余全部任务' },
          wholeFeature: { type: 'boolean' },
        },
      },
    },
  },
}

const DEV = {
  type: 'object',
  required: ['status', 'feature', 'summary'],
  properties: {
    status: { enum: ['ok', 'failed', 'needs_confirm'] },
    feature: { type: 'string' },
    tasksDone: { type: 'array', items: { type: 'string' } },
    tests: { type: 'string', description: '跑了什么测试、结果、第几轮' },
    lessons: { type: 'array', items: { type: 'string' }, description: '要写入 AGENTS.md 的经验，按规范 W7a 的格式' },
    plan: { type: 'string', description: 'needs_confirm 时：待确认的计划和涉及的高风险项' },
    summary: { type: 'string' },
  },
}

const MERGE = {
  type: 'object',
  required: ['status', 'summary', 'fallback'],
  properties: {
    ...BASE,
    fallback: { type: 'array', items: { type: 'string' }, description: '本批改为串行重做的 feature' },
  },
}

const TEST = {
  type: 'object',
  required: ['status', 'summary', 'passed'],
  properties: {
    ...BASE,
    passed: { type: 'boolean' },
    commands: { type: 'string', description: '实际运行的测试命令' },
  },
}

const CHECKPOINT = {
  type: 'object',
  required: ['status', 'summary', 'commitPoint'],
  properties: { ...BASE, commitPoint: { type: 'boolean' } },
}

const CR_RUN = {
  type: 'object',
  required: ['status', 'summary', 'result'],
  properties: {
    ...BASE,
    result: { enum: ['reviewed', 'nothing_to_review', 'codex_unavailable'] },
    output: { type: 'string', description: 'Codex 输出里「# Codex Review」之后的部分，原样，不改写不删减' },
  },
}

const TRIAGE = {
  type: 'object',
  required: ['status', 'summary', 'proposed', 'adopted'],
  properties: {
    ...BASE,
    proposed: { type: 'integer' },
    adopted: { type: 'integer' },
    changedCode: { type: 'boolean' },
  },
}

const GATE_ITEMS = ['cr_done', 'tested', 'test_trace', 'checkbox', 'junk', 'secrets']
const GATE = {
  type: 'object',
  required: ['summary', 'items'],
  properties: {
    summary: { type: 'string' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        required: ['key', 'pass', 'evidence'],
        properties: {
          key: { enum: GATE_ITEMS },
          pass: { type: 'boolean' },
          evidence: { type: 'string', description: '运行的命令和关键输出，或读到的字段值' },
        },
      },
    },
  },
}

const FIX = {
  type: 'object',
  required: ['status', 'summary', 'changedCode'],
  properties: { ...BASE, changedCode: { type: 'boolean', description: '是否改了项目代码（不含 .gitignore、tasks.md、README 勾选）' } },
}

const COMMIT = {
  type: 'object',
  required: ['status', 'summary'],
  properties: { ...BASE, commit: { type: 'string', description: 'commit 哈希和标题' } },
}

const AUDIT = {
  type: 'object',
  required: ['kind', 'summary', 'findings'],
  properties: {
    kind: { enum: ['security', 'dependencies'] },
    summary: { type: 'string' },
    notRun: { type: 'array', items: { type: 'string' }, description: '因为缺工具等原因没有执行的检查' },
    findings: {
      type: 'array',
      items: {
        type: 'object',
        required: ['severity', 'title'],
        properties: {
          severity: { enum: ['critical', 'high', 'medium', 'low'] },
          title: { type: 'string' },
          location: { type: 'string' },
          detail: { type: 'string' },
        },
      },
    },
  },
}

const REPORT = {
  type: 'object',
  required: ['status', 'summary'],
  properties: { ...BASE, status: { enum: ['done', 'paused'] }, report: { type: 'string', description: '规范 W8 第 6 步的汇总报告全文（Markdown）' } },
}

// ───────────────────────── 提示词 ─────────────────────────

let answer = A.answer || null   // 用户对上次暂停的答复，只交给 W1 和续跑后的第一个节点（W5/W8 的审查例外，见 crReview）

function pre(node, sections, opts) {
  const o = opts || {}
  const lines = [
    `你是开发工作流 zyk-dyna-workflow 的一个节点执行者。流程由工作流脚本调度，你只执行「${node}」这一个节点（范围以下面的说明为准），做完就返回。`,
    `项目目录：${P}`,
    `状态文件：${STATE}`,
    `规范：${SPEC}。先读其中「总原则」「状态文件」「暂停」三节，再读：${sections.join('、')}。其他章节只有本节点规则明确引用到时才读。可以先用 grep -n '^## ' 定位章节行号再分段读。`,
    '规范按交互式写成，在工作流里执行时有以下区别（以这里为准）：',
    '1. 你不能直接问用户（没有 AskUserQuestion）。规范里所有要「问你」「用 AskUserQuestion 问」「暂停」的情况：把状态文件的 paused 写成 {"node": "<本节点>", "reason": "<原因>"}，然后以 status="paused" 返回，在 question 里写清卡在哪、试过什么、需要用户做什么。不要替用户做决定，也不要跳过。',
    '2. 规范里「告诉你」「用一行告诉你」的内容写进返回的 summary。',
    '3. 下一个节点由脚本决定。规范里「进入 Wx」「回到 W3」只表示本节点到此结束，不要接着执行后续节点，但状态文件的 node 要按本提示的要求更新。',
  ]
  if (o.setNode !== false) {
    lines.push(`4. 开始时先把状态文件的 node 改为 "${o.stateNode || node}"。状态文件显示本节点的工作已经做完时（例如 cr_done 已为 true、要提交的内容已经提交），不要重做，直接按已完成返回。`)
  }
  if (answer) lines.push(`用户对上次暂停的答复：${answer}`)
  return lines.join('\n')
}

const CODEX_LOCATE = 'CODEX_PLUGIN 按规范「Codex 环境」第 1 步定位（只定位，不做安装检查）。'

const PROMPT = {
  W1: () => `${pre('W1', ['「W1：初始化」', '「Codex 环境」'], { setNode: false })}

执行 W1（含「Codex 环境」）。补充规则：
- 提交模式：${A.mode ? `本次运行指定为 ${A.mode}，直接使用，不要再问。` : '状态文件里没有、本次运行也没有指定时，暂停返回，请用户用 args.mode 指定 "task" 或 "feature"（feature 模式提交和 Codex 审查次数少，task 模式每批都提交、都审查）。'}
- 规范里 W1 要问用户的情况（找不到 AGENTS.md、不是 git 仓库、docs/ 下有多个需求文档、已经在非默认分支上、有来历不明的改动、Codex 未登录或装不上）一律暂停返回。
- 续跑（状态文件存在）：
  - paused 不为空：本次运行带有用户答复时，把 paused 改回 null，next 返回 paused.node（paused.node 是 W1 时，用答复把初始化做完）。没有答复就以 paused 返回原来的问题。
  - node 为 "done"：next 返回 "done"。
  - node 为 "W4b"（并行开发中途中断）：读规范「W4b：并行开发」。batch 里记录了 worktree 的项，worktree 还在就按它的第 2 步取回改动；取回成功的项 status 改为 "developed"，其余改为 "pending"、how 改为 "serial"；按第 4 步清理 worktree。有 pending 项时 next 返回 "W4a"，否则返回 "W6"。
  - node 为其他节点：按 W1 第 3 步核对一致性，一致就把 next 设为该节点。
- 新开始：做完 W1 第 4～9 步。specs 不完整时 next 返回 "W2"，否则返回 "W3"。`,

  W2: () => `${pre('W2', ['「W2：拆需求」'])}

执行 W2。完成并且没有待确认问题时，把 node 改为 "W3" 再返回。`,

  W3: () => `${pre('W3', ['「W3：选 feature、排批次」'])}

执行 W3。补充规则：
- 并行最多 ${MAX_PARALLEL} 个 feature。
- 把本批写进状态文件的 batch，每项格式：{"feature": "...", "tasks": [...], "wholeFeature": true|false, "how": "serial"|"parallel", "status": "pending"}。
- 确定并行且本批至少有两个 feature 时，先为每项补充 worktree（${P}/.workflow/wt/<feature>）和 branch（wf-tmp/<feature>），把完整 batch 和 node="W4b" 一起保存后再返回。本步骤不创建 worktree。只返回已保存的批次。
- action：有可做的返回 "batch"，并给出 how 和 items；全部完成返回 "done"；被依赖卡住时按规范暂停，返回 status="paused"、action="blocked"。
- 还有未提交的改动，却没有可做的 feature（不应出现）：按「暂停」处理。`,

  W4a: () => `${pre('W4a', ['「W4a：串行开发」'])}

执行 W4a，只做状态文件 batch 里 status 为 "pending" 的项，每做完一项就把它的 status 改为 "developed"。全部做完就返回，不要执行 W6 的测试流程（开发中为了确认实现可以跑单个测试）。`,

  W4bDev: (it, wt) => `你是开发工作流 zyk-dyna-workflow 并行开发（W4b）的一个子 agent。
主项目目录：${P}
规范：${SPEC}。读「总原则」「W4a：串行开发」「W4b：并行开发」第 1 步、「W6：测试 + 留痕」。

1. 先创建你自己的 worktree（从 HEAD 创建）：git -C ${P} worktree add ${wt} -b wf-tmp/${it.feature} HEAD
   之后所有读写、测试都在 ${wt} 里进行。不要修改主项目目录 ${P} 里的任何文件，也不要碰状态文件。
2. 你负责 feature「${it.feature}」，任务范围：${it.wholeFeature ? '剩余的全部任务' : `任务 ${it.tasks.join('、')}`}。
3. 按规范 W4b 第 1 步里对子 agent 的要求执行：
   - 按 W4a 开发，再按 W6 的规则在 worktree 里测试；${MAX_TEST_ROUNDS} 轮不过就停下来，以 status="failed" 返回失败情况。
   - 测试通过后，可以在本 feature 的 tasks.md 里打勾、写测试留痕。
   - 遇到 W4a 第 3 步的高风险改动：停下来以 status="needs_confirm" 返回，把计划写在 plan 里。
   - 不要修改 AGENTS.md 和 specs/README.md，经验写在 lessons 里交回。
   - 不要 commit、push，也不要创建 PR。结束前在 worktree 里执行 git add -A（只暂存）。`,

  W4bMerge: (devs, wts) => `${pre('W4b', ['「W4b：并行开发」'])}

并行开发的子 agent 已经全部结束。结果如下（JSON，null 表示该 agent 异常退出）：
${JSON.stringify(devs, null, 2)}
各 feature 的 worktree 路径和临时分支：
${JSON.stringify(wts, null, 2)}

执行 W4b 第 2～5 步：
- 按 feature 序号，依次取回 status 为 "ok" 的改动；取回成功的，把状态文件 batch 里对应项的 status 改为 "developed"。
- status 为 "failed"、agent 异常退出、改动应用失败的 feature：batch 里对应项的 status 改为 "pending"、how 改为 "serial"，写进 fallback。
- status 为 "needs_confirm" 的 feature：同样改为 pending / serial 并写进 fallback。完成改动取回和清理后，再保存 paused={"node":"W4a","reason":"<待确认原因>"}，返回 status="paused"，在 question 里附上待确认计划。恢复时由 W4a 接收答复。
- 子 agent 交回的 lessons 追加到状态文件的 lessons 数组（W7a 会写入 AGENTS.md）。
- 清理所有 worktree（不存在的跳过）和它们的临时分支。
- 结束时：fallback 不为空就把 node 改为 "W4a"，否则改为 "W6"。`,

  test: (kind, round) => {
    const regression = kind === 'W6R'
    return `${pre(kind, ['「W6：测试 + 留痕」'])}

执行 W6 的${regression ? '「回归测试」：跑本提交点所有未提交改动涉及的模块的完整测试，包括 lint 和类型检查' : '「批次测试」：跑本批（状态文件 batch）改动涉及的模块的测试'}。
本次是第 ${round} 轮（共 ${MAX_TEST_ROUNDS} 轮，轮数由脚本计数），只做一轮，把状态文件的 test_rounds 设为 ${round}：
- 通过：${regression
      ? '把 tested_after_last_change 设为 true，测试结果摘要记进状态文件的 regression 字段（W7b 写提交信息用）'
      : '按规范在 tasks.md 本批每个任务下留痕（第 N 轮写 ' + round + '）'}，test_rounds 复位为 0，node 改为 "${regression ? 'W7b' : 'W7a'}"，返回 passed=true。
- 失败：${round < MAX_TEST_ROUNDS
      ? '分析原因并修复代码，把 tested_after_last_change 设为 false，然后返回 passed=false（不用在本轮重跑验证，下一轮由脚本发起）。' + (regression ? '修完也不重新送 Codex。' : '')
      : '这是最后一轮，不要再修，返回 passed=false，summary 里写清失败原因和前几轮试过的方法。'}
- 测试环境起不来（缺数据库、缺模拟器等）：按「暂停」处理。不要跳过测试。`
  },

  W7a: () => `${pre('W7a', ['「W7a：打勾 + 沉淀经验（不提交）」'])}

执行 W7a。补充规则：
- 状态文件 lessons 里有并行子 agent 交回的经验，一并按规范写入 AGENTS.md，写完清空 lessons。
- 打勾后把本批的项加进 uncommitted，清空 batch。
- 按第 4 步判断是不是提交点，结果写进 commitPoint。结束时：是提交点就把 node 改为 "W5"，否则改为 "W3"。`,

  crRun: (node, scope) => `${pre(node, ['「CR 规则（遵循 /codex:review）」'], { stateNode: node === 'W8' ? 'W8' : 'W5' })}

你只负责运行审查，不评审、不修改任何文件。${CODEX_LOCATE}
${node === 'W8' ? '0. 状态文件 w8.cr_done 已为 true（续跑时整分支审查已经做完）：直接返回 result="nothing_to_review"。\n' : ''}1. 按「CR 规则」确认有没有可审的改动（${scope === 'working-tree' ? 'git status --short --untracked-files=all' : 'git diff --shortstat <base>...HEAD，base 读状态文件'}）。确实为空就返回 result="nothing_to_review"。
2. 找不到插件，或 setup --json 显示没有就绪：返回 result="codex_unavailable"，summary 写明原因。
3. 运行：node "$CODEX_PLUGIN/scripts/codex-companion.mjs" review --wait ${scope === 'working-tree' ? '--scope working-tree' : '--scope branch --base <base>'}（Bash timeout 设为 600000，前台等待结果）。返回 result="reviewed"，output 填输出里「# Codex Review」之后的部分，原样，不改写、不删减。`,

  crFallback: (scope) => `你是代码审查 agent，只审不改，不要修改任何文件。
项目目录：${P}。基准分支读状态文件 ${STATE} 的 base 字段。
Codex 不可用，由你代替审查。审查范围：${scope === 'working-tree' ? '所有未提交的改动（git diff HEAD，以及 git ls-files --others --exclude-standard 列出的新文件）' : 'git diff <base>...HEAD'}。
只报告真实问题，每条给出 文件:行号、问题、修复建议和严重程度。直接输出审查结果文本。`,

  W5Triage: (cr) => `${pre('W5', ['「CR 规则（遵循 /codex:review）」', '「W5：提交点 Codex 审一轮」'])}

审查已经跑完（${cr.engine}）。审查输出如下：
<<<
${cr.output}
>>>

按「CR 规则」逐条评审（采纳 / 不采纳，不采纳写理由），修复所有采纳的问题，然后按 W5 第 2 步在 tasks.md 留痕${cr.engine === 'Codex' ? '' : '（写明本次由 Claude 子 agent 代替 Codex 审查）'}。不要再跑一次审查。
有修复就把 tested_after_last_change 设为 false。最后 cr_done 设为 true，node 改为 "W6R"。
summary 先写逐条评审结果，再写修复情况。需要改需求或 design.md、或修复落在 W4a 第 3 步高风险清单里时，按「暂停」处理。`,

  W5Skip: () => `${pre('W5', ['「W5：提交点 Codex 审一轮」'])}

本提交点没有可审的改动，跳过审查：按 W5 第 2 步留痕并注明「无可审改动，跳过」，把 cr_done 设为 true，node 改为 "W6R"。`,

  W7bAccept: () => `${pre('W7b', ['「W7b：验收完整性检查 → 硬闸门提交」'])}

只执行 W7b 第 1 步「验收完整性检查」：对本提交点里任务全部打勾的 feature，逐条对照验收标准，每条都要有证据（测试名和结果、命令和输出，或页面验证说明），不能凭读代码判断。不满足的补任务。不要执行硬闸门，也不要提交。`,

  W7bCheck: () => `你是开发工作流 zyk-dyna-workflow 的硬闸门检查 agent，只检查，不修改任何文件。
项目目录：${P}。状态文件：${STATE}。规范：${SPEC} 的「W7b：验收完整性检查 → 硬闸门提交」第 2 步。
逐项检查并返回 items（每项都要给 evidence，不能凭印象）：
- cr_done：状态文件 cr_done 为 true
- tested：状态文件 tested_after_last_change 为 true
- test_trace：uncommitted 里每个任务在 tasks.md 里都有「  - 测试：」留痕
- checkbox：specs/README.md 里勾成 - [✅] 的 feature，它的任务和验收标准全部是 - [✅]
- junk：git status --short --untracked-files=all 里没有构建产物、本地配置之类的文件
- secrets：运行规范里的两条 grep，命中项逐条判断，有真实密钥才算不通过`,

  W7bFix: (failed) => `${pre('W7b', ['「W7b：验收完整性检查 → 硬闸门提交」'])}

硬闸门检查有下面几项没通过：
${JSON.stringify(failed, null, 2)}
能修的就修：无关文件加进 .gitignore（拿不准是不是无关文件就暂停问用户）、补齐勾选或留痕（留痕必须对应真实跑过的测试，没跑过的不要补）。
真实密钥、或其他修不了的问题：按「暂停」处理。修改了项目代码时把 tested_after_last_change 设为 false，changedCode 返回 true。不要提交。`,

  W7bCommit: () => `${pre('W7b', ['「W7b：验收完整性检查 → 硬闸门提交」'])}

硬闸门已经由脚本判定全部通过。执行 W7b 第 3、4 步：按规范格式写提交信息（正文的回归测试结果取状态文件 regression 字段），git add -A 后提交，然后复位状态文件，node 改为 "W3"。commit 填哈希和标题。`,

  W8Test: () => `${pre('W8', ['「W8：交付」'])}

只执行 W8 第 1 步「全量测试」。状态文件里用 w8 字段记录进度，w8.tested 已为 true 就直接返回。通过后把 w8.tested 设为 true；失败就按「暂停」处理。`,

  W8Triage: (cr) => `${pre('W8', ['「CR 规则（遵循 /codex:review）」', '「W8：交付」', '「W7b：验收完整性检查 → 硬闸门提交」'])}

整分支审查已经跑完（${cr.engine}）。审查输出如下：
<<<
${cr.output}
>>>

执行 W8 第 2 步剩下的部分：按「CR 规则」逐条评审、修复采纳项。有修复的话，跑一次全量测试，再按 W7b 第 2 步过闸门（只检查测试、无关文件和密钥），然后提交，标题为「fix: 交付前 CR 修复」。修复后不复审。完成后把 w8.cr_done 设为 true。`,

  W8Audit: (kind) => `你是开发工作流 zyk-dyna-workflow 交付阶段的审查 agent，只审不改，不要修改任何文件。
项目目录：${P}。基准分支读状态文件 ${STATE} 的 base 字段。
规范：${SPEC} 的「W8：交付」${kind === 'security' ? '第 3 步「安全审查」' : '第 4 步「依赖审计」'}。
${kind === 'security'
    ? '审查 git diff <base>...HEAD：先尝试用 Skill 工具调用 security-review；调用不了就自己审，重点看注入、鉴权和越权、敏感数据泄露、密钥、不安全的依赖用法。'
    : '按规范里的表格，对项目类型运行对应的审计命令；工具没装就不装，写进 notRun。'}
kind 填 "${kind}"，每个问题按严重程度填进 findings。`,

  W8Finish: (audits, crStats) => `${pre('W8', ['「W8：交付」'])}

安全审查和依赖审计的结果如下（JSON，null 表示该审查异常退出）：
${JSON.stringify(audits, null, 2)}
本次运行中各次 CR 的统计（续跑前的统计请从 tasks.md 的 CR 留痕里补全）：
${JSON.stringify(crStats, null, 2)}

- 有 critical 或 high 级别的问题，或者有审查异常退出：按 W8 第 4 步暂停，以 status="paused" 返回，在 question 里列出问题。
- 否则执行 W8 第 5～7 步：文档同步（有改动就提交），生成汇总报告写进 report（中低危问题、notRun 项都要写进去），最后把 node 改为 "done"，以 status="done" 返回。`,
}

// ───────────────────────── 流程控制 ─────────────────────────

const history = []
const crStats = []

function paused(node, r) {
  return {
    status: 'paused',
    node,
    question: (r && (r.question || r.summary)) || `节点 ${node} 的 agent 异常退出，没有返回结果。请检查后重新运行，状态文件会让工作流从这个节点继续。`,
    history,
  }
}

function note(node, r) {
  if (r && r.summary) {
    history.push({ node, summary: r.summary })
    log(`${node}：${r.summary.split('\n')[0]}`)
  }
}

// 调用一个节点 agent；W1 之外的第一个节点用完答复后就清掉，避免后续节点误读
async function run(node, prompt, opts) {
  const r = await agent(prompt, opts)
  if (node !== 'W1') answer = null
  return r
}

const bad = (r) => !r || r.status === 'paused'

// W6 / W6R：每轮一次调用，轮数由脚本计数
async function testLoop(kind) {
  for (let round = 1; round <= MAX_TEST_ROUNDS; round++) {
    const label = `${kind === 'W6R' ? 'W6R 回归测试' : 'W6 批次测试'}（第 ${round} 轮）`
    const r = await run(kind, PROMPT.test(kind, round), {
      label, phase: kind === 'W6R' ? '提交点' : '批次循环', schema: TEST,
    })
    if (bad(r)) return paused(kind, r)
    note(kind, r)
    if (r.passed) return null
  }
  return paused(kind, { question: `${kind} 连续 ${MAX_TEST_ROUNDS} 轮测试没有通过。失败原因和试过的方法见上面的进度记录（最后一轮：${history[history.length - 1].summary}）。请处理后带 answer 重新运行。` })
}

// Codex 审查：运行 → （不可用时 Claude 代审）→ 返回 { engine, output } 或 { skip: true } 或暂停结果
// 用户对 W5/W8 暂停的答复针对的是评审决定，要留给后面的评审 agent：
// run() 会在第一个非 W1 节点后清掉 answer，所以跑审查前先存下，审查结束再还回去。
async function crReview(node, scope, phaseName) {
  const pendingAnswer = answer
  const run1 = await run(node, PROMPT.crRun(node, scope), { label: `${node} 运行 Codex 审查`, phase: phaseName, schema: CR_RUN, effort: 'low' })
  if (bad(run1)) return { pause: paused(node, run1) }
  if (run1.result === 'nothing_to_review') {
    log(`${node}：没有可审的改动，跳过审查`)
    answer = pendingAnswer
    return { skip: true }
  }
  if (run1.result === 'reviewed') {
    log(`${node} Codex 审查原文：\n${run1.output || '（空）'}`)
    answer = pendingAnswer
    return { engine: 'Codex', output: run1.output || '' }
  }
  log(`${node}：Codex 不可用（${run1.summary}），改由 Claude 子 agent 代替审查`)
  const text = await run(node, PROMPT.crFallback(scope), { label: `${node} Claude 代替审查`, phase: phaseName })
  if (!text) return { pause: paused(node, { question: `${node} Codex 不可用，代替审查的 agent 也异常退出：${run1.summary}` }) }
  log(`${node} 审查原文（Claude 代审）：\n${text}`)
  answer = pendingAnswer
  return { engine: 'Claude 子 agent（Codex 不可用）', output: text }
}

phase('初始化')
const init = await run('W1', PROMPT.W1(), { label: 'W1 初始化', phase: '初始化', schema: INIT })
if (bad(init)) return paused('W1', init)
note('W1', init)

let node = init.next
if (node === 'done') return { status: 'done', summary: '状态文件显示这个项目已经交付完毕。', history }

for (let step = 0; step < MAX_STEPS; step++) {
  if (node === 'W2') {
    const r = await run('W2', PROMPT.W2(), { label: 'W2 拆需求', phase: '初始化', schema: NODE })
    if (bad(r)) return paused('W2', r)
    note('W2', r)
    node = 'W3'
  } else if (node === 'W3') {
    const r = await run('W3', PROMPT.W3(), { label: 'W3 排批次', phase: '批次循环', schema: PLAN, effort: 'low' })
    if (bad(r) || r.action === 'blocked') return paused('W3', r)
    note('W3', r)
    if (r.action === 'done') {
      node = 'W8'
    } else if (r.how === 'parallel' && Array.isArray(r.items) && r.items.length > 1) {
      // W4b：每个 feature 一个子 agent，在项目自己的 worktree 里开发 + 测试（.workflow/ 已加进 .git/info/exclude）
      const items = r.items.slice(0, MAX_PARALLEL)
      const wts = items.map((it) => ({ feature: it.feature, worktree: `${P}/.workflow/wt/${it.feature}`, branch: `wf-tmp/${it.feature}` }))
      const devs = await parallel(items.map((it, i) => () =>
        agent(PROMPT.W4bDev(it, wts[i].worktree), { label: `W4b ${it.feature}`, phase: '批次循环', schema: DEV })))
      devs.forEach((d, i) => log(`W4b ${items[i].feature}：${d ? `${d.status}，${d.summary.split('\n')[0]}` : 'agent 异常退出'}`))
      const m = await run('W4b', PROMPT.W4bMerge(devs, wts), { label: 'W4b 取回改动', phase: '批次循环', schema: MERGE })
      if (!m) return paused('W4b', m)
      if (m.status === 'paused') return paused('W4a', m)
      note('W4b', m)
      node = m.fallback && m.fallback.length > 0 ? 'W4a' : 'W6'
    } else {
      node = 'W4a'
    }
  } else if (node === 'W4a') {
    const r = await run('W4a', PROMPT.W4a(), { label: 'W4a 串行开发', phase: '批次循环', schema: NODE })
    if (bad(r)) return paused('W4a', r)
    note('W4a', r)
    node = 'W6'
  } else if (node === 'W6') {
    const p = await testLoop('W6')
    if (p) return p
    node = 'W7a'
  } else if (node === 'W7a') {
    const r = await run('W7a', PROMPT.W7a(), { label: 'W7a 打勾 + 经验', phase: '批次循环', schema: CHECKPOINT, effort: 'low' })
    if (bad(r)) return paused('W7a', r)
    note('W7a', r)
    node = r.commitPoint ? 'W5' : 'W3'
  } else if (node === 'W5') {
    const cr = await crReview('W5', 'working-tree', '提交点')
    if (cr.pause) return cr.pause
    if (cr.skip) {
      const r = await run('W5', PROMPT.W5Skip(), { label: 'W5 留痕（跳过审查）', phase: '提交点', schema: NODE, effort: 'low' })
      if (bad(r)) return paused('W5', r)
      note('W5', r)
    } else {
      const r = await run('W5', PROMPT.W5Triage(cr), { label: 'W5 评审 + 修复', phase: '提交点', schema: TRIAGE })
      if (bad(r)) return paused('W5', r)
      note('W5', r)
      crStats.push({ node: 'W5', engine: cr.engine, proposed: r.proposed, adopted: r.adopted })
    }
    node = 'W6R'
  } else if (node === 'W6R') {
    const p = await testLoop('W6R')
    if (p) return p
    node = 'W7b'
  } else if (node === 'W7b') {
    const acc = await run('W7b', PROMPT.W7bAccept(), { label: 'W7b 验收完整性检查', phase: '提交点', schema: NODE })
    if (bad(acc)) return paused('W7b', acc)
    note('W7b', acc)

    let next = null
    for (let fix = 0; fix <= MAX_GATE_FIXES && !next; fix++) {
      const g = await run('W7b', PROMPT.W7bCheck(), { label: `W7b 闸门检查${fix ? `（修复后第 ${fix} 次）` : ''}`, phase: '提交点', schema: GATE, effort: 'low' })
      if (!g) return paused('W7b', null)
      const got = new Set((g.items || []).map((x) => x.key))
      const missing = GATE_ITEMS.filter((k) => !got.has(k)).map((k) => ({ key: k, pass: false, evidence: '检查 agent 没有返回这一项' }))
      const failed = (g.items || []).filter((x) => !x.pass).concat(missing)
      log(`W7b 闸门：${failed.length ? `不通过 ${failed.map((x) => x.key).join('、')}` : '全部通过'}`)
      if (!failed.length) { next = 'commit'; break }
      const keys = failed.map((x) => x.key)
      if (keys.includes('cr_done')) { next = 'W5'; break }       // 没审过就回去审
      if (keys.includes('tested')) { next = 'W6R'; break }       // 改过代码没回归就回去测
      if (fix === MAX_GATE_FIXES) return paused('W7b', { question: `硬闸门修了 ${MAX_GATE_FIXES} 次仍不通过：${JSON.stringify(failed)}` })
      const f = await run('W7b', PROMPT.W7bFix(failed), { label: 'W7b 修复闸门问题', phase: '提交点', schema: FIX })
      if (bad(f)) return paused('W7b', f)
      note('W7b', f)
      if (f.changedCode) next = 'W6R'
    }
    if (next !== 'commit') { node = next; continue }

    const c = await run('W7b', PROMPT.W7bCommit(), { label: 'W7b 提交', phase: '提交点', schema: COMMIT })
    if (bad(c)) return paused('W7b', c)
    note('W7b', c)
    node = 'W3'
  } else if (node === 'W8') {
    const t = await run('W8', PROMPT.W8Test(), { label: 'W8 全量测试', phase: '交付', schema: NODE })
    if (bad(t)) return paused('W8', t)
    note('W8', t)

    const cr = await crReview('W8', 'branch', '交付')
    if (cr.pause) return cr.pause
    if (!cr.skip) {
      const r = await run('W8', PROMPT.W8Triage(cr), { label: 'W8 整分支评审 + 修复', phase: '交付', schema: TRIAGE })
      if (bad(r)) return paused('W8', r)
      note('W8', r)
      crStats.push({ node: 'W8', engine: cr.engine, proposed: r.proposed, adopted: r.adopted })
    }

    const audits = await parallel(['security', 'dependencies'].map((kind) => () =>
      agent(PROMPT.W8Audit(kind), { label: `W8 ${kind === 'security' ? '安全审查' : '依赖审计'}`, phase: '交付', schema: AUDIT })))
    const f = await run('W8', PROMPT.W8Finish(audits, crStats), { label: 'W8 文档同步 + 汇总报告', phase: '交付', schema: REPORT })
    if (bad(f)) return paused('W8', f)
    note('W8', f)
    return { status: 'done', report: f.report || f.summary, crStats, history }
  } else {
    return paused(String(node), { question: `遇到未知节点「${node}」，请检查状态文件 ${STATE}。` })
  }
}

log(`已经走了 ${MAX_STEPS} 个节点还没有交付，先停下来，避免失控。`)
return paused(String(node), { question: `工作流已经执行了 ${MAX_STEPS} 个节点仍未交付。请检查进度后重新运行，会从节点 ${node} 继续。` })
