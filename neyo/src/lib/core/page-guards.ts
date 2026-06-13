/**
 * Server-component page guards (Feature A.3.7).
 * Unlike the API guards (which throw 401/403), these REDIRECT — so a user who
 * opens a page they can't access lands somewhere calm, never on an error.
 *
 * Use at the top of a Server Component page:
 *   const user = await requirePagePermission("tenant.manage_modules");
 */
import { redirect } from "next/navigation";
import { getCurrentUser, type SessionUser } from "@/lib/core/session";
import { can, type Permission } from "@/lib/core/permissions";
import { type Role } from "@/lib/core/roles";

/** Require a signed-in user, else redirect to /login. */
export async function requirePageUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Require ALL given permissions, else redirect to /forbidden. */
export async function requirePagePermission(
  ...needed: Permission[]
): Promise<SessionUser> {
  const user = await requirePageUser();
  const ok = needed.every((p) => can(user.role, p));
  if (!ok) redirect("/forbidden");
  return user;
}

/** Require one of the given roles, else redirect to /forbidden. */
export async function requirePageRole(...allowed: Role[]): Promise<SessionUser> {
  const user = await requirePageUser();
  if (allowed.length > 0 && !allowed.includes(user.role)) {
    redirect("/forbidden");
  }
  return user;
}
