# 3. 交互：状态、事件、列表、表单

**版本基线：** 事件和 `setState` 很早就有。下面按 **≥16.8** 的函数组件来写。**17** 起，事件委托挂在根容器上，不再挂在 `document`。微前端里多个 React 实例因此不容易抢同一个 `document`。本仓库的 qiankun 会碰到这件事。

`props` 是父组件给的。组件自己要记住的东西放 state：输入框里的字、弹窗开没开、这一次请求的结果。

## 入门

### useState 记住这一份值

`useState` 返回当前值和一个更新函数。调用更新函数之后，组件会再渲染。

```tsx
import { useState } from 'react';

function Counter() {
  const [n, setN] = useState(0);
  return (
    <button type="button" onClick={() => setN(n + 1)}>
      {n}
    </button>
  );
}
```

### 初值只在第一次挂载时用

后面的渲染不会再把 `useState(0)` 里的 `0` 当成当前值。贵的初值放进函数，这个函数只跑一次。

```tsx
function Editor() {
  const [text, setText] = useState(() => loadDraft());
  return <textarea value={text} onChange={(e) => setText(e.target.value)} />;
}
```

### 连点要用更新函数

更新函数的参数是已经排队的上一次 state。同一次点击里连续加，次数不会丢。

```tsx
function Counter() {
  const [n, setN] = useState(0);
  return (
    <button
      type="button"
      onClick={() => {
        setN((v) => v + 1);
        setN((v) => v + 1);
      }}
    >
      {n}
    </button>
  );
}
```

### 直接改原对象，界面不会跟

`push`、改字段，动的是原来那份引用。React 用 `Object.is` 比较，引用没变就可以跳过更新。要给一份新的数组或对象。

```tsx
function Cart() {
  const [items, setItems] = useState<string[]>([]);
  return (
    <button type="button" onClick={() => setItems((prev) => [...prev, '茶'])}>
      {items.length}
    </button>
  );
}
```

### 改对象时复制再改字段

更新函数里展开旧对象，只替换要改的字段。

```tsx
function Profile() {
  const [user, setUser] = useState({ name: 'Ada', city: '杭州' });
  return (
    <button type="button" onClick={() => setUser((prev) => ({ ...prev, city: '上海' }))}>
      {user.city}
    </button>
  );
}
```

### 算得出来的值不要再存一份

全名可以由姓和名拼出来。渲染时现算，不要再 `useState` 一份，也不要在 effect 里写回去。

```tsx
function Name({ first, last }: { first: string; last: string }) {
  const fullName = `${first} ${last}`;
  return <p>{fullName}</p>;
}
```

## 初级

### 事件对象里有目标和默认行为

处理函数收到 React 的事件对象。读 `currentTarget` 拿到绑了监听的那个节点。要取消跳转或提交，调用 `preventDefault`。

```tsx
function LinkStop() {
  return (
    <a
      href="/tools"
      onClick={(e) => {
        e.preventDefault();
        console.log(e.currentTarget.href);
      }}
    >
      工具
    </a>
  );
}
```

### 传入函数本身

`onClick={save}` 把函数交给 React。`onClick={save()}` 会在渲染时立刻调用。

```tsx
function Save() {
  function save() {
    console.log('保存');
  }
  return (
    <button type="button" onClick={save}>
      保存
    </button>
  );
}
```

### 17 之后可以在异步里读事件

**≥17** 不再回收事件对象。异步函数里继续读 `e.target` 是安全的。16 及以前才需要 `e.persist()`。

```tsx
function Search() {
  return (
    <input
      onChange={async (e) => {
        const q = e.target.value;
        await delay(200);
        console.log(q);
      }}
    />
  );
}
```

### 受控输入的值在 state 里

`value` 和 `onChange` 成对。框里显示的永远是 `q`。清空、校验、禁用都看这一份。

```tsx
function Search() {
  const [q, setQ] = useState('');
  return <input value={q} onChange={(e) => setQ(e.target.value)} />;
}
```

### 非受控输入先让 DOM 记着

只给 `defaultValue` 时，第一次挂载之后，字由 DOM 自己管。提交时再读。

```tsx
function Search() {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        console.log(String(data.get('q')));
      }}
    >
      <input name="q" defaultValue="" />
      <button type="submit">搜索</button>
    </form>
  );
}
```

### 同一个控件不要又受控又非受控

有 `value` 就是受控，值必须由你更新。`defaultValue` 只在第一次生效。两个一起写，React 会警告。

```tsx
function Search() {
  const [q, setQ] = useState('');
  return <input value={q} onChange={(e) => setQ(e.target.value)} />;
}
```

### 提交时先拦住浏览器

表单的默认动作是整页跳转。`preventDefault` 之后再读字段。

```tsx
function Editor() {
  const [name, setName] = useState('');
  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    console.log(name);
  }
  return (
    <form onSubmit={onSubmit}>
      <input value={name} onChange={(e) => setName(e.target.value)} />
      <button type="submit">保存</button>
    </form>
  );
}
```

### 列表的 key 用这一项的 id

`map` 出来的每一项要有稳定 `key`。过滤先 `filter` 再 `map`。不要在 `map` 里 `splice` 原数组。

```tsx
function UserList({ users }: { users: { id: string; name: string }[] }) {
  return (
    <ul>
      {users
        .filter((u) => u.name !== '')
        .map((u) => (
          <li key={u.id}>{u.name}</li>
        ))}
    </ul>
  );
}
```

## 中级

### 稳定 key 把输入留在同一项上

排序、插入时，id 不变的那一项还是它自己。输入跟着人走，不跟着格子走。

```tsx
function People({ rows }: { rows: { id: string; name: string }[] }) {
  return (
    <ul>
      {rows.map((row) => (
        <li key={row.id}>
          {row.name}
          <input />
        </li>
      ))}
    </ul>
  );
}
```

### 下标 key 会把输入留在格子上

前面插入一项时，下标整体后移。原来第 0 格里的字，会出现在新的第 1 格。只往后追加、不重排时，下标才不会串。

```tsx
function People({ rows }: { rows: { id: string; name: string }[] }) {
  return (
    <ul>
      {rows.map((row, index) => (
        <li key={index}>
          {row.name}
          <input />
        </li>
      ))}
    </ul>
  );
}
```

### 多个输入可以分成多份 state

字段彼此无关时，各用一个 `useState`。更新一个，不会误改另一个。

```tsx
function Page() {
  const [first, setFirst] = useState('Ada');
  const [last, setLast] = useState('Lovelace');
  return (
    <>
      <input value={first} onChange={(e) => setFirst(e.target.value)} />
      <input value={last} onChange={(e) => setLast(e.target.value)} />
      <p>{`${first} ${last}`}</p>
    </>
  );
}
```

### 多个输入也可以放进一个对象

字段要一起提交时，用一个对象。更新时展开旧对象，只换一个字段。

```tsx
function Page() {
  const [form, setForm] = useState({ name: '', city: '' });
  function setField(key: 'name' | 'city', value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }
  return (
    <>
      <input value={form.name} onChange={(e) => setField('name', e.target.value)} />
      <input value={form.city} onChange={(e) => setField('city', e.target.value)} />
    </>
  );
}
```

### textarea 也是 value 加 onChange

多行文本和单行输入同一套。不要用子节点去当当前值。

```tsx
function Note() {
  const [text, setText] = useState('');
  return <textarea value={text} onChange={(e) => setText(e.target.value)} />;
}
```

### 勾选看 checked

checkbox 的当前值是布尔。读 `e.target.checked`。

```tsx
function Agree() {
  const [on, setOn] = useState(false);
  return (
    <label>
      <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} />
      同意
    </label>
  );
}
```

### 单选共用一个 state

同一组 radio 的 `name` 相同。`checked` 由当前 state 决定。

```tsx
function City() {
  const [city, setCity] = useState('hz');
  return (
    <>
      <input type="radio" name="city" checked={city === 'hz'} onChange={() => setCity('hz')} />
      <input type="radio" name="city" checked={city === 'sh'} onChange={() => setCity('sh')} />
    </>
  );
}
```

### select 的值也放在 state 里

`value` 对上某个 `option` 的 `value`。没有匹配项时，框会显示成空白。

```tsx
function City() {
  const [city, setCity] = useState('hz');
  return (
    <select value={city} onChange={(e) => setCity(e.target.value)}>
      <option value="hz">杭州</option>
      <option value="sh">上海</option>
    </select>
  );
}
```

### 不满足条件时禁用按钮

`disabled` 看当前 state。空名称时按钮不可点。

```tsx
function Save() {
  const [name, setName] = useState('');
  return (
    <>
      <input value={name} onChange={(e) => setName(e.target.value)} />
      <button type="button" disabled={name.trim() === ''}>
        保存
      </button>
    </>
  );
}
```

### 同一轮里多次更新会并在一起

一次点击里连续 `setState`，通常只渲染一轮。**16** 在 React 事件里就会合并。**≥18** 在定时器和 Promise 里也会合并，见第 7 章。

```tsx
function Pair() {
  const [a, setA] = useState(0);
  const [b, setB] = useState(0);
  return (
    <button
      type="button"
      onClick={() => {
        setA((v) => v + 1);
        setB((v) => v + 1);
      }}
    >
      {a + b}
    </button>
  );
}
```

## 高级

日常页面可以晚一点用。文件、过期请求、以及非要读到下一帧 DOM 的时候，再用这里的写法。

### 文件框把文件留在 DOM 里

`type="file"` 的内容不适合每个瞬间都写回 state。用 ref 在提交时读 `files`。

```tsx
function FilePicker() {
  const ref = useRef<HTMLInputElement>(null);
  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const file = ref.current?.files?.[0];
    console.log(file?.name);
  }
  return (
    <form onSubmit={onSubmit}>
      <input ref={ref} type="file" />
      <button type="submit">上传</button>
    </form>
  );
}
```

### 选中的文件名可以另存一份来显示

文件本体仍在 input 里。若只要在旁边显示名字，可以在 `onChange` 里把名字放进 state。

```tsx
function FilePicker() {
  const [name, setName] = useState('');
  return (
    <>
      <input
        type="file"
        onChange={(e) => setName(e.target.files?.[0]?.name ?? '')}
      />
      <p>{name}</p>
    </>
  );
}
```

### id 变了要丢掉过期的结果

先发出的请求可能后返回。清理函数里作废上一次，旧结果就不会盖住新的。

```tsx
function User({ id }: { id: string }) {
  const [name, setName] = useState('');
  useEffect(() => {
    let cancelled = false;
    fetchUser(id).then((u) => {
      if (!cancelled) setName(u.name);
    });
    return () => {
      cancelled = true;
    };
  }, [id]);
  return <p>{name}</p>;
}
```

### 也可以用 AbortController 取消请求

清理时 `abort`。正在飞的请求会停，回来的错误按取消处理。

```tsx
useEffect(() => {
  const ctrl = new AbortController();
  fetch(`/api/users/${id}`, { signal: ctrl.signal })
    .then((res) => res.json())
    .then((user) => setName(user.name));
  return () => ctrl.abort();
}, [id]);
```

### 下一行就要读到新 DOM 时才用 flushSync

它会把这次更新立刻画完，并打断并发。量高度的旧代码才会需要。平时让批处理自己合并。

```tsx
import { flushSync } from 'react-dom';

function jump(setN: (v: number) => void) {
  flushSync(() => setN(1));
  console.log(document.body.textContent);
}
```

### 19 的 form action 是另一条提交路

**≥19** 可以把异步函数交给 `<form action={fn}>`。本仓库的 Antd 表单继续用 `onSubmit`。写法在第 8 章。

```tsx
function SaveForm() {
  const [name, setName] = useState('');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        console.log(name);
      }}
    >
      <input value={name} onChange={(e) => setName(e.target.value)} />
      <button type="submit">保存</button>
    </form>
  );
}
```

### 捕获阶段用 onClickCapture

名字带 `Capture` 的处理函数，在往下传递时就跑，早于子节点的 `onClick`。

```tsx
function App() {
  return (
    <div onClickCapture={() => console.log('父捕获')}>
      <button type="button" onClick={() => console.log('子')}>
        点我
      </button>
    </div>
  );
}
```

## 看完你应该能

- 用 `useState` 的更新函数连点，并复制数组或对象再改
- 分清受控输入、`defaultValue`，以及为什么不要两个一起写
- 在提交时 `preventDefault`，再读 state 或 `FormData`
- 用稳定 id 做列表 `key`，并说明下标 key 会让输入跟着格子走
- 写多个输入、禁用按钮、`select`、勾选和文件框
- 在 effect 里丢掉过期请求，并知道 `flushSync` 是少用的出口
