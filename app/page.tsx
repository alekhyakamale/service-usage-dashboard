"use client";

import { useState } from "react";
import { DailyUsage } from "../components/DailyUsage";
import { Summary } from "../components/Summary";
import { changePercent, formatDate, formatRange } from "../components/usageFormat";
import { useUsage } from "../hooks/useUsage";

export default function Page() {
  const { data, error } = useUsage();
  const [service, setService] = useState("");
  const attention = data?.attention;

  return (
    <main>
      <header>
        <h1>Service usage</h1>
        {data?.windows && <dl className="date-ranges">
          <div><dt>Previous week</dt><dd>{formatRange(data.windows.previous)}</dd></div>
          <div><dt>This week</dt><dd>{formatRange(data.windows.current)}</dd></div>
        </dl>}
      </header>
      {error ? <p role="alert">Could not load service usage. {error}</p>
        : !data ? <p role="status">Loading service usage…</p>
        : !data.windows ? <p>No service usage available.</p>
        : <>
          <section aria-labelledby="attention">
            <h2 id="attention">Needs attention</h2>
            {attention?.length ? <ul className="attention-list">{attention.map(item => (
              <li key={item.service}><strong>{item.service}</strong> {item.elevated.map(({ label, change }) => label + " " + changePercent.format(change / 100)).join(" · ")}</li>
            ))}</ul> : <p>All services steady</p>}
          </section>
          <section aria-labelledby="summary">
            <h2 id="summary">Weekly summary</h2>
            <Summary summary={data.summary} />
          </section>
          <section>
            <label htmlFor="service">Service</label>
            <select id="service" value={service} onChange={event => setService(event.target.value)}>
              <option value="">All</option>
              {data.services.map(name => <option key={name}>{name}</option>)}
            </select>
            {service && <DailyUsage key={service} service={service} />}
          </section>
          <section aria-labelledby="data-notes">
            <h2 id="data-notes">Data notes</h2>
            {data.notes.length ? <ul className="notes">{data.notes.map((note, index) => (
              <li key={index}>
                <strong>{formatDate(note.date)} · {note.service} · {note.region}</strong>
                <span>{note.message}</span>
              </li>
            ))}</ul> : <p>No data exclusions.</p>}
          </section>
        </>}
    </main>
  );
}
