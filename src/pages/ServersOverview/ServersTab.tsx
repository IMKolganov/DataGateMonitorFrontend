import { Link } from "react-router-dom";
import { keepPreviousData } from "@tanstack/react-query";
import type { GridColDef } from "@mui/x-data-grid";
import { FaBan, FaClock, FaPlusCircle, FaSignal } from "react-icons/fa";
import Grid from "../../components/ui/TableStyle.tsx";
import { Card } from "./StatsCards";
import ServersChart from "./ServersChart";
import CustomThemeProvider from "../../components/ui/ThemeProvider.tsx";
import { useGetApiAvailabilityCheckOverview } from "../../api/orval/availability-check/availability-check";
import type {
  AvailabilityCheckDtoAvailabilityIncidentDto,
  AvailabilityCheckResponsesAvailabilityOverviewResponse,
} from "../../api/orval/model";
import { errorMessage } from "../../utils/errorMessage";
import "../../css/Settings.css";
import "../../css/Table.css";
import "../../css/GridFilterBar.css";
import "../../css/ServerReport.css";

const VERDICTS: Record<string, string> = {
  blocked_for_probe: "Blocked for the probe",
  server_down: "Server down",
  dns_missing: "DNS record missing",
  unknown: "Unknown",
};

const CAUSES: Record<string, string> = {
  dns: "DNS",
  tcp: "TCP port",
  http: "HTTP",
  unknown: "Unknown",
};

const dateTime = (value: unknown) => (value ? new Date(String(value)).toLocaleString() : "—");

const breakdown = (counts: Record<string, number> | null | undefined, labels: Record<string, string>) =>
  Object.entries(counts ?? {})
    .map(([key, count]) => `${labels[key] ?? key}: ${count}`)
    .join(", ") || "—";

const columns: GridColDef[] = [
  {
    field: "serverName",
    headerName: "Server",
    flex: 0.25,
    minWidth: 200,
    renderCell: (cell) => {
      const row = cell.row as AvailabilityCheckDtoAvailabilityIncidentDto;
      return row.isServerDeleted ? (
        <span>{row.serverName} (deleted)</span>
      ) : (
        <Link to={`/servers/${row.vpnServerId}`}>{row.serverName}</Link>
      );
    },
  },
  { field: "serverCreatedAtUtc", headerName: "Created", width: 180, valueFormatter: dateTime },
  { field: "startedAtUtc", headerName: "Stopped answering", width: 180, valueFormatter: dateTime },
  { field: "recoveredAtUtc", headerName: "Recovered", width: 180, valueFormatter: dateTime },
  { field: "serverAgeHours", headerName: "Age, hours", type: "number", width: 110 },
  {
    field: "verdict",
    headerName: "Verdict",
    width: 190,
    valueFormatter: (value) => VERDICTS[String(value)] ?? String(value),
  },
  {
    field: "cause",
    headerName: "Failed step",
    width: 120,
    valueFormatter: (value) => CAUSES[String(value)] ?? String(value),
  },
  { field: "summary", headerName: "Probe message", flex: 0.35, minWidth: 280 },
];

/** Servers created and lost in the period chosen on the overview. */
export default function ServersTab({ from, to }: { from: Date; to: Date }) {
  const query = useGetApiAvailabilityCheckOverview(
    { from: from.toISOString(), to: to.toISOString() },
    { query: { placeholderData: keepPreviousData } },
  );
  // ogmMutator unwraps ApiResponse.data at runtime; Orval types still use the Api* wrapper.
  const data = query.data as unknown as AvailabilityCheckResponsesAvailabilityOverviewResponse | undefined;

  const activeDays = (data?.days ?? []).filter((d) => d.serversCreated || d.incidents).reverse();

  return (
    <div className="server-report">
      <p className="settings-item-description">
        Each outage is recorded at the first failed availability check. “Blocked for the probe” means the probe
        could not reach a server that the backend could, and the server has not recovered since.
      </p>

      {query.error ? (
        <p className="error-message">
          Failed to load server counts (periods of up to one year are supported): {errorMessage(query.error)}
        </p>
      ) : null}

      <div className="server-report-cards">
        <Card icon={FaPlusCircle} title="Servers created" value={data?.serversCreated ?? "—"} />
        <Card icon={FaBan} title="Servers blocked" value={data?.blockedServers ?? "—"} />
        <Card icon={FaClock} title="Median hours until blocked" value={data?.medianHoursToBlock ?? "—"} />
        <Card icon={FaSignal} title="Outages" value={data?.incidents ?? "—"} />
      </div>
      <div className="server-report-panel server-report-breakdown">
        <span>
          <strong>By verdict:</strong> {breakdown(data?.byVerdict, VERDICTS)}
        </span>
        <span>
          <strong>By failed step:</strong> {breakdown(data?.byCause, CAUSES)}
        </span>
      </div>

      {activeDays.length > 0 && <ServersChart days={data?.days ?? []} />}

      {activeDays.length > 0 && (
        <div className="server-report-panel">
          <table className="server-report-days">
            <thead>
              <tr>
                <th>Day (UTC)</th>
                <th>Created</th>
                <th>Blocked</th>
                <th>Outages</th>
              </tr>
            </thead>
            <tbody>
              {activeDays.map((day) => (
                <tr key={day.date}>
                  <td>{day.date}</td>
                  <td>{day.serversCreated}</td>
                  <td>{day.blocked}</td>
                  <td>{day.incidents}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <CustomThemeProvider>
        <div className="data-grid-wrap">
          <Grid
            gridId="availability-overview"
            rows={data?.items ?? []}
            columns={columns}
            initialState={{ pagination: { paginationModel: { page: 0, pageSize: 50 } } }}
            pageSizeOptions={[20, 50, 100]}
            loading={query.isFetching}
            disableRowSelectionOnClick
            localeText={{ noRowsLabel: "No outages recorded in this period." }}
          />
        </div>
      </CustomThemeProvider>
    </div>
  );
}
