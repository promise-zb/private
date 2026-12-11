# 6. 响应式原理与陷阱（Vue 2 必读）

**版本：整条 2.x。** Vue 2 用 `Object.defineProperty` 跟踪数据。它只能跟踪「创建时已经在的字段」，所以有些赋值页面不刷新。这些坑在 Vue 3 的 Proxy 里基本没有了。维护 2.x 时仍然会碰到。

## 入门

写在 `data` 里的字段，之后再赋值，页面会更新。

```vue
<template>
  <button @click="add">{{ n }}</button>
</template>
<script>
export default {
  data() { return { n: 0 }; },
  methods: { add() { this.n += 1; } },
};
</script>
```

每点一次，按钮上的数字加 1。初始化时 Vue 给 `n` 装了 getter 和 setter。模板读过 `n`，setter 一触发就安排更新。

初始化只走一遍。`data()` 返回 `{ user: { name: 'Ada' } }` 时，`user` 和 `name` 都会装上这对存取器。模板、`computed`、`watch` 在读值时登记依赖，赋值时通知它们。可以把它想成一份登记表：表上有的名字，一改就刷新；表上没有的名字，只改了内存。

为什么要管：同样是赋值，有的行会刷新，有的行不会。差别在这个字段是不是一开始就在 `data`、`props` 或 `computed` 里。

这一层可以先不管：`$set`、数组下标、`Vue.observable`、`$nextTick`。先确认你改的字段在 `data` 的返回值里。

## 初级

对象上后来才加上的字段，要用 `this.$set`（也就是 `Vue.set`）。

```js
data() {
  return { user: { name: 'Ada' } };
},
created() {
  this.$set(this.user, 'age', 18);
},
```

模板 `{{ user.age }}` 会显示 18。换成 `this.user = { ...this.user, age: 18 }` 也可以，因为整个 `user` 被替换了，而 `user` 本身是响应式字段。

数组的 `push`、`pop`、`shift`、`unshift`、`splice`、`sort`、`reverse` 被包装过，会触发更新。按下标改某一项，用 `splice`：

```js
methods: {
  replace(i, item) {
    this.list.splice(i, 1, item);
  },
},
```

第 `i` 条换成 `item`，列表会重画。`this.$set(this.list, i, item)` 同样可以。

清空列表时换一个新数组：

```js
methods: {
  clear() { this.list = []; },
},
```

页面上的列表空了。删掉对象的一个键用 `this.$delete(this.user, 'age')`，视图才会去掉它。

字段名事先知道，就在 `data` 里先占一个位，后面直接赋值：

```js
data() {
  return { user: { name: 'Ada', age: null } };
},
methods: {
  grow() { this.user.age = 18; },
},
```

`{{ user.age }}` 会从空变成 18。`age` 一开始就在对象上，走的是现成的 setter。接口字段能预知时，优先占位，少写 `$set`。

不在 `data` 里的实例字段，例如 `this._cache = []`，本来就不是响应式的，适合放不驱动界面的缓存。

最常见的一个错：给已有对象加一个新键，却直接写 `this.user.age = 18`。getter/setter 是初始化时装的，后加的 `age` 没有 setter，模板还停在旧画面。根上也不能临时加 `this.extra = 1`，除非 `extra` 已经写在 `data()` 的返回值里。

## 中级

一块会增长的列表，只用包装过的数组方法。

```vue
<template>
  <div>
    <button @click="add">加一条</button>
    <p v-for="item in list" :key="item.id">{{ item.name }}</p>
  </div>
</template>
<script>
export default {
  data() { return { list: [] }; },
  methods: {
    add() { this.list.push({ id: Date.now(), name: '新' }); },
  },
};
</script>
```

每点一次，多一段「新」。`push` 能刷新，是因为 Vue 换过数组的 `push`、`splice` 这几个方法。`this.list[0] = item` 不走这些方法，画面不动。删掉中间一项用 `this.list.splice(i, 1)`，或 `this.list = this.list.filter(...)` 换成新数组。

这里的 `Date.now()` 只是演示用的 id。真实列表用接口给的 id 当 `:key`，同一行才不会被当成新行。

什么时候用 `$set` 或 `splice`：字段名来自接口，事先没法写进 `data`；或必须改某一项。什么时候别用：字段一开始就在 `data` 里，直接 `this.n = 1`。不要给每个赋值都套 `$set`。也不要 `this.list.length = 0`，长度改了，旧的 `<p>` 还在。

同一轮事件里改很多次 `data`，DOM 只会更新一次。所以连续 `push` 十次，不会闪十次。

## 高级

2.6 起可以用 `Vue.observable` 做一个很小的共享对象，组件的 `computed` 去读它。

```js
import Vue from 'vue';
export const store = Vue.observable({ n: 0 });
export function add() { store.n += 1; }
```

任何一个在 `computed` 里读了 `store.n` 的组件，都会在 `add` 之后更新。这仍然是 getter/setter：后面再给 `store` 加新键，还是要 `Vue.set`。组件自己的 `data` 够用时，现在用不上也没关系。大一点的共享状态用 Vuex，见生态那一篇。

另一件读 DOM 时才需要的事：更新是异步排队的。

```js
methods: {
  add() {
    this.n += 1;
    this.$nextTick(() => {
      console.log(this.$el.offsetHeight);
    });
  },
},
```

回调里的高度是更新之后的。写在 `$nextTick` 外面，读到的常常还是旧高度。只改数据、不量 DOM 时，这段用不上。

`this.$forceUpdate()` 能强迫当前组件再渲染一次。它不会给缺了的字段补上 getter。页面不刷新时，先看是不是新字段或下标赋值。强制更新盖不住下一次同样的赋值。

## 看完你应该能

- 改一个 `data` 里原有的数字，让按钮上的文字跟着变。
- 用 `$set` 给对象补上一个新字段，并在模板里看到它。
- 用 `push` 或 `splice` 改列表，避免按下标赋值。
- 在要读取新高度时，把测量放进 `$nextTick`。
