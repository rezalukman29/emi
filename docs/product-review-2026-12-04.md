# Product review (Head of Product) — 2026-12-04

Scope: the whole EMI web app as it is on `daniel-staging-web` + this round's changes, the backend behaviour found in QA (Nov 28 – Dec 3), and a competitor scan. Audience: owner (PM) and main dev.

## 1. What EMI is (the flow as built today)

EMI is a **lending** inventory for event decor companies: the same stock goes out to an event and comes back.

1. **Set-up** — warehouses, items (catalogue), stock per warehouse, areas / sub-areas (event zones), stages (event status with cut-stock / scan rules), checklist templates, vendors (production, rent, outsource), RFID (preview).
2. **Plan an event** — create event (dates, PIC, QR type) → Parties (who is involved) → Agenda / timeline → Event layout (venue plan, tables, zones) → Event checklist → 3 Star check (AI) → Finance (contract, invoices).
3. **Book items** — Add Items (stock per warehouse, capped at stock) → assign area / sub-area → rent / outsource / production for what is missing.
4. **Prepare and go out** — stage moves (prepare → scan in → setup → running) → pick in Warehouse Hub (schedule, layout map, pick route) → scan to the event.
5. **Come back and close** — scan back → close & start checking → mark checked → For Return (return / transfer) → stock back → reports (event, inventory, stock opname, overview) and item history.

The flow is complete end-to-end in the web. The weak points are trust in the stock numbers (backend) and the parts that only live in one browser.

## 2. Biggest gaps (ranked)

| # | Gap | Why it matters | Where |
|---|---|---|---|
| 1 | **Stock numbers can be wrong** (E-1…E-7, R-1…R-3): qty edit not checked, return adds booked not scanned qty, deleting lines/events leaks stock, stock cut at booking instead of at the cut-stock stage | Everything (availability, picking, finance, reports) depends on it; one wrong number breaks trust | Backend P0 — `backend-requirements-2026-12-02.md` |
| 2 | **Availability by date** is missing | Lending business: "free on 12 Dec" ≠ "on the shelf today". Today a December booking blocks a January event | Backend F-11 |
| 3 | **Half the new features live in one browser** (checklist v2, finance, agenda, layouts + photos, parties, RFID, 3 Star) | Team can't share; data lost on another device | Backend F-01, F-12, F-14, F-17, F-20, F-21, F-22 |
| 4 | **No client-facing side**: no quote/proposal, e-signature, client portal, online payment | Every main competitor sells on this; today quotes live outside EMI | New epic |
| 5 | **No damage / loss flow** tied to return | Missing units are silently returned (E-2); no repair status, no charge-back | Backend E-2 + new "condition" field |
| 6 | **No kits / packages as first-class items** (backdrop + frame + lights) | Picking and booking 6 lines instead of 1; competitors (Current RMS, Rentman) are strong here | Partly exists (event packages); needs catalogue kits |
| 7 | **No crew / transport planning** | Event companies schedule crew and trucks with the gear; Rentman's main selling point | New epic (Parties tab is a first step) |
| 8 | **Notifications** (return due, low stock, agenda, overdue invoice) | Users must remember to check | Backend jobs |
| 9 | **Mobile scan app ↔ web** consistency (QR type, unit vs line) | Crew works on phones; rules must match web (R-2) | Mobile + backend |
| 10 | **Roles & permissions** per module (finance, layouts, settings) | Needed before more staff use it | Backend |

## 3. Competitor scan

| Capability | EMI (today) | Goodshuffle Pro | Booqable | Rentman | Current RMS | Cvent Event Diagramming (Social Tables) / AllSeated |
|---|---|---|---|---|---|---|
| Market | Event decor rental (ID) | Party & event rental | Small rental shops, online store | AV & event production | AV, lighting, staging | Venues & planners (layouts) |
| Inventory + availability | Stock per warehouse; **no date availability** | Conflict detection | Availability calendar | Real-time availability | Serialized, kits, repairs | — |
| Quotes / contracts / e-sign / payments | Finance preview (no e-sign / payment) | Quotes, contracts, e-signature, online payments, client portal | Online store + payments | Quotes & invoicing | Quotes & invoicing | — |
| Crew & transport | Parties tab (contacts only) | Delivery routing | — | Drag-and-drop crew planner, availability, skills | Limited | — |
| Scanning | QR (web + app); RFID preview | — | Barcode | Barcode, QR, **built-in RFID** | Barcode | — |
| Floor plans | **Event + warehouse layout, real sizes, checks, photos, items on map** | — | — | — | — | 2D plan + 3D preview, templates, versioning, sharing with permissions, seating & guest list |
| Warehouse map / pick route | **Yes (unique)** | — | — | Warehouse scanning | — | — |
| Checklists & AI check | **Yes (unique: 3 Star, proof photos)** | — | — | — | — | — |

What this means:
- **Where EMI is ahead**: warehouse floor map with pick routes, event layout tied to booked items, checklists with proof, AI 3 Star. No rental competitor in this scan combines layout + inventory.
- **Where EMI is behind**: selling (quote → e-sign → deposit → portal), date availability, crew/transport, kits/serials, and integrations (accounting, calendar, payment gateway such as Midtrans/Xendit for Indonesia).
- **Layout benchmark** (Cvent/AllSeated): templates, version restore, share-with-client (view/comment), seating by guest list, 3D preview. EMI now has templates, history/undo-to-step and real-size checks; missing: share link, guest seating, PDF export with legend.

## 4. Recommendations (next 3 releases)

1. **Trust release (backend P0)** — fix E-1…E-7 and R-1…R-3, then F-11 availability by date. Without this, more features add risk.
2. **Sell release** — quote/proposal from the booked items (with photos), e-signature, deposit link (Midtrans/Xendit), client portal page; link to Finance invoices. Biggest revenue gap vs Goodshuffle Pro.
3. **Team release** — move browser-only modules to the API (checklist, finance, agenda, layouts + photo upload, parties), roles & permissions, notifications; crew & truck scheduling on the event timeline (Parties → assigned crew with times).

Quick wins (web only): layout share/print as PDF with legend; kits in Add Items using event packages; "missing / damaged" quick report on return using the existing broken-item report.

## 5. This round (done in the same commit)

- Layout mapping UX: full-screen editor while editing (event page/menu hidden; "Exit full screen"); toolbar on one line; venue shape/size/floor-plan moved to the inspector when nothing is selected; Export/Import under "More"; phone hint for editing; space tabs no longer squashed.
- Vendor tables (Production, Rent, Outsource vendors + Outsource orders): sortable column headers.
- Vendor actions on every row: edit + "⋯" menu (open vendor page, call, WhatsApp, copy phone, see orders for outsource, delete — with a reason when delete is not allowed).

## Sources

- [AirPinpoint — Event rental management software 2026](https://airpinpoint.com/equipment-tracking/event-rental-software)
- [MyQuoteIQ — Top software for party rental businesses 2026](https://myquoteiq.com/top-8-softwares-for-party-rental-businesses-in-2026/)
- [Gitnux — Best event equipment rental software](https://gitnux.org/best/event-equipment-rental-software/)
- [Rentman vs Current RMS](https://rentman.io/rentman-vs-current-rms) · [Rentman inventory management](https://rentman.io/products/inventory-management-software) · [Rentman on Software Advice](https://www.softwareadvice.com/retail/rentman-profile/)
- [Goodshuffle Pro on Capterra](https://www.capterra.com/p/167364/Goodshuffle-Pro/) · [Goodshuffle Pro reviews](https://www.capterra.com/p/167364/Goodshuffle-Pro/reviews/) · [Goodshuffle Pro on Product Hunt](https://www.producthunt.com/products/goodshuffle-pro)
- [Social Tables event layout software](https://socialtables.com/event-layout-software) · [AllSeated vs Social Tables](https://perfectvenue.com/post/allseated-vs-social-tables) · [Cvent Event Diagramming on Capterra](https://www.capterra.com/p/10021770/Cvent-Event-Diagramming)

Note: most competitor claims come from vendor pages or review aggregators; check pricing and features on each vendor's site before deciding.
