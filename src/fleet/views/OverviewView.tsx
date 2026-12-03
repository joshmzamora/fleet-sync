import { Fragment } from 'react'
import {
  ArrowRight,
  BarChart3,
  Check,
  CheckCheck,
  ChevronDown,
  ClipboardCheck,
  Settings2,
  Wrench,
  X,
} from 'lucide-react'
import { activeReportFor, displayPeriod } from '../domain'
import { Empty, Field, FleetCard, SectionTitle, Tone } from '../components/ui'
import type { FleetWorkspace } from '../hooks/useFleetWorkspace'
import { dateLabel, elapsedDays, localDateOffset, timestamp } from '../types'

export function OverviewView({ ws }: { ws: FleetWorkspace }) {
  const completion = Math.max(0, Math.min(100, ws.metrics.completion))

  return (
    <>
      <div className="fleet-ops-summary" data-testid={ws.role === 'Fleet Admin' ? 'admin-workspace' : undefined} aria-label="Current fleet status">
        {[
          { label: 'Units expected to report', value: ws.metrics.vehicles, detail: ws.metrics.licensed + ' licensed' },
          { label: 'Reporting coverage', value: completion + '%', detail: ws.metrics.reported + ' submitted' },
          { label: 'Overdue reporting', value: ws.metrics.overdue, detail: ws.metrics.missing + ' missing' },
          { label: 'Supervisor queue', value: ws.metrics.pending, detail: ws.metrics.returned + ' returned' },
          { label: 'Open maintenance handoffs', value: ws.metrics.tickets, detail: ws.metrics.serviceHolds + ' vehicles on hold' },
          { label: 'Follow-up tasks', value: ws.openFollowUpTasks.length, detail: ws.overdueFollowUps + ' overdue' },
        ].map((item) => (
          <div className="fleet-ops-summary__item" key={item.label}>
            <span className="fleet-ops-summary__label">{item.label}</span>
            <strong className="fleet-ops-summary__number">{item.value}</strong>
            <span className="fleet-ops-summary__detail">{item.detail}</span>
          </div>
        ))}
      </div>

      <div className="fleet-grid fleet-overview-grid" style={{ gridTemplateColumns: 'minmax(0, 1fr)' }}>
        <FleetCard className="fleet-actions-card">
          <SectionTitle
            title="Exceptions requiring action"
            description="Reporting gaps, maintenance handoffs and vehicle holds for the selected month."
            action={<Tone tone={ws.exceptions.length ? 'pending' : 'approved'}>{ws.exceptions.length} open</Tone>}
          />
          <div className="fleet-exception-toolbar" role="group" aria-label="Exception category">
            {(['All', 'Reports', 'Service'] as const).map((filter) => (
              <button
                type="button"
                className={'fleet-button fleet-button--small ' + (ws.exceptionFilter === filter ? 'fleet-button--primary' : 'fleet-button--quiet')}
                aria-pressed={ws.exceptionFilter === filter}
                key={filter}
                onClick={() => { ws.setExceptionFilter(filter); ws.setShowAllExceptions(false) }}
              >
                {filter}
              </button>
            ))}
          </div>
          {ws.displayedExceptions.length ? (
            <div className="fleet-table-wrap">
              <table className="fleet-table fleet-exceptions-table">
                <thead>
                  <tr>
                    <th scope="col">Priority</th>
                    <th scope="col">Unit / department</th>
                    <th scope="col">Exception</th>
                    <th scope="col">Responsible</th>
                    <th scope="col">Due / aging</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {(ws.showAllExceptions ? ws.displayedExceptions : ws.displayedExceptions.slice(0, 6)).map((item) => {
                    const vehicle = ws.fleet.vehicles.find((candidate) => candidate.id === item.vehicleId)
                    const isReporting = /missing|overdue report|approval|returned/i.test(item.type)
                    const actionLabel = /maintenance handoff needed/i.test(item.type)
                      ? 'Link work order'
                      : /awaiting maintenance closure/i.test(item.type)
                        ? 'View handoff'
                        : /approval/i.test(item.type)
                          ? 'Review'
                          : /returned/i.test(item.type)
                            ? 'Correct'
                            : /missing|overdue report/i.test(item.type)
                              ? 'Submit'
                              : /service hold/i.test(item.type)
                                ? 'View unit'
                                : 'Manage'
                    const activeTask = ws.openFollowUpTasks.find((task) => task.vehicleId === item.vehicleId && task.period === ws.period)
                    return (
                      <Fragment key={item.id}>
                        <tr className={'fleet-exception-row fleet-exception-row--' + item.priority.toLowerCase()}>
                          <td><Tone tone={item.priority.toLowerCase()}>{item.priority}</Tone></td>
                          <td><strong className="fleet-mono">{item.label}</strong><small className="fleet-table__meta">{vehicle?.department}</small></td>
                          <td>
                            <strong>{item.type}</strong>
                            <small className="fleet-table__meta">{item.detail}</small>
                            {item.type === 'Service hold' && <small className="fleet-table__meta">Current vehicle status</small>}
                          </td>
                          <td>
                            {item.owner || 'Unassigned'}
                            {item.lastFollowUpAt && <small className="fleet-table__meta">Last follow-up {dateLabel(item.lastFollowUpAt)}</small>}
                          </td>
                          <td>
                            {item.dueDate ? dateLabel(item.dueDate) : '—'}
                            {typeof item.daysOverdue === 'number' && item.daysOverdue > 0 && (
                              <small className="fleet-table__meta fleet-urgency">{item.daysOverdue} days overdue</small>
                            )}
                          </td>
                          <td>
                            <div className="fleet-exception__actions">
                              <button className="fleet-button fleet-button--small fleet-button--quiet" type="button" onClick={() => ws.exceptionAction(item)} aria-label={actionLabel + ' for ' + item.label}>
                                {actionLabel} <ArrowRight size={14} />
                              </button>
                              {isReporting && ws.canManageFollowUps && (activeTask ? (
                                <button className="fleet-button fleet-button--small fleet-button--quiet" type="button" onClick={() => ws.beginTaskEdit(activeTask)}>
                                  Manage task
                                </button>
                              ) : (
                                <button className="fleet-button fleet-button--small fleet-button--quiet" type="button" aria-expanded={ws.followUpFor === item.id} onClick={() => ws.followUpFor === item.id ? ws.setFollowUpFor(null) : ws.beginFollowUp(item)}>
                                  Create follow-up
                                </button>
                              ))}
                            </div>
                          </td>
                        </tr>
                        {ws.followUpFor === item.id && (
                          <tr className="fleet-exception-follow-up-row">
                            <td colSpan={6}>
                              <form className="fleet-form fleet-follow-up-form" onSubmit={(event) => ws.handleFollowUp(event, item)}>
                                <div className="fleet-profile-form__heading">
                                  <h3>Record internal follow-up · {item.label}</h3>
                                  <button type="button" className="fleet-icon-button" aria-label="Close follow-up form" onClick={() => ws.setFollowUpFor(null)}>
                                    <X size={17} />
                                  </button>
                                </div>
                                <div className="fleet-form-grid">
                                  <Field htmlFor={'follow-actor-' + item.id} label="Recorded by">
                                    <input id={'follow-actor-' + item.id} className="fleet-input" value={ws.followUpActor} maxLength={80} minLength={2} required readOnly={ws.sharedMode} onChange={(event) => ws.setFollowUpActor(event.target.value)} />
                                  </Field>
                                  <Field htmlFor={'follow-owner-' + item.id} label="Responsible owner">
                                    <input id={'follow-owner-' + item.id} className="fleet-input" value={ws.followUpOwner} minLength={2} maxLength={80} required onChange={(event) => ws.setFollowUpOwner(event.target.value)} />
                                  </Field>
                                  <Field htmlFor={'follow-due-' + item.id} label="Next check-in date">
                                    <input id={'follow-due-' + item.id} className="fleet-input" type="date" min={localDateOffset(0)} value={ws.followUpDueOn} required onChange={(event) => ws.setFollowUpDueOn(event.target.value)} />
                                  </Field>
                                  <Field htmlFor={'follow-note-' + item.id} label="Internal task note" hint="This schedules a local task, not an email, SMS, or external reminder." className="fleet-field--full">
                                    <textarea id={'follow-note-' + item.id} className="fleet-textarea" value={ws.followUpNote} rows={2} minLength={5} maxLength={400} required placeholder="Record planned action and follow-up target" onChange={(event) => ws.setFollowUpNote(event.target.value)} />
                                  </Field>
                                </div>
                                <div className="fleet-form-actions">
                                  <button className="fleet-button fleet-button--primary fleet-button--small" type="submit"><Check size={15} /> Create internal task</button>
                                  <button className="fleet-button fleet-button--quiet fleet-button--small" type="button" onClick={() => ws.setFollowUpFor(null)}>Cancel</button>
                                </div>
                              </form>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty icon={CheckCheck} title={ws.exceptions.length ? 'No ' + ws.exceptionFilter.toLowerCase() + ' exceptions' : 'No open exceptions'} description="No matching issues for the selected reporting scope." />
          )}
          {ws.displayedExceptions.length > 6 && (
            <button className="fleet-button fleet-button--quiet fleet-button--block" type="button" onClick={() => ws.setShowAllExceptions((value) => !value)}>
              {ws.showAllExceptions ? 'Show fewer exceptions' : 'Show all ' + ws.displayedExceptions.length + ' exceptions'} <ChevronDown size={16} />
            </button>
          )}
        </FleetCard>
      </div>

      <FleetCard className="fleet-follow-up-queue">
        <SectionTitle
          title="Internal follow-up tasks"
          description="Locally tracked actions with named owners, due dates, and recorded outcomes. Creating or closing a task does not send a reminder."
          action={<Tone tone={ws.overdueFollowUps ? 'high' : 'muted'}>{ws.openFollowUpTasks.length} open · {ws.overdueFollowUps} overdue</Tone>}
        />
        <div className="fleet-exception-toolbar" role="group" aria-label="Follow-up task status">
          <button className={'fleet-button fleet-button--small ' + (!ws.showClosedFollowUps ? 'fleet-button--primary' : 'fleet-button--quiet')} type="button" aria-pressed={!ws.showClosedFollowUps} onClick={() => ws.setShowClosedFollowUps(false)}>
            Open ({ws.openFollowUpTasks.length})
          </button>
          <button className={'fleet-button fleet-button--small ' + (ws.showClosedFollowUps ? 'fleet-button--primary' : 'fleet-button--quiet')} type="button" aria-pressed={ws.showClosedFollowUps} onClick={() => ws.setShowClosedFollowUps(true)}>
            Closed ({ws.closedFollowUpTasks.length})
          </button>
        </div>
        {ws.visibleFollowUpTasks.length ? (
          <div className="fleet-table-wrap">
            <table className="fleet-table fleet-follow-up-table">
              <thead>
                <tr>
                  <th scope="col">Unit / month</th>
                  <th scope="col">Owner</th>
                  <th scope="col">Due / completed</th>
                  <th scope="col">Task / outcome</th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {ws.visibleFollowUpTasks.map((task) => {
                  const vehicle = ws.fleet.vehicles.find((item) => item.id === task.vehicleId)
                  const closed = task.status === 'Closed'
                  const overdue = !closed && Boolean(task.dueOn && task.dueOn < localDateOffset(0))
                  return (
                    <Fragment key={task.id}>
                      <tr id={'fleet-follow-up-task-' + task.id} tabIndex={-1} className={'fleet-follow-up-row fleet-record-anchor ' + (overdue ? 'is-overdue' : '')}>
                        <td><strong className="fleet-mono">{vehicle?.unit ?? task.vehicleId}</strong><small className="fleet-table__meta">{displayPeriod(task.period)} · {vehicle?.department}</small></td>
                        <td>{task.owner || task.actor}</td>
                        <td>
                          {closed ? dateLabel(task.closedAt ?? task.at) : task.dueOn ? dateLabel(task.dueOn) : 'Unscheduled'}
                          {overdue && <small className="fleet-table__meta fleet-urgency">Overdue</small>}
                        </td>
                        <td>
                          <strong>{task.note}</strong>
                          {task.outcome && <small className="fleet-table__meta">Outcome: {task.outcome}</small>}
                          {closed && task.closedBy && <small className="fleet-table__meta">Closed by {task.closedBy}</small>}
                        </td>
                        <td><Tone tone={closed ? 'approved' : overdue ? 'high' : 'pending'}>{closed ? 'Closed' : 'Open'}</Tone></td>
                        <td>
                          <div className="fleet-exception__actions">
                            {!closed && ws.canManageFollowUps && (
                              <button className="fleet-button fleet-button--small fleet-button--quiet" type="button" onClick={() => ws.beginTaskEdit(task)} aria-expanded={ws.editingFollowUpId === task.id}>
                                Update task
                              </button>
                            )}
                            <button
                              className="fleet-button fleet-button--small fleet-button--quiet"
                              type="button"
                              onClick={() => {
                                const report = activeReportFor(ws.fleet, task.vehicleId, task.period)
                                if (report?.status === 'Pending') ws.openReview(report.id, task.period)
                                else if (report?.status === 'Approved') ws.openReportHistory(report.id)
                                else ws.openReport(task.vehicleId, task.period)
                              }}
                            >
                              Report <ArrowRight size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {ws.editingFollowUpId === task.id && !closed && (
                        <tr className="fleet-follow-up-detail">
                          <td colSpan={6}>
                            <form className="fleet-form fleet-follow-up-form" onSubmit={(event) => { event.preventDefault(); ws.saveTask(task) }}>
                              <div className="fleet-profile-form__heading">
                                <h3>Update follow-up · {vehicle?.unit ?? task.vehicleId}</h3>
                                <button className="fleet-icon-button" type="button" aria-label="Close task editor" onClick={() => ws.setEditingFollowUpId(null)}>
                                  <X size={18} />
                                </button>
                              </div>
                              <div className="fleet-form-grid fleet-form-grid--wide">
                                <Field htmlFor={'task-editor-' + task.id} label="Updated by">
                                  <input id={'task-editor-' + task.id} className="fleet-input" minLength={2} maxLength={80} required readOnly={ws.sharedMode} value={ws.taskActor} onChange={(event) => ws.setTaskActor(event.target.value)} />
                                </Field>
                                <Field htmlFor={'task-owner-' + task.id} label="Responsible owner">
                                  <input id={'task-owner-' + task.id} className="fleet-input" minLength={2} maxLength={80} required value={ws.taskOwner} onChange={(event) => ws.setTaskOwner(event.target.value)} />
                                </Field>
                                <Field htmlFor={'task-due-' + task.id} label="Next check-in date">
                                  <input id={'task-due-' + task.id} className="fleet-input" type="date" value={ws.taskDueOn} required onChange={(event) => ws.setTaskDueOn(event.target.value)} />
                                </Field>
                                <Field htmlFor={'task-outcome-' + task.id} label="Outcome or contact result (required to close)" className="fleet-field--full">
                                  <textarea id={'task-outcome-' + task.id} className="fleet-textarea" rows={2} minLength={5} maxLength={400} value={ws.taskOutcome} onChange={(event) => ws.setTaskOutcome(event.target.value)} placeholder="Record the actual response, completed action, or reason no action was taken" />
                                </Field>
                              </div>
                              <p className="fleet-text-muted">This task has no scheduling service. No email, text, push notification, or external reminder will be sent.</p>
                              <div className="fleet-form-actions">
                                <button className="fleet-button fleet-button--quiet" type="submit">Save owner / due date</button>
                                <button className="fleet-button fleet-button--primary" type="button" disabled={ws.taskOutcome.trim().length < 5 || ws.taskActor.trim().length < 2} onClick={() => ws.saveTask(task, true)}>
                                  <Check size={16} /> Close with outcome
                                </button>
                                <button className="fleet-button fleet-button--quiet" type="button" onClick={() => ws.setEditingFollowUpId(null)}>Cancel</button>
                              </div>
                            </form>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            icon={ClipboardCheck}
            title={ws.showClosedFollowUps ? 'No closed follow-ups in this scope' : 'No open follow-up tasks'}
            description={ws.showClosedFollowUps ? 'Resolved task outcomes will appear here.' : 'Create a task from a missing, overdue, or returned report exception. No automated messages are sent.'}
          />
        )}
      </FleetCard>

      <FleetCard className="fleet-department-scorecard">
        <SectionTitle
          title="Reporting by department"
          description="Assigned coordinator, due day, approval progress and overdue items. Due dates are local policy settings, not verified university deadlines."
          action={<Tone tone="muted">{ws.scorecardVisible.length} departments</Tone>}
        />
        <div className="fleet-table-wrap">
          <table className="fleet-table fleet-scorecard-table">
            <thead>
              <tr>
                <th scope="col">Department / coordinator</th>
                <th scope="col">Due</th>
                <th scope="col">Reports</th>
                <th scope="col">Exceptions</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {ws.scorecardVisible.map((row) => (
                <tr key={row.name}>
                  <td>
                    <strong>{row.name}</strong>
                    <small className="fleet-table__meta">{row.profile?.coordinator || 'Coordinator to be assigned'}</small>
                    {row.profile?.contact && <small className="fleet-table__meta">{row.profile.contact}</small>}
                  </td>
                  <td>{dateLabel(row.dueDate)}<small className="fleet-table__meta">Day {row.profile?.monthlyDueDay ?? 5}</small></td>
                  <td>
                    <div className="fleet-scorecard-metrics">
                      <strong>{row.approved}/{row.vehicles} approved</strong>
                      <span>{row.completion}%</span>
                    </div>
                    <div className="fleet-progress fleet-progress--compact"><span style={{ width: Math.min(100, row.completion) + '%' }} /></div>
                    <small className="fleet-table__meta">{row.submitted} submitted · {row.pending} pending</small>
                  </td>
                  <td>
                    {row.overdue > 0
                      ? <Tone tone="high">{row.overdue} overdue</Tone>
                      : row.missing > 0 || row.returned > 0
                        ? <Tone tone="pending">{row.missing} missing · {row.returned} returned</Tone>
                        : <Tone tone="approved">On track</Tone>}
                  </td>
                  <td>
                    <div className="fleet-scorecard-row__actions">
                      {ws.canManageFleet && (
                        <button className="fleet-button fleet-button--small fleet-button--quiet" type="button" onClick={() => ws.beginDepartmentEdit(row.name)}>
                          <Settings2 size={15} /> Edit
                        </button>
                      )}
                      <button className="fleet-button fleet-button--small fleet-button--quiet" type="button" onClick={() => { ws.setDepartment(row.name); ws.setExceptionFilter('All') }}>
                        Focus <ArrowRight size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {ws.editingDepartment && ws.canManageFleet && (
          <form className="fleet-form fleet-profile-form" onSubmit={ws.handleDepartmentSave}>
            <div className="fleet-profile-form__heading">
              <h3>Edit {ws.editingDepartment} coordination</h3>
              <button type="button" className="fleet-icon-button" aria-label="Close department settings" onClick={() => ws.setEditingDepartment(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="fleet-form-grid fleet-form-grid--wide">
              <Field label="Coordinator" htmlFor="fleet-dept-coordinator">
                <input id="fleet-dept-coordinator" className="fleet-input" minLength={2} maxLength={80} value={ws.departmentDraft.coordinator} required onChange={(event) => ws.setDepartmentDraft((draft) => ({ ...draft, coordinator: event.target.value }))} />
              </Field>
              <Field label="Contact detail" htmlFor="fleet-dept-contact">
                <input id="fleet-dept-contact" className="fleet-input" maxLength={100} value={ws.departmentDraft.contact} placeholder="Optional local reference" onChange={(event) => ws.setDepartmentDraft((draft) => ({ ...draft, contact: event.target.value }))} />
              </Field>
              <Field label="Monthly due day (1–28)" htmlFor="fleet-dept-day">
                <input id="fleet-dept-day" className="fleet-input" type="number" min={1} max={28} step={1} value={ws.departmentDraft.monthlyDueDay} required onChange={(event) => ws.setDepartmentDraft((draft) => ({ ...draft, monthlyDueDay: Number(event.target.value) }))} />
              </Field>
              <Field label="Internal guidance" htmlFor="fleet-dept-notes" className="fleet-field--full">
                <textarea id="fleet-dept-notes" className="fleet-textarea" maxLength={600} rows={2} value={ws.departmentDraft.notes} onChange={(event) => ws.setDepartmentDraft((draft) => ({ ...draft, notes: event.target.value }))} placeholder="Submission handoff, review checklist or notes" />
              </Field>
            </div>
            <div className="fleet-form-actions">
              <button className="fleet-button fleet-button--primary" type="submit"><Check size={16} /> Save department settings</button>
              <button className="fleet-button fleet-button--quiet" type="button" onClick={() => ws.setEditingDepartment(null)}>Cancel</button>
            </div>
          </form>
        )}
      </FleetCard>

      <FleetCard className="fleet-overview-card fleet-open-handoffs">
        <SectionTitle
          title="Open maintenance handoffs"
          description="Condition reports that still need an external work-order reference or closure confirmation."
          action={<button type="button" className="fleet-button fleet-button--quiet fleet-button--small" onClick={() => ws.changePage('maintenance')}>All handoffs <ArrowRight size={15} /></button>}
        />
        <div className="fleet-table-wrap">
          <table className="fleet-table fleet-overview-work-table">
            <thead>
              <tr>
                <th scope="col">Unit</th>
                <th scope="col">Issue</th>
                <th scope="col">Priority</th>
                <th scope="col">Maintenance system</th>
                <th scope="col">Work-order ID</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {ws.overviewTickets.map((ticket) => {
                const vehicle = ws.fleet.vehicles.find((item) => item.id === ticket.vehicleId)
                const system = ticket.maintenanceSystem === 'Other' ? ticket.maintenanceSystemName : ticket.maintenanceSystem
                return (
                  <tr key={ticket.id}>
                    <td><strong className="fleet-mono">{vehicle?.unit ?? ticket.vehicleId}</strong><small className="fleet-table__meta">{vehicle?.department}</small></td>
                    <td><strong>{ticket.title}</strong><small className="fleet-table__meta">{ticket.status} · {elapsedDays(ticket.createdAt)} days open</small></td>
                    <td><Tone tone={ticket.severity.toLowerCase()}>{ticket.severity}</Tone></td>
                    <td>{system || 'Not linked'}</td>
                    <td className="fleet-mono">{ticket.externalWorkOrderId || 'Not recorded'}</td>
                    <td>
                      <button type="button" className="fleet-button fleet-button--small fleet-button--quiet" onClick={() => ws.openTicket(ticket.id)}>
                        View handoff <ArrowRight size={14} />
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {!ws.overviewTickets.length && (
          <Empty icon={CheckCheck} title="No open maintenance handoffs" description="Every recorded condition issue is either linked to an external work order or archived." />
        )}
      </FleetCard>

      <div className="fleet-grid fleet-insights-grid">
        <FleetCard className="fleet-trends">
          <SectionTitle title="Reporting trend · six months" description="Monthly submissions and approvals. Select a month to change the reporting scope." action={<BarChart3 size={20} />} />
          <div className="fleet-trend-bars" role="group" aria-label="Reports submitted and approved by month">
            {ws.monthlyTrends.map((month) => (
              <button
                type="button"
                className={'fleet-trend-month ' + (month.period === ws.period ? 'is-active' : '')}
                key={month.period}
                onClick={() => ws.changePeriod(month.period)}
                title={displayPeriod(month.period) + ': ' + month.submitted + ' submitted, ' + month.approved + ' approved'}
              >
                <span className="fleet-trend-month__value">{month.submitted}</span>
                <span className="fleet-trend-month__bars">
                  <span className="fleet-trend-bar fleet-trend-bar--submitted" style={{ height: (month.submitted ? Math.max(8, (100 * month.submitted) / ws.trendMaximum) : 0) + '%' }} />
                  <span className="fleet-trend-bar fleet-trend-bar--approved" style={{ height: (month.approved ? Math.max(8, (100 * month.approved) / ws.trendMaximum) : 0) + '%' }} />
                </span>
                <small>{new Date(month.period + '-01T12:00:00').toLocaleDateString('en-US', { month: 'short' })}</small>
              </button>
            ))}
          </div>
          <div className="fleet-chart-legend">
            <span><i className="fleet-legend-dot fleet-legend-dot--submitted" /> Submitted</span>
            <span><i className="fleet-legend-dot fleet-legend-dot--approved" /> Approved</span>
          </div>
        </FleetCard>

        <FleetCard className="fleet-maintenance-aging">
          <SectionTitle title="Open handoff aging" description="Elapsed days since a condition report was raised and still needs an external work-order update." action={<Wrench size={20} />} />
          <div className="fleet-aging-summary">
            <strong>{ws.oldestTicketAge}d</strong>
            <span>Oldest open handoff</span>
          </div>
          <div className="fleet-aging-buckets">
            <div><span>Under 7 days</span><strong>{ws.activeTicketAges.filter((age) => age < 7).length}</strong></div>
            <div><span>7–29 days</span><strong>{ws.activeTicketAges.filter((age) => age >= 7 && age < 30).length}</strong></div>
            <div><span>30+ days</span><strong>{ws.activeTicketAges.filter((age) => age >= 30).length}</strong></div>
          </div>
          <button className="fleet-button fleet-button--quiet fleet-button--block" type="button" onClick={() => ws.changePage('maintenance')}>
            Review maintenance handoffs <ArrowRight size={16} />
          </button>
        </FleetCard>
      </div>

      <FleetCard>
        <SectionTitle
          title="Recent audit activity"
          description={ws.sharedMode ? 'Activity recorded on the authenticated local server. Not a certified immutable audit log.' : 'Actions recorded in this browser Demo.'}
          action={ws.canManageFleet ? (
            <button type="button" className="fleet-button fleet-button--quiet fleet-button--small" onClick={() => ws.changePage('exports')}>
              View audit log <ArrowRight size={15} />
            </button>
          ) : undefined}
        />
        <div className="fleet-audit-list fleet-audit-list--compact">
          {ws.auditEntries.slice(0, 4).map((entry) => (
            <div className="fleet-audit-row" key={entry.id}>
              <div><strong>{entry.action}</strong><p>{entry.detail}</p></div>
              <time dateTime={entry.at} className="fleet-audit-row__date">{timestamp(entry.at)}</time>
            </div>
          ))}
        </div>
      </FleetCard>
    </>
  )
}
