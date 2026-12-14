# 1. TypeScript 版本时间线

这张表回答一件事：某个写法从哪一版开始有。版本号和年份以这张表为准。本仓库锁的是表里 **6.0** 那一行，`typescript: ~6.0.3`。

| 版本 | 时间 | 一句话 |
| --- | --- | --- |
| 1.0 | 2014 | 标注 JS 的超集 |
| **2.0** | 2016 | `null` 检查（`--strictNullChecks`） |
| 2.1 | 2016 | `keyof` / mapped types |
| 2.8 | 2018 | 条件类型 `T extends U ? X : Y` |
| **3.0** | 2018 | Project References、`unknown`、剩余元组 |
| 3.7 | 2019 | 可选链 `?.`、空值合并 `??`、assertion functions |
| 3.8 | 2020 | `import type` / `export type` |
| **4.0** | 2020 | 可变元组、class 属性推断 |
| 4.1 | 2020 | 模板字面量类型、key remapping |
| 4.5 | 2021 | `Awaited<T>`、`.mts/.cts` |
| **4.9** | 2022-11 | **`satisfies` 操作符** |
| **5.0** | 2023-03 | 标准装饰器、`const` 类型参数、**`moduleResolution: "bundler"`**、`verbatimModuleSyntax` |
| 5.4 | 2024 | `NoInfer<T>` |
| 5.5 | 2024 | 推断类型谓词、`isolatedDeclarations` 起步 |
| 5.8 | 2025 | **`erasableSyntaxOnly`**（禁 enum/namespace 等擦不掉的语法） |
| 5.9 | 2025 | 5.x 收官 |
| **6.0** | 2026-03 | **过渡大版本**：改默认值、弃用旧 flag；类型系统与 5.9 仍同源（JS `tsc`）。本仓库锁 `~6.0.3` |
| **7.0** | 2026-07 | **Go 原生移植**；检查结果对齐 6.0；全量检查大约快 8–12 倍；**7.0 无稳定编译器 API**（计划 7.1） |

## 入门

### 先看 6.0 那一行

查「我们这版有没有」时，从 **6.0（2026-03）** 往上读，确认锁的是 `~6.0.3`。

```json
{
  "devDependencies": {
    "typescript": "~6.0.3"
  }
}
```

`~6.0.3` 停在 6.0 的补丁号上。类型语法和 5.9 同源，细节在 [类型系统](./02-type-system.md)。为什么不升 7，见 [6.0 与 7.0](./05-ts-6-and-7.md)。

### 1.0：给 JavaScript 加标注

1.0（2014）把类型写在 JavaScript 旁边。检查完之后类型会被擦掉。

```ts
function add(a: number, b: number) {
  return a + b;
}
```

参数上的 `: number` 就是从这一版开始的标注。写法见 [类型系统](./02-type-system.md) 的入门。

### 2.0：null 要单独写进类型

2.0（2016）加上 `--strictNullChecks`。`null` 不能再赋给 `string`。6/7 里 `strict` 默认把这项打开。

```ts
function len(text: string) {
  return text.length;
}
```

`len(null)` 会在检查期报错。允许空时写成 `string | null`。开关本身见 [编译选项与工程](./03-compiler-and-project.md)。

## 初级

### 2.1：keyof 和映射类型

2.1（2016）可以用 `keyof` 取出全部键，再用映射把每个字段重写一遍。

```ts
type User = { id: string; name: string };
type Keys = keyof User;
type Nullable = { [Key in Keys]: User[Key] | null };
```

`Keys` 是 `'id' | 'name'`。展开写在 [类型系统](./02-type-system.md) 的中级。

### 2.8：条件类型

2.8（2018）可以用 `T extends U ? X : Y` 按「能不能赋给」选结果，并用 `infer` 抽出一部分。

```ts
type Unpack<T> = T extends Promise<infer R> ? R : T;
```

页面上的异步函数直接写 `Promise<User>` 即可。`infer` 的分配规则在 [类型系统](./02-type-system.md) 的高级，日常页面先用不上。

### 3.0：unknown、剩余元组、Project References

3.0（2018）同时带来三件：`unknown`、元组末尾的剩余元素、以及把多个 `tsconfig` 串起来的 Project References。

```ts
function show(value: unknown) {
  if (typeof value === 'string') return value.toUpperCase();
  return '';
}
```

`unknown` 先收窄再用，见 [类型系统](./02-type-system.md)。Project References 和 `composite` 见 [编译选项与工程](./03-compiler-and-project.md) 的高级。本仓库的 json 里没有 `references`。

### 3.7：可选链、空值合并、断言函数

3.7（2019）的 `?.` 和 `??` 已经是 JavaScript 里的普通写法。同一版还可以写 `asserts value is string`。

```ts
function upper(name?: string) {
  return name?.toUpperCase() ?? '';
}
```

断言函数的例子在 [类型系统](./02-type-system.md)。`?.` 不用为了 6 重新学。

### 3.8：import type

3.8（2020）把类型导入和运行时导入分开。`verbatimModuleSyntax`（5.0）会强制使用这种写法。

```ts
import type { User } from './user';
```

本仓库打开了 `verbatimModuleSyntax`，类型要用 `import type`。见 [类型系统](./02-type-system.md) 和 [和本仓库](./04-this-repo.md)。

### 4.0：可变元组和类字段推断

4.0（2020）允许剩余元素出现在元组中间或开头，类的字段也可以从初值推断类型。

```ts
type Row = [string, ...number[], boolean];
```

末尾的剩余元组从 3.0 就会写。中间也能展开，是 4.0 加上的。元组写法见 [类型系统](./02-type-system.md)。

## 中级

### 4.1：模板字面量、key remapping、react-jsx

4.1（2020）能把字符串类型拼起来，映射时用 `as` 改键名。JSX 的 `react-jsx` 也从这一支配合 React 17 使用。

```ts
type Click = `on${Capitalize<'click'>}`;
```

`Click` 是 `'onClick'`。键名重写和 JSX 选项分别在 [类型系统](./02-type-system.md) 与 [编译选项与工程](./03-compiler-and-project.md)。

### 4.5：Awaited

4.5（2021）的 `Awaited<T>` 把 Promise 剥掉。同一时期有了 `.mts` / `.cts` 这两种扩展名，用来标明模块格式。

```ts
type User = { id: string };
type Loaded = Awaited<Promise<User>>;
```

`Loaded` 是 `User`。工具类型表在 [类型系统](./02-type-system.md)。

### 4.9：satisfies

4.9（2022-11）的 `satisfies` 检查形状，同时把更具体的字面量留下来。

```ts
const cfg = { port: 80 } as const satisfies { port: number };
```

`port` 仍是字面量 `80`。和 `as`、`as const` 的差别见 [类型系统](./02-type-system.md)。

### 5.0：const 类型参数、bundler、verbatimModuleSyntax

5.0（2023-03）带来 `const` 类型参数、`moduleResolution: "bundler"`、`verbatimModuleSyntax`，以及标准装饰器。

```ts
function keep<const T extends readonly string[]>(list: T) {
  return list;
}
```

Vite 应用把 `moduleResolution` 设成 `bundler`。本仓库就是这样，见 [编译选项与工程](./03-compiler-and-project.md) 和 [和本仓库](./04-this-repo.md)。

### 5.4：NoInfer

5.4（2024）的 `NoInfer<T>` 让某个参数不参与推断，避免它把类型带宽。

```ts
function pad<T>(value: T, extra: NoInfer<T>[]) {
  return extra[0] ?? value;
}
```

`extra` 跟着 `value` 走，不会反过来把 `T` 推断成更宽的联合。它是泛型上的一个约束，泛型本身见 [类型系统](./02-type-system.md)。

### 5.5：推断类型谓词，isolatedDeclarations 起步

5.5（2024）能在一些简单函数上自己推断出 `value is Cat`。`isolatedDeclarations` 要求导出的类型写明确，方便单独生成声明文件。

```ts
function isString(value: unknown) {
  return typeof value === 'string';
}
```

在 5.5 之后，这个函数可以被推断成类型谓词。手写谓词的形式见 [类型系统](./02-type-system.md)。本仓库 `noEmit`，不靠 `tsc` 写 `.d.ts`，见 [编译选项与工程](./03-compiler-and-project.md)。

### 5.8：erasableSyntaxOnly

5.8（2025）的 `erasableSyntaxOnly` 只允许能被抹掉的语法。`enum`、`namespace`、构造函数参数属性会被拒绝。

```ts
type Status = 'on' | 'off';
```

本仓库在 `tsconfig.base.json` 里打开了它。状态用字面量联合。见 [和本仓库](./04-this-repo.md)。

### 5.9：5.x 收官

5.9（2025）是 5.x 的最后一档。类型系统接到 6.0 时仍是同源的，没有另起一套语法。

```json
{
  "compilerOptions": {
    "strict": true,
    "moduleResolution": "bundler"
  }
}
```

从 5.9 往 6 走，要准备的是默认值和弃用项，不是重学联合和泛型。对照表在下面，说明在 [6.0 与 7.0](./05-ts-6-and-7.md)。

### 6.0 改了哪些默认值

6.0（2026-03）仍是 JavaScript 写的 `tsc`。json 里没写这些选项时，行为会换成新默认。7 继承同一套。

| 选项 | 5.x 缺省 | **≥6.0（7 继承）** |
| --- | --- | --- |
| `strict` | `false` | **`true`** |
| `module` | 常被推断成 `commonjs` 一类 | **`esnext`** |
| `target` | 偏老 | 当前稳定 ES（紧挨着 `esnext` 的那一档，如 ES2025） |
| `noUncheckedSideEffectImports` | 关 | **开** |
| `libReplacement` | 开 | **关** |
| `stableTypeOrdering` | 可关 | **开且 7 不能关** |
| `rootDir` | 推断公共根 | **默认为 `./`（tsconfig 所在目录）** |
| `types` | 自动收 `node_modules/@types` | **默认 `[]`，要全局类型必须显式列出**（旧行为 `"types": ["*"]`） |

```json
{
  "compilerOptions": {
    "strict": true,
    "module": "ESNext",
    "types": ["vite/client"]
  }
}
```

每一项在检查里做什么，见 [编译选项与工程](./03-compiler-and-project.md)。本仓库实际写上的值，见 [和本仓库](./04-this-repo.md)。

## 高级

日常页面先用不上这一层。它只说明 7.0 换了什么，以及升上去之前表里的 6.0 要先过一遍。

### 6.0 弃用 baseUrl

6.0 把 `baseUrl` 标成弃用。`paths` 的目标以 `./` 开头。7.0 会删掉 `baseUrl`。

```json
{
  "compilerOptions": {
    "paths": { "@/*": ["./src/*"] }
  }
}
```

`"ignoreDeprecations": "6.0"` 可以暂时压住这类警告。被压住的选项到 7.0 会变成硬错误。本仓库的 json 里已经没有 `baseUrl`。清理顺序见 [6.0 与 7.0](./05-ts-6-and-7.md)。

### 7.0：同一套检查，换成 Go

7.0（2026-07）是 Go 原生编译器。检查结果对齐 6.0。全量检查大约快 8–12 倍。稳定版还没有 `import 'typescript'` 这套接口，计划在 7.1 另给一套 API。

```json
{
  "devDependencies": {
    "typescript": "~6.0.3"
  }
}
```

本仓库停在这一行。`@hey-api/openapi-ts` 要用现在这份编译器接口。并行旗标 `--checkers`、`--builders` 只在 7 的原生 `tsc` 上，见 [6.0 与 7.0](./05-ts-6-and-7.md)。

## 看完你应该能

- 在文首的表里指出本仓库的版本：6.0，2026-03，锁 `~6.0.3`。
- 说出 `satisfies` 从 4.9、`bundler` 从 5.0、`erasableSyntaxOnly` 从 5.8，并打开对应的章。
- 用 6.0 的默认值表解释「没写某个选项时，6 会假定什么」。
- 说明不能把依赖改成 `typescript@^7`：稳定版还没有 `import 'typescript'`。
- 要查某个写法的起始版本时，回到文首那张表，读对应的一行。
