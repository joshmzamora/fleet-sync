import { currentPeriod, daysAfter, localDay, parsePeriod, requiresMonthlyReport, validDay } from './calendar.ts'
import {
  cleanText,
  event,
  finiteNonnegative,
  getDepartmentProfile,
  id,
  migrateFleetState,
  reportSnapshot,
  stamp,
  ticketSnapshot,
} from './migrations.ts'
import {
  CONDITIONS,
  DEPARTMENTS,
  SEVERITIES,
  TICKET_STATUSES,
  VEHICLE_KINDS,
} from './types.ts'
import type {
  DepartmentProfile,
  FleetState,
  FollowUp,
  FollowUpUpdate,
  MaintenanceHandoffUpdate,
  MaintenanceSystem,
  MaintenanceTicket,
  MonthlyReport,
  ReportHistoryEntry,
  ReportInput,
  Severity,
  TicketHistoryEntry,
  TicketInput,
  TicketStatus,
  Vehicle,
  VehicleInput,
  VehicleStatus,
} from './types.ts'

export function activeReportFor(state: FleetState, vehicleId: string, period: string): MonthlyReport | undefined {
  return state.reports.find(r => r.vehicleId === vehicleId && r.period === period)
}

export function getReportHistory(state: FleetState, reportId: string): ReportHistoryEntry[] {
  return (state.reportHistory ?? []).filter(entry => entry.reportId === reportId)
}

export function getTicketHistory(state: FleetState, ticketId: string): TicketHistoryEntry[] {
  return (state.ticketHistory ?? []).filter(entry => entry.ticketId === ticketId)
}

export function isActiveMaintenanceHandoff(ticket: MaintenanceTicket): boolean {
  return ticket.status === 'Needs handoff' || ticket.status === 'Linked to system' || ticket.status === 'Needs update in system'
}

export function getOdometerWarnings(state: FleetState, vehicleId: string, period: string, start: number, end: number): string[] {
  const earlier = state.reports
    .filter(r => r.vehicleId === vehicleId && r.period < period && r.status === 'Approved')
    .sort((a, b) => b.period.localeCompare(a.period))[0]
  const warnings: string[] = []
  if (earlier && Number.isFinite(start) && start > earlier.endOdometer) {
    warnings.push('Starting odometer is ' + (start - earlier.endOdometer).toLocaleString('en-US') + ' miles above the last approved month (' + earlier.period + '). Check for a missing reporting period.')
  }
  if (Number.isFinite(start) && Number.isFinite(end) && end - start > 4000) {
    warnings.push('More than 4,000 miles were recorded for one month. Verify the readings and explain the difference in notes.')
  }
  return warnings
}

export function submitMonthlyReport(state: FleetState, input: ReportInput, submittingUserId?: string): FleetState {
  const vehicle = state.vehicles.find(v => v.id === input.vehicleId)
  if (!vehicle) throw new Error('Choose a vehicle.')
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.period)) throw new Error('Choose a valid reporting month.')
  if (input.period > currentPeriod()) throw new Error('Future reporting months cannot be submitted.')
  if (!requiresMonthlyReport(vehicle, input.period)) throw new Error('This vehicle is outside its required reporting period.')
  const operator = cleanText(input.operator, 'Operator name', 2, 80)
  const notes = cleanText(input.notes ?? '', 'Notes', 0, 1200)
  const start = finiteNonnegative(Number(input.startOdometer), 'Starting odometer')
  const end = finiteNonnegative(Number(input.endOdometer), 'Ending odometer')
  const gallons = finiteNonnegative(Number(input.fuelGallons), 'Fuel quantity')
  const cost = finiteNonnegative(Number(input.fuelCost), 'Fuel cost')
  if (!Number.isInteger(start) || !Number.isInteger(end)) throw new Error('Odometer readings must be whole numbers.')
  if (end < start) throw new Error('Ending odometer must be at least the starting reading.')
  if (input.condition !== 'Good' && !notes) throw new Error('Describe any condition requiring attention.')
  if (!CONDITIONS.includes(input.condition)) throw new Error('Choose a valid vehicle condition.')
  const prior = state.reports.find(r => r.vehicleId === vehicle.id && r.period === input.period)
  if (prior && prior.status !== 'Returned') throw new Error('A report already exists for this vehicle and month.')
  const approvedEarlier = state.reports.filter(r => r.vehicleId === vehicle.id && r.period < input.period && r.status === 'Approved')
  const latestEarlier = approvedEarlier.sort((a, b) => b.period.localeCompare(a.period))[0]
  if (latestEarlier && end < latestEarlier.endOdometer) throw new Error('Ending reading is below a previously approved month. Confirm the odometer.')
  if (latestEarlier && start < latestEarlier.endOdometer) throw new Error('Starting odometer overlaps the previous approved reading for ' + latestEarlier.period + '.')
  const firstLater = state.reports.filter(r => r.vehicleId === vehicle.id && r.period > input.period && r.status === 'Approved').sort((a, b) => a.period.localeCompare(b.period))[0]
  if (firstLater && end > firstLater.startOdometer) throw new Error('Ending odometer exceeds the next approved month (' + firstLater.period + ').')
  if (end - start > 4000 && notes.length < 15) throw new Error('Explain unusually high monthly mileage in at least 15 characters of notes.')
  const reportId = prior?.id ?? id('r')
  const report: MonthlyReport = {
    ...input,
    operator,
    notes,
    startOdometer: start,
    endOdometer: end,
    fuelGallons: gallons,
    fuelCost: cost,
    id: reportId,
    submittedAt: stamp(),
    status: 'Pending',
    reviewedAt: undefined,
    reviewedBy: undefined,
    reviewNote: undefined,
    revision: (prior?.revision ?? 0) + 1,
    departmentAtSubmission: prior?.departmentAtSubmission ?? vehicle.department,
    unitAtSubmission: prior?.unitAtSubmission ?? vehicle.unit,
    plateAtSubmission: prior?.plateAtSubmission ?? vehicle.plate,
    licensedAtSubmission: prior?.licensedAtSubmission ?? vehicle.licensed,
    attributionSource: prior?.attributionSource ?? 'Recorded',
    submittedByUserId: submittingUserId,
  }
  const reports = prior ? state.reports.map(r => r.id === prior.id ? report : r) : [report, ...state.reports]
  const existingTicket = state.tickets.find(t => t.sourceReportId === reportId && isActiveMaintenanceHandoff(t))
  const escalateTicket = input.condition === 'Unsafe' && existingTicket &&
    (existingTicket.severity !== 'High' || existingTicket.description !== notes)
  const needsTicket = input.condition !== 'Good' && !existingTicket
  const ticket: MaintenanceTicket | null = needsTicket ? {
    id: id('t'),
    vehicleId: vehicle.id,
    departmentAtCreation: report.departmentAtSubmission ?? vehicle.department,
    title: input.condition === 'Unsafe' ? 'Safety-critical condition reported' : 'Vehicle condition follow-up',
    description: notes,
    severity: input.condition === 'Unsafe' ? 'High' : 'Medium',
    status: 'Needs handoff',
    createdAt: stamp(),
    updatedAt: stamp(),
    sourceReportId: reportId,
  } : null
  const nextTickets = ticket
    ? [ticket, ...state.tickets]
    : escalateTicket && existingTicket
      ? state.tickets.map(t => t.id === existingTicket.id
        ? {
            ...t,
            status: t.status === 'Linked to system' ? 'Needs update in system' as TicketStatus : t.status,
            severity: 'High' as Severity,
            title: 'Safety-critical condition reported',
            description: notes,
            handoffNote: t.status === 'Linked to system'
              ? [t.handoffNote, 'A new unsafe report requires this external work order to be updated and rechecked.'].filter(Boolean).join('\n')
              : t.handoffNote,
            updatedAt: stamp(),
          }
        : t)
      : state.tickets
  const updatedTicket = ticket ?? (escalateTicket ? nextTickets.find(t => t.id === existingTicket?.id) : undefined)
  return {
    ...state,
    reports,
    reportHistory: [reportSnapshot(report, prior ? 'Resubmitted' : 'Submitted', operator), ...(state.reportHistory ?? [])],
    tickets: nextTickets,
    ticketHistory: updatedTicket
      ? [ticketSnapshot(updatedTicket, ticket ? 'Driver condition report' : 'Escalated after unsafe revision', operator), ...(state.ticketHistory ?? [])]
      : state.ticketHistory,
    vehicles: input.condition === 'Unsafe'
      ? state.vehicles.map(v => v.id === vehicle.id && v.status !== 'Retired' ? { ...v, status: 'In maintenance' as VehicleStatus } : v)
      : state.vehicles,
    audit: [
      event(operator, prior ? 'Report resubmitted' : 'Report submitted', vehicle.unit + ' · ' + input.period, vehicle.id, reportId),
      ...(ticket ? [event('FleetSync', 'Maintenance handoff created', vehicle.unit + ' · ' + input.condition, vehicle.id, reportId)] : []),
      ...(escalateTicket ? [event('FleetSync', 'Maintenance handoff escalated', vehicle.unit + ' · unsafe condition reported', vehicle.id, reportId)] : []),
      ...(input.condition === 'Unsafe' && vehicle.status !== 'In maintenance' ? [event('FleetSync', 'Service hold applied', vehicle.unit + ' · unsafe driver condition', vehicle.id, reportId)] : []),
      ...state.audit,
    ],
  }
}

export function reviewMonthlyReport(state: FleetState, reportId: string, decision: 'Approved' | 'Returned', reviewer: string, note = ''): FleetState {
  const report = state.reports.find(r => r.id === reportId)
  if (!report || report.status !== 'Pending') throw new Error('Only pending reports may be reviewed.')
  const actor = cleanText(reviewer, 'Reviewer', 2, 80)
  const reason = cleanText(note, 'Review note', decision === 'Returned' ? 3 : 0, 400)
  const vehicle = state.vehicles.find(v => v.id === report.vehicleId)
  if (decision === 'Approved') {
    const earlier = state.reports.filter(r => r.vehicleId === report.vehicleId && r.period < report.period && r.status === 'Approved')
      .sort((a, b) => b.period.localeCompare(a.period))[0]
    const later = state.reports.filter(r => r.vehicleId === report.vehicleId && r.period > report.period && r.status === 'Approved')
      .sort((a, b) => a.period.localeCompare(b.period))[0]
    if (earlier && report.startOdometer < earlier.endOdometer) {
      throw new Error('This report overlaps the now-approved earlier month (' + earlier.period + '). Return it for correction.')
    }
    if (later && report.endOdometer > later.startOdometer) {
      throw new Error('This report overlaps the now-approved later month (' + later.period + '). Return it for correction.')
    }
  }
  const updated: MonthlyReport = { ...report, status: decision, reviewedBy: actor, reviewedAt: stamp(), reviewNote: reason }
  const closingTasks = decision === 'Approved' ? (state.followUps ?? []).filter(task =>
    task.vehicleId === report.vehicleId && task.period === report.period && task.status !== 'Closed') : []
  const now = stamp()
  return {
    ...state,
    reports: state.reports.map(r => r.id === reportId ? updated : r),
    reportHistory: [reportSnapshot(updated, decision, actor), ...(state.reportHistory ?? [])],
    followUps: closingTasks.length ? (state.followUps ?? []).map(task =>
      closingTasks.some(item => item.id === task.id)
        ? { ...task, status: 'Closed' as const, outcome: 'Report approved; reporting exception resolved.', closedAt: now, closedBy: 'FleetSync' }
        : task,
    ) : state.followUps,
    vehicles: decision === 'Approved'
      ? state.vehicles.map(v => v.id === report.vehicleId && report.endOdometer > v.odometer ? { ...v, odometer: report.endOdometer } : v)
      : state.vehicles,
    audit: [
      event(actor, 'Report ' + decision.toLowerCase(), (vehicle?.unit ?? report.vehicleId) + ' · ' + report.period + (reason ? ' · ' + reason : ''), report.vehicleId, report.id),
      ...(closingTasks.length ? [event('FleetSync', 'Reporting follow-ups resolved', (vehicle?.unit ?? report.vehicleId) + ' · ' + closingTasks.length + ' open task(s) closed on approval', report.vehicleId, report.id)] : []),
      ...state.audit,
    ],
  }
}

/** Audited amendment workflow; an already approved report is never silently overwritten. */
export function reopenApprovedReportForCorrection(state: FleetState, reportId: string, actor: string, reason: string): FleetState {
  const report = state.reports.find(item => item.id === reportId)
  if (!report || report.status !== 'Approved') throw new Error('Only approved reports can be reopened for correction.')
  const by = cleanText(actor, 'Correction requested by', 2, 80)
  const explanation = cleanText(reason, 'Correction reason', 5, 400)
  const updated: MonthlyReport = {
    ...report,
    status: 'Returned',
    reviewedBy: by,
    reviewedAt: stamp(),
    reviewNote: explanation,
  }
  const vehicle = state.vehicles.find(item => item.id === report.vehicleId)
  return {
    ...state,
    reports: state.reports.map(item => item.id === reportId ? updated : item),
    reportHistory: [reportSnapshot(updated, 'Reopened for correction', by), ...(state.reportHistory ?? [])],
    audit: [event(by, 'Approved report reopened for correction', (vehicle?.unit ?? report.vehicleId) + ' · ' + report.period + ' · ' + explanation, report.vehicleId, reportId), ...state.audit],
  }
}

export function addMaintenanceTicket(state: FleetState, input: TicketInput, actor = 'Fleet Admin'): FleetState {
  const vehicle = state.vehicles.find(v => v.id === input.vehicleId)
  if (!vehicle) throw new Error('Choose a vehicle.')
  if (!SEVERITIES.includes(input.severity)) throw new Error('Choose a valid priority.')
  const title = cleanText(input.title, 'Issue title', 3, 100)
  const description = cleanText(input.description, 'Issue description', 5, 1200)
  const ticket: MaintenanceTicket = {
    id: id('t'),
    vehicleId: vehicle.id,
    title,
    description,
    severity: input.severity,
    status: 'Needs handoff',
    createdAt: stamp(),
    updatedAt: stamp(),
  }
  const highPriorityHold = ticket.severity === 'High' && vehicle.status === 'Active'
  return {
    ...state,
    tickets: [ticket, ...state.tickets],
    ticketHistory: [ticketSnapshot(ticket, 'Created', actor), ...(state.ticketHistory ?? [])],
    vehicles: highPriorityHold
      ? state.vehicles.map(v => v.id === vehicle.id ? { ...v, status: 'In maintenance' as VehicleStatus } : v)
      : state.vehicles,
    audit: [
      event(actor, 'Maintenance handoff created', vehicle.unit + ' · ' + title, vehicle.id),
      ...(highPriorityHold ? [event('FleetSync', 'Service hold applied', vehicle.unit + ' · high-priority condition handoff', vehicle.id)] : []),
      ...state.audit,
    ],
  }
}

export function updateMaintenanceHandoff(state: FleetState, ticketId: string, status: TicketStatus, actor = 'Maintenance', details: MaintenanceHandoffUpdate = {}): FleetState {
  const ticket = state.tickets.find(t => t.id === ticketId)
  if (!ticket) throw new Error('Maintenance handoff not found.')
  if (!TICKET_STATUSES.includes(status)) throw new Error('Invalid maintenance status.')
  if (ticket.status === 'Closed in system') {
    throw new Error('This handoff is already confirmed closed in the external system.')
  }
  let updated: MaintenanceTicket
  let action: string
  if (status === 'Linked to system') {
    const maintenanceSystem = details.maintenanceSystem ?? ticket.maintenanceSystem ?? 'AssetWorks/AiM'
    if (!(['AssetWorks/AiM', 'TMA Systems', 'Other'] as MaintenanceSystem[]).includes(maintenanceSystem)) {
      throw new Error('Choose a supported maintenance system.')
    }
    const maintenanceSystemName = maintenanceSystem === 'Other'
      ? cleanText(details.maintenanceSystemName ?? ticket.maintenanceSystemName ?? '', 'Other maintenance system name', 2, 80)
      : undefined
    const externalWorkOrderId = cleanText(details.externalWorkOrderId ?? ticket.externalWorkOrderId ?? '', 'External work-order ID', 1, 80)
    const handoffNote = cleanText(details.handoffNote ?? ticket.handoffNote ?? '', 'Handoff note', 0, 800) || undefined
    updated = {
      ...ticket,
      status,
      maintenanceSystem,
      maintenanceSystemName,
      externalWorkOrderId,
      handoffNote,
      linkedAt: ticket.linkedAt ?? stamp(),
      linkedBy: ticket.linkedBy ?? cleanText(actor, 'Recorded by', 2, 80),
      updatedAt: stamp(),
    }
    action = ticket.status === 'Linked to system'
      ? 'External work-order reference updated'
      : ticket.status === 'Needs update in system'
        ? 'External work-order update confirmed'
        : 'Linked to external maintenance system'
  } else if (status === 'Closed in system') {
    if (ticket.status !== 'Linked to system' || !ticket.externalWorkOrderId) {
      throw new Error('Record the external work-order ID before confirming closure.')
    }
    const closureNote = cleanText(details.closureNote ?? '', 'External closure confirmation', 5, 400)
    updated = {
      ...ticket,
      status,
      closureNote,
      closedAt: stamp(),
      closedBy: cleanText(actor, 'Recorded by', 2, 80),
      updatedAt: stamp(),
    }
    action = 'External work order marked closed'
  } else {
    throw new Error('Choose a valid handoff transition.')
  }
  if (JSON.stringify(ticket) === JSON.stringify(updated)) return state
  const vehicle = state.vehicles.find(v => v.id === ticket.vehicleId)
  return {
    ...state,
    tickets: state.tickets.map(t => t.id === ticketId ? updated : t),
    ticketHistory: [ticketSnapshot(updated, action, actor), ...(state.ticketHistory ?? [])],
    audit: [
      event(actor, action, (vehicle?.unit ?? ticket.vehicleId) + ' · ' + ticket.title + ' · ' +
        (updated.maintenanceSystem === 'Other' ? updated.maintenanceSystemName : updated.maintenanceSystem ?? 'External system') +
        ' · ' + (updated.externalWorkOrderId ?? '') + (updated.closureNote ? ' · ' + updated.closureNote : ''), ticket.vehicleId),
      ...state.audit,
    ],
  }
}

export function addVehicle(state: FleetState, input: VehicleInput, actor = 'Fleet Admin', startPeriod = currentPeriod()): FleetState {
  const unit = cleanText(input.unit, 'Unit ID', 3, 40)
  if (state.vehicles.some(v => v.unit.toLowerCase() === unit.toLowerCase())) throw new Error('This unit ID is already in use.')
  const department = cleanText(input.department, 'Department', 2, 80)
  const make = cleanText(input.make, 'Make', 2, 80)
  const model = cleanText(input.model, 'Model', 1, 80)
  const custodian = cleanText(input.custodian, 'Custodian', 2, 80)
  const plate = cleanText(input.plate, 'Plate / asset tag', 2, 30)
  if (state.vehicles.some(v => v.plate.toLowerCase() === plate.toLowerCase())) throw new Error('This license plate or asset tag is already assigned to a vehicle.')
  if (!VEHICLE_KINDS.includes(input.kind)) throw new Error('Choose a vehicle type.')
  if (!Number.isInteger(input.year) || input.year < 1990 || input.year > new Date().getFullYear() + 1) throw new Error('Enter a valid model year.')
  if (!Number.isInteger(input.odometer) || input.odometer < 0) throw new Error('Odometer must be a nonnegative whole number.')
  const notes = cleanText(input.notes ?? '', 'Vehicle notes', 0, 600)
  const vehicle: Vehicle = {
    ...input,
    id: id('v'),
    unit,
    department,
    make,
    model,
    custodian,
    plate,
    notes,
    status: 'Active',
    reportingStartPeriod: startPeriod,
    retiredAfterPeriod: undefined,
  }
  const withVehicle = { ...state, vehicles: [...state.vehicles, vehicle], audit: [event(actor, 'Vehicle added', unit + ' · ' + make + ' ' + model, vehicle.id), ...state.audit] }
  return migrateFleetState(withVehicle)
}

export function updateDepartmentProfile(state: FleetState, name: string, input: Omit<DepartmentProfile, 'name'>, actor = 'Demo Fleet Admin'): FleetState {
  if (!state.vehicles.some(v => v.department === name) && !DEPARTMENTS.includes(name)) throw new Error('Department not found.')
  if (!Number.isInteger(input.monthlyDueDay) || input.monthlyDueDay < 1 || input.monthlyDueDay > 28) throw new Error('Choose a monthly due day from 1 to 28.')
  const profile: DepartmentProfile = {
    name,
    coordinator: cleanText(input.coordinator, 'Coordinator', 2, 80),
    contact: cleanText(input.contact, 'Contact', 0, 100),
    monthlyDueDay: input.monthlyDueDay,
    notes: cleanText(input.notes, 'Department notes', 0, 600),
  }
  const baseline = migrateFleetState(state)
  const old = getDepartmentProfile(baseline, name)
  if (JSON.stringify(profile) === JSON.stringify(old)) return state
  return {
    ...baseline,
    departmentProfiles: baseline.departmentProfiles.map(p => p.name === name ? profile : p),
    audit: [event(actor, 'Department policy updated', name + ' · coordinator ' + profile.coordinator + ' · monthly due day ' + profile.monthlyDueDay), ...state.audit],
  }
}

/** Creates an INTERNAL follow-up task; no message is sent to anyone. */
export function recordReportFollowUp(state: FleetState, vehicleId: string, period: string, actor: string, note: string, nextDueOn?: string, owner?: string): FleetState {
  const vehicle = state.vehicles.find(v => v.id === vehicleId)
  if (!vehicle) throw new Error('Vehicle not found.')
  parsePeriod(period)
  if (period > currentPeriod()) throw new Error('Cannot schedule follow-up for a future reporting month.')
  if (activeReportFor(state, vehicleId, period)?.status === 'Approved') throw new Error('This month is already approved. No missing-report follow-up is needed.')
  const by = cleanText(actor, 'Recorded by', 2, 80)
  const reason = cleanText(note, 'Follow-up note', 5, 400)
  const dueOn = nextDueOn ? validDay(nextDueOn, 'Next follow-up date') : localDay(new Date(Date.now() + 3 * 86400000))
  const accountableOwner = cleanText(owner || getDepartmentProfile(state, vehicle.department).coordinator, 'Follow-up owner', 2, 80)
  const departmentAtCreation = activeReportFor(state, vehicleId, period)?.departmentAtSubmission ?? vehicle.department
  const followUp: FollowUp = { id: id('followup'), vehicleId, period, actor: by, note: reason, at: stamp(), status: 'Open', owner: accountableOwner, dueOn, departmentAtCreation }
  return {
    ...state,
    followUps: [followUp, ...(state.followUps ?? [])],
    audit: [event(by, 'Follow-up logged (not sent)', vehicle.unit + ' · ' + period + ' · ' + reason + ' · owner ' + accountableOwner + ' · next ' + dueOn + ' · task open', vehicleId), ...state.audit],
  }
}

export function updateReportFollowUp(state: FleetState, followUpId: string, status: 'Open' | 'Closed', actor: string, options: FollowUpUpdate = {}): FleetState {
  const existing = (state.followUps ?? []).find(item => item.id === followUpId)
  if (!existing) throw new Error('Follow-up task not found.')
  if (existing.status === 'Closed') throw new Error('Closed follow-up records cannot be changed. Create a new task for another action.')
  if (status !== 'Open' && status !== 'Closed') throw new Error('Invalid follow-up task status.')
  const by = cleanText(actor, 'Updated by', 2, 80)
  const owner = options.owner === undefined ? existing.owner ?? existing.actor : cleanText(options.owner, 'Follow-up owner', 2, 80)
  const dueOn = options.dueOn === undefined ? existing.dueOn : validDay(options.dueOn, 'Next follow-up date')
  const outcome = options.outcome === undefined ? existing.outcome : cleanText(options.outcome, 'Follow-up outcome', 0, 400) || undefined
  if (status === 'Closed' && (!outcome || outcome.length < 5)) throw new Error('Record an outcome of at least five characters before closing a follow-up task.')
  if (status === 'Open' && dueOn && daysAfter(dueOn) > 0 && options.dueOn !== undefined) {
    throw new Error('A rescheduled follow-up date cannot be in the past.')
  }
  const updated: FollowUp = {
    ...existing,
    owner,
    dueOn,
    outcome,
    status,
    ...(status === 'Closed' ? { closedAt: stamp(), closedBy: by } : {}),
  }
  if (existing.status === updated.status && existing.dueOn === updated.dueOn &&
      existing.owner === updated.owner && existing.outcome === updated.outcome) return state
  const vehicle = state.vehicles.find(v => v.id === existing.vehicleId)
  return {
    ...state,
    followUps: (state.followUps ?? []).map(task => task.id === followUpId ? updated : task),
    audit: [event(by, status === 'Closed' ? 'Follow-up task closed (no message sent)' : 'Follow-up task updated (no message sent)',
      (vehicle?.unit ?? existing.vehicleId) + ' · ' + existing.period + ' · ' + (outcome || existing.note) + ' · owner ' + owner + (dueOn ? ' · next ' + dueOn : ''), existing.vehicleId), ...state.audit],
  }
}

export function getOpenFollowUps(state: FleetState, period?: string, department = 'All departments'): FollowUp[] {
  return (state.followUps ?? [])
    .filter(task => task.status !== 'Closed' && (!period || task.period === period) &&
      (department === 'All departments' || (task.departmentAtCreation ?? state.vehicles.find(v => v.id === task.vehicleId)?.department) === department))
    .sort((a, b) => (a.dueOn ?? '9999-12-31').localeCompare(b.dueOn ?? '9999-12-31') || b.at.localeCompare(a.at))
}

/** Audits that a local review worksheet was prepared; makes no state submission claim. */
export function recordExportPreparation(state: FleetState, scope: 'Monthly' | 'Quarterly', label: string, recordCount: number, actor = 'Demo Fleet Admin'): FleetState {
  if (scope !== 'Monthly' && scope !== 'Quarterly') throw new Error('Invalid review export scope.')
  if (!Number.isInteger(recordCount) || recordCount < 0) throw new Error('Invalid export record count.')
  const description = cleanText(label, 'Export label', 3, 80)
  const by = cleanText(actor, 'Prepared by', 2, 80)
  return {
    ...state,
    audit: [event(by, scope + ' review CSV prepared (local only)', description + ' · ' + recordCount + ' review row(s), not a TxFS submission'), ...state.audit],
  }
}

export function updateVehicleRecord(state: FleetState, vehicleId: string, changes: Partial<VehicleInput>, actor = 'Demo Fleet Admin'): FleetState {
  const existing = state.vehicles.find(v => v.id === vehicleId)
  if (!existing) throw new Error('Vehicle not found.')
  const next: Vehicle = { ...existing, ...changes, id: existing.id, status: existing.status }
  next.unit = cleanText(next.unit, 'Unit ID', 3, 40)
  next.department = cleanText(next.department, 'Department', 2, 80)
  next.make = cleanText(next.make, 'Make', 2, 80)
  next.model = cleanText(next.model, 'Model', 1, 80)
  next.custodian = cleanText(next.custodian, 'Custodian', 2, 80)
  next.plate = cleanText(next.plate, 'Plate or asset tag', 2, 30)
  next.notes = cleanText(next.notes ?? '', 'Vehicle notes', 0, 600)
  if (!VEHICLE_KINDS.includes(next.kind)) throw new Error('Choose a valid vehicle type.')
  if (!Number.isInteger(next.year) || next.year < 1990 || next.year > new Date().getFullYear() + 1) throw new Error('Enter a valid model year.')
  if (!Number.isInteger(next.odometer) || next.odometer < 0) throw new Error('Odometer must be a nonnegative whole number.')
  if (state.vehicles.some(v => v.id !== existing.id && v.unit.toLowerCase() === next.unit.toLowerCase())) throw new Error('Unit ID already exists.')
  if (state.vehicles.some(v => v.id !== existing.id && v.plate.toLowerCase() === next.plate.toLowerCase())) throw new Error('License or asset tag already exists.')
  const maxApproved = Math.max(0, ...state.reports.filter(r => r.vehicleId === vehicleId && r.status === 'Approved').map(r => r.endOdometer))
  if (next.odometer < maxApproved) throw new Error('Vehicle odometer cannot be below an approved report reading.')
  if (JSON.stringify(existing) === JSON.stringify(next)) return state
  return migrateFleetState({
    ...state,
    vehicles: state.vehicles.map(v => v.id === vehicleId ? next : v),
    audit: [event(actor, 'Vehicle record updated', existing.unit + ' · ' + existing.department + ' → ' + next.department, vehicleId), ...state.audit],
  })
}

export function setVehicleStatus(state: FleetState, vehicleId: string, status: VehicleStatus, actor = 'Demo Fleet Admin', note = '', retiredPeriod = currentPeriod()): FleetState {
  const vehicle = state.vehicles.find(v => v.id === vehicleId)
  if (!vehicle) throw new Error('Vehicle not found.')
  if (!(['Active', 'In maintenance', 'Retired'] as VehicleStatus[]).includes(status)) throw new Error('Invalid vehicle status.')
  if (vehicle.status === status) return state
  if (vehicle.status === 'Retired' && status !== 'Retired') throw new Error('Retired assets cannot be reactivated in the browser demo. Confirm a new reporting assignment separately.')
  const reason = cleanText(note, 'Status change reason', 5, 400)
  if (status === 'Active' && state.tickets.some(t => t.vehicleId === vehicleId && isActiveMaintenanceHandoff(t) && t.severity === 'High')) {
    throw new Error('Confirm the high-priority maintenance handoff is closed in the external system before releasing this vehicle.')
  }
  return {
    ...state,
    vehicles: state.vehicles.map(v => v.id === vehicleId ? {
      ...v,
      status,
      retiredAfterPeriod: status === 'Retired' ? retiredPeriod : v.retiredAfterPeriod,
    } : v),
    audit: [event(actor, 'Vehicle status changed', vehicle.unit + ' · ' + vehicle.status + ' → ' + status + ' · ' + reason, vehicleId), ...state.audit],
  }
}
