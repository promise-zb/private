/** 健康检查与 robots.txt（无数据库依赖）。 */
import { Hono } from "hono";
import { getDatabaseUrl, getRuntimeName } from "../core/env.ts";

const health = () => ({
  name: "api-server",
  status: "ok" as const,
  runtime: getRuntimeName(),
  dataSource: getDatabaseUrl() ? ("postgres" as const) : ("memory" as const),
  timestamp: new Date().toISOString(),
});

export const systemRoutes = new Hono();
systemRoutes.get("/", (c) => c.json(health()));
systemRoutes.get("/health", (c) => c.json(health()));
systemRoutes.get("/robots.txt", (c) =>
  c.text("User-agent: *\nAllow: /\n", 200, { "cache-control": "no-store" }),
);
