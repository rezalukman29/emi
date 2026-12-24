import { fmtNum as fmtDisplayNumber } from '../lib/format';
import { useEffect, useMemo, useState } from "react";
import { useFormik } from "formik";
import { useQuery, useQueryClient } from "react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import * as Yup from "yup";

import Modal from "../components/Modal";
import SearchableSelect from "../components/SearchableSelect";
import TextInput from "../components/TextInput";
import { IconCheck, IconSearch } from "../components/icons";
import type { BarangGudangItem } from "../hooks/api/useGetBarangGudang";
import { fetchAllPages } from "../lib/fetchAllPages";
import useGetStockOpname from "../hooks/api/useGetStockOpname";
import usePostStockOpname from "../hooks/api/usePostStockOpname";
// import { saveStockOpnameLocalSubmission } from "../lib/stockOpnameSession";
import { useWarehouseController } from "./lib/useWarehouseController";
import { useTranslation } from "react-i18next";
import { useClientSort } from "../lib/useClientSort";
import DataToolbar from "../components/data/DataToolbar";
import AutoDetail, { rowClick } from "../components/data/AutoDetail";
import { autoColumns } from "../lib/dataKit";


const GET_ALL_LIMIT = 99999;

function errorMessage(error: unknown, fallback: string) {
  const apiMessage = (error as { response?: { data?: { message?: string } } })
    ?.response?.data?.message;
  if (apiMessage) return apiMessage;
  return error instanceof Error ? error.message : fallback;
}

export default function StockOpnamePage() {
  const { t } = useTranslation();
  const [dkRow, setDkRow] = useState<any>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { warehouseOptions, warehouses } = useWarehouseController();
  const [selectedWarehouse, setSelectedWarehouse] = useState("");
  const [started, setStarted] = useState(false);
  const [query, setQuery] = useState("");
  const [actualStock, setActualStock] = useState<Record<number, string>>({});
  const [condition, setCondition] = useState<Record<number, "Good" | "Poor">>({});
  const [conditionNote, setConditionNote] = useState<Record<number, string>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // The server sends at most ~86-100 rows per page whatever `limit` says, so one call only showed the first 86 items of
  // a warehouse and the rest was never counted (QA 2026-12-24). Read every page; a failed page is an error, not a short list.
  const {
    data: inventoryData,
    isLoading: isInventoryLoading,
    isError: isInventoryError,
    refetch: refetchInventory,
  } = useQuery(
    ["useGetBarangGudang", "stock-opname", selectedWarehouse],
    async () => {
      const rows = await fetchAllPages<BarangGudangItem>("/v1/barang-gudang/detail", { limit: 100, gudang_id: Number(selectedWarehouse), sort: "ASC", sort_by: "name" }, 200, true);
      return [...new Map(rows.map((row) => [row.barang_gudang_id, row])).values()]; // paging can repeat a row
    },
    { enabled: started && Boolean(selectedWarehouse), refetchOnWindowFocus: false },
  );

  const {
    data: historyResponse,
    isLoading: isHistoryLoading,
    isError: isHistoryError,
    refetch: refetchHistory,
  } = useGetStockOpname({
    params: {
      page: 1,
      limit: GET_ALL_LIMIT,
      sort: "DESC",
      sortBy: "created_at",
    },
    options: { keepPreviousData: true },
  });

  const { mutateAsync: postStockOpname, isLoading: isSubmitting } =
    usePostStockOpname();

  const inventoryRows = useMemo(() => inventoryData ?? [], [inventoryData]);
  const pendingOpname = (historyResponse?.data ?? []).some(
    (record) => record.flag?.trim().toLowerCase() === "draft",
  );

  const selectedWarehouseLabel =
    warehouseOptions.find((option) => String(option.value) === selectedWarehouse)
      ?.label ?? "Warehouse";

  const visibleRows = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return inventoryRows;
    return inventoryRows.filter((row) =>
      row.nama_barang.toLowerCase().includes(normalizedQuery),
    );
  }, [inventoryRows, query]);

  useEffect(() => {
    if (!inventoryRows.length) return;
    setActualStock((current) => {
      const next = { ...current };
      inventoryRows.forEach((row) => {
        if (next[row.barang_gudang_id] === undefined) {
          next[row.barang_gudang_id] = String(row.stok_gudang);
        }
      });
      return next;
    });
  }, [inventoryRows]);

  function getActual(row: BarangGudangItem) {
    return actualStock[row.barang_gudang_id] ?? String(row.stok_gudang);
  }

  function getCondition(row: BarangGudangItem) {
    return condition[row.barang_gudang_id] ?? "Good";
  }

  function variance(row: BarangGudangItem) {
    return getActual(row).trim() === "" ? 0 : Number(getActual(row)) - row.stok_gudang;
  }

  const changedRows = inventoryRows.filter(
    (row) => variance(row) !== 0 || getCondition(row) === "Poor",
  );

  const formik = useFormik({
    initialValues: {
      period: "",
      remark: "",
    },
    validationSchema: Yup.object({
      period: Yup.string().trim().required(t("wording.required")),
      remark: Yup.string().trim().required(t("wording.required")),
    }),
    validateOnChange: false,
    onSubmit: async (values, { resetForm }) => {
      try {
        const response = await postStockOpname({
          period: values.period.trim(),
          remark: values.remark.trim(),
          data: changedRows.map((row) => ({
            condition: getCondition(row) === "Poor" ? "POOR" : "GOOD",
            id: row.barang_gudang_id,
            notes: (conditionNote[row.barang_gudang_id] ?? "").trim(),
            stok: Number(getActual(row) || 0),
          })),
        });

        // Session persistence is intentionally disabled. Keep this block for
        // possible reuse if local stock-opname history is needed again.
        /*
        if (response.data?.id) {
          saveStockOpnameLocalSubmission({
            id: response.data.id,
            period: values.period.trim(),
            remark: values.remark.trim(),
            createdAt: new Date().toISOString(),
            items: changedRows.map((row) => ({
              id: row.barang_gudang_id,
              itemName: row.nama_barang,
              warehouseName: selectedWarehouseLabel,
              systemStock: row.stok_gudang,
              actualStock: Number(getActual(row) || 0),
              condition: getCondition(row),
              note:
                getCondition(row) === "Poor"
                  ? (conditionNote[row.barang_gudang_id] ?? "").trim()
                  : "",
            })),
          });
        }
        */

        toast(response.message, { type: "success" });
        await queryClient.invalidateQueries(["useGetStockOpname"]);
        setConfirmOpen(false);
        resetForm();
        setSubmitted(true);
      } catch (error) {
        toast(errorMessage(error, "Failed to submit stock opname."), {
          type: "error",
        });
      }
    },
  });

  // Hooks stay above every early return: below them, "Start counting" crashed the page (QA 2026-12-24).
  const dkColumns = useMemo(() => autoColumns(visibleRows as any[]), [visibleRows]);
  const dkGetters = useMemo(() => Object.fromEntries(dkColumns.map((c) => [c.key, c.value])), [dkColumns]);
  const dkSort = useClientSort(visibleRows as any[], dkGetters);

  // An empty box means "not counted yet", not zero. A Poor item needs a reason.
  const uncounted = inventoryRows.filter((row) => getActual(row).trim() === "");
  const poorWithoutNote = inventoryRows.filter((row) => getCondition(row) === "Poor" && !(conditionNote[row.barang_gudang_id] ?? "").trim());
  const blocker = uncounted.length ? t("qaFix.opnameBlank", { count: uncounted.length, item: uncounted[0].nama_barang })
    : poorWithoutNote.length ? t("qaFix.opnamePoorNote", { count: poorWithoutNote.length, item: poorWithoutNote[0].nama_barang }) : "";

  function startCounting() {
    if (!selectedWarehouse || pendingOpname) return;
    setActualStock({});
    setCondition({});
    setConditionNote({});
    setQuery("");
    setStarted(true);
  }

  if (isHistoryLoading && !historyResponse) {
    return (
      <>
        <h1 className="page-title">{t("wording.stockOpname")}</h1>
        <div className="card" style={{ padding: 40, textAlign: "center" }}>
          {t("wording.loadingStockOpnameStatus")}
        </div>
      </>
    );
  }

  if (isHistoryError && !historyResponse) {
    return (
      <>
        <h1 className="page-title">{t("wording.stockOpname")}</h1>
        <div className="card" style={{ padding: 40, textAlign: "center" }}>
          <p style={{ color: "var(--red)", fontSize: 13, marginBottom: 14 }}>
            {t("wording.unableToVerifyPendingStockOpnameSubmissions")}
          </p>
          <button className="btn-cancel-modal" onClick={() => navigate("/warehouse-inventory?tab=opnamehistory")}>{t("wording.backToHistory")}</button>
          <button className="btn-save-modal" onClick={() => void refetchHistory()}>{t("recovery.retry")}</button>
        </div>
      </>
    );
  }

  if (pendingOpname && !submitted) {
    return (
      <>
        <h1 className="page-title">{t("wording.stockOpname")}</h1>
        <div className="card" style={{ padding: 48, textAlign: "center" }}>
          <p style={{ color: "var(--text-2)", fontSize: 13.5, marginBottom: 16 }}>
            {t("wording.aStockOpnameIsAwaitingApprovalANew")}
          </p>
          <button
            className="btn-save-modal"
            onClick={() => navigate("/warehouse-inventory?tab=opnamehistory")}
          >
            {t("wording.viewOpnameHistory")}
          </button>
        </div>
      </>
    );
  }

  if (submitted) {
    return (
      <>
        <h1 className="page-title">{t("wording.stockOpname")}</h1>
        <div className="card" style={{ padding: 48, textAlign: "center" }}>
          <p style={{ color: "var(--green)", fontWeight: 700, marginBottom: 8 }}>
            {t("wording.submittedForApproval")}
          </p>
          <p style={{ color: "var(--text-muted)", fontSize: 12.5, marginBottom: 16 }}>
            {t("wording.theSubmissionIsPendingInventoryStockHasNot")}
          </p>
          <button
            className="btn-save-modal"
            onClick={() => navigate("/warehouse-inventory?tab=opnamehistory")}
          >
            {t("wording.goToOpnameHistory")}
          </button>
        </div>
      </>
    );
  }

  if (!started) {
    return (
      <>
        <h1 className="page-title">{t("wording.stockOpname")}</h1>
        <div className="card" style={{ maxWidth: 500 }}>
          <div className="section-title">{t("wording.selectWarehouse")}</div>
          <p style={{ color: "var(--text-muted)", fontSize: 12.5, marginBottom: 16 }}>
            {t("wording.stockOpnameIsCountedOneWarehouseAtA")}
          </p>
          <div style={{ marginBottom: 16 }}>
            <SearchableSelect
              value={selectedWarehouse}
              onChange={(value) => setSelectedWarehouse(String(value))}
              placeholder={t("wording.chooseAWarehouse")}
              searchPlaceholder={t("wording.searchWarehouse")}
              options={warehouseOptions.map((warehouse) => ({
                value: warehouse.value,
                label: warehouse.label,
                meta: t("dynamic.itemCount", { count: Number(warehouses.find((row: { id: number }) => String(row.id) === String(warehouse.value))?.total_items) || 0 }),
              }))}
            />
          </div>
          <button
            className="btn-save-modal"
            disabled={!selectedWarehouse}
            onClick={startCounting}
          >
            <IconCheck /> {t("wording.startCounting")}
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <h1 className="page-title">{t("wording.stockOpnameTitle")} {selectedWarehouseLabel}</h1>
      <div className="card">
        <div className="toolbar">
          <div className="toolbar-left">
            <div className="search-wrap">
              <IconSearch />
              <input
                className="search-input"
                placeholder={t("wording.searchItemName")}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
          </div>
          <div className="toolbar-right">
            <button
              className="btn-save-modal"
              disabled={!changedRows.length || Boolean(blocker)}
              title={blocker || undefined}
              onClick={() => {
                formik.resetForm();
                setConfirmOpen(true);
              }}
            >
              <IconCheck /> {t("wording.submitForApproval")}{fmtDisplayNumber(changedRows.length)})
            </button>
          </div>
        </div>

        {/* <p
          style={{
            background: "var(--brand-bg)",
            borderRadius: "var(--r-lg)",
            color: "var(--text-2)",
            fontSize: 12,
            marginBottom: 14,
            padding: "9px 12px",
          }}
        >
          {t("wording.conditionAndConditionNotesAreRetainedForReview")}
        </p> */}

        {blocker && <p className="wh-error" role="status">{blocker}</p>}
        <div className="dk-table-tools">
          <DataToolbar rows={dkSort.sorted} columns={dkColumns} sort={{ key: dkSort.sortCol, asc: dkSort.sortAsc, onSort: dkSort.onSort }} name={t("dataKit.names.stockCount")} />
          <AutoDetail row={dkRow} onClose={() => setDkRow(null)} />
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t("wording.itemName")}</th>
                <th style={{ textAlign: "right", width: 100 }}>{t("wording.systemStock")}</th>
                <th style={{ textAlign: "right", width: 110 }}>{t("wording.actualStock")}</th>
                <th style={{ textAlign: "right", width: 80 }}>{t("wording.variance")}</th>
                <th style={{ width: 150 }}>{t("wording.condition")}</th>
                <th>{t("wording.conditionNotes")}</th>
              </tr>
            </thead>
            <tbody>
              {isInventoryLoading ? (
                <tr><td colSpan={6} style={{ padding: 32, textAlign: "center" }}>{t("wording.loadingItems")}</td></tr>
              ) : isInventoryError ? (
                <tr><td colSpan={6} style={{ color: "var(--red)", padding: 32, textAlign: "center" }}>{t("wording.unableToLoadWarehouseItems")} <button type="button" className="btn btn-ghost" onClick={() => void refetchInventory()}>{t("recovery.retry")}</button></td></tr>
              ) : !visibleRows.length ? (
                <tr><td colSpan={6} style={{ color: "var(--text-muted)", padding: 32, textAlign: "center" }}>{t("wording.noItemsFound")}</td></tr>
              ) : (dkSort.sorted as typeof visibleRows).map((row) => {
                const difference = variance(row);
                const rowCondition = getCondition(row);
                return (
                  <tr key={row.barang_gudang_id} className="dk-clickable" onClick={rowClick(() => setDkRow(row))}>
                    <td className="name-cell">{row.nama_barang}</td>
                    <td style={{ textAlign: "right" }}>{fmtDisplayNumber(row.stok_gudang)}</td>
                    <td style={{ textAlign: "right" }}>
                      <input
                        className="inv-pick-qty"
                        inputMode="numeric"
                        style={{ width: 76 }}
                        value={getActual(row)}
                        onChange={(event) =>
                          setActualStock((current) => ({
                            ...current,
                            [row.barang_gudang_id]: event.target.value.replace(/\D/g, ""),
                          }))
                        }
                      />
                    </td>
                    <td
                      style={{
                        color: difference === 0
                          ? "var(--text-muted)"
                          : difference > 0
                            ? "var(--brand)"
                            : "var(--red)",
                        fontWeight: 700,
                        textAlign: "right",
                      }}
                    >
                      {difference > 0 ? `+${difference}` : difference}
                    </td>
                    <td>
                      <div className="condition-toggle">
                        <button
                          type="button"
                          className={`condition-btn good${rowCondition === "Good" ? " active" : ""}`}
                          onClick={() => setCondition((current) => ({ ...current, [row.barang_gudang_id]: "Good" }))}
                        >
                          {t("wording.good")}
                        </button>
                        <button
                          type="button"
                          className={`condition-btn poor${rowCondition === "Poor" ? " active" : ""}`}
                          onClick={() => setCondition((current) => ({ ...current, [row.barang_gudang_id]: "Poor" }))}
                        >
                          {t("wording.poor")}
                        </button>
                      </div>
                    </td>
                    <td>
                      {rowCondition === "Poor" && (
                        <input
                          placeholder={t("wording.describeTheIssue")}
                          style={{ width: "100%" }}
                          value={conditionNote[row.barang_gudang_id] ?? ""}
                          onChange={(event) =>
                            setConditionNote((current) => ({
                              ...current,
                              [row.barang_gudang_id]: event.target.value,
                            }))
                          }
                        />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={confirmOpen}
        title={t("wording.submitStockOpnameForApproval")}
        onClose={() => !isSubmitting && setConfirmOpen(false)}
        footer={(
          <>
            <button className="btn-cancel-modal" disabled={isSubmitting} onClick={() => setConfirmOpen(false)}>{t("wording.cancel")}</button>
            <button className="btn-save-modal" disabled={isSubmitting} onClick={() => formik.handleSubmit()}>
              <IconCheck /> {isSubmitting ? t("common.actions.submitting") : t("common.actions.submit")}
            </button>
          </>
        )}
      >
        <TextInput
          value={formik.values.period}
          onChange={(value) => formik.setFieldValue("period", value)}
          isRequired
          label={t("wording.period")}
          placeholder={t("wording.exampleJuly2026")}
          errorText={formik.errors.period}
        />
        <TextInput
          value={formik.values.remark}
          onChange={(value) => formik.setFieldValue("remark", value)}
          isRequired
          label={t("wording.remark")}
          placeholder={t("wording.addARemark")}
          errorText={formik.errors.remark}
        />
        <p className="confirm-msg" style={{ marginBottom: 12 }}>
          <strong>{fmtDisplayNumber(changedRows.length)}</strong> {t("wording.itemInline")}{changedRows.length === 1 ? "" : t("wording.s")} {t("wording.willBeSubmittedAsPendingStockWillNot")}
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 240, overflowY: "auto" }}>
          {changedRows.map((row) => {
            const difference = variance(row);
            return (
              <div key={row.barang_gudang_id} style={{ borderBottom: "1px solid var(--border-2)", display: "flex", fontSize: 12.5, justifyContent: "space-between", padding: "6px 0" }}>
                <span>{row.nama_barang}{getCondition(row) === "Poor" && <span className="badge badge-red" style={{ fontSize: 10, marginLeft: 6 }}>{t("wording.poor")}</span>}</span>
                <strong>{fmtDisplayNumber(row.stok_gudang)} → {getActual(row)} ({difference > 0 ? "+" : ""}{difference})</strong>
              </div>
            );
          })}
        </div>
      </Modal>
    </>
  );
}
