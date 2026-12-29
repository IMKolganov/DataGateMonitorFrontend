import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { keepPreviousData } from "@tanstack/react-query";
import type { GridColDef, GridPaginationModel } from "@mui/x-data-grid";
import { FaCheck, FaPlus, FaSync } from "react-icons/fa";
import Grid from "../components/ui/TableStyle.tsx";
import CustomThemeProvider from "../components/ui/ThemeProvider.tsx";
import {
  useGetApiMobileInstalledApps,
  useGetApiMobileInstalledAppsSummary,
} from "../api/orval/mobile/mobile";
import type {
  MobileResponsesInstalledAppRow,
  MobileResponsesInstalledAppSummary,
  MobileResponsesInstalledAppsPageResponse,
  MobileResponsesInstalledAppsSummaryResponse,
} from "../api/orval/model";
import { useBypassApps } from "../hooks/useBypassApps";
import { errorMessage } from "../utils/errorMessage";
import "../css/Settings.css";
import "../css/Table.css";
import "../css/GridFilterBar.css";

type View = "apps" | "devices";

const FILTER_DELAY_MS = 300;

function useDebounced(value: string) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), FILTER_DELAY_MS);
    return () => clearTimeout(timer);
  }, [value]);
  return debounced.trim();
}

export default function AndroidInstalledApps() {
  const [view, setView] = useState<View>("apps");
  const [searchInput, setSearchInput] = useState("");
  const [userInput, setUserInput] = useState("");
  const [packageName, setPackageName] = useState("");
  const [includeSystem, setIncludeSystem] = useState(false);
  const [paginationModel, setPaginationModel] = useState<GridPaginationModel>({ page: 0, pageSize: 50 });

  const bypass = useBypassApps();
  const search = useDebounced(searchInput);
  const user = useDebounced(userInput);

  const toFirstPage = () => setPaginationModel((model) => ({ ...model, page: 0 }));

  const params = {
    Page: paginationModel.page + 1,
    PageSize: paginationModel.pageSize,
    Search: search || undefined,
    User: user || undefined,
    PackageName: packageName || undefined,
    IncludeSystem: includeSystem,
  };

  // Keep the last page while the next one loads: without it rowCount drops to 0
  // and the grid jumps back to the first page.
  const summaryQuery = useGetApiMobileInstalledAppsSummary(params, {
    query: { enabled: view === "apps", placeholderData: keepPreviousData },
  });
  const devicesQuery = useGetApiMobileInstalledApps(params, {
    query: { enabled: view === "devices", placeholderData: keepPreviousData },
  });

  const activeQuery = view === "apps" ? summaryQuery : devicesQuery;
  // ogmMutator unwraps ApiResponse.data at runtime; Orval types still use the Api* wrapper.
  const paged =
    view === "apps"
      ? (summaryQuery.data as unknown as MobileResponsesInstalledAppsSummaryResponse | undefined)?.apps
      : (devicesQuery.data as unknown as MobileResponsesInstalledAppsPageResponse | undefined)?.apps;

  const showView = (next: View, nextPackageName = "") => {
    setView(next);
    setPackageName(nextPackageName);
    toFirstPage();
  };

  const systemColumn: GridColDef = {
    field: "isSystemApp",
    headerName: "System",
    type: "boolean",
    width: 100,
    sortable: false,
  };

  // Sorting is off: the grid holds a single server page, so it could only reorder that page.
  const appColumns: GridColDef[] = [
    { field: "label", headerName: "App", flex: 0.3, minWidth: 180, sortable: false },
    { field: "packageName", headerName: "Package", flex: 0.4, minWidth: 260, sortable: false },
    { field: "usersCount", headerName: "Users", type: "number", width: 110, sortable: false },
    { field: "devicesCount", headerName: "Devices", type: "number", width: 110, sortable: false },
    ...(includeSystem ? [systemColumn] : []),
    {
      field: "bypass",
      headerName: "VPN bypass",
      width: 150,
      sortable: false,
      filterable: false,
      disableExport: true,
      renderCell: (cell) => {
        const name = (cell.row as MobileResponsesInstalledAppSummary).packageName ?? "";
        const added = bypass.has(name);
        return (
          <button
            type="button"
            className={`btn ${added ? "normal" : "secondary"}`}
            disabled={!bypass.ready}
            aria-pressed={added}
            title={added ? "Remove from the VPN bypass list" : "Add to the VPN bypass list"}
            onClick={() => void (added ? bypass.remove(name) : bypass.add([name]))}
          >
            {added ? <FaCheck className="icon" aria-hidden /> : <FaPlus className="icon" aria-hidden />}
            {added ? " Added" : " Add"}
          </button>
        );
      },
    },
    {
      field: "actions",
      headerName: "Who has it",
      width: 130,
      sortable: false,
      filterable: false,
      renderCell: (cell) => (
        <button
          type="button"
          className="btn secondary"
          onClick={() => showView("devices", (cell.row as MobileResponsesInstalledAppSummary).packageName ?? "")}
        >
          Show
        </button>
      ),
    },
  ];

  const deviceColumns: GridColDef[] = [
    {
      field: "userName",
      headerName: "User",
      flex: 0.25,
      minWidth: 160,
      sortable: false,
      renderCell: (cell) => {
        const row = cell.row as MobileResponsesInstalledAppRow;
        return <Link to={`/settings/users/${row.userId}`}>{row.userName || `#${row.userId}`}</Link>;
      },
    },
    { field: "userEmail", headerName: "Email", flex: 0.25, minWidth: 190, sortable: false },
    { field: "installationId", headerName: "Device (installation id)", flex: 0.25, minWidth: 200, sortable: false },
    { field: "label", headerName: "App", flex: 0.25, minWidth: 160, sortable: false },
    { field: "packageName", headerName: "Package", flex: 0.35, minWidth: 240, sortable: false },
    ...(includeSystem ? [systemColumn] : []),
    {
      field: "firstSeen",
      headerName: "First seen",
      width: 180,
      sortable: false,
      valueFormatter: (value) => (value ? new Date(String(value)).toLocaleString() : "—"),
    },
  ];

  return (
    <div>
      <p className="settings-item-description android-page__intro">
        Apps installed on users' Android devices. Only devices whose owner agreed to share the list are here.
      </p>

      <div className="grid-filter-bar android-page__filters">
        <div className="grid-filter-bar__row">
          <div className="grid-filter-bar__fields">
            <label className="grid-filter-bar__field">
              <span className="grid-filter-bar__label">View</span>
              <select
                className="input grid-filter-bar__input"
                value={view}
                onChange={(e) => showView(e.target.value as View)}
              >
                <option value="apps">By app</option>
                <option value="devices">By user and device</option>
              </select>
            </label>

            <label className="grid-filter-bar__field">
              <span className="grid-filter-bar__label">App</span>
              <input
                type="text"
                className="input grid-filter-bar__input"
                placeholder="Name or package"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  toFirstPage();
                }}
              />
            </label>

            <label className="grid-filter-bar__field">
              <span className="grid-filter-bar__label">User</span>
              <input
                type="text"
                className="input grid-filter-bar__input"
                placeholder="Name, email or id"
                value={userInput}
                onChange={(e) => {
                  setUserInput(e.target.value);
                  toFirstPage();
                }}
              />
            </label>

            <label className="checkbox-label android-page__check">
              <input
                type="checkbox"
                checked={includeSystem}
                onChange={(e) => {
                  setIncludeSystem(e.target.checked);
                  toFirstPage();
                }}
              />
              System apps
            </label>
          </div>

          <div className="grid-filter-bar__actions">
            <button type="button" className="btn secondary" onClick={() => void activeQuery.refetch()}>
              <FaSync className={`icon ${activeQuery.isFetching ? "icon-spin" : ""}`} aria-hidden /> Refresh
            </button>
          </div>
        </div>
      </div>

      {packageName && (
        <div className="settings-item">
          <span>
            Package: <code>{packageName}</code>
          </span>
          <button type="button" className="btn secondary" onClick={() => showView("devices")}>
            Clear
          </button>
        </div>
      )}

      {activeQuery.error ? (
        <p className="error-message error-message--mb-8">
          Failed to load installed apps: {errorMessage(activeQuery.error)}
        </p>
      ) : null}

      <CustomThemeProvider>
        <div className="data-grid-wrap">
          <Grid
            key={view}
            gridId={`android-installed-${view}`}
            rows={paged?.items ?? []}
            columns={view === "apps" ? appColumns : deviceColumns}
            getRowId={(r) =>
              view === "apps"
                ? String((r as MobileResponsesInstalledAppSummary).packageName)
                : Number((r as MobileResponsesInstalledAppRow).id)
            }
            rowCount={paged?.totalCount ?? 0}
            paginationMode="server"
            paginationModel={paginationModel}
            onPaginationModelChange={setPaginationModel}
            pageSizeOptions={[20, 50, 100]}
            loading={activeQuery.isFetching}
            disableColumnFilter
            disableRowSelectionOnClick
            localeText={{ noRowsLabel: "No apps found." }}
          />
        </div>
      </CustomThemeProvider>
    </div>
  );
}
