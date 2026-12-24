# Kubernetes

**定位：** 在多台机器上 **声明式** 跑容器：要几个副本、怎么暴露服务、挂哪块盘、挂了谁重启。本仓库 **没有** k8s 清单；生产前端镜像见 [Docker 笔记](../docker/)。本机/边缘单节点常用发行版是 [k3s](../k3s/)（API 与这里相同）。

官方：[kubernetes.io](https://kubernetes.io/) · [发行版与支持窗口](https://kubernetes.io/releases/)

当前（2026-08）：上游同时维护 **1.36 / 1.35 / 1.34** 三条 minor。大约 **每年 3 个 minor**，每个 minor 补丁支持约 **14 个月**。不要把「教程里的 1.21 YAML」直接丢到 1.36。

镜像由 Docker 打。这篇只讲「一堆容器怎么被声明出来」。

## 怎么读

| 顺序 | 文档 | 版本基线 |
| --- | --- | --- |
| 1 | [版本时间线](./01-version-timeline.md) | 1.0 → **1.36**；dockershim 移除 **1.24** |
| 2 | [对象模型](./02-concepts.md) | Pod / 控制器 / 声明式 API |
| 3 | [工作负载与流量](./03-workloads-and-network.md) | `apps/v1`、`networking.k8s.io/v1` |
| 4 | [和本仓库](./04-this-repo.md) | 镜像已有，集群侧尚未落地 |

最短路径：Pod 是最小调度单位 → 长期运行的前端用 **Deployment** → Service 给稳定 DNS → 对外用 Ingress 或 Gateway API → 运行时是 **containerd**，不是 Docker Engine。

镜像怎么打，只看 [Docker](../docker/)。单机少运维时用 [k3s](../k3s/)，YAML 相同。k3s 默认入口是 Traefik。

## 入门

这一层确认：集群吃的是已经打好的 OCI 镜像，你提交的是一份愿望清单。

### 先看 Server 的 minor

客户端 kubectl 和集群可以不是同一个补丁号，写 YAML 以 Server 为准。

```bash
kubectl version
```

Server 落在 1.34、1.35 或 1.36，就在 2026-08 的维护窗口里。`apiVersion` 以这个 Server 为准。

### 提交的是想要的状态

`kubectl apply` 把 YAML 交给 API，控制器负责把现状掰过去。

```bash
kubectl apply -f deploy.yaml
```

再执行一次同一份文件，就是更新。本仓库还没有这份 `deploy.yaml`，练习时放在仓库外。

### 最小单位是 Pod

Pod 是被调度到某台机器上的一组容器，它们共享网络和存储卷。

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

这份 Pod 用来看懂最小单位。页面要一直跑，改用 Deployment，它会在 Pod 消失后再建一份。

### 节点上的运行时是 containerd

**1.24** 起 kubelet 不再通过 dockershim 叫 Docker Engine。Docker 仍负责在本机或 CI 里 `docker build`。

```bash
kubectl get nodes -o wide
```

CONTAINER-RUNTIME 一列常见 `containerd`。镜像本身仍是 OCI，和用什么打出来无关。开发继续本机 Vite，镜像怎么打见 [Docker](../docker/)。

## 初级

这一层是每天会用的四件事：提交、查看、读日志、按标签过滤。

### 看页面那一组还在不在

`-l` 按标签筛选，比把所有 Pod 扫一遍更快。

```bash
kubectl get pods -l app=web
```

`Running` 只说明进程起来了。流量能不能进来，还要看 Service 有没有选中它。

### 愿望和现状的差别在 describe 里

事件写在描述的最下面，镜像拉不下来、探针失败都会出现在那里。

```bash
kubectl describe pod -l app=web
```

`ImagePullBackOff` 表示仓库或标签不对。`CrashLoopBackOff` 表示进程起来又退出了。

### 日志看这一次启动打了什么

Deployment 的日志可以按名字要，不必先查出 Pod 的随机后缀。

```bash
kubectl logs deploy/web
```

nginx 报配置错误、`PORT` 和 `listen` 对不上，会先出现在这里。

### 标签和选择器必须是同一套

Deployment 用 `selector` 找它要管的 Pod，模板上的 `labels` 就是打在 Pod 上的那套。

```yaml
selector:
  matchLabels: { app: web }
template:
  metadata:
    labels: { app: web }
```

`app: web` 和 `app: frontend` 对不上时，副本数到不了你写的 N。`apps/v1` 里，创建之后的 selector 不能再改。

### 删掉的是当前这份 Pod

手写的 Pod 删了就没有了。Deployment 管着的 Pod 删了会被补上一份。

```bash
kubectl delete pod -l app=web
```

补上来的新 Pod 会换 IP。要稳定地址，用 Service，见 [工作负载与流量](./03-workloads-and-network.md)。

### 旧的 API 组名已经不提供

2019 年示例里的 `extensions/v1beta1` 在 **1.16** 去掉了。现在写 `apps/v1`。

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
```

报错 `no matches for kind` 时，改的是这一行，不是镜像标签。对照表在 [版本时间线](./01-version-timeline.md)。

## 中级

这一层把一份静态镜像收成「副本 + 稳定地址」的形状。字段的其余部分在对象模型和工作负载两篇。

### Deployment 维持你写的份数

`replicas` 是想要的 Pod 数。控制器看着模板，少了就补，镜像改了就滚动换。

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 1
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

`kubectl apply` 之后，集群里有一个名为 `web` 的 Deployment。镜像用 git sha，不用 `:latest`。

### Service 给一个不会随重建变化的名字

Pod IP 会变。Service 按标签把流量转到当前还活着的 Pod。

```yaml
apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  selector:
    app: web
  ports:
    - port: 80
      targetPort: 80
```

同命名空间里可以用 `http://web`。默认类型是 ClusterIP，只有集群内能用。NodePort 和 LoadBalancer 在工作负载那篇。

### 端口和镜像里的 PORT 是同一个数

本仓库 nginx 在启动时用 `envsubst` 把 `PORT` 写进 `listen`。

```yaml
env:
  - name: PORT
    value: "80"
```

`targetPort` 写成 80，和这个值一致。整站或单应用只影响镜像里的文件布局，不改变这个变量。

### 对外的域名是另一层

Service 工作在 IP 和端口上。按域名、路径、TLS 分流，用 Ingress 或 Gateway。

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: web
```

稳定组从 **≥1.19** 开始。k3s 默认入口是 Traefik，`ingressClassName` 写 `traefik`。完整片段见 [工作负载与流量](./03-workloads-and-network.md)。

### 就绪之前不要接流量

readiness 失败的 Pod 会从 Service 的端点里拿掉，进程还在，只是先不接请求。

```yaml
readinessProbe:
  httpGet:
    path: /
    port: 80
```

静态 nginx 探 `/` 就够。liveness 是进程无响应时重启容器，和就绪是两道检查。

### 滚动是否完成要单独问

`apply` 返回只说明 API 收下了清单，新 Pod 可能还在拉镜像。

```bash
kubectl rollout status deployment/web
```

输出完成之前，页面可能仍是旧的一份。退回用 `kubectl rollout undo deployment/web`。

## 高级

这一层把清单交到集群之前要核对的上下文、权限和仓库事实补完。

### 先确认 kubectl 指着哪一个集群

多份 kubeconfig 时，`current-context` 决定这次 `apply` 打到哪。

```bash
kubectl config current-context
```

名字不是你想练的那一个时，用 `kubectl config use-context` 换。管理员 kubeconfig 不要打进前端镜像。

### 本仓库有镜像，没有清单

单应用看 `configs/docker/Dockerfile`，整站看 `configs/docker/Dockerfile.cvm`。Deployment、Service、Helm chart 都还没进仓库。

```bash
docker build -f configs/docker/Dockerfile.cvm -t private-site:dev .
```

qiankun 生产 base 是 `/main/`、`/login/` 等，整站用这一份。私有仓库在 Pod 上写 `imagePullSecrets`。腾讯云单机步骤见 [docs/tencent-cvm-docker.md](../../docs/tencent-cvm-docker.md)。

### 资源请求告诉调度该留多少

`requests` 是调度时预留的 CPU 和内存，`limits` 是这一个容器的上限。

```yaml
resources:
  requests:
    cpu: 50m
    memory: 64Mi
```

这是看懂用的小数。静态 nginx 很轻，真正的数字按页面体积再定。不写 requests 时，调度可能把太多 Pod 放进同一台机器。

### Mac 上练 API 用现成的小集群

上游 kubeadm 假定你在 Linux 上自己摆控制面。笔记本上用 k3s 的 Linux 虚机、k3d 或 kind。

```bash
kubectl config get-contexts
```

k3s 的 YAML 和这里相同，默认入口是 Traefik，安装见 [k3s](../k3s/)。kind 跑的是上游风格的节点，Ingress 控制器要自己装。ConfigMap 和 Secret 的写法见 [对象模型](./02-concepts.md)。

## 看完你应该能

- 说出 Kubernetes 管的是一堆容器，镜像仍然用 Docker 打
- 用 `kubectl version` 对上 1.34 / 1.35 / 1.36
- 用 `kubectl apply` 提交 Deployment，并知道手写 Pod 删了不会自己回来
- 用 `kubectl get pods`、`describe` 和 `kubectl logs` 看静态页有没有起来
- 写出对得上的 label 和 selector，并配一个 ClusterIP Service
- 按上表决定下一篇是时间线、对象、流量，还是本仓库
