# 3. Proxy 响应式

**版本：≥3.0。** Vue 3 用 `Proxy` 拦截对象的读写。你给对象加一个新字段，或按下标改数组，界面会更新。因为依赖 Proxy，官方构建不再支持 IE11。单个值用 `ref`，一整组字段用 `reactive`。模板会自动拆开顶层 `ref`，脚本里要写 `.value`。由现有数据算出来的用 `computed`，值变了要去做另一件事用 `watch`。

## 入门

### ref 包住一个会变的值

`ref(0)` 得到一个带 `value` 的对象，模板里写 `n` 就会显示里面的数字，点击加 1。

```vue
<script setup>
import { ref } from 'vue';
const n = ref(0);
</script>

<template>
  <button @click="n++">{{ n }}</button>
</template>
```

点一次，按钮从 0 变成 1。模板里的 `n++` 会改 `n.value`。

### 脚本里改 ref 要写 value

函数写在脚本里时，Vue 不会自动拆开 `ref`，赋值必须写 `.value`。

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

点击后按钮文字变成 Bo。`console.log(n)` 看到的是带 `value` 的对象，不是数字本身。

### 一组字段用 reactive

`reactive` 返回原对象的代理。改代理上的字段，用到这些字段的模板会重画。

```vue
<script setup>
import { reactive } from 'vue';
const state = reactive({ count: 0, items: ['a'] });
function add() {
  state.count += 1;
  state.items.push('b');
  state.ok = true;
}
</script>

<template>
  <p>{{ state.count }} {{ state.items.join(',') }}</p>
</template>
```

调用 `add` 之后，段落变成 `1 a,b`，并且对象上多了 `ok: true`。不用 `Vue.set`。

`reactive(obj)` 是另一份代理，继续改原来的普通对象，界面不会动。

## 初级

### 派生值用 computed

能从现有数据算出来的结果放进 `computed`。依赖不变时，多次读取不会重算。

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

页面显示 4。`n.value = 3` 之后，下次读取显示 6。只读 computed 上写 `double.value = 9` 会在控制台警告。

### computed 也可以写回去

传入 `get` 和 `set` 时，它既会算出来，也能在赋值时做你写的事。

```vue
<script setup>
import { computed, ref } from 'vue';
const n = ref(2);
const double = computed({
  get: () => n.value * 2,
  set: (v) => { n.value = v / 2; },
});
</script>

<template>
  <button @click="double = 8">{{ n }} / {{ double }}</button>
</template>
```

点击后 `double` 被设成 8，`n` 变成 4，按钮文字是 `4 / 8`。

### 值变了做副作用用 watch

`watch` 的第一个参数是 ref 或 getter，回调拿到新值和旧值。只是把数据显示出来时不必写它。

```vue
<script setup>
import { ref, watch } from 'vue';
const keyword = ref('');
watch(keyword, (value, oldValue) => {
  console.log(oldValue, value);
});
</script>
```

`keyword.value` 从 `''` 改成 `'vue'` 时，控制台打印空字符串和 vue。

### watch 一个 getter 就能盯住对象里的字段

getter 里读到的响应式数据会被记下来，那个字段一变就执行回调。

```vue
<script setup>
import { reactive, watch } from 'vue';
const state = reactive({ id: 1 });
watch(() => state.id, (id) => {
  console.log(id);
});
</script>
```

`state.id = 2` 时打印 2。改别的字段不会打印。

### readonly 把一份数据锁成只读

`readonly` 包住 reactive 或 ref 之后，写入会警告，原数据也不变。嵌套的字段同样只读。

```vue
<script setup>
import { reactive, readonly } from 'vue';
const state = reactive({ n: 1 });
const view = readonly(state);
function bump() {
  view.n += 1;
}
</script>

<template>
  <button @click="bump">{{ view.n }}</button>
</template>
```

点击后按钮仍是 1，控制台警告这是只读的。对 `state.n` 加 1，按钮会变成 2，因为锁的是 `view`。

### toRef 拿出一个仍连着源的 ref

`toRef(对象, '字段')` 得到的 ref 和源对象的那个字段是同一份数据。

```vue
<script setup>
import { reactive, toRef } from 'vue';
const state = reactive({ count: 0 });
const count = toRef(state, 'count');
function add() {
  count.value += 1;
}
</script>

<template>
  <button @click="add">{{ state.count }}</button>
</template>
```

点击后按钮从 0 变成 1。`state.count` 和 `count.value` 一起变。

### toRefs 把每个字段都变成 ref

解构 `reactive` 对象会丢掉响应。先 `toRefs`，拆出来的才是 ref。

```vue
<script setup>
import { reactive, toRefs } from 'vue';
const state = reactive({ count: 0, name: 'Ada' });
const { count, name } = toRefs(state);
function add() {
  count.value += 1;
}
</script>

<template>
  <p>{{ name }} {{ count }}</p>
</template>
```

页面先是 `Ada 0`。点击调用 `add` 后变成 `Ada 1`。模板里这两个 ref 会自动拆开。

### 直接解构 reactive 会丢掉响应

拆出来的数字或字符串是那一瞬间的拷贝，再改它，模板里的代理字段不动。

```vue
<script setup>
import { reactive } from 'vue';
const state = reactive({ count: 0 });
let { count } = state;
function add() {
  count += 1;
}
</script>

<template>
  <button @click="add">{{ state.count }}</button>
</template>
```

点多少次，按钮都显示 0。要改就写 `state.count += 1`，或改用上一节的 `toRefs`。

### 给 reactive 变量重新赋值也对不上模板

模板抓住的是最初那份代理。把变量指到另一个 `reactive(...)` 上，界面仍看旧的那份。整棵替换时改用 `ref`。

```vue
<script setup>
import { ref } from 'vue';
const form = ref({ name: 'Ada' });
function reset() {
  form.value = { name: '' };
}
</script>

<template>
  <button @click="reset">{{ form.name }}</button>
</template>
```

点击后按钮文字变成空字符串。若已经拿着 `reactive` 对象、只想覆盖字段，用 `Object.assign(form, { name: '' })`。

## 中级

### unref 和 isRef 用来写工具函数

`unref` 对 ref 返回 `.value`，对普通值原样返回。`isRef` 判断是不是 ref。

```vue
<script setup>
import { isReactive, isRef, reactive, ref, unref } from 'vue';
const n = ref(2);
const state = reactive({ n: 1 });
console.log(unref(n), unref(5), isRef(n), isReactive(state));
</script>
```

控制台打印 `2 5 true true`。`isReactive` 对 `reactive` 和 `shallowReactive` 的结果为真，对 `readonly` 的结果为假。

### watch 的 immediate、deep 和多个源

`immediate: true` 会立刻用当前值跑一次。直接把 reactive 对象交给 `watch` 时，内部字段变化也会触发，回调里的新旧值是同一个对象。

```vue
<script setup>
import { reactive, watch } from 'vue';
const state = reactive({ q: 'a', page: 1 });
watch(state, (value) => {
  console.log(value.q, value.page);
}, { immediate: true });
</script>
```

加载时就打印 `a 1`。`state.q = 'b'` 后再打印 `b 1`。要盯住几个 ref，写成 `watch([a, b], ([av, bv]) => {})`。默认在渲染前调用；要等 DOM 更新再量高度，加 `{ flush: 'post' }`。

### watchEffect 立刻跑，并跟踪读过的数据

它没有单独的「源」，回调里读到哪个 ref，哪个就变成依赖。第一次就会执行。

```vue
<script setup>
import { ref, watchEffect } from 'vue';
const n = ref(1);
watchEffect((onCleanup) => {
  console.log(n.value);
  const id = setInterval(() => {}, 1000);
  onCleanup(() => clearInterval(id));
});
</script>
```

加载时打印 1。`n.value = 2` 时先清掉上一个定时器，再打印 2。清理函数要在回调里同步登记。

### watchPostEffect 在 DOM 更新之后跟踪

它就是 `flush: 'post'` 的 `watchEffect`。适合「数据变了，画完再量」。

```vue
<script setup>
import { ref, watchPostEffect } from 'vue';
const n = ref(1);
watchPostEffect(() => {
  console.log(n.value);
});
</script>

<template>
  <p>{{ n }}</p>
</template>
```

第一次渲染结束后打印 1。`n.value = 2` 并且段落已经变成 2 之后，再打印 2。同步版是 `watchSyncEffect`，回调在数据一变时立刻跑，还没排进渲染队列。

### shallowRef 只关心引用换了没有

`.value` 被换成另一个对象时才会通知界面。改对象里面的字段不会。

```vue
<script setup>
import { shallowRef } from 'vue';
const chart = shallowRef(null);
function setChart(instance) {
  chart.value = instance;
}
</script>
```

`setChart` 之后，用到 `chart` 的模板会更新一次。再改 `instance` 里面的字段，Vue 不会跟着渲染。地图、图表实例用它或 `markRaw`。

### shallowReactive 只代理第一层

第一层字段的替换会更新。嵌套对象按普通对象处理，改里面的字段不会通知。

```vue
<script setup>
import { shallowReactive } from 'vue';
const state = shallowReactive({ user: { name: 'Ada' } });
function rename() {
  state.user = { name: 'Bo' };
}
</script>

<template>
  <button @click="rename">{{ state.user.name }}</button>
</template>
```

点击后按钮变成 Bo。若只写 `state.user.name = 'Bo'`，按钮仍是 Ada。

### toValue 取出 ref、普通值或 getter 的当前值

3.3 起，`toValue` 对 ref 读 `.value`，对函数执行一次，对普通值原样返回。它自己不建立长期订阅，写在 `computed` 或 `watch` 里时才会被跟踪。

```vue
<script setup>
import { ref, toValue } from 'vue';
const n = ref(2);
const a = toValue(n);
const b = toValue(() => n.value + 1);
</script>
```

`a` 是 2，`b` 是 3。组件自己的 ref 直接写 `.value` 即可，`toValue` 用来写「参数可能是三种形态」的工具函数。

### 同一轮里的多次修改合成一次 DOM 更新

改完数据要立刻量 DOM，先 `await nextTick()`，等这一轮渲染画完再量。

```vue
<script setup>
import { nextTick, ref } from 'vue';
const n = ref(0);
async function add() {
  n.value += 1;
  await nextTick();
  console.log(document.body.innerText.includes(String(n.value)));
}
</script>

<template>
  <button @click="add">{{ n }}</button>
</template>
```

点击后控制台打印 true，因为段落里已经是新数字。

### 嵌在 reactive 里的 ref 会被拆开

ref 作为 reactive 对象的字段时，读出来是里面的值，赋值也会写回那个 ref。放进数组、Map、Set 时不会拆开。

```vue
<script setup>
import { reactive, ref } from 'vue';
const n = ref(1);
const state = reactive({ n, list: [n] });
state.n = 2;
console.log(n.value, state.list[0]);
</script>
```

`n.value` 变成 2，因为 `state.n = 2` 写进了原来的 ref。`state.list[0]` 仍是那个 ref 对象，不是数字 2。

## 高级

### customRef 自己决定何时跟踪、何时通知

`get` 里调用 `track()`，表示这次读取要被记下。`set` 里在你准备好之后调用 `trigger()`，界面才更新。

```vue
<script setup>
import { customRef } from 'vue';
function debounced(delay) {
  let value = '';
  let timer;
  return customRef((track, trigger) => ({
    get() { track(); return value; },
    set(v) {
      clearTimeout(timer);
      timer = setTimeout(() => { value = v; trigger(); }, delay);
    },
  }));
}
const text = debounced(200);
</script>
```

连续给 `text.value` 赋值时，停下来约 200 毫秒后模板才变成最后一次的文字。

### effectScope 把一批副作用绑在一起

3.2 起，`scope.run` 里面创建的 `watch`、`watchEffect`、`computed` 都属于这个 scope。`scope.stop()` 一次全部停下。组件卸载时，Vue 会停掉 setup 里的侦听器，不必自己包一层。

```vue
<script setup>
import { effectScope, onScopeDispose, ref, watchEffect } from 'vue';
const scope = effectScope();
const n = ref(0);
scope.run(() => {
  watchEffect(() => console.log(n.value));
  onScopeDispose(() => console.log('stopped'));
});
</script>
```

`n.value++` 打印新数字。`scope.stop()` 时先打印 stopped，之后再改 `n` 不再打印。`effectScope(true)` 得到脱离父级的 scope，组件卸载不会顺带停掉它。

### markRaw 让对象永远不要被代理

放进 `reactive` 状态里的第三方实例，先 `markRaw`，Vue 就不会去代理它内部的字段。

```vue
<script setup>
import { markRaw, reactive } from 'vue';
const chart = markRaw({ points: [1, 2, 3] });
const state = reactive({ chart, title: '图' });
</script>

<template>
  <p>{{ state.title }}</p>
</template>
```

改 `state.title` 会更新段落。改 `chart.points` 不会触发渲染，图表库自己管那份数据。

调试时用 `toRaw(state)` 看代理背后的对象。改界面不要改 `toRaw` 的结果，那会绕过跟踪。

### triggerRef 强制通知 shallowRef 的读者

浅层 ref 内部变了、但你确实需要重画时，调用 `triggerRef`。

```vue
<script setup>
import { shallowRef, triggerRef } from 'vue';
const box = shallowRef({ n: 1 });
function bump() {
  box.value.n += 1;
  triggerRef(box);
}
</script>

<template>
  <button @click="bump">{{ box.n }}</button>
</template>
```

点击后按钮从 1 变成 2。不调用 `triggerRef` 的话，改 `box.value.n` 不会重画。`shallowReadonly` 只锁第一层；`isReadonly`、`isProxy` 用来区分只读代理和普通代理。

### watch 的返回值是停止函数

调用它之后，这个侦听器不再执行。3.4 还可以写 `{ once: true }`，触发一次就自己停。3.5 在回调里用 `onWatcherCleanup` 登记「下次执行前先做」的清理，搜索请求那一章会再写。

```vue
<script setup>
import { ref, watch } from 'vue';
const n = ref(0);
const stop = watch(n, (value) => console.log(value));
function add() {
  n.value += 1;
  if (n.value >= 2) stop();
}
add();
add();
add();
</script>
```

第一次打印 1，第二次打印 2 然后停止。第三次 `n` 变成 3，但不再打印。字符串和数字不要交给 `reactive`，用 `ref`。

## 看完你应该能

- 用 `ref` 做按钮计数，并说清脚本里为什么要 `.value`，模板里为什么不用
- 用 `reactive` 加字段、`push` 数组，并避免改原始对象或把代理变量重新赋值
- 用 `computed` 显示双倍数字，用带 `get`/`set` 的 computed 把赋值写回源
- 用 `watch` 盯 ref、getter 和整个 reactive 对象，并加上 `immediate`、`deep` 或 `flush: 'post'`
- 用 `watchEffect` 和 `watchPostEffect` 跟踪回调里读到的数据，并用 `onCleanup` 清定时器
- 用 `toRef`、`toRefs`、`toValue`、`unref` 传递数据，用 `isRef`、`isReactive` 做判断
- 用 `readonly`、`shallowRef`、`shallowReactive`、`markRaw`、`customRef`、`effectScope`、`triggerRef` 控制代理和副作用
