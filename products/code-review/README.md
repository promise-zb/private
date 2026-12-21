# code-review

自用的代码审查 CLI。本地、GitHub Actions、Gitee Go 跑同一条命令。不进站点构建，也不参与 Cloudflare 部署。

默认只报告问题，不阻断合并，不自动改代码，不自动 push。

## 文档

| 文档 | 内容 |
| --- | --- |
| [docs/guide.md](./docs/guide.md) | 完整使用说明：流程、本地运行、触发方式、报告怎么读 |
| [docs/setup.md](./docs/setup.md) | 密钥、企业微信、GitHub Secret、第一次上线 |
| [docs/config.md](./docs/config.md) | `.review.yml`、忽略规则、命令行参数 |
| [docs/rules.md](./docs/rules.md) | 规则包，以及如何增减语言规则 |
| [docs/engines.md](./docs/engines.md) | AI 引擎，以及如何换成 WorkBuddy 等 |
| [docs/forges.md](./docs/forges.md) | GitHub / Gitee / GitLab CI |
| [docs/notify.md](./docs/notify.md) | 企业微信群通知 |
| [docs/troubleshoot.md](./docs/troubleshoot.md) | 常见问题 |

## 最快上手

需要 Node.js 22.13+。

```bash
pnpm install
cp products/code-review/.env.example products/code-review/.env
# 编辑 .env，填入 CURSOR_API_KEY 和 WECOM_WEBHOOK_URL
pnpm review -- --no-notify --no-publish
```

有 `CURSOR_API_KEY` 时会再跑 AI 审查；没有则只跑静态规则。`.env` 已被 git 忽略，不要提交。

## 这个仓库什么时候会自动审

工作流在 `.github/workflows/code-review.yml`。它必须先出现在远程仓库里，之后才会触发：

| 动作 | 会不会跑 | 结果发到哪 |
| --- | --- | --- |
| 开 Pull Request，自动勾选 `code-review` | 会 | PR 评论 + 企业微信 |
| 重新勾选 `code-review` 标签 | 会 | PR 评论 + 企业微信 |
| 审查中去掉 `code-review`，或往 PR 推新提交 | 中止本次审查 | — |
| 推了新提交后，标签仍保持勾选 | 不会自动再审 | 需先去掉再勾选 `code-review` |
| PR 合并 | 不审查 | 企业微信群合并提醒 |
| 只 push，不开 PR | 不会 | — |
| 推到 `main` | 不会 | — |
| 本机执行 `pnpm review` | 会 | 终端；配了 webhook 也可发企业微信 |

CI 只在勾选 `code-review` 时审查。新建 PR 会默认带上这个标签。审查过程中去掉标签，或往 PR 推了新提交，会中止本次审查；之后要先去掉再重新勾选 `code-review` 才会再审。PR 合并后，会往企业微信群发一条合并提醒。直接 push 不会跑。

## 环境变量

| 变量 | 用途 |
| --- | --- |
| `CURSOR_API_KEY` | Grok Build SDK。变量名仍是这个，不要填 `xai-` 开头的 Grok API key |
| `CURSOR_REVIEW_MODEL` | 可选。默认 `composer-2.5` |
| `WECOM_WEBHOOK_URL` | 企业微信群机器人 |
| `GITHUB_TOKEN` | GitHub PR 评论。Actions 会自动提供 |
| `GITEE_TOKEN` / `GITEE_OWNER` / `GITEE_REPO` / `GITEE_PR_NUMBER` | Gitee PR 评论 |

详细获取方式见 [docs/setup.md](./docs/setup.md)。
