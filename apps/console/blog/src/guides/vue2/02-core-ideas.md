# 2. 核心思想与模板

**版本：≥2.0（2016-09）。** 这一章讲 Vue 2 怎么把数据和页面绑在一起：实例、单文件组件、模板里能写什么。计算、侦听在 [Options API](./03-options-api.md)，指令在 [指令与列表表单](./04-directives.md)。

## 入门

### 改数据，页面跟着变

把 `title` 改成「晚安」后，段落文字会换成「晚安」，不用自己找节点改字。

```vue
<template>
  <p>{{ title }}</p>
</template>
<script>
export default {
  data() {
    return { title: '你好' };
  },
  methods: {
    rename() { this.title = '晚安'; },
  },
};
</script>
```

### 一块界面是一份选项

`export default` 里的对象就是这个组件的选项，模板读得到其中的字段。

```vue
<template>
  <p>{{ title }}</p>
</template>
<script>
export default {
  data() {
    return { title: '公告' };
  },
};
</script>
```

### data 返回页面要用的字段

`data` 写成函数并返回新对象，页面上的「公告」来自返回值里的 `title`。

```vue
<template>
  <p>{{ title }}</p>
</template>
<script>
export default {
  data() {
    return { title: '公告', note: '今晚维护' };
  },
};
</script>
```

### 插值不会变成标签

`title` 里虽然有 `<b>`，页面上仍是纯文本，不会变成粗体。

```vue
<template>
  <p>{{ title }}</p>
</template>
<script>
export default {
  data() {
    return { title: '<b>你好</b>' };
  },
};
</script>
```

### 模板里只能写表达式

`ok` 为 true 时段落是「开」，这里用三元表达式，不能写 `if` 语句。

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

### 入口用 new Vue 挂到节点

`#app` 那个空节点会被根组件换掉，页面上出现根组件的模板。

```js
import Vue from 'vue';
import App from './App.vue';

new Vue({
  render: (h) => h(App),
}).$mount('#app');
```

### el 就是创建后马上挂载

写了 `el: '#app'` 就不用再调 `$mount`，节点上会显示出「你好」。

```js
import Vue from 'vue';

new Vue({
  el: '#app',
  data: { title: '你好' },
  render(h) { return h('p', this.title); },
});
```

## 初级

### 单文件组件分成三块

模板出结构，脚本出数据，样式出颜色，这段会显示红色的「公告」。

```vue
<template>
  <p class="tip">{{ title }}</p>
</template>
<script>
export default {
  data() { return { title: '公告' }; },
};
</script>
<style>
.tip { color: red; }
</style>
```

### 冒号把属性绑到字段上

图片地址是 `/a.png`，替代文本是「封面」，字段一变，属性跟着变。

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

### 没有冒号的属性是字面量

这张图的地址永远是 `/a.png`，不会去读 `data` 里的 `url`。

```vue
<template>
  <img src="/a.png" :alt="name">
</template>
<script>
export default {
  data() { return { url: '/b.png', name: '封面' }; },
};
</script>
```

### 模板要有一个根节点

标题和段落一起出现，最外层只有这一层 `div`，2.x 才能编译通过。

```vue
<template>
  <div>
    <h1>{{ title }}</h1>
    <p>{{ note }}</p>
  </div>
</template>
<script>
export default {
  data() { return { title: '公告', note: '今晚维护' }; },
};
</script>
```

### 模板里调用方法不用写 this

页面显示「你好，Ada」，方法体里才写 `this.name`。

```vue
<template>
  <p>{{ label() }}</p>
</template>
<script>
export default {
  data() { return { name: 'Ada' }; },
  methods: {
    label() { return '你好，' + this.name; },
  },
};
</script>
```

### 模板能用的全局名字很少

`Math.round(1.6)` 得到 2，自己挂到 `window` 上的函数在模板里访问不到。

```vue
<template>
  <p>{{ Math.round(price) }}</p>
</template>
<script>
export default {
  data() { return { price: 1.6 }; },
};
</script>
```

### 没加 scoped 的样式是全局的

`.tip` 会作用到整个页面，别的组件里同名类也会变红。

```vue
<template>
  <p class="tip">{{ title }}</p>
</template>
<style>
.tip { color: red; }
</style>
```

## 中级

### scoped 把样式留在本组件

编译后类名会带一段 `data-v-` 开头的标记，这段红色只出现在这个组件里。

```vue
<template>
  <p class="tip">公告</p>
</template>
<style scoped>
.tip { color: red; }
</style>
```

### 父组件的 scoped 能选中子组件的根

子组件根节点会带上父组件那份标记，所以父组件能改到子组件根上的字色，改不到更里面的节点。

```vue
<template>
  <child class="box" />
</template>
<style scoped>
.box { color: red; }
</style>
```

### 要穿过子组件时用深层选择器

`.panel` 里面插槽内容中的 `.inner` 会变红，普通 CSS 用 `>>>`，scss 里写成 `::v-deep .inner`。

```vue
<template>
  <section class="panel"><slot /></section>
</template>
<style scoped>
.panel >>> .inner { color: red; }
</style>
```

### 过滤器写在插值右边

`price` 为 12 时，页面显示「¥12.00」，过滤器函数拿到的是左边的值，里面没有组件的 `this`。

```vue
<template>
  <p>{{ price | currency }}</p>
</template>
<script>
export default {
  data() { return { price: 12 }; },
  filters: {
    currency(v) { return '¥' + Number(v).toFixed(2); },
  },
};
</script>
```

### name 给组件一个调试用的名字

开发工具的组件树里会显示 Notice，`<keep-alive include="Notice">` 也是认这个字符串。

```js
export default {
  name: 'Notice',
  data() {
    return { title: '公告' };
  },
};
```

### 更新由数据触发

点一次按钮，文字变成「新公告」，这一轮是 Vue 在改 DOM。

```vue
<template>
  <button @click="retitle">{{ title }}</button>
</template>
<script>
export default {
  data() { return { title: '公告' }; },
  methods: { retitle() { this.title = '新公告'; } },
};
</script>
```

### mounted 之后才能读到渲染结果

控制台打出「公告」，此时 `this.$el` 就是这个段落；在 `created` 里还没有这块 DOM。

```vue
<template>
  <p>{{ title }}</p>
</template>
<script>
export default {
  data() { return { title: '公告' }; },
  mounted() { console.log(this.$el.textContent); },
};
</script>
```

### $data 和模板读的是同一份

`created` 里把 `$data.title` 写成「新」后，模板和 `this.title` 都会变成「新」。

```js
export default {
  data() { return { title: '旧' }; },
  created() { this.$data.title = '新'; },
};
```

## 高级

### 没有 template 时用 render

页面上是一行「公告」，`h` 的第一个参数是标签，最后是文字。

```js
export default {
  data() { return { title: '公告' }; },
  render(h) {
    return h('h1', this.title);
  },
};
```

### render 的第二个参数放属性和事件

点一下，按钮文字变成「已点」，事件写在 `on` 里，不要写成模板的 `@click`。

```js
export default {
  data() { return { title: '保存' }; },
  methods: { retitle() { this.title = '已点'; } },
  render(h) {
    return h('button', { on: { click: this.retitle } }, this.title);
  },
};
```

### 两个并列根编译不过

构建会报需要单个根元素，外面包一层 `div` 或 `section` 才能通过。

```vue
<template>
  <h1>{{ title }}</h1>
  <p>{{ note }}</p>
</template>
<script>
export default {
  data() { return { title: '公告', note: '今晚' }; },
};
</script>
```

### 运行时构建不能编译模板字符串

vue-cli 引入的 `vue` 没有编译器，`.vue` 文件由 `vue-loader` 提前编成 `render`，入口就写成下面这样。

```js
import Vue from 'vue';
import App from './App.vue';

new Vue({
  render: (h) => h(App),
}).$mount('#app');
```

### 整页没有构建时才用完整构建

页面上出现 1，这份 `vue.esm.js` 自带编译器，能现场编译 `template` 字符串。

```js
import Vue from 'vue/dist/vue.esm.js';

new Vue({
  el: '#app',
  data: { n: 1 },
  template: '<p>{{ n }}</p>',
});
```

### 函数式组件没有自己的状态

父组件传入的标题会显示成一行标题，渲染函数的第二个参数是上下文，数据在 `ctx.props` 上，没有 `this`。

```js
export default {
  functional: true,
  props: ['title'],
  render(h, ctx) {
    return h('h1', ctx.props.title);
  },
};
```

### 插值分隔符可以换掉

页面显示「公告」，这份组件只认 `${ title }`，默认的双花括号不会再被编译。

```vue
<template>
  <p>${ title }</p>
</template>
<script>
export default {
  delimiters: ['${', '}'],
  data() { return { title: '公告' }; },
};
</script>
```

### 注释默认不会留在 DOM 里

加上 `comments: true` 后，元素面板里能看到「说明」这行注释，不加就只有文字「公告」。

```vue
<template>
  <p><!-- 说明 -->{{ title }}</p>
</template>
<script>
export default {
  comments: true,
  data() { return { title: '公告' }; },
};
</script>
```

### $destroy 会拆掉实例但留下节点

调用 `close` 后控制台打出「拆完了」，监听已经卸掉，节点还在文档里，以后再改数据也不会更新。

```js
export default {
  methods: { close() { this.$destroy(); } },
  destroyed() { console.log('拆完了'); },
};
```

### extend 可以做出多个实例

`a` 和 `b` 各有一份 `n`，把 `a.n` 改成 1 时，`b.n` 仍是 0。

```js
import Vue from 'vue';

const Ctor = Vue.extend({
  data() { return { n: 0 }; },
  render(h) { return h('p', this.n); },
});
const a = new Ctor();
const b = new Ctor();
```

### 只有可信的 HTML 才用 v-html

`raw` 会变成真正的粗体「你好」，这段字符串若来自用户输入，就能插入脚本，日常展示仍用双花括号。

```vue
<template>
  <p v-html="raw"></p>
</template>
<script>
export default {
  data() { return { raw: '<b>你好</b>' }; },
};
</script>
```

## 看完你应该能

- 写一个单文件组件，用 `data` 返回标题，模板用 `{{ }}` 显示出来。
- 在入口用 `new Vue` 和 `$mount('#app')` 把这个组件挂上页面。
- 用 `:src` 这种绑定，让属性跟着数据走，并给两个并列标签包一个根元素。
- 说清 `scoped` 管得到哪里，以及运行时构建为什么入口要写 `render`。
- 看到 `render(h)`、`functional` 或 `delimiters`，能读懂它在生成什么节点。
