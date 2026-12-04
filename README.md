# Service usage dashboard

## Run

Use Node.js 22.12+ on the 22.x line, or Node.js 24+.

```sh
npm install && npm run dev
```

Open <http://localhost:3000>. Run `npm test` for the Vitest suite and `npm run build` to check the production build.

## What the page shows

The dashboard compares the latest seven days with the preceding seven, anchored to the latest date in the data. Weekends run roughly 40% below weekdays, so whole weeks give each window the same weekday mix. Each service is compared with its own baseline. For example, p95 near 1,000 ms is typical for `reports`.

The summary shows error rate (total errors divided by total requests), median daily p95, average daily cost, and average daily requests. It ranks services by their worse relative change in error rate or p95. **Needs attention** flags a service when either metric more than doubles. Request changes stay neutral. The service dropdown opens a daily table, and **Data notes** lists exclusions.

## Data handling

| Issue | Handling |
| --- | --- |
| Missing p95 for `media-resize` on Oct 5 and `auth-api` on Oct 15 | Skip the nulls in latency calculations and retain the other fields. |
| `search` cost of −$130.28 on Oct 9 | Exclude the cost pending confirmation that it is a credit. Keep traffic and latency. |
| Exact `payments-api` duplicate on Oct 12 | Count the row once. |
| Conflicting `Payments-API` row on Oct 19 | Quarantine it and keep the canonical payments row. Leave Oct 19 missing for `web-gateway` pending source confirmation. |
| Out-of-order `ledger` row for Oct 25 | Sort daily rows by date without changing their values. |

**Assumptions.** The fixture has one region per service and one expected row per day in its date range. Requests and costs are averaged over days with valid observations, with coverage shown when it falls below seven. This leaves six days in the earlier `web-gateway` average. The median of daily p95 values describes a typical day's p95. Percentage change is unavailable when the previous value is zero or either week has no usable value.

## How I built it

Codex first proposed Python and plain JavaScript with peak error rate, peak p95, and 30-day spend. I chose Next.js App Router, TypeScript, and Vitest, and switched to per-service weekly comparisons. I asked for windows derived from the data and ranking that considers both errors and latency. I built in stages with Codex, starting with the cleaner and tests, then the API and page.
