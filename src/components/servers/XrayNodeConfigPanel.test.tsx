import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { XrayNodeConfigPanel } from "./XrayNodeConfigPanel";

describe("XrayNodeConfigPanel", () => {
    it("shows Unknown for nodes that do not report their config", () => {
        render(<XrayNodeConfigPanel node={null} />);
        expect(screen.getByTestId("xray-node-config").textContent).toContain("Unknown");
    });

    it("shows mode, xHTTP and active profile inbound", () => {
        render(
            <XrayNodeConfigPanel
                node={{
                    transportMode: "tls",
                    coreVersion: "26.10.21",
                    configSource: "generated",
                    xhttp: { requested: true, present: true, port: 2053, path: "/api/v1/update", mode: "auto" },
                    clientLinkTransportConfigured: "xhttp",
                    clientLinkTransportEffective: "xhttp",
                    acceptProxyProtocol: true,
                    inbounds: [{ tag: "vless-in", protocol: "vless", port: 443, network: "tcp", security: "tls" }],
                }}
                sameHostServices={[{ id: 2, name: "de1-ovpn", serverType: 0 }]}
            />,
        );
        const text = screen.getByTestId("xray-node-config").textContent ?? "";
        expect(text).toContain("TLS");
        expect(text).toContain("Enabled · port 2053 · path /api/v1/update · mode auto");
        expect(text).toContain("xHTTP inbound");
        expect(text).toContain("26.10.21");
        expect(text).toContain("vless-in");
        expect(screen.getByTestId("xray-node-same-host").textContent).toContain("OpenVPN (de1-ovpn)");
    });

    it("warns when xHTTP was requested but is not running", () => {
        render(<XrayNodeConfigPanel node={{ xhttp: { requested: true, present: false }, clientLinkTransportConfigured: "xhttp", clientLinkTransportEffective: "primary" }} />);
        const text = screen.getByTestId("xray-node-config").textContent ?? "";
        expect(text).toContain("NOT running");
        expect(text).toContain("downgraded");
    });
});
