# 2. 相对上游精简了什么

k3s 通过 **CNCF 认证**，`kubectl`、Deployment、Service、CRD 与上游一致。精简的是 **发行方式** 和 **默认插件**，不是删掉 Pod 模型。

写前端时可以把它当成：一台 Linux 上已经装好的 Kubernetes。镜像仍由 Docker 打。对象怎么写见 [Kubernetes](../kubernetes/)，这里只对照「默认替你选了什么」。

## 入门

上游用 kubeadm 时，apiserver、scheduler、controller-manager、etcd、kubelet、kube-proxy 是多个进程，再加上一串静态 Pod。k3s 把控制面捆进一个 server 进程；agent 跑 kubelet 和容器运行时。安装脚本再拉镜像，跑 Flannel、CoreDNS、Traefik、metrics-server、local-path-provisioner。

所以最小的「它是不是活着」，就是看节点：

```bash
k3s kubectl get nodes
```

一个 `Ready` 节点表示控制面和 kubelet 已经在本机。你没有单独安装 etcd，也没有单独安装 Docker Engine。默认容器运行时是 k3s 自带的 containerd。

一台机器跑完安装脚本，角色是 **server**：API 在这台机器上，Pod 也可以调度到这台机器。再加机器时用 **agent**，agent 只有 kubelet 和运行时，不复制一份控制面。前端页面的 Pod 放在哪一台都可以，只要镜像拉得到。

## 初级

每天会确认的是：默认插件在不在、入口是谁、数据存在哪。先看整张对照，再敲下面几条。

| 能力 | 上游常见做法 | k3s 默认 |
| --- | --- | --- |
| 数据存储 | etcd 集群 | **SQLite**（经 **Kine**）；`--cluster-init` 多节点才用嵌入 etcd |
| 容器运行时 | 自装 containerd / CRI-O | **自带 containerd**（不是 Docker Engine） |
| CNI | 自选 Calico/Cilium… | **Flannel** |
| 集群 DNS | 自装 CoreDNS | 自带 CoreDNS |
| Ingress | 自装 | **Traefik** |
| 动态存储 | 云 CSI | **local-path-provisioner**（节点本地目录） |
| Helm | 集群外 `helm` CLI | **helm-controller**：可 apply `HelmChart` CRD |
| 云控制器 | CCM | 默认无云厂商 CCM |

这些名字对写页面的人可以收成四句。Flannel 给 Pod 分网段，你不用选网卡。CoreDNS 让 Service 的名字能被解析，所以集群里访问 `http://web` 不用写 IP。Traefik 读 Ingress，把域名转到 Service；k3s 默认入口就是它。local-path 在节点磁盘上建目录，静态页先别用。metrics-server 只是给 `kubectl top` 看用量，没有它页面照样能开。

单节点的数据在 k3s 自己的目录里，Kine 把它翻译成上游那套 API。你写的 YAML 和写给 etcd 集群的一样，只是没有 etcd 要管。`--cluster-init` 才会换成嵌入的 etcd，那是多 server 的事。

`kubectl get pods -A` 里，名字大致会落在 `kube-system`。coredns 是集群 DNS，traefik 是入口，local-path-provisioner 是本地磁盘，metrics-server 是用量。看到它们是 `Running`，默认插件就齐了。你自己的前端 Pod 以后会出现在 `default`，不要在系统命名空间里找页面。

看这些插件有没有起来：

```bash
k3s kubectl get pods -n kube-system
```

CoreDNS 负责集群内域名。Traefik 负责进站 HTTP。local-path 负责以后真的要磁盘时，在节点本地建目录。

确认运行时不是 Docker Engine：

```bash
k3s kubectl get nodes -o wide
```

CONTAINER-RUNTIME 为 containerd，就和 **k8s ≥1.24** 去掉 dockershim 的方向一致。本仓库 `docker build` 的 nginx 镜像可以直接给这个运行时用。

不要默认入口时，安装时关掉它：

```bash
curl -sfL https://get.k3s.io | INSTALL_K3S_EXEC="--disable traefik" sh -
```

关掉之后要自己装 ingress-nginx 或其他控制器。ServiceLB 可以用 `--disable servicelb` 拆掉。

最常见的一个错：装了两台 k3s，就以为控制面已经高可用。SQLite **不是** 高可用控制面。多 server 要嵌入 etcd（`--cluster-init`）或外置数据库。Kine 也可以对着 MySQL / Postgres。生产多节点先读官方 HA 文档。

和上游比，你少装的是这些进程的安装步骤，不是少了对象。Deployment 仍然是 `apps/v1`，Ingress 仍然是 `networking.k8s.io/v1`。k3s 自带的 `k3s kubectl` 只是包装，系统里的 `kubectl` 连上同一份 kubeconfig 也能用。CNCF 认证的意思是：这套 API 和上游同一张考卷，不是 Rancher 另写的一种 YAML。

节点上的 containerd 直接拉 OCI 镜像。本仓库在开发机上用 Docker 构建，推到仓库后，k3s 不用安装 Docker Engine 也能运行。镜像里的 nginx 听 `PORT`，和这份发行版无关，那是镜像启动脚本的事。

## 中级

交付静态页时，用默认的 Traefik 和 containerd，不要先换 CNI、也不要先上 PVC。Deployment 的写法与上游相同，入口标明 class。

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata: { name: web }
spec:
  ingressClassName: traefik
  rules:
    - host: app.example.com
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: web
                port: { number: 80 }
```

`kubectl apply` 之后，Traefik 会看到这份 Ingress。Host 要解析到节点 IP；在 k3d 里则要额外把 80/443 映射出来。什么时候用这份默认组合：单机或边缘，一个 nginx 镜像，HTTP 进 Traefik。什么时候别用：你已经 `--disable traefik`，class 仍写 `traefik` 不会有人接流量；或者页面要持久化上传文件，local-path 只是节点本地目录，换机器数据不跟着走。静态站点通常不要 PVC。

k3s 还有一个 ServiceLB：Service 写成 `LoadBalancer` 时，它在节点上开口，笔记本和单机不用先买云负载均衡。真上了云、已经有负载均衡，就用 `--disable servicelb`，避免两层抢同一件事。私有镜像不要去改 Docker 的配置，k3s 读的是 containerd 的 `registries.yaml`。

YAML 可以搬走。在 k3s 上 apply 通过的 Deployment，换到 EKS 时通常改三样：IngressClass、StorageClass、镜像仓库地址。Pod、副本、Service 的 selector 不用因为换了发行版而重写。

刻意没带上的，还有上游一部分 in-tree 云存储和云负载均衡（改走 CSI 和外部 CCM），以及完整发行版里很少用的 addon。默认没有 dockershim。这些都不影响「把 OCI 镜像跑成 Pod」。

## 高级

多节点、换入口、用 HelmChart 装集群组件，都是单机页面跑通之后的事。现在用不上也没关系。

多 server 时先显式要嵌入 etcd，而不是再装一台就指望主备：

```bash
curl -sfL https://get.k3s.io | INSTALL_K3S_EXEC="--cluster-init" sh -
```

这条让第一台 server 使用嵌入 etcd。其余机器怎么加入，以官方 HA 文档为准。单节点开发、边缘盒子继续默认 SQLite，重启也简单。嵌入组件的版本随 tag 变。`v1.34.10+k3s1` 当时大致是 containerd **2.2.x**、etcd **3.6.x**、Traefik **3.7.x**，外加 Flannel、CoreDNS、metrics-server、Kine。以该 tag 的 *Embedded Component Versions* 为准，不要凭印象升 Traefik。

确认默认入口还在不在：

```bash
kubectl get ingressclass
```

默认安装能看到名为 `traefik` 的 class。列表是空的，说明装的时候加过 `--disable traefik`，Ingress 要改 class，或改回带 Traefik 的安装。

k3s 能 apply `HelmChart` 这种 CRD，由 helm-controller 去装。适合 Traefik 这类集群组件。应用本身用普通 YAML 或集群外的 Helm CLI 即可，不必强行走 helm-controller。现在只有一个静态页时，HelmChart 用不上也没关系。

和旁边几种发行版怎么选：

| 发行版 | 一句话 |
| --- | --- |
| **k3s** | 轻、单二进制、边缘/单机首选 |
| **RKE2** | 同门，默认更偏 CIS/加固 |
| kubeadm / 云托管 | 标准上游或厂商控制面；插件自己选 |
| microk8s | Canonical，snap 包 |
| minikube / kind | 本机学习；kind 用 Docker 套上游节点 |

本仓库的静态镜像先放 k3s。要合规加固再看 RKE2。只在笔记本里点一下，用 k3d、kind 或 Desktop，那是练习，不是这张默认组件表。

## 看完你应该能

- 说出 k3s 的 API 和上游相同，省掉的是安装和默认插件
- 用 `kubectl get pods -n kube-system` 指出 Traefik、CoreDNS、local-path
- 解释单节点默认是 Kine + SQLite，两台机器不会自动变成高可用
- 写一份 `ingressClassName: traefik` 的 Ingress，并知道 class 必须和有没有 `--disable traefik` 一致
- 判断静态前端用不上 local-path PVC，也用不着在节点上再装 Docker
