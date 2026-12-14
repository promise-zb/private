# 7. 生命周期、混入、内置组件

**版本：≥2.0。** `errorCaptured` **≥2.5**。组件从创建到销毁会按固定顺序调用钩子。请求、定时器、第三方 DOM 库，都要挂在对的钩子上，离开时拆掉。

## 入门

`created` 时，`data` 和 `props` 已经能用，DOM 还没有。`mounted` 时，`$el` 已经在页面上。

```vue
<template>
  <p>{{ text }}</p>
</template>
<script>
export default {
  data() {
    return { text: '加载前' };
  },
  mounted() {
    this.text = '已挂上页面';
  },
};
</script>
```

`mounted` 跑完后，这段话是「已挂上页面」，`this.$el` 就是这个 `<p>`。在 `created` 里访问 `this.$el` 还不行。

顺序可以先记四段：`beforeCreate` → `created` → `beforeMount` → `mounted`，更新是 `beforeUpdate` → `updated`，销毁是 `beforeDestroy` → `destroyed`。Vue 3 把最后两个改名为 `beforeUnmount` / `unmounted`，读 2.x 代码时认 2 的名字。被 `<keep-alive>` 缓存时，切走走 `deactivated`，再回来走 `activated`，这两次都不会再跑创建和销毁。

| 钩子 | 此时已经有什么 | 适合做什么 |
| --- | --- | --- |
| `beforeCreate` | 还没有 `data`、`methods` | 几乎不写业务 |
| `created` | `data`、`props`、`methods` 可用，没有 DOM | 请求、读 props |
| `beforeMount` | 模板已编译，还没挂到页面 | 很少用 |
| `mounted` | `$el` 已在页面上 | 量尺寸、聚焦、绑第三方 DOM |
| `beforeUpdate` | 数据变了，DOM 还是旧的 | 不要在这里改数据 |
| `updated` | DOM 已按新数据补好 | 只观察，不要再改 `data` |
| `beforeDestroy` | 实例仍可用，即将拆掉 | 清定时器、解绑监听 |
| `destroyed` | 指令、监听已拆，实例不可再用 | 很少再做事 |
| `activated` / `deactivated` | 只在 `keep-alive` 里 | 第二次打开要刷新的请求 |

改完数据、要等 DOM 更新后再量高度，用 `this.$nextTick(fn)`。它排进更新队列的后面。在 `created` 里 `$nextTick` 也等不到 `$el`，量高度仍要放 `mounted`。

## 初级

不用碰 DOM 的请求放 `created`，组件一创建就开始，不必等渲染。

```js
created() {
  this.load();
},
methods: {
  load() { console.log(this.title); },
},
```

控制台能打出 `title`。此时还没有 `$el`，不要在 `load` 里量高度。

定时器和 `window` 监听一定要拆。

```js
mounted() {
  this.timer = setInterval(this.tick, 1000);
},
beforeDestroy() {
  clearInterval(this.timer);
},
```

组件留在页面上时，每秒调用一次 `tick`。路由离开、`v-if` 变成 false，定时器停。

更新钩子用来观察「DOM 已经按新数据补好了」。

```js
updated() {
  console.log(this.$el.textContent);
},
```

数据引起的这次 DOM 更新结束后，日志是新文字。

最常见的一个错：在 `updated` 里再改 `data`。改数据会再次更新，钩子又会改数据，页面卡死。同样，只在 `mounted` 里 `addEventListener` 或 `setInterval`，离开组件时不拆，下次进来会再绑一份。

钩子不要写成箭头函数，否则没有组件的 `this`。`beforeCreate` 里也还没有 `data`，读 `this.title` 要等 `created`。

## 中级

标签页来回切、输入还要留着，用内置的 `<keep-alive>` 包住动态组件。

```vue
<template>
  <div>
    <button @click="cur = 'Draft'">草稿</button>
    <button @click="cur = 'Sent'">已发送</button>
    <keep-alive><component :is="cur" /></keep-alive>
  </div>
</template>
<script>
import Draft from './Draft.vue';
import Sent from './Sent.vue';
export default {
  components: { Draft, Sent },
  data() { return { cur: 'Draft' }; },
};
</script>
```

点「已发送」再点回「草稿」，草稿里的输入还在。切走时走 `deactivated`，不会走 `destroyed`。再显示时走 `activated`，不会再走 `mounted`。

什么时候用：同一组面板反复出现，表单或滚动位置要保留。`:include` 可以只缓存列出的组件名，`:max` 限制个数。什么时候别用：每次进入都要重新请求、旧状态必须扔掉的页面。包了 `keep-alive` 却只在 `mounted` 里拉数，第二次打开不会再请求。拉数放到 `activated`，或在 `activated` 里按需要刷新。

`<router-view>` 外包一层 `<keep-alive>` 是同一套规则。没有缓存时，不要用 `activated` 代替 `mounted`。

## 高级

旧项目用 mixin 把一段 `created` 和几个方法塞进很多组件。

```js
const logger = {
  created() { console.log(this.$options.name); },
  methods: { log(msg) { console.log(msg); } },
};
export default {
  name: 'Editor',
  mixins: [logger],
};
```

这个组件创建时会打出 `Editor`，模板里也能调用 `log`。合并时可以记这几条，读旧代码时才对得上：

- 生命周期钩子会合并成数组，混入的先跑，组件自己的后跑。
- `methods`、`components`、`directives` 同名时，组件自己的那份生效，混入里的那份悄悄没了。
- `data` 是浅合并。同名字段也是组件自己的赢。嵌套对象不会深合并。
- 全局 `Vue.mixin` 会进每个组件，包括第三方组件。新文件不要再加。

你现在用不上也没关系，读到 `mixins: [...]` 时知道逻辑可能来自另一份对象。

`errorCaptured`（≥2.5）能接住子孙组件渲染和 watcher 里的错误。返回 `false` 会阻止继续往上冒。用来上报即可，不必每个页面都写。

```js
errorCaptured(err, vm, info) {
  console.log(info, err);
  return false;
}
```

`info` 是错误来源的短字符串，例如渲染函数。它接不住事件处理器里没被 Vue 包住的异常，那些仍要自己 `try`。

2.x 还有过滤器和事件总线，Vue 3 都去掉了。

```vue
<template>
  <p>{{ price | currency }}</p>
</template>
<script>
export default {
  filters: {
    currency(v) { return '¥' + v; },
  },
};
</script>
```

`price` 为 12 时，页面显示「¥12」。可以串联：`{{ price | currency | bracket }}`。新代码改成 `computed` 或方法。现在用不上过滤器也没关系。

```js
import Vue from 'vue';
Vue.prototype.$bus = new Vue();
```

然后 `this.$bus.$on('refresh', this.load)`、`this.$bus.$emit('refresh')`。销毁时 `this.$bus.$off('refresh', this.load)`。这是旧代码的暗线，新的传递用 props、`$emit` 或 `provide`。

`<transition>` 包住 `v-if` 可以做进入和离开的 CSS 动画，类名是 `v-enter`、`v-enter-active` 这一套。只做显隐时用不上也没关系。`errorCaptured`（≥2.5）能接住子孙组件的错误，用来上报，不必每个页面都写。

## 看完你应该能

- 把不依赖 DOM 的请求放进 `created`，把聚焦输入框放进 `mounted`。
- 在 `beforeDestroy` 里清除自己启动的定时器。
- 用 `<keep-alive>` 包一个动态组件，并在 `activated` 里补第二次打开要做的事。
- 认出 `filters` 和 `$bus`，知道新代码不必再加。
