/** 访问统计 HTTP 路由；OpenAPI 见 `api/api-server.yaml`。 */
import { Hono } from "hono";
import { jsonDbErr, readJsonBody } from "../core/http.ts";
import { clientIp } from "./ip.ts";
import * as visitStore from "./store.ts";

export const visitRoutes = new Hono();

visitRoutes.get("/getVisitTotal", async (c) => {
  try {
    return c.json({ total: await visitStore.getVisitTotal() });
  } catch (e) {
    return jsonDbErr(c, e, "database query failed");
  }
});

visitRoutes.post("/recordVisit", async (c) => {
  try {
    return c.json({ total: await visitStore.recordVisit(clientIp(c)) });
  } catch (e) {
    return jsonDbErr(c, e, "database update failed");
  }
});

visitRoutes.post("/recordAppView", async (c) => {
  const body = await readJsonBody(c);
  if (body instanceof Response) return body;
  const app = typeof body.app === "string" ? body.app : "";
  if (!visitStore.viewAppName(app)) {
    return c.json({ error: "validation_error", message: "没有这个应用" }, 400);
  }
  try {
    return c.json({ recorded: await visitStore.noteViewedApp(clientIp(c), app) });
  } catch (e) {
    return jsonDbErr(c, e, "database update failed");
  }
});
