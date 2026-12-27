import { describe, expect, it, vi } from "vitest";
import { toast } from "react-toastify";
import { fireEvent, screen } from "@testing-library/react";
import { renderWithProviders } from "../../test/renderWithProviders";

vi.mock("react-toastify", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("./CertificatesTable.tsx", () => ({ default: () => <div data-testid="certs-table" /> }));
const refetch = vi.hoisted(() => vi.fn());
vi.mock("./AddCertificate.tsx", () => ({
  default: ({ onSuccess }: { onSuccess: () => Promise<void> }) => <button onClick={onSuccess}>Add</button>,
}));
vi.mock("./OpenVpnIssuedFilesSection.tsx", () => ({
  default: () => <div data-testid="ovpn-files" />,
}));
vi.mock("./XrayClientLinksSection.tsx", () => ({
  default: () => <div data-testid="xray-links" />,
}));
vi.mock("../certExpiry/CertExpiryCheckPanel.tsx", () => ({
  default: () => <div data-testid="cert-expiry" />,
  CertExpiryCheckPanel: () => <div data-testid="cert-expiry" />,
}));

vi.mock("../../api/orval/vpn-server-certs/vpn-server-certs.ts", () => ({
  useGetApiOpenVpnCertsVpnServerIdGetAll: () => ({
    data: { certificates: [] },
    isLoading: false,
    isFetching: false,
    isError: false,
    error: null,
    refetch,
  }),
}));

import CertificatesData from "./CertificatesData";

describe("CertificatesData", () => {
  it("renders OpenVPN certificates chrome", () => {
    renderWithProviders(<CertificatesData vpnServerId="8" stack="openvpn" />);
    expect(screen.getByText("Certificates")).toBeInTheDocument();
    expect(screen.getByTestId("certs-table")).toBeInTheDocument();
    expect(screen.getByTestId("ovpn-files")).toBeInTheDocument();
  });

  it("reports failed refresh separately from successful creation", async () => {
    refetch.mockRejectedValueOnce(new Error("offline"));
    renderWithProviders(<CertificatesData vpnServerId="8" />);
    fireEvent.click(screen.getByText("Add"));
    await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith(
      expect.stringContaining("Failed to refresh certificates"), expect.anything(),
    ));
    expect(refetch).toHaveBeenCalledWith({ throwOnError: true });
    expect(toast.success).toHaveBeenCalledExactlyOnceWith("Certificate added");
  });

  it("renders Xray client links chrome", () => {
    renderWithProviders(<CertificatesData vpnServerId="8" stack="xray" />);
    expect(screen.getByText("Xray user certificates")).toBeInTheDocument();
    expect(screen.getByTestId("xray-links")).toBeInTheDocument();
  });
});
