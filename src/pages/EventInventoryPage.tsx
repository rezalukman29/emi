import ItemDetailPanel from '../components/item/ItemDetailPanel';
import { eventLinePanel } from '../components/item/itemPanelData';
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { IconEye, IconSearch } from "../components/icons";
import Pagination from "../components/Pagination";
import SortTh from "../components/SortTh";
import useGetEventInventory, {
  type GetEventInventoryParams,
  type EventInventoryItem,
  type NullableInt64,
} from "../hooks/api/useGetEventInventory";
import useGetEventStatus from "../hooks/api/useGetEventStatus";
import useSearchEvents from "../hooks/api/useSearchEvents";
import { useTranslation } from "react-i18next";
import { usePageSize } from "../lib/pageSize";
import DataToolbar from "../components/data/DataToolbar";
import { rowClick } from "../components/data/AutoDetail";
import { autoColumns } from "../lib/dataKit";

const DEFAULT_PAGE_SIZE = 20;

function nullableIntValue(value: NullableInt64) {
  return value.Valid ? value.Int64 : 0;
}

function getEventStatusId(item: EventInventoryItem) {
  if (item.event_status_id.Valid) return item.event_status_id.Int64;

  const eventStatusId = Number(item.event_status);
  if (Number.isFinite(eventStatusId) && eventStatusId > 0) return eventStatusId;

  const statusId = Number(item.status);
  if (Number.isFinite(statusId) && statusId > 0) return statusId;

  return null;
}

export default function EventInventoryPage() {
  const PAGE_SIZE = usePageSize(DEFAULT_PAGE_SIZE);
  const { t } = useTranslation();
  const [dkRow, setDkRow] = useState<any>(null);
  const navigate = useNavigate();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] =
    useState<GetEventInventoryParams["sortBy"]>("event_name");
  const [sort, setSort] = useState<GetEventInventoryParams["sort"]>("ASC");

  const { data, isLoading, isError } = useGetEventInventory({
    params: {
      page,
      limit: PAGE_SIZE,
      search,
      sort,
      sortBy,
    },
    options: { keepPreviousData: true },
  });
  const { data: eventStatusResponse, isLoading: isEventStatusLoading } =
    useGetEventStatus({
      options: { staleTime: 5 * 60 * 1000 },
    });
  const { data: searchableEventsResponse } = useSearchEvents({
    staleTime: 5 * 60 * 1000,
  });

  const rows = data?.data ?? [];
  const total = data?.total_records ?? 0;
  const currentPage = data?.page ?? page;
  const eventCount = useMemo(
    () =>
      new Set(rows.map((row) => row.event_name.trim()).filter(Boolean)).size,
    [rows],
  );
  const eventStatusNames = useMemo(
    () =>
      new Map(
        (eventStatusResponse?.data?.data ?? []).map((status) => [
          status.id,
          status.name,
        ]),
      ),
    [eventStatusResponse?.data?.data],
  );
  const eventIdsByName = useMemo(() => {
    const candidates = new Map<string, number[]>();
    const events = searchableEventsResponse?.data?.data ?? [];

    events.forEach((event: { id?: unknown; name?: unknown }) => {
      const id = Number(event.id);
      const name = String(event.name ?? "").trim().toLowerCase();
      if (!name || !Number.isSafeInteger(id) || id <= 0) return;
      candidates.set(name, [...(candidates.get(name) ?? []), id]);
    });

    return new Map(
      [...candidates.entries()].map(([name, ids]) => [
        name,
        new Set(ids).size === 1 ? ids[0] : null,
      ]),
    );
  }, [searchableEventsResponse?.data?.data]);

  function getEventStatusName(item: EventInventoryItem) {
    const statusId = getEventStatusId(item);
    if (statusId !== null) {
      if (isEventStatusLoading) return "Loading…";
      return eventStatusNames.get(statusId) ?? String(statusId);
    }

    const status = String(item.event_status || "").trim();
    return status || "-";
  }

  function applySearch() {
    setSearch(searchInput.trim());
    setPage(1);
  }

  function handleSort(field: GetEventInventoryParams["sortBy"]) {
    if (sortBy === field) {
      setSort((direction) => (direction === "ASC" ? "DESC" : "ASC"));
    } else {
      setSortBy(field);
      setSort("ASC");
    }
    setPage(1);
  }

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
          {t("wording.eventInventory")}
        </h1>
      </div>

      <div className="stats-bar" style={{ gridTemplateColumns: "repeat(3,1fr)" }}>
        {[
          { label: t("wording.totalRecords"), value: total, color: "var(--brand)", bg: "var(--brand-bg)" },
          { label: t("wording.eventsOnThisPage"), value: eventCount, color: "var(--green)", bg: "var(--green-bg)" },
          { label: t("wording.showing"), value: rows.length, color: "var(--purple)", bg: "var(--purple-bg)" },
        ].map((stat) => (
          <div key={stat.label} className="stat-card">
            <div className="stat-icon" style={{ background: stat.bg }}>
              <span className="stat-value" style={{ color: stat.color }}>
                {stat.value}
              </span>
            </div>
            <span className="stat-label">{stat.label}</span>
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
                placeholder={t("wording.searchEventOrItem")}
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") applySearch();
                }}
              />
            </div>
            <button className="btn-search" onClick={applySearch}>
              {t("wording.search")}
            </button>
          </div>
        </div>

        <div className="dk-table-tools">
          <DataToolbar rows={rows} columns={autoColumns(rows as any[])} name={t("dataKit.names.eventInventory")} />
          <ItemDetailPanel open={Boolean(dkRow)} onClose={() => setDkRow(null)} kind="event" {...(dkRow ? eventLinePanel(dkRow, t, getEventStatusName(dkRow)) : { name: '', stats: [], facts: [] })}
            actions={dkRow ? <>{Number(dkRow.fix_event_list_id) > 0 && <button type="button" className="btn btn-primary" onClick={() => navigate(`/event-detail?id=${dkRow.fix_event_list_id}`)}>{t('itemPanel.openEvent')}</button>}</> : undefined} />
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <SortTh
                  label={t("wording.event")}
                  id="event_name"
                  sortCol={sortBy}
                  sortAsc={sort === "ASC"}
                  onSort={handleSort}
                  style={{ minWidth: 120 }}
                />
                <SortTh
                  label={t("wording.location")}
                  id="event_location"
                  sortCol={sortBy}
                  sortAsc={sort === "ASC"}
                  onSort={handleSort}
                  style={{ width: 140 }}
                />
                <SortTh
                  label={t("wording.status")}
                  id="event_status"
                  sortCol={sortBy}
                  sortAsc={sort === "ASC"}
                  onSort={handleSort}
                  style={{ width: 180 }}
                />
                <SortTh
                  label={t("wording.item")}
                  id="nama_barang"
                  sortCol={sortBy}
                  sortAsc={sort === "ASC"}
                  onSort={handleSort}
                />
                <th style={{ width: 110, textAlign: "right" }}>{t("wording.stockItem")}</th>
                <th style={{ width: 120, textAlign: "right" }}>{t("wording.stockInCart")}</th>
                <th style={{ width: 70, textAlign: "center" }}>{t("wording.action")}</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && rows.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: "center", padding: 32 }}>
                    {t("wording.loadingEventInventory")}
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td
                    colSpan={7}
                    style={{ textAlign: "center", color: "var(--red)", padding: 32 }}
                  >
                    {t("wording.failedToLoadEventInventory")}
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    style={{ textAlign: "center", color: "var(--text-muted)", padding: 32 }}
                  >
                    {t("wording.noResultsFound")}
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const stockItem = nullableIntValue(row.stok_barang);
                  const stockInCart = nullableIntValue(row.stok_di_keranjang);
                  const eventId = eventIdsByName.get(
                    row.event_name.trim().toLowerCase(),
                  );

                  return (
                    <tr key={row.id} className="dk-clickable" onClick={rowClick(() => setDkRow(row))}>
                      <td style={{ fontWeight: 600 }}>{row.event_name || "-"}</td>
                      <td>{row.event_location || "-"}</td>
                      <td>
                        <span
                          className="badge badge-blue"
                          style={{
                            fontSize: 10.5,
                            maxWidth: 160,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            display: "inline-block",
                          }}
                        >
                          {getEventStatusName(row)}
                        </span>
                      </td>
                      <td>{row.nama_barang || "-"}</td>
                      <td
                        style={{
                          textAlign: "right",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {stockItem}
                      </td>
                      <td
                        style={{
                          textAlign: "right",
                          fontVariantNumeric: "tabular-nums",
                          color: stockInCart > stockItem ? "var(--red)" : "inherit",
                        }}
                      >
                        {stockInCart}
                      </td>
                      <td style={{ textAlign: "center" }}>
                        {eventId ? (
                          <button
                            type="button"
                            className="btn-icon"
                            title={t("wording.viewEventDetail")}
                            aria-label={t("dynamic.viewEventDetail", { name: row.event_name })}
                            style={{ color: "var(--brand)" }}
                            onClick={() => navigate(`/event-detail?id=${eventId}`)}
                          >
                            <IconEye />
                          </button>
                        ) : (
                          <span
                            title={t("wording.eventDetailIsUnavailableBecauseAUniqueEvent")}
                            style={{ color: "var(--text-muted)" }}
                          >
                            —
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          currentPage={currentPage}
          total={total}
          pageSize={PAGE_SIZE}
          onPage={(nextPage: number) => setPage(nextPage)}
          label={t("wording.records")}
        />
      </div>
    </>
  );
}
