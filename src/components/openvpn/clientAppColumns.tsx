import type { GridColDef } from "@mui/x-data-grid";
import { FaExclamationTriangle } from "react-icons/fa";
import type { ClientAppInfoDto } from "../../api/orvalModelShim";
import { formatClientApp } from "../../utils/openVpn/formatClientApp";

/** Row fields the columns read. */
export function clientAppRowFields(source: {
  clientApps?: ClientAppInfoDto[] | null;
  quotaPlanName?: string | null;
}) {
  const clientApps = source.clientApps ?? [];
  return {
    clientApps,
    clientApp: clientApps.map((app) => formatClientApp(app.raw)).join(", ") || "—",
    quotaPlan: source.quotaPlanName || "—",
  };
}

function ClientAppsCell({ apps }: { apps: ClientAppInfoDto[] }) {
  if (apps.length === 0) return <span>—</span>;

  return (
    <span>
      {apps.map((app, index) => {
        const warning = `Outdated DataGate app, latest is ${app.latestVersion}`;
        return (
          <span key={app.raw ?? index} title={app.raw ?? undefined}>
            {index > 0 ? ", " : ""}
            {app.isOutdated ? (
              <span role="img" aria-label={warning} title={warning} style={{ marginRight: 4 }}>
                <FaExclamationTriangle aria-hidden style={{ color: "#d29922", display: "inline-block", verticalAlign: "-2px" }} />
              </span>
            ) : null}
            {formatClientApp(app.raw)}
          </span>
        );
      })}
    </span>
  );
}

/** "Client" and "Quota plan" columns shared by the live sessions grid and the overview users grid. */
export const clientAppColumns: GridColDef[] = [
  {
    field: "clientApp",
    headerName: "Client",
    flex: 0.6,
    minWidth: 230,
    renderCell: (params) => (
      <ClientAppsCell apps={(params.row as { clientApps?: ClientAppInfoDto[] }).clientApps ?? []} />
    ),
  },
  { field: "quotaPlan", headerName: "Quota plan", width: 110 },
];
