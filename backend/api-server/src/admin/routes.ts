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
