# 规则包

规则包在 `src/rules/`。主流程只认 `RulePack`：

- `id`：配置里写的名字
- `detect`：这次变更要不要跑
- `run`：返回统一的 findings

规则包失败会变成 finding，不应中断整次审查。某个语言工具没装时，对应检查跳过。

## 现有规则包

| id | 何时运行 | 做什么 |
| --- | --- | --- |
| `generic` | 有非删除文件 | 扫 diff 新增行里的私钥、AWS Key、源码里的密钥、企业微信 Webhook、`eval`、`exec` / `execSync` |
| `javascript` | 改了 JS/TS | 仓库里有对应工具就跑 Oxlint、ESLint、Oxfmt、Prettier |
| `go` | 改了 `.go` | `gofmt`、`go vet`，有 `golangci-lint` 再跑它 |
| `rust` | 改了 `.rs` | `cargo fmt --check`、`cargo clippy -D warnings` |

在仓库 `.review.yml` 的 `rules` 里增减 id，即可开关。

## generic

只检查新增行，不检查删除行。命中后会带上文件和行号。

| 规则 id | 严重程度 | 检查内容 |
| --- | --- | --- |
| `generic.private-key` | P1 | `BEGIN PRIVATE KEY` 一类私钥头 |
| `generic.aws-key` | P1 | `AKIA` 开头的 AWS Access Key |
| `generic.generic-secret` | P1 | `api_key` / `secret` / `token` / `password` 被赋成较长字符串 |
| `generic.wecom-webhook` | P1 | 企业微信机器人 Webhook 写进了仓库 |
| `generic.eval` | P2 | 新增独立的 eval 调用。`self.eval(`、`fn eval(` 这类方法或函数定义不会报 |
| `generic.child-process-exec` | P2 | 新增独立的 shell exec 或 execSync 调用。`regex.exec` 不会报 |

这是启发式扫描，可能误报，也可能漏报。它不能替代正式的密钥扫描服务。

## javascript

识别 `.js`、`.jsx`、`.ts`、`.tsx`、`.mjs`、`.cjs`、`.mts`、`.cts`。

| 工具 | 何时运行 | 命令 |
| --- | --- | --- |
| Oxlint | 仓库根存在 `node_modules/.bin/oxlint` | 对变更文件执行 `oxlint` |
| ESLint | 根目录有 `eslint.config.js`、`.eslintrc.cjs` 或 `.eslintrc.json`，且本地有 eslint | 对变更文件执行 `eslint` |
| Oxfmt | 本地有 oxfmt | `oxfmt --check` 变更文件 |
| Prettier | 根目录有 `.prettierrc`、`.prettierrc.json` 或 `prettier.config.js`，且本地有 prettier | `prettier --check` 变更文件 |

这些检查从仓库根执行，使用根上的 `node_modules/.bin`。工具不存在就跳过，不会因此失败。

格式或 lint 失败时，finding 是仓库级的，详情里是工具输出，最多保留约 4000 字。Oxlint / ESLint 记为 P2，Oxfmt / Prettier 记为 P3。

## go

从变更的 `.go` 文件向上找 `go.mod`。找不到模块就跳过。

- `gofmt -l` 只检查变更的 `.go` 文件，记为 P3
- `go vet ./...` 检查整个模块，记为 P2
- 机器上有 `golangci-lint` 时再跑 `golangci-lint run`，记为 P2

因此一次很小的 Go 改动，也可能报出模块里原来就有的 vet / lint 问题。

## rust

从变更的 `.rs` 文件向上找 `Cargo.toml`。找不到或没有 `cargo` 就跳过。

- `cargo fmt --all -- --check`，记为 P3
- `cargo clippy --all-targets -- -D warnings`，记为 P2

这两条都针对整个 Cargo 工作区，不只针对这次改动的文件。

## 新增一个规则包

1. 新建 `src/rules/<id>.ts`，导出符合 `RulePack` 的对象。
2. 在 `src/rules/index.ts` 的 `rulePacks` 里登记。
3. 把 id 写进目标仓库的 `.review.yml`。
4. 补一条测试，至少覆盖 `detect` 或核心扫描逻辑。
5. 更新本文档的规则表。

约定：

- 不要把某个业务仓库的目录约定写进通用规则包。
- 仓库自己的忽略路径放 `.review.yml` 的 `ignore`。
- finding 使用统一字段：`severity`、`file`、`line`、`title`、`detail`、`source`、`ruleId`。
- 没有具体文件时，`file` 用空字符串，报告里会显示成仓库级。
