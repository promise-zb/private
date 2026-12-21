# 审查引擎

主流程只调用 `ReviewEngine.review()`。输入是仓库路径、diff 和静态规则结果，输出是统一 findings。

静态规则先跑。AI 引擎被要求不要重复静态规则已经报过的内容，也不要报纯风格问题。每条问题按 P1 / P2 / P3 分级：P1 必须处理，P2 应当处理，P3 备注不阻塞。

## 现有引擎

| id | 说明 |
| --- | --- |
| `cursor` | 默认。读 `CURSOR_API_KEY`，用 `@cursor/sdk` 的 local runtime |
| `none` | 只跑静态规则 |
| `workbuddy` | 占位。尚未接入 |

在 `.review.yml` 写 `engine: cursor`，或命令行 `--engine none`。

未知引擎 id 不会报错，会静默回退成 `none`。报告里的引擎字段会显示 `none`。

## cursor 引擎

Cursor 已改名为 Grok Build。代码和变量名没有改：

- 包名仍是 `@cursor/sdk`
- 环境变量仍是 `CURSOR_API_KEY`
- 引擎 id 仍是 `cursor`

运行条件：

1. 设置了 `CURSOR_API_KEY`
2. 这次 diff 里至少有一个文件

否则跳过 AI 审查，静态规则结果仍会保留。

调用方式是 `Agent.prompt()`，并显式传入：

- `apiKey`
- `model`：默认 `composer-2.5`，可用 `CURSOR_REVIEW_MODEL` 覆盖
- `local: { cwd }`：Agent 在当前仓库目录只读审查

需要 Node.js 22.13+。

### 密钥

必须使用 Grok Build 用户 API key 或服务账号 key。获取方式见 [setup.md](./setup.md)。

`xai-` 开头的是 Grok API key，不能用于这个引擎。

### 提示词和结果格式

引擎要求模型最后输出：

```text
FINDINGS_JSON:
[{"severity":"P1","file":"src/a.ts","line":10,"title":"...","detail":"当前这行有什么问题","snippet":"出问题的那一行","suggestion":"改后的写法"}]
```

解析规则：

- 取最后一次出现的 `FINDINGS_JSON:`
- 没有合法 JSON 数组时，整段原文会变成一条 `P3`，规则 id 为 `engine.raw`
- 缺字段时，严重程度回退为 `P2`，标题回退为「未命名问题」
- 旧值 `high` / `medium` / `low` / `info` 会分别映射成 `P1` / `P2` / `P3` / `P3`

送给模型的 patch 最多约 60000 字，静态规则摘要最多 30 条。更大的 diff 会被截断，AI 可能看不到全部改动。

### 失败时怎样

| 情况 | 行为 |
| --- | --- |
| 没配 key | 跳过，报告里写「未设置 CURSOR_API_KEY，已跳过 AI 审查」 |
| SDK 启动失败，例如 key 无效 | 跳过，报告里写「Cursor 启动失败：...」 |
| 跑起来了但状态不是 `finished` | 跳过，报告里写未完成状态 |
| 没有变更文件 | 不调用模型 |

这些情况都不会让 CLI 以失败退出。

## 换成 WorkBuddy 或其他引擎

1. 在 `src/engines/` 实现 `ReviewEngine`。
2. 在 `src/engines/index.ts` 登记。
3. 把 `.review.yml` 的 `engine` 改成新 id。
4. 新引擎自己读所需环境变量，不要改规则包和平台回写。
5. 更新本文档。

WorkBuddy / CodeBuddy 目前只返回「尚未接入」。以后接入时，国内 key 在 codebuddy.cn，海外 key 在 codebuddy.ai，环境变量是 `CODEBUDDY_API_KEY`。国内环境还可能需要 `CODEBUDDY_INTERNET_ENVIRONMENT=internal`。

Gitee Go 如果访问 Grok Build API 失败，优先换引擎，不必改 diff、规则和通知。
