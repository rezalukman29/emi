# QA report — event booking and inventory (2026-11-29)

Tester: Claude. Staging data, **read only** (all writes blocked). Data audit = every event (65), every event line the API returns (500) and every stock row it returns (1,912), cross-checked.

## Bugs found in the web and fixed in this commit
| # | Problem | Business impact | Fix |
|---|---|---|---|
| W-1 | Add Items: pressing **Add** several times on the same item stacked the cart past warehouse stock (e.g. stock 9 → cart 27) | Event could be booked with items the warehouse does not have | Cart total per stock row is capped at the stock, with a message pointing to Borrow / Production |
| W-2 | Add Items: the qty box **in the cart** accepted any number (typed 50 with stock 9) | Same as W-1 | Cart qty capped at the stock captured when the item was added |
| W-3 | Item history and Warehouse Hub read only the **first 100 events per status** | Once a status has more than 100 events, history and the hub silently miss events | All pages are read (new `src/lib/fetchAllPages.ts`) |

Checked after fix: typed 59 → box shows 9; Add ×3 → cart 9 + warning; cart typed 50 → 9. No save request was sent.

## Checked and fine
- Event list / detail / tabs (Items, Checklist, 3 Star, Timeline, Layout, Finance) open with no errors.
- The qty box in the item picker already limits to the stock (and empty → 1).
- No event ends before it starts; no event longer than 30 days.
- No negative stock found in readable rows (earlier bug B-01 looks fixed).
- Stock status (SAFE / WARNING / CRITICAL) matches stock vs minimum on all rows.
- Small lists (warehouses 16, sub areas 69, statuses 10, loans, outsource) are not cut off.

## Problems in backend data (for the developer → backend-notes B-20 … B-25)
| ID | What | Size |
|---|---|---|
| B-20 | Stock list paging loses rows: total says 1,940, only 1,912 can be read | 28 items may be invisible in Inventory lists |
| B-21 | Event lines list stops at exactly 500 | Reports may miss lines |
| B-22 | Impossible scans: returned > taken out (46), taken out > booked (1), qty ≤ 0 (1), duplicate lines (5) | Stock counts drift |
| B-23 | 106 event lines point to a stock row that is not in the list | History shows "unknown item" |
| B-24 | "stock used" larger than stock on 3 items | Wrong "available" numbers |
| B-25 | Over-booking on dates: 12 in history, **1 upcoming** (Lampu Mini Charles Putih, 28 Feb 2027, booked 1, stock 0); one line books 3,897 Artificial Grass against 10 | Needs a server-side check; the web now blocks it in the picker only |
| — | Overdue: 28 lines (31 units) from finished events not scanned back | Follow-up for the warehouse team |

## Not covered
- Saving a booking end-to-end (writes blocked on purpose; needs a QA- event with cleanup if you want it).
- Booking check uses current shelf stock (`stok_gudang`); "free on those dates" needs the availability API (feature review #1).
- Not tested on a real phone.
