# 通知

第一期只实现企业微信群机器人。个人微信群没有官方 webhook，不接入。微信小程序不能把服务器消息转发进群。微信服务号只能给关注用户发模板消息，发不到群里。

审查 CLI 直接请求企业微信 webhook，不经过 `backend/bot-server`。`bot-server` 是站点上的定时提醒服务，和审查不是同一条链路。

## 配置

设置环境变量 `WECOM_WEBHOOK_URL`。

- 本机：写在 `utils/code-review/.env`
- GitHub：仓库 Secret，名字同样是 `WECOM_WEBHOOK_URL`

未设置时，审查照常跑，只是跳过通知。`.review.yml` 里 `notify: false`，或命令行加 `--no-notify`，也不会发送。

## 怎么拿到 webhook

1. 打开企业微信，进入目标群。
2. 右上角 `···` → 群机器人 → 添加机器人。
3. 复制 Webhook 地址，形如 `https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=...`。

这个地址相当于密码。泄露后删掉机器人重新添加。

建议单独建一个「Code Review」机器人，不要和上班/下班提醒共用。头像用 `utils/code-review/assets/code_bot_avatar.jpg`。

## 消息长什么样

群消息用企业微信普通 `markdown`。第一行用二级标题放大，内容是加粗的 **PR**，接着是可点击的 `!编号`，状态文字按结果上色；中间用引用展示审查结果的 P1 / P2 / P3 计数和完整 PR 标题，引用上下各留一行空行；最后一行写出对应的人：已映射企业微信账号时真正 `@`，未映射时仍写出 GitHub 登录名。点 `!编号` 打开 PR。待处理用橙红色，通过和合并用绿色。

同仓库新建 PR 时，群里会立刻收到「新 PR · 请及时处理」，不用等审查结束。审查任务会等这条通知发完再发结果，避免两条消息乱序。fork PR 不发这张消息。审查结束后再发结果：仍有 P1 / P2 时是「PR 已评论，请处理」「PR 已更新 · 请再次处理」或「已刷新审查 · 请再次处理」；还有审查卡片时是「完成一轮评审，请先处理审查卡片」；复检通过是「PR 复检通过，可以合并」。

GitHub 账号 `promise-zb` 对应企业微信 `Promise`。没有映射时群消息仍保留 GitHub 登录名。详细问题看 PR 评论。只有 P3 时不阻塞。PR 合并后再发「PR 已合并」。

## 怎么确认已经接通

本机配好 webhook 后执行：

```bash
pnpm review -- --engine none --no-publish --base HEAD
```

当前如果是 Pull Request，群里应出现审查消息。如果标准错误打印「已发送企业微信通知」，说明接口返回成功。本地不是 PR 时会跳过群通知。

## 以后加其他通道

实现发送函数后，在 `src/review.ts` 里按环境变量调用即可。不要把通知逻辑写进规则包或引擎。
