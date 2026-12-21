# 5. 组件通信

**版本：≥2.0。** `provide` / `inject` **≥2.2**，`.sync` **≥2.3**，`v-slot` **≥2.6**（旧的 `slot-scope` **≥2.1**）。父传子用 props，子通知父用 `$emit`，父往坑位里填内容用插槽。

## 入门

### 局部登记后就能当标签用

父组件写出 `<greeting />` 时，页面上是子组件那一行字，登记写在使用它的父组件上。

```vue
<template>
  <greeting />
</template>
<script>
import Greeting from './Greeting.vue';
export default {
  components: { Greeting },
};
</script>
```

### 全局登记对所有实例可见

`Vue.component` 之后，任何模板都能写 `<greeting />`，名字容易撞车，日常用局部登记。

```js
import Vue from 'vue';

Vue.component('greeting', {
  render(h) { return h('p', '你好'); },
});
```

### props 把父组件的数据传下来

父组件写 `<greeting title="你好" />` 时，这里显示「你好」。

```vue
<template>
  <p>{{ title }}</p>
</template>
<script>
export default {
  props: ['title'],
};
</script>
```

### 模板里的属性名用连字符

脚本里叫 `fullName`，模板里写 `full-name`，父组件传入「张三」时段落显示张三。

```vue
<template>
  <p>{{ fullName }}</p>
</template>
<script>
export default {
  props: ['fullName'],
};
</script>
```

### 数据从父流到子

子组件显示的是父组件当前的 `title`，父组件把 `title` 改成「新周报」后，子组件这行字跟着变。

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

## 初级

### props 写上类型和是否必填

没传 `size` 时按 16，没传 `title` 时开发模式会报警。

```js
props: {
  title: { type: String, required: true },
  size: { type: Number, default: 16 },
},
```

### 多种类型和自定义校验

`level` 只能是 1、2、3，传 4 时开发模式会报警，`id` 允许数字或字符串。

```js
props: {
  id: { type: [Number, String], required: true },
  level: {
    type: Number,
    validator(v) { return v >= 1 && v <= 3; },
  },
},
```

### 数组和对象的默认值必须是函数

每个实例拿到自己的空数组，写成 `default: []` 时，一个子组件 `push` 会影响到别的实例。

```js
props: {
  list: { type: Array, default: () => [] },
},
```

### 子组件用 $emit 把结果交回去

父组件写 `@save="onSave"` 时，`onSave` 会收到这份标题。

```vue
<template>
  <button @click="save">保存</button>
</template>
<script>
export default {
  props: ['title'],
  methods: {
    save() { this.$emit('save', this.title); },
  },
};
</script>
```

### 事件名用小写加连字符

父组件听 `@name-change`，子组件抛出的字符串要和它一致，全写成驼峰时在页面模板里可能对不上。

```js
methods: {
  rename(v) { this.$emit('name-change', v); },
},
```

### 要改显示就复制一份 prop

输入框改的是 `inner`，开发模式不会因为改 prop 报警，父组件的 `title` 仍保持原值，直到你再 `$emit`。

```js
export default {
  props: ['title'],
  data() { return { inner: this.title }; },
  watch: {
    title(v) { this.inner = v; },
  },
};
```

### 默认插槽留下一块空位

父组件写成 `<card title="公告">今晚维护</card>` 时，标题下是「今晚维护」，什么都不写就显示「暂无内容」。

```vue
<template>
  <section>
    <h1>{{ title }}</h1>
    <slot>暂无内容</slot>
  </section>
</template>
<script>
export default {
  props: ['title'],
};
</script>
```

### 具名插槽把坑位分开

页脚那一块只进 `name="footer"` 的槽，2.6 之前父组件写成 `<template slot="footer">页脚</template>`。

```vue
<template>
  <section>
    <slot name="header">标题</slot>
    <slot />
    <slot name="footer" />
  </section>
</template>
```

### 2.6 起用具名的 v-slot

`#footer` 是 `v-slot:footer` 的简写，页脚位置显示「页脚」。

```vue
<template>
  <card>
    <template v-slot:header>标题</template>
    <template #footer>页脚</template>
  </card>
</template>
```

## 中级

### slot-scope 把子组件的一行交回父组件

每一行用父组件自己的写法显示名字，这是 2.1 的作用域插槽。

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

### v-slot 解构出同一份数据

2.6 及以上会显示 Ada，子组件在槽上写的是 `<slot name="item" :row="item" />`。

```vue
<template>
  <base-list :rows="rows">
    <template #item="{ row }">{{ row.name }}</template>
  </base-list>
</template>
<script>
export default {
  data() { return { rows: [{ name: 'Ada' }] }; },
};
</script>
```

### 插槽里的表达式用父组件的数据

`note` 是父组件的「周五前」，子组件自己的同名字段在这段文字里读不到，子组件的数据要经作用域插槽传出来。

```vue
<template>
  <task-item :title="title">{{ note }}</task-item>
</template>
<script>
import TaskItem from './TaskItem.vue';
export default {
  components: { TaskItem },
  data() { return { title: '周报', note: '周五前' }; },
};
</script>
```

### .sync 同步一个字段

子组件 `$emit('update:title', v)` 时，父组件的 `title` 变成 `v`，等价于 `:title` 再加 `@update:title`。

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

### 组件上的 v-model 默认是 value 和 input

父组件 `<agree v-model="ok">` 时，勾选把 `ok` 设成新的布尔值。

```js
export default {
  props: ['value'],
  methods: {
    toggle() { this.$emit('input', !this.value); },
  },
};
```

### model 选项改掉 prop 和事件名

父组件仍写 `v-model`，子组件实际接收 `checked`，抛出的是 `change`。

```js
export default {
  model: { prop: 'checked', event: 'change' },
  props: ['checked'],
  methods: {
    toggle() { this.$emit('change', !this.checked); },
  },
};
```

### 动态组件按名字换一块界面

`cur` 为 `Draft` 时显示草稿组件，改成 `Sent` 就换成已发送组件，被换掉的那一个会销毁。

```vue
<template>
  <component :is="cur" />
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

### keep-alive 留下切走的实例

点到「已发送」再点回「草稿」，草稿里的输入还在，第一次进入会走 `mounted`，之后再显示走 `activated`。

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

### include、exclude 和 max 控制缓存谁

只有名字是 `Draft` 的组件会被缓存，缓存个数超过 2 时丢掉最久没访问的那个。

```vue
<template>
  <keep-alive include="Draft" :max="2">
    <component :is="cur" />
  </keep-alive>
</template>
```

### 换 key 可以清空子组件内部状态

`item.id` 从 1 变成 2 时，子组件会拆掉重建，里面的输入回到初始值。

```vue
<template>
  <task-item :key="item.id" :title="item.title" />
</template>
```

## 高级

### $refs 在挂载后指向节点或子实例

`mounted` 里 `this.$refs.box` 是这个段落的 DOM，`this.$refs.editor` 是子组件实例，挂载前是空的。

```vue
<template>
  <div>
    <p ref="box">{{ title }}</p>
    <editor ref="editor" />
  </div>
</template>
<script>
import Editor from './Editor.vue';
export default {
  components: { Editor },
  data() { return { title: '公告' }; },
  mounted() { console.log(this.$refs.box.textContent); },
};
</script>
```

### v-for 上的 ref 是数组

`mounted` 里 `this.$refs.row` 是两段段落组成的数组，顺序和当前列表一致。

```vue
<template>
  <p v-for="item in list" :key="item.id" ref="row">{{ item.name }}</p>
</template>
<script>
export default {
  data() {
    return { list: [{ id: 1, name: '苹果' }, { id: 2, name: '梨' }] };
  },
};
</script>
```

### $parent 能摸到父实例，平时别用

子组件里 `this.$parent.title` 能读到父组件的标题，这样调用在模板里看不出数据从哪来，层数一变就会断。

```js
methods: {
  read() { console.log(this.$parent.title); },
},
```

### $children 是当前的子组件实例列表

`this.$children[0]` 可能是第一个子组件，顺序不稳定，也不包括普通 DOM，列表变化不会像 `data` 那样驱动模板，父子通信用 props 和 `$emit`。

```js
mounted() {
  console.log(this.$children.length);
},
```

### provide 和 inject 跨多层传对象

子孙组件 `inject: ['theme']` 后，`theme.color` 是红色，改 `this.theme.color` 子孙会更新，因为传下去的是同一个对象。

```js
provide() {
  return { theme: this.theme };
},
data() {
  return { theme: { color: 'red' } };
},
```

### 换成全新对象时 inject 不会跟着换

执行 `reset` 后，子孙拿到的仍是旧的 `theme`，2.x 的 provide 不跟踪这次替换，只隔一层时改用 props。

```js
methods: {
  reset() { this.theme = { color: 'blue' }; },
},
```

### 没声明的属性会落到根元素上

父组件写 `<panel id="side" title="公告" />`，`title` 是 prop，`id` 会出现在子组件的根节点上。

```js
export default {
  props: ['title'],
};
```

### inheritAttrs 关掉自动落到根上

根节点不再自动带上 `id`，再由 `v-bind="$attrs"` 绑到内部真正的输入框上。

```vue
<template>
  <label>
    {{ title }}
    <input v-bind="$attrs">
  </label>
</template>
<script>
export default {
  inheritAttrs: false,
  props: ['title'],
};
</script>
```

### $listeners 收父组件传来的事件

父组件写 `@save="onSave"` 时，点这个内部按钮会进到 `onSave`，`class` 和 `style` 即使关掉了 `inheritAttrs` 仍会合并到根节点。

```vue
<template>
  <div>
    <button v-on="$listeners">保存</button>
  </div>
</template>
```

### 异步组件第一次用到才加载

第一次渲染到 `<big-chart />` 时才去下载，可以顺便给上加载中和失败时的组件。

```js
components: {
  BigChart: () => ({
    component: import('./BigChart.vue'),
    loading: { template: '<p>加载中</p>' },
    delay: 200,
  }),
},
```

### 组件调用自己时要有 name

`TreeNode` 可以在自己的模板里写 `<tree-node>`，用来画下一层子节点。

```js
export default {
  name: 'TreeNode',
  props: { node: { type: Object, required: true } },
};
```

### 读作用域插槽用 $scopedSlots

`header` 这个槽如果父组件填过函数，调用它并传入标题，页面上会用父组件的写法渲染，2.6 起普通槽也在 `$scopedSlots` 上。

```js
render(h) {
  const slot = this.$scopedSlots.header;
  return h('header', slot ? slot({ title: this.title }) : this.title);
},
```

## 看完你应该能

- 局部登记一个子组件，用带类型、默认值和校验的 props 把数据传进去。
- 在子组件里 `$emit`，让父组件接到载荷，并用 `.sync` 或 `v-model` 写回一个字段。
- 写默认插槽、具名插槽，以及 `slot-scope` 和 `v-slot` 两种作用域插槽。
- 用 `<component :is>` 和 `<keep-alive>` 切换一块界面，并知道缓存在什么时候不销毁。
- 在 `mounted` 里使用 `$refs`，说清为什么 `$parent` 和 `$children` 不适合当通信方式。
