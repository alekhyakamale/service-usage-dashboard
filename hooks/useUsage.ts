"use client";

import { useEffect, useState } from "react";
import type { buildUsageReport, getAttention, UsageRow } from "../lib/usage";

type Report = ReturnType<typeof buildUsageReport>;
type Payload = Pick<Report, "windows" | "summary" | "notes"> & {
  services: string[];
  attention: ReturnType<typeof getAttention>;
  rows?: UsageRow[];
};
type LoadState = { data?: Payload; error?: string };

export function useUsage(service?: string) {
  const [state, setState] = useState<LoadState>({});
  useEffect(() => {
    const controller = new AbortController();
    const query = service === undefined ? "" : "?" + new URLSearchParams({ service });
    async function load() {
      try {
        const response = await fetch("/api/usage" + query, { signal: controller.signal });
        if (!response.ok) {
          const body = await response.json().catch(() => null);
          throw new Error(body?.error ?? "Request failed (" + response.status + ").");
        }
        const data: Payload = await response.json();
        if (!controller.signal.aborted) setState({ data });
      } catch (error) {
        if (!controller.signal.aborted) {
          setState({ error: error instanceof Error ? error.message : "Request failed." });
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [service]);
  return state;
}
