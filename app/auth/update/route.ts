import { updateAccount } from "@/lib/server/auth";
import { asString, fail, handle, ok, readJson } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  return handle(async () => {
    const body = await readJson(request);
    if (!body) {
      return fail(400, "Invalid request payload");
    }

    const id = Number(asString(body.employee_id));
    const hourlyPay = Number(asString(body.hourly_pay));
    const competentStoreId = Number(asString(body.competent_id));

    if (!Number.isInteger(id)) {
      return fail(400, "employee_id must be a valid number");
    }
    if (!Number.isInteger(hourlyPay)) {
      return fail(400, "hourly_pay must be a valid number");
    }
    if (!Number.isInteger(competentStoreId)) {
      return fail(400, "店舗を選択してください");
    }

    await updateAccount(id, asString(body.user_name), hourlyPay, competentStoreId);
    return ok({ message: "アカウント情報が正常に更新されました" });
  });
}
