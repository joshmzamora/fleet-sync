import {
  BarChart3,
  ClipboardList,
  FileSpreadsheet,
  LayoutDashboard,
  Truck,
  Wrench,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import {
  activeReportFor,
  currentPeriod,
  DEPARTMENTS,
  fiscalQuarterForPeriod,
  getOdometerWarnings,
  requiresMonthlyReport,
  TICKET_STATUSES,
} from './domain'
import type {
  DepartmentProfile,
  FleetState,
  MaintenanceSystem,
  MaintenanceTicket,
  MonthlyReport,
  Severity,
  TicketStatus,
  Vehicle,
  VehicleCondition,
  VehicleKind,
} from './domain'

export type View = 'overview' | 'reports' | 'vehicles' | 'maintenance' | 'exports'
export type ReportsTab = 'submit' | 'review' | 'history'
export type TicketFilter = 'Active' | 'All' | TicketStatus
export type ExceptionFilter = 'All' | 'Reports' | 'Service'

export const UI_STORAGE_KEY = 'fleetsync-operations-ui-v1'

export type SavedFilters = {
  period: string
  department: string
  vehicleSearch: string
  auditSearch: string
  exceptionFilter: ExceptionFilter
  ticketFilter: TicketFilter
  quarterScope: { fiscalYear: number; quarter: 1 | 2 | 3 | 4 }
  quarterQualityFilter: 'All' | 'Incomplete' | 'Quality'
  showClosedFollowUps: boolean
}

export function restoreFilters(): SavedFilters {
  const defaults: SavedFilters = {
    period: currentPeriod(),
    department: 'All departments',
    vehicleSearch: '',
    auditSearch: '',
    exceptionFilter: 'All',
    ticketFilter: 'Active',
    quarterScope: fiscalQuarterForPeriod(currentPeriod()),
    quarterQualityFilter: 'All',
    showClosedFollowUps: false,
  }
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(UI_STORAGE_KEY) ?? 'null')
    if (!parsed || typeof parsed !== 'object') return defaults
    const value = parsed as Partial<SavedFilters>
    return {
      period: typeof value.period === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value.period) && value.period <= currentPeriod() ? value.period : defaults.period,
      department: typeof value.department === 'string' && value.department.length <= 80 ? value.department : defaults.department,
      vehicleSearch: typeof value.vehicleSearch === 'string' ? value.vehicleSearch.slice(0, 120) : '',
      auditSearch: typeof value.auditSearch === 'string' ? value.auditSearch.slice(0, 120) : '',
      exceptionFilter: value.exceptionFilter === 'Reports' || value.exceptionFilter === 'Service' ? value.exceptionFilter : 'All',
      ticketFilter: value.ticketFilter && (value.ticketFilter === 'All' || value.ticketFilter === 'Active' || TICKET_STATUSES.includes(value.ticketFilter as TicketStatus))
        ? value.ticketFilter
        : 'Active',
      quarterScope: value.quarterScope && Number.isInteger(value.quarterScope.fiscalYear) && value.quarterScope.fiscalYear >= 2000 && value.quarterScope.fiscalYear <= 2200 &&
        [1, 2, 3, 4].includes(value.quarterScope.quarter)
        ? value.quarterScope
        : fiscalQuarterForPeriod(typeof value.period === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value.period) ? value.period : currentPeriod()),
      quarterQualityFilter: value.quarterQualityFilter === 'Incomplete' || value.quarterQualityFilter === 'Quality' ? value.quarterQualityFilter : 'All',
      showClosedFollowUps: value.showClosedFollowUps === true,
    }
  } catch {
    return defaults
  }
}

export type ReportDraft = {
  startOdometer: string
  endOdometer: string
  fuelGallons: string
  fuelCost: string
  condition: VehicleCondition
  notes: string
  operator: string
}

export type VehicleDraft = {
  unit: string
  department: string
  year: string
  make: string
  model: string
  kind: VehicleKind
  plate: string
  licensed: boolean
  odometer: string
  custodian: string
  notes: string
}

export type TicketDraft = {
  vehicleId: string
  title: string
  description: string
  severity: Severity
}

export type HandoffEdit = {
  status: TicketStatus
  maintenanceSystem: MaintenanceSystem
  maintenanceSystemName: string
  externalWorkOrderId: string
  handoffNote: string
  closureNote: string
}

export type DepartmentDraft = Pick<DepartmentProfile, 'coordinator' | 'contact' | 'monthlyDueDay' | 'notes'>

export type Toast = { id: number; kind: 'success' | 'error' | 'info'; message: string }

export const NAV: { id: View; label: string; icon: LucideIcon; description: string }[] = [
  { id: 'overview', label: 'Exceptions', icon: LayoutDashboard, description: 'Reports requiring action' },
  { id: 'reports', label: 'Monthly reports', icon: ClipboardList, description: 'Driver logs and supervisor approval' },
  { id: 'vehicles', label: 'Vehicle directory', icon: Truck, description: 'Asset records and custodians' },
  { id: 'maintenance', label: 'Maintenance handoffs', icon: Wrench, description: 'Link condition reports to existing maintenance systems' },
  { id: 'exports', label: 'Quarterly review', icon: FileSpreadsheet, description: 'Quarter reconciliation and audit history' },
]

export const currency = (value: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value)

export const whole = (value: number) =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value)

export const timestamp = (date: string) => {
  const d = new Date(date)
  return Number.isNaN(d.getTime())
    ? date
    : d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
}

export function dateLabel(date: string) {
  const parsed = new Date(date.length === 10 ? date + 'T12:00:00' : date)
  return Number.isNaN(parsed.getTime()) ? date : parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function fiscalQuarterLabel(fiscalYear: number, quarter: number) {
  return 'FY ' + fiscalYear + ' · Q' + quarter
}

export function localDateOffset(days: number) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}

export function elapsedDays(iso: string, now = new Date()) {
  const elapsed = now.getTime() - new Date(iso).getTime()
  return Number.isFinite(elapsed) ? Math.max(0, Math.floor(elapsed / 86400000)) : 0
}

export function blankReportDraft(vehicle?: Vehicle, report?: MonthlyReport): ReportDraft {
  return {
    startOdometer: String(report?.startOdometer ?? vehicle?.odometer ?? 0),
    endOdometer: String(report?.endOdometer ?? vehicle?.odometer ?? 0),
    fuelGallons: String(report?.fuelGallons ?? 0),
    fuelCost: String(report?.fuelCost ?? 0),
    condition: report?.condition ?? 'Good',
    notes: report?.notes ?? '',
    operator: report?.operator ?? '',
  }
}

export function latestApprovedOdometer(state: FleetState, vehicleId: string, period: string): number | null {
  const earlier = state.reports
    .filter((report) => report.vehicleId === vehicleId && report.status === 'Approved' && report.period < period)
    .sort((a, b) => b.period.localeCompare(a.period))
  return earlier[0]?.endOdometer ?? null
}

export function reportDraftFor(state: FleetState, vehicle?: Vehicle, period = currentPeriod()): ReportDraft {
  if (!vehicle) return blankReportDraft()
  const existing = activeReportFor(state, vehicle.id, period)
  if (existing) return blankReportDraft(vehicle, existing)
  const baseline = latestApprovedOdometer(state, vehicle.id, period) ?? vehicle.odometer
  return blankReportDraft({ ...vehicle, odometer: baseline })
}

export function mileageWarnings(
  state: FleetState,
  vehicle: Vehicle | undefined,
  period: string,
  draft: ReportDraft,
): { kind: 'error' | 'warning' | 'info'; message: string }[] {
  if (!vehicle) return []
  const warnings: { kind: 'error' | 'warning' | 'info'; message: string }[] = []
  const start = draft.startOdometer.trim() === '' ? NaN : Number(draft.startOdometer)
  const end = draft.endOdometer.trim() === '' ? NaN : Number(draft.endOdometer)
  const earlier = latestApprovedOdometer(state, vehicle.id, period)
  if (!Number.isFinite(start) || !Number.isFinite(end) || !Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < 0) {
    warnings.push({ kind: 'error', message: 'Enter nonnegative whole-number readings for both odometers.' })
    return warnings
  }
  if (end < start) warnings.push({ kind: 'error', message: 'Ending odometer is below the starting reading. Correct it before submitting.' })
  if (earlier !== null && start < earlier) {
    warnings.push({
      kind: 'error',
      message: 'Starting reading overlaps the last approved month (' + whole(earlier) + ' mi). Correct it before submitting.',
    })
  }
  if (earlier !== null && end < earlier) {
    warnings.push({
      kind: 'error',
      message: 'Ending reading is below the previously approved month (' + whole(earlier) + ' mi). The report will be rejected.',
    })
  }
  const nextApproved = state.reports
    .filter((report) => report.vehicleId === vehicle.id && report.status === 'Approved' && report.period > period)
    .sort((a, b) => a.period.localeCompare(b.period))[0]
  if (nextApproved && end > nextApproved.startOdometer) {
    warnings.push({
      kind: 'error',
      message: 'Ending reading is higher than the next approved reporting month (' + nextApproved.period + ', ' + whole(nextApproved.startOdometer) + ' mi).',
    })
  }
  if (end >= start && end - start > 3000) {
    warnings.push({
      kind: 'warning',
      message: 'Mileage change of ' + whole(end - start) + ' mi is unusually high for one month. Confirm both readings and add context.',
    })
  }
  if (end === start && vehicle.kind !== 'Utility cart') {
    warnings.push({
      kind: 'info',
      message: 'No mileage change was entered. Confirm the vehicle was unused before submitting.',
    })
  }
  for (const message of getOdometerWarnings(state, vehicle.id, period, start, end)) {
    warnings.push({ kind: 'warning', message })
  }
  if (end - start > 4000 && draft.notes.trim().length < 15) {
    warnings.push({
      kind: 'error',
      message: 'More than 4,000 mi requires at least 15 characters explaining the high mileage in notes.',
    })
  }
  return warnings
}

export function preferredReportVehicle(state: FleetState, period: string, department = 'All departments') {
  const candidates = state.vehicles.filter((vehicle) => requiresMonthlyReport(vehicle, period) && (department === 'All departments' || vehicle.department === department))
  return candidates.find((vehicle) => !activeReportFor(state, vehicle.id, period)) ??
    candidates.find((vehicle) => activeReportFor(state, vehicle.id, period)?.status === 'Returned') ??
    candidates[0]
}

export function blankVehicleDraft(): VehicleDraft {
  return {
    unit: '',
    department: DEPARTMENTS[0],
    year: String(new Date().getFullYear()),
    make: '',
    model: '',
    kind: 'Pickup',
    plate: '',
    licensed: true,
    odometer: '0',
    custodian: '',
    notes: '',
  }
}

export function blankTicketDraft(vehicleId = ''): TicketDraft {
  return { vehicleId, title: '', description: '', severity: 'Medium' }
}

export function handoffEditFor(ticket: MaintenanceTicket): HandoffEdit {
  return {
    status: ticket.status === 'Needs handoff' ? 'Linked to system' : ticket.status,
    maintenanceSystem: ticket.maintenanceSystem ?? 'AssetWorks/AiM',
    maintenanceSystemName: ticket.maintenanceSystemName ?? '',
    externalWorkOrderId: ticket.externalWorkOrderId ?? '',
    handoffNote: ticket.handoffNote ?? '',
    closureNote: ticket.closureNote ?? '',
  }
}

export function vehicleEditFor(vehicle: Vehicle): VehicleDraft {
  return {
    unit: vehicle.unit,
    department: vehicle.department,
    year: String(vehicle.year),
    make: vehicle.make,
    model: vehicle.model,
    kind: vehicle.kind,
    plate: vehicle.plate,
    licensed: vehicle.licensed,
    odometer: String(vehicle.odometer),
    custodian: vehicle.custodian,
    notes: vehicle.notes ?? '',
  }
}

export { BarChart3 }
