# 1. Vue 3 版本时间线

查「这个 API 从哪一版能用」。新项目按 **3.5** 写。`npm` 上的 `vue` 默认就是 3。Vue 2 已于 **2023-12-31 EOL**。

| 版本 | 时间 | 一句话 |
| --- | --- | --- |
| **3.0** | 2020-09 | Proxy、Composition API、Fragment、Teleport、Suspense、`createApp`、`emits` |
| 3.1 | 2021 | 内部/IE 相关收尾（IE 最终放弃） |
| **3.2** | 2021-08 | **`<script setup>` 稳定推荐**、`v-memo`、`effectScope`、`defineCustomElement`、SFC CSS 增强 |
| **3.3** | 2023-05 | `defineOptions` `defineSlots`、导入类型用于 props、泛型组件 |
| **3.4** | 2023-12 | **`defineModel` 稳定**、同名属性简写、解析器重写 |
| **3.5** | 2024-09 | **响应式 props 解构稳定**、`useTemplateRef` `useId` `onWatcherCleanup`、响应式/SSR 性能 |
| 3.5.x 补丁 | 2025–2026 | 修复与小改进，心智不变 |

**API 引入对照**

| 知识点 | 版本 |
| --- | --- |
| `createApp` / 应用作用域插件 | **≥3.0** |
| `ref` `reactive` `computed` `watch` `watchEffect` | **≥3.0** |
| `setup()` | **≥3.0** |
| 多根节点 Fragment | **≥3.0** |
| `Teleport` | **≥3.0** |
| `Suspense`（异步组件/async setup） | **≥3.0**（实验色彩随文档，生产要会 fallback） |
| 多个 `v-model:foo` | **≥3.0** |
| `emits` 选项 | **≥3.0** |
| `<script setup>` | 3.0 实验，**≥3.2 稳定主推** |
| `defineProps` `defineEmits` `defineExpose` | **≥3.0/3.2** 宏 |
| `v-memo` | **≥3.2** |
| `effectScope` | **≥3.2** |
| `defineOptions` `defineSlots` | **≥3.3** |
| `defineModel` | 3.3 实验，**≥3.4 稳定** |
| 模板同名简写 `:id` 同 `id` 变量 | **≥3.4** |
| 解构 props 保持响应 | **≥3.5 稳定**（3.3/3.4 有过实验开关） |
| `useTemplateRef` `useId` `onWatcherCleanup` | **≥3.5** |

`filters`、`$on` / `$off` / `$once`、`.native`、`.sync`、`$listeners`、`Vue.set`、`$children` 在 3 里没有。对照见 [09 迁移](./09-migration-from-v2.md)。

表是查阅用的。下面按版本写能直接跑的用法。数字以这两张表为准。

## 入门

先记住两行：**3.0** 奠定现在这套写法，**3.5** 是你该安装的版本。3.1 放弃了 IE11，因为响应式改成了 Proxy，IE 没有 Proxy。

### ref 从 3.0 到 3.5 都这样写

`ref` 在 3.0 就稳定了，3.5 的补丁没有改它的用法，按钮计数仍然改 `.value`。

```vue
<script setup>
import { ref } from 'vue';
const n = ref(0);
</script>

<template>
  <button @click="n++">点了 {{ n }} 次</button>
</template>
```

点一次，按钮变成「点了 1 次」。

### createApp 从 3.0 就是入口

每个应用用 `createApp` 创建，插件挂在这份应用上，不再有一个全局的 `Vue` 单例。

```vue
<script>
import { createApp } from 'vue';
import App from './App.vue';
createApp(App).mount('#app');
</script>
```

`#app` 里出现根组件的模板。这段在 3.0 到 3.5 都一样。

### 多根、Teleport、emits 都是 3.0

3.0 同时带来了 Fragment、Teleport、Suspense 和 `emits`。新项目默认就有，不必等 3.5。

```vue
<script setup>
const emit = defineEmits(['save']);
</script>

<template>
  <header>标题</header>
  <button @click="emit('save')">保存</button>
</template>
```

页面上是标题和按钮两块。点击后父组件的 `@save` 会收到这次事件。

## 初级

每天用的东西，门槛都在 3.2。打开 `package.json`，`vue` 大于等于 3.2 就能把 `<script setup>` 当正式写法。

### script setup 从 3.2 起当推荐

3.0 时 `<script setup>` 还是实验语法。3.2 起顶层变量和 `import` 的组件自动出现在模板里。

```vue
<script setup>
import { ref } from 'vue';
import Panel from './Panel.vue';
const n = ref(1);
</script>

<template>
  <Panel />
  <p>{{ n }}</p>
</template>
```

`Panel.vue` 的内容和数字 1 一起出现。不用 `return`，也不用 `components: {}`。

### defineProps 不用从 vue 导入

`defineProps`、`defineEmits`、`defineExpose` 是编译器宏。3.2 的日常组件直接调用。

```vue
<script setup>
const props = defineProps({ title: String });
</script>

<template>
  <h2>{{ props.title }}</h2>
</template>
```

父组件写 `<Panel title="你好" />`，标题是你好。

### 同一个组件多个 v-model 是 3.0 就有的

参数写在 `v-model:` 后面，对应同名 prop 和 `update:` 事件。`.sync` 不要再出现。

```vue
<script setup>
defineProps({ title: String });
const emit = defineEmits(['update:title']);
function onInput(e) {
  emit('update:title', e.target.value);
}
</script>
```

父组件写 `v-model:title="name"`，输入会写回 `name`。

`v-memo` 也是 3.2：依赖数组不变就跳过这一行的更新。`defineModel` 在 3.3 仍是实验，锁在 3.2 时继续手写 `modelValue`。

## 中级

依赖已经是 3.4 或 3.5 时，用稳定的宏少写样板。仓库若还在 3.2 或 3.3，保持手写 props。

### defineModel 从 3.4 起可以依赖

它返回 ref，内部就是 `modelValue` 和 `update:modelValue`。

```vue
<script setup>
const model = defineModel({ default: '' });
</script>

<template>
  <input v-model="model" />
</template>
```

父组件写 `<Field v-model="name" />`，输入 Ada 后 `name` 是 Ada。

### 同名属性简写是 3.4

变量名和属性名一样时，写成 `:id` 就等于 `:id="id"`。3.3 及更早要写全。

```vue
<script setup>
import { ref } from 'vue';
const id = ref('a1');
const src = ref('/a.png');
</script>

<template>
  <img :id :src alt="封面" />
</template>
```

图片的 id 是 a1，地址是 `/a.png`。

### defineOptions 和 defineSlots 是 3.3

组件名写在 `defineOptions` 里，`KeepAlive` 的 `include` 才能对上。插槽类型用 `defineSlots`。

```vue
<script setup>
defineOptions({ name: 'UserList' });
defineSlots({ default: Object });
</script>

<template>
  <slot />
</template>
```

父组件 `<KeepAlive include="UserList">` 能缓存这个组件。

类型可以从别的文件引进 `defineProps`，泛型写在 `<script setup generic="T">` 上，这两件也是 3.3。

### 3.5 才让 props 解构保持响应

3.4 里 `const { label } = defineProps(...)` 拿到的是第一次的字符串。3.5 编译器会把它编回对 props 的读取。

```vue
<script setup>
const { label = '名称' } = defineProps({ label: String });
const model = defineModel({ default: '' });
</script>

<template>
  <label>{{ label }}<input v-model="model" /></label>
</template>
```

父组件写 `<NameField v-model="name" label="姓名" />`，输入改 `name`，左边的字跟着 `label` 变。

## 高级

3.5 的 `useTemplateRef`、`useId`、`onWatcherCleanup` 是日常页面后期会用到的三个 API。3.2 的 `effectScope` 和 `defineCustomElement` 也在这一层写完。

### useTemplateRef 用字符串对上模板 ref

3.5 起用 `useTemplateRef('input')` 明确对应模板上的 `ref="input"`，挂载后可以调用 DOM 方法。

```vue
<script setup>
import { onMounted, useTemplateRef } from 'vue';
const input = useTemplateRef('input');
onMounted(() => input.value?.focus());
</script>

<template>
  <input ref="input" />
</template>
```

组件挂上页面后，这个输入框获得焦点。

### useId 生成一对稳定的 id

服务端和客户端要同一对 `label for` 和 `input id` 时，用 `useId`，不要用 `Math.random()`。

```vue
<script setup>
import { useId } from 'vue';
const id = useId();
</script>

<template>
  <label :for="id">姓名</label>
  <input :id="id" />
</template>
```

点「姓名」会聚焦输入框。再渲染一次，这一对仍然匹配。

### onWatcherCleanup 停掉上一次的副作用

3.5 在 `watch` 回调里登记清理，下一次执行前先跑清理函数。

```vue
<script setup>
import { onWatcherCleanup, ref, watch } from 'vue';
const q = ref('');
watch(q, (keyword) => {
  const ctrl = new AbortController();
  onWatcherCleanup(() => ctrl.abort());
  fetch('/api?q=' + keyword, { signal: ctrl.signal });
});
</script>
```

`q` 从 a 连着改成 b 时，a 那次请求被 abort。

### effectScope 从 3.2 可以成组停下

`run` 里面创建的侦听器归这个 scope，调用 `stop()` 后它们不再执行。

```vue
<script setup>
import { effectScope, ref, watchEffect } from 'vue';
const scope = effectScope();
const n = ref(0);
scope.run(() => watchEffect(() => console.log(n.value)));
</script>
```

`n.value++` 会打印。`scope.stop()` 之后再改 `n`，不再打印。

### defineCustomElement 从 3.2 注册自定义元素

它返回一个浏览器自定义元素类，再用 `customElements.define` 挂到标签名上。

```vue
<script>
import { defineCustomElement } from 'vue';
const El = defineCustomElement({
  props: { name: String },
  template: '<p>{{ name }}</p>',
});
customElements.define('my-greet', El);
</script>
```

页面写 `<my-greet name="Ada"></my-greet>` 时，段落显示 Ada。3.4 重写过模板解析器，3.5.x 补丁只修问题，不换这些写法。

## 看完你应该能

- 看着 `package.json` 里的版本，判断能不能用 `<script setup>`、`defineModel`、props 解构
- 用 3.0 就有的 `ref` 和 `createApp` 写一个挂到页面上的计数按钮
- 在 3.2 项目里用 `defineProps`，并用手写 `modelValue` 代替 `defineModel`
- 在 3.4 里写 `defineModel` 和 `:id` 同名简写
- 在 3.5 里用 `useTemplateRef`、`useId`、`onWatcherCleanup`
- 查到过滤器、`$on`、`.sync` 在 3 里没有，并打开迁移篇
