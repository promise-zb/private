# 2. 对象模型

Kubernetes 把集群状态存在 **etcd**（k3s 默认可换成 SQLite），你用 YAML/JSON 声明「想要什么」，控制器把现状掰成想要的样子。核心动词：`kubectl apply`。

对写前端的人，可以把它想成：镜像已经打好了，这里负责「跑几份、挂了拉起来、给一个不会变的地址」。本仓库还没有这些 YAML。开发继续本机 Vite。

## 入门

集群要解决的是进程会挂、机器 IP 会变、你不想每次登录服务器手敲启动命令。你提交一份愿望清单，控制器盯着它。

最小的调度单位是 Pod。一个前端容器可以先写成：

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: web
spec:
  containers:
    - name: nginx
      image: nginx:alpine
```

`kubectl apply -f web.yaml` 之后，某个节点上会有一个 nginx 进程，它和镜像共享只读层，自己有 IP。这个 IP 一重建就变。所以这份 Pod 只适合看懂「最小单位」，长期页面不要手搓 Pod。

一个 Pod 里可以有多个容器，它们共享网络：同一个 `localhost`、同一个 IP。本仓库的 nginx 镜像通常是一容器一 Pod。

## 初级

每天看集群，就是提交清单、看 Pod、看日志、看事件。对象名字先认这几个。

**Namespace** 把名字隔开。什么都不写就在 `default`。系统组件在 `kube-system`。

看当前命名空间里的 Pod：

```bash
kubectl get pods
```

列出名字、状态、重启次数。`CrashLoopBackOff` 表示进程起来又退出了。

看这份愿望清单和现状差在哪：

```bash
kubectl describe pod web
```

事件在最下面。镜像拉不下来、探针失败，会写在这里。

只看容器打印：

```bash
kubectl logs pod/web
```

nginx 报配置错误时，日志比 `describe` 更直接。静态页的 `PORT` 若和 `listen` 不一致，启动日志里能看到。

删掉这个演示用的 Pod：

```bash
kubectl delete pod web
```

手写的 Pod 删了就没了，没有人再创建。Deployment 管着的 Pod 删了会被补上。

| 组件 | 干什么 |
| --- | --- |
| **kube-apiserver** | 唯一对外 API；认证、鉴权、准入 |
| **etcd** | 状态存储 |
| **scheduler** | 给 Pod 选 Node |
| **controller-manager** | Deployment、Node、Job 等一堆控制循环 |
| **kubelet** | 每个节点：按 PodSpec 调 CRI 跑容器 |
| **kube-proxy** 或替代 CNI datapath | Service 的集群内转发 |

托管 k8s（EKS 等）把控制面藏起来，你只管 Node 和工作负载。k3s 把上面打成一个二进制，见 [k3s](../k3s/)。Node 是机器，一般不用你创建，kubelet 注册上来。

最常见的一个错：`selector` 和模板上的 label 不一致。Deployment 的 `selector` 必须匹配模板的 labels，而且 **创建后不能改**（`apps/v1` 起）。`app: web` 和 `app: frontend` 对不上时，副本数永远到不了你写的 N。

## 中级

交付一个能跑的前端服务，用 Deployment 管副本和滚动更新，用 Service 给一个稳定地址。Pod IP 会变，Service 用 label 把流量转到当前还活着的 Pod。DNS 形如 `my-svc.my-ns.svc.cluster.local`。

```yaml
apiVersion: apps/v1
kind: Deployment
metadata: { name: web }
spec:
  replicas: 2
  selector:
    matchLabels: { app: web }
  template:
    metadata:
      labels: { app: web }
    spec:
      containers:
        - name: nginx
          image: registry.example.com/private-main:abc1234
```

`kubectl apply -f deploy.yaml` 之后，集群维持两份相同的 Pod。改 image 再 apply，就是滚动更新。`kubectl rollout undo deployment/web` 可以退回上一份。ReplicaSet 保证份数，几乎不直接写，由 Deployment 管着。

什么时候用：无状态静态页，镜像用 git sha 这种不可变 tag。什么时候别用：本机开发；数据库要稳定网名和独立磁盘（那是 StatefulSet）；你只有一份演示 Pod 还想靠它过夜。命令式的 `kubectl run web --image=nginx` 可以临时看一眼，Git 里保存的应是 `kubectl apply -f` 的清单。

清单里永远带 `apiVersion`、`kind`、`metadata.name`，工作负载再加 `spec`。容器端口写在 `ports.containerPort`，这里省略是为了把副本和标签放在同一屏里；本仓库 nginx 听的是 `PORT`，和 Service 的 `targetPort` 要对上。Service 是下一篇的最小 YAML。没有 Service 时，Pod 只有会变的 IP，浏览器进不来。

label 是给控制器找对象用的，比如 `app: web`。注解（annotation）只是贴在对象上的说明，不参与筛选。改副本数可以再 apply；改已经创建的 Deployment 的 `selector` 会被 API 拒绝。Namespace 不写就落在 `default`。系统组件用 `kubectl get pods -n kube-system` 去看，不要和自己的页面 Pod 混在一个列表里猜。

你几乎不用登录到 etcd 那台机器。`kubectl apply` 把 YAML 交给 apiserver，scheduler 挑 Node，kubelet 调 containerd 把镜像跑起来。托管集群连这些进程都不让你看见。k3s 把它们收成一个二进制，对象还是这一套。

### 声明式和命令式

`kubectl apply -f` 把文件当成目标状态，再执行一次会把现状掰回去。`kubectl create`、`kubectl run`、`kubectl edit` 是命令式：这次做完就结束，文件和集群容易分叉。Git 里保存的应是 apply 的清单。临时看一眼可以用 `kubectl run web --image=nginx --restart=Never`，看完删掉。

### 标签选择器

label 是键值对，选择器决定「哪些对象算这一组」。

| 写法 | 选中谁 |
| --- | --- |
| `app: web` | 恰好有这个标签 |
| `app in (web, api)` | `app` 是其中之一 |
| `app notin (web)` | 有 `app` 且不是 web |
| `!tier` | 没有 `tier` 这个键 |

Deployment 的 `selector` 用的是等值匹配，创建后不能改。Service 的 `selector` 可以再 apply 改掉，改完端点会跟着变。注解不参与筛选。想给 Ingress 控制器传配置，写在注解里，不要写成 label。

### Pod 的几个状态

`kubectl get pods` 的 STATUS 不是容器里的业务状态。

| 状态 | 含义 |
| --- | --- |
| `Pending` | 还没排上节点，或镜像还在拉 |
| `Running` | 至少一个容器在跑 |
| `Succeeded` | 所有容器正常退出。前端服务不该停在这里 |
| `Failed` | 所有容器都退出了，且至少一个失败 |
| `CrashLoopBackOff` | 起来又退出，kubelet 在退避重试 |
| `ImagePullBackOff` | 镜像名、仓库权限或网络有问题 |

`Pending` 先看 `describe` 里的事件：资源不够、节点污点、PVC 没绑上，都会写在那里。静态页一般没有 PVC，`ImagePullBackOff` 更常见，先对镜像 tag 和拉取密钥。

### 谁拥有这个对象

Deployment 创建 ReplicaSet，ReplicaSet 创建 Pod。子对象的 `ownerReferences` 指向父亲。父亲删掉时，默认把孩子一起删掉。`kubectl delete deployment web` 之后，那几个 Pod 也会消失。手写的裸 Pod 没有父亲，删了就没了，也不会被补上。

`finalizers` 是删除前要先做完的钩子。对象被删之后还会停在列表里，状态是 `Terminating`，直到 finalizer 被清掉。静态页碰不到。看到 Pod 一直 Terminating，先 `describe`，不要先去强制删节点。

## 高级

副本能跑之后，再加探活、配置和权限。只有一份演示时，现在用不上也没关系。

就绪探针把还没听端口的 Pod 从 Service 里拿掉。静态 nginx 探首页即可：

```yaml
readinessProbe:
  httpGet:
    path: /
    port: 80
resources:
  requests:
    cpu: 50m
    memory: 64Mi
```

`livenessProbe` 是进程死了就重启容器。`startupProbe`（**≥1.16** 进入主线、后来稳定）用来保护启动很慢的进程，避免 liveness 误杀。前端静态 nginx 有 readiness 就够，不必写复杂的 liveness。`resources.requests` 给调度看，`limits` 防止一个进程吃光节点。

配置放 ConfigMap，敏感值放 Secret，挂成环境变量或文件。Secret 默认只是 base64，不是加密；生产要加密存储再加上 RBAC。改 ConfigMap 不会自动重启 Pod。本仓库的 `PORT` 放在 Pod 的 `env` 里，容器启动时由镜像里的 `envsubst` 写进 nginx。

磁盘用 PVC 向 StorageClass 要空间。静态站点通常不要盘。k3s 自带 local-path，那是发行版的默认项。

`kubectl` 读 `~/.kube/config`，多集群靠 `context` 切换。集群里的进程用 ServiceAccount，再绑 Role 或 ClusterRole。不要把管理员 kubeconfig 打进前端镜像。

Ingress / Gateway 把集群外的 HTTP 接到 Service。Ingress 是老接口。Gateway API 是另一条规范，1.0 GA 在 **2023-10**，和 k8s 的 minor 版本分开演进。入口的具体 YAML 在下一篇；k3s 默认的实现是 Traefik。

## 看完你应该能

- 用一份 Pod YAML 看懂最小调度单位，并删掉它
- 改用 Deployment，让副本挂了还能被补上
- 用 `kubectl get`、`describe`、`logs` 判断是镜像问题还是 label 没对上
- 写出 `selector` 和模板 labels 相同的 `apps/v1` Deployment
- 分清 `Pending`、`CrashLoopBackOff`、`ImagePullBackOff`
- 知道 Service、探针、Secret 是下一步，静态页先不必要 PVC
