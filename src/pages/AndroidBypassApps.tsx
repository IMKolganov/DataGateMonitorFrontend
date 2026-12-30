import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { GridColDef } from "@mui/x-data-grid";
import { FaPlus, FaSync, FaTrash } from "react-icons/fa";
import Grid from "../components/ui/TableStyle.tsx";
import CustomThemeProvider from "../components/ui/ThemeProvider.tsx";
import { getApiMobileInstalledAppsSummary } from "../api/orval/mobile/mobile";
import type {
  MobileResponsesInstalledAppSummary,
  MobileResponsesInstalledAppsSummaryResponse,
} from "../api/orval/model";
import { MAX_BYPASS_APPS, useBypassApps } from "../hooks/useBypassApps";
import { errorMessage } from "../utils/errorMessage";
import { parsePackageNames } from "../utils/parsePackageNames";
import "../css/Settings.css";
import "../css/Table.css";
import "../css/GridFilterBar.css";

type Row = {
  packageName: string;
  label: string;
  usersCount: number | null;
  devicesCount: number | null;
};

const SUMMARY_PAGE_SIZE = 500; // the API's maximum

/** Every reported app: with system ones there are more packages than one page holds. */
async function loadInstalledApps(signal: AbortSignal) {
  const apps: MobileResponsesInstalledAppSummary[] = [];
  for (let page = 1; ; page++) {
    const data = await getApiMobileInstalledAppsSummary(
      { Page: page, PageSize: SUMMARY_PAGE_SIZE, IncludeSystem: true },
      undefined,
      signal,
    );
    // ogmMutator unwraps ApiResponse.data at runtime; Orval types still use the Api* wrapper.
    const paged = (data as unknown as MobileResponsesInstalledAppsSummaryResponse).apps;
    const items = paged?.items ?? [];
    apps.push(...items);
    if (items.length === 0 || apps.length >= (paged?.totalCount ?? 0)) return apps;
  }
}

export default function AndroidBypassApps() {
  const bypass = useBypassApps();
  const [input, setInput] = useState("");

  // Names and popularity come from the collected app lists; an app nobody reported shows a dash.
  const installedQuery = useQuery({
    queryKey: ["android-installed-apps-all"],
    queryFn: ({ signal }) => loadInstalledApps(signal),
  });
  const known = new Map((installedQuery.data ?? []).map((app) => [app.packageName, app]));

  const rows: Row[] = bypass.packageNames.map((packageName) => {
    const app = known.get(packageName);
    return {
      packageName,
      label: app?.label || "—",
      usersCount: app?.usersCount ?? null,
      devicesCount: app?.devicesCount ?? null,
    };
  });

  const installedCount = rows.filter((row) => row.usersCount !== null).length;

  const { valid, invalid } = parsePackageNames(input);
  const fresh = valid.filter((name) => !bypass.has(name));

  const add = async () => {
    if (await bypass.add(fresh)) setInput("");
  };

  const columns: GridColDef[] = [
    { field: "label", headerName: "App", flex: 0.3, minWidth: 180 },
    { field: "packageName", headerName: "Package", flex: 0.45, minWidth: 260 },
    { field: "usersCount", headerName: "Users", type: "number", width: 110 },
    { field: "devicesCount", headerName: "Devices", type: "number", width: 110 },
    {
      field: "actions",
      headerName: "",
      width: 130,
      sortable: false,
      filterable: false,
      disableExport: true,
      renderCell: (cell) => (
        <button
          type="button"
          className="btn secondary"
          disabled={!bypass.ready}
          aria-label={`Remove ${(cell.row as Row).packageName}`}
          onClick={() => void bypass.remove((cell.row as Row).packageName)}
        >
          <FaTrash className="icon" aria-hidden /> Remove
        </button>
      ),
    },
  ];

  return (
    <div>
      <p className="settings-item-description android-page__intro">
        Apps the Android client keeps outside the VPN. The client adds the ones installed on the device to its split
        tunneling exclusions when it starts; a user can remove them or turn this off.
      </p>

      <div className="grid-filter-bar">
        <label className="grid-filter-bar__field">
          <span className="grid-filter-bar__label">Add packages</span>
          <textarea
            className="input android-bypass__input"
            rows={3}
            placeholder={"ru.sberbankmobile\nru.rostel"}
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
        </label>
        <p className="grid-filter-bar__hint">
          {input.trim()
            ? `${fresh.length} new, ${valid.length - fresh.length} already in the list` +
              (invalid.length ? `. Not package names, skipped: ${invalid.join(", ")}` : "")
            : "One per line or comma separated; a JSON list works too. Popular apps are easier to add from Installed apps."}
        </p>
        <div className="grid-filter-bar__actions">
          <button
            type="button"
            className="btn primary"
            disabled={!bypass.ready || fresh.length === 0}
            onClick={() => void add()}
          >
            <FaPlus className="icon" aria-hidden /> Add to list
          </button>
          <button type="button" className="btn secondary" onClick={() => void bypass.refetch()}>
            <FaSync className={`icon ${bypass.loading ? "icon-spin" : ""}`} aria-hidden /> Refresh
          </button>
          <span className="text-muted">
            {bypass.packageNames.length} of {MAX_BYPASS_APPS}
          </span>
        </div>
      </div>

      {installedQuery.data ? (
        <p className="settings-item-description">
          {installedCount} of {rows.length} are on users' devices; the rest have no name or counts yet.
        </p>
      ) : null}
      {installedQuery.error ? (
        <p className="error-message error-message--mb-8">
          Failed to load app names: {errorMessage(installedQuery.error)}
        </p>
      ) : null}

      {bypass.error ? (
        <p className="error-message error-message--mb-8">
          Failed to load the VPN bypass list: {errorMessage(bypass.error)}
        </p>
      ) : null}

      <CustomThemeProvider>
        <div className="data-grid-wrap">
          <Grid
            gridId="android-bypass-apps"
            rows={rows}
            columns={columns}
            getRowId={(r) => (r as Row).packageName}
            pageSizeOptions={[20, 50, 100]}
            initialState={{
              pagination: { paginationModel: { pageSize: 50 } },
              // The apps people actually have come first.
              sorting: { sortModel: [{ field: "usersCount", sort: "desc" }] },
            }}
            loading={bypass.loading}
            disableRowSelectionOnClick
            localeText={{ noRowsLabel: "The list is empty." }}
          />
        </div>
      </CustomThemeProvider>
    </div>
  );
}
