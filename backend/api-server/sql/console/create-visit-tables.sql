-- 访问统计：在 Prisma / Deno Deploy 的 SQL 控制台执行（整段一次跑完）。
-- 服务不会自动建表。表名若用环境变量改过，请把 visit_total / visit_ip 换成对应名字。
--
-- visit_total：全站只保留 id = 1 这一行，total 从 987 起，每次访问 +1。
-- visit_ip：每个客户端 IP 一行，hit_count 为该 IP 的访问次数。

CREATE TABLE IF NOT EXISTS visit_total (
  id smallint PRIMARY KEY,
  total integer NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT visit_total_singleton CHECK (id = 1)
);

INSERT INTO visit_total (id, total)
VALUES (1, 987)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS visit_ip (
  ip varchar(64) PRIMARY KEY,
  hit_count integer NOT NULL,
  city text,
  apps text[],
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT visit_ip_hit_count_positive CHECK (hit_count >= 1)
);
