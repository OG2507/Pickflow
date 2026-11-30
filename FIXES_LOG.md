# PickFlow — Fixes & Stock-Integrity Log

A running record of bugs/data errors found, what caused them, what was done, and
whether stock was left correct. Newest first. When a new error is found, add an
entry using the template at the bottom. Keep it factual and verified.

**Legend for Stock impact:** `None` · `Corrected` · `Recount needed` · `Self-corrected` (already fixed by later stock checks).

---

## 2026-11-30 — Sign-in accepted but stayed on the login page

- **Symptom:** after the server move, signing in at `jksb.pickflow.co.uk` didn't get past the login page.
- **Cause (likely):** the login page preloads the menu links; signed out, each redirects to `/login`, and the router reused that after sign-in. Supabase accepted the sign-in and opening `/` directly worked. Not reproduced with a login. `app/login/page.tsx`.
- **Scale:** one sign-in reported; could affect any sign-in from a signed-out page.
- **Action:** login now does a full page load of `/`.
- **Stock impact:** **None.**
- **Status:** fix (`3663711`) **deployed live 2026-11-30** on the new server; not yet tried with a sign-in. Separate, not fixed: login history (`tblsessionlog`) inserts are rejected with a 400.

## 2026-11-30 — Old tab moved a Completed order back to Picking

- **Symptom:** order 10748-28092-100 showed Completed in one tab and not completed in another.
- **Cause:** `advanceStatus` writes the next status from the tab's own copy of the order without checking the database. A tab still showing Printed set Completed back to Picking and recalculated `quantitypicked` from the stock left. `app/orders/[id]/page.tsx`.
- **Scale:** one order. B10-47 went from 100 picked to 33; the other 13 lines were unchanged.
- **Action:** database only: order set to Completed, B10-47 `quantitypicked` set to 100. Not written to the activity log.
- **Stock impact:** **None.** 560 ordered, 560 in pick movements; deducted once.
- **Code fix:** every order status change now goes through `lib/orderStatus.ts`, which saves only if the order still has the status the tab shows. Confirm Pick checks before any stock moves. Covered by `test/order-status.test.ts`.
- **Status:** order corrected. Code fix (`8e5dd9c`) **deployed live 2026-11-30** with the print-window fix (`dc6d682`); neither yet tried in a browser.

## 2026-09-06 — Confirm Pick could deduct stock twice (Step Back → re-pick)

- **Symptom:** suspicion that stock wasn't coming off correctly.
- **Cause:** `stepBack` moves an order back from *Dispatched* to *Picking* but does **not** return the picked stock. Pressing Confirm Pick again deducted a second time. `app/orders/[id]/page.tsx`.
- **Scale:** 4 orders were dispatched twice; only **JKS-46220-100** actually double-deducted (~403 units net). The other three (10334-27509-100, 10311-27470-100, JKS-27169-100) were caught by the in-flight click-guard — status logged twice but stock deducted once.
- **Action:** added a **double-deduction guard** in `confirmPick` — if pick movements already exist for the order number, it aborts before any stock change. Verified with full `next build`.
- **Stock impact:** **Self-corrected.** JKS-46220-100's four products (B15-12, B10-52, B02-43, B17-49) have all been physically stock-checked and/or restocked since 17 Jul, so their counts are already right. **Deliberately NOT reversed** — adding stock back now would corrupt the corrected counts.
- **Status:** guard **committed & pushed** (`013042b`, 2026-09-06); **deployed live 2026-11-04** (build green, PM2 restarted, site returning 200). No data change required.

## 2026-09-06 — Products sold but not tracked (stock never came off)

- **Symptom:** order 10441 — Australian Flag (B03-14) stock set to 90, order processed, stock stayed at 90.
- **Cause:** `pickingbintracked = false` on the product, so Confirm Pick intentionally skips its stock. Not a code bug — a data flag. The earlier "flip to tracked" exercise covered only the 724 zero-bin rows, not the whole catalogue.
- **Scale:** 251 active non-bundle products untracked; **32 of them are actively sold** (~10 are main B-code badges with real stock).
- **Action:** switched **B03-14 (product 569)** to tracked (it has Picking Bin X8104 + Overflow OV69). Generated `untracked-products-worksheet.csv` (32 products, 9 pre-recommended) for Stephen to confirm which others to switch on.
- **Stock impact:** **Recount needed** per product when switched on — their counts are *overstated* because past sales never deducted. B03-14 was fine (fresh count of 90).
- **Status:** B03-14 done. Remaining 32 awaiting Stephen's worksheet.

## 2026-08 — Confirm Pick lost stock when the picking bin was empty

- **Symptom:** picking-bin quantities on screen didn't match the shelf; unexplained shortages.
- **Cause:** the stock query filtered `quantityonhand > 0`, which **excluded an empty picking bin**. With the bin invisible, the opened-bag surplus was never returned to it and vanished; later orders then opened phantom bags. Under-counted stock. `app/orders/[id]/page.tsx`.
- **Scale:** **82 mis-picks, 53 products, 60 orders, since 15 Apr.** 10 of those orders raised backorders (3 still open at time of finding) — likely phantom.
- **Action:** fixed the query to always load the bin (even at 0) and guard the bin take (commit `6860d9f`, **deployed**).
- **Stock impact:** **Recount needed** — `stock-recount-worksheet.csv` (53 products, 143 locations) issued for physical counts to be written back by `StockLevelID`. **Not yet applied.**
- **Status:** code fixed & live; data recount outstanding.

## 2026-08 — Royal Mail label weight wrong for split bands

- **Symptom:** wrong weight declared to Royal Mail; risk of parcel rejection. A first attempt used a per-*format* weight, which broke for Medium Parcel (three bands: 2000/10000/20000 g).
- **Cause:** weight was derived from parcel format, not the specific rate.
- **Action:** label now declares the **`Max Weight (g)` of the order's shipping rate** (editable in Admin → Shipping Rates), across single/bulk Click & Drop and the CSV export (commit `9838d8b`, **deployed**).
- **Stock impact:** **None** (shipping only).
- **Status:** done & live.

---

## Deploy state (keep current)

- **Moved 2026-11-30** to `158.220.91.84` (shared with Oceanus Email and the Platform). Supabase did not move.
- Live server: `jks.pickflow.co.uk`, app `/opt/pickflow/app`, user `pickflow`, systemd service `pickflow` on 127.0.0.1:3002, own Node 22 at `/opt/pickflow/bin/node`. Not PM2.
- Deploy, as root: `cd /opt/pickflow/app && runuser -u pickflow -- git pull --ff-only`; then `systemd-run --wait --pipe -p User=pickflow -p MemoryMax=3G -p WorkingDirectory=/opt/pickflow/app -E HOME=/opt/pickflow -E PATH=/opt/pickflow/bin:/usr/bin:/bin /opt/pickflow/bin/node node_modules/next/dist/bin/next build`; then `systemctl restart pickflow`, only if the build is green.
- Old server `62.171.171.58` (PM2 `pickflow`) is a fallback with the Badge Room order check off. Only one server may run that check, or an order could import twice.
- **Data/stock fixes do NOT need the server** — they go straight through the Supabase database. SSH is only for deploying code.
- **Deployed:** the double-deduction guard (`013042b`) went live 2026-11-04. Claude can SSH to the old server with `~/.ssh/id_ed25519_pickflow` (root@62.171.171.58).

---

## Template for a new entry

```
## YYYY-MM-DD — <short title>

- **Symptom:** what was observed.
- **Cause:** root cause + file/flag.
- **Scale:** how many products/orders, date range.
- **Action:** what was changed (code commit and/or data change).
- **Stock impact:** None / Corrected / Recount needed / Self-corrected — and the detail.
- **Status:** code deployed? data corrected? outstanding items?
```
