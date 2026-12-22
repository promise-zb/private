# 代码平台与 CI

审查内核只跑 CLI。各平台自己的 YAML 负责 checkout、安装 Node、执行：

```bash
pnpm --filter @local/code-review review -- --base <base>
```

没有自备 runner。GitHub 用托管 `ubuntu-latest`，Gitee 用 Gitee Go 云端构建。

平台探测顺序：

1. `GITHUB_ACTIONS=true` → GitHub
2. `GITLAB_CI=true` → GitLab
3. `GITEE_GO=true` 或设置了 `GITEE_TOKEN` → Gitee
4. 否则视为本地

本地运行不回写代码平台。

## GitHub

本仓库已加 `.github/workflows/code-review.yml`。

### 触发

| 事件 | 是否运行 |
| --- | --- |
| 新建 `pull_request` | 直接审查，并自动打上 `code-review` 标签。同仓库新建时立刻向企业微信群发提醒。fork PR 用 `pull_request_target` 只打标，不检出 PR 代码，检查失败 |
| 勾选 `code-review` | 是，强制复检 |
| 在 PR 评论 `刷新审查` 或 `/code-review` | 是，强制复检。这条触发读默认分支上的 workflow |
| 往 PR 推新提交 | 是，作为复检 |
| 重新打开 PR | 是 |
| 审查中去掉 `code-review` | 中止本次审查 |
| 仍有 P1 / P2 | 检查失败，不得合并 |
| 复检后没有 P1 / P2 | 检查通过；审查卡片全部 resolve 后核准 |
| PR 合并 | 不审查，向企业微信群发合并提醒 |
| `workflow_dispatch` | 是 |
| push 到任意分支，包括 `main` | 否 |

新建 PR、推送新提交和重新打开 PR 都会审查。有 P1 / P2 时检查失败。处理完并推送后自动复检，通过才可合并。P3 不阻塞。去掉标签只中止当前进行中的审查。PR 合并后会通知企业微信群。直接 push 不会跑。`main` 需要把 `code-review` 设为必过检查，否则 GitHub 仍允许点合并。

### 需要的 Secret

- `CURSOR_API_KEY`
- `WECOM_WEBHOOK_URL`

`GITHUB_TOKEN` 由 Actions 自动提供，评论和核准显示为 `github-actions[bot]`。审查任务需要 `contents: write`、`pull-requests: write` 和 `issues: write`。回复评论只要 `pull-requests: write`，但 resolve 卡片必须有 `contents: write`。仓库还要允许 GitHub Actions 批准 Pull Request。`if` 条件里不要写 `secrets`，否则整份 workflow 会被判为无效。

### 回写行为

- PR：发一条总结评论。每条 P1 / P2 / P3 单独成一张可 resolve 的审查卡片。有 P1 / P2 时提交 Request changes。复检确认已修复时，机器人会在卡片下回复「复检确认已修复。」并 resolve。GitHub 会把已 resolve 的卡片收起，手动展开后刷新页面仍会收起。全部卡片 resolve 且没有 P1 / P2 后，提交核准。已 resolve 的卡片不会因为问题仍在而重复发送。
- 手动运行且当前不是 PR：跳过评论，结果写在 Actions 日志里，并通知企业微信。

### 其他 GitHub 仓库

复制该 workflow 后，还要保证那个仓库能安装到这份 CLI。现在 CLI 只存在于本 monorepo，没有单独发布到 npm。其他仓库接入前，需要先决定是引用本仓库、发私有包，还是把 CLI 拷过去。

Runner 使用 GitHub 托管机器。私有仓库会消耗账户包含的 Actions 分钟数。

## Gitee

在仓库开通 Gitee Go，用云端 Node 环境执行同一条 CLI。评论需要：

- `GITEE_TOKEN`
- `GITEE_OWNER`
- `GITEE_REPO`
- `GITEE_PR_NUMBER`

并把 `GITEE_GO=true`。具体 YAML 按 Gitee Go 当前格式编写，内核不用改。本仓库还没有提交 Gitee Go 流水线文件。

评论接口是：

```text
POST https://gitee.com/api/v5/repos/{owner}/{repo}/pulls/{number}/comments
```

国内构建机访问 Grok Build API 可能失败。失败时会跳过 AI 审查，静态规则仍会跑。以后可把 `engine` 换成国内可用引擎。

本机如果只设置了 `GITEE_TOKEN`，也会被识别成 Gitee，从而不把未提交改动算进 diff。本地审查时不要导出这个变量。

## GitLab

`src/forges/gitlab.ts` 已留接口。接入时补 MR 评论，并另配有 `api` 权限的 token。`CI_JOB_TOKEN` 目前不能写评论。

比较起点可以读 `CI_MERGE_REQUEST_TARGET_BRANCH_NAME`。回写目前会返回「尚未实现」。

## CI 和本地的差别

| 项目 | 本地                     | CI                           |
| ---- | ------------------------ | ---------------------------- |
| diff | 含工作区和未跟踪文件     | 只含已提交的三点 diff        |
| 回写 | 不回写                   | GitHub PR / Gitee PR 可回写  |
| 密钥 | `utils/code-review/.env` | 平台 Secret                  |
| Node | 本机 22.13+              | GitHub workflow 使用 Node 22 |
