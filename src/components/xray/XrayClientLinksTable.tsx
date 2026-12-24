import React, { useState, useCallback, useMemo, useEffect } from "react";
import type { GridColDef, GridRowSelectionModel } from "@mui/x-data-grid";
import Grid from "../ui/TableStyle.tsx";
import CustomThemeProvider from "../ui/ThemeProvider.tsx";
import type {
  XrayClientLinksRequestsDownloadXrayClientLinkRequest as DownloadXrayClientLinkRequest,
  XrayClientLinksRequestsRevokeXrayClientLinkRequest as RevokeXrayClientLinkRequest,
  XrayClientLinksResponsesDownloadXrayClientLinkResponse as DownloadXrayClientLinkResponse,
  XrayClientLinksResponsesDtoIssuedXrayClientLinkDto as IssuedXrayClientLinkDto,
  ApiXrayClientLinksResponsesDownloadXrayClientLinkResponse as DownloadXrayClientLinkResponseApiResponse,
} from "../../api/orvalModelShim";
import {
  postApiV2XrayClientLinksDownload,
  postApiV2XrayClientLinksRevoke,
} from "../../api/orval/xray-client-links-v2/xray-client-links-v2";
import { FaBan, FaDownload } from "react-icons/fa";
import { toast } from "react-toastify";
import { formatDateWithOffset } from "../../utils/utils.ts";
import { getCurrentUser, isAdmin } from "../../utils/auth/authSelectors";
import { usePersistedPageSize } from "../../hooks/usePersistedPageSize";
import { unwrapXrayClientLinkRow, type XrayClientLinkRowInput } from "../../utils/xrayClientLinkRow";
import { GridRowActions, RowActionButton } from "../ui/GridRowActions.tsx";
import {
  collectSelectedOnPage,
  emptyGridSelection,
  slicePageRows,
} from "../../utils/gridPageSelection";
import "../../css/Table.css";

import { useConfirm } from "../../components/ui/ConfirmDialog";
const safeFormatDate = (input?: string | null): string => {
  if (!input) return "";
  const date = new Date(input);
  return isNaN(date.getTime()) ? "Invalid date" : formatDateWithOffset(date);
};

function revokeErrorMessage(err: unknown): string {
  const e = err as { response?: { data?: { message?: string } }; message?: string };
  return e.response?.data?.message || e.message || "Error revoking client link.";
}

interface Props {
  links: XrayClientLinkRowInput[];
  vpnServerId: string;
  onRevoke: (count?: number) => Promise<void> | void;
  loading: boolean;
}

type LinkRow = {
  id: string;
  numericId: number | null;
  externalId: string;
  commonName: string;
  fileName: string;
  filePath: string;
  issuedAt: string;
  issuedTo: string;
  certFilePath: string;
  keyFilePath: string;
  isRevoked: boolean | undefined;
  message: string;
  lastUpdate: string;
  createDate: string;
};

const XrayClientLinksTable: React.FC<Props> = ({ links, vpnServerId, onRevoke, loading }) => {
  const confirm = useConfirm();
  const [searchQuery, setSearchQuery] = useState("");
  const [issuedToFilter, setIssuedToFilter] = useState("");
  const [bulkProgress, setBulkProgress] = useState<{ done: number; total: number } | null>(null);
  const bulkRevoking = bulkProgress !== null;
  const canRevokeAll = isAdmin(getCurrentUser());
  const [rowSelectionModel, setRowSelectionModel] = useState<GridRowSelectionModel>(emptyGridSelection);
  const [gridPage, setGridPage] = useState(0);
  const [pageSize, setPageSize] = usePersistedPageSize(`xray-client-links:${vpnServerId}`, 10, "5,10,20,100");

  const items: IssuedXrayClientLinkDto[] = useMemo(() => {
    const arr = Array.isArray(links) ? links : [];
    return arr
      .map(unwrapXrayClientLinkRow)
      .filter((x): x is IssuedXrayClientLinkDto => !!x && (x.id != null || x.commonName != null));
  }, [links]);

  useEffect(() => {
    setRowSelectionModel(emptyGridSelection());
  }, [searchQuery, issuedToFilter, gridPage, pageSize, vpnServerId]);

  const allRows: LinkRow[] = useMemo(
    () =>
      items.map((row, index) => {
        const id = row.id != null ? String(row.id) : `${row.commonName ?? "cn"}-${index}`;
        return {
          id,
          numericId: row.id != null ? Number(row.id) : null,
          externalId: row.externalId || "",
          commonName: row.commonName || "",
          fileName: row.fileName || "",
          filePath: row.filePath || "",
          issuedAt: safeFormatDate(row.issuedAt),
          issuedTo: row.issuedTo || "",
          certFilePath: row.certFilePath || "",
          keyFilePath: row.keyFilePath || "",
          isRevoked: row.isRevoked,
          message: row.message || "",
          lastUpdate: safeFormatDate(row.lastUpdate),
          createDate: safeFormatDate(row.createDate),
        };
      }),
    [items],
  );

  const rows = useMemo(() => {
    return allRows.filter((x) => {
      const byCN = x.commonName.toLowerCase().includes(searchQuery.toLowerCase());
      const byIssuedTo =
        issuedToFilter === "" || x.issuedTo.toLowerCase().includes(issuedToFilter.toLowerCase());
      return byCN && byIssuedTo;
    });
  }, [allRows, searchQuery, issuedToFilter]);

  const activeRows = useMemo(
    () => allRows.filter((row) => !row.isRevoked && row.numericId != null),
    [allRows],
  );

  const pageRows = useMemo(() => slicePageRows(rows, gridPage, pageSize), [rows, gridPage, pageSize]);

  const selectedActiveRows = useMemo(
    () =>
      collectSelectedOnPage(
        rowSelectionModel,
        pageRows,
        (row) => !row.isRevoked && row.numericId != null,
      ),
    [rowSelectionModel, pageRows],
  );

  const clearSelection = useCallback(() => setRowSelectionModel(emptyGridSelection()), []);

  const handleRevokeMany = useCallback(
    async (targets: LinkRow[], confirmMessage?: string) => {
      const unique = targets.filter((r) => r.numericId != null && !r.isRevoked);
      if (unique.length === 0) return;

      const labels = unique.map((r) => r.commonName || r.fileName || String(r.numericId));
      const preview =
        labels.length <= 5
          ? labels.join(", ")
          : `${labels.slice(0, 3).join(", ")} and ${labels.length - 3} more`;
      const confirmed = (await confirm({ message: confirmMessage ??
          (unique.length === 1
            ? `Revoke VLESS client link for ${labels[0]}?`
            : `Revoke ${unique.length} VLESS client links?\n\n${preview}\n\nThis cannot be undone.`), tone: "danger", title: "Revoke", confirmLabel: "Revoke" }));
      if (!confirmed) return;

      setBulkProgress({ done: 0, total: unique.length });
      try {
        const failures: string[] = [];
        for (const row of unique) {
          try {
            const data: RevokeXrayClientLinkRequest = {
              vpnServerId: Number(vpnServerId),
              issuedXrayClientLinkId: row.numericId!,
              commonName: row.commonName,
            };
            await postApiV2XrayClientLinksRevoke(data);
          } catch (err: unknown) {
            failures.push(`${row.commonName || row.id}: ${revokeErrorMessage(err)}`);
          }
          setBulkProgress((p) => p && { ...p, done: p.done + 1 });
        }

        const succeeded = unique.length - failures.length;
        clearSelection();

        if (succeeded > 0) {
          await onRevoke(succeeded);
        }
        if (failures.length > 0) {
          toast.error(
            failures.length === 1
              ? failures[0]
              : `Failed to revoke ${failures.length} of ${unique.length} client links.`,
          );
        }
      } finally {
        setBulkProgress(null);
      }
    },
    [vpnServerId, onRevoke, clearSelection, confirm],
  );

  const handleRevoke = useCallback(
    async (row: LinkRow) => {
      await handleRevokeMany([row]);
    },
    [handleRevokeMany],
  );

  const handleBulkRevoke = useCallback(async () => {
    await handleRevokeMany(selectedActiveRows);
  }, [handleRevokeMany, selectedActiveRows]);

  // Uses allRows on purpose: search filters and paging must not leave anything active.
  const handleRevokeAll = useCallback(async () => {
    await handleRevokeMany(
      activeRows,
      `Revoke ALL ${activeRows.length} active VLESS client links on this server?\n\n` +
        "Every client loses access until a new link is issued. Search filters are ignored.\n\n" +
        "If the server IP changed, update it in the server settings first so new links use the new address.\n\n" +
        "This cannot be undone.",
    );
  }, [handleRevokeMany, activeRows]);

  const handleDownload = useCallback(
    async (issuedFileId: number) => {
      try {
        const payload: DownloadXrayClientLinkRequest = {
          vpnServerId: Number(vpnServerId),
          issuedXrayClientLinkId: issuedFileId,
        };
        const apiResult = (await postApiV2XrayClientLinksDownload(payload)) as
          | DownloadXrayClientLinkResponseApiResponse
          | DownloadXrayClientLinkResponse;

        const resp: DownloadXrayClientLinkResponse | undefined =
          (apiResult as DownloadXrayClientLinkResponseApiResponse)?.data ??
          (apiResult as DownloadXrayClientLinkResponse);

        const b64 = resp?.content ?? null;
        if (!b64) throw new Error("No file content received.");

        const raw = atob(b64);
        const bytes = new Uint8Array([...raw].map((c) => c.charCodeAt(0)));

        const fileName = resp?.issuedXrayClientLink?.fileName ?? `client_${issuedFileId}.txt`;
        const mime = /\.(txt|json)$/i.test(fileName)
          ? "text/plain;charset=utf-8"
          : "application/octet-stream";
        const blob = new Blob([bytes], { type: mime });

        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);

        toast.success("Downloaded.");
      } catch (err: unknown) {
        const e = err as { response?: { data?: { message?: string } }; message?: string };
        toast.error(e.response?.data?.message || e.message || "Error downloading file.");
      }
    },
    [vpnServerId],
  );

  const busy = loading || bulkRevoking;

  const columns: GridColDef[] = [
    { field: "id", headerName: "ID", width: 110 },
    { field: "externalId", headerName: "External ID", flex: 1, minWidth: 120 },
    { field: "commonName", headerName: "Common Name", flex: 1, minWidth: 160 },
    { field: "fileName", headerName: "File Name", flex: 1, minWidth: 160 },
    { field: "issuedAt", headerName: "Issued", flex: 0.8, minWidth: 140 },
    {
      field: "isRevoked",
      headerName: "Status",
      flex: 0.6,
      minWidth: 120,
      renderCell: (params) => (params.value ? "Revoked" : "Active"),
    },
    {
      field: "actions",
      headerName: "Actions",
      width: 110,
      sortable: false,
      filterable: false,
      renderCell: (params) => {
        const row = params.row as LinkRow;
        return (
          <GridRowActions>
            {!row.isRevoked && row.numericId != null && (
              <RowActionButton
                variant="danger"
                title="Revoke"
                disabled={busy}
                onClick={() => void handleRevoke(row)}
                icon={<FaBan className="icon" />}
              />
            )}
            {row.numericId != null && (
              <RowActionButton
                title="Download client link file"
                disabled={bulkRevoking}
                onClick={() => void handleDownload(row.numericId!)}
                icon={<FaDownload className="icon" />}
              />
            )}
          </GridRowActions>
        );
      },
    },
  ];

  return (
    <CustomThemeProvider>
      <div
        className="data-grid-wrap"
        style={{
          backgroundColor: "var(--bg-body)",
          padding: "10px",
          borderRadius: "8px",
        }}
      >
        <div className="filters" style={{ marginBottom: 12 }}>
          <input
            id="xray-links-search-common-name"
            name="xrayLinksSearchCommonName"
            type="text"
            placeholder="Search by Common Name"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input"
          />
          <input
            id="xray-links-search-issued-to"
            name="xrayLinksSearchIssuedTo"
            type="text"
            placeholder="Search by Issued To"
            value={issuedToFilter}
            onChange={(e) => setIssuedToFilter(e.target.value)}
            className="input"
          />
          <button
            type="button"
            className="btn danger"
            disabled={busy || selectedActiveRows.length === 0}
            onClick={() => void handleBulkRevoke()}
            title={
              selectedActiveRows.length === 0
                ? "Select active VLESS links to revoke"
                : `Revoke ${selectedActiveRows.length} selected`
            }
          >
            <FaBan className="icon" aria-hidden />
            {bulkRevoking
              ? "Revoking…"
              : selectedActiveRows.length > 0
                ? `Revoke selected (${selectedActiveRows.length})`
                : "Revoke selected"}
          </button>
          {canRevokeAll && (
            <button
              type="button"
              className="btn danger"
              disabled={busy || activeRows.length === 0}
              onClick={() => void handleRevokeAll()}
              title="Revoke every active VLESS link on this server, e.g. after its IP changed"
            >
              <FaBan className="icon" aria-hidden />
              {bulkProgress
                ? `Revoking… ${bulkProgress.done}/${bulkProgress.total}`
                : `Revoke all (${activeRows.length})`}
            </button>
          )}
        </div>

        <Grid
          gridId="xray-client-links"
          getRowId={(row) => row.id}
          rows={rows}
          columns={columns}
          checkboxSelection
          disableRowSelectionOnClick
          disableRowSelectionExcludeModel
          isRowSelectable={(params) => !params.row.isRevoked && params.row.numericId != null}
          rowSelectionModel={rowSelectionModel}
          onRowSelectionModelChange={(model) => setRowSelectionModel(model)}
          pageSizeOptions={[5, 10, 20, 100]}
          paginationMode="client"
          paginationModel={{ page: gridPage, pageSize }}
          onPaginationModelChange={(m) => {
            setGridPage(m.page);
            setPageSize(m.pageSize);
          }}
          localeText={{
            noRowsLabel: loading ? "Loading client links…" : "No client links yet",
          }}
          loading={busy}
          slotProps={{ loadingOverlay: { variant: "skeleton", noRowsVariant: "skeleton" } }}
        />
      </div>
    </CustomThemeProvider>
  );
};

export default XrayClientLinksTable;
