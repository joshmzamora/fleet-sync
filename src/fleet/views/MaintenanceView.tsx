import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Copy,
  FileText,
  History,
  Info,
  Plus,
  Settings2,
  X,
} from 'lucide-react'
import {
  displayPeriod,
  getTicketHistory,
  isActiveMaintenanceHandoff,
  SEVERITIES,
  TICKET_STATUSES,
} from '../domain'
import type { MaintenanceSystem, Severity, TicketStatus } from '../domain'
import {
  Empty,
  Field,
  FleetCard,
  SectionTitle,
  TicketHistoryLedger,
  Tone,
} from '../components/ui'
import type { FleetWorkspace } from '../hooks/useFleetWorkspace'
import { blankTicketDraft, dateLabel, elapsedDays } from '../types'
import type { TicketFilter } from '../types'

export function MaintenanceView({ ws }: { ws: FleetWorkspace }) {
  return (
    <>
      <div className="fleet-banner fleet-banner--info fleet-maintenance-boundary" role="note">
        <Info size={19} />
        <div>
          <strong>FleetSync owns the handoff. Your maintenance system owns the repair.</strong>
          <p>Create and manage the work order in TMA Systems, AssetWorks/AiM or another system. Copy the reporting context from here, then record the external work-order ID. This prototype does not connect to those systems.</p>
        </div>
      </div>

      <div className="fleet-grid fleet-maintenance-layout">
        <FleetCard className="fleet-maintenance-card">
          <SectionTitle
            eyebrow={ws.role === 'Maintenance' ? 'MAINTENANCE COORDINATION' : 'EXTERNAL MAINTENANCE HANDOFF'}
            title={ws.role === 'Maintenance' ? 'Condition handoff queue' : 'Maintenance handoffs'}
            description="Filter by handoff status, priority, external work-order ID or unit. FleetSync keeps the reporting context and external reference."
            action={<Tone tone="medium">{ws.filteredTickets.filter(isActiveMaintenanceHandoff).length} open</Tone>}
          />
          {ws.role === 'Maintenance' && (
            <div className="fleet-role-summary fleet-role-summary--maintenance" data-testid="maintenance-workspace" aria-label="External maintenance handoff status">
              <div className="fleet-role-summary__body">
                <span className="fleet-eyebrow">EXTERNAL WORK-ORDER TRACKING</span>
                <strong>{ws.filteredTickets.filter((ticket) => ticket.status === 'Needs handoff').length} need a reference · {ws.filteredTickets.filter((ticket) => ticket.status === 'Linked to system').length} awaiting closure</strong>
                <span>Create the work order in your maintenance system, then record its ID here. Assignment, scheduling, parts, labor and repair costs stay there.</span>
              </div>
              {ws.canManageService && (
                <button
                  type="button"
                  className="fleet-button fleet-button--primary fleet-button--small"
                  onClick={() => {
                    const first = ws.visibleMaintenanceTickets.find(isActiveMaintenanceHandoff)
                    if (first) ws.openTicket(first.id)
                    else ws.setTicketFormOpen(true)
                  }}
                >
                  Open next handoff <ArrowRight size={15} />
                </button>
              )}
            </div>
          )}

          <div className="fleet-tabs fleet-tabs--compact" role="group" aria-label="Filter handoff status">
            {(['Active', 'All', ...TICKET_STATUSES] as TicketFilter[]).map((status) => (
              <button type="button" key={status} className={'fleet-tab ' + (ws.ticketFilter === status ? 'is-active' : '')} aria-pressed={ws.ticketFilter === status} onClick={() => ws.setTicketFilter(status)}>
                {status}
              </button>
            ))}
          </div>

          <div className="fleet-work-filters" aria-label="Search and filter maintenance handoffs">
            <Field htmlFor="fleet-work-search" label="Find handoff">
              <input id="fleet-work-search" className="fleet-input" type="search" maxLength={120} value={ws.workSearch} onChange={(event) => ws.setWorkSearch(event.target.value)} placeholder="Search unit, issue, department or work-order ID" />
            </Field>
            <Field htmlFor="fleet-work-priority" label="Priority">
              <select id="fleet-work-priority" className="fleet-select" value={ws.workPriority} onChange={(event) => ws.setWorkPriority(event.target.value as 'All' | Severity)}>
                <option value="All">All priorities</option>
                {SEVERITIES.map((value) => <option key={value}>{value}</option>)}
              </select>
            </Field>
            <span className="fleet-work-filters__count">{ws.visibleMaintenanceTickets.length} matching handoffs</span>
          </div>

          <div className="fleet-ticket-list">
            {ws.visibleMaintenanceTickets.map((ticket) => {
              const vehicle = ws.fleet.vehicles.find((item) => item.id === ticket.vehicleId)
              const report = ticket.sourceReportId ? ws.fleet.reports.find((item) => item.id === ticket.sourceReportId) : undefined
              const daysOpen = elapsedDays(ticket.createdAt)
              const system = ticket.maintenanceSystem === 'Other' ? ticket.maintenanceSystemName : ticket.maintenanceSystem
              const statusTone = ticket.status === 'Needs handoff' ? 'pending' : ticket.status === 'Linked to system' ? 'medium' : ticket.status === 'Closed in system' ? 'approved' : 'muted'
              return (
                <article id={'fleet-ticket-' + ticket.id} tabIndex={-1} className={'fleet-ticket fleet-record-anchor ' + (ws.selectedTicketId === ticket.id ? 'is-highlighted' : '')} key={ticket.id}>
                  <div className="fleet-ticket__top">
                    <div>
                      <span className="fleet-ticket__unit"><span className="fleet-mono">{vehicle?.unit ?? ticket.vehicleId}</span> · {vehicle?.department}</span>
                      <h3>{ticket.title}</h3>
                    </div>
                    <Tone tone={ticket.severity.toLowerCase()}>{ticket.severity} priority</Tone>
                  </div>
                  <p>{ticket.description}</p>
                  <div className="fleet-ticket__meta">
                    <span><Clock3 size={14} /> Opened {dateLabel(ticket.createdAt)} · {daysOpen}d ago</span>
                    {report && <span><FileText size={14} /> {displayPeriod(report.period)} · {report.operator}</span>}
                    {ticket.externalWorkOrderId && <span className="fleet-mono"><FileText size={14} /> {system} · {ticket.externalWorkOrderId}</span>}
                    {ticket.closedAt && <span><CheckCircle2 size={14} /> Closed {dateLabel(ticket.closedAt)}</span>}
                  </div>
                  {ticket.closureNote && (
                    <p className="fleet-ticket__resolution">
                      <CheckCircle2 size={15} />
                      <span>External closure confirmed: {ticket.closureNote}</span>
                    </p>
                  )}
                  <div className="fleet-ticket__bottom">
                    <Tone tone={statusTone}>{ticket.status}</Tone>
                    <button type="button" className="fleet-button fleet-button--small fleet-button--quiet" onClick={() => ws.copyHandoffSummary(ticket)}>
                      <Copy size={14} /> Copy handoff details
                    </button>
                    {ws.canManageService && isActiveMaintenanceHandoff(ticket) && (
                      <button type="button" className="fleet-button fleet-button--small fleet-button--quiet" onClick={() => ws.handoffEditId === ticket.id ? ws.setHandoffEditId(null) : ws.beginHandoffEdit(ticket)} aria-expanded={ws.handoffEditId === ticket.id}>
                        <Settings2 size={15} /> {ws.handoffEditId === ticket.id ? 'Close editor' : 'Update reference'} <ChevronDown size={14} />
                      </button>
                    )}
                    <button type="button" className="fleet-button fleet-button--small fleet-button--quiet" aria-expanded={ws.expandedTicketHistoryId === ticket.id} onClick={() => ws.setExpandedTicketHistoryId((id) => id === ticket.id ? null : ticket.id)}>
                      <History size={14} /> {ws.expandedTicketHistoryId === ticket.id ? 'Hide activity' : 'Activity (' + getTicketHistory(ws.fleet, ticket.id).length + ')'}
                    </button>
                    {ticket.sourceReportId && (ws.canReview || ws.canSubmit) && (
                      <button type="button" className="fleet-button fleet-button--small fleet-button--quiet" onClick={() => ws.openReportHistory(ticket.sourceReportId!)}>
                        Source report <ArrowRight size={14} />
                      </button>
                    )}
                  </div>
                  {ws.handoffEditId === ticket.id && ws.canManageService && (
                    <form className="fleet-form fleet-maintenance-editor" onSubmit={(event) => ws.handleHandoffUpdate(event, ticket)}>
                      <div className="fleet-maintenance-editor__heading">
                        <h4>{ticket.status === 'Needs handoff' ? 'Link an external work order' : 'Update external work-order reference'}</h4>
                        <p>First create or locate the work order in the maintenance system. FleetSync records its reference and any later closure confirmation. It does not sync live.</p>
                      </div>
                      <div className="fleet-form-grid">
                        <Field label="Maintenance system" htmlFor={'fleet-handoff-system-' + ticket.id}>
                          <select id={'fleet-handoff-system-' + ticket.id} className="fleet-select" value={ws.handoffEdit.maintenanceSystem} onChange={(event) => ws.setHandoffEdit((draft) => ({ ...draft, maintenanceSystem: event.target.value as MaintenanceSystem }))}>
                            <option>AssetWorks/AiM</option>
                            <option>TMA Systems</option>
                            <option>Other</option>
                          </select>
                        </Field>
                        {ws.handoffEdit.maintenanceSystem === 'Other' && (
                          <Field label="System name" htmlFor={'fleet-handoff-system-name-' + ticket.id}>
                            <input id={'fleet-handoff-system-name-' + ticket.id} className="fleet-input" maxLength={80} minLength={2} required value={ws.handoffEdit.maintenanceSystemName} placeholder="Enter system name" onChange={(event) => ws.setHandoffEdit((draft) => ({ ...draft, maintenanceSystemName: event.target.value }))} />
                          </Field>
                        )}
                        <Field label="External work-order ID" htmlFor={'fleet-handoff-id-' + ticket.id} hint="Copy this from TMA, AssetWorks/AiM or the system selected above." className={ws.handoffEdit.maintenanceSystem === 'Other' ? '' : 'fleet-field--full'}>
                          <input id={'fleet-handoff-id-' + ticket.id} className="fleet-input" maxLength={80} minLength={1} required value={ws.handoffEdit.externalWorkOrderId} placeholder="e.g. WO-10492" onChange={(event) => ws.setHandoffEdit((draft) => ({ ...draft, externalWorkOrderId: event.target.value }))} />
                        </Field>
                        <Field label="Handoff note (optional)" htmlFor={'fleet-handoff-note-' + ticket.id} hint="Additional context sent with the external request." className="fleet-field--full">
                          <textarea id={'fleet-handoff-note-' + ticket.id} className="fleet-textarea" maxLength={800} rows={2} value={ws.handoffEdit.handoffNote} placeholder="Add any details the maintenance team should see" onChange={(event) => ws.setHandoffEdit((draft) => ({ ...draft, handoffNote: event.target.value }))} />
                        </Field>
                        <Field label="Handoff status" htmlFor={'fleet-handoff-status-' + ticket.id}>
                          <select id={'fleet-handoff-status-' + ticket.id} className="fleet-select" value={ws.handoffEdit.status} onChange={(event) => ws.setHandoffEdit((draft) => ({ ...draft, status: event.target.value as TicketStatus }))}>
                            <option value="Linked to system">Linked to system</option>
                            {ticket.status === 'Linked to system' && <option value="Closed in system">Closed in system</option>}
                          </select>
                        </Field>
                        {ws.handoffEdit.status === 'Closed in system' && (
                          <Field label="Closure confirmation" htmlFor={'fleet-handoff-closure-' + ticket.id} hint="Record the confirmation from the external system. This does not release a vehicle safety hold." className="fleet-field--full">
                            <textarea id={'fleet-handoff-closure-' + ticket.id} className="fleet-textarea" minLength={5} maxLength={400} rows={3} required value={ws.handoffEdit.closureNote} placeholder="Confirmed closed in the maintenance system on ..." onChange={(event) => ws.setHandoffEdit((draft) => ({ ...draft, closureNote: event.target.value }))} />
                          </Field>
                        )}
                      </div>
                      <div className="fleet-form-actions">
                        <button className="fleet-button fleet-button--primary" type="submit">
                          <Check size={16} /> {ws.handoffEdit.status === 'Closed in system' ? 'Confirm external closure' : 'Save work-order reference'}
                        </button>
                        <button type="button" className="fleet-button fleet-button--quiet" onClick={() => ws.setHandoffEditId(null)}>Cancel</button>
                      </div>
                    </form>
                  )}
                  {ws.expandedTicketHistoryId === ticket.id && <TicketHistoryLedger entries={getTicketHistory(ws.fleet, ticket.id)} />}
                </article>
              )
            })}
            {!ws.visibleMaintenanceTickets.length && (
              <Empty
                icon={CheckCircle2}
                title="No handoffs match these filters"
                description="Try another status, priority, work-order ID or unit."
                action={
                  <button type="button" className="fleet-button fleet-button--quiet fleet-button--small" onClick={() => { ws.setWorkSearch(''); ws.setWorkPriority('All'); ws.setTicketFilter('Active') }}>
                    Clear handoff filters
                  </button>
                }
              />
            )}
          </div>
        </FleetCard>

        <div className="fleet-stack">
          {ws.ticketFormOpen && ws.canManageService && (
            <FleetCard className="fleet-create-card">
              <SectionTitle
                eyebrow="NEW CONDITION HANDOFF"
                title="Record a vehicle issue"
                action={
                  <button type="button" className="fleet-icon-button" aria-label="Close condition handoff form" onClick={() => ws.setTicketFormOpen(false)}>
                    <X size={19} />
                  </button>
                }
              />
              <form id="fleet-new-ticket-form" tabIndex={-1} className="fleet-form fleet-record-anchor" onSubmit={ws.handleAddTicket}>
                <Field label="Vehicle" htmlFor="fleet-new-ticket-vehicle">
                  <select className="fleet-select" id="fleet-new-ticket-vehicle" value={ws.ticketDraft.vehicleId} required onChange={(event) => ws.setTicketDraft((draft) => ({ ...draft, vehicleId: event.target.value }))}>
                    {ws.filteredVehicles.map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.unit} · {vehicle.make} {vehicle.model}</option>)}
                  </select>
                </Field>
                <Field label="Issue title" htmlFor="fleet-new-ticket-title">
                  <input className="fleet-input" id="fleet-new-ticket-title" maxLength={100} required value={ws.ticketDraft.title} placeholder="e.g. Brake system warning" onChange={(event) => ws.setTicketDraft((draft) => ({ ...draft, title: event.target.value }))} />
                </Field>
                <Field label="Severity" htmlFor="fleet-new-ticket-severity">
                  <select className="fleet-select" id="fleet-new-ticket-severity" value={ws.ticketDraft.severity} onChange={(event) => ws.setTicketDraft((draft) => ({ ...draft, severity: event.target.value as Severity }))}>
                    {SEVERITIES.map((severity) => <option key={severity}>{severity}</option>)}
                  </select>
                </Field>
                <Field label="Description" htmlFor="fleet-new-ticket-description" hint="Include the symptom, when it occurs and any safety concern.">
                  <textarea className="fleet-textarea" id="fleet-new-ticket-description" rows={4} maxLength={1200} required value={ws.ticketDraft.description} placeholder="Describe what the driver observed and when it happens" onChange={(event) => ws.setTicketDraft((draft) => ({ ...draft, description: event.target.value }))} />
                </Field>
                <p className="fleet-text-muted">This creates a FleetSync handoff record. The actual work order must be created in your existing maintenance system.</p>
                <div className="fleet-form-actions fleet-form__actions">
                  <button type="submit" className="fleet-button fleet-button--primary"><Plus size={17} /> Create handoff</button>
                </div>
              </form>
            </FleetCard>
          )}

          <FleetCard className="fleet-maintenance-summary">
            <SectionTitle eyebrow="EXTERNAL SYSTEM STATUS" title="Handoff at a glance" />
            <div className="fleet-ticket-counts">
              <div><span className="fleet-ticket-counts__dot fleet-ticket-counts__dot--open" /><strong>{ws.filteredTickets.filter((ticket) => ticket.status === 'Needs handoff').length}</strong><small>Needs link</small></div>
              <div><span className="fleet-ticket-counts__dot fleet-ticket-counts__dot--scheduled" /><strong>{ws.filteredTickets.filter((ticket) => ticket.status === 'Linked to system').length}</strong><small>Linked</small></div>
              <div><span className="fleet-ticket-counts__dot fleet-ticket-counts__dot--resolved" /><strong>{ws.filteredTickets.filter((ticket) => ticket.status === 'Closed in system').length}</strong><small>Closed</small></div>
            </div>
            <p className="fleet-text-muted">FleetSync preserves the condition report and external work-order reference. The maintenance system remains authoritative for repair status, technician assignments, schedules, parts, labor and costs.</p>
            {!ws.ticketFormOpen && ws.canManageService && (
              <button type="button" className="fleet-button fleet-button--quiet fleet-button--block" onClick={() => { ws.setTicketDraft(blankTicketDraft(ws.filteredVehicles[0]?.id)); ws.setTicketFormOpen(true) }}>
                <Plus size={16} /> Record a condition handoff
              </button>
            )}
          </FleetCard>

          <FleetCard className="fleet-warning-card">
            <h3>Safety holds remain separate</h3>
            <p>Unsafe driver reports create a high-priority handoff and place the vehicle on hold. Confirming closure in TMA or AssetWorks/AiM does not release it. An authorized Fleet Admin must record the separate inspection and release decision required by institutional procedures.</p>
          </FleetCard>
        </div>
      </div>
    </>
  )
}
