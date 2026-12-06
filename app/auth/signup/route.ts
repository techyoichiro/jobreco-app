import { signup } from "@/lib/server/auth";
import { AppError, asString, handle, ok, readJson } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  return handle(async () => {
    const body = await readJson(request);
    if (!body) {
      return ok({ error: "Invalid request payload" }, 400);
    }

    try {
      const employee = await signup(asString(body.name), asString(body.login_id), asString(body.password));
      return ok({ employee });
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError(400, error instanceof Error ? error.message : "signup failed");
    }
  });
}
