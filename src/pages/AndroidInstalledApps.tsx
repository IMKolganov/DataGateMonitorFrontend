import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { GridColDef, GridPaginationModel } from "@mui/x-data-grid";
import { FaSync } from "react-icons/fa";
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
import { errorMessage } from "../utils/errorMessage";
import "../css/Settings.css";
import "../css/Table.css";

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

  const summaryQuery = useGetApiMobileInstalledAppsSummary(params, {
    query: { enabled: view === "apps" },
  });
  const devicesQuery = useGetApiMobileInstalledApps(params, {
    query: { enabled: view === "devices" },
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
    systemColumn,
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
    systemColumn,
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
      <p className="settings-item-description" style={{ marginBottom: 14, maxWidth: 980 }}>
        Apps installed on users' Android devices. Only devices whose owner agreed to share the list are here.
      </p>

      <div className="settings-item" style={{ marginBottom: 14, flexWrap: "wrap", gap: 8 }}>
        <span className="android-filter">
          <label htmlFor="android-apps-view">View</label>
          <select
            id="android-apps-view"
            className="input"
            value={view}
            onChange={(e) => showView(e.target.value as View)}
          >
            <option value="apps">By app</option>
            <option value="devices">By user and device</option>
          </select>
        </span>

        <span className="android-filter">
          <label htmlFor="android-apps-search">App</label>
          <input
            id="android-apps-search"
            type="text"
            className="input"
            placeholder="Name or package"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              toFirstPage();
            }}
          />
        </span>

        <span className="android-filter">
          <label htmlFor="android-apps-user">User</label>
          <input
            id="android-apps-user"
            type="text"
            className="input"
            placeholder="Name, email or id"
            value={userInput}
            onChange={(e) => {
              setUserInput(e.target.value);
              toFirstPage();
            }}
          />
        </span>

        <label>
          <input
            type="checkbox"
            checked={includeSystem}
            onChange={(e) => {
              setIncludeSystem(e.target.checked);
              toFirstPage();
            }}
          />{" "}
          System apps
        </label>

        <button type="button" className="btn secondary" onClick={() => void activeQuery.refetch()}>
          <FaSync className={`icon ${activeQuery.isFetching ? "icon-spin" : ""}`} aria-hidden /> Refresh
        </button>
      </div>

      {packageName && (
        <div className="settings-item" style={{ marginBottom: 14, gap: 8 }}>
          <span>
            Package: <code>{packageName}</code>
          </span>
          <button type="button" className="btn secondary" onClick={() => showView("devices")}>
            Clear
          </button>
        </div>
      )}

      {activeQuery.error ? (
        <p className="error-message" style={{ marginBottom: 14 }}>
          Failed to load installed apps: {errorMessage(activeQuery.error)}
        </p>
      ) : null}

      <CustomThemeProvider>
        <div
          className="data-grid-wrap"
          style={{ backgroundColor: "var(--bg-body)", padding: 10, borderRadius: 8 }}
        >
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
