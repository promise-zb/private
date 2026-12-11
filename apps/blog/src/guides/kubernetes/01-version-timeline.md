# 1. Kubernetes 版本时间线

项目 2014 年由 Google 开源，**1.0 在 2015-07**。之后约每四个月一个 minor。API 按 **组/版本** 独立弃用，这是踩坑第一来源。

## 上游 minor（够用的节点）

| 版本 | 时间 | 一句话 |
| --- | --- | --- |
| **1.0** | 2015-07 | 生产承诺；ReplicationController + Service |
| 1.2 | 2016 | **Deployment** 进入主线（当时还在 extensions） |
| **1.9** | 2018 | `apps/v1` 稳定（Deployment / DaemonSet / StatefulSet / ReplicaSet） |
| **1.16** | 2019 | **去掉** `extensions/v1beta1` 的 Deployment 等；旧 YAML 直接废 |
| **1.19** | 2020 | Ingress `networking.k8s.io/v1` |
| **1.20** | 2020 | **dockershim 弃用** |
| **1.22** | 2021 | **去掉** Ingress `v1beta1` / `extensions/v1beta1` |
| **1.24** | 2022-05 | **kubelet 移除 dockershim**；必须 CRI（containerd / CRI-O 等） |
| **1.25** | 2022 | 去掉 PodSecurityPolicy；**Pod Security Admission** 稳定 |
| 1.26 | 2023 | HPA 走 `autoscaling/v2` |
| 1.28–1.29 | 2023–2024 | 原生 sidecar（init + `restartPolicy: Always`）从 alpha/beta 走起 |
| **1.33** | 2025-04 | sidecar 容器 **GA**（以发行说明为准） |
| **1.34** | 2025-08 | 本稿时仍在维护窗口内（active 于 2026-08-27 截止） |
| **1.35** | 2025-12 | 维护中 |
| **1.36** | 2026-04 | **最新 minor**（2026-08 补丁如 1.36.4） |

1.33 已于 **2026-06-28 EOL**。选发行版时看云厂商/k3s 跟到哪条线，不要只看「最新 tag」。

## 运行时：Docker 在集群里的位置

kubelet 通过 CRI 调用 containerd 或 CRI-O，再由 OCI 运行时 `runc` 拉起容器进程。Docker 打出来的 OCI 镜像仍然能跑。

**1.20** 弃用、**1.24** 删除的是 kubelet 里的 **dockershim**（把 Docker Engine 假装成 CRI 的那层胶水），不是「不能用 Docker 打镜像」。节点上继续装 Docker Engine 也可以，但要通过 **cri-dockerd** 或干脆改 containerd——k3s 默认就是 containerd。

## API 弃用对照（写 YAML 必看）

| 资源 | 现在写 | 不要再写 | 去掉的版本 |
| --- | --- | --- | --- |
| Deployment 等 | `apps/v1`（**≥1.9**） | `extensions/v1beta1`、`apps/v1beta*` | **1.16** |
| Ingress | `networking.k8s.io/v1`（**≥1.19**） | `v1beta1` | **1.22** |
| CronJob | `batch/v1` | `batch/v1beta1` | **1.25** |
| PDB | `policy/v1` | `policy/v1beta1` | **1.25** |
| HPA | `autoscaling/v2` | `v2beta2` | **1.26** |

`kubectl api-versions` 看当前集群还 serve 什么。新集群对旧 `apiVersion` 的报错是 `no matches for kind`，改组名而不是改镜像。

## 支持策略

最近 **3 个 minor** 收补丁。升级一次跳不超过 **1 个 minor**（1.34 → 1.35 → 1.36，不要 1.34 直接 1.36）。发行版（EKS/GKE/AKS/k3s）会再滞后或多打补丁，以发行版说明为准。大约每年 3 个 minor，每个 minor 补丁支持约 14 个月。

表用来对 `apiVersion` 和「节点还要不要装 Docker」。下面说写前端清单时怎么用。

## 入门

版本号解决的是：这份 YAML 在你的集群上还认不认。当前（2026-08）同时维护 **1.36 / 1.35 / 1.34**。1.33 已在 **2026-06-28** 结束支持。

先看 Server，而不是你电脑上 kubectl 客户端的版本：

```bash
kubectl version
```

Server 是 1.36.4 这类补丁号时，写 `apps/v1` 和 `networking.k8s.io/v1`。镜像仍由 Docker 打，节点用 containerd 跑。

## 初级

写一份前端 Deployment 时，对照弃用表选组名。每天会碰到的是下面三种。

无状态页面用 2018 年就稳定的组：

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
```

这是 **≥1.9** 的写法。`extensions/v1beta1` 在 **1.16（2019）** 去掉了。

对外 HTTP 用：

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: web
```

**≥1.19** 才有这个稳定组，**1.22（2021）** 起不再 serve `v1beta1`。

确认集群还提供哪些组：

```bash
kubectl api-versions
```

列表里有 `apps/v1` 才能 `apply` 上面的 Deployment。

看节点用的是不是容器运行时、而不是 Docker Engine：

```bash
kubectl get nodes -o wide
```

CONTAINER-RUNTIME 一列常见 `containerd`。**1.24（2022-05）** 之后这是预期情况。

最常见的一个错：报错 `no matches for kind` 时去改镜像 tag。要改的是 `apiVersion` 那一行。

## 中级

要交付能跑的服务，YAML 停在「现在写」那一列，升级路径一次只走一个 minor。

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

什么时候用：集群 Server 在 1.34 到 1.36，前端镜像已经推上仓库。什么时候别用：手头只有 2019 年的示例，里面是 `extensions/v1beta1` 或 Ingress `v1beta1`。先改组名再 `apply`。从 1.34 升到 1.36 要经过 1.35，不要跳。

## 高级

定时任务、自动扩容、sidecar 是后面才用的 API。静态页面现在用不上也没关系。

定时任务用 **1.25** 之后只剩的稳定组（`batch/v1` 自 **≥1.21** 稳定）：

```yaml
apiVersion: batch/v1
kind: CronJob
metadata:
  name: rebuild-hint
spec:
  schedule: "0 4 * * *"
```

上面只标了组名和日程，没有 `jobTemplate`，不要直接 apply。水平扩容写 `autoscaling/v2`（**1.26** 去掉 `v2beta2`）。原生 sidecar 在 **1.28–1.29** 推进，**1.33（2025-04）** GA。前端 nginx 一个容器就够，不必配 sidecar。PodSecurityPolicy 已在 **1.25** 去掉，替代品是 Pod Security Admission。

## 看完你应该能

- 用 `kubectl version` 读出 Server 是 1.34、1.35 还是 1.36
- 把 Deployment 写成 `apps/v1`，把 Ingress 写成 `networking.k8s.io/v1`
- 遇到 `no matches for kind` 时改 API 组，而不是改镜像
- 说明 **1.24** 去掉的是 dockershim，Docker 打的镜像仍然能跑
- 升级时从 1.34 到 1.35 再到 1.36，一次一个 minor
