-- 已有 visit_ip 时补「查看过的应用」。在当前 api-server 正在用的那个库的 SQL 控制台执行。
-- 没有 visit_ip 时不要跑本文件，改跑 create-visit-tables.sql。
-- 旧行的 apps 保持 NULL，管理后台这一列留空。

ALTER TABLE visit_ip ADD COLUMN IF NOT EXISTS apps text[];
