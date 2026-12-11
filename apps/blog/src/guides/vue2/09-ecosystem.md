# 9. Vue 2 生态

页面能跑起来之后，路由、共享数据和构建工具才进场。Vue 2 配的是 **Vue Router 3** 和 **Vuex 3**。组件写法仍是选项式 API。

## 入门

路由做两件事：地址变了，就换掉页面中间那一块。模板里用两个内置标签。

```vue
<template>
  <div>
    <router-link to="/home">首页</router-link>
    <router-view />
  </div>
</template>
```

点「首页」后，地址变成 `/home`，`<router-view>` 里换成路由表里那个组件。`router-link` 渲染成一个链接，并给当前项加上高亮类。

路由表是一组 `{ path, component }`。`path: '/home'` 对上首页组件时，地址变成 `/home`，中间那块就画出首页。入口里把路由实例交给根组件：`new Vue({ router, render: (h) => h(App) }).$mount('#app')`，并先 `Vue.use(VueRouter)`。没有 `router` 选项时，这两个标签不会工作。组件里用 `this.$router` 做跳转，用 `this.$route` 读当前地址。

这一层可以先不管：导航守卫、Vuex、vue-cli 和 Vite 的差别。先让一个链接把中间区域换掉。

## 初级

在方法里跳转：

```js
methods: {
  go() { this.$router.push('/home'); },
},
```

点击后地址变成 `/home`，`<router-view>` 换成对应组件。`replace` 是跳转但不留历史记录，浏览器后退不会回到这一页。

路径参数放在 `this.$route` 上：

```js
computed: {
  id() { return this.$route.params.id; },
},
```

路由写成 `/user/:id`、地址是 `/user/3` 时，`id` 是字符串 `'3'`。拿它去请求详情。查询串在 `this.$route.query`。

共享状态用 Vuex 3。改状态走 mutation，而且 mutation 是同步的。

```js
import Vue from 'vue';
import Vuex from 'vuex';
Vue.use(Vuex);
export default new Vuex.Store({
  state: { n: 0 },
  mutations: { add(state) { state.n += 1; } },
});
```

别处 `this.$store.commit('add')` 之后，`state.n` 是 1。请求放 `actions`，action 里再 `commit`。不要在 mutation 里写异步，开发工具的时间旅行会对不上。

全局守卫拦一道导航：

```js
router.beforeEach((to, from, next) => {
  if (to.path === '/admin') next('/home');
  else next();
});
```

访问 `/admin` 会改去 `/home`。`next` 一定要调用，不然地址变了、页面停住。组件内的 `beforeRouteEnter` 拿不到 `this`，要等 `next(vm => { ... })` 里的 `vm`。

路由实例是 `new VueRouter({ mode: 'hash', routes })`。`routes` 里每一项的 `component` 仍是选项式组件。`getters` 负责派生，例如已完成的条数；组件用 `mapGetters` 去读。请求放在 `actions` 里，成功后再 `commit`，mutation 保持同步。

安装时对主版本：`vue` 是 `2.x`，`vue-router` 和 `vuex` 都是 `3.x`。三位版本号写死在 `package.json` 里，避免一次安装跳到下一条大版本。

最常见的一个错：在 Vue 2 项目里安装 Vue Router 4。4 的入口是 `createRouter`，给 Vue 3 用。2 的项目用 `vue-router@3`，写法是 `Vue.use(VueRouter)` 和 `new VueRouter({ routes })`。Vuex 同理：Vue 2 用 Vuex 3，不要装只适配 Vue 3 的 Vuex 4 却按 3 的教程混写。

## 中级

一个页面同时读仓库里的数字，并用 action 去改。这是列表页、购物车计数那种拼法。

```vue
<template>
  <button @click="add">{{ n }}</button>
</template>
<script>
import { mapState, mapActions } from 'vuex';
export default {
  computed: mapState({ n: (s) => s.n }),
  methods: mapActions(['add']),
};
</script>
```

按钮上是仓库里的 `n`。点击后走到名为 `add` 的 action。action 里 `commit` 一个 mutation，数字加 1，按钮跟着变。

路由可以起名字：`{ path: '/home', name: 'home', component: Home }`，跳转写成 `this.$router.push({ name: 'home' })`。页面文件很大时，`component` 写成 `() => import('./Home.vue')`，第一次进入才下载。`beforeEach` 里要判断登录时，读已经有的用户信息，并且一定调用 `next`。

仓库变大就拆 `modules`。组件里还有 `mapGetters`、`mapMutations`。getter 和组件的 `computed` 一样会缓存，里面不要发请求。

什么时候用 Vuex：很多不相关的页面都要读、都要改的同一份数据，例如登录用户。什么时候别用：只有这一个表单用得到的输入，放组件的 `data`。路由参数已经在 `$route` 里，不必再抄进 Vuex。

`mode: 'history'` 的地址没有 `#`。服务器要把未知路径回落到 `index.html`，否则刷新会 404。做不到这一点时用 `mode: 'hash'`。

`router-link` 的当前项会带上 `router-link-active`。整段路径都对上时，再多一个 `router-link-exact-active`，样式写在布局组件里即可。

嵌套路由写在 `children` 里。父组件的模板还要再放一个 `<router-view>`，子页面才有地方渲染。只有一层页面时，根上那一个 `<router-view>` 就够。

Vue 3 官方后来的共享状态库是 Pinia。你读的这份 2.x 仓库仍然是 Vuex 3 的 `state`、`getters`、`mutations`、`actions`、`modules`。

## 高级

构建工具决定 `.vue` 能不能编译。2 的时代默认是 **vue-cli 4/5**（底下是 webpack）。换到 Vite 时，插件要用 Vue 2 那一个。

```js
import { createVuePlugin } from 'vite-plugin-vue2';
export default {
  plugins: [createVuePlugin()],
};
```

开发服务器能打开 `.vue` 单文件组件。`@vitejs/plugin-vue` 是给 Vue 3 的，装错后单文件组件起不来。

vue-cli 工程的入口多半是 `src/main.js`，脚本是 `vue-cli-service serve` 和 `vue-cli-service build`。`.vue` 靠 `vue-loader` 拆开。端口和接口代理写在 `vue.config.js` 的 `devServer` 里。这些文件已经在仓库里时，照着改页面即可。项目还用 vue-cli 的话，上面这段 Vite 配置现在用不上也没关系。

组件库也锁在 Vue 2 的版本上。Element UI 这样登记：

```js
import Vue from 'vue';
import ElementUI from 'element-ui';
Vue.use(ElementUI);
```

模板里可以写 `<el-button>`。样式还要单独引入 `element-ui/lib/theme-chalk/index.css`，不然按钮没有皮肤。Vuetify 2、iView、Ant Design Vue 1.x 也是配 Vue 2 的发布线。页面还没有组件库时，现在用不上也没关系。

升到 Vue 3 时，这些包要换对应的新主版本：Element Plus、Vuetify 3、Ant Design Vue 3/4。换库和换 Vue 一起做，不要在 2 的页面里先混进新库的组件。

本仓库是 React，没有 Vue 运行时。路由和仓库的例子用来读老项目，对照笔记在 [React](../reactjs/README.md)。

## 看完你应该能

- 在模板里放 `router-link` 和 `router-view`，点链接换一块页面。
- 用 `this.$router.push` 跳转，用 `this.$route.params` 取出 id。
- 写一个带同步 mutation 的 Vuex 3 仓库，并在组件里 `commit`。
- 在 `package.json` 里确认 `vue-router` 和 `vuex` 的主版本都是 3。
