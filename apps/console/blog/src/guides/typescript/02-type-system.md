# 2. 类型系统

TypeScript 在 JavaScript 上加了一层类型。类型在检查时起作用。检查通过之后，类型会被擦掉，浏览器里跑的仍是 JavaScript。

本仓库的 `tsc` 是 `typescript: ~6.0.3`。`strict` 在 6/7 默认是 `true`。下面的例子都按这个前提来写。

## 入门

### 类型标在名字旁边

类型写在变量、参数、返回值旁边，用来在运行之前拦住写错的调用。

```ts
function add(a: number, b: number) {
  return a + b;
}
add(1, 2);
```
### 原始类型

`string`、`number`、`boolean`、`bigint`、`symbol`、`null`、`undefined` 是原始类型；`strict` 打开时 `null` 不能赋给单独的 `string`。

```ts
let count: number = 1;
let title: string = 'hi';
let ok: boolean = true;
let big: bigint = 10n;
let empty: null = null;
```
### 字面量类型

一个具体的值也可以当类型。变量只能是那一个值，或者那几个值里的一个。

```ts
let mode: 'on' | 'off' = 'on';
let port: 80 | 443 = 80;
mode = 'off';
```
### 类型会被擦掉

你写的 `interface` 和 `: number` 不会出现在打包产物里。用户提交的 JSON 要在运行时拦截，那是校验库的事。

```ts
interface User {
  id: string;
}
function nameOf(user: User) {
  return user.id;
}
```
## 初级

### 数组和只读数组

`string[]` 是一串字符串，`readonly string[]` 不能再 `push`；默认下标仍是元素类型，要带上 `undefined` 见 [编译选项](./03-compiler-and-project.md) 的 `noUncheckedIndexedAccess`。

```ts
const names: string[] = ['Ada', 'Grace'];
names.push('Lin');
const frozen: readonly string[] = ['Ada'];
const first = frozen[0];
```
### 元组

元组把每一位的类型和长度写死。

```ts
const pair: [string, number] = ['age', 1];
const label = pair[0];
```
### 可选元组和剩余元组

某一位可以缺，就在那一位后面加 `?`。后面位数不固定，就写成 `...类型[]`。

```ts
type Point = [number, number, number?];
type Tags = [string, ...string[]];
const a: Point = [1, 2];
const b: Tags = ['js', 'ts', 'vite'];
```
### 联合类型

`A | B` 表示这个值是 A 或 B。用之前先收窄，才能调用某一种才有的方法。

```ts
type Id = string | number;
function label(id: Id) {
  if (typeof id === 'string') return id.toUpperCase();
  return String(id);
}
```
### 交叉类型

`A & B` 表示这个值同时满足 A 和 B。字段会叠在一起。

```ts
type WithId = { id: string };
type WithName = { name: string };
type User = WithId & WithName;
const user: User = { id: '1', name: 'Ada' };
```
### any、unknown、never、void、object

这五个是顶层类型，用途差很远。

| 类型 | 它是什么 |
| --- | --- |
| `any` | 关掉检查。赋给谁都行，也能当任何方法来调 |
| `unknown` | 还不知道是什么。先收窄，再使用。**≥3.0** |
| `never` | 不会有值。用来表示走不到的分支 |
| `void` | 函数没有要交给调用方的返回值 |
| `object` | 非原始值。范围很宽，字段都读不出来 |

```ts
function show(value: unknown) {
  if (typeof value === 'string') return value.toUpperCase();
  return '';
}
```
### never 用来确认分支写全了

每种输入都已经返回时，剩下的类型是 `never`。再给它赋值会报错，用来抓住漏掉的分支。

```ts
type Status = 'on' | 'off';
function text(status: Status): string {
  if (status === 'on') return '开';
  if (status === 'off') return '关';
  return status satisfies never;
}
```
### 用 typeof、相等和真值收窄

`typeof` 看原始类型。和具体值比较，会把联合收成那一个字面量。`if (value)` 会排除 `null`、`undefined`、`0`、`''` 这些真值为假的值。

```ts
function read(value: string | number | null) {
  if (value === null) return '';
  if (value === 0) return '0';
  if (typeof value === 'string') return value.trim();
  return String(value);
}
```
### 用 in 和 instanceof 收窄

`in` 看对象上有没有某个键。`instanceof` 看值是不是某个构造函数 `new` 出来的。

```ts
type Cat = { meow: () => string };
type Dog = { bark: () => string };
function speak(pet: Cat | Dog) {
  if ('meow' in pet) return pet.meow();
  return pet.bark();
}
function tag(node: EventTarget) {
  return node instanceof HTMLElement ? node.tagName : '';
}
```
### 可辨识联合

几种对象共用一个字段，字段的值各不相同。先比这个字段，再读只有这一种才有的属性。

```ts
type Event =
  | { type: 'click'; x: number }
  | { type: 'key'; code: string };
function readX(event: Event) {
  if (event.type === 'click') return event.x;
  return 0;
}
```
### 类型谓词

函数返回 `value is Cat` 时，调用方在 `if` 里会把参数收成 `Cat`。

```ts
type Cat = { kind: 'cat'; meow: () => string };
type Dog = { kind: 'dog' };
type Animal = Cat | Dog;
function isCat(value: Animal): value is Cat {
  return value.kind === 'cat';
}
```
### 断言函数

`asserts value is string` 表示函数正常返回之后，参数就是 `string`。对不上时函数自己抛错。断言函数从 **3.7** 开始有。

```ts
function assertString(value: unknown): asserts value is string {
  if (typeof value !== 'string') throw new Error('not string');
}
function upper(value: unknown) {
  assertString(value);
  return value.toUpperCase();
}
```
### 可选字段和 readonly

`name?` 表示这个字段可以不写。`readonly` 表示这个字段不要再赋值。

```ts
interface User {
  readonly id: string;
  name?: string;
}
function hello(user: User) {
  return user.name ?? user.id;
}
```
### 索引签名

键的名字不固定、值的类型固定时，用索引签名。键是有限的几个名字时，把每个字段写出来。

```ts
interface Scores {
  [name: string]: number;
}
const scores: Scores = { ada: 1, grace: 2 };
const ada = scores.ada;
```
### 多余属性检查

把对象字面量直接传给函数时，多出来的字段会报错。先放进变量再传，这项检查就不再挡这个变量。

```ts
function take(user: { id: string }) {
  return user.id;
}
take({ id: 'a' });
const box = { id: 'a', extra: 1 };
take(box);
```
### interface、type 和 extends

`interface` 描述对象，可以 `extends`。`type` 可以给联合、元组、原始类型起名字。

```ts
interface Named {
  name: string;
}
interface User extends Named {
  id: string;
}
type Id = string | number;
```
### 声明合并

同名的 `interface` 会合并成一个。给已经存在的类型补字段时用这个。`type` 同名不能再声明一次来合并。

```ts
interface Box {
  id: string;
}
interface Box {
  name: string;
}
const box: Box = { id: '1', name: 'ada' };
```
### 可选参数、默认值和剩余参数

`b?: number` 表示可以不传，函数里看到的值可能是 `undefined`。`b = 0` 表示不传就用 `0`。个数不固定时写成 `...args`。

```ts
function sum(a: number, b = 0, ...rest: number[]) {
  return rest.reduce((total, item) => total + item, a + b);
}
sum(1);
sum(1, 2, 3, 4);
```
### this 参数

参数列表的第一位可以写成 `this: 某类型`。它不占调用时的实参，只约束函数被调用时的 `this`。

```ts
function label(this: { name: string }) {
  return this.name;
}
const user = { name: 'Ada', label };
user.label();
```
### 函数重载

重载是好几条调用声明，加上一个实现。调用方按声明来检查。实现里用更宽的参数把这些声明都接住。

```ts
function len(value: string): number;
function len(value: string[]): number;
function len(value: string | string[]) {
  return value.length;
}
```
### void 返回和回调推断

返回类型写成 `void`，表示调用方不要使用返回值。回调写成 `() => void` 时，传进去的函数可以有返回值，这个返回值会被忽略。

```ts
function run(task: () => void) {
  task();
}
const nums = [1, 2, 3];
const doubled = nums.map((item) => item * 2);
run(() => doubled.length);
```
## 中级

### 泛型

泛型是先留一个类型空位。调用时由参数把这个空位填上，返回值再带出去。

```ts
function first<T>(items: readonly T[]) {
  return items[0];
}
const name = first(['Ada', 'Grace']);
```
### 约束和默认类型参数

`T extends { id: string }` 表示这个空位至少要有 `id`。`T = { id: string }` 表示调用方不写时用这个默认。

```ts
function idOf<T extends { id: string } = { id: string }>(value: T) {
  return value.id;
}
idOf({ id: '1', name: 'Ada' });
```
### const 类型参数

在类型参数前写 `const`，传入的字面量会保持窄类型。这是 **≥5.0** 的写法。

```ts
function keep<const T extends readonly string[]>(list: T) {
  return list;
}
const names = keep(['home', 'blog']);
```
### keyof、typeof 和索引访问

`typeof` 从值反推类型。`keyof` 拿出类型上的键。`T[K]` 按键取出对应的值类型。`keyof` 从 **2.1** 开始有。

```ts
const user = { id: '1', name: 'Ada' };
type User = typeof user;
type UserKey = keyof User;
type UserName = User['name'];
```
### 映射类型和修饰符

映射类型按一组键把字段重新写一遍。`readonly` 和 `?` 前面加 `-`，用来去掉这些修饰。映射类型从 **2.1** 开始有。

```ts
type Nullable<T> = { [Key in keyof T]: T[Key] | null };
type Frozen<T> = { readonly [Key in keyof T]: T[Key] };
type RequiredFields<T> = { [Key in keyof T]-?: T[Key] };
```
### key remapping

映射时可以用 `as` 把键换成另一个名字。新名字是 `never` 的键会被丢掉。这是 **≥4.1** 的写法。

```ts
type Getters<T> = {
  [Key in keyof T as `get${Capitalize<string & Key>}`]: () => T[Key];
};
type UserGetters = Getters<{ name: string }>;
```
### 工具类型

标准库已经准备了一批从旧类型裁新类型的工具。业务代码先用这些名字。

| 工具 | 得到什么 |
| --- | --- |
| `Partial<T>` | 每个字段都变成可选 |
| `Required<T>` | 每个字段都变成必填 |
| `Readonly<T>` | 每个字段都变成只读 |
| `Pick<T, K>` | 只留下选出的键 |
| `Omit<T, K>` | 去掉选出的键 |
| `Record<K, V>` | 一组键，值都是 V |
| `Exclude<T, U>` | 从联合里去掉能赋给 U 的成员 |
| `Extract<T, U>` | 从联合里留下能赋给 U 的成员 |
| `NonNullable<T>` | 去掉 `null` 和 `undefined` |
| `ReturnType<T>` | 函数的返回类型 |
| `Parameters<T>` | 函数参数组成的元组 |
| `ConstructorParameters<T>` | 构造函数参数组成的元组 |
| `InstanceType<T>` | 构造函数 `new` 出来的实例类型 |
| `Awaited<T>` | 剥掉 Promise 之后的类型。**≥4.5** |

大小写工具是 `Uppercase`、`Lowercase`、`Capitalize`、`Uncapitalize`。`Awaited<ReturnType<typeof load>>` 用来剥掉一个返回 `Promise` 的函数。

### satisfies、as、非空断言和 as const

`satisfies` 检查形状，同时把更具体的字面量留下来。这是 **≥4.9**。`as` 是你指定按哪个类型看。`!` 表示这里不是 `null` 或 `undefined`。`as const` 把值收成只读字面量。

```ts
const routes = [
  { path: '/', name: 'home' },
  { path: '/blog', name: 'blog' },
] as const satisfies readonly { path: string; name: string }[];
type RouteName = (typeof routes)[number]['name'];
```
### 类的字段和 implements

类的字段可以写类型，`implements` 表示这个类满足某个 `interface`；本仓库用 `type` 描述数据，并且 `erasableSyntaxOnly` 会拒绝构造函数参数属性。

```ts
interface Printable {
  print(): string;
}
class Note implements Printable {
  text = '';
  print() {
    return this.text;
  }
}
```
### import type

只在类型位置出现的名字用 `import type`，同一行混写时给类型加上 `type`；这和 [编译选项](./03-compiler-and-project.md) 里的 `verbatimModuleSyntax` 是一套。

```ts
import type { User } from './user';
import { getUser, type User as UserAgain } from './user';
```
## 高级

这一层的写法在读库类型、或写很通用的函数时出现。日常页面先用不上。页面上的异步函数，返回值写成 `Promise<User>` 即可。

### 条件类型

`T extends U ? X : Y` 按「能不能赋给 U」选一个结果。条件类型从 **2.8** 开始有。

```ts
type IsString<T> = T extends string ? true : false;
type A = IsString<'hi'>;
type B = IsString<number>;
```
### infer

`infer` 在条件类型里声明一个待推断的空位，用来把类型的一部分抽出来。

```ts
type Unpack<T> = T extends Promise<infer R> ? R : T;
type UserPromise = Unpack<Promise<{ id: string }>>;
```
### 分配条件类型

裸的类型参数写在 `extends` 左边时，联合会拆开逐个判断，再把结果联回去。包进元组可以不拆。

```ts
type ToArray<T> = T extends unknown ? T[] : never;
type Together<T> = [T] extends [unknown] ? T[] : never;
type Split = ToArray<string | number>;
type Whole = Together<string | number>;
```
### 模板字面量类型

模板字面量类型把字符串类型拼起来，也能按模式拆开。从 **4.1** 开始有。

```ts
type Handler<K extends string> = `on${Capitalize<K>}`;
type Click = Handler<'click'>;
type SplitPath<T extends string> = T extends `/${infer Name}` ? Name : never;
type Blog = SplitPath<'/blog'>;
```
### enum 和字面量联合

`enum` 会生成一个运行时对象。本仓库的 `erasableSyntaxOnly`（**≥5.8**）拒绝它，`namespace` 同样会被拒绝。状态用字面量联合。

```ts
type Status = 'on' | 'off';
function isOn(status: Status) {
  return status === 'on';
}
```
### .d.ts

`.d.ts` 只放声明，用来给没有类型的 JavaScript 补上类型。它不会变成你的业务函数。

```ts
declare function padLeft(value: string, count: number): string;
const text = padLeft('hi', 2);
```
### declare module

完全没有类型的包，可以用 `declare module` 补一个模块名。补过之后，`import` 这个名字才有类型。

```ts
declare module 'left-pad' {
  export default function pad(value: string, count: number): string;
}
```
### 模块增补

已经有类型的模块，可以在 `declare module` 里把 `interface` 再合并一次；文件里要有 `import` 或 `export`。本仓库的全局补充见 [和本仓库](./04-this-repo.md) 的 `common.d.ts`。

```ts
export {};
declare module './user' {
  interface User {
    role: string;
  }
}
```
## 看完你应该能

- 写一个参数为 `number` 的函数，并说明传入字符串会在检查期报错。
- 写出 `string | number`，用 `typeof` 分成两支再调用方法。
- 写一个带 `name?` 的 `interface`，并说明这个字段可以缺。
- 用可辨识联合区分两种事件，判断过 `type` 再读对应字段。
- 用 `as const satisfies` 写一张路由表，让 `name` 停留在具体字符串上。
- 用 `Partial`、`Pick`、`ReturnType`、`Awaited` 从已有类型裁出新类型。
- 用 `'on' | 'off'` 表示状态。`enum` 在本仓库过不了 `erasableSyntaxOnly`。
