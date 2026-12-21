# 3. Options API

**版本：≥2.0。** 这是 Vue 2 的主写法。一个组件就是一份选项：数据、计算、方法、侦听、生命周期，各放各的格子。组件通信的校验和插槽在 [组件通信](./05-components.md)，getter/setter 的原因在 [响应式](./06-reactivity.md)。

## 入门

### 状态放在 data 里

页面上是 0，后面在方法里写 `this.count += 1`，这段文字会跟着变。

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

### 组件的 data 必须是函数

每个实例拿到自己的 0，写成 `data: { count: 0 }` 时，多个实例会共用同一个数。

```js
export default {
  data() {
    return { count: 0 };
  },
};
```

### 根实例可以写成对象

页面上是 0，只有这一次 `new Vue` 能把 `data` 写成对象，因为根只有一个。

```js
import Vue from 'vue';

new Vue({
  data: { count: 0 },
  render(h) { return h('p', this.count); },
}).$mount('#app');
```

### 模板和 this 读的是同一份

`created` 里改 `this.count`，模板上的数字也会变成 1。

```js
export default {
  data() { return { count: 0 }; },
  created() { this.count = 1; },
};
```

### 点击放在 methods 里

每点一次，按钮上的数字加 1，方法里用 `this` 找到这份数据。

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

## 初级

### 展示用的派生值放 computed

页面显示「张三」，姓或名一变，这行字跟着变。

```vue
<template>
  <p>{{ fullName }}</p>
</template>
<script>
export default {
  data() { return { first: '张', last: '三' }; },
  computed: {
    fullName() { return this.first + this.last; },
  },
};
</script>
```

### 计算属性会缓存

模板写了两次 `full`，控制台只打出一次「算」，`first` 和 `last` 不变就不会再算。

```vue
<template>
  <p>{{ full }} {{ full }}</p>
</template>
<script>
export default {
  data() { return { first: '张', last: '三' }; },
  computed: {
    full() {
      console.log('算');
      return this.first + this.last;
    },
  },
};
</script>
```

### 方法每次渲染都会执行

同样拼两次名字，控制台会打出两次「算」，这种展示用的字改成计算属性。

```vue
<template>
  <p>{{ full() }} {{ full() }}</p>
</template>
<script>
export default {
  data() { return { first: '张', last: '三' }; },
  methods: {
    full() {
      console.log('算');
      return this.first + this.last;
    },
  },
};
</script>
```

### 方法不要写成箭头函数

点一次数字加 1；如果写成 `add: () => { this.count += 1; }`，`this` 不是组件，数字不会变。

```js
methods: {
  add() { this.count += 1; },
},
```

### 带参数时把事件单独传进去

点一次数字加 1，控制台打出 `click`，`$event` 才是原生事件对象。

```vue
<template>
  <button @click="add(1, $event)">{{ count }}</button>
</template>
<script>
export default {
  data() { return { count: 0 }; },
  methods: {
    add(step, event) {
      this.count += step;
      console.log(event.type);
    },
  },
};
</script>
```

### 字段变化后做事用 watch

`keyword` 一变，控制台打出新词，请求放这里，不要在这里把文案再抄到另一个字段上。

```js
export default {
  data() { return { keyword: '' }; },
  watch: {
    keyword(value) { console.log(value); },
  },
};
```

### handler、deep、immediate 写在一个对象里

创建时就会用当前的 `user` 跑一次 `handler`，之后改 `user.name` 也会再跑。

```js
watch: {
  user: {
    handler(value) { console.log(value.name); },
    deep: true,
    immediate: true,
  },
},
```

### 只盯一个嵌套字段

`user.name` 改成「Bob」时日志是 Bob，改 `user.age` 不会进这个回调。

```js
watch: {
  'user.name'(value) { console.log(value); },
},
```

### immediate 发生在 created 之前

先打出当前关键字和 `undefined`，再打出 `created`，这时还没有 DOM，不要在这个回调里量高度。

```js
export default {
  data() { return { keyword: 'vue' }; },
  watch: {
    keyword: {
      handler(value) { console.log(value, this.$el); },
      immediate: true,
    },
  },
  created() { console.log('created'); },
};
```

### props 是父组件传进来的字段

父组件写 `<greeting title="你好" />` 时，这里显示「你好」，模板和 `this.title` 都能读。

```js
export default {
  props: {
    title: { type: String, default: '未命名' },
  },
};
```

### 不要在子组件里改 prop

开发模式会报警，要改就改父组件的数据，或者复制到自己的 `data` 里再改 `inner`。

```js
export default {
  props: ['title'],
  data() { return { inner: this.title }; },
  methods: { rename() { this.inner = '新标题'; } },
};
```

## 中级

### 少数字段需要可写的计算属性

模板写 `v-model="n"` 时，输入会写回 `count`，并且用 `Number` 收成数字。

```js
computed: {
  n: {
    get() { return this.count; },
    set(v) { this.count = Number(v); },
  },
},
```

### 回调能拿到旧值和新值

从空串改成 `vue` 时，日志先是空串，再是 `vue`。

```js
watch: {
  keyword(value, oldValue) {
    console.log(oldValue, value);
  },
},
```

### handler 可以写成方法名

`keyword` 变成 `vue` 时，控制台打出 vue，逻辑仍放在 `methods` 里。

```js
export default {
  data() { return { keyword: '' }; },
  watch: { keyword: 'onKeyword' },
  methods: {
    onKeyword(value) { console.log(value); },
  },
};
```

### $watch 用完可以停

`keyword` 变化时仍会打印，`beforeDestroy` 里调用停止函数之后就不再听。

```js
created() {
  this.stop = this.$watch('keyword', (value) => {
    console.log(value);
  });
},
beforeDestroy() { this.stop(); },
```

### 输入框的提示用计算属性

输入为空时段落是「请输入」，输入「vue」后变成「正在找 vue」，不必再写一个 `watch` 去同步第二份文案。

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
    tip() {
      return this.keyword ? '正在找 ' + this.keyword : '请输入';
    },
  },
};
</script>
```

### 数组和对象的 prop 默认值用函数

每个实例拿到自己的空数组，写成 `default: []` 时大家会共用那一个数组。

```js
props: {
  list: { type: Array, default: () => [] },
  user: { type: Object, default: () => ({ name: '未命名' }) },
},
```

### 深度侦听听得到已有字段

`user` 一开始就有 `name` 时，改名字会打出新名字；后来才加上的键，即使用 `deep` 也听不到，要先 `$set`。

```js
watch: {
  user: {
    handler(value) { console.log(value.name); },
    deep: true,
  },
},
```

### 计算属性里不要改别的数据

`tip` 只返回字符串，请求和 `this.xxx =` 放到 `methods` 或 `watch`，否则渲染过程中会再次触发渲染。

```js
computed: {
  tip() {
    return this.keyword ? '正在找 ' + this.keyword : '请输入';
  },
},
```

## 高级

### beforeCreate 时还没有 data

控制台打出 `undefined`，事件和生命周期刚初始化，`this.title` 要等 `created`。

```js
export default {
  beforeCreate() { console.log(this.title); },
  data() { return { title: '公告' }; },
};
```

### created 时数据可用，DOM 还没有

日志是「公告」和 `undefined`，不依赖页面节点的请求放在这里。

```js
export default {
  data() { return { title: '公告' }; },
  created() { console.log(this.title, this.$el); },
};
```

### beforeMount 时占位节点还在

日志是 `app`，`#app` 还没被渲染出来的段落替换。

```js
import Vue from 'vue';

new Vue({
  data: { title: '公告' },
  render(h) { return h('p', this.title); },
  beforeMount() { console.log(this.$el.id); },
}).$mount('#app');
```

### mounted 时根元素已经换上

日志是「公告」，`this.$el` 就是这个段落，量尺寸、聚焦、初始化图表放在这里。

```vue
<template>
  <p>{{ title }}</p>
</template>
<script>
export default {
  data() { return { title: '公告' }; },
  mounted() { console.log(this.$el.textContent); },
};
</script>
```

### beforeUpdate 时数据是新的，DOM 还是旧的

点一次之后，日志里的数字已经是 1，`textContent` 仍是 0。

```vue
<template>
  <button @click="add">{{ n }}</button>
</template>
<script>
export default {
  data() { return { n: 0 }; },
  methods: { add() { this.n += 1; } },
  beforeUpdate() {
    console.log(this.n, this.$el.textContent);
  },
};
</script>
```

### updated 时 DOM 已经补完

日志是新数字，不要在这个钩子里再改 `data`，否则会再次更新，页面容易卡死。

```js
updated() {
  console.log(this.$el.textContent);
},
```

### beforeDestroy 时实例还能用

路由离开或 `v-if` 变成 false 时，定时器在这里停掉，此时 `this.n` 仍能读。

```js
mounted() {
  this.timer = setInterval(() => { this.n += 1; }, 1000);
},
beforeDestroy() {
  clearInterval(this.timer);
},
```

### destroyed 之后不要再碰实例

控制台打出「拆完了」，侦听、子组件和事件已经卸掉，再改 `data` 不会更新页面。

```js
beforeDestroy() { console.log(this.n); },
destroyed() { console.log('拆完了'); },
```

### 钩子不要写成箭头函数

`created` 里能打出「公告」；写成 `created: () => console.log(this.title)` 时，`this` 不是组件。

```js
export default {
  data() { return { title: '公告' }; },
  created() { console.log(this.title); },
};
```

### errorCaptured 接住子孙的错误

子组件创建时抛出「坏了」，父组件打出这句，返回 `false` 后错误不再交给 `Vue.config.errorHandler`。

```vue
<template>
  <child />
</template>
<script>
const Child = { created() { throw new Error('坏了'); } };
export default {
  components: { Child },
  errorCaptured(err, vm, info) {
    console.log(err.message, info);
    return false;
  },
};
</script>
```

### 不拦下来就会继续往上

去掉 `return false` 后，父组件先打出「坏了」，全局的 `errorHandler` 还会再收到一次，参数是错误、组件实例和出错位置。

```js
import Vue from 'vue';

Vue.config.errorHandler = function (err, vm, info) {
  console.log(info, err.message);
};
```

## 看完你应该能

- 用 `data` 函数保存 `count`，用方法让按钮每次加 1，并说清为什么不能写成一个对象。
- 用 `computed` 拼出展示文案，并说清它会缓存、方法则每次渲染都跑。
- 用 `watch` 的函数写法和 `handler` / `deep` / `immediate` 对象写法各盯一处变化。
- 把八个生命周期对上时机：没有数据、没有 DOM、DOM 已挂上、更新前后、销毁前后。
- 用 `errorCaptured` 接住子组件的错误，并决定要不要 `return false`。
