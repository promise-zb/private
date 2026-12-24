# 1. Kubernetes 版本时间线

项目 2014 年由 Google 开源，**1.0 在 2015-07**。之后约每四个月一个 minor。API 按 **组/版本** 独立弃用，这是踩坑第一来源。

对象怎么写见 [对象模型](./02-concepts.md)。这份表只回答「这个 `apiVersion` 在你的 Server 上还认不认」。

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

## 入门

版本号解决的是：这份 YAML 在你的集群上还认不认。

### 看 Server 的版本行

客户端版本只说明你电脑上的 kubectl。集群能力看 Server。

```bash
kubectl version
```

Server 是 1.36.4 这类补丁号时，写 `apps/v1` 和 `networking.k8s.io/v1`。当前（2026-08）同时维护 **1.36 / 1.35 / 1.34**。1.33 已在 **2026-06-28** 结束支持。

### 1.0 就已经有 Service

**1.0（2015-07）** 的承诺里有复制控制器和 Service。Deployment 是后来才稳定的。

```yaml
apiVersion: v1
kind: Service
metadata:
  name: web
```

Service 的组一直是 `v1`。Deployment 则要写 `apps/v1`，那是 **≥1.9** 的事。

### 镜像仍然用 Docker 打

**1.24（2022-05）** 去掉的是 dockershim。OCI 镜像的格式没变。

```bash
docker build -f configs/docker/Dockerfile --build-arg APP=main -t private-main:dev .
```

节点用 containerd 跑这份镜像。构建留在装了 Engine 的机器上，细节见 [Docker](../docker/)。k3s 的 tag 把上游补丁写在前面，读法见 [k3s 时间线](../k3s/01-version-timeline.md)。

## 初级

写一份前端 Deployment 时，对照弃用表选组名。

### 无状态页面用 apps/v1

Deployment、ReplicaSet、DaemonSet、StatefulSet 都在这个稳定组里。

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
```

`extensions/v1beta1` 在 **1.16（2019）** 去掉了。把旧博客里的头两行换成上面这两行，再核对 `spec`。

### 对外 HTTP 用 networking.k8s.io/v1

Ingress 的稳定组从 **≥1.19** 开始，**1.22（2021）** 起不再 serve `v1beta1`。

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: web
```

旧字段 `serviceName` 现在写成 `service.name`，`pathType` 必填。片段见 [工作负载与流量](./03-workloads-and-network.md)。

### 集群还提供哪些组可以列出来

`api-versions` 打印的是这个 Server 正在 serve 的组，不是你电脑上记住的教程。

```bash
kubectl api-versions
```

列表里有 `apps/v1` 才能 `apply` Deployment。没有 `networking.k8s.io/v1` 时，先升级集群或换一份 Ingress 写法，改镜像没有用。

### 节点运行时看 wide 输出

CONTAINER-RUNTIME 写的是 kubelet 正在用的 CRI，不是你笔记本上的 Docker Desktop。

```bash
kubectl get nodes -o wide
```

常见值是 `containerd`。**1.24** 之后这是预期情况。k3s 自带 containerd，不必为了跑前端再装 Docker Engine。

### 报错先改 apiVersion

`no matches for kind "Deployment"` 表示这个 Server 不认识你写的组。

```text
no matches for kind "Deployment" in version "extensions/v1beta1"
```

把版本改成 `apps/v1`。镜像标签、`PORT`、副本数都还没轮到。

### CronJob 和 HPA 也换过组

定时任务现在写 `batch/v1`（**1.25** 去掉 beta）。水平扩容写 `autoscaling/v2`（**1.26** 去掉 `v2beta2`）。

```yaml
apiVersion: batch/v1
kind: CronJob
metadata:
  name: rebuild-hint
```

静态页面用 Deployment 就够。上面只标了组名，完整的 `jobTemplate` 要按 `kubectl explain cronjob.spec` 补，不要拿半份去 apply。

## 中级

要交付能跑的服务，YAML 停在「现在写」那一列，升级路径一次只走一个 minor。

### 一份能对上 1.34 到 1.36 的 Deployment

selector 和模板标签用同一套，镜像用不可变 tag。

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

集群 Server 在 1.34 到 1.36、镜像已经在仓库里时，用这一份。手头只有 `extensions/v1beta1` 的示例时，先改组名再 `apply`。

### 升级从 1.34 到 1.35 再到 1.36

一次只跨一个 minor。控制面和节点的 kubelet 跟着同一条路径走。

```text
1.34 → 1.35 → 1.36
```

1.34 直接到 1.36 会跳过中间的 API 迁移。发行版按钮若一次只提供下一个 minor，按那个按钮走。1.33 已于 **2026-06-28** EOL，新集群用 1.34、1.35 或 1.36。

### Pod 安全换了实现

**1.25** 去掉 PodSecurityPolicy。替代品是 Pod Security Admission，用命名空间上的标签选择受限级别。

```yaml
apiVersion: v1
kind: Namespace
metadata:
  name: web
  labels:
    pod-security.kubernetes.io/enforce: baseline
```

静态 nginx 用默认用户时，先用 `baseline` 看它能不能起来。这是准入策略，不是镜像里的 `USER` 指令，两边要一起看。原生 sidecar 在 **1.33（2025-04）** GA，静态页一个 nginx 容器就够。

### 解释字段以集群为准

`kubectl explain` 读的是当前集群的 OpenAPI，比记住某一年的博客可靠。

```bash
kubectl explain deployment.spec.template.spec.containers
```

输出里的版本跟你的 Server 走。字段名和本文表冲突时，以 explain 为准，再回来对弃用表看它是不是旧组。

## 高级

定时任务、自动扩容、准入和运行时胶水，是版本表后半段在教的事。静态页面的日常清单用不到每一行，但读到旧 YAML 时要能对上号。

### PDB 用 policy/v1

PodDisruptionBudget 限制自愿中断时能同时拿走几份副本。**1.25** 起只剩 `policy/v1`。

```yaml
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: web
spec:
  minAvailable: 1
  selector:
    matchLabels: { app: web }
```

一份副本配 `minAvailable: 1` 时，自愿驱逐会等。静态页有两份以上再加这份预算更有意义。

### HPA 用 autoscaling/v2

水平扩容按 CPU 或其他指标改 Deployment 的副本数。**1.26** 去掉 `v2beta2`。

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: web
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: web
  minReplicas: 1
  maxReplicas: 3
```

还要有 metrics-server，指标才读得到。前端流量很平时，固定 `replicas` 更直接。

### dockershim 的替代是 CRI

**1.20** 弃用、**1.24** 删除之后，kubelet 只认 CRI。containerd 和 CRI-O 都是 CRI 实现。

```text
kubelet → containerd → runc → 容器进程
```

继续用 Docker Engine 当运行时时，中间要有 cri-dockerd。k3s 默认不走这条，它自带 containerd。Ingress 仍写 `networking.k8s.io/v1`；Gateway API 是另一套 CRD，1.0 GA 在 **2023-10**。同一条 minor 上的补丁（例如 1.36.4）不改变组名。

### 对照 k3s 的 tag 而不是只看上游

k3s 把上游补丁写进 tag。选 minor 时让它落在 1.34、1.35 或 1.36。

```text
v1.36.3+k3s1
v1.35.7+k3s1
v1.34.10+k3s1
```

`v1.33.13+k3s2` 对应的上游已经 EOL。新集群不用这一条。嵌入的 Traefik 大版本还可能改 Ingress 注解，那是 k3s 发行说明里的事。

## 看完你应该能

- 用 `kubectl version` 读出 Server 是 1.34、1.35 还是 1.36
- 把 Deployment 写成 `apps/v1`，把 Ingress 写成 `networking.k8s.io/v1`
- 遇到 `no matches for kind` 时改 API 组，而不是改镜像
- 说明 **1.24** 去掉的是 dockershim，Docker 打的镜像仍然能跑
- 升级时从 1.34 到 1.35 再到 1.36，一次一个 minor
- 认出 CronJob、PDB、HPA 现在各自的组名
