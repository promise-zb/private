# Vue 2

会一点 HTML 和 JS、还没怎么写过 Vue，就按下面的顺序读。目标是看懂已经在跑的页面：数据写在哪、点按钮会跑哪个方法、列表为什么不刷新。

官方归档：[v2.vuejs.org](https://v2.vuejs.org/)（中文常在 [v2.cn.vuejs.org](https://v2.cn.vuejs.org/)）。本仓库前端是 React，这里没有 Vue 运行时，笔记只供学习和读老项目。对照可以看 [Vue 3](../vue3/README.md) 和 [React](../reactjs/README.md)。

新项目不要再选 Vue 2，请直接学 [Vue 3](../vue3/README.md)。这里往后都是在读存量代码。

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

### 先看版本号

`package.json` 里的 `"vue": "^2.6.14"` 表示这条线停在 2.6 的补丁，不会自己变成 2.7。

```js
import Vue from 'vue';
console.log(Vue.version);
```

### 页面显示的是数据

模板里的 `{{ title }}` 读 `data` 返回的字段，改字段，字就换。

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

### 入口把根组件挂到节点上

`new Vue` 配 `render`，再 `$mount('#app')`，空节点的位置换成根组件。

```js
import Vue from 'vue';
import App from './App.vue';

new Vue({
  render: (h) => h(App),
}).$mount('#app');
```

### 一个文件就是一块界面

`<template>` 写结构，`<script>` 里 `export default` 写选项，`<style>` 写样式。

```vue
<template>
  <p class="tip">{{ title }}</p>
</template>
<script>
export default {
  data() {
    return { title: '公告' };
  },
};
</script>
<style>
.tip { color: #333; }
</style>
```

## 初级

### 点按钮改数字

`methods` 里的函数用 `this` 改 `data`，模板上的字会跟着变。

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

### 输入写回字段

`v-model` 把输入框和 `data` 连起来，你打什么，`this.name` 就是什么。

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

### 展示用的字用计算属性

`name` 为空时模板是「请输入」，有字时是问候，这个结果会缓存。

```js
computed: {
  tip() {
    return this.name ? '你好，' + this.name : '请输入';
  },
},
```

### 列表要带稳定的 key

`:key` 用每行自己的 id，Vue 才能认出哪一行是哪一行。

```vue
<template>
  <ul>
    <li v-for="item in list" :key="item.id">{{ item.name }}</li>
  </ul>
</template>
<script>
export default {
  data() {
    return { list: [{ id: 1, name: '苹果' }] };
  },
};
</script>
```

### 2.x 的入口不是 createApp

仓库还是 Vue 2 时，启动写 `new Vue`，不要写成 Vue 3 的 `createApp`。

```js
import Vue from 'vue';
import App from './App.vue';

new Vue({
  render: (h) => h(App),
}).$mount('#app');
```

## 中级

### 父组件把数据传给子组件

子组件用 `props` 接收，父组件用 `:title` 传入，子组件里模板直接写 `title`。

```vue
<template>
  <task-item :title="title" />
</template>
<script>
import TaskItem from './TaskItem.vue';
export default {
  components: { TaskItem },
  data() { return { title: '周报' }; },
};
</script>
```

### 子组件用事件把结果交回来

子组件 `this.$emit('save', v)`，父组件的 `@save` 进到 `onSave`，标题换成新值。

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

### 后来才有的字段要用 $set

`user` 创建时没有 `age`，直接赋值页面不刷新，`$set` 会补上跟踪并更新。

```js
methods: {
  grow() {
    this.$set(this.user, 'age', 18);
  },
},
```

### 按下标改数组要用 splice

`push` 能刷新，`this.list[0] = item` 不能，换成 `splice` 列表才会重画。

```js
methods: {
  replace(item) {
    this.list.splice(0, 1, item);
  },
},
```

## 高级

### 离开页面时拆掉定时器

`mounted` 里启动的 `setInterval`，要在 `beforeDestroy` 里 `clearInterval`，否则组件没了定时器还在跑。

```js
mounted() {
  this.timer = setInterval(this.tick, 1000);
},
beforeDestroy() {
  clearInterval(this.timer);
},
```

### 同名方法会被组件自己盖住

`mixins` 里的 `log` 和组件自己的 `log` 撞名时，模板调用到的是组件这份，混入那份不会跑。

```js
const logger = {
  methods: { log() { console.log('mixin'); } },
};
export default {
  mixins: [logger],
  methods: { log() { console.log('self'); } },
};
```

### 缓存住的面板走另一套钩子

`<keep-alive>` 包住的组件切走时走 `deactivated`，不会走 `destroyed`，再显示时走 `activated`。

```vue
<template>
  <keep-alive><component :is="cur" /></keep-alive>
</template>
<script>
export default {
  data() { return { cur: 'Draft' }; },
};
</script>
```

### 路由和仓库仍是选项式

Vue 2 配 Vue Router 3 和 Vuex 3，跳转用 `this.$router`，改共享数字用 `commit`。

```js
methods: {
  go() { this.$router.push('/home'); },
  add() { this.$store.commit('add'); },
},
```

## 看完你应该能

- 打开任意 `.vue`，指出数据在 `data`、点击在 `methods`、展示用的派生值在 `computed`。
- 写一个带 `v-model` 和 `v-for` 的小表单，并给列表一个稳定的 `key`。
- 写一对父子组件，用 props 下发、用 `$emit` 回传。
- 遇到「赋值了页面不刷新」，会换成 `$set` 或 `splice`。
- 在 `beforeDestroy` 里清掉自己启动的定时器，认得出 `mixins` 里被盖住的同名方法。
- 在 `package.json` 里确认版本后，决定这行语法能不能用。
