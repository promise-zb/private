# Vue 3

面向新项目，也面向从 Vue 2 升级。默认按 **Composition API + `<script setup>`** 写。Options API 在 3 里仍然正式支持，新文件用 `<script setup>`。

当前主线：**3.5.x**（2024-09 起，之后多为补丁）。文档：[vuejs.org](https://vuejs.org/) / [cn.vuejs.org](https://cn.vuejs.org/)。

本仓库前端是 React，这份 Vue 笔记放在博客教程里学习用。Vue 2 对照：[vue2](../vue2/README.md)。

读者会写 HTML，也会写函数、对象和数组。下面每篇都按这个起点讲。

## 怎么读

| 顺序 | 文档 | 内容 | 版本 |
| --- | --- | --- | --- |
| 1 | [版本时间线](./01-version-timeline.md) | 3.0 → 3.5 特性表 | 查阅 |
| 2 | [相对 Vue 2 的核心变化](./02-core-changes.md) | createApp、多根、Teleport | **≥3.0** |
| 3 | [Proxy 响应式](./03-reactivity.md) | ref / reactive / computed / 不再需要 `$set` | **≥3.0** |
| 4 | [Composition API](./04-composition-api.md) | setup、生命周期、watch、composables | **≥3.0** |
| 5 | [`<script setup>`](./05-script-setup.md) | 宏、defineProps/Emits | **≥3.2 推荐写法** |
| 6 | [组件、插槽、内置](./06-components.md) | v-model 参数、Teleport、Suspense、Fragment | **≥3.0** |
| 7 | [3.3–3.5](./07-vue-3-3-to-3-5.md) | defineModel、useTemplateRef、props 解构 | **≥3.3 / 3.4 / 3.5** |
| 8 | [生态](./08-ecosystem.md) | Vite、Router 4、Pinia | 实践 |
| 9 | [从 2 迁移](./09-migration-from-v2.md) | 破坏性变更清单 | 升级 |

最短路径（新项目，按 3.5）：`createApp` → `ref`/`computed` → `<script setup>` + `defineProps` → `v-model` / 插槽 → 需要双向再 `defineModel`（≥3.4）。

### 九篇各自解决一件事

第 1 篇查版本，第 2 篇对照 Vue 2 的入口和模板结构，第 3 篇管数据怎么变，第 4 篇把逻辑收进函数，第 5 篇用编译器宏写组件，第 6 篇让组件互相通信，第 7 篇用上 3.3 到 3.5 的省事写法，第 8 篇接上路由和全局状态，第 9 篇把旧项目改到能编译。

## 入门

只读第 1、2 章。你会创建应用，并用一个 `ref` 在按钮上计数。

### 创建一个应用

`createApp` 接收根组件，`mount` 把它画进页面上已经有的节点。

```vue
<script>
import { createApp } from 'vue';
import App from './App.vue';

createApp(App).mount('#app');
</script>
```

`index.html` 里有 `<div id="app"></div>` 时，这块区域显示 `App.vue`。

### 用 ref 计数

`ref` 包住一个会变的值，模板里直接写名字，点击会加 1。

```vue
<script setup>
import { ref } from 'vue';
const n = ref(0);
</script>

<template>
  <button @click="n++">{{ n }}</button>
</template>
```

点一下，按钮上的数字从 0 变成 1。模板里写 `n`，不用写 `n.value`。

### 组件可以并列两个根

Vue 3 的模板最外层可以有多个节点，中间不必再包一层 `div`。

```vue
<template>
  <header>标题</header>
  <main>正文</main>
</template>
```

页面上是「标题」和「正文」两块。这种多个根叫 Fragment。

### 先对上版本再抄代码

新项目安装 Vue 3.5。`defineModel` 要 3.4，`useTemplateRef` 要 3.5，版本不够时编译器会说宏不存在。查表用[版本时间线](./01-version-timeline.md)。

## 初级

读第 3、4、5 章。每天写组件，会四件事：`ref` 存数据，`computed` 算展示，`watch` 盯变化，`defineProps` / `defineEmits` 和父组件通信。

### 用 computed 显示派生文字

能从现有数据算出来的字，放进 `computed`，源一变，结果跟着变。

```vue
<script setup>
import { computed, ref } from 'vue';
const props = defineProps({ title: String });
const n = ref(1);
const label = computed(() => `${props.title} ${n.value}`);
</script>

<template>
  <p>{{ label }}</p>
</template>
```

`title` 是「分数」、`n` 是 1 时，页面显示「分数 1」。`n` 一变，文字跟着变。

### 用 watch 在值变化时做一件事

`watch` 不负责算展示文字，它负责值变了以后去请求、打日志或写回别处。

```vue
<script setup>
import { ref, watch } from 'vue';
const keyword = ref('');
watch(keyword, (value) => {
  console.log(value);
});
</script>
```

把 `keyword.value` 改成 `'vue'`，控制台打印 vue。

### 向父组件声明 props 和事件

`defineProps` 接收父组件传来的数据，`defineEmits` 声明子组件会抛出的事件。

```vue
<script setup>
const props = defineProps({ title: String });
const emit = defineEmits(['save']);
function onSave() {
  emit('save', props.title);
}
</script>

<template>
  <button @click="onSave">{{ props.title }}</button>
</template>
```

父组件写 `<Editor title="日报" @save="onSave" />`，点击后 `onSave` 收到「日报」。

### 同一段逻辑放进 use 开头的函数

计数、请求、监听如果两处都要用，抽成函数，每个组件调用一次就有自己的数据。

```vue
<script setup>
import { ref } from 'vue';
function useCounter() {
  const n = ref(0);
  function add() { n.value += 1; }
  return { n, add };
}
const { n, add } = useCounter();
</script>

<template>
  <button @click="add">{{ n }}</button>
</template>
```

每点一次，数字加 1。另一个组件再调用 `useCounter()`，数字互不影响。

## 中级

读第 6、7 章。页面要拆组件：父组件拿数据，子组件用 `v-model` 改数据，弹层再用 `Teleport`。依赖是 3.4 及以上时，双向绑定用 `defineModel`。

### 子组件用 defineModel 接住 v-model

`defineModel` 返回一个 ref，输入框改它，父组件的变量跟着改。

```vue
<script setup>
const model = defineModel({ default: '' });
</script>

<template>
  <input v-model="model" />
</template>
```

父组件写 `<Field v-model="name" />` 后，输入会写回 `name`。输入框、开关这种「子组件改、父组件存」的字段用它。纯展示只用 props。

### 默认插槽把父组件的内容摆进来

子组件写 `<slot />` 的地方，会被父组件标签中间的内容换掉。

```vue
<template>
  <section>
    <h3>卡片</h3>
    <slot />
  </section>
</template>
```

父组件写 `<Card>正文</Card>`，页面是「卡片」加上「正文」。

### Teleport 把弹层送到 body

对话框要盖住整页时，用 `Teleport` 把节点挂到 `body`，数据仍留在当前组件。

```vue
<script setup>
import { ref } from 'vue';
const open = ref(false);
</script>

<template>
  <button @click="open = true">打开</button>
  <Teleport to="body">
    <p v-if="open">对话框</p>
  </Teleport>
</template>
```

点「打开」后，这段文字出现在 `body` 末尾，`open` 仍是这个组件的 ref。

### 3.5 可以解构 props

3.5 里从 `defineProps` 解构出来的字段仍会跟着父组件变。更早的版本解构后只是普通值。

```vue
<script setup>
const { label = '名称' } = defineProps({ label: String });
</script>

<template>
  <span>{{ label }}</span>
</template>
```

父组件把 `label` 从「名称」改成「姓名」，这里的文字会变成姓名。

## 高级

读第 8、9 章。新项目用 Vite 官方脚手架，路由用 Vue Router 4，跨页状态用 Pinia。旧仓库升级时按迁移清单改入口、依赖和已删除的 API。

### 用 Vue Router 4 读地址参数

`useRoute()` 读当前地址，`params.id` 就是路径里那一段。

```vue
<script setup>
import { useRoute } from 'vue-router';
const route = useRoute();
</script>

<template>
  <p>{{ route.params.id }}</p>
</template>
```

地址是 `/p/3` 时，段落里是 3。配套路由表用 `createRouter`，不要用 Vue Router 3。

### 用 Pinia 保存换页还在的数据

登录名这种跨页数据放进 Pinia 的 setup store，两个页面读到同一份。

```vue
<script setup>
import { ref } from 'vue';
import { defineStore } from 'pinia';
export const useUser = defineStore('user', () => {
  const name = ref('');
  return { name };
});
</script>
```

入口还要 `app.use(createPinia())`。新项目用 Pinia，不要把 Vuex 当成 Vue 3 的默认选择。

### 异步组件外面套 Suspense

`<script setup>` 顶层有 `await` 时，这个组件是异步的，父级用 `Suspense` 给出等待画面。

```vue
<template>
  <Suspense>
    <AsyncPage />
    <template #fallback>加载中</template>
  </Suspense>
</template>
```

`AsyncPage` 还在请求时显示「加载中」，请求结束换成那个页面。

### 升级时先换入口和已删除的 API

`new Vue().$mount` 换成 `createApp`，过滤器、`$on`、`.sync`、`.native` 按[迁移篇](./09-migration-from-v2.md)逐条改。Options API 可以留在还没改的文件里。

```vue
<script>
import { createApp } from 'vue';
import App from './App.vue';
createApp(App).mount('#app');
</script>
```

页面挂到 `#app`。Router 3、Vuex 3、Element UI 不能配 Vue 3，分别换成 Vue Router 4、Pinia、Element Plus。

## 看完你应该能

- 按上面的表从第 1 篇读到第 9 篇，并说出每一篇在解决什么
- 用 `createApp` 挂载应用，并用 `ref` 做按钮计数
- 用 `computed` 显示派生文字，用 `watch` 在关键字变化时打印
- 写一个接收 `title`、点击后 `emit('save')` 的子组件
- 用 `defineModel` 把输入框接回父组件的变量
- 用默认插槽和 `Teleport` 做一张卡片和一个对话框
- 在 3.5 里解构 props，并知道更早版本不能这样写
- 新建项目时选 Vue Router 4 和 Pinia，升级旧项目时打开迁移篇
