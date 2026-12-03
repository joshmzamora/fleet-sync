# FleetSync

FleetSync is an independent class-project prototype for coordinating university fleet reporting, supervisor reviews, department accountability, maintenance handoffs and Texas Fleet System (TxFS) reporting preparation. It is designed as a vendor-neutral reconciliation layer across existing vehicle, maintenance and fuel records. It offers a browser-local Demo workspace and an optional **local shared workspace** backed by SQLite and real account sessions.

## Run locally

The browser Demo uses Node.js 20.19+ or 22.12+ and npm. **Shared mode requires Node.js 22.23+** for the built-in experimental `node:sqlite` module and TypeScript stripping (the shared npm commands set the required flags).

```bash
npm install
npm run dev
```

Vite prints a local URL, normally http://localhost:5173/.

```bash
npm run typecheck
npm test
npm run build
npm run test:browser:fleet
npm run test:browser:built
```

Build before either browser test. The browser scripts use headless Chrome; set `PLAYWRIGHT_CHANNEL=chromium` after installing Playwright's Chromium if Chrome is unavailable.

### Start local shared records (optional)

For a single-server local shared deployment, build the production UI, create development users, and start the loopback server:

```bash
npm run build
npm run shared:init
npm run shared:serve
```

`shared:init` creates a local administrator, Facilities driver/supervisor, Housing supervisor and maintenance account. **Save the generated passwords** shown once in the terminal; they are not placed in the repository. Subsequent runs leave existing passwords unchanged. By default the SQLite database is `.local-data/fleetsync.sqlite`; set `FLEETSYNC_DB_PATH` before both commands to choose another local workspace. The server listens only on `127.0.0.1:4317` unless `FLEETSYNC_PORT` is set. Open **http://127.0.0.1:4317/**: this single server serves the built FleetSync application, `/campus-map`, and `/api` from the same origin.

For live frontend development only, run `npm run dev` in a separate terminal while the shared server is running. Vite then proxies `/api` to the local port 4317. In either setup, choose **Shared records** and sign in with a provisioned account. The authenticated server assigns each account its role and department; the Demo role selector never changes shared permissions. Shared workspace records initially start **empty**. A fleet administrator may preview and explicitly confirm a one-time import of their separate browser Demo records. Import is refused after the shared workspace contains fleet records, and no browser data is silently uploaded.

Use `npm run test:shared` for isolated HTTP integration tests. After `npm run build`, use `npm run test:browser:shared` for multiple independent signed-in browser contexts against a temporary SQLite server, and `npm run test:browser:built` to verify the actual built UI served directly by a single local FleetSync server. These tests provision their own users and do **not** alter the normal shared database.

## FleetSync Operations

The application demonstrates a connected university workflow:

1. **Drivers** see a compact, mobile-oriented reporting entry and their own reporting activity. They choose a unit and month, enter start/end odometer readings, fuel totals and vehicle condition. Chronological odometer overlaps are rejected and unusually high mileage requires explanation. Each submission enters the supervisor queue.
2. **Supervisors** see their department's review queue and approve or return reports with review notes. Every submission, correction and review appends a read-only-in-the-interface snapshot showing the original mileage, condition, review decision and actor. The current record advances while prior revisions remain available.
3. **Administrators** monitor overdue and missing monthly records by department, owner and due day. They can create **local follow-up tasks** with a responsible person, next-action date and note, reschedule them, or close them with an outcome. The task stays separate from the submission: logging or closing a follow-up cannot turn a missing report into an approved one. Approval closes related open tasks with a clearly recorded outcome. **The app never sends a notification, email or SMS.**
4. **Maintenance staff** receive structured condition handoffs from monthly reports. They copy the vehicle and report evidence into the existing TMA Systems, AssetWorks/AiM or other maintenance system, then record its external work-order ID and later closure confirmation in FleetSync. The external system remains authoritative for technician assignments, scheduling, parts, labor, costs and repair history. Unsafe reports create high-priority handoffs and place the vehicle on a service hold. Confirming external closure does not release the hold; a fleet administrator must separately record the institutional return-to-service decision.
5. **Fleet administrators** inspect completion, exceptions, open follow-up tasks and supported month-to-month trends, edit unit and department information, and export two **review-only staging** worksheets. The monthly CSV includes approved licensed-vehicle records and data-quality flags. The quarterly reconciliation CSV displays the status of all three internal months, applicable reporting-month counts, recorded department attribution, approval gaps and data-quality findings, plus approved-only usage totals. A source map shows where vehicle-master, maintenance, monthly-use and state records must be reconciled.

Every major mutation adds an activity-log entry. In Demo, it is stored in the current browser. In Shared, validated role-specific commands are checked on the server and saved transactionally in SQLite with a workspace revision number. Concurrent writes using an old revision fail with HTTP **409** and must refresh before retrying. Report and maintenance transitions append full record snapshots. Historical attribution unavailable in older imported browser records is labeled **legacy inferred**, not verified. Current vehicle edits cannot silently rewrite recorded unit, plate, licensing or department on newly submitted reports.

Reporting expectations are scoped to each vehicle's applicable months. A unit added today is not shown as missing for months before it entered the demo directory. Retired units retain their earlier reporting periods, and months outside their reporting window appear as **Not required** in quarterly review. Reactivating a retired unit is deliberately outside this local prototype.

Users can filter and search the reporting and handoff tables, copy a complete condition summary for an external maintenance request, navigate to a specific record from an exception, inspect its history, and reset fictional sample data after confirmation. Workspace view preferences are stored locally separately from fleet records.

The demo includes **fictional prior-month records** so quarter reconciliation, late reports and trends can be presented without connecting to an actual campus system. See [the guided demo](docs/DEMO_GUIDE.md) for an end-to-end walkthrough and [product decisions](docs/PRODUCT_DECISIONS.md) for workflow priorities and the interface benchmark.

### Reporting calendar

- Internal collection is **monthly**, with a configurable day of the following month for each department. The demo starts at the **5th** as an illustrative university policy. Actual university deadlines may differ.
- Texas's [Office of Vehicle Fleet Management](https://comptroller.texas.gov/purchasing/programs/ovfm/) requires **quarterly** fleet reporting in the Texas Fleet Management System. Under [Texas Government Code §2171.101(a)](https://statutes.capitol.texas.gov/GetStatute.aspx?Code=GV&Value=2171.101), the submission window is **the 45th through 60th days after quarter end**, subject to the statute's exceptions. The [2025 State Vehicle Fleet Management Plan](https://comptroller.texas.gov/purchasing/docs/ovfm/state-fleet-plan-2025.pdf) describes the fiscal year as September 1 through August 31. Thus Q1 covers September–November, Q2 December–February, Q3 March–May, and Q4 June–August.
- The dashboard calculates fiscal-quarter coverage and displays a projected submission window for **review planning only**. Local monthly completion, quarterly data reconciliation and final external submission are separate stages.

**All bundled vehicle IDs, people, plates, costs and sample reports are fictional.** Browser Demo persists in `localStorage` and remains intentionally single-user. In Shared, local development users authenticate to a loopback-only HTTP server with HttpOnly cookies, server-enforced role/department permissions and SQLite persistence. A Driver can submit only for their assigned department, a Supervisor cannot review their own submissions or another department, Maintenance manages external maintenance handoffs, and Fleet Admin manages the overall fleet. These are local demonstration accounts, **not UT Dallas SSO or an approved production identity system**. Do not enter real driver, vehicle or personal information.

**Neither CSV is a Comptroller-certified TxFS import file.** Nothing is transmitted to the Texas Fleet Management System. The 2025 Texas State Vehicle Fleet Management Plan defines 51 required data elements, including one-time vehicle master data and monthly or occurrence-based usage, fuel and maintenance data. The current prototype does not collect or import all 51 elements and its staging layout has not been independently validated against the official [TxFS batching specifications and import procedures](https://comptroller.texas.gov/purchasing/programs/ovfm/publications.php). It is for local review and reconciliation only.

The shared prototype now has a persistent single-machine SQLite API and multiple authorized sessions. It still has **no university integration, TMA or AssetWorks/AiM connection, PeopleSoft or fuel-card import, live telematics, official records, signed approvals, notification delivery, SSO, institutional provisioning, backup/recovery service, or certified TxFS mapping**. Shared data is only protected within the assumptions of a trusted local computer and single server process. Someone with filesystem access can alter or delete the SQLite database; snapshots and audit entries are **append-only through supported API transitions, not cryptographically tamper-proof**. Do not expose the shared API to the internet or use it as a production fleet system. A real deployment still requires institutional authentication, managed secrets, TLS, server hardening, backups, audit immutability and retention, organization-specific access policies, validated forms and vendor-neutral source integrations.

## Project structure

- `src/fleet/domain/` (`types.ts`, `calendar.ts`, `migrations.ts`, `workflows.ts`, `reporting.ts`, `exports.ts`, barrel `src/fleet/domain.ts`) — typed fleet records, reporting coverage windows, snapshot histories, department deadlines, internal follow-up tasks, external maintenance handoffs, validation and safety transitions, fiscal-quarter quality checks, audit events and review-only exports
- `src/fleet/hooks/useFleetWorkspace.ts` — workspace state, Demo/Shared mode switching, optimistic revisions and action handlers
- `src/fleet/views/` (`OverviewView.tsx`, `ReportsView.tsx`, `VehiclesView.tsx`, `MaintenanceView.tsx`, `ExportsView.tsx`) — operational workspaces
- `src/fleet/components/` (`AuthScreen.tsx`, `Sidebar.tsx`, `Topbar.tsx`, `SharedImportPanel.tsx`, `ui.tsx`) — navigation shell, auth screen and shared primitives
- `src/fleet/styles/` (`tokens.css`, `layout.css`, `components.css`, `views.css`, entry `src/fleet/styles.css`) — modular enterprise operations design system
- `src/fleet/shared-client.ts` — browser's authenticated shared API client and versioned commands
- `server/app.mjs` / `server/operations.mjs` / `server/storage.mjs` / `server/schema.sql` — loopback HTTP API, role checks and SQLite transactions
- `server/init.mjs` / `server/run.mjs` — local development account initialization and API startup
- `src/main.tsx` — application entry point
- `public/pitch-demo.html` — preserved standalone pitch-day OBD-II garage demo (available at `/pitch-demo.html`)
- `tests/` — fleet-domain and isolated shared HTTP/static integration tests
- `scripts/` — desktop/mobile Demo and multi-session Shared browser workflow smoke tests
