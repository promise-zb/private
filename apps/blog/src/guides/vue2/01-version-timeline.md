# 1. Vue 2 版本时间线

查「这行语法我们项目能不能用」时看这页。先对版本号，再写代码。年份和版本保持原样，后面四层讲怎么用这些表。

**大版本**

| 版本 | 时间 | 一句话 |
| --- | --- | --- |
| 1.x | 2015 | 早期；和 2 不兼容，可忽略 |
| **2.0** | 2016-09 | Virtual DOM、组件系统定型，今日「Vue 2」的起点 |
| 2.1 | 2016 | scoped slot 初版（`slot-scope`） |
| 2.2 | 2017 | `provide` / `inject`（默认非响应） |
| 2.5 | 2017-10 | TS 改善、`errorCaptured` |
| **2.6** | 2019-02 | 槽统一为 `v-slot`、`Vue.observable`、性能 |
| **2.7** | 2022-07 | 从 3 回移植 Composition API、`<script setup>`、CSS `v-bind` |
| EOL | **2023-12-31** | 官方不再发功能/常规修复；安全补丁视情况 |

2.x 最后一条维护线是 **2.7**。新特性不会再加。

**API 从哪一版开始**

| 知识点 | 版本 | 说明 |
| --- | --- | --- |
| Options API（data/computed/watch/methods） | **≥2.0** | 2 的默认写法 |
| 单文件组件 `.vue` | **≥2.0** + vue-loader | template + script + style |
| `v-model` 组件默认 `value` + `input` | **2.x** | 3 改成 `modelValue` + `update:modelValue` |
| `.sync` | **≥2.3** | 3 删除，改用 `v-model:xxx` |
| 过滤器 `filters` | **2.x** | 3 删除 |
| `$on` / `$off` / `$once`（实例事件） | **2.x** | 3 删除（不能当事件总线） |
| `$listeners` | **2.x** | 3 并进 `$attrs` |
| `slot-scope` | **≥2.1** | **2.6** 起用 `v-slot`，旧语法仍能跑 |
| `v-slot` / `#default` | **≥2.6** | 模板上写 `<template #default>` |
| `provide` / `inject` | **≥2.2** | 2.x 默认不响应；要响应需传 `Vue.observable` 或 `data` 里的对象 |
| `Vue.set` / `this.$set` | **2.x** | 3 不需要（Proxy） |
| `Vue.observable` | **≥2.6** | 3 用 `reactive` |
| `errorCaptured` | **≥2.5** | 子孙组件出错时，父组件可以接住 |
| Composition API / `<script setup>` | **≥2.7** 内置；更早用 `@vue/composition-api` 插件 | 无 `createApp`、无顶层 await |
| CSS `v-bind()` | **≥2.7** | 样式里直接用组件里的数据 |

**读迁移时，2 里有、3 里会消失的写法**

| 2.x | 3.x |
| --- | --- |
| `new Vue()` | `createApp()` |
| `Vue.component` 全局注册 | `app.component`，只在当前应用里 |
| `filters` | 用方法 / computed |
| `$on` / `$off` 事件总线 | 外部库（mitt）或 provide |
| `.native` 修饰符 | 监听原生事件直接写在组件上 |
| `.sync` | `v-model:foo` |
| `$listeners` | 并入 `$attrs` |
| 函数式组件的对象写法 | 普通函数组件 |
| 模板必须单根节点 | 可以多根 |

完整迁移笔记见 [Vue 3：从 2 迁移](../vue3/09-migration-from-v2.md)。

## 入门

### 打印版本字符串

控制台出现 `2.6.14` 这种字符串时，对照第一张表：2.6 能用 `v-slot`，还没有 2.7 的组合式 API。

```js
import Vue from 'vue';
console.log(Vue.version);
```

### 插入符不会升到下一条小版本

`"vue": "^2.6.14"` 只会升到 2.6 的补丁，锁文件里仍是 2.6 时，不要写 2.7 才有的语法。

```js
import Vue from 'vue';

if (Vue.version.indexOf('2.6.') === 0) {
  console.log('停在 2.6');
}
```

### 入口对上 2.x

2.x 的页面用 `new Vue` 挂到 `#app`，第三张表里它对应 Vue 3 的 `createApp`。

```js
import Vue from 'vue';
import App from './App.vue';

new Vue({
  render: (h) => h(App),
}).$mount('#app');
```

### 维护停在 2.7

版本号已经是 `2.7.16` 时，功能表就到第二张表的最后几行，2023-12-31 之后官方不再发常规修复。

```js
import Vue from 'vue';
console.log(Vue.version);
```

## 初级

### 过滤器只存在于 2.x

`price` 为 12、过滤器返回 `'¥' + v` 时，页面显示「¥12」；这行不要抄进已经没有 `filters` 的文件。

```vue
<template>
  <p>{{ price | currency }}</p>
</template>
<script>
export default {
  data() { return { price: 12 }; },
  filters: { currency(v) { return '¥' + v; } },
};
</script>
```

### 具名插槽从 2.6 起写 v-slot

2.6 及以上这是头部插槽；项目若锁在 2.5，改回 `slot="header"`。

```vue
<template>
  <panel>
    <template v-slot:header>标题</template>
  </panel>
</template>
```

### .sync 从 2.3 开始

子组件 `$emit('update:title', v)` 时，父组件的 `title` 变成 `v`；Vue 3 里这行写成 `v-model:title`。

```vue
<template>
  <editor :title.sync="title" />
</template>
<script>
export default {
  data() { return { title: '周报' }; },
};
</script>
```

### 补字段用 $set

模板里的 `{{ user.age }}` 会变成 18，这是 2.x 的写法，响应式那一章讲为什么直接赋值不行。

```js
data() {
  return { user: { name: 'Ada' } };
},
created() {
  this.$set(this.user, 'age', 18);
},
```

### 旧插槽认 slot-scope

2.1 起能跑，2.6 起新文件改成 `v-slot`，旧文件里的 `slot-scope` 仍会显示 Ada。

```vue
<template>
  <base-list :rows="rows">
    <template slot="item" slot-scope="{ row }">{{ row.name }}</template>
  </base-list>
</template>
<script>
export default {
  data() { return { rows: [{ name: 'Ada' }] }; },
};
</script>
```

## 中级

### 2.6 的列表插槽用 v-slot

仓库是 2.6 或更高时，默认插槽拿到 `row`，页面显示 Ada。

```vue
<template>
  <base-list :rows="rows">
    <template v-slot:default="{ row }">{{ row.name }}</template>
  </base-list>
</template>
<script>
export default {
  data() { return { rows: [{ name: 'Ada' }] }; },
};
</script>
```

### provide 从 2.2 开始

子孙 `inject: ['theme']` 后能读到颜色；传下去的是 `data` 里的对象时，改 `color` 子孙会更新。

```js
provide() {
  return { theme: this.theme };
},
data() {
  return { theme: { color: 'red' } };
},
```

### errorCaptured 从 2.5 开始

子组件 `created` 里抛错时，父组件这只钩子能接到，返回 `false` 就不再往上抛。

```js
errorCaptured(err) {
  console.log(err.message);
  return false;
},
```

### Vue.observable 从 2.6 开始

任何一个在计算属性里读了 `store.n` 的组件，都会在 `add` 之后更新；更早的版本没有这个 API。

```js
import Vue from 'vue';
export const store = Vue.observable({ n: 0 });
export function add() { store.n += 1; }
```

### 全局注册对所有实例可见

`Vue.component` 注册一次，后面每个 `new Vue` 都能用这个标签；第三张表里它对应 Vue 3 的 `app.component`。

```js
import Vue from 'vue';
Vue.component('greeting', {
  props: ['title'],
  render(h) {
    return h('p', this.title);
  },
});
```

## 高级

### 事件总线靠 $on

`this.$bus.$emit('refresh')` 时，登记过的 `load` 会跑；组件销毁时要 `$off`，否则会反复触发。

```js
import Vue from 'vue';
Vue.prototype.$bus = new Vue();

export default {
  mounted() {
    this.$bus.$on('refresh', this.load);
  },
  beforeDestroy() {
    this.$bus.$off('refresh', this.load);
  },
};
```

### .native 听根元素上的原生事件

组件标签上的 `@click` 听的是子组件 `$emit('click')`，加上 `.native` 才听根节点的点击，这是 2.x 才有的修饰符。

```vue
<template>
  <panel @click.native="onRoot" />
</template>
<script>
export default {
  methods: { onRoot() { console.log('根被点了'); } },
};
</script>
```

### $listeners 收的是父组件写来的事件

子组件把 `$listeners` 绑到内部按钮上，父组件的 `@save` 才会落到这个按钮，而不是子组件的根节点。

```vue
<template>
  <button v-on="$listeners">保存</button>
</template>
```

### 函数式组件是对象加 functional

页面上是一行「公告」；升到 Vue 3 时这套对象写法要换成普通函数，模板单根那条限制也会放开。

```js
export default {
  functional: true,
  props: ['title'],
  render(h, ctx) {
    return h('p', ctx.props.title);
  },
};
```

### 看一行语法前先对表

仓库打印出 `2.6.14` 时，`v-slot` 和 `Vue.observable` 能用，`<script setup>` 和 CSS `v-bind` 要等 2.7。

```js
import Vue from 'vue';
const parts = Vue.version.split('.').map(Number);
console.log(parts[0] === 2 && parts[1] >= 6);
```

## 看完你应该能

- 打印 `Vue.version`，说出这个仓库能不能用 `v-slot`、`.sync` 和 `Vue.observable`。
- 在模板里看到 `price | currency`，知道这是 2.x 过滤器。
- 把一段 `slot-scope` 认成旧插槽，并知道 2.6 起的写法是 `v-slot`。
- 看到 `$set`、`$bus`、`.native` 或 `$listeners`，到表里确认它留在 2、升 3 时会换掉。
- 用版本号决定新文件写 `v-slot` 还是先留着旧的 `slot`。
