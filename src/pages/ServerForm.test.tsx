import { describe, expect, it, vi } from "vitest";
import { Route, Routes } from "react-router-dom";
import { fireEvent, screen } from "@testing-library/react";
import { renderWithProviders } from "../test/renderWithProviders";

vi.mock("react-toastify", () => ({ toast: { warning: vi.fn(), error: vi.fn(), success: vi.fn() } }));

const { editServerPayload, plans, update, saveConfig } = vi.hoisted(() => ({
  plans: vi.fn(),
  update: vi.fn(),
  saveConfig: vi.fn(),
  editServerPayload: {
    vpnServer: {
      id: 7,
      serverName: "Existing-7",
      apiUrl: "https://node.example",
      serverType: 0,
    },
  },
}));

vi.mock("../api/orval/vpn-servers/vpn-servers", () => ({
  useGetApiOpenVpnServersGetVpnServerId: (id: number) => ({
    data: id > 0 ? editServerPayload : undefined,
    isFetching: false,
    isLoading: false,
  }),
  usePostApiOpenVpnServersAdd: () => ({ mutateAsync: vi.fn(), isPending: false }),
  usePutApiOpenVpnServersUpdate: () => ({ mutateAsync: update, isPending: false }),
  getApiOpenVpnServersGetVpnServerId: vi.fn(),
  getApiOpenVpnServersGetMicroserviceInfoByUrl: vi.fn(),
  getApiOpenVpnServersPostSetupVpnServerIdStatus: vi.fn(),
  postApiOpenVpnServersPostSetupVpnServerIdStart: vi.fn(),
  getGetApiOpenVpnServersGetVpnServerIdQueryKey: (id: number) => ["server", id],
  getGetApiOpenVpnServersGetServerWithStatusVpnServerIdQueryKey: (id: number) => ["status", id],
}));

vi.mock("../api/orval/vpn-server-ovpn-file-config/vpn-server-ovpn-file-config", () => ({
  useGetApiOpenVpnConfigsGetVpnServerId: () => ({ data: undefined, isLoading: false }),
  usePostApiOpenVpnConfigsAddUpdate: () => ({ mutateAsync: saveConfig, isPending: false }),
}));

vi.mock("../api/orval/tags/tags", () => ({
  useGetApiTagsGetAll: () => ({ data: { tags: [] } }),
  usePostApiTagsCreate: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteApiTagsDeleteId: () => ({ mutate: vi.fn(), isPending: false }),
  getGetApiTagsGetAllQueryKey: () => ["tags"],
}));

vi.mock("../api/orval/quota-plan/quota-plan", () => ({
  usePostApiQuotaPlansGetAll: () => ({
    mutate: vi.fn(),
    isPending: false,
  }),
}));

vi.mock("../api/orval/quota-plan-allowed-server/quota-plan-allowed-server", () => ({
  useGetApiQuotaPlanAllowedServersGetByVpnServerIdVpnServerId: () =>
    plans() ?? { data: { items: [] }, isSuccess: true },
  postApiQuotaPlanAllowedServersCreate: vi.fn(),
  deleteApiQuotaPlanAllowedServersDeleteId: vi.fn(),
  getGetApiQuotaPlanAllowedServersGetByVpnServerIdVpnServerIdQueryKey: (id: number) => [
    "allowed",
    id,
  ],
}));

vi.mock("../api/orval/vpn-servers-v3/vpn-servers-v3", () => ({
  getGetApiV3OpenVpnServersGetAllWithStatusQueryKey: () => ["v3-servers"],
}));

import { toast } from "react-toastify";
import ServerForm from "./ServerForm";

describe("ServerForm", () => {
  const edit = () => renderWithProviders(
    <Routes><Route path="/servers/edit/:serverId" element={<ServerForm />} /></Routes>,
    { route: "/servers/edit/7" },
  );

  it("blocks saving after failed or malformed assignments and allows retry", () => {
    const refetch = vi.fn();
    plans.mockReturnValue({ isError: true, isFetched: true, refetch });
    const view = edit();
    expect(screen.getByRole("button", { name: /Update Server/ })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(refetch).toHaveBeenCalledOnce();
    view.unmount();
    plans.mockReturnValue({ isSuccess: true, data: {} });
    edit();
    expect(screen.getByRole("button", { name: /Update Server/ })).toBeDisabled();
    plans.mockReset();
  });

  it("keeps plan assignments and reports a partial save", async () => {
    plans.mockReturnValue({ isSuccess: true, data: { data: { items: [{ quotaPlanId: 3 }] } } });
    saveConfig.mockRejectedValueOnce(new Error("offline"));
    const { container } = edit();
    expect(container.querySelector('[name="isOnline"]')).toBeNull();
    fireEvent.change(container.querySelector('[name="vpnServerIp"]')!, { target: { value: "192.0.2.1" } });
    fireEvent.click(screen.getByRole("button", { name: /Update Server/ }));
    await vi.waitFor(() => expect(toast.warning).toHaveBeenCalledWith(expect.stringContaining("OpenVPN export config")));
    expect(update).toHaveBeenCalledWith({ data: expect.objectContaining({ quotaPlanIds: [3] }) });
    expect(toast.success).not.toHaveBeenCalled();
    plans.mockReset();
  });

  it("keeps edits when discarding changes is cancelled", () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    edit();
    fireEvent.change(screen.getByDisplayValue("Existing-7"), { target: { value: "Renamed" } });
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(confirm).toHaveBeenCalledOnce();
    expect(screen.getByDisplayValue("Renamed")).toBeInTheDocument();
    confirm.mockRestore();
  });

  it("mounts Add New Server form without network", () => {
    renderWithProviders(
      <Routes>
        <Route path="/servers/add" element={<ServerForm />} />
      </Routes>,
      { route: "/servers/add" },
    );

    expect(screen.getByRole("heading", { name: /Add New Server/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Server Name/i)).toBeInTheDocument();
  });

  it("shows API url label on add form", () => {
    renderWithProviders(
      <Routes>
        <Route path="/servers/add" element={<ServerForm />} />
      </Routes>,
      { route: "/servers/add" },
    );

    expect(screen.getByLabelText(/API url/i)).toBeInTheDocument();
  });

  it("mounts Edit Server form for existing id", async () => {
    renderWithProviders(
      <Routes>
        <Route path="/servers/edit/:serverId" element={<ServerForm />} />
      </Routes>,
      { route: "/servers/edit/7" },
    );

    expect(await screen.findByRole("heading", { name: /Edit Server/i })).toBeInTheDocument();
    expect(screen.getByDisplayValue("Existing-7")).toBeInTheDocument();
  });

  it("prefills Duplicate Server form from duplicateFrom query", async () => {
    renderWithProviders(
      <Routes>
        <Route path="/servers/add" element={<ServerForm />} />
      </Routes>,
      { route: "/servers/add?duplicateFrom=7" },
    );

    expect(await screen.findByRole("heading", { name: /Duplicate Server/i })).toBeInTheDocument();
    expect(screen.getByDisplayValue("Existing-7 (copy)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Create copy/i })).toBeInTheDocument();
  });

  it("offers Duplicate on the edit form", async () => {
    renderWithProviders(
      <Routes>
        <Route path="/servers/edit/:serverId" element={<ServerForm />} />
        <Route path="/servers/add" element={<div>Add form</div>} />
      </Routes>,
      { route: "/servers/edit/7" },
    );

    expect(await screen.findByRole("button", { name: /Duplicate/i })).toBeInTheDocument();
  });
});
