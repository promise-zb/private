# 2. 类型系统

TypeScript 是带静态类型的 JavaScript。类型在编译的时候检查。默认情况下，真正跑起来之前，类型会被擦掉。浏览器执行的仍是 JavaScript。

## 入门

类型用来在运行之前抓住写错的调用。你改了函数参数，调用的地方马上出现红线，而不是上线以后才碰到 `undefined.foo`。编辑器里的补全，也是从类型来的，不是猜的。改名、挪文件时，类型能帮你把引用一起对上。

它不做运行时校验。用户提交的 JSON 要在运行时拦截，那是校验库的事。你写的 `interface` 不会出现在打包产物里。

最小例子：

```ts
function add(a: number, b: number) {
  return a + b;
}

add(1, 2);
```

结果：`add(1, 2)` 得到数字 `3`。把其中一个参数写成字符串，检查阶段就会报错，这行到不了浏览器。

这一层可以不管泛型、`satisfies`、条件类型、映射类型，也可以不管 `enum` 和 `.d.ts`。先把「在参数上写类型」用熟。

## 初级

每天写函数和数据，用下面几种就够。

```ts
let count: number = 1;
const pair: [string, number] = ['age', 1];
const title: string | null = null;
```

这是在干什么：给值标上类型；`pair` 固定是「字符串、数字」两位，`title` 允许为空。

`strict` 在 **6/7 默认 true**。这时单独的 `string` 不能放 `null`，要写成 `string | null`。这项检查叫 `strictNullChecks`，**≥2.0** 就有。5.x 的项目如果没写 `"strict": true`，以前常常是放过的。

```ts
type Id = string | number;

function label(id: Id) {
  if (typeof id === 'string') return id.toUpperCase();
  return String(id);
}
```

这是在干什么：`Id` 表示字符串或数字，`typeof` 确认是字符串之后才能调用 `toUpperCase`。

这种「先判断、再使用」叫收窄。除了 `typeof`，还可以用 `in`、`instanceof`，或者和某个具体值比较。自定义判断可以写成 `value is Cat` 这种谓词，告诉编译器「这个分支里它就是 Cat」。日常先把 `typeof` 用会。

```ts
interface User {
  id: string;
  name?: string;
}
```

这是在干什么：描述一个对象；`name?` 表示这个字段可以不写，不写时读出来仍可能是 `undefined`。

`interface` 可以分成几次声明，最后合并成一个类型。给别人的库补字段时用这个。联合和元组更适合写成 `type`，例如 `type Id = string | number`。字段前面加 `readonly`，表示不要再改它。键不固定时，用 `Record<string, number>`，或者 `{ [key: string]: number }`。

```ts
type Event =
  | { type: 'click'; x: number }
  | { type: 'key'; code: string };

function readX(event: Event) {
  if (event.type === 'click') return event.x;
  return 0;
}
```

这是在干什么：用共同的 `type` 字段区分两种形状，判断过 `'click'` 之后才能读 `x`。

这叫可辨识联合。分支一多，比写一串可选字段清楚：可选字段是「也许有」，可辨识联合是「这一种里面一定有」。

还会反复看到这几个顶层类型：

| 类型 | 含义 |
| --- | --- |
| `any` | 关掉检查。能不用就不用 |
| `unknown` **≥3.0** | 还不知道是什么。先收窄，再使用 |
| `never` | 不该走到的分支，用来确认每种情况都写了 |
| `void` | 函数没有要交给调用方的返回值 |
| `object` | 非原始值。范围太宽，少用 |

函数可以写成声明，也可以写成箭头函数，例如 `(a: number, b: number) => a + b`。参数类型通常要写。返回值很多时候能推断出来，写出来是为了让调用方一眼看见。

可选参数放在参数列表的后面。`b?: number` 表示可以不传，值可能是 `undefined`。`b = 0` 表示不传就用 `0`。这两件不是同一件事。个数不固定时写成 `...args: number[]`。传给 `map`、`filter` 的回调，参数尽量让 TypeScript 自己推断，不必每个都手写一遍。函数类型本身可以写成 `type Unary = (value: number) => number`，用来描述「接受一个数字、返回一个数字」的回调。

最常见的一个错：写成 `any`，把红线按掉。检查没了，补全也没了。一时不知道类型时写成 `unknown`，确认过再往下用。

## 中级

项目里常见一张写死的表：路由、权限、事件名。你希望写错字段名会报错，同时调用处还能按真实的名字补全。`satisfies` 负责检查，`as const` 负责把具体的字符串留下来。泛型负责把「这一项自己的类型」带到函数外面。

```ts
const routes = [
  { path: '/', name: 'home' },
  { path: '/blog', name: 'blog' },
] as const satisfies readonly { path: string; name: string }[];

type RouteName = (typeof routes)[number]['name'];

function go(name: RouteName) {
  return routes.find((item) => item.name === name)?.path;
}
```

这是在干什么：`satisfies`（**≥4.9**）检查每一项都有 `path` 和 `name`；`as const` 让 `name` 停留在 `'home' | 'blog'`；`go` 只能接收这两个名字。

`typeof routes` 是从这个值反推类型。`[number]` 取出数组里的一项。`['name']` 再取出名字那一栏。`keyof` 则是拿出一个类型上全部的键，**2.1** 起就有，映射类型也是那一版开始的。例如 `{ [Key in keyof User]: User[Key] | null }` 表示「原样保留每个字段，但都再允许 `null`」。业务表用上面的 `satisfies` 就够，映射类型可以先放着。

什么时候用：取值在写代码时就定死，例如路由名、配置键。`satisfies` 比单独的 `as` 合适。`as { path: string }[]` 会把类型拓宽，写错字段名也可能被你强行按过去。

什么时候别用：值来自输入框或接口，本来就是任意字符串。不要对这种值写 `as const`。函数只处理一种具体类型时，参数直接写成 `string` 或 `User`，不必做泛型。多种调用方式如果用一个联合就说得清，不要写函数重载。重载是好几个调用声明加上一个实现，实现要用更宽的类型，读的人更容易改错。

从现有函数反推类型时，用标准库的工具类型，不必自己造：`Partial`、`Required`、`Pick`、`Omit`、`Record`、`ReturnType`、`Parameters`。`Awaited`（**≥4.5**）用来拿出 Promise 里面的类型。

类的字段类型、`implements`、`public` 这类修饰符很早就有。本仓库描述数据时用 `type` 和 `interface`。DOM 节点这种编译器看不到的场合，才偶尔写 `as HTMLDivElement`。少用。`document.querySelector('#a')!` 里的 `!` 是在保证「这里不是空」。一旦真是空的，运行时会抛。能用 `if` 判断掉空值，就不要写 `!`。

## 高级

下面两件会在读库类型、或写很通用的函数时出现。现在用不上也没关系。

```ts
type Unpack<T> = T extends Promise<infer R> ? R : T;
```

这是在干什么：条件类型（**≥2.8**）判断 `T` 是不是 Promise；`infer R` 把里面的类型抽出来，否则保持 `T` 不变。

页面上的异步函数，返回值写成 `Promise<User>` 即可。需要从别的函数上摘类型时，先用 `Awaited<T>` 和 `ReturnType`。自己写 `infer` 之前，先看标准库里有没有同名的工具。

```ts
type Handler<K extends string> = `on${Capitalize<K>}`;
```

这是在干什么：模板字面量类型（**≥4.1**）把 `'click'` 变成 `'onClick'` 这种字符串类型。

组件库的事件名里看得到。一个普通按钮的点击回调，写成函数就行。`const` 类型参数（**≥5.0**）是另一件类似的事：`function keep<const T>(value: T) { return value; }` 会把传入的字面量留窄。你把 `as const` 写在对象旁边，就能覆盖日常需要。

还有一件本仓库已经定死了。`enum` 会生成一个真正的对象，留在运行时。`erasableSyntaxOnly`（**≥5.8**）不允许这种擦不掉的语法，参数属性、`namespace` 也一样。状态写成联合：

```ts
type Status = 'on' | 'off';
```

这是在干什么：用两个字符串字面量表示开关，运行时不会多出一个对象。

`.d.ts` 是给 JavaScript 库补类型的文件，里面的声明也不会变成你的业务逻辑。完全没有类型的包，可以用 `declare module '某个包'` 补一个模块名。React 的类型在 `@types/react`。本仓库开了 `skipLibCheck: true`，不深究依赖里那些声明文件的内部错误，检查会快一些。

## 看完你应该能

- 写一个参数为 `number` 的函数，并说明传入字符串会在检查期报错。
- 写出 `string | number`，用 `typeof` 分成两支再调用方法。
- 写一个带 `name?` 的 `interface`，并说明这个字段可以缺，读出来可能是 `undefined`。
- 用 `as const satisfies` 写一张两行的路由表，让 `name` 停留在具体字符串上。
- 用 `'on' | 'off'` 表示状态，不写 `enum`。
