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

建议单独建一个「Code Review」机器人，不要和上班/下班提醒共用。头像用 `products/code-review/assets/code_bot_avatar.jpg`。

## 消息长什么样

群里先发一张状态卡片，再发一条短 markdown。卡片按结果分色：有 high 时来源文字为红，有其他问题时为灰，通过或合并时为绿。标题类似飞书的「请处理 · Code Review」「已通过 · Code Review」「PR 已合并」，正文只放提交说明和前 3 条问题标题，底部是「查看变更」「Pipeline」「日志」。

markdown 用橙红、绿色和灰色区分状态，同样只展开前 3 条，并带上短路径、当前改动和建议改法。其余条目看 PR 评论。密钥类命中会打码。

企业微信群机器人不能做飞书那种整条彩色标题底，颜色只能用卡片来源色和 markdown 的绿、灰、橙红。一次审查会发卡片和 markdown。PR 合并后再发一张绿色「PR 已合并」卡片和一条短消息。

## 怎么确认已经接通

本机配好 webhook 后执行：

```bash
pnpm review -- --engine none --no-publish --base HEAD
```

群里应出现一条 Code Review 摘要。如果标准错误打印「已发送企业微信通知」，说明接口返回成功。

## 以后加其他通道

实现发送函数后，在 `src/review.ts` 里按环境变量调用即可。不要把通知逻辑写进规则包或引擎。
