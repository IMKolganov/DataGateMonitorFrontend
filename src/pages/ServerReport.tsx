import { useState } from "react";
import { Link } from "react-router-dom";
import { keepPreviousData } from "@tanstack/react-query";
import type { GridColDef } from "@mui/x-data-grid";
import { FaBan, FaClock, FaPlusCircle, FaServer, FaSignal, FaSync } from "react-icons/fa";
import Grid from "../components/ui/TableStyle.tsx";
import { Card } from "./ServersOverview/StatsCards";
import CustomThemeProvider from "../components/ui/ThemeProvider.tsx";
import { useGetApiAvailabilityCheckOverview } from "../api/orval/availability-check/availability-check";
import type {
  AvailabilityCheckDtoAvailabilityIncidentDto,
  AvailabilityCheckResponsesAvailabilityOverviewResponse,
} from "../api/orval/model";
import { errorMessage } from "../utils/errorMessage";
import "../css/Settings.css";
import "../css/Table.css";
import "../css/GridFilterBar.css";
import "../css/ServerReport.css";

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

const PERIODS = [5, 7, 30, 90, 365];

const periodStart = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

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

export default function ServerReport() {
  const [period, setPeriod] = useState({ days: 30, from: periodStart(30) });

  const query = useGetApiAvailabilityCheckOverview(
    { from: period.from },
    { query: { placeholderData: keepPreviousData } },
  );
  // ogmMutator unwraps ApiResponse.data at runtime; Orval types still use the Api* wrapper.
  const data = query.data as unknown as AvailabilityCheckResponsesAvailabilityOverviewResponse | undefined;

  const activeDays = (data?.days ?? []).filter((d) => d.serversCreated || d.incidents).reverse();

  return (
    <div className="content-wrapper wide-table settings">
      <h2 className="settings-page__h2-with-icon">
        <FaServer className="icon" aria-hidden />
        Server report
      </h2>
      <div className="settings-divider" />
      <p className="settings-item-description">
        Each outage is recorded at the first failed availability check. “Blocked for the probe” means the probe
        could not reach a server that the backend could, and the server has not recovered since.
      </p>

      <div className="grid-filter-bar">
        <div className="grid-filter-bar__row">
          <div className="grid-filter-bar__fields">
            <label className="grid-filter-bar__field">
              <span className="grid-filter-bar__label">Period</span>
              <select
                className="input grid-filter-bar__input"
                value={period.days}
                onChange={(e) => {
                  const days = Number(e.target.value);
                  setPeriod({ days, from: periodStart(days) });
                }}
              >
                {PERIODS.map((days) => (
                  <option key={days} value={days}>
                    Last {days} days
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid-filter-bar__actions">
            <button type="button" className="btn secondary" onClick={() => void query.refetch()}>
              <FaSync className={`icon ${query.isFetching ? "icon-spin" : ""}`} aria-hidden /> Refresh
            </button>
          </div>
        </div>
      </div>

      {query.error ? (
        <p className="error-message error-message--mb-8">
          Failed to load the overview: {errorMessage(query.error)}
        </p>
      ) : null}

      <div className="server-report-cards">
        <Card icon={FaPlusCircle} title="Servers created" value={data?.serversCreated ?? "—"} />
        <Card icon={FaBan} title="Servers blocked" value={data?.blockedServers ?? "—"} />
        <Card icon={FaClock} title="Median hours until blocked" value={data?.medianHoursToBlock ?? "—"} />
        <Card icon={FaSignal} title="Outages" value={data?.incidents ?? "—"} />
      </div>
      <p>
        <strong>By verdict:</strong> {breakdown(data?.byVerdict, VERDICTS)}
        <br />
        <strong>By failed step:</strong> {breakdown(data?.byCause, CAUSES)}
      </p>

      {activeDays.length > 0 && (
        <div className="data-grid-wrap">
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
