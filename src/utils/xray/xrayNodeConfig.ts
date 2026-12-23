/**
 * View helpers for the Xray runtime config a node reports (`xrayNode` on the server DTO).
 * Structural types on purpose: every field is optional because older nodes report none of it.
 */
export interface XrayInboundView {
    tag?: string | null;
    protocol?: string | null;
    port?: number | null;
    network?: string | null;
    security?: string | null;
    path?: string | null;
    mode?: string | null;
    alpn?: string[] | null;
    serverNames?: string[] | null;
    realityDest?: string | null;
    acceptProxyProtocol?: boolean;
}

export interface XrayNodeConfigView {
    configSource?: string | null;
    transportMode?: string | null;
    coreVersion?: string | null;
    acceptProxyProtocol?: boolean;
    tcpKeepAliveIdleSeconds?: number | null;
    tcpKeepAliveIntervalSeconds?: number | null;
    onlineSessionStaleAfterSeconds?: number | null;
    clientLinkTransportConfigured?: string | null;
    clientLinkTransportEffective?: string | null;
    xhttp?: {
        requested?: boolean;
        present?: boolean;
        tag?: string | null;
        port?: number | null;
        path?: string | null;
        mode?: string | null;
        security?: string | null;
    } | null;
    domain?: string | null;
    clientFlow?: string | null;
    dnsIdentityEnabled?: boolean;
    dnsIdentitySubnet?: string | null;
    dnsIdentityInterface?: string | null;
    blocklistRuleCount?: number | null;
    inbounds?: XrayInboundView[] | null;
    configReadError?: string | null;
}

export const UNKNOWN_LABEL = "Unknown";

export function transportModeLabel(mode: string | null | undefined): string {
    switch ((mode ?? "").toLowerCase()) {
        case "plain":
            return "Plain TCP (no TLS)";
        case "tls":
            return "TLS";
        case "reality":
            return "REALITY";
        case "":
            return UNKNOWN_LABEL;
        default:
            return mode as string;
    }
}

export type XhttpState = "active" | "inactive-requested" | "disabled" | "unknown";

/** active: inbound exists. inactive-requested: env asked for it but render-config skipped/rolled it back. */
export function xhttpState(node: XrayNodeConfigView | null | undefined): XhttpState {
    if (!node) return "unknown";
    if (node.xhttp?.present) return "active";
    if (node.xhttp?.requested) return "inactive-requested";
    return "disabled";
}

export function describeXhttp(node: XrayNodeConfigView | null | undefined): string {
    const state = xhttpState(node);
    if (state === "unknown") return UNKNOWN_LABEL;
    if (state === "disabled") return "Disabled";
    const x = node!.xhttp!;
    const details = [
        x.port != null ? `port ${x.port}` : null,
        x.path ? `path ${x.path}` : null,
        x.mode ? `mode ${x.mode}` : null,
    ].filter(Boolean);
    if (state === "inactive-requested") {
        return `Requested but NOT running (inbound was skipped — check node logs)${details.length ? `: ${details.join(", ")}` : ""}`;
    }
    return `Enabled${details.length ? ` · ${details.join(" · ")}` : ""}`;
}

export function describeLinkTransport(node: XrayNodeConfigView | null | undefined): string {
    if (!node) return UNKNOWN_LABEL;
    const configured = node.clientLinkTransportConfigured ?? null;
    const effective = node.clientLinkTransportEffective ?? configured;
    if (!effective) return UNKNOWN_LABEL;
    const label = (v: string) => (v === "xhttp" ? "xHTTP inbound" : "Primary inbound");
    if (configured && configured !== effective) {
        return `${label(effective)} (configured: ${configured}, downgraded because the xHTTP inbound is not running)`;
    }
    return label(effective);
}

export function describeInbound(i: XrayInboundView): string {
    const parts = [
        [i.network, i.security].filter((s) => s && s !== "none").join("+") || (i.network ?? "tcp"),
        i.path ? `path ${i.path}` : null,
        i.mode ? `mode ${i.mode}` : null,
        i.serverNames && i.serverNames.length > 0 ? `SNI ${i.serverNames.join(", ")}` : null,
        i.realityDest ? `dest ${i.realityDest}` : null,
        i.alpn && i.alpn.length > 0 ? `alpn ${i.alpn.join(",")}` : null,
        i.acceptProxyProtocol ? "PROXY protocol" : null,
    ].filter(Boolean);
    return parts.join(" · ");
}

export function describeKeepAlive(node: XrayNodeConfigView): string {
    const idle = node.tcpKeepAliveIdleSeconds;
    const interval = node.tcpKeepAliveIntervalSeconds;
    if (idle == null && interval == null) return "Off";
    return `idle ${idle ?? "—"}s, interval ${interval ?? "—"}s`;
}

export interface SameHostService {
    id: number;
    name: string;
    serverType?: number | null;
    isOnline?: boolean;
}

function hostOf(apiUrl: string | null | undefined): string | null {
    if (!apiUrl) return null;
    try {
        return new URL(apiUrl).hostname.toLowerCase() || null;
    } catch {
        return null;
    }
}

/** Other registered servers that share this server's API host (best-effort "same machine" signal). */
export function findSameHostServices(
    current: { id?: number | null; apiUrl?: string | null } | null | undefined,
    all: Array<{ id?: number | null; serverName?: string | null; serverType?: number | null; apiUrl?: string | null; isOnline?: boolean; isDeleted?: boolean }>,
): SameHostService[] {
    const host = hostOf(current?.apiUrl);
    if (!host) return [];
    return all
        .filter((s) => s.id != null && s.id !== current?.id && !s.isDeleted && hostOf(s.apiUrl) === host)
        .map((s) => ({
            id: s.id as number,
            name: s.serverName ?? `#${s.id}`,
            serverType: s.serverType,
            isOnline: s.isOnline,
        }));
}
