import { useCallback, useEffect, useMemo, useState } from "react";
import { FaPlus, FaSync, FaEdit, FaTrash, FaStar, FaServer, FaClipboardList } from "react-icons/fa";
import type { GridColDef } from "@mui/x-data-grid";
import Grid from "../../components/ui/TableStyle.tsx";
import CustomThemeProvider from "../../components/ui/ThemeProvider.tsx";
import { toast } from "react-toastify";
import { useQueryClient } from "@tanstack/react-query";

import {
  usePostApiQuotaPlansCreate,
  usePutApiQuotaPlansUpdate,
  useDeleteApiQuotaPlansDeleteId,
  usePostApiQuotaPlansSetDefaultId,
} from "../../api/orval/quota-plan/quota-plan";
import {
  getGetApiV2QuotaPlansQueryKey,
  useGetApiV2QuotaPlans,
} from "../../api/orval/quota-plans-v2/quota-plans-v2";
import type {
  QuotaPlanDto,
  CreateOrUpdateQuotaPlanRequest,
} from "../../api/orvalModelShim";
import type { QuotaPlansResponsesQuotaPlansV2Response } from "../../api/orval/model/quotaPlansResponsesQuotaPlansV2Response";
import { QuotaPlanFormModal } from "./QuotaPlanFormModal";
import { QuotaPlanAllowedServersModal } from "./QuotaPlanAllowedServersModal";
import { useServerGridPagination } from "../../hooks/useServerGridPagination";
import { GridFilterBar } from "../../components/ui/GridFilterBar.tsx";
import { GridRowActions, RowActionButton } from "../../components/ui/GridRowActions.tsx";
import { gridFilterFields } from "../../config/gridFilters.ts";
import { useGridFilters } from "../../hooks/useGridFilterStub.ts";
import "../../css/Settings.css";
import "../../css/Table.css";

import { useConfirm } from "../../components/ui/ConfirmDialog";
/** ogmMutator unwraps ApiResponse.data at runtime; Orval types still use the Api* wrapper. */
function unwrapQuotaPlansV2(raw: unknown): QuotaPlansResponsesQuotaPlansV2Response {
  return (raw ?? {}) as QuotaPlansResponsesQuotaPlansV2Response;
}

function formatBytes(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "—";
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)} GB`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)} MB`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)} KB`;
  return String(n);
}

export function QuotaPlansSettings() {
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<QuotaPlanDto | null>(null);
  const [allowedServersPlan, setAllowedServersPlan] = useState<QuotaPlanDto | null>(null);
  const [rowCount, setRowCount] = useState(0);
  const quotaPlanFilters = useGridFilters("quota-plans");

  const paging = useServerGridPagination({
    storageKey: "quota-plans",
    defaultPageSize: 10,
    allowedKey: "5,10,20,50,100",
    rowCount,
  });

  const listParams = useMemo(
    () => ({
      IncludeInactive: true,
      Page: paging.apiPage,
      PageSize: paging.pageSize,
    }),
    [paging.apiPage, paging.pageSize],
  );

  const listQuery = useGetApiV2QuotaPlans(listParams, {
    query: { placeholderData: (prev) => prev },
  });

  const plansPage = unwrapQuotaPlansV2(listQuery.data).quotaPlans;
  const plans = plansPage?.items ?? [];

  useEffect(() => {
    if (typeof plansPage?.totalCount === "number") {
      setRowCount(plansPage.totalCount);
    }
  }, [plansPage?.totalCount]);

  const createMutation = usePostApiQuotaPlansCreate();
  const updateMutation = usePutApiQuotaPlansUpdate();
  const deleteMutation = useDeleteApiQuotaPlansDeleteId();
  const setDefaultMutation = usePostApiQuotaPlansSetDefaultId();

  const loadPlans = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: getGetApiV2QuotaPlansQueryKey(listParams) });
  }, [queryClient, listParams]);

  const isBusy =
    listQuery.isFetching ||
    createMutation.isPending ||
    updateMutation.isPending ||
    deleteMutation.isPending ||
    setDefaultMutation.isPending;

  const handleCreate = () => {
    setEditingPlan(null);
    setModalOpen(true);
  };

  const handleEdit = (plan: QuotaPlanDto) => {
    setEditingPlan(plan);
    setModalOpen(true);
  };

  const handleModalSubmit = (data: CreateOrUpdateQuotaPlanRequest) => {
    const isEdit = data.id != null && data.id > 0;
    if (isEdit) {
      updateMutation.mutate(
        { data },
        {
          onSuccess: () => {
            toast.success("Quota plan updated");
            setModalOpen(false);
            setEditingPlan(null);
            loadPlans();
          },
          onError: (e: unknown) => {
            const err = e as { response?: { data?: { error?: string; message?: string } }; message?: string };
            toast.error(
              err?.response?.data?.error ??
                err?.response?.data?.message ??
                (err as Error)?.message ??
                "Update failed"
            );
          },
        }
      );
    } else {
      createMutation.mutate(
        { data },
        {
          onSuccess: () => {
            toast.success("Quota plan created");
            setModalOpen(false);
            setEditingPlan(null);
            loadPlans();
          },
          onError: (e: unknown) => {
            const err = e as { response?: { data?: { error?: string; message?: string } }; message?: string };
            toast.error(
              err?.response?.data?.error ??
                err?.response?.data?.message ??
                (err as Error)?.message ??
                "Create failed"
            );
          },
        }
      );
    }
  };

  const handleDelete = async (id: number) => {
    if (!(await confirm({ message: "Delete this quota plan?", tone: "danger", title: "Delete", confirmLabel: "Delete" }))) return;
    deleteMutation.mutate(
      { id },
      {
        onSuccess: () => {
          toast.success("Quota plan deleted");
          loadPlans();
        },
        onError: (e: unknown) => {
          const err = e as { response?: { data?: { error?: string; message?: string } }; message?: string };
          toast.error(
            err?.response?.data?.error ??
              err?.response?.data?.message ??
              (err as Error)?.message ??
              "Delete failed"
          );
        },
      }
    );
  };

  const handleSetDefault = (id: number) => {
    setDefaultMutation.mutate(
      { id },
      {
        onSuccess: () => {
          toast.success("Default plan updated");
          loadPlans();
        },
        onError: (e: unknown) => {
          const err = e as { response?: { data?: { error?: string; message?: string } }; message?: string };
          toast.error(
            err?.response?.data?.error ??
              err?.response?.data?.message ??
              (err as Error)?.message ??
              "Set default failed"
          );
        },
      }
    );
  };

  const rows = useMemo(
    () =>
      (plans ?? []).map((p, index) => ({
        id: p.id ?? index,
        name: p.name ?? "—",
        description: p.description ?? "—",
        dailyQuota: formatBytes(p.dailyQuotaBytes),
        monthlyQuota: formatBytes(p.monthlyQuotaBytes),
        upKbps: p.upKbps != null ? String(p.upKbps) : "—",
        downKbps: p.downKbps != null ? String(p.downKbps) : "—",
        isActive: p.isActive ? "Yes" : "No",
        isDefault: p.isDefault ? "★ Default" : "",
        raw: p,
      })),
    [plans]
  );

  const columns: GridColDef[] = [
    { field: "id", headerName: "ID", width: 70 },
    { field: "name", headerName: "Name", flex: 1, minWidth: 120 },
    { field: "description", headerName: "Description", flex: 1, minWidth: 120 },
    { field: "dailyQuota", headerName: "Daily", width: 100 },
    { field: "monthlyQuota", headerName: "Monthly", width: 100 },
    { field: "upKbps", headerName: "Up (Kbps)", width: 90 },
    { field: "downKbps", headerName: "Down (Kbps)", width: 100 },
    { field: "isActive", headerName: "Active", width: 70 },
    { field: "isDefault", headerName: "Default", width: 90 },
    {
      field: "actions",
      headerName: "Actions",
      width: 180,
      sortable: false,
      filterable: false,
      renderCell: (params) => {
        const plan = params.row.raw as QuotaPlanDto;
        const planId = plan.id;
        if (planId == null) return null;
        return (
          <GridRowActions>
            <RowActionButton
              title="Allowed servers"
              disabled={isBusy}
              onClick={() => setAllowedServersPlan(plan)}
              icon={<FaServer className="icon" />}
            />
            <RowActionButton
              title="Set as default"
              disabled={isBusy || plan.isDefault}
              onClick={() => handleSetDefault(planId)}
              icon={<FaStar className="icon" />}
            />
            <RowActionButton
              title="Edit"
              disabled={isBusy}
              onClick={() => handleEdit(plan)}
              icon={<FaEdit className="icon" />}
            />
            <RowActionButton
              variant="danger"
              title="Delete"
              disabled={isBusy}
              onClick={() => handleDelete(planId)}
              icon={<FaTrash className="icon" />}
            />
          </GridRowActions>
        );
      },
    },
  ];

  return (
    <div>
      <h2 className="settings-page__h2-with-icon">
        <FaClipboardList className="icon" aria-hidden />
        <span>Quota plans</span>
      </h2>
      <div className="settings-divider" />

      <p className="settings-item-description" style={{ marginBottom: 16 }}>
        Manage quota plans: add, edit, delete, and set the default plan for new users.
      </p>

      <div className="header-bar">
        <div className="left-buttons">
          <button
            type="button"
            className="btn secondary"
            onClick={loadPlans}
            disabled={isBusy}
          >
            {FaSync({ className: `icon ${listQuery.isFetching ? "icon-spin" : ""}` })} Refresh
          </button>
          <button
            type="button"
            className="btn primary"
            onClick={handleCreate}
            disabled={isBusy}
          >
            {FaPlus({ className: "icon" })} Add plan
          </button>
        </div>
      </div>

      {listQuery.isLoading && plans.length === 0 ? (
        <div className="loading-container">
          <div className="loading-spinner" />
          <p>Loading quota plans…</p>
        </div>
      ) : (
        <CustomThemeProvider>
          <GridFilterBar
            gridId="quota-plans"
            fields={gridFilterFields("quota-plans")}
            values={quotaPlanFilters.values}
            onChange={quotaPlanFilters.onChange}
            onApply={quotaPlanFilters.onApply}
            onReset={quotaPlanFilters.onReset}
            pendingOrval
            disabled={listQuery.isFetching}
          />
          <div
            className="data-grid-wrap"
            style={{
              backgroundColor: "var(--bg-body)",
              padding: 10,
              borderRadius: 8,
            }}
          >
            <Grid
              gridId="quota-plans"
              rows={rows}
              columns={columns}
              loading={listQuery.isFetching}
              {...paging.gridProps}
              slotProps={{ loadingOverlay: { variant: "skeleton", noRowsVariant: "skeleton" } }}
              localeText={{ noRowsLabel: "No quota plans. Click «Add plan» to create one." }}
            />
          </div>
        </CustomThemeProvider>
      )}

      <QuotaPlanFormModal
        isOpen={modalOpen}
        editPlan={editingPlan}
        onClose={() => {
          setModalOpen(false);
          setEditingPlan(null);
        }}
        onSubmit={handleModalSubmit}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
      />

      {allowedServersPlan != null && allowedServersPlan.id != null && (
        <QuotaPlanAllowedServersModal
          isOpen={true}
          planId={allowedServersPlan.id}
          planName={allowedServersPlan.name ?? `Plan #${allowedServersPlan.id}`}
          onClose={() => setAllowedServersPlan(null)}
        />
      )}
    </div>
  );
}

export default QuotaPlansSettings;
