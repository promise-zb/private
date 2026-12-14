# 2. 相对 Vue 2 的核心变化

**版本：≥3.0（2020-09）。** `v-if`、`v-for`、`v-model`、`@click` 都还在。变的是应用怎么启动、组件能不能有多个根、插件注册在谁身上，以及一批 Vue 2 的全局能力被删掉或改名。

这一章把入口、模板结构和那些破坏性差别写完。响应式的每个 API 在 [Proxy 响应式](./03-reactivity.md)，组件通信的细节在 [组件](./06-components.md)，升级对照表在 [迁移](./09-migration-from-v2.md)。

## 入门

一个 Vue 3 应用从 `createApp` 开始。你交给它根组件，再挂到页面上已有的一个节点。

### 用 createApp 挂上根组件

`createApp(App).mount('#app')` 把 `App.vue` 画进 `index.html` 里的 `<div id="app">`。

```vue
<script>
import { createApp } from 'vue';
import App from './App.vue';

createApp(App).mount('#app');
</script>
```

根组件里写 `<h1>你好</h1>` 时，刷新后这块区域出现「你好」。

### 模板里的 v-if 和 v-for 还在

条件和列表的写法没换，数据仍然来自 `<script setup>` 里的 `ref`。

```vue
<script setup>
import { ref } from 'vue';
const show = ref(true);
const items = ref(['甲', '乙']);
</script>

<template>
  <ul v-if="show">
    <li v-for="item in items" :key="item">{{ item }}</li>
  </ul>
</template>
```

`show` 为真时，列表是「甲」「乙」两行。`v-if` 和 `v-for` 不要写在同一个标签上，编译会报错。

### 根组件里用 ref 计数

新文件用 `<script setup>`。模板里的 `n++` 会改到 `n.value`。

```vue
<script setup>
import { ref } from 'vue';
const n = ref(0);
</script>

<template>
  <button @click="n++">{{ n }}</button>
</template>
```

每点一次，按钮上的数字加 1。

### 每个 createApp 是一份独立应用

组件、指令、插件只属于创建它们的那一份应用，第二份要自己再注册。

```vue
<script>
import { createApp } from 'vue';
import App from './App.vue';
import Widget from './Widget.vue';

createApp(App).mount('#app');
createApp(Widget).mount('#widget');
</script>
```

`#app` 显示 `App`，`#widget` 显示 `Widget`。装在第一份上的路由，第二份里用不了。

## 初级

### 一个组件可以有多个根节点

模板最外层可以并列几个元素，浏览器里不会多出一个包裹用的 `div`。

```vue
<template>
  <header>标题</header>
  <main>正文</main>
</template>
```

页面上是「标题」和「正文」两块。

### 多个根叫 Fragment

Fragment 是「这一层没有自己的 DOM 盒子」。`<template v-for>` 包一层列表时也是 Fragment，外面不会多一个元素。

```vue
<script setup>
const items = ['甲', '乙'];
</script>

<template>
  <template v-for="item in items" :key="item">
    <dt>{{ item }}</dt>
    <dd>说明</dd>
  </template>
</template>
```

页面上是两组 `dt` 和 `dd`，没有额外的包裹标签。`key` 写在这个 `<template>` 上。

### 新文件用 script setup

顶层的 `ref`、函数和 `import` 进来的组件自动出现在模板里，不用 `return`，也没有 `this`。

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

页面上是 `Panel` 的内容，加上数字 1。选项式在 3 里仍能运行，新文件按这段写。

### 插件挂在这一份 app 上

路由、状态库用 `app.use` 装上，再 `mount`。只有这个应用里的组件能用到。

```vue
<script>
import { createApp } from 'vue';
import App from './App.vue';
import router from './router';

const app = createApp(App);
app.use(router);
app.mount('#app');
</script>
```

地址变化时，这个应用按 `router` 换页面。再 `createApp` 一次时，要自己再 `use` 一次。

### 全局 API 改挂在 app 上

Vue 2 写在 `Vue` 上的注册，在 3 里写在 `createApp` 返回的应用上。

```vue
<script>
import { createApp } from 'vue';
import App from './App.vue';
import BaseButton from './BaseButton.vue';

const app = createApp(App);
app.component('BaseButton', BaseButton);
app.mount('#app');
</script>
```

任意模板都能写 `<BaseButton />`。对照：`Vue.component` 换成 `app.component`，`Vue.directive` 换成 `app.directive`，`Vue.mixin` 换成 `app.mixin`，`Vue.use` 换成 `app.use`，`Vue.prototype` 换成 `app.config.globalProperties`，`Vue.config` 换成 `app.config`。

### 用 emits 声明组件事件

组件会向外抛的事件要声明。声明过的名字留给组件自己，不会掉到根节点上变成原生监听。

```vue
<script setup>
const emit = defineEmits(['save']);
function submit() {
  emit('save', 'ok');
}
</script>

<template>
  <button @click="submit">保存</button>
</template>
```

父组件 `@save` 收到 `'ok'`。没声明的监听会落到根 DOM 上，这就是 Vue 2 里 `.native` 做的那件事，3 里用声明来区分。

### v-model 改成 modelValue

自定义组件的 `v-model` 默认 prop 从 `value` 改成 `modelValue`，事件从 `input` 改成 `update:modelValue`。

```vue
<script setup>
defineProps({ modelValue: String });
const emit = defineEmits(['update:modelValue']);
</script>

<template>
  <input
    :value="modelValue"
    @input="emit('update:modelValue', $event.target.value)"
  />
</template>
```

父组件写 `<Field v-model="name" />`，输入 Ada 后 `name` 是 Ada。`.sync` 改成 `v-model:title` 这种带参数的写法。

### 过滤器已经删除

模板里不能再写 `{{ price | yuan }}`。把格式化写成普通函数，在插值里调用。

```vue
<script setup>
import { ref } from 'vue';
const price = ref(1999);
function yuan(n) {
  return '¥' + n;
}
</script>

<template>
  <p>{{ yuan(price) }}</p>
</template>
```

页面显示 ¥1999。要跟着数据变的格式，也可以放进 `computed`。

## 中级

### Teleport 把节点送到另一个父元素

弹层要贴在 `<body>` 上时，用 `<Teleport to="body">`。数据仍是当前组件的 `ref`。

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

点「打开」后，「对话框」出现在 `body` 末尾。`to` 可以是选择器，也可以是一个 DOM 节点。

### Suspense 给异步子组件一个等待画面

子组件的 `<script setup>` 里有顶层 `await`，或它是异步组件时，父级用 `Suspense` 包住，`#fallback` 在等待时显示。

```vue
<template>
  <Suspense>
    <AsyncPage />
    <template #fallback>
      <p>加载中</p>
    </template>
  </Suspense>
</template>
```

`AsyncPage` 还在请求时，页面显示「加载中」。请求结束，换成那个页面。请求抛错时要在外层用 `onErrorCaptured` 接住。

### 事件名必须和 emit 的字符串一致

Vue 3 不再通过 `$on` 把驼峰和短横线互相对上。你 `emit` 什么名字，父组件就监听什么名字。

```vue
<script setup>
const emit = defineEmits(['item-click']);
function send() {
  emit('item-click', 1);
}
</script>

<template>
  <button @click="send">选择</button>
</template>
```

父组件写 `@item-click` 才能收到 `1`。写成 `@itemClick` 对不上。`$on`、`$off`、`$once` 已经删除，组件上不能再当事件总线用。

### Proxy 让新字段和数组下标都能更新

Vue 3 用 `Proxy` 拦截对象的读写。给对象加字段、按下标改数组，界面会更新，不用 `Vue.set`。

```vue
<script setup>
import { reactive } from 'vue';
const state = reactive({ items: ['a'] });
function add() {
  state.ok = true;
  state.items.push('b');
}
</script>

<template>
  <p>{{ state.ok }} {{ state.items.length }}</p>
</template>
```

调用 `add` 之后，段落变成 `true 2`。官方构建因此不再支持 IE11。

### 全局组件只登记全站都要用的

按钮、图标可以 `app.component`。只在一个页面出现的筛选栏，在那个页面里 `import`。

```vue
<script setup>
import FilterBar from './FilterBar.vue';
</script>

<template>
  <FilterBar />
</template>
```

这个页面能用 `FilterBar`，别的应用和别的页面不会自动有它。

### 多根组件没有包住一切的 $el

要聚焦或量尺寸时，给那个元素写 `ref`，在 `onMounted` 里用。

```vue
<script setup>
import { onMounted, useTemplateRef } from 'vue';
const box = useTemplateRef('box');
onMounted(() => box.value?.focus());
</script>

<template>
  <header>标题</header>
  <button ref="box">关闭</button>
</template>
```

挂载后焦点在「关闭」上。`useTemplateRef` 需要 3.5；更早的版本把 `ref` 变量和模板 `ref` 写成同一个名字。

### 单个根会接住没声明的属性

父组件写在子组件标签上、又没在 props 里声明的 class、id、监听，会落到那一个根节点上。

```vue
<template>
  <section>正文</section>
</template>
```

父组件写 `<Card class="card" id="c1" />` 时，渲染出来的 `section` 带上 `class="card"` 和 `id="c1"`。多个根时不会自动落，控制台会警告，要在你指定的那个根上写 `v-bind="$attrs"`。

## 高级

### 渲染函数用导入的 h

模板写不出的结构，从 `vue` 导入 `h`，自己创建虚拟节点。参数是标签、属性和子节点，不再是 Vue 2 那套 `on` / `props` / `attrs` 分层。

```vue
<script setup>
import { h, ref } from 'vue';
const n = ref(0);
const btn = () => h('button', { onClick: () => n.value++ }, String(n.value));
</script>

<template>
  <btn />
</template>
```

这里的 `btn` 是渲染函数，点按钮数字加 1。日常界面继续写 `<template>`。要写 JSX，再装 `@vitejs/plugin-vue-jsx`。

### 自定义指令用 mounted 和 unmounted

钩子改成和组件生命周期同一套名字。`inserted` 不会再被调用。

```vue
<script setup>
const vFocus = {
  mounted(el) {
    el.focus();
  },
};
</script>

<template>
  <input v-focus />
</template>
```

输入框一出现就获得焦点。完整钩子是 `created`、`beforeMount`、`mounted`、`beforeUpdate`、`updated`、`beforeUnmount`、`unmounted`。钩子参数是元素、`binding`、当前 vnode 和上一个 vnode。`binding.value` 是指令的值。

### errorHandler 接住渲染和侦听器里的错

`app.config.errorHandler` 收到错误、触发它的组件实例和一段来源说明。

```vue
<script>
import { createApp } from 'vue';
import App from './App.vue';

const app = createApp(App);
app.config.errorHandler = (err, instance, info) => {
  console.error(info, err, instance);
};
app.mount('#app');
</script>
```

子组件渲染抛错时，控制台打出来源 `info` 和错误对象，应用不会因为没人接而只剩一条看不懂的栈。

### globalProperties 只用来搬原型上的函数

`app.config.globalProperties.x` 对应 Vue 2 的 `Vue.prototype.x`。`<script setup>` 里没有 `this`，读不到它。

```vue
<script>
import { createApp } from 'vue';
import App from './App.vue';

const app = createApp(App);
app.config.globalProperties.$yuan = (n) => '¥' + n;
app.mount('#app');
</script>
```

选项式模板里可以写 `$yuan(1999)`，得到 ¥1999。新代码把 `yuan` 做成普通函数再 `import`。

### 自定义元素不要被当成 Vue 组件

页面上的 Web Component 标签，在 `compilerOptions.isCustomElement` 里认领，编译器才不会把它当缺失的组件。

```vue
<script>
import { createApp } from 'vue';
import App from './App.vue';

const app = createApp(App);
app.config.compilerOptions.isCustomElement = (tag) => tag.startsWith('my-');
app.mount('#app');
</script>
```

模板里的 `<my-button>` 会原样交给浏览器。Vue 2 里这叫 `ignoredElements`。用 Vite 时，同样的判断要写在 `@vitejs/plugin-vue` 的 `template.compilerOptions` 里，构建时才会生效。

### 应用级 provide 给整棵组件树

`app.provide` 在入口放一份数据，任意深度的组件用 `inject` 读取。

```vue
<script>
import { createApp, ref } from 'vue';
import App from './App.vue';

const app = createApp(App);
app.provide('theme', ref('dark'));
app.mount('#app');
</script>
```

子组件里 `const theme = inject('theme')`，读到的是 `'dark'`。传入 `ref` 时，以后改 `theme.value`，注入的一方会跟着变。

### 页面拆掉时调用 unmount

`unmount` 卸掉组件、指令和在组件里注册的监听。对应的 DOM 容器留在页面上，里面的 Vue 内容被清掉。

```vue
<script>
import { createApp } from 'vue';
import App from './App.vue';

const app = createApp(App);
app.mount('#app');
app.unmount();
</script>
```

调用 `unmount()` 之后，`#app` 里不再有这棵组件树。微前端或测试里用完一份应用，就这样收掉。

### 组合式 API 把一件事收进一个函数

同一件事的状态、计算和请求放在一个 `use` 开头的函数里，组件里调用。这是相对 Vue 2 选项格子的另一种组织方式，细节在 [Composition API](./04-composition-api.md)。

```vue
<script setup>
import { computed, ref } from 'vue';
function useDouble() {
  const n = ref(2);
  const double = computed(() => n.value * 2);
  return { n, double };
}
const { double } = useDouble();
</script>

<template>
  <p>{{ double }}</p>
</template>
```

页面显示 4。

## 看完你应该能

- 用 `createApp(App).mount('#app')` 把根组件挂到页面上，并用 `app.use` 装路由
- 写一个并列 `header` 和 `main` 的 Fragment，并在 `<template v-for>` 上写 `key`
- 用 `defineEmits` 声明 `save`，用 `modelValue` / `update:modelValue` 接住 `v-model`
- 用函数代替过滤器，并用 kebab-case 事件名对齐 `emit`，不再使用 `$on`
- 用 `reactive` 给对象加字段、给数组 `push`，并看到界面更新
- 用 `Teleport` 把对话框送到 `body`，用 `Suspense` 给异步页面一个「加载中」
- 给多根组件里要聚焦的那个元素写 `ref`，单根组件则让额外属性落到根上
- 用 `h` 写一个按钮，用 `mounted` 写聚焦指令，用 `errorHandler` 和 `unmount` 管住应用
