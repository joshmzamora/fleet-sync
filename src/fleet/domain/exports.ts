import { getReportQualityIssues, quarterReadiness } from './reporting.ts'
import type { FleetState } from './types.ts'

const CSV_COLUMNS = [
  'Unit ID (INTERNAL REVIEW ONLY - NOT A TxFS BATCH)', 'Department', 'Vehicle type', 'License / asset tag', 'Reporting month',
  'Starting odometer', 'Ending odometer', 'Distance reported', 'Fuel gallons', 'Fuel cost USD',
  'Vehicle condition', 'Operator', 'Submitted UTC', 'Supervisor', 'Approved UTC', 'Data quality review', 'Department attribution source',
]

function safeCsvCell(value: string | number | undefined): string {
  const raw = String(value ?? '')
  // Escape spreadsheets interpreting untrusted cell values as formulas.
  const guarded = /^[\s]*[=+@\-\t\r]/.test(raw) && !/^-\d+(?:\.\d+)?$/.test(raw) ? "'" + raw : raw
  return '"' + guarded.replace(/"/g, '""') + '"'
}

/** Review-ready staging CSV. NOT a Comptroller-certified TxFS batching layout. */
export function buildReviewCsv(state: FleetState, period: string, department = 'All departments'): { csv: string; count: number } {
  const records = state.reports.filter(r => {
    const vehicle = state.vehicles.find(v => v.id === r.vehicleId)
    return r.period === period && r.status === 'Approved' && (r.licensedAtSubmission ?? vehicle?.licensed) &&
      (department === 'All departments' || (r.departmentAtSubmission ?? vehicle?.department) === department)
  })
  const rows = records.map(r => {
    const v = state.vehicles.find(vehicle => vehicle.id === r.vehicleId)!
    const issues = getReportQualityIssues(state, r.id)
    return [
      r.unitAtSubmission ?? v.unit,
      r.departmentAtSubmission ?? v.department,
      v.kind,
      r.plateAtSubmission ?? v.plate,
      r.period,
      r.startOdometer,
      r.endOdometer,
      r.endOdometer - r.startOdometer,
      r.fuelGallons,
      r.fuelCost.toFixed(2),
      r.condition,
      r.operator,
      r.submittedAt,
      r.reviewedBy,
      r.reviewedAt,
      issues.length ? issues.join(' | ') : 'No issues flagged',
      r.attributionSource ?? 'Unknown',
    ]
  })
  return { csv: [CSV_COLUMNS, ...rows].map(row => row.map(safeCsvCell).join(',')).join('\r\n') + '\r\n', count: rows.length }
}

/** Quarter-wide reconciliation worksheet; never an official TxFS batching file. */
export function buildQuarterReviewCsv(state: FleetState, fiscalYear: number, quarter: number, department = 'All departments'): { csv: string; count: number } {
  const summary = quarterReadiness(state, fiscalYear, quarter, department)
  const header = [
    'Unit ID (STAGING ONLY - NOT A TxFS SUBMISSION)', 'Department', 'Vehicle type', 'Plate',
    'Fiscal year', 'Fiscal quarter', ...summary.months.map(m => m + ' review status'),
    ...summary.months.map(m => m + ' recorded department'),
    'Approved months', 'Expected months', 'Approved distance (miles)', 'Approved fuel cost USD',
    'Quarter reconciliation', 'Data-quality issues requiring review', 'Service hold',
  ]
  const rows = summary.vehicles.map(row => [
    row.vehicle.unit,
    row.vehicle.department,
    row.vehicle.kind,
    row.vehicle.plate,
    'FY' + summary.fiscalYear,
    'Q' + summary.quarter,
    ...summary.months.map(m => row.monthlyStatus[m]),
    ...summary.months.map(m => row.monthlyDepartments[m]),
    row.approvedMonths,
    row.expectedMonths,
    row.miles,
    row.fuelCost.toFixed(2),
    row.ready ? 'COMPLETE' : row.qualityIssues.length ? 'NEEDS DATA CHECK' : 'INCOMPLETE - FOLLOW UP',
    row.qualityIssues.join(' | '),
    row.vehicle.status === 'In maintenance' ? 'HELD OUT OF SERVICE' : '',
  ])
  return { csv: [header, ...rows].map(row => row.map(safeCsvCell).join(',')).join('\r\n') + '\r\n', count: rows.length }
}
