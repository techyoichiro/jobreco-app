import { listEmployees } from "@/lib/server/summary";
import { handle, ok } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  return handle(async () => ok(await listEmployees()));
}
