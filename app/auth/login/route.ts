import { login } from "@/lib/server/auth";
import { asString, handle, ok, readJson } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  return handle(async () => {
    const body = await readJson(request);
    if (!body) {
      return ok({ error: "Invalid request payload" }, 400);
    }

    const result = await login(asString(body.id), asString(body.password));
    return ok(result);
  });
}
