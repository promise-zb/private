# 通知

第一期只实现企业微信群机器人。个人微信群没有官方 webhook，不接入。微信小程序不能把服务器消息转发进群。微信服务号只能给关注用户发模板消息，发不到群里。

审查 CLI 直接请求企业微信 webhook，不经过 `backend/bot-server`。`bot-server` 是站点上的定时提醒服务，和审查不是同一条链路。

## 配置

设置环境变量 `WECOM_WEBHOOK_URL`。

- 本机：写在 `products/code-review/.env`
- GitHub：仓库 Secret，名字同样是 `WECOM_WEBHOOK_URL`

未设置时，审查照常跑，只是跳过通知。`.review.yml` 里 `notify: false`，或命令行加 `--no-notify`，也不会发送。

## 怎么拿到 webhook

1. 打开企业微信，进入目标群。
2. 右上角 `···` → 群机器人 → 添加机器人。
3. 复制 Webhook 地址，形如 `https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=...`。

这个地址相当于密码。泄露后删掉机器人重新添加。

建议单独建一个「Code Review」机器人，不要和上班/下班提醒共用。

## 消息长什么样

发送的是 markdown，正文最多 4000 字。内容包括：

- 仓库名
- 比较范围
- 问题总数和 high 数量
- 最多 8 条问题摘要
- 如果 AI 引擎被跳过，附上原因

超过 8 条时，会提示其余条目去看 CI 日志或 PR 评论。

企业微信机器人大约每分钟最多 20 条。正常一次审查只发一条。

## 怎么确认已经接通

本机配好 webhook 后执行：

```bash
pnpm review -- --engine none --no-publish --base HEAD
```

群里应出现一条 Code Review 摘要。如果标准错误打印「已发送企业微信通知」，说明接口返回成功。

## 以后加其他通道

实现发送函数后，在 `src/review.ts` 里按环境变量调用即可。不要把通知逻辑写进规则包或引擎。
