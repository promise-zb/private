# 5. `<script setup>`

**3.0 时是实验，≥3.2（2021-08）稳定，并成为官方推荐写法。** 它是编译器语法糖：`<script setup>` 顶层的变量、函数、`import` 会自动进入模板，不用 `return`，也不用写 `components: {}`。

宏（`defineProps` 这类）由编译器注入，不要从 `vue` 导入。

## 入门

一个组件最少就是：导入要用的东西，声明状态，在模板里用。

```vue
<script setup>
import { ref } from 'vue';
import Foo from './Foo.vue';
const n = ref(0);
</script>

<template>
  <Foo />
  <button @click="n++">{{ n }}</button>
</template>
```

`Foo.vue` 里如果只有一行「你好」，页面上就是「你好」加上一颗从 0 开始的按钮。点按钮，数字加 1。`Foo` 没有登记到 `components` 里，模板也能用。

这一层可以先不管：`defineEmits`、`defineExpose`、顶层 `await`、CSS 里的 `v-bind`。先让局部组件和本地状态出现在页面上。

## 初级

**props：父组件传进来的只读数据**

```vue
<script setup>
const props = defineProps({
  title: { type: String, required: true },
});
</script>

<template>
  <h2>{{ props.title }}</h2>
</template>
```

父组件写 `<Heading title="日报" />`，页面显示日报。在脚本里读 `props.title`。3.5 之前不要写成 `const { title } = defineProps(...)`，那样会丢掉响应。

**事件：子组件通知父组件**

```vue
<script setup>
const emit = defineEmits(['save']);
function onClick() {
  emit('save', 1);
}
</script>

<template>
  <button @click="onClick">保存</button>
</template>
```

父组件写 `<Editor @save="onSave" />` 时，点击后 `onSave` 收到数字 1。没在 `defineEmits` 里声明的事件，可能掉到根节点上变成原生监听。

**父组件要调用子组件的方法时，用 `defineExpose`**

```vue
<script setup>
import { ref } from 'vue';
const input = ref(null);
function focus() {
  input.value?.focus();
}
defineExpose({ focus });
</script>

<template>
  <input ref="input" />
</template>
```

默认情况下，父组件的 ref 拿不到 `focus`。写了 `defineExpose` 之后，父组件 `childRef.value.focus()` 才能让这个输入框聚焦。

**类型写法（项目开了 TypeScript 再用）**

```vue
<script setup lang="ts">
const props = defineProps<{ title: string }>();
const emit = defineEmits<{ save: [id: string] }>();
</script>
```

`props.title` 是字符串。`emit('save', id)` 要求 `id` 也是字符串。≥3.3 可以把这个类型从别的文件 `import` 进来再交给 `defineProps`。

最常见的错：从 `vue` 里 `import { defineProps }`。它不是运行时函数，导入要么报不存在，要么你绕过了编译器，模板和类型都对不上。删掉这行导入，直接调用即可。

## 中级

一个会交给别人用的输入条，通常同时要：收到标签、在用户确认时抛出当前文字、并允许父组件主动聚焦。三件事写在一个 `<script setup>` 里。

```vue
<script setup>
import { ref } from 'vue';
const props = defineProps({ label: String });
const emit = defineEmits(['save']);
const input = ref(null);
const text = ref('');
function save() {
  emit('save', text.value);
}
function focus() {
  input.value?.focus();
}
defineExpose({ focus });
</script>
```

模板里用 `props.label`、`v-model="text"` 和 `@click="save"`。父组件监听 `@save` 能拿到输入文字；拿到组件 ref 后调用 `focus()`，光标进输入框。

什么时候用：这个文件就是一个组件，状态只服务于这块模板。什么时候别用：同一段请求要在三个页面复用，把请求抽成 `useXxx`，组件里只保留 props 和 emit。不要为了「看起来像 Vue 2」再写一块 Options API 的 `export default` 去登记 `components`，`<script setup>` 里 `import` 过的组件已经可用。

需要组件名（给 KeepAlive 的 `include`）时，3.3 起用 `defineOptions({ name: 'SearchBar' })`。更早的版本才额外加一块不带 `setup` 的 `<script>`。

## 高级

顶层 `await` 和 CSS `v-bind` 是后面才用到的两件事。现在用不上也没关系。

`<script setup>` 最顶层可以直接 `await`。这个组件会变成异步组件，父级要用 `<Suspense>` 包住，否则父组件渲染时会警告，内容不出现。

```vue
<script setup>
const data = await fetch('/api/user').then((r) => r.json());
</script>

<template>
  <p>{{ data.name }}</p>
</template>
```

请求返回 `{ name: 'Ada' }` 时，段落显示 Ada。Vue 2.7 没有这套顶层 `await`。普通「进来再请求」继续用 `onMounted` 即可，不必为了少写一行钩子把整个页面变成异步组件。

样式要跟某个 `ref` 走，用 CSS `v-bind`（≥3.2）：

```vue
<script setup>
import { ref } from 'vue';
const color = ref('red');
</script>

<style scoped>
.el { color: v-bind(color); }
</style>
```

`color.value = 'blue'` 之后，`.el` 的文字变成蓝色。编译器把它做成 CSS 变量。读插槽和透传属性时，用 `useSlots()`、`useAttrs()`，因为 `<script setup>` 没有 `setup(props, ctx)` 的第二个参数。

## 看完你应该能

- 新建一个 `<script setup>` 组件，引入子组件并在模板里直接使用
- 用 `defineProps` 显示必填的 `title`
- 用 `defineEmits` 在点击时把一个 id 传给父组件
- 用 `defineExpose` 露出 `focus`，让父组件能聚焦输入框
- 确认没有写 `import { defineProps } from 'vue'`
