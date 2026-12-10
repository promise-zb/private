-- 已有 visit_ip 时补城市列。在当前 api-server 正在用的那个库的 SQL 控制台执行。
-- 没有 visit_ip 时不要跑本文件，改跑 create-visit-tables.sql。

ALTER TABLE visit_ip ADD COLUMN IF NOT EXISTS city text;
