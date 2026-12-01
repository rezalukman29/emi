# Warehouse + Event Layout vs real-world conditions (2026-12-01)

Who: Claude, for the owner. Scope: the Warehouse Layout editor / Hub map and Event Detail → Layout.
Planning figures below are rules of thumb for drawing a plan. The rack supplier, the forklift spec sheet,
venue management and local fire rules have the final say.

## 1. Research summary

### Warehouses (small SE-Asian decor warehouses)
| Topic | Real-world figure | Source |
|---|---|---|
| Aisle for a counterbalance forklift | ≈ 3.6 m (12 ft); conventional racking was designed around it | OSHA eTool, narrow aisles: https://www.osha.gov/etools/powered-industrial-trucks/workplace/narrow-aisles |
| Aisle for a reach truck | 2.8–3.2 m | Mecalux warehouse manual: https://www.mecalux.com/warehouse-manual/warehouse-design/forklift-aisle-width ; Cisco-Eagle: https://www.cisco-eagle.com/blog/2013/05/31/key-considerations-for-warehouse-aisle-widths/ |
| Pedestrian / hand picking lane | ≥ 1 m (3.3 ft) | BigRentz aisle guide: https://www.bigrentz.com/blog/forklift-aisle-width-requirements-osha-standards-and-planning-guide |
| Hand pallet truck turning a 1.2 m pallet | ≈ 1.8–2.0 m (industry rule of thumb; no single standard found) | same guides; verify with the truck spec |
| Selective pallet rack bay | beam 2.7 m (2 pallets), depth ≈ 1.1 m, 3–4 beam levels | Adaptalift selective racking guide: https://adaptalift.com.au/blog/2011-08-24-what-is-selective-racking-warehouse-racking-guide-part-2 |
| Shelving / long-span | shelving bay ≈ 1.0 × 0.5 m, 5 levels; long-span ≈ 2.0 × 0.6 m, 4 levels | supplier catalogues (common sizes) |
| Location codes | zone-aisle-rack-bay-level, e.g. `GD1-A01-03-2`; label every slot | common WMS practice |
| Big decor (backdrop panels, arches, gazebo parts) | floor / bulk lanes, not racks; keep a staging area near the door | practice |

### Event venues (weddings / gala)
| Topic | Real-world figure | Source |
|---|---|---|
| Round 150 cm (60") | 8 pax comfortable; 9–10 is cramped | Party Rental Ltd: https://help.partyrentalltd.com/how-many-people-can-sit-at-a-table ; WeddingWire forum threads |
| Round 180 cm (72") | 10 pax (12 is a squeeze) | same |
| Banquet 180 × 75 / 240 × 75 cm | 6 / 8 pax | common rental sizes |
| Space between round tables | 1.5–1.8 m (5–6 ft) edge to edge so two chairs back-to-back + a waiter fit; footprint per 72" table ≈ 4.3 × 4.3 m | Giggster tables & chairs guide: https://giggster.com/guide/portions/tables-chairs/ |
| Floor per guest | seated banquet ≈ 1.0–1.2 m² (10–12 ft²), theatre ≈ 0.6–0.7 m², standing ≈ 0.6–0.75 m² | Social Tables capacity guide: https://www.socialtables.com/?p=27737 ; Engineering Toolbox: https://www.engineeringtoolbox.com/number-persons-buildings-d_118.html |
| Legal occupant load (different from planning) | IBC: 15 net ft²/person tables & chairs, 7 chairs only, 5–7 standing | Minnesota State Fire Marshal: https://dps.mn.gov/divisions/sfm/Documents/Occupancy-Load-Assembly.pdf |
| Exits | more than ~50 people → at least 2 exits; more for 500+ / 1000+ (IBC rule of thumb; local code decides) | general building-code knowledge, not confirmed by one source |

## 2. Roast: what was unrealistic before this change
1. **Aisle check was a fixed "< 2 m".** Wrong for a forklift (needs 3.6 m) and too strict for hand picking (1 m). It
   also only looked at drawn "aisle" blocks: two racks 1 m apart with no aisle block drawn were never flagged.
2. **Racks had no real sizes.** A rack was a 6 × 1 m box with 6 bays of 1 m. A pallet rack bay is 2.7 × 1.1 m; nobody
   could draw one without measuring by hand.
3. **Template contradicted itself:** bulk lanes 1 m apart (no hand pallet fits).
4. **Location codes existed only on screen** (A01-03-2). No warehouse prefix, no way to print labels.
5. **Tables were 2.0 m / 2.2 m round with 10 seats** — 2.2 m is not a rental size; the garden template used 2 m for 8
   pax. **No clearance check**: tables could be drawn touching chairs.
6. **No capacity or exit sense.** A 1,320 m² ballroom template with 320 seats had **one** guest door (the second
   door was a loading door). No floor-area-per-guest estimate.
7. Missing common event elements: buffet line, photo booth.
8. No way to attach a reference photo or the items a spot needs (owner's extra request).

## 3. What changed (this commit)
- `src/lib/layoutStandards.ts` (new, pure, tested): equipment → minimum aisle (manual 1.0, hand pallet 1.8, reach 2.8,
  forklift 3.6 m); rack presets (shelving, long-span, pallet); facing-gap check between racks / bulk / walls;
  location code + CSV list; table presets with pax; table clearance (1.5 m); capacity (m² per guest, outline area);
  exits needed.
- Warehouse editor: "Equipment in the aisles" + "Location prefix" in Overview; 3 rack-preset buttons; "Location list
  (CSV)" for labels; new check "Aisle too narrow for the equipment"; aisle-block check follows the equipment.
  Template: bulk lanes moved apart, equipment = hand pallet.
- Event layout: table-size presets (Ø150 8 pax, Ø180 10 pax, banquet 180/240, cocktail); round/long table defaults
  1.8 m / 2.4 × 0.75 m; new elements buffet line, photo booth, pin; checks "Tables too close", "Not enough guest
  exits", "More seats than the floor fits"; status bar shows area and seated / standing estimate. Templates use real
  table sizes and get an emergency / side exit.
- Attachments (owner's extra scope): photos (compressed to ≤ 1280 px JPEG 0.75, stored in IndexedDB, only ids in
  the layout JSON) and items with qty on any block or a new **pin**; badge on the map; lightbox; over-booked /
  over-stock warning; event "Not on the map yet" list.

## 4. Left / needs API / needs the owner
- **Butuh API** (docs/backend-notes.md F-20, api-backlog §16/§17): store layouts, photo upload, attachment fields.
  Today photos are in this browser only; another device sees the badge count but "?" thumbnails.
- **Owner decisions:** which equipment each warehouse really uses (sets the aisle rule); warehouse prefix for
  location codes (e.g. GD1, BDG); comfortable pax per round table (8 or 10 on Ø150?); the clearance the team wants
  (1.5 m default); do the official venue capacity and exits come from the venue (field per venue)?
- Not done: rack height / clear height under sprinklers (needs ceiling height per warehouse), fire-extinguisher /
  hydrant markers, power points on event plans, chair-level seat numbering, load-in time windows. Diagonal / rotated
  racks are not aisle-checked (only straight boxes).
