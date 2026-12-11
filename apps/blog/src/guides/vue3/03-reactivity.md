# 3. Proxy 响应式

**版本：≥3.0。** Vue 3 用 `Proxy` 拦截对象的读写。你给对象加一个新字段，或按下标改数组，界面会更新。因为依赖 Proxy，官方构建不再支持 IE11。

数据分两种放法：单个值用 `ref`，一整组字段用 `reactive`。模板会自动拆开 `ref`，脚本里要写 `.value`。

## 入门

`ref` 把一个值包成对象。你改的是 `.value`，Vue 通知用到它的模板重新渲染。

```vue
<script setup>
import { ref } from 'vue';
const n = ref(0);
</script>

<template>
  <button @click="n++">{{ n }}</button>
</template>
```

点一次，按钮从 0 变成 1。模板里的 `n++` 会自动改 `n.value`，所以这里不用写 `.value`。

脚本里如果写成 `console.log(n)`，看到的是一个带 `value` 的对象，不是数字 0。

这一层可以先不管：`reactive`、`watch`、`shallowRef`、`readonly`。一个页面只有两三个数字时，全用 `ref` 就够。

## 初级

**脚本里改 ref，记得 `.value`**

```vue
<script setup>
import { ref } from 'vue';
const name = ref('Ada');
function rename() {
  name.value = 'Bo';
}
</script>

<template>
  <button @click="rename">{{ name }}</button>
</template>
```

点击后按钮文字变成 Bo。函数在脚本里，必须写 `name.value`。

**一组字段用 `reactive`**

```vue
<script setup>
import { reactive } from 'vue';
const state = reactive({ count: 0, items: ['a'] });
function add() {
  state.count++;
  state.items.push('b');
  state.ok = true;
}
</script>
```

调用 `add` 之后，`count` 是 1，`items` 是 `['a','b']`，并且多了 `ok: true`。新字段和数组下标都不用 `Vue.set`。

**由现有数据算出来的，用 `computed`**

```vue
<script setup>
import { computed, ref } from 'vue';
const n = ref(2);
const double = computed(() => n.value * 2);
</script>

<template>
  <p>{{ double }}</p>
</template>
```

页面显示 4。你只改 `n`，`double` 下次读取时会重算。不要把 `double.value = 9` 写在只读 computed 上，控制台会警告。

**某个值变了要做副作用，用 `watch`**

```vue
<script setup>
import { ref, watch } from 'vue';
const keyword = ref('');
watch(keyword, (value) => {
  console.log(value);
});
</script>
```

`keyword.value` 变成 `'vue'` 时，控制台打印 vue。只是把 `keyword` 显示出来，不必写 `watch`，模板自己会更新。

`reactive` 返回的是原对象的代理，`reactive(obj) !== obj`。模板和脚本都要拿着这份代理，不要再去改原来的普通对象。

最常见的错：把 `reactive` 解构后再改。

```vue
<script setup>
import { reactive } from 'vue';
const state = reactive({ count: 0 });
let { count } = state;
count++;
</script>

<template>
  <p>{{ state.count }}</p>
</template>
```

页面一直显示 0。`count` 是拆出来的普通数字，和代理无关。要改就写 `state.count++`。真的想拆开用，用 `toRefs(state)`，拿到的 `count` 才是 ref。

## 中级

列表页切换 id 时，用 `watch` 重新请求，并用 `ref` 接住结果。能由现有数据算出来的标题不要放进 `watch`。

```vue
<script setup>
import { ref, watch } from 'vue';
const props = defineProps({ id: String });
const title = ref('加载中');
watch(() => props.id, async (id) => {
  const res = await fetch('/api/item/' + id);
  title.value = (await res.json()).title;
}, { immediate: true });
</script>

<template>
  <h1>{{ title }}</h1>
</template>
```

第一次渲染和之后每次 `id` 变化，都会请求，标题换成接口返回的 `title`。

什么时候用：路由参数变了要发请求、输入停止后再搜索这种「变了就做一件事」。什么时候别用：`double = n * 2` 这种纯计算，用 `computed`。也别在回调里写 `keyword.value = keyword.value.trim()` 这种又改自己监听的源，容易连着触发。

改完数据要立刻量 DOM（比如输入框高度），先 `import { nextTick } from 'vue'`，`await nextTick()` 再量。同一轮里的多次修改会合成一次 DOM 更新。

## 高级

整棵替换，和「这个对象来自图表库、不要深挖它」是后面才遇到的两件事。现在用不上也没关系。

表单点重置时，换成一份新对象。这种场景用 `ref` 包住整棵数据，改 `.value`：

```vue
<script setup>
import { ref } from 'vue';
const form = ref({ name: 'Ada' });
function reset() {
  form.value = { name: '' };
}
</script>

<template>
  <p>{{ form.name }}</p>
</template>
```

调用 `reset` 后，页面上的名字变成空字符串。如果写的是 `let form = reactive({ name: 'Ada' })`，再执行 `form = reactive({ name: '' })`，模板里仍是旧代理，名字还是 Ada。已经用了 `reactive` 又想覆盖字段时，用 `Object.assign(form, { name: '' })`。

第三方实例（地图、图表）用 `shallowRef` 或 `markRaw`，Vue 只关心「引用换了没有」，不去代理它内部成百上千的字段：

```vue
<script setup>
import { shallowRef } from 'vue';
const chart = shallowRef(null);
function setChart(instance) {
  chart.value = instance;
}
</script>
```

`setChart` 之后，用到 `chart` 的地方会更新一次。你再改 `instance` 里面的私有字段，Vue 不会跟着渲染。`readonly` 用来把一份数据传给子组件只读查看。写业务页面时继续用 `ref` 即可。

`watch` 的返回值是停止函数。3.5 还可以在回调里用 `onWatcherCleanup` 取消上一次请求。第一个项目先不要上这些。

## 看完你应该能

- 用 `ref` 做按钮计数，并说清脚本里为什么要 `.value`
- 用 `reactive` 给对象加字段、给数组 `push`，并看到界面更新
- 用 `computed` 显示双倍数字，而不是用 `watch` 去抄一份
- 在 `id` 变化时 `watch` 一次请求，把结果写进 `ref`
- 重置整份表单时替换 `ref.value`，避免把 `reactive` 变量重新赋值
