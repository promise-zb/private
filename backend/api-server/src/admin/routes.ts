/** 管理后台：登录校验与访客列表。登录不访问数据库。 */
import { Hono } from "hono";
import { credentialsMatch, issueAdminToken, requireAdmin } from "./auth.ts";
import { jsonDbErr, readJsonBody } from "../core/http.ts";
import * as visitStore from "../visit/store.ts";

export const adminRoutes = new Hono();

adminRoutes.post("/admin/login", async (c) => {
  const body = await readJsonBody(c);
  if (body instanceof Response) return body;
  const username = typeof body.username === "string" ? body.username.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!username || !password) {
    return c.json({ error: "validation_error", message: "请填写用户名和密码" }, 400);
  }
  if (!credentialsMatch(username, password)) {
    return c.json({ error: "unauthorized", message: "用户名或密码错误" }, 401);
  }
  const issued = await issueAdminToken();
  return c.json(issued);
});

adminRoutes.get("/admin/visitors", async (c) => {
  if (!(await requireAdmin(c))) {
    return c.json({ error: "unauthorized", message: "请先登录" }, 401);
  }
  try {
    return c.json(await visitStore.listVisitors());
  } catch (e) {
    return jsonDbErr(c, e, "database query failed");
  }
});

adminRoutes.post("/admin/visitors/city", async (c) => {
  if (!(await requireAdmin(c))) {
    return c.json({ error: "unauthorized", message: "请先登录" }, 401);
  }
  const body = await readJsonBody(c);
  if (body instanceof Response) return body;
  const ip = typeof body.ip === "string" ? body.ip.trim() : "";
  if (!ip || ip.length > 64 || /\s/.test(ip)) {
    return c.json({ error: "validation_error", message: "请提供要更新的 IP" }, 400);
  }
  try {
    return c.json(await visitStore.refreshVisitorCity(ip));
  } catch (e) {
    if (e instanceof Error && e.message === "not_found") {
      return c.json({ error: "not_found", message: "没有这条访客记录" }, 404);
    }
    if (e instanceof Error && e.message === "lookup_failed") {
      return c.json({ error: "lookup_failed", message: "没有查到这个 IP 的城市" }, 502);
    }
    if (e instanceof Error && e.message === "no_column") {
      return c.json({ error: "no_column", message: "访客表还没有城市字段" }, 503);
    }
    return jsonDbErr(c, e, "database query failed");
  }
});
