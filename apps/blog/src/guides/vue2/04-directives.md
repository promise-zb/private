# 4. 指令、列表、表单

**版本：≥2.0**；`v-slot` **≥2.6**；`.sync` **≥2.3**。指令是模板上的 `v-` 开头的标记，用来按数据决定节点在不在、重复几次、属性和事件怎么绑。

## 入门

`v-if` 按条件留下或拆掉一块 DOM。

```vue
<template>
  <p v-if="ok">看得到</p>
</template>
<script>
export default {
  data() { return { ok: true }; },
};
</script>
```

`ok` 为 true 时，页面上有这段话。改成 false，这个节点被拿掉，里面的输入之类的局部状态也没了。

`v-show` 只切换 `display: none`，节点还在，状态还在。经常开关、里面又有输入时用 `v-show`。很少出现的大块用 `v-if`，省得一直留在文档里。`v-else-if`、`v-else` 紧跟在 `v-if` 后面，中间不要插入别的元素。

这一层可以先不管：`v-for` 的 `key`、事件修饰符、组件上的 `v-model`、自定义指令。先会把一块区域按布尔值显隐。

## 初级

列表用 `v-for`。`:key` 用稳定 id，方便 Vue 认出哪一行是哪一行。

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

页面上是一行「苹果」。后面往 `list` 里 `push` 新对象，会多一行。对象可以用 `v-for="(value, key) in obj"`。会插入、删除、重排的列表不要用下标当 `key`，否则输入框的内容会串到别的行。

类名和样式按数据切换：

```vue
<template>
  <div :class="['box', { on: active }]" :style="{ color: color }"></div>
</template>
<script>
export default {
  data() { return { active: true, color: 'red' }; },
};
</script>
```

这个 `div` 同时有 `box` 和 `on`，文字是红的。`active` 变成 false 时，`on` 去掉。布尔属性写成 `:disabled="off"`。

事件用 `@`，也就是 `v-on`：

```vue
<template>
  <form @submit.prevent="save">
    <button>保存</button>
  </form>
</template>
<script>
export default {
  methods: { save() { console.log('ok'); } },
};
</script>
```

点按钮后控制台打出 `ok`，浏览器不会整页刷新。`.prevent` 是阻止默认行为，`.stop` 是停止冒泡。`@keyup.enter` 只在按下回车时触发。`.once` 只听第一次。组件上的 `.native` 听的是组件根元素的原生事件，这是 2.x 才有的修饰符。

表单用 `v-model` 把控件和字段连起来。默认是 `:value` 加上 `@input`。

```vue
<template>
  <div>
    <input v-model.trim="name">
    <input v-model.number="age" type="number">
    <input v-model="on" type="checkbox">
  </div>
</template>
<script>
export default {
  data() { return { name: '', age: 0, on: false }; },
};
</script>
```

名字会去掉首尾空格，年龄是数字，勾选框对应 true 或 false。下拉框是 `<select v-model="city">`。`.lazy` 改成在 `change` 时再同步，而不是每个输入立刻同步。

最常见的一个错：把 `v-if` 和 `v-for` 写在同一个标签上。Vue 2 会先循环再判断，每一项都先生成，再决定丢不丢。先算好列表：

```js
computed: {
  visible() {
    return this.list.filter((item) => item.on);
  },
},
```

模板只写 `v-for="item in visible"`。或者外面包一层 `<template v-if="ready">`。

## 中级

一个真正会提交的小表单，把修饰符和 `v-model` 拼在一起。

```vue
<template>
  <form @submit.prevent="save">
    <input v-model.trim="name">
    <input v-model.number="age">
    <p>{{ name }} / {{ age }}</p>
  </form>
</template>
<script>
export default {
  data() { return { name: '', age: 0 }; },
  methods: { save() { console.log(this.name, this.age); } },
};
</script>
```

提交后页面不刷新。控制台里的名字没有首尾空格，年龄是数字。段落会跟着输入变。

什么时候用 `v-model`：这个控件要和 `data` 里的字段互相更新。什么时候别用：只展示、不让改，用 `{{ }}` 或 `:value`，不要绑成双向。自己写的组件先用 props 加 `$emit`，等事件名稳定了再收成 `v-model`，别一上来就改 `model` 选项。

`v-once` 让一块只渲染第一次，后面数据变了它也不动。静态页脚可以用，会变的价格不要用。

## 高级

自定义指令在「元素插进页面时做一件 DOM 的事」。自动聚焦：

```vue
<template>
  <input v-focus>
</template>
<script>
export default {
  directives: {
    focus: {
      inserted(el) { el.focus(); },
    },
  },
};
</script>
```

这个输入框一出现就会聚焦。钩子还有 `bind`、`update`、`componentUpdated`、`unbind`。普通显隐和点击，用内置的 `v-if`、`@click` 就够。自己写指令现在用不上也没关系。

组件上的双向绑定，2.x 默认听 `value` 和 `input`。想改约定就写 `model`：

```js
export default {
  model: { prop: 'checked', event: 'change' },
  props: ['checked'],
  methods: {
    toggle() { this.$emit('change', !this.checked); },
  },
};
```

父组件 `<agree v-model="ok">` 时，勾选会把 `ok` 设成新的布尔值。

只同步一个名字不是 `value` 的字段，用 `.sync`（≥2.3）：`:title.sync="title"` 等于 `:title="title"` 再加 `@update:title="title = $event"`。页面只用一个点击事件就够时，直接 `$emit`，先不引入 `.sync`。

## 看完你应该能

- 用 `v-if` 和 `v-show` 各写一处显隐，并说清谁会拆掉 DOM。
- 用 `v-for` 和 `:key="item.id"` 渲染一份列表。
- 写一个带 `.prevent`、`.trim`、`.number` 的小表单。
- 把写在同一标签上的 `v-if` 和 `v-for` 拆开。
