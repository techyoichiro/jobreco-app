import { getMonthlyAttendance } from "@/lib/server/summary";
import { fail, handle, ok } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: { employeeId: string; year: string; month: string } },
) {
  return handle(async () => {
    const employeeId = Number(params.employeeId);
    const year = Number(params.year);
    const month = Number(params.month);

    if (!Number.isInteger(employeeId)) {
      return fail(400, "Invalid employee ID");
    }
    if (!Number.isInteger(year)) {
      return fail(400, "Invalid year format");
    }
    if (!Number.isInteger(month)) {
      return fail(400, "Invalid month format");
    }

    return ok(await getMonthlyAttendance(employeeId, year, month));
  });
}
