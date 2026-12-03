# FleetSync product decisions

## Target workflow

FleetSync is a **vendor-neutral reporting and reconciliation workbench for decentralized university fleets**. It supports the monthly collection, review and correction cycle that feeds quarterly Texas Fleet System (TxFS) reporting. It joins vehicle-master, monthly-use, fuel and maintenance evidence from the systems a campus already operates, checks completeness and conflicting values, and preserves the source and approval history behind each reporting row.

The original Team 10 discovery materials identified three separate jobs:

| User | Work to complete | MVP experience |
| --- | --- | --- |
| Vehicle operator | Report a month's use and condition without repeatedly filling known fields or delivering paper | Mobile-friendly report, sensible prior-reading prefill, clear validation, submission confirmation |
| Department supervisor / fleet coordinator | Find missing or questionable submissions, correct them and keep handoffs moving | Assigned department, completion by month, explicit pending/returned/overdue states, local next-action tasks and retained review snapshots |
| Garage / fleet administrator | Receive complete condition evidence in the incumbent maintenance system and reconcile approved records before external filing | Copyable condition handoff, external work-order reference, safety holds, data-quality exceptions and quarterly reconciliation |

UT Dallas discovery materials discuss paper, manual record entry, departmental handoffs, AssetWorks/AiM, PeopleSoft, spreadsheets and TxFS. A UTA fleet interview identified TMA Systems as the maintenance record for work orders, mileage, vehicle history, parts/labor and department cost centers. This makes a vendor-neutral data bridge more useful than a TMA-specific product. **Some interview-guide details are open questions rather than confirmed process facts.** Actual source exports, signature requirements, TxFS batch compatibility, internal due days, notification authority and installed maintenance-system modules must be validated before a real deployment.

## Interface benchmark

Public examples consulted:

- [Fleetio dashboard](https://help.fleetio.com/en_US/dashboard-overview): status/overdue metrics linked to actionable fleet work, including incomplete work orders and time to resolve.
- [Fleetio inspection workflows](https://help.fleetio.com/inspections/inspections-workflows): failed inspection items can create follow-up issues, without a separate operator handoff.
- [Fleetio work orders](https://help.fleetio.com/en_US/maintenance/work-order-overview): explicit ownership, status transitions and repair history instead of a simple open/closed flag.
- [AssetWorks planning and scheduling](https://www.goassetworks.com/planning-scheduling-work): maintenance work presented with status, assignment and schedule context for technicians and supervisors.

### TMA Systems is a real incumbent, not an empty category

The current [WebTMA feature catalog](https://www.tmasystems.com/products/webtma/features) advertises inspections, mass imports, service requests, dashboards, mobile tools, integrations and a Fleet Maintenance Management module. Its [fleet module](https://www.tmasystems.com/products/webtma/features/fleet-maintenance-management) covers reservations, rentals, maintenance history, billing, mileage, usage, service records and fleet reporting. TMA's [mobile product](https://www.tmasystems.com/products/webtma/mobile) supports work orders, inspections, asset updates and offline field work. Its [FAQ](https://www.tmasystems.com/faq) says WebTMA can integrate with ERP and HR systems using APIs and configurable data connections.

This means a mobile form, a basic inspection workflow, a work-order queue or a generic fleet dashboard is not a defensible FleetSync feature by itself. TMA may already provide it, or may be able to configure it. FleetSync must not claim that TMA cannot support a workflow without checking the partner's installed modules, configuration, export fields and integration costs.

The product wedge is a **vendor-neutral Texas reporting bridge**: reconcile the exact TxFS-required data elements across TMA or AssetWorks/AiM, PeopleSoft or the asset register, fuel-card records and operator reports; identify missing, conflicting or stale values; retain source provenance and review history; then prepare a validated TxFS batch for an authorized administrator. This is a product hypothesis until a real source export is mapped and tested against the current OVFM batching specification.

The 2025 [Texas State Vehicle Fleet Management Plan](https://comptroller.texas.gov/purchasing/docs/ovfm/state-fleet-plan-2025.pdf) lists **51 required data elements**, including vehicle identity and acquisition data, monthly odometer readings, maintenance/repair occurrences, fuel source/type/quantity/cost, assignment and location. The [OVFM publications page](https://comptroller.texas.gov/purchasing/programs/ovfm/publications.php) publishes separate TxFS batching specifications and import procedures. FleetSync must model these exact requirements and preserve their source system, reporting frequency and verification status before calling an export TxFS-ready.

FleetSync uses **flat, neutral operational UI**: compact tables and filters, descriptive headings, readable status words, accessible forms, minimal decoration and warning colors only where risk warrants them. The shared Driver enters directly into a mobile monthly-use workflow; the Supervisor sees assigned reports; Maintenance sees condition handoffs linked to an external maintenance record; Fleet Admin sees source coverage, exceptions, accountability and quarterly reconciliation. Role-specific entry screens keep each user focused on their daily work. The role selector remains a simulated view **only in browser Demo**.

## Third-pass integrity decisions

- **Report revisions:** keep snapshots for submission, return, resubmission, approval and documented reopening of an approved record. An operator cannot overwrite an approved report simply by submitting again. A quality finding can trigger a reasoned amendment workflow; the earlier approval stays in history.
- **Internal follow-up tasks:** track an accountable owner, due date, status and outcome. Logging a task does not imply an email/SMS was delivered or a missing report was submitted. A completed task does not change report status; approval is a separate transition.
- **Vehicle history:** store unit, plate, licensing and department on each new report so a later directory transfer does not retroactively rewrite past exports. Legacy local records with missing historical attribution are explicitly marked inferred.
- **Maintenance boundary:** a driver-reported unsafe condition creates a high-priority condition handoff and holds the vehicle. FleetSync stores the source report, severity, external system and work-order ID, plus a manually recorded closure confirmation. TMA or AssetWorks/AiM owns the actual work order, technician assignment, schedule, parts, labor, cost and repair history. Confirming external closure does not release the safety hold; an authorized Fleet Admin must separately record the institutional return-to-service decision.
- **Month-scoped fleet:** a new unit starts being expected in its entry month. A retired unit preserves earlier periods, and the quarter worksheet can mark later or earlier non-applicable months as **Not required**. The demo does not implement full recommissioning workflows.
- **Quality versus completeness:** monthly and quarterly data review separates missing/pending/returned reporting from suspect *approved* data such as invalid meter chronology or absent reviewer evidence. A known fictional approval-evidence gap is seeded for the quarter-review demo. Quality flags block a row from being called ready without inventing an official TxFS validation result.
- **Audit boundary (Demo):** application mutations append snapshots and audit entries to the current browser's localStorage, which cannot prevent external edits or deletion. There are no real electronic signatures.

## Fourth-pass: local shared records and accountable roles

- **Two separate stores:** Demo continues using browser `localStorage`. Shared uses one loopback-only HTTP server and SQLite. The shared server can serve the production-built app, the preserved campus map and its JSON API from one local origin. Neither store auto-syncs with the other. The shared workspace starts empty; importing an existing fictional Demo snapshot requires an authenticated administrator to preview that exact payload in the same login session, confirm and import into an empty workspace. Populated workspaces refuse replacement imports.
- **Identity comes from the server:** local accounts have unique usernames, salted password hashes and HttpOnly, SameSite=Strict sessions. Server actions use the authenticated account's display name/ID, not a name sent in the JSON body. Drivers submit only for assigned departments. Supervisors review only assigned departmental reports and cannot review their own submissions. Maintenance records external work-order references and closure confirmations; Fleet Admin handles broader records and review exports. State responses are filtered for department users as well as action requests.
- **Shared changes are versioned:** mutations run inside SQLite transactions against an expected workspace revision. A stale revision returns HTTP 409, and the UI must refresh instead of silently overwriting another person's work. Server restarts preserve vehicle records, reports, tasks, histories, audit entries and revisions in the SQLite file. Version checks are per **workspace**, a simple and conservative choice that can require extra refreshes under concurrent load.
- **Import and transport boundaries:** the server binds only to the loopback interface and accepts JSON same-origin-style requests with a dedicated request header and Origin checks. Import is admin-only and checks the source fingerprint, collection shape and empty-workspace state. Those are local safety boundaries, **not a substitute for a reviewed public web deployment**. No production SSO, TLS termination, MFA, managed session keys, remote backups, malware-resistant host or tamper-proof append log is supplied.
- **Workflow semantics remain separate:** saving or completing a local follow-up task does not submit a monthly report, recording an external work-order closure does not release a service hold, and no in-app action transmits a government filing. Report revisions and external maintenance handoffs keep reviewable transition snapshots through supported API operations. External closure is a user-entered confirmation, not a live TMA/AssetWorks sync.
- **Role-specific navigation:** Driver: fast monthly-use entry plus reporting history. Supervisor: pending and returned approvals and department accountability. Maintenance: condition handoffs and external work-order references. Fleet Admin: cross-department exceptions, master records, source coverage and quarterly data-quality staging. Browser Demo can simulate each view, but only Shared enforces account permissions.

The isolated HTTP integration test starts a temporary SQLite server, provisions role-specific accounts and verifies denied actions, projected departmental state, stale revisions, restricted imports, server restart durability and safety transitions. Separate browser contexts exercise the actual shared user experience without accessing the normal local database.

## Deliberately narrow scope

1. **First, now implemented as a fictional prototype:** capture month-end data, retain corrections, review submissions, surface exceptions, manage local follow-up tasks, prepare external maintenance handoffs, track safety holds and prepare review-only quarterly reconciliations. The state's statutory reporting window is days 45–60 after quarter end, while internal collection happens monthly.
2. **Second, requiring field validation:** map the 51 required TxFS elements to their actual sources, compare a real anonymized monthly packet and source-system exports with staging output, verify vehicle identity matching, and establish which fields TMA or AssetWorks/AiM can already provide. Confirm the current OVFM batching specification before describing any file as TxFS-ready.
3. **Later, only if validated:** read-only TMA/AssetWorks/AiM and PeopleSoft imports, fuel-card reconciliation, official TxFS batch mapping, approved supervisor-signoff mechanism, notification delivery, OBD telemetry, purchasing opportunities and vehicle-replacement analytics.

The MVP is **not** a TMA, Fleetio or AssetWorks replacement, a university-approved secure multiperson portal, live maintenance scheduler, TxFS integration, fleet GPS tracker or regulatory-compliant record system. TMA may be able to provide some or all of the reporting bridge after configuration; FleetSync's value must be proven through lower cross-system reconciliation effort, more complete source coverage and fewer TxFS data defects. Shared mode supports authenticated **local development users on one trusted computer**, not campus deployment.

## Field-validation questions before a real pilot

- Which current forms, signatures, codes and fields are truly required by the department and the Comptroller?
- For each of the 51 required TxFS elements, which current system is authoritative: TMA, AssetWorks/AiM, PeopleSoft, fuel card, operator report or TxFS?
- Can the installed TMA or AssetWorks/AiM modules export the required vehicle, usage and maintenance data with stable identifiers and source timestamps? Could their existing configuration already produce the needed TxFS batch?
- Can records be matched reliably by VIN, SPA number, unit number and plate, and how should conflicts be resolved?
- Who owns missed reports and the final state submission, and what is the real deadline?
- What must be compared against vehicle master records, garage charges and external repairs?
- Can a validated sample of this staging CSV be mapped into the currently approved TxFS import specification?
- Does a timed mobile report reduce the same operator's actual paperwork burden without omitting required safety information?
- What condition evidence does the maintenance team need in its existing system, and what external work-order reference should FleetSync retain?

These questions are pilot criteria. Avoid promising specific efficiency or repair-cost savings before a comparison using real, authorized sample records.
