"use client";

import { useUsage } from "../hooks/useUsage";
import { display, dollars, formatDate, integer } from "./usageFormat";

export function DailyUsage({ service }: { service: string }) {
  const { data, error } = useUsage(service);
  if (error) return <p role="alert">Could not load daily usage. {error}</p>;
  if (!data) return <p role="status">Loading daily usage…</p>;

  const days = [
    ...(data.rows ?? []).map(row => ({ date: row.date, region: row.region, row })),
    ...data.notes.filter(note => note.kind === "missing-day" && note.service === service)
      .map(({ date, region }) => ({ date, region, row: null })),
  ].sort((left, right) => left.date.localeCompare(right.date) || left.region.localeCompare(right.region));

  if (!days.length) return <p>No daily usage available.</p>;
  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-label={service + " daily usage"}>
      <table>
        <caption>{service} daily usage</caption>
        <thead>
          <tr>{["Date", "Region", "Requests", "Errors", "p95", "Cost"].map(label => (
            <th scope="col" key={label}>{label}</th>
          ))}</tr>
        </thead>
        <tbody>
          {days.map(({ date, region, row }) => (
            <tr key={date + region}>
              <th scope="row">{formatDate(date)}</th>
              <td>{region}</td>
              {row ? <>
                <td>{integer.format(row.requests)}</td>
                <td>{integer.format(row.errors)}</td>
                <td>{display(row.p95_ms, value => integer.format(value) + " ms")}</td>
                <td>{display(row.cost_usd, dollars.format)}</td>
              </> : <td colSpan={4} className="missing">Missing day</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
