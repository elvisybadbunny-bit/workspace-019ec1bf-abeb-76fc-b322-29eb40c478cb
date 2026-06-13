/**
 * Identity generation service (Feature A.4).
 * - nextTenantId: atomic, race-safe per-(tenant, entityType) human ID.
 * - generateNeyoLoginId: a globally-unique NEYO platform login ID.
 *
 * Atomicity: we use an interactive transaction with an atomic increment so two
 * concurrent calls can never get the same number. On SQLite writes serialize;
 * on Postgres the upsert/update takes a row lock — both safe.
 */
import crypto from "crypto";
import { db } from "@/lib/db";
import {
  prefixFromSlug,
  entityCode,
  DEFAULT_PADDING,
} from "@/lib/core/identity";

/**
 * Reserve the next number for (tenant, entityType) and format the tenant ID.
 * Returns e.g. "KH-S-000247".
 */
export async function nextTenantId(
  tenantId: string,
  entityType: string,
  opts?: { padding?: number }
): Promise<string> {
  const padding = opts?.padding ?? DEFAULT_PADDING;
  const type = entityType.toUpperCase();

  const tenant = await db.tenant.findUnique({
    where: { id: tenantId },
    select: { slug: true },
  });
  if (!tenant) throw new Error(`Tenant ${tenantId} not found.`);

  // Atomically reserve the next value with a single upsert+increment.
  // This is atomic at the DB layer (no read-modify-write race) and, unlike an
  // interactive transaction, doesn't hold a connection — so high concurrency
  // doesn't exhaust SQLite's single-writer pool.
  const updated = await db.idSequence.upsert({
    where: { tenantId_entityType: { tenantId, entityType: type } },
    update: { lastValue: { increment: 1 } },
    create: { tenantId, entityType: type, lastValue: 1 },
  });
  const value = updated.lastValue;

  const prefix = prefixFromSlug(tenant.slug);
  const code = entityCode(type);
  const number = String(value).padStart(padding, "0");
  return `${prefix}-${code}-${number}`;
}

/**
 * Peek at the next number WITHOUT consuming it (for previews in forms).
 * Not guaranteed if another creation happens before you commit — display only.
 */
export async function peekNextTenantId(
  tenantId: string,
  entityType: string,
  opts?: { padding?: number }
): Promise<string> {
  const padding = opts?.padding ?? DEFAULT_PADDING;
  const type = entityType.toUpperCase();
  const [tenant, seq] = await Promise.all([
    db.tenant.findUnique({ where: { id: tenantId }, select: { slug: true } }),
    db.idSequence.findUnique({
      where: { tenantId_entityType: { tenantId, entityType: type } },
    }),
  ]);
  if (!tenant) throw new Error(`Tenant ${tenantId} not found.`);
  const next = (seq?.lastValue ?? 0) + 1;
  return `${prefixFromSlug(tenant.slug)}-${entityCode(type)}-${String(next).padStart(padding, "0")}`;
}

/**
 * Globally-unique NEYO platform login ID (A.4.1, two-ID system).
 * Format: NEYO-<base32-ish 10 chars>. Collision-checked against User.neyoLoginId.
 */
export async function generateNeyoLoginId(): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const rand = crypto.randomBytes(7).toString("hex").slice(0, 10).toUpperCase();
    const candidate = `NEYO-${rand}`;
    const clash = await db.user.findUnique({
      where: { neyoLoginId: candidate },
      select: { id: true },
    });
    if (!clash) return candidate;
  }
  // Extremely unlikely; fall back to a timestamp suffix.
  return `NEYO-${Date.now().toString(36).toUpperCase()}`;
}
