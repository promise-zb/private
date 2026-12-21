# 8. Vue 3 生态

Vue 本身不管路由和跨页状态。新项目的配套是：Vite 打包，Vue Router 4 管地址，Pinia 管登录用户这类全局数据。UI 库要选声明支持 Vue 3 的那一版。

本仓库前端是 Vite + React，插件是 `@vitejs/plugin-react`。学 Vue 时换成 `@vitejs/plugin-vue`，工具链是同一类。

## 入门

官方脚手架会把 Vite、单文件组件插件和目录一起生成好。在空目录执行 `npm create vue@latest`，按提示选上 Router 和 Pinia 即可。

入口只负责创建应用并挂上插件：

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

浏览器打开开发地址，能看到 `App.vue` 的模板。地址变化时由 `router` 决定显示哪个页面。

vue-cli 不再作为新项目的推荐脚手架。这一层可以先不管：导航守卫、Pinia 插件、测试、UI 库的主题变量。先把脚手架跑起来。

## 初级

**路由表：路径对应组件**

```vue
<script>
import { createRouter, createWebHistory } from 'vue-router';
import Page from './Page.vue';

export const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/p/:id', component: Page, props: true }],
});
</script>
```

访问 `/p/3` 会渲染 `Page`。`props: true` 表示路由参数 `id` 同时变成组件的 prop。

**页面里读当前地址**

```vue
<script setup>
import { useRoute, useRouter } from 'vue-router';
const route = useRoute();
const router = useRouter();
function open() {
  router.push('/p/3');
}
</script>

<template>
  <p>{{ route.params.id }}</p>
</template>
```

当前地址是 `/p/3` 时，段落显示 3。调用 `open()` 会跳到这个地址。用的是组合式的 `useRoute` / `useRouter`，不要在新代码里用 `this.$route`。

**跨页状态用 Pinia 的 setup 写法**

Store 放在单独文件 `stores/user.js` 里（不要带下面的 `<script>` 标签）：

```vue
<script>
import { ref } from 'vue';
import { defineStore } from 'pinia';

export const useUser = defineStore('user', () => {
  const name = ref('');
  function setName(v) {
    name.value = v;
  }
  return { name, setName };
});
</script>
```

没有 mutations。同步和异步都写在函数里，最后 `return` 给组件用。

组件里直接调用：

```vue
<script setup>
import { useUser } from './stores/user';
const user = useUser();
user.setName('Ada');
</script>

<template>
  <p>{{ user.name }}</p>
</template>
```

页面显示 Ada。另一个页面再 `useUser()`，拿到的是同一份 `name`。

入口还要 `app.use(createPinia())`，否则 `useUser()` 会报错。

最常见的错：装了 Vue 2 时代的 `vue-router@3` 或 `vuex@3`。它们的 `Vue.use` 对不上 `createApp`，要么安装失败，要么路由不切换。Vue 3 用 `vue-router@4`。Vuex 4 能跑在 Vue 3 上，新项目仍用 Pinia。

## 中级

一个详情页通常两件事放在一起：从地址拿 id，从 Pinia 拿「有没有登录」。列表数据属于这一页，继续用本地 `ref`，不要什么都放进 store。

```vue
<script setup>
import { useRoute } from 'vue-router';
import { useUser } from './stores/user';
const route = useRoute();
const user = useUser();
</script>

<template>
  <p v-if="user.name">{{ user.name }} 在看 {{ route.params.id }}</p>
  <p v-else>请先登录</p>
</template>
```

`user.name` 是 Ada、地址是 `/p/3` 时，显示「Ada 在看 3」。没登录时显示「请先登录」。

什么时候用：地址决定打开哪一条，登录态、购物车数量这种换页还要在的数据。什么时候别用：输入框里打到一半的文字、某一页的折叠开关。那些用 `ref` 放在组件里，离开页面就该消失。

`router-view` 可以套 `KeepAlive`，用插槽拿到当前页面组件。`beforeRouteEnter` 进入前还没有组件实例，读不到 `ref`，要等进入之后再请求。守卫先会「进页面之前能不能进」就够，细的请求放 `onMounted` 或 `watch(route)`。

## 高级

测试和 UI 库的选型，等页面能跑通再做。现在用不上也没关系。

组件测试用 Vue Test Utils 2 加 Vitest。下面这段确认按钮会改 store 里的名字：

```vue
<script>
import { mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import NameButton from './NameButton.vue';

const wrapper = mount(NameButton, { global: { plugins: [createPinia()] } });
</script>
```

`mount` 之后可以 `await wrapper.get('button').trigger('click')`，再断言页面上的文字。Vue Test Utils 1 是给 Vue 2 的，不要装。Testing Library 也有 Vue 版，和上面二选一即可。

UI 认准 peer 依赖是 Vue 3 的包：Element Plus、Vuetify 3、Naive UI、Ant Design Vue 4。Element UI（没有 Plus）是 Vue 2 的，装上会和 `createApp` 冲突。

和 React 的概念可以这样记，方便你在本仓库两边切换：

| Vue 3 | React |
| --- | --- |
| `ref`，模板自动拆开 `.value` | `useState` |
| `computed` | 渲染时直接算，或 `useMemo` |
| `watch` / `watchEffect` | `useEffect` |
| `onMounted` | 空依赖的 `useEffect` |
| composable `useXxx` | 自定义 Hook |
| `Teleport` | `createPortal` |
| `defineModel` | `value` 加 `onChange` |
| Pinia | Zustand / Redux |
| 单文件模板 | JSX |

Vue 默认按用到的数据更新那一块；React 默认重新执行函数再做 diff。两边都可能写出慢页面，只是慢的位置不同。

## 看完你应该能

- 用 `npm create vue@latest` 生成一个带 Vite 的项目并在浏览器打开
- 配一条 `/p/:id` 路由，页面里用 `useRoute` 显示出 id
- 写一个 Pinia store 保存 `name`，两个页面读到同一份
- 做一个详情页：没登录显示提示，登录后显示名字和路由 id
- 安装 UI 库时核对它支持 Vue 3，测试时用 Vue Test Utils 2
