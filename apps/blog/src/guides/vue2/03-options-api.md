# 3. Options API

**版本：≥2.0。** 这是 Vue 2 的主写法。一个组件就是一份选项：数据、计算、方法、侦听，各放各的格子。逻辑按选项类型分块。

## 入门

选项式的意思是：状态放 `data`，模板和 `this` 都能读到这些字段。

```vue
<template>
  <p>{{ count }}</p>
</template>
<script>
export default {
  data() {
    return { count: 0 };
  },
};
</script>
```

页面上是 0。后面你在方法里写 `this.count += 1`，这段文字会跟着变。

组件里 `data` 写成函数，每次创建实例都返回一个新对象，两个实例不会共用同一份 `count`。只有根上的 `new Vue({ data: { count: 0 } })` 可以写成对象，因为根只有一个。

这一层可以先不管：`computed` 的缓存、`watch` 的 `deep`、`$nextTick`、mixin 怎么合并选项。先让模板上的字来自 `data`。

## 初级

每天就这四格。

由现有字段算出一个展示值，用 `computed`。依赖不变时，多次读取不会重算。

```vue
<template>
  <p>{{ fullName }}</p>
</template>
<script>
export default {
  data() {
    return { first: '张', last: '三' };
  },
  computed: {
    fullName() { return this.first + this.last; },
  },
};
</script>
```

页面显示「张三」。模板里写三次 `fullName`，`first` 和 `last` 不变的话，函数只算一次。

点击、提交，放 `methods`。方法定义在组件选项上，渲染不会每次新建一个函数。

```vue
<template>
  <button @click="add">{{ count }}</button>
</template>
<script>
export default {
  data() {
    return { count: 0 };
  },
  methods: {
    add() { this.count += 1; },
  },
};
</script>
```

每点一次，按钮上的数字加 1。`@click="add"` 在点击时调用，并带上事件对象。`@click="add(1)"` 也是点击时才调用，实参是 1。不要把函数放进 `data`。

数据变了要去做另一件事（请求、打日志），用 `watch`：

```js
export default {
  data() {
    return { keyword: '' };
  },
  watch: {
    keyword(value) { this.search(value); },
  },
  methods: {
    search(value) { console.log(value); },
  },
};
```

`keyword` 一变，控制台打出新词。回调里再写 `this.keyword = ...` 会再次触发自己，请求放这里，别在这里把一份数据抄到另一份字段上。那种「显示用」的派生值用 `computed`。

对象里面的字段也要监听时，打开深度：

```js
watch: {
  user: {
    handler() { this.saveUser(); },
    deep: true,
  },
},
```

`user.name` 改了也会进 `handler`。如果只关心 `user` 被整个换成新对象，不要加 `deep`，遍历整棵对象很贵。`'user.name'(value) { ... }` 这种字符串路径只盯一个字段。`immediate: true` 会在创建时先跑一次。

最常见的一个错：把 `data` 写成对象。

```js
export default {
  data: { count: 0 },
};
```

多个实例会共用这一个 `count`，一处点击，另一处也变。改成 `data() { return { count: 0 }; }`。方法也别写成箭头函数，箭头函数没有组件的 `this`，`this.count` 会是空的。

## 中级

一个小搜索条，把输入、派生文案放在一起。这是日常页面的拼法。

```vue
<template>
  <div>
    <input v-model="keyword">
    <p>{{ tip }}</p>
  </div>
</template>
<script>
export default {
  data() { return { keyword: '' }; },
  computed: {
    tip() { return this.keyword ? '正在找 ' + this.keyword : '请输入'; },
  },
};
</script>
```

输入为空时段落是「请输入」。输入「vue」后，段落变成「正在找 vue」。

什么时候用 `computed`：模板要显示的字，能由现有数据算出来。什么时候别用：一点按钮就要请求接口，那是 `methods`；请求要跟着某个字段自动发，那是 `watch`。`computed` 里不要发请求、不要改别的字段。

`v-model` 已经把输入写回 `keyword`，这里不需要再写一个 `watch` 去同步第二份文案。第二份文案就是 `tip`。

## 高级

监听有时要在创建之后才挂上，用完还要拆掉。`this.$watch` 返回一个停止函数。

```js
created() {
  this.stop = this.$watch('keyword', (value) => this.search(value));
},
beforeDestroy() {
  this.stop();
},
```

`keyword` 变化时仍会调用 `search`。组件销毁后不再听。选项里的 `watch` 会跟着组件走，固定监听用选项就行。动态监听现在用不上也没关系。

少数输入框既要显示计算结果，又要写回去，才用可写的 `computed`：

```js
computed: {
  n: {
    get() { return this.count; },
    set(v) { this.count = Number(v); },
  },
},
```

模板写 `v-model="n"` 时，输入会写回 `count`，并且变成数字。普通字段直接 `v-model` 到 `data`，这段可以先不写。

选项从哪来的，读旧代码时会碰到：`mixins` 里的生命周期会排成一串都执行，同名 `methods` 由组件自己的那份胜出。所以混入里的同名方法会静默被盖住。新文件别靠混入堆逻辑，下一篇生命周期会再提一次。

## 看完你应该能

- 用 `data` 函数保存 `count`，用方法让按钮每次加 1。
- 用 `computed` 把姓和名拼成一行显示，并说清它会缓存。
- 用 `watch` 在关键字变化时调用搜索方法。
- 认出 `data: { ... }` 这份共享状态，改成函数返回新对象。
