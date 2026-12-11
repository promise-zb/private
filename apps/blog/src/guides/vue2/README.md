# Vue 2

会一点 HTML 和 JS、还没怎么写过 Vue，就按下面的顺序读。目标是看懂已经在跑的页面：数据写在哪、点按钮会跑哪个方法、列表为什么不刷新。

官方归档：[v2.vuejs.org](https://v2.vuejs.org/)（中文常在 [v2.cn.vuejs.org](https://v2.cn.vuejs.org/)）。本仓库前端是 React，这里没有 Vue 运行时，笔记只供学习和读老项目。对照可以看 [Vue 3](../vue3/README.md) 和 [React](../reactjs/README.md)。

**阅读顺序**

| 顺序 | 文档 | 内容 | 版本基线 |
| --- | --- | --- | --- |
| 1 | [版本时间线](./01-version-timeline.md) | 2.0 → 2.7、和 3 的对照、EOL | 查阅 |
| 2 | [核心思想与模板](./02-core-ideas.md) | 实例、SFC、声明式渲染 | **≥2.0** |
| 3 | [Options API](./03-options-api.md) | data / computed / watch / methods | **≥2.0** |
| 4 | [指令与列表表单](./04-directives.md) | v-if / v-for / v-model / 事件修饰符 | **≥2.0**；`v-slot` **≥2.6** |
| 5 | [组件通信](./05-components.md) | props、`$emit`、slot、`.sync`、provide/inject | inject **≥2.2**；scoped slot **≥2.1/2.6** |
| 6 | [响应式原理与陷阱](./06-reactivity.md) | `defineProperty`、`Vue.set`、数组 | **2.x 特有，3 已消失** |
| 7 | [生命周期与混入](./07-lifecycle-mixins.md) | 钩子、mixin、keep-alive | **≥2.0** |
| 8 | [2.7 与收官](./08-vue-2-7.md) | 回移植的 Composition API、`script setup` | **≥2.7（2022-07）** |
| 9 | [生态](./09-ecosystem.md) | Vue Router 3、Vuex 3、vue-cli | 实践 |

版本标记：`≥2.6` 表示该小版本起可用。2.7 虽能写 Composition API，响应式仍是 getter/setter，和 Vue 3 的 Proxy 不是一回事。前七篇的例子全部是选项式 API：`data` 函数、`methods`、`computed`、`watch`。

## 入门

先读第 1、2 篇。你只要会三件事：

1. 在 `package.json` 或 `Vue.version` 里认出这是 2.6 还是 2.7。
2. 看懂一个单文件组件：模板用 `{{ }}`，数据从 `data` 函数返回。
3. 知道页面入口是 `new Vue(...).$mount('#app')`。

最小的一页长这样：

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

挂到页面上之后，段落里是「你好」。

这一层可以先不管：`v-for`、组件传参、`$set`、生命周期、Vuex。表格里的小版本号，先只分清 2.6 和 2.7。

新项目不要再选 Vue 2，请直接学 [Vue 3](../vue3/README.md)。这里往后都是在读存量代码。

## 初级

接着读第 3、4 篇。每天改页面，就是这几样：`data`、`computed`、`methods`、`watch`，再加上 `v-if`、`v-for`、`v-model`。

计数器：

```vue
<template>
  <button @click="add">{{ count }}</button>
</template>
<script>
export default {
  data() { return { count: 0 }; },
  methods: { add() { this.count += 1; } },
};
</script>
```

每点一次，按钮上的数字加 1。

输入框：

```vue
<template>
  <input v-model="name">
</template>
<script>
export default {
  data() { return { name: '' }; },
};
</script>
```

你打什么，`this.name` 就是什么。

派生文案：

```js
computed: {
  tip() {
    return this.name ? '你好，' + this.name : '请输入';
  },
},
```

`name` 为空时模板显示「请输入」，有字时显示问候。

最常见的一个错：拿 Vue 3 的入口去改 2.x 文件，写成 `createApp`。2.x 的入口是 `new Vue`。`data` 也不要写成一个对象，要写成函数。

## 中级

第 5、6 篇是在拼真正的页面：父组件把数据传给子组件，列表用会触发更新的写法改。

```vue
<template>
  <task-item :title="title" @save="onSave" />
</template>
<script>
import TaskItem from './TaskItem.vue';
export default {
  components: { TaskItem },
  data() { return { title: '周报' }; },
  methods: { onSave(v) { this.title = v; } },
};
</script>
```

子组件收到 `title`。它 `$emit('save', v)` 时，父组件的标题换成新值。

什么时候用：一块界面要复用，或一个对象要加原来没有的字段、一条列表要按下标改。什么时候别用：只改一句静态文案，不必拆组件，也不必翻 `$set`。

## 高级

第 7、8、9 篇是后面维护才碰到的：定时器要清、2.7 的新写法、路由和 Vuex。

```js
mounted() {
  this.timer = setInterval(this.tick, 1000);
},
beforeDestroy() {
  clearInterval(this.timer);
},
```

组件还在页面上时每秒走一次，离开后定时器停。

现在用不上也没关系：mixin、事件总线、`<script setup>`、把 vue-cli 换成 Vite。读到旧文件再回第 7 到第 9 篇。2.7 的 `ref` 底下仍是 getter/setter，数组下标那套坑还在，细节在第 6 篇和第 8 篇。

## 看完你应该能

- 打开任意 `.vue`，指出数据在 `data`、点击在 `methods`、展示用的派生值在 `computed`。
- 写一个带 `v-model` 和 `v-for` 的小表单，并给列表一个稳定的 `key`。
- 写一对父子组件，用 props 下发、用 `$emit` 回传。
- 遇到「赋值了页面不刷新」，会换成 `$set` 或 `splice`。
- 在 `package.json` 里确认版本后，决定这行语法能不能用。
