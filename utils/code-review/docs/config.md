# 配置

每个被审查的仓库可以在**该仓库根目录**放 `.review.yml` 或 `.review.yaml`。CLI 会先定位 git 根，再读这份文件。

没有配置文件时，使用内置默认值。

## 本仓库当前配置

```yaml
engine: cursor
rules:
  - generic
  - javascript
  - go
  - rust
ignore:
  - utils/wechat-account-article/collections/**
  - apps/desktop/office-engine/target/**
  - apps/console/blog/src/guides/**
notify: true
publish: true
```

## 字段

| 字段      | 默认值                                | 说明                                                 |
| --------- | ------------------------------------- | ---------------------------------------------------- |
| `engine`  | `cursor`                              | `cursor`、`none`、`workbuddy`。未知值会回退成 `none` |
| `rules`   | `generic`、`javascript`、`go`、`rust` | 要启用的规则包 id                                    |
| `ignore`  | 见下方默认忽略                        | 额外忽略路径。会追加到默认忽略后面，不会替换默认值   |
| `notify`  | `true`                                | 是否发送企业微信。只有显式写成 `false` 才关闭        |
| `publish` | `true`                                | 是否回写代码平台。本地运行时回写本身就是空操作       |

命令行可以覆盖其中三项：

| 参数 | 作用 |
| --- | --- |
| `--engine <id>` | 覆盖 `engine` |
| `--no-notify` | 这次不发企业微信 |
| `--no-publish` | 这次不回写 PR / MR |
| `--notify-opened` | 读取 GitHub 的 PR 打开或推送事件；同仓库且还没发过「新 PR」时向企业微信群发提醒，发出后打上 `wecom-opened`。标签没打上时才补一条隐藏标记评论。已经发出、只是标记没写上时不再重发。复检时读不到发送状态会跳过补发 |
| `--notify-merged` | 读取 GitHub 的 PR 关闭事件；若已合并，则向企业微信群发合并提醒。不能和 `--notify-opened` 同时使用 |
| `--base <ref>` | 指定比较起点 |
| `--cwd <dir>` | 指定从哪个目录向上找 git 根 |
| `-h` / `--help` | 打印用法 |

## 默认忽略

即使 `.review.yml` 没写，也会忽略：

- `pnpm-lock.yaml`
- `package-lock.json`
- `yarn.lock`
- `Cargo.lock`
- `dist/**`
- `node_modules/**`
- `*.min.js`
- `*.min.css`

## ignore 怎么写

当前只支持这几种简单写法：

| 写法         | 含义                                  | 例子                                         |
| ------------ | ------------------------------------- | -------------------------------------------- |
| `目录/**`    | 该目录及其下面所有文件                | `dist/**`、`apps/console/blog/src/guides/**` |
| `*.ext`      | 任意路径上该后缀的文件                | `*.min.js`                                   |
| 完整相对路径 | 精确匹配，或匹配以 `/路径` 结尾的文件 | `pnpm-lock.yaml`                             |

不支持 `**/*.test.ts` 这种中间通配。需要忽略一类测试文件时，把目录写成 `某个目录/**`，或等以后扩展匹配规则。

路径一律用仓库根开始的相对路径，分隔符用 `/`。

## 推荐写法

业务仓库自己决定忽略什么，例如：

```yaml
engine: cursor
rules:
  - generic
  - javascript
ignore:
  - coverage/**
  - docs/generated/**
notify: true
publish: true
```

只想在 CI 里通知、本地手动跑时自己看报告，可以保持 `notify: true`，本地命令加 `--no-notify`。

只做静态检查、先不消耗 AI 额度时，把 `engine` 设为 `none`，或运行时加 `--engine none`。
