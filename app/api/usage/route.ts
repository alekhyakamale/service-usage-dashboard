import fixture from "../../../service-usage.json";
import { buildUsageReport, getAttention } from "../../../lib/usage";

const { rows, windows, summary, notes } = buildUsageReport(fixture);
const attention = getAttention(summary);
const services = summary.map(({ service }) => service).sort();

export function GET(request: Request) {
  const service = new URL(request.url).searchParams.get("service");

  if (service === null) {
    return Response.json({ services, windows, summary, notes, attention });
  }

  if (!services.includes(service)) {
    return Response.json(
      { error: `Unknown service: ${JSON.stringify(service)}.` },
      { status: 404 },
    );
  }

  return Response.json({
    services,
    windows,
    summary,
    notes,
    attention,
    rows: rows.filter(row => row.service === service),
  });
}
