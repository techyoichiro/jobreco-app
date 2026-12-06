import { getAttendanceById, updateAttendance } from "@/lib/server/summary";
import { fail, handle, ok, readJson } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: { attendanceID: string } },
) {
  return handle(async () => {
    const attendanceId = Number(params.attendanceID);
    if (!Number.isInteger(attendanceId)) {
      return fail(400, "Invalid attendance ID");
    }
    return ok(await getAttendanceById(attendanceId));
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    const body = await readJson(request);
    if (!body) {
      return fail(400, "Invalid request payload");
    }
    await updateAttendance(body);
    return ok({ message: "Work segment updated successfully" });
  });
}
