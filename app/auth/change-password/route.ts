import { changePassword } from "@/lib/server/auth";
import { asString, handle, ok, readJson } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  return handle(async () => {
    const body = await readJson(request);
    if (!body) {
      return ok({ error: "Invalid request payload" }, 400);
    }

    await changePassword(
      asString(body.employee_id),
      asString(body.current_password),
      asString(body.new_password),
    );
    return ok({ message: "パスワードが正常に変更されました" });
  });
}
