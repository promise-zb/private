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

表是查阅用的。下面说写代码时怎么用这些版本。

## 入门

先记住两行：**3.0** 奠定现在这套写法，**3.5** 是你该安装的版本。中间的 3.1 到 3.4 先别背。

`ref` 从 3.0 就有，到 3.5 仍然这样写：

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

这一层可以先不管：`defineModel`、`useTemplateRef`、`effectScope`、自定义元素、解析器重写。报「找不到这个宏」时再回来对版本。

## 初级

每天用的东西，门槛都在 3.2 以前。打开 `package.json`，`vue` 大于等于 3.2 就能写下面这些。

**计数和派生值，3.0 就有**

```vue
<script setup>
import { computed, ref } from 'vue';
const n = ref(2);
const double = computed(() => n.value * 2);
</script>

<template>
  <p>{{ double }}</p>
</template>
```

页面显示 4。`n` 改成 3，显示变成 6。

**组件写在 `<script setup>` 里，3.2 起当正式推荐**

3.0 时它还是实验语法。现在新文件直接用，顶层变量和 `import` 的组件自动出现在模板里，不用 `return`，也不用 `components: {}`。

**向父组件声明 props，3.2 日常就用宏**

```vue
<script setup>
const props = defineProps({ title: String });
</script>

<template>
  <h2>{{ props.title }}</h2>
</template>
```

父组件写 `<Panel title="你好" />`，标题是你好。`defineProps` 不用从 `vue` 导入。

**同一个组件多个双向字段，3.0 就支持**

```vue
<script setup>
defineProps({ title: String });
const emit = defineEmits(['update:title']);
function onInput(e) {
  emit('update:title', e.target.value);
}
</script>
```

父组件可以写 `v-model:title="name"`。`.sync` 不要再出现在新代码里。

最常见的错：项目还锁在 3.2，却抄了 3.4 的 `defineModel`。编译器会报这个宏不存在。先看版本，3.2 就用手写的 `modelValue` 和 `update:modelValue`。

## 中级

真做表单页、并且依赖已经是 3.5 时，用 `defineModel` 和 props 解构，少写重复代码。仓库若还在 3.2 或 3.3，保持手写 props，不要为了少三行去开实验开关。

```vue
<script setup>
const model = defineModel({ default: '' });
const { label = '名称' } = defineProps({ label: String });
</script>

<template>
  <label>
    {{ label }}
    <input v-model="model" />
  </label>
</template>
```

父组件写 `<NameField v-model="name" label="姓名" />`，输入会改到父组件的 `name`。3.5 里解构出来的 `label` 仍会跟着 props 变。

什么时候用：`vue` 已经是 3.5，团队也接受这套宏。什么时候别用：要兼容 3.4 及更早。那些版本里把 props 解构后，`label` 只是普通字符串，父组件再改标题，输入框旁边的字不会更新。同名简写 `:id`（等于 `:id="id"`）也是 3.4 才有，旧模板别省写成这样。

## 高级

3.5 还有三个页面后期才用到的 API：`useTemplateRef`、`useId`、`onWatcherCleanup`。3.1 的 IE 收尾、3.3 的泛型组件和 `defineSlots`，绝大多数业务碰不到。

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

组件挂上页面后，这个输入框获得焦点。字符串 `'input'` 明确对应模板上的 `ref`。

这些现在用不上也没关系。继续用 `ref` 和 `computed` 就能做完普通页面。3.5.x 补丁只修问题，不换这套写法。自定义元素 `defineCustomElement` 是把组件编成 Web Component，做后台页面时可以一直不碰。

## 看完你应该能

- 看着 `package.json` 里的版本，判断能不能用 `<script setup>`、`defineModel`、props 解构
- 用 3.0 就有的 `ref` 写一个计数按钮
- 用 `defineProps` 把父组件的 `title` 显示出来
- 在 3.5 项目里写一个带 `label` 的 `defineModel` 输入框
- 查到 `useTemplateRef` 属于 3.5，暂时不用也不影响交页面
