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

版本号回答一个问题：我眼前这行，是不是这个仓库能跑的语法。

入口或任意组件里打印一下：

```js
import Vue from 'vue';
console.log(Vue.version);
```

控制台会出现 `2.6.14` 这种字符串。对照第一张表：2.6 能用 `v-slot`，还没有 2.7 的 `<script setup>`。

`package.json` 里的 `"vue": "^2.6.14"` 也是同一件事。`^2.6.14` 只会升到 2.6 的补丁，不会自动变成 2.7。

这一层可以先不管：1.x、2.1 和 2.2 的差别、迁移表的每一行。先分清仓库是 2.6 还是 2.7。EOL 那一行表示 2023-12-31 之后官方不再做常规修复，功能停在 2.7。

## 初级

每天看旧文件，用第二张表对语法，不用背。

过滤器只在 2.x 的模板里：

```vue
<p>{{ price | currency }}</p>
```

价格会按 `filters.currency` 格式化后再显示。这行不要抄进 Vue 3 的文件，那里已经没有过滤器。

具名插槽的新写法从 2.6 开始：

```vue
<template v-slot:header>标题</template>
```

2.6 及以上，这是头部插槽。项目若锁在 2.5，改回 `<template slot="header">`。

`.sync` 从 2.3 开始：

```vue
<editor :title.sync="title" />
```

子组件 `$emit('update:title', v)` 时，父组件的 `title` 变成 `v`。Vue 3 里这行写成 `v-model:title`。

补一个后来才有的字段，用 `$set`：

```js
this.$set(this.user, 'age', 18);
```

模板里的 `{{ user.age }}` 会变成 18。这是 2.x 的写法，下一章响应式会讲为什么。

最常见的一个错：没看版本，把 `createApp` 写进 2.6 的入口。2.x 启动用 `new Vue({ render: (h) => h(App) }).$mount('#app')`。

## 中级

写一块真要合进页面的模板前，先用版本号选语法。仓库是 2.6 时，列表插槽这样写：

```vue
<template>
  <base-list :rows="rows">
    <template v-slot:default="{ row }">{{ row.name }}</template>
  </base-list>
</template>
<script>
export default {
  data() {
    return { rows: [{ name: 'Ada' }] };
  },
};
</script>
```

2.6 及以上会显示 Ada。2.5 及更早没有 `v-slot`，这段要改成 `slot-scope`。

什么时候用这张表：新增插槽、`.sync`、`provide`、`$set` 之前，对一下 `Vue.version`。什么时候别用：仓库已经是 2.7，新文件还去写 `slot-scope`。新文件用 `v-slot`。旧文件里的 `slot-scope` 能跑就先留着。

2.7 才有的 `<script setup>` 不要写进 2.6 的仓库。那一章单独讲，前面的页面继续用 `data` 和 `methods`。

## 高级

旧项目里常见一根事件总线，靠实例上的 `$on`：

```js
import Vue from 'vue';
Vue.prototype.$bus = new Vue();
```

别的组件里 `this.$bus.$on('refresh', this.load)`，某处 `this.$bus.$emit('refresh')`，监听函数会跑。组件销毁时要 `$off`，不然会反复触发。

这套是 2.x 才有的。迁移表里它对应到 Vue 3 的 mitt 或 `provide`。你现在的页面如果都用 props 和 `$emit` 传数据，总线用不上也没关系，读到 `$bus` 再回来查。

另一件后面才碰到的事：函数式组件的对象写法、`.native`、`$listeners`。看到它们，对第三张表，知道升 3 时要换掉。只修一个 2.6 页面的文案时，可以先不改。

## 看完你应该能

- 打印 `Vue.version`，说出这个仓库能不能用 `v-slot` 和 `.sync`。
- 在模板里看到 `price | currency`，知道这是 2.x 过滤器。
- 把一段 `slot-scope` 认成旧插槽，并知道 2.6 起的写法是 `v-slot`。
- 看到 `$set` 或 `$bus`，到表里确认它留在 2、升 3 时会换掉。
