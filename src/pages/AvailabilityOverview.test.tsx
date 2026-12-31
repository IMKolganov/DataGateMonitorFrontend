import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { MockDataGrid, themeProviderMock } from "../test/mockDataGrid";

const overview = vi.fn((_params: { from: string }) => ({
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

vi.mock("../components/ui/ThemeProvider.tsx", () => themeProviderMock);
vi.mock("../components/ui/TableStyle.tsx", () => ({ default: MockDataGrid }));
vi.mock("../api/orval/availability-check/availability-check", () => ({
  useGetApiAvailabilityCheckOverview: (params: { from: string }) => overview(params),
}));

import AvailabilityOverview from "./AvailabilityOverview";

describe("AvailabilityOverview", () => {
  it("shows totals and reasons, and asks for a new period", async () => {
    render(
      <MemoryRouter>
        <AvailabilityOverview />
      </MemoryRouter>,
    );

    expect(screen.getByText("Blocked for the probe: 2, Server down: 1")).toBeTruthy();
    expect(screen.getByText("TCP port: 3")).toBeTruthy();
    expect(screen.getByText("2026-12-30")).toBeTruthy();

    const before = overview.mock.calls.at(-1)![0].from;
    await userEvent.selectOptions(screen.getByRole("combobox"), "5");
    expect(overview.mock.calls.at(-1)![0].from > before).toBe(true);
  });
});
