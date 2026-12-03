import { currentPeriod, shiftPeriod } from './calendar.ts'
import {
  DEPARTMENTS,
  FLEET_STORAGE_KEY,
  TICKET_STATUSES,
} from './types.ts'
import type {
  AuditEntry,
  DepartmentProfile,
  FleetState,
  MaintenanceTicket,
  MonthlyReport,
  ReportHistoryEntry,
  ReportStatus,
  TicketHistoryEntry,
  TicketStatus,
  Vehicle,
  VehicleKind,
} from './types.ts'

export function id(prefix: string): string {
  const random = globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)
  return prefix + '-' + random
}

export function stamp(): string {
  return new Date().toISOString()
}

export function event(actor: string, action: string, detail: string, vehicleId?: string, reportId?: string): AuditEntry {
  return { id: id('evt'), at: stamp(), actor, action, detail, vehicleId, reportId }
}

export function reportSnapshot(report: MonthlyReport, action: ReportHistoryEntry['action'], actor: string): ReportHistoryEntry {
  return {
    id: id('rhist'),
    reportId: report.id,
    revision: report.revision,
    at: stamp(),
    actor,
    action,
    snapshot: { ...report },
  }
}

export function ticketSnapshot(ticket: MaintenanceTicket, action: string, actor: string): TicketHistoryEntry {
  return {
    id: id('thist'),
    ticketId: ticket.id,
    at: stamp(),
    actor,
    action,
    snapshot: { ...ticket },
  }
}

export function cleanText(value: string, field: string, min = 1, max = 240): string {
  const text = String(value ?? '').trim()
  if (text.length < min || text.length > max) throw new Error(field + ' must be ' + min + '–' + max + ' characters.')
  return text
}

export function finiteNonnegative(value: number, field: string): number {
  if (!Number.isFinite(value) || value < 0) throw new Error(field + ' must be a nonnegative number.')
  return value
}

function defaultDepartmentProfile(name: string, vehicles: Vehicle[] = []): DepartmentProfile {
  const custodian = vehicles.find(v => v.department === name)?.custodian
  return {
    name,
    coordinator: custodian ?? 'Unassigned coordinator',
    contact: '',
    monthlyDueDay: 5,
    notes: 'Sample reporting policy. Confirm deadlines with the institution.',
  }
}

export function getDepartmentProfile(state: FleetState, name: string): DepartmentProfile {
  return state.departmentProfiles?.find(p => p.name === name) ?? defaultDepartmentProfile(name, state.vehicles)
}

/** Converts original v1 browser data without discarding user-created records. */
export function migrateFleetState(state: FleetState): FleetState {
  const names = new Set([...DEPARTMENTS, ...state.vehicles.map(v => v.department)])
  const existing = Array.isArray(state.departmentProfiles) ? state.departmentProfiles : []
  const departmentProfiles = [...names].sort().map(name => {
    const profile = existing.find(p => p && p.name === name)
    return profile
      ? {
          ...defaultDepartmentProfile(name, state.vehicles),
          ...profile,
          name,
          monthlyDueDay: Number.isInteger(profile.monthlyDueDay) && profile.monthlyDueDay >= 1 && profile.monthlyDueDay <= 28 ? profile.monthlyDueDay : 5,
        }
      : defaultDepartmentProfile(name, state.vehicles)
  })
  const reports = state.reports.map(report => {
    if (report.attributionSource && report.departmentAtSubmission && report.unitAtSubmission) return report
    const vehicle = state.vehicles.find(v => v.id === report.vehicleId)
    return {
      ...report,
      departmentAtSubmission: report.departmentAtSubmission ?? vehicle?.department,
      unitAtSubmission: report.unitAtSubmission ?? vehicle?.unit,
      plateAtSubmission: report.plateAtSubmission ?? vehicle?.plate,
      licensedAtSubmission: report.licensedAtSubmission ?? vehicle?.licensed,
      attributionSource: report.attributionSource ?? 'Legacy inferred' as const,
    }
  })
  const migrateTicket = (ticket: MaintenanceTicket): MaintenanceTicket => {
    const legacyStatus = String(ticket.status)
    const status: TicketStatus = TICKET_STATUSES.includes(legacyStatus as TicketStatus)
      ? legacyStatus as TicketStatus
      : legacyStatus === 'Resolved'
        ? (ticket.externalWorkOrderId && ticket.closureNote ? 'Closed in system' : 'Needs handoff')
        : legacyStatus === 'Scheduled' && ticket.externalWorkOrderId
          ? 'Linked to system'
          : 'Needs handoff'
    const sourceReport = state.reports.find(report => report.id === ticket.sourceReportId)
    return {
      ...ticket,
      status,
      departmentAtCreation: ticket.departmentAtCreation ?? sourceReport?.departmentAtSubmission ??
        state.vehicles.find(vehicle => vehicle.id === ticket.vehicleId)?.department,
      handoffNote: legacyStatus === 'Resolved' && status === 'Needs handoff'
        ? ticket.handoffNote ?? ('Legacy FleetSync closure: ' + (ticket.resolutionNote || 'No repair note was recorded.') + ' Verify the external work-order reference before closing this handoff.')
        : ticket.handoffNote,
    }
  }
  const tickets = state.tickets.map(migrateTicket)
  const legacyReportHistory = Array.isArray(state.reportHistory) ? state.reportHistory : []
  const legacyTicketHistory = Array.isArray(state.ticketHistory) ? state.ticketHistory : []
  const reportHistory = [
    ...legacyReportHistory,
    ...reports.filter(report => !legacyReportHistory.some(item => item.reportId === report.id))
      .map(report => ({
        id: 'history-baseline-' + report.id,
        reportId: report.id,
        revision: report.revision,
        at: report.reviewedAt ?? report.submittedAt,
        actor: report.reviewedBy ?? report.operator,
        action: 'Imported snapshot' as const,
        snapshot: { ...report },
      })),
  ]
  const ticketHistory: TicketHistoryEntry[] = [
    ...legacyTicketHistory.map(entry => ({
      ...entry,
      snapshot: migrateTicket(entry.snapshot as MaintenanceTicket),
    })),
    ...tickets.filter(ticket => !legacyTicketHistory.some(item => item.ticketId === ticket.id))
      .map(ticket => ({
        id: 'history-baseline-' + ticket.id,
        ticketId: ticket.id,
        at: ticket.updatedAt,
        actor: 'Demo data import',
        action: 'Imported snapshot',
        snapshot: { ...ticket },
      })),
  ]
  return {
    ...state,
    reports,
    tickets,
    departmentProfiles,
    followUps: Array.isArray(state.followUps) ? state.followUps.map(task => ({
      ...task,
      status: task.status === 'Closed' ? 'Closed' as const : 'Open' as const,
      owner: task.owner || task.actor,
      departmentAtCreation: task.departmentAtCreation ??
        state.reports.find(report => report.vehicleId === task.vehicleId && report.period === task.period)?.departmentAtSubmission ??
        state.vehicles.find(vehicle => vehicle.id === task.vehicleId)?.department,
    })) : [],
    reportHistory,
    ticketHistory,
  }
}

function seedVehicle(idValue: string, unit: string, department: string, year: number, make: string, model: string, kind: VehicleKind, plate: string, licensed: boolean, odometer: number, custodian: string): Vehicle {
  return { id: idValue, unit, department, year, make, model, kind, plate, licensed, odometer, custodian, status: 'Active' }
}

/** Repeatable fictional sample; these are not actual university vehicle records. */
export function createDemoFleet(period = currentPeriod()): FleetState {
  const vehicles: Vehicle[] = [
    seedVehicle('v001', 'UTD-0148', 'Facilities', 2018, 'Ford', 'F-150', 'Pickup', 'TX-DEM148', true, 68430, 'Morgan Chen'),
    seedVehicle('v002', 'UTD-0310', 'Mail Services', 2021, 'Ford', 'Transit 250', 'Van', 'TX-DEM310', true, 32910, 'Jordan Ellis'),
    seedVehicle('v003', 'UTD-0271', 'Geosciences', 2019, 'Toyota', 'Tacoma', 'Pickup', 'TX-DEM271', true, 57040, 'Avery Wells'),
    seedVehicle('v004', 'UTD-0477', 'Housing', 2022, 'Chevrolet', 'Equinox', 'SUV', 'TX-DEM477', true, 23100, 'Sam Patel'),
    seedVehicle('v005', 'UTD-0194', 'Mail Services', 2017, 'Isuzu', 'NPR', 'Box truck', 'TX-DEM194', true, 84200, 'Jordan Ellis'),
    seedVehicle('v006', 'UTD-0220', 'Facilities', 2016, 'Chevrolet', 'Silverado', 'Pickup', 'TX-DEM220', true, 111900, 'Morgan Chen'),
    seedVehicle('v007', 'UTD-0336', 'Athletics', 2020, 'Ford', 'Transit Connect', 'Van', 'TX-DEM336', true, 45110, 'Taylor Brooks'),
    seedVehicle('v008', 'UTD-0472', 'Campus Services', 2023, 'Toyota', 'Corolla', 'Sedan', 'TX-DEM472', true, 18420, 'Drew Carter'),
    seedVehicle('v009', 'UTD-0408', 'IT Services', 2021, 'Ram', 'ProMaster City', 'Van', 'TX-DEM408', true, 36610, 'Casey Nguyen'),
    seedVehicle('v010', 'UTD-0038', 'Geosciences', 2015, 'Ford', 'Expedition', 'SUV', 'TX-DEM038', true, 137260, 'Avery Wells'),
    seedVehicle('v011', 'UTD-0104', 'Housing', 2021, 'Club Car', 'Carryall 500', 'Utility cart', 'CART-104', false, 1360, 'Sam Patel'),
    seedVehicle('v012', 'UTD-0082', 'Facilities', 2022, 'E-Z-GO', 'Hauler 800', 'Utility cart', 'CART-082', false, 850, 'Morgan Chen'),
    seedVehicle('v013', 'UTD-0029', 'Athletics', 2019, 'Club Car', 'Tempo', 'Utility cart', 'CART-029', false, 2020, 'Taylor Brooks'),
    seedVehicle('v014', 'UTD-0060', 'Campus Services', 2024, 'E-Z-GO', 'Express', 'Utility cart', 'CART-060', false, 390, 'Drew Carter'),
    seedVehicle('v015', 'UTD-0112', 'Facilities', 2020, 'Ford', 'Ranger', 'Pickup', 'TX-DEM112', true, 48210, 'Morgan Chen'),
    seedVehicle('v016', 'UTD-0342', 'Housing', 2021, 'Nissan', 'NV200', 'Van', 'TX-DEM342', true, 41310, 'Sam Patel'),
  ]
  const statuses: ReportStatus[] = ['Approved', 'Pending', 'Approved', 'Pending', 'Returned', 'Approved', 'Pending', 'Approved', 'Pending', 'Pending', 'Approved']
  const reportVehicles = vehicles.filter(v => v.id !== 'v006' && v.id !== 'v010' && v.id !== 'v016' && v.id !== 'v013' && v.id !== 'v014')
  const reports: MonthlyReport[] = reportVehicles.map((vehicle, index) => {
    const attention = vehicle.id === 'v002' || vehicle.id === 'v005'
    return {
      id: 'r' + String(index + 1).padStart(3, '0'),
      vehicleId: vehicle.id,
      period,
      startOdometer: vehicle.odometer - (vehicle.licensed ? 210 + index * 17 : 15 + index),
      endOdometer: vehicle.odometer,
      fuelGallons: vehicle.licensed ? 15 + index * 1.3 : 0,
      fuelCost: vehicle.licensed ? Math.round((43 + index * 5.8) * 100) / 100 : 0,
      condition: attention ? 'Needs attention' : 'Good',
      notes: attention ? (vehicle.id === 'v002' ? 'Intermittent starting issue after overnight parking.' : 'Rear tire vibration at highway speed.') : '',
      operator: ['Jordan Ellis', 'Avery Wells', 'Morgan Chen', 'Sam Patel'][index % 4],
      submittedAt: new Date(Date.now() - (1 + index) * 86400000).toISOString(),
      status: statuses[index % statuses.length],
      reviewedBy: statuses[index % statuses.length] === 'Pending' ? undefined : 'Department Supervisor',
      reviewedAt: statuses[index % statuses.length] === 'Pending' ? undefined : new Date(Date.now() - index * 86400000).toISOString(),
      reviewNote: statuses[index % statuses.length] === 'Returned' ? 'Please confirm the final odometer reading.' : undefined,
      revision: 1,
      departmentAtSubmission: vehicle.department,
      unitAtSubmission: vehicle.unit,
      plateAtSubmission: vehicle.plate,
      licensedAtSubmission: vehicle.licensed,
      attributionSource: 'Recorded',
    }
  })
  const historicalReports: MonthlyReport[] = []
  vehicles.filter(v => v.licensed).forEach((vehicle, index) => {
    for (const monthsBack of [1, 2]) {
      if ((monthsBack === 1 && index % 7 === 6) || (monthsBack === 2 && index % 3 === 2)) continue
      const end = Math.max(0, vehicle.odometer - (monthsBack === 1 ? 640 : 970))
      const month = shiftPeriod(period, -monthsBack)
      const status: ReportStatus = monthsBack === 1 && index === 3 ? 'Returned' : monthsBack === 1 && index === 5 ? 'Pending' : 'Approved'
      historicalReports.push({
        id: 'hist-' + vehicle.id + '-' + monthsBack,
        vehicleId: vehicle.id,
        period: month,
        startOdometer: Math.max(0, end - (115 + index * 9)),
        endOdometer: end,
        fuelGallons: 8 + index * 0.65,
        fuelCost: Math.round((27 + index * 2.7) * 100) / 100,
        condition: 'Good',
        notes: '',
        operator: vehicle.custodian,
        submittedAt: new Date(Date.now() - (monthsBack * 30 + 4) * 86400000).toISOString(),
        status,
        reviewedBy: status === 'Pending' || (vehicle.id === 'v004' && monthsBack === 2) ? undefined : 'Department Supervisor',
        reviewedAt: status === 'Pending' ? undefined : new Date(Date.now() - (monthsBack * 30 + 2) * 86400000).toISOString(),
        reviewNote: status === 'Returned' ? 'Clarify fuel receipt total.' : undefined,
        revision: 1,
        departmentAtSubmission: vehicle.department,
        unitAtSubmission: vehicle.unit,
        plateAtSubmission: vehicle.plate,
        licensedAtSubmission: vehicle.licensed,
        attributionSource: 'Recorded',
      })
    }
  })
  const tickets: MaintenanceTicket[] = [
    {
      id: 't001', vehicleId: 'v002', title: 'Intermittent starting issue',
      description: 'Driver reports occasional slow starts after overnight parking.',
      severity: 'Medium', status: 'Closed in system', createdAt: stamp(), updatedAt: stamp(),
      sourceReportId: reports.find(r => r.vehicleId === 'v002')?.id,
      maintenanceSystem: 'AssetWorks/AiM', externalWorkOrderId: 'AW-10490',
      linkedAt: stamp(), linkedBy: 'Demo Fleet Admin',
      closureNote: 'Closure confirmed in AssetWorks/AiM.', closedAt: stamp(), closedBy: 'Demo Maintenance Liaison',
    },
    {
      id: 't002', vehicleId: 'v005', title: 'Rear tire vibration',
      description: 'Inspect tire balance and wear before next highway route.',
      severity: 'High', status: 'Linked to system', createdAt: stamp(), updatedAt: stamp(),
      sourceReportId: reports.find(r => r.vehicleId === 'v005')?.id,
      maintenanceSystem: 'TMA Systems', externalWorkOrderId: 'TMA-20418',
      linkedAt: stamp(), linkedBy: 'Demo Fleet Admin',
    },
    {
      id: 't003', vehicleId: 'v006', title: 'Oil change overdue',
      description: 'Preventive service is due. Confirm the current service record in the campus maintenance system.',
      severity: 'Low', status: 'Needs handoff', createdAt: stamp(), updatedAt: stamp(),
    },
  ]
  const audit: AuditEntry[] = [
    { id: 'evt-demo-1', at: stamp(), actor: 'Demo system', action: 'Demo initialized', detail: 'Fictional campus vehicle records loaded.' },
  ]
  return migrateFleetState({
    schemaVersion: 1,
    vehicles,
    reports: [...reports, ...historicalReports],
    tickets,
    audit,
    departmentProfiles: [],
    followUps: [],
    reportHistory: [],
    ticketHistory: [],
  })
}

export function loadFleetState(storage: Pick<Storage, 'getItem'> | null = typeof localStorage !== 'undefined' ? localStorage : null): FleetState {
  if (!storage) return createDemoFleet()
  try {
    const raw = storage.getItem(FLEET_STORAGE_KEY)
    if (!raw) return createDemoFleet()
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return createDemoFleet()
    const value = parsed as Partial<FleetState>
    if (value.schemaVersion !== 1 || !Array.isArray(value.vehicles) || !Array.isArray(value.reports) || !Array.isArray(value.tickets) || !Array.isArray(value.audit)) return createDemoFleet()
    return migrateFleetState(value as FleetState)
  } catch {
    return createDemoFleet()
  }
}

export function saveFleetState(state: FleetState, storage: Pick<Storage, 'setItem'> | null = typeof localStorage !== 'undefined' ? localStorage : null): void {
  if (!storage) return
  storage.setItem(FLEET_STORAGE_KEY, JSON.stringify(state))
}
