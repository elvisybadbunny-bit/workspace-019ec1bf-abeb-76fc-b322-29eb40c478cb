import { NextRequest } from "next/server";
import { requirePermission } from "@/lib/core/session";
import { addGuardianSchema } from "@/lib/validations/student";
import { addGuardian } from "@/lib/services/student.service";
import { ok, handleError } from "@/lib/api/respond";

export const dynamic = "force-dynamic";

/** POST /api/students/:id/guardians — add a guardian (optionally a PARENT login). */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await requirePermission("student.edit");
    const input = addGuardianSchema.parse(await req.json().catch(() => ({})));
    const result = await addGuardian(user, params.id, input);
    return ok(result, 201);
  } catch (err) {
    return handleError(err);
  }
}
