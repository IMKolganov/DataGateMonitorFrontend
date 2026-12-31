import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { MockDataGrid, themeProviderMock } from "../../test/mockDataGrid";

const overview = vi.fn((_params: { from: string; to: string }) => ({
  data: {
    serversCreated: 4,
    blockedServers: 2,
    medianHoursToBlock: 20,
    incidents: 3,
    byVerdict: { blocked_for_probe: 2, server_down: 1 },
    byCause: { tcp: 3 },
    days: [{ date: "2026-12-30", serversCreated: 4, blocked: 2, incidents: 3 }],
    items: [],
  },
  error: null,
  isFetching: false,
  refetch: vi.fn(),
}));

vi.mock("../../components/ui/ThemeProvider.tsx", () => themeProviderMock);
vi.mock("../../components/ui/TableStyle.tsx", () => ({ default: MockDataGrid }));
vi.mock("../../api/orval/availability-check/availability-check", () => ({
  useGetApiAvailabilityCheckOverview: (params: { from: string; to: string }) => overview(params),
}));

import ServersTab from "./ServersTab";

describe("ServersTab", () => {
  it("shows totals and reasons for the overview period", () => {
    const from = new Date("2026-12-25T00:00:00Z");
    const to = new Date("2026-12-31T23:59:59Z");
    render(
      <MemoryRouter>
        <ServersTab from={from} to={to} />
      </MemoryRouter>,
    );

    expect(overview).toHaveBeenLastCalledWith({ from: from.toISOString(), to: to.toISOString() });
    expect(screen.getByText(/Blocked for the probe: 2, Server down: 1/)).toBeTruthy();
    expect(screen.getByText(/TCP port: 3/)).toBeTruthy();
    expect(screen.getByText("2026-12-30")).toBeTruthy();
  });
});
