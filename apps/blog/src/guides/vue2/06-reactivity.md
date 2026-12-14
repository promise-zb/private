# 6. 响应式原理与陷阱（Vue 2 必读）

**版本：整条 2.x。** Vue 2 用 `Object.defineProperty` 跟踪数据。它只能跟踪创建时已经在的字段，所以有些赋值页面不刷新。这些限制在 Vue 3 的 Proxy 里基本没有了，维护 2.x 时仍然会碰到。

## 入门

### 已有字段装了 getter 和 setter

每点一次，按钮上的数字加 1，初始化时 Vue 给 `n` 装上了这对存取器，赋值就会安排更新。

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

### 嵌套对象会一层层装上

`user` 和 `name` 都会变成访问器，把 `name` 改成 Bob 后，模板显示 Bob。

```vue
<template>
  <p>{{ user.name }}</p>
</template>
<script>
export default {
  data() { return { user: { name: 'Ada' } }; },
  methods: { rename() { this.user.name = 'Bob'; } },
};
</script>
```

### 读值的时候登记依赖

模板读过 `n`，这份渲染就被记在 `n` 名下，以后 `n` 被赋值，就通知它再画一次。

```vue
<template>
  <p>{{ n }}</p>
</template>
<script>
export default {
  data() { return { n: 1, extra: 2 }; },
};
</script>
```

### 没人读过的字段不会驱动这块模板

把 `extra` 改成 3，段落仍显示 1，因为渲染时没读 `extra`，它的 setter 没有这份渲染可通知。

```js
methods: {
  touch() { this.extra = 3; },
},
```

### 替换整个对象会走已有字段的 setter

`user` 本身是响应式字段，整份换成新对象后，模板显示 18。

```js
methods: {
  grow() { this.user = { name: 'Ada', age: 18 }; },
},
```

## 初级

### 后加的键没有 setter

`age` 写进了内存，模板仍不出现 18，因为初始化时对象上还没有这个键。

```js
methods: {
  grow() { this.user.age = 18; },
},
```

### $set 补上访问器并通知更新

模板 `{{ user.age }}` 会显示 18，`this.$set` 就是 `Vue.set`。

```js
methods: {
  grow() { this.$set(this.user, 'age', 18); },
},
```

### 事先占位就不用 $set

`age` 一开始就是 `null`，后来直接赋值，模板从空变成 18。

```js
data() {
  return { user: { name: 'Ada', age: null } };
},
methods: {
  grow() { this.user.age = 18; },
},
```

### $delete 删掉键并通知视图

模板里的年龄会消失，用 `delete this.user.age` 只会改内存，画面还留着 18。

```js
methods: {
  clearAge() { this.$delete(this.user, 'age'); },
},
```

### 数组的变更方法被包装过

每点一次多一段「新」，`push`、`pop`、`shift`、`unshift`、`splice`、`sort`、`reverse` 都会触发更新。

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

### 按下标赋值不会更新

`this.list[0] = item` 不走包装过的方法，第一行文字不动，改成 `splice` 才会换成新内容。

```js
methods: {
  replace(item) { this.list.splice(0, 1, item); },
},
```

### 下标也可以用 $set

和第 0 项换成 `item` 的效果一样，列表会重画。

```js
methods: {
  replace(item) { this.$set(this.list, 0, item); },
},
```

### 改 length 不会拆掉节点

`this.list.length = 0` 之后，旧的段落还在，换成 `this.list = []` 页面上的列表才空。

```js
methods: {
  clear() { this.list = []; },
},
```

### 根上临时加的字段也不是响应式

`this.extra = 1` 不会让 `{{ extra }}` 出现，除非 `extra` 已经写在 `data` 的返回值里。

```js
created() { this.extra = 1; },
```

## 中级

### 谁在求值时读了字段，谁就是依赖

计算属性只读了 `first`，把 `last` 改成「四」时，`full` 仍是「张三」，不会重算。

```js
computed: {
  full() { return this.first + '三'; },
},
```

### 计算属性用脏标记做缓存

`first` 不变时，模板读两次 `full` 只会打出一次「算」，依赖变了才把脏标记设上并重算。

```vue
<template>
  <p>{{ full }} {{ full }}</p>
</template>
<script>
export default {
  data() { return { first: '张' }; },
  computed: {
    full() {
      console.log('算');
      return this.first + '三';
    },
  },
};
</script>
```

### 同一轮里改很多次，DOM 只更新一次

连续把 `n` 改成 1 再改成 2，页面不会闪过 1，最后只画出 2。

```js
methods: {
  run() {
    this.n = 1;
    this.n = 2;
  },
},
```

### 更新排进异步队列

赋值语句下面立刻读 `textContent`，常常还是旧文字，同一轮事件里的修改会合并成一次刷新。

```js
methods: {
  add() {
    this.n += 1;
    console.log(this.$el.textContent);
  },
},
```

### nextTick 在 DOM 更新之后执行

回调里的文字已经是新数字，`this.$nextTick` 也可以不传回调，返回一个 Promise。

```js
methods: {
  add() {
    this.n += 1;
    this.$nextTick(() => {
      console.log(this.$el.textContent);
    });
  },
},
```

### 组件按创建顺序刷新

父组件比子组件先创建，队列里父组件的更新排在子组件前面，所以父级先补 DOM。

```js
methods: {
  add() {
    this.n += 1;
    this.childN += 1;
  },
},
```

### 换新数组会触发，因为换的是字段本身

`filter` 返回的新数组赋回 `list`，走的是 `list` 的 setter，不合条件的行会从页面消失。

```js
methods: {
  onlyOn() {
    this.list = this.list.filter((item) => item.on);
  },
},
```

### 数组里的对象，已有字段仍然是响应式

`push` 进去的 `name` 会被装上访问器，之后改 `this.list[0].name` 页面会变，再给这个对象加新键则还是要 `$set`。

```js
methods: {
  rename() { this.list[0].name = '梨'; },
},
```

### 深度侦听听不到后加的键

`user` 上后来写的 `age` 没有 getter，`deep` 遍历时碰不到它，回调不会跑，先 `$set` 再改值才能听到。

```js
watch: {
  user: {
    handler() { console.log('变了'); },
    deep: true,
  },
},
```

## 高级

### Vue.observable 做出一份共享的响应式对象

任何一个在计算属性里读了 `store.n` 的组件，都会在 `add` 之后更新，这是 2.6 起的 API。

```js
import Vue from 'vue';
export const store = Vue.observable({ n: 0 });
export function add() { store.n += 1; }
```

### 共享对象后加键仍然要 Vue.set

直接写 `store.age = 18` 往往不更新，`Vue.set` 会补上访问器，读 `store.age` 的模板才会出现 18。

```js
import Vue from 'vue';
Vue.set(store, 'age', 18);
```

### $forceUpdate 不会补上缺失的字段

它只让当前组件再渲染一次，新键还是没有 getter，下一次同样的 `this.user.age = 18` 仍然不刷新。

```js
methods: {
  grow() {
    this.user.age = 18;
    this.$forceUpdate();
  },
},
```

### 不驱动界面的缓存不要放进 data

`this._cache` 没有访问器，往里塞结果不会引起渲染，适合放请求去重这种内部数据。

```js
created() { this._cache = Object.create(null); },
methods: {
  remember(id, value) { this._cache[id] = value; },
},
```

### Object.freeze 的对象不会被观测

`user` 被冻住之后，Vue 不会给 `name` 装 setter，再改名字页面也不动，适合纯展示的大列表。

```js
data() {
  return { user: Object.freeze({ name: 'Ada' }) };
},
```

### nextTick 也可以用静态方法

不在组件里时用 `Vue.nextTick`，回调同样排在这次 DOM 更新之后，里面再读高度才是新的。

```js
import Vue from 'vue';

Vue.nextTick(() => {
  console.log(document.body.offsetHeight);
});
```

### created 里预约的 nextTick 能看到首次渲染

`created` 同步执行完才会轮到微任务，所以回调里的 `textContent` 已经是「公告」。

```js
created() {
  this.$nextTick(() => {
    console.log(this.$el.textContent);
  });
},
```

### 计算属性依赖的是这次真正读到的字段

`showLast` 为 false 时，改 `last` 不会重算 `full`，因为这次求值没碰 `last`。

```js
computed: {
  full() {
    return this.showLast ? this.first + this.last : this.first;
  },
},
```

### 同一组件的多次赋值合成一个渲染任务

十次 `push` 放在一个方法里，队列里这个组件只登记一次，页面一次画出十条，不会闪十次。

```js
methods: {
  addMany() {
    for (let i = 0; i < 10; i += 1) {
      this.list.push({ id: i, name: '新' });
    }
  },
},
```

## 看完你应该能

- 说明 `Object.defineProperty` 只在初始化时给已有字段装 getter 和 setter。
- 用 `$set` 给对象补字段，用 `$delete` 删字段，用 `push` 或 `splice` 改列表。
- 认出下标赋值、改 `length`、给根实例临时加字段这三种页面不刷新的写法。
- 说清渲染时谁读了字段谁就被收集，计算属性为什么会缓存。
- 在要读取新 DOM 时使用 `$nextTick`，并知道同一轮里的多次修改只会刷新一次。
