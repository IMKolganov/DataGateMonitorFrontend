import { describe, expect, it } from "vitest";
import {
    describeInbound,
    describeKeepAlive,
    describeLinkTransport,
    describeXhttp,
    findSameHostServices,
    transportModeLabel,
    xhttpState,
} from "./xrayNodeConfig";

describe("xrayNodeConfig", () => {
    it("labels transport modes and unknown", () => {
        expect(transportModeLabel("reality")).toBe("REALITY");
        expect(transportModeLabel("tls")).toBe("TLS");
        expect(transportModeLabel("plain")).toContain("Plain");
        expect(transportModeLabel(null)).toBe("Unknown");
    });

    it("describes xHTTP states", () => {
        expect(xhttpState(null)).toBe("unknown");
        expect(describeXhttp(null)).toBe("Unknown");
        expect(describeXhttp({ xhttp: { requested: false, present: false } })).toBe("Disabled");
        expect(
            describeXhttp({ xhttp: { requested: true, present: true, port: 2053, path: "/api/v1/update", mode: "auto" } }),
        ).toBe("Enabled · port 2053 · path /api/v1/update · mode auto");
        const inactive = { xhttp: { requested: true, present: false, port: 2053 } };
        expect(xhttpState(inactive)).toBe("inactive-requested");
        expect(describeXhttp(inactive)).toContain("NOT running");
    });

    it("explains a downgraded link transport", () => {
        expect(describeLinkTransport(null)).toBe("Unknown");
        expect(
            describeLinkTransport({ clientLinkTransportConfigured: "primary", clientLinkTransportEffective: "primary" }),
        ).toBe("Primary inbound");
        expect(
            describeLinkTransport({ clientLinkTransportConfigured: "xhttp", clientLinkTransportEffective: "xhttp" }),
        ).toBe("xHTTP inbound");
        expect(
            describeLinkTransport({ clientLinkTransportConfigured: "xhttp", clientLinkTransportEffective: "primary" }),
        ).toContain("downgraded");
    });

    it("describes inbounds and keepalive", () => {
        expect(
            describeInbound({ network: "xhttp", security: "tls", path: "/p", mode: "auto", alpn: ["h2"], acceptProxyProtocol: false }),
        ).toBe("xhttp+tls · path /p · mode auto · alpn h2");
        expect(describeInbound({ network: "tcp", security: "reality", serverNames: ["a.com"], realityDest: "a.com:443" })).toBe(
            "tcp+reality · SNI a.com · dest a.com:443",
        );
        expect(describeKeepAlive({})).toBe("Off");
        expect(describeKeepAlive({ tcpKeepAliveIdleSeconds: 60, tcpKeepAliveIntervalSeconds: 15 })).toBe("idle 60s, interval 15s");
    });

    it("finds other services on the same API host", () => {
        const all = [
            { id: 1, serverName: "xray", serverType: 1, apiUrl: "https://de1.example.com:5010/" },
            { id: 2, serverName: "ovpn", serverType: 0, apiUrl: "https://DE1.example.com:5011" },
            { id: 3, serverName: "other", serverType: 0, apiUrl: "https://nl1.example.com:5011" },
            { id: 4, serverName: "gone", serverType: 0, apiUrl: "https://de1.example.com:5012", isDeleted: true },
        ];
        expect(findSameHostServices(all[0], all)).toEqual([{ id: 2, name: "ovpn", serverType: 0, isOnline: undefined }]);
        expect(findSameHostServices({ id: 9, apiUrl: "not a url" }, all)).toEqual([]);
        expect(findSameHostServices(undefined, all)).toEqual([]);
    });
});
