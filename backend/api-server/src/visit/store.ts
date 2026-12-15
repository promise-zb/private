/**
 * 访问统计：`visit_total`（全站总数，初始 987）与 `visit_ip`（每个 IP 的次数、城市、看过的应用、时间）。
 * 无 `DATABASE_URL` 时使用内存数据。建表脚本见 `sql/console/create-visit-tables.sql`。
 * 旧表没有 `city` 或 `apps` 列时仍按原语句计数，缺的字段为空。
 */
import { getSql, quoteTable, type SqlClient } from "../core/db.ts";
import { getVisitIpTableName, getVisitTotalTableName } from "../core/env.ts";
import { lookupCity } from "./geo.ts";

export const VISIT_TOTAL_BASELINE = 987;

export type VisitorRow = {
  ip: string;
  city: string | null;
  hit_count: number;
  apps: string[] | null;
  first_seen_at: string | null;
  last_seen_at: string | null;
};

export type VisitorList = {
  total: number;
  ip_count: number;
  visitors: VisitorRow[];
};

type MemoryVisit = {
  hitCount: number;
  city: string | null;
  apps: string[] | null;
  firstSeenAt: string;
  lastSeenAt: string;
};

const memoryIps = new Map<string, MemoryVisit>();
let memoryTotal = VISIT_TOTAL_BASELINE;
let cityColumnReady = false;
let appsColumnReady = false;

const APP_NAME = /^[a-z][a-z0-9]{0,31}$/;

/** 首页记为 main。只接受小写应用名，避免把任意路径写进表。 */
export function viewAppName(input: string): string | null {
  const name = input.trim() === "home" ? "main" : input.trim();
  return APP_NAME.test(name) ? name : null;
}

function iso(value: unknown): string | null {
  if (value == null) return null;
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

async function visitIpHasCity(sql: SqlClient): Promise<boolean> {
  if (cityColumnReady) return true;
  const rows = await sql`
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = ${getVisitIpTableName()}
      AND column_name = 'city'
    LIMIT 1
  `;
  cityColumnReady = rows.length > 0;
  return cityColumnReady;
}

async function visitIpHasApps(sql: SqlClient): Promise<boolean> {
  if (appsColumnReady) return true;
  const rows = await sql`
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = ${getVisitIpTableName()}
      AND column_name = 'apps'
    LIMIT 1
  `;
  appsColumnReady = rows.length > 0;
  return appsColumnReady;
}

function visitorColumns(withCity: boolean, withApps: boolean): string {
  return ["ip", withCity ? "city" : "", "hit_count", withApps ? "apps" : "", "first_seen_at", "last_seen_at"]
    .filter(Boolean)
    .join(", ");
}

function readApps(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const apps = value.filter((item): item is string => typeof item === "string" && item.length > 0);
  return apps.length > 0 ? apps : null;
}

export async function getVisitTotal(): Promise<number> {
  const sql = getSql();
  if (!sql) return memoryTotal;
  const rel = quoteTable(getVisitTotalTableName());
  const rows = await sql`SELECT total FROM ${sql.unsafe(rel)} WHERE id = 1 LIMIT 1`;
  const raw = (rows[0] as { total?: unknown } | undefined)?.total;
  if (raw == null) return VISIT_TOTAL_BASELINE;
  const n = Number(raw);
  return Number.isFinite(n) ? n : VISIT_TOTAL_BASELINE;
}

/** 该 IP 次数 +1，全站总数 +1，并尽量写入城市。返回累加后的总数。 */
export async function recordVisit(ip: string): Promise<number> {
  const city = await lookupCity(ip);
  const sql = getSql();
  if (!sql) {
    const now = new Date().toISOString();
    const prev = memoryIps.get(ip);
    if (!prev) {
      memoryIps.set(ip, { hitCount: 1, city, apps: null, firstSeenAt: now, lastSeenAt: now });
    } else {
      memoryIps.set(ip, {
        hitCount: prev.hitCount + 1,
        city: city ?? prev.city,
        apps: prev.apps,
        firstSeenAt: prev.firstSeenAt,
        lastSeenAt: now,
      });
    }
    memoryTotal += 1;
    return memoryTotal;
  }

  const totalRel = quoteTable(getVisitTotalTableName());
  const ipRel = quoteTable(getVisitIpTableName());
  const withCity = await visitIpHasCity(sql);
  return await sql.begin(async (tx) => {
    await tx`
      INSERT INTO ${tx.unsafe(totalRel)} (id, total)
      VALUES (1, ${VISIT_TOTAL_BASELINE})
      ON CONFLICT (id) DO NOTHING
    `;
    const rows = await tx`
      UPDATE ${tx.unsafe(totalRel)}
      SET total = total + 1, updated_at = now()
      WHERE id = 1
      RETURNING total
    `;
    if (withCity) {
      await tx`
        INSERT INTO ${tx.unsafe(ipRel)} (ip, hit_count, city)
        VALUES (${ip}, 1, ${city})
        ON CONFLICT (ip) DO UPDATE
        SET hit_count = ${tx.unsafe(ipRel)}.hit_count + 1,
            last_seen_at = now(),
            city = COALESCE(${city}, ${tx.unsafe(ipRel)}.city)
      `;
    } else {
      await tx`
        INSERT INTO ${tx.unsafe(ipRel)} (ip, hit_count)
        VALUES (${ip}, 1)
        ON CONFLICT (ip) DO UPDATE
        SET hit_count = ${tx.unsafe(ipRel)}.hit_count + 1,
            last_seen_at = now()
      `;
    }
    const total = Number((rows[0] as { total?: unknown } | undefined)?.total);
    return Number.isFinite(total) ? total : VISIT_TOTAL_BASELINE + 1;
  });
}

/** 给已有访问记录补上查看过的应用，不改次数和时间。没有这条 IP 或还没加列时返回 false。 */
export async function noteViewedApp(ip: string, app: string): Promise<boolean> {
  const name = viewAppName(app);
  if (!name || !ip || ip === "unknown") return false;
  const sql = getSql();
  if (!sql) {
    const prev = memoryIps.get(ip);
    if (!prev) return false;
    const apps = prev.apps ?? [];
    if (!apps.includes(name)) memoryIps.set(ip, { ...prev, apps: [...apps, name] });
    return true;
  }
  if (!(await visitIpHasApps(sql))) return false;
  const rel = quoteTable(getVisitIpTableName());
  const rows = await sql`
    UPDATE ${sql.unsafe(rel)}
    SET apps = CASE
      WHEN apps IS NULL THEN ${[name]}::text[]
      WHEN ${name} = ANY(apps) THEN apps
      ELSE apps || ${[name]}::text[]
    END
    WHERE ip = ${ip}
    RETURNING ip
  `;
  return rows.length > 0;
}

export async function listVisitors(): Promise<VisitorList> {
  const sql = getSql();
  if (!sql) {
    const visitors = [...memoryIps.entries()]
      .map(([ip, row]) => ({
        ip,
        city: row.city,
        hit_count: row.hitCount,
        apps: row.apps,
        first_seen_at: row.firstSeenAt,
        last_seen_at: row.lastSeenAt,
      }))
      .sort((a, b) => (b.last_seen_at ?? "").localeCompare(a.last_seen_at ?? ""));
    return { total: memoryTotal, ip_count: visitors.length, visitors };
  }

  const total = await getVisitTotal();
  const rel = quoteTable(getVisitIpTableName());
  const withCity = await visitIpHasCity(sql);
  const withApps = await visitIpHasApps(sql);
  const countRows = await sql`SELECT COUNT(*)::bigint AS c FROM ${sql.unsafe(rel)}`;
  const ipCount = Number((countRows[0] as { c?: unknown } | undefined)?.c ?? 0);
  const columns = visitorColumns(withCity, withApps);
  const rows = await sql`
    SELECT ${sql.unsafe(columns)}
    FROM ${sql.unsafe(rel)}
    ORDER BY last_seen_at DESC
    LIMIT 500
  `;

  const visitors = rows.map((row) => toVisitorRowFrom(row as VisitorSqlRow));
  return { total, ip_count: Number.isFinite(ipCount) ? ipCount : visitors.length, visitors };
}

type VisitorSqlRow = {
  ip?: unknown;
  city?: unknown;
  hit_count?: unknown;
  apps?: unknown;
  first_seen_at?: unknown;
  last_seen_at?: unknown;
};

function toVisitorRowFrom(row: VisitorSqlRow): VisitorRow {
  return toVisitorRow(String(row.ip ?? ""), row);
}

function toVisitorRow(ip: string, row: Omit<VisitorSqlRow, "ip">): VisitorRow {
  return {
    ip,
    city: row.city == null || row.city === "" ? null : String(row.city),
    hit_count: Number(row.hit_count ?? 0),
    apps: readApps(row.apps),
    first_seen_at: iso(row.first_seen_at),
    last_seen_at: iso(row.last_seen_at),
  };
}

/** 重新查询城市并写回，不改访问次数和时间。查不到时保留原城市。 */
export async function refreshVisitorCity(ip: string): Promise<VisitorRow> {
  const sql = getSql();
  if (!sql) {
    const prev = memoryIps.get(ip);
    if (!prev) throw new Error("not_found");
    const city = await lookupCity(ip, 8000);
    if (!city) throw new Error("lookup_failed");
    memoryIps.set(ip, { ...prev, city });
    return {
      ip,
      city,
      hit_count: prev.hitCount,
      apps: prev.apps,
      first_seen_at: prev.firstSeenAt,
      last_seen_at: prev.lastSeenAt,
    };
  }

  const rel = quoteTable(getVisitIpTableName());
  if (!(await visitIpHasCity(sql))) throw new Error("no_column");
  const city = await lookupCity(ip, 8000);
  if (!city) throw new Error("lookup_failed");
  const columns = visitorColumns(true, await visitIpHasApps(sql));
  const rows = await sql`
    UPDATE ${sql.unsafe(rel)}
    SET city = ${city}
    WHERE ip = ${ip}
    RETURNING ${sql.unsafe(columns)}
  `;
  const row = rows[0] as VisitorSqlRow | undefined;
  if (!row) throw new Error("not_found");
  return toVisitorRow(String(row.ip ?? ip), row);
}
