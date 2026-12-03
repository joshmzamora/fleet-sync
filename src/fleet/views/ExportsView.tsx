import { Fragment } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  FileCheck2,
  FileSpreadsheet,
  History,
  Pencil,
  Search,
  Truck,
} from 'lucide-react'
import {
  currentPeriod,
  displayPeriod,
  fiscalQuarterForPeriod,
  fiscalQuarterMonths,
} from '../domain'
import {
  Empty,
  Field,
  FleetCard,
  SectionTitle,
  Tone,
  VehicleName,
} from '../components/ui'
import type { FleetWorkspace } from '../hooks/useFleetWorkspace'
import { currency, dateLabel, fiscalQuarterLabel, timestamp, whole } from '../types'

export function ExportsView({ ws }: { ws: FleetWorkspace }) {
  const quarterMonths = fiscalQuarterMonths(ws.quarterScope.fiscalYear, ws.quarterScope.quarter)

  return (
    <>
      <div className="fleet-banner fleet-banner--warning fleet-export-disclaimer">
        <AlertTriangle size={21} />
        <div>
          <strong>Internal review staging only. No state submission.</strong>
          <p>Monthly and fiscal quarterly CSV worksheets are administrative reconciliation aids. They are not validated TxFS batch layouts, have not been certified by Texas OVFM, and are never transmitted to state systems.</p>
        </div>
      </div>

      <FleetCard className="fleet-source-map-card">
        <SectionTitle
          eyebrow="VENDOR-NEUTRAL REPORTING BRIDGE"
          title="Reconcile the systems your campus already uses"
          description="The 2025 Texas State Vehicle Fleet Management Plan lists 51 required TxFS data elements across vehicle identity, monthly use, maintenance, fuel and assignment. FleetSync's role is to reconcile those records before an authorized administrator files them."
          action={<Tone tone="pending">Integration design</Tone>}
        />
        <div className="fleet-source-map">
          <article><span>01 · VEHICLE MASTER</span><h3>PeopleSoft / asset register</h3><p>VIN, SPA number, acquisition and funding, vehicle class, ownership and assignment details.</p></article>
          <article><span>02 · MAINTENANCE</span><h3>TMA Systems or AssetWorks/AiM</h3><p>External work-order references, preventive maintenance, repair facility, cost and completion time.</p></article>
          <article><span>03 · MONTHLY USE</span><h3>FleetSync + fuel records</h3><p>Operator reports, monthly odometer readings, fuel source and type, quantities, costs and exceptions.</p></article>
          <article><span>04 · STATE RECORD</span><h3>Texas Fleet System (TxFS)</h3><p>The official state record. An authorized fleet administrator reviews and submits the completed data.</p></article>
        </div>
        <div className="fleet-source-map__note">
          <strong>What makes FleetSync useful:</strong> a vendor-neutral reconciliation and audit layer across these sources. TMA already offers fleet, inspection, reporting and integration capabilities, so the value must come from proven Texas reporting coverage and cross-system data quality. <span>Current prototype: manual capture and review only. No live imports, APIs or certified TxFS batch mapping are configured.</span>
        </div>
      </FleetCard>

      <FleetCard className="fleet-quarterly-panel">
        <SectionTitle
          eyebrow="FISCAL QUARTER RECONCILIATION"
          title="Three-month readiness"
          description="Texas-style fiscal quarters run September–November, December–February, March–May, and June–August. Only licensed vehicles are counted in this staging review."
          action={<Tone tone={ws.quarterData.completion === 100 ? 'approved' : 'pending'}>{fiscalQuarterLabel(ws.quarterScope.fiscalYear, ws.quarterScope.quarter)}</Tone>}
        />
        <p className="fleet-text-muted fleet-quarterly-current-note">In-progress quarters may show missing months that are not yet overdue. Department monthly due dates are configurable local settings and separate from the state's quarterly submission window.</p>
        <div className="fleet-quarterly-controls">
          <Field label="Fiscal year" htmlFor="fleet-quarter-year">
            <select id="fleet-quarter-year" className="fleet-select" value={ws.quarterScope.fiscalYear} onChange={(event) => ws.setQuarterScope((previous) => ({ ...previous, fiscalYear: Number(event.target.value) }))}>
              {Array.from(new Set([fiscalQuarterForPeriod(currentPeriod()).fiscalYear, ws.quarterScope.fiscalYear, ...Array.from({ length: 4 }, (_, index) => fiscalQuarterForPeriod(currentPeriod()).fiscalYear - index - 1)])).sort((a, b) => b - a).map((year) => <option key={year} value={year}>FY {year}</option>)}
            </select>
          </Field>
          <Field label="Fiscal quarter" htmlFor="fleet-quarter-number">
            <select id="fleet-quarter-number" className="fleet-select" value={ws.quarterScope.quarter} onChange={(event) => ws.setQuarterScope((previous) => ({ ...previous, quarter: Number(event.target.value) as 1 | 2 | 3 | 4 }))}>
              {[1, 2, 3, 4].map((quarter) => <option key={quarter} value={quarter}>Quarter {quarter}</option>)}
            </select>
          </Field>
          <span className="fleet-quarterly-controls__due">
            <CalendarDays size={16} /> Statutory quarterly filing window: {dateLabel(ws.quarterData.windowOpens)} – {dateLabel(ws.quarterData.dueDate)} (45–60 days after quarter end)
          </span>
        </div>

        <div className="fleet-quarterly-stats" aria-label="Quarterly completeness totals">
          <div><strong className="fleet-mono">{ws.quarterData.expected ? ws.quarterData.completion + '%' : 'N/A'}</strong><span>Month records approved</span></div>
          <div><strong className="fleet-mono">{ws.quarterData.approved}/{ws.quarterData.expected}</strong><span>Approved / expected</span></div>
          <div><strong className="fleet-mono">{ws.quarterData.readyVehicles}/{ws.quarterData.vehicles.length}</strong><span>Units reconciled for required months</span></div>
          <div><strong className="fleet-mono">{ws.quarterData.missing + ws.quarterData.returned + ws.quarterData.pending}</strong><span>Gaps to reconcile</span></div>
          <div className="fleet-quarterly-quality"><strong className="fleet-mono">{ws.quarterData.dataQualityIssues}</strong><span>Data quality findings ({ws.quarterData.vehiclesWithQualityIssues} units)</span></div>
        </div>

        <div className="fleet-progress" role="progressbar" aria-label="Quarterly monthly record approval completeness" aria-valuenow={ws.quarterData.expected ? ws.quarterData.completion : 0} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: (ws.quarterData.expected ? ws.quarterData.completion : 0) + '%' }} />
        </div>

        <div className="fleet-quarterly-months">
          {quarterMonths.map((month) => {
            const approved = ws.quarterData.vehicles.filter((item) => item.monthlyStatus[month] === 'Approved').length
            const pending = ws.quarterData.vehicles.filter((item) => item.monthlyStatus[month] === 'Pending').length
            const returned = ws.quarterData.vehicles.filter((item) => item.monthlyStatus[month] === 'Returned').length
            const missing = ws.quarterData.vehicles.filter((item) => item.monthlyStatus[month] === 'Missing').length
            const notRequired = ws.quarterData.vehicles.filter((item) => item.monthlyStatus[month] === 'Not required').length
            const required = ws.quarterData.vehicles.length - notRequired
            return (
              <div className={'fleet-quarterly-month ' + (month > currentPeriod() ? 'is-upcoming' : '')} key={month}>
                <h3>{displayPeriod(month)}</h3>
                {month > currentPeriod() && <span className="fleet-eyebrow">UPCOMING MONTH</span>}
                <div className="fleet-quarterly-month__counts"><strong className="fleet-mono">{approved}/{required}</strong><span>Approved / required</span></div>
                <div className="fleet-quarterly-month__detail">
                  {pending > 0 && <Tone tone="pending">{pending} pending</Tone>}
                  {returned > 0 && <Tone tone="returned">{returned} returned</Tone>}
                  {missing > 0 && <Tone tone="muted">{missing} missing</Tone>}
                  {notRequired > 0 && <Tone tone="muted">{notRequired} not required</Tone>}
                  {required > 0 && approved === required && <Tone tone="approved">Approved</Tone>}
                  {required === 0 && <Tone tone="muted">No reports required</Tone>}
                </div>
              </div>
            )
          })}
        </div>

        <div className="fleet-quarterly-grid">
          <SectionTitle
            eyebrow="RECONCILIATION MATRIX"
            title="Vehicle-by-month status"
            description="Open missing, returned or pending records directly. Data-quality findings are separate from approval status and require source-record inspection."
            action={
              <button type="button" className="fleet-button fleet-button--primary" disabled={!ws.quarterExport.count} onClick={ws.downloadQuarterCsv}>
                <Download size={16} /> Download quarter review ({ws.quarterExport.count})
              </button>
            }
          />
          <div className="fleet-tabs fleet-tabs--compact" role="group" aria-label="Quarterly reconciliation filter">
            <button type="button" className={'fleet-tab ' + (ws.quarterQualityFilter === 'All' ? 'is-active' : '')} aria-pressed={ws.quarterQualityFilter === 'All'} onClick={() => ws.setQuarterQualityFilter('All')}>All units ({ws.quarterData.vehicles.length})</button>
            <button type="button" className={'fleet-tab ' + (ws.quarterQualityFilter === 'Incomplete' ? 'is-active' : '')} aria-pressed={ws.quarterQualityFilter === 'Incomplete'} onClick={() => ws.setQuarterQualityFilter('Incomplete')}>Unapproved months ({ws.quarterData.vehicles.filter((row) => row.approvedMonths < row.expectedMonths).length})</button>
            <button type="button" className={'fleet-tab ' + (ws.quarterQualityFilter === 'Quality' ? 'is-active' : '')} aria-pressed={ws.quarterQualityFilter === 'Quality'} onClick={() => ws.setQuarterQualityFilter('Quality')}>Data checks ({ws.quarterData.vehiclesWithQualityIssues})</button>
          </div>

          <div className="fleet-table-wrap">
            <table className="fleet-table fleet-quarterly-reconcile">
              <thead>
                <tr>
                  <th scope="col">Licensed vehicle</th>
                  {quarterMonths.map((month) => <th scope="col" key={month}>{displayPeriod(month)}</th>)}
                  <th scope="col">Quarter total</th>
                  <th scope="col">Reconciliation</th>
                </tr>
              </thead>
              <tbody>
                {ws.quarterRows.map((row) => (
                  <Fragment key={row.vehicle.id}>
                    <tr className={row.ready ? 'is-ready' : 'has-gaps'}>
                      <td><VehicleName vehicle={row.vehicle} /><small className="fleet-table__meta">{row.vehicle.department}</small></td>
                      {quarterMonths.map((month) => {
                        const status = row.monthlyStatus[month]
                        return (
                          <td key={month}>
                            {status === 'Approved'
                              ? <Tone tone="approved"><Check size={12} /> Approved</Tone>
                              : status === 'Not required'
                                ? <Tone tone="muted">Not required</Tone>
                                : (
                                  <button type="button" className="fleet-quarterly-gap" aria-label={status + ' for ' + row.vehicle.unit + ' in ' + displayPeriod(month) + '. Open workflow'} onClick={() => ws.openQuarterGap(row.vehicle, month)} disabled={month > currentPeriod()}>
                                    <Tone tone={status === 'Missing' ? 'muted' : status.toLowerCase()}>{status}</Tone><ArrowRight size={14} />
                                  </button>
                                )}
                          </td>
                        )
                      })}
                      <td><strong className="fleet-mono">{whole(row.miles)} mi</strong><small className="fleet-table__meta fleet-mono">{currency(row.fuelCost)}</small></td>
                      <td>
                        <Tone tone={row.ready ? 'approved' : 'returned'}>{row.expectedMonths === 0 ? 'Not required' : row.ready ? 'Reconciled' : row.approvedMonths + ' of ' + row.expectedMonths + ' approved'}</Tone>
                        {row.qualityIssues.length > 0 && (
                          <button type="button" className="fleet-button fleet-button--small fleet-button--quiet fleet-quarterly-gap" aria-expanded={ws.expandedQualityVehicleId === row.vehicle.id} onClick={() => ws.setExpandedQualityVehicleId((id) => id === row.vehicle.id ? null : row.vehicle.id)}>
                            <AlertCircle size={14} /> {row.qualityIssues.length} data {row.qualityIssues.length === 1 ? 'issue' : 'issues'} <ChevronDown size={14} />
                          </button>
                        )}
                      </td>
                    </tr>
                    {ws.expandedQualityVehicleId === row.vehicle.id && row.qualityIssues.length > 0 && (
                      <tr id={'fleet-quarter-quality-' + row.vehicle.id} tabIndex={-1} className="fleet-quality-row fleet-record-anchor">
                        <td colSpan={6}>
                          <section className="fleet-quality-issues" aria-label={'Data quality findings for ' + row.vehicle.unit}>
                            <h4>{row.vehicle.unit} · Record-level data checks</h4>
                            <p className="fleet-text-muted">Inspect the source history before requesting correction. Reopening an approved report changes it to Returned and retains the prior approved snapshot.</p>
                            <ol>
                              {row.qualityIssues.map((issue, index) => (
                                <li key={index}>
                                  <span>{issue}</span>
                                  <button type="button" className="fleet-button fleet-button--quiet fleet-button--small" onClick={() => ws.openQuarterQualityIssue(row.vehicle, issue)}>Inspect record <ArrowRight size={14} /></button>
                                  <button type="button" className="fleet-button fleet-button--quiet fleet-button--small" onClick={() => ws.beginApprovedCorrection(row.vehicle, issue)}><Pencil size={14} /> Request correction</button>
                                </li>
                              ))}
                            </ol>
                            {ws.correctionRequest?.vehicleId === row.vehicle.id && (
                              <form className="fleet-form fleet-quarterly-correction-form" onSubmit={ws.submitApprovedCorrection}>
                                <Field htmlFor={'fleet-quarter-correction-' + row.vehicle.id} label="Reason for reopening approved record (required)" hint={'This changes ' + displayPeriod(ws.correctionRequest.period) + ' to Returned and keeps the approved version in the history ledger.'}>
                                  <textarea
                                    id={'fleet-quarter-correction-' + row.vehicle.id}
                                    className="fleet-textarea"
                                    rows={3}
                                    minLength={5}
                                    maxLength={400}
                                    required
                                    value={ws.correctionRequest.reason}
                                    onChange={(event) => ws.setCorrectionRequest((current) => current ? { ...current, reason: event.target.value } : current)}
                                    placeholder="Describe the missing evidence, incorrect source attribution, or other data issue"
                                  />
                                </Field>
                                <div className="fleet-form-actions">
                                  <button type="submit" className="fleet-button fleet-button--primary" disabled={ws.correctionRequest.reason.trim().length < 5}><Check size={15} /> Reopen report for correction</button>
                                  <button type="button" className="fleet-button fleet-button--quiet" onClick={() => ws.setCorrectionRequest(null)}>Cancel</button>
                                </div>
                              </form>
                            )}
                            <button type="button" className="fleet-button fleet-button--quiet fleet-button--small" onClick={() => ws.openVehicle(row.vehicle.id)}>Vehicle directory <ArrowRight size={14} /></button>
                          </section>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          {!ws.quarterData.vehicles.length && <Empty icon={Truck} title="No licensed vehicles in this scope" description="Choose another department or add a licensed vehicle to include it in the quarter reconciliation." />}
          {ws.quarterData.vehicles.length > 0 && !ws.quarterRows.length && <Empty icon={CheckCircle2} title={ws.quarterQualityFilter === 'Quality' ? 'No data-quality findings' : 'No unapproved months'} description="The current quarter and department have no records matching this filter." />}
          <p className="fleet-text-muted">Quarter review CSV includes all licensed vehicles and missing or incomplete months for reconciliation. It is not an official TxFS import or proof of submission.</p>
        </div>
      </FleetCard>

      <div className="fleet-kpi-grid fleet-kpi-grid--three">
        {[
          { label: 'Approved reports', value: String(ws.metrics.approved), icon: FileCheck2 },
          { label: 'Monthly review rows', value: String(ws.exportData.count), icon: FileSpreadsheet },
          { label: 'Licensed rows not approved', value: String(Math.max(0, ws.metrics.licensed - ws.exportData.count)), icon: AlertCircle },
        ].map((item) => {
          const Icon = item.icon
          return (
            <div className="fleet-kpi-card" key={item.label}>
              <div className="fleet-kpi-top fleet-kpi-card__top">
                <span className="fleet-kpi-label">{item.label}</span>
                <span className="fleet-kpi-icon fleet-kpi-card__icon"><Icon size={20} /></span>
              </div>
              <strong className="fleet-kpi-value fleet-kpi-card__value">{item.value}</strong>
              <small className="fleet-kpi-bottom">{displayPeriod(ws.period)}</small>
            </div>
          )
        })}
      </div>

      <FleetCard className="fleet-export-card">
        <SectionTitle
          eyebrow="MONTHLY WORKSHEET · SEPARATE FROM QUARTERLY"
          title="Approved vehicle usage preview"
          description="Only approved records for licensed vehicles in the selected reporting month. This is a separate internal review CSV."
          action={
            <button type="button" className="fleet-button fleet-button--primary" disabled={!ws.exportData.count} onClick={ws.downloadCsv}>
              <ArrowDownToLine size={16} /> Download monthly review ({ws.exportData.count})
            </button>
          }
        />
        <div className="fleet-table-wrap">
          <table className="fleet-table">
            <thead>
              <tr>
                <th scope="col">Unit</th>
                <th scope="col">Department</th>
                <th scope="col">Period</th>
                <th scope="col">Distance</th>
                <th scope="col">Fuel</th>
                <th scope="col">Reviewed by</th>
              </tr>
            </thead>
            <tbody>
              {ws.exportRecords.map((report) => {
                const vehicle = ws.fleet.vehicles.find((item) => item.id === report.vehicleId)
                const recordedUnit = report.unitAtSubmission ?? vehicle?.unit
                const recordedDepartment = report.departmentAtSubmission ?? vehicle?.department
                return (
                  <tr key={report.id}>
                    <td>
                      <strong className="fleet-mono">{recordedUnit ?? '—'}</strong>
                      {vehicle && recordedUnit !== vehicle.unit && <small className="fleet-table__meta">Current: {vehicle.unit}</small>}
                      {report.attributionSource === 'Legacy inferred' && <small className="fleet-table__meta">Legacy attribution inferred</small>}
                    </td>
                    <td>{recordedDepartment ?? '—'}{vehicle && recordedDepartment !== vehicle.department && <small className="fleet-table__meta">Current: {vehicle.department}</small>}</td>
                    <td>{displayPeriod(report.period)}</td>
                    <td className="fleet-mono">{whole(report.endOdometer - report.startOdometer)} mi</td>
                    <td className="fleet-mono">{currency(report.fuelCost)}</td>
                    <td>{report.reviewedBy ?? '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {!ws.exportRecords.length && (
          <Empty
            icon={FileSpreadsheet}
            title="No export-ready records"
            description="Only approved monthly reports for licensed vehicles will appear here."
            action={<button type="button" className="fleet-button fleet-button--quiet" onClick={() => { ws.setReportsTab('review'); ws.changePage('reports') }}>Review reports <ArrowRight size={16} /></button>}
          />
        )}
      </FleetCard>

      <FleetCard className="fleet-audit-card">
        <SectionTitle
          eyebrow="TRACEABILITY"
          title="Activity & audit log"
          description={ws.sharedMode ? 'Authenticated local server activity history. This is not a tamper-proof or certified institutional audit system.' : 'Browser-local demo activity. This log is illustrative and has no tamper protection or server validation.'}
          action={<Tone tone="muted">{ws.auditEntries.length} entries</Tone>}
        />
        <div className="fleet-search fleet-audit-search">
          <Search size={17} />
          <label className="fleet-sr-only" htmlFor="fleet-audit-search">Search audit activity</label>
          <input id="fleet-audit-search" className="fleet-input" type="search" placeholder="Search actions, actors, and details..." value={ws.auditSearch} onChange={(event) => ws.setAuditSearch(event.target.value)} />
        </div>
        <div className="fleet-audit-list">
          {ws.auditEntries.map((entry) => (
            <div className="fleet-audit-row" key={entry.id}>
              <div className="fleet-audit-row__copy"><strong>{entry.action}</strong><p>{entry.detail}</p><small>By {entry.actor}</small></div>
              <time dateTime={entry.at} className="fleet-audit-row__date">{timestamp(entry.at)}</time>
            </div>
          ))}
          {!ws.auditEntries.length && <Empty icon={History} title="No matching activity" description="Clear the search or choose another department." />}
        </div>
      </FleetCard>
    </>
  )
}
