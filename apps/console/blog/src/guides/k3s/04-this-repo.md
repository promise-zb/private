# 4. 和本仓库

本仓库 **没有** k3s 安装脚本或 HelmChart。关系只有一层：**Docker 打出来的静态 nginx 镜像，可以原样在 k3s 里当 Deployment。**

开发是本机 Node + Vite。k3s 只跑已经构建好的页面。YAML 写法见 [Kubernetes](../kubernetes/03-workloads-and-network.md)，默认入口是 Traefik。

## 入门

先有镜像，再谈集群。单应用用 `configs/docker/Dockerfile`，`APP` 默认 `main`。

```bash
docker build -f configs/docker/Dockerfile --build-arg APP=main -t private-main:dev .
```

得到的是 nginx 加 `dist/main`，不是 Vite。k3s 节点上的 containerd 能跑这份 OCI 镜像，节点不必再装 Docker。

## 初级

按这个顺序做，每一步都能单独检查。仓库里没有现成清单，YAML 要自己写。

本机确认 Turbo 能编过：

```bash
pnpm exec turbo run build --filter=main
```

和镜像里的构建是同一条路径。OpenAPI 的生成也挂在 Turbo 上，不要绕开它只跑子应用的 `build`。

整站改用另一份文件（全量 `dist/`，路径才是 `/main/`、`/login/`）：

```bash
docker build -f configs/docker/Dockerfile.cvm -t private-site:dev .
```

`configs/docker/Dockerfile.cvm` 执行 `pnpm run build` 和 `postbuild`。腾讯云单机步骤见 [腾讯云 CVM 部署](../../docs/tencent-cvm-docker.md)。

在 k3s 里看有没有默认入口：

```bash
kubectl get pods -A
```

能看到 Traefik，才把 IngressClass 写成 `traefik`。

最常见的一个错：在 k3s 节点上再装 Docker Engine，或把根镜像当成整站。节点已经有 containerd。qiankun 生产 base 是 `/main/`、`/login/` 等，整站用 `configs/docker/Dockerfile.cvm`。

## 中级

镜像推进仓库之后，用一份短 Deployment 把它跑起来。`PORT` 与 Render 上注入端口是同一机制：容器固定听 80 时，把 `PORT=80` 放进环境变量。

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

`kubectl apply -f deploy.yaml` 之后，集群里有一份静态页。什么时候用：tag 不可变，镜像是整站或你确实只发一个子应用。什么时候别用：还在改组件（继续本机 Vite）；Ingress 还没写，就指望集群外的域名已经通。接着补 Service，以及 IngressClass 为 `traefik` 的 Ingress。你若安装时 `--disable traefik`，class 要改成实际装上的那个控制器。

## 高级

副本和「节点上有没有 Docker」是页面能打开之后的事。现在用不上也没关系。

加一份副本：

```yaml
spec:
  replicas: 2
```

静态页没有本地会话，可以加。不要为前端创建 local-path 的 PVC，也不要把 Vite 开发服务器放进集群。

确认节点运行时：

```bash
kubectl get nodes -o wide
```

CONTAINER-RUNTIME 是 containerd 即可。Mac 上预演用 k3d；预发和生产用 Linux 上的 k3s，或托管的 Kubernetes。三套笔记串起来是：源码经 Vite / Turbo 构建，Docker 打出 nginx 镜像，推进仓库，再由 k3s 或托管 k8s 用 Deployment、Service、Ingress 跑起来。

## 看完你应该能

- 用 `configs/docker/Dockerfile` 打出 `main`，用 `configs/docker/Dockerfile.cvm` 打出整站
- 说清本仓库没有 k3s 脚本、没有 HelmChart、没有现成 YAML
- 把 `PORT=80` 写进 Deployment，让 nginx 模板和本机 `docker run -e PORT=80` 一致
- 在默认安装上把 IngressClass 设为 `traefik`
- 拒绝在 k3s 节点上再装 Docker，也不为静态页创建 PVC
