# 4. Composition API

**版本：≥3.0 稳定。** 同一件事用到的状态、计算、请求和生命周期，放进一个函数里。这个函数约定叫 composable，名字以 `use` 开头。

新代码写在 `<script setup>` 里，直接调用这些函数。`<script setup>` 就是 `setup` 的编译结果。需要看参数和返回值时，下面会写出 `setup(props, context)` 本身。

## 入门

### composable 就是返回 ref 的函数

函数里创建 `ref`，把模板要用的状态和方法 `return` 出去。

```vue
<script>
import { ref } from 'vue';
export function useCounter() {
  const n = ref(0);
  function add() { n.value += 1; }
  return { n, add };
}
</script>
```

去掉外面的 `<script>` 标签，保存为 `composables/useCounter.js`。

### 组件里调用一次就能用

`<script setup>` 顶层调用 `useCounter()`，解构出来的 `n` 和 `add` 自动出现在模板里。

```vue
<script setup>
import { useCounter } from './useCounter';
const { n, add } = useCounter();
</script>

<template>
  <button @click="add">{{ n }}</button>
</template>
```

每点一次，数字加 1。

### 每次调用都有自己的数据

composable 里的 `ref` 写在函数内部，谁调用谁一份，两个组件的数字不会缠在一起。

```vue
<script setup>
import { useCounter } from './useCounter';
const a = useCounter();
const b = useCounter();
</script>

<template>
  <button @click="a.add">A {{ a.n }}</button>
  <button @click="b.add">B {{ b.n }}</button>
</template>
```

只点 A 时，A 变成 1，B 仍是 0。

### setup 的第一个参数是 props

`props` 是响应式对象，而且是只读的。在 `setup` 执行期间读取 `props.title` 会建立依赖。

```vue
<script>
import { computed } from 'vue';
export default {
  props: { title: String },
  setup(props) {
    const label = computed(() => props.title + '!');
    return { label };
  },
};
</script>
```

父组件传入 `title="日报"` 时，模板里的 `label` 是「日报!」。不要给 `props.title` 赋值。

### setup 返回对象，字段交给模板

返回对象上的 ref 在模板里会自动拆开。没返回的变量，模板里用不了。

```vue
<script>
import { ref } from 'vue';
export default {
  setup() {
    const n = ref(0);
    function add() { n.value += 1; }
    return { n, add };
  },
};
</script>

<template>
  <button @click="add">{{ n }}</button>
</template>
```

点按钮，数字加 1。`<script setup>` 里的顶层绑定等于自动做了这次 `return`。

## 初级

### 和 DOM 有关的事放进 onMounted

`setup` 执行的那一刻，模板还没挂到文档上。量宽度、聚焦、发第一笔请求，放在 `onMounted` 里。

```vue
<script setup>
import { onMounted, ref } from 'vue';
const width = ref(0);
onMounted(() => {
  width.value = window.innerWidth;
});
</script>

<template>
  <p>{{ width }}</p>
</template>
```

组件出现在页面上之后，段落变成当时的窗口宽度。`onBeforeMount` 在挂载前调用，这时还量不到节点。

### 离开页面时用 onUnmounted 解开监听

加上的 `window` 监听要在卸载时移除，否则组件没了还在改数据。

```vue
<script setup>
import { onMounted, onUnmounted, ref } from 'vue';
const x = ref(0);
function move(e) { x.value = e.pageX; }
onMounted(() => window.addEventListener('mousemove', move));
onUnmounted(() => window.removeEventListener('mousemove', move));
</script>

<template>
  <p>{{ x }}</p>
</template>
```

鼠标移动时段落变成横坐标。组件从页面拿掉之后，再移动鼠标，这个 `x` 不再变。`onBeforeUnmount` 在卸载前触发，适合停定时器。

### 更新前后用 onBeforeUpdate 和 onUpdated

数据变了、DOM 还没改完时走 `onBeforeUpdate`。DOM 已经是新的之后走 `onUpdated`。

```vue
<script setup>
import { onUpdated, ref } from 'vue';
const n = ref(0);
onUpdated(() => console.log('画完', n.value));
</script>

<template>
  <button @click="n++">{{ n }}</button>
</template>
```

点击后先把按钮画成新数字，再在控制台打印「画完」和这个数字。

### 生命周期名字对照

Vue 2 的 `beforeDestroy` / `destroyed` 在 3 里改名为 `beforeUnmount` / `unmounted`。`beforeCreate` 和 `created` 就是 `setup` 函数体本身，不必再写钩子。

```vue
<script setup>
import { onBeforeUnmount, onUnmounted } from 'vue';
onBeforeUnmount(() => console.log('要卸载'));
onUnmounted(() => console.log('已卸载'));
</script>
```

组件从页面拿掉时，先打印「要卸载」，再打印「已卸载」。其余对照：`onBeforeMount`、`onMounted`、`onBeforeUpdate`、`onUpdated`、`onErrorCaptured`、`onActivated`、`onDeactivated`。

### 钩子必须在 setup 执行过程中同步注册

把 `onMounted` 放进 `setTimeout`、`Promise.then` 或 `await` 之后，挂载时机已经过了，回调不会跑。

```vue
<script setup>
import { onMounted, ref } from 'vue';
const title = ref('');
onMounted(async () => {
  const res = await fetch('/api/title');
  title.value = (await res.json()).title;
});
</script>

<template>
  <p>{{ title }}</p>
</template>
```

请求结束，段落显示接口里的 `title`。`await` 写在回调里面可以，写在 `onMounted(...)` 这行之前就不行。

### 请求放在 composable 里，组件只拿结果

composable 可以自己登记 `onMounted`，只要它是在 setup 期间被同步调用的。

```vue
<script>
import { onMounted, ref } from 'vue';
export function useTitle() {
  const title = ref('加载中');
  onMounted(async () => {
    const res = await fetch('/api/title');
    title.value = (await res.json()).title;
  });
  return { title };
}
</script>
```

组件写 `const { title } = useTitle()` 后，段落先是「加载中」，请求结束换成接口字符串。`return` 里没有的临时变量，组件调用不到。

### 渲染函数从 setup 返回

`setup` 返回一个函数时，这个函数就是渲染函数，每次重绘都会再调用它。返回函数之后，就不要再指望模板。

```vue
<script>
import { h, ref } from 'vue';
export default {
  setup() {
    const n = ref(0);
    return () => h('button', {
      onClick: () => { n.value += 1; },
    }, String(n.value));
  },
};
</script>
```

点按钮，文字从 0 变成 1。`<script setup>` 里如果写了模板，就用模板，不必再返回渲染函数。

## 中级

### setup 的第二个参数是上下文

上下文里有 `attrs`、`slots`、`emit`、`expose`。没有 `this`。

```vue
<script>
import { ref } from 'vue';
export default {
  props: { label: String },
  emits: ['save'],
  setup(props, { attrs, slots, emit, expose }) {
    const text = ref('');
    expose({ focus: () => {} });
    function save() { emit('save', text.value); }
    return { props, attrs, slots, text, save };
  },
};
</script>
```

父组件监听 `@save` 时，`save()` 把当前文字交出去。`attrs` 是没声明成 props 的属性，`slots` 是父组件传进来的插槽函数。

### script setup 里用对应的办法拿同一份上下文

没有 `setup` 的第二个参数时，`defineEmits` 就是 `emit`，`useAttrs()` 就是 `attrs`，`useSlots()` 就是 `slots`，`defineExpose` 就是 `expose`。

```vue
<script setup>
import { useAttrs, useSlots } from 'vue';
const attrs = useAttrs();
const slots = useSlots();
const emit = defineEmits(['save']);
</script>

<template>
  <button @click="emit('save', attrs.id)">{{ slots.default ? '有默认插槽' : '无' }}</button>
</template>
```

父组件写了默认插槽时，按钮文字是「有默认插槽」。点击后 `@save` 收到标签上的 `id`。

### composable 用参数接收 ref 或 getter

外面的数据可能是 ref，也可能是普通值。在函数里用 `toValue` 读取，用 getter 交给 `watch`，这样两边都能跟踪。

```vue
<script>
import { toValue, watch } from 'vue';
export function useLog(source) {
  watch(() => toValue(source), (value) => console.log(value));
}
</script>
```

组件里 `useLog(n)` 或 `useLog(() => props.id)` 都可以。`n.value` 或 `props.id` 一变，控制台打印新值。

### 只把接口 return 出去

内部的定时器 id、请求计数不要放进返回值。调用方拿到的就是模板和交互要用的那几项。

```vue
<script>
import { computed, ref } from 'vue';
export function useSearch() {
  const q = ref('');
  const ready = computed(() => q.value.trim().length > 0);
  return { q, ready };
}
</script>
```

组件绑定 `q`，用 `ready` 决定按钮能不能点。`q` 是空字符串时 `ready` 为 false，输入一个字之后为 true。

### 跨多层的数据用 provide 和 inject

传一个 `ref`，子孙才会跟着变。只传给直接子组件的标题，用 props。

```vue
<script setup>
import { provide, ref } from 'vue';
const theme = ref('dark');
provide('theme', theme);
</script>

<template>
  <button @click="theme = theme === 'dark' ? 'light' : 'dark'">{{ theme }}</button>
</template>
```

子组件 `const theme = inject('theme')`。每点一次，两边的文字在 dark 和 light 之间切换。键可以用 `Symbol`，避免和别的库撞名。默认值写成 `inject('theme', ref('light'))`。

### 盯住 props 的字段时用 getter

3.5 之前不要解构 `props`，解构拿到的是普通值。`watch` 一个读取 `props.id` 的函数，id 变了才会再请求。

```vue
<script setup>
import { ref, watch } from 'vue';
const props = defineProps({ id: String });
const title = ref('加载中');
watch(() => props.id, async (id) => {
  const res = await fetch('/api/item/' + id);
  title.value = (await res.json()).title;
}, { immediate: true });
</script>

<template>
  <h1>{{ title }}</h1>
</template>
```

第一次渲染和之后每次 `id` 变化，标题都换成接口返回的 `title`。3.5 的解构写法在 [3.3–3.5](./07-vue-3-3-to-3-5.md)。

### 全应用共用的状态放在函数外面

写在模块顶层的 `ref` 只有一份。写在函数里面的，每次调用各有一份。登录用户适合外面那份，计数器适合里面那份。

```vue
<script>
import { ref } from 'vue';
const user = ref('');
export function useUserName() {
  function setName(v) { user.value = v; }
  return { user, setName };
}
</script>
```

两个组件都调用 `useUserName()` 再 `setName('Ada')`，两边的 `user` 都变成 Ada。

## 高级

### onErrorCaptured 接住子孙组件的错误

钩子返回 `false` 时，错误不再往上冒。适合给一块区域换一张错误提示。

```vue
<script setup>
import { onErrorCaptured, ref } from 'vue';
const message = ref('');
onErrorCaptured((err) => {
  message.value = err.message;
  return false;
});
</script>

<template>
  <p v-if="message">{{ message }}</p>
  <slot v-else />
</template>
```

子孙在渲染里抛出 `Error('失败')` 时，这段显示「失败」，错误停在这里。

### KeepAlive 里用 onActivated 和 onDeactivated

组件被缓存、再次显示时不会重走 `onMounted`。要在重新出现时刷新，用 `onActivated`。

```vue
<script setup>
import { onActivated, ref } from 'vue';
const n = ref(0);
onActivated(() => { n.value += 1; });
</script>

<template>
  <p>看过 {{ n }} 次</p>
</template>
```

第一次出现是 1。被 `KeepAlive` 藏起来再显示，变成 2，`onMounted` 不会再跑。藏起来的那一刻走 `onDeactivated`。

### 调试渲染用 onRenderTracked 和 onRenderTriggered

开发时看「谁被读了」用 `onRenderTracked`，看「谁触发了这次重绘」用 `onRenderTriggered`。

```vue
<script setup>
import { onRenderTriggered, ref } from 'vue';
const n = ref(0);
onRenderTriggered((e) => console.log(e.key, e.type));
</script>

<template>
  <button @click="n++">{{ n }}</button>
</template>
```

点击后控制台打印这个 ref 的 key 和 `set`。生产环境里这两个钩子不会帮你更新界面，查完依赖就拿掉。

### 组件外面的副作用用 effectScope 自己停

composable 若会在组件之外调用，里面的 `watchEffect` 没有组件帮你卸载。用 `effectScope` 包住，不用时 `stop()`。

```vue
<script>
import { effectScope, ref, watchEffect } from 'vue';
export function startLogger() {
  const scope = effectScope();
  const n = ref(0);
  scope.run(() => watchEffect(() => console.log(n.value)));
  return { n, stop: () => scope.stop() };
}
</script>
```

`startLogger()` 之后改 `n.value` 会打印。调用返回的 `stop()` 之后再改，不再打印。

### getCurrentInstance 不是业务接口

它能摸到当前组件实例。库在没有别的办法时可以偶尔用。业务代码用 props、emit、inject 和模板 ref。

```vue
<script setup>
import { getCurrentInstance, onMounted } from 'vue';
onMounted(() => {
  const vm = getCurrentInstance();
  console.log(vm.type.__name || vm.type.name);
});
</script>
```

挂载后控制台打印当前组件的名字。实例的字段不保证稳定，不要靠它去改数据。

### expose 决定父组件的 ref 能看见什么

`setup` 的 `expose({ focus })` 和 `<script setup>` 的 `defineExpose` 是同一件事。不调用的话，`<script setup>` 组件的 ref 是一个空对象。

```vue
<script>
export default {
  setup(props, { expose }) {
    function focus() { console.log('focus'); }
    expose({ focus });
    return {};
  },
};
</script>
```

父组件拿到这个组件的 ref 后调用 `focus()`，控制台打印 focus。没写 `expose` 时，这次调用是 `undefined`。

### 组合函数按「输入、状态、清理」拆开

一个文件只做一件事：输入是参数，状态是内部的 ref，清理放在 `onUnmounted` 或 `watch` 的停止函数里。组件文件只负责把这些函数接到模板上。

```vue
<script setup>
import { useCounter } from './useCounter';
import { useTitle } from './useTitle';
const { n, add } = useCounter();
const { title } = useTitle();
</script>

<template>
  <h1>{{ title }}</h1>
  <button @click="add">{{ n }}</button>
</template>
```

标题来自接口，按钮是另一份计数。两段逻辑以后可以各自拿到别的页面用，组件不必再把请求和计数写在一起。

## 看完你应该能

- 写一个 `useCounter`，在两个组件里各用一次，确认数字互不影响
- 写出 `setup(props)` 并 `return` 给模板，也能 `return` 一个 `h` 渲染函数
- 从上下文里取出 `emit`、`attrs`、`slots`、`expose`，并知道 `<script setup>` 里对应的宏
- 在 `onMounted` 里读 `window.innerWidth`，在 `onUnmounted` 里移除 `mousemove`
- 把 `onMounted` 留在 setup 的同步位置，请求的 `await` 放在回调里面
- 用 `provide` 一个 `theme` ref，子组件 `inject` 后跟着变
- 用 `watch(() => props.id)` 在 id 变化时请求，不把 props 解构成普通值
- 在 `onErrorCaptured` 里显示错误，在 `KeepAlive` 场景用 `onActivated` 计数
