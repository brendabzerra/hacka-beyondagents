import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { buildDashboard } from "@/lib/dashboard/aggregations";
import { parsePeriod, resolveRoleAndUnit } from "@/lib/dashboard/role";

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { role, lockedUnitId } = resolveRoleAndUnit(user);
  const params = request.nextUrl.searchParams;
  const period = parsePeriod(params.get("period"));
  const unitIdParam = params.get("unit_id");
  const unitId =
    unitIdParam && unitIdParam !== "all" && unitIdParam.length > 0
      ? unitIdParam
      : null;

  const data = buildDashboard({
    period,
    role,
    unitId,
    lockedUnitId,
  });

  return NextResponse.json(data, {
    // Sem cache: refresh automático a cada 15min precisa ver estado atualizado.
    headers: { "Cache-Control": "no-store" },
  });
}
