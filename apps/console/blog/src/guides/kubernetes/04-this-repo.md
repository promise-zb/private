# 4. 和本仓库

本 monorepo **不包含** Deployment/Service YAML，也没有 Helm chart。和集群相关的只有：**能打出可调度的 OCI 镜像**。

开发仍是本机 Node + Vite。Docker 只做生产镜像。集群侧的清单还没写进仓库。

## 入门

上集群之前，本仓库已经能交出的是镜像，不是 YAML。单应用用 [`configs/docker/Dockerfile`](../../configs/docker/Dockerfile)，整站用 [`configs/docker/Dockerfile.cvm`](../../configs/docker/Dockerfile.cvm)（全量 `dist/`，和生产静态资源布局一致）。

先确认打的是哪一种：

```bash
docker build -f configs/docker/Dockerfile --build-arg APP=main -t private-main:dev .
```

这是单应用。`APP` 默认 `main`。qiankun 的 `/main/`、`/login/` 整站不要用这条，改 `-f configs/docker/Dockerfile.cvm`。概念见 [Docker · 本仓库](../docker/04-this-repo.md)。

## 初级

镜像要进集群，每天就核对这几件已经存在的事实。清单可以先写在仓库外练习。

运行时端口和构建是分开的。容器启动时读 `PORT`：

```bash
docker run --rm -e PORT=80 -p 8080:80 private-main:dev
```

同一机制用在 Pod 的 `env` 里。nginx 模板用 `envsubst` 写 `listen`，SPA 用 `try_files … /index.html`。

整站镜像：

```bash
docker build -f configs/docker/Dockerfile.cvm -t private-site:dev .
```

`configs/docker/Dockerfile.cvm` 跑 `pnpm run build` 和 `postbuild`，拷贝整棵 `dist`。腾讯云单机步骤见 [docs/tencent-cvm-docker.md](../../docs/tencent-cvm-docker.md)。

换一个子应用仍然用 `configs/docker/Dockerfile`，只改 `APP`：

```bash
docker build -f configs/docker/Dockerfile --build-arg APP=login -t private-login:dev .
```

产物是 `dist/login`。仓库里没有 Deployment 文件，不要假设某条 `deploy.yaml` 已经写好。

最常见的一个错：为了在集群里看热更新，把 `vite dev` 写进 Pod。开发继续本机。集群只跑已经构建好的 nginx 镜像。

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
          image: registry.example.com/private-main:abc1234
          env: [{ name: PORT, value: "80" }]
```

什么时候用：镜像已经推上去，tag 是 git sha，集群 Server 认 `apps/v1`。什么时候别用：还在改组件；或要发整站却推了只含 `dist/main` 的根镜像。整站推 `configs/docker/Dockerfile.cvm` 的产物，页面路径才是 `/main/`、`/login/`。上 k8s 时最少还有：Service（ClusterIP）、Ingress 或 Gateway（Host / TLS）、私有仓的 `imagePullSecrets`。写法见 [工作负载与流量](./03-workloads-and-network.md)。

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

- 分清 `configs/docker/Dockerfile` 的单应用镜像和 `configs/docker/Dockerfile.cvm` 的整站镜像
- 用 `-e PORT=80` 在本机验证，再把同一个变量写进 Pod
- 指出仓库里还没有 Deployment / Service / Helm chart
- 写出带不可变 tag 和 `PORT` 的一份 `apps/v1` Deployment
- 选定练习环境（k3s、k3d 或 kind），并确认节点用 containerd
