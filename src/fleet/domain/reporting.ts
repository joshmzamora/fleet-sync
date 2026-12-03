import {
  daysAfter,
  displayPeriod,
  fiscalQuarterMonths,
  quarterDueDate,
  quarterWindowStartDate,
  reportDueDate,
  requiresMonthlyReport,
  shiftPeriod,
} from './calendar.ts'
import { getDepartmentProfile, migrateFleetState } from './migrations.ts'
import type {
  DepartmentScorecardRow,
  FleetException,
  FleetState,
  MonthlyReport,
  QuarterReportStatus,
  QuarterVehicleRow,
} from './types.ts'
import { activeReportFor, isActiveMaintenanceHandoff } from './workflows.ts'

export function getExceptions(state: FleetState, period: string, department = 'All departments', asOf = new Date()): FleetException[] {
  const exceptions: FleetException[] = []
  for (const vehicle of state.vehicles) {
    if (!requiresMonthlyReport(vehicle, period) || (department !== 'All departments' && vehicle.department !== department)) continue
    const report = activeReportFor(state, vehicle.id, period)
    const profile = getDepartmentProfile(state, vehicle.department)
    const dueDate = reportDueDate(period, profile.monthlyDueDay)
    const daysOverdue = Math.max(0, daysAfter(dueDate, asOf))
    const lastFollowUpAt = (state.followUps ?? []).filter(f => f.vehicleId === vehicle.id && f.period === period).sort((a, b) => b.at.localeCompare(a.at))[0]?.at
    const openTasks = (state.followUps ?? []).filter(task => task.vehicleId === vehicle.id && task.period === period && task.status !== 'Closed')
    const openFollowUpCount = openTasks.length
    const nextFollowUpDue = [...openTasks].map(task => task.dueOn).filter((day): day is string => Boolean(day)).sort()[0]
    const owner = profile.coordinator
    if (!report) {
      const overdue = daysOverdue > 0
      exceptions.push({
        id: 'missing:' + vehicle.id + ':' + period,
        vehicleId: vehicle.id,
        label: vehicle.unit,
        detail: vehicle.department + ' · ' + displayPeriod(period) + (overdue ? ' · ' + daysOverdue + ' day(s) late' : ' · due ' + dueDate),
        type: overdue ? 'Overdue report' : 'Missing report',
        priority: overdue ? 'High' : 'Medium',
        owner,
        dueDate,
        daysOverdue,
        lastFollowUpAt,
        openFollowUpCount,
        nextFollowUpDue,
      })
    } else if (report.status === 'Pending') {
      exceptions.push({
        id: 'pending:' + report.id,
        vehicleId: vehicle.id,
        reportId: report.id,
        label: vehicle.unit,
        detail: vehicle.department + ' · awaiting supervisor approval' + (daysOverdue > 0 ? ' · ' + daysOverdue + ' day(s) past due' : ''),
        type: daysOverdue > 0 ? 'Overdue approval' : 'Awaiting approval',
        priority: daysOverdue > 0 ? 'High' : 'Low',
        owner,
        dueDate,
        daysOverdue,
        lastFollowUpAt,
        openFollowUpCount,
        nextFollowUpDue,
      })
    } else if (report.status === 'Returned') {
      exceptions.push({
        id: 'returned:' + report.id,
        vehicleId: vehicle.id,
        reportId: report.id,
        label: vehicle.unit,
        detail: report.reviewNote || 'Report returned for correction',
        type: 'Returned report',
        priority: 'High',
        owner,
        dueDate,
        daysOverdue,
        lastFollowUpAt,
        openFollowUpCount,
        nextFollowUpDue,
      })
    }
    if (report?.condition === 'Unsafe' && state.tickets.some(t => t.sourceReportId === report.id && isActiveMaintenanceHandoff(t))) {
      exceptions.push({ id: 'unsafe:' + report.id, vehicleId: vehicle.id, reportId: report.id, label: vehicle.unit, detail: report.notes || 'Unsafe condition noted', type: 'Safety alert', priority: 'High', owner })
    }
    if (vehicle.status === 'In maintenance') {
      exceptions.push({ id: 'hold:' + vehicle.id, vehicleId: vehicle.id, label: vehicle.unit, detail: 'Vehicle is held out of service. Document a release after repair review.', type: 'Service hold', priority: 'High', owner })
    }
  }
  for (const ticket of state.tickets) {
    if (!isActiveMaintenanceHandoff(ticket)) continue
    const vehicle = state.vehicles.find(v => v.id === ticket.vehicleId)
    if (!vehicle || (department !== 'All departments' && vehicle.department !== department)) continue
    const linked = ticket.status === 'Linked to system'
    const system = ticket.maintenanceSystem === 'Other'
      ? ticket.maintenanceSystemName ?? 'External system'
      : ticket.maintenanceSystem ?? 'External system'
    exceptions.push({
      id: 'ticket:' + ticket.id,
      vehicleId: vehicle.id,
      ticketId: ticket.id,
      label: vehicle.unit,
      detail: ticket.title + (linked ? ' · ' + system + ' work order ' + ticket.externalWorkOrderId : ' · awaiting external work-order reference'),
      type: linked ? 'Awaiting maintenance closure' : 'Maintenance handoff needed',
      priority: ticket.severity,
      owner: linked ? system : 'Maintenance / garage',
    })
  }
  const rank = { High: 0, Medium: 1, Low: 2 }
  return exceptions.sort((a, b) => rank[a.priority] - rank[b.priority] || a.label.localeCompare(b.label))
}

export function fleetMetrics(state: FleetState, period: string, department = 'All departments') {
  const vehicles = state.vehicles.filter(v => requiresMonthlyReport(v, period) && (department === 'All departments' || v.department === department))
  const ids = new Set(vehicles.map(v => v.id))
  const reports = state.reports.filter(r => r.period === period && ids.has(r.vehicleId))
  const tickets = state.tickets.filter(t => isActiveMaintenanceHandoff(t) && ids.has(t.vehicleId))
  return {
    vehicles: vehicles.length,
    licensed: vehicles.filter(v => v.licensed).length,
    reported: reports.length,
    pending: reports.filter(r => r.status === 'Pending').length,
    approved: reports.filter(r => r.status === 'Approved').length,
    returned: reports.filter(r => r.status === 'Returned').length,
    missing: vehicles.length - reports.length,
    tickets: tickets.length,
    completion: vehicles.length ? Math.round(100 * reports.length / vehicles.length) : 100,
    miles: reports.filter(r => r.status === 'Approved').reduce((sum, r) => sum + (r.endOdometer - r.startOdometer), 0),
    fuelCost: reports.filter(r => r.status === 'Approved').reduce((sum, r) => sum + r.fuelCost, 0),
    overdue: getExceptions(state, period, department).filter(e => e.type === 'Overdue report' || e.type === 'Overdue approval').length,
    serviceHolds: vehicles.filter(v => v.status === 'In maintenance').length,
    openFollowUps: (state.followUps ?? []).filter(task => task.period === period && task.status !== 'Closed' && ids.has(task.vehicleId)).length,
  }
}

export function getDepartmentScorecard(state: FleetState, period: string, asOf = new Date()): DepartmentScorecardRow[] {
  return migrateFleetState(state).departmentProfiles
    .map(profile => {
      const vehicles = state.vehicles.filter(v => v.department === profile.name && requiresMonthlyReport(v, period))
      const reports = vehicles.map(v => activeReportFor(state, v.id, period)).filter((r): r is MonthlyReport => Boolean(r))
      const ids = new Set(vehicles.map(v => v.id))
      const due = reportDueDate(period, profile.monthlyDueDay)
      const late = daysAfter(due, asOf) > 0
      return {
        name: profile.name,
        coordinator: profile.coordinator,
        contact: profile.contact,
        monthlyDueDay: profile.monthlyDueDay,
        vehicles: vehicles.length,
        submitted: reports.length,
        approved: reports.filter(r => r.status === 'Approved').length,
        pending: reports.filter(r => r.status === 'Pending').length,
        returned: reports.filter(r => r.status === 'Returned').length,
        missing: vehicles.length - reports.length,
        overdue: late ? vehicles.length - reports.filter(r => r.status === 'Approved').length : 0,
        openTickets: state.tickets.filter(t => ids.has(t.vehicleId) && isActiveMaintenanceHandoff(t)).length,
        completion: vehicles.length ? Math.round(100 * reports.filter(r => r.status === 'Approved').length / vehicles.length) : 100,
        openFollowUps: (state.followUps ?? []).filter(task => ids.has(task.vehicleId) && task.period === period && task.status !== 'Closed').length,
        dueFollowUps: (state.followUps ?? []).filter(task => ids.has(task.vehicleId) && task.period === period && task.status !== 'Closed' && task.dueOn && daysAfter(task.dueOn, asOf) >= 0).length,
      }
    })
    .filter(row => row.vehicles > 0)
    .sort((a, b) => b.overdue - a.overdue || a.completion - b.completion || a.name.localeCompare(b.name))
}

export function monthlyTrends(state: FleetState, endPeriod: string, count = 4, department = 'All departments') {
  if (!Number.isInteger(count) || count < 1 || count > 12) throw new Error('Trend window must contain 1–12 months.')
  return Array.from({ length: count }, (_, index) => {
    const period = shiftPeriod(endPeriod, index - count + 1)
    const m = fleetMetrics(state, period, department)
    return { period, submitted: m.reported, approved: m.approved, missing: m.missing, vehicles: m.vehicles, completion: m.completion, approvedRate: m.vehicles ? Math.round(100 * m.approved / m.vehicles) : 100 }
  })
}

/** Data-quality checks are independent of submission/approval status. */
export function getReportQualityIssues(state: FleetState, reportId: string): string[] {
  const report = state.reports.find(item => item.id === reportId)
  if (!report) return ['Report record could not be located.']
  const issues: string[] = []
  if (report.status !== 'Approved') return issues
  if (report.attributionSource === 'Legacy inferred') issues.push('Historical vehicle attribution was inferred from the current directory; confirm its original department and plate.')
  if (!report.departmentAtSubmission || !report.unitAtSubmission) issues.push('Original department or vehicle identifier is missing.')
  if (!report.reviewedBy?.trim() || !report.reviewedAt) issues.push('Approval reviewer or timestamp is missing.')
  if (!report.operator?.trim()) issues.push('Vehicle operator is missing.')
  if (!Number.isInteger(report.startOdometer) || !Number.isInteger(report.endOdometer) ||
      report.startOdometer < 0 || report.endOdometer < report.startOdometer) issues.push('Odometer readings are invalid.')
  if (!Number.isFinite(report.fuelGallons) || !Number.isFinite(report.fuelCost) ||
      report.fuelGallons < 0 || report.fuelCost < 0) issues.push('Fuel values are invalid.')
  const prior = state.reports.filter(item => item.vehicleId === report.vehicleId && item.period < report.period && item.status === 'Approved')
    .sort((a, b) => b.period.localeCompare(a.period))[0]
  const next = state.reports.filter(item => item.vehicleId === report.vehicleId && item.period > report.period && item.status === 'Approved')
    .sort((a, b) => a.period.localeCompare(b.period))[0]
  if (prior && report.startOdometer < prior.endOdometer) issues.push('Starting odometer overlaps an earlier approved month (' + prior.period + ').')
  if (next && report.endOdometer > next.startOdometer) issues.push('Ending odometer overlaps a later approved month (' + next.period + ').')
  if (report.endOdometer - report.startOdometer > 4000 && report.notes.trim().length < 15) {
    issues.push('High-mileage usage lacks a detailed explanation.')
  }
  if (state.reports.filter(item => item.vehicleId === report.vehicleId && item.period === report.period).length > 1) {
    issues.push('Multiple monthly records exist for this vehicle and period.')
  }
  return issues
}

export function quarterReadiness(state: FleetState, fiscalYear: number, quarter: number, department = 'All departments') {
  const months = fiscalQuarterMonths(fiscalYear, quarter)
  const vehicles = state.vehicles.filter(v => {
    const monthly = months.map(period => activeReportFor(state, v.id, period))
    const hasLicensedHistory = monthly.some(report => report && (report.licensedAtSubmission ?? v.licensed))
    if (!v.licensed && !hasLicensedHistory) return false
    if (!months.some(period => requiresMonthlyReport(v, period)) && !hasLicensedHistory) return false
    return department === 'All departments' || department === v.department ||
      monthly.some(report => report?.departmentAtSubmission === department)
  })
  const rows: QuarterVehicleRow[] = vehicles.map(vehicle => {
    const monthlyStatus: Record<string, QuarterReportStatus> = {}
    const monthlyDepartments: Record<string, string> = {}
    let approvedMonths = 0
    let expectedMonths = 0
    let miles = 0
    let fuelCost = 0
    const qualityIssues: string[] = []
    for (const period of months) {
      const report = activeReportFor(state, vehicle.id, period)
      const required = requiresMonthlyReport(vehicle, period) && (report?.licensedAtSubmission ?? vehicle.licensed)
      monthlyStatus[period] = required ? (report?.status ?? 'Missing') : 'Not required'
      monthlyDepartments[period] = report?.departmentAtSubmission ?? vehicle.department
      if (required) expectedMonths++
      if (required && report?.status === 'Approved') {
        approvedMonths++
        miles += report.endOdometer - report.startOdometer
        fuelCost += report.fuelCost
        qualityIssues.push(...getReportQualityIssues(state, report.id).map(issue => period + ': ' + issue))
      }
    }
    return { vehicle, monthlyStatus, monthlyDepartments, approvedMonths, expectedMonths, miles, fuelCost, qualityIssues, ready: approvedMonths === expectedMonths && qualityIssues.length === 0 }
  })
  const counts = { Approved: 0, Pending: 0, Returned: 0, Missing: 0, 'Not required': 0 }
  for (const row of rows) for (const month of months) counts[row.monthlyStatus[month]]++
  const expected = rows.reduce((total, row) => total + row.expectedMonths, 0)
  return {
    fiscalYear,
    quarter,
    months,
    dueDate: quarterDueDate(fiscalYear, quarter),
    windowOpens: quarterWindowStartDate(fiscalYear, quarter),
    vehicles: rows,
    expected,
    approved: counts.Approved,
    pending: counts.Pending,
    returned: counts.Returned,
    missing: counts.Missing,
    readyVehicles: rows.filter(r => r.ready).length,
    dataQualityIssues: rows.reduce((total, row) => total + row.qualityIssues.length, 0),
    vehiclesWithQualityIssues: rows.filter(row => row.qualityIssues.length > 0).length,
    completion: expected ? Math.round(100 * counts.Approved / expected) : 100,
  }
}
