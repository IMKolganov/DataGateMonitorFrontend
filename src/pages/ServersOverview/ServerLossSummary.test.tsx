import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const overview = vi.fn((_params: { from: string; to: string }) => ({
  data: { serversCreated: 7, blockedServers: 3, medianHoursToBlock: 12.5 },
}));

vi.mock("../../api/orval/availability-check/availability-check", () => ({
  useGetApiAvailabilityCheckOverview: (params: { from: string; to: string }) => overview(params),
}));

import ServerLossSummary from "./ServerLossSummary";

describe("ServerLossSummary", () => {
  it("counts the overview period and links to the report", () => {
    const from = new Date("2026-12-25T00:00:00Z");
    const to = new Date("2026-12-31T23:59:59Z");
    render(
      <MemoryRouter>
        <ServerLossSummary from={from} to={to} />
      </MemoryRouter>,
    );

    expect(overview).toHaveBeenCalledWith({ from: from.toISOString(), to: to.toISOString() });
    expect(screen.getByText("7")).toBeTruthy();
    expect(screen.getByText("3")).toBeTruthy();
    expect(screen.getByRole("link").getAttribute("href")).toBe("/server-report");
  });
});
