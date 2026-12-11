# 5. 组件通信

**版本：≥2.0。** `provide` / `inject` **≥2.2**，`.sync` **≥2.3**，`v-slot` **≥2.6**（旧的 `slot-scope` **≥2.1**）。组件把页面拆开。父传子用 props，子通知父用 `$emit`，父往子的坑位里填内容用插槽。

## 入门

子组件在父组件里登记一次，就能当标签用。数据从父传到子，方向先只走这一边。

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

父组件写 `<greeting title="你好" />` 时，这里显示「你好」。`props` 里叫 `title`，模板和 `this.title` 都用这个名字。

局部登记写在使用它的父组件上：`components: { Greeting }`。模板里用 `<greeting>` 或 `<Greeting>` 都行。全局 `Vue.component('greeting', ...)` 会让整个页面都能用这个标签，微前端里容易撞名，日常用局部登记。

这一层可以先不管：`$emit`、插槽、`provide`、`$refs`。先让父组件的一个字符串出现在子组件里。

## 初级

props 写上类型和默认值。数组、对象的默认值要用函数，每次返回新的一份。

```js
props: {
  title: { type: String, required: true },
  size: { type: Number, default: 16 },
  list: { type: Array, default: () => [] },
},
```

没传 `size` 时按 16。每个实例拿到自己的 `list`，不会大家共用一个空数组。

子组件把结果交回去，用 `$emit`。2.x 不用声明 `emits` 选项，事件名靠约定。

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

父组件写 `<editor :title="title" @save="onSave" />` 时，`onSave` 会收到这份标题。

父组件写在标签中间的内容，落到子组件的 `<slot>` 里。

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

父组件写成 `<card title="公告">今晚维护</card>` 时，标题下是「今晚维护」。父组件什么都不写，就显示「暂无内容」。

具名插槽把坑位分开。子组件：`<slot name="footer" />`。父组件（≥2.6）：

```vue
<template #footer>页脚</template>
```

`#footer` 是 `v-slot:footer` 的简写。2.5 及更早写成 `<template slot="footer">`。

最常见的一个错：在子组件里改 prop，例如 `this.title = '新'`。Vue 2 会在开发模式报警，父组件的数据也会和子组件缠在一起。要改就改父组件的数据，或者在子组件 `data` 里复制一份：`data() { return { inner: this.title }; }`，再用 `watch` 在 prop 变化时更新 `inner`。

## 中级

页面上把「传入、回传、插槽」放在一个父组件里。

```vue
<template>
  <task-item :title="title" @save="onSave">{{ note }}</task-item>
</template>
<script>
import TaskItem from './TaskItem.vue';
export default {
  components: { TaskItem },
  data() {
    return { title: '周报', note: '周五前' };
  },
  methods: {
    onSave(v) { this.title = v; },
  },
};
</script>
```

子组件收到标题「周报」，默认插槽里是「周五前」。它抛出 `save` 时，父组件的标题换成新值。

什么时候用：同一块卡片要出现两次，或父组件要决定中间那段 HTML。什么时候别用：父子之间再套一层 `$parent` 去直接改对方的 `data`。那种调用读代码时找不到来源。列表里换了一条记录、还想清空子组件内部输入时，给子组件换 `:key`。

组件要调用自己，加上 `name`。异步组件写成 `components: { Big: () => import('./Big.vue') }`，第一次用到才加载。没在 `props` 里声明的属性，默认会落到子组件的根元素上。不想落下去，就设 `inheritAttrs: false`，再用 `v-bind="$attrs"` 绑到里面的某个节点。

## 高级

插槽不但能填 HTML，还能把子组件的一行数据交回给父组件来画。这是作用域插槽。

```vue
<template>
  <ul>
    <li v-for="item in list" :key="item.id">
      <slot :item="item">{{ item.name }}</slot>
    </li>
  </ul>
</template>
<script>
export default {
  props: { list: { type: Array, default: () => [] } },
};
</script>
```

父组件写 `<template #default="{ item }">{{ item.name }}</template>` 时，每一行用父组件自己的写法显示。父组件不填槽，就显示 `item.name`。2.6 起普通槽也走这套函数，读插槽用 `$scopedSlots`。旧文件里的 `slot-scope` 是 2.1 的写法。自己的页面只传字符串时，props 就够，作用域槽现在用不上也没关系。

跨很多层传一个主题对象，用 `provide` / `inject`（≥2.2），省得每层都写一遍 props。

```js
provide() {
  return { theme: this.theme };
},
data() {
  return { theme: { color: 'red' } };
},
```

子孙组件 `inject: ['theme']`，模板 `{{ theme.color }}`。改 `this.theme.color`，子孙会更新，因为传下去的是 `data` 里的那个对象。把 `theme` 整个换成新对象，子孙仍拿着旧的那份，2.x 的 provide 不会跟着换绑。只隔一层的父子，用 props。

`ref="box"` 之后，在 `mounted` 里用 `this.$refs.box`。那是 DOM，或子组件实例。`v-for` 上的 ref 是数组。挂载前是空的。能用事件解决的，不必去读 `$parent`。

## 看完你应该能

- 局部登记一个子组件，用 prop 把标题传进去。
- 在子组件里 `$emit`，让父组件的 `methods` 接到载荷。
- 在子组件放 `<slot>`，把父组件标签中间的内容显示出来。
- 给数组 prop 一个函数默认值，并避免在子组件里改 prop。
