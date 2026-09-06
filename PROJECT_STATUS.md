# PROJECT_STATUS.md — PickFlow

> Handover record for StephenOS, Claude and Codex.
> Status verified: **2026-08-13**. Written from live repo/DB/server evidence (see *Evidence reviewed*). Where the chat and live evidence could not both be confirmed, the item is marked `Uncertain`.

---

## Project name

**PickFlow** — custom warehouse management system for Oceanus Group / JK's Bargains (trading brands include *JK's Bargains* and *The Badge Room*).

Repository: `OG2507/PickFlow` (GitHub). Local working copy: `C:\GIT\pickflow`.

---

## Purpose

PickFlow is a bespoke web application that runs the warehouse and order-fulfilment side of the business: catalogue, stock, purchase orders, order picking, courier labels and accounting exports. It replaces spreadsheets and manual processes with a single system that warehouse staff operate entirely through the UI (a stated principle: **staff must never need direct database access**).

It exists because the business sells the same products across several channels (a Shopwired website, eBay, The Badge Room website via Commerce84, and manual/wholesale orders) and needs **one source of truth for stock and orders**, plus automated label printing and bookkeeping.

Intended outcome: accurate multi-channel stock, fast and correct picking, automated Royal Mail labels and QuickFile invoicing, and (longer term) a productised platform that could serve other clients.

---

## Current status

**Active — live in production, go-live recently completed / ongoing hardening.** `Current`

- The app is deployed and serving at **`jks.pickflow.co.uk`** (verified 2026-08-13: server `HEAD = 6860d9f`, PM2 process healthy).
- It is also run locally on `localhost:3000` for development on two machines (PC primary + laptop), kept in sync via Git.
- The **Supabase database is cloud-hosted and shared** by local and production (it does not move between environments).
- Some go-live hardening remains: production RLS review for public exposure, Supabase auth redirect URLs, and server working-tree reconciliation (see *Risks* and *Work underway*).

---

## How it works

Plain-language workflow:

1. **Orders come in** from multiple sources:
   - **Shopwired** website — pulled by a sync route (paid orders, last 30 days).
   - **The Badge Room / Commerce84** — pulled automatically by a background poller (paid, server-verified fulfilments).
   - **eBay** — currently recorded/managed manually (direct API link is planned, not built).
   - **Manual / wholesale** — entered in the UI or bulk-imported from spreadsheet/paste.
2. **Orders are processed** through a status lifecycle: **New → Printed → Picking → Dispatched → Invoiced → Completed** (plus **Cancelled**).
3. **Picking / Confirm Pick** deducts stock. For each stock-tracked product it takes from the **Picking Bin** first, then **Overflow** locations in priority order, opening whole bags where needed and returning the opened-bag remainder to the picking bin. Shortfalls raise a **backorder** child order (`-BO1`).
4. **Courier labels** are produced via **Royal Mail Click & Drop** — either a direct API push (single or bulk) or a CSV export. The label declares the **top of the shipping rate's weight band** (its `Max Weight (g)`) so an under-declared weight can't get a parcel rejected.
5. **Accounting** is exported to **QuickFile** as CSV (single and bulk).
6. **Stock is fed back out** to selling channels: a read-only stock feed to Commerce84, and a Shopwired stock-position CSV (availability wording + opening-stock quantities).

Inputs: orders (multi-channel), purchase-order receipts, stock checks/adjustments.
Outputs: picked/dispatched orders, Royal Mail labels, QuickFile invoices, channel stock feeds.

---

## Important locations

| Location | Purpose |
|---|---|
| `C:\GIT\pickflow` | Main project folder / primary local working copy (this repo). |
| GitHub `https://github.com/OG2507/PickFlow.git` (`origin`) | Remote repository / off-machine backup. |
| Second dev machine (laptop) | Additional working copy, kept in sync via Git. `Uncertain` (path not verified here). |
| `/home/pickflow/web/jks.pickflow.co.uk/private/app` (server `root@platforms`, Contabo) | **Production deployment.** Runs under **PM2**, process name `pickflow` (id 1, fork). A second unrelated app `painradar` runs under the same PM2. |
| Supabase project `svzrvgwqdeshqsagzlfc` | Cloud PostgreSQL database + Auth + Storage. Shared by local and production. |
| `app/` | Next.js App Router pages + API routes. |
| `components/`, `lib/` | Shared React components and helpers/hooks. |
| `docs/` | Markdown specs (Commerce84 order/stock, stock-availability messaging) + three `.docx` guides (Process, Technical, User) that **lag behind CLAUDE.md**. |
| `database/` | SQL scripts (`PickFlow_Database_Creation_v3.1.sql`, `pickflow_schema_v1.sql`, `seed_subcategories.sql`). **Warning: these are a partial redesign and do NOT fully match the live DB** — trust the code's `.from()` calls, not these scripts. |
| `CLAUDE.md` | **The authoritative source-of-truth agent brief** — kept ahead of the `/docs` Word files. Read before writing code. |
| `AGENTS.md` | Note that this Next.js (16) has breaking changes vs training data. |
| `C:\Users\venus\.claude\projects\C--GIT-pickflow\memory\` | Claude auto-memory (deploy mechanics, server divergence). Not part of the repo. |
| `C:\Users\venus\Downloads\` | Working delivery folder for generated CSVs (e.g. `stock-recount-worksheet.csv`). |
| ComfyUI output folders (e.g. `D:\ComfyUI-Data\output\...`) | Creative asset generation for The Badge Room product images. **Outside this repo**; peripheral to PickFlow. `Uncertain`/peripheral. |

---

## System relationships

Direction shown as **A → B** (A sends to / drives B).

- **Shopwired website → PickFlow** *(Current)*: order sync route imports paid Shopwired orders. Duplicate-guarded on `externalorderref`.
- **PickFlow → Shopwired** *(Current)*: stock-position CSV export (availability wording + opening-stock quantities) uploaded via Shopwired product import. Website SKUs resolve through `tblskumapping`.
- **Commerce84 / The Badge Room → PickFlow** *(Current)*: background poller claims paid fulfilments and creates orders. Commerce84 **does not** write to PickFlow's database directly; it exposes an HTTP endpoint PickFlow pulls from, authenticated by a shared machine secret.
- **PickFlow → Commerce84** *(Current)*: read-only stock feed (`POST /api/commerce84/stock`) returns live quantities per website SKU. **It does not allocate/reserve stock** — Commerce84 must keep live Stripe disabled until an atomic reservation exists (documented launch boundary).
- **PickFlow → Royal Mail Click & Drop** *(Current)*: label creation via direct API (single `clickanddrop`, bulk `clickanddrop-bulk`) and CSV export (`royalmail-export`). eBay orders are skipped on the API push.
- **PickFlow → QuickFile** *(Current, CSV only)*: invoice/accounting CSV export. Direct QuickFile API is **planned, not built**.
- **eBay ↔ PickFlow** *(Planned)*: two-way listing/stock link not built; eBay orders handled manually today.
- **PickFlow ↔ Supabase** *(Current)*: all data + auth + storage.
- **Claude / Codex → PickFlow** *(Current)*: AI agents develop the codebase, run DB queries via the Supabase MCP, and generate data-fix worksheets. Changes are committed to Git by Stephen.
- **StephenOS** *(Uncertain)*: this document is intended to feed StephenOS as a handover record. No StephenOS-specific hooks were found **in this repository**; relationship is organisational/contextual — confirm with Stephen.
- **Percy, Baldrick** *(Uncertain)*: **not referenced anywhere in this repository.** Any relationship is external to PickFlow — confirm with Stephen before asserting.
- **ComfyUI** *(Uncertain/peripheral)*: used to generate The Badge Room product imagery outside this repo; not a runtime dependency of PickFlow.

---

## Current implementation

**Stack** *(Current, verified in `package.json`)*: Next.js **16.2.2** (App Router, Turbopack dev), React **19.2.4**, TypeScript 5, `@supabase/ssr` 0.10.2 + `@supabase/supabase-js` 2.101.1, `xlsx` 0.18.5. Tailwind 4 + `@tailwindcss/postcss` are installed as devDependencies **but CLAUDE.md states Tailwind is not in active use** — styling is custom CSS variables with a `pf-` prefix. *(Conflict flagged for Stephen — see Risks.)*

**Working features** *(Current)*:
- Orders: list, detail, new, spreadsheet/paste import (`OrderUploadPanel`), status lifecycle, activity logging.
- **Confirm Pick** stock movement engine incl. bag-based overflow logic and **backorder** creation. *(Empty-bin bug fixed 2026-08 — see Completed.)*
- Products, clients, suppliers, purchase orders (with receipt → backorder flagging).
- Stock: levels, move, adjustment, movements, reorder, check, **bulk check**, cycle count.
- Admin: settings, locations (server-side paginated), categories, price bands, **shipping rates** (per-rate weight bands), delivery map, users, activity.
- Permissions (`usePermissions`, `tbluserpermissions`) incl. cost/margin visibility gating.
- API routes: `sync-shopwired`, `clickanddrop`, `clickanddrop-bulk`, `royalmail-export`, `quickfile-export`, `quickfile-bulk-export`, `shopwired-stock-export`, `commerce84/orders/sync`, `commerce84/stock`, `stock-enquiry` (+ `/resolve`), `admin/create-user`.
- Commerce84 background order poller (started via `instrumentation.ts` / `lib/commerce84-order-poller.ts`).

**Partially built / planned**:
- QuickFile **direct API** push — `Planned` (CSV only today).
- Stock **allocation/reservation** (`allocated` column) — `Planned` (explicitly *not* to be built mid-week during live picking).
- eBay stock/listing sync — `Planned`.
- Barcode scanning / offline picker — `Planned`.
- AVCO indicator for products missing `costprice` — `Planned`.
- Activity-logging "pass 3" (categories, locations, shipping rates, suppliers) — `Planned`.
- Productisation (per-client subdomain + separate Supabase, clean migration script from the **live** schema) — `Planned`.

---

## Completed outcomes

Verified, notable work (not a diary):

- **Confirm Pick empty-bin bug fixed** *(2026-08, commit `6860d9f`, deployed)*: the stock query excluded any location at zero, so an **empty picking bin was invisible**; opened-bag surplus was lost and bins showed zero while stock physically existed. Fix loads the bin even at zero and guards the bin take. This caused the system to **under-count** stock for affected products.
- **Royal Mail label weight = per-rate `Max Weight (g)`** *(commit `9838d8b`, deployed)*: labels now declare the top of the specific shipping rate's band (editable in Admin → Shipping Rates), across single/bulk Click & Drop and the CSV export. Replaced an earlier format-level approach.
- **Commerce84 integration** *(commits `cdb3c49`, `f55f60f`, `fc7ebe7`)*: automatic paid-order import poller + read-only stock feed for The Badge Room.
- **Shopwired stock export** *(commit `3f47db5`, `a5de307`)*: single product-import CSV setting both opening-stock quantity and availability wording (retail units / wholesale packs), incl. a "Between 5 and 10 packs" trade band.
- Backorder system, bulk stock check, per-rate shipping bands, permissions/cost gating — all in active use.

---

## Work currently underway

- **Stock reconciliation of the empty-bin damage** *(in progress, needs Stephen)*: the bug affected **82 mis-picks across 53 products and 60 orders since 2026-04-15**. A recount worksheet (`C:\Users\venus\Downloads\stock-recount-worksheet.csv`, 143 location rows) was generated for Stephen to enter physical counts; an agent will then write the corrections back by `StockLevelID`. **Not yet applied.**
- **Phantom-backorder review** *(in progress, Stephen doing manually)*: 10 of the 60 affected orders raised a backorder; **3 are still open** (customers possibly waiting for stock that physically exists). Stephen is checking these order-by-order against physical stock.
- **Server working-tree reconciliation** *(pending)*: a `git stash` on the production server holds old local versions of several files; must be diffed for anything unique, then the server tree tidied to match origin. Do this when not mid-picking.
- Background to-do (lower priority): Shopwired stock-upload sample test; turn off Shopwired "product stock indicator" theme setting after first upload; the ~28 missing Badge Room images; ~425 uncategorised "Other" products.

No other agents are known to be actively editing this repo concurrently, but Stephen also edits **directly on the live server** — treat the server working tree as a potential source of un-pushed changes.

---

## Decisions

- **One shared Supabase DB** across local + production; "going online" means deploying the app only. *Current.*
- **Bin identity = `tbllocations.locationtype === 'Picking Bin'`**, never `pickpriority === 0`. *Current (a previous bug).* 
- **Map pattern is mandatory** for the FK joins PostgREST can't resolve (`tblorderlines→tblproducts`, `tblstockmovements→tbllocations`, `tblstockmovements→tblproducts`): fetch separately, join in JS. `tblorders→tblclients` join works. *Current.*
- **Royal Mail declares top-of-band weight** (per shipping rate) to avoid rejections. *Current.*
- **Deploy = `git pull && npm run build && pm2 restart pickflow`** in the server app folder; the build type-checks after compiling, so a type error leaves half-replaced chunks unless the build is fully green. *Current.*
- **Custom CSS only, `pf-` prefix, no component library**; no Tailwind in active use. *Current (but Tailwind is still installed — see Risks).* 
- **Stock allocation must NOT be built mid-week during live picking.** *Current.*
- Build the future productisation migration script from the **live** schema, not the `/database/*v3.1.sql` scripts. *Current.*

---

## Git and backup status

- **Current branch:** `master`.
- **Upstream/remote:** `origin` → `https://github.com/OG2507/PickFlow.git`. Local `master` tracks `origin/master` and is **level (0 ahead, 0 behind)** as of 2026-08-13.
- **Working tree:** only `.claude/settings.local.json` shows as modified (local editor settings, not project code). No other uncommitted project changes locally.
- **Pushed/backed up:** the two recent fixes (`9838d8b`, `6860d9f`) are committed **and pushed to origin**, and confirmed deployed on the server. GitHub is the off-machine backup.
- **Do NOT move/delete/overwrite:**
  - `.env.local` (holds live Supabase credentials — see Dependencies).
  - The production server working tree / its `git stash` at `/home/pickflow/web/jks.pickflow.co.uk/private/app` until reconciled (may contain unique un-pushed edits).
  - The Supabase project `svzrvgwqdeshqsagzlfc` and its data.
- **Caveat:** a clean local Git status is **not** proof everything is backed up — the **server may still carry un-pushed edits**. Reconcile before relying on it.

---

## Dependencies and access

Applications / services (existence + purpose only; **no secret values recorded**):

- **Node.js + npm**, Next.js 16 build toolchain. Note: in the current agent shell `npx` is not on PATH — use `node_modules\.bin\next.cmd` / `tsc.cmd`.
- **Supabase** (project `svzrvgwqdeshqsagzlfc`): PostgreSQL, Auth (`@supabase/ssr`, see `middleware.ts`), Storage. Row max in dashboard set to 10000 — do not reduce.
- **PM2** on the Contabo server (`root@platforms`) — runs the production process `pickflow`.
- **Royal Mail Click & Drop API** — label creation. Requires `CLICKANDDROP_API_KEY` (server env; auth header is the bare key, no `Bearer`).
- **Commerce84 / The Badge Room** endpoints — order pull + stock feed. Require shared machine secrets (`COMMERCE84_ORDER_API_SECRET`, `COMMERCE84_STOCK_API_SECRET`) plus config vars (`COMMERCE84_ORDER_ENDPOINT`, `COMMERCE84_AUTOMATIC_ORDER_SYNC`, `COMMERCE84_ORDER_SYNC_INTERVAL_MS`, `COMMERCE84_ORDER_SYNC_LIMIT`). Server-to-server only; never in browser code.
- **Shopwired** — website order source + product/stock import target (admin/CSV, and order sync API).
- **QuickFile** — accounting; credentials stored in `tblappsettings` (per CLAUDE.md). Direct API planned.
- **GitHub** (`OG2507/PickFlow`) — source hosting/backup.
- **Credential stores (existence only):**
  - `.env.local` — `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (verified present by name this session; values not read).
  - Server environment — the Commerce84 + Click & Drop secrets above.
  - `tblappsettings` — QuickFile credentials + company settings (incl. `CompanyLogo`).

**Never commit or expose** any of the above secret values.

---

## Risks, blockers and uncertainties

**Verified problems:**
- **Historical stock inaccuracy from the empty-bin bug** — 53 products under-counted; recount not yet applied. Downstream effects: phantom shortages, unnecessary backorders, possibly needless reorders. *Verified.*
- **3 open backorders** may be phantom (stock physically present). *Verified from DB.*
- **Server carries un-pushed divergence** (stashed old versions); origin has historically **not been self-consistently buildable** without server-only edits. Always run a full local `next build` before deploying. *Verified (memory + this session's history).* 
- **`stock-enquiry` logging fails** with Postgres `22003` (value out of range for `integer`) — an undersized integer column; **logging only, harmless**, but unfixed. *Verified (memory); re-confirm against current code before fixing.*
- **Deploy fragility:** `npm run build` writes new chunks even on a type-error, but skips the `&& pm2 restart`, leaving stale chunks (500s / stuck pages). Get the build green first, hard-refresh after. *Verified.*

**Assumptions / needs Stephen's confirmation:**
- **Tailwind installed vs "not in active use"** — `package.json` includes Tailwind 4; CLAUDE.md says custom CSS only. Confirm whether Tailwind should be removed or is intentionally retained. *Needs Stephen.*
- **StephenOS / Percy / Baldrick relationships** — not evidenced in this repo. *Needs Stephen.*
- **Go-live hardening outstanding**: production RLS review for public internet exposure, Supabase auth redirect URLs. *Needs Stephen / confirm current state.*
- Laptop working-copy path and its sync state. *Uncertain.*

---

## Legacy and duplicate candidates

*(Identified only — nothing has been moved, merged or deleted.)*

- `database/PickFlow_Database_Creation_v3.1.sql` + `PickFlow_Schema_Changelog_v3.1.docx` + `pickflow_schema_v1.sql` — **partial redesign / do not match the live DB** (define tables the app does not use: `tblauditlog`, `tblroles`, `tblbundles`, `tblbackorders`, etc.). Treat as reference/legacy, not truth. `Legacy`.
- `docs/*.docx` (Process, Technical, User Guide) — **lag behind CLAUDE.md**; useful background but not authoritative. `Legacy`-leaning.
- `README.md` — default `create-next-app` boilerplate, not project-specific. `Legacy`.
- Commit `36c5291 "Royal Mail changes"` contained an **earlier, superseded** format-level weight approach, replaced by `9838d8b`. History only; no action needed. `Retired` (in-history).
- Production server `git stash` — old file versions, mostly superseded by origin; **diff for anything unique before dropping**. `Legacy` (verify first).

---

## Next actions

Prioritised:

1. **Clear the 3 open backorders** — check physical stock for those SKUs, then fulfil or cancel (Stephen, in progress).
2. **Apply the stock recount** — Stephen fills `stock-recount-worksheet.csv` (Actual Count), an agent writes corrections back by `StockLevelID`. Corrects the 53 affected products.
3. **Reconcile the production server working tree** — diff its `git stash` for unique edits, then tidy so PC, laptop and server all match `origin/master`. Do it when not mid-picking.
4. **Resolve the Tailwind question** — remove if unused, or update CLAUDE.md to reflect intentional retention.
5. **Go-live hardening** — RLS review for public exposure + Supabase auth redirect URLs.
6. Lower priority: fix the `stock-enquiry` integer-overflow logging column; Shopwired stock-upload sample test; QuickFile direct API when ready.

---

## Evidence reviewed

- **Git (live, 2026-08-13):** `git branch -vv`, `git status --short`, `git remote -v`, `git rev-list --left-right --count origin/master...HEAD` (0/0), `git log --oneline -8`. Confirmed no local `PROJECT_STATUS.md` previously.
- **Production server (this session):** Stephen ran `git log --oneline -1` (`6860d9f`) + `pm2 describe pickflow` (uptime 2m, unstable restarts 0) at the app path.
- **Files:** `CLAUDE.md`, `AGENTS.md`, `README.md`, `package.json`, `docs/commerce84-orders.md`, `docs/commerce84-stock-api.md`; directory listings of `app/`, `app/api/*`, `components/`, `lib/`, `docs/`, `database/`.
- **Code:** `lib/royalmailWeight.ts`, `app/api/royalmail-export/route.ts`, `app/api/clickanddrop/route.ts`, `app/api/clickanddrop-bulk/route.ts`, `app/admin/shipping-rates/page.tsx`, `app/admin/settings/page.tsx`, `app/orders/[id]/page.tsx` (`confirmPick`).
- **Database (Supabase MCP, project `svzrvgwqdeshqsagzlfc`):** `tblappsettings`, `tblshippingrates` schema + rows, `tblstockmovements`, `tblstocklevels`, `tbllocations`, `tblorders`/`tblclients` for the bug analysis and backorder cross-check.
- **Memory:** `prod-deploy-mechanics.md`, `server-has-unpushed-divergence.md` (15 days old — treated as point-in-time, re-verified where possible).

---

## Handover summary

PickFlow is a **live, actively-used** custom warehouse/order system (Next.js 16 + React 19 + Supabase) for Oceanus Group, deployed at `jks.pickflow.co.uk` on a Contabo server under PM2, with a **single shared cloud Supabase database** used by both local dev and production. It ingests orders from Shopwired, The Badge Room (Commerce84 poller), eBay (manual) and manual/wholesale entry; drives picking with a bin/overflow stock engine and backorders; and produces Royal Mail Click & Drop labels, QuickFile CSVs, and outbound stock feeds.

**Read `CLAUDE.md` first — it is the authoritative brief** (ahead of the `/docs` Word files and the `/database` SQL scripts, both of which lag or don't match the live DB). Respect the hard constraints: the Map pattern for broken FK joins, custom CSS (`pf-` prefix), and bin identity by `locationtype`.

**Most important live context right now:** a recently-fixed **empty-picking-bin bug** under-counted stock for **53 products / 60 orders since April**; the recount to repair it is **prepared but not yet applied**, and **3 phantom backorders** are being cleared. Before any production deploy, run a **full local `next build`** and be aware the **server may hold un-pushed edits** — a clean local Git status is not proof of backup. Do **not** build stock allocation mid-week during live picking, and never expose the Supabase/Commerce84/Click & Drop secrets.
