import { describe, expect, it, vi, beforeEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../../test/renderWithProviders";

vi.mock("react-toastify", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const addClientLink = vi.fn();

vi.mock("../../api/orval/xray-client-links-v2/xray-client-links-v2", () => ({
  postApiV2XrayClientLinks: (...args: unknown[]) => addClientLink(...args),
}));

vi.mock("../../api/orval/user/user", () => ({
  useGetApiUsersGetAll: () => ({
    data: {
      users: [
        { id: 1, displayName: "Bob", email: "bob@example.com", externalId: "ext-42" },
        { id: 2, displayName: "No identity", email: "none@example.com", externalId: null },
      ],
    },
    isError: false,
  }),
}));

import AddXrayClientLink from "./AddXrayClientLink";

describe("AddXrayClientLink", () => {
  beforeEach(() => {
    addClientLink.mockReset();
    addClientLink.mockResolvedValue({});
  });

  it("posts issuedTo xrayClient with the typed common name and the chosen user's external id", async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    renderWithProviders(<AddXrayClientLink vpnServerId="9" onSuccess={onSuccess} />);

    await user.type(screen.getByLabelText(/common name/i), "user-cn");
    await user.selectOptions(screen.getByLabelText(/issue for user/i), "ext-42");
    await user.click(screen.getByRole("button", { name: /create client link/i }));

    await waitFor(() =>
      expect(addClientLink).toHaveBeenCalledWith({
        vpnServerId: 9,
        externalId: "ext-42",
        commonName: "user-cn",
        issuedTo: "xrayClient",
      }),
    );
    expect(onSuccess).toHaveBeenCalled();
  });

  it("lists only users that have an external id and refuses to submit without a chosen user", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AddXrayClientLink vpnServerId="9" onSuccess={vi.fn()} />);

    expect(screen.getByRole("option", { name: "Bob (bob@example.com)" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /No identity/ })).not.toBeInTheDocument();

    await user.type(screen.getByLabelText(/common name/i), "user-cn");
    await user.click(screen.getByRole("button", { name: /create client link/i }));

    expect(await screen.findByText(/select the user/i)).toBeInTheDocument();
    expect(addClientLink).not.toHaveBeenCalled();
  });
});
