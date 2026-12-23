import React from "react";
import {
    UNKNOWN_LABEL,
    describeInbound,
    describeKeepAlive,
    describeLinkTransport,
    describeXhttp,
    transportModeLabel,
    xhttpState,
    type SameHostService,
    type XrayNodeConfigView,
} from "../../utils/xray/xrayNodeConfig";
import { vpnServerTypeLabel } from "../../constants/vpnServerType";

interface Props {
    node?: XrayNodeConfigView | null;
    /** When the reported configuration last changed (ISO). */
    updatedAt?: string | null;
    sameHostServices?: SameHostService[];
    loading?: boolean;
}

const Row: React.FC<{ label: string; children: React.ReactNode; tone?: "ok" | "warn" }> = ({ label, children, tone }) => (
    <div className="detail-row">
        <div className="detail-row-main">
            <span className="detail-label">{label}</span>
            <span className={tone === "warn" ? "xray-node-warn" : undefined}>{children}</span>
        </div>
    </div>
);

/** Xray runtime configuration as reported by the node (no secrets). "Unknown" for nodes that do not report it. */
export const XrayNodeConfigPanel: React.FC<Props> = ({ node, updatedAt, sameHostServices = [], loading = false }) => {
    if (loading) return null;

    const xhttp = xhttpState(node);

    return (
        <section className="xray-node-config" aria-labelledby="xray-node-config-heading" data-testid="xray-node-config">
            <h3 id="xray-node-config-heading">Xray configuration</h3>

            {!node ? (
                <p className="xray-node-unknown">
                    {UNKNOWN_LABEL} — this node has not reported its Xray configuration yet. Update the Xray manager
                    on the node to see transport mode, xHTTP and profile settings here.
                </p>
            ) : (
                <div className="server-details">
                    <Row label="Transport mode:">{transportModeLabel(node.transportMode)}</Row>
                    <Row label="xHTTP inbound:" tone={xhttp === "inactive-requested" ? "warn" : undefined}>
                        {describeXhttp(node)}
                    </Row>
                    <Row
                        label="Issued profiles use:"
                        tone={
                            node.clientLinkTransportConfigured &&
                            node.clientLinkTransportEffective &&
                            node.clientLinkTransportConfigured !== node.clientLinkTransportEffective
                                ? "warn"
                                : undefined
                        }
                    >
                        {describeLinkTransport(node)}
                    </Row>
                    <Row label="Xray-core:">{node.coreVersion ?? UNKNOWN_LABEL}</Row>
                    <Row label="Config source:">
                        {node.configSource === "external"
                            ? "External config file"
                            : node.configSource === "generated"
                              ? "Generated (render-config.sh)"
                              : UNKNOWN_LABEL}
                    </Row>
                    <Row label="PROXY protocol:">{node.acceptProxyProtocol ? "Accepted (behind nginx stream)" : "Off"}</Row>
                    <Row label="TCP keepalive:">{describeKeepAlive(node)}</Row>
                    {node.onlineSessionStaleAfterSeconds != null && (
                        <Row label="Online session stale after:">
                            {node.onlineSessionStaleAfterSeconds === 0 ? "Off" : `${node.onlineSessionStaleAfterSeconds}s`}
                        </Row>
                    )}
                    {node.domain && <Row label="Domain / SNI:">{node.domain}</Row>}
                    {node.clientFlow && <Row label="Client flow:">{node.clientFlow}</Row>}
                    <Row label="DNS identity:">
                        {node.dnsIdentityEnabled
                            ? `On (${node.dnsIdentitySubnet ?? "—"} on ${node.dnsIdentityInterface ?? "—"})`
                            : "Off"}
                    </Row>
                    {node.blocklistRuleCount != null && (
                        <Row label="Blocklist rules:">{node.blocklistRuleCount > 0 ? node.blocklistRuleCount : "None"}</Row>
                    )}
                    {node.inbounds && node.inbounds.length > 0 && (
                        <div className="detail-row">
                            <div className="detail-row-main xray-node-inbounds">
                                <span className="detail-label">Inbounds:</span>
                                <ul>
                                    {node.inbounds.map((i) => (
                                        <li key={`${i.tag}:${i.port}`}>
                                            <strong>{i.tag ?? "inbound"}</strong> {i.protocol ?? ""} :{i.port ?? "?"} —{" "}
                                            {describeInbound(i)}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    )}
                    {node.configReadError && (
                        <Row label="Note:" tone="warn">
                            {node.configReadError}; values above come from the node environment and may differ from the running config.
                        </Row>
                    )}
                    {updatedAt && <Row label="Config changed:">{new Date(updatedAt).toLocaleString()}</Row>}
                </div>
            )}

            {sameHostServices.length > 0 && (
                <div className="detail-row" data-testid="xray-node-same-host">
                    <div className="detail-row-main">
                        <span className="detail-label">Same host also runs:</span>
                        <span>
                            {sameHostServices
                                .map((s) => `${vpnServerTypeLabel(s.serverType)} (${s.name})`)
                                .join(", ")}
                        </span>
                    </div>
                </div>
            )}
        </section>
    );
};

export default XrayNodeConfigPanel;
