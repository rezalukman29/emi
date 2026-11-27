# Feature review — what to add next (2026-11-27)

Written by Claude for the owner after the data-kit round. Ordered by value for an event-lending business. "API" = needs backend work (see `backend-notes.md`).

| # | Feature | Why it matters | Effort | Needs API |
|---|---|---|---|---|
| 1 | **Availability calendar per item** (booked / out / free by date) | The core question "can I promise this for 12 Dec?" — today answered per event only | M | Yes: availability by date range |
| 2 | **Conflict warning when booking** (same item, overlapping events, not enough qty) | Prevents double-booking, the most expensive mistake | S–M | Partly (needs booked qty per date) |
| 3 | **Damage / repair status** on return (broken, in repair, written off) | Stock "on hand" is wrong if broken items count as available | M | Yes: item condition + repair log |
| 4 | **Barcode / QR label printing** per item and per rack slot | Speeds scan-out/in; makes the floor map useful on the floor | S | No (print from existing codes) |
| 5 | **Bulk import for items, vendors, users** | Onboarding a new client from Excel in minutes | M | Yes (F-18) |
| 6 | **Export all pages** for big lists | Accountants want the full list, not page 1 | S | Yes (F-19) |
| 7 | **Saved filters / views** per user ("my events this month") | Daily speed for planners | S | No (local) → later API |
| 8 | **Notifications**: return due tomorrow, low stock, agenda reminders | Moves the team from checking to being told | M | Yes: push/email jobs |
| 9 | **Client portal / share link** for the event plan (read-only) | Fewer WhatsApp screenshots; looks professional | M | Yes: public token |
| 10 | **Roles & permissions per module** (who may edit layout, timeline, finance) | Open owner question; needed before more teams join | M | Yes |
| 11 | **Item photos & kits** (one "kit" = backdrop + frame + lights) | Pick by kit instead of 6 lines; photos reduce wrong picks | M | Yes: kit table, photo upload |
| 12 | **Mobile scan mode on web** (camera scan in browser) | Crew without the app can still scan | S–M | No |

Recommended next 3: **#2 conflict warning**, **#3 damage status**, **#4 labels** — they protect stock accuracy, which everything else depends on.

Open owner questions still waiting: template steps, return buffer days, landing contact/logo and whether it replaces `/`, who may edit layouts/timelines, item total definition, ownership model, Event Layout menu.
