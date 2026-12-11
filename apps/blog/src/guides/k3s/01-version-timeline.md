# 1. k3s 版本时间线

k3s **不维护一套独立的编排 API**。每个 k3s 发行版绑定一个 **上游 Kubernetes patch**，再打自有补丁（containerd、Traefik、etcd 等）。

## 项目节点

| 时间 | 事件 |
| --- | --- |
| **2019-02** | Rancher 发布 k3s：单二进制、ARM 友好、边缘场景 |
| 之后 | 每个上游 minor 对应 k3s 的 `release-1.xx` 分支 |
| 2020+ | Rancher 并入 SUSE；k3s 仍开源（Apache 2.0） |
| 并行产品 | **RKE2**：同门、更偏合规/加固，组件比 k3s 重 |

## 版本号怎么读

`v1.34.10+k3s1` 从左到右是：固定前缀 `v`，上游 minor（与 kubernetes 1.34 同源），上游 patch，最后是 k3s 自己的发行序号。同一个 k8s patch 可以再出 `+k3s1`、`+k3s2`。

升级 k3s ≈ 升级 **绑定的那一版 kube-apiserver**。跳 minor 的规则与上游一样：**一次一个 minor**（1.34 → 1.35 → 1.36）。

## 2026-08 附近的发行线（会变，以 GitHub Releases 为准）

| k3s tag 例 | 上游 | 备注 |
| --- | --- | --- |
| `v1.36.x+k3s1` | 1.36 | 最新 minor |
| `v1.35.x+k3s1` | 1.35 | 维护中 |
| `v1.34.10+k3s1` | 1.34 | 仍常见；注意 Traefik chart 大版本可能破坏 Ingress 注解 |
| `v1.33.13+k3s2` | 1.33 | 上游已 **EOL（2026-06）**，不要新开集群 |

当前（2026-08）发行为例：`v1.36.3+k3s1`、`v1.35.7+k3s1`、`v1.34.10+k3s1`。嵌入组件随 tag 变。`v1.34.10+k3s1` 当时大致是：containerd **2.2.x**、etcd **3.6.x**、Traefik **3.7.x**、Flannel、CoreDNS、metrics-server、Kine。以该 tag 的 *Embedded Component Versions* 表为准。

## 和「装 Docker Desktop 自带 k8s」的差别

| | k3s | Desktop / kind |
| --- | --- | --- |
| 目标 | 真服务器、边缘、CI 里的小集群 | 笔记本点一下 |
| 运行时 | 自带 containerd | 各不相同 |
| 默认 Ingress | **Traefik** | 经常要自己装 |
| 默认存储 | local-path | kind 有 hostpath；Desktop 看发行 |

k3d 是「用 Docker 容器跑 k3s 节点」，方便在 Mac 上练，生产仍建议 Linux 主机上的 k3s。

表用来选 minor、读 `+k3sN`。下面说这些版本号怎么用。Kubernetes 对象本身见 [上游时间线](../kubernetes/01-version-timeline.md)。

## 入门

版本号解决的是：这台 k3s 和哪一版 Kubernetes 是同一套 API。它从 **2019-02** 就是单二进制的轻量发行版，不是另一套编排语法。

看已经装上的版本：

```bash
k3s --version
```

输出里带着 `v1.36.3+k3s1` 这种字符串时，`1.36.3` 去对 [k8s 支持窗口](../kubernetes/01-version-timeline.md)，`+k3s1` 只表示 k3s 在这个补丁上的第 1 次发行。

## 初级

选通道和核对节点，是装完之后每天会看的两件事。

指定和上游 1.36 对齐的安装通道：

```bash
curl -sfL https://get.k3s.io | INSTALL_K3S_CHANNEL=v1.36 sh -
```

装好的是该通道上的当前 k3s 发行，版本号仍是 `v1.36.*+k3sN`。

看节点是否 Ready：

```bash
k3s kubectl get nodes
```

Ready 之后，Deployment 的写法和上游 1.36 相同。

看发行版自己带的运行时，而不是再装 Docker：

```bash
k3s kubectl get nodes -o wide
```

CONTAINER-RUNTIME 一列是 containerd。`v1.34.10+k3s1` 那条线里，嵌入的 containerd 大约是 2.2.x。

最常见的一个错：把 `+k3s1` 当成必须改 YAML 的标志，或拿 `v1.33.13+k3s2` 新开集群。1.33 上游已在 **2026-06** EOL。

## 中级

要交付一个能跑的小集群，选定还在维护的 minor，一次只升一个。

```bash
curl -sfL https://get.k3s.io | INSTALL_K3S_CHANNEL=v1.35 sh -
k3s kubectl get nodes
```

什么时候用 `v1.36`：要最新 minor，并接受配套的 Traefik 版本。什么时候用 `v1.35` 或 `v1.34.10+k3s1`：现有集群停在那条线，或你依赖的 Ingress 注解还没跟着 Traefik 3.7.x 改。什么时候别用：`v1.33.13+k3s2` 做新环境。从 1.34 到 1.36 要经过 1.35。Mac 上不要跑这段安装脚本，改用 k3d；k3d 生产仍换 Linux 上的 k3s。

## 高级

升级之后若 Ingress 注解失效，再查该 tag 的 Breaking。现在还没写 Ingress 的话，用不上也没关系。

先看清自己停在哪个 tag：

```bash
k3s --version
```

`v1.34.10+k3s1` 附近，Traefik chart 大版本可能改 Ingress provider 的名字，例如某次把 `kubernetesIngressNginx` 改成 `kubernetesIngressNGINX`。升级前读 **该 k3s tag 的 Breaking**，不要只看上游 Kubernetes 的 changelog。嵌入的 etcd 大版本（如 3.5 → 3.6）也以那次 release note 为准。默认单节点用的是 SQLite，这项多半还碰不到。

RKE2 是同门、更偏加固的另一条产品。本仓库这种静态页，先停在 k3s 即可。

## 看完你应该能

- 把 `v1.36.3+k3s1`、`v1.35.7+k3s1`、`v1.34.10+k3s1` 读成上游版本加发行序号
- 用 `k3s --version` 和 `kubectl get nodes` 核对当前集群
- 避开已 EOL 的 `v1.33.13+k3s2` 来新开集群
- 升级时一次只走一个 minor，并知道要看该 tag 的 Breaking
- 说明 k3d 是在 Docker 里练 k3s，和生产 Linux 上的 k3s 不是同一步
