import { describe, expect, it } from "vitest";
import fixture from "../service-usage.json";
import { buildUsageReport, getAttention } from "./usage";

const report = buildUsageReport(fixture);

describe("usage report", () => {
  it("counts the exact duplicate once", () => {
    const rows = report.rows.filter(row => row.date === "2026-10-12" && row.service === "payments-api");
    expect(rows).toHaveLength(1);
    expect(rows[0].requests).toBe(92895);
    expect(report.notes.filter(note => note.kind === "duplicate")).toHaveLength(1);
  });

  it("quarantines the Oct 19 Payments-API record", () => {
    const rows = report.rows.filter(row => row.date === "2026-10-19");
    expect(rows.filter(row => row.service === "payments-api")).toEqual([
      expect.objectContaining({ requests: 95398, errors: 445, p95_ms: 183, cost_usd: 96.98 }),
    ]);
    expect(rows.some(row => row.service === "web-gateway")).toBe(false);
    expect(report.notes).toContainEqual(expect.objectContaining({
      kind: "quarantine", date: "2026-10-19", service: "Payments-API",
      row: expect.objectContaining({ requests: 588035 }),
    }));
  });

  it("skips null p95 while retaining the day's traffic", () => {
    const result = buildUsageReport(fixture.filter(row => row.date <= "2026-10-05"));
    const media = result.summary.find(item => item.service === "media-resize")!;
    expect(media.current).toMatchObject({ observedDays: 5, p95Days: 4, medianDailyP95Ms: 393.5 });
    expect(result.rows).toContainEqual(expect.objectContaining({
      date: "2026-10-05", service: "media-resize", p95_ms: null, requests: 56975,
    }));
  });

  it("excludes negative cost from both the sum and the cost day count", () => {
    const result = buildUsageReport(fixture.filter(row => row.date <= "2026-10-09"));
    const search = result.summary.find(item => item.service === "search")!;
    const includedCosts = fixture.filter(row =>
      row.service === "search" && row.date >= "2026-10-03" && row.date < "2026-10-09");
    expect(search.current).toMatchObject({ observedDays: 7, costDays: 6 });
    expect(search.current.averageDailyCostUsd).toBeCloseTo(
      includedCosts.reduce((total, row) => total + row.cost_usd, 0) / 6,
    );
    expect(result.notes).toContainEqual(expect.objectContaining({
      kind: "negative-cost", date: "2026-10-09", service: "search",
    }));
  });

  it("returns identical results with shuffled input", () => {
    const shuffled = [
      ...fixture.filter((_, index) => index % 2 === 0).reverse(),
      ...fixture.filter((_, index) => index % 2 === 1),
    ];
    expect(buildUsageReport(shuffled)).toEqual(report);
  });

  it("uses six observed days in the previous web-gateway week", () => {
    expect(report.windows).toEqual({
      previous: { start: "2026-10-17", end: "2026-10-23" },
      current: { start: "2026-10-24", end: "2026-10-30" },
    });
    const gateway = report.summary.find(item => item.service === "web-gateway")!;
    const previousRows = fixture.filter(row =>
      row.service === "web-gateway" && row.date >= "2026-10-17" && row.date <= "2026-10-23");
    expect(gateway.previous).toMatchObject({ observedDays: 6, costDays: 6 });
    expect(gateway.previous.averageDailyRequests).toBeCloseTo(
      previousRows.reduce((total, row) => total + row.requests, 0) / 6,
    );
    expect(gateway.previous.averageDailyCostUsd).toBeCloseTo(
      previousRows.reduce((total, row) => total + row.cost_usd, 0) / 6,
    );
  });
});

it("flags an error rate that more than doubles and omits a steady service", () => {
  const common = { region: "test-region", requests: 16, p95_ms: 100, cost_usd: 1 };
  const { summary } = buildUsageReport([
    { ...common, date: "2026-01-01", service: "regressing", errors: 1 },
    { ...common, date: "2026-01-08", service: "regressing", errors: 3 },
    { ...common, date: "2026-01-01", service: "steady", errors: 1 },
    { ...common, date: "2026-01-08", service: "steady", errors: 1 },
  ]);

  expect(getAttention(summary)).toEqual([
    { service: "regressing", elevated: [{ label: "Error rate", change: 200 }] },
  ]);
});
