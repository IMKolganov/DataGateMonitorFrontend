// src/components/certs/CertificatesData.tsx
import React, { useEffect, useMemo } from "react";
import { FaCertificate, FaPlus } from "react-icons/fa";
import CertificatesTable from "./CertificatesTable.tsx";
import AddCertificate from "./AddCertificate.tsx";
import OpenVpnIssuedFilesSection from "./OpenVpnIssuedFilesSection.tsx";
import XrayClientLinksSection from "./XrayClientLinksSection.tsx";
import CertExpiryCheckPanel from "../certExpiry/CertExpiryCheckPanel.tsx";
import { toast } from "react-toastify";

import {
  useGetApiOpenVpnCertsVpnServerIdGetAll,
} from "../../api/orval/vpn-server-certs/vpn-server-certs.ts";

import type {
  GetAllCertificatesResponse,
  MonitorServerCertificate,
} from "../../api/orvalModelShim";
import axios from "axios";
import { errorMessage as baseErrorMessage } from "../../utils/errorMessage";
import { isHttpForbidden } from "../../utils/httpError";
import { ServerAccessDenied } from "../ServerAccessDenied";
import { pickArray } from "../../utils/pickPayloadArray.ts";
import "../../css/Settings.css";
import "../../css/ServerDetails.css";

interface Props {
  vpnServerId: string;
  stack?: "openvpn" | "xray";
}

function getErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err) && err.response?.data !== undefined) {
    const data = err.response.data;
    if (typeof data === "string") return data;
    if (typeof data === "object" && data !== null) {
      const r = data as Record<string, unknown>;
      const msg = r["message"] ?? r["title"];
      if (typeof msg === "string") return msg;
      const errors = r["errors"];
      if (Array.isArray(errors)) return errors.map(String).join(", ");
    }
  }
  return baseErrorMessage(err);
}

const CertificatesData: React.FC<Props> = ({ vpnServerId, stack = "openvpn" }) => {
  const numericId = useMemo(() => Number(vpnServerId), [vpnServerId]);
  const isValidId = Number.isFinite(numericId) && numericId > 0;
  const isXrayStack = stack === "xray";

  const certsQuery = useGetApiOpenVpnCertsVpnServerIdGetAll(
    isValidId ? numericId : (undefined as unknown as number),
    {
      query: { enabled: isValidId, staleTime: 10_000, retry: 1 },
    },
  );

  const certificates = pickArray(certsQuery.data as GetAllCertificatesResponse) as MonitorServerCertificate[];

  useEffect(() => {
    if (!isValidId) {
      toast.warn("VPN Server ID is missing or invalid", { toastId: "vpn-id-warn" });
    }
  }, [isValidId]);

  const certsAccessDenied = isValidId && certsQuery.isError && isHttpForbidden(certsQuery.error);

  useEffect(() => {
    if (certsQuery.isError && !isHttpForbidden(certsQuery.error)) {
      toast.error(`Failed to load certificates: ${getErrorMessage(certsQuery.error)}`, {
        toastId: "certs-load-error",
      });
    }
  }, [certsQuery.isError, certsQuery.error]);

  if (certsAccessDenied) {
    return <ServerAccessDenied />;
  }

  const refetchCerts = async () => {
    try {
      await certsQuery.refetch({ throwOnError: true });
    } catch (e) {
      toast.error(`Failed to refresh certificates: ${getErrorMessage(e)}`, { toastId: "certs-load-error" });
    }
  };

  return (
    <div className="certificates-page__content">
      {isXrayStack ? (
        <XrayClientLinksSection vpnServerId={vpnServerId} />
      ) : (
        <>
          <section className="certificates-page__section server-details__panel" aria-labelledby="cert-expiry-check-heading">
            <h3 id="cert-expiry-check-heading" className="settings-card__h3-with-icon">
              <FaCertificate className="icon" aria-hidden />
              <span>Certificate expiry check</span>
            </h3>
            <CertExpiryCheckPanel vpnServerId={numericId} showHistory={false} />
          </section>
          <OpenVpnIssuedFilesSection vpnServerId={vpnServerId} />
        </>
      )}

      <section
        className="certificates-page__section server-details__panel"
        aria-labelledby="certificates-list-heading"
      >
        <h3 id="certificates-list-heading" className="settings-card__h3-with-icon">
          <FaCertificate className="icon" aria-hidden />
          <span>{isXrayStack ? "Xray user certificates" : "Certificates"}</span>
        </h3>

        {isXrayStack ? (
          <p className="certificate-description certificates-page__add-block-desc" style={{ marginBottom: 12 }}>
            Optional: manage standalone certs on the node. Issuing a <strong>client link</strong> above also creates a
            user certificate via DataGateXRayManager.
          </p>
        ) : null}

        <div className="certificates-page__add-block">
          <h4 className="certificates-page__subtitle certificates-page__add-block-title">
            <FaPlus className="icon" aria-hidden />
            Add New Certificate
          </h4>
          <p className="certificate-description certificates-page__add-block-desc">
            Enter the <strong>Common Name (CN)</strong> for the new certificate and click &quot;Add Certificate&quot;.
          </p>

          <AddCertificate
            vpnServerId={vpnServerId}
            onSuccess={async () => {
              toast.success("Certificate added");
              await refetchCerts();
            }}
          />
        </div>

        {certsQuery.isError && (
          <div role="alert">
            Could not load certificates. The list may be out of date.{" "}
            <button type="button" className="btn secondary" disabled={certsQuery.isFetching}
              onClick={() => void refetchCerts()}>Retry</button>
          </div>
        )}

        <CertificatesTable
          certificates={certificates}
          vpnServerId={vpnServerId}
          loading={certsQuery.isFetching}
          onRevoke={async (count = 1) => {
            toast.success(
              count === 1 ? "Certificate revoked" : `${count} certificates revoked`,
              { toastId: "cert-revoked" },
            );
            await refetchCerts();
          }}
        />
      </section>
    </div>
  );
};

export default CertificatesData;
