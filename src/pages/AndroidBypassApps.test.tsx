import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { GridColDef } from "@mui/x-data-grid";
import { MockDataGrid, themeProviderMock, type MockGridProps } from "../test/mockDataGrid";

// Real query hooks, faked HTTP: the save logic is what matters here.
let stored: string[] = [];
let failLoad = false;
const put = vi.fn();

vi.mock("../api/mutator", () => ({
  ogmMutator: async ({
    url,
    method,
    data,
    params,
  }: {
    url: string;
    method: string;
    data?: { packageNames: string[] };
    params?: { Page: number };
  }) => {
    if (url.endsWith("summary")) {
      const app = params?.Page === 1 ? { packageName: "org.first" } : { packageName: "org.bank", label: "Bank", usersCount: 3 };
      return { apps: { totalCount: 2, items: [app] } };
    }
    if (method === "PUT") {
      put(data?.packageNames);
      stored = data?.packageNames ?? [];
    } else if (failLoad) {
      throw new Error("offline");
    }
    return { packageNames: stored };
  },
}));
vi.mock("react-toastify", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("../components/ui/ThemeProvider.tsx", () => themeProviderMock);
vi.mock("../components/ui/TableStyle.tsx", () => ({
  default: (props: MockGridProps) => {
    const actions = ((props.columns ?? []) as GridColDef[]).find((c) => c.field === "actions");
    return (
      <>
        <MockDataGrid {...props} />
        {props.rows?.map((row, index) => (
          <div key={index}>{actions?.renderCell?.({ row } as never) as ReactNode}</div>
        ))}
      </>
    );
  },
}));

import AndroidBypassApps from "./AndroidBypassApps";

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AndroidBypassApps />
    </QueryClientProvider>,
  );

describe("AndroidBypassApps", () => {
  beforeEach(() => {
    stored = ["org.bank"];
    failLoad = false;
    put.mockClear();
  });

  it("adds pasted packages to the current list, including ones added elsewhere meanwhile", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole("button", { name: "Remove org.bank" });
    stored = ["org.bank", "org.other"];

    await user.click(screen.getByLabelText("Add packages"));
    await user.paste('{ "packageNames": ["ru.rostel", "org.bank", "oops"] }');
    expect(screen.getByText(/1 new, 1 already in the list.*skipped: oops/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Add to list/ }));

    await vi.waitFor(() => expect(put).toHaveBeenCalledWith(["org.bank", "org.other", "ru.rostel"]));
    await vi.waitFor(() => expect(screen.getByLabelText("Add packages")).toHaveValue(""));
  });

  it("names apps found beyond the first page of the installed apps report", async () => {
    stored = ["org.bank", "org.nobody"];
    renderPage();

    expect(await screen.findByText(/1 of 2 are on users' devices/)).toBeInTheDocument();
  });

  it("removes one package", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole("button", { name: "Remove org.bank" }));

    await vi.waitFor(() => expect(put).toHaveBeenCalledWith([]));
  });

  it("does not save when the list cannot be loaded", async () => {
    failLoad = true;
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText(/Failed to load the VPN bypass list: offline/)).toBeInTheDocument();
    await user.type(screen.getByLabelText("Add packages"), "ru.rostel");
    expect(screen.getByRole("button", { name: /Add to list/ })).toBeDisabled();
    expect(put).not.toHaveBeenCalled();
  });
});
