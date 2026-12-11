# 3. 本仓库的 TypeScript

根 `package.json` 和 `@packages/openapi`：**`typescript: ~6.0.3`**（仍是 JavaScript 版 `tsc`，带编译器接口）。共享配置在 `packages/ts-config/`。

已经显式开了 `strict`、`module: ESNext`、`noUncheckedSideEffectImports`。别名只用 `paths`（`./src/*`）。6 把 `baseUrl` 标成弃用，7 会直接删掉，所以这里不再写。`@hey-api/openapi-ts` 直接使用这份 6.0.3。

## 3.1 `tsconfig.base.json`（摘）

- `target` / `module`: `ESNext`
- `moduleResolution`: **`bundler`（≥5.0）**
- `allowImportingTsExtensions`: true
- `verbatimModuleSyntax`: true → 类型用 `import type`
- `erasableSyntaxOnly`: true（**≥5.8**）→ 不要 `enum` / `namespace` / constructor 参数属性
- `noEmit`: true
- `strict`: true
- `jsx` 在 frontend 配置里：`react-jsx`（React **≥17** 新运行时）

## 3.2 实践约定

1. 组件 props 用 `type`/`interface`，不要 `React.FC` 硬套。
2. 从 `@packages/openapi` 生成的 SDK 已经是 TS，不要再 `any` 包一层。
3. 只在真正逃逸时用 `as`，优先收窄。
4. 别名 `@` 改 tsconfig **和** `vite.config.ts` 的 `resolve.alias`。
5. `pnpm typecheck` → turbo 跑各 app 的 `tsc -b --noEmit`。

## 3.3 停在 6.0.3

1. 不升 7。7.0 没有稳定的 `import 'typescript'`，`@hey-api/openapi-ts` 的稳定版还要这套接口。
2. 删掉 `baseUrl`，`paths` 改成以 `./` 开头，避免 6 的弃用警告。
3. `Deno.serve` 的声明补上「选项在前、处理函数在后」这一重载。
