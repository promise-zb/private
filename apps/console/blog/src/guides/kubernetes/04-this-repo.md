# 4. 和本仓库

本 monorepo **不包含** Deployment/Service YAML，也没有 Helm chart。线上前端走 Cloudflare Workers 和 GitHub Pages，产物是 `dist/`。

开发仍是本机 Node + Vite。集群侧的清单还没写进仓库。

## 入门

上集群之前，先确认本仓库现在交出的是静态资源，不是镜像，也不是 YAML。

```bash
pnpm run build
pnpm run postbuild
```

qiankun 生产路径是 `/main/`、`/login/` 等。概念见 [Docker · 本仓库](../docker/04-this-repo.md)。

## 初级

镜像要进集群，每天就核对这几件事实。清单可以先写在仓库外练习。

本机确认 Turbo 能编过：

```bash
pnpm exec turbo run build --filter=main
```

开发继续本机。不要为了在集群里看热更新，把 `vite dev` 写进 Pod。

仓库里没有 Deployment 文件，不要假设某条 `deploy.yaml` 已经写好。

## 中级

真要交付到集群，在镜像仓库和一份短 Deployment 之间把链路接上。本仓库还没提交这份 YAML，下面是你以后要补的形状。

```yaml
apiVersion: apps/v1
kind: Deployment
metadata: { name: web }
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
          image: registry.example.com/private-site:abc1234
          env: [{ name: PORT, value: "80" }]
```

什么时候用：镜像已经推上去，tag 是 git sha，集群 Server 认 `apps/v1`。什么时候别用：还在改组件。上 k8s 时最少还有：Service（ClusterIP）、Ingress 或 Gateway（Host / TLS）、私有仓的 `imagePullSecrets`。写法见 [工作负载与流量](./03-workloads-and-network.md)。

## 高级

副本、入口、节点上装什么，都是清单落地之后的事。现在用不上也没关系。

两份副本只改一个字段：

```yaml
spec:
  replicas: 2
```

挂了会再起一份。静态页没有本地状态，可以这样加。不要给它挂 PVC。

节点运行时：

```bash
kubectl get nodes -o wide
```

CONTAINER-RUNTIME 是 containerd 就够。**≥1.24** 不必把 Docker Engine 或 dockershim 当前置。也不要在前端镜像里再装 Docker 或 kubectl。

本机想练这套 API：Mac 上不要直接装上游 kubeadm。

| 工具 | 特点 |
| --- | --- |
| **k3s** 在 Linux 虚机 / 云主机 | 最接近「一台服务器上的真集群」 |
| **k3d** | 在 Docker 里跑 k3s 节点 |
| **kind** | 在 Docker 里跑上游 kubeadm 风格节点 |
| Docker Desktop / Rancher Desktop | 勾选 Kubernetes，版本往往落后上游一轮 |

学习清单的 `apiVersion` 以你 `kubectl version` 的 Server 为准。下一步若只想单节点少运维：读 [k3s](../k3s/)。k3s 的 YAML 和这里完全一样，默认入口是 Traefik。

## 看完你应该能

- 指出本仓库线上走 Workers 和 Pages，还没有 Deployment / Service / Helm chart
- 写出带不可变 tag 和 `PORT` 的一份 `apps/v1` Deployment
- 选定练习环境（k3s、k3d 或 kind），并确认节点用 containerd
