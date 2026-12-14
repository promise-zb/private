# 9. 从 Vue 2 迁到 Vue 3

官方说明在 [v3-migration.vuejs.org](https://v3-migration.vuejs.org/)，批量替换可以看 `vue-codemod`。这一章只写会让 Vue 2 代码跑不起来、或跑起来行为变了的点。

3 允许 Options API 和 `<script setup>` 待在同一个仓库里。升级当天要换的是入口、依赖和几处已经删除的 API，不是把每个 `data()` 重写一遍。

## 入门

先换启动方式。Vue 2 的全局 `Vue` 和 `new Vue().$mount` 在 3 里没有。一份应用用 `createApp` 创建，插件挂在这份应用上。

```vue
<script>
import { createApp } from 'vue';
import App from './App.vue';
import router from './router';

const app = createApp(App);
app.use(router);
app.mount('#app');
</script>
```

页面挂到 `#app`，并且只有这个应用能用这次装上的路由。

这一层可以先不管：过滤器怎么改、事件总线、函数式组件、`$children`。入口能起来之后，再按报错往下修。模板里的 `v-if`、`v-for`、`@click` 大多不用动。

## 初级

**自定义组件的 v-model 改名**

Vue 2 默认是 prop `value`、事件 `input`。3 默认是 `modelValue` 和 `update:modelValue`。

```vue
<script setup>
defineProps({ modelValue: String });
const emit = defineEmits(['update:modelValue']);
function onInput(e) {
  emit('update:modelValue', e.target.value);
}
</script>

<template>
  <input :value="modelValue" @input="onInput" />
</template>
```

父组件的 `<Field v-model="name" />` 又能写回 `name`。以前的 `.sync` 改成 `v-model:title` 这种带参数的写法。

**生命周期改名**

`beforeDestroy` 改成 `beforeUnmount`，`destroyed` 改成 `unmounted`。`<script setup>` 里写成：

```vue
<script setup>
import { onBeforeUnmount, onUnmounted } from 'vue';
onBeforeUnmount(() => console.log('要卸载'));
onUnmounted(() => console.log('已卸载'));
</script>
```

组件从页面拿掉时，先打印「要卸载」，再打印「已卸载」。旧名字的钩子不会被调用，定时器就会残留。

**过滤器和 `$set` 换成普通函数、直接赋值**

```vue
<script setup>
import { ref } from 'vue';
const price = ref(1999);
const state = ref({ tags: [] });
function yuan(n) {
  return '¥' + n;
}
function addTag() {
  state.value.tags.push('新');
}
</script>

<template>
  <p>{{ yuan(price) }}</p>
</template>
```

页面显示 ¥1999。`addTag` 之后数组里有「新」，界面会更新。不用 `Vue.set`，模板里也不再写 `{{ price | yuan }}`，过滤器已删除。

**旧插槽属性换成 `v-slot`**

`slot="header"` 和 `slot-scope` 换成 `<template #header>`、`<template #row="{ item }">`。2.6 就可以先改，和升级 Vue 3 分开做。

必改对照（行为会直接变或直接报错）：

| Vue 2 | Vue 3 |
| --- | --- |
| `new Vue().$mount` | `createApp(App).mount` |
| `Vue.use(Router)` | `app.use(router)` |
| 自定义 `v-model` 的 `value` / `input` | `modelValue` / `update:modelValue` |
| `.sync` | `v-model:foo` |
| `.native` | 删掉；用 `emits` 区分组件事件和原生事件 |
| `$listeners` | 合并进 `$attrs`（含 `onXxx`） |
| `$on` `$off` `$once` | 删除；跨组件通信用 props、Pinia 或 mitt |
| `filters` | 函数或 `computed` |
| `beforeDestroy` / `destroyed` | `beforeUnmount` / `unmounted` |
| 指令 `inserted` / `unbind` | `mounted` / `unmounted` |
| `Vue.set` / `$set` | 直接赋值 |
| `slot` / `slot-scope` | `v-slot` |
| `{ functional: true }` | 普通函数 `(props, { slots }) => ...` |
| `$children` | 删除；用 provide 或模板 ref |
| 同一节点 `v-if` + `v-for` | 明确禁止 |

最常见的错：`v-if` 和 `v-for` 写在同一个标签上。Vue 2 里它「有时能跑」，只是优先级容易看错。Vue 3 直接编译报错，列表出不来。把 `v-for` 放在 `<template>` 或外层，`v-if` 放在内层元素上。

## 中级

一个旧的选项式表单组件，如果这段逻辑你正在改，就顺手收成 `<script setup>`。仓库里没人动的页面可以继续留 Options API，3 能跑。

```vue
<script setup>
import { computed, ref } from 'vue';
const props = defineProps({ modelValue: String });
const emit = defineEmits(['update:modelValue']);
const text = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v),
});
</script>

<template>
  <input v-model="text" />
</template>
```

父组件 `<Field v-model="name" />` 输入时，`name` 跟着变。这就是旧 `value` + `input` 的替代。

什么时候用：这个文件本来就要改需求，或者它用了过滤器、`$on`、`.sync`，不改就不能编译。什么时候别用：为了「全仓库一种风格」在升级当天改完所有 `data()`。行为对齐、依赖升完就可以发版。Composition API 是可读性上的整理，不是 3 的强制门槛。

建议节奏：

1. 先升到 Vue 2.7，把插槽改成 `v-slot`，去掉过滤器和事件总线，能抽的 mixin 改成函数。
2. 再换 Vue 3：入口改 `createApp`，`v-model` 改名，路由换 4，UI 库换对应的 Vue 3 版。
3. 新文件用 `<script setup>`。旧的 Options 组件留着，两边可以互相引用。

构建也要换配套，否则入口改了仍然起不来：

- webpack + vue-loader 15：新项目用 Vite 和 `@vitejs/plugin-vue`
- vue-router 3 换成 4，`new VueRouter` 换成 `createRouter`
- vuex 3 换成 Pinia，或临时用 vuex 4
- Element UI 换成 Element Plus

## 高级

事件总线和 `$children` 是老代码里藏得比较深的两处。业务已经能用 props 说清时，现在用不上替代方案也没关系。

Vue 2 里常见 `bus.$on` / `bus.$emit`。实例上的 `$on` 已经删除。两个组件确实不在一棵父子树上、又不值得进 Pinia 时，用一个很小的 mitt：

```vue
<script>
import mitt from 'mitt';
export const bus = mitt();
</script>
```

发送方 `bus.emit('saved', id)`，接收方在 `onMounted` 里 `bus.on('saved', handler)`，并在 `onUnmounted` 里 `bus.off('saved', handler)`。只剩父子通信时，删掉总线，改回 props 和 emit。

`$children` 也删除了。父组件要调用某个子组件的 `focus`，给那个子组件 `ref`，子组件用 `defineExpose` 露出方法。不要去遍历「所有子组件」来找。

函数式组件 `{ functional: true }` 改成普通函数，参数是 props 和带 `slots` 的上下文。页面组件很少需要它。自定义指令如果还写着 `inserted`，改名为 `mounted`，否则指令不会执行。

升级清单核对完、页面能完成主流程之后就可以停。剩下的 Options 组件等下次改到那个文件再动。

### 还会直接报错或行为变了的点

这些不在每天的模板里，但一升级就会在控制台或编译期出现：

| Vue 2 | Vue 3 里怎么处理 |
| --- | --- |
| `Vue.prototype.$http = ...` | `app.config.globalProperties.$http = ...`，只对这份应用生效 |
| `Vue.component` / `Vue.directive` 全局注册 | `app.component` / `app.directive` |
| `@keyup.13`、`keyCodes` | 改成 `@keyup.enter`。数字键码已删除 |
| 组件上的 `.native` | 删掉。组件事件写进 `emits`，其余监听落在根节点 |
| 多根组件（3 允许 Fragment） | 父组件传来的 class 不再自动落到「唯一根」上，要自己 `v-bind="$attrs"` |
| `v-model` 用在原生组件上的 `model` 选项 | 改成 `defineModel` 或 `modelValue`。原生 `<input v-model>` 不用改 |
| 渲染函数里的 `h` 从 `this.$createElement` 来 | 从 `'vue'` 引入 `h`，参数顺序仍是类型、属性、子节点 |
| `functional: true` 模板 | 改成函数组件，或普通组件。性能差别在 3 里已经很小 |
| 异步组件写成 `() => import()` 工厂 | 用 `defineAsyncComponent(() => import())` |
| `inline-template`、`$scopedSlots` | 删除。插槽统一走 `slots` / `v-slot` |
| 过滤器写在 `v-bind` 里 | 改成方法或计算属性。模板里 `{{ }}` 和属性绑定都不再有过滤器 |

全局 API 挂在 `app` 上，是为了同一页能有两份 Vue 应用，互不污染。测试和微前端里这一点会碰到。普通单页只创建一次 `createApp` 即可。

响应式的差别不必在迁移当天改业务：2 是 `Object.defineProperty`，给对象新增字段要 `$set`；3 是 Proxy，直接赋值就会更新。数组按下标改、给对象加新键，在 3 里不用再包一层。旧代码里的 `$set` 删掉即可，不是改成别的 API。

## 看完你应该能

- 把 `new Vue().$mount` 换成 `createApp`，并用 `app.use` 装上路由
- 把自定义组件的 `value` / `input` 换成 `modelValue` / `update:modelValue`
- 把 `beforeDestroy` 换成 `onBeforeUnmount`，把过滤器换成函数
- 把写在同一节点上的 `v-if` 和 `v-for` 拆开，让列表重新编译通过
- 决定哪个文件今天改成 `<script setup>`，哪个 Options 组件先留着
