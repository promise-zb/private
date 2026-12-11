# Vue 3

面向新项目，也面向从 Vue 2 升级。默认按 **Composition API + `<script setup>`** 写。Options API 在 3 里仍然正式支持，不是废弃；新文件不要把它当成推荐写法。

当前主线：**3.5.x**（2024-09 起，之后多为补丁）。文档：[vuejs.org](https://vuejs.org/) / [cn.vuejs.org](https://cn.vuejs.org/)。

本仓库前端是 React，这份 Vue 笔记放在博客教程里学习用。Vue 2 对照：[vue2](../vue2/README.md)。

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

下面四层是「读到哪一步，只要会什么」。后面的章先跳过，不会影响你把当前这一步做出来。

## 入门

只读第 1、2 章。你会创建应用，并用一个 `ref` 在按钮上计数。

```vue
<script setup>
import { ref } from 'vue';
const n = ref(0);
</script>

<template>
  <button @click="n++">{{ n }}</button>
</template>
```

点一下，按钮上的数字加 1。模板里写 `n`，不用写 `n.value`。

这一步可以先不管：Pinia、路由、Teleport、迁移表、3.4 以后的宏。版本表先知道「新项目按 3.5」即可。

## 初级

读第 3、4、5 章。每天写组件，只要会四件事：`ref` 存数据，`computed` 算展示，`watch` 盯变化，`defineProps` / `defineEmits` 和父组件通信。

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

这一步可以先不管：自己抽 composable、`provide`、`defineModel`。逻辑先写在当前组件里。

## 中级

读第 6、7 章。页面要拆组件：父组件拿数据，子组件用 `v-model` 改数据，弹层再用 `Teleport`。依赖是 3.4 及以上时，双向绑定用 `defineModel`。

```vue
<script setup>
const model = defineModel({ default: '' });
</script>

<template>
  <input v-model="model" />
</template>
```

父组件写 `<Field v-model="name" />` 后，输入会写回 `name`。

什么时候用：输入框、开关，这种「子组件改、父组件存」的字段。什么时候别用：纯展示用 props 即可；请求、路由先别塞进这个小组件。Suspense 和 `v-memo` 这一步不用。

## 高级

读第 8、9 章。新项目用 Vite 官方脚手架，路由用 Vue Router 4，跨页状态用 Pinia。只有旧仓库要升级时才看迁移清单。

```vue
<script setup>
import { useRoute } from 'vue-router';
const route = useRoute();
</script>

<template>
  <p>{{ route.params.id }}</p>
</template>
```

地址是 `/p/3` 时，段落里是 3。

Router 3、Vuex 3、Element UI 不能配 Vue 3。你现在不做升级的话，这些名字知道即可，用不上也没关系。

## 看完你应该能

- 按上面的表从第 1 篇读到第 9 篇，并说出每一篇在解决什么
- 做一个按钮计数页，并用 `computed` 显示双倍数字
- 写一个接收 `title`、点击后 `emit` 的子组件
- 用 `defineModel` 把输入框接回父组件的变量
- 新建项目时选 Router 4 和 Pinia，升级旧项目时再打开迁移篇
