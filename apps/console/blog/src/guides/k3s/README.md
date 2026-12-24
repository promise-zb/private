# k3s

**定位：** Rancher/SUSE 的 **轻量 Kubernetes 发行版**——Certified Kubernetes，API 与上游 **同一套**。差别在打包：一个二进制、默认 SQLite、自带 Traefik / Flannel / containerd。适合单机、边缘、开发；不是「另一种编排语法」。

官方：[docs.k3s.io](https://docs.k3s.io/) · 版本号跟上游：`v1.36.x+k3s1`

当前（2026-08）k3s 发行为例：`v1.36.3+k3s1`、`v1.35.7+k3s1`、`v1.34.10+k3s1`。选 minor 时对齐 [k8s 支持窗口](../kubernetes/01-version-timeline.md)。

## 怎么读

| 顺序 | 文档 | 版本基线 |
| --- | --- | --- |
| 1 | [版本时间线](./01-version-timeline.md) | 2019 → 跟 k8s **1.36** |
| 2 | [相对上游精简了什么](./02-what-and-why.md) | 组件对照 |
| 3 | [安装与日常](./03-install-and-ops.md) | Linux 安装；Mac 用 k3d |
| 4 | [和本仓库](./04-this-repo.md) | 先有镜像，再 apply YAML |

最短路径：k3s **就是** k8s → 默认 SQLite + Traefik + containerd → Mac 上用 **k3d** 或 Linux 虚机 → 工作负载 YAML 与 [Kubernetes 笔记](../kubernetes/) 相同。

镜像怎么打见 Docker 笔记。Deployment 怎么写见 [Kubernetes](../kubernetes/)。这里只讲「轻量发行版多了什么、少了什么」。

## 入门

读[时间线](./01-version-timeline.md) 时只要会读版本号。`v1.36.3+k3s1` 的 `1.36.3` 是上游 Kubernetes 补丁，`+k3s1` 是 k3s 自己的发行序号。API 没有第二套。

装好之后看节点（Linux 上用 k3s 自带的 kubectl）：

```bash
k3s kubectl get nodes
```

能看到一个 `Ready` 的节点，就说明这条轻量发行版已经在提供和上游一样的 API。

## 初级

读[精简了什么](./02-what-and-why.md) 时，只要会认出默认组件，不要再在节点上装一套 Docker Engine。

看系统命名空间里已经在跑的插件：

```bash
k3s kubectl get pods -A
```

能看到 CoreDNS、Traefik、local-path 这一类名字。入口默认是 Traefik，运行时是自带的 containerd。

控制面数据在单节点上默认是 SQLite（经 Kine），不是你要自己管的 etcd 集群。

最常见的一个错：以为 k3s 的 YAML 要另学。Deployment、Service 和 [Kubernetes 笔记](../kubernetes/) 相同，IngressClass 填 `traefik` 即可。

## 中级

读[安装与日常](./03-install-and-ops.md) 时，只要会在 Linux 上装一个单节点，或在 Mac 上用 k3d。本机是 macOS 时，安装脚本不能直接在 Mac 上跑。

Linux：

```bash
curl -sfL https://get.k3s.io | INSTALL_K3S_CHANNEL=v1.36 sh -
```

装的是和上游 1.36 对齐的通道。什么时候用：一台 Linux 上要一个真集群，少装插件。什么时候别用：你要的是云厂商托管控制面，或合规加固那条产品线（同门的 RKE2）。Mac 上练手用 `k3d cluster create dev`，生产仍放在 Linux 的 k3s 上。

## 高级

读[本仓库](./04-this-repo.md) 时再把镜像接进去。仓库里没有 k3s 安装脚本，也没有 HelmChart。现在只是看懂发行版的话，用不上也没关系。

单应用镜像仍是：

```bash
docker build -f configs/docker/Dockerfile --build-arg APP=main -t private-main:dev .
```

推上仓库之后，再 apply Deployment、Service、Ingress。整站用 `configs/docker/Dockerfile.cvm`。节点上不必再装 Docker。

## 看完你应该能

- 把 `v1.36.3+k3s1` 拆成上游补丁和 k3s 发行序号
- 说出默认是 SQLite、Traefik、containerd，API 与 Kubernetes 相同
- 在 Linux 上用 `v1.36` 通道安装，或在 Mac 上改用 k3d
- 用 `k3s kubectl get pods -A` 看到 Traefik 已经在
- 按上表去读时间线、组件对照、安装，或本仓库怎么接镜像
