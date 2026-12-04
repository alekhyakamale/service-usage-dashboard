import { expect, it } from "vitest";
import { GET } from "./route";

it("returns a 404 with a clear message for an unknown service", async () => {
  const response = GET(new Request("http://localhost/api/usage?service=unknown-api"));

  expect(response.status).toBe(404);
  expect(await response.json()).toEqual({ error: 'Unknown service: "unknown-api".' });
});
