# 4. 指令、列表、表单

**版本：≥2.0**；`v-slot` **≥2.6**；`.sync` **≥2.3**。指令是模板上 `v-` 开头的标记，用来决定节点在不在、重复几次、属性和事件怎么绑。插槽和 `.sync` 的组件用法在 [组件通信](./05-components.md)。

## 入门

### v-if 按条件留下或拆掉节点

`ok` 为 true 时页面上有这段话，改成 false 后节点被拿掉，里面输入框的内容也没了。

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

### v-else-if 和 v-else 必须紧跟

`role` 为 `admin` 时显示「管理」，为 `guest` 时显示「访客」，其他值显示「其他」，中间不能插入别的元素。

```vue
<template>
  <div>
    <p v-if="role === 'admin'">管理</p>
    <p v-else-if="role === 'guest'">访客</p>
    <p v-else>其他</p>
  </div>
</template>
<script>
export default {
  data() { return { role: 'guest' }; },
};
</script>
```

### v-show 只切换 display

`ok` 为 false 时段落带上 `display: none`，节点还在，里面的输入还在。

```vue
<template>
  <p v-show="ok">还在文档里</p>
</template>
<script>
export default {
  data() { return { ok: false }; },
};
</script>
```

### 经常开关用 v-show，很少出现用 v-if

编辑框来回打开时用 `v-show`，一次性的大块说明用 `v-if`，省得一直留在文档里。

```vue
<template>
  <div>
    <input v-show="editing" v-model="name">
    <p v-if="showHelp">这里是说明</p>
  </div>
</template>
<script>
export default {
  data() { return { editing: true, showHelp: false, name: '' }; },
};
</script>
```

### template 上的 v-if 不额外包一层

`ok` 为 true 时只出现标题和段落，页面上没有多出来的包裹节点。

```vue
<template>
  <div>
    <template v-if="ok">
      <h1>公告</h1>
      <p>今晚维护</p>
    </template>
  </div>
</template>
<script>
export default {
  data() { return { ok: true }; },
};
</script>
```

## 初级

### 冒号是 v-bind 的简写

图片地址来自 `url`，和写成 `v-bind:src="url"` 是同一件事。

```vue
<template>
  <img :src="url" alt="封面">
</template>
<script>
export default {
  data() { return { url: '/a.png' }; },
};
</script>
```

### 一次绑上一组属性

这个 `div` 会带上 `id="box"` 和 `title="说明"`，对象里的键就是属性名。

```vue
<template>
  <div v-bind="attrs">正文</div>
</template>
<script>
export default {
  data() {
    return { attrs: { id: 'box', title: '说明' } };
  },
};
</script>
```

### 类名按数据加减

`active` 为 true 时同时有 `box` 和 `on`，变成 false 时 `on` 去掉。

```vue
<template>
  <div :class="['box', { on: active }]"></div>
</template>
<script>
export default {
  data() { return { active: true }; },
};
</script>
```

### 样式对象用驼峰写属性

文字是红的，字号是 16px，`fontSize` 会写成 CSS 的 `font-size`。

```vue
<template>
  <p :style="{ color: color, fontSize: size + 'px' }">公告</p>
</template>
<script>
export default {
  data() { return { color: 'red', size: 16 }; },
};
</script>
```

### 布尔属性要用绑定

`off` 为 true 时按钮不可点，写成 `disabled="false"` 反而仍是禁用，因为那是非空字符串。

```vue
<template>
  <button :disabled="off">保存</button>
</template>
<script>
export default {
  data() { return { off: true }; },
};
</script>
```

### @ 是 v-on 的简写

点按钮后控制台打出 `ok`，和 `v-on:click="save"` 相同。

```vue
<template>
  <button @click="save">保存</button>
</template>
<script>
export default {
  methods: { save() { console.log('ok'); } },
};
</script>
```

### prevent 阻止默认行为，stop 停止冒泡

点按钮后控制台打出 `ok`，浏览器不会整页刷新，点击也不会再冒泡到外层。

```vue
<template>
  <form @submit.prevent="save" @click.stop>
    <button>保存</button>
  </form>
</template>
<script>
export default {
  methods: { save() { console.log('ok'); } },
};
</script>
```

### once、self、capture 控制听几次、听谁

`once` 只跑第一次点击，`self` 只有点在这个 `div` 自己身上才跑，`capture` 在捕获阶段就先听到。

```vue
<template>
  <div @click.capture="onWrap" @click.self="onSelf">
    <button @click.once="onBtn">一次</button>
  </div>
</template>
<script>
export default {
  methods: {
    onWrap() { console.log('外层捕获'); },
    onSelf() { console.log('点到自己'); },
    onBtn() { console.log('按钮'); },
  },
};
</script>
```

### 按键和系统键

只按回车时打出「提交」，按住 Ctrl 再点才打出「多选」，Ctrl 还加了 Shift 时 `.exact` 不会触发。

```vue
<template>
  <div>
    <input @keyup.enter="submit">
    <button @click.ctrl.exact="pick">多选</button>
  </div>
</template>
<script>
export default {
  methods: {
    submit() { console.log('提交'); },
    pick() { console.log('多选'); },
  },
};
</script>
```

### v-model 把控件和字段连起来

你打什么，`name` 就是什么，默认等于 `:value` 加上 `@input`。

```vue
<template>
  <input v-model="name">
</template>
<script>
export default {
  data() { return { name: '' }; },
};
</script>
```

### lazy、number、trim

名字去掉首尾空格，年龄是数字，备注要失焦或回车后才写回 `note`。

```vue
<template>
  <div>
    <input v-model.trim="name">
    <input v-model.number="age" type="number">
    <input v-model.lazy="note">
  </div>
</template>
<script>
export default {
  data() { return { name: '', age: 0, note: '' }; },
};
</script>
```

### 勾选、单选和下拉都用 v-model

勾上苹果后 `picked` 是 `['苹果']`，选「男」后 `gender` 是「男」，城市选杭州后 `city` 是 `hz`。

```vue
<template>
  <div>
    <input type="checkbox" value="苹果" v-model="picked">
    <input type="radio" value="男" v-model="gender">
    <select v-model="city">
      <option value="hz">杭州</option>
    </select>
  </div>
</template>
<script>
export default {
  data() {
    return { picked: [], gender: '', city: '' };
  },
};
</script>
```

## 中级

### 列表用 v-for，key 用稳定 id

页面上是一行「苹果」，再 `push` 一条新对象会多一行，`:key` 让 Vue 认出原来那一行。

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

### 需要序号时单独接索引

第一行显示「1. 苹果」，索引从 0 开始，不要拿它当 `:key`。

```vue
<template>
  <ul>
    <li v-for="(item, index) in list" :key="item.id">
      {{ index + 1 }}. {{ item.name }}
    </li>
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

### 遍历对象时带上键

会列出 `name Ada` 这样的行，顺序跟枚举键的顺序走，要排序就先把键放进数组。

```vue
<template>
  <ul>
    <li v-for="(value, key) in user" :key="key">{{ key }} {{ value }}</li>
  </ul>
</template>
<script>
export default {
  data() { return { user: { name: 'Ada', city: '杭州' } }; },
};
</script>
```

### 数字范围从 1 数起

三个 `span` 的文字是 1、2、3，不是从 0 开始。

```vue
<template>
  <div>
    <span v-for="n in 3" :key="n">{{ n }}</span>
  </div>
</template>
```

### 多行重复时把 v-for 放在 template 上

每个 `item` 产出一个 `dt` 和一个 `dd`，外面没有多余包裹，`key` 放在真实节点上。

```vue
<template>
  <dl>
    <template v-for="item in list">
      <dt :key="item.id">{{ item.name }}</dt>
      <dd :key="item.id + '-d'">{{ item.note }}</dd>
    </template>
  </dl>
</template>
<script>
export default {
  data() {
    return { list: [{ id: 1, name: '苹果', note: '红的' }] };
  },
};
</script>
```

### 不要把 v-if 和 v-for 写在同一个标签上

Vue 2 先循环再判断，每一项都会先生成；只渲染 `on` 为 true 的行时，先在计算属性里滤好。

```js
computed: {
  visible() {
    return this.list.filter((item) => item.on);
  },
},
```

### 用下标当 key 会串状态

插入或删除之后，输入框里的字会跟错行，`:key` 改成每行自己的 `id`。

```vue
<template>
  <input
    v-for="item in list"
    :key="item.id"
    v-model="item.name"
  >
</template>
<script>
export default {
  data() {
    return { list: [{ id: 1, name: '苹果' }] };
  },
};
</script>
```

### v-text 替换整个文本

段落里只有「公告」，和 `{{ title }}` 效果一样，标签内部原来的字会被盖掉。

```vue
<template>
  <p v-text="title"></p>
</template>
<script>
export default {
  data() { return { title: '公告' }; },
};
</script>
```

### v-html 插入 HTML

页面上是粗体的「你好」，字符串里的 `v-if` 不会变成指令，只放你信任的内容。

```vue
<template>
  <p v-html="raw"></p>
</template>
<script>
export default {
  data() { return { raw: '<b>你好</b>' }; },
};
</script>
```

### v-once 只渲染第一次

第一次显示出「公告」之后，再把 `title` 改成别的，这段也不动。

```vue
<template>
  <p v-once>{{ title }}</p>
</template>
<script>
export default {
  data() { return { title: '公告' }; },
};
</script>
```

### v-pre 跳过编译

页面上原样显示 `{{ title }}`，这个节点和它里面的内容都不会被当成模板。

```vue
<template>
  <p v-pre>{{ title }}</p>
</template>
```

### v-cloak 挡住未编译的插值

编译完成前这段是隐藏的，避免先闪出双花括号，样式要写在组件外面或没加 `scoped` 的样式里，选择器才碰得到。

```vue
<template>
  <p v-cloak>{{ title }}</p>
</template>
<style>
[v-cloak] { display: none; }
</style>
```

## 高级

### bind 在指令绑上时执行一次

元素一绑上就有 `data-mark="开"`，这时节点可能还没插入文档。

```js
directives: {
  mark: {
    bind(el, binding) {
      el.setAttribute('data-mark', binding.value);
    },
  },
},
```

### inserted 在插入父节点后执行

这个输入框一出现就会聚焦，聚焦要等节点进了文档，所以放 `inserted` 而不是 `bind`。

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

### update 在组件更新时执行

绑定值从 1 改成 2 时，文字变成 2，此时子组件未必已经更新完。

```js
directives: {
  showNum: {
    update(el, binding) {
      el.textContent = binding.value;
    },
  },
},
```

### componentUpdated 等子节点也更新完

子组件渲染完才打印文字，要读子组件画出来的内容时用这个钩子，而不是 `update`。

```js
directives: {
  afterKids: {
    componentUpdated(el) {
      console.log(el.textContent);
    },
  },
},
```

### unbind 在指令拆除时执行

元素上的指令拿掉或元素销毁时，把 `bind` 里加上的点击监听拆掉。

```js
directives: {
  tap: {
    bind(el) {
      el._onTap = () => console.log('点了');
      el.addEventListener('click', el._onTap);
    },
    unbind(el) {
      el.removeEventListener('click', el._onTap);
    },
  },
},
```

### 参数和修饰符在 binding 上

`v-pin:top.right="12"` 会打出 `top`、`true` 和 `12`，分别是参数、修饰符和值。

```vue
<template>
  <p v-pin:top.right="12"></p>
</template>
<script>
export default {
  directives: {
    pin: {
      bind(el, binding) {
        console.log(binding.arg, binding.modifiers.right, binding.value);
      },
    },
  },
};
</script>
```

### 全局指令所有组件都能用

任何模板里的 `<input v-focus>` 都会在插入后聚焦，注册要放在 `new Vue` 之前。

```js
import Vue from 'vue';

Vue.directive('focus', {
  inserted(el) { el.focus(); },
});
```

### 组件上的 .native 听根元素

`@click` 听的是子组件 `$emit('click')`，加上 `.native` 才听子组件根节点的原生点击，并打出「根被点了」。

```vue
<template>
  <panel @click.native="onRoot" />
</template>
<script>
export default {
  methods: { onRoot() { console.log('根被点了'); } },
};
</script>
```

### 可以给按键起别名

注册之后 `@keyup.f1` 会在按下 F1 时调用 `help`，这套 `keyCodes` 只在 Vue 2 里有。

```js
import Vue from 'vue';
Vue.config.keyCodes.f1 = 112;
```

### passive 告诉浏览器不会阻止默认行为

滚动监听加上 `.passive`，浏览器可以不等回调就滚动；它不能和 `.prevent` 一起用。

```vue
<template>
  <div @touchmove.passive="onMove"></div>
</template>
<script>
export default {
  methods: { onMove() { console.log('移动'); } },
};
</script>
```

### 多选下拉对应一个数组

按住系统多选键选中两项后，`cities` 是 `['hz', 'sh']`。

```vue
<template>
  <select v-model="cities" multiple>
    <option value="hz">杭州</option>
    <option value="sh">上海</option>
  </select>
</template>
<script>
export default {
  data() { return { cities: [] }; },
};
</script>
```

## 看完你应该能

- 用 `v-if` / `v-else-if` / `v-else` 和 `v-show` 各写一处显隐，并说清谁会拆掉 DOM。
- 用 `v-for` 和稳定的 `:key` 渲染列表、对象和数字范围，不把 `v-if` 写在同一个标签上。
- 写一个带 `.prevent`、`.trim`、`.number`、`.lazy` 的表单，并覆盖勾选、单选和下拉。
- 说清 `v-text`、`v-html`、`v-once`、`v-pre`、`v-cloak` 各自留下什么。
- 给一个自定义指令写上 `bind`、`inserted`、`update`、`componentUpdated` 和 `unbind`。
