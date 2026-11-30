/**
 * 访问统计：`visit_total`（全站总数，初始 987）与 `visit_ip`（每个 IP 的次数）。
 * 无 `DATABASE_URL` 时使用内存数据。建表脚本见 `sql/console/create-visit-tables.sql`。
 */
import { getSql, quoteTable } from "../core/db.ts";
import { getVisitIpTableName, getVisitTotalTableName } from "../core/env.ts";

export const VISIT_TOTAL_BASELINE = 987;

const memoryIps = new Map<string, number>();
let memoryTotal = VISIT_TOTAL_BASELINE;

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

/** 该 IP 次数 +1，全站总数 +1，返回累加后的总数。 */
export async function recordVisit(ip: string): Promise<number> {
  const sql = getSql();
  if (!sql) {
    memoryIps.set(ip, (memoryIps.get(ip) ?? 0) + 1);
    memoryTotal += 1;
    return memoryTotal;
  }

  const totalRel = quoteTable(getVisitTotalTableName());
  const ipRel = quoteTable(getVisitIpTableName());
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
    await tx`
      INSERT INTO ${tx.unsafe(ipRel)} (ip, hit_count)
      VALUES (${ip}, 1)
      ON CONFLICT (ip) DO UPDATE
      SET hit_count = ${tx.unsafe(ipRel)}.hit_count + 1,
          last_seen_at = now()
    `;
    const total = Number((rows[0] as { total?: unknown } | undefined)?.total);
    return Number.isFinite(total) ? total : VISIT_TOTAL_BASELINE + 1;
  });
}
