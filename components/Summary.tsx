import type { buildUsageReport } from "../lib/usage";
import { changePercent, display, dollars, integer, percent } from "./usageFormat";

type Report = ReturnType<typeof buildUsageReport>;

function severity(change: number | null) {
  if (change === null) return undefined;
  if (change > 100) return "severe";
  if (change > 25) return "warning";
  return undefined;
}

function MetricCells({ previous, current, change, format, previousDays, currentDays, highlightChange = true }: {
  previous: number | null;
  current: number | null;
  change: number | null;
  format: (value: number) => string;
  previousDays: number;
  currentDays: number;
  highlightChange?: boolean;
}) {
  const status = highlightChange ? severity(change) : undefined;
  return <>
    <td className="group-start">
      {display(previous, format)}
      {previousDays < 7 && <small>{previousDays}/7 days</small>}
    </td>
    <td>
      {display(current, format)}
      {currentDays < 7 && <small>{currentDays}/7 days</small>}
    </td>
    <td className={status}>
      {display(change, value => changePercent.format(value / 100))}
    </td>
  </>;
}

function requestChange(previous: number | null, current: number | null) {
  return previous === null || previous === 0 || current === null
    ? null
    : 100 * (current - previous) / previous;
}

export function Summary({ summary }: { summary: Report["summary"] }) {
  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-label="Weekly summary">
      <table className="summary">
        <thead>
          <tr>
            <th scope="col" rowSpan={2}>Service</th>
            <th scope="colgroup" colSpan={3}>Error rate</th>
            <th scope="colgroup" colSpan={3}>Median p95</th>
            <th scope="colgroup" colSpan={3}>Avg daily cost</th>
            <th scope="colgroup" colSpan={3}>Avg daily requests</th>
          </tr>
          <tr>
            {["Error rate", "Median p95", "Avg daily cost", "Avg daily requests"].flatMap(metric =>
              ["Previous", "This week", "% change"].map(label => (
                <th scope="col" key={metric + label}>{label}</th>
              ))
            )}
          </tr>
        </thead>
        <tbody>
          {summary.map(({ service, previous, current, change }) => (
            <tr key={service}>
              <th scope="row">{service}</th>
              <MetricCells previous={previous.errorRate} current={current.errorRate}
                change={change.errorRate} format={percent.format}
                previousDays={previous.observedDays} currentDays={current.observedDays} />
              <MetricCells previous={previous.medianDailyP95Ms} current={current.medianDailyP95Ms}
                change={change.medianDailyP95Ms} format={value => integer.format(value) + " ms"}
                previousDays={previous.p95Days} currentDays={current.p95Days} />
              <MetricCells previous={previous.averageDailyCostUsd} current={current.averageDailyCostUsd}
                change={change.averageDailyCostUsd} format={dollars.format}
                previousDays={previous.costDays} currentDays={current.costDays} />
              <MetricCells previous={previous.averageDailyRequests} current={current.averageDailyRequests}
                change={requestChange(previous.averageDailyRequests, current.averageDailyRequests)}
                format={integer.format} previousDays={previous.observedDays} currentDays={current.observedDays}
                highlightChange={false} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
