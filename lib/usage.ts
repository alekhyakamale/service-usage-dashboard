export type UsageRow = {
  date: string;
  service: string;
  region: string;
  requests: number;
  errors: number;
  p95_ms: number | null;
  cost_usd: number | null;
};

type SourceRow = Omit<UsageRow, "cost_usd"> & { cost_usd: number };
type DateRange = { start: string; end: string };
type DataNote = {
  kind: "duplicate" | "quarantine" | "missing-p95" | "negative-cost" | "missing-day";
  message: string;
  date: string;
  service: string;
  region: string;
  row?: SourceRow;
};

function shiftDate(date: string, days: number) {
  const utc = new Date(date + "T00:00:00Z");
  utc.setUTCDate(utc.getUTCDate() + days);
  return utc.toISOString().slice(0, 10);
}

function rowKey(row: UsageRow) {
  return JSON.stringify([row.date, row.service.toLowerCase(), row.region]);
}

function sortRows(left: UsageRow, right: UsageRow) {
  return left.date.localeCompare(right.date)
    || left.service.localeCompare(right.service)
    || left.region.localeCompare(right.region);
}

function aggregate(rows: UsageRow[], range: DateRange) {
  const week = rows.filter(row => row.date >= range.start && row.date <= range.end);
  const p95 = week.flatMap(row => row.p95_ms === null ? [] : [row.p95_ms]).sort((a, b) => a - b);
  const costs = week.flatMap(row => row.cost_usd === null ? [] : [row.cost_usd]);
  const requests = week.reduce((total, row) => total + row.requests, 0);
  const errors = week.reduce((total, row) => total + row.errors, 0);
  const middle = Math.floor(p95.length / 2);

  return {
    observedDays: week.length,
    p95Days: p95.length,
    costDays: costs.length,
    requests,
    errors,
    errorRate: requests ? errors / requests : null,
    medianDailyP95Ms: p95.length ? (p95[Math.floor((p95.length - 1) / 2)] + p95[middle]) / 2 : null,
    averageDailyCostUsd: costs.length ? costs.reduce((total, cost) => total + cost, 0) / costs.length : null,
    averageDailyRequests: week.length ? requests / week.length : null,
  };
}

function percentChange(current: number | null, previous: number | null) {
  return current === null || previous === null || previous === 0
    ? null
    : 100 * (current - previous) / previous;
}

export function buildUsageReport(input: readonly SourceRow[]) {
  const notes: DataNote[] = [];
  const rows: UsageRow[] = [];
  const groups = new Map<string, SourceRow[]>();

  for (const row of input) {
    const key = rowKey(row);
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }

  for (const key of [...groups.keys()].sort()) {
    const group = groups.get(key)!;
    const canonical = group.filter(row => row.service === row.service.toLowerCase());
    const candidates = canonical.length ? canonical : group;
    const signatures = new Set(candidates.map(row =>
      JSON.stringify([row.service, row.requests, row.errors, row.p95_ms, row.cost_usd])));
    const accepted = signatures.size === 1 ? candidates[0] : undefined;
    let kept = false;

    for (const row of group) {
      const { date, service, region, p95_ms, cost_usd } = row;
      const identity = { date, service, region };

      if (!accepted || (canonical.length > 0 && row.service !== accepted.service)) {
        notes.push({ ...identity, kind: "quarantine", message: "Conflicting service-day row excluded.", row });
        continue;
      }
      if (kept) {
        notes.push({ ...identity, kind: "duplicate", message: "Exact duplicate excluded.", row });
        continue;
      }

      kept = true;
      if (p95_ms === null) {
        notes.push({ ...identity, kind: "missing-p95", message: "Missing p95 excluded from latency calculations." });
      }
      if (cost_usd < 0) {
        notes.push({
          ...identity, kind: "negative-cost",
          message: "Negative cost excluded from cost calculations pending confirmation.", row,
        });
      }

      rows.push({ ...row, service: service.toLowerCase(), cost_usd: cost_usd < 0 ? null : cost_usd });
    }
  }

  rows.sort(sortRows);
  const dates = input.map(row => row.date).sort();
  const latest = dates.at(-1);
  const windows = latest === undefined ? null : {
    current: { start: shiftDate(latest, -6), end: latest },
    previous: { start: shiftDate(latest, -13), end: shiftDate(latest, -7) },
  };

  const serviceRegions = new Map<string, { service: string; region: string }>();
  const rowsByService = new Map<string, UsageRow[]>();
  for (const row of input) {
    const service = row.service.toLowerCase();
    serviceRegions.set(JSON.stringify([service, row.region]), { service, region: row.region });
  }
  for (const row of rows) {
    const serviceRows = rowsByService.get(row.service);
    if (serviceRows) serviceRows.push(row);
    else rowsByService.set(row.service, [row]);
  }

  if (latest !== undefined) {
    const observed = new Set(rows.map(rowKey));
    for (const { service, region } of serviceRegions.values()) {
      for (let date = dates[0]; date <= latest; date = shiftDate(date, 1)) {
        if (!observed.has(JSON.stringify([date, service, region]))) {
          notes.push({ date, service, region, kind: "missing-day", message: "No usable row for this service and region on this date." });
        }
      }
    }
  }

  const services = [...new Set([...serviceRegions.values()].map(({ service }) => service))];
  const summary = windows === null ? [] : services.map(service => {
    const serviceRows = rowsByService.get(service) ?? [];
    const current = aggregate(serviceRows, windows.current);
    const previous = aggregate(serviceRows, windows.previous);
    const change = {
      errorRate: percentChange(current.errorRate, previous.errorRate),
      medianDailyP95Ms: percentChange(current.medianDailyP95Ms, previous.medianDailyP95Ms),
      averageDailyCostUsd: percentChange(current.averageDailyCostUsd, previous.averageDailyCostUsd),
    };
    const changes = [change.errorRate, change.medianDailyP95Ms].filter(value => value !== null);
    return { service, current, previous, change, regressionScore: changes.length ? Math.max(...changes) : null };
  });

  summary.sort((left, right) =>
    (right.regressionScore ?? -Infinity) - (left.regressionScore ?? -Infinity)
      || left.service.localeCompare(right.service));
  notes.sort((left, right) =>
    left.date.localeCompare(right.date)
      || left.service.localeCompare(right.service)
      || left.region.localeCompare(right.region)
      || left.kind.localeCompare(right.kind)
      || (JSON.stringify(left.row) ?? "").localeCompare(JSON.stringify(right.row) ?? ""));

  return { rows, notes, windows, summary };
}

type WeeklySummary = ReturnType<typeof buildUsageReport>["summary"];

export function getAttention(summary: readonly WeeklySummary[number][]) {
  return summary.flatMap(({ service, change }) => {
    const metrics = [
      { label: "Error rate", change: change.errorRate },
      { label: "Median p95", change: change.medianDailyP95Ms },
    ];
    const elevated = metrics.flatMap(({ label, change }) =>
      change !== null && change > 100 ? [{ label, change }] : []);
    return elevated.length ? [{ service, elevated }] : [];
  });
}
