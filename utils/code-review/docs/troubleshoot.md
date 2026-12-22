# 常见问题

## 推了代码，Actions 里没有 Code Review

按这个顺序查：

1. `.github/workflows/code-review.yml` 是否已经在远程默认分支上。只存在于本地时，开 PR 也不会触发。
2. 这次有没有开 Pull Request。只 push、不开 PR，包括推到 `main`，都不会跑。往已有 PR 推新提交会自动复检。fork PR 也会自动打标，但不会检出代码，`code-review` 检查会失败。如果没打上，到 Actions 里看 `label` 任务是否失败。
3. 仓库 Actions 是否被关闭。
4. workflow 文件是否有语法错误。到 Actions 页面看有没有失败的 workflow 记录。

## 推了新代码，Code Review 没有再跑

先看 Actions 里有没有一条名字是 `.github/workflows/code-review.yml`、结论是失败、而且没有任务的运行。有的话，workflow 文件本身无效，推送和改标签都不会真正审查。常见原因是 `if` 里写了 `secrets`。

workflow 有效时，往 PR 推新提交会中止上一轮审查并自动复检。去掉 `code-review` 只会中止当前进行中的那次审查。重新勾选这个标签，或在 PR 评论 `刷新审查`，会强制再跑。评论触发要等 workflow 已经在默认分支上。

## PR 合并了，群里没有消息

1. 仓库 Secret 是否配置了 `WECOM_WEBHOOK_URL`。
2. Actions 里有没有 `notify_merged` 这次运行。
3. 这次是合并，不是直接关闭 PR。关闭但未合并时不会发。

## CI 跑了，但没有 AI 审查

看报告里的「引擎说明」：

- `未设置 CURSOR_API_KEY`：GitHub Secret 没配，或名字不是这个。
- `Invalid User API Key`：填成了 `xai-` 开头的 Grok API key，或复制了不完整的密钥。
- 其他启动失败：看完整错误。常见原因是 Secret 有空格、key 过期、账户没有 SDK 权限。

Secret 必须放在 Repository secrets。Environment secrets 不会自动注入当前 workflow。

## CI 跑了，群里没消息

1. Secret `WECOM_WEBHOOK_URL` 是否存在。
2. `.review.yml` 是否把 `notify` 设成了 `false`。
3. 标准错误是否打印「已发送企业微信通知」。如果是「企业微信通知失败」，看返回的 `errmsg`。
4. 机器人是否还在目标群里。Webhook 被重置后，旧地址会失效。
5. 新建 PR 后如果立刻又推送，先看复检任务有没有补发「新 PR」。已经有 `wecom-opened` 标签、标记评论或审查总结时不会再发这张消息。上一次通知步骤已经成功时，即使标记没写上也不会重发。审查总结如果写在 issue 评论里，也算已经审查过。

## 本地提示跳过企业微信

CLI 只自动读取 `utils/code-review/.env`。确认文件里有：

```bash
WECOM_WEBHOOK_URL=https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=...
```

如果当前 shell 里已经有一个空的 `WECOM_WEBHOOK_URL`，`.env` 不会覆盖它。先 `unset WECOM_WEBHOOK_URL` 再跑。

## 本地审查是 0 个文件

可能原因：

- `--base HEAD` 且工作区干净，也没有未跟踪文件。
- 改动全被 `ignore` 掉了。
- 当前目录不是 git 仓库。
- 本机设置了 `GITEE_TOKEN` 或 `GITHUB_ACTIONS=true`，CLI 以为自己在 CI 里，于是不看未提交改动。

先看 `git status`，再决定是换 `--base`，还是清掉这些环境变量。

## 报告里引擎是 none，但我配了 cursor

检查 `.review.yml` 或 `--engine` 是否写错。未知引擎 id 会回退成 `none`，不会直接报错。

## Oxfmt / ESLint 报了仓库级问题

JavaScript 规则把工具输出整段放进一条 finding，所以位置会显示「仓库级」。按详情里的文件列表修即可。

本仓库如果 `utils/code-review/src/env.ts` 被 Oxfmt 报格式不一致，在仓库根执行格式化后再审。

## Go / Rust 报了这次没改的文件

这是当前实现：`go vet ./...`、`golangci-lint run`、`cargo fmt --all`、`cargo clippy --all-targets` 都按模块或工作区跑。小改动也可能带出旧问题。

## 审查报了 P1 / P2，但 GitHub 仍能合并

`code-review` 检查失败后，如果仓库没有把这项检查设为 `main` 的必过检查，GitHub 仍允许点合并。到 **Settings → Branches** 打开保护，并勾选 `code-review`。

只有 P3 时检查会通过，这是预期行为。P3 不阻塞合并。复检确认已修复的卡片会由机器人回复并 resolve。仍存在的 P3 需要手动 resolve，并且没有 P1 / P2，才会出现核准。

## 机器人回复了已修复，卡片仍未 resolve

审查任务的 `GITHUB_TOKEN` 需要 `contents: write`。只有 `pull-requests: write` 时可以回复「复检确认已修复。」，`resolveReviewThread` 会被拒绝，卡片保持展开。

## 复审通过了，但 PR 上没有核准

1. 是否还有未 resolve 的审查卡片。
2. 仓库是否打开 **Allow GitHub Actions to create and approve pull requests**。
3. 当前是不是 Pull Request。手动运行且没有 PR 时不会核准。

## Gitee 上 AI 审查被跳过

国内云构建访问 Grok Build API 可能失败。静态规则仍会执行。需要稳定 AI 审查时，把引擎换成国内可用实现，见 [engines.md](./engines.md)。

## 手动运行 workflow，审查范围不对

`workflow_dispatch` 没有 PR base。workflow 会退回 `HEAD~1`，只看最近一次提交。要审整个 MR，开 Pull Request。
