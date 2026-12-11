# 4. Composition API

**版本：≥3.0 稳定。** 同一件事用到的状态、请求、生命周期，放进一个函数里，而不是拆进 `data`、`methods`、`mounted` 三个格子。这个函数约定叫 composable，名字以 `use` 开头。

新代码写在 `<script setup>` 里，直接调用这些函数。`export default { setup() {} }` 仍然能用，它没有 `this`，也不是现在的推荐入口。

## 入门

composable 就是一个普通函数：里面用 `ref`，把模板要用的东西 `return` 出去。

```vue
<script>
import { ref } from 'vue';

export function useCounter() {
  const n = ref(0);
  function add() {
    n.value++;
  }
  return { n, add };
}
</script>
```

去掉外面的 `<script>` 标签，保存为 `composables/useCounter.js`。组件里写 `const { n, add } = useCounter()`，按钮 `@click="add"`。点一次，`n` 从 0 变成 1。

这一层可以先不管：`provide` / `inject`、`effectScope`、`getCurrentInstance`。一个功能只在一个组件里用时，甚至不必抽函数，把 `ref` 写在组件里就行。

## 初级

**在组件里用刚才的函数**

```vue
<script setup>
import { useCounter } from './useCounter';
const { n, add } = useCounter();
</script>

<template>
  <button @click="add">{{ n }}</button>
</template>
```

每点一次，数字加 1。两个组件各自调用 `useCounter()`，数字互不影响，因为每次调用都有自己的 `ref`。

**和 DOM 有关的事放进 `onMounted`**

```vue
<script setup>
import { onMounted, ref } from 'vue';
const width = ref(0);
onMounted(() => {
  width.value = window.innerWidth;
});
</script>
```

组件出现在页面上之后，`width` 变成当时的窗口宽度。在 `setup` 执行的那一刻，模板还没挂到文档上，所以量宽度不能写在函数体最外层。

对照表（新代码用右边）：

| 组件生命周期 | 在 setup 里 |
| --- | --- |
| `beforeCreate` / `created` | 函数体本身，不必写钩子 |
| `beforeMount` / `mounted` | `onBeforeMount` / `onMounted` |
| `beforeUpdate` / `updated` | `onBeforeUpdate` / `onUpdated` |
| `beforeUnmount` / `unmounted` | `onBeforeUnmount` / `onUnmounted` |
| `errorCaptured` | `onErrorCaptured` |
| `activated` / `deactivated` | `onActivated` / `onDeactivated` |

Vue 2 的 `beforeDestroy` / `destroyed` 在 3 里改名为 `beforeUnmount` / `unmounted`。

**离开页面时解开监听**

```vue
<script setup>
import { onMounted, onUnmounted, ref } from 'vue';
const x = ref(0);
function move(e) {
  x.value = e.pageX;
}
onMounted(() => window.addEventListener('mousemove', move));
onUnmounted(() => window.removeEventListener('mousemove', move));
</script>
```

鼠标移动时 `x` 变成横坐标。组件卸载后不再监听，避免离开页面还在改数据。

**请求放在功能函数里，组件只拿结果**

```vue
<script>
import { onMounted, ref } from 'vue';

export function useTitle() {
  const title = ref('');
  onMounted(async () => {
    const res = await fetch('/api/title');
    title.value = (await res.json()).title;
  });
  return { title };
}
</script>
```

去掉 `<script>` 标签后放到 `composables/useTitle.js`。组件 `const { title } = useTitle()` 后，请求结束，`title` 显示接口里的字符串。`return` 里没有的函数，组件就调用不到。这是 composable 的接口，不要把内部临时变量也返回。

最常见的错：把 `onMounted` 写进 `setTimeout`、`Promise.then` 或条件分支里，等异步回来才注册。那个时刻已经过了挂载，回调永远不会跑，你的请求或测量像「没写」。`onMounted` 必须在 setup 执行过程中同步调用。

## 中级

跨多层的配置（主题、当前登录用户）用 `provide` 放出去，子孙用 `inject` 接住。传 `ref`，子孙才会跟着变。只传给直接子组件的，用 props，不要用这套。

父组件：

```vue
<script setup>
import { provide, ref } from 'vue';
import Panel from './Panel.vue';
const theme = ref('dark');
provide('theme', theme);
</script>

<template>
  <button @click="theme = theme === 'dark' ? 'light' : 'dark'">
    {{ theme }}
  </button>
  <Panel />
</template>
```

`Panel` 里 `const theme = inject('theme')`。父组件每点一次，按钮和 Panel 里的文字在 dark 和 light 之间切换。

什么时候用：主题、语言、当前用户，很多层都要读，一层层 props 已经传烦了。什么时候别用：父子两层就能说清的标题、列表数据。`provide` 看不出数据从哪来，页面一小就难读。键以后可以换成 `Symbol`，避免和别的库撞名。整个应用都要的，用 `app.provide`。默认值写成 `inject('theme', ref('light'))`，父组件忘了提供时也不会是 `undefined`。

`props` 在 3.5 之前不要解构，否则监听的是一份普通值。3.5 起编译器会把解构编译回 `props.xxx`，那是后面一章的事。

## 高级

`effectScope`（≥3.2）把一批 `watchEffect` 绑在一起，`stop()` 一次全部停下。写组件库、或在组件外面手动管理副作用时才用。业务页面现在用不上也没关系，组件卸载时 Vue 会自己停掉 setup 里的侦听器。

```vue
<script>
import { effectScope, ref, watchEffect } from 'vue';

const scope = effectScope();
const n = ref(0);
scope.run(() => {
  watchEffect(() => console.log(n.value));
});
</script>
```

`n.value++` 时控制台会打印新数字。调用 `scope.stop()` 之后再改 `n`，不再打印。

另一件容易被滥用的事：`getCurrentInstance()`。它能摸到当前组件实例，用来读内部的 proxy。库的逃生舱可以偶尔用，业务代码不要用它代替 `props`、`emit` 和 `inject`。实例的形状不保证稳定，升级时容易碎。

## 看完你应该能

- 写一个 `useCounter`，在两个组件里各用一次，确认数字互不影响
- 在 `onMounted` 里读取 `window.innerWidth` 并显示出来
- 在 `onUnmounted` 里移除自己加上的 `mousemove` 监听
- 用父组件 `provide` 一个 `theme` ref，子组件 `inject` 后跟着按钮变化
- 把 `onMounted` 留在 setup 的同步位置，不放进 `setTimeout`
