import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import Modal from "../components/Modal";
import Pagination from "../components/Pagination";
import SortTh from "../components/SortTh";
import {
  IconSearch,
  IconPlus,
  IconEdit,
  IconDelete,
  IconClose,
  IconCheck,
} from "../components/icons";
import { useCategoryController } from "./lib/useCategoryController";

import { useFormik } from "formik";
import * as Yup from "yup";
import { APIResponse } from "../interfaces/BaseApiResponse";
import { InventoryService } from "../service/InventoryService";
import { toast } from "react-toastify";
import TextInput from "../components/TextInput";
import TextArea from "../components/TextArea";
import { useTranslation } from "react-i18next";
import { usePageSize } from "../lib/pageSize";
import DataToolbar from "../components/data/DataToolbar";
import AutoDetail, { rowClick } from "../components/data/AutoDetail";
import { autoColumns } from "../lib/dataKit";

const DEFAULT_PAGE_SIZE = 10;

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
function fmtDate(d: any) {
  if (!d) return "—";
  const [y, m, day] = d.split("-");
  return `${parseInt(day)} ${MONTHS_SHORT[parseInt(m) - 1]} ${y}`;
}

const ITEM_COUNTS = {
  Floral: 3,
  Furniture: 3,
  Lighting: 0,
  Fabric: 3,
  Decoration: 8,
  Equipment: 3,
};

const initialCategories = [
  {
    id: 1,
    name: "Floral",
    desc: "Fresh and artificial flower arrangements",
    itemCount: ITEM_COUNTS.Floral,
    created_at: "2024-01-05",
    updated_at: "2024-03-10",
  },
  {
    id: 2,
    name: "Furniture",
    desc: "Tables, chairs, and seating equipment",
    itemCount: ITEM_COUNTS.Furniture,
    created_at: "2024-01-05",
    updated_at: "2024-03-10",
  },
  {
    id: 3,
    name: "Lighting",
    desc: "Stage and ambiance lighting equipment",
    itemCount: ITEM_COUNTS.Lighting,
    created_at: "2024-01-05",
    updated_at: "2024-03-12",
  },
  {
    id: 4,
    name: "Fabric",
    desc: "Linens, drapes, and fabric materials",
    itemCount: ITEM_COUNTS.Fabric,
    created_at: "2024-01-05",
    updated_at: "2024-03-12",
  },
  {
    id: 5,
    name: "Decoration",
    desc: "Ornamental and decorative event accessories",
    itemCount: ITEM_COUNTS.Decoration,
    created_at: "2024-01-05",
    updated_at: "2024-04-01",
  },
  {
    id: 6,
    name: "Equipment",
    desc: "Technical and functional event equipment",
    itemCount: ITEM_COUNTS.Equipment,
    created_at: "2024-01-05",
    updated_at: "2024-04-01",
  },
];

const BADGE_COLORS = {
  Floral: { color: "var(--green)", bg: "var(--green-bg)" },
  Furniture: { color: "var(--brand)", bg: "var(--brand-bg)" },
  Lighting: { color: "var(--orange)", bg: "var(--orange-bg)" },
  Fabric: { color: "var(--purple)", bg: "var(--purple-bg)" },
  Decoration: { color: "var(--text-2)", bg: "var(--bg)" },
  Equipment: { color: "var(--red)", bg: "var(--red-bg)" },
};

export default function CategoryPage() {
  const PAGE_SIZE = usePageSize(DEFAULT_PAGE_SIZE);
  const { t } = useTranslation();
  const [dkRow, setDkRow] = useState<any>(null);
  const navigate = useNavigate();
  const [nextId, setNextId] = useState(initialCategories.length + 1);
  const [query, setQuery] = useState("");
  const [sortCol, setSortCol] = useState(-1);
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isModify, setIsModify] = useState<boolean>(false);

  const [catModal, setCatModal] = useState(false);
  const [deleteModal, setDeleteModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [form, setForm] = useState({ name: "", desc: "" });
  const [selected, setSelecetd] = useState<any | null>(null);

  const { categories, refetchCategory } = useCategoryController();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let data = categories?.filter(
      (r: any) =>
        !q ||
        r.name.toLowerCase().includes(q) ||
        (r.desc && r.desc.toLowerCase().includes(q))
    );
    if (sortCol >= 0) {
      data?.sort((a: any, b: any) => {
        let va, vb;
        if (sortCol === 0) {
          va = a.name;
          vb = b.name;
        } else if (sortCol === 2) {
          va = String(a.itemCount);
          vb = String(b.itemCount);
        } else if (sortCol === 3) {
          va = a.created_at;
          vb = b.created_at;
        } else if (sortCol === 4) {
          va = a.updated_at;
          vb = b.updated_at;
        } else return 0;
        return sortAsc
          ? va.localeCompare(vb, undefined, { numeric: true })
          : vb.localeCompare(va, undefined, { numeric: true });
      });
    }
    return data;
  }, [categories, query, sortCol, sortAsc]);

  const formik = useFormik<any>({
    initialValues: {
      name: isModify ? selected?.name : "",
      description: isModify ? selected?.description : "",
    },
    validationSchema: Yup.object({
      name: Yup.string().required(t("wording.required")),
    }),
    validateOnChange: false,
    enableReinitialize: true,
    onSubmit: async (values) => {
      setIsLoading(true);
      const payload: any = {
        name: values.name,
        description: values.description,
      };
      if (isModify) {
        const result: APIResponse<any> =
          await InventoryService.editItemCategory({
            ...payload,
            id: selected.id,
          });
        if (result.success) {
          setTimeout(() => {
            setCatModal(false);
          }, 200);
          toast(t("wording.successModifyCategory"), { type: "success" });
        }
      } else {
        const result: APIResponse<any> = await InventoryService.addItemcategory(
          payload
        );
        if (result.success) {
          setTimeout(() => {
            setCatModal(false);
          }, 200);
          toast(t("wording.successAddingCategory"), { type: "success" });
        }
      }
      setIsModify(false);
      setIsLoading(false);
      formik.resetForm();
      refetchCategory();
    },
  });

  const totalPages = Math.ceil(filtered?.length / PAGE_SIZE);
  const safePage = Math.min(page, Math.max(1, totalPages));
  const pageData = filtered?.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  function handleSort(col: any) {
    if (sortCol === col) setSortAsc((a) => !a);
    else {
      setSortCol(col);
      setSortAsc(true);
    }
    setPage(1);
  }

  function openNew() {
    setEditingId(null);
    setForm({ name: "", desc: "" });
    setCatModal(true);
  }

  function openEdit(id: any) {
    const r = categories.find((x: any) => x.id === id);
    if (!r) return;
    setEditingId(id);
    setForm({ name: r.name, desc: r.desc || "" });
    setCatModal(true);
  }

  function save() {
    setCatModal(false);
  }

  function openDelete(id: any) {
    setDeleteTarget(id);
    setDeleteModal(true);
  }
  const confirmDelete = async () => {
    try {
      setDeleteModal(false);
      setIsLoading(true);
      await InventoryService.deleteItemCategory(selected?.id);
      toast(t("wording.successDeleteCategory"), { type: "success" });
      refetchCategory();
      setSelecetd(null);
      setIsLoading(false);
    } catch (error: any) {
      setIsLoading(false);
    }
  };

  const deleteRecord = categories?.find((x: any) => x.id === deleteTarget);
  const totalItems = categories?.reduce((a: any, c: any) => a + c.item_count, 0);

  return (
    <>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 22,
        }}
      >
        <h1 className="page-title" style={{ margin: 0 }}>
          {t("wording.category")}
        </h1>
        <button className="btn-new" onClick={openNew}>
          <IconPlus /> {t("wording.newCategory")}
        </button>
      </div>

      <div
        className="stats-bar"
        style={{ gridTemplateColumns: "repeat(3,1fr)" }}
      >
        {[
          {
            label: t("wording.totalCategories"),
            value: categories?.length,
            color: "var(--brand)",
            bg: "var(--brand-bg)",
          },
          {
            label: t("wording.totalItems"),
            value: totalItems,
            color: "var(--green)",
            bg: "var(--green-bg)",
          },
          {
            label: t("wording.searchResults"),
            value: filtered?.length,
            color: "var(--purple)",
            bg: "var(--purple-bg)",
          },
        ].map((s) => (
          <div key={s.label} className="stat-card">
            <div className="stat-icon" style={{ background: s.bg }}>
              <span className="stat-value" style={{ color: s.color }}>
                {s.value}
              </span>
            </div>
            <span className="stat-label">{s.label}</span>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="toolbar-left">
            <div className="search-wrap">
              <IconSearch />
              <input
                className="search-input"
                type="text"
                placeholder={t("wording.searchCategory")}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <button className="btn-search">{t("wording.search")}</button>
          </div>
          <div className="toolbar-right">
          </div>
        </div>

        <div className="dk-table-tools">
          <DataToolbar rows={(filtered ?? [])} columns={autoColumns((filtered ?? []) as any[])} name={t("dataKit.names.categories")} importSpec={{ fields: [{ key: 'name', label: 'Name', required: true, aliases: ['nama', 'category', 'kategori'], example: 'Table Props' }, { key: 'description', label: 'Description', aliases: ['deskripsi', 'keterangan'], example: 'Props for tables' }], validate: (r: Record<string, string>, all: Array<Record<string, string>>) => (categories ?? []).some((c: any) => String(c.name ?? '').trim().toLowerCase() === r.name.toLowerCase()) ? t('dataKit.import.duplicate') : all.filter((x) => x.name.toLowerCase() === r.name.toLowerCase()).length > 1 ? t('dataKit.import.duplicateInFile') : '', create: (r: Record<string, string>) => InventoryService.addItemcategory({ name: r.name, description: r.description ?? '' }), onDone: () => refetchCategory() }} />
          <AutoDetail row={dkRow} onClose={() => setDkRow(null)} actions={dkRow ? <a className="btn btn-primary" href={`/category-detail?id=${dkRow.id}`}>{t('dataKit.detail.openFull')}</a> : undefined} />
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <SortTh
                  label={t("wording.name")}
                  colIndex={0}
                  sortCol={sortCol}
                  sortAsc={sortAsc}
                  onSort={handleSort}
                />
                <th>{t("wording.description")}</th>
                <SortTh
                  label={t("wording.items")}
                  colIndex={2}
                  sortCol={sortCol}
                  sortAsc={sortAsc}
                  onSort={handleSort}
                  style={{ width: 80, textAlign: "right" }}
                />
                <SortTh
                  label={t("wording.createdAt")}
                  colIndex={3}
                  sortCol={sortCol}
                  sortAsc={sortAsc}
                  onSort={handleSort}
                  style={{ width: 120 }}
                />
                <SortTh
                  label={t("wording.updatedAt")}
                  colIndex={4}
                  sortCol={sortCol}
                  sortAsc={sortAsc}
                  onSort={handleSort}
                  style={{ width: 120 }}
                />
                <th style={{ width: 100, textAlign: "center" }}>{t("wording.action")}</th>
              </tr>
            </thead>
            <tbody>
              {pageData?.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    style={{
                      textAlign: "center",
                      padding: 40,
                      color: "var(--text-muted)",
                    }}
                  >
                    {t("wording.noCategoriesFound")}
                  </td>
                </tr>
              ) : (
                pageData?.map((r: any) => {
                  const clr = {
                    color: "var(--text-2)",
                    bg: "var(--bg)",
                  };
                  return (
                    <tr key={r.id} className="dk-clickable" onClick={rowClick(() => setDkRow(r))}>
                      <td>
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                            padding: "4px 10px",
                            background: clr.bg,
                            color: clr.color,
                            borderRadius: 6,
                            fontWeight: 600,
                            fontSize: 12.5,
                          }}
                        >
                          {r.name}
                        </span>
                      </td>
                      <td
                        style={{ color: "var(--text-2)", fontSize: "12.5px" }}
                      >
                        {r.description || (
                          <span style={{ color: "var(--text-muted)" }}>—</span>
                        )}
                      </td>
                      <td
                        style={{
                          textAlign: "right",
                          fontVariantNumeric: "tabular-nums",
                          fontWeight: 600,
                          color:
                            r.item_count > 0
                              ? "var(--text)"
                              : "var(--text-muted)",
                        }}
                      >
                        {r.item_count}
                      </td>
                      <td
                        style={{
                          color: "var(--text-muted)",
                          fontSize: "12.5px",
                        }}
                      >
                        {fmtDate(r.created_at)}
                      </td>
                      <td
                        style={{
                          color: "var(--text-muted)",
                          fontSize: "12.5px",
                        }}
                      >
                        {fmtDate(r.updated_at)}
                      </td>
                      <td>
                        <div
                          className="action-btns"
                          style={{ justifyContent: "center" }}
                        >
                          <button
                            className="btn-icon"
                            title={t("wording.viewDetail")}
                            style={{ color: "var(--brand)" }}
                            onClick={() =>
                              navigate(`/category-detail?id=${r.id}`)
                            }
                          >
                            <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              style={{ width: 14, height: 14 }}
                            >
                              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                              <circle cx="12" cy="12" r="3" />
                            </svg>
                          </button>
                          <button
                            className="btn-icon edit"
                            title={t("wording.edit")}
                            onClick={() => {
                              setIsModify(true);
                              setSelecetd(r);
                              setCatModal(true);
                            }}
                          >
                            <IconEdit />
                          </button>
                          <button
                            className="btn-icon delete"
                            title={t("wording.delete")}
                            onClick={() => {
                              setSelecetd(r);
                              setDeleteModal(true);
                            }}
                          >
                            <IconDelete />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          currentPage={safePage}
          total={filtered?.length}
          pageSize={PAGE_SIZE}
          onPage={setPage}
          label={t("wording.categories")}
        />
      </div>

      <Modal
        open={catModal}
        title={editingId ? t("wording.editCategory") : t("wording.newCategory")}
        onClose={() => setCatModal(false)}
        footer={
          <>
            <button
              className="btn-cancel-modal"
              onClick={() => setCatModal(false)}
            >
              <IconClose /> {t("wording.cancel")}
            </button>
            <button
              className="btn-save-modal"
              type="submit"
              onClick={() => formik.handleSubmit()}
            >
              <IconCheck /> {t("wording.save")}
            </button>
          </>
        }
      >
        <TextInput
          value={formik.values.name}
          onChange={(e) => formik.setFieldValue("name", e)}
          isRequired
          label={t("wording.name")}
          placeholder={t("wording.eGFloral")}
          errorText={formik.errors.name as string}
        />
        <TextArea
          value={formik.values.description}
          onChange={(e) => formik.setFieldValue("description", e)}
          label={t("wording.description")}
          placeholder={t("wording.shortDescriptionOptional")}
        />
      </Modal>

      <Modal
        open={deleteModal}
        title={t("wording.deleteCategory")}
        onClose={() => setDeleteModal(false)}
        footer={
          <>
            <button
              className="btn-cancel-modal"
              onClick={() => setDeleteModal(false)}
            >
              {t("wording.cancel")}
            </button>
            <button className="btn-del-ok" onClick={confirmDelete}>
              {t("wording.delete")}
            </button>
          </>
        }
      >
        <p className="confirm-msg">
          {t("wording.areYouSureYouWantToDelete")}{" "}
          <strong>&ldquo;{selected?.name}&rdquo;</strong>{t("wording.thisActionCannotBeUndone")}
        </p>
      </Modal>
    </>
  );
}
