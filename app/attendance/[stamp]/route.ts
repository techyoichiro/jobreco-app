import { clockIn, clockOut, goOut, returnToWork } from "@/lib/server/attendance";
import { asInt, fail, handle, ok, readJson } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const statusByStamp: Record<string, number> = {
  clockin: 1,
  clockout: 3,
  goout: 2,
  return: 4,
};

export async function POST(
  request: Request,
  { params }: { params: { stamp: string } },
) {
  return handle(async () => {
    const stamp = params.stamp;
    if (!(stamp in statusByStamp)) {
      return fail(404, "not found");
    }

    const body = await readJson(request);
    if (!body) {
      return fail(400, "Invalid request payload");
    }

    const employeeId = asInt(body.employee_id);
    const storeId = asInt(body.store_id);
    if (employeeId == null || storeId == null) {
      return fail(400, "Invalid request payload");
    }

    if (stamp === "clockin") {
      await clockIn(employeeId, storeId);
    } else if (stamp === "clockout") {
      await clockOut(employeeId, storeId);
    } else if (stamp === "goout") {
      await goOut(employeeId, storeId);
    } else {
      await returnToWork(employeeId, storeId);
    }

    return ok({ statusID: statusByStamp[stamp] });
  });
}
