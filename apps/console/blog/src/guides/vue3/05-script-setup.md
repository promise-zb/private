# 5. `<script setup>`

**3.0 时是实验，≥3.2（2021-08）稳定，并成为官方推荐写法。** 它是编译器语法糖：`<script setup>` 顶层的变量、函数、`import` 会自动进入模板，不用 `return`，也不用写 `components: {}`。

宏（`defineProps`、`defineEmits`、`defineExpose`、`withDefaults`、`defineOptions`、`defineSlots`、`defineModel`）由编译器处理，不要从 `vue` 导入。

## 入门

### 顶层绑定自动出现在模板里

导入的组件、`ref` 和函数写在顶层，模板里直接用名字。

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

`Foo.vue` 里如果只有一行「你好」，页面上就是「你好」加上一颗从 0 开始的按钮。点按钮，数字加 1。

### 自动给模板用，不会自动给父组件

顶层变量模板能读。父组件拿到的组件 ref，默认看不到这些变量，除非 `defineExpose`。

```vue
<script setup>
import { ref } from 'vue';
const secret = ref('内部');
</script>

<template>
  <p>{{ secret }}</p>
</template>
```

这个组件自己的段落显示「内部」。父组件的 `child.secret` 是 `undefined`。

### 宏不要从 vue 导入

`defineProps` 不是运行时函数。写了 `import { defineProps } from 'vue'` 会报不存在，或者绕过编译器，模板对不上。

```vue
<script setup>
const props = defineProps({ title: String });
</script>

<template>
  <h2>{{ props.title }}</h2>
</template>
```

父组件写 `<Heading title="日报" />`，标题是日报。删掉任何对 `defineProps` 的导入。

### props 在脚本里当只读对象读

运行时声明用对象写类型、`required` 和 `default`。脚本里读 `props.title`，不要给它赋值。

```vue
<script setup>
const props = defineProps({
  title: { type: String, required: true },
  count: { type: Number, default: 0 },
});
</script>

<template>
  <h2>{{ props.title }} {{ props.count }}</h2>
</template>
```

父组件写 `<Heading title="日报" />`，标题是「日报 0」。`count` 用了默认值。

## 初级

### 类型声明配 withDefaults 写默认值

项目开了 TypeScript 时，`defineProps<{}>()` 只描述类型。可选字段的默认值交给 `withDefaults`。

```vue
<script setup lang="ts">
const props = withDefaults(defineProps<{ title?: string; likes?: number }>(), {
  title: '你好',
  likes: 0,
});
</script>

<template>
  <p>{{ props.title }} {{ props.likes }}</p>
</template>
```

父组件什么都不传时，段落是「你好 0」。传了 `title="日报"`，前半变成日报，`likes` 仍是 0。

### 事件用 defineEmits 声明

数组写法只声明名字。对象写法可以校验参数，校验函数返回 false 时控制台会警告。

```vue
<script setup>
const emit = defineEmits({
  save: (id) => typeof id === 'number',
});
function onClick() {
  emit('save', 1);
}
</script>

<template>
  <button @click="onClick">保存</button>
</template>
```

父组件写 `<Editor @save="onSave" />`，点击后 `onSave` 收到数字 1。没在 `defineEmits` 里声明的事件，可能掉到根节点上变成原生监听。

### 类型写法把参数形状写在泛型里

`defineEmits<{ save: [id: string] }>()` 表示 `save` 的第一个参数是字符串。≥3.3 可以把 props 类型从别的文件 `import type` 进来。

```vue
<script setup lang="ts">
const props = defineProps<{ title: string }>();
const emit = defineEmits<{ save: [id: string] }>();
function onClick() {
  emit('save', props.title);
}
</script>
```

`props.title` 是字符串。点击时 `emit('save', props.title)` 把这个字符串交给父组件。

### 父组件要调用的方法用 defineExpose

只有放进 `defineExpose` 的函数或 ref，父组件的模板 ref 才能调用。交出去的 ref 会被拆开，父组件拿到的是值，不是 ref 对象。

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

父组件在自己的 `onMounted` 里调用 `child.value.focus()`，这个输入框获得焦点。

### 组件名和 inheritAttrs 用 defineOptions

3.3 起，`KeepAlive` 要的 `name`、以及关掉属性透传的 `inheritAttrs: false`，写在 `defineOptions` 里。

```vue
<script setup>
defineOptions({ name: 'SearchBar', inheritAttrs: false });
</script>

<template>
  <label v-bind="$attrs">搜索</label>
</template>
```

`include="SearchBar"` 能匹配这个组件。父组件写的 class 落到 `label` 上，因为自动透传被关掉后，由你自己 `v-bind="$attrs"`。

### defineSlots 声明插槽会收到什么

3.3 起用它描述每个插槽的参数。运行时它返回和 `useSlots()` 一样的插槽对象。

```vue
<script setup>
const slots = defineSlots();
</script>

<template>
  <section>
    <slot />
    <p v-if="!slots.default">没有内容</p>
  </section>
</template>
```

父组件在标签中间写了字，那些字出现在 `section` 里，下面那行「没有内容」不出现。什么都不写时，只显示「没有内容」。

### 双向绑定用 defineModel

3.4 起稳定。它返回一个 ref，对应 `modelValue` 和 `update:modelValue`。脚本里读 `model.value`。

```vue
<script setup>
const model = defineModel({ default: '' });
</script>

<template>
  <input v-model="model" />
</template>
```

父组件写 `<Field v-model="name" />`。输入 Ada，`name` 变成 Ada。带名字的写法是 `defineModel('title')`，父组件用 `v-model:title`。修饰符和版本差别在 [3.3–3.5](./07-vue-3-3-to-3-5.md)。

## 中级

### 宏只能写在 script setup 的顶层

不要把 `defineProps` 放进 `if` 或函数。编译器要在编译时看到它。一个组件里每种宏调用一次。

```vue
<script setup>
const props = defineProps({ title: String });
const emit = defineEmits(['save']);
function save() {
  emit('save', props.title);
}
</script>

<template>
  <button @click="save">{{ props.title }}</button>
</template>
```

父组件传入「日报」并监听 `@save`，点击后收到「日报」。

### 一个输入条同时要 props、emit 和 expose

标签从 props 来，确认时把文字抛出去，父组件还能主动让输入框聚焦。

```vue
<script setup>
import { ref } from 'vue';
const props = defineProps({ label: String });
const emit = defineEmits(['save']);
const input = ref(null);
const text = ref('');
function save() { emit('save', text.value); }
function focus() { input.value?.focus(); }
defineExpose({ focus });
</script>

<template>
  <label>{{ props.label }}<input ref="input" v-model="text" /></label>
  <button @click="save">保存</button>
</template>
```

父组件 `@save` 拿到输入文字。调用暴露的 `focus()`，光标进输入框。

### 同一段逻辑两处要用时抽成 composable

这个文件只保留和模板、props、emit 有关的代码。请求放到 `useXxx` 里，组件调用它。

```vue
<script setup>
import { useTitle } from './useTitle';
const props = defineProps({ id: String });
const { title } = useTitle(props);
</script>

<template>
  <h1>{{ title }}</h1>
</template>
```

`useTitle` 里按 `props.id` 请求，`title` 从「加载中」变成接口返回的字符串。不要再写一块选项式 `export default` 去登记 `components`。

### 没有 setup 参数时用 useAttrs 和 useSlots

非 prop 属性在 `useAttrs()`，插槽函数在 `useSlots()`。在脚本里读它们，才能在 `watch` 里用。

```vue
<script setup>
import { useAttrs, useSlots } from 'vue';
const attrs = useAttrs();
const slots = useSlots();
</script>

<template>
  <div v-bind="attrs">
    <slot />
  </div>
</template>
```

父组件写 `<Box class="box" id="a">正文</Box>` 时，外层 div 带上 class 和 id，中间是「正文」。`slots.default` 是渲染这段内容的函数。

### 样式跟着 ref 走用 CSS v-bind

3.2 起，`<style>` 里的 `v-bind(color)` 会变成 CSS 变量，`color` 一变，样式跟着变。

```vue
<script setup>
import { ref } from 'vue';
const color = ref('red');
</script>

<template>
  <p class="el">字</p>
  <button @click="color = 'blue'">变色</button>
</template>

<style scoped>
.el { color: v-bind(color); }
</style>
```

一开始「字」是红色。点击后变成蓝色。`v-bind` 里也可以写一个表达式，例如 `v-bind(color + '!important')` 并不合适，保持它是一个值。

### 泛型组件把列表元素的类型传进来

3.3 起，`<script setup generic="T">` 让 props 里的 `T` 由父组件的实参决定。需要 TypeScript。

```vue
<script setup lang="ts" generic="T extends { id: number }">
defineProps<{ items: T[]; selected: T }>();
</script>

<template>
  <p>{{ items.length }}</p>
</template>
```

父组件传入带 `id` 的对象数组，段落显示长度。`selected` 必须是数组元素那一种类型。

### 顶层 await 让这个组件变成异步组件

`<script setup>` 最顶层可以直接 `await`。父级要用 `<Suspense>` 包住，否则内容不出现，并有警告。

```vue
<script setup>
const data = await fetch('/api/user').then((r) => r.json());
</script>

<template>
  <p>{{ data.name }}</p>
</template>
```

请求返回 `{ name: 'Ada' }` 时，段落显示 Ada。`await` 只能写在顶层，不能为了它把 `defineProps` 放到后面的分支里。普通「进来再请求」继续用 `onMounted`。

## 高级

### useTemplateRef 用字符串对应模板 ref

3.5 起，`useTemplateRef('input')` 在挂载后指向 `ref="input"` 的元素。名字是字符串，不依赖变量名刚好相同。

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

组件挂上页面后，输入框获得焦点。3.5 之前把 `const input = ref(null)` 和 `ref="input"` 写成同一个名字，效果相同。`v-for` 里同一个 ref 名字会收成数组。

### defineModel 的 get 和 set 改进出的值

`get` 改显示出来的值，`set` 改写回父组件的值。需要修饰符时，把返回值解构成 ref 和 modifiers。

```vue
<script setup>
const [model, modifiers] = defineModel({
  set(value) {
    if (modifiers.capitalize) return value.charAt(0).toUpperCase() + value.slice(1);
    return value;
  },
});
</script>

<template>
  <input v-model="model" />
</template>
```

父组件写 `<Field v-model.capitalize="name" />`，输入 ada 后 `name` 变成 Ada。这是 3.4 的稳定写法。

### defineExpose 可以交出一个 ref 的当前能力

父组件通过模板 ref 调用的是暴露出去的函数。想让父组件读到一个数字，把 ref 放进对象，父组件读到的是拆开后的值。

```vue
<script setup>
import { ref } from 'vue';
const n = ref(0);
function add() { n.value += 1; }
defineExpose({ n, add });
</script>

<template>
  <button @click="add">{{ n }}</button>
</template>
```

父组件 `child.n` 是数字 0，调用 `child.add()` 后变成 1。不要在父组件里写 `child.n.value`。

### 异步组件的错误交给 Suspense 和外层

顶层 `await` 拒绝时，最近的 `Suspense` 不会自动变成错误页，错误会走到 `onErrorCaptured`。

```vue
<script setup>
import { onErrorCaptured, ref } from 'vue';
const message = ref('');
onErrorCaptured((err) => { message.value = err.message; return false; });
</script>

<template>
  <p v-if="message">{{ message }}</p>
  <Suspense v-else>
    <AsyncUser />
    <template #fallback>加载中</template>
  </Suspense>
</template>
```

`AsyncUser` 还在请求时显示「加载中」。请求抛错时，段落换成错误信息。

### 编译器宏和普通导入可以写在一起

从 `vue` 导入的是运行时 API，例如 `ref`、`computed`、`useTemplateRef`。宏和它们放在同一个 `<script setup>` 里，各干各的。

```vue
<script setup>
import { computed, ref } from 'vue';
const props = defineProps({ price: Number });
const n = ref(1);
const total = computed(() => props.price * n.value);
</script>

<template>
  <p>{{ total }}</p>
</template>
```

`price` 是 10、`n` 是 1 时，段落显示 10。`n.value = 2` 后显示 20。

## 看完你应该能

- 新建一个 `<script setup>` 组件，引入子组件并在模板里直接使用
- 用 `defineProps` 和 `withDefaults` 声明必填标题和默认数字
- 用 `defineEmits` 在点击时把一个 id 传给父组件，并且没有 `import { defineProps }`
- 用 `defineExpose` 露出 `focus`，让父组件聚焦输入框
- 用 `defineOptions` 写组件名，用 `defineSlots` 判断默认插槽在不在
- 用 `defineModel` 接住 `v-model`，并用 `set` 处理 `capitalize` 修饰符
- 在 3.5 里用 `useTemplateRef` 聚焦，在顶层 `await` 时让父级包 `Suspense`
- 用 `useAttrs`、`useSlots` 和 CSS `v-bind` 处理透传属性和跟数据走的颜色
