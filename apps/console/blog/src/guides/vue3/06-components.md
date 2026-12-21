# 6. 组件、v-model、内置组件

组件之间只走几条路：父传 props，子用事件回话，父用 `v-model` 做双向，插槽把一块模板交给子组件摆放。弹层这类要贴在 `<body>` 上的，用内置的 `Teleport`。

下面都按 `<script setup>` 写。≥3.4 的 `defineModel` 能缩短 `v-model`，下一章再收。这一章先把 3.0 就有的拼法写熟。

## 入门

子组件要被父组件 `v-model` 绑住时，约定是：prop 名叫 `modelValue`，改动时抛出 `update:modelValue`。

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

父组件写 `<Field v-model="name" />`。用户输入 Ada，父组件的 `name` 变成 Ada。

props 是只读的。子组件不要给 `modelValue` 重新赋值，要改就 `emit`。父组件传来的对象也一样：可以读，不要改它的字段。要一份自己的副本，用 `ref` 或 `computed` 的 get/set。

## 初级

**先声明事件，避免漏到根节点**

```vue
<script setup>
const emit = defineEmits(['save']);
function submit() {
  emit('save', 'ok');
}
</script>

<template>
  <button @click="submit">保存</button>
</template>
```

父组件 `@save` 收到 `'ok'`。声明过的事件不会进 `$attrs`，也就不会变成根 DOM 上的原生监听。

**一个组件上可以有多个 v-model**

```vue
<script setup>
defineProps({ title: String, open: Boolean });
const emit = defineEmits(['update:title', 'update:open']);
</script>
```

父组件写 `v-model:title="name"` 和 `v-model:open="show"`，对应两对 prop 和 `update:` 事件。Vue 2 的 `.sync` 在这里不要再用。

**默认插槽：父组件塞进来的内容**

```vue
<template>
  <section>
    <h3>卡片</h3>
    <slot />
  </section>
</template>
```

父组件写 `<Card>正文</Card>` 时，页面是标题「卡片」加上「正文」。

**带数据的插槽：子组件把一行数据交出去**

```vue
<script setup>
defineProps({ item: Object });
</script>

<template>
  <slot name="row" :item="item">{{ item.name }}</slot>
</template>
```

父组件可以用 `<template #row="{ item }">{{ item.name }}</template>` 自己决定怎么画。不写这个模板时，显示 `item.name`。

最常见的错：自定义组件仍用 Vue 2 的 `value` + `input`。父组件写了 `v-model`，子组件却在听 `input`、读 `value`，输入框永远是空的，父组件变量也不变。3 的默认名字是 `modelValue` 和 `update:modelValue`。

### props 的类型和默认值

运行时声明能在开发环境里检查类型。对象和数组的默认值必须是函数，否则每个实例会共享同一份。

```vue
<script setup>
const props = withDefaults(
  defineProps({
    title: { type: String, required: true },
    tags: { type: Array, default: () => [] },
  }),
  { title: '' },
);
</script>
```

父组件没写 `tags` 时，每个实例各自拿到一个新数组。`title` 必填，漏了会在开发环境告警。TypeScript 项目更常写成 `defineProps<{ title: string; tags?: string[] }>()`，默认值仍用 `withDefaults`。

### provide 和 inject

祖先要把一份数据交给很深的子孙，又不想每一层都写 props，用 `provide`。子孙用 `inject` 取。这不是响应式的替代品：传一个 `ref`，子孙拿到的也是那个 `ref`，改 `.value` 两边一起变。

```vue
<script setup>
import { provide, ref } from 'vue';
const theme = ref('light');
provide('theme', theme);
</script>
```

```vue
<script setup>
import { inject } from 'vue';
const theme = inject('theme', 'light');
</script>
```

没人 `provide` 时，第二个参数 `'light'` 是默认值。键用字符串容易撞名，库里更常导出一个 `InjectionKey`。只隔一层父子时，继续用 props，不要为了少写一个属性就 `provide`。

### 动态组件

同一个位置要换成另一个组件，用 `<component :is="view">`。`:is` 可以是组件对象，也可以是已注册的名字。

```vue
<script setup>
import { ref } from 'vue';
import Draft from './Draft.vue';
import Sent from './Sent.vue';
const view = ref(Draft);
</script>

<template>
  <component :is="view" />
  <button @click="view = Sent">已发送</button>
</template>
```

点按钮后，草稿换成已发送。默认会把旧组件卸掉。要留下输入，用下一节的 `KeepAlive` 包住它。

## 中级

对话框要盖住整页，而且外层常常有 `overflow: hidden`。用 `Teleport` 把节点送到 `body` 下，数据仍然留在当前组件。

```vue
<script setup>
import { ref } from 'vue';
const open = ref(false);
</script>

<template>
  <button @click="open = true">打开</button>
  <Teleport to="body">
    <div v-if="open" class="modal">
      <p>对话框</p>
      <button @click="open = false">关闭</button>
    </div>
  </Teleport>
</template>
```

点「打开」，`body` 末尾出现对话框；点「关闭」，对话框消失。`open` 还是这个组件自己的 `ref`。

什么时候用：模态框、全屏菜单、要逃离裁剪的提示。什么时候别用：页面正文里的卡片和表单，它们就该留在父布局里。`Teleport` 只搬 DOM，不代替 props。`disabled` 设为 true 时，内容留在原处，用来做「移动端才传送」之类的开关。

组件有多个根时，没有唯一节点可接收 class、id。把要落在哪个根上写清楚：`v-bind="$attrs"`。只有一个根时，没声明成 props 的属性会自动落在那个根上，一般不用管。`inheritAttrs: false` 可以关掉这份自动绑定，3.3 起放在 `defineOptions` 里。

## 高级

异步组件和长列表跳过更新，是页面已经慢了或要拆包时才用的。现在用不上也没关系。

子组件 `<script setup>` 里有顶层 `await` 时，父级用 `Suspense` 给一个等待画面：

```vue
<template>
  <Suspense>
    <AsyncPage />
    <template #fallback>加载中</template>
  </Suspense>
</template>
```

`AsyncPage` 还在请求时，页面显示「加载中」；请求结束，换成那个页面。请求抛错时，这里不会自动变成错误页，要在外层用 `onErrorCaptured` 接住。普通列表的加载态用 `v-if` 就够，不必包 `Suspense`。

路由级组件想拆包，用 `defineAsyncComponent`：

```vue
<script setup>
import { defineAsyncComponent } from 'vue';
const Book = defineAsyncComponent(() => import('./Book.vue'));
</script>

<template>
  <Book />
</template>
```

第一次渲染 `Book` 时才去下载那份 JS。可以再配 `loadingComponent` 和 `errorComponent`。

`v-memo`（≥3.2）写在大列表的一行上：`<div v-memo="[item.id, selected]">`。依赖数组没变时，这一行跳过更新。依赖写漏了，该变的文字会卡住。列表不到明显卡顿，不要加。

### KeepAlive 和 Transition

`<KeepAlive>` 包住动态组件或路由出口后，切走时不销毁，输入和滚动还在。切走走 `onDeactivated`，再回来走 `onActivated`，不会重新 `onMounted`。

```vue
<template>
  <KeepAlive include="Draft" :max="4">
    <component :is="view" />
  </KeepAlive>
</template>
```

`include` 认的是组件 `name`，不是文件名。`<script setup>` 默认没有名字，用 `defineOptions({ name: 'Draft' })` 写上，否则缓存对不上。`:max` 限制个数，超出时丢掉最久没访问的那份。每次进入都要重新请求的页面不要包它，否则 `onMounted` 里的请求只跑第一次。

`<Transition>` 包住 `v-if` 或动态组件，进入和离开时加上 CSS 类。默认类名是 `v-enter-from`、`v-enter-active`、`v-leave-to`。Vue 2 的 `v-enter` 在 3 里改成了 `v-enter-from`。只做显隐、没有动画时不必包。

### 组件上的 ref

父组件要调用子组件的 `focus`，给子组件一个模板 ref。`<script setup>` 默认是关闭的，必须 `defineExpose` 才看得到方法。

```vue
<script setup>
function focus() {}
defineExpose({ focus });
</script>
```

父组件 `child.value.focus()`。没有 `defineExpose` 时，`child.value` 是空的，这不是 ref 写错了。不要去遍历子组件列表来找，`$children` 在 3 里已经删除。

## 看完你应该能

- 写一个 `modelValue` 输入框，用父组件的 `v-model` 接住
- 用 `defineEmits` 声明 `save`，确认它不会掉到根节点上
- 用 `withDefaults` 给数组 prop 一个工厂函数默认值
- 用 `provide` / `inject` 把一个 `ref` 传给深层子组件，并知道只隔一层时仍用 props
- 写一个默认插槽卡片，并写一个把 `item` 交给父组件的具名插槽
- 用 `<component :is>` 切换组件，需要留住输入时再包 `KeepAlive`
- 用 `Teleport to="body"` 做打开/关闭对话框
- 用 `defineExpose` 把 `focus` 交给父组件的模板 ref
