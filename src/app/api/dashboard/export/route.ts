import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { buildDashboard } from "@/lib/dashboard/aggregations";
import { parsePeriod, resolveRoleAndUnit } from "@/lib/dashboard/role";

// CSV helpers — RFC 4180, separador vírgula, headers em português (CA07).
function csvCell(v: string | number): string {
  const s = String(v);
  if (/[",\n;]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function csvRow(cells: (string | number)[]): string {
  return cells.map(csvCell).join(",");
}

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
  const format = params.get("format") === "csv" ? "csv" : "csv";

  const data = buildDashboard({ period, role, unitId, lockedUnitId });

  if (format === "csv") {
    const lines: string[] = [];
    lines.push(`# Absens — Dashboard ${data.municipality.name}/${data.municipality.uf}`);
    lines.push(
      `# Período: últimos ${data.period} dias | Filtro de unidade: ${
        data.appliedUnitId
          ? data.units.find((u) => u.id === data.appliedUnitId)?.name ?? data.appliedUnitId
          : "todas"
      }`,
    );
    lines.push(`# Gerado em: ${new Date(data.lastUpdatedAt).toISOString()}`);
    lines.push("");

    lines.push("# KPIs");
    lines.push(csvRow(["Indicador", "Valor", "Variação", "Direção"]));
    for (const kpi of data.kpis) {
      lines.push(
        csvRow([
          kpi.label,
          kpi.displayValue,
          `${kpi.delta.value}${kpi.delta.unit === "pp" ? "pp" : "%"}`,
          kpi.delta.direction,
        ]),
      );
    }
    lines.push("");

    lines.push("# Evolução diária da taxa de absenteísmo");
    lines.push(csvRow(["Data", "Taxa de absenteísmo (%)"]));
    for (const point of data.timeseries) {
      lines.push(csvRow([point.date, point.rate]));
    }
    lines.push("");

    if (data.ranking) {
      lines.push("# Ranking — unidades com maior taxa de falta");
      lines.push(csvRow(["Unidade", "Taxa (%)", "Agendadas", "Faltas"]));
      for (const row of data.ranking) {
        lines.push(
          csvRow([row.unitName, row.absenteeismRate, row.scheduled, row.missed]),
        );
      }
      lines.push("");
    }

    lines.push("# Atividade recente (últimos 30 minutos)");
    lines.push(csvRow(["Quando", "Tipo", "Unidade", "Paciente"]));
    for (const evt of data.activity) {
      const kindLabel =
        evt.kind === "confirmation"
          ? "Confirmação"
          : evt.kind === "cancellation"
            ? "Cancelamento"
            : "Vaga recuperada";
      lines.push(csvRow([evt.occurredAt, kindLabel, evt.unitName, evt.patientLabel]));
    }

    const csv = lines.join("\n");
    const filename = `absens-dashboard-${data.period}d-${new Date().toISOString().slice(0, 10)}.csv`;
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  }

  return NextResponse.json({ error: "unsupported_format" }, { status: 400 });
}
