# 配置与上线

审查可以在没有任何密钥时先跑静态规则。要做 AI 审查、发企业微信、在 PR 上留评论，再按下面补齐。

密钥只放本机 `.env` 或 CI Secret，不要写进代码，不要提交，不要发到公开地方。

## 需要准备什么

| 用途 | 你要提供的东西 | 本机放哪 | GitHub 放哪 |
| --- | --- | --- | --- |
| AI 审查 | Grok Build 用户 API key | `utils/code-review/.env` 的 `CURSOR_API_KEY` | Secret `CURSOR_API_KEY` |
| 群通知 | 企业微信群机器人 Webhook | 同上，`WECOM_WEBHOOK_URL` | Secret `WECOM_WEBHOOK_URL` |
| GitHub PR 评论 | 不用另建 | 本地不回写 | Actions 自动提供 `GITHUB_TOKEN` |
| GitHub 核准人 | 可选。GitHub App，显示名尽量接近 `code-bot` | 不用 | Secret `CODE_BOT_APP_ID`、`CODE_BOT_PRIVATE_KEY` |

没有 AI key 时，静态规则照常跑。没有 webhook 时，审查照常跑，只是不发群消息。

## 1. 创建 Grok Build API key

Cursor 已改名为 Grok Build。审查引擎仍使用 `@cursor/sdk`，环境变量名仍是 `CURSOR_API_KEY`。

要用的是 **Grok Build 控制台里的用户 API key**，用来跑 SDK / Agent。

不要用下面这些：

- `xai-` 开头的 Grok API key。它能调 `api.x.ai`，SDK 会返回 `Invalid User API Key`。
- 团队 Admin key。SDK 目前不接受。

创建步骤：

1. 打开 [grok.com/dashboard](https://grok.com/dashboard)。
2. 进入 **API Keys**。
3. 在 User 页新建个人 key。名称可写成 `git-ci` 或 `code-review`。
4. 权限勾选能运行 SDK / agents 的项。
5. 创建后完整密钥只显示一次，立刻复制。

旧 key 可能仍是 `cursor_` 开头。新 key 实测可以是 `grok_` 开头。以 SDK 能否列出模型为准，不要只看前缀。

本机写入：

```bash
# utils/code-review/.env
CURSOR_API_KEY=这里填完整密钥
```

可选：用 `CURSOR_REVIEW_MODEL` 指定模型，默认 `composer-2.5`。

## 2. 创建企业微信机器人

1. 打开企业微信，进入要收审查结果的群。
2. 右上角 `···` → **群机器人** → **添加机器人**。
3. 复制 Webhook，形如 `https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=...`。

建议单独建一个「Code Review」机器人。不要复用 `backend/bot-server` 里上班、下班提醒的 webhook，否则审查结果会和考勤消息混在一起。头像用 `utils/code-review/assets/code_bot_avatar.jpg`。

Webhook 相当于密码。泄露后删掉机器人，再重新添加。

本机写入：

```bash
# utils/code-review/.env
WECOM_WEBHOOK_URL=https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=...
```

本地文件从模板复制：

```bash
cp utils/code-review/.env.example utils/code-review/.env
```

`.env` 已在 `.gitignore` 中。

## 3. 配置 GitHub Secret

打开仓库 **Settings → Secrets and variables → Actions**。

放在 **Repository secrets**，不要放到 Environment secrets。

需要新建：

| Name                   | Value                             |
| ---------------------- | --------------------------------- |
| `CURSOR_API_KEY`       | Grok Build 用户 API key           |
| `WECOM_WEBHOOK_URL`    | 企业微信机器人 Webhook            |
| `CODE_BOT_APP_ID`      | 可选。审查用 GitHub App 的 App ID |
| `CODE_BOT_PRIVATE_KEY` | 可选。该 App 的私钥全文           |

`GITHUB_TOKEN` 不用建。workflow 已声明：

```yaml
permissions:
  contents: read
  pull-requests: write
  issues: write
```

Secret 配好后，还要把审查代码推到远程，CI 才能读到工作流。

## 4. 第一次让 CI 跑起来

当前如果这些文件还只在本地，需要先提交并推送：

- `utils/code-review/`
- `.review.yml`
- `.github/workflows/code-review.yml`
- 根目录 `package.json`、`pnpm-workspace.yaml`、`pnpm-lock.yaml` 等相关改动

不要提交 `utils/code-review/.env`。

工作流推到远程之后：

1. 打开仓库 **Actions**，确认出现 **Code Review**。
2. 开一个 Pull Request。工作流会默认打上 `code-review` 标签，然后触发审查。fork PR 也会自动打标。
3. 企业微信群应收到摘要，PR 上应出现评论。
4. 有 P1 / P2 时，Actions 里的 `code-review` 检查失败。处理完并推送后会自动复检。
5. 在仓库 **Settings → Branches** 把 `code-review` 设为 `main` 的必过检查，否则检查失败时仍能点合并。
6. 在仓库 **Settings → Actions → General → Workflow permissions** 打开 **Allow GitHub Actions to create and approve pull requests**，否则复审通过后无法提交核准。
7. 审查中去掉 `code-review` 会中止本次审查。只 push、不开 PR，也不会跑。
8. PR 合并后，企业微信群应再收到一条「PR 已合并」消息。
9. GitHub 上用户名 `code-bot` 已被占用，不能再注册同名账号或同名 GitHub App。未配置独立 App 时，评论和核准显示为 `github-actions[bot]`。若要单独的核准人头像，新建一个名称可用的 GitHub App，把 App ID 和私钥配进上面两个 Secret，并把 App 安装到本仓库。

也可以在 Actions 里手动运行 **Code Review**。手动运行时如果没有可用的 base，会比较 `HEAD~1`。

## 5. 本机先验证

```bash
pnpm install
pnpm review -- --engine none --no-notify --no-publish --base HEAD
pnpm review -- --no-publish --base HEAD
```

第一条只看静态规则。第二条会走 AI 审查；如果 `.env` 里有 webhook，也会发企业微信。只想看报告、不想刷群时，加上 `--no-notify`。

## Gitee 还要额外准备

Gitee 评论需要：

- `GITEE_TOKEN`
- `GITEE_OWNER`
- `GITEE_REPO`
- `GITEE_PR_NUMBER`

并设置 `GITEE_GO=true`。账号要先开通 Gitee Go，并绑定手机号。国内构建机访问 Grok Build API 可能失败；失败时会跳过 AI 审查，静态规则仍会跑。详见 [forges.md](./forges.md)。
