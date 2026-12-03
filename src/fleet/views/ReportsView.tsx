import { Fragment } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  FileClock,
  Gauge,
  History,
  Info,
  Send,
  ShieldAlert,
  Truck,
} from 'lucide-react'
import {
  CONDITIONS,
  displayPeriod,
  fiscalQuarterForPeriod,
  getReportHistory,
  getReportQualityIssues,
  requiresMonthlyReport,
} from '../domain'
import type { VehicleCondition } from '../domain'
import {
  Empty,
  Field,
  FleetCard,
  MetaLine,
  ReportHistoryLedger,
  SectionTitle,
  Tone,
  VehicleName,
} from '../components/ui'
import type { FleetWorkspace } from '../hooks/useFleetWorkspace'
import {
  currency,
  latestApprovedOdometer,
  reportDraftFor,
  timestamp,
  whole,
} from '../types'

export function ReportsView({ ws }: { ws: FleetWorkspace }) {
  return (
    <>
      {ws.role === 'Driver' && (
        <section className="fleet-role-summary fleet-role-summary--driver" data-testid="driver-workspace" aria-label="Driver monthly report status">
          <div className="fleet-role-summary__body">
            <span className="fleet-eyebrow">MY REPORT · {displayPeriod(ws.period)}</span>
            <strong>{ws.reportVehicle ? ws.reportVehicle.unit + ' · ' + ws.reportVehicle.year + ' ' + ws.reportVehicle.make + ' ' + ws.reportVehicle.model : 'No assigned vehicle in this month'}</strong>
            <span>
              {ws.reportExisting?.status === 'Returned'
                ? 'Returned for correction. Review the supervisor note and resubmit.'
                : ws.reportExisting?.status === 'Pending'
                  ? 'Submitted and awaiting supervisor review.'
                  : ws.reportExisting?.status === 'Approved'
                    ? 'Approved. No further action for this month.'
                    : 'Not yet submitted. Enter the actual odometer readings and usage.'}
            </span>
            {ws.reportExisting?.reviewNote && <small><strong>Supervisor note: </strong>{ws.reportExisting.reviewNote}</small>}
          </div>
          <div className="fleet-role-summary__actions">
            <Tone tone={ws.reportExisting?.status.toLowerCase() ?? 'pending'}>{ws.reportExisting?.status ?? 'Missing'}</Tone>
            <button type="button" className="fleet-button fleet-button--small fleet-button--primary" onClick={() => { ws.setReportsTab('submit'); ws.setFocusTarget('fleet-report-form') }}>
              Open monthly form <ArrowRight size={15} />
            </button>
          </div>
        </section>
      )}

      {ws.role === 'Supervisor' && (
        <section className="fleet-role-summary fleet-role-summary--supervisor" data-testid="supervisor-workspace" aria-label="Supervisor department review status">
          <div className="fleet-role-summary__body">
            <span className="fleet-eyebrow">DEPARTMENT APPROVALS · {displayPeriod(ws.period)}</span>
            <strong>{ws.department === 'All departments' ? 'Reporting responsibility' : ws.department + ' submissions'}</strong>
            <span>Approve complete reports, return corrections with a reason, and follow up on missing records.</span>
          </div>
          <div className="fleet-role-summary__counts">
            <span><strong>{ws.pendingReports.length}</strong> awaiting review</span>
            <span><strong>{ws.metrics.missing}</strong> missing</span>
            <span><strong>{ws.metrics.returned}</strong> returned</span>
            <span><strong>{ws.openFollowUpTasks.length}</strong> open follow-ups</span>
          </div>
          <div className="fleet-role-summary__actions">
            {ws.pendingReports[0] && (
              <button type="button" className="fleet-button fleet-button--primary fleet-button--small" onClick={() => ws.openReview(ws.pendingReports[0].id)}>
                Review next report <ArrowRight size={15} />
              </button>
            )}
            <button type="button" className="fleet-button fleet-button--quiet fleet-button--small" onClick={() => ws.changePage('overview')}>
              Reporting exceptions
            </button>
          </div>
        </section>
      )}

      <div className="fleet-tabs" role="tablist" aria-label="Monthly report workflows">
        {ws.canSubmit && (
          <button id="fleet-report-submit-tab" role="tab" type="button" className={'fleet-tab ' + (ws.reportsTab === 'submit' ? 'is-active' : '')} aria-selected={ws.reportsTab === 'submit'} onClick={() => ws.setReportsTab('submit')}>
            <Send size={16} /> {ws.role === 'Driver' ? 'My monthly form' : 'Submit report'}
          </button>
        )}
        {ws.canReview && (
          <button id="fleet-report-review-tab" role="tab" type="button" className={'fleet-tab ' + (ws.reportsTab === 'review' ? 'is-active' : '')} aria-selected={ws.reportsTab === 'review'} onClick={() => ws.setReportsTab('review')}>
            <ClipboardCheck size={16} /> {ws.role === 'Supervisor' ? 'Department review' : 'Supervisor review'} <span className="fleet-tab__count">{ws.pendingReports.length}</span>
          </button>
        )}
        <button id="fleet-report-history-tab" role="tab" type="button" className={'fleet-tab ' + (ws.reportsTab === 'history' ? 'is-active' : '')} aria-selected={ws.reportsTab === 'history'} onClick={() => ws.setReportsTab('history')}>
          <History size={16} /> {ws.role === 'Driver' ? 'Department report history' : 'All reports'}
        </button>
      </div>

      {ws.reportsTab === 'submit' && ws.canSubmit && (
        <div role="tabpanel" aria-labelledby="fleet-report-submit-tab" className="fleet-grid fleet-reports-layout">
          <FleetCard>
            <SectionTitle
              eyebrow="DRIVER ENTRY"
              title="Monthly vehicle use report"
              description={ws.role === 'Driver' ? undefined : 'Record vehicle activity for ' + displayPeriod(ws.period) + '. A supervisor can approve or return the submission.'}
            />
            {ws.role !== 'Driver' && (
              <div className="fleet-banner fleet-banner--info">
                <Info size={18} />
                <span>Enter the information for one vehicle. Returned reports can be corrected and resubmitted under the same record.</span>
              </div>
            )}
            <form id="fleet-report-form" tabIndex={-1} className="fleet-form fleet-record-anchor" onSubmit={ws.handleReportSubmit}>
              <div className="fleet-form-grid">
                <Field label="Vehicle / unit" htmlFor="fleet-report-vehicle" className="fleet-field--full">
                  <select
                    className="fleet-select"
                    id="fleet-report-vehicle"
                    value={ws.reportVehicleId}
                    required
                    onChange={(event) => {
                      const id = event.target.value
                      const vehicle = ws.fleet.vehicles.find((item) => item.id === id)
                      ws.setReportVehicleId(id)
                      ws.setReportDraft({
                        ...reportDraftFor(ws.fleet, vehicle, ws.period),
                        ...(ws.sharedMode && ws.sharedUser?.role === 'Driver' ? { operator: ws.sharedUser.displayName } : {}),
                      })
                    }}
                  >
                    {ws.filteredVehicles.filter((vehicle) => requiresMonthlyReport(vehicle, ws.period)).map((vehicle) => (
                      <option key={vehicle.id} value={vehicle.id}>{vehicle.unit} · {vehicle.year} {vehicle.make} {vehicle.model}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Starting odometer (miles)" htmlFor="fleet-report-start">
                  <input className="fleet-input" id="fleet-report-start" type="number" min="0" step="1" value={ws.reportDraft.startOdometer} onChange={(event) => ws.setReportDraft((draft) => ({ ...draft, startOdometer: event.target.value }))} required disabled={Boolean(ws.reportExisting && ws.reportExisting.status !== 'Returned')} />
                </Field>
                <Field label="Ending odometer (miles)" htmlFor="fleet-report-end">
                  <input className="fleet-input" id="fleet-report-end" type="number" min="0" step="1" value={ws.reportDraft.endOdometer} onChange={(event) => ws.setReportDraft((draft) => ({ ...draft, endOdometer: event.target.value }))} required disabled={Boolean(ws.reportExisting && ws.reportExisting.status !== 'Returned')} />
                </Field>
                <Field label="Fuel purchased (gallons)" htmlFor="fleet-report-fuel">
                  <input className="fleet-input" id="fleet-report-fuel" type="number" min="0" step="0.01" value={ws.reportDraft.fuelGallons} onChange={(event) => ws.setReportDraft((draft) => ({ ...draft, fuelGallons: event.target.value }))} required disabled={Boolean(ws.reportExisting && ws.reportExisting.status !== 'Returned')} />
                </Field>
                <Field label="Fuel cost (USD)" htmlFor="fleet-report-cost">
                  <input className="fleet-input" id="fleet-report-cost" type="number" min="0" step="0.01" value={ws.reportDraft.fuelCost} onChange={(event) => ws.setReportDraft((draft) => ({ ...draft, fuelCost: event.target.value }))} required disabled={Boolean(ws.reportExisting && ws.reportExisting.status !== 'Returned')} />
                </Field>
                <Field label="Vehicle condition" htmlFor="fleet-report-condition">
                  <select className="fleet-select" id="fleet-report-condition" value={ws.reportDraft.condition} onChange={(event) => ws.setReportDraft((draft) => ({ ...draft, condition: event.target.value as VehicleCondition }))} disabled={Boolean(ws.reportExisting && ws.reportExisting.status !== 'Returned')}>
                    {CONDITIONS.map((condition) => <option key={condition}>{condition}</option>)}
                  </select>
                </Field>
                <Field label="Driver / operator name" htmlFor="fleet-report-operator">
                  <input className="fleet-input" id="fleet-report-operator" value={ws.reportDraft.operator} onChange={(event) => ws.setReportDraft((draft) => ({ ...draft, operator: event.target.value }))} placeholder="e.g. Demo Operator" maxLength={80} required readOnly={ws.sharedMode} disabled={Boolean(ws.reportExisting && ws.reportExisting.status !== 'Returned')} />
                </Field>
                <Field label="Condition / usage notes" htmlFor="fleet-report-notes" hint="Required if the condition is Needs attention or Unsafe." className="fleet-field--full">
                  <textarea className="fleet-textarea" id="fleet-report-notes" value={ws.reportDraft.notes} onChange={(event) => ws.setReportDraft((draft) => ({ ...draft, notes: event.target.value }))} maxLength={1200} rows={4} placeholder="Record issues, unusual mileage, or other observations" disabled={Boolean(ws.reportExisting && ws.reportExisting.status !== 'Returned')} />
                </Field>
              </div>
              {!ws.reportExisting || ws.reportExisting.status === 'Returned' ? (
                <div className="fleet-odometer-alerts" role="status" aria-live="polite">
                  <div className="fleet-odometer-alert fleet-odometer-alert--info">
                    <Gauge size={17} />
                    <span>
                      Calculated use: <strong className="fleet-mono">{Number.isFinite(Number(ws.reportDraft.endOdometer) - Number(ws.reportDraft.startOdometer)) ? whole(Math.max(0, Number(ws.reportDraft.endOdometer) - Number(ws.reportDraft.startOdometer))) : '—'} mi</strong>. Pre-filled values come from the latest approved earlier month when available. Confirm both meter readings.
                    </span>
                  </div>
                  {ws.mileageAlerts.map((alert, index) => (
                    <div className={'fleet-odometer-alert fleet-odometer-alert--' + alert.kind} key={index}>
                      {alert.kind === 'error' ? <AlertTriangle size={17} /> : <Info size={17} />}
                      <span>{alert.message}</span>
                    </div>
                  ))}
                  {ws.reportDraft.condition !== 'Good' && (
                    <div className={'fleet-odometer-alert fleet-odometer-alert--' + (ws.reportDraft.condition === 'Unsafe' ? 'error' : 'warning')}>
                      <ShieldAlert size={17} />
                      <span>
                        {ws.reportDraft.condition === 'Unsafe'
                          ? 'An unsafe condition will create or escalate a high-priority maintenance handoff and place the vehicle on a service hold. Releasing it requires a separate authorized review.'
                          : 'A condition needing attention will generate a maintenance handoff for follow-through.'}
                      </span>
                    </div>
                  )}
                </div>
              ) : null}
              <div className="fleet-form-actions fleet-form__actions">
                <button className="fleet-button fleet-button--primary" type="submit" disabled={!ws.reportVehicleId || ws.hardMileageError || Boolean(ws.reportExisting && ws.reportExisting.status !== 'Returned')}>
                  <Send size={17} /> {ws.reportExisting?.status === 'Returned' ? 'Resubmit corrected report' : 'Submit for review'}
                </button>
              </div>
            </form>
          </FleetCard>

          <div className="fleet-stack">
            <FleetCard className="fleet-context-card">
              <SectionTitle eyebrow="SELECTED VEHICLE" title="Reporting context" />
              {ws.reportVehicle ? (
                <>
                  <div className="fleet-context-vehicle">
                    <span><Truck size={22} /></span>
                    <VehicleName vehicle={ws.reportVehicle} />
                  </div>
                  <MetaLine label="Department" value={ws.reportVehicle.department} />
                  <MetaLine label="Custodian" value={ws.reportVehicle.custodian} />
                  <MetaLine label="Current stored odometer" value={<span className="fleet-mono">{whole(ws.reportVehicle.odometer)} mi</span>} />
                  <MetaLine label="Previous approved reading" value={<span className="fleet-mono">{latestApprovedOdometer(ws.fleet, ws.reportVehicle.id, ws.period) === null ? 'None on file' : whole(latestApprovedOdometer(ws.fleet, ws.reportVehicle.id, ws.period)!) + ' mi'}</span>} />
                  <MetaLine label="Reporting month" value={displayPeriod(ws.period)} />
                  <MetaLine label="Vehicle availability" value={<Tone tone={ws.reportVehicle.status === 'Active' ? 'approved' : ws.reportVehicle.status === 'Retired' ? 'muted' : 'high'}>{ws.reportVehicle.status}</Tone>} />
                  <MetaLine label="Report status" value={ws.reportExisting ? <Tone tone={ws.reportExisting.status.toLowerCase()}>{ws.reportExisting.status}</Tone> : <Tone tone="muted">Not submitted</Tone>} />
                  {ws.reportExisting && <MetaLine label="Recorded revision" value={'v' + ws.reportExisting.revision + ' · ' + getReportHistory(ws.fleet, ws.reportExisting.id).length + ' history events'} />}
                  {ws.reportExisting && (
                    <button type="button" className="fleet-button fleet-button--quiet fleet-button--small" onClick={() => ws.openReportHistory(ws.reportExisting!.id)}>
                      <History size={15} /> View revision history <ArrowRight size={14} />
                    </button>
                  )}
                  {ws.reportExisting?.status === 'Returned' && (
                    <div className="fleet-banner fleet-banner--warning">
                      <AlertTriangle size={17} />
                      <span><strong>Returned for correction</strong>{ws.reportExisting.reviewNote && <small>{ws.reportExisting.reviewNote}</small>}</span>
                    </div>
                  )}
                  {ws.reportExisting?.status === 'Pending' && (
                    <div className="fleet-banner fleet-banner--info">
                      <Clock3 size={17} />
                      <span>Already submitted for this month. Awaiting supervisor review.</span>
                    </div>
                  )}
                  {ws.reportExisting?.status === 'Approved' && (
                    <div className="fleet-banner fleet-banner--success">
                      <CheckCircle2 size={17} />
                      <span>This report is approved and locked for the current month.</span>
                    </div>
                  )}
                </>
              ) : <Empty title="No vehicle selected" description="Try another department filter." />}
            </FleetCard>

            <FleetCard>
              <SectionTitle eyebrow="HOW IT WORKS" title="Report lifecycle" />
              <ol className="fleet-lifecycle">
                <li><span>01</span><div><strong>Driver submits</strong><small>Monthly use and condition are recorded.</small></div></li>
                <li><span>02</span><div><strong>Supervisor reviews</strong><small>Approve or return for correction.</small></div></li>
                <li><span>03</span><div><strong>Admin prepares</strong><small>Approved licensed vehicle records are available for review-only CSV export.</small></div></li>
              </ol>
            </FleetCard>
          </div>
        </div>
      )}

      {ws.reportsTab === 'review' && ws.canReview && (
        <FleetCard role="tabpanel" className="fleet-review-card">
          <SectionTitle
            eyebrow="SUPERVISOR WORKFLOW"
            title="Pending approval"
            description={'Review submissions for ' + displayPeriod(ws.period) + '. Approvals update the vehicle odometer and audit trail.'}
            action={<Tone tone="pending">{ws.pendingReports.length} awaiting review</Tone>}
          />
          <div className="fleet-reviewer-row">
            <Field htmlFor="fleet-reviewer" label="Reviewer name">
              <input id="fleet-reviewer" className="fleet-input" value={ws.reviewer} onChange={(event) => ws.setReviewer(event.target.value)} maxLength={80} readOnly={ws.sharedMode} placeholder="Demo Supervisor" />
            </Field>
          </div>
          {ws.pendingReports.length ? (
            <div className="fleet-review-list">
              {ws.pendingReports.map((report) => {
                const vehicle = ws.fleet.vehicles.find((candidate) => candidate.id === report.vehicleId)
                return (
                  <article id={'fleet-review-item-' + report.id} tabIndex={-1} className={'fleet-review-item fleet-record-anchor ' + (ws.selectedReviewId === report.id ? 'is-highlighted' : '')} key={report.id}>
                    <div className="fleet-review-item__heading">
                      <div className="fleet-review-item__identity">
                        <span className="fleet-review-item__icon"><Truck size={20} /></span>
                        <VehicleName vehicle={vehicle} />
                      </div>
                      <Tone tone="pending">Pending review</Tone>
                    </div>
                    <div className="fleet-review-item__meta">
                      <span>{vehicle?.department}</span>
                      <span>Submitted by {report.operator}</span>
                      <span>{timestamp(report.submittedAt)}</span>
                    </div>
                    <div className="fleet-review-item__stats">
                      <div><small>Distance</small><strong className="fleet-mono">{whole(report.endOdometer - report.startOdometer)} mi</strong></div>
                      <div><small>Odometer</small><strong className="fleet-mono">{whole(report.endOdometer)}</strong></div>
                      <div><small>Fuel</small><strong className="fleet-mono">{report.fuelGallons.toFixed(2)} gal</strong></div>
                      <div><small>Cost</small><strong className="fleet-mono">{currency(report.fuelCost)}</strong></div>
                    </div>
                    <div className="fleet-review-item__condition">
                      <strong>Vehicle condition</strong>
                      <Tone tone={report.condition === 'Good' ? 'approved' : report.condition === 'Unsafe' ? 'high' : 'medium'}>{report.condition}</Tone>
                    </div>
                    {report.notes && <p className="fleet-review-item__notes">“{report.notes}”</p>}
                    <Field htmlFor={'fleet-review-note-' + report.id} label="Review note (required to return)" className="fleet-field--full">
                      <textarea
                        id={'fleet-review-note-' + report.id}
                        className="fleet-textarea"
                        rows={2}
                        maxLength={400}
                        value={ws.reviewNotes[report.id] ?? ''}
                        onChange={(event) => ws.setReviewNotes((previous) => ({ ...previous, [report.id]: event.target.value }))}
                        placeholder="Feedback for the operator, if needed"
                      />
                    </Field>
                    <div className="fleet-form-actions fleet-review-item__actions">
                      <button type="button" className="fleet-button fleet-button--primary" onClick={() => ws.handleReview(report.id, 'Approved')}>
                        <Check size={16} /> Approve report
                      </button>
                      <button type="button" className="fleet-button fleet-button--danger fleet-button--danger-outline" onClick={() => ws.handleReview(report.id, 'Returned')}>
                        <ArrowLeft size={16} /> Return for correction
                      </button>
                      <button type="button" className="fleet-button fleet-button--quiet" onClick={() => ws.openReportHistory(report.id)}>
                        <History size={16} /> Revision history
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <Empty
              icon={CheckCircle2}
              title="No pending reports"
              description="There are no submissions awaiting supervisor review in the selected month and department."
              action={<button type="button" className="fleet-button fleet-button--quiet" onClick={() => ws.setReportsTab('history')}>View all monthly reports <ArrowRight size={16} /></button>}
            />
          )}
        </FleetCard>
      )}

      {ws.reportsTab === 'history' && (
        <FleetCard role="tabpanel" className="fleet-history-card">
          <SectionTitle
            eyebrow="MONTHLY RECORDS"
            title={displayPeriod(ws.period) + ' reports'}
            description="All submitted reports for the selected scope, including returned records."
            action={<Tone tone="muted">{ws.filteredReports.length} records</Tone>}
          />
          <div className="fleet-table-wrap">
            <table className="fleet-table">
              <thead>
                <tr>
                  <th scope="col">Vehicle</th>
                  <th scope="col">Operator</th>
                  <th scope="col">Distance</th>
                  <th scope="col">Condition</th>
                  <th scope="col">Status</th>
                  <th scope="col">Revision</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {ws.filteredReports.map((report) => {
                  const vehicle = ws.fleet.vehicles.find((item) => item.id === report.vehicleId)
                  const qualityIssues = getReportQualityIssues(ws.fleet, report.id)
                  return (
                    <Fragment key={report.id}>
                      <tr id={'fleet-history-report-' + report.id} tabIndex={-1} className={'fleet-record-anchor ' + (ws.expandedReportId === report.id ? 'is-highlighted' : '')}>
                        <td><VehicleName vehicle={vehicle} /></td>
                        <td>{report.operator}<small className="fleet-table__meta">{timestamp(report.submittedAt)}</small></td>
                        <td className="fleet-mono">{whole(report.endOdometer - report.startOdometer)} mi</td>
                        <td><Tone tone={report.condition === 'Good' ? 'approved' : report.condition === 'Unsafe' ? 'high' : 'medium'}>{report.condition}</Tone></td>
                        <td>
                          <Tone tone={report.status.toLowerCase()}>{report.status}</Tone>
                          {qualityIssues.length > 0 && <small className="fleet-table__meta fleet-urgency">{qualityIssues.length} data checks</small>}
                        </td>
                        <td><strong className="fleet-mono">v{report.revision}</strong><small className="fleet-table__meta">{getReportHistory(ws.fleet, report.id).length} events</small></td>
                        <td>
                          <div className="fleet-form-actions">
                            {report.status === 'Returned' && ws.canSubmit && (
                              <button className="fleet-button fleet-button--small fleet-button--quiet" type="button" onClick={() => ws.openReport(report.vehicleId)}>
                                Correct <ArrowRight size={15} />
                              </button>
                            )}
                            {report.status === 'Pending' && ws.canReview && (
                              <button className="fleet-button fleet-button--small fleet-button--quiet" type="button" onClick={() => ws.openReview(report.id)}>
                                Review <ArrowRight size={15} />
                              </button>
                            )}
                            <button className="fleet-button fleet-button--small fleet-button--quiet" type="button" aria-expanded={ws.expandedReportId === report.id} onClick={() => ws.setExpandedReportId((current) => current === report.id ? null : report.id)}>
                              <History size={15} /> {ws.expandedReportId === report.id ? 'Hide history' : 'History'}
                            </button>
                          </div>
                        </td>
                      </tr>
                      {ws.expandedReportId === report.id && (
                        <tr className="fleet-history-expanded">
                          <td colSpan={7}>
                            {qualityIssues.length > 0 && (
                              <section className="fleet-quality-issues" aria-label="Report data-quality findings">
                                <h4>Data-quality checks</h4>
                                <ul>{qualityIssues.map((issue, i) => <li key={i}>{issue}</li>)}</ul>
                                <p className="fleet-text-muted">Approved records are not edited silently. Reopening a record for correction retains the prior approved snapshot.</p>
                                {ws.canReview && report.status === 'Approved' && (
                                  <button type="button" className="fleet-button fleet-button--quiet fleet-button--small" onClick={() => ws.setCorrectionRequest({ reportId: report.id, vehicleId: report.vehicleId, period: report.period, reason: '' })}>
                                    Request correction <ArrowRight size={14} />
                                  </button>
                                )}
                                {ws.canManageFleet && (
                                  <button
                                    type="button"
                                    className="fleet-button fleet-button--quiet fleet-button--small"
                                    onClick={() => {
                                      ws.setQuarterScope(fiscalQuarterForPeriod(report.period))
                                      ws.setQuarterQualityFilter('Quality')
                                      ws.setExpandedQualityVehicleId(report.vehicleId)
                                      ws.changePage('exports')
                                      ws.setFocusTarget('fleet-quarter-quality-' + report.vehicleId)
                                    }}
                                  >
                                    Quarterly quality matrix <ArrowRight size={14} />
                                  </button>
                                )}
                                {ws.correctionRequest?.reportId === report.id && ws.canReview && (
                                  <form className="fleet-form fleet-quarterly-correction-form" onSubmit={ws.submitApprovedCorrection}>
                                    <Field htmlFor={'fleet-history-correction-' + report.id} label="Reason to reopen this approved report">
                                      <textarea
                                        id={'fleet-history-correction-' + report.id}
                                        className="fleet-textarea"
                                        minLength={5}
                                        maxLength={400}
                                        required
                                        rows={3}
                                        value={ws.correctionRequest.reason}
                                        onChange={(event) => ws.setCorrectionRequest((current) => current ? { ...current, reason: event.target.value } : current)}
                                        placeholder="Explain which source evidence needs correction"
                                      />
                                    </Field>
                                    <div className="fleet-form-actions">
                                      <button type="submit" className="fleet-button fleet-button--primary" disabled={ws.correctionRequest.reason.trim().length < 5}>Reopen for correction</button>
                                      <button type="button" className="fleet-button fleet-button--quiet" onClick={() => ws.setCorrectionRequest(null)}>Cancel</button>
                                    </div>
                                  </form>
                                )}
                              </section>
                            )}
                            <ReportHistoryLedger entries={getReportHistory(ws.fleet, report.id)} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
          {!ws.filteredReports.length && (
            <Empty icon={FileClock} title="No reports for this month" description="Select another month or department, or submit the first report." />
          )}
        </FleetCard>
      )}
    </>
  )
}
