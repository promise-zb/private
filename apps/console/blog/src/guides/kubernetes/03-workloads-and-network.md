# 3. 工作负载与流量

镜像进仓库之后，集群要回答三件事：跑几份、集群里怎么找到它、集群外的 HTTP 怎么进来。本仓库还没有这些清单。Docker 只负责把镜像打出来。线上站点走 Cloudflare Workers 和 GitHub Pages。

## 入门

流量要有一个稳定的名字。Deployment 负责 Pod，Service 负责这个名字。

最小的集群内地址：

```yaml
apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  selector:
    app: web
  ports:
    - port: 80
      targetPort: 80
```

`kubectl apply -f svc.yaml` 之后，同命名空间里可以用 `http://web` 访问。`port` 是 Service 的端口，`targetPort` 是容器里 nginx 在听的端口。默认类型是 ClusterIP，只有集群内能用。

## 初级

每天发布静态页，就是改镜像 tag、看滚动是否完成、确认 Service 选中了 Pod。

提交或更新 Deployment：

```bash
kubectl apply -f deploy.yaml
```

image 从 `abc1234` 换成新的 git sha 再执行一次，就会滚动。旧 Pod 逐渐被新 Pod 换掉。

看这一次换到哪了：

```bash
kubectl rollout status deployment/web
```

输出完成之前，不要急着宣布页面已更新。

退回上一份能跑的镜像：

```bash
kubectl rollout undo deployment/web
```

tag 写错、页面全白时，用这条回到 apply 之前的 ReplicaSet。

看 Service 后面有没有端点：

```bash
kubectl get endpoints web
```

地址是空的，说明没有 Pod 同时满足 selector 和就绪。最常见的一个错：镜像用 `:latest`。节点缓存了旧层，你以为更新了，端点上仍是旧页面。生产 tag 用不可变的 git sha。

Deployment 默认 RollingUpdate，`maxUnavailable` / `maxSurge` 在 `apps/v1` 里默认 25%。一份副本时，滚动过程中可能先多起一个新 Pod。

## 中级

交付时把副本、端口和 Service 想成一套。下面这份 Deployment 是页面进程；上一节的 Service 用 `app: web` 找到它。

```yaml
apiVersion: apps/v1
kind: Deployment
metadata: { name: web }
spec:
  replicas: 2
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

什么时候用：无状态前端，两份可以随便换、没有本地磁盘。本仓库 nginx 在启动时用 `envsubst` 把 `PORT` 写进配置，所以 `env` 要和 `containerPort` 一致。什么时候别用：数据库。那要用 StatefulSet（稳定网络名、有序的盘）。每个节点都要跑一份日志或 CNI 时用 DaemonSet。跑完就停的任务用 Job；定时用 CronJob，API 组是 `batch/v1`（**≥1.21** 稳定，**1.25** 去掉 beta）。

原生 sidecar（同一个 Pod 里的辅助容器）从 **1.28** 起用 initContainer 加 `restartPolicy: Always` 推进，**1.33** GA。老做法是普通的多容器 Pod，谁先退出靠约定。静态页一个 nginx 容器就够。

Service 还有三种以后才常见的类型。NodePort 在每台机器上开一个高位端口，适合小集群试一把。LoadBalancer 请云厂商分配负载均衡。ExternalName 是一条 DNS CNAME。Service 工作在 IP 和端口这一层。按域名、路径、TLS 分流，要走 Ingress 或 Gateway。

## 高级

集群外要打开页面时，再加入口和探活。只在集群内用 `kubectl port-forward` 看一眼的话，现在用不上也没关系。

k3s 默认的入口是 Traefik，IngressClass 就写 `traefik`：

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

`pathType: Prefix` 在 `networking.k8s.io/v1` 里必填。`Exact` 只匹配整段路径，前端路由很多，静态站用 `Prefix` 把 `/` 交给这一个 Service 即可。浏览器里的 `/main/`、`/login/` 由镜像里的 `try_files … /index.html` 回到首页，不必为每个前端路由写一条 Ingress。相对旧的 `v1beta1`：**1.22** 起旧 API 不再提供。`spec.backend` 改成 `defaultBackend`，`serviceName` / `servicePort` 改成 `service.name` / `service.port.number`。Ingress 自己不转发流量，要有控制器。k3s 自带 Traefik；别的集群可能是 ingress-nginx 或云厂商的控制器。

没就绪就别接流量：

```yaml
readinessProbe:
  httpGet:
    path: /
    port: 80
```

放在容器字段里即可。静态 nginx 探 `/` 就够。前端镜像通常不做 TLS，证书放在 Ingress 或 Gateway 的控制器上，容器继续只听 HTTP。`PORT` 仍由 Pod 的环境变量注入，和本机 `docker run -e PORT=80` 是同一件事。

Ingress 表达不了的多协议、共享网关、角色分开，用 Gateway API（`GatewayClass`、`Gateway`、`HTTPRoute` 等 CRD）。它和 k8s 核心版本分开安装。新集群可以直接学 Gateway，现有集群里 Ingress 仍然到处都是。

蓝绿或金丝雀是两份 Deployment 再切 Service，或用 Argo Rollouts、Gateway 的权重。Helm 是「模板化清单 + 版本仓库」，不是另一种编排 API。改 ConfigMap 不会自动重启 Pod，除非你用 checksum 注解触发滚动，或挂文件让应用自己 reload。静态站点通常不需要 PVC。用户上传和数据库才要盘。

## 看完你应该能

- 写出 ClusterIP Service，让集群内用名字 `web` 访问 nginx
- 改镜像 sha 之后 `kubectl apply`，并用 `rollout status` / `rollout undo` 看结果
- 避开 `:latest`，确认 `endpoints` 不是空的
- 用一份 `apps/v1` Deployment 加上 `PORT=80` 跑静态 nginx 镜像
- 需要域名时写 `networking.k8s.io/v1` Ingress，k3s 上把 class 设为 `traefik`
