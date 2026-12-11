# 2. 核心思想与模板

**版本：≥2.0（2016-09）。** 这一章只讲 Vue 2 怎么把数据和页面绑在一起。你会 HTML，也写过几行 JS，就够用。

## 入门

Vue 2 用模板写出页面长什么样。你改的是数据，Vue 去改 DOM。一块界面就是一个带选项的实例，根上用 `new Vue` 挂到某个节点。

为什么要管：老项目里每个 `.vue` 都是这个形状。入口对不上，后面的指令和组件也读不懂。

```vue
<template>
  <p>{{ title }}</p>
</template>
<script>
export default {
  data() {
    return { title: '你好' };
  },
};
</script>
```

页面上会显示「你好」。`{{ title }}` 读的就是 `data` 返回的那个字段。

双花括号会把内容当文本，`<` 不会变成标签。入口文件里是 `new Vue({ render: (h) => h(App) }).$mount('#app')`，`#app` 就是 HTML 里那个空节点。

这一层可以先不管：`computed`、`watch`、`scoped` 的选择器细节、自己写 `render`。先记住数据在 `data` 函数里，模板用双花括号读它。`data` 为什么必须是函数，下一章再写。

## 初级

每天打开的文件分三块：`<template>` 是 HTML，`<script>` 里 `export default` 是选项，`<style>` 是样式。

入口把根组件挂上去：

```js
import Vue from 'vue';
import App from './App.vue';

new Vue({
  render: (h) => h(App),
}).$mount('#app');
```

浏览器里 `#app` 的位置换成 `App` 的模板。2.x 的全局是同一个 `Vue`：`Vue.use`、`Vue.component` 对所有实例可见。

模板上绑一个属性，用冒号：

```vue
<template>
  <img :src="url" :alt="name">
</template>
<script>
export default {
  data() {
    return { url: '/a.png', name: '封面' };
  },
};
</script>
```

图片地址是 `/a.png`，替代文本是「封面」。没有冒号的 `src="/a.png"` 是写死的字符串，不会读 `data`。

模板里只写表达式，也就是能放在 `return` 右边的那种：

```vue
<template>
  <p>{{ ok ? '开' : '关' }}</p>
</template>
<script>
export default {
  data() { return { ok: true }; },
};
</script>
```

`ok` 为 true 时，段落是「开」。

2.x 的模板要有一个根节点。两个并列标签外面加一层：

```vue
<template>
  <div>
    <h1>{{ title }}</h1>
    <p>{{ note }}</p>
  </div>
</template>
```

标题和段落一起出现。根上只有这一层 `div`。

最常见的一个错：在 `{{ }}` 里写 `if` 或 `for` 语句。分支用三元运算，或指令那一章的 `v-if`。循环用 `v-for`。

## 中级

一块真要放进页面的区域，做成单文件组件：自己的标题、自己的数据、样式只影响自己。

```vue
<template>
  <section class="panel">
    <h1>{{ title }}</h1>
    <p>{{ note }}</p>
  </section>
</template>
<script>
export default {
  data() {
    return { title: '公告', note: '今晚维护' };
  },
};
</script>
```

页面上是一个标题「公告」和一行「今晚维护」。

加上 `<style scoped>` 后，`.panel` 只会作用在这个组件里。编译结果是属性选择器，类名后面带一段 `data-v-` 开头的标记。子组件的根节点会带上父组件这份标记，所以父组件的 `scoped` 样式有时能选中子组件的根，选不中子组件更里面的节点。

什么时候用：这块界面有自己的数据，或要在好几处出现。什么时候别用：只是设计稿上的一行静态字，普通 HTML 就够，不必包成组件。也不必改成 `render` 函数，那是后面的写法。`lang="scss"` 要项目里的加载器支持，构建还没配的话先写普通 CSS。

内部仍然会生成虚拟节点再对比差异。你要做的是改 `title` 这种字段，不用自己 `querySelector` 再改文字。

## 高级

有的老文件没有 `<template>`，直接写 `render`：

```js
export default {
  data() {
    return { title: '公告' };
  },
  render(h) {
    return h('h1', this.title);
  },
};
```

页面上是一行「公告」。`h` 就是 `createElement`：第一个参数是标签，后面是内容和数据。

JSX 在 Vue 2 里要额外的 babel 插件，默认工程没有。表格单元格、按层级递归的节点，偶尔会看到 `h`。普通页面用模板。现在用不上 `render` 也没关系。

另一件要认得的限制：模板写成两个并列根，2.x 编译会失败。

```vue
<template>
  <h1>{{ title }}</h1>
  <p>{{ note }}</p>
</template>
```

构建会报需要单个根元素。外面包一个 `<div>` 或上一节的 `<section>` 即可。多根是 Vue 3 的能力，这份笔记的例子都保持一个根。

真要往页面插 HTML 字符串，用 `v-html`，而且只放你信任的内容，因为它不会转义。日常展示用 `{{ }}`。

## 看完你应该能

- 写一个单文件组件，用 `data` 返回标题，模板用 `{{ }}` 显示出来。
- 在入口用 `new Vue` 和 `$mount('#app')` 把这个组件挂上页面。
- 用 `:src` 这种绑定，让属性跟着数据走。
- 给两个并列标签包一个根元素，让 2.x 的模板能通过编译。
