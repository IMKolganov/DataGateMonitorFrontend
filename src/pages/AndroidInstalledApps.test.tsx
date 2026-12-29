import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";
import type { GridColDef } from "@mui/x-data-grid";
import { MockDataGrid, themeProviderMock, type MockGridProps } from "../test/mockDataGrid";

const summary = vi.fn(() => ({
  data: { apps: { totalCount: 1, items: [{ packageName: "org.bank", label: "Bank", usersCount: 2 }] } },
  isFetching: false,
  refetch: vi.fn(),
}));
const refetch = vi.fn();
const devices = vi.fn(() => ({ data: undefined, error: null as Error | null, isFetching: false, refetch }));

vi.mock("../components/ui/ThemeProvider.tsx", () => themeProviderMock);
vi.mock("../components/ui/TableStyle.tsx", () => ({
  default: (props: MockGridProps) => {
    const columns = (props.columns ?? []) as GridColDef[];
    const actions = columns.filter((c) => ["actions", "bypass", "userName"].includes(c.field));
    return (
      <>
        <MockDataGrid {...props} />
        {props.rows?.map((row, index) => (
          <div key={index}>
            {actions.map((c) => (
              <span key={c.field}>{c.renderCell?.({ row } as never) as ReactNode}</span>
            ))}
          </div>
        ))}
      </>
    );
  },
}));
const bypass = { add: vi.fn(), remove: vi.fn(), has: vi.fn(() => false), ready: true };
vi.mock("../hooks/useBypassApps", () => ({ useBypassApps: () => bypass }));
vi.mock("../api/orval/mobile/mobile", () => ({
  useGetApiMobileInstalledAppsSummary: (...args: unknown[]) => summary(...(args as [])),
  useGetApiMobileInstalledApps: (...args: unknown[]) => devices(...(args as [])),
}));

import AndroidInstalledApps from "./AndroidInstalledApps";

const renderPage = () =>
  render(
    <MemoryRouter>
      <AndroidInstalledApps />
    </MemoryRouter>,
  );

const lastParams = (hook: typeof summary | typeof devices) =>
  (hook.mock.calls.at(-1) as unknown[])[0];

describe("AndroidInstalledApps", () => {
  beforeEach(() => {
    devices.mockReturnValue({ data: undefined, error: null, isFetching: false, refetch });
  });

  it("sends the filters and drills down from an app to its devices", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AndroidInstalledApps />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText("User"), "alice");
    await user.click(screen.getByLabelText("System apps"));
    await vi.waitFor(() =>
      expect(summary).toHaveBeenLastCalledWith(
        expect.objectContaining({ User: "alice", IncludeSystem: true, Page: 1 }),
        { query: expect.objectContaining({ enabled: true }) },
      ),
    );

    await user.selectOptions(screen.getByLabelText("View"), "devices");
    expect(devices).toHaveBeenLastCalledWith(
      expect.objectContaining({ User: "alice" }),
      { query: expect.objectContaining({ enabled: true }) },
    );
  });

  it("narrows to one package from the app list, links the owner and clears the filter", async () => {
    devices.mockReturnValue({
      data: { apps: { totalCount: 1, items: [{ id: 1, userId: 7, userName: "Alice" }] } },
      error: null,
      isFetching: false,
      refetch,
    } as never);
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole("button", { name: "Show" }));
    expect(lastParams(devices)).toMatchObject({ PackageName: "org.bank", Page: 1 });
    expect(screen.getByRole("link", { name: "Alice" })).toHaveAttribute("href", "/settings/users/7");

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(lastParams(devices)).toMatchObject({ PackageName: undefined });
  });

  it("asks the server for the next page and returns to the first one when a filter changes", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByTestId("next-page"));
    expect(lastParams(summary)).toMatchObject({ Page: 2, PageSize: 50 });

    await user.type(screen.getByLabelText("App"), "bank");
    await vi.waitFor(() => expect(lastParams(summary)).toMatchObject({ Page: 1, Search: "bank" }));
  });

  it("adds an app to the VPN bypass list and removes it again", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole("button", { name: /Add$/ }));
    expect(bypass.add).toHaveBeenCalledWith(["org.bank"]);

    bypass.has.mockReturnValue(true);
    await user.type(screen.getByLabelText("App"), "b");
    await user.click(screen.getByRole("button", { name: /Added/ }));
    expect(bypass.remove).toHaveBeenCalledWith("org.bank");
    bypass.has.mockReturnValue(false);
  });

  it("says when nothing matches and reloads on demand", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.selectOptions(screen.getByLabelText("View"), "devices");
    expect(screen.queryByRole("button", { name: "Clear" })).not.toBeInTheDocument();
    expect(screen.getByTestId("no-rows")).toHaveTextContent("No apps found.");

    await user.click(screen.getByRole("button", { name: /Refresh/ }));
    expect(refetch).toHaveBeenCalled();
  });

  it("shows why the list could not be loaded", async () => {
    devices.mockReturnValue({ data: undefined, error: new Error("boom"), isFetching: false, refetch });
    const user = userEvent.setup();
    renderPage();

    await user.selectOptions(screen.getByLabelText("View"), "devices");

    expect(screen.getByText(/Failed to load installed apps: boom/)).toBeInTheDocument();
  });
});
