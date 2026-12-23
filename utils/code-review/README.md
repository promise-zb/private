# code-review

自用的代码审查 CLI。本地、GitHub Actions、Gitee Go 跑同一条命令。不进站点构建，也不参与 Cloudflare 部署。

P1 / P2 没处理完时审查失败，不得合并。每条 P1 / P2 / P3 单独成卡，都可以 resolve。全部卡片 resolve 且复审通过后，由核准人提交核准。P3 不阻塞检查。不自动改代码，不自动 push。

## 文档

| 文档                                           | 内容                                               |
| ---------------------------------------------- | -------------------------------------------------- |
| [docs/guide.md](./docs/guide.md)               | 完整使用说明：流程、本地运行、触发方式、报告怎么读 |
| [docs/setup.md](./docs/setup.md)               | 密钥、企业微信、GitHub Secret、第一次上线          |
| [docs/config.md](./docs/config.md)             | `.review.yml`、忽略规则、命令行参数                |
| [docs/rules.md](./docs/rules.md)               | 规则包，以及如何增减语言规则                       |
| [docs/engines.md](./docs/engines.md)           | AI 引擎，以及如何换成 WorkBuddy 等                 |
| [docs/forges.md](./docs/forges.md)             | GitHub / Gitee / GitLab CI                         |
| [docs/notify.md](./docs/notify.md)             | 企业微信群通知                                     |
| [docs/troubleshoot.md](./docs/troubleshoot.md) | 常见问题                                           |

## 最快上手

需要 Node.js 22.13+。

```bash
pnpm install
cp utils/code-review/.env.example utils/code-review/.env
# 编辑 .env，填入 CURSOR_API_KEY 和 WECOM_WEBHOOK_URL
pnpm review -- --no-notify --no-publish
```

有 `CURSOR_API_KEY` 时会再跑 AI 审查；没有则只跑静态规则。`.env` 已被 git 忽略，不要提交。

## 这个仓库什么时候会自动审

工作流在 `.github/workflows/code-review.yml`。它必须先出现在远程仓库里，之后才会触发：

| 动作                                    | 会不会跑     | 结果发到哪                        |
| --------------------------------------- | ------------ | --------------------------------- |
| 开 Pull Request，自动勾选 `code-review` | 会           | 立刻发企业微信新 PR 消息；审查结束后再发结果消息和 PR 评论 |
| 重新勾选 `code-review` 标签             | 会，强制复检 | PR 评论 + 企业微信                |
| 在 PR 评论 `刷新审查`                   | 会，强制复检 | PR 评论 + 企业微信                |
| 往 PR 推新提交                          | 会，作为复检 | PR 评论 + 企业微信                |
| 审查中去掉 `code-review`                | 中止本次审查 | —                                 |
| 复检发现 P1 / P2 已消失                 | 检查通过     | 卡片全部 resolve 后核准，可以合并 |
| 仍有 P1 / P2                            | 检查失败     | 不得合并                          |
| PR 合并                                 | 不审查       | 企业微信群合并提醒                |
| 只 push，不开 PR                        | 不会         | —                                 |
| 推到 `main`                             | 不会         | —                                 |
| 本机执行 `pnpm review`                  | 会           | 终端；配了 webhook 也可发企业微信 |

新建 PR 会直接审查，并默认带上 `code-review` 标签。同仓库新建时会立刻向企业微信群发提醒，不用等审查结束。fork PR 只打标，不检出代码，`code-review` 检查失败。之后往 PR 推新提交也会复检。有 P1 / P2 时检查失败，不得合并。每条问题单独成卡，P1 / P2 / P3 都可以 resolve。处理完并推送后会自动复检；卡片全部 resolve 且复审通过后提交核准。P3 不阻塞检查。去掉标签只会中止当前进行中的审查。PR 合并后，会往企业微信群发一条合并提醒。直接 push 不会跑。要把合并真正拦住，需在仓库把 `code-review` 设为 `main` 的必过检查。

## 环境变量

| 变量 | 用途 |
| --- | --- |
| `CURSOR_API_KEY` | Grok Build SDK。变量名仍是这个，不要填 `xai-` 开头的 Grok API key |
| `CURSOR_REVIEW_MODEL` | 可选。默认 `composer-2.5` |
| `WECOM_WEBHOOK_URL` | 企业微信群机器人 |
| `GITHUB_TOKEN` | GitHub PR 评论和核准。Actions 会自动提供 |
| `GITEE_TOKEN` / `GITEE_OWNER` / `GITEE_REPO` / `GITEE_PR_NUMBER` | Gitee PR 评论 |

详细获取方式见 [docs/setup.md](./docs/setup.md)。
