# 2. 相对 Vue 2 的核心变化

**版本：≥3.0（2020-09）。** `v-if`、`v-for`、`v-model`、`@click` 都还在。变的是应用怎么启动、组件能不能有多个根、插件注册在谁身上。

响应式和组件通信的细节在后面几章。这里先把「项目入口和单文件组件」立住。

## 入门

一个 Vue 3 应用从 `createApp` 开始。你交给它根组件，再挂到页面上已有的一个节点。

```vue
<script>
import { createApp } from 'vue';
import App from './App.vue';

createApp(App).mount('#app');
</script>
```

`index.html` 里有 `<div id="app"></div>` 时，这块区域会显示 `App.vue` 的模板。根组件里先写一个 `<h1>你好</h1>`，保存后刷新，页面上应出现「你好」。选择器写成 `#root`、HTML 里却只有 `#app` 时，这块会一直是空的。

每个 `createApp` 都是一份独立的应用：组件、指令、插件互不影响。页面上要同时跑两套界面时，可以挂两个应用。

这一层可以先不管：渲染函数 `h()`、JSX、自定义指令的钩子新名字、`globalProperties`。先让根组件出现在页面上。

## 初级

**一个组件可以有多个根节点**

Vue 2 要求模板最外层只有一个元素。3 里可以直接并列：

```vue
<template>
  <header>标题</header>
  <main>正文</main>
</template>
```

浏览器里是「标题」和「正文」两块，中间没有多出来的包裹 `div`。这种多个根叫 Fragment。

**单文件组件仍是模板 + 脚本 + 样式**

新代码用 `<script setup>`。顶层的 `ref` 模板里直接用：

```vue
<script setup>
import { ref } from 'vue';
const n = ref(0);
</script>

<template>
  <button @click="n++">{{ n }}</button>
</template>
```

每点一次，按钮上的数字加 1。Options API 的 `data()` 在 3 里还能跑，新文件不要再以它为默认写法。

**路由和插件挂在这一份 app 上**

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

只有这个应用里的组件能用这次装上的路由。再创建一个应用时，要自己再 `use` 一次。

写入口时对照这张表：

| Vue 2 | Vue 3 |
| --- | --- |
| `Vue.component` | `app.component` |
| `Vue.directive` | `app.directive` |
| `Vue.mixin` | `app.mixin`（能用，新代码少写） |
| `Vue.use` | `app.use` |
| `Vue.prototype.x` | `app.config.globalProperties.x` |
| `Vue.config` | `app.config` |

页面要拆掉时调用 `app.unmount()`，监听和组件会卸干净。`globalProperties` 只为了迁 Vue 2 挂在原型上的函数。新代码把工具函数单独 `import`。`<script setup>` 里没有 `this`，读不到原型上的字段。

最常见的错：继续写 `new Vue({ render }).$mount('#app')` 或 `Vue.use(router)`。3 的包里没有这个全局单例，构建会报 `Vue is not defined`，或者路由没装上、地址一变就空白。

## 中级

真正的入口通常只做三件事：创建应用、装全站要用的插件、注册极少数全局组件，然后挂载。某个页面专用的表格仍在那个页面里 `import`。

```vue
<script>
import { createApp } from 'vue';
import App from './App.vue';
import router from './router';
import BaseButton from './BaseButton.vue';

const app = createApp(App);
app.use(router);
app.component('BaseButton', BaseButton);
app.mount('#app');
</script>
```

启动之后，任意模板都能写 `<BaseButton />`，路径变化交给 `router`。

什么时候用全局注册：全站按钮、图标，以及路由这种插件。什么时候别用：只在一个列表页出现的筛选栏、弹层。全局组件只存在于你注册的那一份 app。另一个应用要再用，得再注册一次，入口文件也会越来越长。

多根组件没有「那一个根 DOM」。你要聚焦某个输入框、或量某块的宽高时，给那个元素写 `ref`。不要假设组件实例上还有一个包住全部内容的 `$el`。

例如关闭按钮写成 `<button ref="closeBtn">`，在 `onMounted` 里调用 `closeBtn.value.focus()`。多根只是少了一层包裹，找元素的方式不变。

## 高级

渲染函数和自定义指令，做普通后台页时可以很晚再看。现在用不上也没关系。

模板表达不了的结构，才从 `vue` 里导入 `h`，自己创建节点：

```vue
<script>
import { h } from 'vue';

export function renderOk() {
  return h('button', '确定');
}
</script>
```

调用 `renderOk()` 得到一颗文字是「确定」的按钮虚拟节点。日常界面继续写 `<template>`。要写 JSX，再装 `@vitejs/plugin-vue-jsx`，不要先改构建。

自定义指令的钩子改成了组件生命周期那套名字：`beforeMount`、`mounted`、`updated`、`unmounted`。下面这个指令在元素挂上页面时聚焦：

```vue
<script>
export const vFocus = {
  mounted(el) {
    el.focus();
  },
};
</script>
```

模板写 `<input v-focus>`，输入框一出现就获得焦点。Vue 2 的 `inserted` 抄过来不会执行，输入框不会聚焦。等你要做「点击空白处关闭」时，再按 `mounted` 加监听、`unmounted` 移除。日常表单继续用 `@click` 即可。

## 看完你应该能

- 用 `createApp(App).mount('#app')` 把根组件挂到页面上
- 写一个并列 `header` 和 `main`、外面不再包 `div` 的组件
- 在入口用 `app.use` 装路由，而不是 `Vue.use`
- 判断一个组件该 `app.component` 还是在使用处 `import`
- 给要测量的那个元素单独写 `ref`，不依赖多根组件的 `$el`
