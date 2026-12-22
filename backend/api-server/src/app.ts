/** Hono 应用：CORS、日志、挂载各业务子路由。 */
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { adminRoutes } from './admin/routes.ts';
import { agentRoutes } from './agent/routes.ts';
import { blogRoutes } from './blog/routes.ts';
import { corsReflectOrigin } from './core/origin.ts';
import { stockRoutes } from './stock/routes.ts';
import { systemRoutes } from './system/routes.ts';
import { visitRoutes } from './visit/routes.ts';

const app = new Hono();
app.use('*', logger());
app.use(
  '*',
  cors({
    origin: (origin) => corsReflectOrigin(origin) ?? '',
    credentials: true,
    allowMethods: ['GET', 'POST', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization', 'X-Agent-Gate'],
  }),
);
app.route('/', systemRoutes);
app.route('/', blogRoutes);
app.route('/', stockRoutes);
app.route('/', visitRoutes);
app.route('/', adminRoutes);
app.route('/', agentRoutes);

export { app };
