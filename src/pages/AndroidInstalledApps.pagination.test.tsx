import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

// Real grid and real query hooks: only the HTTP layer is faked.
const request = vi.fn(async ({ params }: { params?: { Page?: number } }) => {
  await new Promise((resolve) => setTimeout(resolve, 20));
  const page = params?.Page ?? 1;
  return { apps: { totalCount: 120, items: [{ packageName: `org.page${page}`, label: `Page ${page}` }] } };
});

vi.mock("../api/mutator", () => ({
  ogmMutator: (...args: unknown[]) => {
    const [first, second] = args as [unknown, object?];
    return request((typeof first === "string" ? { url: first, ...second } : first) as never);
  },
}));

vi.mock("../contexts/useTheme", () => ({ useTheme: () => ({ theme: "dark" }) }));

// jsdom has no layout, so the real grid needs virtualization off to draw rows.
vi.mock("../components/ui/TableStyle.tsx", async () => {
  const { DataGrid } = await import("@mui/x-data-grid");
  return {
    default: ({ gridId, ...props }: Record<string, unknown>) => (
      <DataGrid key={String(gridId)} {...(props as object)} columns={props.columns as never} autoHeight disableVirtualization />
    ),
  };
});

import AndroidInstalledApps from "./AndroidInstalledApps";

describe("AndroidInstalledApps pagination", () => {
  it("stays on the next page while the server is answering", async () => {
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter>
          <AndroidInstalledApps />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await screen.findByText("org.page1");
    await user.click(screen.getByRole("button", { name: /next page/i }));

    await screen.findByText("org.page2");
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(screen.getByText("org.page2")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("org.page1")).not.toBeInTheDocument());
  });
});
