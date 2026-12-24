# 使用说明

这份文档说明审查怎么跑、看什么、以及本仓库和其他仓库怎么用。密钥和第一次上线见 [setup.md](./setup.md)。

## 它做什么

一次审查按固定顺序执行：

1. 找到 git 仓库根目录，读取根上的 `.review.yml`（没有就用默认配置）。
2. 算出比较范围，收集变更文件和 diff。
3. 按配置跑静态规则包。
4. 有引擎密钥时，再跑 AI 审查。AI 只读仓库，不改文件。
5. 生成 Markdown 报告。
6. 按配置回写代码平台，并发送企业微信。

缺密钥、缺 webhook、当前不是 PR，都不会因为这些步骤本身让整次审查失败。对应步骤会跳过，并在报告或标准错误里写明原因。

有 P1 或 P2 时，CLI 退出码为 1，CI 检查失败，不得合并。处理完后重新审查，P1 / P2 消失则复检通过。只有 P3 时检查通过。GitHub PR 上每条问题单独成卡，P1 / P2 / P3 都可以 resolve。全部卡片 resolve 且复审通过后，审查机器人提交核准，这是通过标志。

## 目录

```text
utils/code-review/
├── src/                 # CLI 实现
├── docs/                # 文档
├── .env.example         # 本地密钥模板
├── package.json
└── tsconfig.json
```

仓库根还有：

- `.review.yml`：本仓库的引擎、规则、忽略路径
- `.github/workflows/code-review.yml`：GitHub CI
- 根 `package.json` 的 `pnpm review`

## 本地运行

在仓库根执行：

```bash
pnpm install
pnpm review
```

常用写法：

```bash
# 只跑静态规则，不通知、不回写
pnpm review -- --engine none --no-notify --no-publish

# 指定比较起点
pnpm review -- --base origin/main

# 审查另一个目录里的 git 仓库
pnpm review -- --cwd /path/to/other-repo
```

`pnpm review -- --base HEAD` 里多出来的 `--` 可以保留，CLI 会忽略它。

本地会读 `utils/code-review/.env`。已经存在的环境变量优先，不会被 `.env` 覆盖。

### 本地和 CI 看的 diff 不一样

| 场景              | 比较范围                         | 未提交改动 | 未跟踪文件                |
| ----------------- | -------------------------------- | ---------- | ------------------------- |
| 本机              | merge-base 到当前工作区          | 包含       | 包含，但遵守 `.gitignore` |
| GitHub / Gitee CI | merge-base 到 `HEAD` 的三点 diff | 不包含     | 不包含                    |

所以本机可以直接审还没 commit 的代码。CI 只审已经推上去的提交。

被 `.review.yml` 忽略的路径不会进入审查。默认还会忽略 lockfile、`dist/**`、`node_modules/**`、`*.min.js`、`*.min.css`。

## 比较起点怎么定

优先级从高到低：

1. 命令行 `--base`
2. GitHub 的 `GITHUB_BASE_REF`
3. GitLab 的 `CI_MERGE_REQUEST_TARGET_BRANCH_NAME`
4. `origin/main`、`origin/master`、`main`、`master`
5. 都没有时用 `HEAD~1`

本仓库的 GitHub workflow 会自己传入 `--base`：

- Pull Request：用 `origin/<目标分支>`
- 手动触发导致没有 base 时：退回 `HEAD~1`

## 本仓库什么时候自动跑

`.github/workflows/code-review.yml` 目前监听：

- `pull_request`
- PR 评论 `刷新审查` 或 `/code-review`
- 在 Actions 页面手动 `workflow_dispatch`，可填写 PR 编号

因此：

- 新建 PR 时会自动打上 `code-review` 标签，并直接开始审查。同仓库新建时会立刻向企业微信群发「新 PR」卡片，发出后打上 `wecom-opened`。如果新建后立刻又推送，取消了尚未发出的通知，下一次复检会在还没有这个标签、标记评论和审查总结，并且上一次通知步骤没有成功时补发。已经发出、只是标记没写上时不再重发。fork PR 只打标，不检出代码，`code-review` 检查失败。
- 推送新提交（synchronize）或重新打开 PR（reopened）会触发复检，与是否仍带 `code-review` 标签无关；去掉标签仅中止当前进行中的那次审查。
- 重新勾选 `code-review`，或在 PR 评论 `刷新审查`，会强制再跑一遍。评论触发使用默认分支上的 workflow。
- 有 P1 / P2 时，`code-review` 检查失败，不得合并。
- 处理完并往这个 PR 推了新提交后，会自动复检。复检通过才可合并。
- 审查进行中如果去掉 `code-review`，会中止本次审查。
- PR 合并后，会往企业微信群发一条合并提醒。
- 只 push、不开 PR，不会审。推到 `main` 也不会审。
- 工作流文件还没推到远程时，开 PR 也不会触发审查。

同一 PR 上，去掉标签或推新提交会取消还没结束的审查。推新提交后会立刻开始复检。单次超时 20 分钟。要把「不得合并」真正生效，仓库需要把 `code-review` 设为 `main` 的必过检查。

## 报告怎么读

终端和 PR 评论用完整 Markdown：

```text
## Code Review

- 仓库：`private`
- 范围：`73b990bd` → `73b990b`
- 引擎：`cursor`
- 问题数：7

### P3（备注，不阻塞）

#### [P3] Oxfmt 格式不一致
`src/a.ts:8` · javascript.oxfmt

当前改动：const x=1
建议改为：按 Oxfmt 格式化这一处
```

字段含义：

| 字段                       | 含义                                                                  |
| -------------------------- | --------------------------------------------------------------------- |
| 范围                       | 左边是 merge-base 的短哈希，右边是当前 `HEAD` 的短哈希                |
| 引擎                       | 实际使用的引擎 id。未知 id 会回退成 `none`                            |
| 问题数                     | 静态规则和 AI 结果合计                                                |
| `[P1/P2/P3]`               | 严重程度。P1 必须处理，P2 应当处理，P3 备注不阻塞。报告按这个顺序分组 |
| `javascript.oxfmt` 这类 id | 来源规则。AI 发现的问题目前记为 `engine.cursor`                       |

结论规则：有 P1 或 P2 时写「请处理」，并且不得合并；只有 P3 时写「有备注，不阻塞」；没有问题写「未发现问题」。处理完后机器复检，P1 / P2 消失才算检查通过。GitHub 上还要等审查卡片全部 resolve，才会核准。

同仓库新建 PR 时，企业微信群会先收到一条「新 PR」消息。这条通知和随后的审查在同一次任务里串行，结束后再发一条结果消息，并按 PR 状态自动换标题：待处理、更新后再审、刷新后再审、先处理审查卡片、复检通过可以合并。待处理消息用普通 `markdown`，第一行用二级标题放大，内容是加粗的 **PR**、可点击的 `!编号` 和上色的状态文字，中间用引用展示审查结果的 P1 / P2 / P3 计数和完整标题，引用上下各留一行空行，并写出对应的人。通过和合并把状态放在标题上，下一行是 `@`、`!编号` 和标题。已映射企业微信账号时真正 `@`，未映射时仍写出 GitHub 登录名。GitHub 账号 `promise-zb` 对应企业微信 `Promise`。GitHub PR 上，总结评论只保留结论和范围；每条问题单独成一张可 resolve 的审查卡片，标题写成 `P1:`、`P2:` 或 `nit:`。有文件和行号时挂在对应行，否则挂在对应文件上。卡片正文不再重复写路径，GitHub 线程标题里已经有。问题在复检中消失后，机器人会在卡片下回复「复检确认已修复。」并 resolve。GitHub 会把已 resolve 的卡片收起，手动展开后刷新页面仍会收起。全部卡片 resolve 且复审没有 P1 / P2 后，提交核准。PR 合并后，群里还会再收到一条合并提醒。

标准错误里还会打印回写和通知结果，例如：

```text
本地运行，不回写代码平台
已发送企业微信通知
```

## 其他仓库怎么接

内核按通用 CLI 设计，不绑定本仓库目录约定。另一个仓库要同时具备：

1. 能安装并执行这份 CLI。现在它还在本 monorepo 里，没有单独发包。
2. 仓库根放一份自己的 `.review.yml`。
3. CI 里安装 Node.js 22.13+，执行同一条 `review` 命令。
4. 按需配置 `CURSOR_API_KEY`、`WECOM_WEBHOOK_URL`，以及平台评论所需变量。

GitHub 仓库可以复制本仓库的 workflow，但要把安装和执行命令改成那个仓库实际能找到 CLI 的方式。Gitee 见 [forges.md](./forges.md)。

仓库自己的生成代码、文稿、构建产物，写进该仓库 `.review.yml` 的 `ignore`，不要改通用规则包。

## 明确不做的事

- 不自动改代码，不自动 push。
- GitHub PR 上，每条问题单独成卡；总结评论不再展开全部问题详情。
- 不接入个人微信群、微信小程序转发、微信服务号。
- 不经过 `backend/bot-server` 转发。审查 CLI 自己向企业微信 webhook 发消息。
- GitLab 回写、WorkBuddy 引擎目前只留了接口。

## 开发时怎么验证

```bash
pnpm --filter @local/code-review test
pnpm --filter @local/code-review typecheck
pnpm review -- --engine none --no-notify --no-publish --base HEAD
```

改规则、引擎或报告格式后，先跑测试，再用 `--engine none` 看静态结果，最后再开 AI 审查。
