/** Hono 应用：CORS、日志、挂载各业务子路由。 */
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { adminRoutes } from "./admin/routes.ts";
import { blogRoutes } from "./blog/routes.ts";
import { getCorsAllowedOriginsExtra } from "./core/env.ts";
import { stockRoutes } from "./stock/routes.ts";
import { systemRoutes } from "./system/routes.ts";
import { visitRoutes } from "./visit/routes.ts";

function corsReflectOrigin(origin: string): string | undefined {
  if (!origin?.trim()) return undefined;
  try {
    const u = new URL(origin);
    if (getCorsAllowedOriginsExtra().includes(origin)) return origin;
    if (u.protocol === "https:") {
      if (u.hostname === "promisezhangbo.github.io") return origin;
      if (u.hostname.endsWith(".netlify.app") || u.hostname === "netlify.app") return origin;
      if (u.hostname.endsWith(".pages.dev") || u.hostname === "pages.dev") return origin;
      if (u.hostname.endsWith(".workers.dev") || u.hostname === "workers.dev") return origin;
    }
    if (u.hostname === "localhost" || u.hostname === "127.0.0.1") {
      if (u.protocol === "http:" || u.protocol === "https:") return origin;
    }
  } catch {
    /* ignore malformed origin */
  }
  return undefined;
}

const app = new Hono();
app.use("*", logger());
app.use(
  "*",
  cors({
    origin: (origin) => corsReflectOrigin(origin) ?? "",
    credentials: true,
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
  }),
);
app.route("/", systemRoutes);
app.route("/", blogRoutes);
app.route("/", stockRoutes);
app.route("/", visitRoutes);
app.route("/", adminRoutes);

export { app };
