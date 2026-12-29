import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MockDataGrid, themeProviderMock } from "../test/mockDataGrid";

vi.mock("../components/ui/ThemeProvider.tsx", () => themeProviderMock);
vi.mock("../components/ui/TableStyle.tsx", () => ({ default: MockDataGrid }));
vi.mock("../api/apirequest", () => ({ getApiBaseUrlResolved: async () => "http://test.local" }));
vi.mock("axios", () => {
  const report = (id: number, appVersion: string, kind: string, device: string, message: string) => ({
    id,
    receivedAt: "2024-01-01T00:00:00Z",
    appProcess: `process-${id}`,
    fileName: `${id}.txt`,
    parseStatus: "ok",
    appVersion,
    kind,
    device,
    message,
  });
  return {
    default: {
      get: vi.fn(async () => ({
        data: [
          report(1, "1.0.22", "crash", "Pixel 7", "boom one"),
          report(2, "1.0.23", "anr", "Pixel 8", "boom two"),
          report(3, "1.0.23", "crash", "Galaxy", "other"),
        ],
      })),
    },
  };
});

import AndroidCrashReportsSettings from "./AndroidCrashReportsSettings";

const shownRows = () => Array.from(screen.getByTestId("grid-rows").children, (li) => li.textContent);

async function renderLoaded() {
  localStorage.setItem("token", "t");
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AndroidCrashReportsSettings />
    </QueryClientProvider>,
  );
  await waitFor(() => expect(shownRows()).toHaveLength(3));
}

describe("AndroidCrashReportsSettings filters", () => {
  beforeEach(() => localStorage.clear());

  it("filters by version and kind together", async () => {
    const user = userEvent.setup();
    await renderLoaded();

    await user.selectOptions(screen.getByLabelText("Version"), "1.0.23");
    expect(shownRows()).toEqual(["process-2", "process-3"]);

    await user.selectOptions(screen.getByLabelText("Kind"), "crash");
    expect(shownRows()).toEqual(["process-3"]);
  });

  it.each([
    ["Device", "pixel", ["process-1", "process-2"]],
    ["Search", "BOOM T", ["process-2"]],
    ["Filter by process", "process-3", ["process-3"]],
  ])("filters by %s ignoring case", async (label, text, expected) => {
    const user = userEvent.setup();
    await renderLoaded();

    await user.type(screen.getByLabelText(label), text);

    expect(shownRows()).toEqual(expected);
  });
});
