# 3. 安装与日常

k3s **只支持 Linux**。本机是 macOS 时：开 Linux 虚机、云主机，或用 **k3d**（Docker 里套 k3s）。装好之后，工作负载的 YAML 与 [Kubernetes](../kubernetes/) 相同。默认入口是 Traefik，运行时是 containerd。

## 入门

安装解决的是：一台 Linux 上要有 kube-apiserver，而不必自己摆一串上游进程。

单节点：

```bash
curl -sfL https://get.k3s.io | sh -
```

脚本结束并出现节点 `Ready` 后，集群 API 已经在本机的 6443。默认通道会装当前推荐的发行；要跟上游 1.36，把通道写成 `INSTALL_K3S_CHANNEL=v1.36`。

## 初级

每天会用的是 kubeconfig、看 Pod、加一台工作节点。先让本机 kubectl 能对话。

kubeconfig 在 `/etc/rancher/k3s/k3s.yaml`，默认 root 可读。复制到自己的家目录或导出变量：

```bash
sudo cp /etc/rancher/k3s/k3s.yaml ~/.kube/config
sudo chown "$USER" ~/.kube/config
```

也可以不复制，直接 `k3s kubectl get nodes`。系统里若已有 `kubectl`，配好 `KUBECONFIG` 后同样能用。

看默认插件：

```bash
sudo k3s kubectl get pods -A
```

能看到 CoreDNS、Traefik、local-path 等。页面的 Deployment 还没有，这是正常的。

工作节点加入（token 在 server 的 `/var/lib/rancher/k3s/server/node-token`）：

```bash
curl -sfL https://get.k3s.io | K3S_URL=https://<server-ip>:6443 K3S_TOKEN=<token> sh -
```

这条装的是 agent：kubelet + 容器运行时，不复制一份控制面。

最常见的一个错：在 macOS 上直接跑 `get.k3s.io`。脚本只支持 Linux。Mac 用下一节的 k3d，或找一台 Linux 虚机。

常用安装参数先认这几行，用到再加：

| 需求 | 做法 |
| --- | --- |
| 不要默认 Traefik | `INSTALL_K3S_EXEC="--disable traefik"` |
| 不要 ServiceLB | `--disable servicelb` |
| 多网卡指定 IP | `--node-ip` / `--advertise-address` |
| 私有镜像仓库 | `registries.yaml`（k3s 文档 mirrors / configs） |
| 写 kubeconfig 给非 root | 改文件权限或复制后 `chown` |

升级：再跑一次安装脚本（同一 channel）或用包管理器。不要跳 minor。etcd 大版本（如 3.5 → 3.6）以该次 k3s release note 为准。

## 中级

本机是 Mac、又要练 API 时，用 k3d：Docker 里跑 k3s 节点。先有 Docker Engine（Desktop / Colima / OrbStack）。

```bash
k3d cluster create dev --agents 1
kubectl get nodes
```

得到的仍是 k3s API。什么时候用：笔记本上试 Deployment 和 Ingress。什么时候别用：预发或生产。生产放 Linux 主机上的 k3s。k3d 的端口映射要额外 `--port`，把容器里的 80/443 送到你的电脑；不映射的话，Ingress 在集群内有对象，浏览器仍然打不开。删掉练习集群：`k3d cluster delete dev`。

Linux 上要把静态 nginx 镜像跑起来，命令和上游一样：

```bash
kubectl create deployment web --image=registry.example.com/private-main:abc1234
kubectl expose deployment web --port=80
kubectl apply -f ingress.yaml
```

`ingress.yaml` 的 IngressClass 用 `traefik`，除非安装时 `--disable traefik` 换过。Traefik 通常会 watch Ingress。Host 指向节点 IP，或 k3d 映射出来的 localhost。镜像名换成你推上去的仓库地址；本仓库没有这份 YAML，文件要自己写，写法见 [Kubernetes · 工作负载](../kubernetes/03-workloads-and-network.md)。

## 高级

拉镜像失败、Pod 一直 Pending、升级 Traefik 之后注解失效，才需要下面这些。页面已经能开的话，现在用不上也没关系。

看控制面日志，而不是到节点上找 Docker 守护进程：

```bash
sudo journalctl -u k3s -f
```

agent 则是 `sudo journalctl -u k3s-agent -f`。镜像拉不下来：看 containerd、`registries.yaml`、节点能不能访问仓库。Pod `Pending`：看 PVC（local-path 要节点磁盘）和资源 request。静态前端一般不要建 PVC。

TLS 用 cert-manager，或 Traefik 自己的证书 CRD。HelmChart CRD 适合装集群组件；应用发布用普通 YAML 或 Helm CLI，不必强行走 helm-controller。

Traefik Helm chart 大版本升级可能改 Ingress provider 的名字（例如某次 1.34 线把 `kubernetesIngressNginx` 改成 `kubernetesIngressNGINX`）。升级前读该 k3s tag 的 Breaking。

要拆掉这台机器上的 k3s，用官方脚本 `/usr/local/bin/k3s-uninstall.sh`（agent 有对应的 uninstall）。脚本会删数据目录，先备份。

## 看完你应该能

- 在 Linux 上用 `get.k3s.io` 装起单节点，并用 `k3s kubectl get nodes` 看到 Ready
- 把 `/etc/rancher/k3s/k3s.yaml` 复制成自己的 kubeconfig
- 用 node-token 把 agent 加进同一集群
- 在 Mac 上改用 `k3d cluster create dev`，并知道 80/443 要单独映射
- 用 `traefik` 这份 IngressClass 暴露一个已经推上去的前端镜像
