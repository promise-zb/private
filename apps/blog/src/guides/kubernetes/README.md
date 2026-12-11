# Kubernetes

**定位：** 在多台机器上 **声明式** 跑容器：要几个副本、怎么暴露服务、挂哪块盘、挂了谁重启。本仓库 **没有** k8s 清单；生产前端镜像见 [Docker 笔记](../docker/)。本机/边缘单节点常用发行版是 [k3s](../k3s/)（API 与这里相同）。

官方：[kubernetes.io](https://kubernetes.io/) · [发行版与支持窗口](https://kubernetes.io/releases/)

当前（2026-08）：上游同时维护 **1.36 / 1.35 / 1.34** 三条 minor。大约 **每年 3 个 minor**，每个 minor 补丁支持约 **14 个月**。不要把「教程里的 1.21 YAML」直接丢到 1.36。

## 怎么读

| 顺序 | 文档 | 版本基线 |
| --- | --- | --- |
| 1 | [版本时间线](./01-version-timeline.md) | 1.0 → **1.36**；dockershim 移除 **1.24** |
| 2 | [对象模型](./02-concepts.md) | Pod / 控制器 / 声明式 API |
| 3 | [工作负载与流量](./03-workloads-and-network.md) | `apps/v1`、`networking.k8s.io/v1` |
| 4 | [和本仓库](./04-this-repo.md) | 镜像已有，集群侧尚未落地 |

最短路径：Pod 是最小调度单位 → 永远不要手搓长期 Pod，用 **Deployment** → Service 给稳定 DNS → 对外用 Ingress 或 Gateway API → 运行时是 **containerd**，不是 Docker Engine。

镜像怎么打，只看 [Docker](../docker/)。这篇只讲「一堆容器怎么被声明出来」。单机少运维时用 [k3s](../k3s/)，YAML 相同。

## 入门

读[时间线](./01-version-timeline.md) 时只要会一件事：集群吃的是 OCI 镜像，节点上跑容器的是 containerd。Docker 在这里只负责事先把镜像打好。

看你连上的集群是哪一条 minor：

```bash
kubectl version
```

Server 落在 1.34、1.35 或 1.36，就在 2026-08 的维护窗口里。YAML 的 `apiVersion` 以这个 Server 为准。

## 初级

读[对象模型](./02-concepts.md) 时，每天会用的是「提交想要的状态」和「看有没有达到」。

把清单交给集群：

```bash
kubectl apply -f deploy.yaml
```

集群记下 Deployment 想要的副本数，控制器负责把现状掰过去。

看页面那一组 Pod 在不在：

```bash
kubectl get pods -l app=web
```

`Running` 只说明进程起来了，流量能不能进来还要看 Service。

看某一次启动失败打了什么：

```bash
kubectl logs deploy/web
```

镜像名写错、端口和 `PORT` 对不上，都会先出现在这里。

最常见的一个错：手写一个长期 Pod，或者把 2019 年的 `extensions/v1beta1` 贴进 1.36。长期运行的前端用 `apps/v1` 的 Deployment。

## 中级

读[工作负载与流量](./03-workloads-and-network.md) 时，只要会把一份静态镜像收成「副本 + 稳定地址」。镜像用不可变 tag，不要用 `:latest`。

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

`kubectl apply` 之后，集群里有一个名为 `web` 的 Deployment。什么时候用：镜像已经在仓库里，要它一直跑着。什么时候别用：本机改组件。开发继续 Vite，不要把 `vite dev` 放进集群。对外的域名和 TLS 是下一层的 Ingress，k3s 默认入口是 Traefik。

## 高级

读[本仓库](./04-this-repo.md) 时再补对外入口和权限。清单还没进仓库，现在用不上也没关系。

本仓库已有的是镜像：单应用看根 `Dockerfile`，整站看 `Dockerfile.cvm`。上集群时最少再加 Service、Ingress（或 Gateway）、私有仓的 `imagePullSecrets`。节点不必装 Docker。Mac 上练 API，用 [k3s](../k3s/) 的 Linux 虚机或 k3d，不要直接装上游 kubeadm。

```bash
kubectl config current-context
```

确认 kubectl 指着你想练的那一个集群，再 `apply`。管理员 kubeconfig 不要打进前端镜像。

## 看完你应该能

- 说出 Kubernetes 管的是一堆容器，镜像仍然用 Docker 打
- 用 `kubectl version` 对上 1.34 / 1.35 / 1.36
- 用 `kubectl apply` 提交 Deployment，而不是手写长期 Pod
- 用 `kubectl get pods` 和 `kubectl logs` 看静态页有没有起来
- 按上表决定下一篇是时间线、对象、流量，还是本仓库
