/**
 * FleetSync domain types and constants.
 */
export type Role = 'Fleet Admin' | 'Supervisor' | 'Driver' | 'Maintenance'
export type VehicleKind = 'Sedan' | 'SUV' | 'Pickup' | 'Van' | 'Box truck' | 'Utility cart'
export type VehicleStatus = 'Active' | 'In maintenance' | 'Retired'
export type ReportStatus = 'Pending' | 'Approved' | 'Returned'
export type VehicleCondition = 'Good' | 'Needs attention' | 'Unsafe'
export type Severity = 'Low' | 'Medium' | 'High'
export type MaintenanceSystem = 'AssetWorks/AiM' | 'TMA Systems' | 'Other'
export type TicketStatus = 'Needs handoff' | 'Linked to system' | 'Needs update in system' | 'Closed in system'

export interface Vehicle {
  id: string
  unit: string
  department: string
  year: number
  make: string
  model: string
  kind: VehicleKind
  plate: string
  licensed: boolean
  odometer: number
  status: VehicleStatus
  custodian: string
  notes?: string
  /** New assets become reportable starting in this month. Omitted for legacy assets. */
  reportingStartPeriod?: string
  /** Last month of required reporting after retirement (end-of-month assumption). */
  retiredAfterPeriod?: string
}

export interface MonthlyReport {
  id: string
  vehicleId: string
  period: string
  startOdometer: number
  endOdometer: number
  fuelGallons: number
  fuelCost: number
  condition: VehicleCondition
  notes: string
  operator: string
  submittedAt: string
  status: ReportStatus
  reviewedBy?: string
  reviewedAt?: string
  reviewNote?: string
  revision: number
  /** Immutable-at-submission directory attribution for review staging. */
  departmentAtSubmission?: string
  unitAtSubmission?: string
  plateAtSubmission?: string
  licensedAtSubmission?: boolean
  attributionSource?: 'Recorded' | 'Legacy inferred'
  /** Only set by the shared server; never a trusted client-provided field. */
  submittedByUserId?: string
}

export interface MaintenanceTicket {
  id: string
  vehicleId: string
  title: string
  description: string
  severity: Severity
  status: TicketStatus
  createdAt: string
  updatedAt: string
  sourceReportId?: string
  /** Department responsible when the handoff was created, survives transfers. */
  departmentAtCreation?: string
  maintenanceSystem?: MaintenanceSystem
  maintenanceSystemName?: string
  externalWorkOrderId?: string
  handoffNote?: string
  linkedAt?: string
  linkedBy?: string
  closureNote?: string
  closedAt?: string
  closedBy?: string
  /** Retained only while migrating older demo/shared records. Never edited in FleetSync. */
  assignee?: string
  scheduledFor?: string
  resolutionNote?: string
  resolvedAt?: string
  actualCost?: number
}

export interface DepartmentProfile {
  name: string
  coordinator: string
  contact: string
  monthlyDueDay: number
  notes: string
}

export interface FollowUp {
  id: string
  vehicleId: string
  period: string
  actor: string
  note: string
  at: string
  /** Department responsible when the task was created, survives transfers. */
  departmentAtCreation?: string
  /** Internal action tracking only. No email, SMS or reminder is sent. */
  status?: 'Open' | 'Closed'
  owner?: string
  dueOn?: string
  outcome?: string
  closedAt?: string
  closedBy?: string
}

/** Snapshots appended by domain transitions, never edited by app controls. */
export interface ReportHistoryEntry {
  id: string
  reportId: string
  revision: number
  at: string
  actor: string
  action: 'Submitted' | 'Resubmitted' | 'Approved' | 'Returned' | 'Reopened for correction' | 'Imported snapshot'
  snapshot: MonthlyReport
}

export type LegacyTicketStatus = 'Open' | 'Scheduled' | 'Resolved'
export type TicketHistorySnapshot = Omit<MaintenanceTicket, 'status'> & { status: TicketStatus | LegacyTicketStatus }
export interface TicketHistoryEntry {
  id: string
  ticketId: string
  at: string
  actor: string
  action: string
  snapshot: TicketHistorySnapshot
}

export interface AuditEntry {
  id: string
  at: string
  actor: string
  action: string
  detail: string
  vehicleId?: string
  reportId?: string
}

export interface FleetState {
  schemaVersion: 1
  vehicles: Vehicle[]
  reports: MonthlyReport[]
  tickets: MaintenanceTicket[]
  audit: AuditEntry[]
  departmentProfiles: DepartmentProfile[]
  followUps: FollowUp[]
  reportHistory: ReportHistoryEntry[]
  ticketHistory: TicketHistoryEntry[]
}

export type ReportInput = Pick<MonthlyReport, 'vehicleId' | 'period' | 'startOdometer' | 'endOdometer' | 'fuelGallons' | 'fuelCost' | 'condition' | 'notes' | 'operator'>
export type TicketInput = Pick<MaintenanceTicket, 'vehicleId' | 'title' | 'description' | 'severity'>
export interface MaintenanceHandoffUpdate {
  maintenanceSystem?: MaintenanceSystem
  maintenanceSystemName?: string
  externalWorkOrderId?: string
  handoffNote?: string
  closureNote?: string
}
export type VehicleInput = Omit<Vehicle, 'id' | 'status'>

export interface FleetException {
  id: string
  vehicleId: string
  label: string
  detail: string
  type: 'Missing report' | 'Overdue report' | 'Awaiting approval' | 'Overdue approval' | 'Returned report' | 'Safety alert' | 'Service hold' | 'Maintenance handoff needed' | 'Awaiting maintenance closure'
  priority: 'High' | 'Medium' | 'Low'
  reportId?: string
  ticketId?: string
  owner?: string
  dueDate?: string
  daysOverdue?: number
  lastFollowUpAt?: string
  openFollowUpCount?: number
  nextFollowUpDue?: string
}

export interface FollowUpUpdate {
  dueOn?: string
  owner?: string
  outcome?: string
}

export interface DepartmentScorecardRow {
  name: string
  coordinator: string
  contact: string
  monthlyDueDay: number
  vehicles: number
  submitted: number
  approved: number
  pending: number
  returned: number
  missing: number
  overdue: number
  openTickets: number
  completion: number
  openFollowUps: number
  dueFollowUps: number
}

export type QuarterReportStatus = ReportStatus | 'Missing' | 'Not required'

export interface QuarterVehicleRow {
  vehicle: Vehicle
  monthlyStatus: Record<string, QuarterReportStatus>
  monthlyDepartments: Record<string, string>
  approvedMonths: number
  expectedMonths: number
  miles: number
  fuelCost: number
  ready: boolean
  qualityIssues: string[]
}

export const FLEET_STORAGE_KEY = 'fleetsync-operations-demo-v1'
export const DEPARTMENTS = ['Facilities', 'Housing', 'Mail Services', 'Geosciences', 'Athletics', 'Campus Services', 'IT Services']
export const ROLES: Role[] = ['Fleet Admin', 'Supervisor', 'Driver', 'Maintenance']
export const VEHICLE_KINDS: VehicleKind[] = ['Sedan', 'SUV', 'Pickup', 'Van', 'Box truck', 'Utility cart']
export const CONDITIONS: VehicleCondition[] = ['Good', 'Needs attention', 'Unsafe']
export const SEVERITIES: Severity[] = ['Low', 'Medium', 'High']
export const TICKET_STATUSES: TicketStatus[] = ['Needs handoff', 'Linked to system', 'Needs update in system', 'Closed in system']
